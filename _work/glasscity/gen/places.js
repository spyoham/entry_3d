// The places outside the town: the airport, the harbour, the stunt ground, the race track, farms, the
// mountain's top, the bridge, the islands. Plain JavaScript, run at build time.
const gy = (x, z) => lhAt(x, z);
const looseAt = (k, x, z, yaw, st, y = null) => loosen(k, x, y ?? gy(x, z), z, yaw, st, np);
function palmAt(x, z, h, k, y = gy(x, z)) {
  addCyl(x, z, 0.26, y - 0.3, y + 0.9, ST_TRUNK, 0); addCyl(x, z, 0.19, y + 0.9, y + h, ST_TRUNK, 0);
  addInst(MESH_PALM, x, y + h, z, (k * 47) % 360, 0.9 + (k * 3 % 4) * 0.07, ST_LEAF);
}
function lampAt(x, z, y = gy(x, z)) { const p0 = np; addCyl(x, z, 0.14, y, y + 7.2, ST_POLE, 0); addSphere(x, y + 7.5, z, 0.45, ST_LAMP, 0); loosen(LK_LAMP, x, y, z, 0, ST_POLE, p0); }

function genAirport() {
  const Y = 3;
  // ---- the terminal: a hall one can walk through, glass on both sides, a wide roof ----
  const x0 = 1808, x1 = 1838, z0 = 400, z1 = 604;
  addBox(x0, x1, Y, Y + 0.08, z0, z1, ST_TILE, 0);
  addBox(x0 - 5, x1 + 4, Y + 8, Y + 8.7, z0 - 3, z1 + 3, ST_WHITE, 0);
  addBox(x0 + 4, x1 - 4, Y + 8.7, Y + 11.5, z0 + 60, z1 - 60, ST_MASON + 2, 91);
  for (const x of [x0, x1 - 0.12]) for (let k = 0; k < 17; k++) if (k % 4 !== 2) addBox(x, x + 0.12, Y, Y + 8, z0 + k * 12, z0 + k * 12 + 12, ST_PANE, 0);
  addBox(x0, x1, Y, Y + 8, z0 - 0.3, z0, ST_WALL, 1); addBox(x0, x1, Y, Y + 8, z1, z1 + 0.3, ST_WALL, 2);
  for (let k = 0; k <= 8; k++) { addCyl(x0 + 8, z0 + 6 + k * 24, 0.45, Y, Y + 8, ST_MARBLE, 0); addCyl(x1 - 8, z0 + 6 + k * 24, 0.45, Y, Y + 8, ST_MARBLE, 0); addBox(x0 + 13, x0 + 17, Y + 7.9, Y + 7.98, z0 + 8 + k * 23, z0 + 16 + k * 23, ST_CEIL, 0); }
  for (let k = 0; k < 6; k++) {
    // the desks with their screens, seats, plants
    const z = z0 + 24 + k * 30;
    addBox(x0 + 13, x0 + 14.2, Y, Y + 1.1, z - 5, z + 5, ST_COUNTER, 0); addBox(x0 + 14.2, x0 + 14.4, Y + 2.4, Y + 3.4, z - 4.5, z + 4.5, ST_SCREEN, k + 5);
    addInst(MESH_MAN_S, x0 + 15.2, Y, z + 1, 180, 1, ST_CLOTH + 1 + k % 3);
    for (const v of [-6, -3, 3, 6]) loosen(LK_BENCH, x1 - 5, Y, z + v, 0, ST_PAINT + 4, np);
    loosen(LK_TUB, x1 - 3, Y, z + 13, 0, ST_STONE, np);
  }
  addUse(x0 + 4, Y, z0 + 3, U_VEND, 0, 0, 0); addBox(x0 + 3, x0 + 5, Y, Y + 1.9, z0 + 0.1, z0 + 0.8, ST_NEON + 5, 12);
  addBox(x0 - 5.2, x0 - 5, Y + 6.2, Y + 7.8, 470, 534, ST_NEON + 7, 303);
  // ---- the tower, a lift up to the gallery round its cab ----
  addCyl(1866, 700, 3.4, Y, Y + 31, ST_CONC, 0); addCyl(1866, 700, 8, Y + 31, Y + 31.6, ST_CONC, 0); addCyl(1866, 700, 5.6, Y + 31.6, Y + 35.4, ST_GLASS, 9); addCyl(1866, 700, 6.4, Y + 35.4, Y + 36, ST_WHITE, 0);
  addCyl(1866, 700, 0.12, Y + 36, Y + 43, ST_POLE, 0); addSphere(1866, Y + 43.2, 700, 0.3, ST_NEON, 0);
  for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; addCyl(1866 + 7.8 * Math.cos(a), 700 + 7.8 * Math.sin(a), 0.05, Y + 31.6, Y + 32.7, ST_POLE, 0); }
  liftPair(1861, Y, 704, 1859.4, Y + 31.6, 700);
  addGem(1872.6, Y + 31.6, 700);
  // ---- hangars, open towards the taxiway ----
  for (const [z, st] of [[182, ST_CONT3], [252, ST_STORE]]) {
    addBox(1800, 1801, Y, Y + 11, z, z + 46, st, 0); addBox(1801, 1846, Y, Y + 11, z, z + 1, st, 0); addBox(1801, 1846, Y, Y + 11, z + 45, z + 46, st, 0);
    addWedge(1799, 1848, Y + 11, Y + 11.4, Y + 15, z - 0.6, z + 23, 6, ST_STORE); addWedge(1799, 1848, Y + 11, Y + 11.4, Y + 15, z + 23, z + 46.6, 7, ST_STORE);
    addBox(1845.4, 1846.4, Y + 9.6, Y + 11, z + 1, z + 45, ST_WARN, 0);
    for (let k = 0; k < 3; k++) addBox(1812 + k * 12, 1814 + k * 12, Y + 10.8, Y + 10.95, z + 16, z + 30, ST_CEIL, 0);
    for (let k = 0; k < 5; k++) looseAt(LK_BARREL, 1804 + (k % 3) * 0.8, z + 4 + Math.floor(k / 3) * 0.8, 0, ST_HYDR, Y);
    crates(1804, z + 40, Y, 6);
    for (let k = 0; k < 4; k++) loosen(LK_TYRE, 1810, Y + k * 0.245, z + 42, 0, ST_TYRE, np);
  }
  // ---- airliners at the gates (boxes hidden in their bodies: what one runs into) ----
  for (const [z, st] of [[430, ST_PAINT + 4], [574, ST_PAINT]]) {
    addInst(MESH_AIRL, 1884, Y, z, 180, 1, st);
    addBox(1870, 1899, Y + 2.8, Y + 5.8, z - 1.2, z + 1.2, ST_WHITE, 0); addBox(1870.6, 1871.4, Y, Y + 3, z - 0.3, z + 0.3, ST_POLE, 0);
    addBox(1885, 1886.4, Y, Y + 3, z - 2.9, z + 2.9, ST_POLE, 0);
    // the way from the hall
    addBox(1838, 1862, Y + 3.4, Y + 6, z - 5, z - 2.6, ST_WHITE, 0); addCyl(1850, z - 3.8, 0.4, Y, Y + 3.4, ST_POLE, 0);
  }
  for (let k = 0; k < 9; k++) looseAt(LK_CONE, 1866 + k * 4.4, 500, 0, ST_CONE, Y);
  for (const z of [320, 390, 500, 620]) { addCyl(1850, z, 0.25, Y, Y + 16, ST_POLE, 0); addBox(1849.6, 1850.4, Y + 15, Y + 16.4, z - 2, z + 2, ST_NEON + 7, 5); }
  // the runway's lamps, the wind sock, the landing place for helicopters
  for (let z = 80; z <= 930; z += 50) for (const s of [-1, 1]) addSphere(2080 + s * 19, Y + 0.12, z, 0.16, ST_LAMP, 0);
  addCyl(2112, 520, 0.07, Y, Y + 6, ST_WHITE, 0); addBox(2112, 2114.6, Y + 5.3, Y + 5.9, 519.7, 520.3, ST_BARR, 0);
  addBox(1893, 1907, Y, Y + 0.3, 663, 677, ST_HELI, 0); HPX.push(1900); HPY.push(Y + 0.3); HPZ.push(670);
  // the car park and the road's lamps
  for (let k = 0; k < 6; k++) { lampAt(1788, 350 + k * 52, Y); if (k < 3) for (const x of [1682, 1718]) lampAt(x, 372 + k * 42, Y); }
  addBox(1764, 1764.4, Y + 3.2, Y + 6, 452, 470, ST_SCREEN, 61); addCyl(1764.2, 454, 0.14, Y, Y + 3.2, ST_POLE, 0); addCyl(1764.2, 468, 0.14, Y, Y + 3.2, ST_POLE, 0);
}

