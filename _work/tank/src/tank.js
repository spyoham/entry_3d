// ============================================================
// Tanks out of their parts (bake/parts.mjs says what there is). Every part becomes a grid: rings of points in its own frame, how worn each ring is.
// Then every copy of it is put where it stands, each face gets its direction (soft where the faces on both sides of an edge differ by less than 40 degrees)
// and becomes two triangles; at last the tree of boxes over the body is made (../circuit/src/world.js: trBegin, trStep).
// ============================================================
let GX = [], GY = [], GZ = [], GW = [], HX = [], HY = [], HZ = [], FX = [], FY = [], FZ = [], NQ = [0, 0, 0, 0], gN = 0, gM = 0;
// the outline or the points a part is told by; which way each corner goes in; a casting's points
let PU = [], PV = [], PX = [], PY = [], CPT = [];
// the numbers of the part: 1 .. 3 place, 4 .. 6 angles (quarter degrees), 7 .. 9 the step between copies, 11 .. the last numbers of each kind (6 each); kind, material, flags
let TP = [], tkK = 0, tkM = 0, tkF = 0;
// the first box of every body
let TKR = [];

// (the ways of the tracks of the era's tanks, one after the other: two points for every link, m; in the text each is told from where the two before it lead to, mm)
let TWZ = [], TWY = [];
function ldWay(an, ac) {
  let n = an * 1, c = ac * 1, i = 0, v = 0, d = 0;
  while (i < n) { d += rdS(c); v += d; if (i == 0) d = 0; TWZ.push(v / 1000); i++; } i = 0; v = 0; d = 0;
  while (i < n) { d += rdS(c + 48); v += d; if (i == 0) d = 0; TWY.push(v / 1000); i++; } ldNext();
}
// ---- a tank: its bodies, one after the other (ldK: which one), how many parts each has stands before it in the text; the last body is the plain track
let ldK = 0, ldO = 0;
function ldMesh(ab) {
  let b = ab * 1, c = JB[b + 8], k = 0;
  if (ldS == 0) { ldK = 0; ldS = 5; }
  else if (ldS == 5) { WT = []; WA = []; WB = []; TP = []; k = 0; while (k < 50) { TP.push(0); k++; } tkK = 0; tkM = 0; tkF = 0; ldR = 0; ldK++; if (ldK > JB[b + 2]) ldS = 4; else { ldO = rdN(JB[b + 7]); ldS = 1; } }
  else if (ldS == 1) { while (k < 8 && ldR < ldO) { tkPart(c); ldR++; k++; } if (ldR >= ldO) ldS = 2; }
  else if (ldS == 2) { trBegin($GPU_T.length / 10, $GPU_B.length / 14, 0); ldS = 3; }
  else if (ldS == 3) { trStep(); if (trS == 3) { TKR.push(trR); bodyBox(); if (ldK > JB[b + 2]) ldNext(); else ldS = 5; } }
  else if (JB[b + 3] == 0) ldNext(); else { tkPlain(JB[b + 3]); }
}
// ---- one part
function tkPart(ac) {
  let c = ac * 1, i = 1, k = 0, f = 0, g = 0, n = 0, m = 0, u = 0, v = 0, w = 0, cop = 1, how = 0, tap = 0, a = 0, b = 0;
  k = rdN(c + 48 * tkK); tkK = k; tkM += rdS(c + 288); f = rdN(c + 336 + 48 * mod(tkF, 2)); tkF = f;
  while (i <= 3) { TP[i] += rdS(c + 384 + 48 * i); i++; }
  if (k != 3 && k != 4) { i = 1; while (i <= 3) { TP[3 + i] += rdS(c + 528 + 48 * i); i++; } }
  tap = rdN(c + 720); cop = rdN(c + 768) + 1; if (cop > 1) { how = rdN(c + 816); i = 1; while (i <= 3) { TP[6 + i] = rdS(c + 816 + 48 * (i + 3 * how)); i++; } }
  tkA = 0; if (k == 4) { i = 1; while (i < 5) { TAR[i] = rdN(c + 3024 + 48 * i); i++; } } else tkA = rdN(c + 3024);
  g = c + 1296 + 288 * k; m = 11 + 6 * k; PU = []; PV = []; PX = []; PY = []; GX = []; GY = []; GZ = []; GW = [];
  if (k == 0) {
    i = 0; while (i < 3) { TP[m + i] += rdS(g + 48 * i); i++; } u = TP[m]; v = TP[m + 1];
    PU.push(0 - u); PV.push(0 - v); PU.push(u); PV.push(0 - v); PU.push(u); PV.push(v); PU.push(0 - u); PV.push(v); tkPrism(TP[m + 2], tap, f);
  } else if (k == 1) {
    TP[m] += rdS(g); n = rdN(g + 48); i = 0; while (i < n) { u += rdS(g + 96); v += rdS(g + 144); PU.push(u); PV.push(v); i++; } tkPrism(TP[m], tap, f);
  } else if (k == 2) {
    TP[m] += rdS(g); n = rdN(g + 48); i = 0; while (i < n) { u += rdS(g + 96); a = 144; if (i > 0) a = 192; v += rdS(g + a); PU.push(u); PV.push(v); i++; } tkTurned(TP[m], f);
  } else if (k == 3) {
    TP[m] += rdS(g); if (tkA == 0 && TSO[tkM] > 0) tkA = TP[m] / 3; a = rdN(g + 48); n = rdN(g + 96); PU.push(0); PV.push(0); PX.push(0); i = 1;
    while (i < n) { u += rdS(g + 144); v += rdS(g + 192); w += rdS(g + 240); PU.push(u); PV.push(v); PX.push(w); i++; } tkTube(TP[m], a);
  } else if (k == 4) {
    n = rdN(g); m = rdN(g); a = rdN(g); b = rdN(g); CPT = []; i = 0; n = n * m * 3;
    while (i < n) { u = 0; if (i >= 3 * m) u = CPT[i - 3 * m + 1]; else if (i >= 3) u = CPT[i - 2]; CPT.push(u + rdS(g + 48 + 48 * mod(i, 3))); i++; } tkCast(n / m / 3, m, a, b, f);
  } else {
    i = 0; while (i < 6) { TP[m + i] = rdN(g + 48 * i); i++; } tkRing(TP[m], TP[m + 1], TP[m + 2], TP[m + 3], TP[m + 4], TP[m + 5], f);
  }
  // (not said: as thick as it is; a turned thing: 1 cm. What it is of: src/tank.js TSO. What is told of a dark, black or white part or of cloth counts as it is told: the ring under a turret, the band of a cupola)
  if (tkA == 0 && TSO[tkM] > 0) { if (k == 0) tkA = TP[m + 2]; if (k == 1) tkA = TP[m]; if (k == 2) tkA = 10; if (k == 5) tkA = TP[m + 5]; }
  if (TSO[tkM] > 0) tkA = tkA * TSO[tkM]; tkEmit(tkM, f, cop, how); tkA = 0;
}
// how thick the part is, mm of steel (a casting: ahead, to the sides, behind, above and below); what steel each of the tanks' materials is worth
let tkA = 0, TAR = [0, 0, 0, 0], TSO = [1, 1, 1, 1, 1, 0.1, 0.05, 1, 0.2, 0.2, 0, 0, 0, 0, 0.2, 0.2];
// a ring of the grid: the outline, in by ad, at height aw
function gRing(ad, aw, awear) { let i = 1, d = ad * 1, w = aw * 1; while (i <= PU.length) { GX.push(PU[i] + PX[i] * d); GY.push(PV[i] + PY[i] * d); GZ.push(w); i++; } GW.push(awear * 1); gN++; }
// all its points in one: the middle (the ring before it stands in by ad)
function gMid(aw, ad) {
  let i = 1, j = 0, n = PU.length, u = 0, v = 0, a = 0, b = 0, c = 0; while (i <= n) { u += PU[i] / n; v += PV[i] / n; i++; }
  // (does an edge look away from there?)
  i = 1; while (i <= n) { j = i + 1; if (j > n) j = 1; a = PU[j] - PU[i]; b = PV[j] - PV[i]; if (((PU[i] - u) * b - (PV[i] - v) * a) * gS < 0 - 0.6 * Math.sqrt(a * a + b * b)) c = 1; i++; }
  if (c == 1) gEars(aw, ad); else { i = 1; while (i <= n) { GX.push(u); GY.push(v); GZ.push(aw * 1); i++; } GW.push(0); gN++; }
}
// a circle round the axis
function gCirc(aw, ar, awear) { let i = 0, a = 360 / gM, w = aw * 1, r = ar * 1; while (i < gM) { GX.push(r * cosd((i + 0.5) * a)); GY.push(r * sind((i + 0.5) * a)); GZ.push(w); i++; } GW.push(awear * 1); gN++; }
// ---- which way each corner of the outline goes in, for all edges to go in by 1 -> PX PY; twice the outline's area / its length
let gQ = 0;
function gInset() {
  let n = PU.length, i = 1, j = 0, h = 0, A = 0, P = 0, s = 1, a = 0, b = 0, l = 0, x1 = 0, y1 = 0, x2 = 0, y2 = 0, d = 0;
  while (i <= n) { j = i + 1; if (j > n) j = 1; A += PU[i] * PV[j] - PU[j] * PV[i]; a = PU[j] - PU[i]; b = PV[j] - PV[i]; P += Math.sqrt(a * a + b * b); i++; }
  if (A < 0) s = -1; gS = s; gQ = A * s / P; i = 1;
  while (i <= n) {
    j = i + 1; if (j > n) j = 1; h = i - 1; if (h < 1) h = n;
    a = PU[i] - PU[h]; b = PV[i] - PV[h]; l = s / (Math.sqrt(a * a + b * b) + 0.001); x1 = 0 - b * l; y1 = a * l; a = PU[j] - PU[i]; b = PV[j] - PV[i]; l = s / (Math.sqrt(a * a + b * b) + 0.001); x2 = 0 - b * l; y2 = a * l;
    d = 1 + x1 * x2 + y1 * y2; if (d < 0.25) d = 0.25; PX.push((x1 + x2) / d); PY.push((y1 + y2) / d); i++;
  }
}
// ---- a plate, a box: its edge is cut off a little, and worn; ah high, at narrower by at above
function tkPrism(ah, at, af) {
  let h = ah * 1, t = at * 1, f = af * 1, b = 0, e = 0, w = 15, foot = mod(idiv(f, 2), 2), flat = mod(idiv(f, 4), 2);
  gN = 0; gM = PU.length; gInset(); if (f >= 8) w = 0;
  if (flat == 1) { gRing(0, h, 0); gMid(h, 0); }
  else {
    b = gQ * 0.08; if (b > 6) b = 6; if (b > h * 0.4) b = h * 0.4; if (b < 1) b = 0; e = gQ * 0.3; if (e > 40) e = 40;
    if (foot == 1) gMid(0, 0);
    gRing(0, 0, 0); if (h > 90 && w > 0) gRing(t * (h - 45) / h, h - 45, 0); gRing(t * (h - b) / h, h - b, w); if (b > 0) gRing(t + b, h, w); b += t; if (gQ > 30 && w > 0 && t < gQ * 0.2) { b += e; gRing(b, h, 0); } gMid(h, b);
  }
}
// ---- a turned thing: PU how far along, PV how far from the axis
function tkTurned(aseg, af) {
  let j = 1, m = PU.length, a = 0, b = 0, p = 0, q = 0, l = 0, s = 0;
  gN = 0; gM = aseg * 1;
  while (j <= m) {
    s = 0; if (j > 1 && j < m) { a = PU[j] - PU[j - 1]; b = PV[j] - PV[j - 1]; p = PU[j + 1] - PU[j]; q = PV[j + 1] - PV[j]; l = Math.sqrt((a * a + b * b) * (p * p + q * q)) + 0.001; if ((a * q - b * p) / l < -0.42) s = 14; } if (af >= 8) s = 0;
    PX.push(s); j++;
  }
  j = 1;
  while (j <= m) {
    gCirc(PU[j], PV[j], PX[j]);
    if (j < m) {
      // (worn only close to the edge)
      a = PU[j + 1] - PU[j]; b = PV[j + 1] - PV[j]; l = Math.sqrt(a * a + b * b);
      if (l > 70) { if (PX[j] > 0) gCirc(PU[j] + a * 25 / l, PV[j] + b * 25 / l, 0); if (PX[j + 1] > 0) gCirc(PU[j + 1] - a * 25 / l, PV[j + 1] - b * 25 / l, 0); }
    }
    j++;
  }
}
// ---- a tube along PU PV PX
function tkTube(ar, as) {
  let r = ar * 1, n = PU.length, j = 1, i = 0, a = 0, b = 0, c = 0, l = 0, p = 0, q = 0, x = 0, y = 0, z = 0, ux = 0, uy = 0, uz = 0, vx = 0, vy = 0, vz = 0, k = 0, s = 0, t = 0;
  gN = 0; gM = as * 1;
  // (the axis it goes along least)
  while (j < n) { a += Math.abs(PU[j + 1] - PU[j]); b += Math.abs(PV[j + 1] - PV[j]); c += Math.abs(PX[j + 1] - PX[j]); j++; } k = 0; if (b <= a && b <= c) k = 1; else if (c < a && c < b) k = 2;
  j = 1;
  while (j <= n) {
    p = j - 1; if (p < 1) p = 1; q = j + 1; if (q > n) q = n; x = PU[q] - PU[p]; y = PV[q] - PV[p]; z = PX[q] - PX[p];
    ux = 0; uy = 0; uz = 0; if (k == 0) { uy = z; uz = 0 - y; } if (k == 1) { ux = 0 - z; uz = x; } if (k == 2) { ux = y; uy = 0 - x; }
    l = 1 / (Math.sqrt(ux * ux + uy * uy + uz * uz) + 0.0001); ux = ux * l; uy = uy * l; uz = uz * l; vx = uy * z - uz * y; vy = uz * x - ux * z; vz = ux * y - uy * x; l = 1 / (Math.sqrt(vx * vx + vy * vy + vz * vz) + 0.0001); vx = vx * l; vy = vy * l; vz = vz * l;
    s = 1; if (j == 1 || j == n) s = 2; t = 0;
    while (t < s) {
      // (closed at both ends)
      l = r; if (s == 2 && ((j == 1 && t == 0) || (j == n && t == 1))) l = 0; i = 0;
      while (i < gM) { a = l * cosd(i * 360 / gM); b = l * sind(i * 360 / gM); GX.push(PU[j] + ux * a + vx * b); GY.push(PV[j] + uy * a + vy * b); GZ.push(PX[j] + uz * a + vz * b); i++; } GW.push(0); gN++; t++;
    }
    j++;
  }
}
// ---- a casting: ar rings of ak points (one half), as and at pieces between two of them; smooth through all points
function cpAt(ar, ak, aR, aK, ax) {
  // (beyond the ends of a half: the other half; beyond the first and the last ring: on in the same way)
  let r = ar * 1, k = ak * 1, m = 1, v = 0, x = ax * 1;
  if (k < 0) { k = 0 - k; if (x == 0) m = -1; } if (k >= aK) { k = 2 * aK - 2 - k; if (x == 0) m = -1; }
  if (r < 0) v = 2 * CPT[k * 3 + x + 1] - CPT[(aK + k) * 3 + x + 1]; else if (r >= aR) v = 2 * CPT[((aR - 1) * aK + k) * 3 + x + 1] - CPT[((aR - 2) * aK + k) * 3 + x + 1]; else v = CPT[(r * aK + k) * 3 + x + 1];
  return v * m;
}
function tkCast(aR, aK, as, at, af) {
  let R = aR * 1, K = aK * 1, sr = as * 1, sk = at * 1, r = 0, k = 0, m = (K - 1) * sk, i = 0, j = 0, t = 0, u = 0, x = 0, q = 0, w = 0, a0 = 0, a1 = 0, a2 = 0, a3 = 0, b0 = 0, b1 = 0, b2 = 0, b3 = 0, n = (R - 1) * sr, v = 0, mx = 0, my = 0, mz = 0, e = 0;
  gN = 0; gM = 2 * m;
  if (mod(idiv(af, 2), 2) == 1) { e = 1; gN++; GW.push(0); i = 0; while (i < gM) { GX.push(0); GY.push(0); GZ.push(0); i++; } }
  while (r <= n) {
    i = Math.floor(r / sr); if (i > R - 2) i = R - 2; t = r / sr - i; a0 = t * (t * (1 - 0.5 * t) - 0.5); a1 = 1 + t * t * (1.5 * t - 2.5); a2 = t * (0.5 + t * (2 - 1.5 * t)); a3 = t * t * (0.5 * t - 0.5); k = 0; mx = 0; my = 0; mz = 0;
    while (k < gM) {
      q = k; w = 1; if (q > m) { q = gM - q; w = -1; } j = Math.floor(q / sk); if (j > K - 2) j = K - 2; u = q / sk - j; b0 = u * (u * (1 - 0.5 * u) - 0.5); b1 = 1 + u * u * (1.5 * u - 2.5); b2 = u * (0.5 + u * (2 - 1.5 * u)); b3 = u * u * (0.5 * u - 0.5); x = 0;
      while (x < 3) {
        if (sr == 1 && sk == 1) v = CPT[((i + t) * K + j + u) * 3 + x + 1];
        else {
          v = a1 * (b0 * cpAt(i, j - 1, R, K, x) + b1 * cpAt(i, j, R, K, x) + b2 * cpAt(i, j + 1, R, K, x) + b3 * cpAt(i, j + 2, R, K, x)) + a2 * (b0 * cpAt(i + 1, j - 1, R, K, x) + b1 * cpAt(i + 1, j, R, K, x) + b2 * cpAt(i + 1, j + 1, R, K, x) + b3 * cpAt(i + 1, j + 2, R, K, x));
          v += a0 * (b0 * cpAt(i - 1, j - 1, R, K, x) + b1 * cpAt(i - 1, j, R, K, x) + b2 * cpAt(i - 1, j + 1, R, K, x) + b3 * cpAt(i - 1, j + 2, R, K, x)) + a3 * (b0 * cpAt(i + 2, j - 1, R, K, x) + b1 * cpAt(i + 2, j, R, K, x) + b2 * cpAt(i + 2, j + 1, R, K, x) + b3 * cpAt(i + 2, j + 2, R, K, x));
        }
        if (x == 0) { GX.push(v * w); mx += v * w / gM; } else if (x == 1) { GY.push(v); my += v / gM; } else { GZ.push(v); mz += v / gM; }
        x++;
      }
      k++;
    }
    GW.push(0); gN++;
    if (e == 1) { e = 0; i = 1; while (i <= gM) { GX[i] = mx; GY[i] = my; GZ[i] = mz; i++; } }
    r++;
  }
  // (closed above)
  i = 0; while (i < gM) { GX.push(mx); GY.push(my); GZ.push(mz); i++; } GW.push(0); gN++;
}
// ---- a ring plate, with teeth or without
function tkRing(at, ap, ai, af0, atip, ah, af) {
  let n = at * 1, p = ap * 1, i = 0, j = 0, a = 0, r = 0, h = ah * 1, b = 3, k = 0;
  gN = 0; gM = n * p;
  while (i < n) { j = 0; while (j < p) { r = af0; a = j / p; if (p == 4) { a = -0.36; if (j == 1) a = -0.13; if (j == 2) a = 0.13; if (j == 3) a = 0.36; if (j == 1 || j == 2) r = atip; } a = (i + a) * 360 / n; PU.push(r * cosd(a)); PV.push(r * sind(a)); j++; } i++; }
  gInset(); if (b > h * 0.3) b = h * 0.3;
  if (mod(idiv(af, 2), 2) == 1) { gIn(ai, 0, 4); }
  gRing(0, 0, 6); gRing(0, h - b, 14); gRing(b, h, 14); gIn(ai + b, h, 8); gIn(ai, h - b, 8); gIn(ai, 0, 0);
}
function gIn(ar, aw, awear) { let i = 1, l = 0, r = ar * 1; while (i <= PU.length) { l = r / Math.sqrt(PU[i] * PU[i] + PV[i] * PV[i]); GX.push(PU[i] * l); GY.push(PV[i] * l); GZ.push(aw * 1); i++; } GW.push(awear * 1); gN++; }

