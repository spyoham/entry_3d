// The men in the turrets that have no roof (M10, M18): a man of fourteen parts, seen from behind and above, 3 to 10 m away: jacket, collar, crash helmet with its three ridges and phones (or the steel one), goggles. No face: the goggles and the collar leave only a band of skin.
//   man(body, eye, turn, { hat, look, lean, arms, legs, up, twin }) -> [x, y, z], the middle of his trunk, for the list `inside` (half sizes 230, 430, 300)
// body: the turret (he turns with it). eye: where his eyes are, mm, the tank's space (the commander's is also the tank's `eye`). turn: which way his trunk faces, degrees: 0 ahead, 90 to the left, 180 back.
// look: how far his head is turned from there (to his left). lean: how far he bends forward. hat: 'tanker' (the ridged crash helmet) or 'steel' (the M1). up: 1 the goggles lie on the brow, 0 they are over the eyes.
// arms: [[elbow, hand] of the left one, of the right one], places from his eyes: [to his left, up, ahead] (default: both hands before him). legs: 'stand', 'sit' or 0.
// twin: [eye, turn, arms]: a second man of the same parts (copies cost nothing): the same height if he faces another way, any height if he faces the same way; with his own arms if they are told (three parts more).
import { frame } from './parts.mjs';
const ARMS = [[[285, -520, 60], [190, -500, 330]], [[-285, -520, 60], [-190, -500, 330]]], rad = Math.PI / 180;
export function man(b, eye, turn, { hat = 'tanker', look = 0, lean = 0, arms = ARMS, legs = 'stand', up = 1, twin } = {}) {
    const from = (E, t, l) => { const f = frame([t, -l]); return (u, v, w) => E.map((c, i) => c + f.U[i] * u + f.V[i] * v + f.W[i] * w); }, p = from(eye, turn, lean), q = from(eye, turn + look, lean), T = [turn, 90 - lean], H = [turn + look, 90 - lean];
    // (the twin: copies turned round an upright axis, or moved)
    let two = {}; if (twin) { const [E, t] = twin, d = t - turn, s = Math.sin(d * rad), k = 1 - Math.cos(d * rad), x = E[0] - eye[0] * (1 - k) - eye[2] * s, z = E[2] + eye[0] * s - eye[2] * (1 - k); if (d && E[1] !== eye[1]) throw new Error('the twin faces another way: he has to be as high'); two = d ? { n: 2, how: 2, step: [d, (x * k + z * s) / (2 * k), (z * k - x * s) / (2 * k)] } : { n: 2, step: E.map((c, i) => c - eye[i]) }; }
    const o = { arm: 1, clean: 1, ...two };
    // the trunk: two halves back to back, the shoulders slope to both sides
    const half = [[164, -300], [178, -60], [232, 200], [88, 286]], shape = [...half.map(([u, v]) => [-u, v]).reverse(), ...half]; b.prism('cloth', p(0, -462, 0), [turn, -lean], 122, shape, { ...o, taper: 40 }); b.prism('cloth', p(0, -462, 0), [turn + 180, lean], 116, shape, { ...o, taper: 40 });
    // both sleeves in one piece (its middle is hidden in the trunk), the hands
    const reach = (E, t, A, e) => { const f = from(E, t, lean), [[a, h], [c, g]] = A; b.tube('cloth', 55, 7, [f(...h), f(...a), f(222, -256, 0), f(140, -232, 0), f(-140, -232, 0), f(-222, -256, 0), f(...c), f(...g)], e); for (const [m, n] of A) { const d = f(...n).map((v, i) => v - f(...m)[i]), l = Math.hypot(...d); b.box('wood', f(...n).map((v, i) => v - d[i] / l * 16), [Math.atan2(d[0], d[2]) / rad, Math.asin(d[1] / l) / rad], [80, 66, 100], { ...e, taper: 16 }); } };
    if (twin?.[2]) { reach(eye, turn, arms, { arm: 1, clean: 1 }); reach(twin[0], twin[1], twin[2], { arm: 1, clean: 1 }); } else reach(eye, turn, arms, o);
    // collar, face, helmet
    b.turned('cloth', p(0, -206, -4), T, 11, [[0, 106], [40, 96], [78, 84]], o); b.turned('wood', q(0, -138, 8), H, 11, [[0, 44], [30, 72], [150, 82]], o);
    if (hat === 'steel') b.turned('paint', q(0, -16, -8), H, 16, [[0, 140], [18, 128], [64, 122], [108, 96], [134, 54], [142, 0]], o);
    else {
        b.turned('dark', q(0, -22, -12), H, 14, [[0, 112], [48, 118], [102, 92], [140, 0]], o);
        // (its ridges in one piece, from the brow to the neck and back, along the corners of the dome so that they stand out of it evenly; the phones on one axis through the head)
        const r = (u, top, a, b, c) => [[u, 26, a], [u, 80, b], [u, top, -12], [u, 80, -24 - b], [u, 26, -24 - a], [u, -24, -24 - c]]; b.tube('dark', 13, 5, [...r(56, 96, 90, 60, 84), ...r(0, 119, 103, 78, 97).reverse(), ...r(-56, 96, 90, 60, 84)].map(([u, v, w]) => q(u, v, w)), o); b.turned('dark', q(-134, -44, -8), [turn + look + 90, 0], 10, [[0, 0], [0, 42], [14, 54], [254, 54], [268, 42], [268, 0]], o);
    }
    // the band of the goggles, the goggles
    const R = hat === 'steel' ? 128 : 120, y = up ? 46 : -14, g = [turn + look, up ? 14 - lean : -lean]; b.turned('dark', q(0, y - 14, -10), H, 14, [[0, R], [26, R]], o); b.box('dark', q(0, y, R - 36), g, [150, 68, 34], { ...o, foot: 1, taper: 12 }); b.box('glass', q(0, y + (up ? 6 : 0), R - 2), g, [116, 40, 4], { ...o, flat: 1 });
    // trousers, from one boot to the other
    if (legs) { const f = from([0, 0, 0], turn, 0), hip = p(0, -700, 0), leg = legs === 'sit' ? [[92, -420, 430], [92, 10, 410], [88, 0, -30]] : [[96, -900, 40], [92, -420, 40], [84, 30, 0]]; b.tube('paint', 82, 7, [...leg, ...leg.map(([u, v, w]) => [-u, v, w]).reverse()].map((k) => f(...k).map((v, i) => v + hip[i])), o); }
    return p(0, -400, 0).map(Math.round);
}