function genHarbour() {
  // the quay's wall, a piece every 24 m as high as the ground behind it
  for (let z = 976; z < 1244; z += 24) { const h = Math.max(gy(958, z), gy(958, Math.min(z + 24, 1240)), 0.4) + 0.03; addBox(940, 956, -6, h, z, Math.min(z + 24, 1244), ST_CONC, 0); addCyl(941, z + 12, 0.28, h, h + 0.55, ST_POLE, 0); }
  // ---- the freighter at the quay: one can walk or drive on board ----
  const Q = 1.53;
  addBox(908, 934, -4, 4.2, 1024, 1196, ST_HULL, 0); addBox(908.05, 933.95, -4, -0.3, 1023.9, 1196.1, ST_RUST, 0);
  addBox(911, 931, -4, 5, 1196, 1204, ST_HULL, 0); addBox(915, 927, -4, 5.6, 1204, 1211, ST_HULL, 0); addBox(918.5, 923.5, -4, 6.2, 1211, 1216, ST_HULL, 0);
  addBox(908, 908.3, 4.2, 5.2, 1024, 1196, ST_WHITE, 0); addBox(933.7, 934, 4.2, 5.2, 1024, 1094, ST_WHITE, 0); addBox(933.7, 934, 4.2, 5.2, 1104, 1196, ST_WHITE, 0);
  addBox(910, 932, 4.2, 15, 1028, 1040, ST_MASON + 2, 71); addBox(907, 935, 15, 18, 1029, 1038, ST_MASON + 2, 72); addBox(909, 933, 18, 18.3, 1028, 1039, ST_WHITE, 0);
  addCyl(921, 1026, 1.7, 4.2, 21, ST_RED, 0); addCyl(921, 1026, 1.75, 18.6, 19.8, ST_POLE, 0); addCyl(921, 1034, 0.12, 18.3, 25, ST_POLE, 0); addSphere(921, 25.2, 1034, 0.3, ST_LAMP, 0);
  liftPair(931, 4.2, 1042, 931, 18.3, 1036);
  for (let j = 0; j < 9; j++) { const z = 1050 + j * 15.6; if (z > 1086 && z < 1112) continue; for (let i = 0; i < 6; i++) { const h = 1 + Math.floor(eR() * 3.4); for (let k = 0; k < h; k++) addBox(912 + i * 3.0, 914.44 + i * 3.0, 4.2 + k * 2.6, 6.79 + k * 2.6, z - 6.05, z + 6.05, CONTS(), 0); } }
  addWedge(934, 940, Q - 1.6, Q, 4.2, 1068, 1094, 6, ST_WARN); addBox(934, 940, 3.4, 4.2, 1094, 1104, ST_WARN, 0);
  addGem(921, 6.2, 1213); addGem(921, 18.3, 1033);
  // ---- two cranes over the quay ----
  for (const z of [1082, 1168]) {
    for (const x of [948, 966]) for (const s of [-1, 1]) addBox(x - 0.6, x + 0.6, gy(x, z), 27, z + s * 8 - 0.6, z + s * 8 + 0.6, ST_CRANE, 0);
    addBox(947, 967, 14, 15.2, z - 8.6, z - 7.4, ST_CRANE, 0); addBox(947, 967, 14, 15.2, z + 7.4, z + 8.6, ST_CRANE, 0);
    addBox(902, 990, 27, 29.4, z - 1.6, z + 1.6, ST_CRANE, 0); addBox(945, 969, 27, 28, z - 9, z + 9, ST_CRANE, 0);
    addBox(952, 957, 24.4, 27, z - 1.6, z + 1.6, ST_WHITE, 0); addBox(920, 924, 29.4, 31, z - 1.4, z + 1.4, ST_CONT, 0);
    addCyl(921, z - 0.7, 0.06, 16, 27, ST_POLE, 0); addCyl(921, z + 0.7, 0.06, 16, 27, ST_POLE, 0); addBox(914.9, 927, 13.4, 15.99, z - 1.22, z + 1.22, ST_CONT4, 0);
  }
  // ---- the yard: containers, sheds, what lies about ----
  for (let j = 0; j < 11; j++) for (let i = 0; i < 4; i++) if (eR() < 0.8 && !(j === 5)) stack(984 + i * 14, 1022 + j * 17 + (i % 2) * 2.7, true, Math.max(0.1, gy(984 + i * 14, 1022 + j * 17) - 0.1), 4);
  shed(1078, 1112, 1032, 1076, 8, gy(1095, 1050) - 0.2); shed(1078, 1112, 1096, 1140, 8, gy(1095, 1110) - 0.1, ST_CONT3); shed(1078, 1112, 1160, 1204, 8, 1.4, ST_CONT);
  for (const z of [1086, 1150]) { crates(1070, z, gy(1070, z), 9); for (let k = 0; k < 6; k++) looseAt(LK_BARREL, 1064 + (k % 3) * 0.8, z + 3 + Math.floor(k / 3) * 0.8, 0, ST_HYDR); }
  for (let k = 0; k < 8; k++) loosen(LK_TYRE, 972 + (k % 2) * 0.8, gy(972, 1210) + Math.floor(k / 2) * 0.245, 1210, 0, ST_TYRE, np);
  for (let k = 0; k < 6; k++) lampAt(975, 1000 + k * 44);
  // ---- the jetty for small boats ----
  addBox(896, 944, 0.55, 0.85, 1232, 1236, ST_PLANK, 0); addWedge(936, 944, 0.4, 0.85, 1.56, 1232, 1236, 4, ST_PLANK);
  for (let x = 898; x < 942; x += 8) for (const z of [1232.3, 1235.7]) addCyl(x, z, 0.17, -7, 1.35, ST_WOOD, 0);
  addCyl(898, 1234, 0.09, 0.85, 4, ST_POLE, 0); addSphere(898, 4.2, 1234, 0.26, ST_LAMP, 0);
  addBox(953, 966, 1.5, 4.6, 1222, 1231, ST_HOUSE, 5); addWedge(952.5, 966.5, 4.6, 4.7, 6.6, 1221.5, 1226.5, 6, ST_RTILE); addWedge(952.5, 966.5, 4.6, 4.7, 6.6, 1226.5, 1231.5, 7, ST_RTILE);
}

