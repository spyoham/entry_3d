// ============================================================
// The cars' shapes. The text has each of them once, small (tools/meshpack.mjs): one half of the body, what is not the same on both sides, a front and
// a rear wheel. They stay in the processor's lists. On the graphics card there is room for the six cars of a race, each with a shape of
// its own: only so can one be dented and the next one of its kind not.
// ============================================================
// corners: x, y, z (mm), the sky's light and the direction, the place in the picture (1/1024); triangles: three corners, the material; of every
// kind and part (0 half, 1 whole, 2 front wheel, 3 rear wheel) the first triangle - 1 and how many
let MCO = [], MTR = [], MMB = [];
// the mesh being read: places, the last corner of each; corners: their place, the one before of the same place, the picture; the border as a ring
// of edges: where one begins, whose it is, the next, the last, gone; triangles: three places, three corners, the material
let LPX = [], LPY = [], LPZ = [], LPL = [], LCP = [], LCQ = [], LCU = [], LCV = [], LCN = [], LNX = [], LNY = [], LNZ = [], LNA = [], LGA = [], LGT = [], LGN = [], LGP = [], LGD = [], LTP = [], LTC = [], LTM = [];
let mhG = 0, mhL = 0, mhW = 0, mhM = 0, mhB = 2, mhX = 0, mhY = 0, mhZ = 0, mhU = 0, mhV = 0, mhE = 0, mhA = 0, mhS = 0;

