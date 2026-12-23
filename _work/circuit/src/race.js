// ============================================================
// The driving line, how fast it can be taken, the cars that follow it, laps.
// ============================================================
// the line's points: x, z, how it bends (left > 0), how long the step to the next one is; how fast (m/s) each kind of car takes it: kind k from (k - 1) * NLINE
// (lnU: how the road bends up (> 0, a dip) or down (< 0, a brow), 1/m: over a brow a car is light)
let lnX = [], lnZ = [], lnK = [], lnL = [], lnV = [], lnU = [];
function lineMake() {
  lnX = []; lnZ = []; lnK = []; lnL = []; lnV = []; lnU = []; mpS = 0;
  let q = 1; while (q <= 5) { LNB[q] = -1; q++; }
  let i = 0, a = 0, b = 0, c = 0, x1 = 0, z1 = 0, x2 = 0, z2 = 0, r = 0, g = 0;
  while (i < NLINE) { lnX.push($GPU_K[i * TKN + 1] - $GPU_K[i * TKN + 4] * LGR[i + 1]); lnZ.push($GPU_K[i * TKN + 2] + $GPU_K[i * TKN + 3] * LGR[i + 1]); lnK.push(0); lnL.push(0); i++; }
  r = 0;
  while (r < 6) {
    // (evened out a little: the hand that drew it shakes)
    i = 1; TMP = [];
    while (i <= NLINE) { a = mod(i - 2 + NLINE, NLINE) + 1; b = mod(i, NLINE) + 1; TMP.push((lnX[a] + 2 * lnX[i] + lnX[b]) / 4); TMP.push((lnZ[a] + 2 * lnZ[i] + lnZ[b]) / 4); i++; }
    i = 1; while (i <= NLINE) { lnX[i] = TMP[2 * i - 1]; lnZ[i] = TMP[2 * i]; i++; }
    r++;
  }
  i = 1; TMP = [];
  while (i <= NLINE) {
    a = mod(i - 5 + NLINE, NLINE) + 1; b = mod(i + 3, NLINE) + 1; x1 = lnX[i] - lnX[a]; z1 = lnZ[i] - lnZ[a]; x2 = lnX[b] - lnX[i]; z2 = lnZ[b] - lnZ[i]; r = Math.sqrt(x1 * x1 + z1 * z1); g = Math.sqrt(x2 * x2 + z2 * z2);
    // (to the left is towards (z, -x) of the way there)
    c = (x2 * z1 - z2 * x1) / (r * g); lnK[i] = asind(clampS(c)) / 57.29578 / ((r + g) / 2); b = mod(i, NLINE) + 1; x2 = lnX[b] - lnX[i]; z2 = lnZ[b] - lnZ[i]; lnL[i] = Math.sqrt(x2 * x2 + z2 * z2);
    a = mod(i - 6 + NLINE, NLINE); b = mod(i + 4, NLINE); c = ($GPU_K[a * TKN + 5] - 2 * $GPU_K[i * TKN - TKN + 5] + $GPU_K[b * TKN + 5]) / 100; if (c > 0.012) c = 0.012; if (c < -0.03) c = -0.03; lnU.push(c); i++;
  }
}
// how fast car kind ak can go everywhere: by its grip and what presses it down, then braking in time, then what its engine gives
function lineSpeed(ak) {
  let k = ak * 1, b = lnV.length, i = 1, j = 0, v = 0, mu = sMU[k] * 0.97, m = sMA[k], a = 0, g = 0, n = 0, s = 0, f = 0, bk = 0, c = 0;
  while (i <= NLINE) {
    // (the sharpest bend within ten metres: no car turns from one side to the other at once)
    c = 0; j = -5; while (j <= 5) { a = Math.abs(lnK[mod(i - 1 + j + NLINE, NLINE) + 1]); if (a > c) c = a; j++; }
    bk = $GPU_K[i * TKN - TKN + 6]; if (lnK[i] > 0) bk = 0 - bk; bk = 0 - bk;
    g = 9.81 * (mu + bk); v = c - mu * sCL[k] / m - mu * lnU[i]; if (v < 0.0005) v = 110; else { v = Math.sqrt(g / v); if (v > 110) v = 110; }
    // (and never so fast over a brow that the wheels hardly touch)
    if (lnU[i] < -0.001) { a = Math.sqrt(7 / (0 - lnU[i])); if (v > a) v = a; }
    lnV.push(v); i++;
  }
  n = 0;
  while (n < 2) {
    i = NLINE;
    while (i >= 1) {
      j = mod(i, NLINE) + 1; s = ($GPU_K[j * TKN - TKN + 5] - $GPU_K[i * TKN - TKN + 5]) / lnL[i]; v = lnV[b + j]; a = mu + (sCL[k] / m + lnU[i]) * v * v * mu / 9.81; if (a < 0.2) a = 0.2; if (a > sBK[k]) a = sBK[k]; f = v * v * Math.abs(lnK[i]) / (9.81 * a); if (f > 0.95) f = 0.95; f = Math.sqrt(1 - f * f);
      a = (a * f * 0.9 + s) * 9.81 + sCD[k] * v * v / m; if (a < 0.5) a = 0.5; v = Math.sqrt(v * v + 2 * a * lnL[i]); if (v < lnV[b + i]) lnV[b + i] = v; i = i - 1;
    }
    i = 1;
    while (i <= NLINE) {
      j = mod(i, NLINE) + 1; v = lnV[b + i]; s = ($GPU_K[j * TKN - TKN + 5] - $GPU_K[i * TKN - TKN + 5]) / lnL[i];
      a = pull(k, v); g = (mu * 9.81 + (sCL[k] / m + lnU[i]) * v * v * mu) * (1 - sFR[k] + s4W[k] * 0.9 + 0.08); f = v * v * Math.abs(lnK[i]) / (9.81 * mu + sCL[k] / m * v * v * mu); if (f > 0.98) f = 0.98; f = Math.sqrt(1 - f * f); if (a > g * f) a = g * f;
      a -= s * 9.81 + sCD[k] * v * v / m + 0.15; v = v * v + 2 * a * lnL[i]; if (v < 25) v = 25; v = Math.sqrt(v); if (v < lnV[b + j]) lnV[b + j] = v; i++;
    }
    n++;
  }
}
// what the engine gives at av m/s in the best gear (m/s2)
function pull(ak, av) {
  let k = ak * 1, g = 1, r = CWH[ak * 10 - 1], n = 0, best = 0, t = 0;
  while (g <= sNG[k]) { n = av / r * sGR[k * 8 - 8 + g] * sFD[k] * 9.5493; if (n < 2500 && g == 1) n = 2500; if (n < sRD[k]) { t = torqueAt(k, n) * sGR[k * 8 - 8 + g] * sFD[k] * 0.9 / r; if (t > best) best = t; } g++; }
  return best / sMA[k];
}
// ---- a driver for the player's car (the title's picture, the tests): steers for a place ahead on the line, brakes in time
let auI = 0;
// how much of the grip bends the car's way already