function genStunt() {
  const Y = 5, W = ST_WARN;
  const ramp = (x0, x1, z0, z1, h, dir, st = ST_PLANK, y = Y) => addWedge(x0, x1, y, y, y + h, z0, z1, dir, st);
  // the gate
  addCyl(1196, 1176, 0.3, Y - 1, Y + 7, ST_POLE, 0); addCyl(1196, 1192, 0.3, Y - 1, Y + 7, ST_POLE, 0); addBox(1195.8, 1196.2, Y + 5.6, Y + 7.6, 1176, 1192, ST_NEON + 6, 611);
  // the great leap: up, over seven containers, down
  ramp(1210, 1246, 1104, 1113, 7, 4); addBox(1210, 1246, Y, Y + 0.4, 1103.6, 1104, W, 0);
  for (let k = 0; k < 7; k++) addBox(1252 + k * 4, 1254.44 + k * 4, Y, Y + 2.59, 1102.5, 1114.6, CONTS(), 0);
  ramp(1288, 1330, 1101, 1116, 7, 5);
  // smaller ones, both ways, a table to land on, a steep kicker
  ramp(1218, 1232, 1130, 1136, 2.6, 4); ramp(1252, 1270, 1129, 1137, 2.6, 5);
  ramp(1300, 1310, 1132, 1138, 2.4, 4); addBox(1310, 1326, Y, Y + 2.4, 1132, 1138, ST_PLANK, 0); ramp(1326, 1338, 1132, 1138, 2.4, 5);
  ramp(1360, 1367, 1128, 1134, 3.2, 4, W); ramp(1396, 1403, 1128, 1134, 3.2, 5, W);
  ramp(1384, 1390, 1200, 1214, 2.6, 6); ramp(1384, 1390, 1232, 1246, 2.6, 7);
  // walls to ride up: three slopes, each steeper
  for (const [z0, d, s] of [[1096, 7, 1], [1272, 6, -1]]) { const z = (a) => z0 + s * a, b = (a0, a1, lo, hi) => addWedge(1350, 1420, Y, Y + lo, Y + hi, Math.min(z(a0), z(a1)), Math.max(z(a0), z(a1)), d, ST_CONC); b(3, 7, 0, 1.2); b(1, 3, 1.2, 3); b(-0.2, 1, 3, 5.6); }
  // a tower of ramps up to a shard
  addBox(1212, 1222, Y, Y + 3, 1228, 1238, ST_CONT, 0); ramp(1222, 1238, 1229, 1237, 3, 5); addBox(1200, 1208, Y, Y + 6, 1228, 1238, ST_CONT2, 0); addWedge(1208, 1212, Y + 3, Y + 3, Y + 6, 1230, 1236, 5, W); addBox(1196, 1202, Y, Y + 9, 1240, 1250, ST_CONT4, 0); addWedge(1196, 1200, Y + 6, Y + 6, Y + 9, 1236, 1240, 6, W);
  addGem(1199, Y + 9, 1246);
  // skittles: a ball as high as a man, ten pins
  addBox(1256, 1318, Y, Y + 0.02, 1246, 1256, ST_PLANK, 0);
  for (const z of [1245.6, 1256]) addBox(1256, 1318, Y, Y + 0.4, z, z + 0.4, ST_BARR, 0);
  loosen(LK_BOWL, 1264, Y + 1.13, 1251, 0, ST_PAINT + 4, np);
  for (let r = 0; r < 4; r++) for (let k = 0; k <= r; k++) loosen(LK_PIN, 1300 + r * 1.9, Y + 0.02, 1251 + (k - r / 2) * 2.1, 0, ST_IVORY, np);
  // a pyramid of crates to crash through, barrels that blow up, cones, a ball to push, tyres
  for (let r = 0; r < 4; r++) for (let k = 0; k < 4 - r; k++) loosen(LK_CRATE, 1340, Y + r * 1.01, 1160 + (k + r / 2) * 1.06, 0, ST_WOOD, np);
  for (let r = 0; r < 3; r++) for (let k = 0; k < 3 - r; k++) loosen(LK_CRATE, 1356, Y + r * 1.01, 1176 + (k + r / 2) * 1.06, 0, ST_WOOD, np);
  for (let k = 0; k < 7; k++) loosen(LK_BARREL, 1372 + (k % 3) * 0.75, Y, 1160 + Math.floor(k / 3) * 0.75, 0, ST_HYDR, np);
  for (let k = 0; k < 9; k++) loosen(LK_CONE, 1220 + k * 9, Y, 1156 + (k % 2) * 3, 0, ST_CONE, np);
  loosen(LK_BIG, 1290, Y + 1.3, 1200, 0, ST_PAINT, np); loosen(LK_BIG, 1310, Y + 1.3, 1210, 0, ST_PAINT + 1, np); loosen(LK_BIG, 1236, Y + 1.3, 1206, 0, ST_PAINT + 7, np);
  for (let i = 0; i < 5; i++) for (let k = 0; k < 3; k++) loosen(LK_TYRE, 1410, Y + k * 0.245, 1160 + i * 0.7, 0, ST_TYRE, np);
  for (const [x, z] of [[1200, 1130], [1200, 1216], [1300, 1184], [1420, 1184]]) lampAt(x, z);
}