// a new place, told from (ax, ay, az)
function mhPlace(ac, ax, ay, az) {
  let k = ac + 592 + 144 * mhB, x = rdS(k), y = rdS(k + 48), z = rdS(k + 96);
  k = Math.abs(x) + Math.abs(y) + Math.abs(z); mhB = 2; if (k < 50) mhB = 1; if (k < 8) mhB = 0;
  mhX = ax + x; mhY = ay + y; mhZ = az + z; LPX.push(mhX); LPY.push(mhY); LPZ.push(mhZ); LPL.push(0);
}
// a corner of place ap: the one next door's (ag, 0: there is none), another of this place's, or a new one (told from (au, av) if apr is 1)
function mhLook(ac, ap, ag, ak, apr, au, av, aku) {
  let c = ac * 1, n = 0, q = 0, b = 0;
  if (ag > 0) { b = pkBit(c + 408 + ak * 2 + mhE); mhE = b; }
  if (b == 1) q = ag * 1;
  else {
    n = rdN(c + 544);
    if (n > 0) { q = LPL[ap]; while (n > 1) { q = LCQ[q]; n--; } }
    else {
      LCP.push(ap * 1); LCQ.push(LPL[ap]); q = LCP.length; LPL[ap] = q;
      if (apr == 1) { n = c + 1024 + 48 * aku; mhU = au + rdS(n); mhV = av + rdS(n + 48); LCU.push(mhU); LCV.push(mhV); } else { LCU.push(0); LCV.push(0); }
    }
  }
  return q;
}
// how sharp the border turns at place I between J and K: 1 more than a right angle, 2, 3 less than 45 degrees
function mhSharp(ai, aj, ak) {
  let i = ai * 1, x = LPX[i], y = LPY[i], z = LPZ[i], ex = LPX[aj] - x, ey = LPY[aj] - y, ez = LPZ[aj] - z, fx = LPX[ak] - x, fy = LPY[ak] - y, fz = LPZ[ak] - z, d = ex * fx + ey * fy + ez * fz, o = 1;
  if (d > 0) { o = 3; if (d * d * 2 < (ex * ex + ey * ey + ez * ez) * (fx * fx + fy * fy + fz * fz)) o = 2; }
  return o;
}
function ldMesh(ab) {
  let j0 = ab * 1, nT = JB[j0 + 4], c = JB[j0 + 8], n = 0, i = 0, k = 0, m = 0, a = 0, b = 0, t0 = 0, g = 0, nx = 0, pv = 0, ring = 0, rA = 0, lA = 0, x = 0, s = 0, q = 0, w = 0, ic = 0, ca = 0, cb = 0, cc = 0, dif = 0, u = 0, p2 = 0, c0 = 0, c1 = 0, c2 = 0, pr = 0, ku = 0, gx = 0, ex = 0, ey = 0, ez = 0, fx = 0, fy = 0, fz = 0, d = 0, l = 0, y = 0, z = 0, st = 0, v = 0;
  if (ldS == 0) {
    LPX = []; LPY = []; LPZ = []; LPL = []; LCP = []; LCQ = []; LCU = []; LCV = []; LCN = []; LNX = []; LNY = []; LNZ = []; LNA = []; LGA = []; LGT = []; LGN = []; LGP = []; LGD = []; LTP = []; LTC = []; LTM = [];
    mhL = 0; mhW = 0; mhM = 0; mhB = 2; mhX = 0; mhY = 0; mhZ = 0; mhU = 0; mhV = 0; ldS = 1; ldR = 0;
    while (MMB.length < NCAR * 8) MMB.push(0);
    i = JB[j0 + 2] * 8 - 7 + JB[j0 + 3] * 2; MMB[i] = MTR.length / 4; MMB[i + 1] = nT;
  } else if (ldS == 1) {
    // ---- from edge to edge
    while (n < 260 && ldR < nT) {
      if (mhL == 0) {
        k = 0; while (k < 3) { b = pkBit(c + 400 + k); if (b == 1) { p2 = LPX.length - rdN(c + 448); } else { mhB = 2; mhPlace(c, mhX, mhY, mhZ); p2 = LPX.length; } LTP.push(p2); k++; }
        mhM += rdS(c + 496); LTM.push(mhM); u = 0; if (MT[mhM * 12 + 9] > 0) u = 1; q = LTM.length; k = 1;
        while (k <= 3) { w = mhLook(c, LTP[q * 3 - 3 + k], 0, 0, u, mhU, mhV, 0); LTC.push(w); k++; }
        i = LGA.length; k = 0; while (k < 3) { LGA.push(LTP[q * 3 - 2 + k]); LGT.push(q); LGN.push(i + mod(k + 1, 3) + 1); LGP.push(i + mod(k + 2, 3) + 1); LGD.push(0); k++; }
        mhG = i + 1; mhL = 3; mhW = 0; ldR++; n++;
      } else {
        g = mhG; while (LGD[g] == 1) g = LGN[g];
        nx = LGN[g]; pv = LGP[g]; a = LGA[g]; b = LGA[nx]; t0 = LGT[g] * 3 - 3; ca = 1; if (LTP[t0 + 2] == a) ca = 2; if (LTP[t0 + 3] == a) ca = 3; cb = 1; if (LTP[t0 + 2] == b) cb = 2; if (LTP[t0 + 3] == b) cb = 3; ic = 6 - ca - cb;
        w = LGN[nx]; rA = 0; lA = 0; if (w != g) { if (LGD[nx] == 0) { rA = mhSharp(b, a, LGA[w]); } if (LGD[pv] == 0) { lA = mhSharp(a, b, LGA[pv]); } }
        x = c + ((rA * 4 + lA) * 5 + mhW) * 4; s = 0; q = pkBit(x);
        if (q == 1) { s = 1; q = pkBit(x + 1); if (q == 1) { s = 4; q = 0; if (rA > 0) q = pkBit(x + 2); if (q == 1) s = 2; else if (lA > 0) { q = pkBit(x + 3); if (q == 1) s = 3; } } }
        mhW = s;
        if (s == 1) { LGD[g] = 1; mhL = mhL - 1; mhG = nx; }
        else {
          gx = 0;
          if (s == 0) { q = LTP[t0 + ic]; mhPlace(c, LPX[a] + LPX[b] - LPX[q], LPY[a] + LPY[b] - LPY[q], LPZ[a] + LPZ[b] - LPZ[q]); p2 = LPX.length; }
          else if (s == 4) p2 = LPX.length - rdN(c + 448);
          else { q = nx; p2 = LGA[pv]; if (s == 2) p2 = LGA[LGN[nx]]; else q = pv; q = LGT[q] * 3 - 3; k = 1; if (LTP[q + 2] == p2) k = 2; if (LTP[q + 3] == p2) k = 3; gx = LTC[q + k]; }
          dif = pkBit(c + 403); m = LTM[LGT[g]]; if (dif == 1) m = mhM + rdS(c + 496); mhM = m;
          u = 0; if (MT[m * 12 + 9] > 0) u = 1; ca = LTC[t0 + ca]; cb = LTC[t0 + cb]; cc = LTC[t0 + ic]; k = 1 + dif * 3; mhE = 1;
          if (dif == 0 && u == 1) { mhU = LCU[cb]; mhV = LCV[cb]; }
          c0 = mhLook(c, b, cb, k, u, mhU, mhV, 0); if (dif == 0 && u == 1 && c0 == cb) { mhU = LCU[ca]; mhV = LCV[ca]; }
          c1 = mhLook(c, a, ca, k + 1, u, mhU, mhV, 0);
          x = LCU[c1]; y = LCV[c1]; ku = 4; if (dif == 0 && c0 == cb && c1 == ca) { x = x + LCU[c0] - LCU[cc]; y = y + LCV[c0] - LCV[cc]; ku = 2; }
          if (s == 0) { LCP.push(p2); LCQ.push(0); c2 = LCP.length; LPL[p2] = c2; if (u == 1) { q = c + 1024 + 48 * ku; mhU = x + rdS(q); mhV = y + rdS(q + 48); LCU.push(mhU); LCV.push(mhV); } else { LCU.push(0); LCV.push(0); } }
          else c2 = mhLook(c, p2, gx, k + 2, u, x, y, ku);
          LTP.push(b); LTP.push(a); LTP.push(p2); LTC.push(c0); LTC.push(c1); LTC.push(c2); LTM.push(m); q = LTM.length;
          if (s == 0 || s == 4) { LGA.push(p2); LGT.push(q); LGN.push(nx); LGP.push(g); LGD.push(0); i = LGA.length; LGP[nx] = i; LGN[g] = i; LGT[g] = q; mhL++; mhG = i; }
          else if (s == 2) { i = LGN[nx]; LGN[g] = i; LGP[i] = g; LGT[g] = q; mhL = mhL - 1; mhG = g; }
          else { LGN[pv] = nx; LGP[nx] = pv; LGT[pv] = q; mhL = mhL - 1; mhG = pv; }
          ldR++; n++;
        }
      }
    }
    if (ldR >= nT) { ldS = 2; ldR = 0; n = LCP.length; while (n > 0) { LNX.push(0); LNY.push(0); LNZ.push(0); LNA.push(0); LCN.push(-1); n--; } }
  } else if (ldS == 2) {
    // ---- which way the faces round every corner look, by the angle each has there
    while (n < 2500 && ldR < nT) {
      i = ldR * 3; a = LTP[i + 1]; b = LTP[i + 2]; q = LTP[i + 3]; ex = LPX[b] - LPX[a]; ey = LPY[b] - LPY[a]; ez = LPZ[b] - LPZ[a]; fx = LPX[q] - LPX[a]; fy = LPY[q] - LPY[a]; fz = LPZ[q] - LPZ[a];
      x = ey * fz - ez * fy; y = ez * fx - ex * fz; z = ex * fy - ey * fx; l = Math.sqrt(x * x + y * y + z * z); if (l == 0) l = 1;
      c0 = ex * ex + ey * ey + ez * ez; c2 = fx * fx + fy * fy + fz * fz; ex = LPX[q] - LPX[b]; ey = LPY[q] - LPY[b]; ez = LPZ[q] - LPZ[b]; c1 = ex * ex + ey * ey + ez * ez; k = 1;
      while (k <= 3) {
        if (k == 1) { u = c0; v = c2; w = c1; } else if (k == 2) { u = c1; v = c0; w = c2; } else { u = c2; v = c1; w = c0; }
        d = (u + v - w) / 2 / Math.sqrt(u * v); if (d > 1) d = 1; if (d < -1) d = -1; w = acosd(d) / l; q = LTC[i + k]; LNX[q] += x * w; LNY[q] += y * w; LNZ[q] += z * w; LNA[q] += l; k++;
      }
      ldR++; n++;
    }
    if (ldR >= nT) { ldS = 3; ldR = 0; mhS = 1; }
  } else if (ldS == 3) {
    // ---- the directions: from there, in steps as fine as the faces are large
    while (n < 900 && ldR < nT * 3) {
      ldR++; n++; q = LTC[ldR];
      if (LCN[q] < 0) {
        x = LNX[q]; y = LNY[q]; z = LNZ[q]; if (Math.abs(x) < 0.0057296) x = 0; if (Math.abs(y) < 0.0057296) y = 0; if (Math.abs(z) < 0.0057296) z = 0; s = Math.abs(x) + Math.abs(y) + Math.abs(z); a = 127; b = 127;
        if (s > 0.0057296) { if (z < 0) { w = s - Math.abs(y); if (x < 0) w = 0 - w; u = s - Math.abs(x); if (y < 0) u = 0 - u; x = w; y = u; } a = Math.floor((254 * x + 255 * s) / (2 * s)); b = Math.floor((254 * y + 255 * s) / (2 * s)); }
        d = LNA[q]; st = 1; if (d < 8000) st = 2; if (d < 1200) st = 4; if (d < 200) st = 8;
        k = c + 1312 + 96 * mhS; x = rdS(k); y = rdS(k + 48); s = Math.abs(x) + Math.abs(y); mhS = 3; if (s < 16) mhS = 2; if (s < 6) mhS = 1; if (s < 2) mhS = 0;
        a += x * st; b += y * st; if (a < 0) a = 0; if (a > 254) a = 254; if (b < 0) b = 0; if (b > 254) b = 254; LCN[q] = a * 256 + b;
      }
    }
    if (ldR >= nT * 3) { ldS = 4; ldR = 0; mhA = 8; mhS = 0; n = LCP.length; i = 1; while (i <= n) { LNA[i] = -1; i++; } }
  } else if (ldS == 4) {
    // ---- the sky's light
    while (n < 900 && ldR < nT) {
      i = ldR * 3; s = 0; m = 0; k = 1; while (k <= 3) { q = LNA[LTC[i + k]]; if (q >= 0) { s += q; m++; } k++; }
      k = 1; while (k <= 3) { q = LTC[i + k]; if (LNA[q] < 0) { a = mhA; if (m > 0) a = Math.floor((s * 2 + m) / (2 * m)); d = rdS(c + 1696 + 48 * mhS); mhS = Math.abs(d); if (mhS > 2) mhS = 2; a += d; mhA = a; s += a; m++; LNA[q] = a; } k++; }
      ldR++; n++;
    }
    if (ldR >= nT) { ldS = 5; ldR = 0; mhS = MCO.length / 6; }
  } else {
    n = LCP.length; i = 1; while (i <= n) { q = LCP[i]; MCO.push(LPX[q]); MCO.push(LPY[q]); MCO.push(LPZ[q]); MCO.push(LNA[i] * 65536 + LCN[i]); MCO.push(LCU[i]); MCO.push(LCV[i]); i++; }
    i = 0; while (i < nT) { MTR.push(LTC[i * 3 + 1] + mhS); MTR.push(LTC[i * 3 + 2] + mhS); MTR.push(LTC[i * 3 + 3] + mhS); MTR.push(LTM[i + 1]); i++; }
    LPX = []; LPY = []; LPZ = []; LPL = []; LCP = []; LCQ = []; LCU = []; LCV = []; LCN = []; LNX = []; LNY = []; LNZ = []; LNA = []; LGA = []; LGT = []; LGN = []; LGP = []; LGD = []; LTP = []; LTC = []; LTM = []; ldNext();
  }
}

