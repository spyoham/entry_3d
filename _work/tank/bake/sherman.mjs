// What the two Shermans have in common: the bogies with their volute springs (VVSS), wheels, sprocket, idler, track shoes, the casting ahead over the gearbox, small things. Lengths in mm, the tank's own space (bake/parts.mjs).
// Known measures: wheels 20 x 9 in, track 16 in and 9/16 wide, 6 in a shoe, 13 teeth, track to track 83 in (TM 9-759; afvdatabase.com/usa/m4sherman.html); the rest measured in photos whose cameras were worked out from those.
import { Body } from './parts.mjs';
export const A = [0, 0], BK = [180, 0], L = [90, 0], UP = [0, 90], DN = [0, -90], X = 1054, PITCH = 152.4, AXLE = 331, PIN = 293, ARM = 419;
const rad = Math.PI / 180;
/** a bolt's head, cheaper than parts.mjs's: 24 triangles */
export const nut = (b, mat, at, ang, r, h, n = 1, how = 0, step = [0, 0, 0], o) => b.turned(mat, at, ang, 6, [[0, r], [h, r * 0.86], [h, 0]], { n, how, step, clean: 1, ...o });
/** three bogies on both sides: z0 the middle of the first one, gap to the next */
export function bogies(h, z0, gap) {
    const c = { mir: 1, n: 3, step: [0, 0, -gap] }, P = (mat, x, w, pts, o) => h.prism(mat, [x, 0, z0], L, w, pts.map(([z, y]) => [-z, y]), { ...c, ...o }), both = (f) => { f(1); f(-1); };
    // the bracket: the box over the springs, the two walls below it that hold the arms, flutes, the cap
    P('cast', 818, 416, [[-152, 630], [-221, 722], [-214, 888], [214, 888], [221, 722], [152, 630]], { taper: 5, arm: 16 }); P('cast', 1187, 46, [[-108, 366], [108, 366], [150, 636], [-150, 636]], { taper: 4, arm: 16, foot: 1 });
    both((s) => { P('cast', 1230, 13, [[s * 58, 876], [s * 42, 876], [s * 28, 404], [s * 44, 404]], { arm: 5 }); P('cast', 1230, 12, [[s * 200, 876], [s * 180, 876], [s * 186, 720], [s * 206, 720]], { arm: 5 }); });
    P('cast', 1184, 56, [[-114, 356], [114, 356], [118, 396], [-118, 396]], { taper: 3, arm: 20 });
    both((s) => {
        nut(h, 'steel', [1240, 382, z0 + s * 44], L, 20, 6, 3, 0, c.step, { mir: 1 });
        // the springs under the box; the arms (those outside: the wheels hide the others), the levers that press them, the plate they slide on
        h.turned('steel', [1040, 520, z0 + s * 118], UP, 9, [[0, 64], [40, 66], [42, 78], [112, 84]], { ...c, clean: 1 });
        P('cast', 1174, 40, [[96, 352], [394, 283], [430, 278], [463, 299], [473, 331], [461, 364], [428, 384], [96, 450]].map(([z, y]) => [z * s, y]), { arm: 25 });
        P('cast', 1178, 34, [[104, 520], [250, 470], [330, 446], [356, 468], [352, 508], [316, 544], [150, 606], [104, 606]].map(([z, y]) => [z * s, y]), { arm: 25 }); P('steel', 1168, 58, [[226, 428], [374, 394], [381, 420], [233, 454]].map(([z, y]) => [z * s, y]), { arm: 15 });
        nut(h, 'steel', [1213, AXLE, z0 + s * ARM], L, 30, 20, 3, 0, c.step, { mir: 1 });
    });
    // the roller behind on its arm, the bent strip the track slides over
    P('cast', 1176, 40, [[-212, 792], [-212, 890], [-352, 892], [-396, 896]], { arm: 12, foot: 1 }); P('cast', 1176, 40, [[-352, 892], [-392, 946], [-446, 946], [-446, 912], [-396, 896]], { arm: 12, foot: 1 });
    h.turned('steel', [950, 927, z0 - ARM], L, 14, [[0, 105], [203, 105], [208, 24], [228, 24]], { ...c, clean: 1, arm: 12 });
    for (const [a, b] of [[[-150, 890], [-14, 966]], [[-14, 966], [186, 976]], [[186, 976], [286, 942]], [[286, 942], [214, 892]]]) { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / d * 9, (b[0] - a[0]) / d * 9]; P('steel', 984, 140, [a, b, [b[0] + n[0], b[1] + n[1]], [a[0] + n[0], a[1] + n[1]]], { foot: 1, clean: 1 }); }
}
/** a wheel; kind 0: six pressed ribs, 1: a plain dish, 2: five open spokes, 3: five ribs cast on a dish */
export function wheel(M, name, kind) {
    const b = new Body(name, M, [X, 0, 0]), at = (x) => [X + x, 0, 0], hub = (r, x) => { b.turned('steel', at(x), L, 16, [[0, r + 14], [26, r], [70, r - 6], [76, 26], [70, 0]]); };
    b.turned('rubber', at(-114), L, 34, [[0, 204], [0, 243], [10, 254], [218, 254], [228, 243], [228, 204]], { clean: 1 }); b.turned('steel', at(-108), L, 28, [[0, 207], [216, 207], [216, 192], [206, 184], [150, 182]], { clean: 1 });
    b.turned('paint', at(-104), L, 24, [[60, 0], [60, 80], [4, 207]], { clean: 1 });
    if (kind === 0) { b.turned('paint', at(24), L, 28, [[0, 0], [0, 60], [22, 96], [40, 184], [72, 186], [74, 180]], { clean: 1 }); b.box('paint', [X + 50, 124, 0], L, [30, 132, 32], { n: 6, how: 1, step: [60, 0, 0], taper: 6, foot: 1 }); hub(52, 20); b.turned('black', [X + 62, 142, 0], L, 8, [[0, 14], [2, 0]], { n: 2, how: 1, step: [180, 0, 0], clean: 1 }); }
    if (kind === 1) { b.turned('paint', at(4), L, 32, [[0, 0], [0, 74], [14, 112], [66, 172], [96, 184], [100, 178]], { clean: 1 }); hub(56, 0); b.bolts('steel', [X + 34, 128, 0], L, 13, 12, 2, 1, [180, 0, 0]); b.turned('black', [X + 45, 0, 140], L, 8, [[0, 13], [2, 0]], { n: 2, how: 1, step: [180, 0, 0], clean: 1 }); }
    if (kind === 2) { b.prism('cast', at(26), L, 46, [[-30, 188], [-26, 60], [26, 60], [30, 188]].map(([u, v]) => [u * 1.25, v]), { n: 5, how: 1, step: [72, 0, 0], taper: 7, foot: 1 }); b.turned('cast', at(20), L, 26, [[0, 168], [0, 186], [78, 186], [78, 172], [66, 166], [30, 164]]); hub(66, 14); b.turned('cast', at(-20), L, 16, [[0, 58], [46, 62]]); }
    if (kind === 3) { b.turned('cast', at(30), L, 28, [[0, 0], [0, 66], [10, 100], [28, 170], [60, 186], [68, 180]], { clean: 1 }); b.prism('cast', at(44), L, 30, [[-40, 178], [-22, 62], [22, 62], [40, 178]], { n: 5, how: 1, step: [72, 0, 0], taper: 14, foot: 1 }); hub(60, 16); }
    return b;
}
/** the sprocket at [y, z] */
export function sprocket(M, SP, kind) {
    const s = new Body('sprocket', M, [X, ...SP]), at = (x, y = 0) => [X + x, SP[0] + y, SP[1]], t = (d) => [d, ...SP];
    for (const x of [172, -200]) s.ring('cast', at(x), L, { teeth: 13, per: 4, inside: 150, foot: 270, tip: 326, h: 28 }, { foot: 1 });
    s.turned('black', at(202, 226), L, 8, [[0, kind ? 15 : 26], [1, 0]], { n: 13, how: 1, step: t(360 / 13), clean: 1 }); s.turned('paint', at(-190), L, 24, [[0, 172], [30, 184], [330, 184], [360, 172]], { clean: 1 });
    s.turned('paint', at(196), L, 28, [[0, 206], [14, 206], [26, 170], [30, 96], [16, 88], [14, 0]]); nut(s, 'steel', at(224, 132), L, 19, 16, 9, 1, t(40)); nut(s, 'steel', at(212, 189), L, 11, 9, 13, 1, t(360 / 13)); s.turned('steel', at(212), L, 10, [[0, 14], [6, 10], [6, 0]], { clean: 1 });
    return s;
}
/** the idler at [y, z]; kind 0: six open spokes, 1: a cast dish with ribs */
export function idler(M, ID, kind) {
    const d = new Body('idler', M, [X, ...ID]), at = (x, y = 0) => [X + x, ID[0] + y, ID[1]], t = (a) => [a, ...ID];
    d.turned('steel', at(-104), L, 32, [[0, 236], [0, 274], [7, 280], [203, 280], [208, 272], [208, 240]], { clean: 1 }); d.turned('paint', at(-100), L, 28, [[40, 0], [40, 100], [4, 238]], { clean: 1 });
    if (kind === 0) { d.turned('paint', at(-20), L, 28, [[0, 0], [0, 238]], { clean: 1 }); d.prism('paint', at(54), L, 34, [[-34, 244], [-30, 226], [-20, 200], [-17, 96], [17, 96], [20, 200], [30, 226], [34, 244]], { n: 6, how: 1, step: t(60), foot: 1, taper: 3 }); d.turned('paint', at(52), L, 32, [[0, 208], [0, 240], [40, 240], [42, 214], [34, 206]]); }
    else { d.turned('cast', at(40), L, 32, [[0, 0], [0, 108], [8, 150], [26, 226], [54, 240]], { clean: 1 }); d.box('cast', at(50, 166), L, [24, 150, 30], { n: 6, how: 1, step: t(60), taper: 6, foot: 1 }); d.turned('black', [X + 54, ID[0] + 146, ID[1] + 84], [96.6, -11.2], 8, [[0, 14], [2, 0]], { n: 2, how: 1, step: t(180), clean: 1 }); }
    d.turned('paint', at(48), L, 24, [[0, 108], [40, 106], [48, 100], [50, 76], [72, 66], [90, 40], [96, 0]]); nut(d, 'steel', at(94, 90), L, 11, 11, 6, 1, t(60));
    return d;
}
/** a shoe, from the middle of one joint (0) 152.4 ahead to the next: a block on two pins, a joint and a horn at each end. steel: a plate with a raised chevron (T54E1); else rubber (T48) */
export function shoe(M, name, steel) {
    const k = new Body(name, M, [0, 0, 0]), W = 163, m = steel ? 'track' : 'rubber';
    k.prism(m, [0, steel ? -20 : -17, 76], UP, steel ? 54 : 56, [[-W, -70], [W, -70], [W, 70], [-W, 70]], { foot: 1, taper: steel ? 3 : 5 });
    // (the chevron: a bar and two legs)
    { const y = steel ? -18 : -15, h = steel ? 21 : 24; k.box(m, [0, y, 33], DN, [132, 44, h - 1], { taper: 4 }); k.prism(m, [0, y, 76], DN, h, [[58, -65], [70, -65], [W - 1, 40], [W - 1, 68], [124, 68], [36, -21]], { mir: 1, taper: 4 }); if (steel) k.turned(m, [W - 26, y, 52], DN, 7, [[0, 13], [6, 11], [8, 0]], { mir: 1, clean: 1 }); }
    // (the pins between the block and the joint; the joints with their wedges, the horns)
    k.turned('steel', [W - 4, 0, 36], L, 8, [[0, 15], [14, 15]], { mir: 1, n: 2, step: [0, 0, 80], clean: 1 }); k.prism('track', [W + 6, 0, 0], L, 41, [[-62, -10], [-50, -23], [-14, -17], [14, -17], [50, -23], [62, -10], [62, 10], [50, 23], [-50, 23], [-62, 10]], { mir: 1, foot: 1 });
    k.turned('black', [W + 49, 0, -36], L, 8, [[0, 10], [1, 0]], { mir: 1, n: 2, step: [0, 0, 72], clean: 1 }); k.box('steel', [W + 46, -14, 0], L, [26, 16, 7], { mir: 1, clean: 1 });
    k.prism('track', [W + 12, 0, 0], L, 26, [[-50, 20], [50, 20], [36, 66], [17, 118], [-17, 118], [-36, 66]], { mir: 1, foot: 1 }); k.prism('black', [W + 39, 0, 0], L, 1.4, [[-26, 30], [26, 30], [10, 82], [-10, 82]], { mir: 1, flat: 1, clean: 1 });
    return k;
}
/** the casting over the gearbox and the final drives: S = [[y, z of its middle, z of the drums at the ends], ...] from below; its half width; its back; tol: how far its points may move to be short to write (thrift) */
export function cover(h, S, w, back, arm, inner = [470, 560, 612], tol = 0) {
    const ring = ([y, m, d]) => { const f = (t) => m + (d - m) * t; return [[0, y, m], [inner[0] - 90, y, m], [inner[0], y, f(0.05)], [inner[1], y, f(0.6)], [inner[2], y, f(0.96)], [w - 26, y, d], [w, y, d - 28], [w, y, back + 40], [w - 40, y, back], [0, y, back]]; };
    h.cast('cast', tol ? thrift(S.map(ring), tol) : S.map(ring), [2, 1], { foot: 1, arm });
}
/** the mudguards ahead: one bent sheet for both sides, its middle hidden in the nose (that ends at w); z0 the front plate's lower edge. Its front edge, its middle, where it hangs: x, y, z beyond z0 */
export const guards = (h, z0, w = 834) => h.cast('paint', [
    [[0, 1084, 160], [w, 1084, 160], [850, 1080, 402], [960, 1110, 406], [1080, 1178, 352], [1200, 1208, 256], [1306, 1240, 14], [962, 1106, 398], [w + 8, 1078, 160], [0, 1078, 160]],
    [[0, 1182, 90], [w, 1182, 90], [850, 1182, 190], [960, 1206, 206], [1080, 1222, 182], [1200, 1231, 132], [1306, 1242, 6], [962, 1192, 200], [w + 8, 1172, 90], [0, 1172, 90]],
    [[0, 1246, -4], [w, 1246, -4], [850, 1246, -2], [960, 1246, -2], [1080, 1246, -2], [1200, 1246, -2], [1306, 1246, -2], [962, 1232, -2], [w + 8, 1232, -4], [0, 1232, -4]]].map((r) => r.map(([x, y, z]) => [x, y, z + z0])), [2, 1], { arm: [3, 3, 3, 3] });
