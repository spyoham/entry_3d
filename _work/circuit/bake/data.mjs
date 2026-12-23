// Everything the game starts with, written as one long text (tools/codec.mjs) in the order in which src/load.js reads it. -> data/pack.json
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { HERE } from './carlib.mjs'; import { Writer, plane, PLANE, CTX } from '../tools/codec.mjs';
const P = path.join(HERE, 'out/p'), IX = JSON.parse(fs.readFileSync(path.join(P, 'index.json'), 'utf8')), W = new Writer();
const raw = (n) => { const b = fs.readFileSync(path.join(P, n + '.bin')); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
let ctx = 1; const odds = (n) => { const c = ctx; ctx += n; return c; };
const size = {}; let was = 0; const mark = (n) => { size[n] = (size[n] ?? 0) + W.size - was; was = W.size; };
const jobs = []; const job = (...a) => jobs.push([...a, 0, 0, 0, 0, 0, 0, 0, 0, 0].slice(0, 9));
const psnr = {}; const note = (n, a, b) => { let e = 0; for (let i = 0; i < a.length; i++) e += (a[i] - b[i]) ** 2; psnr[n] = 10 * Math.log10(65025 * a.length / Math.max(1e-9, e)); };
// ---- the circuit's middle line (12 columns)
const wd = JSON.parse(fs.readFileSync(path.join(HERE, 'out/world.json'), 'utf8')), N = wd.Tp.length;
const COLS = [[wd.Tp.map((q) => q[0]), 100], [wd.Tp.map((q) => q[1]), 100], [wd.Ty, 1000], [wd.Tbank, 10000], [wd.Tkap, 100000], [wd.EeL, 100], [wd.EeR, 100], [wd.Egroove, 100], [wd.EkL, 1], [wd.EkR, 1], [wd.EtL, 100], [wd.EtR, 100]];
const cT = odds(CTX * 12); job(1, 12, N, 0, 0, 0, 0, cT); { const I = COLS.map(([v, s]) => v.map((x) => Math.round(x * s))); for (let i = 0; i < N; i++) I.forEach((v, c) => { const a = i > 0 ? v[i - 1] : 0, b = i > 1 && c < 5 ? v[i - 2] : a; W.sig(cT + CTX * c, v[i] - (2 * a - b)); }); } mark('line');
// ---- pictures of one number
const one = {}; const ONE = [['height', 0.07, 0], ['farheight', 1.2, 0], ['paved', 26, 0.2], ['sand', 26, 0.2]];
for (const [n, q, s] of ONE) { const c = odds(PLANE), a = raw(n); job(2, ONE.findIndex((o) => o[0] === n), IX[n].w, IX[n].h, q, 0, s, c); note(n, a, plane(W, c, a, IX[n].w, IX[n].h, q, s)); mark(n); }
job(8, 0);
{ const a = raw('height'), d = note; let e = 0; console.log('heights off by', (Math.sqrt(65025 / 10 ** (psnr.height / 10))).toFixed(3), 'm'); }
// ---- pictures in colour: Y, then Cb and Cr of half the size
const images = [], cY = [odds(PLANE), odds(PLANE)], cC = [odds(PLANE), odds(PLANE)], cN = odds(PLANE);
function colour(n, qy, qc, kind = 0, slope = 0.3) {
    const { w, h } = IX[n], a = raw(n), Y = new Float64Array(w * h), B = new Float64Array(w * h / 4), R = new Float64Array(w * h / 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, r = a[i * 3], g = a[i * 3 + 1], b = a[i * 3 + 2], l = 0.299 * r + 0.587 * g + 0.114 * b, j = (y >> 1) * (w >> 1) + (x >> 1); Y[i] = l; B[j] += (b - l) / 4; R[j] += (r - l) / 4; }
    const y = plane(W, cY[kind], Y, w, h, qy, slope); note(n, Y, y); plane(W, cC[kind], B, w / 2, h / 2, qc, slope); plane(W, cC[kind], R, w / 2, h / 2, qc, slope); images.push([n, w, h, qy, qc, slope, kind]); job(3, images.length, w, h, qy, qc, slope, cY[kind], cC[kind]); return images.length;
}
colour('albedo', 7, 14); mark('albedo'); colour('farcol', 14, 26); mark('farcol');
for (const n of ['asphalt', 'sandtex', 'grasstex']) { colour(n, 14, 30); mark('ground'); }
for (const n of ['asphalt', 'sandtex', 'grasstex']) { job(4, 0, 512, 512, 34, 0, 0.35, cN); for (const k of ['_nx', '_nz']) { const a = raw(n + k); note(n + k, a, plane(W, cN, a, 512, 512, 34, 0.35)); } mark('groundbumps'); }
const SKIES = [0, 1, 2, 3]; const skyAt = SKIES.map((k) => { const r = colour('sky' + k, 1.4, 2.5, 1, 0.7); mark('sky' + k); return r; });
// ---- trees: colour, then how full, two of the way it faces, the sky's light
const cA = odds(PLANE), TREES = [0, 1, 2, 3];
for (const k of TREES) { colour(`tree${k}_rgb`, 18, 34); job(5, k, 2048, 256, 44, 70, 0.4, cA); for (const [s, q] of [['_a', 44], ['_nx', 70], ['_ny', 70], ['_ao', 44]]) { const a = raw(`tree${k}${s}`); note(`tree${k}${s}`, a, plane(W, cA, a, 2048, 256, q, 0.4)); } mark('tree' + k); }
// ---- what stands there: materials, then meshes
const mats = []; const world = JSON.parse(fs.readFileSync(path.join(HERE, 'out/world.pak.json'), 'utf8')), wpic = {};
for (const m of world.mats) { if (m.tex && !wpic[m.tex]) { wpic[m.tex] = colour('w_' + m.tex, 16, 28); } mats.push({ ...m, img: m.tex ? wpic[m.tex] : 0 }); } mark('worldpics');
const cars = []; for (const c of ['p1', 'p930', 'm3', 'r32', 'c8']) {
    const d = JSON.parse(fs.readFileSync(path.join(HERE, 'out/cars', c + '.pak.json'), 'utf8')), used = new Set(d.meshes.flatMap((m) => m.T.map((t) => t[3]))), pic = {}, map = {};
    d.mats.forEach((m, i) => { if (!used.has(i)) return; let img = 0; if (m.tx) { if (!pic[m.pic]) { const big = Math.max(IX[`c_${c}_${m.pic}`].w, IX[`c_${c}_${m.pic}`].h) >= 512; pic[m.pic] = colour(`c_${c}_${m.pic}`, big ? 9 : 12, big ? 16 : 22); } img = pic[m.pic]; } map[i] = mats.length; mats.push({ ...m, name: c + '/' + m.name, img }); });
    cars.push({ name: c, d, map }); mark('pics ' + c);
}
const cS = odds(CTX), cI = odds(CTX * 3), cM = odds(CTX), cV = odds(CTX * 16), cR = odds(CTX * 8), meshes = [];
function mesh(shape, prims, V, scale) {
    let next = 0, last = new Array(8).fill(0), pm = 0, lt = new Array(8).fill(0), inner = 0, tris = 0; const seen = new Int32Array(V.length).fill(-1);
    for (const s of shape) if (!s) inner++;
    job(6, meshes.length + 1, shape.length, prims.length, inner, scale); for (const s of shape) W.num(cS, s);
    for (const p of prims) {
        if (p.length === 4) { W.sig(cM, p[3] + 1 - pm); pm = p[3] + 1; for (let k = 0; k < 3; k++) { const v = p[k]; if (seen[v] < 0) { W.num(cI + CTX * k, 0); seen[v] = next++; V[v].forEach((x, c) => { W.sig(cV + CTX * (c + (k ? 8 : 0)), x - last[c]); }); last = V[v]; } else W.num(cI + CTX * k, next - seen[v]); } }
        else { W.sig(cM, -1 - pm); pm = -1; const q = [Math.round(p[0] * 10), Math.round(p[1] * 10), Math.round(p[2] * 10), Math.round(p[3] * 10), Math.round(p[4] * 10), p[5], p[6], Math.round(p[7] * 10)]; q.forEach((x, c) => W.sig(cR + CTX * c, c < 3 ? x - lt[c] : x)); lt = q; }
        tris++;
    }
    meshes.push([shape.length, inner, tris, next, scale]);
}
{ // (the ground's height under a tree is what it is: the work adds it)
    mesh(world.shape, world.P, world.V, 100); mark('world'); }
for (const c of cars) { for (const m of c.d.meshes) mesh(m.shape, m.T.map((t) => [t[0], t[1], t[2], c.map[t[3]]]), m.V, 2000); mark('mesh ' + c.name); }
const cW = odds(CTX * 4); { let l = [0, 0, 0, 0]; const Q = world.walls.map((w) => w.map((x) => Math.round(x * 100))); job(7, 0, Q.length, 0, 0, 0, 0, cW); for (const q of Q) { W.sig(cW, q[0] - l[2]); W.sig(cW + CTX, q[1] - l[3]); W.sig(cW + 2 * CTX, q[2] - q[0]); W.sig(cW + 3 * CTX, q[3] - q[1]); l = q; } } mark('walls');
const text = W.text(); let sum = 0; for (const [k, v] of Object.entries(size)) { sum += v; }
const sky = JSON.parse(fs.readFileSync(path.join(HERE, 'out/sky.json'), 'utf8')).map((s, i) => ({ sun: s.sun, E: s.E, top: IX['sky' + i].top, sh: s.sh, img: skyAt[i] }));
fs.writeFileSync(path.join(HERE, 'data/pack.json'), JSON.stringify({ text, n: N, step: wd.step, one: ONE.map(([n, q, s]) => [IX[n].w, IX[n].h, q, s]), images, mats: mats.map((m) => [m.k, m.g ?? 0, m.rough, m.metal, m.coat, ...m.col, m.img, m.name]), meshes, sky, cars: cars.map((c) => ({ name: c.name, wheels: c.d.wheels })), jobs, ctx: { cT, cY, cC, cN, cA, cS, cI, cM, cV, cR, all: ctx }, trees: { rgb: images.findIndex((i) => i[0] === 'tree0_rgb') + 1 } }));
console.log(Object.entries(size).map(([k, v]) => `${k} ${(v / 1000).toFixed(0)}K`).join(', ')); console.log(Object.entries(psnr).filter(([k]) => !/^c_|^w_/.test(k)).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', '));
console.log('text', (text.length / 1e6).toFixed(2), 'M letters,', (W.n / 1e6).toFixed(1), 'M choices,', images.length, 'images', (images.reduce((a, i) => a + i[1] * i[2], 0) / 1e6).toFixed(1), 'M pixels,', mats.length, 'materials,', meshes.map((m) => m[2]).join('+'), 'primitives');