// ============================================================
// The six cars on the card. Place s (1 .. 6) has the triangles from (s - 1) * SLT and the boxes from (s - 1) * SLN on.
// ============================================================
// which kind is there (0: nothing yet), is it dented; the one being filled, how far; are the lists to be sent once more (3 the triangles, 2 the boxes, 1 the rest)
// (SLA, SLC: how many triangles and boxes its body has: they come first)
let SLA = [0, 0, 0, 0, 0, 0], SLC = [0, 0, 0, 0, 0, 0];
let SLK = [0, 0, 0, 0, 0, 0], SLD = [0, 0, 0, 0, 0, 0], slS = 0, slK = 0, slP = 0, slR = 0, slW = 0, slT = 0, slB = 0, slN = 0, slQ = 0, slZ = 0;
// corners while an edge is cut: x, y, z, direction (2), light, picture (2); the triangles still to be looked at
let SQC = [], SQS = [];
// room for them, before anything else is in the lists
function ldRoom() {
  let n = 0;
  while (n < 400000 && $GPU_T.length < CTN * 10) { $GPU_T.push(0); n++; }
  while (n < 400000 && $GPU_A.length < CTN * 6) { $GPU_A.push(0); n++; }
  while (n < 400000 && $GPU_B.length < SLN * 6 * 14) { $GPU_B.push(0); n++; }
  if (n < 400000) { while (MRT.length < 18) MRT.push(1); while (SQC.length < 2400) SQC.push(0); while (SQS.length < 600) SQS.push(0); ldNext(); }
}
// the corner between I and J becomes corner number q
function slHalf(ai, aj, aq) {
  let o = ai * 8, p = aj * 8, w = aq * 8, k = 1;
  while (k <= 3) { SQC[w + k] = (SQC[o + k] + SQC[p + k]) / 2; SQC[w + 5 + k] = Math.floor((SQC[o + 5 + k] + SQC[p + 5 + k]) / 2); k++; }
  nX = 0; nY = 0; nZ = 0; unOct(SQC[o + 4], SQC[o + 5]); unOct(SQC[p + 4], SQC[p + 5]); reOct(); SQC[w + 4] = oc1; SQC[w + 5] = oc2;
}
let oc1 = 0, oc2 = 0;
// (a direction out of its two numbers, added to nX, nY, nZ; and back)
function unOct(a1, a2) {
  let x = a1 / 127 - 1, y = a2 / 127 - 1, z = 1 - Math.abs(x) - Math.abs(y), t = 0, l = 0;
  if (z < 0) { t = 1 - Math.abs(y); if (x < 0) t = 0 - t; l = 1 - Math.abs(x); if (y < 0) l = 0 - l; x = t; y = l; }
  l = 1 / Math.sqrt(x * x + y * y + z * z); nX += x * l; nY += y * l; nZ += z * l;
}
function reOct() {
  let s = Math.abs(nX) + Math.abs(nY) + Math.abs(nZ), x = nX, y = nY, t = 0;
  if (s < 0.000001) { oc1 = 127; oc2 = 127; }
  else { if (nZ < 0) { t = s - Math.abs(y); if (x < 0) t = 0 - t; y = s - Math.abs(x); if (nY < 0) y = 0 - y; x = t; } oc1 = Math.floor((x / s + 1) * 127 + 0.5); oc2 = Math.floor((y / s + 1) * 127 + 0.5); }
}
// the triangle of corners ai, aj, ak of SQC with the material am, as it is or mirrored (ax: 1 or -1) -> WT, WA, WB
function slSend(ai, aj, ak, am, ax) {
  let o = ai * 8, p = aj * 8, w = ak * 8, k = 1, a = 0, b = 0, c = 0, m = 1, u = 0, v = 0, q = 0;
  while (k <= 3) {
    m = 1; if (k == 1) m = ax * 1;
    a = SQC[o + k] * m; b = SQC[p + k] * m; c = SQC[w + k] * m; TV1[k] = a; TV1[k + 3] = b - a; TV1[k + 6] = c - a;
    u = a; if (b < u) u = b; if (c < u) u = c; TV1[k + 9] = u; u = a; if (b > u) u = b; if (c > u) u = c; TV1[k + 12] = u; k++;
  }
  k = 1; while (k <= 9) { WT.push(TV1[k]); k++; } WT.push(am * 1); while (k <= 15) { WB.push(TV1[k]); k++; }
  // (the picture repeats: only where in it matters)
  u = 1000000; v = u; k = 0; while (k < 3) { q = o; if (k == 1) q = p; if (k == 2) q = w; if (SQC[q + 7] < u) u = SQC[q + 7]; if (SQC[q + 8] < v) v = SQC[q + 8]; a = SQC[q + 4]; if (ax < 0) a = 254 - a; WA.push((SQC[q + 6] * 256 + a) * 256 + SQC[q + 5]); k++; }
  u = Math.floor(u / 1024) * 1024; v = Math.floor(v / 1024) * 1024; k = 0; while (k < 3) { q = o; if (k == 1) q = p; if (k == 2) q = w; WA.push((SQC[q + 7] - u) * 4096 + SQC[q + 8] - v); k++; }
}
let TV1 = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
// triangle ai of the kept ones, its long edges cut (by one rule for each edge: the triangle next door cuts it at the same places); amir 1: and its mirrored twin
function slTri(ai, amir) {
  let i = ai * 4, k = 0, c = 0, o = 0, n = 3, s = 1, m = MTR[i + 4], mk = 0, a = 0, b = 0, d1 = 0, d2 = 0, d3 = 0, u = 0, w = 0;
  mk = MT[12 * m + 1]; if (mk != 2 && mk != 4) mk = 0; mk = m + 1 + 1000 * mk;
  while (k < 3) {
    c = MTR[i + 1 + k] * 6 - 6; o = k * 8; SQC[o + 1] = MCO[c + 1] / 1000; SQC[o + 2] = MCO[c + 2] / 1000; SQC[o + 3] = MCO[c + 3] / 1000;
    a = MCO[c + 4]; b = Math.floor(a / 65536); a = a - b * 65536; SQC[o + 6] = b; b = Math.floor(a / 256); SQC[o + 4] = b; SQC[o + 5] = a - b * 256; SQC[o + 7] = MCO[c + 5]; SQC[o + 8] = MCO[c + 6]; k++;
  }
  SQS[1] = 0; SQS[2] = 1; SQS[3] = 2;
  while (s > 0) {
    s = s - 1; i = SQS[s * 3 + 1]; k = SQS[s * 3 + 2]; c = SQS[s * 3 + 3];
    d1 = slLong(i, k); d2 = slLong(k, c); d3 = slLong(c, i);
    if (n < 290 && (d1 > 1 || d2 > 1 || d3 > 1)) {
      // (turned until the longest one is the first)
      u = n; n++; w = 0; if (d2 > d1 && d2 >= d3) { w = i; i = k; k = c; c = w; } else if (d3 > d1) { w = i; i = c; c = k; k = w; }
      slHalf(i, k, u); w = s * 3; SQS[w + 1] = i; SQS[w + 2] = u; SQS[w + 3] = c; SQS[w + 4] = u; SQS[w + 5] = k; SQS[w + 6] = c; s += 2;
    } else { slSend(i, k, c, mk, 1); if (amir == 1) slSend(i, k, c, mk, -1); }
  }
}
// how long the edge from I to J is (1: as long as they may be), in the world or in the picture
function slLong(ai, aj) {
  let o = ai * 8, p = aj * 8, x = SQC[p + 1] - SQC[o + 1], y = SQC[p + 2] - SQC[o + 2], z = SQC[p + 3] - SQC[o + 3], d = (x * x + y * y + z * z) * slQ, h = Math.abs(SQC[p + 7] - SQC[o + 7]) / 3000;
  if (h > d) d = h; h = Math.abs(SQC[p + 8] - SQC[o + 8]) / 3000; if (h > d) d = h;
  return d;
}
// kind ak comes to place as (slStep does it, some every frame)
function slGo(as, ak) { slS = as * 1; slK = ak * 1; slP = 0; slR = 0; slT = 0; slB = 0; WT = []; WA = []; WB = []; if (SLK[slS] != slK) { SLK[slS] = 0; CSL = []; } slV = slS; }
// what is still to be sent to the card (3 lists), of which place; whether each list has one number more at its end (a list that has grown or shrunk is sent once more)
let slU = 0, slV = 0, slE1 = 0, slE2 = 0, slE3 = 0;
function slSendOne() {
  if (slU == 2) { slE1 = 1 - slE1; if (slE1 == 1) $GPU_B.push(0); else $GPU_B.removeAt($GPU_B.length); }
  if (slU == 3) { slE2 = 1 - slE2; if (slE2 == 1) $GPU_T.push(0); else $GPU_T.removeAt($GPU_T.length); }
  if (slU == 1) { slE3 = 1 - slE3; if (slE3 == 1) $GPU_A.push(0); else $GPU_A.removeAt($GPU_A.length); }
  slU = slU - 1;
}
// every frame, an steps of it: the shapes of the cars that are there come to the card; those that were dented and are to be whole again as well (SLD 2)
function slWork(an) {
  let i = 0, s = 0, u = 0, k = 0;
  if (dnS > 0) dentStep();
  else if (slU > 0) { slSendOne(); if (slU == 0 && slV > 0) { SLK[slV] = slK; slV = 0; CSL = []; slotsOk = 0; } }
  else if (slS > 0) { while (i < an && slS > 0) { slStep(); i++; } if (slS == 0) slU = 3; }
  else {
    k = 0; i = 1; while (i <= NC) { if (SLK.includes(CKN[i]) == false) { if (k == 0) k = CKN[i]; } i++; }
    if (k > 0) { s = 1; while (s <= 6) { if (u == 0 && CKN.includes(SLK[s]) == false) { u = s; } s++; } slGo(u, k); }
    else { slotsOk = 1; s = 1; while (s <= 6) { if (SLD[s] == 2 && slS == 0) slGo(s, SLK[s]); s++; } if (slS == 0) dentLook(); }
  }
}
let slotsOk = 0;
function slStep() {
  let n = 0, b = 0, f = 0, m = 0;
  if (slS > 0) {
    // (the parts: 0 the half, 1 what is whole, then the tree over both; 2 the front wheel, 3 the rear one with a tree each)
    if (slP < 4) {
      b = slK * 8 - 7 + slP * 2; f = MMB[b]; m = MMB[b + 1]; slQ = 1000000 / (MLL[slK] * MLL[slK]); if (slP > 1) slQ = 1;
      while (n < 150 && slR < m) { if (slP == 0) slTri(f + slR, 1); else slTri(f + slR, 0); slR++; n++; }
      if (slR >= m) { if (slP == 0) { slP = 1; slR = 0; } else if (m == 0 && slP == 2) { slP = 3; slR = 0; } else { slP += 4; trBegin((slS - 1) * SLT + slT, (slS - 1) * SLN + slB, 1); } }
    } else {
      trStep();
      if (trS == 3) {
        slT = trA + trN - (slS - 1) * SLT; slB = trB - (slS - 1) * SLN; b = slS * 3 - 3; slP = slP - 4;
        if (slP == 1) { MRT[b + 1] = trR; SLA[slS] = slT; SLC[slS] = slB; } if (slP == 2) MRT[b + 2] = trR; if (slP == 3) { MRT[b + 3] = trR; if (MMB[slK * 8 - 2] == 0) MRT[b + 2] = trR; }
        slP++; slR = 0; if (slP == 4) { SLD[slS] = 0; if (slT > SLT || slB > SLN) slZ = slK; slN = slT; slW = slB; slS = 0; }
      }
    }
  }
}

