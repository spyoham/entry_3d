// Infantry Tank Mk IV, Churchill Mk VII (A22F), Normandy 1944. Lengths in mm.
import { Body, wallOf, roofOf, frame } from './parts.mjs'; import { way } from './track.mjs'; import { tidy } from './british.mjs'; import { coarse } from './brits.mjs'; import { star, thrift } from './sherman.mjs';
/** the same outlines in fewer letters: each begins at the corner from which it takes the fewest (the edge that closes it is never written), and where its face stands square, that corner is also the part's place */
const near = (bodies) => {
    const c = (v) => (v ? 1.6 * Math.floor(Math.log2(Math.abs(v) + 1)) + 2.5 : 0.7);
    for (const b of bodies) for (const o of b.ops) if (o.kind === 1) {
        const [h, n, ...g] = o.geo, P = Array.from({ length: n }, (_, i) => [g[2 * i], g[2 * i + 1]]), from = (s) => P.map((_, j) => P[(s + j) % n]), k = P.map((_, s) => from(s).reduce((w, p, j, q) => w + c(p[0] - (q[j - 1]?.[0] ?? 0)) + c(p[1] - (q[j - 1]?.[1] ?? 0)), 0)), Q = from(k.indexOf(Math.min(...k)));
        const f = frame(o.ang.map((a) => a / 4)), z = o.ang.every((a) => a % 360 === 0) ? Q[0] : [0, 0]; o.at = o.at.map((v, i) => Math.round(v + f.U[i] * z[0] + f.V[i] * z[1])); o.geo = [h, n, ...Q.flatMap(([u, v]) => [u - z[0], v - z[1]])];
    }
    return bodies;
};
/** tidy() tries four of the parts to begin the text with, the first among them: from these on it ends with the fewest letters */
const from = (bodies, k) => { for (const b of bodies) if (k[b.name]) b.ops.unshift(...b.ops.splice(k[b.name], 1)); return bodies; };
export default function churchill7(M) {
    // the hull and the running gear are told from the tenth wheel (z 0 there: the wheels stand 476.25 apart) and from 22 above the ground; Z: how far ahead of that wheel the middle of the turret ring is
    const Z = 2080, Y = 22, UP = [0, 90], DN = [0, -90], L = [90, 0], RT = [270, 0], A = [0, 0], BK = [180, 0], mir = { mir: 1 }, worn = { mir: 1, clean: 0 }, thin = { mir: 1, arm: 4 }, yz = (x, pts) => pts.map(([y, z]) => [x, y, z]), W = 1348;
    const bolt = (b, at, ang, q, n = 1, how = 0, step = [0, 0, 0], o) => b.turned('paint', at, ang, 6, [[0, q], [q * 0.7, q * 0.86], [q, 0]], { n, how, step, clean: 1, ...o });
    const stud = (b, at, ang, q, n = 1, how = 0, step = [0, 0, 0], o) => b.turned('paint', at, ang, 6, [[0, q], [q * 0.6, 0]], { n, how, step, clean: 1, ...o });
    const cc = (p) => (p.reduce((s, q, i) => { const r = p[(i + 1) % p.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0) < 0 ? [...p].reverse() : p);
    // ================================================================ the hull
    const h = new Body('hull', M, [0, 900, Z]);
    // ---- armour: the sides of the boxes the tracks run round, 95 mm, in two pieces; the horns ahead of them
    h.plate('paint', yz(W, [[1376, -251], [1379, 3955], [963, 4475], [733, 4475], [726, 3920], [713, 950], [711, -251]]), 95, { mir: 1, out: [1, 0, 0] });
    h.plate('paint', yz(W, [[1376, -255], [1366, -1232], [1300, -1318], [1195, -1374], [1075, -1386], [985, -1360], [895, -1314], [812, -1238], [752, -1092], [729, -800], [711, -255]]), 95, { mir: 1, out: [1, 0, 0] });
    h.plate('paint', yz(1307, [[1271, 4000], [1271, 4925], [1214, 5055], [1000, 5055], [914, 4920], [733, 4619], [722, 4464], [900, 4000]]), 45, { mir: 1, foot: 1, out: [1, 0, 0] });
    h.plate('paint', yz(800, [[1300, 3900], [1300, 4925], [1240, 5055], [1000, 5055], [914, 4920], [733, 4640], [600, 4600], [600, 3900]]), 42, { mir: 1, foot: 1, out: [1, 0, 0] });
    // the driver's plate 152, the glacis 57 (cut out under the machine gun's ring), the nose 140
    h.plate('paint', [[-788, 1530, 4078], [788, 1530, 4078], [788, 1160, 4078], [-788, 1160, 4078]], 152, { foot: 1, out: [0, 0, 1] });
    const gl = (x, z) => [x, 1253 - (z - 4078) * 0.401, z];
    h.plate('paint', [gl(-738, 4074), gl(82, 4074), gl(178, 4250), gl(436, 4250), gl(518, 4074), gl(738, 4074), gl(738, 4644), gl(-738, 4644)], 57, { out: [0, 1, 0] });
    h.plate('paint', [[-738, 1026, 4644], [738, 1026, 4644], [738, 936, 4759], [-738, 936, 4759]], 57, { out: [0, 1, 1] });
    h.plate('paint', [[-738, 936, 4759], [738, 936, 4759], [738, 614, 4643], [-738, 614, 4643]], 140, { foot: 1, out: [0, 0, 1] });
    h.plate('paint', [[-738, 614, 4643], [738, 614, 4643], [738, 575, 4596], [-738, 575, 4596]], 100, { out: [0, -1, 1] });
    // the roof, the walls above the tracks, the deck that goes down behind
    h.plate('paint', [[-788, 1530, 4078], [788, 1530, 4078], [745, 1578, 4010], [-745, 1578, 4010]], 19, { out: [0, 1, 1] });
    h.plate('paint', [[-788, 1578, 4010], [788, 1578, 4010], [788, 1574, 300], [-788, 1574, 300]], 19, { out: [0, 1, 0] });
    h.plate('paint', [[-788, 1574, 300], [788, 1574, 300], [752, 1509, -1652], [-752, 1509, -1652]], 13, { out: [0, 1, 0] });
    h.plate('paint', yz(785, [[1574, 4010], [1530, 4078], [1290, 4078], [1290, -181], [1552, -181], [1572, 300]]), 95, { mir: 1, out: [1, 0, 0] });
    h.plate('paint', yz(745, [[1552, -181], [1502, -1705], [1483, -1762], [1427, -1791], [1367, -1772], [1338, -1723], [1290, -1640], [1160, -1625], [1030, -1610], [915, -1500], [825, -1335], [575, -870], [575, -181]]), 32, { mir: 1, out: [1, 0, 0] });
    // behind: the upright plate 51, the lip under it, the recess and the belly that goes up to it; the floor
    h.plate('paint', [[-713, 1505, -1650], [713, 1505, -1650], [713, 1130, -1650], [-713, 1130, -1650]], 51, { foot: 1, out: [0, 0, -1] });
    h.box('paint', [0, 1138, -1640], BK, [1426, 46, 34], { foot: 1, arm: 5 });
    h.plate('paint', [[-713, 1130, -1600], [713, 1130, -1600], [713, 925, -1515], [-713, 925, -1515]], 38, { foot: 1, out: [0, 0, -1] });
    h.plate('paint', [[-713, 925, -1515], [713, 925, -1515], [713, 575, -870], [-713, 575, -870]], 25, { out: [0, -1, 0] });
    h.plate('paint', [[-740, 575, -870], [740, 575, -870], [740, 575, 4596], [-740, 575, 4596]], 19, { out: [0, -1, 0] });
    // the wall between the tracks under the boxes (as thick as the sides: guessed); the boxes' floor, top, fronts and backs
    h.plate('paint', yz(740, [[730, 4640], [730, -185], [575, -185], [575, 4596]]), 95, { mir: 1, out: [1, 0, 0] });
    h.plate('paint', [[745, 722, 4470], [1255, 722, 4470], [1255, 722, -1000], [745, 722, -1000]], 19, { mir: 1, foot: 1, out: [0, -1, 0] });
    h.plate('paint', [[785, 1392, 4100], [1255, 1392, 4100], [1255, 1386, -900], [785, 1386, -900]], 19, { mir: 1, out: [0, 1, 0] });
    h.plate('paint', [[785, 1382, 3955], [1255, 1382, 3955], [1255, 963, 4475], [785, 963, 4475]], 95, { mir: 1, out: [0, 0, 1] });
    h.plate('paint', [[785, 963, 4475], [1255, 963, 4475], [1255, 733, 4475], [785, 733, 4475]], 95, { mir: 1, out: [0, 0, 1] });
    h.plate('paint', [[785, 1386, -560], [1255, 1386, -560], [1255, 722, -560], [785, 722, -560]], 51, { mir: 1, out: [0, 0, -1] });
    // ================================================================ the running gear: as on the left side
    const X = 1086, wh = [[4450, 406], [3832, 266], ...[3333.75, 2857.5, 2381.25, 1905, 1428.75, 952.5, 476.25, 0].map((z) => [z, 229]), [-644, 424]], ID = [1112, 4955], SP = [1095, -1035];
    // ---- a sprung unit, read off photographs laid flat on its plane: the leg (above it is as wide as the cover plate in front of it begins), its rib, the arm's pin, the next of the plates behind it, the spring between the two halves of the wheel
    const flank = (x, pts, t, o) => h.plate('paint', yz(x, pts), t, { mir: 1, out: [1, 0, 0], ...o }), unit = (leg, rib, back, pin, foot, lean, o) => {
        flank(1238, leg, 22, o); flank(1268, rib, 30, o); flank(1185, back, 8, { ...o, flat: 1 }); h.turned('paint', [1232, ...pin], L, 8, [[0, 47], [34, 38], [38, 0]], { ...mir, ...o });
        h.turned('paint', [X, ...foot], lean, 6, [[0, 70], [25, 93], [45, 70], [66, 93], [86, 70], [107, 93], [127, 70], [148, 93], [165, 70]], { ...mir, ...o });
    };
    { const q = (...l) => l.map(([y, z]) => [y, z + 3334]);
        unit(q([693, 207], [690, -119], [523, 56], [455, 109], [372, 140], [308, 176], [308, 218], [345, 244], [504, 236]), q([495, 161], [375, 232], [376, 150]), q([578, 186], [498, 243], [418, 284], [358, 284], [296, 226]), ...q([338, 199], [368, -24]), UP, { n: 8, step: [0, 0, -476] }); }
    // (the second has a wider foot; the first and the last are turned round their wheels, up in front and up behind)
    unit([[693, 4052], [693, 3713], [513, 3888], [443, 3941], [380, 3954], [333, 3994], [333, 4034], [380, 4082], [440, 4092]], [[518, 3968], [430, 4062], [418, 3982]], [[615, 4030], [535, 4090], [440, 4128], [380, 4118], [320, 4060]], [375, 4031], [405, 3808], UP);
    unit([[720, 4308], [720, 4546], [678, 4596], [618, 4631], [574, 4622], [551, 4574], [572, 4512], [618, 4446], [653, 4320]], [[690, 4473], [646, 4590], [596, 4520]], [[723, 4540], [704, 4616], [651, 4644], [603, 4639], [553, 4570]], [593, 4575], [518, 4365], [180, 62.75]);
    unit([[713, -330], [713, -532], [628, -490], [548, -466], [408, -466], [354, -428], [354, -392], [418, -344], [508, -327]], [[551, -398], [483, -372], [480, -427]], [[578, -300], [458, -305], [390, -332], [352, -380], [346, -424]], [415, -407], [555, -592], [0, 58.5]);
    // the dark behind the springs: at both ends one looks through under the hull
    h.box('dark', [1060, 540, 1735], L, [3690, 360, 8], mir);
    // the cover plates in front of the springs with their bolts
    const sk = (pts, o) => h.plate('paint', yz(1247, pts), 8, { mir: 1, out: [1, 0, 0], ...o });
    sk([[526, 3400], [624, 3353], [690, 3177], [694, 3080], [599, 3023], [523, 3064]], { n: 7, step: [0, 0, -476] }); sk([[508, 80], [616, 20], [680, -154], [680, -347], [504, -347]]);
    sk([[515, 3938], [543, 3959], [666, 3837], [665, 3494], [510, 3516]]); sk([[530, 4154], [532, 4032], [603, 4004], [682, 4028], [708, 4295], [668, 4346]]);
    for (const [y, z] of [[606, 3338], [596, 3046]]) stud(h, [1247, y, z], L, 15, 8, 0, [0, 0, -476], mir);
    bolt(h, [1247, 590, 3680], L, 15, 2, 0, [0, 17, 340], worn); h.prism('black', [1239, 669, 3456], L, 1, [[-12, -7], [0, -14], [12, -7], [12, 7], [0, 14], [-12, 7]], { mir: 1, flat: 1, n: 8, step: [0, 0, -476] });
    // the angle along the top of them
    h.box('paint', [1200, 655, 1975], UP, [70, 4650, 62], { mir: 1, arm: 10 });
    // ---- the wheels: flanged outside, dished; idler and sprocket: two toothed rings each
    const wheel = (n) => new Body(n, M, [X, 0, 0]), w1 = wheel('wheel1'), w2 = wheel('wheel2'), s = new Body('sprocket', M, [X, SP[0], SP[1]]), d = new Body('idler', M, [X, ID[0], ID[1]]), l = new Body('link', M, [0, 0, 0]);
    w1.turned('paint', [X + 87, 0, 0], L, 28, [[2, 127], [54, 127], [58, 166], [74, 166], [78, 162], [78, 114], [44, 107], [28, 92], [26, 66], [62, 50], [76, 46], [77, 32], [77, 0]]);
    w1.turned('paint', [X - 87, 0, 0], RT, 16, [[2, 127], [54, 127], [57, 165], [76, 165], [76, 121], [40, 100], [66, 46], [66, 0]]); w1.turned('steel', [X + 163, 0, 0], L, 4, [[0, 17], [12, 17], [12, 0]]); w1.turned('dark', [X - 90, 0, 0], L, 8, [[0, 40], [180, 40]]);
    w2.box('paint', [X, 0, 0], L, [240, 240, 60], { arm: 5 });
    for (const [q, C] of [[d, ID], [s, SP]]) {
        const c = [C[0], C[1]]; q.ring('steel', [X + 43, ...c], L, { teeth: 23, per: 2, inside: 300, foot: 340, tip: 414, h: 22 });
        if (q === s) { for (const [x, a] of [[X + 65, L], [X - 65, RT]]) s.turned('paint', [x, ...c], a, 8, [[-22, 344], [96, 330], [96, 0]]); continue; } // (its discs are out of sight behind the side armour)
        q.turned('paint', [X + 65, ...c], L, 24, [[30, 300], [36, 320], [86, 320], [86, 300], [96, 298], [96, 278], [66, 274], [66, 238], [72, 100], [96, 92], [96, 0]]); q.turned('paint', [X - 65, ...c], RT, 12, [[-22, 344], [90, 320], [96, 278], [66, 270], [72, 100], [96, 0]]);
        stud(q, [X + 129, c[0] + 250, c[1]], L, 11, 16, 1, [22.5, ...c]);
        for (const [x, a] of [[X + 140, [90, 0, 20]], [X - 140, [270, 0, 70]]]) q.prism('black', [x, ...c], a, 3, [[-76, 156], [-52, 132], [52, 132], [76, 156], [76, 188], [52, 212], [-52, 212], [-76, 188]], { flat: 1, n: 4, how: 1, step: [90, ...c] });
    }
    // ---- a link, as the game lays it: from its pin (0) 202 on along the way (back on the ground, down ahead of the idler, forward above) to the next one, y down: the ground's side. Over the next pin the bar: its ends curl like spoons, a slot in its middle;
    // behind it the ladders (half as high as the bar), ribs at the sides, the rails the wheels run on. Measured on Duxford's upper run: the bar 87 outside the pins, the ladders 40, the rails 38 inside
    l.prism('track', [0, 0, 170], A, 62, [[-240, -62], [-214, -80], [-172, -87], [172, -87], [214, -80], [240, -62], [228, -44], [204, -52], [142, -52], [138, -4], [-138, -4], [-142, -52], [-204, -52], [-228, -44]], { foot: 1, arm: 25 });
    l.prism('track', [237, -40, 201], [90, -38], 16, [[-32, -20], [32, -20], [32, 4], [16, 28], [-16, 28], [-32, 4]], { mir: 1, foot: 1, arm: 20 }); l.box('black', [0, -88, 201], DN, [248, 26, 1], { flat: 1 });
    l.prism('track', [0, 10, 0], DN, 14, cc([[-236, 178], [236, 178], [172, 10], [172, -30], [-172, -30], [-172, 10]]), { foot: 1 });
    l.prism('track', [0, 0, 0], DN, 40, cc([[148, 178], [242, 178], [182, 18], [172, 0], [152, 0]]), { mir: 1, taper: 5, arm: 10 }); l.prism('black', [0, -5, 0], DN, 1, cc([[116, 172], [152, 172], [152, 2], [140, 2]]), { mir: 1, flat: 1 });
    for (const [x, a] of [[56, 7.75], [124, -7.25]]) l.box('track', [x, 0, 89], [a, -90], [14, 172, 42], { mir: 1, taper: 4, arm: 10 });
    l.box('track', [88, 0, 102], DN, [56, 12, 34], { mir: 1, n: 2, step: [0, 0, 43], arm: 10 }); l.box('steel', [88, 0, 50], DN, [36, 26, 26], { mir: 1, taper: 8, arm: 10 }); l.box('black', [88, -5, 89], DN, [62, 172, 1], { mir: 1, flat: 1 });
    { const oval = (a, b) => [[-0.6, -1], [0.6, -1], [1, 0], [0.6, 1], [-0.6, 1], [-1, 0]].map(([u, v]) => [u * a, 133 + v * b]); l.prism('track', [0, 0, 0], DN, 14, oval(33, 47), { arm: 5 }); l.prism('black', [0, -15, 0], DN, 1, oval(20, 34), { flat: 1 }); }
    l.prism('track', [97, 0, 0], L, 43, cc([[-156, -26], [14, -26], [28, -10], [28, 14], [12, 38], [-148, 38], [-156, 24]]), { mir: 1, foot: 1, arm: 12 });
    l.tube('steel', 13, 6, [[-146, 0, 0], [146, 0, 0]], {}); l.box('track', [0, 6, 102], UP, [200, 150, 20], { arm: 12 });
    const N = 72, P = 202.2, T = way([{ z: ID[1], y: ID[0], r: 366 }, ...wh.map(([z, y], i) => ({ z, y, r: i < 1 || i > 9 ? 170 : 165 })), { z: SP[1], y: SP[0], r: 366 }].map((c) => ({ ...c, y: c.y + Y, z: c.z - Z })), [{ z: -200 - Z, y: 1420 + Y, r: 38 }, { z: 3900 - Z, y: 1420 + Y, r: 38 }], N, P);
    // ================================================================ on the hull: in front
    // the driver's round port with its lid, the hinge's plate and arms
    h.turned('paint', [-290, 1389, 4078], A, 24, [[0, 134], [22, 137], [24, 148], [44, 148], [50, 141], [50, 0]], { arm: 100 });
    h.box('paint', [-540, 1369, 4078], A, [120, 322, 6]); h.box('paint', [-438, 1318, 4078], A, [250, 60, 78], { n: 2, step: [0, 122, 0], taper: 5, arm: 40 }); h.box('black', [-568, 1318, 4088], A, [14, 58, 1], { flat: 1, n: 2, step: [0, 122, 0] });
    bolt(h, [-503, 1256, 4084], A, 20, 3, 0, [0, 125, 0]);
    // the machine gun: its ring with eight bolts (the glacis makes room for it), the ball, the block round the gun
    h.turned('paint', [300, 1323, 4078], A, 20, [[0, 211], [30, 211], [30, 0]], { arm: 60 }); h.turned('dark', [300, 1323, 4080], A, 18, [[0, 150], [35, 150], [36, 130], [54, 116], [78, 80], [88, 40], [88, 0]], { arm: 60 });
    for (const [x, y, w] of [[242, 1502, 117], [149, 1430, 306], [116, 1323, 369], [161, 1212, 281]]) bolt(h, [x, y, 4108], A, 21, 2, 0, [w, 0, 0]);
    h.prism('paint', [0, 0, 4140], A, 172, [[212, 1190], [372, 1190], [398, 1220], [398, 1394], [352, 1439], [252, 1439], [206, 1394], [206, 1220]], { foot: 1, arm: 70 }); h.box('black', [346, 1328, 4313], A, [50, 112, 1], { flat: 1 });
    h.turned('dark', [268, 1336, 4306], A, 10, [[0, 24], [20, 24], [20, 15], [170, 15], [170, 19], [200, 21], [200, 0]], { arm: 5 });
    // strips at the ends of the plate, the weld under it, a bolted angle iron across the glacis, the tow lug in the middle, the lamps
    h.box('paint', [742, 1400, 4078], A, [46, 240, 12], mir); stud(h, [729, 1312, 4090], A, 13, 3, 0, [0, 88, 0], mir);
    h.plate('weld', [[-738, 1268, 4074], [82, 1268, 4074], [130, 1227, 4162], [-738, 1227, 4162]], 12, { out: [0, 1, 1], arm: 10 }); h.plate('weld', [[518, 1268, 4074], [738, 1268, 4074], [738, 1227, 4162], [477, 1227, 4162]], 12, { out: [0, 1, 1], arm: 10 });
    h.prism('paint', [-665, 0, 0], L, 1330, cc([[1075, 4521], [1107, 4534], [1104, 4542], [1078, 4531], [1060, 4577], [1054, 4575]].map(([y, z]) => [-z, y])), { arm: 5 }); stud(h, [-600, 1067, 4556], [0, 68], 13, 5, 0, [300, 0, 0]);
    h.plate('paint', yz(19, [[900, 4738], [866, 4755], [798, 4811], [758, 4831], [716, 4828], [684, 4811], [656, 4664], [656, 4630], [890, 4705]]), 38, { out: [1, 0, 0], foot: 1 }); h.turned('black', [-20, 738, 4772], L, 12, [[0, 0], [0, 30], [40, 30], [40, 0]]);
    h.tube('weld', 13, 4, [[728, 1262, 4090], [728, 1032, 4644], [728, 938, 4758], [728, 616, 4642]], mir);
    h.turned('paint', [622, 1188, 4372], A, 12, [[0, 0], [30, 66], [92, 82], [98, 74]], { mir: 1, arm: 2 }); h.turned('glass', [622, 1188, 4462], A, 12, [[0, 80], [8, 0]], mir);
    // ---- the roof ahead of the turret: two hatches, the periscopes, the ventilator, the weld along its edge
    h.box('paint', [365, 1577, 3357], UP, [754, 586, 24]); h.box('paint', [-335, 1577, 3343], UP, [630, 560, 24]);
    h.box('paint', [610, 1590, 3618], UP, [64, 38, 32], { arm: 10, mir: 1, n: 2, step: [-515, 0, -10] });
    h.prism('paint', [348, 1598, 3366], A, 36, [[-64, 0], [-64, 32], [-52, 44], [52, 44], [64, 32], [64, 0], [56, 0], [52, 36], [-52, 36], [-56, 0]], { n: 2, step: [-636, 0, 47] });
    { const o = { n: 2, step: [-1067, 0, 47], arm: 10 }, C = (r, w, d) => [[-w, Math.sqrt(r * r - w * w)], [-w, d], [w, d], [w, Math.sqrt(r * r - w * w)], ...[20, 0, -30, -60, -90, -120, -150, 180, 160].map((a) => [r * Math.cos(a * Math.PI / 180), r * Math.sin(a * Math.PI / 180)])].map(([u, v]) => [u, -v]);
      h.turned('paint', [567, 1574, 3748], UP, 16, [[0, 96], [7, 94], [8, 78], [72, 78], [72, 0]], { ...o, arm: 0 }); h.prism('paint', [567, 1646, 3748], UP, 50, cc(C(78, 46, 22)), o); h.turned('paint', [567, 1694, 3748], UP, 16, [[0, 81], [12, 81], [17, 76], [17, 0]], { ...o, arm: 0 }); h.box('black', [567, 1671, 3772], A, [90, 48, 1], { ...o, flat: 1 }); }
    h.turned('paint', [109, 1576, 3789], UP, 20, [[0, 104], [16, 104], [16, 129], [34, 128], [48, 104], [53, 0]], { arm: 19 }); h.turned('paint', [-150, 1576, 3775], UP, 16, [[0, 76], [62, 76], [62, 62], [30, 60], [30, 0]], { arm: 8 }); h.box('black', [-150, 1622, 3787], [0, 60], [92, 60, 2], {});
    h.box('weld', [0, 1568, 4000], UP, [1500, 50, 16], { arm: 10 }); h.box('weld', [748, 1575, 3440], UP, [46, 1040, 7], { mir: 1, arm: 10 });
    // ================================================================ the horns the idlers sit in: rails, the block that slides in them, the big nut, the screws that push it ahead
    h.box('paint', [1307, 1197, 4931], L, [258, 24, 20], { mir: 1, n: 2, step: [0, -164, 0], arm: 10 }); h.box('black', [1316, 1115, 4919], L, [262, 118, 1], { mir: 1, flat: 1 }); h.prism('paint', [1307, 0, 0], L, 34, [[-5000, 1048], [-4804, 1048], [-4764, 1096], [-4732, 1096], [-4732, 1124], [-4764, 1124], [-4804, 1176], [-5000, 1176]], { mir: 1, arm: 20 });
    h.turned('paint', [1341, 1114, 4951], L, 6, [[0, 64], [38, 64], [48, 52], [48, 0]], { mir: 1, clean: 1 }); h.box('paint', [1284, 1115, 5055], A, [96, 212, 62], { mir: 1, foot: 1, n: 2, step: [-504, 0, 0], arm: 20 }); stud(h, [1332, 1152, 5087], L, 15, 2, 0, [0, -82, 0], mir); for (const [x, o] of [[1288, worn], [784, mir]]) bolt(h, [x, 1196, 5117], A, 27, 2, 0, [0, -154, 0], o); bolt(h, [1284, 1115, 5117], A, 37, 2, 0, [-504, 0, 0], mir);
    h.turned('paint', [1307, 1238, 4827], L, 6, [[0, 17], [44, 15], [44, 0]], { mir: 1, n: 2, step: [0, 0, -210], clean: 1 }); h.turned('paint', [758, 1114, 4951], RT, 6, [[0, 62], [30, 62], [30, 0]], mir); h.turned('steel', [1306, 1115, 5010], A, 8, [[0, 22], [48, 22]], mir);
    h.prism('paint', [790, 0, 0], L, 465, cc([[-4234, 1336], [-4160, 1364], [-4080, 1381], [-3934, 1392], [-3934, 1384], [-4080, 1372], [-4156, 1354], [-4229, 1326]]), { mir: 1, arm: 8 }); h.box('dark', [X + 118, 1390, 1600], UP, [44, 4700, 30], { mir: 1, arm: 10 });
    // ================================================================ the sides: the escape hatch, its hinge
    h.turned('paint', [W, 1052, 3066], L, 28, [[0, 270], [9, 266], [9, 0]], mir); h.box('paint', [W, 1228, 3412], L, [146, 46, 42], { mir: 1, n: 4, step: [0, -117, 0], arm: 10 }); h.box('black', [W + 32, 1060, 3398], L, [22, 380, 1], { mir: 1, flat: 1 });
    h.box('paint', [W + 9, 1169, 3270], L, [430, 76, 22], { mir: 1, n: 2, step: [0, -224, 0], arm: 10 }); for (const y of [1169, 945]) stud(h, [W + 31, y, 3253], L, 20, 3, 0, [0, 0, -77], mir); h.turned('paint', [W + 22, 863, 3354], UP, 8, [[0, 26], [393, 26], [393, 0]], { mir: 1, clean: 1 });
    // three spare links: the bars, the ribs that run together behind them, the rails of the two ladders; two bolted strips hold them
    { const o = { mir: 1, n: 3, step: [0, 0, -205] }, f = { ...o, flat: 1 }, V = 1030, zy = (p) => cc(p.map(([z, y]) => [-z, V + y]));
      h.prism('cable', [0, 0, 2644], A, 57, cc([[-274, 30], [-244, 66], [-172, 87], [172, 87], [244, 66], [274, 30], [252, 20], [196, 50], [-196, 50], [-252, 20]].map(([v, u]) => [1390 + u, V + v])), { ...o, foot: 1, arm: 20 });
      h.prism('black', [1416, 0, 0], L, 2, zy([[2646, -200], [2474, -160], [2474, 160], [2646, 200]]), f); for (const u of [1, -1]) h.prism('cable', [1408, 0, 0], L, 52, zy([[2646, u * 152], [2646, u * 238], [2474, u * 166]]), { ...o, arm: 10 });
      h.box('black', [1478, V, 2672], L, [26, 248, 1], f); for (const [y, a] of [[124, -7], [56, 7], [-56, -7], [-124, 7]]) h.box('cable', [1446, V + y, 2560], [90, 0, a], [172, 15, 6], f); }
    h.box('paint', [W, 1030, 2705], L, [40, 250, 74], { mir: 1, arm: 4 }); h.box('paint', [1452, 1030, 2544], L, [40, 316, 10], { mir: 1, n: 2, step: [0, 0, -418], arm: 1 }); for (const y of [95, -95]) bolt(h, [1462, 1030 + y, 2542], L, 17, 2, 0, [0, 0, -418], mir);
    // the edges of the plates: welds; bolts, a strip under the covers
    h.tube('weld', 11, 4, [[W, 1379, 3950], [W, 963, 4478], [W, 735, 4478]], mir); h.tube('weld', 9, 4, [[W, 1376, -253], [W, 712, -253]], mir);
    h.box('paint', [W, 1353, 2168], L, [1316, 44, 10], mir); h.box('paint', [W, 1328, -546], L, [520, 44, 10], mir); stud(h, [W, 1354, 3872], L, 12, 3, 0, [0, 0, -210], mir); stud(h, [W + 10, 1353, 2729], L, 12, 6, 0, [0, 0, -237], mir); stud(h, [W + 10, 1328, -385], L, 12, 3, 0, [0, 0, -160], mir);
    // the cover of the sprocket's bearing, a smaller one, the pegs with the eyes of the tow cable
    h.turned('paint', [W, SP[0] - 2, SP[1]], L, 20, [[0, 165], [12, 163], [13, 0]], { mir: 1, arm: 20 }); stud(h, [W + 13, SP[0] - 70, SP[1] + 118], L, 13, 5, 1, [30, SP[0] - 2, SP[1]], mir); bolt(h, [W, 841, -1153], L, 26, 1, 0, [0, 0, 0], mir);
    h.prism('paint', [W, 0, 0], L, 16, cc([[797, 1022], [851, 1023], [897, 992], [934, 916], [934, 878], [903, 865], [845, 876], [790, 940]]), { mir: 1, arm: 10 }); stud(h, [W + 16, 1002, -815], L, 16, 2, 0, [0, -114, -95], mir); h.turned('steel', [W, 800, -450], L, 6, [[0, 44], [40, 40], [44, 20], [68, 18], [68, 0]], { mir: 1, clean: 1, n: 2, step: [0, 316, 4370] });
    // the tow cable, as in pictures of 1944 and 1945: from the peg in front over the hatch, behind the spare links, low under the air intake
    h.tube('cable', 13, 5, yz(1368, [[1118, 3900], [1264, 3490], [1334, 3200], [1356, 3040], [1320, 2860], [1220, 2680], [1080, 2080], [880, 1520], [772, 960], [736, 260], [798, -430]]), { mir: 1, arm: 8 });
    // ================================================================ the air intake on each side: the box under its louvres with three panels, clips and lugs; the trough below it with the bolts at its ends
    h.prism('paint', [0, 0, -50], A, 1330, [[1346, 1262], [1550, 1262], [1560, 1476], [1346, 1530]], { mir: 1, foot: 1, arm: 4 }); h.prism('paint', [0, 0, -68], A, 1340, [[1346, 1040], [1500, 1040], [1580, 1047], [1605, 1201], [1548, 1262], [1346, 1262]], { mir: 1, foot: 1, arm: 6 });
    { const lv = [90, 74.75], m = { mir: 1, arm: 4 }; h.box('black', [1477, 1510, 602], lv, [1330, 214, 1], { mir: 1, flat: 1 }); h.box('paint', [1480, 1520, 1239], lv, [18, 218, 1], { mir: 1, flat: 1, n: 31, step: [0, 0, -42.5] });
      h.box('paint', [1588, 1479, 602], lv, [1366, 24, 24], { ...m, n: 2, step: [-200, 53, 0] }); h.box('paint', [1476, 1509, 1273], lv, [24, 230, 24], { ...m, n: 2, step: [0, 0, -1342] }); }
    { const e = { mir: 1, arm: 2 }, S = (y, z, o = mir) => stud(h, [1560, y, z], L, 9, 3, 0, [0, 0, -466], o);
      h.box('paint', [1552, 1338, 1070], L, [370, 130, 6], { ...e, n: 2, step: [0, 0, -932] }); h.box('paint', [1552, 1338, 602], L, [478, 130, 6], e); S(1388, 1244, worn); S(1388, 896); S(1290, 1244); S(1290, 896);
      h.box('paint', [1558, 1440, 1030], L, [70, 50, 18], { ...e, n: 3, step: [0, 0, -426] });
      const o = { mir: 1, n: 2, how: 2, step: [180, 0, 615] }; h.prism('paint', [0, 0, 1280], A, 12, cc([[1392, 1320], [1452, 1392], [1458, 1450], [1432, 1484], [1400, 1470], [1386, 1430]]), { ...o, arm: 2, flat: 1 }); h.turned('black', [1428, 1448, 1293], A, 8, [[0, 20], [0.5, 0]], o); }
    // the brackets at the trough's ends: from the side out to a strip with two bolts, and the flange that holds them
    { const o = { mir: 1, n: 2, step: [0, 0, -1420], arm: 5 }; h.prism('paint', [0, 0, 1268], A, 88, [[1346, 1028], [1556, 1028], [1556, 1228], [1520, 1262], [1346, 1262]], { ...o, foot: 1 }); h.box('paint', [W, 1132, 1312], L, [88, 340, 12], o); for (const [x, y] of [[1556, 1177], [1556, 1067], [W + 12, 1280], [W + 12, 984]]) stud(h, [x, y, 1296], L, 25, 2, 0, [0, 0, -1388], mir); }
    // ================================================================ the covers over the tracks, from behind the driver's hatch to the rear
    h.prism('paint', [0, 1568, 3146], [180, -0.5], 1688, cc([[788, 0], [1374, 0], [1374, -108], [1356, -186], [1350, -184], [1368, -107], [1368, -6], [788, -6]]), thin);
    h.plate('paint', [[788, 1553, 1458], [1374, 1553, 1458], [1374, 1647, -856], [788, 1647, -856]], 6, { ...thin, out: [0, 1, 0] }); h.plate('paint', yz(1374, [[1553, 1458], [1647, -856], [1447, -856], [1453, 1458]]), 6, { ...thin, out: [1, 0, 0] });
    h.plate('paint', yz(790, [[1553, 1458], [1647, -856], [1650, -1064], [1628, -1180], [1582, -1290], [1515, -1373], [1480, -1395], [1496, -806], [1540, 300]]), 5, { ...thin, out: [-1, 0, 0] });
    h.plate('paint', [[1374, 1447, -190], [1374, 1447, -856], [1356, 1372, -856], [1356, 1372, -190]], 5, { ...thin, out: [1, -0.2, 0] }); h.plate('paint', [[1374, 1453, 1460], [1374, 1453, 1290], [1356, 1376, 1290], [1356, 1376, 1460]], 5, { ...thin, out: [1, -0.2, 0] });
    h.box('paint', [1084, 1568, 3108], UP, [594, 74, 7], { ...thin, n: 2, step: [0, -15, -1621] }); h.box('paint', [1374, 1515, 3108], L, [74, 114, 8], { ...thin, n: 2, step: [0, -15, -1621] }); h.box('paint', [1084, 1622, -244], [180, 87.5], [594, 56, 8], { ...thin, n: 2, step: [0, 24, -576] }); h.box('paint', [1374, 1483, -244], L, [56, 250, 8], { ...thin, n: 2, step: [0, 23, -576] });
    stud(h, [1382, 1476, 3108], L, 15, 2, 0, [0, -13, -1621], mir); stud(h, [1382, 1527, -244], L, 15, 2, 0, [0, 20, -576], mir);
    h.box('paint', [1082, 1564, 2893], UP, [580, 36, 18], { ...thin, n: 7, step: [0, -2, -205] }); h.box('paint', [1082, 1558, 1290], UP, [580, 36, 18], { ...thin, n: 6, step: [0, 11, -264] });
    // (hollow: their open ends)
    h.box('black', [1375, 1574, 2893], L, [28, 10, 1], { mir: 1, flat: 1, n: 7, step: [0, -2, -205] }); h.box('black', [1375, 1568, 1290], L, [28, 10, 1], { mir: 1, flat: 1, n: 6, step: [0, 11, -264] });
    // the rounded end behind, its side, the brace, the bar behind the track
    { const O = [[856, 1647], [1064, 1650], [1180, 1628], [1290, 1582], [1373, 1515], [1459, 1435], [1529, 1313], [1590, 1141], [1613, 1056]]; h.prism('paint', [788, 0, 0], L, 587, cc([...O, [1607, 1056], [1584, 1140], [1523, 1310], [1453, 1431], [1368, 1510], [1286, 1576], [1178, 1622], [1064, 1644], [856, 1641]]), thin);
      h.plate('paint', yz(1382, [...O.slice(0, 8).map(([z, y]) => [y + 3, -z - 1]), [1064, -1642], [1080, -1458], [1099, -1408], [1095, -1034], [1021, -862]]), 7, { ...thin, out: [1, 0, 0] }); }
    h.plate('paint', yz(1392, [[1290, -1185], [1283, -1240], [1092, -1650], [1046, -1650], [930, -1240], [920, -1165], [985, -1165], [1000, -1235], [1068, -1465], [1098, -1465], [1200, -1250], [1205, -1185]]), 44, { mir: 1, out: [1, 0, 0], arm: 8 });
    bolt(h, [1392, 1250, -1229], L, 21, 2, 0, [0, -31, -63], mir); bolt(h, [1392, 959, -1195], L, 21, 2, 0, [0, 19, -72], mir); h.box('paint', [1055, 1062, -1632], BK, [596, 74, 16], { mir: 1, arm: 8 });
    // ================================================================ the deck behind the turret: the shields over the exhausts, their pipes; panels, handles; the louvres
    h.prism('paint', [482, 0, 0], L, 258, cc([[-790, 1748], [-170, 1748], [260, 1705], [260, 1656], [-170, 1700], [-790, 1700]]), { mir: 1, foot: 1, arm: 4 }); h.box('paint', [612, 1560, 770], UP, [210, 24, 142], { mir: 1, n: 3, step: [0, -14, -480], arm: 4 });
    h.prism('paint', [500, 0, 0], L, 224, cc([[262, 1706], [330, 1738], [410, 1750], [500, 1740], [524, 1724], [520, 1716], [498, 1731], [410, 1741], [334, 1729], [268, 1698]]), { mir: 1, clean: 1, arm: 3 }); h.tube('rust', 50, 10, [[612, 1628, 750], [612, 1628, -200], [612, 1656, -340], [612, 1706, -650]], { mir: 1, arm: 3 }); h.turned('rust', [612, 1695, -580], [180, 9], 14, [[0, 50], [0, 64], [16, 64], [16, 50]], { mir: 1, arm: 3 }); h.turned('black', [612, 1706.5, -653], [180, 9], 14, [[0, 46], [1, 0]], mir);
    for (const z of [690, 200]) bolt(h, [552, 1748, z], UP, 15, 2, 0, [120, 0, 0], mir);
    const dk = (z) => 1574 - (300 - z) * 0.0334, dp = [180, 88];
    for (const [z, l] of [[202, 735], [-468, 589], [-1036, 531]]) h.box('paint', [0, dk(z) - 1, z], dp, [1490, l, 10], { arm: 5 });
    for (const [x, z, o] of [[300, 285, { n: 2, step: [-384, 0, -15] }], [645, -930, mir]]) h.tube('paint', 8, 4, [[x, dk(z) + 6, z], [x, dk(z) + 48, z], [x, dk(z) + 44, z - 140], [x, dk(z) + 2, z - 140]], { ...o, clean: 1 });
    for (const [x, z] of [[-320, -492], [-369, -574]]) stud(h, [x, dk(z) + 9, z], UP, 13, 7, 0, [98, 0, 0]); for (const z of [-706, -1035]) bolt(h, [385, dk(z) + 9, z], UP, 17, 2, 0, [30, -4, -108], mir); h.turned('paint', [741, dk(373), 373], UP, 12, [[0, 51], [36, 51], [40, 46], [40, 0]], { arm: 5 });
    h.box('black', [0, 1520, -1470], dp, [1260, 340, 2], { flat: 1 }); h.box('paint', [0, 1534, -1362], [180, 58], [1270, 72, 7], { n: 4, step: [0, -2, -82], foot: 1, arm: 5 }); h.prism('paint', [-700, 0, 0], L, 1400, [[1592, 1500], [1602, 1500], [1602, 1545], [1698, 1537], [1698, 1545], [1592, 1554]], { arm: 5 }); h.box('black', [0, 1524, -1651], BK, [1400, 40, 1], { flat: 1 }); h.box('paint', [690, 1508, -1530], UP, [110, 250, 56], { mir: 1, arm: 5 });
    // ================================================================ behind: bolts, the telephone's box, the lip's slots, the hitch, the eyes to tow by
    bolt(h, [-580, 1475, -1650], BK, 17, 5, 0, [290, 0, 0]); h.box('paint', [456, 1288, -1650], BK, [285, 246, 130], { arm: 3 }); h.box('black', [-660, 1138, -1676], BK, [9, 30, 1], { flat: 1, n: 11, step: [132, 0, 0] });
    h.prism('paint', [-86, 0, 0], L, 172, [[1500, 1162], [1486, 855], [1635, 918], [1684, 1162]], { foot: 1, arm: 40 }); h.prism('paint', [-32, 0, 0], L, 64, [[1640, 1140], [1630, 915], [1735, 893], [1800, 912], [1828, 975], [1812, 1042], [1765, 1085], [1690, 1150]], { foot: 1, arm: 30 }); h.turned('black', [-33, 954, -1765], L, 8, [[0, 0], [0, 30], [66, 30], [66, 0]]);
    h.turned('black', [700, 1420, -1709], L, 12, [[0, 0], [0, 34], [47, 34], [47, 0]], mir); bolt(h, [745, 1446, -1470], L, 15, 2, 0, [0, -187, -98], mir); h.turned('red', [-605, 1215, -1650], BK, 10, [[0, 30], [24, 30], [28, 22], [28, 0]], { clean: 1 });
    // ================================================================ what is painted on: the star on the deck, a number that was never given (turned round the upright axis it stands on both sides)
    star(h, [0, dk(-1035) + 10, -1035], dp, 190); h.turned('white', [0, dk(-1035) + 13, -1035], dp, 24, [[0, 210], [1.5, 210], [1.5, 236]], { flat: 1 });
    { const g = (i, paths) => h.strokes('white', [1594, 1124, 602 + 209 - i * 78], [90, -8], 15, paths, { n: 2, how: 2, step: [180, 0, 602], clean: 1 }), one = [[[0, -48], [0, 48]]], seven = [[[-26, 41], [27, 41]], [[23, 41], [-8, -48]]], four = [[[13, -48], [13, 48]], [[10, 46], [-26, -18]], [[-28, -20], [30, -20]]];
      g(0, [[[-29, 41], [29, 41]], [[0, 41], [0, -48]]]); g(1.25, four); g(2.15, one); g(3, seven);
      for (const q of [1, -1]) h.strokes('white', [q * 1594, 1124, 602 - q * 91.3], [q * 90, -8], 15, one, { n: 3, step: [0, 0, q * -58.5], clean: 1 }); }
    h.move([0, Y, -Z]); s.move([0, Y, -Z]); d.move([0, Y, -Z]);
    // ================================================================ the turret (told where it is: 0 the ring's middle): walls cast in one piece, a rolled roof let into them
    const RY = 1600, t = new Body('turret', M, [0, RY, 0]), ry = (z) => 2414 - 0.19 * Math.max(0, z - 152), fw = (z) => (z > 152 ? [0, 79.5] : UP), cl = { clean: 1 };
    // the walls, 95 thick, their top edge falling ahead, the lip that flares out below, the slope up to the roof, all in one casting (both halves alike: behind it is cut off as on the left side).
    // The lower edge is 24 higher behind (it passes over the handles of the hatches). Ahead it is hollow (z 665) up to the opening's upper edge: the wall with the gun's opening and two corners stand there, 152 thick
    const BY = 1644, BB = 1668, FZ = 955, RC = 290, QX = 482, QZ = FZ - RC, crest = (z) => 2374 - 0.187 * Math.max(0, z - 152), CA = [90, 72, 48, 24, 0].map((a) => a * Math.PI / 180), HI = () => 2188;
    const F = [[772, 665], [827, 152], [871, -288], [859, -470], [804, -655], [742, -765], [660, -880], [480, -1062], [335, -1186], [180, -1212], [0, -1212]];
    const grow = (p, d) => p.map((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], u = [q[0] - a[0], q[1] - a[1]], v = [b[0] - q[0], b[1] - q[1]], n = [u, v].filter((w) => Math.hypot(...w) > 0).map((w) => [-w[1] / Math.hypot(...w), w[0] / Math.hypot(...w)]), m = n.length > 1 ? [n[0][0] + n[1][0], n[0][1] + n[1][1]] : [2 * n[0][0], 2 * n[0][1]], k = 2 / (m[0] ** 2 + m[1] ** 2) * d; return [q[0] + m[0] * k, q[1] + m[1] * k]; });
    const rim = (y, z0, a, b) => [[0, z0], [QX, z0], ...CA.map((w, i) => { const r = RC + a + (b - a) * i / 4; return [QX + r * Math.cos(w), QZ + r * Math.sin(w)]; }), ...grow(F, b).slice(1)].map(([x, z]) => [x, y(z), z]);
    t.cast('cast', thrift([rim((z) => (z < -1e3 ? BB : BY), QZ, 24, 42), rim(() => 1700, QZ, 21, 38), rim(() => 1800, QZ, 0, 0), rim(HI, QZ, 0, 0), rim(HI, FZ, 0, 0), rim(crest, FZ, 0, 0), rim(ry, FZ - 118, -118, -56)], 4, (r, k, x) => x === 1 && r % 6 === 0), [1, 1], { foot: 1, arm: [0, 95, 95, 20] });
    // (out of sight: how thick the corners, the strip above the opening and the slope are)
    t.prism('cast', [QX, BY, QZ], UP, 572, cc([[284, 0], [284, 1], [284, 2], [142, 2], [142, 1], [142, 0]].map(([r, i]) => [r * Math.cos(CA[i]), -r * Math.sin(CA[i])])), { mir: 1, clean: 1, arm: 145 }); t.prism('cast', [556, 0, 0], RT, 1112, cc([[923, 2224], [845, 2264], [775, 2278], [775, 2224]]), { clean: 1, arm: 64 });
    t.prism('cast', [QX + 10, 0, FZ - 3], RT, 2 * QX + 20, cc([[24, BY], [24, 1700], [0, 1800], [-60, 1800], [-60, BY]]), { clean: 1, arm: 10 });
    t.prism('cast', [0, BY, FZ - 155], A, 152, [[-492, 0], [492, 0], [492, 552], [307, 552], [307, 216], [287, 195], [80, 193], [50, 180], [18, 157], [-38, 137], [-92, 157], [-119, 194], [-119, 463], [27, 545], [27, 552], [-492, 552]], { clean: 1 });
    t.box('cast', [0, 2206, FZ - 180], A, [1000, 36, 152], { clean: 1 }); t.box('black', [94, 1983, FZ - 145], A, [440, 400, 1], { flat: 1 });
    // a notch in the lower edge on the right
    t.box('black', [-876, BY + 11, 90], [264, 4], [276, 22, 1], { flat: 1 });
    // the bulges on both sides of the opening
    t.turned('cast', [-213, 1764, FZ - 46], UP, 12, [[12, 0], [24, 46], [75, 77], [160, 98], [266, 98], [351, 77], [402, 46], [414, 0]], { n: 2, step: [603, -6, 0], clean: 1, arm: 20 });
    // behind on the right the corner is not cut off: the wall goes straight on, round and back to the middle (only its shape: what stops a shell stands behind it)
    { const q = (s, y) => cc([[42, y], [38, 1700], [0, 1800], [0, 2372], [-56, 2412], [-108, 2412], [-108, BY]].map(([u, v]) => [s * u, v])), e = { clean: 1, arm: 1 };
      t.prism('cast', [-860, 0, -458], [175.75, 0], 385, q(1, BY), { arm: 1 }); t.prism('cast', [-168, 0, -1212], RT, 264, q(-1, BB), e); t.turned('cast', [-432, BB, -812], UP, 28, [[0, 446], [32, 442], [132, 404], [706, 404], [746, 348]], e); }
    // the roof: a level plate and one that falls ahead, the weld round them
    { const K = rim(ry, FZ - 118, -118, -56).slice(2), C = K.slice(0, 6), D = C.toReversed().map(([x, y, z]) => [-x, y, z]), up = (d) => ([x, y, z]) => [x, y + d, z];
      const B = [...K.slice(6, -1), ...[0, 1, 2, 3].map((i) => [-432 - 344 * Math.sin(i * 0.49), 2414, -812 - 344 * Math.cos(i * 0.49)]), [-803, 2414, -470], [-815, 2414, -288]];
      t.plate('paint', [C[5], ...B, D[0]].map(up(4)), 10, { out: [0, 1, 0], clean: 1, arm: 1 }); t.plate('paint', [...C, ...D].map(up(4)), 8, { out: [0, 1, 0.2], clean: 1, arm: 1 });
      t.tube('weld', 12, 4, [...C.filter((_, i) => i !== 1 && i !== 3), ...B.filter((_, i) => i !== 3 && i !== 5), ...D.filter((_, i) => i !== 2 && i !== 4), C[0]].map((p) => p.map((v) => Math.round(v / 4) * 4)), { arm: 1 }); }
    t.turned('dark', [0, RY + 1, 0], UP, 24, [[0, 712], [44, 712]], { arm: 50 });
    // ---- on the roof: the commander's cupola: a broad opening ahead, five windows, hollowed pillars between them; two leaves, their locks
    const CX = 438, CZ = -332, cu = { how: 2, arm: 40 };
    t.turned('cast', [CX, 2404, CZ], UP, 24, [[0, 404], [40, 398], [46, 380], [58, 374], [64, 286]], { arm: 40 }); t.turned('black', [CX, 2468, CZ], UP, 24, [[0, 290], [58, 290]], { arm: 60 });
    t.prism('paint', [CX + 288, 2466, CZ + 96], [71.5, 90], 60, [[-73, -23], [-60, -23], [-36, 0], [0, 8], [36, 0], [60, -23], [73, -23], [73, 23], [-73, 23]], { n: 6, ...cu, step: [52.5, CX, CZ] }); t.turned('paint', [CX, 2523, CZ], UP, 24, [[0, 286], [0, 330], [18, 330], [23, 323], [23, 238], [17, 234], [17, 0]], { arm: 40 });
    t.box('black', [CX, 2541, CZ], [24, 90], [6, 446, 1], { flat: 1 }); for (const v of [-88, 88]) t.box('paint', [CX + 150 * 0.914 + v * 0.407, 2538, CZ - 150 * 0.407 + v * 0.914], [24, 90], [150, 30, 14], { n: 2, how: 2, step: [180, CX, CZ], arm: 5 }); t.tube('paint', 11, 6, [[CX + 144, 2560, CZ - 212], [CX + 256, 2560, CZ + 38]], { n: 2, step: [-400, 0, 176], arm: 5 });
    // the loader's hatch: two leaves, their hinges and handles; the sight's frame; the periscopes; the ventilator; the bomb thrower
    const LH = [-17.75, 90]; t.box('paint', [-301, 2416, -287], LH, [494, 232, 14], { n: 2, step: [-74, 0, -231], arm: 20 }); t.tube('paint', 13, 6, [[-640, 2426, -262], [-186, 2426, -116]], { n: 2, step: [146, 0, -462], arm: 5 }); t.box('paint', [-160, 2416, -330], LH, [46, 90, 34], { arm: 10 });
    t.tube('paint', 9, 4, [[290, 2384, 322], [248, 2572, 322], [340, 2660, 322], [392, 2660, 322], [486, 2572, 322], [444, 2384, 322]], { n: 2, step: [0, -18, -140], clean: 1 }); t.tube('steel', 5, 4, [[250, 2574, 322], [250, 2556, 182]], { n: 2, step: [234, 0, 0], clean: 1 }); t.box('red', [366, 2532, 318], A, [11, 250, 6], { n: 2, step: [0, -18, -140] });
    const at = (x, z, d = 0) => [x, ry(z) + 4 + d, z + d * 0.18];
    t.turned('paint', at(572, 374), fw(374), 16, [[0, 88], [14, 86], [15, 79], [58, 79], [58, 0]], { n: 2, step: [-940, 19, -99] }); t.prism('paint', [517, ry(374) + 14, 374], L, 110, cc([[-52, 30], [-62, 92], [-20, 88], [40, 56], [46, 30]]), { n: 2, foot: 1, step: [-940, 19, -99], arm: 5 }); t.box('black', [572, ry(374) + 76, 435], [0, -9], [94, 52, 2], { n: 2, step: [-940, 19, -99], flat: 1 });
    t.turned('paint', at(92, 480), fw(480), 20, [[0, 108], [36, 108], [36, 138], [52, 140], [68, 126], [80, 84], [84, 0]], { arm: 20 }); t.turned('paint', at(-593, 361), fw(361), 14, [[0, 48], [20, 48], [26, 74], [36, 74], [38, 42], [12, 36]]); t.turned('black', at(-593, 361, 12), fw(361), 10, [[0, 38], [1, 0]]);
    t.turned('paint', at(-608, 564), fw(564), 10, [[0, 27], [48, 27], [48, 0]], { n: 2, step: [1158, 0, 0], arm: 5 }); bolt(t, at(365, 615), fw(615), 17, 2, 0, [196, 25, -133]); bolt(t, at(674, 246), fw(246), 15, 2, 0, [30, 11, -57]);
    // the aerials
    t.turned('paint', [-485, 2416, -1010], UP, 12, [[0, 82], [18, 82], [24, 60], [24, 0]], { arm: 5 }); t.turned('rubber', [-485, 2440, -1010], UP, 10, [[0, 52], [60, 20], [84, 14], [84, 0]]); t.tube('cable', 4, 3, [[-485, 2516, -1010], [-490, 3300, -1060], [-505, 3900, -1180]], cl); t.turned('paint', [430, 2416, -1000], UP, 10, [[0, 66], [16, 66], [16, 26], [120, 22], [120, 0]], { arm: 5 });
    // ---- on the walls: loops for nets and packs, studs, the brace of the bin
    t.tube('paint', 7, 3, [[809, 2304, 366], [831, 2304, 364], [831, 2304, 328], [809, 2304, 326]], { mir: 1, n: 3, step: [27, 1, -264], clean: 1 }); t.tube('paint', 7, 3, [[809, 1954, 370], [831, 1954, 368], [831, 1954, 332], [809, 1954, 330]], { mir: 1, n: 3, step: [28, 2, -264], clean: 1 });
    for (const [x, y, z, a] of [[734, 2347, -776, 125], [590, 1864, -950, 135], [679, 1801, -853, 125], [801, 2285, -660, 119]]) bolt(t, [x, y, z], [a, 0], 17);
    t.box('paint', [865, 2366, -362], L, [64, 20, 36], { arm: 5 }); t.prism('paint', [456, 2148, -1052], L, 8, [[0, -64], [232, -64], [276, -44], [296, 0], [276, 44], [232, 64], [0, 64]], { arm: 5 });
    // the rolled sheet tied to the loops on the left (the vehicle at Duxford carries its net there)
    t.turned('cloth', [900, 2165, 450], [174, 0], 12, [[0, 0], [0, 88], [12, 102], [94, 86], [150, 110], [300, 106], [358, 88], [420, 110], [560, 104], [622, 86], [704, 104], [716, 90], [716, 0]], { arm: 1 });
    t.tube('wood', 5, 3, [[829, 2300, 346], [948, 2260, 360], [1004, 2204, 366], [1004, 2126, 366], [948, 2068, 360], [829, 1958, 346]], { n: 3, step: [27, 1, -264], clean: 1, arm: 1 });
    // ---- the bin behind, of thin sheet: its lower corners are cut off, on the right from the top on, on the left from half its height; the lid falls to the rear
    { const e = { arm: 3 }, Z0 = -1220, Z1 = -1676, XL = 436, XR = -468, a = [XL, 2080, Z1], a1 = [XL, 1900, -1500], a2 = [80, 1912, Z1], c = [XR, 2296, Z1], c1 = [XR, 1896, -1412], c2 = [-88, 1912, Z1], lf = [XL, 1880, Z0], rf = [XR, 1884, Z0], T = (x, z) => [x, 2384 + (z - Z0) * 0.075, z];
      t.plate('paint', [T(XL, Z0), T(XL, Z1), a, a1, lf], 5, { ...e, out: [1, 0, 0] }); t.plate('paint', [a, a2, a1], 5, { ...e, out: [1, -1, -1] }); t.plate('paint', [T(XL, Z1), T(XR, Z1), c, c2, a2, a], 5, { ...e, out: [0, 0, -1] }); t.plate('paint', [c, c1, c2], 5, { ...e, out: [-1, -1, -1] }); t.plate('paint', [T(XR, Z1), T(XR, Z0), rf, c1, c], 5, { ...e, out: [-1, 0, 0] }); t.plate('paint', [lf, a1, a2, c2, c1, rf], 5, { ...e, out: [0, -1, 0] }); t.plate('paint', [T(XL, Z0), T(160, Z0), [160, 1880, Z0], lf], 5, { ...e, out: [0, 0, 1] });
      const l = (x, z) => [x, 2408 + (z - Z0) * 0.075, z]; t.plate('paint', [l(450, Z0), l(450, -1690), l(-482, -1690), l(-482, Z0)], 28, { ...e, out: [0, 1, 0] }); t.box('paint', [0, 2288, Z1], BK, [44, 120, 14], { arm: 2 }); }
    // ================================================================ the gun: told level, from the axis it turns about
    const TY = 1965, TZ = 700, G = [-16, TY, TZ], b = new Body('gun', M, G), gn = (z) => [-16, TY, z];
    b.turned('cast', [-118, TY, TZ], L, 26, [[0, 120], [0, 186], [8, 194], [415, 194], [423, 186], [423, 120]], { arm: 152 });
    b.turned('paint', gn(850), A, 18, [[0, 88], [60, 86], [64, 72], [420, 70], [424, 67], [1630, 58], [1630, 75], [1700, 75], [1705, 62], [1752, 61], [1780, 76], [1782, 76], [1782, 38], [1720, 36]], { arm: 25 }); b.turned('black', gn(2580), A, 10, [[0, 38], [1, 0]]);
    { const w = [[76, 40], [56, 64], [30, 79], [0, 85], [-30, 79], [-56, 64], [-76, 40]]; b.prism('paint', gn(2622), A, 104, w, { arm: 20 }); b.prism('paint', gn(2622), A, 104, w.map(([u, v]) => [-u, -v]), { clean: 1, arm: 20 }); }
    b.turned('paint', gn(2716), A, 20, [[0, 40], [0, 84], [44, 95], [70, 97], [83, 92], [89, 82], [89, 40], [0, 40]], { arm: 25 });
    // the machine gun beside it in its block, the hole of the telescope
    b.prism('paint', gn(1048), A, 47, [[102, -80], [236, -80], [236, 84], [219, 108], [190, 120], [150, 120], [118, 108], [102, 84]], { foot: 1, arm: 100 }); b.box('paint', [153, 2020, 860], A, [116, 112, 192], { arm: 20 }); b.turned('dark', [144, 2027, 1094], A, 10, [[0, 22], [16, 22], [16, 14], [252, 14], [252, 18], [276, 18], [276, 9], [262, 0]], { arm: 5 }); b.turned('black', [264, 1945, 886], A, 14, [[0, 40], [12, 40], [12, 30], [9, 0]]);
    const bodies = tidy(from(near(coarse([h, t, b, w1, w2, s, d, l], 1)), { hull: 55, turret: 50, link: 10 }), 1, 4);
    return { name: '처칠 Mk VII', bodies, way: T, links: N, pitch: P, x: X, wheels: wh.map(([z, y]) => [z - Z, y + Y, 0]), wheelR: 127, turret: [0, RY, 0], gun: G, sprocket: [SP[1] - Z, SP[0] + Y, 370], idler: [ID[1] - Z, ID[0] + Y, 370], wide: [274, 100, 0], elev: [-12, 20],
        muzzle: 2105, sight: { at: [264, 1945, 1000], zoom: [3], fov: [13] }, eye: [438, 2790, -332], mg: [[144, 2027, 1372, 'gun'], [268, 1358, 2426, 'hull']], exhaust: [[612, 1740, -2790], [-612, 1740, -2790]],
        paint: [0.066, 0.066, 0.026, 0, 0, 0, 0, 0, 0, -9, -9, 9, 0.38, 0.44, 0.38, 0], // SCC 15, as on the Comet
        // where the crew sits: from their hatches and sights; how much ammunition lies where, and the tanks: guessed (84 rounds, 682 l in tanks beside the engine)
        inside: [['driver', 'hull', -330, 1150, 1500, 230, 430, 300], ['radio', 'hull', 330, 1150, 1450, 230, 430, 300], ['commander', 'turret', 430, 1950, -350, 230, 430, 270], ['gunner', 'turret', 440, 1850, 230, 230, 430, 300], ['loader', 'turret', -420, 1850, -250, 230, 430, 300],
            ['ammo', 'hull', 1010, 1070, 250, 190, 260, 380, 24], ['ammo', 'hull', -1010, 1070, 250, 190, 260, 380, 24], ['ammo', 'hull', 420, 790, 0, 200, 150, 420, 18], ['ammo', 'hull', -420, 790, 0, 200, 150, 420, 18],
            ['breech', 'gun', 0, 1965, 300, 160, 170, 380], ['traverse', 'turret', 540, 1764, 540, 90, 90, 110], ['engine', 'hull', 0, 1010, -1750, 560, 280, 560], ['gearbox', 'hull', 0, 1120, -2900, 450, 270, 360], ['fuel', 'hull', 980, 1080, -1650, 200, 260, 650], ['fuel', 'hull', -980, 1080, -1650, 200, 260, 650]],
        about: ['1944년 7월 노르망디에 온 보병전차로, 앞 장갑이 152 mm입니다.', '시속 20 km로 느리고, 75 mm 포로는 티거의 앞을 뚫지 못합니다.'],
        // 40 long tons, 350 hp, 12.5 mph on the road and 8 across country (the 1944 instruction book, Wikipedia, onwar); reverse, turning, laying, loading: guessed; the turret once round in 15 s; 84 rounds. The sight: the No. 50 telescope, x 3 (its 13 degrees: guessed). Shells: the American 75 mm ones this gun was made to fire, as for the M4A1
        spec: { nation: 'uk', year: 1944, mass: 40.7, power: 350, speed: [20, 2], cross: 13, pivot: 1, turn: 14, traverse: 24, lay: 5, reload: 5.5, rounds: 84, crew: 5, stab: 0, smoke: 2,
            shells: [['APCBC M61', 'APHE', 75, 6.63, 618, 65, [88, 81, 73, 65, 59]], ['AP M72', 'AP', 75, 6.32, 619, 0, [109, 92, 76, 62, 51]], ['HE M48', 'HE', 75, 6.76, 594, 680, [15, 14, 13, 12, 11]]] } };
}
