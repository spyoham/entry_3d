// What the Leopard 1 and the Leopard 2 have in common: small things (bolts, handles, lamps, the cross), the track's shoes, smoke cups, the MG3, tools, aerials. Lengths in mm, the tank's own space (bake/parts.mjs).
import { Body, frame } from './parts.mjs';
export const A = [0, 0], BK = [180, 0], L = [90, 0], R = [270, 0], UP = [0, 90], DN = [0, -90], rad = Math.PI / 180;
/** a bolt's head: 24 triangles */
export const nut = (b, mat, at, ang, r, h, n = 1, how = 0, step = [0, 0, 0], o) => b.turned(mat, at, ang, 6, [[0, r], [h, r * 0.86], [h, 0]], { n, how, step, clean: 1, ...o });
/** a small bolt: 12 triangles */
export const pin = (b, mat, at, ang, r, h, n = 1, how = 0, step = [0, 0, 0], o) => b.turned(mat, at, ang, 6, [[0, r], [h, 0]], { n, how, step, clean: 1, ...o });
/** a bent round rod: a handle from a to c, d out along n */
export const loop = (b, mat, r, a, c, n, d, o) => { const q = (p, s, e = 0) => p.map((v, i) => v + n[i] * s + (c[i] - a[i]) * e); return b.tube(mat, r, 5, [q(a, -4), q(a, d, 0.1), q(c, d, -0.1), q(c, -4)], o); };
/** a flat face through the point o that looks along ang: at(u, v, w) a place on it (w out of it); on(y, z, w): the place of that height and that far ahead */
export function lay(o, ang) {
    const { U, V, W } = frame(ang), at = (u, v, w = 0) => o.map((c, i) => c + U[i] * u + V[i] * v + W[i] * w), on = (y, z, w = 0) => { const v = (y - o[1]) / V[1], u = (z - o[2] - V[2] * v) / U[2]; return at(u, v, w); };
    return { at, on, ang, n: W, U, V, turn: (c) => [ang[0], ang[1], c] };
}
/** corners of a rounded or cut-off shape: u, v half sizes, c how much is cut from each corner */
export const cut = (u, v, c, d = c) => [[-u, -v + d], [-u + c, -v], [u - c, -v], [u, -v + d], [u, v - d], [u - c, v], [-u + c, v], [-u, v - d]];
/** an oval of twelve corners, u and v half as wide and high */
export const oval = (u, v) => [[1, 0.42], [0.86, 0.8], [0.46, 1], [-0.46, 1], [-0.86, 0.8], [-1, 0.42], [-1, -0.42], [-0.86, -0.8], [-0.46, -1], [0.46, -1], [0.86, -0.8], [1, -0.42]].map(([p, q]) => [p * u, q * v]);
/** the cross of the Bundeswehr: arms that grow wider, white along their sides, open at the ends; s: half its size */
export function cross(b, at, ang, s, o) {
    const arm = (c, m, e) => [0, 1, 2, 3].flatMap((k) => [[-c, c], [-m, 0.5], [-e, 1], [e, 1], [m, 0.5]].map(([u, v]) => { for (let i = 0; i < k; i++) [u, v] = [v, -u]; return [u * s, v * s]; }));
    b.prism('white', at, ang, 3, arm(0.22, 0.32, 0.5), { flat: 1, clean: 1, ...o }); return b.prism('black', at, ang, 5.5, arm(0.13, 0.22, 0.4), { flat: 1, clean: 1, ...o });
}
/** the same on a casting: its middle at the height y, z ahead on the wall (wallOf); every arm lies flat where it is */
export function crossOn(b, wall, y, z, s, o) {
    const dir = (n) => [Math.atan2(n[0], n[2]) / rad, Math.asin(n[1]) / rad], f = frame(dir(wall(y, z).n));
    for (const [mat, h, c, m, e] of [['white', 3, 0.22, 0.32, 0.5], ['black', 5.5, 0.13, 0.22, 0.4]]) for (const [i, j] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
        const u = i * s / 2, v = j * s / 2, q = wall(y + u * f.U[1] + v * f.V[1], z + u * f.U[2] + v * f.V[2]);
        b.prism(mat, q.p, dir(q.n), h, [...(h > 4 ? [[-c, -c], [c, -c]] : [[0, 0]]), [c, c], [m, 0.5], [e, 1], [-e, 1], [-m, 0.5], [-c, c]].map(([a, r]) => [(i ? i * (r - 0.5) : a) * s, (i ? a : j * (r - 0.5)) * s]), { flat: 1, clean: 1, ...o });
    }
    return b;
}
/** a shoe of the Diehl tracks: two pins a shoe, a steel body and a rubber pad on each side of the middle, joints at the ends and the tooth in the middle. half: the track's half width, pitch, tooth: how high */
export function shoe(M, { half, pitch, tooth, gap = 31, pad = 46 }) {
    const k = new Body('link', M, [0, 0, 0]), m = pitch / 2, w = half - 40, c = (w + 22) / 2, l = m - gap + 22, o = { mir: 1 };
    k.prism('track', [22, 0, m], L, w - 22, [[-l, -8], [-l + 14, -23], [l - 14, -23], [l, -8], [l, 8], [l - 14, 23], [-l + 14, 23], [-l, 8]], { ...o, clean: 1 });
    k.box('rubber', [c, -22, m], DN, [w - 30, pitch - 62, pad - 22], { ...o, taper: 7 }); k.box('rubber', [c, 22, m], UP, [w - 34, pitch - 58, 8], { ...o, taper: 3 });
    // (the joints outside and in the middle, over this shoe's end and the next one's)
    const e = gap + 27; k.prism('track', [w + 3, 0, 0], L, 36, [[-e, -10], [-e + 14, -24], [e - 14, -24], [e, -10], [e, 10], [e - 14, 24], [-e + 14, 24], [-e, 10]], { ...o, foot: 1 }); k.prism('black', [w + 40, 0, 0], L, 1, [[-30, -9], [30, -9], [30, 9], [-30, 9]], { ...o, flat: 1, clean: 1 });
    k.prism('track', [-19, 0, 0], L, 38, [[-e, -14], [-e + 16, -27], [e - 16, -27], [e, -14], [e - 6, 16], [38, 30], [30, 24 + tooth], [14, 24 + tooth], [1.5, 52], [-1.5, 52], [-14, 24 + tooth], [-30, 24 + tooth], [-38, 30], [-e + 6, 16]], { foot: 1 });
    return k;
}
/** spare shoes on a wall: at their middle, ang how the wall looks, c turned in it (0: lying level) */
export function spare(b, f, u, v, half, pitch, c = 0) {
    const ang = f.turn(c), F = frame(ang), w = half - 40, p = (a, d, e) => f.at(u, v, e).map((x, i) => x + F.U[i] * a + F.V[i] * d);
    b.box('track', p(0, 0, 0), ang, [2 * half - 8, pitch - 44, 52], { arm: 20, taper: 6 }); b.box('rubber', p(-w / 2 - 8, 0, 52), ang, [w - 26, pitch - 66, 22], { n: 2, step: F.U.map((x) => x * (w + 16)), taper: 5, clean: 1 }); b.box('track', p(0, 0, 30), ang, [40, pitch + 26, 50], { arm: 20, taper: 6, clean: 1 });
}
/** smoke cups: n of them, step from one to the next; ang: where they look */
export function cups(t, at, ang, n, step, o) { t.turned('paint', at, ang, 8, [[0, 0], [5, 50], [50, 48], [220, 42], [221, 53], [268, 53], [274, 0]], { n, step, arm: 4, clean: 1, ...o }); }
/** an MG3 lying along ang (its muzzle there), at: the middle of its box */
export function mg3(t, at, ang) {
    const f = frame(ang), q = (u, v, w) => at.map((c, i) => c + f.U[i] * u + f.V[i] * v + f.W[i] * w), up = [ang[0], ang[1] + 90];
    t.box('dark', q(0, -44, 20), up, [46, 430, 78], { foot: 1, taper: 6, arm: 8 }); t.box('black', q(0, -34, -290), up, [32, 200, 72], { foot: 1, taper: 10, arm: 3 }); t.box('black', q(0, -120, -160), up, [30, 34, 84], { foot: 1, arm: 3 });
    t.turned('dark', q(0, 0, 230), ang, 9, [[0, 23], [0, 26], [470, 26], [474, 16], [530, 16], [536, 23], [575, 25], [575, 0]], { clean: 1, arm: 5 }); t.box('black', q(26, 0, 270), [ang[0] + 90, ang[1]], [380, 16, 2], { flat: 1, clean: 1 });
    return q(0, 0, 805);
}
/** an aerial: its foot and rod */
export function aerial(t, at, h = 1900, lean = [0, 0], o) { t.turned('black', at, UP, 8, [[-4, 46], [40, 44], [58, 30], [150, 26], [190, 12]], { clean: 1, arm: 3, ...o }); t.tube('black', 6, 4, [[at[0], at[1] + 150, at[2]], [at[0] + lean[0], at[1] + h, at[2] + lean[1]]], { clean: 1, arm: 1, ...o }); }
/** tools on a face p (lay): the middle of the tool at u, v, along u (d 1 or -1: which end its iron is); l how long */
export const tools = (b, p) => ({
    shovel: (u, v, l = 1050, d = 1) => { const e = u + d * l / 2; b.tube('wood', 16, 6, [p.at(u - d * l / 2, v, 34), p.at(e - d * 280, v, 34)]); b.prism('dark', p.at(e - d * 150, v, 20), p.ang, 7, [[-150, -40], [-100, -100], [110, -100], [150, 0], [110, 100], [-100, 100], [-150, 40]].map(([x, y]) => [x * d, y]), { foot: 1, clean: 1 }); b.box('paint', p.at(u - d * l * 0.34, v), p.ang, [28, 58, 56], { arm: 3 }); },
    axe: (u, v, l = 800, d = 1) => { const e = u + d * l / 2; b.tube('wood', 15, 6, [p.at(u - d * l / 2, v, 32), p.at(e, v, 32)]); b.prism('dark', p.at(e - d * 40, v + 24, 18), p.ang, 28, [[-34, -52], [34, -52], [66, 96], [-52, 96]], { foot: 1 }); b.box('paint', p.at(u - d * l * 0.2, v), p.ang, [28, 56, 52], { arm: 3 }); },
    sledge: (u, v, l = 860, d = 1) => { const e = u + d * l / 2; b.tube('wood', 17, 6, [p.at(u - d * l / 2, v, 40), p.at(e, v, 40)]); b.box('dark', p.at(e - d * 34, v, 6), p.ang, [66, 180, 68], { foot: 1, taper: 8, arm: 20 }); b.box('paint', p.at(u - d * l * 0.2, v), p.ang, [28, 58, 62], { arm: 3 }); },
    bar: (u, v, l = 1500) => { b.tube('dark', 14, 6, [p.at(u - l / 2, v, 30), p.at(u + l / 2, v, 30)]); b.box('paint', p.at(u - l * 0.3, v), p.ang, [28, 52, 48], { n: 2, step: p.U.map((c) => c * l * 0.6), arm: 3 }); },
});
/** a head lamp looking ahead: [x, y, z] the middle of its glass, r its half width */
export function lamp(h, [x, y, z], r, o) {
    h.turned('paint', [x, y, z - 118], A, 14, [[0, 0], [6, r * 0.62], [40, r * 0.94], [112, r + 6], [124, r + 6], [124, r - 6]], { arm: 3, ...o }); h.turned('glass', [x, y, z - 4], A, 14, [[0, r - 6], [9, r * 0.6], [12, 0]], { clean: 1, ...o }); h.turned('white', [x, y, z + 7], A, 10, [[0, r * 0.62], [3, 0]], { clean: 1, ...o });
}
/** a mirror on its post: foot at [x, y, z], d: which side it hangs to */
export function mirror(h, [x, y, z], d, hi = 340, o) {
    h.tube('paint', 11, 5, [[x, y - 6, z], [x, y + hi - 24, z], [x, y + hi, z - 26]], { arm: 3, ...o }); h.box('paint', [x, y, z], UP, [90, 80, 16], { arm: 3, ...o });
    h.prism('black', [x + d * 40, y + hi - 20, z - 20], BK, 56, oval(134, 92), { foot: 1, taper: 14, arm: 3, ...o }); h.prism('glass', [x + d * 40, y + hi - 20, z - 76], BK, 2, oval(108, 68), { flat: 1, clean: 1, ...o });
}
