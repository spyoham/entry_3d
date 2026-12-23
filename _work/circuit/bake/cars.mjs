// The cars: out/cars/<uid>.* -> out/cars/<name>.pak.json: what is seen from outside only, fewer triangles, light from the sky at every corner,
// body and wheels apart, sizes as the real car's.   node bake/cars.mjs [name ...]
import fs from 'node:fs'; import path from 'node:path';
import { MeshoptSimplifier as S } from '../node_modules/meshoptimizer/meshopt_simplifier.js';
import { HERE, load, box } from './carlib.mjs'; import { build } from '../tools/bvh.mjs';
await S.ready;
// what a material is: k 0 as it is, 1 paint, 2 glass, 3 a lamp (g: which: 1 head, 2 tail and brake, 3 day light); tx: its picture's most pixels a side; w 1: turns with the wheel
const P = { paint: { k: 1, rough: 0.35, metal: 0 }, chrome: { col: [0.80, 0.81, 0.82], metal: 1, rough: 0.08 }, black: { col: [0.012, 0.012, 0.013], rough: 0.5 }, rubber: { col: [0.018, 0.018, 0.019], rough: 0.8 }, glass: { k: 2, col: [0.55, 0.60, 0.60] }, dark: { k: 2, col: [0.16, 0.17, 0.18] }, disc: { col: [0.36, 0.36, 0.37], metal: 1, rough: 0.35 } };
export const CARS = {
    p1: { uid: 'd805bec0', wb: 2.670, tyre: ['tires'], body: 27000, wheel: 4200, mats: {
        main_body: { k: 1, tx: 1024 }, wing: { k: 1, tx: 512 }, side_mirrors: { k: 1, tx: 256 }, Carbon: { tx: 256, rough: 0.35, col: [0.7, 0.7, 0.7] }, rims: { tx: 256, rough: 0.35, metal: 0 }, tires: { tx: 256, rough: 0.8 }, tire_logo: { tx: 256, rough: 0.7 },
        brake: { tx: 128, rough: 0.5, still: 1 }, disk: P.disc, disk_circles: { tx: 128, metal: 1, rough: 0.4 }, interior: { tx: 256, rough: 0.8 }, plastic: { tx: 128, rough: 0.6 }, windshieldwindows: P.dark, headlight_glass: { k: 2, col: [0.86, 0.88, 0.9] }, tail_light_glass: { k: 2, col: [0.7, 0.3, 0.25] },
        headlight_light: { k: 3, g: 1, col: [1, 1, 1] }, headlight_inside_strips: { k: 3, g: 3, col: [1, 1, 1] }, tail_light_light1: { k: 3, g: 2, col: [1, 0.05, 0.02] }, tail_light_light2: { k: 3, g: 2, col: [1, 0.05, 0.02] }, tail_light_light13: { k: 3, g: 2, col: [1, 0.05, 0.02] }, tail_light_light4: { k: 3, g: 2, col: [1, 0.05, 0.02] },
        back_extra_3_lights: { tx: 128, rough: 0.4 }, side_mirrors_glass: P.chrome, exhaust: P.chrome, back_body_metal: { tx: 256, rough: 0.5 } } },
    p930: { uid: '8568d9d1', wb: 2.272, tyre: ['930_tire'], body: 27000, wheel: 4200, drop: ['material_0', 'coat', '930_wunderbaum'], cut: (b) => b[1] > 1.42, mats: {
        paint: P.paint, '930_rim': { tx: 256, metal: 1, rough: 0.25 }, '930_tire': { tx: 256, rough: 0.8 }, '930_chromes': { tx: 256, metal: 1, rough: 0.2 }, '930_plastics': { tx: 512, rough: 0.6 }, '930_lights': { tx: 512, rough: 0.12, coat: 1 }, '930_lights_refraction': { k: 2, col: [0.8, 0.82, 0.84] }, black: P.black, glass: P.glass, plate: { tx: 256, rough: 0.4 }, '930_stickers': { tx: 128, rough: 0.5 } } },
    m3: { uid: '8fa21fe9', wb: 2.565, tyre: ['Material.018'], body: 27000, wheel: 7000, mats: {
        'Material.001': P.paint, 'Material.018': P.rubber, 'Material.009': { col: [0.62, 0.63, 0.64], metal: 1, rough: 0.28 }, 'Material.043': { col: [0.62, 0.63, 0.64], metal: 1, rough: 0.28 }, 'Material.044': P.black, 'Material.042': P.disc, 'Material.002': P.black, 'Material.012': P.chrome, 'Material.005': P.glass, 'Material.014': { k: 2, col: [0.6, 0.05, 0.04] }, 'Material.015': { k: 2, col: [0.85, 0.35, 0.03] }, 'Material.011': { k: 2, col: [0.9, 0.9, 0.9] }, Material: { k: 2, col: [0.85, 0.86, 0.88] }, 'Material.022': { k: 2, col: [0.85, 0.86, 0.88] }, 'Material.017': P.chrome, 'Material.013': P.chrome, 'Material.007': P.chrome, 'Material.026': P.disc, 'Material.016': { tx: 256, rough: 0.4 }, 'Material.029': { tx: 256, rough: 0.4 }, 'Material.003': P.black, 'Material.008': { col: [0.02, 0.02, 0.022], rough: 0.9 } } },
    r32: { uid: '8810e677', wb: 2.615, tyre: ['rubber'], body: 24000, wheel: 4600, mats: {
        car_paint: P.paint, rubber: { tx: 256, rough: 0.8 }, brake_disc: P.disc, brake_disc1: P.disc, wheel_metal: { col: [0.10, 0.075, 0.05], metal: 1, rough: 0.4 }, plastic: P.black, interior: { col: [0.025, 0.025, 0.028], rough: 0.85 }, metal: P.disc, logo1: P.chrome, chrome: P.chrome, 'nothing.': { col: [0.004, 0.004, 0.004], rough: 1 }, numberplate: { tx: 256, rough: 0.4 }, clear_glass: P.glass, orange_glass: { k: 2, col: [0.85, 0.35, 0.03] }, dark_red_glass: { k: 2, col: [0.45, 0.02, 0.02] }, red_glass: { k: 2, col: [0.65, 0.03, 0.03] }, misc: P.black, mirror: P.chrome, backlight_chrome: P.chrome, backlight: { k: 3, g: 2, tx: 128, col: [1, 1, 1] }, logo3: { col: [0.3, 0.02, 0.02], rough: 0.4 }, logo4: { col: [0.8, 0.8, 0.8], rough: 0.4 }, logo2: { col: [0.6, 0, 0.01], rough: 0.4 } } },
    c8: { uid: '790c40cc', wb: 2.722, turn: 1, tyre: ['Tire_Treads', 'Tire_Sidewall'], body: 28000, wheel: 4600, mats: {
        Body_Color: P.paint, Windshield: P.glass, Other_Glasses_than_Windshield: P.dark, Dark_Engine_View_Glass: P.dark, material: { tx: 256, metal: 1, rough: 0.3 }, Tire_Treads: { tx: 256, rough: 0.8 }, Tire_Sidewall: { tx: 256, rough: 0.75 }, Brake_Disc: { tx: 256, metal: 1, rough: 0.35 }, Misc: { tx: 256, rough: 0.5 }, Misc_2: { tx: 256, rough: 0.5, still: 1 }, Black: P.black, Plastic: P.black, Painted_Black: { col: [0.01, 0.01, 0.01], rough: 0.2, coat: 1 }, Engine_Cover: P.black, Invisible_Unimportant_Black: { col: [0.004, 0.004, 0.004], rough: 1 }, Interior: { tx: 256, rough: 0.7 }, Lights: { tx: 256, rough: 0.15, metal: 0 }, Day_Lights: { k: 3, g: 3, tx: 128, col: [1, 1, 1] }, Headlights: { k: 3, g: 1, tx: 128, col: [1, 1, 1] }, Taillights: { k: 3, g: 2, tx: 128, col: [1, 1, 1] }, Brake_Lights: { k: 3, g: 2, tx: 128, col: [1, 1, 1] }, Reverse_Lights: { tx: 128, rough: 0.2 }, Chrome: P.chrome, Mirror: P.chrome, Interior_Aluminium: P.disc, Aluminium: P.disc, Carbon_Fiber: { tx: 128, rough: 0.2 } } },
};
const avg = (pic) => { let r = 0, g = 0, b = 0; const n = pic.d.length / 4; for (let i = 0; i < pic.d.length; i += 4) { r += pic.d[i]; g += pic.d[i + 1]; b += pic.d[i + 2]; } return [r / n / 255, g / n / 255, b / n / 255]; };

