// How true the game's pictures are: the same moments of the same rides, once with every pixel given a ray of its
// own (refM 1) and once as the game makes them (which keeps most of the last picture). Fixed picture size, a clock
// that goes by frames, so both see the same world.
//   node test/truth.mjs [file.ent] [--old other.ent] [--lv 30] [--frames 60] [--only drive,foot] [--save] [--set sprT=60]
import path from 'node:path';
import { HERE, start, writePng } from './lib.mjs';
const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf('--' + n); return i >= 0 ? argv[i + 1] : d; };
const file = argv[0] && !argv[0].startsWith('--') ? argv[0] : path.join(HERE, '..', 'out', 'city.ent');
const lv = Number(opt('lv', 30)), frames = Number(opt('frames', 60)), only = String(opt('only', '')).split(',').filter(Boolean);
const seeded = () => { let s = 12345; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const many = 1e9;
async function open(f, ref) {
    const w = await start(f, { clock: 'frame', random: seeded() });
    w.set('lvFix', lv); w.set('tFix', 1); w.set('wxFix', 1); w.set('cloud', 0); w.set('rain', 0); w.set('wet', 0.22);
    if (ref) w.set('refM', 1);
    for (const kv of String(ref ? '' : opt('set', '')).split(',').filter(Boolean)) { const [k, v] = kv.split('='); w.set(k, Number(v)); }
    w.begin(); w.frames(4);
    return w;
}
const L = (w, n) => w.list(n);
const put = (w, x, z, yaw) => { for (const n of ['VVX', 'VVZ', 'VSP']) L(w, n)[0] = 0; L(w, 'IX')[0] = x; L(w, 'IZ')[0] = z; L(w, 'VYAW')[0] = yaw; L(w, 'ICS')[0] = Math.cos(yaw * Math.PI / 180); L(w, 'ISN')[0] = Math.sin(yaw * Math.PI / 180); };
const foot = (w, x, y, z, yaw, pitch) => { w.set('plX', x); w.set('plY', y); w.set('plZ', z); w.set('plVX', 0); w.set('plVZ', 0); w.set('plGnd', 1); w.set('yaw', yaw); w.set('pitch', pitch); };
const board = (w) => { const x = L(w, 'IX')[0], z = L(w, 'IZ')[0], c = L(w, 'ICS')[0], s = L(w, 'ISN')[0]; w.set('plX', x + s * 1.9); w.set('plZ', z - c * 1.9); w.frames(2); w.tap(70); w.frames(2); if (w.get('plCar') !== 1) throw new Error('not in the car'); };
// name: [make ready, what is done in every frame]; every scene starts from the game's beginning
const drive = (w, x = 120, z = 482.2, n = 60) => { board(w); put(w, x, z, 0); w.hold([87]); w.frames(n); };
const SCENES = {
    stand: [() => {}, () => {}],
    foot: [(w) => w.hold([87]), () => {}],
    turn: [() => {}, (w) => w.set('yaw', w.get('yaw') + 1.2)],
    drive: [(w) => drive(w), () => {}],
    curve: [(w) => { drive(w); w.hold([68]); }, () => {}],
    night: [(w) => { w.set('todH', 23); drive(w); }, () => {}],
    rain: [(w) => { w.set('wet', 1); w.set('cloud', 1); w.set('todH', 15); drive(w, 120, 386.2); }, () => {}],
    square: [(w) => { w.set('todH', 12); foot(w, 446, 0, 404, 45, -5); w.hold([87]); }, () => {}],
    shop: [(w) => { foot(w, 406, 0.08, 500, -60, -6); }, (w) => w.set('yaw', w.get('yaw') + 0.4)],
    beach: [(w) => { foot(w, 452, 0, 888, 60, -6); w.hold([87]); }, () => {}],
    fly: [(w) => { const h = 111, x = L(w, 'IX')[h - 1], z = L(w, 'IZ')[h - 1], c = L(w, 'ICS')[h - 1], s = L(w, 'ISN')[h - 1]; foot(w, x + s * 1.7, L(w, 'VY')[h - 1], z - c * 1.7, 0, -10); w.frames(3); w.set('useT', 0); w.tap(70); w.frames(3); if (w.get('plCar') !== h) throw new Error('not in the helicopter'); w.hold([87, 32]); w.frames(120); w.hold([], [32]); w.frames(30); }, () => {}],
};
const diff = (a, b) => { let s = 0, big = 0; const n = a.w * a.h; for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) { if (y > a.h * 0.68 && x < a.w * 0.2) continue; const k = (y * a.w + x) * 3, d = Math.abs(a.rgb[k] - b.rgb[k]) + Math.abs(a.rgb[k + 1] - b.rgb[k + 1]) + Math.abs(a.rgb[k + 2] - b.rgb[k + 2]); s += d; if (d > 60) big++; } return [s / n / 3, big / n * 100]; };
// (softened: over 3 x 3 pixels - a detail that lies half a pixel off is no fault that anybody sees)
const soft = (p) => { const { w, h, rgb } = p, out = Buffer.alloc(rgb.length); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) for (let c = 0; c < 3; c++) { let s = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) s += rgb[((y + j) * w + x + i) * 3 + c]; out[(y * w + x) * 3 + c] = s / 9; } return { w, h, rgb: out }; };
const save = argv.includes('--save');
// the true picture: twice as wide and high, every pixel with a ray of its own, four of them made into one
const half = (p) => { const w = p.w / 2, h = p.h / 2, rgb = Buffer.alloc(w * h * 3); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) { const k = ((2 * y) * p.w + 2 * x) * 3 + c; rgb[(y * w + x) * 3 + c] = (p.rgb[k] + p.rgb[k + 3] + p.rgb[k + p.w * 3] + p.rgb[k + p.w * 3 + 3]) / 4; } return { w, h, rgb }; };
const names = Object.keys(SCENES).filter((n) => !only.length || only.includes(n));
if (names.length > 1) {
    // (every scene in a process of its own, some at the same time)
    const { spawn } = await import('node:child_process');
    const rest = argv.filter((a, i) => a !== '--only' && argv[i - 1] !== '--only');
    const out = {}, queue = [...names];
    const one = async () => { while (queue.length) { const n = queue.shift(); out[n] = await new Promise((r) => { let t = ''; const p = spawn(process.execPath, [process.argv[1], ...rest, '--only', n]); p.stdout.on('data', (d) => t += d); p.stderr.on('data', (d) => t += d); p.on('close', () => r(t)); }); } };
    await Promise.all([1, 2, 3, 4, 5, 6].map(one));
    for (const n of names) process.stdout.write(out[n]);
    process.exit(0);
}
const [name] = names, [ready, each] = SCENES[name];
const files = [[file, 1], [file, 0]];
if (opt('old', '')) files.push([opt('old', ''), 0]);
const all = [];
for (const [f, ref] of files) { const w = await open(f, ref); w.set('lvFix', 6); ready(w); w.frames(16); w.set('lvFix', ref ? lv * 2 : lv); w.frames(6); all.push(w); }
const S = all.slice(1).map(() => ({ d: 0, big: 0, d2: 0, big2: 0, ms: 0, rays: 0, worst: 0 }));
for (let f = 0; f < frames; f++) {
    for (const w of all) each(w);
    const t = all.map((w) => { let ms = 0; const at = w.get('$SCREEN_FRAME'); while (w.get('$SCREEN_FRAME') === at) ms += w.one(); return ms; });
    const pics = all.map((w, k) => (k ? w.screen() : half(w.screen()))), sp = pics.map(soft);
    S.forEach((s, k) => { const [d, big] = diff(pics[0], pics[k + 1]), [d2, big2] = diff(sp[0], sp[k + 1]); s.d2 += d2; s.big2 += big2; s.d += d; s.big += big; s.worst = Math.max(s.worst, big); s.ms += t[k + 1]; s.rays += all[k + 1].get('rayShare'); });
    if (save && f === frames - 1) pics.forEach((p, k) => writePng(path.join(HERE, 'shots', `truth_${name}_${['ref', 'new', 'old'][k]}.png`), p));
}
console.log(name.padEnd(7), S.map((s, k) => `${['new', 'old'][k]}: off by ${(s.d / frames).toFixed(2)}, wrong ${(s.big / frames).toFixed(2)}% (worst ${s.worst.toFixed(1)}), softened ${(s.d2 / frames).toFixed(2)} ${(s.big2 / frames).toFixed(2)}%, rays/px ${(s.rays / frames).toFixed(3)}, ${(s.ms / frames).toFixed(1)} ms`).join('  |  '));
process.exit(0);
