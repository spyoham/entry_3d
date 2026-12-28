// What the M60A1 (m60a1.mjs) and the M1A1 (m1a1.mjs) share: small parts, sheets bent along a line, boxes with their lids. Lengths in mm, the tank's own space (bake/parts.mjs).
import { frame } from './parts.mjs';
export const A = [0, 0], BK = [180, 0], L = [90, 0], RT = [270, 0], UP = [0, 90], DN = [0, -90], rad = Math.PI / 180, S = (a) => Math.sin(a * rad), C = (a) => Math.cos(a * rad), mir = { mir: 1 }, thin = { arm: 3 };
/** a bolt's head, cheaper than parts.mjs's: 24 triangles */
export const nut = (b, mat, at, ang, r, h, n = 1, how = 0, step = [0, 0, 0], o) => b.turned(mat, at, ang, 6, [[0, r], [h, r * 0.86], [h, 0]], { n, how, step, clean: 1, ...o });
/** a bent rod from a to c, standing d out along n */
export const loop = (b, mat, r, a, c, n, d, o) => { const q = (p, s, e = 0) => p.map((v, i) => v + n[i] * s + (c[i] - a[i]) * e); return b.tube(mat, r, 6, [q(a, -4), q(a, d * 0.62), q(a, d, 0.22), q(c, d, -0.22), q(c, d * 0.62), q(c, -4)], o); };
/** a star, its outer points r from the middle; on a flat face */
export const star = (b, at, ang, r, o) => b.prism('white', at, ang, 1.5, Array.from({ length: 10 }, (_, i) => { const a = i * 36 * rad, q = i % 2 ? r * 0.382 : r; return [Math.sin(a) * q, Math.cos(a) * q]; }), { flat: 1, ...o });
/** a sheet t thick bent along a line of [z, y], from x0 on w wide (one hollow prism) */
export const sheet = (b, mat, x0, w, line, t, o) => {
    const N = line.map((p, i) => { const a = line[Math.max(0, i - 1)], c = line[Math.min(line.length - 1, i + 1)], d = Math.hypot(c[0] - a[0], c[1] - a[1]); return [(c[1] - a[1]) / d, -(c[0] - a[0]) / d]; }), s = N.reduce((q, n) => q + n[1], 0) > 0 ? -1 : 1;
    return b.prism(mat, [x0, 0, 0], L, w, [...line, ...line.map((p, i) => [p[0] + N[i][0] * t * s, p[1] + N[i][1] * t * s]).reverse()].map(([z, y]) => [-z, y]), { arm: 3, ...o });
};
/** a box of sheet metal between two corners */
export const chest = (b, [x0, y0, z0], [x1, y1, z1], o, mat = 'paint') => b.box(mat, [(x0 + x1) / 2, y0, (z0 + z1) / 2], UP, [Math.abs(x1 - x0), Math.abs(z1 - z0), y1 - y0], { arm: 3, ...o });
/** profile along x: [z, y] pairs, from x on w wide */
export const slab = (b, mat, x, w, pts, o) => b.prism(mat, [x, 0, 0], L, w, pts.map(([z, y]) => [-z, y]), o);
/** a disc seen from one side: a hub, a lid */
export const disc = (b, mat, at, ang, seg, r, h, o) => b.turned(mat, at, ang, seg, [[0, r], [h * 0.7, r], [h, r - h * 0.5], [h, 0]], o);
/** a wall round a thing that may be slanted: which way it faces, in degrees */
export const angOf = (n) => [Math.atan2(n[0], n[2]) / rad, Math.asin(Math.max(-1, Math.min(1, n[1]))) / rad], off = (q, d) => q.p.map((v, i) => v + q.n[i] * d);
/** a flat face through the point o that looks along ang: at(u, v, w) a place on it, w out of it */
export const lay = (o, ang) => { const { U, V, W } = frame(ang); return { ang, n: W, at: (u, v, w = 0) => o.map((c, i) => c + U[i] * u + V[i] * v + W[i] * w) }; };
/** corners of a shape with its corners cut off: u, v half sizes, c and d how much along each */
export const cut = (u, v, c, d = c) => [[-u, -v + d], [-u + c, -v], [u - c, -v], [u, -v + d], [u, v - d], [u - c, v], [-u + c, v], [-u, v - d]];