/** Pictures of depth from all round -> f(x, y, z, nx, ny, nz): seen from anywhere, and the share of the sky it sees */
function views(tris, dirs, res) {
    const V = dirs.map((d) => {
        const up = Math.abs(d[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], c = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nz = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l); };
        const r = nz(c(up, d)), u = c(d, r); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        for (const t of tris) for (let i = 0; i < t.length; i += 3) { const x = t[i] * r[0] + t[i + 1] * r[1] + t[i + 2] * r[2], y = t[i] * u[0] + t[i + 1] * u[1] + t[i + 2] * u[2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        const W = Math.ceil((x1 - x0) / res) + 3, H = Math.ceil((y1 - y0) / res) + 3, Z = new Float32Array(W * H).fill(-1e9);
        for (const t of tris) for (let i = 0; i < t.length; i += 9) {
            const X = [], Y = [], D = []; for (let k = 0; k < 9; k += 3) { const a = t[i + k], b = t[i + k + 1], e = t[i + k + 2]; X.push((a * r[0] + b * r[1] + e * r[2] - x0) / res + 1); Y.push((a * u[0] + b * u[1] + e * u[2] - y0) / res + 1); D.push(a * d[0] + b * d[1] + e * d[2]); }
            const ar = (X[1] - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (Y[1] - Y[0]); if (Math.abs(ar) < 1e-9) continue;
            const a0 = Math.max(0, Math.ceil(Math.min(...X))), a1 = Math.min(W - 1, Math.floor(Math.max(...X))), b0 = Math.max(0, Math.ceil(Math.min(...Y))), b1 = Math.min(H - 1, Math.floor(Math.max(...Y)));
            for (let y = b0; y <= b1; y++) for (let x = a0; x <= a1; x++) { const w1 = ((x - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (y - Y[0])) / ar, w2 = ((X[1] - X[0]) * (y - Y[0]) - (x - X[0]) * (Y[1] - Y[0])) / ar; if (w1 < 0 || w2 < 0 || w1 + w2 > 1) continue; const z = D[0] + (D[1] - D[0]) * w1 + (D[2] - D[0]) * w2, q = y * W + x; if (z > Z[q]) Z[q] = z; }
        }
        return { d, r, u, x0, y0, W, H, Z };
    });
    return (x, y, z, nx, ny, nz, eps) => {
        let seen = 0, sum = 0, all = 0;
        for (const v of V) {
            const c = v.d[0] * nx + v.d[1] * ny + v.d[2] * nz; const w = Math.max(0, c);
            const px = Math.round((x * v.r[0] + y * v.r[1] + z * v.r[2] - v.x0) / res + 1), py = Math.round((x * v.u[0] + y * v.u[1] + z * v.u[2] - v.y0) / res + 1), D = x * v.d[0] + y * v.d[1] + z * v.d[2];
            const ok = px < 0 || py < 0 || px >= v.W || py >= v.H || D >= v.Z[py * v.W + px] - eps; if (ok) seen++;
            const sky = v.d[1] > 0 ? 1 : 0.35; all += w * sky; if (ok) sum += w * sky;
        }
        return [seen, all > 0 ? sum / all : 0.5];
    };
}
const sphere = (n, low) => { const o = []; for (let i = 0; i < n; i++) { const y = 1 - (2 * i + 1) / n; if (y < low) continue; const r = Math.sqrt(1 - y * y), a = i * 2.399963; o.push([Math.cos(a) * r, y, Math.sin(a) * r]); } return o; };

function shrink(groups, want) {
    // groups: [{ pos, nrm, uv, mat }] of loose triangles -> the same with fewer; one tolerance for all
    const M = groups.map((g) => {
        const n = g.pos.length / 3, key = new Map(), idx = new Uint32Array(n), P = [], A = [];
        for (let i = 0; i < n; i++) { const k = [Math.round(g.pos[i * 3] * 5000), Math.round(g.pos[i * 3 + 1] * 5000), Math.round(g.pos[i * 3 + 2] * 5000), Math.round(g.nrm[i * 3] * 30), Math.round(g.nrm[i * 3 + 1] * 30), Math.round(g.nrm[i * 3 + 2] * 30), g.tex ? Math.round(g.uv[i * 2] * 2000) : 0, g.tex ? Math.round(g.uv[i * 2 + 1] * 2000) : 0].join(); let j = key.get(k); if (j === undefined) { j = P.length / 3; key.set(k, j); P.push(g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]); A.push(g.nrm[i * 3], g.nrm[i * 3 + 1], g.nrm[i * 3 + 2], g.uv[i * 2], g.uv[i * 2 + 1]); } idx[i] = j; }
        return { g, idx, P: new Float32Array(P), A: new Float32Array(A) };
    });
    const run = (e) => M.map((m) => { const t = m.g.fine ? e * 0.4 : m.g.mat.k === 3 || m.g.mat.k === 2 ? e * 0.6 : e; const [ix] = S.simplifyWithAttributes(m.idx, m.P, 3, m.A, 5, [0.06, 0.06, 0.06, m.g.tex ? 0.5 : 0, m.g.tex ? 0.5 : 0], null, 0, t, m.g.fine ? ['ErrorAbsolute', 'Prune'] : ['ErrorAbsolute', 'Prune', 'Permissive']); return ix; });
    let lo = 0, hi = 0.03, best = null; const tot = (r) => r.reduce((a, x) => a + x.length / 3, 0);
    if (M.reduce((a, m) => a + m.idx.length / 3, 0) <= want) best = M.map((m) => m.idx); else for (let k = 0; k < 11; k++) { const e = (lo + hi) / 2, r = run(e); if (tot(r) > want) lo = e; else { hi = e; best = r; } }
    if (!best) best = run(0.05);
    return { err: hi, groups: M.map((m, i) => ({ mat: m.g.mat, idx: best[i], P: m.P, A: m.A })) };
}
/** Loose groups -> one indexed mesh in the order of its tree. */
function mesh(groups, sky) {
    const tri = []; for (const g of groups) for (let i = 0; i < g.idx.length; i += 3) { const a = g.idx[i], b = g.idx[i + 1], c = g.idx[i + 2]; if (a !== b && b !== c && a !== c) tri.push([g, a, b, c]); }
    const B = new Float64Array(tri.length * 6); tri.forEach(([g, ...v], i) => { for (let k = 0; k < 3; k++) { const x = v.map((j) => g.P[j * 3 + k]); B[i * 6 + k] = Math.min(...x); B[i * 6 + 3 + k] = Math.max(...x); } });
    const { order, shape, deep } = build(B, 4), key = new Map(), V = [], T = [];
    for (const o of order) { const [g, ...v] = tri[o], q = []; for (const j of v) {
        const p = [g.P[j * 3], g.P[j * 3 + 1], g.P[j * 3 + 2]], n = [g.A[j * 5], g.A[j * 5 + 1], g.A[j * 5 + 2]], l = Math.hypot(...n) || 1, m = n.map((x) => x / l), s = Math.abs(m[0]) + Math.abs(m[1]) + Math.abs(m[2]);
        let u = m[0] / s, w = m[1] / s; if (m[2] < 0) { const t = (1 - Math.abs(w)) * (u >= 0 ? 1 : -1); w = (1 - Math.abs(u)) * (w >= 0 ? 1 : -1); u = t; }
        const ao = Math.round(Math.min(1, sky(p[0] + m[0] * 0.012, p[1] + m[1] * 0.012, p[2] + m[2] * 0.012, m[0], m[1], m[2], 0.012)[1] * 1.08) * 15), tx = g.mat.tx ? 1 : 0;
        const r = [Math.round(p[0] * 2000), Math.round(p[1] * 2000), Math.round(p[2] * 2000), Math.round((u + 1) * 127), Math.round((w + 1) * 127), tx ? Math.round(g.A[j * 5 + 3] * 1024) : 0, tx ? Math.round(g.A[j * 5 + 4] * 1024) : 0, ao], k = r.join();
        let id = key.get(k); if (id === undefined) { id = V.length; key.set(k, id); V.push(r); } q.push(id); } T.push([...q, g.mat.id]); }
    return { V, T, shape, deep };
}
async function make(name) {
    const c = CARS[name], t0 = Date.now(), m = load(c.uid), flip = c.turn ? -1 : 1; const parts = m.parts.filter((p) => !(c.drop ?? []).includes(p.name) && p.tris > 0);
    const all = parts.filter((p) => p.tris > 2).reduce((b, p) => { const d = box(p.pos); return b.map((x, i) => (i < 3 ? Math.min(x, d[i]) : Math.max(x, d[i]))); }, [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]);
    const mx = (all[0] + all[3]) / 2, mz = (all[2] + all[5]) / 2, W = {};
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { let b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const p of parts) if (c.tyre.includes(p.name)) { const d = box(p.pos, (x, y, z) => (x - mx) * sx > 0 && (z - mz) * sz > 0); b = b.map((x, i) => (i < 3 ? Math.min(x, d[i]) : Math.max(x, d[i]))); } W[`${sx},${sz}`] = { c: [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2], r: (b[4] - b[1]) / 2, w: b[3] - b[0], y: b[1] }; }
    const wb = Math.abs(W['1,1'].c[2] - W['1,-1'].c[2]), k = c.wb / wb, cz = (W['1,1'].c[2] + W['1,-1'].c[2]) / 2, cx = (W['1,1'].c[0] + W['-1,1'].c[0]) / 2, y0 = Math.min(...Object.values(W).map((w) => w.y));
    const mv = (a) => { const o = new Float32Array(a.length); for (let i = 0; i < a.length; i += 3) { o[i] = (a[i] - cx) * k * flip; o[i + 1] = (a[i + 1] - y0) * k; o[i + 2] = (a[i + 2] - cz) * k * flip; } return o; }, tn = (a) => { const o = new Float32Array(a); for (let i = 0; i < a.length; i += 3) { o[i] *= flip; o[i + 2] *= flip; } return o; };
    const wh = Object.values(W).map((w) => ({ c: [(w.c[0] - cx) * k * flip, (w.c[1] - y0) * k, (w.c[2] - cz) * k * flip], r: w.r * k, w: w.w * k }));
    // (the wheels kept: the left ones, +x)
    const F = wh.find((w) => w.c[0] > 0 && w.c[2] > 0), R = wh.find((w) => w.c[0] > 0 && w.c[2] < 0);
    const mats = [], pics = [], bodyG = [], wheelG = [[], []];
    for (const p of parts) {
        const s = { k: 0, rough: Math.max(0.2, p.rough), metal: 0, ...(c.mats[p.name] ?? {}) }; if (!c.mats[p.name] && p.map >= 0) s.tx = 128;
        const mat = { id: mats.length, name: p.name, k: s.k, g: s.g ?? 0, rough: s.rough ?? 0.4, metal: s.metal ?? 0, coat: s.k === 1 || s.coat ? 1 : 0, col: s.col ?? (s.tx ? [1, 1, 1] : p.color.map((x) => Math.min(1, x))), tx: s.tx && p.map >= 0 ? s.tx : 0 };
        if (mat.tx) { const q = p.map + ':' + mat.tx; let j = pics.findIndex((x) => x.q === q); if (j < 0) { j = pics.length; const src = m.pic(p.map); let w = src.w, h = src.h; while (Math.max(w, h) > mat.tx) { w >>= 1; h >>= 1; } pics.push({ q, uid: c.uid, map: p.map, w: Math.max(8, w), h: Math.max(8, h), avg: avg(src) }); } mat.pic = j; }
        mats.push(mat);
        const pos = mv(p.pos), nrm = tn(p.nrm), uv = Float32Array.from(p.uv), G = [[], [], []];
        for (let i = 0; i < p.tris; i++) {
            const a = i * 9, xc = (pos[a] + pos[a + 3] + pos[a + 6]) / 3, yc = (pos[a + 1] + pos[a + 4] + pos[a + 7]) / 3, z = (pos[a + 2] + pos[a + 5] + pos[a + 8]) / 3;
            if (c.cut && c.cut([xc, yc, z])) continue;
            let to = 0; const far = Math.max(...[0, 3, 6].map((q) => Math.hypot(pos[a + q + 1] - F.c[1], pos[a + q + 2] - F.c[2]))), far2 = Math.max(...[0, 3, 6].map((q) => Math.hypot(pos[a + q + 1] - R.c[1], pos[a + q + 2] - R.c[2])));
            const inF = far < F.r * 1.012 && Math.abs(Math.abs(xc) - F.c[0]) < F.w * 0.8, inR = far2 < R.r * 1.012 && Math.abs(Math.abs(xc) - R.c[0]) < R.w * 0.8;
            if ((inF || inR) && !s.still && !/paint|body/i.test(p.name) && !(mat.k === 1)) { if (xc < 0) continue; to = inF ? 1 : 2; }
            G[to].push(i);
        }
        const take = (L, o) => { const g = { mat, tex: !!mat.tx, fine: mat.k === 1, pos: new Float32Array(L.length * 9), nrm: new Float32Array(L.length * 9), uv: new Float32Array(L.length * 6) }; L.forEach((i, j) => { for (let q = 0; q < 9; q++) { g.pos[j * 9 + q] = pos[i * 9 + q] - o[q % 3]; g.nrm[j * 9 + q] = nrm[i * 9 + q]; } let u0 = Math.floor(Math.min(uv[i * 6], uv[i * 6 + 2], uv[i * 6 + 4])), v0 = Math.floor(Math.min(uv[i * 6 + 1], uv[i * 6 + 3], uv[i * 6 + 5])); for (let q = 0; q < 6; q += 2) { g.uv[j * 6 + q] = uv[i * 6 + q] - u0; g.uv[j * 6 + q + 1] = uv[i * 6 + q + 1] - v0; } }); return g; };
        if (G[0].length) bodyG.push(take(G[0], [0, 0, 0])); if (G[1].length) wheelG[0].push(take(G[1], F.c)); if (G[2].length) wheelG[1].push(take(G[2], R.c));
    }
    const out = { name, uid: c.uid, wheels: [{ x: F.c[0], y: F.c[1], z: F.c[2], r: F.r, w: F.w }, { x: R.c[0], y: R.c[1], z: R.c[2], r: R.r, w: R.w }], mats, pics, meshes: [] };
    const jobs = [[bodyG, c.body, sphere(150, -0.12)], [wheelG[0], c.wheel, sphere(90, -1).filter((d) => d[0] > 0.12)], [wheelG[1], c.wheel, sphere(90, -1).filter((d) => d[0] > 0.12)]]; const info = [];
    for (const [groups, want, dirs] of jobs) {
        const solid = groups.filter((g) => g.mat.k !== 2).map((g) => g.pos), f = views(solid, dirs, want > 9000 ? 0.007 : 0.0025); let was = 0, is = 0;
        for (const g of groups) { const L = [], n = g.pos.length / 9; was += n; for (let i = 0; i < n; i++) { const p = g.pos, a = i * 9; let s = 0; const pt = (x, y, z) => { s = Math.max(s, f(x, y, z, 0, 1, 0, 0.005)[0]); }; pt((p[a] + p[a + 3] + p[a + 6]) / 3, (p[a + 1] + p[a + 4] + p[a + 7]) / 3, (p[a + 2] + p[a + 5] + p[a + 8]) / 3); for (let q = 0; q < 9 && s < 2; q += 3) pt(p[a + q], p[a + q + 1], p[a + q + 2]); if (s >= 2) L.push(i); } is += L.length;
            for (const [nm, w] of [['pos', 9], ['nrm', 9], ['uv', 6]]) { const o = new Float32Array(L.length * w); L.forEach((i, j) => o.set(g[nm].subarray(i * w, i * w + w), j * w)); g[nm] = o; } }
        const r = shrink(groups.filter((g) => g.pos.length), want), M = mesh(r.groups, f); out.meshes.push(M); info.push(`${was} -> seen ${is} -> ${M.T.length} (${(r.err * 1000).toFixed(1)} mm, ${M.V.length} corners, depth ${M.deep})`);
    }
    fs.writeFileSync(path.join(HERE, 'out/cars', name + '.pak.json'), JSON.stringify(out));
    const b = [0, 1, 2].map((q) => { let a = 1e9, e = -1e9; for (const v of out.meshes[0].V) { a = Math.min(a, v[q]); e = Math.max(e, v[q]); } return ((e - a) / 2000).toFixed(3); });
    console.log(name, 'box', b.join(' x '), 'track', (F.c[0] * 2).toFixed(2), (R.c[0] * 2).toFixed(2), 'r', F.r.toFixed(3), R.r.toFixed(3), '|', info.join(' | '), '|', pics.length, 'pictures', ((Date.now() - t0) / 1000).toFixed(1), 's');
}
for (const n of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(CARS)) await make(n);