function genTrack() {
  const L = ROADS.find((r) => r.name === 'track').line, n = L.length;
  // the line: a gate of lights over it
  const [ax, az] = L[0], y = gy(ax, az), [bx, bz] = L[1], a = Math.atan2(bz - az, bx - ax);
  for (const s of [-1, 1]) addCyl(ax - Math.sin(a) * s * 8.6, az + Math.cos(a) * s * 8.6, 0.25, y - 1, y + 7, ST_POLE, 0);
  addBox(ax - 0.3, ax + 0.3, y + 5.6, y + 7, az - 8.6, az + 8.6, ST_NEON + 2, 701); addBox(ax - 0.5, ax - 0.3, y + 4.6, y + 5.4, az - 2, az + 2, ST_WARN, 0);
  // the stand and the pits
  for (let k = 0; k < 7; k++) addBox(1290, 1400, 8, 9.6 + k * 0.55, 2147 + k * 1, 2148 + k * 1, k % 2 ? ST_CONC : ST_PAINT + 4, 0);
  addBox(1288, 1402, 16.5, 16.9, 2145, 2155.5, ST_WHITE, 0); for (let k = 0; k < 6; k++) addCyl(1291 + k * 21.6, 2154.6, 0.22, 9, 16.5, ST_POLE, 0);
  addBox(1300, 1410, 9, 13.5, 2174, 2182, ST_STORE, 0); addBox(1300, 1410, 13.5, 14, 2171, 2183, ST_WHITE, 0);
  for (let k = 0; k < 8; k++) addBox(1303 + k * 13.4, 1311 + k * 13.4, 9, 12.4, 2173.9, 2174, ST_ROOF, 0);
  for (let k = 0; k < 5; k++) lampAt(1296 + k * 26, 2169.5);
  // tyres and walls outside the bends, where the road turns most
  let m = 0;
  for (let i = 0; i < n; i += 3) {
    const p = L[(i + n - 3) % n], q = L[i], r = L[(i + 3) % n], c = (q[0] - p[0]) * (r[1] - q[1]) - (q[1] - p[1]) * (r[0] - q[0]), l = Math.hypot(r[0] - p[0], r[1] - p[1]);
    if (Math.abs(c) / (l * l) < 0.07) continue;
    const s = c > 0 ? -1 : 1, nx = -(r[1] - p[1]) / l * s, nz = (r[0] - p[0]) / l * s, x = q[0] + nx * 12.5, z = q[1] + nz * 12.5;
    for (let k = 0; k < 2; k++) looseAt(LK_TYRE, x, z, 0, ST_TYRE, gy(x, z) + k * 0.245);
    if (m++ % 2 === 0) { const X = q[0] + nx * 14, Z = q[1] + nz * 14, h = gy(X, Z); addBox(X - 1.4, X + 1.4, h - 0.6, h + 0.9, Z - 1.4, Z + 1.4, m % 4 === 1 ? ST_BARR : ST_WHITE, 0); }
  }
  genInfo.trackPoints = n;
}

