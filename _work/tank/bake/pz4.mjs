// What the two Panzer IV have in common (H: 0 the F2 of 1942, 1 the Ausf. H of 1943 and 1944): the hull's plates, its deck and its running gear, the wheels, the turret, the gun's mount. Lengths in mm, the tank's own space (bake/parts.mjs).
// 0 is under the middle of the turret's ring; the hull's middle line is x = 0 and the ring sits 65 to the left of it (66.5: en.wikipedia.org/wiki/Panzer_IV). What has no other source is measured in photographs whose cameras were
// worked out from the wheels' spacing (raw/ref/pz4f2/marks.txt: Munster, Aberdeen, Sinsheim, Palermo 1943; raw/ref/pz4h/marks.txt: Thun, El Goloso; raw/ref/pz4h/skirts: four of a tank with all its skirts; raw/ref/pz4h/latrun: one from above).
import { Body } from './parts.mjs'; import { way } from './track.mjs';
import { A, BK, L, UP, DN, rad, nut, pin, loop, lay } from './german.mjs';
/** the lower end of the mudguards' flaps ahead: Munster; the skirted tank's stand further out */
const FLAP = (H) => (H ? [912, 3122] : [886, 3056]);
export const R = [-90, 0], m = { mir: 1 }, c = { clean: 1 }, mc = { mir: 1, clean: 1 }, TX = 65, to = (a, b) => b.map((v, i) => v - a[i]);
/** a flat face across the tank through (y0, z0) and (y1, z1), seen from ahead or above (back 1: from behind): by(x, y, w) the place on it at that height, bz(x, z, w) at that length, w out of it; ang its frame */
export const slab = ([y0, z0], [y1, z1], back = 0) => {
    const dy = y1 - y0, dz = z1 - z0, l = Math.hypot(dy, dz), s = (back ? -1 : 1) * Math.sign(dy || 1) / l, ny = -dz * s, nz = dy * s, at = (x, t, w) => [x, y0 + dy * t + ny * w, z0 + dz * t + nz * w];
    return { ang: [back ? 180 : 0, Math.asin(ny) / rad], by: (x, y, w = 0) => at(x, (y - y0) / dy, w), bz: (x, z, w = 0) => at(x, (z - z0) / dz, w), n: [0, ny, nz] };
};
/** a body with its parts in the order O gives (each is written as what differs from the one before, so the order counts in letters); as built where the number of parts is another */
export const sorted = (O) => (b) => { const o = O[b.name]; if (o?.length === b.ops.length) b.ops = o.map((i) => b.ops[i]); return b; };
/** the pointed head of a bolt that goes through the armour (24 triangles) */
export const knob = (b, at, ang, n = 1, step = [0, 0, 0], o) => b.turned('paint', at, ang, 6, [[0, 18], [20, 8], [23, 0]], { n, step, clean: 1, ...o });
/** a round spot, painted (cheaper to write than an outline) */
export const disc = (b, mat, at, ang, r, k = 8, n = 1, step = [0, 0, 0], o) => b.turned(mat, at, ang, k, [[0, r], [1, 0]], { n, step, clean: 1, ...o });
/** the plane through three places of the turret's side, as lay(): on(y, z, w) */
export const facet = (b, p, q, r) => { const d = (a, e) => a.map((v, i) => v - e[i]), u = d(q, p), v = d(r, p); let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) * Math.sign(n[0]); n = n.map((k) => k / l); return lay(b, p, [Math.atan2(n[0], n[2]) / rad, Math.asin(n[1]) / rad]); };