// ============================================================
// Dents. Where a car has been pushed in (PCR, phys.js) more than its shape shows (PCM), the corners near that place go in with it, crumpled a little; the way the
// faces look turns with them; the boxes round them are made to fit again; the paint there comes off (a number beside the sky's light of each corner).
// ============================================================
// the places that go in now: where, which way is out, how far in; the car's place on the card, how far the work is (triangles, then boxes), seconds until the next time
let DNX = [], DNZ = [], DNU = [], DNV = [], DNA = [], dnS = 0, dnI = 0, dnB = 0, dnT = 0;
let dnX = 0, dnY = 0, dnZ = 0, dnL = 0;
function dentLook() {
  let c = 1, i = 0, d = 0, b = 0, g = 0, w = 0, k = 0, l = 0;
  if (CSL.length != NC) slOf();
  while (c <= NC && dnS == 0) {
    b = c * PPN - PPN; i = 1; d = 0; while (i <= PPN) { if (PCR[b + i] - PCM[b + i] > d) d = PCR[b + i] - PCM[b + i]; i++; }
    if (d > 0.025 && dmM < 3 && CSL[c] > 0) {
      dnS = CSL[c]; SLD[dnS] = 1; dnI = 0; dnB = SLC[dnS]; DNX = []; DNZ = []; DNU = []; DNV = []; DNA = []; k = CKN[c] * 4 - 4; i = 1;
      while (i <= PPN) {
        g = PCM[b + i]; d = PCR[b + i] - g;
        if (d > 0.004) { w = CBX[k + 2]; if (PPZ[i] < 0) w = CBX[k + 3]; l = 1 / Math.sqrt(PNX[i] * PNX[i] + PNZ[i] * PNZ[i]); DNX.push(PPX[i] * CBX[k + 1] - PNX[i] * g); DNZ.push(PPZ[i] * w - PNZ[i] * g); DNU.push(PNX[i] * l); DNV.push(PNZ[i] * l); DNA.push(d); PCM[b + i] = g + d; }
        i++;
      }
    }
    c++;
  }
}
// the corner at (ax, ay, az) goes by dnX, dnY, dnZ, its paint by dnL
function dentAt(ax, ay, az) {
  let x = ax * 1, y = ay * 1, z = az * 1, i = 1, u = 0, v = 0, w = 0, f = 0, s = 0, g = 0, X = 0, Z = 0;
  dnL = 0;
  while (i <= DNX.length) {
    u = x - DNX[i]; v = z - DNZ[i]; g = DNA[i]; f = u * DNV[i] - v * DNU[i]; w = 1 - f * f * 2.8;
    if (w > 0) { f = 1 + (u * DNU[i] + v * DNV[i]) / (0.22 + g * 2.6); if (f > 1) f = 1; if (f > 0) { w = w * w * f; s += w; g = g * w; X -= DNU[i] * g; Z -= DNV[i] * g; dnL += g; } }
    i++;
  }
  if (s > 1) { X = X / s; Z = Z / s; dnL = dnL / s; }
  // (low down it is pushed in most; the sheet folds)
  f = 1.12 - y * 0.3; w = sind(x * 720 + y * 510) * sind(z * 640 - y * 830) * dnL * 0.17; dnX = X * f + w; dnZ = Z * f + w; dnY = sind(z * 760 + x * 540) * dnL * 0.12;
}
function dentStep() {
  let n = 0, a = 0, e = 0, k = 0, x = 0, y = 0, z = 0, q = 0, ux = 0, uy = 0, uz = 0, vx = 0, vy = 0, vz = 0, l0 = 0, l1 = 0, l2 = 0, gx = 0, gy = 0, gz = 0, hx = 0, hy = 0, hz = 0, l = 0, b = 0, c = 0, m = 0;
  while (n < 5000 && dnI < SLA[dnS]) {
    // ---- a triangle: its first corner and the two edges from it
    a = ((dnS - 1) * SLT + dnI) * 10; x = $GPU_T[a + 1]; y = $GPU_T[a + 2]; z = $GPU_T[a + 3]; ux = $GPU_T[a + 4]; uy = $GPU_T[a + 5]; uz = $GPU_T[a + 6]; vx = $GPU_T[a + 7]; vy = $GPU_T[a + 8]; vz = $GPU_T[a + 9];
    gx = uy * vz - uz * vy; gy = uz * vx - ux * vz; gz = ux * vy - uy * vx;
    dentAt(x + ux, y + uy, z + uz); hx = dnX; hy = dnY; hz = dnZ; l1 = dnL; dentAt(x + vx, y + vy, z + vz); vx += dnX; vy += dnY; vz += dnZ; l2 = dnL; dentAt(x, y, z); l0 = dnL;
    if (l0 + l1 + l2 > 0.002) {
      ux += hx - dnX; uy += hy - dnY; uz += hz - dnZ; vx -= dnX; vy -= dnY; vz -= dnZ;
      $GPU_T[a + 1] = x + dnX; $GPU_T[a + 2] = y + dnY; $GPU_T[a + 3] = z + dnZ; $GPU_T[a + 4] = ux; $GPU_T[a + 5] = uy; $GPU_T[a + 6] = uz; $GPU_T[a + 7] = vx; $GPU_T[a + 8] = vy; $GPU_T[a + 9] = vz;
      // (how its face has turned, its corners' directions turn)
      hx = uy * vz - uz * vy; hy = uz * vx - ux * vz; hz = ux * vy - uy * vx; l = 1 / (Math.sqrt(gx * gx + gy * gy + gz * gz) + 0.000000001); gx = gx * l; gy = gy * l; gz = gz * l; l = 1 / (Math.sqrt(hx * hx + hy * hy + hz * hz) + 0.000000001); hx = (hx * l - gx) * 0.75; hy = (hy * l - gy) * 0.75; hz = (hz * l - gz) * 0.75;
      e = ((dnS - 1) * SLT + dnI) * 6; k = 1;
      while (k <= 3) {
        q = $GPU_A[e + k]; m = Math.floor(q / 65536); q = q - m * 65536; b = Math.floor(q / 256); nX = 0; nY = 0; nZ = 0; unOct(b, q - b * 256); l = 1; if (nX * gx + nY * gy + nZ * gz < 0) l = -1; nX += hx * l; nY += hy * l; nZ += hz * l; reOct();
        l = l0; if (k == 2) l = l1; if (k == 3) l = l2; b = Math.floor(m / 16); m = m - b * 16; b = Math.floor(b + l * 30 + 0.5); if (b > 15) b = 15; $GPU_A[e + k] = ((b * 16 + m) * 256 + oc1) * 256 + oc2; k++;
      }
    }
    dnI++; n++;
  }
  if (dnI >= SLA[dnS]) {
    // ---- the boxes, from the last one to the first: what is in a box has a larger number than it
    while (n < 5000 && dnB > 0) {
      a = ((dnS - 1) * SLN + dnB - 1) * 14; k = 0;
      while (k < 2) {
        q = $GPU_B[a + 13 + k]; ux = 1000000; uy = ux; uz = ux; vx = -1000000; vy = vx; vz = vx;
        if (q > 0) { b = q * 14 - 14; m = 1; while (m <= 2) { if (m == 1 || $GPU_B[q * 14] != 0) { if ($GPU_B[b + 1] < ux) ux = $GPU_B[b + 1]; if ($GPU_B[b + 2] < uy) uy = $GPU_B[b + 2]; if ($GPU_B[b + 3] < uz) uz = $GPU_B[b + 3]; if ($GPU_B[b + 4] > vx) vx = $GPU_B[b + 4]; if ($GPU_B[b + 5] > vy) vy = $GPU_B[b + 5]; if ($GPU_B[b + 6] > vz) vz = $GPU_B[b + 6]; } b += 6; m++; } }
        if (q < 0) {
          c = Math.floor((0 - q) / 8); m = 0 - q - c * 8;
          while (m > 0) { b = c * 10; e = 0; while (e < 3) { x = $GPU_T[b + 1]; y = $GPU_T[b + 2]; z = $GPU_T[b + 3]; if (e > 0) { x += $GPU_T[b + 1 + e * 3]; y += $GPU_T[b + 2 + e * 3]; z += $GPU_T[b + 3 + e * 3]; } if (x < ux) ux = x; if (y < uy) uy = y; if (z < uz) uz = z; if (x > vx) vx = x; if (y > vy) vy = y; if (z > vz) vz = z; e++; } c++; m = m - 1; }
        }
        if (q != 0) { b = a + k * 6; $GPU_B[b + 1] = ux; $GPU_B[b + 2] = uy; $GPU_B[b + 3] = uz; $GPU_B[b + 4] = vx; $GPU_B[b + 5] = vy; $GPU_B[b + 6] = vz; }
        k++;
      }
      dnB = dnB - 1; n++;
    }
    if (dnB == 0) { dnS = 0; slU = 3; slV = 0; }
  }
}
