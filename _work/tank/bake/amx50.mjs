// AMX-50 with the 120 mm gun, the last prototype with the lowered hull ("surbaisse") and the turret TOB 120 ("Tourelle D"), as it stands in the museum of Saumur. Lengths in mm.
// Sizes: hull 7.35 m long and 3.40 wide, nine overlapping wheels and five return rollers a side (en.wikipedia.org/wiki/AMX-50), clearance 490 (armedconflicts.com/topic/view/11230/AMX-50-120mm); all the rest is measured in sixteen photographs whose cameras were worked out together and scaled to the hull's 7.35 m (raw/ref/amx50/marks.txt). Where the two sides of the real tank differ a little their mean is taken. The commander's lid, the second hatch and the driver's flaps stand open in the museum and are closed here.
// Spec: built in 1958, 57.8 t, 850 hp and the 51 km/h it reached, 46 rounds, 27 of them in the turret, no second man beside the driver (tankarchives.com/2016/03/amx-50-120-long-road-to-dead-end.html); crew of 4 (chars-francais.net); two drums of nine, 19 rounds in the hull; armour: hull 60 mm at 64 degrees ahead, 30 at the sides, 20 above and below, turret 85, 40 and 20 (fr.wikipedia.org/wiki/AMX-50). From the photographs: the rangefinder (its windows at both ends), two smoke throwers a side.
// Guesses: 7 km/h backwards, 25 across country (20 in en.wikipedia, 45 were hoped for), turning on the spot, turn 22, traverse 22 and lay 4 (War Thunder: 18 .. 34 and 3 .. 8), 6 s between two shots out of the drums (War Thunder; no source gives the real one), 18 s to fill them again, gun -6 .. +12, the sight's 4 and 10 times and its fields, where the exhaust comes out.
// Inside (places and sizes are guesses, after the hatches and sights in the photographs and other rocking turrets): the driver in the middle ahead; the gunner on the left, the commander behind him, the man with the radio on the right; the two drums in the bustle, nine rounds more in the turret, 10 and 9 beside the driver; a Maybach HL 295 (petrol) behind, the gearbox at the very end, fuel over the tracks.
// Shells: it fired what the American M103 fired (tankarchives): the M358, 23.1 kg at 1,067 m/s, 221 mm at 30 degrees and 1,000 yards (en.wikipedia.org, M103); the millimetres at 0 degrees and the high explosive shell (22.84 kg, 762 m/s, 4.65 kg of TNT) are War Thunder's.
import { Body, frame } from './parts.mjs'; import { way } from './track.mjs'; import { tidy } from './british.mjs';
import { A, BK, L, R, UP, DN, rad, nut, pin, loop, lay, cut, oval, along, aim, rough } from './french.mjs';
const X = 1332, AX = 508, WZ = [1752, 1215, 679, 142, -395, -932, -1469, -2006, -2543], SP = [686, -3427], ID = [900, 2671], GUN = [0, 2366, -8], B = -4260, m = { mir: 1 };
/** fewer letters: places, sizes and steps in whole steps of 4 mm, angles in half degrees; what lies on a face (up to 8 mm high) keeps its height over it */
function four(bodies) {
    const f = (v) => Math.round(v / 4) * 4;
    for (const b of bodies) for (const o of b.ops) if (o.kind < 3) {
        const g = o.geo, w = frame(o.ang.map((a) => a / 4)).W, X = o.kind === 2 ? g.filter((_, i) => i > 1 && i % 2 === 0) : [], thin = o.flags & 4 || (o.kind === 0 ? g[2] : o.kind === 1 ? g[0] : Math.max(...X) - Math.min(...X)) < 9;
        o.at = o.at.map((v, i) => (thin && Math.abs(w[i]) > 0.02 ? v : f(v))); if (o.kind !== 1) o.geo = g.map((v, i) => (Math.abs(v) > (o.kind ? 5 : 13) && (i > 1 || !o.kind) ? f(v) : v)); o.ang = o.ang.map((v) => 2 * Math.round(v / 2)); if (!o.how) o.st = o.st.map((v) => (Math.abs(v) > 13 ? f(v) : v));
    }
    return bodies;
}
// The order in which the parts are told, found by a long search (only the letters depend on it): four signs for each part, its number, its first corner, the end its row begins at.
const TOLD = { hull: '0700080001000000130015001400120010601180170016002601270125012801210022001u001v001t011o0020001z001y001x001n001m001s001l001k0129012a012b00230024001w001r001p001q000g001d011e000n000o000p000q000r000j000w000z000y000u000v000x003801390134c03700350036000500041003202p002o002q002n00022006002g003f003d003g003e013b003c003a002j002m002l402k002h002i002e002f002y0030002z00320031602d0033002c0019001a401c001b001g001i011j011h001f0018000s000t600m000l000k000a002s002u002t002x002w003i013h000d202r802v000e100f6009600i100c100h100b00', turret: '00000100040103000200', gun: '0k0004000m000200010000000500060003001b101d301e101c101g001f0010000z0011002n7021002p002o002l002m002j002k0028002760252032102r102q3007a00f500g200h600i400j400p600q000n600o000s000r600u000t601p001o001q001s001t001r001u001l001k00140015c013301a801900180012001w001j102h000l002i003300310030002z01370138003600350034000a200b60093008300d602s002y002t002x00240026001z0020001x001y00220023001v000e300c302v012w002u00170016001h001i001n401m000x000v000w000y002e002d002c002b002a0029002f002g00', wheel1: '070006000500040008000200030001000000', wheel2: '02000300010000000400', sprocket: '0100000002000400050006000310', idler: '010000000200050003000480', link: '00a003000100020005000400' };
/** tidy(), then the order above if it still fits */
function told(bodies) {
    const N = (s) => parseInt(s, 36), ids = bodies.map((b) => new Map(b.ops.map((o, i) => [o, i]))); tidy(bodies, 8, 4);
    bodies.forEach((b, j) => {
        const S = (TOLD[b.name] ?? '').match(/.{4}/g) ?? [], made = []; for (const [o, i] of ids[j]) made[i] = o; if (new Set(S.map((q) => N(q.slice(0, 2))).filter((i) => made[i])).size !== made.length) return;
        b.ops = S.map((q) => {
            const o = made[N(q.slice(0, 2))], c = N(q[2]);
            if (o.kind === 1 && c) { const [h, n, ...g] = o.geo, P = Array.from({ length: n }, (_, i) => g.slice(2 * i, 2 * i + 2)); if (c >= n) P.reverse(); o.geo = [h, n, ...P.slice(c % n).flat(), ...P.slice(0, c % n).flat()]; }
            if (q[3] === '1') { o.at = o.at.map((v, i) => v + o.st[i] * (o.n - 1)); o.st = o.st.map((v) => -v); }
            return o;
        });
    });
    return bodies; // (told)
}
export default function amx50(M) {
    // ================================================================ the hull
    const h = new Body('hull', M, [0, 1000, 0]), P = (z, q) => q.map(([x, y, d = 0]) => [x, y, z + d]), flip = (r) => r.map((q) => [...q].reverse()).reverse(); // (flip: the other end of a casting gets the lid)
    // ---- the casing behind with the engine, narrower ahead; the tub between the tracks with the slope behind; the plate behind
    {
        h.cast('paint', [P(1249, [[0, 1632], [871, 1632], [975, 1395], [0, 1395]]), P(214, [[0, 1632], [1568, 1632], [1679, 1345, 22], [0, 1345, 22]]), P(-1400, [[0, 1632], [1528, 1632], [1688, 1280], [0, 1280]]), P(-3592, [[0, 1632], [1504, 1632], [1692, 1196], [0, 1196]]), P(-4248, [[0, 1632], [1496, 1632], [1692, 1172], [0, 1172]])], [1, 1], { arm: [60, 30, 1, 20] });
        const tub = (z, T, y = 436, B = 490, d = 0) => P(z, [[0, B + 8, 2 * d], [840, B + 8, 2 * d], [904, T], [904, y, d], [760, B, 2 * d], [0, B, 2 * d]]);
        h.cast('paint', [tub(2350, 1300, 436, 490, -100), tub(1249, 1390), tub(-3623, 1201), tub(-4064, 1171, 904, 900), tub(-4248, 1072, 1064, 1060)], [1, 1], { arm: [60, 30, 36, 24] });
        h.plate('paint', [[-1500, 1612, B], [1500, 1612, B], [1692, 1172, B], [1696, 1064, B], [-1696, 1064, B], [-1692, 1172, B]], 32, { out: [0, 0, -1], foot: 1, arm: 30 });
        h.plate('paint', [[904, 1064, B], [1696, 1064, B], [1702, 904, -4064], [904, 904, -4064]], 8, { mir: 1, foot: 1, arm: 5, out: [0, -1, -1] }); h.plate('paint', [[1692, 1172, B], [1696, 1064, B], [1702, 904, -4064], [1694, 1196, -3592]], 8, { mir: 1, foot: 1, arm: 5, out: [1, 0, 0] });
        // the edges of the plates that make the deck: upright, over the slope of the sides; behind, the lid stands out a little
        h.plate('paint', [[1546, 1628, -1300], [1508, 1628, B], [1508, 1604, B], [1546, 1604, -1300]], 24, { mir: 1, foot: 1, arm: 5, out: [1, 0, 0] }); h.box('paint', [0, 1616, -4240], BK, [3008, 24, 26], { arm: 5 });
    }
    // ---- the casting ahead: the glacis from the crease back to the driver, the nose under it
    {
        const XS = [0, 150, 300, 450, 600, 720, 830], g = (z, ys, x1, y1, xs = XS) => [...ys.map((y, i) => [xs[i], y, Array.isArray(z) ? z[i] : z]), [x1, y1, Array.isArray(z) ? z[7] : z], [905, 985, Array.isArray(z) ? z[7] - 20 : z], [0, 985, Array.isArray(z) ? z[7] - 20 : z]];
        h.cast('cast', [
            g([2930, 2918, 2896, 2872, 2852, 2862, 2878, 2886], [1122, 1114, 1097, 1080, 1072, 1077, 1104], 900, 1132),
            g(2745, [1238, 1228, 1214, 1194, 1177, 1176, 1190], 906, 1228), g(2450, [1386, 1379, 1362, 1338, 1324, 1318, 1314], 906, 1330), g(2270, [1468, 1463, 1447, 1427, 1410, 1400, 1394], 906, 1391),
            g(2085, [1552, 1549, 1541, 1529, 1511, 1488, 1455], 920, 1430), g(1950, [1572, 1571, 1568, 1558, 1542, 1520, 1476], 930, 1425), g(1700, [1590, 1590, 1587, 1582, 1572, 1556, 1500], 930, 1420), g(1249, [1631, 1631, 1631, 1631, 1631, 1631, 1631], 975, 1395, [0, 150, 300, 450, 650, 800, 871]),
        ], [2, 2], { arm: [60, 60, 1, 60] });
        // the nose under the crease: a lip, then between the ears a plate that runs back at 45 degrees to its lower edge (532 high, 2464 ahead), outside them fuller cheeks (z: the plate, the cheek; k: how much of the crease's wave is in it)
        const nx = [0, 300, 500, 640, 760, 850, 905, 938, 950], dy = [0, 0, 12, 30, 35, 35, 33, 30, 26], ring = (y, z, c = z, k = 0, b = 2250) => [...nx.map((x, i) => [x, y - dy[i] * k, i < (y < 600 ? 5 : 4) ? z - [0, 0, 4, 10, 0][i] * k : c - [10, 14, 20, 50, 130][i - 4]]), [950, y, b], [0, y, b]];
        h.cast('cast', flip([ring(490, 2150, 2390, 0, 2050), ring(524, 2340, 2450), ring(636, 2564, 2720), ring(700, 2626, 2850), ring(800, 2724, 2920), ring(984, 2906, 2946), ring(1050, 2944, 2944, 0.8),
            [[0, 1122, 2930], [300, 1097, 2896], [450, 1080, 2872], [600, 1072, 2852], [720, 1077, 2862], [830, 1104, 2878], [900, 1132, 2870], [903, 1140, 2820], [903, 1140, 2740], [903, 1140, 2250], [0, 1140, 2250]]]), [2, 2], { arm: [60, 40, 0, 60] });
        // the ears to tow it by
        h.prism('paint', [680, 0, 0], L, 55, [[-2904, 1040], [-2942, 925], [-2966, 860], [-2966, 830], [-2944, 790], [-2700, 772], [-2880, 1040]], { mir: 1, foot: 1, arm: 5 }); h.turned('black', [678, 843, 2892], L, 12, [[0, 0], [0, 34], [59, 34], [59, 0]], { mir: 1, clean: 1, arm: 5 });
    }
    // ---- the shelves over the tracks: flat, then the hinged guard that bends down ahead (closed underneath), the lip along the outside, the cheek between guard and nose; what stands on them
    {
        const S = (x, w, q) => h.prism('paint', [x, 0, 0], L, w, q, { mir: 1, foot: 1, arm: 5 });
        S(886, 780, [[-2740, 1455], [-226, 1324], [-226, 1338], [-2740, 1469]]); S(892, 774, [[-3056, 1311], [-2740, 1455], [-2740, 1469], [-2850, 1449], [-2957, 1399], [-3056, 1346]]); S(900, 12, [[-3054, 1314], [-2868, 1130], [-2080, 1124], [-2080, 1424], [-2740, 1458]]);
        S(1652, 40, [[-2740, 1441], [-226, 1342], [-226, 1397], [-2380, 1494], [-2740, 1493]]); S(1652, 40, [[-3058, 1310], [-2870, 1407], [-2740, 1441], [-2740, 1493], [-2830, 1474], [-2940, 1421], [-3058, 1343]]);
        h.box('black', [1268, 1465, 2742], UP, [764, 9, 8], { mir: 1, clean: 1, arm: 5 });
        h.prism('paint', [800, 1490, 0], [90, -1.5], 846, [[-2526, 61], [-2276, -45], [-2550, -45]], { mir: 1, foot: 1, taper: 20, arm: 5 }); S(822, 74, [[-2545, 1265], [-2400, 1330], [-2400, 1470], [-2530, 1520]]); h.tube('paint', 20, 8, [[866, 1480, 2652], [1632, 1482, 2672]], { mir: 1, arm: 5 });
    }
    // ---- small parts of the hull
    {
        // ---- the headlamps on their stalks, each in a guard: a hoop of flat steel on two studs, a cross bar and two uprights in it, straps back to the plate
        h.turned('paint', [650, 1428, 2634], A, 14, [[0, 0], [50, 68], [86, 72], [86, 63]], { mir: 1, arm: 5 }); h.turned('white', [650, 1428, 2714], A, 14, [[0, 65], [9, 0]], { mir: 1, clean: 1 }); h.turned('amber', [650, 1428, 2720], A, 8, [[0, 30], [5, 0]], { mir: 1, flat: 1, clean: 1 }); h.turned('paint', [650, 1180, 2716], UP, 8, [[0, 28], [72, 28], [74, 46], [88, 46], [90, 33], [118, 33], [120, 24], [190, 24]], { mir: 1, arm: 5 });
        h.tube('paint', 8, 4, [[600, 1186, 2736], [600, 1218, 2736], [576, 1346, 2788], [562, 1444, 2792], [592, 1504, 2796], [650, 1526, 2796], [710, 1504, 2796], [742, 1444, 2792], [730, 1346, 2788], [706, 1218, 2736], [706, 1186, 2736]], { mir: 1, arm: 5 });
        h.box('paint', [653, 1340, 2788], UP, [156, 26, 7], { mir: 1, arm: 5 }); h.box('paint', [623, 1346, 2790], UP, [6, 24, 174], { mir: 1, n: 2, step: [60, 0, 0], arm: 5 });
        h.tube('paint', 8, 4, [[572, 1490, 2790], [576, 1480, 2724], [592, 1430, 2672], [628, 1258, 2576], [680, 1258, 2576], [712, 1430, 2672], [732, 1480, 2724], [736, 1490, 2790]], { mir: 1, arm: 5 });
        // ---- the direction lamps outside, half of their glass painted over, each in a frame with a hoop
        h.turned('paint', [1605, 1577, 2334], A, 14, [[0, 0], [12, 57], [100, 57], [100, 0]], { mir: 1, arm: 5 }); h.prism('amber', [1605, 1594, 2434], A, 4, oval(8, 38, 15), { mir: 1, clean: 1 });
        h.box('paint', [1600, 1488, 2319], UP, [84, 36, 108], { mir: 1, foot: 1, arm: 5 }); h.box('paint', [1604, 1440, 2340], UP, [156, 236, 50], { mir: 1, arm: 5 });
        h.tube('paint', 6, 4, [[1536, 1480, 2444], [1536, 1573, 2444], [1554, 1612, 2444], [1605, 1636, 2444], [1656, 1612, 2444], [1674, 1573, 2444], [1674, 1480, 2444]], { mir: 1, arm: 5 }); h.tube('paint', 6, 4, [[1605, 1636, 2444], [1605, 1634, 2306], [1605, 1590, 2272]], { mir: 1, arm: 5 });
        h.box('paint', [1536, 1555, 2366], UP, [8, 150, 22], { mir: 1, n: 2, step: [138, 0, 0], foot: 1, arm: 5 }); h.box('paint', [1536, 1480, 2306], UP, [8, 24, 76], { mir: 1, n: 2, step: [138, 0, 0], arm: 5 });
    }
    {
        // ---- the driver's hatch: a raised edge, on it two lids (closed), a wide periscope ahead and two beside it that look outwards
        const f = lay([0, 1592, 1700], [0, 84.7]);
        h.prism('cast', f.at(0, 0, -12), f.ang, 30, [[-112, -268], [112, -268], [300, -86], [306, 296], [-306, 296], [-300, -86]], { arm: 20 });
        h.prism('paint', f.at(0, 0, 18), f.ang, 20, [[3, -138], [84, -138], [268, 40], [280, 284], [3, 284]], { mir: 1, arm: 20 });
        h.box('paint', f.at(0, -206, 16), f.ang, [184, 92, 54], { taper: 6, arm: 20 }); h.box('glass', f.at(0, -251, 44), A, [130, 32, 6], { clean: 1, arm: 5 });
        const e = lay(f.at(206, -148, 16), [48, 90]); h.box('paint', e.at(0, 0), e.ang, [164, 82, 48], { mir: 1, taper: 6, arm: 20 }); h.box('glass', e.at(0, -40, 31), [48, 0], [116, 30, 5], { mir: 1, clean: 1, arm: 5 });
        loop(h, 'paint', 8, f.at(120, 60, 38), f.at(120, 200, 38), f.n, 40, { mir: 1, arm: 5 }); h.box('paint', f.at(380, 250, 0), f.ang, [260, 54, 40], { mir: 1, arm: 5 }); h.turned('paint', [508, 1626, 1410], A, 10, [[0, 28], [90, 28], [90, 0]], { mir: 1, foot: 1, arm: 5 });
        // ---- where the plate at the hull's shoulder begins: its weld; over a cock an arched hood; bolts along its foot and on the shelf
        h.tube('weld', 16, 5, [[884, 1632, 1246], [930, 1520, 1322], [968, 1400, 1400]], { mir: 1, arm: 5 });
        const o = lay([898, 1390, 1247], [56.15, 0]), q = (s, t) => [[-68, 0], [68, 0], [68, 126], [46, 162], [0, 175], [-46, 162], [-68, 126]].map(([u, v]) => [u * s, v * t]);
        h.prism('paint', o.at(0, 0), o.ang, 90, q(1, 1), { mir: 1, arm: 5 }); h.prism('black', o.at(0, 4, 90), o.ang, 5, q(0.92, 0.96), { mir: 1, flat: 1, clean: 1 }); h.turned('paint', o.at(-4, 106, 78), o.ang, 10, [[0, 30], [20, 24], [22, 12], [22, 0]], { mir: 1, arm: 5 });
        pin(h, 'paint', [1511, 1360, 662], UP, 13, 12, 4, 0, [-118, 7, 134], { mir: 1 }); pin(h, 'paint', [930, 1407, 1560], UP, 13, 12, 4, 0, [-3, 12, 236], { mir: 1 });
        // ---- a clamp for tools across the shelf: a strip with its ends turned up, two cradles on it
        const c = lay([1475, 1372, 870], [-29.25, 2.5]), t1 = { mir: 1, arm: 5 }; h.box('paint', c.at(0, 3), c.ang, [30, 6, 494], t1); h.box('paint', c.at(0, 28, 489), c.ang, [44, 56, 5], t1); h.prism('paint', c.at(0, 0), c.ang, 5, [[-22, 0], [22, 0], [22, 58], [10, 78], [-10, 78], [-22, 58]], t1);
        for (const k of [-1, 1]) h.box('paint', c.at(k * 30, 25, 104), [...c.ang, k * 35], [70, 5, 26], { ...t1, n: 2, step: c.at(0, 0, 273).map((v, i) => v - c.at(0, 0)[i]) });
    }
    {
        // ---- the engine deck: joints; two doors with an air grating each, handles between them, latches; ahead of them a strip on three hinges; four outlined plates; the filler caps with an eye; behind it the lid with two round covers, a small cap and two eyes; bolts all round
        const Y = 1632, hole = (at, n, step) => h.box('black', at, UP, [22, 22, 1], { mir: 1, flat: 1, clean: 1, n, step });
        h.box('black', [0, Y, -1302], UP, [3040, 8, 1], { n: 2, step: [0, 0, -1602], flat: 1, clean: 1 }); h.box('black', [0, Y, -1456], UP, [1184, 8, 1], { n: 2, step: [0, 0, -234], flat: 1, clean: 1 });
        h.box('paint', [596, Y, -2286], UP, [32, 1172, 12], { n: 3, step: [-596, 0, 0] }); h.box('paint', [1132, Y, -2548], UP, [608, 280, 5], m); h.box('paint', [324, Y, -2752], UP, [352, 244, 5], m);
        h.box('black', [364, Y + 1, -2112], UP, [240, 736, 1], { mir: 1, flat: 1, clean: 1 }); h.box('paint', [364, Y + 3, -1772], UP, [240, 9, 1], { mir: 1, n: 14, step: [0, 0, -52], flat: 1, clean: 1, arm: 5 }); h.box('paint', [252, Y + 5, -2112], UP, [10, 736, 1], { mir: 1, n: 9, step: [28, 0, 0], flat: 1, clean: 1, arm: 5 });
        h.box('paint', [488, Y, -1444], UP, [44, 172, 14], { n: 3, step: [-488, 0, 0], taper: 4 }); h.box('paint', [604, Y, -1696], UP, [92, 56, 24], { mir: 1, n: 2, step: [0, 0, -1172], taper: 4 }); for (const z of [-1696, -2868]) pin(h, 'steel', [580, Y + 24, z], UP, 12, 12, 2, 0, [48, 0, 0], m);
        h.tube('paint', 8, 4, [[40, Y + 8, -2216], [112, Y + 8, -2224], [112, Y + 8, -2384], [40, Y + 8, -2392]], { mir: 1, arm: 5 });
        h.turned('paint', [1088, Y, -1916], UP, 20, [[0, 131], [8, 128], [8, 92], [14, 84], [16, 0]], { mir: 1, arm: 20 }); loop(h, 'paint', 7, [1048, Y + 14, -1916], [1128, Y + 14, -1916], [0, 1, 0], 24, { mir: 1, arm: 5 });
        loop(h, 'paint', 8, [1070, Y, -2100], [1132, Y, -2100], [0, 1, 0], 45, { mir: 1, arm: 5 }); loop(h, 'paint', 8, [722, Y, -3588], [784, Y, -3588], [0, 1, 0], 45, { mir: 1, arm: 5 });
        h.turned('paint', [644, Y, -3816], UP, 24, [[0, 132], [13, 130], [13, 0]], { mir: 1, arm: 20 }); nut(h, 'steel', [740, Y + 13, -3816], UP, 14, 16, 3, 2, [120, 644, -3816], m); h.turned('paint', [-104, Y, -4096], UP, 20, [[0, 84], [8, 80], [8, 0]], { arm: 20 }); loop(h, 'paint', 7, [-130, Y + 6, -4096], [-78, Y + 6, -4096], [0, 1, 0], 22, { arm: 5 });
        // bolts with heads round the plates ahead, sunk ones round the lid behind
        pin(h, 'paint', [1484, Y, -1580], UP, 14, 12, 5, 0, [0, 0, -252], m); pin(h, 'paint', [304, Y, -1332], UP, 14, 12, 5, 0, [284, 0, 0], m); pin(h, 'paint', [960, Y, -2876], UP, 14, 12, 3, 0, [258, 0, 0], m); pin(h, 'paint', [644, Y, -1988], UP, 14, 12, 3, 0, [0, 0, -288], m);
        hole([680, Y, -2932], 4, [260, 0, 0]); hole([1488, Y, -3136], 5, [0, 0, -257]); hole([364, Y, -4232], 4, [316, 0, 0]);
        h.tube('weld', 12, 4, [[1546, Y, -1308], [1570, Y, 214], [1680, 1346, 236]], { mir: 1, arm: 5 }); h.tube('weld', 12, 4, [[1692, 1196, -3592], [1692, 1172, -4256]], { mir: 1, arm: 5 });
    }
    {
        // ---- the plate behind: on each side a bolted panel with a window of expanded metal, the weld between them, the bracket to tow with (two plates, a shackle in each), under the slope an ear with a shackle on each side, the lamps in their guards, the welds at the corners
        const F = (x, y, w = 0) => [x, y, B - w];
        h.box('paint', F(1040, 1444), BK, [888, 360, 10], m); h.box('paint', F(500, 1508), BK, [192, 232, 10], m); h.box('weld', F(0, 1312), BK, [1172, 24, 8], { arm: 5 });
        h.box('paint', F(944, 1604), BK, [976, 40, 22], m); h.box('paint', F(944, 1400), BK, [976, 48, 22], m); h.box('paint', F(476, 1504), BK, [40, 160, 22], { mir: 1, n: 2, step: [936, 0, 0] }); h.box('black', F(944, 1504, 11), BK, [896, 160, 1], { mir: 1, flat: 1, clean: 1 });
        for (const k of [-1, 1]) h.prism('paint', F(604, 1504, k > 0 ? 15 : 13), BK, 1, [[-138 * k - 6, -80], [-138 * k + 6, -80], [138 * k + 6, 80], [138 * k - 6, 80]], { mir: 1, n: 18, step: [40, 0, 0], flat: 1, clean: 1 });
        nut(h, 'paint', F(724, 1284, 10), BK, 15, 14, 3, 0, [298, 0, 0], m); nut(h, 'paint', F(492, 1612, 22), BK, 15, 14, 2, 0, [900, 0, 0], m); nut(h, 'paint', F(548, 1398, 22), BK, 15, 14, 2, 0, [788, 0, 0], m); nut(h, 'paint', F(432, 1532, 10), BK, 15, 14, 2, 0, [1036, -80, 0], m);
        h.prism('paint', [38, 0, 0], L, 28, [[4256, 1096], [4400, 1056], [4428, 1076], [4444, 1116], [4440, 1152], [4416, 1180], [4256, 1272]], { mir: 1, foot: 1, arm: 5 }); h.turned('black', [36, 1118, -4384], L, 10, [[0, 0], [0, 34], [36, 34], [36, 0]], { mir: 1, clean: 1, arm: 5 });
        h.tube('rust', 16, 6, [[86, 1088, -4384], [84, 1004, -4396], [66, 968, -4400], [36, 968, -4400], [18, 1004, -4396], [16, 1088, -4384]], { mir: 1, arm: 5 }); h.turned('rust', [62, 1088, -4384], L, 8, [[0, 30], [42, 28], [42, 0]], { mir: 1, arm: 5 });
        h.prism('paint', [862, 0, 0], L, 24, [[3790, 632], [4030, 632], [4046, 648], [4046, 890]], { mir: 1, foot: 1, arm: 5 }); h.tube('steel', 24, 6, [[935, 668, -3999], [937, 520, -3999], [915, 474, -3999], [868, 474, -3999], [826, 540, -3999], [812, 668, -3999]], { mir: 1, arm: 5 }); h.turned('steel', [794, 713, -3999], L, 8, [[0, 52], [36, 52], [36, 0]], { mir: 1, n: 2, step: [123, 0, 0], arm: 5 });
        h.box('paint', F(1572, 1160), BK, [148, 136, 104], { mir: 1, arm: 5 }); h.box('black', F(1572, 1152, 105), BK, [130, 120, 1], { mir: 1, flat: 1, clean: 1 }); h.turned('paint', F(1572, 1160, 92), BK, 14, [[0, 60], [20, 58], [20, 0]], { mir: 1, arm: 5 });
        h.prism('red', F(1572, 1184, 112), BK, 3, oval(8, 38, 15), { mir: 1, clean: 1 }); h.box('black', F(1572, 1144, 113), BK, [98, 12, 1], { mir: 1, flat: 1, clean: 1 });
        h.tube('weld', 14, 5, [[1500, 1606, B - 2], [1688, 1172, B - 2], [1692, 1068, B - 2]], { mir: 1, arm: 5 });
    }
    {
        // ---- the air gratings in the sides: a frame with two windows, five slats in each, bolts
        const s = lay([1496, 1632, -4248], [90.7, 23.08]);
        h.prism('paint', s.at(-616, -172), s.ang, 10, [[-588, 160], [-588, -108], [-572, -144], [-536, -160], [536, -160], [572, -144], [588, -108], [588, 160]], m); h.box('black', s.at(-616, -164, 11), s.ang, [1060, 208, 1], { mir: 1, flat: 1, clean: 1 });
        h.box('paint', s.at(-616, -98, 11), s.ang, [1060, 10, 10], { mir: 1, n: 5, step: s.V.map((v) => v * -36.6), arm: 5 }); h.box('paint', s.at(-616, -164, 11), s.ang, [52, 212, 11], { mir: 1, arm: 5 });
        nut(h, 'paint', s.at(-142, -312, 10), s.ang, 15, 14, 4, 0, [-4, 0, 313], m); nut(h, 'paint', s.at(-40, -126, 10), s.ang, 15, 14, 2, 0, [14, 0, 1145], m);
    }
    {
        // ---- the colours of the country and an invented number (171) on the plate behind
        const f = lay([0, 1500, B], BK), k = (p) => p.map(([x, y]) => [x * 110, y * 110]);
        for (const [c, x] of [['glass', -190], ['white', -158], ['red', -126]]) h.box(c, f.at(x, 0), BK, [32, 72, 2], { flat: 1, clean: 1 });
        h.strokes('white', f.at(-40, 0, 1), BK, 16, [k([[-0.12, 0.3], [0.05, 0.5], [0.05, -0.5]])], { n: 2, step: [-170, 0, 0], clean: 1 }); h.strokes('white', f.at(48, 0, 1), BK, 16, [k([[-0.25, 0.44], [0.25, 0.44], [-0.05, -0.5]])], { clean: 1 });
    }
    // ---- end of the small parts of the hull
    // ================================================================ the running gear: the left side
    const w1 = new Body('wheel1', M, [X, AX, 0]), w2 = new Body('wheel2', M, [X, AX, 0]);
    // (measured on the outer wheels in six photographs: the tyre 1372 .. 1608, the ring with its bolts at 1570, the dish swells to 1585 and falls to the hub's flange at 1518, the cap ends at 1694; the inner wheels are the same ones 340 further in)
    for (const [b, d] of [[w1, 1490], [w2, 1150]]) {
        const at = (x, v = 0) => [d + x, AX + v, 0], s = (a) => [a, AX, 0];
        b.turned('rubber', at(-118), L, 36, [[0, 350], [0, 402], [12, 415], [110, 418], [113, 409], [121, 409], [124, 418], [224, 416], [236, 407], [231, 388]], { clean: 1 });
        b.turned('paint', at(0), L, 36, [[113, 389], [112, 372], [80, 353], [79, 322], [92, 288], [94, 240], [66, 201], [20, 146], [20, 112]], { arm: 10 });
        b.turned('paint', at(0), L, 18, [[18, 132], [28, 130], [28, 86], [158, 82], [158, 91], [174, 91], [174, 74], [190, 50], [200, 24], [190, 0]], { arm: 10 }); b.turned('paint', at(0), L, 18, [[-117, 352], [-40, 300], [-20, 0]], { arm: 10 });
        pin(b, 'steel', at(79, 340), L, 11, 8, 24, 1, s(15)); if (d > 1200) { pin(b, 'steel', at(28, 110), L, 13, 12, 6, 1, s(60)); pin(b, 'steel', at(174, 82), L, 9, 9, 6, 1, s(60)); b.box('paint', at(118, 79), UP, [76, 14, 8], { n: 6, how: 1, step: s(60) }); b.turned('black', at(196), L, 8, [[0, 16], [8, 0]], { flat: 1, clean: 1 }); }
    }
    const s = new Body('sprocket', M, [X, ...SP]), d = new Body('idler', M, [X, ...ID]), SO = [0, ...SP], IO = [0, ...ID], q = (O, x, y = 0) => [x, O[1] + y, O[2]];
    // ---- the sprocket (all of it measured in four photographs): two rings of 15 teeth, the outer one bolted to a dish with six windows; the flange with its nuts, the cover with three plugs
    for (const [x, per] of [[1464, 4], [1136, 2]]) s.ring('rust', q(SO, x), [90, 0, 2.5], { teeth: 15, per, inside: 250, foot: 330, tip: 384, h: 40 }, { foot: 1 });
    s.turned('paint', q(SO, 1504), L, 24, [[-328, 248], [-44, 248], [1, 328], [1, 282], [10, 278], [12, 176], [60, 172], [60, 140], [66, 136], [66, 94], [76, 92], [78, 86], [78, 0]], { arm: 10 });
    s.prism('black', [1514, SP[0] + 205, SP[1] + 59], [90, 0, 16], 2, cut(58, 31, 18, 20), { n: 6, how: 1, step: [60, ...SP], flat: 1, clean: 1 }); pin(s, 'paint', q(SO, 1504, 288), L, 10, 10, 30, 1, [12, ...SP]);
    nut(s, 'paint', [1570, SP[0] + 116, SP[1] - 29], L, 25, 20, 6, 1, [60, ...SP]); pin(s, 'black', [1582, SP[0] + 27, SP[1] + 29], L, 15, 3, 3, 1, [120, ...SP]);
    // ---- the idler (measured too): two rims; in the outer one a deep disc with six ribs and windows between them, the cap with its bolts
    d.turned('paint', q(IO, 1464), L, 32, [[-88, 262], [-88, 328], [0, 328], [0, 279], [-8, 274], [-98, 264], [-100, 184], [-76, 146], [-28, 122], [40, 112]], { arm: 10 }); d.turned('paint', q(IO, 1176), L, 32, [[0, 100], [0, 328], [88, 328], [88, 262], [76, 110], [200, 110]], { arm: 10 });
    d.turned('paint', q(IO, 1504), L, 24, [[0, 112], [16, 115], [19, 84], [46, 52], [50, 0]], { arm: 10 }); d.box('paint', [1364, ID[0] + 187, ID[1] - 61], [90, 0, -18], [44, 176, 86], { n: 6, how: 1, step: [60, ...ID], taper: 8 });
    d.prism('black', [1366, ID[0] + 217, ID[1] + 46], [90, 0, 12], 2, [[66, 24], [50, 41], [-50, 41], [-66, 24], [-48, -28], [-32, -41], [32, -41], [48, -28]], { n: 6, how: 1, step: [60, ...ID], flat: 1, clean: 1 }); pin(d, 'paint', [1522, ID[0] + 96, ID[1] - 33], L, 13, 8, 6, 1, [60, ...ID]);
    // ---- a link: from its pin (0) ahead to the next; below (y) the ground's side: the bar on the pin, its ends cut off aslant, the plate behind it with two windows, five ribs, the horn
    const k = new Body('link', M, [0, 0, 0]), TX = 1320;
    k.prism('track', [0, 0, -20], A, 40, [[-382, 22], [-382, -20], [-286, -64], [286, -64], [382, -20], [382, 22]], { foot: 1 }); k.box('track', [-9, 0, 79], UP, [726, 118, 20], { foot: 1 }); k.box('track', [-211, -24, 79], UP, [40, 118, 24], { n: 5, step: [100, 0, 0], foot: 1 }); k.prism('track', [-20, 20, 79], L, 60, [[-48, 0], [48, 0], [21, 112], [-21, 112]], { foot: 1, taper: 8 });
    k.box('black', [-161, -1, 84], DN, [56, 74, 1], { n: 2, step: [300, 0, 0], flat: 1, clean: 1 }); k.box('black', [-161, 21, 84], UP, [56, 74, 1], { n: 2, step: [300, 0, 0], flat: 1, clean: 1 });
    // ---- what stays with the hull: the return rollers, the arms of the wheels
    h.turned('paint', [1274, 937, -2507], L, 8, [[-370, 116], [0, 116], [-14, 84], [-14, 0]], { mir: 1, n: 5, step: [0, 36.5, 1083], arm: 5 }); h.tube('paint', 44, 5, [[930, 600, 2093], [930, 508, 1752]], { mir: 1, n: 9, step: [0, 0, -537] });
    // (the pins, all of them read in two side views rolled out along the track: 94 links of 156; round the idler they lie on a circle of their own, 40 behind its axle and wider: the old track is stiff)
    const W = way([{ z: 2631, y: 911, r: 377 }, ...WZ.map((z, i) => ({ z, y: AX, r: i ? 441 : 430 })), { z: SP[1], y: SP[0], r: 373 }], [[-2507, 1085], [-1424, 1118], [-341, 1156], [742, 1200], [1825, 1250]].map(([z, y]) => ({ z, y: y - 150, r: 150 })), 94, 156, { sag: 3 });
    // ================================================================ the turret, its lower part: one casting on the ring, open above; the ears that carry the trunnions
    const t = new Body('turret', M, [0, 1637, 0]);
    {
        // eighteen upright lines from ahead round the ear to behind: the foot, nearly round (1300 ahead, 1340 beside), then three places on the way up (behind the ear: the wall, its soft edge, the band that slopes up to the neck), then the rim
        const F = [[0, 1300], [262, 1285], [575, 1178], [770, 1060], [1015, 822], [1208, 563], [1300, 324], [1335, 117], [1332, -152], [1312, -279], [1259, -458], [1223, -545], [1182, -628], [1055, -824], [861, -1026], [640, -1142], [360, -1226], [0, -1265]];
        const m1 = [[0, 1822, 1206], [245, 1838, 1186], [526, 1890, 1060], [704, 1919, 950], [943, 1954, 755], [1148, 1982, 520], [1262, 2003, 292], [1318, 2020, 110], [1328, 2039, -150], [1310, 2042, -278], [1266, 1998, -462], [1234, 1850, -558], [1180, 1820, -628], [1048, 1760, -815], [865, 1725, -1010], [640, 1716, -1130], [360, 1703, -1222], [0, 1703, -1262]];
        const m2 = [[0, 1917, 1131], [225, 1946, 1111], [475, 2043, 967], [630, 2096, 855], [844, 2161, 681], [1041, 2213, 471], [1206, 2253, 262], [1300, 2284, 90], [1318, 2319, -150], [1306, 2325, -278], [1282, 2243, -470], [1254, 1965, -574], [1176, 1934, -626], [1037, 1825, -797], [880, 1757, -962], [636, 1740, -1085], [358, 1716, -1190], [0, 1714, -1230]];
        const m3 = [[0, 1962, 1097], [214, 1999, 1073], [443, 2122, 908], [584, 2189, 797], [754, 2272, 616], [886, 2338, 404], [1072, 2378, 254], [1266, 2400, 92], [1308, 2446, -148], [1303, 2440, -279], [1290, 2374, -458], [1266, 2030, -568], [1200, 1976, -608], [1010, 1878, -750], [820, 1795, -890], [600, 1752, -985], [352, 1719, -1110], [0, 1717, -1180]];
        const rim = [[0, 1975, 1085], [210, 2012, 1060], [432, 2137, 892], [570, 2205, 780], [735, 2288, 600], [860, 2355, 390], [1010, 2405, 245], [1200, 2445, 100], [1270, 2495, -150], [1269, 2480, -277], [1264, 2418, -434], [1262, 2072, -548], [1205, 2014, -590], [976, 1920, -705], [742, 1817, -837], [590, 1757, -925], [345, 1720, -1050], [0, 1717, -1140]];
        const D = [93, 131, 55, 45, 40, 40, 40, 24, 12, 12, 12, 6, 6, 6, 6, 6, 12, 40], inn = (h, k) => rim.map(([x, y, z], i) => { const e = (D[i] + k) / Math.hypot(x, z); return [x * (1 - e), h > 9 ? Math.max(1650, y - h) : y - h + ([14, 33][i] ?? 0), z * (1 - e)]; });
        t.cast('cast', flip([F.map(([x, z]) => [x, 1641, z]), F.map(([x, z]) => [x, z < -1000 ? 1690 : 1698, z]), m1, m2, m3, rim, inn(5, 0), inn(230, 0)]), [1, 2], { arm: [85, 60, 40, 60] });
    }
    // ---- small parts of the lower turret
    {
        // ---- on the casting: the pivots' bosses with their bolts, a long handle on each side of the face, two smoke tubes a side in their clamps
        t.turned('cast', [1290, GUN[1], GUN[2]], L, 14, [[-70, 76], [46, 70], [56, 56], [50, 26], [94, 24], [94, 0]], { mir: 1, arm: 40 });
        t.tube('paint', 9, 5, [[498, 2022, 958], [529, 2073, 999], [1062, 2087, 636], [1016, 2040, 578]], { mir: 1, arm: 5 });
        const u = aim([1361, 2047, -512], [1472, 2300, -340]), st = [-46, -200, 52];
        t.turned('paint', u.at(0), u.g, 9, [[0, 0], [0, 50], [112, 50], [114, 41], [328, 41], [328, 0]], { mir: 1, n: 2, step: st, arm: 5 }); t.box('paint', u.at(0.18), [-105, 0], [64, 70, 120], { mir: 1, n: 2, step: st, arm: 5 });
    }
    // ---- end of the small parts of the lower turret
    // ================================================================ the upper turret: it rocks with the gun
    const g = new Body('gun', M, GUN);
    {
        // ---- the casting ahead: its face (both sides' mean), the ridge in the middle that carries the ventilator and runs out over the sleeve, the two swellings over the crew with their edge at 930
        const side = along([[885, 372], [830, 425], [720, 558], [543, 720], [336, 842], [183, 1012], [47, 1178], [-50, 1240], [-170, 1245]]), FX = [262, 340, 460, 590, 720, 840, 930, 946, 1100, 1245];
        const sec = (z, T, Y, low) => { const X = side(z), c = FX.map((x) => (z > 100 ? 262 + (x - 262) * (X - 262) / 983 : Math.min(x, X))), l = Y.at(-1); return [[0, T, z], [110, T - 12, z], [190, Math.max(Y[0], T - 95), z], ...c.map((x, i) => [x, Y[i], z]), [X - 6, l - 70, z], [X - 45, Math.min(l - 170, low + 130), z], [0, low, z]]; };
        g.cast('cast', [
            sec(883, 2705, [2241, 2211, 2181, 2156, 2141, 2131, 2124, 2118, 2112, 2106], 1950), sec(828, 2715, [2296, 2268, 2241, 2218, 2202, 2192, 2184, 2180, 2174, 2166], 1960), sec(718, 2735, [2340, 2300, 2268, 2248, 2238, 2235, 2234, 2233, 2230, 2224], 1980),
            sec(568, 2758, [2445, 2402, 2376, 2356, 2341, 2332, 2327, 2326, 2320, 2302], 2000), sec(458, 2783, [2560, 2482, 2447, 2431, 2424, 2417, 2410, 2408, 2390, 2342], 2000), sec(328, 2796, [2642, 2588, 2551, 2533, 2525, 2522, 2516, 2514, 2482, 2400], 2000),
            sec(178, 2808, [2746, 2712, 2672, 2648, 2638, 2625, 2609, 2604, 2535, 2438], 2000), sec(68, 2820, [2805, 2768, 2738, 2722, 2708, 2664, 2612, 2598, 2476, 2448], 2000), sec(-35, 2856, [2846, 2826, 2810, 2799, 2788, 2760, 2686, 2672, 2562, 2470], 2000),
            sec(-110, 2884, [2882, 2878, 2872, 2868, 2864, 2856, 2800, 2722, 2654, 2534], 2000), sec(-128, 2892, [2889, 2889, 2887, 2884, 2882, 2878, 2830, 2754, 2708, 2638], 2000).map(([x, y, z]) => (x > 940 && y > 2600 ? [x, y, z - 64 - (x - 946) * 0.16] : [x, x > 1200 ? y - 100 : y, z])), // (its outer end runs in under the rangefinder's housing)
        ], [2, 1], { foot: 1, arm: [85, 60, 1, 85] });
        // ---- the casting's roof and sides behind that, up to the weld, with the housings of the rangefinder's ends (946 .. 1246)
        // (q: the housing itself, from its inner edge over the chamfer to its flat end, each point with its own place along the tank)
        const roof = (z, Y, q, X = [0, 500, 860, 930]) => { const e = q[4][0], k = z < -400; return [...X.map((x, i) => [x, Y[i], z]), ...q, [k ? e + 4 : 1250, 2420, z], [k ? e + 14 : 1226, 2170, z], [k ? e + 6 : 1186, k ? 2040 : 2110, z], [0, 2000, z]]; };
        g.cast('cast', [
            roof(-114, [2876, 2872, 2862, 2814], [[946, 2700, -114], [1055, 2650, -114], [1210, 2540, -114], [1232, 2526, -114], [1236, 2480, -114]]),
            roof(-151, [2899, 2902, 2897, 2858], [[946, 2700, -172], [1055, 2670, -182], [1210, 2612, -206], [1238, 2618, -224], [1254, 2580, -230]]),
            roof(-182, [2910, 2918, 2915, 2890], [[946, 2800, -177], [1055, 2785, -188], [1210, 2718, -244], [1246, 2672, -252], [1260, 2620, -252]]),
            roof(-222, [2921, 2930, 2929, 2914], [[946, 2866, -216], [1055, 2850, -223], [1210, 2765, -275], [1246, 2720, -288], [1262, 2645, -288]]),
            roof(-300, [2936, 2942, 2942, 2929], [[946, 2914, -326], [1055, 2908, -332], [1210, 2799, -337], [1246, 2753, -337], [1262, 2670, -337]]),
            roof(-378, [2943, 2948, 2947, 2922], [[946, 2908, -374], [1055, 2901, -378], [1210, 2799, -390], [1244, 2752, -390], [1257, 2670, -390]]),
            roof(-440, [2947, 2951, 2950, 2914], [[946, 2904, -400], [1055, 2872, -424], [1210, 2801, -458], [1232, 2752, -458], [1236, 2670, -458]]),
            roof(-503, [2953, 2953, 2953, 2953], [[1036, 2953, -503], [1070, 2928, -497], [1200, 2833, -473], [1218, 2790, -480], [1222, 2670, -490]], [0, 500, 860, 1000]),
            roof(-592, [2949, 2949, 2949, 2949], [[1010, 2949, -592], [1050, 2921, -592], [1203, 2808, -592], [1208, 2790, -592], [1212, 2670, -592]], [0, 500, 860, 1000]),
        ], [1, 1], { arm: [85, 40, 1, 30] });
        // ---- the round front under the sleeve, between it and the rim
        const chin = (y, k = 1) => { const z0 = Math.sqrt(1e6 - (GUN[1] - y) ** 2) + GUN[2]; return [[0, 0], [120, 8], [200, 30], [280, 62], [330, 100], [372, 170], [372, 600], [0, 600]].map(([x, d]) => [x * k, y, z0 - d]); };
        g.cast('cast', flip([chin(1770), chin(1960), chin(2130, 0.93), chin(2300, 0.7)]), [1, 1], { arm: [120, 100, 1, 40] }); g.prism('paint', [0, 2112, 950], A, 15, [[-41, -16], [41, -16], [68, 17], [-68, 17]], { foot: 1, arm: 5 });
        // ---- the sleeve over the cradle: higher than wide where it leaves the turret, round ahead, flat in front round the barrel
        const sl = (z, t, b, w) => [0, 30, 60, 90, 120, 150, 180].map((a) => [w * Math.sin(a * rad), (t + b) / 2 + (t - b) / 2 * Math.cos(a * rad), z]);
        g.cast('cast', [sl(1880, 2606, 2133, 234), sl(1160, 2704, 2127, 290), sl(420, 2784, 2127, 318)], [3, 3], { arm: [80, 80, 1, 80] });
        g.turned('cast', [0, 2370, 1868], A, 32, [[0, 236], [66, 222], [118, 209], [143, 201], [150, 198], [150, 168], [90, 165]], { arm: 60 });
        // ---- the barrel, its collar and the brake: an open box with a hole through
        g.turned('paint', [0, GUN[1], 1940], A, 24, [[0, 160], [460, 150], [860, 137], [1510, 122], [2140, 110], [3110, 102], [4560, 89], [5193, 89], [5195, 99], [5355, 99], [5355, 60]], { arm: 60 });
    }
    {
        // ---- behind the weld: sides, underside, the slope over the edge, the roof with its raised part, the neck, the cast cover at the end
        const pl = (q, t, o) => g.plate('paint', q, t, o), a = [1202, 2803, -590], b = [1174, 2805, -1173], c = [1087, 2784, -2640], d = [1099, 2329, -2640], e = [1194, 2170, -1184], f = [1225, 2170, -600], n = [636, 1983, -1590], o = [945, 2276, -2640], R1 = [1012, 2953, -577], R2 = [982, 2953, -1100], R3 = [-109, 2953, -1299], R4 = [-370, 2953, -1186], S = [1178, 2802, -1145], T = [966, 2874, -1160], mi = ([x, y, z]) => [-x, y, z], up = (x, y, z) => ({ mir: 1, out: [x, y, z] });
        pl([a, b, c, d, e, f], 40, up(1, 0, 0)); pl([e, d, o, n], 30, up(0.3, -1, -0.3)); pl([[566, 1963, -1027], f, e, n], 30, up(0.3, -1, 0)); pl([[-636, 1983, -1590], n, o, [-945, 2276, -2640]], 30, { out: [0, -1, -0.3] }); pl([[-600, 1963, -1000], [600, 1963, -1000], n, [-636, 1983, -1590]], 30, { out: [0, -1, 0] });
        pl([[980, 2877, -1150], [872, 2877, -2640], [-872, 2877, -2640], [-980, 2877, -1150]], 30, { out: [0, 1, 0] }); pl([[980, 2877, -1150], b, c, [872, 2877, -2640]], 30, up(0.3, 1, 0));
        pl([mi(R1), R1, R2, R3, R4, mi(R2)], 30, { out: [0, 1, 0] }); pl([R1, [1206, 2809, -578], S, R2], 30, up(1, 1, 0)); pl([R2, S, T], 30, up(0.3, 0.3, -1)); pl([R2, T, [-73, 2874, -1360], R3], 30, { out: [0, 0.5, -1] }); pl([mi(R2), mi(T), [-354, 2874, -1247], R4], 30, { out: [0, 0.5, -1] });
        g.plate('black', [[-98, 2926, -1304], [-365, 2926, -1191], [-354, 2874, -1233], [-74, 2874, -1346]], 8, { out: [-0.4, 0.5, -1], clean: 1, arm: 30 });
        const nk = (q, z0) => [[0, q[0][1], z0], ...q];
        g.cast('paint', flip([nk([[1225, 1580, -280], [1240, 1580, -300], [600, 1580, -805], [370, 1580, -907], [190, 1580, -978], [0, 1580, -998]], -240), nk([[1216, 2180, -590], [1203, 2180, -655], [598, 1990, -1030], [396, 1984, -1131], [203, 1984, -1191], [0, 1984, -1210]], -240)]), [1, 1], { arm: [1, 40, 40, 30] });
        g.tube('weld', 10, 4, [[600, 1776, -916], [599, 1970, -1022], [1204, 2158, -645], [1212, 2030, -575]], { mir: 1, arm: 5 });
        const cv = (z, q) => q.map(([x, y]) => [x, y, z]), O = [[0, 2918], [800, 2918], [1086, 2772], [1092, 2318], [942, 2273], [0, 2273]], I = [[0, 2866], [765, 2866], [1020, 2743], [1026, 2350], [916, 2310], [0, 2310]], B = [[0, 2700], [690, 2700], [882, 2650], [897, 2400], [840, 2340], [0, 2335]];
        g.cast('cast', [cv(-2632, O), cv(-2656, O), cv(-2658, I), cv(-2772, B), cv(-2788, B.map(([x, y]) => [x * 0.95, 2515 + (y - 2515) * 0.88]))], [1, 1], { foot: 1, arm: [1, 30, 30, 30] });
    }
    // ---- small parts of the upper turret
    {
        // ---- in the face: four periscopes in notches (planes with a level lower edge that lie on the casting), the gunner's sight in its ring, the machine gun's hole, handles
        for (const [x, y, z, a, e] of [[-640, 2712, 99, 0, 49], [516, 2728, 102, 0, 51], [-858, 2701, 25, -31.5, 43.5], [905, 2656, 51, 30, 45]]) { const f = lay([x, y, z], [a, e]); g.prism('black', f.at(0, 0), f.ang, 1, [[-88, -44], [88, -44], [62, -8], [62, 44], [-62, 44], [-62, -8]], { flat: 1, clean: 1 }); g.box('glass', f.at(0, -12, 2), f.ang, [104, 42, 1], { flat: 1, clean: 1, arm: 5 }); }
        g.turned('paint', [690, 2520, 410], [2, 4], 20, [[-190, 108], [26, 86], [26, 70], [94, 70], [98, 53], [104, 52], [104, 30], [80, 28], [80, 0]], { arm: 60 }); g.turned('glass', [690, 2526, 490], [2, 4], 10, [[0, 28], [6, 0]], { clean: 1, arm: 5 }); g.box('paint', [690, 2431, 415], A, [66, 38, 52], { arm: 5 }); g.tube('steel', 9, 5, [[692, 2562, 512], [664, 2590, 522]], { arm: 5 });
        g.turned('paint', [-384, 2326, 600], A, 16, [[-70, 66], [60, 50], [64, 31], [84, 30], [84, 19], [60, 18], [60, 0]], { arm: 60 }); g.turned('black', [-384, 2326, 662], A, 8, [[0, 22], [1, 0]], { flat: 1, clean: 1 });
        loop(g, 'paint', 9, [-875, 2532, 200], [-673, 2536, 310], [-0.41, 0.29, 0.86], 105, { arm: 5 }); loop(g, 'paint', 9, [504, 2792, -52], [759, 2794, -72], [0, 0.82, 0.57], 72, { arm: 5 });
        // the rangefinder's windows
        g.prism('black', [1248, 2754, -336], [90, 30], 2, [[9, 0], [4, 8], [-5, 8], [-9, 0], [-4, -8], [5, -8]], { mir: 1, flat: 1, clean: 1 }); { const f = lay([1003, 2762, -172], [0, 13.5]); g.box('black', f.at(0, 0, -4), f.ang, [58, 84, 6], { mir: 1, clean: 1, arm: 40 }); g.prism('glass', f.at(0, -20, 3), f.ang, 1, [[-28, 18], [-27, -2], [-16, -18], [0, -22], [16, -18], [27, -2], [28, 18]], { mir: 1, flat: 1, clean: 1, arm: 5 }); }
        // ---- on the ridge: the ventilator under its cap; on the sleeve: a handle, the lifting eye
        g.turned('cast', [12, 2700, 83], UP, 28, [[-260, 525], [76, 378], [100, 325], [125, 276], [150, 245], [170, 222], [188, 190], [192, 126], [224, 126]], { arm: 85 }); g.turned('paint', [12, 2920, 83], UP, 28, [[0, 120], [0, 222], [6, 227], [34, 212], [56, 165], [73, 100], [78, 0]], { arm: 15 });
        g.tube('paint', 9, 6, [[8, 2768, 561], [8, 2836, 572], [8, 2858, 602], [8, 2828, 872], [8, 2804, 902], [8, 2726, 908]], { arm: 5 });
        const eye = (n, k, r, h, dy) => Array.from({ length: n + 1 }, (_, i) => { const a = (i * 180 / n) * rad, u = Math.cos(a) * r, v = Math.sin(a) * h; return [u, v + dy + u * 0.124]; });
        g.prism('paint', [-16, 2694, 1230], L, 32, eye(9, 1, 163, 88, -4), { foot: 1, arm: 5 }); g.prism('black', [16, 2694, 1230], L, 2, eye(8, 1, 50, 54, 4), { mir: 1, flat: 1, clean: 1 });
        // ---- the muzzle brake: two baffles, between them two halves of a shell
        const y = GUN[1], hex = [[-173, -80], [0, -104], [173, -80], [173, 80], [0, 104], [-173, 80]]; g.prism('paint', [0, y, 7295], A, 24, hex, { foot: 1, taper: 3 }); g.prism('paint', [0, y, 7464], A, 47, hex, { foot: 1, taper: 8 }); g.prism('paint', [0, y, 7318], A, 150, [[-173, 63], [173, 63], ...hex.slice(3)], { clean: 1 }); g.prism('paint', [0, y, 7318], A, 150, [...hex.slice(0, 3), [173, -63], [-173, -63]], { clean: 1 });
        g.turned('black', [0, y, 7514], A, 16, [[0, 66], [1, 0]], { flat: 1, clean: 1 }); g.turned('black', [0, y, 7462], BK, 16, [[0, 66], [1, 0]], { flat: 1, clean: 1 });
    }
    {
        // ---- the commander's cupola on the left: a round wall that spreads downwards, ahead a second cone with a nose for the widest window; its rim, the lid with two arms, a hood over the nose
        const C = (r, y, a) => [622 + Math.sin(a * rad) * r, y, -838 + Math.cos(a * rad) * r];
        g.turned('cast', [622, 2950, -838], UP, 32, [[-66, 446], [0, 446], [80, 382], [130, 338], [138, 332], [144, 346], [166, 342], [174, 318], [174, 290], [206, 290], [220, 268], [220, 0]], { arm: 40 }); g.turned('cast', [611, 2940, -640], UP, 24, [[-80, 474], [90, 262], [150, 190]], { arm: 60 });
        g.prism('cast', [391, 2940, -640], L, 410, [[-393, -16], [0, -16], [0, 148], [-228, 148], [-268, 133]], { foot: 1, arm: 60 }); g.box('black', [601, 3048, -354], [0, 41], [222, 64, 6], { clean: 1, arm: 20 }); g.box('paint', [486, 3003, -318], [0, 41], [22, 16, 20], { n: 3, step: [114, 0, 0], arm: 5 });
        g.plate('paint', [[484, 3082, -384], [738, 3082, -384], [800, 3172, -490], [415, 3172, -490]], 90, { out: [0, 1, 1], arm: 30 }); g.plate('paint', [[415, 3172, -490], [800, 3172, -490], [767, 3214, -625], [459, 3214, -625]], 90, { out: [0, 1, 0.3], arm: 30 });
        g.box('cast', C(352, 3024, 95), [95, 20], [150, 72, 46], { n: 2, how: 2, step: [170, 622, -838], taper: 8, arm: 40 }); g.box('black', C(396, 3024, 95), [95, 20], [116, 48, 8], { n: 2, how: 2, step: [170, 622, -838], clean: 1, arm: 20 });
        for (const a of [37, -153]) { g.box('black', C(377, 3030, a), [a, 40], [146, 74, 10], { n: 2, how: 2, step: [a > 0 ? -74 : -54, 622, -838], clean: 1, arm: 20 }); g.box('glass', C(390, 3021, a), [a, 40], [112, 36, 9], { n: 2, how: 2, step: [a > 0 ? -74 : -54, 622, -838], arm: 5 }); }
        g.box('paint', C(392, 3006, 66), [66, 40], [22, 40, 18], { n: 8, how: 2, step: [29, 622, -838], arm: 5 });
        g.box('paint', [505, 3140, -1010], UP, [44, 330, 56], { n: 2, step: [150, 0, 0], arm: 10 }); g.turned('paint', [470, 3166, -1141], L, 12, [[0, 46], [230, 46], [230, 0]], { foot: 1, arm: 10 });
    }
    {
        // ---- the hatch on the right: a ring that carries the machine gun, the lid on it with its hinge
        const H = (x, y, z) => [x - 688, y, z - 762];
        g.turned('black', H(0, 2950, 0), UP, 16, [[0, 250], [28, 250]], { clean: 1, arm: 5 });
        g.turned('paint', H(0, 2974, 0), UP, 32, [[0, 262], [4, 280], [14, 291], [46, 296], [62, 288], [88, 280], [104, 255], [122, 190], [128, 110], [128, 0]], { foot: 1, arm: 25 });
        g.box('paint', H(-20, 3096, 10), UP, [190, 400, 36], { taper: 8, arm: 10 }); g.box('dark', H(10, 3130, 0), UP, [90, 150, 44], { taper: 8, arm: 5 });
        g.turned('paint', [-540, 3052, -1120], R, 14, [[0, 46], [282, 50], [286, 40], [300, 36], [300, 22], [312, 20], [312, 0]], { foot: 1, arm: 10 }); g.box('paint', [-690, 2950, -1130], UP, [250, 130, 70], { taper: 10, arm: 10 }); g.box('paint', [-690, 3066, -1000], UP, [130, 250, 34], { arm: 10 });
        g.tube('paint', 12, 6, [[-908, 3022, -634], [-968, 3116, -600]], { arm: 5 });
        // ---- its arm and post; a heavy Browning, its barrel hanging, the box for its belt on its left
        g.prism('paint', [-705, 3070, -340], L, 60, [[-140, -20], [-140, 60], [135, 24], [135, -58]], { foot: 1, taper: 3, arm: 10 }); g.turned('paint', [-645, 3036, -203], UP, 14, [[0, 0], [0, 30], [6, 34], [120, 34], [122, 40], [144, 40], [146, 28], [170, 0]], { arm: 10 });
        const q = [355, -14.5], F = frame(q), O = [-655, 3373, -311], e = (u, v, w) => O.map((c, i) => c + F.U[i] * u + F.V[i] * v + F.W[i] * w);
        g.prism('paint', [-712, 3270, -290], L, 14, [[-130, -44], [-60, -92], [-20, -92], [50, 70], [20, 130], [-30, 130]], { foot: 1, arm: 8 }); g.turned('paint', e(-60, 0, 0), [265, 0], 20, [[0, 53], [20, 53], [24, 48], [24, 0]], { arm: 5 });
        g.box('dark', e(0, -15, -400), q, [80, 112, 598], { foot: 1, arm: 15 }); g.box('dark', e(0, 0, -404), q, [150, 120, 14], { foot: 1, arm: 5 }); g.box('dark', e(-60, 0, -452), q, [26, 110, 50], { n: 2, step: F.U.map((v) => v * 120), foot: 1, arm: 5 }); g.box('dark', e(0, 58, 160), q, [36, 50, 40], { foot: 1, arm: 5 });
        g.turned('dark', e(0, 0, 198), q, 14, [[0, 33], [300, 33], [302, 22], [340, 20]], { arm: 5 }); g.turned('steel', e(0, 0, 530), q, 10, [[0, 17], [560, 14], [562, 19], [630, 19], [630, 0]], { arm: 5 });
        g.box('paint', e(95, -45, -140), q, [110, 110, 330], { foot: 1, arm: 5 }); g.box('paint', e(208, -174, -50), q, [120, 146, 310], { foot: 1, arm: 5 });
    }
    {
        // ---- the plates behind: the weld round the casting, on each side a round plug with its slot, a periscope in the slope beside the hatch, hooks to lift it by, the two cups, the doors over the magazines
        g.tube('weld', 8, 4, [[1010, 2952, -577], [1206, 2808, -580], [1212, 2790, -592], [1224, 2180, -596]], { mir: 1, arm: 5 }); g.tube('weld', 11, 4, [[1088, 2782, -2636], [1096, 2332, -2636]], { mir: 1, arm: 5 });
        g.turned('black', [-1198, 2640, -730], [267.75, 2.5], 20, [[9, 111], [9, 0]], { clean: 1, arm: 5 }); g.turned('paint', [-1198, 2640, -730], [267.75, 2.5], 20, [[4, 103], [13, 101], [13, 0]], { arm: 5 }); g.box('black', [-1209, 2700, -776], [267.75, 2.5], [56, 9, 2], { n: 2, step: [-4, 0, 112], flat: 1, clean: 1 }); g.box('black', [-1208, 2724, -724], [267.75, 2.5], [62, 9, 2], { flat: 1, clean: 1 });
        g.prism('paint', [-1000, 2880, -784], A, 128, [[0, 0], [-103, 0], [-77, 71], [0, 71]], { arm: 5 }); g.box('black', [-1089, 2915, -720], [270, 20.4], [112, 56, 3], { clean: 1, arm: 5 }); g.box('glass', [-1094, 2910, -720], [270, 20.4], [96, 34, 2], { arm: 5 });
        g.prism('paint', [1132, 0, 0], L, 36, [[1240, 2790], [1240, 2922], [1198, 2918], [1147, 2894], [1147, 2790]], { mir: 1, foot: 1, arm: 5 }); g.prism('paint', [1132, 0, 0], L, 36, [[1240, 2890], [1284, 2862], [1304, 2868], [1304, 2890], [1280, 2915], [1240, 2922]], { mir: 1, foot: 1, arm: 5 });
        g.turned('paint', [1020, 2800, -1918], UP, 14, [[0, 84], [30, 78], [96, 78], [102, 64], [102, 0]], { mir: 1, arm: 5 });
        g.box('paint', [100, 2877, -1596], UP, [390, 530, 31], { n: 2, step: [0, 0, -574], arm: 20 }); g.tube('steel', 11, 4, [[-112, 2909, -1230], [-112, 2909, -2420], [-21, 2907, -2499]], { arm: 5 }); for (const z of [-1372, -1819]) g.box('paint', [-112, 2877, z], UP, [60, 60, 46], { n: 2, step: [0, 0, -574], arm: 5 });
        loop(g, 'paint', 8, [203, 2908, -1520], [203, 2908, -1660], [0, 1, 0], 35, { n: 2, step: [0, 0, -568], arm: 5 }); g.turned('paint', [-390, 2877, -1616], UP, 8, [[0, 32], [56, 23], [56, 0]], { n: 2, step: [0, 0, -540], arm: 5 });
        // ---- the cast cover: its bolts, the lugs to lift it by, the small door in its middle
        pin(g, 'steel', [-742, 2893, -2656], BK, 19, 14, 7, 0, [249, 0, 0]); pin(g, 'steel', [920, 2820, -2656], BK, 19, 14, 1, 0, [0, 0, 0], { mir: 1 }); nut(g, 'steel', [1038, 2696, -2656], BK, 24, 16, 2, 0, [-40, -354, 0], { mir: 1 });
        g.prism('paint', [591, 0, 0], L, 40, [[2656, 2830], [2776, 2640], [2782, 2868], [2766, 2908], [2726, 2926], [2656, 2920]], { mir: 1, foot: 1, arm: 5 }); g.turned('dark', [588, 2852, -2722], L, 12, [[0, 0], [0, 40], [46, 40], [46, 0]], { mir: 1, clean: 1, arm: 5 });
        g.box('paint', [0, 2452, -2784], BK, [500, 296, 14], { arm: 10 }); g.box('paint', [0, 2446, -2794], BK, [320, 252, 20], { taper: 10, arm: 5 }); g.box('paint', [200, 2446, -2794], BK, [66, 270, 14], { mir: 1, arm: 5 });
        pin(g, 'steel', [-115, 2587, -2798], BK, 13, 10, 3, 0, [115, 0, 0]); pin(g, 'steel', [222, 2540, -2808], BK, 13, 10, 3, 0, [0, -97, 0], { mir: 1 });
    }
    // ---- end of the small parts
    return {
        name: 'AMX-50 (120 mm)', bodies: told(four(rough([h, t, g, w1, w2, s, d, k]))), way: W, links: 94, pitch: 156, x: TX, wheels: WZ.map((z, i) => [z, AX, i % 2]), wheelR: 418, turret: [0, 1637, 0], gun: GUN, sprocket: [SP[1], SP[0], 372.4], idler: [ID[1], ID[0], 336], wide: [382, 60, 1],
        elev: [-6, 12], muzzle: 7520, sight: { at: [690, 2520, 560], zoom: [4, 10], fov: [15, 6] }, eye: [622, 3480, -838], mg: [[-384, 2326, 700, 'gun']], exhaust: [[953, 1512, -4292], [-953, 1512, -4292]], paint: [0.094, 0.101, 0.087, 0, 0, 0, 0, 0, 0, -9, -9, 9, 0.34, 0.6, 0.3, 0],
        inside: [['driver', 'hull', 0, 1100, 1600, 230, 430, 300], ['gunner', 'gun', 570, 2100, -120, 230, 430, 300], ['commander', 'gun', 622, 2480, -838, 230, 430, 300], ['radio', 'gun', -688, 2480, -762, 230, 430, 300], ['breech', 'gun', 0, 2366, -500, 200, 220, 600],
            ['ammo', 'gun', 430, 2560, -1950, 330, 250, 560, 9], ['ammo', 'gun', -430, 2560, -1950, 330, 250, 560, 9], ['ammo', 'gun', 0, 2200, -1350, 500, 130, 200, 9], ['ammo', 'hull', 600, 1000, 1450, 200, 300, 400, 10], ['ammo', 'hull', -600, 1000, 1450, 200, 300, 400, 9],
            ['engine', 'hull', 0, 1080, -2250, 420, 420, 750], ['gearbox', 'hull', 0, 960, -3480, 700, 290, 280], ['fuel', 'hull', 1210, 1460, -1950, 250, 140, 950], ['fuel', 'hull', -1210, 1460, -1950, 250, 140, 950], ['traverse', 'turret', -600, 1800, 300, 150, 120, 150]],
        about: ['1958년에 지은 마지막 시제차. 흔들 포탑에 120 mm 포를 실었습니다.', '아홉 발 탄창 둘로 빨리 쏘지만 장갑이 얇고, 양산되지 못했습니다.'],
        spec: { nation: 'fr', year: 1958, mass: 57.8, power: 850, speed: [51, 7], cross: 25, pivot: 1, turn: 22, traverse: 22, lay: 4, reload: 6, ready: [18, 18], rounds: 46, crew: 4, stab: 0, auto: 1, range: 'optical', smoke: 1,
            shells: [['Obus de rupture', 'AP', 120, 23.1, 1067, 0, [298, 286, 272, 258, 245]], ['Obus explosif', 'HE', 120, 22.84, 762, 4650, [39, 38, 37, 36, 35]]] },
    };
}
