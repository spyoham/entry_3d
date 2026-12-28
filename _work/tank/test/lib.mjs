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

/** The work, started: its first frame (the town is built in it) has run, and the title shows. */
export async function start(file, { mode = 'js', ...opts } = {}) {
    const vm = new Vm(await loadProject(file), { mode, clock: 'real', tessvm: false, spinLimit: 0, ...opts });
    const gi = (name) => { const i = vm.model.globals.findIndex((v) => v.name === name); if (i < 0) throw new Error('no variable ' + name); return i; };
    const li = (name) => { const i = vm.model.lists.findIndex((v) => v.name === name); if (i < 0) throw new Error('no list ' + name); return i; };
    // (what only the cold code uses lies in the memory of its machine: ../cold.mjs)
    const own = fs.existsSync(file + '.json') ? JSON.parse(fs.readFileSync(file + '.json', 'utf8')).map : {}, VS = vm.model.lists.findIndex((v) => v.name === 'vmS'), VT = vm.model.lists.findIndex((v) => v.name === 'vmT');
    const FR = Math.max(1, Math.round((vm.fps || 30) / 30));
    const fail = () => { if (vm.errors.length) throw new Error('the work stopped: ' + vm.errors.map((e) => e.message).join('; ')); };
    // (MAPN, ERAN, SKY: which map, era, weather)
    for (const [e, n] of [['MAPN', 'mapN'], ['ERAN', 'erN'], ['SKY', 'skK']]) if (process.env[e]) { const i = vm.model.globals.findIndex((v) => v.name === n); if (i >= 0) { vm.globalSet[i](+process.env[e]); vm.tick(); vm.globalSet[i](+process.env[e]); const l = vm.model.globals.findIndex((v) => v.name === 'ldSt'); if (l >= 0) vm.globalSet[l](0); } }
    const w = {
        vm, fail,
        get: (name) => (name in own ? vm.listItems(VS)[own[name] - 1] : vm.globalGet[gi(name)]()),
        set: (name, v) => { if (name in own) vm.listItems(VS)[own[name] - 1] = v; else vm.globalSet[gi(name)](v); },
        list: (name) => (name in own ? w.items(name) : vm.lists[li(name)]),
        /** Item i of a list is v from now on, wherever it is kept */
        put: (name, i, v) => { if (name in own) vm.listItems(VS)[own[name][0] + i - 1] = v; else vm.listItems(li(name))[i - 1] = v; },
        /** What is in a list, wherever it is kept */
        // (a list to read and write by A[i], from 0, wherever it lives)
        live: (name) => { const o = own[name]; if (!o) return vm.lists[li(name)]; const [from, n] = o[0] === 't' ? [o[1], o[2]] : [o[0], o[2] ? vm.listItems(VS)[o[0] - 1] : o[1]], L = () => vm.listItems(o[0] === 't' ? VT : VS); return new Proxy([], { get: (_, k) => (k === 'length' ? n : k === 'slice' ? (a = 0, z = n) => Array.from(L().slice(from + a, from + Math.min(n, z))) : typeof k === 'string' && /^\d+$/.test(k) ? L()[from + +k] : undefined), set: (_, k, v) => { L()[from + +k] = v; return true; } }); },
        items: (name) => { const o = own[name]; return o ? (o[0] === 't' ? Array.from(vm.listItems(VT)).slice(o[1], o[1] + o[2]) : Array.from(vm.listItems(VS).slice(o[0], o[0] + (o[2] ? vm.listItems(VS)[o[0] - 1] : o[1])))) : Array.from(vm.listItems(li(name))); },
        /** One frame of the work; -> how long it took (ms). */
        one() { const t0 = performance.now(); vm.tick(); fail(); return performance.now() - t0; },
        /** A thirtieth of a second (the tests count by these; the work makes 60 frames a second since v0.5, 30 before); -> its longest frame (ms) */
        tick() { let worst = 0; for (let i = 0; i < FR; i++) worst = Math.max(worst, w.one()); return worst; },
        /** A key pressed for one frame (and let go for the next). */
        tap(code) { vm.keyDown(code); const ms = w.tick(); vm.keyUp(code); w.tick(); return ms; },
        /** n frames; -> the longest (ms) */
        frames(n) { let worst = 0; for (let i = 0; i < n; i++) worst = Math.max(worst, w.tick()); return worst; },
        /** Keys held down from now on (and those of `up` let go). */
        hold(down = [], up = []) { for (const c of up) vm.keyUp(c); for (const c of down) vm.keyDown(c); },
        /** From the title into the game. */
        begin() { w.tap(13); if (w.get('gMode') !== 1) throw new Error('the game did not begin'); },
        /** Frames until the picture in the making is shown. */
        picture() { const f = w.get('$SCREEN_FRAME'); for (let i = 0; i < 5000 && w.get('$SCREEN_FRAME') === f; i++) w.one(); },
        /** The player: on foot at (x, z), or in car c. */
        player() { const c = w.get('plCar'); return { car: c, x: w.get('tgX'), z: w.get('tgZ'), hp: w.get('plHP'), money: w.get('money'), heat: w.get('heat') }; },
        /** The photo mode's picture from where the eye is, with exactly `samples` samples a pixel; -> seconds */
        photo({ cam, res = 1, bounces = 8, samples = 0, seconds = 3600 } = {}) {
            if (w.get('gMode') !== 3) w.tap(80);
            if (cam) { w.set('camX', cam[0]); w.set('camY', cam[1]); w.set('camZ', cam[2]); w.set('yaw', cam[3]); w.set('pitch', cam[4]); }
            w.set('resI', res); w.set('photoD', bounces); w.set('stMax', samples);
            const t0 = performance.now();
            // (the eye counts as moving for a moment after a key: the refined picture starts after that)
            w.set('stPhase', 9);
            for (let i = 0; i < 4000 && w.get('stPhase') === 9; i++) w.tick();
            w.set('redo', 1);
            w.tick();
            while (w.get('stPhase') < 4 || w.get('stShow') === 1 || w.get('prY') >= 0) {
                w.tick();
                if (performance.now() - t0 > seconds * 1000) throw new Error('the picture did not get done in ' + seconds + ' s');
            }
            return (performance.now() - t0) / 1000;
        },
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