/** A casting's rings moved by tol mm at most so that they are short to write: steps from ring to ring (in the first one from point to point) of 0, 7, 15, 23, ... mm. Such a number's lowest bits are always the same, and what is always the same costs next to nothing
 *  (parts.mjs's write, circuit/tools/codec.mjs's num). A third fewer letters. keep(ring, point, axis): this number stays as it is */
export function thrift(rings, tol = 4, keep = () => 0) {
    const cost = (d) => { const m = Math.abs(d) + 1, e = 31 - Math.clz32(m); let c = 1 + 0.7 * e + (e > 0) + Math.max(0, e - 4); for (let k = 0; k < Math.min(3, e - 1); k++) c += (m >> k) & 1 ? 3.5 : 0.15; return c; };
    // the cheapest way through the numbers t[0], t[1], ... that may each move by q[i]
    const way = (t, q) => { let best = new Map([[t[0], [0, [t[0]]]]]); for (let i = 1; i < t.length; i++) { const next = new Map(); for (let v = t[i] - q[i]; v <= t[i] + q[i]; v++) { let b = null; for (const [u, [c, w]] of best) { const e = c + cost(v - u) + Math.abs(v - t[i]) * 0.05; if (!b || e < b[0]) b = [e, w]; } next.set(v, [b[0], [...b[1], v]]); } best = next; } return [...best.values()].reduce((a, b) => (b[0] < a[0] ? b : a))[1]; };
    const R = rings.map((r) => r.map((p) => p.map(Math.round))), may = (r, k, x) => ((x === 0 && !R[r][k][0]) || keep(r, k, x) ? 0 : tol);
    for (let x = 0; x < 3; x++) { way(R[0].map((p) => p[x]), R[0].map((_, k) => may(0, k, x))).forEach((v, k) => { R[0][k][x] = v; }); for (let k = 0; k < R[0].length; k++) way(R.map((r) => r[k][x]), R.map((_, r) => (r ? may(r, k, x) : 0))).forEach((v, r) => { R[r][k][x] = v; }); }
    return R;
}
/** a star, its outer points r from the middle; on a flat face */
export const star = (b, at, ang, r, o) => b.prism('white', at, ang, 1.5, Array.from({ length: 10 }, (_, i) => { const a = i * 36 * rad, q = i % 2 ? r * 0.382 : r; return [Math.sin(a) * q, Math.cos(a) * q]; }), { flat: 1, ...o });
/** a bent round rod: a handle, an eye to lift by: from a to b, d out along n */
export const loop = (b, mat, r, a, c, n, d, o) => { const q = (p, s, e = 0) => p.map((v, i) => v + n[i] * s + (c[i] - a[i]) * e); return b.tube(mat, r, 6, [q(a, -4), q(a, d * 0.62), q(a, d, 0.22), q(c, d, -0.22), q(c, d * 0.62), q(c, -4)], o); };
/** a lamp on a slope and the hoops round it; on(x, y, d): a place d out of the slope */
export function lamp(h, on, x, y) {
    const m = { mir: 1 }, [, ly, lz] = on(x, y, 92);
    h.turned('paint', [x, ly, lz - 66], A, 14, [[0, 0], [4, 34], [34, 66], [92, 74], [106, 72], [106, 62]], { ...m, arm: 2 }); h.turned('glass', [x, ly, lz + 36], A, 14, [[0, 63], [6, 40], [9, 0]], { ...m, clean: 1 }); h.tube('paint', 15, 6, [on(x, y + 34, -4), on(x, y + 34, 60)], m);
    h.tube('paint', 8, 5, [on(x - 104, y + 14, -3), on(x - 104, y + 22, 128), on(x - 58, y + 28, 204), on(x + 58, y + 28, 204), on(x + 104, y + 22, 128), on(x + 104, y + 14, -3)], m); h.tube('paint', 8, 5, [on(x, y - 74, -3), on(x, y - 58, 128), on(x, y - 12, 196), on(x, y + 60, 206), on(x, y + 112, 130), on(x, y + 122, -3)], m);
}