function genFarm() {
  // ---- the farm: a red barn one can drive through, a silo, the house ----
  const X = 1236, Z = 1500, Y = gy(X, Z) - 0.1;
  addBox(X, X + 0.4, Y, Y + 6, Z, Z + 22, ST_RED, 0); addBox(X + 14, X + 14.4, Y, Y + 6, Z, Z + 22, ST_RED, 0);
  for (const z of [Z, Z + 21.6]) { addBox(X + 0.4, X + 4.6, Y, Y + 6, z, z + 0.4, ST_RED, 0); addBox(X + 9.8, X + 14, Y, Y + 6, z, z + 0.4, ST_RED, 0); addBox(X + 4.6, X + 9.8, Y + 4.4, Y + 6, z, z + 0.4, ST_RED, 0); addBox(X + 0.4, X + 14, Y + 5.9, Y + 6.2, z - 0.1, z + 0.5, ST_WHITE, 0); }
  addWedge(X - 0.8, X + 7.2, Y + 6, Y + 6.2, Y + 10.4, Z - 0.8, Z + 22.8, 4, ST_RTILE + 1); addWedge(X + 7.2, X + 15.2, Y + 6, Y + 6.2, Y + 10.4, Z - 0.8, Z + 22.8, 5, ST_RTILE + 1);
  addCyl(X + 20, Z + 5, 2.6, Y - 1, Y + 12, ST_STORE, 0); addSphere(X + 20, Y + 12, Z + 5, 2.6, ST_LIFTW, 0);
  house(X - 16, Z + 1, 0, Y, { yard: false, big: true });
  for (let k = 0; k < 7; k++) looseAt(LK_BALE, 1300 + (k * 37) % 150, 1590 + (k * 53) % 110, (k * 50) % 180, ST_SAND);
  for (let k = 0; k < 4; k++) loosen(LK_BALE, X + 2.5 + (k % 2) * 1.4, Y, Z + 5 + Math.floor(k / 2) * 1.6, 90, ST_SAND, np);
  // fences along the track, cows behind them (a box hidden in each)
  const farm = ROADS.find((r) => r.name === 'farm').line;
  for (let i = 4; i + 1 < farm.length; i++) {
    const [ax, az] = farm[i], [bx, bz] = farm[i + 1], l = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(bz - az, bx - ax) * 180 / Math.PI - 90;
    if (i % 9 > 5) continue;
    for (let t = 1.2; t < l; t += 2.45) { const x = ax + (bx - ax) * t / l - (bz - az) / l * 4.6, z = az + (bz - az) * t / l + (bx - ax) / l * 4.6; if (Math.hypot(x - X - 7, z - Z - 11) < 22) continue; looseAt(LK_FENCE, x, z, yaw, ST_WOOD); }
  }
  for (let k = 0; k < 10; k++) { const x = 1170 + (k * 61) % 120, z = 1600 + (k * 43) % 110, yw = (k * 77) % 360, h = gy(x, z); if (roadGap(x, z) < 6) continue; addInst(MESH_COW, x, h - 0.02, z, yw, 1, ST_IVORY); addBox(x - 0.3, x + 0.3, h, h + 1.2, z - 0.3, z + 0.3, ST_IVORY, 0); }
  // wind turbines (their blades: phys.js turns them)
  for (const [x, z] of TURB) { const h = gy(x, z); addCyl(x, z, 1.5, h - 2, h + 12, ST_WHITE, 0); addCyl(x, z, 1.1, h + 12, h + 34, ST_WHITE, 0); addBox(x - 1.2, x + 3.4, h + 33.6, h + 36, z - 1.1, z + 1.1, ST_WHITE, 0); addCyl(x, z, 3, h - 2, h + 0.4, ST_CONC, 0); }
}
const TURB = [[1230, 1400], [1330, 1390], [1440, 1560], [2096, 1900]];

