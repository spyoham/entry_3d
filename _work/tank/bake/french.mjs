// What the AMX-30B and the Leclerc have in common: small things (bolts, bent rods, faces that lie on a slope, latches, lamps, the number plate). Lengths in mm, the tank's own space (bake/parts.mjs).
import { frame } from './parts.mjs';
export const A = [0, 0], BK = [180, 0], L = [90, 0], R = [270, 0], UP = [0, 90], DN = [0, -90], rad = Math.PI / 180;
/** a bolt's head: 24 triangles; pin: 12 */
export const nut = (b, mat, at, ang, r, h, n = 1, how = 0, step = [0, 0, 0], o) => b.turned(mat, at, ang, 6, [[0, r], [h, r * 0.86], [h, 0]], { n, how, step, clean: 1, ...o });
export const pin = (b, mat, at, ang, r, h, n = 1, how = 0, step = [0, 0, 0], o) => b.turned(mat, at, ang, 6, [[0, r], [h, 0]], { n, how, step, clean: 1, ...o });
/** a bent rod: a handle from a to c, d out along n */
export const loop = (b, mat, r, a, c, n, d, o) => { const q = (p, s, e = 0) => p.map((v, i) => v + n[i] * s + (c[i] - a[i]) * e); return b.tube(mat, r, 5, [q(a, -4), q(a, d, 0.1), q(c, d, -0.1), q(c, -4)], o); };
/** a flat face through the point o that looks along ang: at(u, v, w) a place on it, w out of it; ang, n, turn(c): the same with a turn in it */
export function lay(o, ang) { const { U, V, W } = frame(ang); return { at: (u, v, w = 0) => o.map((c, i) => c + U[i] * u + V[i] * v + W[i] * w), ang, n: W, U, V, turn: (c) => [ang[0], ang[1], (ang[2] ?? 0) + c] }; }
/** the corners of a rectangle with its corners cut off: u, v half sizes, c how much */
export const cut = (u, v, c, d = c) => [[-u, -v + d], [-u + c, -v], [u - c, -v], [u, -v + d], [u, v - d], [u - c, v], [-u + c, v], [-u, v - d]];
/** n corners round an ellipse, t: turned by so many of them */
export const oval = (n, u, v, t = 0) => Array.from({ length: n }, (_, i) => [Math.cos((i + t) * 2 * Math.PI / n) * u, Math.sin((i + t) * 2 * Math.PI / n) * v]);
/** a straight line from place to place: T = [[z, value], ...], z falling */
export const along = (T) => (z) => { let i = 0; while (i < T.length - 2 && z < T[i + 1][0]) i++; const [a, b] = [T[i], T[i + 1]]; return a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, (z - a[0]) / (b[0] - a[0]))); };
/** the way a line from a to b goes, as [a, p], and its length */
export const aim = (a, b) => { const d = b.map((v, i) => v - a[i]), l = Math.hypot(...d); return { g: [Math.atan2(d[0], d[2]) / rad, Math.asin(d[1] / l) / rad], l, d, at: (f) => a.map((v, i) => v + d[i] * f) }; };
/** a lamp that looks ahead (or along ang) */
export const lamp = (b, at, r, o, ang = A) => { const f = frame(ang).W, q = (d) => at.map((v, i) => v + f[i] * d); b.turned('paint', q(-r * 1.15), ang, 14, [[0, r * 0.4], [r * 0.7, r * 0.96], [r * 1.18, r], [r * 1.18, r * 0.87]], { arm: 2, ...o }); b.turned('glass', q(-4), ang, 12, [[0, r * 0.89], [8, 0]], { clean: 1, ...o }); };
/** the black plate with the small tricolour and a number of sevens and ones in turn (an invented one: two strokes a digit, so four parts for all seven): f the face (lay), at its middle u, v */
export function plate(b, f, u, v, size = 62, w = 10) {
    const g = size * 0.92, x = (i) => u - 176 + 60 + i * g, s = (at, n, paths) => b.strokes('white', at, f.ang, w, paths, { n, step: f.U.map((c) => c * 2 * g), clean: 1 }), k = (p) => p.map(([a, c]) => [a * size, c * size]);
    b.box('black', f.at(u, v), f.ang, [560, 94, 5], { clean: 1, arm: 1 }); ['glass', 'white', 'red'].forEach((c, i) => b.box(c, f.at(u - 236 + i * 25, v, 5), f.ang, [24, 54, 3], { flat: 1, clean: 1 }));
    s(f.at(x(0), v, 7), 4, [k([[-0.25, 0.46], [0.25, 0.46], [-0.05, -0.5]])]); s(f.at(x(1), v, 7), 3, [k([[-0.12, 0.3], [0.05, 0.46], [0.05, -0.5]])]);
}
/** fewer letters: the points of bent rods to whole steps of 4 mm, those of long rails and cables to 8, places, boxes and turned things to even numbers (but not where one thing lies flat on another) */
export function rough(bodies) {
    const even = (v) => Math.round(v / 2) * 2;
    for (const b of bodies) for (const o of b.ops) {
        if (o.kind === 3) { const s = o.geo[2] > 5 ? 8 : 4; let p = o.at.map((v) => Math.round(v / s) * s), a = [...o.at]; o.at = p; for (let i = 3; i < o.geo.length; i += 3) { a = a.map((v, k) => v + o.geo[i + k]); const q = a.map((v) => Math.round(v / s) * s); for (let k = 0; k < 3; k++) o.geo[i + k] = q[k] - p[k]; p = q; } continue; }
        if (o.kind === 0) o.geo = o.geo.map((v, i) => ((i < 2 ? v > 5 : v > 7) ? even(v) : v)); if (o.kind === 2) for (let i = 2; i < o.geo.length; i++) o.geo[i] = even(o.geo[i]);
        if (o.kind !== 4 && !(o.flags & 4) && !(o.flags & 8 && o.kind < 3)) o.at = o.at.map(even);
    }
    return bodies;
}
/** the corners of the casting just added to whole steps of s mm, before anything is set on it (tidy() in british.mjs would do it afterwards, and seams and bolts would sink in) */
export const snap = (o, s = 8) => { for (let i = 4; i < o.geo.length; i++) o.geo[i] = Math.round(o.geo[i] / s) * s; return o; };
