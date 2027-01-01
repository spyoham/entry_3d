// Everything the game begins with, written as long texts (../circuit/tools/codec.mjs) in the order in which src/ reads them: what all maps share (ground, skies, trees, the tanks' pictures and
// materials), a text for the tanks of every era, two for every map: its ground, what stands on it (tools/fetch_map.py, bake/land.py, bake/village.mjs).   -> data/pack.json
//   [TANK=1942~45:tiger1,t3485/1960~75@fulda:leo1,t62] (a / between the eras, their names before the :, with @ the map that belongs to it) [MAP=rauray,fulda] [PACK=pack] node bake/data.mjs
import { stopOf } from './stop.mjs';
import fs from 'node:fs'; import path from 'node:path'; import url from 'node:url';
import { Writer, plane, PLANE, CTX } from '../../circuit/tools/codec.mjs'; import { write, expand, PARTODDS } from '../../circuit/bake/ops.mjs';
import { triangles, MATS } from './parts.mjs'; import { weak, reach, barrelAt } from './weak.mjs'; import { tankText, TEXTODDS } from './way.mjs'; import { plane as flyer } from './planes.mjs'; import { write as writeBody } from './parts.mjs';
// (it writes data/pack.json: to be run, not to be loaded by another script)
if (path.basename(process.argv[1] ?? '') !== 'data.mjs') throw new Error('bake/data.mjs writes data/pack.json: run it, do not import it'); if (process.argv.length > 2) throw new Error('bake/data.mjs takes no arguments, only TANK= MAP= PACK= before it: it would write data/pack.json');
const HERE = path.join(path.dirname(url.fileURLToPath(import.meta.url)), '..'), CIRCUIT = path.join(HERE, '../circuit'), MAPS = (process.env.MAP ?? 'rauray,fulda,mojave').split(','), ERAT = [], ERAM = [], ERAS = (process.env.TANK ?? '1940~42@mojave:pz3j,pz4f2,t3476,kv1,matilda2,crusader3,b1bis,s35,m4a1,m3a1/1942~45@rauray:tiger1,pz4h,t3485,kv85,firefly,churchill7,arl44,m10,m4a3,m18/1944~54@fulda:pantherg,tiger2,is2,t54,centurion3,comet,amx13,bc25t,m26,m47/1955~75@fulda:leopard1,kpz70,t62,t64a,chieftain,conqueror,amx30,amx50,m60a1,m48a3/1980~95@mojave:leopard2,leopard2a5,t72b,t80u,challenger1,challenger2,leclerc,amx40,m1a1,m1a2').split('/').map((e) => { const [a, b] = e.split(':'); ERAT.push(b ? a.split('@')[0] : ''); ERAM.push(Math.max(0, MAPS.indexOf((b ? a : '').split('@')[1])) + 1); return (b ?? a).split(','); });
const readIx = (d) => ({ dir: d, ix: JSON.parse(fs.readFileSync(path.join(d, 'index.json'), 'utf8')) }), SKYPICS = readIx(path.join(CIRCUIT, 'out/p')), MINE = readIx(path.join(HERE, 'out/p')); let set = MINE;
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
// (three noises in one picture: each a plane of its own. As light and colours, the colours half as fine, the borders of the tanks' camouflage had steps like stairs)
function three(n, q, kind = 0, slope = 0.3) {
    const { w, h } = set.ix[n], a = raw(n); for (let k = 0; k < 3; k++) plane(W, (k ? cC : cY)[kind], Float64Array.from({ length: w * h }, (_, i) => a[i * 3 + k]), w, h, q, slope);
    images.push([n, w, h]); for (let a = w, b = h; a >= 2 && b >= 2 || a === w; a /= 2, b /= 2) long[0] += a * b; if (long[0] > 2 ** 24) throw new Error('pictures: ' + long); job(3, 2, w, h, q, q, slope, cY[kind], cC[kind]); return images.length;
}
// ================ what all maps share
begin(); cY = [odds(PLANE), odds(PLANE)]; cC = [odds(PLANE), odds(PLANE)]; const cN = odds(PLANE), GROUND = ['g_road', 'g_soil', 'g_grass', 'g_straw'];
for (const n of GROUND) { colour(n, 17.6, 37); mark('ground'); }
const bumps = (n, q) => { job(4, 0, 512, 512, q, 0, 0.35, cN); for (const k of ['_nx', '_nz']) plane(W, cN, raw(n + k), 512, 512, q, 0.35); };
for (const n of GROUND) { bumps(n, 34); mark('groundbumps'); }
const tkcam = three('tkcam', 14), tkgrime = three('tkgrime', 30); bumps('tkbump', 26); mark('tanks\' pictures'); const tkpuff = colour('tkpuff', 15, 15); mark('smoke');
set = SKYPICS; // (how much wider than its crown's own box a kind's picture is: what bake/trees.mjs says)
const WIDER = [1.1047, 1, 1, 1, 1.2312, 1];
const SKIES = [0, 1, 3], skyAt = SKIES.map((k) => { const r = colour('sky' + k, 0.72, 1.4, 1, 0.6); mark('skies'); return r; }); set = MINE;
const cA = odds(PLANE); for (const k of [0, 1, 2, 3, 4, 5]) { colour(`tree${k}_rgb`, 22.5, 43); job(5, k, 2048, 256, 50, 84, 0.4, cA); for (const [s, q] of [['_a', 50], ['_nx', 84], ['_ny', 84], ['_ao', 50]]) plane(W, cA, raw(`tree${k}${s}`), 2048, 256, q, 0.4); mark('trees'); }
// ---- materials: the tanks' (kind 5; the second number says which: src/shade.js), then the maps'
//            what, which, rough, metal, coat, colour
const TM = { paint: [5, 1, 0.62, 0, 0, [1, 1, 1]], cast: [5, 2, 0.66, 0, 0, [1, 1, 1]], weld: [5, 2, 0.6, 0, 0, [0.8, 0.8, 0.8]], steel: [5, 3, 0.42, 0.55, 0, [0.13, 0.125, 0.12]], track: [5, 4, 0.5, 0.45, 0, [0.12, 0.1, 0.085]], rubber: [5, 5, 0.85, 0, 0, [0.022, 0.021, 0.02]], wood: [5, 6, 0.8, 0, 0, [0.155, 0.118, 0.072]],
    rust: [5, 7, 0.9, 0.1, 0, [0.16, 0.07, 0.035]], cable: [5, 3, 0.5, 0.5, 0, [0.075, 0.07, 0.066]], glass: [5, 8, 0.08, 0, 0, [0.02, 0.03, 0.035]], black: [5, 9, 0.95, 0, 0, [0.004, 0.004, 0.004]], white: [5, 10, 0.7, 0, 0, [0.62, 0.61, 0.57]], dark: [5, 10, 0.7, 0, 0, [0.02, 0.02, 0.021]],
    cloth: [5, 10, 0.95, 0, 0, [0.15, 0.135, 0.085]], red: [5, 8, 0.12, 0, 0, [0.22, 0.012, 0.01]], amber: [5, 8, 0.12, 0, 0, [0.4, 0.12, 0.006]] };
