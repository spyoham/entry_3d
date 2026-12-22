// The land outside the town: how high it is, the roads on it, the woods. (Plain JavaScript that runs
// when the work is built; the lists count from 1 as in the work.)
//
// A height is worked out for every corner of the grid's cells: from how far inside the coast's line it
// is, from hills of noise, from the mountain; some places are levelled; then every road is laid - its
// own height smoothed along its way until nothing is steeper than a car likes, and the land cut or
// filled to meet it.
const landR = (() => { let s = 77123; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hash2 = (i, j, s) => { let h = (i * 374761393 + j * 668265263 + s * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const noise2 = (x, z, s) => {
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return lerp(lerp(hash2(i, j, s), hash2(i + 1, j, s), a), lerp(hash2(i, j + 1, s), hash2(i + 1, j + 1, s), a), b);
};
const fbm = (x, z, s, n = 4) => { let o = 0, a = 0.5, t = 0; for (let k = 0; k < n; k++) { o += a * noise2(x, z, s + k); t += a; a /= 2; x *= 2.03; z *= 2.03; } return o / t; };

// the coast: the mainland (it reaches in under the town), the island, two small ones
const MAIN = [[1500, 20], [1640, 24], [1800, 30], [1960, 22], [2120, 28], [2226, 58], [2268, 190], [2258, 420], [2272, 700], [2262, 980], [2276, 1230], [2252, 1480], [2272, 1720], [2244, 1960], [2196, 2130], [2070, 2236], [1880, 2262], [1650, 2256], [1420, 2270], [1220, 2244], [1090, 2140], [1040, 1980], [1012, 1810], [1016, 1640], [1040, 1500], [1004, 1380], [986, 1262], [944, 1244], [944, 900], [1500, 900]];
const ISLE = [[292, 1440], [380, 1392], [500, 1402], [600, 1446], [672, 1530], [694, 1640], [668, 1760], [590, 1850], [470, 1892], [352, 1868], [262, 1780], [226, 1660], [240, 1540]];
const ISL2 = [[120, 1150], [176, 1140], [204, 1184], [180, 1232], [124, 1226], [98, 1188]];
const ISL3 = [[700, 2120], [780, 2096], [838, 2140], [820, 2206], [744, 2220], [694, 2176]];
function polyDist(P, x, z) {
  let d = 1e9, inside = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [ax, az] = P[j], [bx, bz] = P[i], ex = bx - ax, ez = bz - az, t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez), 0, 1);
    d = Math.min(d, Math.hypot(x - ax - ex * t, z - az - ez * t));
    if ((bz > z) !== (az > z) && x < (ax - bx) * (z - bz) / (az - bz) + bx) inside = !inside;
  }
  return inside ? d : -d;
}
// how far (x, z) is from the town's level ground (0: on it)
const townDist = (x, z) => Math.min(Math.hypot(Math.max(0, x - TOE), Math.max(0, z - TOS)), x < TOC ? Math.hypot(TOC - x, Math.max(0, z - 960)) : 1e9);
const inTown = (x, z) => x < TOE && z < TOS && (z < 960 || x > TOC);
const coast = (x, z) => {
  const q = (fbm(x / 70, z / 70, 5, 3) - 0.5) * 34;
  const main = polyDist(MAIN, x, z), e = 1 - smooth(60, 0, Math.hypot(Math.max(0, x - 1010), Math.max(0, Math.abs(z - 1100) - 170)));
  return Math.max(main + q * e, polyDist(ISLE, x, z) + q, polyDist(ISL2, x, z) + q * 0.4, polyDist(ISL3, x, z) + q * 0.5);
};
// places that are levelled: x0, x1, z0, z1, how high, how wide the slope down to the land around is
const FLATS = [
  [1650, 2236, 60, 946, 3, 70],            // the airport
  [952, 1120, 976, 1240, 1.5, 26],         // the harbour
  [1190, 1436, 1092, 1276, 5, 46],         // the stunt ground
  [1196, 1552, 1836, 2166, 9, 60],         // the race track
  [560, 654, 1590, 1700, 5, 40],           // the island's village
  [1770, 1822, 1632, 1676, 118, 40],       // the mountain's top
];
function landBase(x, z) {
  if (inTown(x, z)) return 0;
  const d = coast(x, z);
  if (d <= 0) return Math.max(-7.6, d * 0.075 - 0.12);
  let h = 1.9 * smooth(0, 42, d) + 2.8 * smooth(42, 220, d) + 0.14;
  h += 13 * smooth(50, 300, d) * smooth(0.42, 0.8, fbm(x / 240, z / 240, 11));
  if (x < 720 && z > 1300 && z < 1950) {
    // the island: a hill in its west
    const r = Math.hypot((x - 372) / 1.1, z - 1650);
    h += 44 * Math.exp(-r * r / 9800) * (0.8 + 0.4 * fbm(x / 40, z / 40, 21));
  } else if (x > 1300 && z > 1000) {
    // the mountain: a peak, a ridge to the south-east, a shoulder in the west
    const ridge = 1 - Math.abs(fbm(x / 130, z / 130, 31) * 2 - 1);
    const g = (cx, cz, a, sx, sz) => { const u = (x - cx) / sx, v = (z - cz) / sz; return a * Math.exp(-(u * u + v * v)); };
    const m = g(1796, 1654, 100, 170, 165) + g(1990, 1800, 58, 130, 150) + g(1640, 1560, 26, 110, 120);
    h += m * (0.68 + 0.5 * ridge) * smooth(20, 170, d);
  }
  if (x > 1452 && x < 1580 && z > 1080 && z < 1290) {
    // the bumps to jump over with a motorbike
    const w = smooth(1452, 1470, x) * smooth(1580, 1560, x) * smooth(1080, 1100, z) * smooth(1290, 1270, z);
    h = lerp(h, 5.5 + 1.5 * Math.sin(x / 5.2) * Math.sin(z / 6.4 + 1), w);
  }
  for (const [x0, x1, z0, z1, y, w] of FLATS) {
    const e = Math.hypot(Math.max(0, x0 - x, x - x1), Math.max(0, z0 - z, z - z1));
    h = lerp(y, h, smooth(0, w, e));
  }
  // down to the town's level beside it
  h = lerp(0, h, smooth(0, 120, townDist(x, z)));
  return Math.max(h, 0.07);
}

const LH = [];               // the heights while they are being made, j * GV + i
const lhAt = (x, z) => {
  const u = clamp(x / CS, 0, GV - 1.001), v = clamp(z / CS, 0, GV - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * GV + i;
  return a >= b ? LH[k] + (LH[k + 1] - LH[k]) * a + (LH[k + GV + 1] - LH[k + 1]) * b : LH[k] + (LH[k + GV + 1] - LH[k + GV]) * a + (LH[k + GV] - LH[k]) * b;
};
// a smooth line through the points, a point every `step` metres
function spline(P, step, closed = false) {
  const n = P.length, out = [], at = (i) => (closed ? P[(i + n) % n] : P[clamp(i, 0, n - 1)]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], m = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let k = 0; k < m; k++) {
      const t = k / m, f = (p, q, r, s) => 0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t * t * t);
      out.push([f(a[0], b[0], c[0], d[0]), f(a[1], b[1], c[1], d[1])]);
    }
  }
  if (!closed) out.push([...P[n - 1]]);
  return out;
}
const ROADS = [];
// a road: its points, half its width, its kind (RSK), how steep it may be; y: a height it keeps all along
function layRoad(name, pts, hw, kind, { grade = 0.09, closed = false, y = null, flat = false, straight = false, y0 = null, y1 = null } = {}) {
  const line = straight ? pts.map((p) => [...p]) : spline(pts, 9, closed), n = line.length;
  let fine = line;
  if (straight) { fine = []; for (let i = 0; i + 1 < n; i++) { const [a, b] = [line[i], line[i + 1]], m = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 9)); for (let k = 0; k < m; k++) fine.push([lerp(a[0], b[0], k / m), lerp(a[1], b[1], k / m)]); } fine.push([...line[n - 1]]); }
  const m = fine.length;
  if (!flat) {
    let H = fine.map(([x, z]) => (y ?? Math.max(1.1, lhAt(x, z))));
    if (inTown(...fine[0]) || townDist(...fine[0]) < 10) H[0] = 0;
    if (y0 !== null) H[0] = y0;
    if (y1 !== null) H[m - 1] = y1;
    const e0 = H[0], e1 = H[m - 1];
    for (let r = 0; r < 60; r++) {
      const G = H.slice();
      for (let i = 0; i < m; i++) { const a = closed ? H[(i + m - 1) % m] : H[Math.max(0, i - 1)], b = closed ? H[(i + 1) % m] : H[Math.min(m - 1, i + 1)]; G[i] = (a + 2 * H[i] + b) / 4; }
      H = G; if (!closed) { H[0] = e0; H[m - 1] = e1; }
    }
    for (let r = 0; r < 400; r++) for (let i = 0; i < (closed ? m : m - 1); i++) {
      const j = (i + 1) % m, g = grade * Math.hypot(fine[j][0] - fine[i][0], fine[j][1] - fine[i][1]), d = H[j] - H[i];
      if (Math.abs(d) <= g) continue;
      const c = (Math.abs(d) - g) / 2 * Math.sign(d), fi = !closed && i === 0, fj = !closed && j === m - 1;
      if (!fi) H[i] += c * (fj ? 2 : 1);
      if (!fj) H[j] -= c * (fi ? 2 : 1);
    }
    // the land meets it
    const near = new Map(), R = hw + 34;
    for (let i = 0; i + (closed ? 0 : 1) < m; i++) {
      const a = fine[i], b = fine[(i + 1) % m], ha = H[i], hb = H[(i + 1) % m], ex = b[0] - a[0], ez = b[1] - a[1], l2 = ex * ex + ez * ez || 1;
      for (let gz = Math.max(0, Math.floor((Math.min(a[1], b[1]) - R) / CS)); gz <= Math.min(GV - 1, Math.ceil((Math.max(a[1], b[1]) + R) / CS)); gz++)
        for (let gx = Math.max(0, Math.floor((Math.min(a[0], b[0]) - R) / CS)); gx <= Math.min(GV - 1, Math.ceil((Math.max(a[0], b[0]) + R) / CS)); gx++) {
          const x = gx * CS, z = gz * CS, t = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / l2, 0, 1), d = Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t), k = gz * GV + gx;
          if (d < R && (!near.has(k) || near.get(k)[0] > d)) near.set(k, [d, lerp(ha, hb, t)]);
        }
    }
    for (const [k, [d, h]] of near) {
      const x = (k % GV) * CS, z = Math.floor(k / GV) * CS;
      if (inTown(x, z) || townDist(x, z) === 0 || (LH[k] < -0.5 && d > hw + 8)) continue;
      LH[k] = Math.max(0.07, lerp(h, LH[k], smooth(hw + 8, R, d)));
    }
  }
  // its segments (longer where it runs straight)
  let l = 0, i = 0;
  const seg = closed ? [...fine, fine[0]] : fine;
  if (straight) for (let q = 0; q + 1 < line.length; q++) { addRoad(line[q], line[q + 1], hw, kind, l); l += Math.hypot(line[q + 1][0] - line[q][0], line[q + 1][1] - line[q][1]); }
  else while (i < seg.length - 1) {
    let j = i + 1;
    while (j + 1 < seg.length && Math.hypot(seg[j + 1][0] - seg[i][0], seg[j + 1][1] - seg[i][1]) < 90) {
      const ex = seg[j + 1][0] - seg[i][0], ez = seg[j + 1][1] - seg[i][1], q = Math.hypot(ex, ez);
      if (seg.slice(i + 1, j + 1).some(([x, z]) => Math.abs((x - seg[i][0]) * ez - (z - seg[i][1]) * ex) / q > 0.14)) break;
      j++;
    }
    addRoad(seg[i], seg[j], hw, kind, l);
    l += Math.hypot(seg[j][0] - seg[i][0], seg[j][1] - seg[i][1]);
    i = j;
  }
  ROADS.push({ name, line: fine, hw, kind, length: l, closed });
  return fine;
}
function addRoad(a, b, hw, kind, l) {
  RSX.push(a[0]); RSZ.push(a[1]); RTX.push(b[0]); RTZ.push(b[1]); RSW.push(hw); RSK.push(kind); RSL.push(l); nRs++;
}
// how far the nearest road's edge is (below 0: on it)
const roadGap = (x, z) => {
  let o = 1e9;
  for (let s = 1; s <= nRs; s++) {
    const ex = RTX[s] - RSX[s], ez = RTZ[s] - RSZ[s], t = clamp(((x - RSX[s]) * ex + (z - RSZ[s]) * ez) / (ex * ex + ez * ez), 0, 1);
    o = Math.min(o, Math.hypot(x - RSX[s] - ex * t, z - RSZ[s] - ez * t) - RSW[s]);
  }
  return o;
};

