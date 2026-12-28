// What the Panzer III and the Panther have in common: the pointed bolt heads, the cross, things laid on a sloping plate, tools in their clamps, lamps. Lengths in mm, the tank's own space (bake/parts.mjs).
import { frame } from './parts.mjs';
export const A = [0, 0], BK = [180, 0], L = [90, 0], UP = [0, 90], DN = [0, -90], rad = Math.PI / 180;
/** a bolt's head: 24 triangles */
export const nut = (b, mat, at, ang, r, h, n = 1, how = 0, step = [0, 0, 0], o) => b.turned(mat, at, ang, 6, [[0, r], [h, r * 0.84], [h, 0]], { n, how, step, clean: 1, ...o });
/** a small bolt, a rivet: 12 triangles */
export const pin = (b, mat, at, ang, r, h, n = 1, how = 0, step = [0, 0, 0], o) => b.turned(mat, at, ang, 6, [[0, r], [h, 0]], { n, how, step, clean: 1, ...o });
/** a round spot lying on something: a hole that is only painted (k corners, as many triangles) */
export const spot = (b, mat, at, ang, r, k = 8, n = 1, how = 0, step = [0, 0, 0], o) => b.prism(mat, at, ang, 1, Array.from({ length: k }, (_, i) => [r * Math.cos((i + 0.5) * 2 * Math.PI / k), r * Math.sin((i + 0.5) * 2 * Math.PI / k)]), { flat: 1, clean: 1, n, how, step, ...o });
/** the pointed head of a bolt that goes through the armour */
export const cone = (b, at, ang, r = 17, h = 24, n = 1, step = [0, 0, 0], o) => b.turned('paint', at, ang, 7, [[-2, r], [5, r], [h, r * 0.34], [h, 0]], { n, step, clean: 1, ...o });
/** a bent round rod: a handle: from a to c, d out along n */
export const loop = (b, mat, r, a, c, n, d, o) => { const q = (p, s, e = 0) => p.map((v, i) => v + n[i] * s + (c[i] - a[i]) * e); return b.tube(mat, r, 6, [q(a, -4), q(a, d * 0.62), q(a, d, 0.2), q(c, d, -0.2), q(c, d * 0.62), q(c, -4)], o); };
/** a plate by one point and the way it faces: at(u, v, w) a place on it (u, v along it, w out of it); on(y, z, w) the place of that height and that far ahead */
export function lay(b, o, ang) {
    const { U, V, W } = frame(ang), at = (u, v, w = 0) => o.map((c, i) => c + U[i] * u + V[i] * v + W[i] * w), on = (y, z, w = 0) => { const v = (y - o[1]) / V[1], u = (z - o[2] - V[2] * v) / U[2]; return at(u, v, w); };
    return { at, on, ang, n: W, turn: (c) => [ang[0], ang[1], c] };
}
/** the cross on both sides: s its half size; white corners round a dark cross */
export function cross(b, at, ang, s, o) {
    const w = s * 0.32, k = s - w * 0.36, q = s * 0.41, c = [...at]; b.strokes('white', c, ang, w * 0.72, [[[-k, q], [-q, q], [-q, k]], [[q, k], [q, q], [k, q]], [[k, -q], [q, -q], [q, -k]], [[-q, -k], [-q, -q], [-k, -q]]], { mir: 1, ...o });
    b.strokes('dark', c.map((v, i) => v + frame(ang).W[i] * 0.6), ang, s * 0.6, [[[-s * 0.7, 0], [s * 0.7, 0]], [[0, -s * 0.7], [0, s * 0.7]]], { mir: 1, ...o });
}
/** tools on a plate p (lay), the middle of the tool at u, v, along u (d 1 or -1: which end its iron is); l how long */
export const tools = (b, p) => ({
    shovel: (u, v, l = 1100, d = 1) => { const e = u + d * l / 2; b.tube('wood', 16, 6, [p.at(u - d * l / 2, v, 34), p.at(e - d * 290, v, 34)]); b.prism('steel', p.at(e - d * 150, v, 20), p.ang, 6, [[-150, -40], [-100, -100], [110, -100], [150, 0], [110, 100], [-100, 100], [-150, 40]].map(([x, y]) => [x * d, y]), { foot: 1, clean: 1 }); b.box('steel', p.at(u - d * l * 0.36, v), p.ang, [26, 60, 56], { n: 1, arm: 3 }); },
    axe: (u, v, l = 760, d = 1) => { const e = u + d * l / 2; b.tube('wood', 15, 6, [p.at(u - d * l / 2, v, 32), p.at(e, v, 32)]); b.prism('steel', p.at(e - d * 40, v + 24, 18), p.ang, 28, [[-34, -52], [34, -52], [66, 96], [-52, 96]], { foot: 1 }); b.box('steel', p.at(u - d * l * 0.2, v), p.ang, [26, 56, 52], { arm: 3 }); },
    bar: (u, v, l = 1500) => { b.tube('steel', 13, 6, [p.at(u - l / 2, v, 30), p.at(u + l / 2, v, 30)]); b.box('steel', p.at(u, v), p.ang, [26, 50, 46], { n: 2, step: p.at(l * 0.32, 0).map((c, i) => c - p.at(0, 0)[i]), arm: 3 }); },
});
