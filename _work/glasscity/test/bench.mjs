// The same pictures with one accelerator and another: how long each takes, and whether they are the
// same to the last pixel. The clock goes by frames and the picture's size is fixed, so every run
// makes the very same pictures (unlike test/speed.mjs, which asks how large they can get).
//   node test/bench.mjs [--work city.ent] [--src folder[,folder ...]] [--browser] [--rounds 1] [--frames 40] [--lv 20] [--only foot,drive] [--flags "--x --y"] [--mode js]
// --src: folders with a src/ of the accelerator (default ../accel); several are run in turn, `rounds` times.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import url from 'node:url';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const HERE = path.dirname(url.fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const opt = (name, def) => { const i = argv.indexOf('--' + name); return i >= 0 ? argv[i + 1] : def; };
const ACCEL = path.join(HERE, '..', '..', 'accel');
const work = path.resolve(opt('work', path.join(HERE, '..', 'out', 'city.ent')));
const folders = String(opt('src', ACCEL)).split(',').map((f) => path.resolve(f));
const rounds = Number(opt('rounds', 1));
const settings = { frames: Number(opt('frames', 40)), lv: Number(opt('lv', 20)), only: opt('only', ''), mode: opt('mode', 'js'), sets: opt('set', '') };

/** Runs in Node or in the page: everything it needs comes in. -> [{ name, ms, hash }] */
function scenes(Vm, project, { frames, lv, only, mode, sets }) {
    let s = 12345;
    const random = () => {
        s = (s + 0x6d2b79f5) >>> 0;
        let t = s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const t0 = performance.now();
    const vm = new Vm(project, { mode, clock: 'frame', tessvm: false, random });
    const compileMs = performance.now() - t0;
    const G = new Map(vm.model.globals.map((v, i) => [v.name, i]));
    const LI = new Map(vm.model.lists.map((v, i) => [v.name, i]));
    const get = (n) => vm.globalGet[G.get(n)]();
    const set = (n, v) => { if (!G.has(n)) throw new Error('no variable ' + n); vm.globalSet[G.get(n)](v); };
    const L = (n) => vm.lists[LI.get(n)];
    const tick = () => { vm.tick(); if (vm.errors.length) throw new Error('the work stopped: ' + vm.errors[0].message); };
    const run = (n) => { for (let i = 0; i < n; i++) tick(); };
    const tap = (c) => { vm.keyDown(c); tick(); vm.keyUp(c); tick(); };
    const hold = (down, up = []) => { for (const c of up) vm.keyUp(c); for (const c of down) vm.keyDown(c); };
    const out = [];
    const measure = (name) => {
        if (only && !only.split(',').some((o) => name.startsWith(o))) { run(4); return; }
        run(Math.ceil(frames / 2));
        const times = [];
        let hash = 0;
        for (let i = 0; i < frames; i++) {
            const a = performance.now();
            tick();
            times.push(performance.now() - a);
            if (i % 8 === 7) { const S = L('$SCREEN'); const n = get('$SCREEN_W') * get('$SCREEN_H'); for (let k = 0; k < n; k++) hash = Math.imul(hash ^ S[k], 16777619) + 1 | 0; }
        }
        times.sort((a, b) => a - b);
        out.push({ name, ms: times[times.length >> 1], low: times[Math.floor(times.length / 10)], hash: (hash >>> 0).toString(16) });
    };
    vm.start();
    const s0 = performance.now();
    tick();
    const startMs = performance.now() - s0;
    set('lvFix', lv); set('tFix', 1); set('wxFix', 1); set('cloud', 0); set('rain', 0); set('wet', 0.22);
    for (const kv of sets.split(',').filter(Boolean)) { const [k, v] = kv.split('='); set(k, Number(v)); }
    tap(13);
    if (get('gMode') !== 1) throw new Error('the game did not begin');
    const put = (x, z, yaw) => {
        L('IX')[0] = x; L('IZ')[0] = z; L('VVX')[0] = 0; L('VVZ')[0] = 0; L('VSP')[0] = 0;
        L('VYAW')[0] = yaw; L('ICS')[0] = Math.cos(yaw * Math.PI / 180); L('ISN')[0] = Math.sin(yaw * Math.PI / 180);
    };
    const foot = (x, y, z, yaw, pitch) => { set('plX', x); set('plY', y); set('plZ', z); set('plVX', 0); set('plVZ', 0); set('plGnd', 1); set('yaw', yaw); set('pitch', pitch); run(3); };
    measure('foot');
    set('plX', L('IX')[0] + L('ISN')[0] * 1.9); set('plZ', L('IZ')[0] - L('ICS')[0] * 1.9); run(2);
    tap(70); run(2);
    if (get('plCar') !== 1) throw new Error('not in the car');
    put(120, 482.2, 0); hold([87]); measure('drive');
    hold([], [87]); put(300, 482.2, 0); set('todH', 18.1); set('yaw', 0); measure('sunset');
    set('todH', 23); put(120, 482.2, 0); hold([87]); measure('night'); hold([], [87]);
    set('wet', 1); set('cloud', 1); set('rain', 1); set('todH', 15); put(120, 386.2, 0); hold([87]); measure('rain'); hold([], [87]);
    set('wet', 0.22); set('cloud', 0); set('rain', 0); set('todH', 12); put(452, 410, 45); set('yaw', 45); measure('square');
    run(3); tap(70); run(3);
    if (get('plCar') !== 0) throw new Error('still in the car');
    foot(406, 0.08, 500, -60, -6); measure('shop');
    foot(350, 0, 548, 200, 2); measure('site');
    foot(452, 0, 888, 60, -6); measure('beach');
    foot(446, 0, 194.1, 0, -6); measure('boulevard');
    return { compileMs, startMs, scenes: out };
}

const project = async (dir) => {
    const { readEnt } = await import(url.pathToFileURL(path.join(dir, 'src', 'ent.js')).href);
    return (await readEnt(new Uint8Array(fs.readFileSync(work)), (b) => new Uint8Array(zlib.gunzipSync(b)))).project;
};

if (argv.includes('--child')) {
    const { Vm } = await import(url.pathToFileURL(path.join(folders[0], 'src', 'runtime.js')).href);
    process.stdout.write('\n@@' + JSON.stringify(scenes(Vm, await project(folders[0]), settings)));
    process.exit(0);
}

let runOne;
let close = () => {};
if (argv.includes('--browser')) {
    const require = createRequire(path.join(HERE, '../../../entry-vibe-coding/package.json'));
    const { chromium } = require('playwright');
    const server = http.createServer((req, res) => {
        const [, n, ...rest] = decodeURIComponent(new URL(req.url, 'http://x').pathname).split('/');
        const file = folders[n] && path.join(folders[n], ...rest);
        if (!file) { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html>'); return; }
        if (!fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
        res.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-store' });
        res.end(fs.readFileSync(file));
    });
    await new Promise((done) => server.listen(0, '127.0.0.1', done));
    const json = JSON.stringify(await project(ACCEL));
    runOne = async (n) => {
        const browser = await chromium.launch({ headless: true, args: opt('flags', '') ? ['--js-flags=' + opt('flags', '')] : [] });
        try {
            const page = await browser.newPage();
            await page.goto(`http://127.0.0.1:${server.address().port}/`);
            return await page.evaluate(async ({ json, n, src, settings }) => {
                const { Vm } = await import(`/${n}/src/runtime.js`);
                // eslint-disable-next-line no-new-func
                return new Function('return ' + src)()(Vm, JSON.parse(json), settings);
            }, { json, n, src: scenes.toString(), settings });
        } finally { await browser.close(); }
    };
    close = () => server.close();
} else {
    runOne = async (n) => {
        const pass = argv.filter((a, i) => a !== '--src' && argv[i - 1] !== '--src');
        const text = execFileSync(process.execPath, [...String(opt('flags', '')).split(' ').filter(Boolean), url.fileURLToPath(import.meta.url), ...pass, '--src', folders[n], '--child'], { maxBuffer: 1 << 28 }).toString();
        const at = text.lastIndexOf('\n@@');
        if (at > 1) console.log(text.slice(0, at));
        return JSON.parse(text.slice(at + 3));
    };
}

const best = folders.map(() => new Map());
const extra = folders.map(() => ({ compile: Infinity, start: Infinity }));
for (let r = 0; r < rounds; r++) {
    for (let n = 0; n < folders.length; n++) {
        const got = await runOne(n);
        extra[n].compile = Math.min(extra[n].compile, got.compileMs);
        extra[n].start = Math.min(extra[n].start, got.startMs);
        for (const s of got.scenes) {
            const b = best[n].get(s.name);
            if (!b) best[n].set(s.name, { ...s });
            else { b.ms = Math.min(b.ms, s.ms); if (b.hash !== s.hash) b.hash += '!' + s.hash; }
        }
    }
}
close();
console.log(`${settings.lv * 16}x${settings.lv * 9}, ms a frame (the middle one${rounds > 1 ? `, the best of ${rounds} rounds` : ''})${argv.includes('--browser') ? ', Chromium' : ', Node'}`);
const sums = folders.map(() => 0);
let differ = 0;
for (const name of best[0].keys()) {
    const row = best.map((b) => b.get(name));
    row.forEach((x, n) => { sums[n] += Math.log(x.ms); });
    const same = row.every((x) => x.hash === row[0].hash);
    if (!same) differ++;
    console.log(name.padEnd(10), row.map((x, n) => x.ms.toFixed(2).padStart(7) + (n ? ` (${(row[0].ms / x.ms).toFixed(2)}x)` : '')).join('  '), ' ', same ? row[0].hash : 'PICTURES DIFFER ' + row.map((x) => x.hash).join(' '));
}
const mean = sums.map((x) => Math.exp(x / best[0].size));
console.log('mean'.padEnd(10), mean.map((x, n) => x.toFixed(2).padStart(7) + (n ? ` (${(mean[0] / x).toFixed(2)}x)` : '')).join('  '), '  compile', extra.map((e) => e.compile.toFixed(0)).join(' / '), 'ms, first frame', extra.map((e) => e.start.toFixed(0)).join(' / '), 'ms');
if (differ) process.exitCode = 1;