const RING = [[1548, 864], [1620, 905], [1662, 966], [1760, 1004], [1920, 1006], [2080, 1012], [2190, 1062], [2226, 1180], [2210, 1340], [2182, 1500], [2206, 1680], [2196, 1880], [2130, 2060], [1990, 2170], [1800, 2206], [1600, 2210], [1400, 2216], [1230, 2192], [1132, 2090], [1090, 1940], [1068, 1790], [1072, 1640], [1100, 1500], [1078, 1390], [1100, 1290], [1140, 1190], [1152, 1080], [1152, 970]];
const HILL = [[1760, 1004], [1700, 1090], [1600, 1150], [1562, 1250], [1590, 1350], [1700, 1390], [1830, 1372], [1950, 1410], [1990, 1510], [1920, 1580], [1820, 1540], [1730, 1540], [1690, 1620], [1730, 1700], [1800, 1690], [1812, 1656]];
const HILL2 = [[1990, 1510], [2060, 1590], [2070, 1690], [2130, 1730], [2202, 1720]];
const TRACK = [[1240, 2130], [1330, 2136], [1440, 2132], [1510, 2100], [1524, 2030], [1470, 1990], [1440, 1940], [1490, 1890], [1470, 1850], [1390, 1856], [1350, 1920], [1290, 1960], [1240, 1920], [1214, 1964], [1212, 2060]];

