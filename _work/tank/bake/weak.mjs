// Where a gunner has to aim at a tank, worked out from its plates: node bake/weak.mjs tiger1,t3485   (to look at it); weak(tank) -> the numbers of the table WEK (build.mjs)
//   For seven directions from which it is shot at (0 from ahead, 30, 60 .. 180 from behind; its left side: the other one is the mirror of it), three places each: the hull from near by, the hull from afar, the turret.
//   Each place: how far it is aside of the tank's middle as the gunner sees it (cm, + towards the tank's bow when he looks at its left side), how high (cm), and how much a shell has to go through there (mm, straight; 999: no way in):
//   so much that seven of ten shells go through that come to lie round the place as closely as that gunner shoots.
import path from 'node:path'; import url from 'node:url'; import { mesh } from './mesh.mjs'; import { MATS } from './parts.mjs'; import { before } from './armour.mjs';
export const SECTORS = 7, WEN = SECTORS * 9;
const PX = 50, WORTH = { ammo: 3, commander: 2, gunner: 2, loader: 2, driver: 2, radio: 2, engine: 1, gearbox: 1, fuel: 1, breech: 1, traverse: 0.5, apart: 1.5 };
/** the tank seen from ang degrees (only some of its bodies): for every square of 5 cm what stands in the way */
function seen(tris, ang, slant) {
    const s = Math.sin(ang * Math.PI / 180), c = Math.cos(ang * Math.PI / 180), w = [s, 0, c], u = [-c, 0, s], P = [];
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const t of tris) { const k = t.n[0] * w[0] + t.n[2] * w[2]; if (k < 0.02 || t.a <= 0) continue; const q = [0, 3, 6].map((i) => [(t.v[i] * u[0] + t.v[i + 2] * u[2]) / PX, t.v[i + 1] / PX, t.v[i] * w[0] + t.v[i + 2] * w[2]]); for (const p of q) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); } P.push([q, k, t.a, t.e]); }
    x0 = Math.floor(x0); y0 = Math.floor(y0); const W = Math.ceil(x1) - x0 + 1, H = Math.ceil(y1) - y0 + 1, px = Array.from({ length: W * H }, () => []);
    for (const [[a, b, d], k, mm, once] of P) {
        const D = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]); if (Math.abs(D) < 1e-6) continue;
        // (as src/shell.js counts it: worth more the more it slants, nothing gets in beyond about 70 degrees)
        const eq = k < (slant < 1.2 ? 0.2 : 0.34) && mm > 11 ? 900 : once ? mm : mm / k ** slant;
        for (let y = Math.max(y0, Math.floor(Math.min(a[1], b[1], d[1]))); y <= Math.max(a[1], b[1], d[1]); y++) for (let x = Math.max(x0, Math.floor(Math.min(a[0], b[0], d[0]))); x <= Math.max(a[0], b[0], d[0]); x++) { const e = ((x + .5 - a[0]) * (d[1] - a[1]) - (y + .5 - a[1]) * (d[0] - a[0])) / D, f = ((b[0] - a[0]) * (y + .5 - a[1]) - (b[1] - a[1]) * (x + .5 - a[0])) / D; if (e < -1e-9 || f < -1e-9 || e + f > 1 + 1e-9) continue; const o = (y - y0) * W + x - x0; if (px[o]) px[o].push([a[2] + (b[2] - a[2]) * e + (d[2] - a[2]) * f, eq, mm]); }
    }
    return { W, H, x0, y0, u, w, T: px.map((q) => (q.length ? before(q.sort((a, b) => b[0] - a[0])) : -1)) };
}
/** the best place in it for a gunner whose shells lie so far (m) round where he aims */
function best(v, tank, bodies, spread, ang) {
    const { W, H, x0, y0, u, T } = v, s = Math.abs(Math.sin(ang * Math.PI / 180)), c = Math.abs(Math.cos(ang * Math.PI / 180)), val = new Float32Array(W * H), by = new Uint8Array(W * H), top = tank.way.y ? Math.max(...tank.way.y) : 900;
    // what it is worth: something that matters behind it (as wide as the box looks from there)
    for (const [what, where, x, y, z, hx, hy, hz] of tank.inside) { if (!bodies.includes(where)) continue; const m = (x * u[0] + z * u[2]) / PX, r = (hx * c + hz * s) / PX;
        // (within 30 cm of it: what comes in there still throws its splinters that way)
        for (let j = Math.max(0, Math.floor((y - hy) / PX) - y0 - 6); j <= Math.min(H - 1, (y + hy) / PX - y0 + 6); j++) for (let i = Math.max(0, Math.floor(m - r) - x0 - 6); i <= Math.min(W - 1, m + r - x0 + 6); i++) by[j * W + i] = 1;
        for (let j = Math.max(0, Math.floor((y - hy) / PX) - y0); j <= Math.min(H - 1, (y + hy) / PX - y0); j++) for (let i = Math.max(0, Math.floor(m - r) - x0); i <= Math.min(W - 1, m + r - x0); i++) val[j * W + i] += WORTH[what] ?? 0; }
    const mm = T.map((t, i) => { if (t < 0) return 9999; let q = t; if (val[i] === 0) q += by[i] ? 60 : 450; else if (val[i] < 2) q += 15; if (ang > 40 && ang < 140 && bodies.includes('hull') && ((Math.floor(i / W) + y0) * PX) < 950) q += 22; return Math.min(q, 999); });
    const R = Math.ceil(spread * 2000 / PX), K = []; for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const g = Math.exp(-(i * i + j * j) * (PX / 1000 / spread) ** 2 / 2); if (g > 0.05) K.push([i, j, g]); } const all = K.reduce((a, k) => a + k[2], 0);
    let b = [1e9, 0, 0]; for (let j = 1; j < H - 1; j += 2) for (let i = 1; i < W - 1; i += 2) {
        if (T[j * W + i] < 0) continue; const l = K.map(([di, dj, g]) => { const x = i + di, y = j + dj; return [x < 0 || y < 0 || x >= W || y >= H ? 9999 : mm[y * W + x], g]; }).sort((p, q) => p[0] - q[0]); let sum = 0, t = 9999; for (const [m, g] of l) { sum += g; if (sum >= 0.7 * all) { t = m; break; } }
        if (t < b[0] - 0.5) b = [t, i, j];
    }
    return b[0] > 990 ? null : [Math.round((b[1] + x0 + 0.5) * PX / 10), Math.round((b[2] + y0 + 0.5) * PX / 10), Math.round(b[0])];
}
/** how many mm ahead of the trunnions the bare barrel begins: where what moves with the gun is first thinner than 14 cm round its axis (tank.barrel says it itself, if it has to) */
export function barrelAt(tank) {
    const r = new Float64Array(80), [gx, gy, gz] = tank.gun; if (tank.barrel) return tank.barrel;
    for (const t of mesh(tank, [2])) for (let i = 0; i < 3; i++) { const p = t.v.slice(i * 3, i * 3 + 3), q = t.v.slice((i + 1) % 3 * 3, (i + 1) % 3 * 3 + 3), n = Math.max(1, Math.ceil(Math.abs(p[2] - q[2]) / 40)); for (let k = 0; k <= n; k++) { const v = p.map((a, j) => a + (q[j] - a) * k / n), b = Math.floor((v[2] - gz) / 50); if (b >= 0 && b < 80) r[b] = Math.max(r[b], Math.hypot(v[0] - gx, v[1] - gy)); } }
    for (let b = 1; b < 80; b++) if (r[b] < 140 && r[b + 1] < 140) return b * 50 + 50; return 1500;
}
/** how far (m) from its middle, 1.3 m above the ground, anything of it can be, however turret and gun are turned (src/place.js: tankBall) */
export function reach(tank) {
    const [tx, ty, tz] = tank.turret, [, gy, gz] = tank.gun, far = Math.hypot(tx, tz); let r = 0;
    for (const t of mesh(tank)) for (let i = 0; i < 9; i += 3) { const [x, y, z] = [t.v[i], t.v[i + 1], t.v[i + 2]]; if (t.b === 0) r = Math.max(r, Math.hypot(x, y - 1300, z)); else for (const e of t.b === 2 ? [tank.elev[0], 0, tank.elev[1]] : [0]) { const s = Math.sin(e * Math.PI / 180), c = Math.cos(e * Math.PI / 180), h = gy + (y - gy) * c + (z - gz) * s, l = gz + (z - gz) * c - (y - gy) * s; r = Math.max(r, Math.hypot(Math.hypot(x - tx, l - tz) + far, h - 1300)); } }
    return Math.ceil(r / 10 + 4) / 100;
}
export function weak(tank) {
    // (what is shot at it in its time: full shells, from 1955 on the thinner ones and jets, from 1978 on long rods: a slant is worth less against them)
    const T = mesh(tank), out = [], near = [], y = tank.spec?.year ?? 1944, slant = y >= 1978 ? 1 : y >= 1955 ? 1.3 : 1.42;
    for (let k = 0; k < SECTORS; k++) {
        const ang = k * 30, hull = seen(T.filter((t) => t.b === 0), ang, slant), tur = seen(T.filter((t) => t.b > 0), ang, slant);
        const pick = (v, bodies, l) => { for (const s of l) { const b = best(v, tank, bodies, s, ang); if (b) return b; } return [0, bodies[0] === 'hull' ? 110 : Math.round(tank.turret[1] / 10) + 30, 999]; };
        const a = pick(hull, ['hull'], [0.17, 0.12]), f = pick(hull, ['hull'], [0.36, 0.26, 0.17]), t = pick(tur, ['turret', 'gun'], [0.22, 0.15, 0.1]); out.push(...a, ...f, ...t); near.push([ang, a, f, t]);
    }
    return Object.assign(out, { near });
}
if (process.argv[1] && import.meta.url === url.pathToFileURL(path.resolve(process.argv[1])).href) {
    for (const n of (process.argv[2] ?? 'tiger1,t3485').split(',')) { const t0 = performance.now(), t = (await import(`./${n}.mjs`)).default(MATS), w = weak(t); console.log(`${t.name}, reaches ${reach(t)} m   (${((performance.now() - t0) / 1000).toFixed(1)} s)   aside, high (cm), mm: the hull near by, from afar, the turret`); for (const [ang, ...p] of w.near) console.log(String(ang).padStart(5) + '°', ...p.map((q) => `${String(q[0]).padStart(5)} ${String(q[1]).padStart(4)} ${String(q[2]).padStart(4)} mm |`)); }
}
