// Everything the game starts with, written as long texts (tools/codec.mjs) in the order in which src/load.js and src/world.js read them:
// one with what all circuits share, then one for each circuit, each with odds of its own.   -> data/pack.json
import fs from 'node:fs'; import path from 'node:path';
import { HERE } from './carlib.mjs'; import { Writer, plane, PLANE, CTX } from '../tools/codec.mjs'; import { write, expand, PARTODDS } from './ops.mjs';
export const MAPS = ['laguna', 'cota', 'rbr'];
const readIx = (d) => ({ dir: d, ix: JSON.parse(fs.readFileSync(path.join(d, 'index.json'), 'utf8')) }), SHARED = readIx(path.join(HERE, 'out/p')); let set = SHARED;
const raw = (n) => { const b = fs.readFileSync(path.join(set.dir, n + '.bin')); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
let W, ctx, jobs, size, was, most = 0; const begin = () => { W = new Writer(); ctx = 1; jobs = []; size = {}; was = 0; };
const odds = (n) => { const c = ctx; ctx += n; most = Math.max(most, ctx); return c; }, mark = (n) => { size[n] = (size[n] ?? 0) + W.size - was; was = W.size; }, job = (...a) => jobs.push([...a, 0, 0, 0, 0, 0, 0, 0, 0, 0].slice(0, 9));
let psnr = {}; const note = (n, a, b) => { let e = 0; for (let i = 0; i < a.length; i++) e += (a[i] - b[i]) ** 2; psnr[n] = 10 * Math.log10(65025 * a.length / Math.max(1e-9, e)); };
const tell = (n) => { console.log(n + ':', Object.entries(size).map(([k, v]) => `${k} ${(v / 1000).toFixed(0)}K`).join(', ')); console.log('   ', Object.entries(psnr).filter(([k]) => !/^c_|^w_/.test(k)).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ')); psnr = {}; };
// ---- pictures in colour: Y, then Cb and Cr of half the size
const images = []; let cY, cC;
// (the circuits' own colours are cut half as hard in the fine: beside a red stripe on grey paving there would be green stains)
// (list: 0 $GPU_C, 1 $GPU_M: neither may be longer than 2^24)
const long = [0, 0];
function colour(n, qy, qc, kind = 0, slope = 0.3, list = 0) {
    const { w, h } = set.ix[n], a = raw(n), Y = new Float64Array(w * h), B = new Float64Array(w * h / 4), R = new Float64Array(w * h / 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, r = a[i * 3], g = a[i * 3 + 1], b = a[i * 3 + 2], l = 0.299 * r + 0.587 * g + 0.114 * b, j = (y >> 1) * (w >> 1) + (x >> 1); Y[i] = l; B[j] += (b - l) / 4; R[j] += (r - l) / 4; }
    const y = plane(W, cY[kind], Y, w, h, qy, slope); note(n, Y, y); const sc = slope / (1 + list); plane(W, cC[kind], B, w / 2, h / 2, qc, sc); plane(W, cC[kind], R, w / 2, h / 2, qc, sc); images.push([n, w, h, qy, qc, slope, kind]); for (let a = w, b = h; a >= 2 && b >= 2 || a === w; a /= 2, b /= 2) long[list] += a * b; if (long[list] > 2 ** 24) throw new Error('pictures: ' + long); job(3, list, w, h, qy, qc, slope, cY[kind], cC[kind]); return images.length;
}
// ================ what all circuits share
begin(); const IX = SHARED.ix; cY = [odds(PLANE), odds(PLANE)]; cC = [odds(PLANE), odds(PLANE)]; const cN = odds(PLANE), GROUND = ['asphalt', 'sandtex', 'grasstex', 'greentex'];
for (const n of GROUND) { colour(n, 14, 30); mark('ground'); }
for (const n of GROUND) { job(4, 0, 512, 512, 34, 0, 0.35, cN); for (const k of ['_nx', '_nz']) { const a = raw(n + k); note(n + k, a, plane(W, cN, a, 512, 512, 34, 0.35)); } mark('groundbumps'); }
const SKIES = [0, 1, 2, 3]; const skyAt = SKIES.map((k) => { const r = colour('sky' + k, 0.8, 1.4, 1, 0.7); mark('sky' + k); return r; });
// ---- trees: colour, then how full, two of the way it faces, the sky's light
const cA = odds(PLANE), TREES = [0, 1, 2, 3, 4];
for (const k of TREES) { colour(`tree${k}_rgb`, 18, 34); job(5, k, 2048, 256, 44, 70, 0.4, cA); for (const [s, q] of [['_a', 44], ['_nx', 70], ['_ny', 70], ['_ao', 44]]) { const a = raw(`tree${k}${s}`); note(`tree${k}${s}`, a, plane(W, cA, a, 2048, 256, q, 0.4)); } mark('tree' + k); }
// ---- materials: the cars', then what the circuits' things are made of (the same one counts once)
const mats = [], wpic = {};
const cars = []; for (const c of ['p1', 'p930', 'm3', 'r32', 'c8']) {
    const d = JSON.parse(fs.readFileSync(path.join(HERE, 'out/cars', c + '.pak.json'), 'utf8')), used = new Set(d.meshes.flatMap((m) => m.T.map((t) => t[3]))), pic = {}, map = {};
    d.mats.forEach((m, i) => { if (!used.has(i)) return; let img = 0; if (m.tx) { if (!pic[m.pic]) { const big = Math.max(IX[`c_${c}_${m.pic}`].w, IX[`c_${c}_${m.pic}`].h) >= 512; pic[m.pic] = colour(`c_${c}_${m.pic}`, big ? 9 : 12, big ? 16 : 22); } img = pic[m.pic]; } map[i] = mats.length; mats.push({ ...m, name: c + '/' + m.name, img }); });
    cars.push({ name: c, d, map }); mark('pics ' + c);
}
const matNo = new Map(), worlds = Object.fromEntries(MAPS.map((m) => [m, JSON.parse(fs.readFileSync(path.join(HERE, 'out', m, 'world.pak.json'), 'utf8'))])), matOf = (m) => { const k = JSON.stringify([m.k, m.g, m.rough, m.metal, m.coat, m.col, m.tex]); if (!matNo.has(k)) { matNo.set(k, mats.length); if (m.tex && !wpic[m.tex]) wpic[m.tex] = colour('w_' + m.tex, 16, 28, 0, 0.3, 1); mats.push({ ...m, img: m.tex ? wpic[m.tex] : 0 }); } return matNo.get(k); };
for (const m of MAPS) worlds[m].no = worlds[m].mats.map(matOf); mark('worldpics');
const cS = odds(CTX), cI = odds(CTX * 3), cM = odds(CTX), cV = odds(CTX * 16), meshes = [];
function mesh(shape, prims, V, scale) {
    let next = 0, last = new Array(8).fill(0), pm = 0, inner = 0; const seen = new Int32Array(V.length).fill(-1);
    for (const s of shape) if (!s) inner++;
    job(6, meshes.length + 1, shape.length, prims.length, inner, scale); for (const s of shape) W.num(cS, s);
    for (const p of prims) { W.sig(cM, p[3] + 1 - pm); pm = p[3] + 1; for (let k = 0; k < 3; k++) { const v = p[k]; if (seen[v] < 0) { W.num(cI + CTX * k, 0); seen[v] = next++; V[v].forEach((x, c) => { W.sig(cV + CTX * (c + (k ? 8 : 0)), x - last[c]); }); last = V[v]; } else W.num(cI + CTX * k, next - seen[v]); } }
    meshes.push([shape.length, inner, prims.length, next, scale]);
}
for (const c of cars) { for (const m of c.d.meshes) mesh(m.shape, m.T.map((t) => [t[0], t[1], t[2], c.map[t[3]]]), m.V, 2000); mark('mesh ' + c.name); }
const texts = [W.text()], allJobs = [[...jobs]], nShared = images.length, sharedCtx = { cS, cI, cM, cV }; tell('shared');
// ================ a circuit
const maps = [];
for (const name of MAPS) {
    begin(); set = readIx(path.join(HERE, 'out', name, 'p')); const CFG = JSON.parse(fs.readFileSync(path.join(HERE, 'maps', name + '.json'), 'utf8')), wd = JSON.parse(fs.readFileSync(path.join(HERE, 'out', name, 'world.json'), 'utf8')), N = wd.Tp.length, w = worlds[name], q = CFG.quality ?? {};
    job(12);
    // the middle line (12 columns)
    const COLS = [[wd.Tp.map((q) => q[0]), 100], [wd.Tp.map((q) => q[1]), 100], [wd.Ty, 1000], [wd.Tbank, 10000], [wd.Tkap, 100000], [wd.EeL, 100], [wd.EeR, 100], [wd.Egroove, 100], [wd.EkL, 1], [wd.EkR, 1], [wd.EtL, 100], [wd.EtR, 100]];
    const cT = odds(CTX * 12); job(1, 12, N, 0, 0, 0, 0, cT); { const I = COLS.map(([v, s]) => v.map((x) => Math.round(x * s))); for (let i = 0; i < N; i++) I.forEach((v, c) => { const a = i > 0 ? v[i - 1] : 0, b = i > 1 && c < 5 ? v[i - 2] : a; W.sig(cT + CTX * c, v[i] - (2 * a - b)); }); } mark('line');
    // pictures of one number
    const ONE = [['height', q.height ?? 0.07, 0], ['farheight', q.farheight ?? 1.2, 0], ['paved', 26, 0.2], ['sand', 26, 0.2]]; let top = 0;
    for (const [n, qq, s] of ONE) { const c = odds(PLANE), a = raw(n); if (n !== 'paved' && n !== 'sand') for (const v of a) top = Math.max(top, v); job(2, ONE.findIndex((o) => o[0] === n), set.ix[n].w, set.ix[n].h, qq, 0, s, c); note(n, a, plane(W, c, a, set.ix[n].w, set.ix[n].h, qq, s)); mark(n); }
    job(8, 0); cY = [odds(PLANE)]; cC = [odds(PLANE)]; const at = images.length, lg = long[1]; colour('albedo', q.albedo ?? 7, q.albedoC ?? 7, 0, 0.3, 1); mark('albedo'); colour('farcol', q.farcol ?? 14, q.farcolC ?? 26, 0, 0.3, 1); mark('farcol'); if (name !== MAPS[0]) images.length = at; long[1] = lg;
    // what stands there: parts, then trees
    const cP = odds(PARTODDS), no = (i) => w.no[i] + 1; const at0 = W.size; job(9, w.ops.length, 0, w.no[w.rubber] + 1, 0, 0, 0, cP); const R = write(W, cP, w, no); w.trees = R; mark('things'); job(10, R.length, 0, 0, 0, 0, 0, cP); job(11);
    const cW = odds(CTX * 4); { let l = [0, 0, 0, 0]; const Q = w.walls.map((w) => w.map((x) => Math.round(x * 100))); job(7, 0, Q.length, 0, 0, 0, 0, cW); for (const q of Q) { W.sig(cW, q[0] - l[2]); W.sig(cW + CTX, q[1] - l[3]); W.sig(cW + 2 * CTX, q[2] - q[0]); W.sig(cW + 3 * CTX, q[3] - q[1]); l = q; } } mark('walls');
    texts.push(W.text()); allJobs.push([...jobs]); maps.push({ name, title: CFG.title, info: CFG.info, n: N, step: wd.step, top: Math.ceil(top) + 2, look: CFG.look ?? {}, tris: expand(w).length, trees: R.length, letters: W.size }); console.log('heights off by', (Math.sqrt(65025 / 10 ** (psnr.height / 10))).toFixed(3), 'm;', maps.at(-1).tris, 'triangles,', R.length, 'trees'); tell(name + ' ' + (W.size / 1e6).toFixed(2) + ' M');
}
const sky = JSON.parse(fs.readFileSync(path.join(HERE, 'out/sky.json'), 'utf8')).map((s, i) => ({ sun: s.sun, E: s.E, top: IX['sky' + i].top, sh: s.sh, img: skyAt[i] }));
fs.writeFileSync(path.join(HERE, 'data/pack.json'), JSON.stringify({ texts, jobs: allJobs, images, nShared, mats: mats.map((m) => [m.k, m.g ?? 0, m.rough, m.metal, m.coat, ...m.col, m.img, m.name]), meshes, sky, maps, cars: cars.map((c) => ({ name: c.name, wheels: c.d.wheels })), ctx: { ...sharedCtx, all: most }, trees: { rgb: images.findIndex((i) => i[0] === 'tree0_rgb') + 1 } }));
console.log('texts', texts.map((t) => (t.length / 1e6).toFixed(2)).join(' + '), '=', (texts.reduce((a, t) => a + t.length, 0) / 1e6).toFixed(2), 'M letters;', images.length, 'images,', mats.length, 'materials, cars', meshes.map((m) => m[2]).join('+'), 'triangles');
