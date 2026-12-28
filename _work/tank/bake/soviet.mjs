// What the T-62 (t62.mjs) and the T-72B (t72b.mjs) share: links 580 wide with 137 between their pins (OMSh of the T-62: windows at its ends; RMSh of the T-72: round ends),
// the log and the two drums of 200 litres behind, sheet boxes, lamps, small bolts. Lengths in mm.
import { Body, frame } from './parts.mjs';
const L = [90, 0], UP = [0, 90], DN = [0, -90], A = [0, 0], rad = Math.PI / 180, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** the angles of a face that looks along W and whose own U looks along u */
export const facing = (W, u) => { const l = Math.hypot(...W), a = [Math.atan2(W[0], W[2]) / rad, Math.asin(W[1] / l) / rad], f = frame(a); return [...a, Math.atan2(dot(u, f.V), dot(u, f.U)) / rad]; };
/** angles turned round the x axis (as n with how: 1 turns: from the top towards the front) */
export const spin = (ang, deg) => { const f = frame(ang), c = Math.cos(deg * rad), s = Math.sin(deg * rad), t = ([x, y, z]) => [x, y * c - z * s, z * c + y * s]; return facing(t(f.W), t(f.U)); };
export const PITCH = 137;
/** a link: 0 is its pin, the next one PITCH ahead; the wheels run 30 above the pin, the ground is 35 below it */
export function link(M, name, windows) {
    const k = new Body(name, M, [0, 0, 0]);
    // (the plate the wheels run on, the bars across below it, ribs along; at the ends: open frames, or the ends of the pins in their bushes)
    k.box('track', [0, 14, 70], UP, [430, 84, 14], { foot: 1 }); k.box('track', [0, 16, 112], DN, [420, 18, 50], { taper: 3 }); k.box('track', [0, 16, 26], DN, [windows ? 560 : 420, 16, 38], { taper: 2 });
    k.box('track', [-214, 18, 70], DN, [13, 100, 38], { n: 6, step: [85.6, 0, 0], taper: 2 });
    if (windows) { k.box('track', [282, 20, 68], DN, [14, 132, 40], { mir: 1, taper: 2 }); k.box('track', [249, 18, 126], DN, [62, 18, 40], { mir: 1, taper: 2 }); }
    k.turned('track', [215, 0, 0], L, 9, [[0, 0], [0, 24], [75, 24], [75, 0]], { mir: 1 }); k.turned('track', [-45, 0, 0], L, 9, [[0, 0], [0, 24], [90, 24], [90, 0]]); k.turned('track', [48, 0, PITCH], L, 9, [[0, 0], [0, 24], [windows ? 88 : 164, 24], [windows ? 88 : 164, 0]], { mir: 1 });
    k.turned('steel', [288, 0, 0], L, 6, [[0, 0], [0, 15], [13, 15], [13, 0]], { mir: 1, clean: 1 });
    // the horn between the tyres
    k.prism('track', [-24, 26, 66], L, 48, [[-44, 0], [44, 0], [34, 60], [18, 104], [-18, 104], [-34, 60]], { foot: 1, taper: 5 });
    return k;
}
/** a box of sheet metal between two corners; tilt: how many degrees it falls to the rear */
export const chest = (h, [x0, y0, z0], [x1, y1, z1], { tilt = 0, ...o } = {}, mat = 'paint') => h.box(mat, [(x0 + x1) / 2, y0, (z0 + z1) / 2], tilt ? [180, 90 - tilt] : UP, [x1 - x0, z1 - z0, y1 - y0], { arm: 3, ...o });
/** bolts with two thirds of the triangles */
export const nuts = (h, at, ang, r, d, n, how, step, o) => h.turned('steel', at, ang, 6, [[0, r], [d, r * 0.88], [d, 0]], { n, how, step, clean: 1, arm: 2, ...o });
/** the log and the straps that hold it */
export function log(h, y, z, half, r) { h.turned('wood', [-half, y, z], L, 16, [[0, 0], [0, r * 0.93], [30, r], [half * 1.1, r * 1.04], [half * 2 - 24, r * 0.95], [half * 2, r * 0.88], [half * 2, 0]], { arm: 4 }); h.turned('steel', [-half * 0.7 - 18, y, z], L, 16, [[0, r], [0, r + 9], [36, r + 9], [36, r]], { n: 2, step: [half * 1.4, 0, 0], clean: 1, arm: 1 }); }
/** two drums side by side across the rear, their middle at y, z; bands, plugs, the brackets they lie in (to the plate at z1) */
export function drums(h, y, z, z1, half = 470, r = 275) {
    h.turned('paint', [18, y, z], L, 26, [[20, 0], [20, r - 28], [0, r - 22], [0, r - 3], [half * 2, r - 3], [half * 2, r - 22], [half * 2 - 20, r - 28], [half * 2 - 20, 0]], { mir: 1, arm: 2 });
    h.turned('paint', [18 + half * 0.62, y, z], L, 26, [[0, r - 5], [9, r + 7], [18, r - 5]], { mir: 1, n: 2, step: [half * 0.7, 0, 0], arm: 1 }); h.turned('steel', [18 + half * 0.36, y, z], L, 26, [[0, r + 2], [46, r + 2]], { mir: 1, n: 2, step: [half * 1.2, 0, 0], clean: 1, arm: 1 });
    h.turned('paint', [18 + half * 2 - 24, y + r * 0.62, z], L, 8, [[0, 34], [22, 34], [26, 0]], { mir: 1, arm: 2 });
    h.prism('paint', [18 + half * 0.36 + 6, y, z], L, 34, [[z - z1, r * 0.42], [z - z1, -r - 60], [z - z1 + 90, -r - 60], [r * 0.55, -r * 0.95], [0, r * 0.15]], { mir: 1, n: 2, step: [half * 1.2, 0, 0], foot: 1, arm: 5 });
}
/** a lamp that faces ahead: its bowl, its glass (or a black cover: infrared). p: the middle of its glass */
export function lamp(h, p, r, d, glass = 'glass', o = {}) { h.turned('paint', [p[0], p[1], p[2] - d], A, 18, [[0, r * 0.3], [d * 0.14, r * 0.66], [d * 0.5, r * 0.96], [d * 0.78, r], [d * 0.8, r * 1.08], [d, r * 1.08], [d - 6, r * 0.93]], { arm: 2, ...o }); h.turned(glass, [p[0], p[1], p[2] - 8], A, 18, [[0, r * 0.95], [4, 0]], { clean: 1, arm: 1, ...o }); }
