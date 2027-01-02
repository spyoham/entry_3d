// ============================================================
// The tanks as things in the picture. Each is a list of things in OBJ: first a group with all of it, then the hull, the turret, the gun, and each side:
// a group with the wheels, the sprocket, the idler (two groups), the links of the track (close by: each by itself, in twenty-fours and in sixes; far off: the whole track as one thing).
// Every thing and every group has a box in the tank's own space (OBX), so that a ray asks only what it can meet.
// ============================================================
// the slopes of the ground where gUp was asked last
let gsX = 0, gsZ = 0;
function gUp(ax, az) {
  let x = ax / 2, z = az / 2, i = 0, j = 0, u = 0, v = 0, q = 0, a = 0, b = 0, c = 0, p = 0, r = 0, s = 0, d1 = 0, d2 = 0, d3 = 0, n = 0, w = 0, y = 0;
  if (x < 1) x = 1; if (z < 1) z = 1; if (x > 1022) x = 1022; if (z > 1022) z = 1022;
  i = Math.floor(x + 0.5); j = Math.floor(z + 0.5); u = x - i; v = z - j; q = j * 1024 - 1024 + i; gsX = 0; gsZ = 0;
  a = (0.5 - u) * (0.5 - u) / 2; b = 0.75 - u * u; c = (0.5 + u) * (0.5 + u) / 2;
  while (n < 3) {
    d1 = $GPU_H[q]; d2 = $GPU_H[q + 1]; d3 = $GPU_H[q + 2]; r = 0.75 - v * v; s = 0 - 2 * v; if (n == 0) { r = (0.5 - v) * (0.5 - v) / 2; s = v - 0.5; } if (n == 2) { r = (0.5 + v) * (0.5 + v) / 2; s = v + 0.5; }
    w = d1 * a + d2 * b + d3 * c; y += w * r; gsZ += w * s / 2; gsX += (d1 * (u - 0.5) - d2 * 2 * u + d3 * (u + 0.5)) * r / 2; q += 1024; n++;
  }
  // (src/pits.js)
  if (ptN > 0) { q = $GPU_G[Math.floor(z / 8) * 128 + Math.floor(x / 8) + 1]; if (q > 0) { pit(q, ax, az); y = y - ptD; gsX += ptX; gsZ += ptZ; } }
  return y;
}
// of every tank: its kind, where the middle of its turret ring is on the ground, its left, up, forward (9), how its turret is turned (degrees to the left) and its gun raised,
// how far the tracks have run (left, right), each wheel's height over where it is at rest (16 on the left, 16 on the right), its paint, how burnt it is, whether its links are shown one by one
let TFO = [], TFS = [], TFE = [];
let NT = 0, TNK = [], TPX = [], TPY = [], TPZ = [], TRO = [], TTU = [], TGU = [], TRL = [], TRR = [], TWH = [], TSC = [], TBR = [], TLO = [], lodK = 2.4;
// a turret blown off: s since then (0: it sits in its ring), how far from the ring it is (m, as the tank sees it), how it is tumbled (degrees), how fast all of that changes
let THW = [], THX = [], THY = [], THZ = [], THP = [], THQ = [], THU = [], THV = [], tuX = 0, tuY = 0, tuZ = 0;
// of every thing in OBJ: its paint, how high its 0 stands over the ground (50: it turns), how burnt it is
let OBS = [], OBY = [], OBK = [], obN = 0;
// how warm each thing is (as light as a picture of heat shows it), how much warmer behind the place OHZ along it (its engine; below 0: ahead of it, a barrel that has fired); of each tank: its engine, its running gear, its gun (0 .. 1)
let OHT = [], OHE = [], OHZ = [], THE = [], THR = [], THG = [], obH = 0, obE = 0, obZ = 0;
let m1 = 1, m2 = 0, m3 = 0, m4 = 0, m5 = 1, m6 = 0, m7 = 0, m8 = 0, m9 = 1, t1 = 1, t2 = 0, t3 = 0, t4 = 0, t5 = 1, t6 = 0, t7 = 0, t8 = 0, t9 = 1, tX = 0, tY = 0, tZ = 0, qX = 0, qY = 0, qZ = 0, obP = 0, obB = 0;
function tankNew(ak, as) {
  let i = 0;
  NT++; TNK.push(ak * 1); TPX.push(0); TPY.push(0); TPZ.push(0); TTU.push(0); TGU.push(0); TRL.push(0); TRR.push(0); TSC.push(as * 1); TBR.push(0); TLO.push(-1); THE.push(0.6); THR.push(0); THG.push(0); THW.push(0); THX.push(0); THY.push(0); THZ.push(0); THP.push(0); THQ.push(0); THU.push(0); THV.push(0); TFO.push(0); TFS.push(0); TFE.push(0); while (i < 9) { TRO.push(0); i++; } i = 0; while (i < 32) { TWH.push(0); i++; }
}
function tanksClear() { NT = 0; TNK = []; TPX = []; TPY = []; TPZ = []; TRO = []; TTU = []; TGU = []; TRL = []; TRR = []; TWH = []; TSC = []; TBR = []; TLO = []; THW = []; THX = []; THY = []; THZ = []; THP = []; THQ = []; THU = []; THV = []; TFO = []; TFS = []; TFE = []; NOB = 0; NTB = 0; TBA = []; TFA = []; obN = 0; OBX = []; OBJ = []; OBJ0 = []; OBS = []; OBY = []; OBK = []; OHT = []; OHE = []; OHZ = []; THE = []; THR = []; THG = []; tanksRoom(); }
// tank ac at (ax, az), turned by aa (0: towards +z, 90: towards +x), on the ground as it lies there
function tankSet(ac, ax, az, aa) {
  let c = ac * 1, b = c * 9 - 9, y = gUp(ax, az), l = 1 / Math.sqrt(gsX * gsX + gsZ * gsZ + 1), ux = 0 - gsX * l, uy = l, uz = 0 - gsZ * l, fx = sind(aa), fy = 0, fz = cosd(aa), d = fx * ux + fz * uz;
  fx = fx - ux * d; fy = 0 - uy * d; fz = fz - uz * d; l = 1 / Math.sqrt(fx * fx + fy * fy + fz * fz); fx = fx * l; fy = fy * l; fz = fz * l;
  TRO[b + 1] = uy * fz - uz * fy; TRO[b + 2] = uz * fx - ux * fz; TRO[b + 3] = ux * fy - uy * fx; TRO[b + 4] = ux; TRO[b + 5] = uy; TRO[b + 6] = uz; TRO[b + 7] = fx; TRO[b + 8] = fy; TRO[b + 9] = fz; TPX[c] = ax * 1; TPY[c] = y - 0.02; TPZ[c] = az * 1;
}
// a place of the tank's own space -> qX qY qZ
function tkAt(ax, ay, az) { let x = ax * 1, y = ay * 1, z = az * 1; qX = tX + t1 * x + t4 * y + t7 * z; qY = tY + t2 * x + t5 * y + t8 * z; qZ = tZ + t3 * x + t6 * y + t9 * z; }
// the box round every body of the tanks' kinds: its middle, half of its sides (6)
let TKX = [];
function bodyBox() {
  let a = trR * 14 - 14, i = 1, u = 0, v = 0, m = TKX.length;
  while (i < 4) { TKX.push(0); TKX.push(0); u = $GPU_B[a + i]; v = $GPU_B[a + i + 3]; if ($GPU_B[a + i + 6] < u) u = $GPU_B[a + i + 6]; if ($GPU_B[a + i + 9] > v) v = $GPU_B[a + i + 9]; TKX[m + i] = (u + v) / 2; bxH = (v - u) / 2; if (i == 1) bxA = bxH; if (i == 2) bxB = bxH; i++; }
  TKX[m + 4] = bxA; TKX[m + 5] = bxB; TKX[m + 6] = bxH;
}
let bxH = 0, bxA = 0, bxB = 0;
// the boxes round the things, as the tank sees them (6 numbers each: from, to)
let OBX = [];
// one thing more, turned as m1 .. m9, at qX qY qZ (aroot 0: a group of the next ones)
function obPut(aroot, amir, ay) {
  let b = obN * 16;
  while (OBJ.length < b + 16) { OBJ.push(0); OBJ0.push(0); } obN++; while (OBS.length < obN) { OBS.push(0); OBY.push(0); OBK.push(0); OHT.push(0); OHE.push(0); OHZ.push(0); } while (OBX.length < obN * 6) OBX.push(0);
  OBJ[b + 1] = m1; OBJ[b + 2] = m2; OBJ[b + 3] = m3; OBJ[b + 4] = m4; OBJ[b + 5] = m5; OBJ[b + 6] = m6; OBJ[b + 7] = m7; OBJ[b + 8] = m8; OBJ[b + 9] = m9; OBJ[b + 10] = qX; OBJ[b + 11] = qY; OBJ[b + 12] = qZ; OBJ[b + 13] = aroot * 1; OBJ[b + 14] = amir * 1; OBJ[b + 16] = 0;
  OBS[obN] = obP; OBY[obN] = ay * 1; OBK[obN] = obB; OHT[obN] = obH; OHE[obN] = obE; OHZ[obN] = obZ;
}
// the box of the last thing: its middle, half of its sides (and 3 mm)
function obBox(ax, ay, az, ahx, ahy, ahz) {
  let b = obN * 6 - 6; OBX[b + 1] = ax - ahx - 0.003; OBX[b + 2] = ay - ahy - 0.003; OBX[b + 3] = az - ahz - 0.003; OBX[b + 4] = ax + ahx + 0.003; OBX[b + 5] = ay + ahy + 0.003; OBX[b + 6] = az + ahz + 0.003;
}
// the same for a box in the turret's space; ak: the kind's place in TKI
let tuS = 0, tuC = 1;
function tuBox(ak, ax, ay, az, ahx, ahy, ahz) {
  let x = ax * 1, z = az * 1, s = Math.abs(tuS), d = Math.abs(tuC); obBox(TKI[ak + 12] + x * tuC + z * tuS, TKI[ak + 13] + ay, TKI[ak + 14] + z * tuC - x * tuS, ahx * d + ahz * s, ahy * 1, ahx * s + ahz * d);
}
// a group ends with the last thing
function obEnd(ah) { OBJ[ah * 16] = obN - ah; }
// the groups' boxes, out of those of what is in them (from the last thing back to the tank's first)
function obGroups(af) {
  let i = obN, j = 0, e = 0, b = 0, x0 = 0, y0 = 0, z0 = 0, x1 = 0, y1 = 0, z1 = 0, f = af * 1;
  while (i >= f) {
    if (OBJ[i * 16] > 0) {
      e = i + OBJ[i * 16]; j = i + 1; x0 = 99; y0 = 99; z0 = 99; x1 = -99; y1 = -99; z1 = -99;
      while (j <= e) {
        b = j * 6; if (OBX[b - 5] < x0) x0 = OBX[b - 5]; if (OBX[b - 4] < y0) y0 = OBX[b - 4]; if (OBX[b - 3] < z0) z0 = OBX[b - 3]; if (OBX[b - 2] > x1) x1 = OBX[b - 2]; if (OBX[b - 1] > y1) y1 = OBX[b - 1]; if (OBX[b] > z1) z1 = OBX[b];
        j += OBJ[j * 16] + 1;
      }
      b = i * 6; OBX[b - 5] = x0; OBX[b - 4] = y0; OBX[b - 3] = z0; OBX[b - 2] = x1; OBX[b - 1] = y1; OBX[b] = z1;
    }
    i = i - 1;
  }
}
function tkFrame() { m1 = t1; m2 = t2; m3 = t3; m4 = t4; m5 = t5; m6 = t6; m7 = t7; m8 = t8; m9 = t9; }
// (rolled forward by aa degrees)
function tkRoll(aa) { let s = sind(aa), c = cosd(aa); m1 = t1; m2 = t2; m3 = t3; m4 = t4 * c + t7 * s; m5 = t5 * c + t8 * s; m6 = t6 * c + t9 * s; m7 = t7 * c - t4 * s; m8 = t8 * c - t5 * s; m9 = t9 * c - t6 * s; }
// the ball round the tank with the things af .. obN, for the rays (TBA), the farthest from the eye first
let TFA = [];
function tankBall(af, ar) {
  let j = NTB, b = 0, r = ar + Math.sqrt(tuX * tuX + tuY * tuY + tuZ * tuZ), x = tX + t4 * 1.3, y = tY + t5 * 1.3, z = tZ + t6 * 1.3, d = (x - cX) * (x - cX) + (y - cY) * (y - cY) + (z - cZ) * (z - cZ), f = af - 1;
  NTB++; while (TBA.length < NTB * 6) TBA.push(0); while (TFA.length < NTB) TFA.push(0);
  while (j > 0 && TFA[j] < d) { TFA[j + 1] = TFA[j]; b = j * 6; TBA[b + 1] = TBA[b - 5]; TBA[b + 2] = TBA[b - 4]; TBA[b + 3] = TBA[b - 3]; TBA[b + 4] = TBA[b - 2]; TBA[b + 5] = TBA[b - 1]; TBA[b + 6] = TBA[b]; j = j - 1; }
  TFA[j + 1] = d; b = j * 6; TBA[b + 6] = r; TBA[b + 1] = x; TBA[b + 2] = y; TBA[b + 3] = z; TBA[b + 4] = f; TBA[b + 5] = obN;
}
// a turret in the air or on the ground: turned over (pitch, then roll)
function tumble(ac) {
  let s = sind(THP[ac]), d = cosd(THP[ac]), x = m7, y = m8, z = m9; tuX = THX[ac]; tuY = THY[ac]; tuZ = THZ[ac];
  m7 = x * d + m4 * s; m8 = y * d + m5 * s; m9 = z * d + m6 * s; m4 = m4 * d - x * s; m5 = m5 * d - y * s; m6 = m6 * d - z * s;
  s = sind(THQ[ac]); d = cosd(THQ[ac]); x = m1; y = m2; z = m3; m1 = x * d + m4 * s; m2 = y * d + m5 * s; m3 = z * d + m6 * s; m4 = m4 * d - x * s; m5 = m5 * d - y * s; m6 = m6 * d - z * s;
}
// (room for all of them from the beginning: whenever a list of the card's grows, the whole table is laid out anew, and the picture stands still for a moment)
// (ten tanks close by: 1700 things)
const OBM = 1728;
function tanksRoom() {
  while (OBJ.length < OBM * 16) { OBJ.push(0); OBJ0.push(0); } while (OBS.length < OBM) { OBS.push(0); OBY.push(0); OBK.push(0); OHT.push(0); OHE.push(0); OHZ.push(0); } while (OBX.length < OBM * 6) OBX.push(0); while (TBA.length < 114) TBA.push(0); while (TFA.length < 19) TFA.push(0);
}
// ---- the aeroplane and its bombs as they fall (src/field.js): their balls are the last ones, and only the picture knows them (src/main.js: for shells and sights there are the tanks alone)
function planeBody(ab, ar) {
  let h0 = obN + 1, j = ab * 6 - 6, b = NTB * 6;
  tkFrame(); tkAt(0, 0, 0); obPut(0, 1, 50); obPut(TKR[ab], 1, 50); obBox(TKX[j + 1], TKX[j + 2], TKX[j + 3], TKX[j + 4], TKX[j + 5], TKX[j + 6]); obEnd(h0); obGroups(h0);
  NTB++; while (TBA.length < NTB * 6) TBA.push(0); TBA[b + 1] = tX; TBA[b + 2] = tY; TBA[b + 3] = tZ; TBA[b + 4] = h0 - 1; TBA[b + 5] = obN; TBA[b + 6] = ar * 1;
}
function planePlace() {
  let s = sind(avR), d = cosd(avR), i = 0, n = 0, e = 0, y = 0, u = sind(avK), v = cosd(avK);
  obP = avP * 1; obB = 0; obH = 0.3; obE = 0.5; obZ = -2; tX = avX; tY = avY; tZ = avZ; t1 = avW * d - avU * u * s; t2 = v * s; t3 = 0 - avU * d - avW * u * s; t4 = 0 - avW * s - avU * u * d; t5 = v * d; t6 = avU * s - avW * u * d; t7 = avU * v; t8 = u; t9 = avW * v; planeBody(TKR.length - 1, 9);
  while (i < FLT.length && n < 2) {
    i++;
    if (FLK[i] > 50) { n++; e = avF - FLT[i]; if (e < 0) e = 0; y = gUp(FLX[i], FLZ[i]); tX = FLX[i] - avU * avV * FLT[i]; tZ = FLZ[i] - avW * avV * FLT[i]; tY = avY - 1 - (avY - 1 - y) * e * e / (avF * avF); s = atand(9.81 * e / avV); d = cosd(s); s = sind(s); t1 = avW; t2 = 0; t3 = 0 - avU; t4 = avU * s; t5 = d; t6 = avW * s; t7 = avU * d; t8 = 0 - s; t9 = avW * d; planeBody(TKR.length, 1.4); }
  }
}
// where every thing of every tank is (OBJ) and was in the last picture (OBJ0): once a picture, not more
function tanksPlace() {
  let c = 1, i = 1, n = NOB * 16, k = 0, b = 0, r = 0, near = 0, lay = 0, x = 0, y = 0, z = 0, s = 0, d = 0, h0 = 0, h1 = 0, h2 = 0, h3 = 0, side = 0, X = 0, w = 0, run = 0, o = 0, N = 0, p = 0, q = 0, za = 0, ya = 0, zb = 0, yb = 0, l = 0, dz = 0, dy = 0, mi = 1, a1 = 0, a2 = 0, a3 = 0, e = 0, j = 0, f = 0;
  while (i <= n) { OBJ0[i] = OBJ[i]; i++; }
  obN = 0; NTB = 0;
  while (c <= NT) {
    k = TNK[c] * TKN2 - TKN2; b = c * 9 - 9; r = TKI[k + 1]; t1 = TRO[b + 1]; t2 = TRO[b + 2]; t3 = TRO[b + 3]; t4 = TRO[b + 4]; t5 = TRO[b + 5]; t6 = TRO[b + 6]; t7 = TRO[b + 7]; t8 = TRO[b + 8]; t9 = TRO[b + 9]; tX = TPX[c]; tY = TPY[c]; tZ = TPZ[c]; obP = TSC[c]; obB = TBR[c];
    x = tX - cX; y = tY - cY; z = tZ - cZ; near = 0; if (Math.sqrt(x * x + y * y + z * z) * pixA * lodK < TKI[k + 11]) near = 1; if (near != TLO[c]) { TLO[c] = near; lay = 1; }
    // all of it (its frame is how the tank sees the ray); the hull
    obH = 0.11 + 0.04 * THE[c]; obE = 0.5 * THE[c]; obZ = TKS[TNK[c] * SPN - SPN + 45]; if (obB > 0.3) { obH = 0.45; obE = 0.8; }
    tkFrame(); tkAt(0, 0, 0); h0 = obN + 1; TFO[c] = h0; obPut(0, 1, 0); tkAt(0, TKI[k + 6], TKI[k + 7]); obPut(TKR[r], 1, TKI[k + 6]); j = r * 6 - 6; obBox(TKX[j + 1], TKX[j + 2] + TKI[k + 6], TKX[j + 3] + TKI[k + 7], TKX[j + 4], TKX[j + 5], TKX[j + 6]);
    // the turret, the gun
    obE = 0; s = sind(TTU[c]); d = cosd(TTU[c]); tuS = s; tuC = d; m7 = t7 * d + t1 * s; m8 = t8 * d + t2 * s; m9 = t9 * d + t3 * s; m1 = t1 * d - t7 * s; m2 = t2 * d - t8 * s; m3 = t3 * d - t9 * s; tuX = 0; tuY = 0; tuZ = 0; if (THW[c] > 0) tumble(c); tkAt(TKI[k + 12] + tuX, TKI[k + 13] + tuY, TKI[k + 14] + tuZ); obPut(TKR[r + 1], 1, TKI[k + 13]); j += 6; tuBox(k, TKX[j + 1], TKX[j + 2], TKX[j + 3], TKX[j + 4], TKX[j + 5], TKX[j + 6]); if (THW[c] > 0) obBox(TKI[k + 12] + tuX, TKI[k + 13] + tuY, TKI[k + 14] + tuZ, 3, 3, 3);
    x = TKI[k + 15] - TKI[k + 12]; y = TKI[k + 16] - TKI[k + 13]; z = TKI[k + 17] - TKI[k + 14]; qX += m1 * x + m4 * y + m7 * z; qY += m2 * x + m5 * y + m8 * z; qZ += m3 * x + m6 * y + m9 * z;
    s = sind(TGU[c]); d = cosd(TGU[c]); a1 = m7; a2 = m8; a3 = m9; m7 = a1 * d + m4 * s; m8 = a2 * d + m5 * s; m9 = a3 * d + m6 * s; m4 = m4 * d - a1 * s; m5 = m5 * d - a2 * s; m6 = m6 * d - a3 * s; obE = 0 - 0.7 * THG[c]; obZ = TKS[TNK[c] * SPN - SPN + 41]; obPut(TKR[r + 2], 1, TKI[k + 16]); obE = 0; if (obB < 0.3) obH = 0.09 + 0.26 * THR[c];
    j += 6; tuBox(k, x + TKX[j + 1], y + TKX[j + 2] * d + TKX[j + 3] * s, z + TKX[j + 3] * d - TKX[j + 2] * s, TKX[j + 4], TKX[j + 5] * d + TKX[j + 6] * Math.abs(s), TKX[j + 6] * d + TKX[j + 5] * Math.abs(s)); if (THW[c] > 0) obBox(TKI[k + 12] + tuX, TKI[k + 13] + tuY, TKI[k + 14] + tuZ, 7, 7, 7);
    side = 0;
    while (side < 2) {
      mi = 1; run = TRL[c]; if (side == 1) { mi = -1; run = TRR[c]; } X = TKI[k + 2] * mi; N = TKI[k + 9]; o = TKI[k + 8]; h1 = obN + 1; if (side == 1) TFS[c] = h1; obPut(0, 1, 0);
      // the wheels from the front to the rear in two groups, the sprocket and the idler among them
      w = 0; l = TKI[k + 4]; e = Math.floor(l / 2) + 1; f = 0; if (TKI[k + 18] < TKI[k + 20]) f = l + 1;
      while (w < l + 2) {
        if (w == e) obEnd(h2); if (w == 0 || w == e) { h2 = obN + 1; obPut(0, 1, 0); }
        if (w > 0 && w <= l) { i = TKI[k + 5] + w * 3; d = TKI[k + 3]; y = TWL[i - 1] + TWH[c * 32 - 32 + side * 16 + w]; z = TWL[i - 2]; j = r + 3 + TWL[i]; }
        else if (w == f) { d = TKI[k + 22]; y = TKI[k + 19]; z = TKI[k + 18]; j = r + 5; } else { d = TKI[k + 23]; y = TKI[k + 21]; z = TKI[k + 20]; j = r + 6; }
        tkRoll(run / d * 57.29578); tkAt(X, y, z); obPut(TKR[j], mi, 50); j = j * 6 - 6; d = TKX[j + 5]; if (TKX[j + 6] > d) d = TKX[j + 6]; d = d * 1.015; obBox(X + TKX[j + 1] * mi, y, z, TKX[j + 4], d, d); w++;
      }
      obEnd(h2); tkFrame(); j = r + TKI[k + 24] + 1;
      if (near == 0) { tkAt(X, 0, 0); obPut(TKR[j], mi, 0); j = j * 6 - 6; obBox(X + TKX[j + 1] * mi, TKX[j + 2], TKX[j + 3], TKX[j + 4], TKX[j + 5], TKX[j + 6]); }
      else {
        // the links: groups of 24, in them groups of 6
        l = run / TKI[k + 11]; e = Math.floor(l); q = (l - e) * 2; i = 0; w = 0; p = q - Math.floor(q); q = o + Math.floor(q); z = 2 * N;
        za = TWZ[q + 1] + (TWZ[q + 2] - TWZ[q + 1]) * p; ya = TWY[q + 1] + (TWY[q + 2] - TWY[q + 1]) * p;
        while (i < N) {
          if (mod(i, 6) == 0) { if (i > 0) obEnd(h3); if (mod(i, 24) == 0) { if (i > 0) obEnd(h2); h2 = obN + 1; obPut(0, 1, 0); } h3 = obN + 1; obPut(0, 1, 0); }
          x = o + mod(q - o + 2 * i + 2, z) + 1; y = o + mod(q - o + 2 * i + 3, z) + 1; zb = TWZ[x] + (TWZ[y] - TWZ[x]) * p; yb = TWY[x] + (TWY[y] - TWY[x]) * p; dz = zb - za; dy = yb - ya; l = 1 / Math.sqrt(dz * dz + dy * dy); dz = dz * l; dy = dy * l;
          m7 = t7 * dz + t4 * dy; m8 = t8 * dz + t5 * dy; m9 = t9 * dz + t6 * dy; m4 = t7 * dy - t4 * dz; m5 = t8 * dy - t5 * dz; m6 = t9 * dy - t6 * dz; tkAt(X, ya, za); j = r + 7 + (TKI[k + 24] - 7) * mod(i - e, 2); obPut(TKR[j], mi, ya);
          j = j * 6 - 6; a1 = Math.abs(dy); a2 = Math.abs(dz); obBox(X + TKX[j + 1] * mi, ya - TKX[j + 2] * dz + TKX[j + 3] * dy, za + TKX[j + 2] * dy + TKX[j + 3] * dz, TKX[j + 4], TKX[j + 5] * a2 + TKX[j + 6] * a1, TKX[j + 5] * a1 + TKX[j + 6] * a2); za = zb; ya = yb; i++;
        }
        obEnd(h3); obEnd(h2);
      }
      obEnd(h1); side++;
    }
    obEnd(h0); obGroups(h0); tankBall(h0, TKI[k + 28]); TFE[c] = obN; c++;
  }
  if (avS > 0) planePlace();
  // (fewer or more things than in the last picture: nothing is said to have moved)
  if (obN != NOB || lay == 1) { i = 1; n = obN * 16; while (i <= n) { OBJ0[i] = OBJ[i]; i++; } }
  NOB = obN;
}
