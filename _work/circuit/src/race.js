// ============================================================
// The driving line, how fast it can be taken, the cars that follow it, laps.
// ============================================================
// the line's points: x, z, how it bends (left > 0), how long the step to the next one is; how fast (m/s) each kind of car takes it: kind k from (k - 1) * NLINE
// (lnU: how the road bends up (> 0, a dip) or down (< 0, a brow), 1/m: over a brow a car is light)
let lnX = [], lnZ = [], lnK = [], lnL = [], lnV = [], lnU = [];
function lineMake() {
  lnX = []; lnZ = []; lnK = []; lnL = []; lnV = []; lnU = []; mpS = 0;
  let q = 1; LNB = []; while (q <= NCAR) { LNB.push(-1); q++; }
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
// where kind k's speeds begin in lnV (-1: not worked out yet)
let LNB = [];
function lineFor(ak) { if (LNB[ak] < 0) { LNB[ak] = lnV.length; lineSpeed(ak); } }
// ---- who is where: of every car the point of the line that is nearest, how far it is beside the line and where to it wants to be, how good its driver is, laps
// done, half of one seen, seconds it has been stuck; how far it has come; the grid's point it was at last
let aiI = [], aiO = [], aiG = [], aiQ = [], aiL = [], aiH = [], aiT = [], PRG = [], aiP = [];
// the race: laps to go, seconds since the start; the player: laps done, when this lap began, the last one, the best one; the place
let laps = 3, raT = 0, pLap = 0, pT0 = 0, pLast = 0, pBest = 0, pPos = 1, wrongT = 0, offT = 0, bad = 0;
function aiClear() { let i = 0; aiI = []; aiO = []; aiG = []; aiQ = []; aiL = []; aiH = []; aiT = []; PRG = []; aiP = []; while (i < NC) { aiI.push(1); aiO.push(0); aiG.push(0); aiQ.push(1); aiL.push(-1); aiH.push(0); aiT.push(0); PRG.push(0); aiP.push(NLINE - 3); i++; } }
// ---- a driver: steers for a place ahead on the line (aoff metres to its right), brakes in time, no faster than amax
function pilot(ac, adt, afast, aoff, amax) {
  let c = ac * 1, o = c * PSN - PSN, X = PS[o + 1], Z = PS[o + 3], fx = PS[o + 16], fz = PS[o + 18], vf = PS[o + 4] * fx + PS[o + 6] * fz, k = PS[o + 31], i = 0, j = -4, d = 0, x = 0, z = 0, t = 0, n = 0, a = 0, v = 0, best = 1000000, l = 0, s = 0;
  i = aiI[c]; while (j <= 12) { n = mod(i + j - 1 + NLINE, NLINE) + 1; x = lnX[n] - X; z = lnZ[n] - Z; d = x * x + z * z; if (d < best) { best = d; l = n; } j++; }
  i = l; aiI[c] = i; l = 5 + Math.abs(vf) * 0.32; j = i; d = 0; while (d < l) { d += lnL[j]; j = mod(j, NLINE) + 1; }
  n = mod(j, NLINE) + 1; a = lnL[j]; x = lnX[j] - X - (lnZ[n] - lnZ[j]) / a * aoff; z = lnZ[j] - Z + (lnX[n] - lnX[j]) / a * aoff; d = Math.sqrt(x * x + z * z); a = (x * fz - z * fx) / d;
  // (as a hand turns a wheel: no jumps)
  s = PS[o + 26]; t = atand(2 * (CWH[CKN[c] * 10 - 7] - CWH[CKN[c] * 10 - 2]) * a / d) * (1 + vf * vf * 0.00028); s += lim1((t - s) * (1 - 1 / (1 + adt * 26)), 220 * adt); PS[o + 26] = lim1(s, 32);
  v = lnV[LNB[k] + mod(i + Math.floor(vf * 0.06) - 1, NLINE) + 1] * afast; if (v > amax) v = amax;
  // (beside where it wants to be it slides or has been pushed: slower until it is back, or it would go on sliding with its foot down)
  d = Math.abs(aiO[c] - aoff); if (d > 1.6) { d = 1 - (d - 1.6) * 0.07; if (d < 0.6) d = 0.6; v = v * d; }
  t = 0; s = 0; if (vf < v) { t = (v - vf) * 0.9; if (t > 1) t = 1; } else { s = (vf - v - 0.2) * 0.5; if (s < 0) s = 0; if (s > 1) s = 1; }
  // (a foot takes its time as well)
  PS[o + 24] += lim1(t - PS[o + 24], adt * 9); PS[o + 25] += lim1(s - PS[o + 25], adt * 9);
}
// the player's car driven by itself (after the finish, X, the tests)
function autoDrive(adt, afast) { pilot(1, adt, afast, 0, 200); inS = PS[26]; inT = PS[24]; inB = PS[25]; }
// ---- the others' drivers: on the line as long as nobody is there; past who is slower on the side with more room
function aiStep(adt) {
  let c = 2, i = 0, v = 0, w = 0, d = 0, s = 0, o = 1, k = 0, m = 0, lo = 0, hi = 0, L = NLINE * LSTEP, b = 0;
  while (c <= NC) {
    i = aiI[c]; b = c * PSN - PSN; v = Math.sqrt(PS[b + 4] * PS[b + 4] + PS[b + 6] * PS[b + 6]); w = 200; m = 0; o = 1; lo = 1.1 - LEL[i] - LGR[i]; hi = LER[i] - LGR[i] - 1.1;
    while (o <= NC) {
      if (o != c) {
        s = PRG[o] - PRG[c]; s = s - L * Math.floor(s / L + 0.5); d = aiO[o]; k = Math.sqrt(PS[o * PSN - PSN + 4] * PS[o * PSN - PSN + 4] + PS[o * PSN - PSN + 6] * PS[o * PSN - PSN + 6]);
        if (s > 0 && s < 9 + (v - k) * 1.8 && Math.abs(d - aiO[c]) < 2.4) {
          // past it on the side with more room; until there is room, no faster than it
          if (d > (lo + hi) / 2) m = d - 2.8; else m = d + 2.8; if (m < lo) m = d + 2.8; if (m > hi) m = d - 2.8; if (s < 8 && k - (8 - s) * 0.6 < w) w = k - (8 - s) * 0.6;
        } else if (Math.abs(s) < 6 && Math.abs(d - m) < 2.5) { if (aiO[c] > d) m = d + 2.6; else m = d - 2.6; }
      }
      o++;
    }
    if (m < lo) m = lo; if (m > hi) m = hi; d = 1.2 + v * 0.05; aiG[c] += lim1(m - aiG[c], d * adt);
    pilot(c, adt, aiQ[c], aiG[c], w);
    // (stuck, off the road, on its roof: back on the line, once nobody is there)
    if (v < 1.5 || Math.abs(aiO[c]) > 16 || PS[b + 14] < 0.4) aiT[c] += adt; else aiT[c] = 0;
    if (aiT[c] > 3.5 && state == 3) { k = 0; o = 1; while (o <= NC) { if (o != c) { s = PRG[o] - PRG[c]; s = s - L * Math.floor(s / L + 0.5); if (Math.abs(s) < 14) k = 1; } o++; } if (k == 0) { carReset(c, i - 2, LGR[i]); carMend(c); aiT[c] = 0; aiG[c] = 0; } }
    c++;
  }
}
// ---- everybody's laps, and the order
function lapStep(adt) {
  let c = 1, k = 0, a = 0, p = 0, b = 0;
  while (c <= NC) {
    b = c * PSN - PSN; roadAt(PS[b + 1], PS[b + 3]); k = rdK; p = aiP[c]; aiO[c] = rdL - LGR[k + 1];
    if (k > NLINE * 0.4 && k < NLINE * 0.6) aiH[c] = 1;
    if (p > NLINE * 0.9 && k < NLINE * 0.1) {
      if (aiH[c] == 1 || aiL[c] < 0) { aiL[c] += 1; if (c == 1) { if (aiL[c] > 0) { pLast = raT - pT0; if (bad == 0 && (pBest == 0 || pLast < pBest)) pBest = pLast; } pT0 = raT; bad = 0; } aiH[c] = 0; }
    } else if (p < NLINE * 0.1 && k > NLINE * 0.9 && aiH[c] == 0 && aiL[c] == 0) aiL[c] = -1;
    if (Math.abs(k - aiI[c]) > 20 && Math.abs(k - aiI[c]) < NLINE - 20) aiI[c] = k + 1;
    aiP[c] = k; PRG[c] = (aiL[c] + 1 + k / NLINE) * NLINE * LSTEP + rdA; c++;
  }
  roadAt(PS[1], PS[3]); pLap = aiL[1]; pPos = 1; c = 2; while (c <= NC) { if (PRG[c] > PRG[1]) pPos++; c++; }
  // the wrong way round? off the road with all four?
  k = rdK; a = vU * (PS[16] * $GPU_K[k * TKN + 3] + PS[18] * $GPU_K[k * TKN + 4]); if (a < -3) wrongT += adt; else wrongT = 0;
  if (wK[1] > 1 && wK[2] > 1 && wK[3] > 1 && wK[4] > 1) { offT += adt; bad = 1; } else offT = 0;
}
// all on the grid: the player is the anum-th
function gridSet(anum, acars) {
  let n = 0, i = 2, k = 0, la = 0, c = 0;
  aiClear();
  while (n < acars) {
    // (the places are painted on the asphalt: 8 m apart, left and right in turn)
    k = Math.floor((0 - 6.4 - 8 * n) / LSTEP + 0.5); la = -2.6; if (mod(n, 2) == 1) la = 2.6; if (n + 1 == anum) c = 1; else { c = i; aiQ[c] = (0.9 + 0.012 * (acars - n)) * MPS[mapN * MPN - MPN + 20]; i++; }
    carReset(c, k, la); aiI[c] = mod(k + NLINE, NLINE) + 1; aiO[c] = la - LGR[aiI[c]]; aiG[c] = aiO[c]; n++;
  }
  raT = 0; pT0 = 0; pLast = 0; bad = 0; offT = 0; wrongT = 0; phOut(); lapStep(0.001);
}
