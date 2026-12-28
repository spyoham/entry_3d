// The running gear of the T-34 (t3476.mjs) and the T-34-85 (t3485.mjs): wheels of three kinds, sprocket, idler, links. Lengths in mm.
// Where its axles stand is told by each tank: t3485.mjs was drawn after photos, t3476.mjs after the measures in the factory's album of 1940, and the two do not come out quite the same.
// A change here changes both: see  node tools/check/hash.mjs t3485 t3476
import { Body } from './parts.mjs'; import { way } from './track.mjs';
const L = [90, 0], UP = [0, 90], DN = [0, -90], C = (a) => Math.cos(a * Math.PI / 180), S = (a) => Math.sin(a * Math.PI / 180);
/** what is seen of the wheels' arms between them: at the height y, the first at z, each step further back */
export const arms = (h, x, y, z, step) => h.turned('steel', [x, y, z], L, 10, [[0, 92], [40, 92], [52, 60], [120, 56]], { mir: 1, n: 5, step: [0, 0, step], arm: 30 });
// ================================================================ the running gear (as on the left side; the track's middle is X out)
/** a wheel. kind: 'cast' (ribs and holes, rubber tyres), 'pressed' (from a sheet, bolts, rubber tyres), 'steel' (1942, when rubber was short: steel rims, the rubber inside under the bolted plate) */
export function wheel(M, name, X, kind, holes = 0) {
    const b = new Body(name, M, [X, 0, 0]);
    if (kind !== 'steel') {
        for (const x of [-206, 56]) b.turned('rubber', [X + x, 0, 0], L, x < 0 ? 32 : 40, [[0, 352], [0, 404], [10, 415], [140, 415], [150, 404], [150, 352]], { clean: 1 });
        b.turned('paint', [X - 206, 0, 0], L, 26, [[-6, 60], [-6, 350], [156, 350], [156, 150], [262, 146]], { clean: 1 }); b.turned('cast', [X + 120, 0, 0], L, 20, [[0, 150], [16, 146], [70, 118], [100, 112], [112, 100], [128, 78], [150, 66], [156, 52], [156, 0]]);
    }
    if (kind === 'cast') { b.turned('cast', [X + 50, 0, 0], L, 36, [[0, 130], [0, 340], [10, 354], [152, 354], [160, 342], [156, 326], [78, 312], [58, 170], [78, 140]]); b.box('cast', [X + 98, 232, 0], L, [26, 180, 52], { n: 12, how: 1, step: [30, 0, 0], taper: 5 }); b.turned('black', [X + 108, C(15) * 252, S(15) * 252], L, 14, [[6, 43], [7, 0]], { n: 6, how: 1, step: [60, 0, 0], clean: 1 }); b.bolts('steel', [X + 222, 88, 0], L, 13, 12, 6, 1, [60, 0, 0]); }
    if (kind === 'pressed') { b.turned('paint', [X + 50, 0, 0], L, 36, [[0, 130], [0, 340], [10, 354], [152, 354], [160, 342], [156, 326], [96, 306], [82, 270], [92, 210], [84, 150]]); b.bolts('steel', [X + 138, 200, 0], L, 17, 15, 12, 1, [30, 0, 0]); b.bolts('steel', [X + 134, C(15) * 286, S(15) * 286], L, 15, 13, 12, 1, [30, 0, 0]); b.bolts('steel', [X + 222, 88, 0], L, 13, 12, 6, 1, [60, 0, 0]); }
    if (kind === 'steel') {
        for (const x of [-206, 56]) b.turned('steel', [X + x, 0, 0], L, x < 0 ? 32 : 40, [[0, 384], [0, 409], [6, 415], [144, 415], [150, 409], [150, 384]], { clean: 1 });
        b.turned('paint', [X - 206, 0, 0], L, 26, [[4, 60], [4, 386], [146, 386], [146, 150], [262, 146]], { clean: 1 });
        // (the outer disc: a dish with twelve ribs and as many holes, the plate over the rubber with its bolts, the hub's cap)
        b.turned('cast', [X + 56, 0, 0], L, 40, [[0, 140], [0, 386], [146, 386], [146, 372], [96, 346], [66, 176]]); b.box('cast', [X + 104, 268, 0], L, [15, 178, 56], { n: 12, how: 1, step: [30, 0, 0], taper: 3 }); b.turned('black', [X + 136, C(15) * 283, S(15) * 283], [92.5, -9.75], 12, [[6, 38], [7, 0]], { n: 12, how: 1, step: [30, 0, 0], clean: 1 });
        b.turned('cast', [X + 116, 0, 0], L, 28, [[0, 188], [30, 188], [36, 180], [36, 108], [62, 100], [84, 92], [96, 74], [112, 62], [116, 48], [116, 0]]); b.bolts('steel', [X + 150, 158, 0], L, 13, 12, 12, 1, [30, 0, 0]);
    }
    if (holes) b.turned('black', [X + 207, 380, 0], L, 6, [[0, 9], [1, 0]], { n: holes, how: 1, step: [360 / holes, 0, 0], clean: 1, arm: 1 });
    return b;
}
/** all that turns: o { X, yw: the wheels' height, zs, kinds: which of the two wheels each one is, w: [their two bodies], SP, ID: [y, z] of sprocket and idler, top: does the upper run lie on the wheels } */
export function gear(M, { X, yw, zs, kinds, w, SP, ID, top = 0, sag = 0 }) {
    const s = new Body('sprocket', M, [X, ...SP]), q = (x) => [X + x, ...SP];
    for (const x of [-196, 66]) s.turned('cast', q(x), L, 36, [[0, 90], [0, 300], [10, 316], [120, 316], [130, 300], [130, 236], [112, 224], [112, 90]]); s.turned('steel', [X - 70, SP[0] + 276, SP[1]], L, 12, [[0, 0], [0, 40], [140, 40], [140, 0]], { n: 6, how: 1, step: [60, ...SP] }); s.turned('black', [X + 176, SP[0] + 168, SP[1]], L, 16, [[5, 50], [6, 0]], { n: 6, how: 1, step: [60, ...SP], clean: 1 }); s.turned('cast', q(170), L, 36, [[0, 300], [34, 300], [34, 252], [0, 252]]); s.turned('cast', q(170), L, 20, [[0, 112], [16, 108], [30, 92], [62, 84], [70, 66], [70, 0]]); s.bolts('steel', [X + 196, SP[0] + 98, SP[1]], L, 13, 12, 8, 1, [45, ...SP]);
    s.box('cast', [X + 172, SP[0] + 168 * Math.cos(Math.PI / 6), SP[1] + 168 * Math.sin(Math.PI / 6)], [90, 0, -30], [22, 150, 26], { n: 6, how: 1, step: [60, ...SP], clean: 1 });
    const d = new Body('idler', M, [X, ...ID]), r = (x) => [X + x, ...ID];
    for (const x of [-190, 62]) d.turned('cast', r(x), L, 36, [[0, 226], [0, 242], [8, 250], [120, 250], [128, 242], [128, 226], [60, 214]]); d.turned('cast', r(-190), L, 20, [[0, 60], [0, 226]]); d.turned('cast', r(80), L, 30, [[0, 90], [20, 226], [30, 226]]); d.box('cast', [X + 96, ID[0] + 160, ID[1]], L, [22, 130, 60], { n: 10, how: 1, step: [36, ...ID], taper: 5 }); d.turned('cast', r(80), L, 20, [[0, 112], [66, 104], [84, 84], [112, 74], [120, 58], [120, 0]]); d.bolts('steel', [X + 158, ID[0] + 82, ID[1]], L, 11, 11, 6, 1, [60, ...ID]);
    // ---- the links: every other one has a horn between the wheels
    const link = (name, horn) => {
        const k = new Body(name, M, [0, 0, 0]); k.box('track', [0, -4, 86], UP, [496, 150, 24], { foot: 1 }); k.box('track', [0, -4, 40], DN, [492, 18, 20], { n: 3, step: [0, 0, 46], taper: 3 }); k.box('track', [-222, -4, 86], DN, [18, 150, 17], { n: 5, step: [111, 0, 0], taper: 2 });
        k.turned('track', [-250, 0, 0], L, 8, [[0, 0], [0, 21], [70, 21], [70, 0]], { n: 4, step: [143, 0, 0], clean: 1 }); k.turned('track', [-179, 0, 172], L, 8, [[0, 0], [0, 21], [71, 21], [71, 0]], { n: 3, step: [143, 0, 0], clean: 1 });
        if (horn) k.prism('track', [-38, 18, 86], L, 76, [[-62, 0], [62, 0], [40, 62], [14, 118], [-14, 118], [-40, 62]], { foot: 1, taper: 0 }); else { k.box('black', [0, 21, 86], UP, [70, 100, 1], { clean: 1, flat: 1 }); k.turned('steel', [-150, 18, 86], UP, 6, [[0, 15], [8, 15], [8, 0]], { n: 2, step: [300, 0, 0], clean: 1 }); }
        return k;
    };
    const wheels = zs.map((z) => ({ z, y: yw, r: 437 })), W = way([{ z: ID[1], y: ID[0], r: 272 }, ...wheels, { z: SP[1], y: SP[0], r: 328.5 }], top ? wheels.slice(top - 1).reverse() : [], 72, 172, { sag });
    return { bodies: [...w, s, d, link('link', 1), link('link2', 0)], way: W, links: 72, pitch: 172, x: X, wheels: wheels.map((o, i) => [o.z, o.y, kinds[i]]), wheelR: 415, sprocket: [SP[1], SP[0], 328.5], idler: [ID[1], ID[0], 272], wide: [248, 44, 1] };
}
