// What the tests share: the work run by the accelerator in Node, and its screen as a PNG file.
//   ACCEL=<folder of the accelerator's sources>   (default: ../accel, the one in this repository)
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import zlib from 'node:zlib';

export const HERE = path.dirname(url.fileURLToPath(import.meta.url));
const ACCEL = process.env.ACCEL ? path.resolve(process.env.ACCEL) : path.join(HERE, '..', '..', 'accel');
const { Vm } = await import(url.pathToFileURL(path.join(ACCEL, 'src', 'runtime.js')).href);
const { readEnt } = await import(url.pathToFileURL(path.join(ACCEL, 'src', 'ent.js')).href);

export async function loadProject(file) {
    const bytes = new Uint8Array(fs.readFileSync(file));
    return (await readEnt(bytes, (b) => new Uint8Array(zlib.gunzipSync(b)))).project;
}

/** The work, started: its first frame (the city is built in it) has run. */
export async function start(file, { mode = 'js', ...opts } = {}) {
    const vm = new Vm(await loadProject(file), { mode, clock: 'real', tessvm: false, spinLimit: 0, ...opts });
    const gi = (name) => { const i = vm.model.globals.findIndex((v) => v.name === name); if (i < 0) throw new Error('no variable ' + name); return i; };
    const li = (name) => { const i = vm.model.lists.findIndex((v) => v.name === name); if (i < 0) throw new Error('no list ' + name); return i; };
    const fail = () => { if (vm.errors.length) throw new Error('the work stopped: ' + vm.errors.map((e) => e.message).join('; ')); };
    const w = {
        vm, fail,
        get: (name) => vm.globalGet[gi(name)](),
        set: (name, v) => vm.globalSet[gi(name)](v),
        list: (name) => vm.lists[li(name)],
        /** One frame; -> how long it took (ms). */
        tick() { const t0 = performance.now(); vm.tick(); fail(); return performance.now() - t0; },
        /** A key pressed for one frame (and let go for the next). */
        tap(code) { vm.keyDown(code); const ms = w.tick(); vm.keyUp(code); w.tick(); return ms; },
        /** The eye: x y z, turn, tilt. */
        look(x, y, z, yaw, pitch) { w.set('camX', x); w.set('camY', y); w.set('camZ', z); w.set('yaw', yaw); w.set('pitch', pitch); },
        /** Frames until the resting picture has reached `phase` (and, in phase 3, `samples` samples) or `seconds` have gone; -> seconds */
        rest({ phase = 3, samples = 0, seconds = 600, fresh = true } = {}) {
            // (after a key the eye counts as moving for a moment: the resting picture starts anew after that)
            if (fresh) { w.set('stPhase', 9); for (let i = 0; i < 2000 && w.get('stPhase') === 9; i++) w.tick(); }
            const t0 = performance.now();
            for (;;) {
                w.tick();
                const p = w.get('stPhase'), n = w.get('stN');
                if (w.get('stW') > 0 && (p > phase || (p === phase && n >= samples))) break;
                if (performance.now() - t0 > seconds * 1000) break;
            }
            return (performance.now() - t0) / 1000;
        },
        /**
         * The resting picture of a place, without a frame of moving before it (the cars stay where they
         * are), with exactly `samples` samples a pixel (0: the plain picture alone); -> seconds
         */
        still({ view, cam, res = 1, tod = 0, bounces = 8, samples = 0, seconds = 3600 } = {}) {
            const VP = w.list('VP');
            if (view) w.look(...VP.slice((view - 1) * 5, view * 5));
            if (cam) w.look(...cam);
            w.set('resI', res); w.set('tod', tod); w.set('userD', bounces); w.set('stMax', samples);
            w.set('redo', 1);
            const t0 = performance.now();
            w.tick();
            // (the last showing is work of the frames as well)
            while (w.get('stPhase') < 4 || w.get('stShow') === 1 || w.get('prY') >= 0) {
                w.tick();
                if (performance.now() - t0 > seconds * 1000) throw new Error('the picture did not get done in ' + seconds + ' s');
            }
            return (performance.now() - t0) / 1000;
        },
        /** Has the screen show what has been gathered up to now. */
        show() { w.set('stShow', 1); for (let i = 0; i < 500 && (w.get('stShow') === 1 || w.get('prY') >= 0); i++) w.tick(); },
        views: () => w.list('VP').length / 5,
        /** The screen as it is shown now: { w, h, rgb } */
        screen() {
            const W = w.get('$SCREEN_W'), H = w.get('$SCREEN_H'), S = w.list('$SCREEN');
            const rgb = Buffer.alloc(W * H * 3);
            for (let i = 0; i < W * H; i++) { const v = S[i]; rgb[i * 3] = (v >> 16) & 255; rgb[i * 3 + 1] = (v >> 8) & 255; rgb[i * 3 + 2] = v & 255; }
            return { w: W, h: H, rgb };
        },
    };
    vm.start();
    w.tick();
    return w;
}

const CRC = (() => { const t = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } return t; })();
function crc(buf) { let c = -1; for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; }
function chunk(type, data) {
    const out = Buffer.alloc(12 + data.length);
    out.writeUInt32BE(data.length, 0); out.write(type, 4, 'latin1'); data.copy(out, 8);
    out.writeUInt32BE(crc(out.subarray(4, 8 + data.length)), 8 + data.length);
    return out;
}
export function writePng(file, { w, h, rgb }) {
    const raw = Buffer.alloc(h * (w * 3 + 1));
    for (let y = 0; y < h; y++) rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3);
    const head = Buffer.alloc(13);
    head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}