/** a hook that the turret or the hull is lifted by: a plate with two pointed bolts, out of its top a hook that curls away from the wall (Munster, Thun: nine photographs); y, z: the middle between its bolts on the face p */
export function hook(b, p, y, z) {
    const q = lay(b, p.on(y, z), p.ang); b.prism('paint', q.at(0, 0), p.ang, 11, [[-38, -31], [38, -31], [62, -2], [15, 44], [-15, 44], [-62, -2]], { ...m, taper: 2, arm: 5 }); knob(b, q.at(35, 0, 10), p.ang, 2, to(q.at(35, 0), q.at(-35, 0)), m);
    b.tube('paint', 10, 5, [[15, 9], [41, 18], [51, 34], [47, 52], [30, 62], [17, 60]].map(([v, w]) => q.at(0, v, w)), m);
}
// ================================================================ the hull
export function hull(M, H) {
    const h = new Body('hull', M, [0, 500, 0]), f0 = H ? [1230, 2055] : [1224, 2018], f1 = H ? [1584, 2006] : [1577, 1968], n0 = H ? [944, 2945] : [967, 2904], n1 = H ? [531, 2842] : [555, 2813], zb = H ? 2670 : 2640, T = H ? 80 : 50;
    const fp = slab(f0, f1), gl = slab(f0, n0), ns = slab(n0, n1), rf = slab([1577, 1968], [1665, 1235]), dk = slab([1664, -790], [1626, -2166], 1), rp = slab([1626, -2166], [1247, -2252], 1), uw = slab([1246, -2216], [866, -2178], 1), xa = (z) => 1084 - 0.24 * (z - 1411);
    const S = (pts, t = 30, o) => h.plate('paint', pts, t, { mir: 1, out: [1, 0, 0], ...o }), Q = (t, a, [ya, za], b, [yb, zb], out, o) => h.plate('paint', [[a, ya, za], [-a, ya, za], [-b, yb, zb], [b, yb, zb]], t, { out, ...o });
    // ---- the tub: its sides (behind the turret they go up to the deck: the recess the engine breathes through), nose, belly, what is behind under the overhang
    S([[f0[1], 1228], [n0[1] - 2, n0[0]], [n1[1], n1[0]], [zb, 410], [-2106, 410], [-2106, 540], [-2211, 540], [-2205, 862], [-2180, 866], [-2216, 1246], [-2200, 1450], [-790, 1450], [-790, 1228]].map(([z, y]) => [930, y, z]));
    { const w = H ? 904 : 928; Q(T, w, n0, w, n1, [0, 0, 1]); Q(H ? 20 : 20, 928, f0, w, n0, [0, 1, 0]); Q(30, w, n1, w, [410, zb], [0, -1, 1]); }
    h.box('paint', [0, 420, (zb - 2106) / 2], DN, [1860, zb + 2106, 10]); h.box('paint', [0, 552, -2178], DN, [1860, 144, 12], { foot: 1 }); h.box('paint', [0, 475, -2091], BK, [1860, 136, 15]); h.box('paint', [0, 700, -2191], BK, [1860, 320, 20]); Q(20, 900, [1246, -2216], 900, [858, -2177.2], [0, 0, -1]);
    h.prism('paint', [0, 844, -2178], UP, 18, [[-1000, 0], [1000, 0], [1000, 52], [890, 132], [-890, 132], [-1000, 52]].map(([x, y]) => [x, y]), { foot: 1 });
    // ---- the superstructure: three flat pieces a side, the plate before the driver, the roof, the deck over the engine, the plate behind
    { const a = H ? f0[1] - 81 : f0[1], b = H ? f1[1] - 81 : f1[1], y1 = 1813.2 - 0.12 * b; S([[xa(a), 1228, a], [xa(b), y1, b], [1084, 1644, 1411], [1084, 1228, 1411]]); S([[1084, 1228, 1411], [1084, 1644, 1411], [1121, 1665, 1235], [1200, 1665, 860], [1200, 1228, 860]]);
        S([[1200, 1228, 860], [1200, 1665, 860], [1186, 1665, -790], [1186, 1228, -790]]); S([[1159, 1664, -791], [1153, 1626, -2166], [1186, 1450, -2205], [1190, 1450, -791]], 30, { foot: 1 });
        const w = H ? [937, 948] : [907, 920]; Q(T, w[0], f0, w[1], f1, [0, 0, 1]); h.plate('paint', [[-xa(b) + 6, y1, b], [xa(b) - 6, y1, b], [1078, 1644, 1411], [1116, 1665, 1235], [-1116, 1665, 1235], [-1078, 1644, 1411]], 12, { out: [0, 1, 0] }); }
    h.plate('paint', [[1116, 1665, 1235], [-1116, 1665, 1235], [-1194, 1665, 860], [-1180, 1665, -790], [1180, 1665, -790], [1194, 1665, 860]], 12, { out: [0, 1, 0] }); Q(12, 1154, [1664, -790], 1149, [1626, -2166], [0, 1, 0]);
    h.plate('paint', [[1153, 1626, -2166], [1186, 1450, -2206], [999, 1247, -2252], [-999, 1247, -2252], [-1186, 1450, -2206], [-1153, 1626, -2166]], 20, { out: [0, 0, -1], foot: 1 }); h.turned('dark', [TX, 1640, 0], UP, 32, [[0, 870], [53, 870], [53, 800]], { clean: 1, arm: 20 });
    // ---- the recess: the wall it begins at, what guides the air down, the ribs (behind the H's skirts nobody sees them)
    h.box('paint', [1061, 1339, -772], BK, [262, 222, 20], { mir: 1 });
    h.plate('paint', [[985, 1415, -800], [985, 1415, -2195], [1042, 1232, -2195], [1042, 1232, -800]], 6, { mir: 1, out: [1, 0, 0], arm: 5 }); if (!H) h.box('dark', [1060, 1452, -1496], UP, [258, 1410, 6], { ...m, foot: 1, arm: 3 });
    if (!H) for (const [z, n, s] of [[-841, 2, -225], [-1379, 3, -355]]) h.prism('paint', [0, 0, z], A, 8, [[930, 1228], [1026, 1228], [1186, 1449], [930, 1449]], { ...m, n, step: [0, 0, s], foot: 1, arm: 6 });
    // ---- the mudguards: flat, bent down ahead, flaps at both ends; their lips (the long one not on the H: its skirts hide it)
    for (const [[y0, z0], [y1, z1], w] of [[[1228, 2600], [1228, -2300], 510], [[1206, 2752], [1228, 2600], 510], [[1172, 2862], [1206, 2752], 510], [FLAP(H), [1172, 2862], 492]]) { const p = slab([y0, z0], [y1, z1]), l = Math.hypot(y1 - y0, z1 - z0), q = z1 < 0 ? 167 : 0; h.box('paint', [1185, (y0 + y1) / 2 - p.n[1] * 4, (z0 + z1) / 2 - p.n[2] * 4], p.ang, [w, l, 4], { ...m, foot: 1, arm: 4 }); if (!H || z1 > 0) h.box('paint', [1435, (y0 + y1) / 2 - p.n[1] * 27, (z0 + z1 + q) / 2 - p.n[2] * 27], [90, 0, 90 - p.ang[1]], [l - q, w < 500 ? 34 : 54, 5], { ...mc, arm: 4 }); }
    h.plate('paint', [[890, 873, -2780], [890, 1230, -2302], [1384, 1230, -2302], [1384, 1151, -2408], [1414, 1151, -2408], [1414, 873, -2780]], 38, { mir: 1, out: [0, 1, -1], foot: 1, arm: 4 });
    // rivets round them, the springs that hold them down
    { const r = slab([1230, -2302], [873, -2780], 1), riv = (x, y, n, u, v) => h.turned('paint', r.by(x, y), r.ang, 4, [[0, 8], [5, 0]], { ...mc, n, step: to(r.by(x, y), r.by(x + u, y + v)), arm: 4 }); riv(1345, 1217, 5, -105, 0); riv(1377, 895, 5, -115, 0); riv(1397, 1138, 5, 0, -57); riv(898, 1196, 6, 0, -57); }
    h.tube('paint', 14, 6, [[1424, 1132, -2416], [1432, 1208, -2140]], { ...m, arm: 3 });
    return { h, fp, gl, ns, rf, dk, rp, uw, xa };
}
/** what the hull carries of the running gear: the bogies' brackets and pivots, the stops, the rollers, the brakes' covers, the drives' housings, what the idler hangs on */
export function mounts(h, H, { SP, ID, ro }) {
    const four = { ...m, n: 4, step: [0, 0, -1006] };
    h.prism('paint', [930, 0, 1728], L, 24, [[-150, 446], [-150, 590], [-98, 640], [98, 640], [150, 590], [150, 446]], { ...four, taper: 3 }); h.prism('paint', [0, 0, 1626], A, 204, [[950, 340], [950, 612], [984, 606], [1078, 520], [1078, 340]], { ...four, taper: 12, arm: 20 }); h.prism('paint', [1016, 0, 1744], L, 66, [[-292, 236], [-292, 330], [-90, 436], [90, 436], [292, 330], [292, 236]], { ...four, taper: 6, arm: 20 });
    h.turned('paint', [1060, 392, 1728], L, 12, [[0, 112], [36, 106], [40, 0]], four); for (const x of [-70, 70]) pin(h, 'steel', [954, 612, 1728 + x], L, 14, 13, 4, 0, [0, 0, -1006], m);
    for (const [z, n] of [[1955, 4], [-1504, 1]]) { h.prism('paint', [0, 0, z - 45], A, 90, [[930, 500], [930, 640], [948, 640], [1050, 512], [1040, 486]], { ...m, n, step: [0, 0, -1003], taper: 6, foot: 1, arm: 10 }); h.turned('paint', [1004, 474, z], UP, 8, [[0, 50], [46, 50]], { ...mc, n, step: [0, 0, -1003] }); }
    h.turned('paint', [929, 703, 2292], L, 20, [[0, 292], [22, 288], [38, 200]], m);
    h.turned('paint', [929, SP[0], SP[1]], L, 18, [[0, 236], [90, 230], [150, 190], [200, 170], [206, 0]], { ...m, arm: 30 }); h.turned('paint', [929, ID[0], ID[1]], L, 14, [[0, 150], [30, 146], [60, 100], [210, 92]], { ...m, arm: 20 });
    // the four rollers under the upper run: rubber on the F2, all of steel on the H
    for (const [i, j] of [[0, 3], [1, 2]]) { const [z, y] = ro[i], o = { ...m, n: 2, step: [0, ro[j][1] - y, ro[j][0] - z] }; if (H) h.turned('paint', [1118, y, z], L, 12, [[-188, 56], [0, 56], [0, 130], [80, 112], [116, 112], [196, 130], [174, 96], [190, 0]], o);
        else { h.turned('rubber', [1140, y, z], L, 18, [[0, 70], [5, 122], [67, 122], [84, 66], [101, 122], [163, 122], [168, 70]], { ...o, clean: 1 }); h.turned('paint', [1290, y, z], L, 16, [[-360, 60], [0, 60], [0, 74], [18, 70], [10, 56], [22, 0]], o); } }
    h.turned('paint', [930, 878, 429], L, 12, [[0, 92], [12, 88], [13, 0]], { ...m, n: 2, step: [0, 0, -1017] });
}
/** a cross of four bars, half s: dark on white, the white shows along its arms only */
export const kreuz = (b, at, ang, s, o) => { for (const [mat, w, k] of [['white', 0.9, 1], ['dark', 0.52, 3]]) { b.box(mat, at, ang, [w * s, 2 * s, k], { flat: 1, ...o }); b.box(mat, at, ang, [2 * s, w * s, k + 1], { flat: 1, ...o }); } };
/** the roof ahead of the turret and the deck behind it, the bolts of the plate behind */
export function roof(h, H, { rf, dk, rp }) {
    // the two hatches in their raised frames, open to the back, on two hinges each (the right one lies 85 further out: Munster, Aberdeen, the skirted tank); ahead of them the F2's clips, the H's posts that hold an open lid; the ridges that keep splashes off the turret's ring
    { const two = (k) => ({ n: 2, step: [k, 0, 0], arm: 5 }), at = rf.bz(582, 1580); h.prism('paint', at, rf.ang, 28, [[-298, 242], [-298, -206], [-268, -239], [268, -239], [298, -206], [298, 242], [272, 242], [272, -213], [-272, -213], [-272, 242]], two(-1249)); h.prism('paint', at, rf.ang, 24, [[-256, -141], [256, -141], [256, 199], [205, 244], [-205, 244], [-256, 199]], { ...two(-1249), taper: 3, arm: 14 });
        for (const [x, k] of [[432, -942], [759, -1554]]) h.box('paint', rf.bz(x, 1715), rf.ang, [86, 150, 38], { ...two(k), taper: 5 }); if (H) h.box('paint', rf.bz(589, 1915), rf.ang, [25, 12, 54], two(-1247)); else h.box('paint', rf.bz(581, 1824), rf.ang, [70, 14, 36], two(-1243)); }
    h.plate('paint', [[804, 1695, 1089], [1151, 1695, 614], [1197, 1655, 614], [822, 1655, 1128]], 8, { mir: 1, out: [1, 1, 1], foot: 1 }); h.plate('paint', [[1150, 1682, -446], [969, 1682, -677], [991, 1655, -694], [1172, 1655, -463]], 8, { mir: 1, out: [1, 1, -1], foot: 1 });
    // the deck: two doors with their louvres, the middle one, hinges, latches, handles, the raised frame of the filler, a cap
    h.box('paint', dk.bz(440, -1618), dk.ang, [842, 996, 6], { ...m, arm: 2 }); h.prism('paint', dk.bz(478, -1548, 4), dk.ang, 18, [[-216, -400], [-216, 400], [-180, 437], [180, 437], [216, 400], [216, -400], [180, -437], [-180, -437]], { ...m, taper: 3, arm: 5 }); h.box('black', dk.bz(478, -1548, 4), dk.ang, [392, 834, 19], { ...m, flat: 1, clean: 1 });
    h.box('paint', dk.bz(478, -1270, 22), dk.ang, [394, 88, 5], { ...m, n: 5, step: [0, -3.9, -139], arm: 5 }); h.box('paint', dk.bz(478, -1201, 22), dk.ang, [394, 9, 3], { ...m, n: 6, step: [0, -3.9, -139], flat: 1, clean: 1 }); h.box('paint', dk.bz(-95, -1618, 4), dk.ang, [226, 1012, 14], { taper: 3, arm: 5 });
    h.box('paint', dk.bz(160, -1610, 4), dk.ang, [148, 390, 44], { taper: 6, arm: 3 }); for (const x of [21, -842]) h.box('paint', dk.bz(x, -1250, 4), dk.ang, [94, 58, 20], { n: 2, step: [0, -20.4, -740], taper: 5, arm: 5 });
    loop(h, 'paint', 9, dk.bz(770, -1670, 4), dk.bz(770, -1820, 4), [0, 1, 0], 38, m); loop(h, 'paint', 9, dk.bz(-130, -1290, 16), dk.bz(-130, -1420, 16), [0, 1, 0], 26, { n: 2, step: [0, -16, -580] }); h.turned('paint', [760, 1658, -1010], UP, 10, [[0, 74], [12, 68], [16, 0]], { mir: 1, arm: 8 });
    // the hooks it is lifted by, beside the plate ahead; the gussets under the step of its sides
    hook(h, lay(h, [1084, 1228, 1411], [76.5, 0]), 1541, 1843);
    h.prism('paint', [0, 0, -808], A, 9, [[1188, 1228], [1400, 1228], [1188, 1348]], { mir: H ? 0 : 1, foot: 1, arm: 5 });
    // behind: rows of pointed bolts, the strip along its foot, the round lid over the cooling water's pipe
    const bolt = (x, y, x1, y1, o) => knob(h, rp.by(x, y), rp.ang, 2, to(rp.by(x, y), rp.by(x1, y1)), o);
    bolt(1110, 1580, 1120, 1472, m); bolt(965, 1582, 967, 1465, m); bolt(1080, 1386, 1008, 1302, m); for (const x of H ? [123, -190] : [55, -250]) bolt(x, 1579, x, 1462);
    h.box('paint', rp.by(-26, 1276), rp.ang, [1810, 44, 11], { arm: 5 }); h.turned('paint', rp.by(-507, 1338), rp.ang, 18, [[0, 88], [7, 87], [10, 80], [10, 0]], { arm: 5 }); h.box('paint', rp.by(-425, 1344), rp.ang, [104, 88, 22], { taper: 5, arm: 5 });
}
/** spare links in a row on a plate p (lay: u across, v up), k apart: their plates with the seams between, the open horns in the middle, the loops at both ends; bar: how far from the middle the bar that holds them lies; up: how high they stand on their holders */
export function links(b, p, n, { k = 122, bar, over = 90, up = 0 } = {}) {
    const u = -(n - 1) / 2 * k, a = p.ang, o0 = p.at(0, 0), s = { n, step: p.at(k, 0).map((v, i) => v - o0[i]) }, eye = (v, r, w0, w1, e) => b.tube('track', r, 4, [p.at(u - 45, v, w0 + up), p.at(u - 29, v + e, w1 + up), p.at(u + 29, v + e, w1 + up), p.at(u + 45, v, w0 + up)], s);
    b.box('track', p.at(0, 0), a, [n * k - 6, 316, 24 + up], { taper: 3, arm: 15 }); b.box('track', p.at(0, 96, 24 + up), a, [n * k - 12, 34, 12], { n: 2, step: p.at(0, -192).map((v, i) => v - o0[i]), taper: 5 }); eye(0, 13, 18, 98, 0); eye(170, 14, 6, 44, 20); eye(-170, 14, 6, 44, -20); b.box('black', p.at(u + k / 2, 0, 38 + up), a, [8, 330, 1], { ...s, n: n - 1, flat: 1, clean: 1 });
    if (bar !== undefined) { b.box('paint', p.at(0, bar, 24), a, [n * k + over, 40, 9], { arm: 5 }); nut(b, 'steel', p.at(-(n * k + over) / 2 + 22, bar, 33), a, 15, 14, 2, 0, p.at(n * k + over - 44, 0).map((v, i) => v - o0[i])); }
}
/** what both have ahead: the ball with the machine gun beside the driver, the brakes' two doors on the slope with their hinges and cowls, the door between them, the plates that close the mudguards inside, their hinges, the brackets for towing */
export function ahead(h, H, { fp, gl, ns }) {
    { const w = H ? 40 : 95, z = fp.by(0, 1397)[2], f = { flat: 1, clean: 1 }; h.turned('paint', fp.by(-594, 1397), fp.ang, 22, H ? [[0, 148], [14, 142], [26, 126], [36, 102], [40, 80], [40, 0]] : [[0, 153], [32, 150], [62, 138], [84, 114], [95, 90], [95, 0]], { arm: 5 }); h.turned('dark', fp.by(-594, 1397), fp.ang, 22, H ? [[0, 158], [3, 156], [3, 142]] : [[31, 154], [39, 152]], { arm: 5 });
        h.box('black', H ? fp.by(-598, 1409, w) : fp.by(-594, 1397, w), fp.ang, H ? [176, 116, 1] : [148, 96, 1], f); if (H) h.box('paint', fp.by(-596, 1397, w), fp.ang, [140, 88, 2], f); h.turned('steel', [-600, 1400, z + (H ? 34 : 60)], [0, H ? 4 : 2], 8, H ? [[0, 26], [70, 25], [72, 21], [200, 21], [202, 26], [310, 24], [314, 19], [372, 19], [370, 0]] : [[0, 24], [60, 21], [400, 20], [402, 17], [480, 17], [478, 0]], { arm: 5 }); }
    h.prism('paint', gl.bz(680, 2480), gl.ang, 7, [[-172, -300], [-140, -333], [140, -333], [172, -300], [172, 333], [-172, 333]], { ...m, taper: 2, arm: 7 }); h.prism('paint', gl.bz(-113, 2620), gl.ang, 8, [[-317, -186], [-288, -214], [288, -214], [317, -186], [317, 200], [-317, 200]], { taper: 2, arm: 8 }); h.box('paint', gl.bz(H ? 689 : 666, H ? 2806 : 2800, 4), gl.ang, [H ? 176 : 192, 92, 22], { ...m, taper: 8, arm: 5 });
    h.turned('paint', gl.bz(H ? 696 : 668, 2311, H ? 8 : 26), [0, gl.ang[1] - 90], 14, [[0, 0], [2, 78], [64, 83], [112, 72], [144, 48], [160, 0]], { ...m, arm: 14 });
    h.plate('paint', [[930, 1228, 2018], [930, 1228, 2600], [930, 1206, 2752], [930, 1172, 2862], [930, 975, 2866], [930, 1228, 2010]], 5, { mir: 1, out: [1, 0, 0], foot: 1, arm: 5 }); { const p = slab(FLAP(H), [1172, 2862]), o = { ...m, n: 2, step: [288, 0, 0], arm: 4 }; h.tube('paint', 14, 6, [[H ? 1018 : 970, 1168, 2878], [H ? 1158 : 1110, 1168, 2878]], o); h.box('paint', p.by(H ? 1086 : 1034, 1138, 1), p.ang, [H ? 50 : 100, 56, 6], o); }
    // the brackets for towing on the nose: a plate, its bolts, two lugs that draw in to the pin between them
    { const y = H ? 784 : 810, q = ns.by(760, y - 38, 17), o = { ...m, foot: 1, arm: 20 }; h.box('paint', ns.by(770, y), ns.ang, [H ? 254 : 268, H ? 196 : 186, 20], { ...m, taper: 4, arm: 10 }); for (const v of [y + 72, y - 72]) nut(h, 'paint', ns.by(662, v, 20), ns.ang, 21, 18, 2, 0, [216, 0, 0], m);
        h.prism('paint', q, [0, 68], 92, [[-130, 14], [-54, -100], [-30, -100], [-24, 14]], o); h.prism('paint', q, [0, 68], 92, [[24, 14], [30, -100], [54, -100], [130, 14]], o); h.tube('steel', 15, 6, [[694, q[1] + 12, q[2] + 93], [826, q[1] + 12, q[2] + 93]], m); }
}
/** what holds a trailer behind, under the shelf (Munster, Thun, El Goloso, the skirted tank): the belly's lip and a second plate over it, between two tall gussets and two small ones; the short pipe that leads the crank of the starter past the silencer */
export function coupling(h) {
    const o = { foot: 1, arm: 12 }; h.prism('paint', [356, 0, 0], L, 12, [[2205, 506], [2279, 506], [2300, 836], [2205, 836]], { ...m, ...o }); h.box('paint', [123, 554, -2265], L, [120, 76, 10], { ...o, n: 2, step: [-256, 0, 0] });
    h.prism('paint', [0, 505, -2205], UP, 12, [[-760, 0], [760, 0], [760, 112], [372, 88], [356, 58], [190, 128], [-190, 128], [-356, 58], [-372, 88], [-760, 112]], o); h.prism('paint', [0, 592, -2205], UP, 18, [[-356, 0], [356, 0], [356, 66], [170, 134], [-170, 134], [-356, 66]], o);
    h.turned('paint', [134, 905, -2203], [193.5, -3], 10, [[0, 48], [14, 48], [16, 33], [190, 31], [190, 24], [130, 24], [128, 0]], { arm: 5 });
}
/** the bin behind the turret: B its lower half, its lid over it (half outlines from ahead to behind), the rear part of the lid on three hinges, latched behind. The F2's is a box round behind (Munster), the H's wider and shorter, inside its skirts (Latrun) */
export function bin(t, H) {
    const lid = (z) => 2312 + (z + 800) * (H ? 0.088 : 0.07), at = (q, y) => q.map(([x, z]) => [TX + x, typeof y === 'function' ? y(z) : y, z]), c = { arm: [3, 3, 3, 3], foot: 1 }; let B, C;
    if (H) {
        const r = (d, q) => [[0, -860], [440, -760], [560, -1000], [584, -1390], [500, -1492], [250, -1544], [0, -1552]].map(([x, z], i) => [Math.max(0, x - d * (i ? 1 : 0)), z + (i > 2 ? q : 0)]);
        B = [at(r(74, 72), 1752), at(r(40, 40), 2096)]; C = [at(r(6, 6), 2092), at(r(2, 2), (z) => lid(z) - 16), at(r(14, 12), lid)];
    } else {
        const behind = [[330, -1558], [190, -1625], [0, -1631]], o = [[0, -880], [440, -766], [520, -798], [520, -1398], [400, -1512], [190, -1628], [0, -1634]];
        B = [at([[0, -960], [372, -930], [419, -978], [419, -1494], ...behind], 1788), at([[0, -880], [372, -840], [419, -888], [419, -1494], ...behind], 2134)]; C = [at(o, 2128), at(o, (z) => lid(z) - 18), at(o.map(([x, z]) => [x * 0.976, z < -1300 ? z + 12 : z]), lid)];
    }
    t.cast('paint', B, [1, 1], c); t.cast('paint', C, [1, 1], c);
    const L1 = slab([lid(-800), -800], [lid(-1500), -1500], 1); { const w = H ? [[554, 0], [570, -248], [486, -350], [236, -402]] : [[507, 0], [507, -256], [390, -370], [185, -486]]; t.prism('paint', L1.bz(TX, -1130), L1.ang, 12, [...w.map(([u, v]) => [-u, v]), ...[...w].reverse()], { taper: 2, arm: 3 }); t.box('paint', L1.bz(TX - (H ? 260 : 330), -1108), L1.ang, [66, 112, 15], { n: 3, step: [H ? 360 : 330, 0, 0], taper: 3, arm: 3 }); } if (H) t.box('paint', [TX - 205, 2104, -1538], BK, [54, 150, 20], { n: 2, step: [410, 0, 0], taper: 4, arm: 3 }); else t.box('paint', [104, 2212, -1630], BK, [42, 100, 16], { taper: 4, arm: 3 });
    { const p = H ? lay(t, [TX + 566, 2170, -1000], [93, 0]) : lay(t, [TX + 520, 2170, -1000], L); t.box('paint', p.on(H ? 2186 : 2196, -900, H ? -6 : -3), p.ang, [430, H ? 22 : 34, 14], { ...m, foot: 1, arm: 3 }); pin(t, 'steel', p.on(H ? 2186 : 2196, -760, H ? 8 : 11), p.ang, 10, 7, 4, 0, to(p.on(2186, 0), p.on(2186, -92)), m); }
    return facet(t, B[1][2], B[1][3], B[0][2]);
}
/** the visors in the turret's front plate: an opening under a thick cap that swings out from the plate's upper edge (the gunner's; two: the loader's as well); the hole of the gunner's sight, the machine gun beside the gun */
export function face(t, g, two) {
    const p = slab([1695, 1068], [2204, 992]), x = TX + (two ? 565 : 555), o = two ? { n: 2, step: [-1165, 0, 0] } : {}, mg = (mat, z, q, o) => g.turned(mat, [TX - 345, 1995, z], A, 12, q, o);
    if (two) {
        t.box('paint', p.by(x, 2020), p.ang, [142, 196, 16], { ...o, taper: 5, arm: 5 }); t.box('paint', p.by(x, 2126), p.ang, [128, 100, 54], { ...o, arm: 5 }); t.box('black', p.by(x, 2002), p.ang, [106, 132, 17], { ...o, flat: 1, clean: 1 });
        t.prism('paint', [x, 2140, 1074], [0, 44], 48, [[-85, -40], [-60, -92], [60, -92], [85, -40], [85, 30], [58, 92], [-58, 92], [-85, 30]], { ...o, taper: 52, foot: 1, arm: 5 });
    } else { t.prism('paint', p.by(x, 2020), p.ang, 52, [[-88, -62], [-44, -100], [44, -100], [88, -62], [88, 64], [32, 100], [-32, 100], [-88, 64]], { taper: 54, arm: 5 }); t.box('paint', p.by(476, 2057), [0, p.ang[1], -26], [126, 12, 14], { arm: 5 }); }
    disc(t, 'black', p.by(463, 2004, 3), p.ang, 18);
    if (two) { mg('paint', 1178, [[0, 56], [112, 53], [122, 44], [124, 0]], { arm: 5 }); mg('steel', 1300, [[0, 29], [16, 28], [28, 19], [60, 19], [61, 0]]); } else { mg('paint', 1178, [[0, 62], [28, 54], [62, 36], [104, 31], [105, 0]], { arm: 5 }); mg('black', 1284, [[0, 21], [1, 0]], c); }
}
/** the wheels' own bodies, the track, the numbers that go with them */
export function gear(M, H) {
    const X = 1225, SP = H ? [688, 2572] : [713, 2565], ID = H ? [608, -2199] : [592, -2212], from = (y, z) => (x, r = 0, a = 0) => [X + x, y + r * Math.cos(a * rad), z + r * Math.sin(a * rad)];
    const wheel = (name, turn, late) => {
        const b = new Body(name, M, [X, 0, 0]), at = from(0, 0); b.turned('rubber', at(-125), L, 26, [[0, 186], [0, 229], [6, 235], [69, 235], [75, 229], [75, 186]], { n: 2, step: [175, 0, 0], clean: 1 }); b.turned('paint', at(-122), L, 22, [[0, 60], [2, 188], [70, 188], [70, 92], [176, 92], [176, 188]], c);
        if (late) { b.turned('paint', at(52), L, 26, [[0, 188], [71, 188], [71, 176], [38, 166], [30, 92], [34, 84], [66, 82], [72, 76], [72, 0]]); disc(b, 'black', at(89.5, 128, turn), L, 23, 8, 6, [60, 0, 0], { how: 1 }); b.turned('paint', at(84, 135, turn + 30), L, 8, [[0, 19], [10, 15], [10, 0]], { n: 6, how: 1, step: [60, 0, 0], clean: 1 }); disc(b, 'black', at(95, 135, turn + 30), L, 9, 6, 6, [60, 0, 0], { how: 1 }); }
        else { b.turned('paint', at(52), L, 26, [[0, 188], [71, 188], [71, 176], [42, 164], [34, 108], ...(H ? [[52, 98], [59, 96], [59, 74], [82, 68], [92, 54], [92, 26], [84, 20], [84, 0]] : [[60, 99], [68, 97], [80, 27], [72, 14], [72, 0]])]); b.turned('paint', at(H ? 88 : 76, 95, turn), [0, 90 - turn], 6, H ? [[0, 23], [50, 8], [58, 0]] : [[0, 23], [62, 12], [68, 0]], { n: 8, how: 1, step: [45, 0, 0] }); pin(b, 'steel', at(H ? 109 : 119, 87, turn + 11), L, 12, 12, 6, 1, [60, 0, 0]); }
        return b;
    };
    const w1 = wheel('wheel1', 0, 0), w2 = wheel('wheel2', 22, H), s = new Body('sprocket', M, [X, ...SP]), sa = from(...SP), d = new Body('idler', M, [X, ...ID]), da = from(...ID);
    s.ring('paint', sa(94), L, { teeth: 20, per: 4, inside: 296, foot: 350, tip: 396, h: 22 }, { n: 2, step: [-210, 0, 0], foot: 1 }); s.turned('paint', sa(-92), L, 22, [[0, 300], [4, 190], [150, 190], [182, 210]], c);
    if (H) { for (const a of [-10, 10]) s.box('paint', sa(94, 226, a), [90, 0, a * 0.7], [15, 164, 26], { n: 6, how: 1, step: [60, ...SP], clean: 1 }); s.turned('paint', sa(88), L, 26, [[0, 152], [34, 150], [36, 143], [58, 141], [60, 0]]); pin(s, 'steel', sa(147, 122), L, 13, 14, 12, 1, [30, ...SP]); }
    else { s.prism('paint', sa(92), L, 23, [[-35, 140], [35, 140], [34, 262], [56, 304], [-56, 304], [-34, 262]], { n: 6, how: 1, step: [60, ...SP], foot: 1, clean: 1 }); s.turned('paint', sa(88), L, 26, [[0, 160], [30, 158], [34, 153], [54, 153], [60, 146], [62, 0]]); pin(s, 'steel', sa(146, 126), L, 17, 16, 12, 1, [30, ...SP]); }
    pin(s, 'steel', sa(116, 320), L, 11, 8, 20, 1, [18, ...SP]);
    d.turned('paint', da(-62), L, 28, [[-27, 296], [-27, 324], [0, 340], [27, 324], [27, 296], [0, 282], [-27, 296]], { n: 2, step: [124, 0, 0] }); for (const x of [62, -62]) d.tube('paint', 26, 6, [da(x, 84), da(x, 300)], { n: 7, how: 1, step: [51.43, ...ID] }); d.turned('paint', da(-86), L, 20, [[0, 104], [168, 104], [173, 78], [190, 70], [192, 0]]); pin(d, 'paint', da(84, 90), L, 10, 10, 8, 1, [45, ...ID]);
    // a link: from its pin (0) 120 ahead to the next; below (y) the ground's side; the horn that guides it is an open loop
    const k = new Body('link', M, [0, 0, 0]);
    k.box('track', [175, 0, 58], UP, [50, 100, 26], { ...mc, foot: 1 }); k.box('track', [0, 4, 58], UP, [148, 80, 18], { foot: 1, clean: 1 }); k.box('track', [0, 12, 110], DN, [398, 30, 33], { taper: 2, foot: 1 }); k.box('track', [-137, -20, 110], DN, [118, 26, 6], { n: 3, step: [137, 0, 0], taper: 2 }); k.box('track', [0, 16, 22], DN, [398, 20, 28], { foot: 1, clean: 1 });
    k.box('track', [46, 6, 58], DN, [12, 70, 28], mc); k.box('track', [175, 12, 110], DN, [50, 40, 44], mc); k.turned('track', [-199, 0, 0], L, 8, [[0, 0], [0, 17], [62, 17], [62, 0]], { n: 4, step: [112, 0, 0], clean: 1 }); k.turned('track', [-135, 0, 120], L, 8, [[0, 0], [0, 17], [46, 17], [46, 0]], { n: 3, step: [112, 0, 0], clean: 1 });
    k.prism('track', [-23, 0, 0], L, 46, [[-22, 18], [-42, 18], [-50, 84], [-34, 92]], { foot: 1, clean: 1 }); k.prism('track', [-23, 0, 0], L, 46, [[-98, 18], [-86, 92], [-70, 84], [-78, 18]], { foot: 1, clean: 1 }); k.prism('track', [-23, 0, 0], L, 46, [[-34, 92], [-50, 78], [-70, 78], [-86, 92], [-76, 98], [-44, 98]], { foot: 1, clean: 1 }); nut(k, 'track', [199, 0, 0], L, 12, 8, 1, 0, [0, 0, 0], m);
    const Z = [1995, 1492, 989, 486, -16, -519, -1022, -1525], wh = Z.map((z) => ({ z, y: 280, r: 257 })), ro = H ? [[1648, 901], [712, 921], [-276, 919], [-1297, 896]] : [[1645, 922], [715, 932], [-294, 938], [-1296, 901]];
    const V = way([{ z: SP[1], y: SP[0], r: 384 }, ...wh, { z: ID[1], y: ID[0], r: 362 }], [...ro].reverse().map(([z, y]) => ({ z, y, r: H ? 144 : 145 })), 99, 120, { sag: 12 });
    return { wheels: [w1, w2, s, d, k], SP, ID, ro, num: { way: V, links: 99, pitch: 120, x: X, wheels: Z.map((z, i) => [z, 280, H ? (i > 1 && i < 6 ? 1 : 0) : i % 2]), wheelR: 235, sprocket: [SP[1], SP[0], 384], idler: [ID[1], ID[0], 362], wide: [200, 44, 1] } };
}