function autoDrive(adt, afast) {
  let i = 0, j = 0, d = 0, x = 0, z = 0, t = 0, n = 0, a = 0, v = 0, b = (vK - 1) * NLINE, best = 1000000, l = 0;
  roadAt(vX, vZ); i = rdK + 1; j = -6;
  while (j <= 12) { n = mod(i + j - 1 + NLINE, NLINE) + 1; x = lnX[n] - vX; z = lnZ[n] - vZ; d = x * x + z * z; if (d < best) { best = d; auI = n; } j++; }
  l = 5 + Math.abs(vU) * 0.32; j = auI; d = 0; while (d < l) { d += lnL[j]; j = mod(j, NLINE) + 1; }
  x = lnX[j] - vX; z = lnZ[j] - vZ; d = Math.sqrt(x * x + z * z); a = (x * cosd(vYaw) - z * sind(vYaw)) / d; n = CWH[vK * 10 - 7] - CWH[vK * 10 - 2];
  t = atand(2 * n * a / d) * (1 + vU * vU * 0.00028); t += (t - inS) * 0;
  a = 260 * adt; if (t > inS + a) t = inS + a; if (t < inS - a) t = inS - a; inS = t; if (inS > 32) inS = 32; if (inS < -32) inS = -32;
  j = mod(auI + Math.floor(vU * 0.06) - 1, NLINE) + 1; v = lnV[LNB[vK] + j] * afast;
  // (beside the line it slides or has been pushed: slower until it is back, or it would go on sliding with its foot down)
  d = Math.sqrt(best); if (d > 1.6) { d = 1 - (d - 1.6) * 0.07; if (d < 0.6) d = 0.6; v = v * d; }
  inT = 0; inB = 0; if (vU < v) { inT = (v - vU) * 0.9; if (inT > 1) inT = 1; } else { inB = (vU - v - 0.2) * 0.5; if (inB < 0) inB = 0; if (inB > 1) inB = 1; }
}
// where kind k's speeds begin in lnV (-1: not worked out yet)
let LNB = [-1, -1, -1, -1, -1];
function lineFor(ak) { if (LNB[ak] < 0) { LNB[ak] = lnV.length; lineSpeed(ak); } }
// ---- the other cars (2 .. NC): which point of the line, metres on from it, m/s, metres beside the line and where to, how good, laps, brakes
let aiI = [0], aiM = [0], aiV = [0], aiO = [0], aiG = [0], aiQ = [1], aiL = [0], aiB = [0], aiT = [0], aiY = [0];
// the race: laps to go, seconds since the start; the player: laps done, half of one seen, this lap since, the last one, the best one; the place; order of all
let laps = 3, raT = 0, pLap = 0, pHalf = 0, pT0 = 0, pLast = 0, pBest = 0, pPos = 1, pPrev = 0, wrongT = 0, offT = 0, bad = 0, ORD = [], PRG = [];
function aiNew(ak, ag) {
  aiI.push(1); aiM.push(0); aiV.push(0); aiO.push(0); aiG.push(0); aiQ.push(ag * 1); aiL.push(0); aiB.push(0); aiT.push(0); aiY.push(0);
}
function aiClear() { aiI = []; aiM = []; aiV = []; aiO = []; aiG = []; aiQ = []; aiL = []; aiB = []; aiT = []; aiY = []; aiI.push(0); aiM.push(0); aiV.push(0); aiO.push(0); aiG.push(0); aiQ.push(1); aiL.push(0); aiB.push(0); aiT.push(0); aiY.push(0); }
function aiPut(ac, adt) {
  // car c where it is on its way
  let c = ac * 1, i = aiI[c], j = mod(i, NLINE) + 1, k = mod(i + 1, NLINE) + 1, l = mod(i + 2, NLINE) + 1, f = aiM[c] / lnL[i], x = 0, z = 0, x1 = 0, z1 = 0, x2 = 0, z2 = 0, d = 0, b = i * TKN - TKN, r = 0, q = 0, n = 0;
  x = lnX[i] + (lnX[j] - lnX[i]) * f; z = lnZ[i] + (lnZ[j] - lnZ[i]) * f;
  r = mod(i + NLINE - 3, NLINE) + 1; x1 = lnX[k] - lnX[r]; z1 = lnZ[k] - lnZ[r]; r = mod(r, NLINE) + 1; x2 = lnX[l] - lnX[r]; z2 = lnZ[l] - lnZ[r]; x1 += (x2 - x1) * f; z1 += (z2 - z1) * f; d = Math.sqrt(x1 * x1 + z1 * z1); x1 = x1 / d; z1 = z1 / d;
  CPX[c] = x - z1 * aiO[c]; CPZ[c] = z + x1 * aiO[c]; CPY[c] = groundAt(CPX[c], CPZ[c]) + 0.005;
  q = atand(x1 / (z1 + 0.0000001)); if (z1 < 0) q += 180;
  // (it leans, and it turns in a little more than it goes; ahead of a move to the side it turns there)
  d = lnK[i] * aiV[c] * aiV[c]; r = aiV[c]; if (r < 4) r = 4; q += clampS(d / 12) * 2.2 - aiT[c] / r * 50;
  aiY[c] = q; x = 0.0032 * aiB[c]; z = 0 - 0.0035 * d;
  carTurn(c, q, gsX + x1 * x + z1 * z, gsZ + z1 * x - x1 * z);
  n = c * 4 - 3; k = CKN[c]; q = atand(lnK[i] * 2.6) + clampS(0 - d / 14) * 1.5 - aiT[c] / r * 40; WST[n] = q; WST[n + 1] = q;
  d = aiV[c] * adt * 57.29578; WRO[n] = mod(WRO[n] + d / CWH[k * 10 - 6] , 360); WRO[n + 1] = WRO[n]; WRO[n + 2] = mod(WRO[n + 2] + d / CWH[k * 10 - 1], 360); WRO[n + 3] = WRO[n + 2];
  CBL[c] = 0; if (aiB[c] < -2.5) CBL[c] = 9;
}
function aiStep(adt, ago) {
  let c = 2, i = 0, v = 0, w = 0, a = 0, b = 0, j = 0, d = 0, s = 0, o = 0, k = 0, m = 0, gap = 0, lo = 0, hi = 0;
  b = LNB[vK];
  while (c <= NC) {
    i = aiI[c];
    if (ago == 1) {
      v = aiV[c]; j = mod(i + Math.floor(v * 0.05), NLINE) + 1; w = lnV[b + j] * aiQ[c]; m = aiG[c];
      // who is in the way?
      o = 1;
      while (o <= NC) {
        if (o != c) {
          s = PRG[o] - PRG[c]; if (s < -NLINE * LSTEP / 2) s += NLINE * LSTEP; if (s > NLINE * LSTEP / 2) s -= NLINE * LSTEP;
          if (o == 1) { d = rdL - LGR[mod(rdK, NLINE) + 1]; k = vU; } else { d = aiO[o]; k = aiV[o]; }
          if (s > 0 && s < 9 + (v - k) * 1.6 && Math.abs(d - aiO[c]) < 2.35) {
            // past it on the side with more room; until there is room, no faster than it
            lo = 0 - LEL[i] - LGR[i] + 1.1; hi = LER[i] - LGR[i] - 1.1;
            if (d > (lo + hi) / 2) m = d - 2.7; else m = d + 2.7;
            if (m < lo) m = d + 2.7; if (m > hi) m = d - 2.7; if (s < 7.5 && k < w) w = k - (7.5 - s) * 0.6;
          } else if (Math.abs(s) < 6 && Math.abs(d - m) < 2.35) { if (aiO[c] > d) m = d + 2.5; else m = d - 2.5; }
        }
        o++;
      }
      lo = 0 - LEL[i] - LGR[i] + 0.7; hi = LER[i] - LGR[i] - 0.7; if (m < lo) m = lo; if (m > hi) m = hi;
      // (back to the line when nobody is there any more)
      aiG[c] = m * (1 - adt * 0.8);
      a = pull(vK, v) * 0.98; if (a > sMU[vK] * 6.5) a = sMU[vK] * 6.5; a -= sCD[vK] * v * v / sMA[vK]; if (w > v + a * adt) a = a; else { a = (w - v) / adt; if (a < 0 - sBK[vK] * 9.5) a = 0 - sBK[vK] * 9.5; }
      aiB[c] += (a - aiB[c]) * adt * 8; v += a * adt; if (v < 0) v = 0; aiV[c] = v;
      d = (m - aiO[c]) * 1.2; k = 0.4 + v * 0.045; if (d > k) d = k; if (d < 0 - k) d = 0 - k; aiT[c] += (d - aiT[c]) * adt * 5; aiO[c] += aiT[c] * adt;
      aiM[c] += v * adt;
      while (aiM[c] >= lnL[aiI[c]]) { aiM[c] -= lnL[aiI[c]]; aiI[c] = mod(aiI[c], NLINE) + 1; if (aiI[c] == 1) aiL[c] += 1; }
    }
    PRG[c] = ((aiI[c] - 1) + aiM[c] / lnL[aiI[c]]) * LSTEP + aiL[c] * NLINE * LSTEP;
    aiPut(c, adt);
    c++;
  }
}
// ---- cars against cars: two round things each, one behind the other
function carsHit() {
  let c = 2, i = 0, j = 0, x = 0, z = 0, d = 0, nx = 0, nz = 0, p = 0, vx = 0, vz = 0, wx = 0, wz = 0, vn = 0, J = 0, m = sMA[vK], q = 0, sy = sind(vYaw), cy = cosd(vYaw), b = 0, s = 0, t = 0, rx = 0, rz = 0, k = 0;
  while (c <= NC) {
    if (Math.abs(CPX[c] - vX) < 6 && Math.abs(CPZ[c] - vZ) < 6) {
      b = c * 9 - 9; i = 0;
      while (i < 4) {
        s = 1.2; if (mod(i, 2) == 1) s = -1.2; t = 1.2; if (i > 1) t = -1.2; rx = sy * s; rz = cy * s;
        x = vX + rx - CPX[c] - CRO[b + 7] * t; z = vZ + rz - CPZ[c] - CRO[b + 9] * t; d = Math.sqrt(x * x + z * z);
        if (d < 1.92 && d > 0.01) {
          nx = x / d; nz = z / d; p = 1.92 - d; vX += nx * p * 0.6; vZ += nz * p * 0.6;
          // (the other one goes to the side as far as its way lets it)
          q = 0 - (nx * (0 - CRO[b + 9]) + nz * CRO[b + 7]) * p * 0.7; aiO[c] += q; aiG[c] = aiO[c];
          vx = vU * sy + vV * cy; vz = vU * cy - vV * sy; wx = CRO[b + 7] * aiV[c]; wz = CRO[b + 9] * aiV[c]; vn = (vx - wx) * nx + (vz - wz) * nz;
          if (vn < 0) {
            J = 0 - 1.15 * vn * m / 2; vx += J * nx / m; vz += J * nz / m; vU = vx * sy + vz * cy; vV = vx * cy - vz * sy; k = rz * nx - rx * nz; vR += k * J / (m * 1.75) * 0.6;
            aiV[c] -= J / m * (nx * CRO[b + 7] + nz * CRO[b + 9]); if (aiV[c] < 0) aiV[c] = 0; aiT[c] -= J / m * (nz * CRO[b + 7] - nx * CRO[b + 9]) * 0.7; if (0 - vn > hitV) hitV = 0 - vn;
          }
        }
        i++;
      }
    }
    c++;
  }
}
// ---- the player's laps, and the order of all
function lapStep(adt) {
  let c = 2, k = 0, a = 0;
  roadAt(vX, vZ); k = rdK;
  if (k > NLINE * 0.4 && k < NLINE * 0.6) pHalf = 1;
  if (pPrev > NLINE * 0.9 && k < NLINE * 0.1) {
    if (pHalf == 1) { pLast = raT - pT0; if (bad == 0 && (pBest == 0 || pLast < pBest)) pBest = pLast; pLap++; pT0 = raT; pHalf = 0; bad = 0; } else if (pLap < 0) { pLap = 0; pT0 = raT; }
  } else if (pPrev < NLINE * 0.1 && k > NLINE * 0.9 && pHalf == 0) { if (pLap == 0) pLap = -1; }
  pPrev = k;
  PRG[1] = (pLap + 1 + k / NLINE) * NLINE * LSTEP + rdA; if (pLap < 0) PRG[1] = k * LSTEP + rdA;
  pPos = 1; while (c <= NC) { if (PRG[c] > PRG[1]) pPos++; c++; }
  // the wrong way round? off the road with all four?
  a = vU * (sind(vYaw) * $GPU_K[k * TKN + 3] + cosd(vYaw) * $GPU_K[k * TKN + 4]); if (a < -3) wrongT += adt; else wrongT = 0;
  if (wK[1] > 1 && wK[2] > 1 && wK[3] > 1 && wK[4] > 1) { offT += adt; bad = 1; } else offT = 0;
}
// all on the grid: the player is the anum-th
function gridSet(anum, acars) {
  let n = 0, i = 2, k = 0, s = 0, la = 0, c = 0, j = 0;
  aiClear(); ORD = []; PRG = []; while (PRG.length <= NC) PRG.push(0);
  while (n < acars) {
    // (the places are painted on the asphalt: 8 m apart, left and right in turn)
    s = 0 - 6.4 - 8 * n; la = -2.6; if (mod(n, 2) == 1) la = 2.6; k = Math.floor(s / LSTEP + 0.5);
    if (n + 1 == anum) carReset(vK, k, la);
    else { c = i; aiNew(CKN[c], (0.9 + 0.012 * (acars - n)) * MPS[mapN * MPN - MPN + 20]); aiI[c] = mod(k + NLINE, NLINE) + 1; aiO[c] = la - LGR[aiI[c]]; aiG[c] = aiO[c]; aiL[c] = 0; i++; }
    n++;
  }
  raT = 0; pLap = -1; pHalf = 0; pT0 = 0; pLast = 0; pPos = anum; pPrev = NLINE - 3; bad = 0; offT = 0; wrongT = 0; aiStep(0.001, 0); lapStep(0.001);
}