function genLand() {
  for (let j = 0; j < GV; j++) for (let i = 0; i < GV; i++) LH.push(landBase(i * CS, j * CS));
  // the airport, all on one level
  layRoad('runway', [[2080, 74], [2080, 930]], 18, 3, { straight: true, flat: true });
  layRoad('taxi', [[1990, 120], [1990, 884]], 8, 4, { straight: true, flat: true });
  for (const z of [120, 502, 884]) layRoad('taxi', [[1982, z], [2064, z]], 8, 4, { straight: true, flat: true });
  for (const z of [430, 574]) layRoad('taxi', [[1940, z], [1984, z]], 8, 4, { straight: true, flat: true });
  layRoad('apron', [[1900, 170], [1900, 640]], 46, 5, { straight: true, flat: true });
  // roads
  layRoad('ring', RING, 5, 1, { y1: 0 });
  layRoad('airport', [[1548, 480], [1640, 480], [1770, 480]], 5, 1, { y1: 3 });
  layRoad('terminal', [[1780, 330], [1780, 640]], 5, 1, { straight: true, y: 3 });
  layRoad('airport2', [[1780, 640], [1772, 760], [1720, 880], [1700, 980]], 5, 1, { y0: 3 });
  layRoad('parking', [[1700, 380], [1700, 450]], 30, 5, { straight: true, y: 3 });
  layRoad('east', [[1548, 192], [1640, 200], [1740, 240], [1780, 330]], 5, 1, { y1: 3 });
  layRoad('hill', HILL, 4.4, 1, { grade: 0.12, y1: 118 });
  layRoad('hill2', HILL2, 4.4, 1, { grade: 0.12 });
  layRoad('harbour', [[1056, 970], [1056, 1010]], 5, 1, { straight: true, y: 0.8 });
  layRoad('quay', [[1012, 990], [1012, 1236]], 58, 5, { straight: true, flat: true });
  layRoad('harbour2', [[1056, 1230], [1066, 1262], [1100, 1290]], 5, 1, { y0: 1.5 });
  layRoad('track', TRACK, 7, 6, { closed: true, grade: 0.06 });
  layRoad('paddock', [[1290, 2168], [1420, 2168]], 14, 5, { straight: true, y: 9 });
  layRoad('pit', [[1290, 2182], [1284, 2212]], 5, 1, { y0: 9 });
  layRoad('stunt', [[1140, 1190], [1200, 1184], [1240, 1184]], 4, 2, {});
  layRoad('stunt2', [[1430, 1184], [1500, 1200], [1562, 1250]], 3.4, 2, { grade: 0.12 });
  layRoad('farm', [[1088, 1440], [1200, 1470], [1300, 1530], [1330, 1640], [1260, 1740], [1140, 1760], [1068, 1790]], 3.2, 2, { grade: 0.12 });
  layRoad('farm2', [[1300, 1530], [1400, 1480], [1500, 1420], [1590, 1350]], 3.2, 2, { grade: 0.13 });
  layRoad('farm3', [[1330, 1640], [1430, 1700], [1470, 1780], [1440, 1850]], 3.2, 2, { grade: 0.12 });
  layRoad('bridge', [[1072, 1640], [1020, 1640]], 5, 1, { straight: true, y1: 2.2 });
  layRoad('isle', [[692, 1640], [600, 1640]], 5, 1, { straight: true, y0: 2.2, y1: 5 });
  layRoad('isle2', [[600, 1640], [560, 1560], [470, 1480], [350, 1480], [276, 1580], [268, 1690], [330, 1800], [450, 1836], [560, 1780], [600, 1690], [600, 1640]], 3.2, 2, { grade: 0.12, y0: 5, y1: 5 });
  layRoad('light', [[276, 1580], [310, 1640], [372, 1650]], 2.6, 2, { grade: 0.2 });
  layRoad('dune', [[2202, 1720], [2140, 1640], [2100, 1500], [2130, 1360], [2214, 1300]], 3, 2, { grade: 0.14 });

  // what covers the cells
  for (let j = 0; j < GW; j++) for (let i = 0; i < GW; i++) {
    const x = i * CS + 4, z = j * CS + 4;
    let k = 0;
    if (x > 1656 && x < 2230 && z > 66 && z < 940) k = 4;
    else if (x > 952 && x < 1124 && z > 976 && z < 1244) k = 2;
    else if (x > 1196 && x < 1560 && z > 1090 && z < 1280) k = x > 1450 ? 3 : 6;
    else if (x > 1112 && x < 1520 && z > 1430 && z < 1800 && fbm(x / 60, z / 60, 61, 2) > 0.36) k = 1;
    else if (x > 1190 && x < 1556 && z > 1830 && z < 2170) k = 4;
    else if (x > 2090 && x < 2250 && z > 1240 && z < 1700 && lhAt(x, z) < 14) k = 3;
    else if (x > 1770 && x < 1822 && z > 1632 && z < 1680) k = 6;
    else if (coast(x, z) > 55 && lhAt(x, z) < 2.2) k = 7;
    else if (fbm(x / 90, z / 90, 71, 3) > 0.54 && lhAt(x, z) > 4 && lhAt(x, z) < 86) k = 5;
    GKD.push(k);
  }
}