// ================================================================ the turret (its own 0: the ring's middle)
const RINGS = [[[0, 1684, 1070], [599, 1684, 1070], [970, 1684, 622], [1003, 1684, 110], [785, 1684, -701], [568, 1684, -803], [373, 1684, -892], [193, 1684, -970], [0, 1684, -1010]],
    [[0, 1996, 1024], [797, 1996, 1024], [798, 1996, 1023], [860, 1996, 110], [636, 1996, -672], [460, 1996, -757], [303, 1996, -832], [156, 1996, -896], [0, 1996, -930]],
    [[0, 2204, 992], [708, 2204, 992], [709, 2204, 991], [714, 2314, 110], [490, 2314, -640], [354, 2313, -709], [233, 2312, -770], [121, 2311, -823], [0, 2310, -850]]].map((r) => r.map(([x, y, z]) => [x + TX, y, z]));
export function turret(M, H) {
    const t = new Body('turret', M, [TX, 1695, 0]), X = (w) => TX + w;
    t.cast('paint', RINGS, [1, 1], { foot: 1, arm: [50, 35, 32, 4] }); const cast = t.ops[0], f1 = facet(t, RINGS[1][2], RINGS[1][3], RINGS[2][2]), f2 = facet(t, RINGS[1][3], RINGS[1][4], RINGS[2][3]), f3 = facet(t, RINGS[1][4], RINGS[1][5], RINGS[2][4]), rt = slab([2204, 992], [2314, 110]);
    // the roof (the plate ahead is the casting's own: 50 mm, also behind the mantlet, which counts little for that)
    t.plate('paint', [[X(-708), 2206, 992], [X(708), 2206, 992], [X(713), 2316, 110], [X(-713), 2316, 110]], H ? 16 : 10, { out: [0, 1, 0] }); t.plate('paint', [[714, 110], [490, -640], [233, -770], [0, -850], [-233, -770], [-490, -640], [-714, 110]].map(([x, z]) => [X(x), 2316 - (z < 0 ? 2 * z / -850 : 0), z]), H ? 25 : 10, { out: [0, 1, 0] });
    // the welds of the front corners, of the plate behind
    t.tube('weld', 9, 5, [[X(969), 1690, 624], [X(797), 1996, 1024], [X(613), 1707, 1067]], m); t.tube('weld', 8, 5, [[X(783), 1691, -701], [X(636), 1996, -672], [X(491), 2310, -640]], m);
    return { t, f1, f2, f3, rt, cast, X };
}
/** the doors in its sides: two leaves on their hinges, the holder, the strip against rain, the handle above; plain 1: behind skirts, without what nobody sees */
export function doors(t, f2, plain) {
    const a = f2.ang, on = f2.on, leaf = [[-122, -180], [-96, -207], [122, -207], [122, 207], [-96, 207], [-122, 180]], d = { ...m, taper: 4, foot: 1, arm: 3 }; t.prism('paint', on(2005, -167), a, 14, leaf.map(([u, v]) => [u < 0 ? u - 50 : u, v]), d); t.prism('paint', on(2005, -398), a, 14, leaf.map(([u, v]) => [-u, v]).reverse(), d);
    if (!plain) {
        t.prism('paint', on(2011, -136, 12), a, 36, [[-104, -56], [-80, -80], [80, -80], [104, -56], [104, 60], [84, 80], [-84, 80], [-104, 60]], { ...m, taper: 14, arm: 5 }); t.box('black', on(1997, -148, 12), a, [128, 9, 37], { ...m, flat: 1, clean: 1 }); t.prism('paint', on(2007, -374, 12), a, 28, [[-60, -58], [-42, -76], [42, -76], [60, -58], [60, 76], [-60, 76]], { ...m, taper: 10, arm: 5 }); t.box('paint', on(2039, -262, 12), a, [22, 60, 34], { ...m, taper: 4, arm: 5 });
        knob(t, on(1872, -226, 13), a, 2, to(on(1872, -226), on(1870, -335)), m);
    }
    for (const z of [38, -524]) { t.tube('paint', 12, 6, [on(2182, z + 21, 12), on(1770 + (z < 0 ? 76 : 0), z - (z < 0 ? 20 : 29), 12)], m); if (!plain) t.box('paint', on(2146, z + 17, 4), a, [54, 46, 22], { ...m, n: 3, step: on(1866, z - 17).map((v, i) => (v - on(2146, z + 17)[i]) / 2), taper: 4, arm: 5 }); }
    if (!plain) { t.box('paint', on(1804, 44), a, [104, 50, 26], { ...m, arm: 5 }); t.tube('paint', 15, 6, [on(1830, 22, 20), on(1822, 20, 92), on(1762, 12, 96)], m); }
    t.box('paint', on(plain ? 2262 : 2216, -220), a, [652, plain ? 92 : 13, 26], { ...m, foot: 1, arm: 5 }); loop(t, 'paint', 11, [688, 2308, -62], [612, 2308, -336], [0, 1, 0], 62, m);
}
/** the cupola: a wide foot, the band whose five blocks close five slits (one straight ahead), the rim. The H's is 95 mm thick and as much wider all round (Thun, five photographs), the F2's 50 mm (Munster, two). What lies on top is each tank's own */
export function cupola(t, H) {
    const z = H ? -441 : -493, cu = (y) => [TX, y, z], at = (y, r, a) => [TX + Math.sin(a * rad) * r, y, z + Math.cos(a * rad) * r], C5 = { n: 5, how: 2, step: [72, TX, z], clean: 1, flat: 1 };
    t.turned('paint', cu(2306), UP, 32, H ? [[0, 436], [84, 440], [150, 428], [154, 418], [210, 418], [256, 386], [258, 376], [300, 376], [308, 370], [308, 346], [290, 344]] : [[0, 354], [36, 376], [148, 388], [150, 372], [233, 368], [246, 352], [248, 332], [300, 332], [308, 326], [308, 290], [290, 288]], { arm: H ? 95 : 50 });
    t.box('black', at(H ? 2462 : 2468, H ? 416 : 370, 0), A, [H ? 164 : 148, H ? 38 : 26, 3], C5);
    for (const [y, r, p, l] of H ? [[2423, 431, 10.25, 62], [2512, 415, 0, 60]] : [[2398, 380, -6, 104], [2500, 368, 2.75, 76]]) t.box('black', at(y, r, 11.25), [11.25, p], [4, l, 3], { ...C5, mir: 1 });
    return cu;
}
// ================================================================ the gun (its own 0: the trunnions): a bent plate, the drum behind it, the cradle's box with its flange, the sleeve, the barrel and its brake
export function gun(M, H) {
    const Q = [TX, 1970, 872], g = new Body('gun', M, Q), gy = 1970, X = (w) => TX + w, o = [[1766, 1140], [1784, 1152], [1823, 1163], [1890, 1181], [1963, 1190], [2034, 1182], [2088, 1168], [2136, 1147], [2166, 1128]];
    g.prism('cast', [X(-440), 0, 0], L, 755, [...o.map(([y, z]) => [-z, y]), ...[[2150, 1088], [2083, 1118], [1989, 1140], [1890, 1133], [1782, 1100]].map(([y, z]) => [-z, y])], { foot: 1, clean: 1, arm: 10 });
    g.turned('cast', [X(-520), 1974, 872], L, 22, [[0, 155], [58, 214], [847, 214], [905, 155]], { arm: 5 });
    // ---- the box round the cradle, its flange with four bolts, the sleeve, the barrel
    const F = [[-256, -62], [-222, -110], [0, -138], [222, -110], [256, -62], [256, 64], [222, 106], [0, 134], [-222, 106], [-256, 64]]; g.prism('cast', [TX, gy, 1150], A, 396, F, { taper: 8, arm: 5 }); g.prism('cast', [TX, gy, 1544], A, 34, F, { taper: 4, foot: 1, arm: 5 }); for (const y of [76, -74]) nut(g, 'paint', [X(-220), gy + y, 1577], A, 22, 18, 2, 0, [440, 0, 0]);
    g.turned('paint', [TX, gy, 1574], A, 24, [[0, 130], [12, 116], [30, 107], [420, 103], [506, 102], [524, 94], [531, 78], [531, 60]], { arm: 40 });
    // the walls above and below a chamber's openings, a wider ring ahead of a narrower one: [z, half the opening, half as wide, a place on the way round, the radius]
    const walls = (...q) => { for (const k of [1, -1]) g.cast('paint', q.map(([z, y, x, u, v, r]) => { const w = [[0, y], [x, y], [u, v], [0, r]]; return (k < 0 ? w.reverse() : w).map(([a, e]) => [TX + a, gy + k * e, z]); }), [1, 1], { arm: [25, 25, 25, 25] }); };
    if (!H) {
        g.turned('paint', [TX, gy, 2090], A, 22, [[0, 72], [20, 71.5], [640, 65], [1283, 58], [1284, 62], [1406, 63], [1407, 0]], { arm: 25 }); g.turned('paint', [TX, gy, 3572], A, 24, [[0, 0], [0, 96], [14, 99], [32, 95], [52, 82], [69, 62], [79, 46], [79, 0]], { arm: 25 });
        walls([3496, 40, 48, 30, 55, 63], [3574, 59, 77, 54, 81, 97]); disc(g, 'black', [TX, gy, 3498], A, 38, 12); disc(g, 'black', [TX, gy, 3652], A, 45, 14);
    } else {
        g.turned('paint', [TX, gy, 2090], A, 22, [[0, 72], [20, 71.5], [900, 63], [1745, 58], [1746, 63], [1856, 63], [1857, 0]], { arm: 25 }); g.turned('paint', [TX, gy, 4030], A, 24, [[0, 0], [0, 124], [5, 130], [11, 129], [24, 113], [54, 105], [54, 0]], { arm: 25 }); g.turned('paint', [TX, gy, 4162], A, 24, [[0, 0], [0, 107], [8, 113], [42, 113], [64, 94], [82, 58], [82, 0]], { arm: 25 });
        const s = (k) => Array.from({ length: 5 }, (_, i) => { const a = (33 + 28.5 * i) * rad; return [105 * Math.cos(a), k * 105 * Math.sin(a)]; }); walls([3936, 41, 48, 30, 55, 63], [4032, 62, 107, 64, 106, 124]); for (const k of [1, -1]) g.prism('paint', [TX, gy, 4076], A, 90, s(k), { clean: 1, arm: 25 });
        disc(g, 'black', [TX, gy, 3947], A, 38, 12); disc(g, 'black', [TX, gy, 4085], A, 48, 14, 2, [0, 0, 160]);
    }
    return { g, Q, gy, X };
}
