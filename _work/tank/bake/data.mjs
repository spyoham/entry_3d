// Everything the test begins with, written as long texts (../circuit/tools/codec.mjs) in the order in which src/ reads them: what all maps share (ground, skies, trees, the tanks' pictures and parts),
// then a map (for now one that is there already: the hills of ../circuit's RBR).   -> data/pack.json
import fs from 'node:fs'; import path from 'node:path'; import url from 'node:url';
import { Writer, plane, PLANE, CTX } from '../../circuit/tools/codec.mjs'; import { write, expand, PARTODDS } from '../../circuit/bake/ops.mjs';
import { write as writeTank, TANKODDS, triangles } from './parts.mjs'; import tiger from './tiger1.mjs'; import t3485 from './t3485.mjs';
const HERE = path.join(path.dirname(url.fileURLToPath(import.meta.url)), '..'), CIRCUIT = path.join(HERE, '../circuit'), MAPS = [process.env.MAP ?? 'rbr'];
const readIx = (d) => ({ dir: d, ix: JSON.parse(fs.readFileSync(path.join(d, 'index.json'), 'utf8')) }), SHARED = readIx(path.join(CIRCUIT, 'out/p')), MINE = readIx(path.join(HERE, 'out/p')); let set = SHARED;
const raw = (n) => { const b = fs.readFileSync(path.join(set.dir, n + '.bin')); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
let W, ctx, jobs, size, was, most = 0; const begin = () => { W = new Writer(); ctx = 1; jobs = []; size = {}; was = 0; };
const odds = (n) => { const c = ctx; ctx += n; most = Math.max(most, ctx); return c; }, mark = (n) => { size[n] = (size[n] ?? 0) + W.size - was; was = W.size; }, job = (...a) => jobs.push([...a, 0, 0, 0, 0, 0, 0, 0, 0, 0].slice(0, 9));
const tell = (n) => console.log(n + ':', Object.entries(size).map(([k, v]) => `${k} ${(v / 1000).toFixed(1)}K`).join(', '));
const images = [], long = [0, 0]; let cY, cC;
function colour(n, qy, qc, kind = 0, slope = 0.3, list = 0) {
    const { w, h } = set.ix[n], a = raw(n), Y = new Float64Array(w * h), B = new Float64Array(w * h / 4), R = new Float64Array(w * h / 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, r = a[i * 3], g = a[i * 3 + 1], b = a[i * 3 + 2], l = 0.299 * r + 0.587 * g + 0.114 * b, j = (y >> 1) * (w >> 1) + (x >> 1); Y[i] = l; B[j] += (b - l) / 4; R[j] += (r - l) / 4; }
    plane(W, cY[kind], Y, w, h, qy, slope); const sc = slope / (1 + list); plane(W, cC[kind], B, w / 2, h / 2, qc, sc); plane(W, cC[kind], R, w / 2, h / 2, qc, sc); images.push([n, w, h]); for (let a = w, b = h; a >= 2 && b >= 2 || a === w; a /= 2, b /= 2) long[list] += a * b; if (long[list] > 2 ** 24) throw new Error('pictures: ' + long); job(3, list, w, h, qy, qc, slope, cY[kind], cC[kind]); return images.length;
}
// ================ what all maps share
begin(); const IX = SHARED.ix; cY = [odds(PLANE), odds(PLANE)]; cC = [odds(PLANE), odds(PLANE)]; const cN = odds(PLANE), GROUND = ['asphalt', 'sandtex', 'grasstex', 'greentex'];
for (const n of GROUND) { colour(n, 17.6, 37); mark('ground'); }
const bumps = (n, q) => { job(4, 0, 512, 512, q, 0, 0.35, cN); for (const k of ['_nx', '_nz']) plane(W, cN, raw(n + k), 512, 512, q, 0.35); };
for (const n of GROUND) { bumps(n, 34); mark('groundbumps'); }
set = MINE; const tkcam = colour('tkcam', 14, 14), tkgrime = colour('tkgrime', 22, 24); bumps('tkbump', 26); mark('tanks\' pictures'); const tkpuff = colour('tkpuff', 15, 15); mark('smoke'); set = SHARED;
const SKIES = [0, 1, 2, 3], skyAt = SKIES.map((k) => { const r = colour('sky' + k, 0.95, 1.6, 1, 0.7); mark('skies'); return r; });
const cA = odds(PLANE); for (const k of [0, 1, 2, 3, 4]) { colour(`tree${k}_rgb`, 22.5, 43); job(5, k, 2048, 256, 50, 84, 0.4, cA); for (const [s, q] of [['_a', 50], ['_nx', 84], ['_ny', 84], ['_ao', 50]]) plane(W, cA, raw(`tree${k}${s}`), 2048, 256, q, 0.4); mark('trees'); }
// ---- materials: the tanks' (kind 5; the second number says which: src/shade.js), then the map's
//            what, which, rough, metal, coat, colour
const TM = { paint: [5, 1, 0.62, 0, 0, [1, 1, 1]], cast: [5, 2, 0.66, 0, 0, [1, 1, 1]], weld: [5, 2, 0.6, 0, 0, [0.8, 0.8, 0.8]], steel: [5, 3, 0.42, 0.55, 0, [0.13, 0.125, 0.12]], track: [5, 4, 0.5, 0.45, 0, [0.12, 0.1, 0.085]], rubber: [5, 5, 0.85, 0, 0, [0.022, 0.021, 0.02]], wood: [5, 6, 0.7, 0, 0, [0.24, 0.135, 0.06]],
    rust: [5, 7, 0.9, 0.1, 0, [0.16, 0.07, 0.035]], cable: [5, 3, 0.5, 0.5, 0, [0.075, 0.07, 0.066]], glass: [5, 8, 0.08, 0, 0, [0.02, 0.03, 0.035]], black: [5, 9, 0.95, 0, 0, [0.004, 0.004, 0.004]], white: [5, 10, 0.7, 0, 0, [0.62, 0.61, 0.57]], dark: [5, 10, 0.7, 0, 0, [0.02, 0.02, 0.021]] };
const mats = Object.entries(TM).map(([name, [k, g, rough, metal, coat, col]]) => ({ k, g, rough, metal, coat, col, img: 0, name })), MN = Object.keys(TM);
const matNo = new Map(), wpic = {}, worlds = Object.fromEntries(MAPS.map((m) => [m, JSON.parse(fs.readFileSync(path.join(CIRCUIT, 'out', m, 'world.pak.json'), 'utf8'))])), matOf = (m) => { const k = JSON.stringify([m.k, m.g, m.rough, m.metal, m.coat, m.col, m.tex]); if (!matNo.has(k)) { matNo.set(k, mats.length); if (m.tex && !wpic[m.tex]) wpic[m.tex] = colour('w_' + m.tex, 16, 28, 0, 0.3, 1); mats.push({ ...m, img: m.tex ? wpic[m.tex] : 0 }); } return matNo.get(k); };
for (const m of MAPS) worlds[m].no = worlds[m].mats.map(matOf); mark('worldpics');
// ---- the tanks: their parts, body by body; then the work lays a plain track round the wheels of each (for the far ones)
const tanks = [tiger(MN), t3485(MN)], cT = odds(TANKODDS), info = []; let body = 0;
for (const [i, t] of tanks.entries()) {
    t.first = body + 1; for (const b of t.bodies) { job(6, b.ops.length, body + 1, 0, 0, 0, 0, cT); writeTank(W, cT, b, (m) => m + 1); body++; } mark('tank ' + t.name);
    job(6, 0, body + 1, i + 1); body++; info.push([t.name, t.bodies.reduce((a, b) => a + b.ops.length, 0), t.bodies.map((b) => b.ops.reduce((a, o) => a + triangles(o), 0))]);
}
const texts = [W.text()], allJobs = [[...jobs]], nShared = images.length; tell('shared');
// ================ a map
const maps = [];
for (const name of MAPS) {
    begin(); set = readIx(path.join(CIRCUIT, 'out', name, 'p')); const CFG = JSON.parse(fs.readFileSync(path.join(CIRCUIT, 'maps', name + '.json'), 'utf8')), wd = JSON.parse(fs.readFileSync(path.join(CIRCUIT, 'out', name, 'world.json'), 'utf8')), N = wd.Tp.length, w = worlds[name], q = CFG.quality ?? {}; job(12);
    const COLS = [[wd.Tp.map((q) => q[0]), 100], [wd.Tp.map((q) => q[1]), 100], [wd.Ty, 1000], [wd.Tbank, 10000], [wd.Tkap, 100000], [wd.EeL, 100], [wd.EeR, 100], [wd.Egroove.map(() => 0), 100], [wd.EkL, 1], [wd.EkR, 1], [wd.EtL, 100], [wd.EtR, 100]];
    const cL = odds(CTX * 12); job(1, 12, N, 0, 0, 0, 0, cL); { const I = COLS.map(([v, s]) => v.map((x) => Math.round(x * s))); for (let i = 0; i < N; i++) I.forEach((v, c) => { const a = i > 0 ? v[i - 1] : 0, b = i > 1 && c < 5 ? v[i - 2] : a; W.sig(cL + CTX * c, v[i] - (2 * a - b)); }); } mark('line');
    const ONE = [['height', q.height ?? 0.16, 0], ['farheight', q.farheight ?? 2.6, 0], ['paved', 26, 0.2], ['sand', 26, 0.2]]; let top = 0;
    for (const [n, qq, s] of ONE) { const c = odds(PLANE), a = raw(n); if (n !== 'paved' && n !== 'sand') for (const v of a) top = Math.max(top, v); job(2, ONE.findIndex((o) => o[0] === n), set.ix[n].w, set.ix[n].h, qq, 0, s, c); plane(W, c, a, set.ix[n].w, set.ix[n].h, qq, s); mark(n); }
    job(8, 0); cY = [odds(PLANE)]; cC = [odds(PLANE)]; colour('albedo', q.albedo ?? 11.8, q.albedoC ?? 11, 0, 0.3, 1); mark('albedo'); colour('farcol', q.farcol ?? 31, q.farcolC ?? 52, 0, 0.3, 1); mark('farcol');
    // (no wire netting: this program for the card knows none)
    const net = new Set(w.mats.map((m, i) => (m.k === 4 ? i : -1))), ops = w.ops.filter((o) => !net.has(o[0] === 0 ? w.shapes[o[1]][0] : o[0] === 3 ? -9 : o[1])), used = [...new Set(ops.filter((o) => o[0] === 0).map((o) => o[1]))].sort((a, b) => a - b), re = new Map(); const ww = { ...w, shapes: [], ops: ops.map((o) => { if (o[0] !== 0) return o; if (!re.has(o[1])) { re.set(o[1], re.size); } return [0, re.get(o[1]), ...o.slice(2)]; }) }; for (const i of re.keys()) ww.shapes.push(w.shapes[i]); void used;
    const cP = odds(PARTODDS); job(9, ww.ops.length, 0, w.no[w.rubber] + 1, 0, 0, 0, cP); const R = write(W, cP, ww, (i) => w.no[i] + 1); ww.trees = R; mark('things'); job(10, R.length, 0, 0, 0, 0, 0, cP); job(11);
    texts.push(W.text()); allJobs.push([...jobs]); maps.push({ name, title: CFG.title, info: CFG.info, n: N, step: wd.step, top: Math.ceil(top) + 2, look: CFG.look ?? {}, tris: expand(ww).length, trees: R.length, letters: W.size }); tell(name);
}
const sky = JSON.parse(fs.readFileSync(path.join(CIRCUIT, 'out/sky.json'), 'utf8')).map((s, i) => ({ sun: s.sun, E: s.E, top: IX['sky' + i].top, sh: s.sh, img: skyAt[i] }));
const plain = tanks.map((t) => ({ name: t.name, first: t.first, way: { z: t.way.z, y: t.way.y }, links: t.links, pitch: t.pitch, x: t.x, wheels: t.wheels, wheelR: t.wheelR, turret: t.turret, gun: t.gun, sprocket: t.sprocket, idler: t.idler, wide: t.wide, link2: t.bodies.length - 1, origins: t.bodies.map((b) => b.o) }));
fs.writeFileSync(path.join(HERE, 'data/pack.json'), JSON.stringify({ texts, jobs: allJobs, images, nShared, mats: mats.map((m) => [m.k, m.g ?? 0, m.rough, m.metal, m.coat, ...m.col, m.img, m.name]), sky, maps, tanks: plain, ctx: { all: most }, trees: { rgb: images.findIndex((i) => i[0] === 'tree0_rgb') + 1 }, tk: { cam: tkcam, grime: tkgrime, bump: 4 * 349524, puff: tkpuff } }));
for (const [n, p, t] of info) console.log(n, p, 'parts,', t.reduce((a, b) => a + b, 0), 'triangles:', t.join(' ')); console.log('texts', texts.map((t) => (t.length / 1e6).toFixed(2)).join(' + '), 'M letters;', images.length, 'images,', mats.length, 'materials');