if (Object.keys(TM).join() !== MATS.join()) throw new Error('the materials here and in parts.mjs differ');
const mats = Object.entries(TM).map(([name, [k, g, rough, metal, coat, col]]) => ({ k, g, rough, metal, coat, col, img: 0, name })), MN = Object.keys(TM);
const matNo = new Map(), wpic = {}, worlds = Object.fromEntries(MAPS.map((m) => [m, JSON.parse(fs.readFileSync(path.join(HERE, 'out', m, 'world.json'), 'utf8'))])), matOf = (m) => { const k = JSON.stringify([m.k, m.g, m.rough, m.metal, m.coat, m.col, m.tex]); if (!matNo.has(k)) { matNo.set(k, mats.length); if (m.tex && !wpic[m.tex]) wpic[m.tex] = colour('w_' + m.tex, 16, 28, 0, 0.3, 1); mats.push({ ...m, img: m.tex ? wpic[m.tex] : 0 }); } return matNo.get(k); };
for (const m of MAPS) worlds[m].no = worlds[m].mats.map(matOf); mark('worldpics');
const sharedLong = long[1], texts = [W.text()], allJobs = [[...jobs]], nShared = images.length; tell('shared'); const done = (n) => { texts.push(W.text()); allJobs.push([...jobs]); tell(n); };
// ---- the tanks: their parts, body by body; then the work lays a plain track round the wheels of each (for the far ones)
const tanks = [], info = [];
for (const [e, l] of ERAS.entries()) {
  begin(); job(12, 2); const cT = odds(TEXTODDS); let body = 0;
  for (const n of l) {
    const t = { id: n, ...(await import(`./${n}.mjs`)).default(MN) }; tanks.push(t); t.first = body + 1; tankText(W, cT, t, tanks.length, job); mark('tank ' + t.name); body += t.bodies.length + 1; info.push([t.name, t.bodies.reduce((a, b) => a + b.ops.length, 0), t.bodies.map((b) => b.ops.reduce((a, o) => a + triangles(o), 0))]);
  }
  // (the aeroplane over its battles, a bomb: the last two bodies; no track)
  { const p = flyer(parseInt(ERAT[e]) >= 1950, MN), cN = cT + TEXTODDS - CTX; job(6, p.bodies.length, 0, 0, 0, 0, cN, cT); for (const b of p.bodies) { W.num(cN, b.ops.length); writeBody(W, cT, b, (m) => m + 1); } mark('plane'); }
  done('era ' + (e + 1));
}
// (a line with fewer points: none farther than e from it)
// (the ways for the little map: the wide and the long ones, 260 points at most)
const few = () => { let S = null; return (r, i, all) => { if (!S) { let n = 0; S = new Set(all.map(([w, p], k) => [k, p.length, p.slice(1).reduce((s, q, j) => s + Math.hypot(q[0] - p[j][0], q[1] - p[j][1]), 0) * (w > 4.5 ? 4 : w > 4 ? 1.5 : w > 3 ? 1 : 0.5)]).sort((a, b) => b[2] - a[2]).filter((q) => (n += q[1]) <= 260).map((q) => q[0])); } return S.has(i); }; };
// (the pieces of a line inside the 2048 m of the map)
const inBox = (p) => { const out = []; let c = null; for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]]; let t0 = 0, t1 = 1; for (const k of [0, 1]) { const d = b[k] - a[k]; if (Math.abs(d) < 1e-9) { if (a[k] < 0 || a[k] > 2048) t1 = -1; continue; } const u = (0 - a[k]) / d, v = (2048 - a[k]) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); } if (t1 <= t0) { c = null; continue; } const at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; if (!c || t0 > 0) out.push(c = [at(t0)]); c.push(at(t1)); if (t1 < 1) c = null; } return out; };
const fewer = (p, e) => { if (p.length < 3) return p; const [a, b] = [p[0], p.at(-1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; let m = 0, k = 0; for (let i = 1; i < p.length - 1; i++) { const d = Math.abs((p[i][0] - a[0]) * dz - (p[i][1] - a[1]) * dx) / l; if (d > m) { m = d; k = i; } } return m < e ? [a, b] : [...fewer(p.slice(0, k + 1), e), ...fewer(p.slice(k), e).slice(1)]; };
// ================ a map
const maps = [], hil = (x, y) => { let d = 0; for (let s = 16384; s > 0; s >>= 1) { const rx = x & s ? 1 : 0, ry = y & s ? 1 : 0; d = d * 4 + ((3 * rx) ^ ry); if (!ry) { if (rx) { x = 32767 - x; y = 32767 - y; } [x, y] = [y, x]; } } return d; };
for (const name of MAPS) {
    begin(); long[1] = sharedLong; set = readIx(path.join(HERE, 'out', name, 'p')); const CFG = JSON.parse(fs.readFileSync(path.join(HERE, 'maps', name + '.json'), 'utf8')), w = worlds[name], q = CFG.quality ?? {}; job(12, 1); let top = 0, fog = null;
    const ONE = [['height', q.height ?? 0.12, 0], ['farheight', q.farheight ?? 2.2, 0], ['paved', 26, 0.2], ['soil', 26, 0.2], ['grow', 20, 0.2]];
    for (const [i, [n, qq, s]] of ONE.entries()) { const c = odds(PLANE), a = raw(n); if (i < 2) for (const v of a) top = Math.max(top, v); if (i === 0) { const s = Float32Array.from(a).sort(), at = (p) => s[Math.floor(p * (s.length - 1))]; fog = [at(0.1), (at(0.9) - at(0.1)) * 0.4].map((v) => Math.round(v * 10) / 10); } job(2, i, set.ix[n].w, set.ix[n].h, qq, 0, s, c); plane(W, c, a, set.ix[n].w, set.ix[n].h, qq, s); mark(n); }
    job(8, 0); cY = [odds(PLANE)]; cC = [odds(PLANE)]; colour('albedo', q.albedo ?? 11.8, q.albedoC ?? 11, 0, 0.3, 1); mark('albedo'); colour('farcol', q.farcol ?? 31, q.farcolC ?? 52, 0, 0.3, 1); mark('farcol'); done(name + ', its ground'); begin(); job(12, 3);
    // what stands in the way of a tank
    const cB = odds(CTX * 7); job(7, w.blocks.length, 0, 0, 0, 0, 0, cB); { let x = 0, z = 0; for (const b of w.blocks) { W.sig(cB, b[0] - x); W.sig(cB + CTX, b[1] - z); x = b[0]; z = b[1]; W.num(cB + CTX * 2, b[2]); W.num(cB + CTX * 3, b[3]); W.sig(cB + CTX * 4, b[4]); W.num(cB + CTX * 5, b[5]); W.num(cB + CTX * 6, b[6] ?? 0); } } mark('blocks');
    const cP = odds(PARTODDS); job(9, w.ops.length, 0, 0, 0, 0, 0, cP); write(W, cP, { ...w, trees: [] }, (i) => w.no[i] + 1); mark('things');
    // (what is left of the houses that fall down: a [4] before each of them)
    if (w.ruins?.length) { const c = odds(PARTODDS), no = new Map(), shapes = [], ops = w.ruins.flatMap((r) => [[4], ...r]).map((o) => { if (o[0] !== 0) return o; if (!no.has(o[1])) { no.set(o[1], shapes.length); shapes.push(w.shapes[o[1]]); } return [0, no.get(o[1]), ...o.slice(2)]; }); job(9, ops.length, 1, 0, 0, 0, 0, c); write(W, c, { ...w, shapes, ops, trees: [] }, (i) => w.no[i] + 1); mark('ruins'); }
    // the trees, along a curve that fills the place, so that the next one is near (places in decimetres from (-256, -256))
    const cR = odds(CTX * 20), R = w.trees.map(([x, z, k, hw, h]) => [x + 2560, z + 2560, k, Math.round(hw * WIDER[k]), h]).map((r) => [hil(r[0], r[1]), r]).sort((a, b) => a[0] - b[0]).map((r) => r[1]); job(10, R.length, 0, 0, 0, 0, 0, cR);
    { let l = [0, 0, 0]; for (const r of R) { W.num(cR + CTX * l[2], r[2]); W.sig(cR + CTX * 6, r[0] - l[0]); W.sig(cR + CTX * 7, r[1] - l[1]); W.num(cR + CTX * (8 + r[2]), r[3]); W.sig(cR + CTX * (14 + r[2]), Math.round(r[4] / r[3] * 8) - 12); l = r; } } mark('trees'); job(11);
    maps.push({ name, title: CFG.title, info: CFG.info, goal: CFG.goal, top: Math.ceil(top) + 2, fog, look: CFG.look ?? {}, fight: CFG.fight, roads: JSON.parse(fs.readFileSync(path.join(HERE, 'out', name, 'roads.json'), 'utf8')).flatMap(([w, p]) => inBox(p).map((q) => [w, fewer(q, 5)])).filter(few()), tris: expand(w).length, fall: w.ruins?.length ?? 0, left: w.ruins ? expand({ ...w, ops: w.ruins.flat() }).length : 0, trees: R.length, blocks: w.blocks.length, letters: W.size }); done(name);
}
const sky = JSON.parse(fs.readFileSync(path.join(CIRCUIT, 'out/sky.json'), 'utf8')), skies = SKIES.map((k, i) => ({ sun: sky[k].sun, E: sky[k].E, top: SKYPICS.ix['sky' + k].top, sh: sky[k].sh, img: skyAt[i] }));
const plain = tanks.map((t) => ({ id: t.id, name: t.name, first: t.first, way: { z: t.way.z, y: t.way.y }, links: t.links, pitch: t.pitch, x: t.x, wheels: t.wheels, wheelR: t.wheelR, turret: t.turret, gun: t.gun, sprocket: t.sprocket, idler: t.idler, wide: t.wide, link2: t.bodies.length - 1, origins: t.bodies.map((b) => b.o),
    paint: t.paint, inside: t.inside, weak: t.inside ? [...weak(t)] : undefined, reach: reach(t), spec: t.spec, elev: t.elev, stop: stopOf(t), muzzle: t.muzzle, barrel: barrelAt(t), sight: t.sight, eye: t.eye, mg: t.mg, exhaust: t.exhaust, about: t.about }));
const OUT = path.join(HERE, 'data', (process.env.PACK ?? 'pack') + '.json'); fs.writeFileSync(OUT, JSON.stringify({ texts, jobs: allJobs, images, nShared, mats: mats.map((m) => [m.k, m.g ?? 0, m.rough, m.metal, m.coat, ...m.col, m.img, m.name]), sky: skies, maps, eras: ERAS.map((l) => l.length), eraNames: ERAT, eraMaps: ERAM, jets: ERAT.map((t) => (parseInt(t) >= 1950 ? 1 : 0)), tanks: plain, ctx: { all: most }, trees: { rgb: images.findIndex((i) => i[0] === 'tree0_rgb') + 1 }, tk: { cam: tkcam, grime: tkgrime, bump: 4 * 349524, puff: tkpuff } }));
for (const [n, p, t] of info) console.log(n, p, 'parts,', t.reduce((a, b) => a + b, 0), 'triangles:', t.join(' ')); console.log('texts', texts.map((t) => (t.length / 1e6).toFixed(2)).join(' + '), 'M letters;', images.length, 'images,', mats.length, 'materials,', maps.map((m) => `${m.name}: ${m.tris} triangles (${m.left} of ${m.fall} ruins), ${m.trees} trees, ${m.blocks} blocks`).join('; '));