// the woods, once everything else stands: not on a road, not where something has been built
function genWoods() {
  const busy = new Set(), key = (x, z) => Math.floor(z / 4) * 1000 + Math.floor(x / 4);
  for (let p = 1; p <= np; p++) {
    const b = PT[p] === 1 || PT[p] >= 4 && PT[p] < 8 ? [PA[p], PB[p], PE[p], PF[p]] : PT[p] === 2 ? [PA[p] - PD[p], PA[p] + PD[p], PC[p] - PD[p], PC[p] + PD[p]] : PT[p] === 3 ? [PA[p] - PC[p], PA[p] + PC[p], PB[p] - PC[p], PB[p] + PC[p]] : null;
    if (!b || (b[0] < TOE && b[2] < 960)) continue;
    for (let z = b[2] - 4; z <= b[3] + 4; z += 4) for (let x = b[0] - 4; x <= b[1] + 4; x += 4) busy.add(key(x, z));
  }
  let n = 0;
  const put = (x, z, s, k) => { TRX.push(Math.round(x * 10) / 10); TRZ.push(Math.round(z * 10) / 10); TRS.push(Math.round(s * 100) / 100); TRK.push(k); n++; };
  for (let j = 0; j < 164; j++) for (let i = 0; i < 164; i++) {
    const x = (i + landR()) * 14, z = (j + landR()) * 14, r = landR(), r2 = landR();
    if (inTown(x, z) || x < 8 || z < 8 || x > 2296 || z > 2296) continue;
    const h = lhAt(x, z);
    if (h < 1.7) continue;
    const c = GKD[Math.floor(z / CS) * GW + Math.floor(x / CS) + 1];
    const steep = Math.hypot(lhAt(x + 6, z) - lhAt(x - 6, z), lhAt(x, z + 6) - lhAt(x, z - 6)) / 12;
    if (steep > 0.75 || (c > 0 && c < 5) || c === 6 || busy.has(key(x, z))) continue;
    if (r > (c === 5 ? 0.62 : 0.05)) continue;
    if (roadGap(x, z) < 4 || (x > 2030 && x < 2130 && z < 1040)) continue;
    put(x, z, 0.5 + 0.9 * r2, h > 22 || fbm(x / 120, z / 120, 91, 2) > 0.52 ? 2 : 1);
  }
  // rocks up the slopes and along the shore
  let m = 0;
  for (let k = 0; k < 9000 && m < 240; k++) {
    const x = landR() * 2290 + 6, z = landR() * 2290 + 6;
    if (inTown(x, z) || busy.has(key(x, z))) continue;
    const h = lhAt(x, z), steep = Math.hypot(lhAt(x + 6, z) - lhAt(x - 6, z), lhAt(x, z + 6) - lhAt(x, z - 6)) / 12;
    if (!((h > -0.7 && h < 0.5) || steep > 0.45) || roadGap(x, z) < 5) continue;
    const r = 0.5 + 1.6 * landR() ** 2;
    addSphere(x, h + r * 0.1, z, r, ST_ROCK, m + 1);
    m++;
  }
  Object.assign(genInfo, { trees: n, rocks: m, roads: nRs, roadKm: Math.round(ROADS.filter((r) => r.kind !== 5).reduce((a, r) => a + r.length, 0) / 100) / 10 });
}
function landDone() {
  for (const h of LH) HTV.push(clamp(Math.round((h + 8) * 32), 0, 4095));
}
