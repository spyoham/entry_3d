// Tiger I (middle of 1943 to early 1944: cast cupola, wheels with rubber tyres). Lengths in mm. Known measures: hull plates and axles (tiger1.info, from German drawings), track 96 links of 130 mm,
// 725 wide; wheels 800; gun axis 2195 high; 8450 long with the gun ahead, 6316 without; the turret ring's middle 2618 behind the sprocket's axle. The rest is estimated from photos.
// Armour: hull 100 / 80 / 60, nose 100, roof and floor 25, turret 100 (a frame round the opening) / 82 / 82, roof 25; the mantlet 140 .. 145 nearly all over, 97 .. 127 along its upper and lower edges, 175 .. 200 round the gun
// (an OKH drawing told of by R. Livingston; en.wikipedia.org/wiki/Tiger_I). Ammunition 4 x 16 above the tracks, 6 beside the driver, 6 below the floor on the right, 16 in four bins at the floor, the tanks for the fuel:
// tiger1.info (Main-ammunition-bins, Front-ammunition-bin, Large-floor-boxes, Upper-fuel-tanks, Lower-fuel-tanks). Penetration at 0 degrees: Bird & Livingston (en.wikipedia.org/wiki/8.8_cm_KwK_36): plate of 240 BHN, one half of the shells through.
import { Body, wallOf } from './parts.mjs'; import { way } from './track.mjs';
const T9 = Math.tan(9 * Math.PI / 180), T10 = Math.tan(10 * Math.PI / 180);
export default function tiger(M) {
    // the front plate's and the glacis' outer faces, the rear plate's
    const fz = (y) => 2311 - (y - 1425) * T9, gy = (z) => 1425 - (z - 2311) * T10, bz = (y) => -2573 - (y - 622) * T9;
    // ================================================================ the hull
    const h = new Body('hull', M, [0, 1200, 0]), F = [0, 9], B = [180, -9], UP = [0, 90], DN = [0, -90], L = [90, 0], GL = [0, 80];
    // ---- armour
    h.plate('paint', [[960, 470, 2417], [960, 470, -2392], [960, 622, -2573], [960, 1250, bz(1250)], [960, 1416, 2311], [960, 1279, 3084], [960, 670, 2798]], 60, { mir: 1, out: [1, 0, 0] });
    h.plate('paint', [[1570, 1290, 2332], [1570, 1190, bz(1190)], [1570, 1825, bz(1825)], [1570, 1825, fz(1825)]], 80, { foot: 1, mir: 1, out: [1, 0, 0] });
    h.plate('paint', [[-1572, 1290, fz(1290)], [1572, 1290, fz(1290)], [1572, 1855, fz(1855)], [-1572, 1855, fz(1855)]], 100, { foot: 1 });
    h.plate('paint', [[-960, 1425, 2311], [-960, 1287, 3095], [960, 1287, 3095], [960, 1425, 2311]], 60, { out: [0, 1, 0] });
    // (its upper edge is cut square: 28 lower, or its inner corner stands out of the glacis)
    h.plate('paint', [[-900, 1261.6, 3083.2], [900, 1261.6, 3083.2], [900, 668, 2806], [-900, 668, 2806]], 100, { out: [0, 0, 1] });
    h.plate('paint', [[-900, 668, 2806], [900, 668, 2806], [900, 470, 2417], [-900, 470, 2417]], 60, { out: [0, -1, 1] });
    h.plate('paint', [[-900, 470, 2417], [900, 470, 2417], [900, 470, -2392], [-900, 470, -2392]], 25, { out: [0, -1, 0] });
    h.plate('paint', [[-900, 470, -2392], [900, 470, -2392], [900, 622, -2573], [-900, 622, -2573]], 60, { out: [0, -1, -1] });
    h.plate('paint', [[-960, 622, bz(622)], [960, 622, bz(622)], [960, 1190, bz(1190)], [1570, 1190, bz(1190)], [1570, 1825, bz(1825)], [-1570, 1825, bz(1825)], [-1570, 1190, bz(1190)], [-960, 1190, bz(1190)]], 80, { foot: 1, out: [0, 0, -1] });
    h.plate('paint', [[-1500, 1800, 2160], [1500, 1800, 2160], [1500, 1800, -2690], [-1500, 1800, -2690]], 25, { out: [0, 1, 0] });
    h.plate('black', [[960, 1290, 2250], [1500, 1290, 2250], [1500, 1190, -2600], [960, 1190, -2600]], 15, { mir: 1, out: [0, -1, 0], flat: 1 });
    // (the sides go on ahead of the nose, with the holes for the shackles)
    h.prism('paint', [900, 960, 2960], L, 60, [[-190, -130], [40, -130], [40, 150], [-110, 150]], { mir: 1, foot: 1 });
    h.tube('steel', 22, 6, [[985, 1015, 3010], [985, 985, 3130], [930, 960, 3190], [870, 985, 3130], [870, 1015, 3010]], { mir: 1 }); h.tube('steel', 24, 6, [[1010, 1005, 3040], [850, 1005, 3040]], { mir: 1 });
    // ---- the driver's visor, the machine gun, the lamp
    h.box('paint', [560, 1590, fz(1590)], F, [560, 95, 62], { arm: 20 }); h.box('paint', [560, 1702, fz(1702)], F, [560, 92, 72], { arm: 20 }); h.box('black', [560, 1645, fz(1645)], F, [470, 26, 30], { clean: 1 });
    h.box('paint', [262, 1645, fz(1645)], F, [42, 250, 50], { arm: 20 }); h.box('paint', [858, 1645, fz(1645)], F, [42, 250, 50], { arm: 20 }); h.box('paint', [560, 1770, fz(1770)], F, [600, 26, 30], { arm: 10 });
    h.turned('black', [595, 1812, fz(1812)], F, 8, [[0, 15], [3, 15], [3, 0]], { n: 2, step: [-70, 0, 0], clean: 1 });
    h.turned('paint', [-560, 1622, fz(1622)], F, 20, [[0, 178], [38, 176], [80, 150], [104, 112], [112, 92], [96, 84], [90, 0]]); h.turned('paint', [-560, 1622, fz(1622) + 70], F, 14, [[0, 84], [34, 74], [62, 48], [72, 30], [72, 0]]);
    h.turned('steel', [-560, 1632, fz(1622) + 125], [0, 2], 8, [[0, 24], [130, 24], [131, 13], [330, 12], [330, 0]], { clean: 1 });
    h.bolts('paint', [-560, 1622 + 158, fz(1622 + 158)], F, 13, 12, 1, 0, [0, 0, 0]);
    h.box('paint', [0, gy(2470), 2470], GL, [70, 60, 95], { arm: 5 }); h.turned('paint', [0, gy(2470) + 160, 2420], [0, 0], 16, [[0, 20], [6, 52], [40, 80], [96, 88], [112, 88], [112, 80]], { arm: 2 }); h.turned('glass', [0, gy(2470) + 160, 2528], [0, 0], 16, [[0, 80], [4, 60], [8, 0]], { clean: 1, arm: 5 });
    // (over the front plate: a rail for the rain, the weld at its foot)
    h.tube('weld', 13, 5, [[-958, gy(2322) + 4, 2322], [958, gy(2322) + 4, 2322]]); h.tube('weld', 12, 5, [[958, 1287, 3090], [958, 668, 2804]], { mir: 1 }); h.tube('weld', 12, 5, [[1540, 1300, fz(1300) + 2], [1540, 1850, fz(1850) + 2]], { mir: 1 });
    // ---- on the glacis: the shovel, wood blocks
    h.tube('wood', 17, 6, [[-250, gy(2690) + 34, 2690], [560, gy(2690) + 34, 2700]]); h.prism('steel', [690, gy(2700) + 20, 2700], GL, 7, [[-130, -95], [90, -105], [150, 0], [90, 105], [-130, 95]], { foot: 1 }); h.box('steel', [-235, gy(2690) + 15, 2690], GL, [30, 120, 26], { arm: 5 });
    h.box('steel', [100, gy(2690) + 2, 2690], GL, [30, 60, 52], { n: 2, step: [330, 0, 4], arm: 5 });
    // ---- mudguards: in front (a fixed piece, a flap), along the sides in four pieces, at the rear
    h.plate('paint', [[962, 1345, 2332], [1776, 1345, 2332], [1776, 1262, 2990], [962, 1262, 2990]], 5, { mir: 1, foot: 1, out: [0, 1, 0] }); h.plate('paint', [[966, 1259, 2996], [1772, 1259, 2996], [1772, 1112, 3190], [966, 1112, 3190]], 5, { mir: 1, foot: 1, out: [0, 1, 0] });
    h.plate('paint', [[1776, 1346, 2332], [1779, 1262, 2990], [1779, 1200, 2990], [1779, 1215, 2332]], 5, { mir: 1, foot: 1, out: [1, 0, 0] }); h.turned('steel', [1080, 1262, 2993], L, 8, [[0, 14], [80, 14], [80, 0]], { mir: 1, n: 3, step: [240, 0, 0], clean: 1 });
    h.plate('paint', [[1573, 1296, 2320], [1573, 1272, 1090], [1772, 1172, 1090], [1772, 1196, 2320]], 4, { mir: 1, foot: 1, out: [1, 1, 0], n: 4, step: [0, -25, -1242] });
    h.bolts('paint', [1571, 1330, 2230], L, 13, 14, 16, 0, [0, -6, -318], { mir: 1 });
    h.plate('paint', [[966, 1172, -2690], [1772, 1172, -2690], [1772, 1015, -3000], [966, 1015, -3000]], 5, { mir: 1, foot: 1, out: [0, 1, 0] }); h.plate('paint', [[966, 1010, -3003], [1772, 1010, -3003], [1772, 850, -3090], [966, 850, -3090]], 5, { mir: 1, foot: 1, out: [0, 1, -1] });
    // ---- the roof: two hatches ahead with their periscopes, the fan between them
    h.turned('paint', [600, 1800, 1890], UP, 24, [[0, 262], [16, 262], [20, 240], [24, 236], [30, 90], [30, 0]], { mir: 1, arm: 2 }); h.box('paint', [600, 1826, 2055], UP, [150, 105, 62], { mir: 1, taper: 14, arm: 10 }); h.box('black', [600, 1852, 2106], [0, 20], [104, 28, 6], { mir: 1, clean: 1 });
    h.box('paint', [335, 1800, 1890], UP, [70, 120, 34], { mir: 1, arm: 10 }); h.tube('paint', 8, 5, [[545, 1826, 1740], [545, 1868, 1740], [655, 1868, 1740], [655, 1826, 1740]], { mir: 1 }); h.turned('paint', [0, 1800, 1905], UP, 20, [[0, 150], [40, 150], [66, 128], [74, 70], [74, 0]]);
    h.turned('paint', [0, 1800, 0], UP, 40, [[0, 1100], [14, 1100], [14, 1040]], { clean: 1 });
    // ---- the engine's deck: the hatch in the middle with its caps, the gratings on both sides
    h.box('paint', [0, 1800, -1890], UP, [880, 1050, 20], { arm: 2 }); h.box('paint', [345, 1812, -1382], UP, [120, 60, 26], { mir: 1, arm: 5 }); h.tube('paint', 9, 5, [[-120, 1820, -2330], [-120, 1862, -2330], [120, 1862, -2330], [120, 1820, -2330]], { n: 2, step: [0, 0, 850] });
    h.turned('paint', [0, 1820, -1890], UP, 24, [[0, 150], [48, 150], [52, 205], [66, 205], [92, 150], [98, 0]]); h.turned('paint', [255, 1820, -2210], UP, 14, [[0, 62], [30, 62], [40, 48], [42, 0]], { mir: 1 }); h.bolts('paint', [400, 1820, -2380], UP, 14, 10, 6, 0, [0, 0, 195], { mir: 1 });
    for (const [z, l] of [[-1480, 380], [-2250, 640]]) {
        h.box('black', [985, 1801, z], UP, [820, l, 2], { mir: 1, clean: 1 }); h.box('paint', [985, 1800, z - l / 2 - 20], UP, [900, 46, 26], { mir: 1, arm: 5 }); h.box('paint', [985, 1800, z + l / 2 + 20], UP, [900, 46, 26], { mir: 1, arm: 5 }); h.box('paint', [557, 1800, z], UP, [46, l + 80, 26], { mir: 1, n: 3, step: [428, 0, 0], arm: 5 });
        const n = Math.round(l / 46); h.box('paint', [985, 1802, z - (n - 1) * 23], UP, [830, 13, 18], { mir: 1, n, step: [0, 0, 46], clean: 1, arm: 5 });
    }
    h.turned('paint', [1290, 1800, -1175], UP, 14, [[0, 78], [22, 78], [28, 60], [28, 0]], { mir: 1 }); h.turned('paint', [760, 1800, -1160], UP, 14, [[0, 62], [18, 62], [24, 48], [24, 0]], { mir: 1 }); h.bolts('paint', [1460, 1800, 1300], UP, 16, 9, 9, 0, [0, 0, -440], { mir: 1 });
    // ---- tools and the cables: along the roof's edges
    const cab = [[1380, 1822, 1700], [1420, 1824, 1000], [1440, 1822, 300], [1436, 1822, -600], [1450, 1824, -1300], [1430, 1836, -2150], [1395, 1836, -2520]]; h.tube('cable', 17, 7, cab, { mir: 1 });
    for (const [x, z, a] of [[1376, 1775, 0], [1388, -2590, 180]]) h.ring('steel', [x, 1812, z], UP, { teeth: 14, per: 1, inside: 34, foot: 62, h: 26 }, { mir: 1 });
    h.box('steel', [1440, 1800, 880], UP, [70, 34, 42], { mir: 1, n: 4, step: [-2, 0, -880], arm: 5 });
    h.tube('steel', 15, 6, [[1230, 1822, 700], [1230, 1822, -900]]); h.tube('wood', 17, 6, [[1300, 1824, 560], [1300, 1824, -260]]); h.block('steel', [1300, 1826, 600], [190, 60, 78]); h.tube('wood', 16, 6, [[-1270, 1824, 640], [-1270, 1824, -230]]); h.prism('steel', [-1225, 1812, 610], UP, 24, [[-75, -60], [95, -105], [95, 105], [-75, 60]], { foot: 1 });
    h.turned('steel', [-1120, 1846, 380], [180, 0], 12, [[0, 30], [10, 62], [330, 62], [345, 34], [360, 0]], { arm: 4 }); h.box('steel', [-1120, 1800, 260], UP, [150, 26, 60], { n: 2, step: [0, 0, -160], arm: 4 });
    // ---- behind: the exhausts in their covers, the jack, boxes, the tow eyes, the starter's cover
    for (const s of [1, -1]) {
        const x = 445 * s, z = bz(1500) - 190; h.turned('rust', [x, 1230, z], UP, 18, [[0, 60], [10, 112], [560, 112], [600, 90], [604, 70], [560, 66]], { arm: 3 }); h.turned('paint', [x, 1105, z + 8], UP, 18, [[0, 120], [20, 150], [170, 158], [178, 140]], { arm: 20 }); h.box('paint', [x, 1090, z + 95], [180, 0], [250, 190, 110], { arm: 5 });
        // (the sheet round it: open towards the hull)
        const a = [-105, -70, -35, 0, 35, 70, 105].map((d) => [Math.sin(d * Math.PI / 180) * 178, -Math.cos(d * Math.PI / 180) * 178]); for (let i = 0; i + 1 < a.length; i++) h.plate('paint', [[x + a[i][0], 1290, z + a[i][1]], [x + a[i + 1][0], 1290, z + a[i + 1][1]], [x + a[i + 1][0], 1770, z + a[i + 1][1]], [x + a[i][0], 1770, z + a[i][1]]], 4, { foot: 1, clean: 1, out: [a[i][0] + a[i + 1][0], 0, a[i][1] + a[i + 1][1]] });
    }
    h.box('paint', [1190, 1330, bz(1330)], B, [560, 240, 215], { arm: 3 }); h.box('paint', [1190, 1452, bz(1452) - 2], B, [574, 20, 222], { arm: 2 }); h.box('steel', [1190, 1380, bz(1380) - 214], B, [60, 80, 12], { n: 2, step: [170, 0, 0], arm: 2 });
    h.box('paint', [-1180, 1480, bz(1480)], B, [420, 330, 130], { arm: 3 }); h.bolts('paint', [-1010, 1620, bz(1620) - 128], B, 12, 10, 2, 0, [-340, 0, 0]);
    h.turned('steel', [-330, 790, bz(790) - 95], L, 12, [[0, 52], [60, 60], [420, 60], [430, 40], [560, 38], [565, 70], [600, 70], [600, 0]], { arm: 15 }); h.box('steel', [-300, 790, bz(790)], B, [60, 130, 70], { n: 2, step: [520, 0, 0], arm: 8 });
    h.turned('paint', [0, 1010, bz(1010)], B, 20, [[0, 135], [26, 135], [34, 120], [34, 40], [48, 36], [48, 0]]); h.bolts('paint', [0, 1118, bz(1118) - 26], B, 11, 10, 1, 0, [0, 0, 0]);
    h.prism('paint', [900, 880, -2640], L, 60, [[-60, -120], [150, -90], [150, 60], [-40, 130]], { mir: 1, foot: 1 }); h.tube('steel', 22, 6, [[985, 905, -2700], [985, 880, -2820], [930, 860, -2880], [870, 880, -2820], [870, 905, -2700]], { mir: 1 });
    h.box('steel', [1430, 1235, bz(1235)], B, [70, 40, 90], { arm: 2 }); h.box('glass', [1430, 1235, bz(1235) - 90], B, [44, 24, 4], { clean: 1 });
    // ---- the cross on both sides
    for (const [m, w, k] of [['white', 44, 0], ['dark', 74, 1]]) h.strokes(m, [1571 + k, 1560, -420], L, w, k ? [[[-88, 0], [88, 0]], [[0, -88], [0, 88]]] : [[[-128, 62], [-62, 62], [-62, 128]], [[62, 128], [62, 62], [128, 62]], [[128, -62], [62, -62], [62, -128]], [[-62, -128], [-62, -62], [-128, -62]]], { mir: 1 });
    // ================================================================ the turret (its own 0: 2200 high in the ring's middle)
    const t = new Body('turret', M, [0, 2200, 0]), y0 = 1836, yr = 2655, roof = (z) => (z > 300 ? yr - (z - 300) * 0.115 : yr);
    // the wall: a horseshoe of 82 mm
    const half = [[0, 1060], [1000, 1060], [1040, 760], [1085, 420], [1128, 120], [1150, -120], [1122, -390], [1040, -640], [905, -855], [720, -1025], [495, -1145], [250, -1215], [0, -1238]];
    t.cast('paint', [half.map(([x, z]) => [x * 0.985, y0, z * 0.985]), half.map(([x, z]) => [x, y0 + 30, z]), half.map(([x, z]) => [x, roof(z) - 7, z]), half.map(([x, z]) => [x * 0.993, roof(z), z * 0.993]), half.map(([x, z]) => [x * 0.93, roof(z), z > 1000 ? z - 78 : z * 0.93])], [1, 1], { arm: [1, 82, 82, 1] });
    t.prism('paint', [0, 2512, 958], [0, 0], 100, [[-985, -50], [985, -50], [985, 48], [-985, 48]], { clean: 1 }); t.prism('paint', [880, 2196, 958], [0, 0], 100, [[-110, -266], [105, -266], [105, 266], [-110, 266]], { mir: 1, clean: 1 });
    // (the roof: flat behind, sloping ahead)
    t.plate('paint', [[930, yr - 2, 290], [1068, yr - 2, -130], [965, yr - 2, -600], [680, yr - 2, -960], [240, yr - 2, -1135], [-240, yr - 2, -1135], [-680, yr - 2, -960], [-965, yr - 2, -600], [-1068, yr - 2, -130], [-930, yr - 2, 290]], 26, { out: [0, 1, 0] });
    t.plate('paint', [[-940, roof(1000), 1000], [940, roof(1000), 1000], [1010, yr, 296], [-1010, yr, 296]], 26, { out: [0, 1, 0] });
    t.plate('paint', [[-1000, y0 - 20, 1062], [1000, y0 - 20, 1062], [1000, 1930, 1070], [-1000, 1930, 1070]], 100, { out: [0, 0, 1] });
    t.turned('black', [0, 1812, 0], UP, 40, [[0, 1060], [40, 1060]], { clean: 1, arm: 40 });
    // ---- the cupola: seven hoods, the lid
    const cx = 455, cz = -330; t.turned('paint', [cx, yr, cz], UP, 32, [[0, 412], [52, 402], [96, 372], [118, 330], [122, 262], [100, 256]], { arm: 100 }); t.box('paint', [cx, yr + 78, cz + 322], [0, 62], [164, 118, 42], { n: 7, how: 2, step: [51.5, cx, cz], taper: 12, arm: 10 }); t.box('glass', [cx, yr + 96, cz + 362], [0, 30], [112, 26, 10], { n: 7, how: 2, step: [51.5, cx, cz], clean: 1 });
    t.turned('paint', [cx, yr + 112, cz], UP, 28, [[0, 262], [20, 262], [32, 244], [44, 90], [46, 0]], { arm: 15 }); t.tube('paint', 9, 5, [[cx - 60, yr + 150, cz - 120], [cx - 60, yr + 186, cz - 120], [cx + 60, yr + 186, cz - 120], [cx + 60, yr + 150, cz - 120]]); t.turned('paint', [cx - 315, yr + 60, cz - 60], UP, 12, [[0, 52], [82, 52], [92, 36], [92, 0]]);
    t.ring('steel', [cx, yr + 176, cz], UP, { teeth: 30, per: 1, inside: 352, foot: 372, h: 16 }, { foot: 1, arm: 8 }); t.box('steel', [cx, yr + 90, cz + 362], UP, [16, 22, 90], { n: 4, how: 2, step: [90, cx, cz], clean: 1, arm: 8 });
    // ---- the loader's hatch, his periscope, the fan, the port for grenades
    t.prism('paint', [-470, yr, -30], UP, 24, [[-270, -170], [-240, -200], [240, -200], [270, -170], [270, 170], [240, 200], [-240, 200], [-270, 170]], { arm: 2 }); t.box('paint', [-470, yr, 195], UP, [120, 60, 44], { arm: 5 }); t.turned('paint', [-470, yr + 24, -30], UP, 16, [[0, 70], [10, 70], [14, 54], [14, 0]], { arm: 2 }); t.tube('paint', 9, 5, [[-560, yr + 20, -120], [-560, yr + 58, -120], [-440, yr + 58, -120], [-440, yr + 20, -120]]);
    t.prism('paint', [-545, roof(560), 560], [0, 83.5], 74, [[-110, -90], [110, -90], [80, 80], [-80, 80]], { taper: 16, arm: 10 }); t.box('black', [-545, roof(560) + 42, 640], [0, 12], [100, 30, 6], { clean: 1 });
    t.turned('paint', [15, roof(400), 420], [0, 84], 24, [[0, 196], [44, 196], [64, 178], [72, 60], [72, 0]]); t.turned('paint', [-770, yr, -430], UP, 16, [[0, 106], [16, 106], [22, 90], [22, 0]]); t.bolts('paint', [800, yr, 180], UP, 14, 9, 5, 0, [-330, 0, 0]);
    // ---- on the walls: the eyes it is lifted by, vision slits, the round hatch, the plug, the bin behind
    t.turned('paint', [1078, 2480, 520], [84, 0], 12, [[-10, 62], [64, 62], [70, 54], [70, 0]], { mir: 1 }); t.turned('paint', [0, 2440, -1236], [180, 0], 12, [[-10, 62], [60, 62], [66, 54], [66, 0]]);
    t.box('paint', [1048, 2290, 715], [82, 0], [230, 90, 46], { mir: 1, arm: 20 }); t.box('black', [1094, 2290, 721], [82, 0], [150, 12, 2], { mir: 1, clean: 1 });
    t.turned('paint', [-958, 2235, -790], [230.5, 0], 28, [[-20, 262], [44, 262], [54, 248], [54, 0]], { arm: 5 }); t.box('paint', [-1105, 2235, -600], [238, 0], [90, 60, 60], { n: 2, step: [0, 170, 0], arm: 30 }); t.turned('paint', [860, 2230, -905], [136, 0], 14, [[-10, 74], [26, 74], [34, 60], [34, 0]]);
    // (the bin: its outline goes from the wall outwards and round: two halves)
    const ring = (y, k) => [[0, -1235], [400, -1190], [760, -1000], [832 - k, -1060 - k * 0.3], [842 - k, -1230], [770 - k, -1420 + k * 0.6], [610 - k * 0.6, -1545 + k], [320, -1600 + k], [0, -1612 + k]].map(([x, z]) => [x, y, z]);
    t.cast('paint', [ring(2030, 24), ring(2048, 0), ring(2430, 0), ring(2448, 24)], [1, 1], { foot: 1, arm: [2, 2, 2, 2] }); t.cast('paint', [ring(2436, -14), ring(2470, -14), ring(2484, 14)], [1, 1], { foot: 1, arm: [2, 2, 2, 2] }); t.box('steel', [520, 2420, -1590], [168, 0], [60, 90, 16], { mir: 1, arm: 2 }); t.box('paint', [0, 2240, -1606], [180, 0], [80, 380, 10], { arm: 2 });
    // ---- the number (its own; no unit's sign)
    { const wall = wallOf(t, t.ops[0], 1), two = [['white', 44], ['dark', 25]]; for (const side of [1, -1]) t.number('213', wall, { y: 2310, z: -120, side, size: 190, layers: two }); }
    // ================================================================ the gun (its own 0: the trunnions)
    const G = [0, 2195, 1010], g = new Body('gun', M, G), gx = [G[0], G[1], 0], A = [0, 0];
    // the mantlet: a casting, thicker round its holes (each ring from below upwards: so its faces look outwards)
    const mr = (z, w, hu, hd, e) => { const n = 9, o = []; for (let i = 0; i < n; i++) { const a = i / (n - 1) * Math.PI, c = -Math.cos(a), s = Math.sin(a), q = (v, p) => Math.sign(v) * Math.abs(v) ** p; o.push([w * q(s, e), 2195 + (c > 0 ? hu : hd) * q(c, e), z]); } return o; };
    g.cast('cast', [mr(1068, 850, 330, 290, 0.24), mr(1090, 862, 342, 300, 0.24), mr(1200, 864, 344, 302, 0.25), mr(1292, 846, 330, 288, 0.27), mr(1330, 800, 292, 254, 0.3), mr(1338, 560, 210, 200, 0.4), mr(1352, 340, 214, 208, 0.7)], [2, 2], { arm: [142, 120, 100, 95] });
    g.turned('paint', gx.map((v, i) => (i === 2 ? 1335 : v)), A, 28, [[0, 252], [40, 250], [62, 232], [64, 214], [112, 210], [124, 186], [560, 173], [572, 160], [572, 148], [640, 146], [648, 122], [1560, 112], [1564, 106], [1640, 106], [1646, 94], [3330, 73], [3334, 90], [3392, 90]], { arm: 55 });
    g.bolts('paint', [0, 2195 + 228, 1385], A, 14, 14, 1, 0, [0, 0, 0]); for (const a of [30, 90, 150, 210, 270, 330]) g.bolts('paint', [Math.sin(a * Math.PI / 180) * 230, 2195 + Math.cos(a * Math.PI / 180) * 230, 1383], A, 13, 12, 1, 0, [0, 0, 0]);
    // the muzzle brake: two chambers open to the sides
    g.turned('paint', [0, 2195, 4727], A, 24, [[0, 90], [6, 96], [60, 104], [92, 122], [112, 122], [118, 112], [118, 56]], { arm: 30 }); g.turned('paint', [0, 2195, 4950], A, 24, [[0, 56], [0, 112], [6, 121], [34, 121], [40, 112], [40, 56]], { arm: 30 }); g.turned('paint', [0, 2195, 5120], A, 24, [[0, 56], [0, 112], [8, 120], [62, 118], [92, 104], [100, 92], [100, 50], [20, 46]], { arm: 30 });
    g.turned('black', [0, 2195, 5118], A, 16, [[0, 49], [100, 49]], { clean: 1 }); g.turned('black', [0, 2195, 5125], A, 16, [[0, 50], [1, 0]], { clean: 1 });
    for (const s of [1, -1]) for (const [x, y, c, w] of [[0, 104, 0, 92], [70, 80, -42, 62], [-70, 80, 42, 62]]) g.box('paint', [x, 2195 + s * y, 4838], [0, 0, s * c], [w, 26, 290], { clean: 1, arm: 26 });
    g.turned('black', [0, 2195, 4840], A, 12, [[0, 50], [284, 50]], { clean: 1 });
    // the sight's hole, the coaxial gun's
    g.turned('paint', [512, 2255, 1318], A, 14, [[0, 78], [18, 72], [22, 60]]); g.turned('black', [512, 2255, 1338], A, 12, [[0, 34], [3, 0]], { clean: 1 }); g.turned('paint', [-405, 2235, 1318], A, 14, [[0, 78], [20, 70], [24, 40]]); g.turned('steel', [-405, 2235, 1320], A, 8, [[0, 17], [58, 17], [58, 0]], { clean: 1 });
    // ================================================================ the running gear: everything as on the left side, round its own axle; the track's middle is 1414 out
    const X = 1414, w1 = new Body('wheel1', M, [X, 0, 0]), w2 = new Body('wheel2', M, [X, 0, 0]);
    const tyre = (b, x0, x1) => b.turned('rubber', [X + x0, 0, 0], L, 36, [[0, 338], [0, 390], [9, 400], [x1 - x0 - 9, 400], [x1 - x0, 390], [x1 - x0, 338]], { clean: 1 });
    // (a wheel's plate: hollow towards the outside; s 1: seen from outside)
    const dish = (b, x, r0 = 62) => { b.turned('paint', [X + x - 74, 0, 0], L, 30, [[0, r0], [0, 148], [6, 152], [58, 318], [64, 340], [74, 342], [74, 326], [66, 316], [16, 150], [14, r0 + 6], [6, r0]]); b.bolts('steel', [X + x - 60, 104, 0], L, 15, 15, 6, 1, [60, 0, 0]); };
    tyre(w1, -187, -113); tyre(w1, -91, -20); tyre(w1, 285, 358); w1.turned('paint', [X - 200, 0, 0], L, 28, [[0, 60], [0, 322], [14, 338], [170, 338], [180, 322], [180, 100]]); w1.bolts('steel', [X - 21, 292, 0], L, 13, 11, 12, 1, [30, 0, 0]); w1.turned('paint', [X - 22, 0, 0], L, 20, [[0, 150], [16, 146], [30, 108], [300, 100]]); dish(w1, 352); w1.turned('black', [X + 290, 0, 0], L, 14, [[0, 58], [1, 0]], { clean: 1 });
    tyre(w2, -315, -244); tyre(w2, 35, 108); tyre(w2, 166, 239); w2.turned('paint', [X - 318, 0, 0], L, 24, [[0, 60], [0, 325], [10, 340], [64, 340], [72, 325], [72, 100], [360, 96]], { clean: 1 }); w2.turned('paint', [X + 38, 0, 0], L, 24, [[0, 100], [0, 330], [8, 340], [62, 340], [70, 326], [40, 150]], { clean: 1 }); dish(w2, 236, 48); w2.turned('steel', [X + 166, 0, 0], L, 14, [[0, 72], [30, 70], [38, 52], [38, 30], [30, 26], [30, 0]]);
    const s = new Body('sprocket', M, [X, 797, 2618]), sc = [X, 797, 2618];
    for (const x of [262, -306]) s.ring('steel', [X + x, 797, 2618], L, { teeth: 20, per: 4, inside: 318, foot: 388, tip: 432, h: 42 }, { foot: 1 });
    s.turned('paint', [X - 330, 797, 2618], L, 28, [[0, 330], [30, 335], [36, 318], [560, 318], [566, 300], [566, 262], [540, 250], [540, 100]]); s.turned('paint', [X + 208, 797, 2618], L, 24, [[0, 168], [30, 160], [66, 128], [118, 122], [130, 108], [134, 60], [134, 0]]); s.bolts('steel', [X + 337, 797 + 86, 2618], L, 13, 11, 8, 1, [45, 797, 2618]); s.bolts('steel', [X + 303, 797 + 350, 2618], L, 15, 14, 20, 1, [18, 797, 2618]);
    s.turned('paint', [X + 262, 797 + 118, 2618], [0, 90], 8, [[0, 26], [190, 24]], { n: 10, how: 1, step: [36, 797, 2618], clean: 1 });
    const d = new Body('idler', M, [X, 670, -2337]);
    for (const x of [48, -118]) d.turned('steel', [X + x, 670, -2337], L, 32, [[0, 238], [0, 294], [8, 300], [62, 300], [70, 294], [70, 238]]); d.turned('paint', [X - 100, 670, -2337], L, 28, [[0, 60], [0, 246], [200, 246], [204, 236], [190, 120], [196, 60], [196, 0]]); d.turned('paint', [X + 80, 670, -2337], L, 18, [[0, 118], [60, 112], [78, 92], [84, 40], [84, 0]]);
    d.box('paint', [X + 92, 670 + 118, -2337], [90, 0], [20, 230, 34], { n: 10, how: 1, step: [36, 670, -2337], clean: 1 });
    // ---- a link: from its pin (0) 130 ahead to the next; below (y) the ground's side
    const k = new Body('link', M, [0, 0, 0]);
    k.box('track', [0, 6, 66], UP, [712, 96, 34], { foot: 1 }); k.box('track', [0, 8, 34], DN, [704, 26, 58], { taper: 4 }); k.box('track', [0, 8, 92], DN, [696, 20, 44], { taper: 3 }); k.box('track', [-300, 8, 62], DN, [26, 46, 40], { n: 7, step: [100, 0, 0], clean: 1 });
    k.prism('track', [10, 36, 66], UP, 78, [[-30, -40], [30, -40], [30, 40], [-30, 40]], { taper: 17 }); k.prism('track', [-216, 36, 66], UP, 78, [[-30, -40], [30, -40], [30, 40], [-30, 40]], { taper: 17 });
    k.turned('track', [-352, 0, 0], L, 8, [[0, 0], [0, 23], [86, 23], [86, 0]], { n: 4, step: [206, 0, 0], clean: 1 }); k.turned('track', [-248, 0, 130], L, 8, [[0, 0], [0, 23], [84, 23], [84, 0]], { n: 3, step: [206, 0, 0], clean: 1 }); k.turned('steel', [354, 0, 0], L, 6, [[0, 12], [9, 12], [9, 0]], { clean: 1 });
    const wheels = Array.from({ length: 8 }, (_, i) => ({ z: 1928 - 515 * i, y: 499, r: 447 }));
    const W = way([{ z: 2618, y: 797, r: 415 }, ...wheels, { z: -2337, y: 670, r: 345 }], [{ z: -647, y: 552, r: 447 }], 96, 130);
    return { name: '티거 I', bodies: [h, t, g, w1, w2, s, d, k], way: W, links: 96, pitch: 130, x: X, wheels: wheels.map((w, i) => [w.z, w.y, i % 2]), wheelR: 400, turret: [0, 2200, 0], gun: G, sprocket: [2618, 797, 415], idler: [-2337, 670, 345], wide: [356, 64, 2], elev: [-8, 15], cam: 1,
        // (one hole for the sight as in the model: the TZF 9c; two powers)
        muzzle: 4210, sight: { at: [512, 2255, 1345], zoom: [2.5, 5], fov: [28, 14] }, eye: [455, 3050, -330], mg: [[-405, 2235, 1380, 'gun'], [-560, 1643, 2736, 'hull']], exhaust: [[445, 1850, -2902], [-445, 1850, -2902]],
        paint: [0.40, 0.29, 0.135, 0.105, 0.105, 0.042, 0.105, 0.040, 0.022, 0.30, 0.24, 9, 0.34, 0.62, 0.34, 0],
        inside: [['commander', 'turret', 455, 2215, -440, 230, 430, 300], ['gunner', 'turret', 500, 1960, 210, 230, 430, 300], ['loader', 'turret', -500, 2060, -80, 230, 430, 300], ['driver', 'hull', 560, 1270, 1690, 230, 430, 300], ['radio', 'hull', -560, 1270, 1690, 230, 430, 300],
            // (two bins of 16 on each side above the tracks, 6 beside the driver, 6 below the turret's floor on the right, four bins of 4 at the hull's walls)
            ...[970, 20].flatMap((z) => [1, -1].map((s) => ['ammo', 'hull', s * 1230, 1540, z, 235, 215, 440, 16])), ['ammo', 'hull', 1360, 1530, 1720, 115, 190, 400, 6], ['ammo', 'hull', -400, 640, 100, 210, 110, 450, 6], ...[560, -430].flatMap((z) => [1, -1].map((s) => ['ammo', 'hull', s * 770, 800, z, 110, 200, 440, 4])),
            ['breech', 'gun', 0, 2190, 80, 160, 170, 250], ['traverse', 'turret', 650, 1960, 640, 130, 110, 120], ['gearbox', 'hull', 0, 900, 1700, 300, 330, 500], ['gearbox', 'hull', 0, 930, 2440, 480, 270, 220], ['engine', 'hull', 0, 1130, -1790, 450, 510, 620],
            ...[1, -1].flatMap((s) => [['fuel', 'hull', s * 1040, 1490, -1400, 420, 180, 250], ['fuel', 'hull', s * 740, 850, -1660, 130, 260, 330]])],
        about: ['앞 100 mm 장갑에 88 mm 포를 얹은 중전차입니다.', '먼 거리의 싸움에 강했지만 무겁고, 고장이 잦았습니다.'],
        // Engine HL 230 P45, 700 PS at 3000 rpm; 45.4 km/h, 20 .. 25 across country (the manuals ask for less), turns on the spot; the turret 6 degrees/s, 19 with the fast gear at 2000 rpm. Fillers as TNT: 59 g of RDX x 1.6; 0.9 kg of amatol
        spec: { nation: 'de', year: 1943, mass: 57, power: 700, speed: [45, 11], cross: 22, pivot: 1, turn: 14, traverse: 19, lay: 5, reload: 7.5, rounds: 92, crew: 5,
            shells: [['PzGr. 39', 'APHE', 88, 10.2, 773, 94, [162, 151, 138, 126, 116]], ['PzGr. 40', 'APCR', 88, 7.3, 930, 0, [219, 200, 179, 160, 143]], ['Sprgr. L/4.5', 'HE', 88, 9, 820, 900, [20, 20, 19, 18, 18]], ['Gr. 39 HL', 'HEAT', 88, 7.65, 600, 900, [110, 110, 110, 110, 110]]] } };
}
