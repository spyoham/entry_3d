// What the Chieftain and the Challenger 1 have in common: the 120 mm gun L11A5 in its cloth, latches, bars, the smoke dischargers, aerials; coarse(): fewer letters. Lengths in mm, the tank's own space (bake/parts.mjs).
import { frame } from './parts.mjs';
import { A, BK, L, R, UP, DN, rad, nut, pin, loop, lay, cut } from './bundes.mjs';
export { A, BK, L, R, UP, DN, rad, nut, pin, loop, lay, cut };
/** a place seen from another one: at + u, v, w along the frame of ang */
export const from = (at, ang) => { const f = frame(ang); return (u = 0, v = 0, w = 0) => at.map((c, i) => c + f.U[i] * u + f.V[i] * v + f.W[i] * w); };
const unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** the angles of what looks along n, its own V going towards v */
export const lie = (n, v) => { n = unit(n); const a = Math.atan2(n[0], n[2]) / rad, p = Math.asin(Math.max(-1, Math.min(1, n[1]))) / rad, g = frame([a, p]); return [a, p, Math.atan2(-dot(g.U, v), dot(g.V, v)) / rad]; };
/** a flat face by three of its places: a the middle of what is told, b to where its V goes, c on its left (U): ang, on(u, v, w) */
export const flat = (a, b, c) => { const v = b.map((x, i) => x - a[i]), u = c.map((x, i) => x - a[i]), n = unit([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]), ang = lie(n, v); return { ang, n, on: from(a, ang) }; };
/** a straight bar on a face that looks along n, from p to q: w wide, hi high */
export const rail = (b, mat, p, q, n, w, hi, o) => { const d = q.map((v, i) => v - p[i]); return b.box(mat, p.map((v, i) => v + d[i] / 2), lie(n, d), [w, Math.hypot(...d), hi], { arm: 3, ...o }); };
/** toggle latches hanging on a wall (f: lay, u, v their middle); o: n, step for more of them */
export const latch = (b, f, u, v, o = {}, hi = 130) => b.box('steel', f.at(u, v, 0), f.ang, [40, hi, 22], { arm: 2, taper: 6, clean: 1, ...o });
/** the barrel of the L11A5 with its extractor, both sleeves of cloth with their straps, the muzzle's mirror under its hood. y: its axis, e: the muzzle's end; z0: where the sleeve behind begins, r0: how wide it is there; mat: what the sleeves are made of, band: their straps */
export function l11(g, y, e, z0, r0, { mat = 'paint', band = 'cloth', straps = 9, gap = 242, first = e - 4339 } = {}) {
    const at = (z, d = 0, x = 0) => [x, y + d, z], fit = (a, b, ra, rb) => (z) => ra + (rb - ra) * (z - a) / (b - a);
    // (a sleeve: drawn in under each strap, full between two of them; the straps three by three)
    const sleeve = (a, b, ra, rb, z1, gp, n) => {
        const r = fit(a, b, ra, rb), p = [[0, ra - 16]]; for (let i = 0; i < n; i++) { const z = z1 + i * gp; p.push([z - a, r(z) - 5]); if (i < n - 1) p.push([z - a + gp / 2, r(z + gp / 2) + 5]); } p.push([b - a - 10, rb - 2], [b - a, rb - 16]); g.turned(mat, at(a), A, 16, p, { arm: 30, clean: 1 });
        for (let i = 0; i < n; i += 3) { const m = Math.min(3, n - i), z = z1 + i * gp, w = r(z); g.turned(band, at(z - 15), A, 16, [[0, w], [30, w]], { n: m, step: [0, 0, gp], arm: 1, clean: 1 }); }
    };
    sleeve(z0, e - 2300, r0, 108, first, gap, straps); sleeve(e - 1690, e - 322, 95, 87, e - 1546, 278, 5);
    // the extractor between two collars, the muzzle; the mirror's hood on it
    g.turned('paint', at(e - 2312), A, 18, [[0, 100], [4, 127], [46, 127], [52, 116], [72, 121], [500, 118], [600, 98], [640, 92]], { arm: 30 });
    g.turned('paint', at(e - 330), A, 18, [[0, 80], [5, 92], [38, 92], [44, 83], [318, 83], [330, 79], [330, 60]], { arm: 30 }); g.turned('black', at(e), A, 14, [[-2, 60], [-300, 58], [-300, 0]], { clean: 1, arm: 1 });
    g.prism('paint', at(e - 408), A, 340, [[-64, 50], [-64, 112], [-45, 140], [0, 151], [45, 140], [64, 112], [64, 50]], { arm: 5, foot: 1 }); g.prism('black', at(e - 66), A, 2, [[-50, 80], [-50, 108], [-34, 128], [34, 128], [50, 108], [50, 80]], { arm: 1, flat: 1, clean: 1 });
}
/** the smoke discharger of the Chieftain: six tubes in one casting, three above (the middle one nearer the gun), two, one below, openings between them, the neck down to its foot. at: the middle of the upper row at the mouths, ang: where they look */
export function smoke6(t, at, ang, o) {
    const q = from(at, ang), f = frame(ang), s = ang[0] < 0 ? -1 : 1, S = (u, v) => f.U.map((x, i) => x * u * s + f.V[i] * v), b = [ang[0] + 180, -ang[1]], P = [[-206, 30], [-206, -34], [-140, -60], [-134, -110], [-16, -182], [62, -182], [130, -110], [136, -60], [206, -34], [206, 30], [0, 54]].map(([u, v]) => [-u * s, v]);
    t.prism('paint', q(), b, 180, s > 0 ? P.reverse() : P, { taper: 14, arm: 5, foot: 1, ...o }); t.prism('paint', q(0, 0, -50), b, 110, [[-54, -318], [54, -318], [120, -60], [-120, -60]], { taper: 10, arm: 5, foot: 1, ...o });
    for (const [u, v, du, dv] of [[-159, -4, 318, 0], [-98, -70, 190, 0], [-32, 2, 55, -138]]) t.turned('dark', q(u * s, v), ang, 10, [[0, 43], [14, 43], [14, 35], [3, 34], [2, 0]], { n: 2, step: S(du, dv), arm: 1, clean: 1, ...o }); t.box('black', q(64 * s, 0, 1), ang, [92, 54, 1], { n: 2, step: S(-67, -70), flat: 1, clean: 1, arm: 1, ...o });
}
/** an aerial of the Clansman sets: the pot on its foot, the rod */
export function whip(t, [x, y, z], h = 2300, lean = [0, -120], o) { t.turned('dark', [x, y - 6, z], UP, 8, [[0, 62], [24, 60], [30, 38], [96, 34], [100, 44], [124, 42], [130, 22], [250, 14]], { clean: 1, arm: 3, ...o }); t.tube('black', 6, 3, [[x, y + 200, z], [x + lean[0], y + h, z + lean[1]]], { clean: 1, arm: 1, ...o }); }
/** the numbers in steps nobody sees, so that they take fewer letters: castings c mm, corners and places 4 mm (what lies thin on a face keeps its height over it), round things 2 mm */
export function coarse(bodies, c = 8) {
    const r = (v, s) => Math.round(v / s) * s || 0;
    for (const b of bodies) for (const o of b.ops) {
        const g = o.geo, k = o.kind, f = frame(o.ang.map((a) => a / 4)), small = k < 2 ? Math.max(...(k ? g.slice(2) : g.slice(0, 2)).map(Math.abs)) < 60 : k === 2 && Math.max(...g.slice(2).filter((_, i) => i % 2)) < 40, thin = k < 2 && (k ? g[0] : g[2]) < 6;
        if (k === 4) { for (let i = 4; i < g.length; i++) g[i] = r(g[i], c); continue; }
        if (k === 1 && !small) for (let i = 2; i < g.length; i++) g[i] = r(g[i], 4); if (k === 0 && !small) for (let i = 0; i < 2; i++) g[i] = r(g[i], 2); if (k === 2) for (let i = 2; i < g.length; i++) g[i] = g[i] > 24 ? r(g[i], 2) : g[i]; if (k === 3) for (let i = 3; i < g.length; i++) g[i] = r(g[i], 4);
        if (!small) o.at = o.at.map((v, i) => (thin && Math.abs(f.W[i]) > 0.25 ? v : r(v, 4))); else o.at = o.at.map((v, i) => (Math.abs(f.W[i]) > 0.25 ? v : r(v, 2)));
        if (k < 3 && !thin) o.ang = o.ang.map((v) => r(v, 2));
    }
    return bodies;
}