function genTop() {
  // ---- the mountain's top: planks with a rail, a hut, a mast, a ramp out over the edge ----
  const Y = 118;
  addBox(1780, 1802, Y, Y + 0.25, 1640, 1652, ST_PLANK, 0);
  for (let x = 1780; x <= 1802; x += 5.5) addCyl(x, 1640.2, 0.06, Y, Y + 1.2, ST_WOOD, 0);
  addBox(1780, 1802, Y + 1.1, Y + 1.2, 1640.1, 1640.3, ST_WOOD, 0);
  loosen(LK_BENCH, 1786, Y + 0.25, 1645, -90, ST_WOOD, np); loosen(LK_BENCH, 1795, Y + 0.25, 1645, -90, ST_WOOD, np);
  addBox(1783, 1791, Y, Y + 3.2, 1666, 1673, ST_HOUSE + 3, 8); addWedge(1782.4, 1791.6, Y + 3.2, Y + 3.3, Y + 5.4, 1665.4, 1669.5, 6, ST_RTILE + 2); addWedge(1782.4, 1791.6, Y + 3.2, Y + 3.3, Y + 5.4, 1669.5, 1673.6, 7, ST_RTILE + 2);
  addBox(1787.4, 1788.6, Y, Y + 34, 1676, 1677.2, ST_CRANE, 0); addSphere(1788, Y + 34.4, 1676.6, 0.4, ST_NEON, 0);
  addUse(1792.2, Y, 1667, U_VEND, 0, 0, 0); addBox(1791, 1791.7, Y, Y + 1.9, 1666.4, 1667.4, ST_NEON + 5, 3);
  addWedge(1806, 1822, Y - 2, Y, Y + 3.4, 1650, 1657, 4, ST_WARN);
  addBox(1770, 1780, Y - 1, Y + 0.3, 1660, 1670, ST_HELI, 0); HPX.push(1775); HPY.push(Y + 0.3); HPZ.push(1665);
  addGem(1778, Y, 1642);
  loosen(LK_BIG, 1800, Y + 1.3, 1664, 0, ST_PAINT + 6, np);
}

function genBridge() {
  // ---- the bridge to the island: along z = 1640 from x = 1020 down to x = 692 ----
  const Z = 1640, w = 5.4, A = 1020, B = 692, lo = 2.2, hi = 9.4, R = 88;
  const deck = (x0, x1, y0, y1) => {
    // (x0 < x1; y0 at x0, y1 at x1)
    const up = y1 > y0, a = Math.min(y0, y1), b = Math.max(y0, y1);
    if (a === b) addBox(x0, x1, a - 0.9, a, Z - w, Z + w, ST_DECKX, 0); else addWedge(x0, x1, a - 0.9, a, b, Z - w, Z + w, up ? 4 : 5, ST_DECKX);
    for (const s of [-1, 1]) { const z = Z + s * (w - 0.15); if (a === b) addBox(x0, x1, a, a + 0.9, z - 0.15, z + 0.15, ST_STONE, 0); else addWedge(x0, x1, a - 0.9, a + 0.9, b + 0.9, z - 0.15, z + 0.15, up ? 4 : 5, ST_STONE); }
  };
  const N = 8, h = (k) => lo + (hi - lo) * (0.5 - 0.5 * Math.cos(Math.PI * k / N));
  for (let k = 0; k < N; k++) { deck(B + R * k / N, B + R * (k + 1) / N, h(k), h(k + 1)); deck(A - R * (k + 1) / N, A - R * k / N, h(k + 1), h(k)); }
  for (let x = B + R; x < A - R - 1; x += 38) deck(x, x + 38, hi, hi);
  for (let x = B + 22; x < A - 10; x += 32.5) { const t = Math.min(1, Math.min(x - B, A - x) / R), y = lo + (hi - lo) * (0.5 - 0.5 * Math.cos(Math.PI * t)) - 0.9; for (const s of [-1, 1]) addCyl(x, Z + s * 3.6, 0.8, -8, y, ST_CONC, 0); addBox(x - 0.9, x + 0.9, y - 0.7, y, Z - 5, Z + 5, ST_CONC, 0); }
  // two masts with their stays (planks of steel, stepped)
  for (const x of [806, 906]) for (const s of [-1, 1]) { addBox(x - 0.8, x + 0.8, -8, 34, Z + s * 6.4 - 0.7, Z + s * 6.4 + 0.7, ST_WHITE, 0); addSphere(x, 34.6, Z + s * 6.4, 0.5, ST_NEON, 0); }
  for (const x of [806, 906]) addBox(x - 0.6, x + 0.6, 28, 29.4, Z - 6, Z + 6, ST_WHITE, 0);
  for (let x = B + 40; x < A - 30; x += 41) { const y = Math.min(hi, lo + (hi - lo) * (0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.min(x - B, A - x) / R)))); addCyl(x, Z - 5.3, 0.1, y, y + 6.4, ST_POLE, 0); addSphere(x, y + 6.6, Z - 5.3, 0.36, ST_LAMP, 0); }
}