// ---- the grid where it stands, an times
function tkEmit(am, af, an, ahow) {
  let m = am * 1, n = an * 1, how = ahow * 1, i = 0, j = 0, N = GX.length, x = 0, y = 0, z = 0, p = 0, q = 0, s = 0, c = 1, sa = 0, ca = 1, sp = 0, cp = 1, sc = 0, cc = 1, ux = 1, uy = 0, uz = 0, vx = 0, vy = 1, vz = 0, wx = 0, wy = 0, wz = 1;
  if (tkK != 3 && tkK != 4) {
    sa = sind(TP[4] / 4); ca = cosd(TP[4] / 4); sp = sind(TP[5] / 4); cp = cosd(TP[5] / 4); sc = sind(TP[6] / 4); cc = cosd(TP[6] / 4);
    ux = ca * cc - sa * sp * sc; uy = cp * sc; uz = 0 - sa * cc - ca * sp * sc; vx = 0 - sa * sp * cc - ca * sc; vy = cp * cc; vz = sa * sc - ca * sp * cc; wx = sa * cp; wy = sp; wz = ca * cp;
  }
  while (i < n) {
    HX = []; HY = []; HZ = []; j = 1; if (how > 0) { s = sind(i * TP[7] / 4); c = cosd(i * TP[7] / 4); }
    while (j <= N) {
      x = TP[1] + ux * GX[j] + vx * GY[j] + wx * GZ[j]; y = TP[2] + uy * GX[j] + vy * GY[j] + wy * GZ[j]; z = TP[3] + uz * GX[j] + vz * GY[j] + wz * GZ[j];
      if (how == 0) { if (i > 0) { x += i * TP[7]; y += i * TP[8]; z += i * TP[9]; } }
      else if (how == 1) { p = y - TP[8]; q = z - TP[9]; y = TP[8] + p * c - q * s; z = TP[9] + q * c + p * s; }
      else { p = x - TP[8]; q = z - TP[9]; x = TP[8] + p * c + q * s; z = TP[9] + q * c - p * s; }
      HX.push(x / 1000); HY.push(y / 1000); HZ.push(z / 1000); j++;
    }
    tkFl = 1; tkSkin(m);
    if (mod(af, 2) == 1) { j = 1; while (j <= N) { HX[j] = 0 - HX[j]; j++; } tkFl = -1; tkSkin(m); }
    i++;
  }
}
function M_OCTA(o, X, Y, Z) { s = 1 / (Math.abs(X) + Math.abs(Y) + Math.abs(Z) + 0.000000001); u = X * s; w = Y * s; if (Z < 0) { t = 1 - Math.abs(w); if (u < 0) t = 0 - t; s = 1 - Math.abs(u); if (w < 0) s = 0 - s; u = t; w = s; } o = Math.floor((u + 1) * 127 + 0.5) * 256 + Math.floor((w + 1) * 127 + 0.5); }
// its faces and their corners' directions, then the triangles
function tkSkin(am) {
  let m = am * 1, r = 0, k = 0, a = 0, b = 0, c = 0, d = 0, i = 0, j = 0, x = 0, y = 0, z = 0, ex = 0, ey = 0, ez = 0, fx = 0, fy = 0, fz = 0, l = 0, f = 0, g = 0, q = 0, p = 0, s = 0, t = 0, u = 0, w = 0;
  FX = []; FY = []; FZ = [];
  while (r < gN - 1) {
    k = 0;
    while (k < gM) {
      a = r * gM + k + 1; b = a + 1; if (k == gM - 1) b = r * gM + 1; c = a + gM; d = b + gM;
      ex = HX[d] - HX[a]; ey = HY[d] - HY[a]; ez = HZ[d] - HZ[a]; fx = HX[c] - HX[b]; fy = HY[c] - HY[b]; fz = HZ[c] - HZ[b]; x = ey * fz - ez * fy; y = ez * fx - ex * fz; z = ex * fy - ey * fx;
      l = Math.sqrt(x * x + y * y + z * z); if (l > 0.0000002) l = 1 / l; else l = 0; FX.push(x * l); FY.push(y * l); FZ.push(z * l); k++;
    }
    r++;
  }
  r = 0;
  while (r < gN - 1) {
    k = 0;
    while (k < gM) {
      f = r * gM + k + 1; ex = FX[f]; ey = FY[f]; ez = FZ[f];
      if (ex * ex + ey * ey + ez * ez > 0.5) {
        j = 0;
        while (j < 4) {
          // (the four faces round this corner: those that look nearly the same way)
          x = 0; y = 0; z = 0; i = 0;
          while (i < 4) {
            q = r + Math.floor(j / 2) - 1 + Math.floor(i / 2); p = k + mod(j, 2) - 1 + mod(i, 2); if (p < 0) p += gM; if (p >= gM) p = p - gM;
            if (q >= 0 && q < gN - 1) { g = q * gM + p + 1; if (ex * FX[g] + ey * FY[g] + ez * FZ[g] > 0.766) { x += FX[g]; y += FY[g]; z += FZ[g]; } }
            i++;
          }
          M_OCTA(l, x, y, z); NQ[j + 1] = (GW[r + Math.floor(j / 2) + 1] * 16 + 15) * 65536 + l; j++;
        }
        a = f; b = a + 1; if (k == gM - 1) b = r * gM + 1; c = a + gM; d = b + gM; if (tkFl > 0) { tkTri(m, a, b, d, NQ[1], NQ[2], NQ[4]); tkTri(m, a, d, c, NQ[1], NQ[4], NQ[3]); } else { tkTri(m, a, d, b, NQ[1], NQ[4], NQ[2]); tkTri(m, a, c, d, NQ[1], NQ[3], NQ[4]); }
      }
      k++;
    }
    r++;
  }
}
let ez0 = 0, ez1 = 0, tkFl = 1;
function tkTri(am, aa, ab, ac, n1, n2, n3) {
  let a = aa * 1, b = ab * 1, c = ac * 1, x = HX[a], y = HY[a], z = HZ[a], ex = HX[b] - x, ey = HY[b] - y, ez = HZ[b] - z, fx = HX[c] - x, fy = HY[c] - y, fz = HZ[c] - z, p = ey * fz - ez * fy, q = ez * fx - ex * fz, r = ex * fy - ey * fx, i = 0;
  if (p * p + q * q + r * r > 0.0000000000005) {
    WT.push(x); WT.push(y); WT.push(z); WT.push(ex); WT.push(ey); WT.push(ez); WT.push(fx); WT.push(fy); WT.push(fz); WT.push(am * 1);
    WA.push(n1 * 1); WA.push(n2 * 1); WA.push(n3 * 1);
    // (how thick it is there)
    ez0 = tkA; if (tkK == 4) { i = 1 / (p * p + q * q + r * r); ez0 = TAR[1]; if (r < 0) ez0 = TAR[3]; if (ez0 + TAR[2] + TAR[4] < 1024) { ez0 = (ez0 * r * r + TAR[2] * p * p + TAR[4] * q * q) * i * TSO[tkM]; } else { /* (two numbers in one: against shells, against a jet) */ i = i * TSO[tkM]; ez1 = Math.floor((Math.floor(ez0 / 1024) * r * r + Math.floor(TAR[2] / 1024) * p * p + Math.floor(TAR[4] / 1024) * q * q) * i + 0.5); ez0 = (mod(ez0, 1024) * r * r + mod(TAR[2], 1024) * p * p + mod(TAR[4], 1024) * q * q) * i; ez0 = Math.floor(ez0 + 0.5) + ez1 * 1024; } i = 0; } WA.push(Math.floor(ez0 + 0.5)); while (i < 5) { WA.push(0); i++; }
    p = 0; if (ex < p) p = ex; if (fx < p) p = fx; WB.push(x + p); p = 0; if (ey < p) p = ey; if (fy < p) p = fy; WB.push(y + p); p = 0; if (ez < p) p = ez; if (fz < p) p = fz; WB.push(z + p);
    p = 0; if (ex > p) p = ex; if (fx > p) p = fx; WB.push(x + p); p = 0; if (ey > p) p = ey; if (fy > p) p = fy; WB.push(y + p); p = 0; if (ez > p) p = ez; if (fz > p) p = fz; WB.push(z + p);
  }
}
// ---- the whole track of tank kind ak as one thing, for those far away: a plain link at every place
function tkPlain(ak) {
  let b = ak * TKN2 - TKN2, i = 0, n = TKI[b + 9], o = TKI[b + 8], j = 0, k = 0, y = 0, z = 0, l = 0, dy = 0, dz = 0, s = 0;
  tkK = 0; tkM = TKI[b + 10]; tkA = 20;
  while (i < n) {
    j = o + 2 * i + 1; k = o + mod(2 * i + 2, 2 * n) + 1; dz = TWZ[k] - TWZ[j]; dy = TWY[k] - TWY[j]; l = Math.sqrt(dz * dz + dy * dy); dz = dz / l; dy = dy / l;
    // (the side of the wheels: (dy, -dz) in (z, y))
    z = atand(dz / (Math.abs(dy) + 0.000001)); y = 0 - z; if (dy < 0) y = 180 + z; s = 0;
    while (s < 1 + TKI[b + 27]) {
      PU = []; PV = []; PX = []; PY = []; GX = []; GY = []; GZ = []; GW = []; TP[1] = 0; TP[4] = 0; TP[5] = y * 4; TP[6] = 0; j = o + 2 * i + 1; TP[2] = (TWY[j] + TWY[k]) * 500 + dz * TKI[b + 26] / 2; TP[3] = (TWZ[j] + TWZ[k]) * 500 - dy * TKI[b + 26] / 2; l = TKI[b + 25];
      if (s > 0) { TP[1] = 0; if (TKI[b + 27] > 1) TP[1] = 226 * s - 442; TP[2] = (TWY[j] + TWY[k]) * 500 - dz * 34; TP[3] = (TWZ[j] + TWZ[k]) * 500 + dy * 34; l = 28; }
      PU.push(0 - l); PU.push(l); PU.push(l); PU.push(0 - l); l = 50; if (s > 0) l = 36; PV.push(0 - l); PV.push(0 - l); PV.push(l); PV.push(l);
      if (s == 0) tkPrism(TKI[b + 26], 0, 10); else tkPrism(74, 16, 8);
      if (s == 0 || TKI[b + 27] > 1 || mod(i, 2) == 0) tkEmit(tkM, 0, 1, 0); s++;
    }
    i++;
  }
  ldS = 2;
}
