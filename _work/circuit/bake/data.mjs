// Everything the game starts with, written as long texts (tools/codec.mjs) in the order in which src/load.js and src/world.js read them:
// one with what all circuits share, then one for each circuit, each with odds of its own.   -> data/pack.json
import fs from 'node:fs'; import path from 'node:path';
import { HERE } from './carlib.mjs'; import { Writer, plane, PLANE, CTX } from '../tools/codec.mjs'; import { write, expand, PARTODDS } from './ops.mjs'; import { pack, O } from '../tools/meshpack.mjs';
export const MAPS = ['laguna', 'cota', 'rbr'];
// the cars, and what of each is its paint; how many triangles and boxes there is room for on the card for each of the six cars of a race (src/mesh.js)
export const CARS = { p1: 'main_body', p930: 'paint', m3: 'Material.001', r32: 'car_paint', c8: 'Body_Color', lpi: 'Material.012', z: 'Material.001', ts: 'Material.024', gt: 'BodyMain', i30: 'paint' };
const SLT = 48500, SLN = 23000;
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
begin(); job(13); const IX = SHARED.ix; cY = [odds(PLANE), odds(PLANE)]; cC = [odds(PLANE), odds(PLANE)]; const cN = odds(PLANE), GROUND = ['asphalt', 'sandtex', 'grasstex', 'greentex'];
for (const n of GROUND) { colour(n, 17.6, 37); mark('ground'); }
for (const n of GROUND) { job(4, 0, 512, 512, 34, 0, 0.35, cN); for (const k of ['_nx', '_nz']) { const a = raw(n + k); note(n + k, a, plane(W, cN, a, 512, 512, 34, 0.35)); } mark('groundbumps'); }
const SKIES = [0, 1, 2, 3]; const skyAt = SKIES.map((k) => { const r = colour('sky' + k, 0.95, 1.6, 1, 0.7); mark('sky' + k); return r; });
// ---- trees: colour, then how full, two of the way it faces, the sky's light
const cA = odds(PLANE), TREES = [0, 1, 2, 3, 4];
for (const k of TREES) { colour(`tree${k}_rgb`, 22.5, 43); job(5, k, 2048, 256, 50, 84, 0.4, cA); for (const [s, q] of [['_a', 50], ['_nx', 84], ['_ny', 84], ['_ao', 50]]) { const a = raw(`tree${k}${s}`); note(`tree${k}${s}`, a, plane(W, cA, a, 2048, 256, q, 0.4)); } mark('tree' + k); }
// ---- materials: the cars', then what the circuits' things are made of (the same one counts once)
const mats = [], wpic = {};
const cars = []; for (const c of Object.keys(CARS)) {
    const d = JSON.parse(fs.readFileSync(path.join(HERE, 'out/cars', c + '.pak.json'), 'utf8')), used = new Set([d.half, ...d.meshes].flatMap((m) => (m ? m.T.map((t) => t[3]) : []))), pic = {}, map = {};
    d.mats.forEach((m, i) => { if (!used.has(i)) return; let img = 0; if (m.tx) { if (!pic[m.pic]) { const big = Math.max(IX[`c_${c}_${m.pic}`].w, IX[`c_${c}_${m.pic}`].h) >= 512; pic[m.pic] = colour(`c_${c}_${m.pic}`, big ? 9 : 12, big ? 16 : 22, 0, 0.3, cars.length > 4 ? 1 : 0); } img = pic[m.pic]; } map[i] = mats.length; mats.push({ ...m, name: c + '/' + m.name, img }); });
    cars.push({ name: c, d, map }); mark('pics ' + c);
}
const matNo = new Map(), worlds = Object.fromEntries(MAPS.map((m) => [m, JSON.parse(fs.readFileSync(path.join(HERE, 'out', m, 'world.pak.json'), 'utf8'))])), matOf = (m) => { const k = JSON.stringify([m.k, m.g, m.rough, m.metal, m.coat, m.col, m.tex]); if (!matNo.has(k)) { matNo.set(k, mats.length); if (m.tex && !wpic[m.tex]) wpic[m.tex] = colour('w_' + m.tex, 16, 28, 0, 0.3, 1); mats.push({ ...m, img: m.tex ? wpic[m.tex] : 0 }); } return matNo.get(k); };
for (const m of MAPS) worlds[m].no = worlds[m].mats.map(matOf); mark('worldpics');
const cK = odds(O.all), meshes = [];
// (how many triangles a body has once its edges are cut, as src/mesh.js does it: none longer than L mm)
const cut = (r, L, half) => { let n = 0; const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, Math.floor((p[3] + q[3]) / 2), Math.floor((p[4] + q[4]) / 2)], len = (p, q) => Math.max(((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2) / (L * L), Math.abs(p[3] - q[3]) / 3000, Math.abs(p[4] - q[4]) / 3000); for (const o of r.out) { const S = [o.c.map((i) => { const v = r.cv[i]; return [v[0], v[1], v[2], v[5], v[6]]; })]; while (S.length) { const [p, q, w] = S.pop(), x = len(p, q), y = len(q, w), z = len(w, p); if (x <= 1 && y <= 1 && z <= 1) { n++; continue; } if (x >= y && x >= z) { const m = mid(p, q); S.push([p, m, w], [m, q, w]); } else if (y >= z) { const m = mid(q, w); S.push([p, q, m], [p, m, w]); } else { const m = mid(w, p); S.push([p, q, m], [m, q, w]); } } } return n * half; };
const MLL = []; for (const [k, c] of cars.entries()) {
    const R = [c.d.half, ...c.d.meshes].map((m, p) => { if (!m || !m.T.length) return null; const T = m.T.map((t) => [t[0], t[1], t[2], c.map[t[3]]]), uv = (i) => mats[i].img > 0; job(6, k + 1, p, 0, 0, 0, 0, cK); const j = jobs.at(-1), r = pack(W, cK, { V: m.V, T }, uv); j[3] = r.nT; return r; }); mark('mesh ' + c.name);
    const wheels = (R[2]?.nT ?? 0) + R[3].nT, body = (L) => cut(R[0], L, 2) + (R[1] ? cut(R[1], L, 1) : 0); let lo = 170, hi = 500; if (body(lo) + wheels <= SLT - 200) hi = lo; else while (hi - lo > 2) { const L = Math.round((lo + hi) / 2); if (body(L) + wheels <= SLT - 200) hi = L; else lo = L; }
    MLL.push(hi); meshes.push([c.name, R[0].nT, R[1]?.nT ?? 0, R[2]?.nT ?? 0, R[3].nT, hi, body(hi) + wheels]);
}
// (how large each is: half its width, how far it goes ahead and behind the middle of its axles, its height; the mirrors do not count)
const BOX = cars.flatMap((c) => { const V = [c.d.half, c.d.meshes[0]].flatMap((m) => m.V).filter((v) => v[1] > 250 && v[1] < 720), X = V.map((v) => Math.abs(v[0])).sort((a, b) => a - b), Z = V.map((v) => v[2]); return [X[Math.floor(X.length * 0.985)], Math.max(...Z), -Math.min(...Z), Math.max(...c.d.half.V.map((v) => v[1]))].map((x) => x / 1000); });
console.log(meshes.map((m) => m.join(' ')).join('\n'));
const texts = [W.text()], allJobs = [[...jobs]], nShared = images.length; tell('shared');
// ================ a circuit
const maps = [];
for (const name of MAPS) {
    begin(); set = readIx(path.join(HERE, 'out', name, 'p')); const CFG = JSON.parse(fs.readFileSync(path.join(HERE, 'maps', name + '.json'), 'utf8')), wd = JSON.parse(fs.readFileSync(path.join(HERE, 'out', name, 'world.json'), 'utf8')), N = wd.Tp.length, w = worlds[name], q = CFG.quality ?? {};
    job(12);
    // the middle line (12 columns)
    const COLS = [[wd.Tp.map((q) => q[0]), 100], [wd.Tp.map((q) => q[1]), 100], [wd.Ty, 1000], [wd.Tbank, 10000], [wd.Tkap, 100000], [wd.EeL, 100], [wd.EeR, 100], [wd.Egroove.map(() => 0), 100], [wd.EkL, 1], [wd.EkR, 1], [wd.EtL, 100], [wd.EtR, 100]];
    const cT = odds(CTX * 12); job(1, 12, N, 0, 0, 0, 0, cT); { const I = COLS.map(([v, s]) => v.map((x) => Math.round(x * s))); for (let i = 0; i < N; i++) I.forEach((v, c) => { const a = i > 0 ? v[i - 1] : 0, b = i > 1 && c < 5 ? v[i - 2] : a; W.sig(cT + CTX * c, v[i] - (2 * a - b)); }); } mark('line');
    // pictures of one number
    const ONE = [['height', q.height ?? 0.16, 0], ['farheight', q.farheight ?? 2.6, 0], ['paved', 26, 0.2], ['sand', 26, 0.2]]; let top = 0;
    for (const [n, qq, s] of ONE) { const c = odds(PLANE), a = raw(n); if (n !== 'paved' && n !== 'sand') for (const v of a) top = Math.max(top, v); job(2, ONE.findIndex((o) => o[0] === n), set.ix[n].w, set.ix[n].h, qq, 0, s, c); note(n, a, plane(W, c, a, set.ix[n].w, set.ix[n].h, qq, s)); mark(n); }
    job(8, 0); cY = [odds(PLANE)]; cC = [odds(PLANE)]; const at = images.length, lg = long[1]; colour('albedo', q.albedo ?? 11.8, q.albedoC ?? 11, 0, 0.3, 1); mark('albedo'); colour('farcol', q.farcol ?? 31, q.farcolC ?? 52, 0, 0.3, 1); mark('farcol'); if (name !== MAPS[0]) images.length = at; long[1] = lg;
    // what stands there: parts, then trees
    const cP = odds(PARTODDS), no = (i) => w.no[i] + 1; const at0 = W.size; job(9, w.ops.length, 0, w.no[w.rubber] + 1, 0, 0, 0, cP); const R = write(W, cP, w, no); w.trees = R; mark('things'); job(10, R.length, 0, 0, 0, 0, 0, cP); job(11);
    const cW = odds(CTX * 4); { let l = [0, 0, 0, 0]; const Q = w.walls.map((w) => w.map((x) => Math.round(x * 100))); job(7, 0, Q.length, 0, 0, 0, 0, cW); for (const q of Q) { W.sig(cW, q[0] - l[2]); W.sig(cW + CTX, q[1] - l[3]); W.sig(cW + 2 * CTX, q[2] - q[0]); W.sig(cW + 3 * CTX, q[3] - q[1]); l = q; } } mark('walls');
    texts.push(W.text()); allJobs.push([...jobs]); maps.push({ name, title: CFG.title, info: CFG.info, n: N, step: wd.step, top: Math.ceil(top) + 2, look: CFG.look ?? {}, tris: expand(w).length, trees: R.length, letters: W.size }); console.log('heights off by', (Math.sqrt(65025 / 10 ** (psnr.height / 10))).toFixed(3), 'm;', maps.at(-1).tris, 'triangles,', R.length, 'trees'); tell(name + ' ' + (W.size / 1e6).toFixed(2) + ' M');
}
const sky = JSON.parse(fs.readFileSync(path.join(HERE, 'out/sky.json'), 'utf8')).map((s, i) => ({ sun: s.sun, E: s.E, top: IX['sky' + i].top, sh: s.sh, img: skyAt[i] }));
fs.writeFileSync(path.join(HERE, 'data/pack.json'), JSON.stringify({ texts, jobs: allJobs, images, nShared, mats: mats.map((m) => [m.k, m.g ?? 0, m.rough, m.metal, m.coat, ...m.col, m.img, m.name]), meshes, sky, maps, cars: cars.map((c) => ({ name: c.name, paint: CARS[c.name], wheels: c.d.wheels })), MLL, SLT, SLN, BOX, ctx: { all: most }, trees: { rgb: images.findIndex((i) => i[0] === 'tree0_rgb') + 1 } }));
console.log('texts', texts.map((t) => (t.length / 1e6).toFixed(2)).join(' + '), '=', (texts.reduce((a, t) => a + t.length, 0) / 1e6).toFixed(2), 'M letters;', images.length, 'images,', mats.length, 'materials, cars', meshes.map((m) => m[6]).join('+'), 'triangles');