function genIsles() {
  // ---- the village ----
  for (const [x, z, d] of [[612, 1612, 1], [640, 1612, 1], [590, 1604, 1], [614, 1668, 0], [642, 1668, 0], [588, 1682, 0]]) house(x, z + (d ? 17 : -17) * 0.55, d, gy(x, z) - 0.15, { yard: false });
  // the church: a nave, a tower with a pointed roof of steps
  { const x = 560, z = 1664, Y = gy(x, z) - 0.3; addBox(x - 5, x + 5, Y, Y + 6.4, z, z + 18, ST_HOUSE, 31); addWedge(x - 5.6, x, Y + 6.4, Y + 6.5, Y + 11, z - 0.4, z + 18.6, 4, ST_RTILE + 1); addWedge(x, x + 5.6, Y + 6.4, Y + 6.5, Y + 11, z - 0.4, z + 18.6, 5, ST_RTILE + 1);
    addBox(x - 2.4, x + 2.4, Y, Y + 17, z - 4.8, z, ST_HOUSE, 32); for (let k = 0; k < 5; k++) addBox(x - 2.7 + k * 0.52, x + 2.7 - k * 0.52, Y + 17 + k * 1.5, Y + 18.5 + k * 1.5, z - 5.1 + k * 0.52, z + 0.3 - k * 0.52, ST_RTILE + 1, 0); addBox(x - 0.9, x + 0.9, Y, Y + 2.7, z - 4.86, z - 4.8, ST_WOOD, 0); addSphere(x, Y + 24.6, z - 2.4, 0.3, ST_GOLD, 0); }
  for (const [x, z] of [[600, 1652], [560, 1640], [636, 1634], [672, 1634]]) lampAt(x, z);
  // ---- the lighthouse on the hill, a lift up to its gallery ----
  { const x = 372, z = 1664, Y = gy(x, z) - 0.4; addCyl(x, z, 3.2, Y, Y + 7, ST_WHITE, 0); addCyl(x, z, 2.8, Y + 7, Y + 14, ST_RED, 0); addCyl(x, z, 2.5, Y + 14, Y + 21, ST_WHITE, 0); addCyl(x, z, 4.6, Y + 21, Y + 21.4, ST_STONE, 0);
    addCyl(x, z, 1.5, Y + 21.4, Y + 24.2, ST_GLASS + 4, 3); addSphere(x, Y + 25, z, 1.3, ST_LAMP, 0); addCyl(x, z, 1.7, Y + 26, Y + 26.4, ST_RED, 0);
    for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5; addCyl(x + 4.4 * Math.cos(a), z + 4.4 * Math.sin(a), 0.05, Y + 21.4, Y + 22.5, ST_POLE, 0); }
    liftPair(x - 4.6, gy(x - 4.6, z) + 0.02, z, x - 3, Y + 21.4, z); addGem(x + 3.2, Y + 21.4, z); }
  // palms along the island's beaches and on the small islands; a jetty
  let n = 0;
  for (let k = 0; k < 1500 && n < 54; k++) { const s = eR(), x = s < 0.72 ? 230 + eR() * 460 : s < 0.86 ? 100 + eR() * 110 : 696 + eR() * 140, z = s < 0.72 ? 1396 + eR() * 490 : s < 0.86 ? 1130 + eR() * 110 : 2100 + eR() * 116, h = gy(x, z); if (h < 0.7 || h > 2.2 || roadGap(x, z) < 5) continue; palmAt(x, z, 5 + 1.6 * eR(), n++); }
  addBox(468, 472, 0.75, 1.05, 1372, 1412, ST_PLANK, 0); addWedge(468, 472, 0.4, 0.8, 1.05, 1412, 1420, 7, ST_PLANK); for (let z = 1374; z < 1412; z += 8) for (const x of [468.3, 471.7]) addCyl(x, z, 0.17, -7, 1.5, ST_WOOD, 0);
  // ---- the treasure's island, the watch post's ----
  addGem(152, gy(152, 1186), 1186); addBox(148.4, 149.6, gy(149, 1186), gy(149, 1186) + 0.7, 1185.4, 1186.2, ST_WOOD, 0); addBox(148.4, 149.6, gy(149, 1186) + 0.7, gy(149, 1186) + 0.8, 1185.4, 1186.2, ST_GOLD, 0);
  { const x = 766, z = 2160, Y = gy(x, z); for (const [i, j] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) addBox(x + i - 0.25, x + i + 0.25, Y - 1, Y + 12, z + j - 0.25, z + j + 0.25, ST_CRANE, 0); addBox(x - 4, x + 4, Y + 12, Y + 12.4, z - 4, z + 4, ST_PLANK, 0); addBox(x - 2, x + 2, Y + 12.4, Y + 15, z - 2, z + 2, ST_WOOD, 0); addBox(x - 2.6, x + 2.6, Y + 15, Y + 15.3, z - 2.6, z + 2.6, ST_RTILE + 2, 0); liftPair(x, Y + 0.02, z, x + 3.1, Y + 12.4, z); addGem(x - 3, Y + 12.4, z - 3); }
  // ---- a platform out at sea with a place to land ----
  { const x = 420, z = 2120; for (const [i, j] of [[-16, -16], [16, -16], [-16, 16], [16, 16]]) addCyl(x + i, z + j, 1.7, -8, 15, ST_WARN, 0); addBox(x - 20, x + 20, 14, 15.6, z - 20, z + 20, ST_RUST, 0); addBox(x - 18, x - 6, 15.6, 22, z - 18, z - 4, ST_MASON + 2, 14); addBox(x - 3.5, x + 3.5, 15.6, 46, z + 4, z + 11, ST_CRANE, 0); addBox(x + 6, x + 20, 15.6, 16, z - 20, z - 6, ST_HELI, 0); HPX.push(x + 13); HPY.push(16); HPZ.push(z - 13);
    for (let k = 0; k < 6; k++) loosen(LK_BARREL, x + 10 + (k % 3) * 0.8, 15.6, z + 8 + Math.floor(k / 3) * 0.8, 0, ST_HYDR, np); addCyl(x - 12, z + 12, 3, 15.6, 21, ST_WHITE, 0); addGem(x + 17, 15.6, z + 17); addSphere(x, 46.4, z + 7.5, 0.5, ST_NEON, 0); }
  // buoys on the way in
  for (const [x, z] of [[860, 1000], [830, 1120], [840, 1300], [860, 1460], [600, 1200], [500, 1120], [300, 1100], [930, 1760], [900, 1980]]) { addCyl(x, z, 0.7, -0.6, 0.5, ST_RED, 0); addCyl(x, z, 0.12, 0.5, 2.6, ST_POLE, 0); addSphere(x, 2.7, z, 0.22, ST_NEON, 0); }
}
// signs and lamps along the roads
function genVerges() {
  let n = 0;
  for (const r of ROADS) {
    if (r.kind !== 1 || r.length < 200) continue;
    for (let i = 6; i + 1 < r.line.length; i += r.name === 'ring' ? 14 : 9) {
      const [ax, az] = r.line[i], [bx, bz] = r.line[i + 1], l = Math.hypot(bx - ax, bz - az), s = n % 2 ? 1 : -1, x = ax - (bz - az) / l * s * (r.hw + 2.2), z = az + (bx - ax) / l * s * (r.hw + 2.2);
      if (roadGap(x, z) < 1.4 || inTown(x, z)) continue;
      if (n % 5 === 4) looseAt(LK_SIGN, x, z, Math.atan2(bz - az, bx - ax) * 180 / Math.PI + (s > 0 ? 180 : 0), ST_PAINT + [4, 7, 0][n % 3]); else if (r.name !== 'hill' || n % 2) lampAt(x, z);
      n++;
    }
  }
}
// vehicles that stand ready, in the order of their numbers (cars.js): 2 aeroplanes, 4 boats, 4 jeeps, 4 racing cars
function genRides() {
  const at = (t, x, z, w) => { SVT.push(t); SVX.push(x); SVZ.push(z); SVW.push(w); };
  at(T_PLANE, 1868, 290, 0); at(T_PLANE, 2056, 906, -90);
  at(T_BOAT, 905, 1229.6, 180); at(T_BOAT, 920, 1238.6, 180); at(T_BOAT, 474.4, 1384, -90); at(T_BOAT, 716, 1650, 0);
  at(T_JEEP, 1222, 1536, 90); at(T_JEEP, 1706, 384, 0); at(T_JEEP, 1206, 1170, 0); at(T_JEEP, 1794, 1657, 180);
  for (let k = 0; k < 4; k++) at(T_RACER, 1310 + k * 13.4, 2170.2, 180);
  for (const [x, z] of ROADS.find((r) => r.name === 'track').line) { TKX.push(Math.round(x * 100) / 100); TKZ.push(Math.round(z * 100) / 100); }
  for (const [x, z] of TURB) { TBX.push(x + 3.6); TBY.push(gy(x, z) + 34.8); TBZ.push(z); }
}
function genPlaces() { genRides(); genAirport(); genHarbour(); genStunt(); genTrack(); genFarm(); genTop(); genBridge(); genIsles(); genVerges(); }
