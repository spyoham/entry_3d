// ============================================================
// The driving line, how fast it can be taken, the cars that follow it, laps.
// ============================================================
// the line's points: x, z, how it bends (left > 0), how long the step to the next one is; how fast (m/s) each kind of car takes it: kind k from (k - 1) * NLINE
// (lnU: how the road bends up (> 0, a dip) or down (< 0, a brow), 1/m: over a brow a car is light)
// (lnS: which way the next bend goes, 1 left, -1 right; lnD: how many metres until it begins, 0 in it)
let lnX = [], lnZ = [], lnK = [], lnL = [], lnV = [], lnU = [], lnS = [], lnD = [];
function lineMake() {
  lnX = []; lnZ = []; lnK = []; lnL = []; lnV = []; lnU = []; lnS = []; lnD = []; mpS = 0;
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
    a = mod(i - 6 + NLINE, NLINE); b = mod(i + 4, NLINE); c = ($GPU_K[a * TKN + 5] - 2 * $GPU_K[i * TKN - TKN + 5] + $GPU_K[b * TKN + 5]) / 100; if (c > 0.012) c = 0.012; if (c < -0.03) c = -0.03; lnU.push(c); lnS.push(0); lnD.push(0); i++;
  }
  i = 2 * NLINE; r = 1; g = 0; while (i > 0) { a = mod(i - 1, NLINE) + 1; g += lnL[a]; if (Math.abs(lnK[a]) > 0.0065) { g = 0; r = 1; if (lnK[a] < 0) r = -1; } lnS[a] = r; lnD[a] = g; i = i - 1; }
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
      // (a little more than its engine gives: on a straight the engine and somebody's slipstream are to be the limit, not the driver)
      a = pull(k, v) * 1.15 + 0.6; g = (mu * 9.81 + (sCL[k] / m + lnU[i]) * v * v * mu) * (1 - sFR[k] + s4W[k] * 0.9 + 0.08); f = v * v * Math.abs(lnK[i]) / (9.81 * mu + sCL[k] / m * v * v * mu); if (f > 0.98) f = 0.98; f = Math.sqrt(1 - f * f); if (a > g * f) a = g * f;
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
// ---- what each driver is like. One for each kind of car, DRS numbers: 1 how bold (0 .. 1: how small a gap is enough, how near it sits, how little room it leaves), 2 how
// much it covers the inside when somebody comes, 3 how fast in bends, 4 how much later it brakes when it attacks, 5 how often it brakes too late, 6 how much being held up
// or hit heats it, 7 how long it waits in the slipstream before it pulls out, 8 how much it likes the outside, 9 how long it takes to make up its mind (s)
const DRS = 9;
let DRV = [1, 0.25, 0.994, 0.075, 0.7, 0.4, 0.2, 0.6, 0.14,
  0.65, 0.4, 0.998, 0.04, 0.15, 0.2, 1, 1, 0.13,
  0.35, 0.1, 1.005, 0.014, 0.02, 0, 0.6, 0.2, 0.24,
  0.4, 1.5, 0.991, 0.018, 0.12, 0.1, 0.4, 0.1, 0.17,
  0.7, 0.8, 0.997, 0.055, 1.8, 1, 0.2, 0.5, 0.11,
  0.95, 0.2, 0.996, 0.07, 0.8, 0.5, 0.1, 0.7, 0.13,
  0.7, 0.45, 0.998, 0.035, 0.2, 0.3, 0.9, 0.9, 0.12,
  0.4, 0.15, 1.004, 0.016, 0.03, 0, 0.7, 0.2, 0.22,
  0.45, 1.4, 0.992, 0.015, 0.1, 0.15, 0.5, 0.15, 0.18,
  0.75, 0.7, 0.996, 0.06, 2, 0.9, 0.3, 0.6, 0.12];
let DRN = ['돌격', '여우', '냉정', '철벽', '욱함'];
// of every car: the way beside the line it has chosen, until it thinks again (s), how heated it is (0 .. 1), how much longer it brakes too late (s)
let aiM = [], aiW = [], aiF = [], aiE = [];
// the race: laps to go, seconds since the start; the player: laps done, when this lap began, the last one, the best one; the place
let laps = 3, raT = 0, pLap = 0, pT0 = 0, pLast = 0, pBest = 0, pPos = 1, wrongT = 0, offT = 0, bad = 0;
function aiClear() { let i = 0; aiI = []; aiO = []; aiG = []; aiQ = []; aiL = []; aiH = []; aiT = []; PRG = []; aiP = []; aiM = []; aiW = []; aiF = []; aiE = []; while (i < NC) { aiM.push(0); aiW.push(0); aiF.push(0); aiE.push(0); aiI.push(1); aiO.push(0); aiG.push(0); aiQ.push(1); aiL.push(-1); aiH.push(0); aiT.push(0); PRG.push(0); aiP.push(NLINE - 3); i++; } }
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
function autoDrive(adt, afast) { aiQ[1] = afast * 1; aiStep(adt, 1, 1); inS = PS[26]; inT = PS[24]; inB = PS[25]; }
// how far car ao is ahead of car ac (m)
function ahead(ao, ac) { let s = PRG[ao] - PRG[ac]; return s - NLINE * LSTEP * Math.floor(s / (NLINE * LSTEP) + 0.5); }
// ---- which way? Ten ways beside each other are weighed: what the line loses, who is in the way or beside it, the next bend's inside, who comes from behind
function aiThink(ac, av, alo, ahi, abold) {
  let c = ac * 1, t = CKN[c] * DRS - DRS, i = aiI[c], sd = lnS[i], dc = lnD[i], j = 0, o = 1, m = 0, e = 0, s = 0, d = 0, x = 0, q = 0, k = 0, near = 0, best = 1000, bm = 0, w = 2.6 - 0.5 * abold, home = 0.5 * sind(raT * 17 + c * 77);
  near = 1 - dc / 150; if (near < 0) near = 0;
  while (j < 10) {
    m = alo + (ahi - alo) * j / 7; e = 0; if (j == 8) m = home; if (j == 9) { m = aiM[c]; e = -0.22; }
    if (m >= alo - 0.01 && m <= ahi + 0.01) {
      // (q: how far it is towards the outside of the next bend)
      q = m * sd; e += Math.abs(m - home) * 0.11; if (q > 0) e += q * near * 0.3 * (1 - 0.7 * DRV[t + 8]); else e -= q * near * 0.07;
      o = 1;
      while (o <= NC) {
        if (o != c) {
          s = ahead(o, c); d = aiO[o]; x = Math.abs(m - d); q = Math.abs(m - aiG[o]); if (q < x) x = q; k = av - Math.sqrt(PS[o * PSN - PSN + 4] * PS[o * PSN - PSN + 4] + PS[o * PSN - PSN + 6] * PS[o * PSN - PSN + 6]);
          if (Math.abs(s) < 5.4) { if (x < w) e += (w - x) * 5; if ((m - d) * (aiO[c] - d) < 0) e += 8; }
          else if (s > 0) {
            // somebody ahead: the bolder, the sooner it wants to be beside it; the sly one stays in its slipstream until the bend comes
            q = 13 + 14 * abold + k * 2.2;
            if (s < q && x < 2.3) { q = (1.2 - s / q) * (0.1 + 2.5 * abold); if (dc > 130 && k < 5 && s > 7) q = q * (1 - 0.9 * DRV[t + 7]); e += q * (1.3 - x * 0.35); }
            // (into the inside at the last moment: not everybody dares)
            else if (s < 11 && dc < 35 && (m - d) * sd < 0) e += (1 - abold) * 1.5;
          } else if (k < -5 && s > k * 1.8) { if (x < 2.6) e += 5; }
          else if (s > -20 && k < 3 && dc < 320 && dc > 12) {
            // somebody comes: shut the inside, and the way it has taken
            q = DRV[t + 2] * (1 + s / 26); k = m * sd; if (k < -1.2 && k > -3.6) e -= q * 1.1; if (x < 1.3) e -= q * 0.7;
          }
        }
        o++;
      }
      if (e < best) { best = e; bm = m; }
    }
    j++;
  }
  aiM[c] = bm * 1;
}
// ---- the drivers of the cars from the afirst-th to the alast-th
function aiStep(adt, afirst, alast) {
  let c = afirst * 1, i = 0, j = 0, v = 0, w = 0, d = 0, s = 0, o = 1, k = 0, m = 0, lo = 0, hi = 0, b = 0, t = 0, ag = 0, f = 0, sd = 0, g = 0, held = 0, q = 0, near = 0, late = 0;
  while (c <= alast) {
    i = aiI[c]; b = c * PSN - PSN; t = CKN[c] * DRS - DRS; v = Math.sqrt(PS[b + 4] * PS[b + 4] + PS[b + 6] * PS[b + 6]); w = 200; held = 0; near = 1000; late = 0;
    ag = DRV[t + 1] + aiF[c] * DRV[t + 6] * 0.5; if (ag > 1.2) ag = 1.2; sd = lnS[i];
    // (the room there is, here and where it will be soon)
    lo = -30; hi = 30; k = 0; while (k < 3) { j = mod(i - 1 + Math.floor(v * 0.3 * k), NLINE) + 1; d = 1.1 - LEL[j] - LGR[j]; if (d > lo) lo = d; d = LER[j] - LGR[j] - 1.1; if (d < hi) hi = d; k++; }
    // (Laguna Seca's pit wall stands on the asphalt beside the start)
    if (mapN == 1 && (i < 95 || i > 1720)) lo += 2;
    if (lo > 0) lo = 0; if (hi < 0) hi = 0;
    aiW[c] -= adt; if (aiW[c] <= 0) { aiW[c] = DRV[t + 9] * (0.7 + rand(0, 60) / 100); aiThink(c, v, lo, hi, ag); }
    m = aiM[c]; if (m < lo) m = lo; if (m > hi) m = hi;
    f = aiQ[c] * DRV[t + 3] * (1 - 0.006 * Math.abs(m)); o = 1;
    while (o <= NC) {
      if (o != c) {
        s = ahead(o, c); d = aiO[o]; k = Math.sqrt(PS[o * PSN - PSN + 4] * PS[o * PSN - PSN + 4] + PS[o * PSN - PSN + 6] * PS[o * PSN - PSN + 6]); g = aiO[c] - d;
        if (Math.abs(s) < 5.4 && Math.abs(g) > 1.2) {
          // beside somebody: as much room as it is ready to leave
          j = 2.65 - 0.4 * ag; q = aiG[o]; if (g > 0) { if (q < d) q = d; if (m < q + j) m = q + j; } else { if (q > d) q = d; if (m > q - j) m = q - j; }
          // (no room there: the one that is not ahead gives way)
          if ((m > hi + 0.3 || m < lo - 0.3) && s > -1 && k - 0.8 < w) w = k - 0.8;
        } else if (s > 0 && s < 60) {
          // behind somebody (or soon to be): as near as it dares; while the other one brakes there is less left to brake with
          if (Math.abs(g) < 2.1 || (s < 9 + (v - k) * 1.8 && Math.abs(m - aiG[o]) < 2)) { j = 8.5 - 3.2 * ag; if (j < 5.2) j = 5.2; q = 3 + 3 * ag; if (PS[o * PSN - PSN + 25] > 0.3) q = 3; if (s < j) k -= (j - s) * 0.9; else k += Math.sqrt(2 * q * (s - j)); if (k < w) w = k; if (s < 14) held = 1; }
        }
        if (s > 0 && s < near) near = s;
        // an attack: later on the brakes
        if (s > -3 && s < 20 && Math.abs(m - d) > 1.6) { q = DRV[t + 4] * 0.4 + 0.008; if (lnD[i] < 110) q = DRV[t + 4]; if (q > late) late = q; }
        // (somebody at its tail: more mistakes)
        if (s < 0 && s > -12) held += 2;
      }
      o++;
    }
    // (back from the grass: to the road's edge first, not across everybody)
    if (m < lo || aiO[c] < lo - 1) m = lo; if (m > hi || aiO[c] > hi + 1) m = hi;
    f += late;
    // (somebody to catch: it pushes; nobody there: it looks after its tyres)
    if (near < 25) f += 0.012; else if (near < 250) f += 0.032; else if (near > 900) f -= 0.01;
    if (mod(held, 2) == 1) aiF[c] += adt * 0.12; else aiF[c] -= adt * 0.08; if (aiF[c] < 0) aiF[c] = 0; if (aiF[c] > 1) aiF[c] = 1;
    if (f > 0.985) f = 0.985; if (aiE[c] > 0) { aiE[c] -= adt; f += 0.065; } else if (PS[b + 25] > 0.6 && v > 25) { k = 0.02; if (held > 1) k = 0.07; if (rand(0, 10000) < 10000 * adt * k * DRV[t + 5]) aiE[c] = 1.1; }
    // (nobody lets the clutch go at the very moment the lights go out)
    if (raT < DRV[t + 9] * 1.6 && state == 3) w = 0;
    // (in a bend it cannot go further in as fast as it can go out; and what it steers for is never far from where it is)
    d = 1.4 + v * (0.05 + 0.02 * ag); if (lnD[i] == 0 && (m - aiG[c]) * sd < 0) d = d * 0.45;
    // (unless the road ends there: then it steers back for all it is worth, and lifts its foot)
    k = 2.4; if (aiO[c] < lo || aiO[c] > hi) { k = 5; d = 8; if (v > 22 && (aiO[c] < lo - 0.4 || aiO[c] > hi + 0.4) && w > v - 0.3) w = v - 0.3; } aiG[c] += lim1(m - aiG[c], d * adt); aiG[c] = aiO[c] + lim1(aiG[c] - aiO[c], k);
    pilot(c, adt, f, aiG[c], w);
    // (stuck, off the road, on its roof: back on the line, once nobody is there)
    if (v < 1.5 || Math.abs(aiO[c]) > 16 || PS[b + 14] < 0.4) aiT[c] += adt; else aiT[c] = 0;
    if (aiT[c] > 3.5 && state == 3) { k = 0; o = 1; while (o <= NC) { if (o != c) if (Math.abs(ahead(o, c)) < 14) k = 1; o++; } if (k == 0) { carReset(c, i - 2, LGR[i]); carMend(c); aiT[c] = 0; aiG[c] = 0; } }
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
const PACE = 0.935;
function gridSet(anum, acars) {
  let n = 0, i = 0, k = 0, la = 0, c = 0;
  aiClear();
  // (the others stand in any order, and nobody is equally good every day)
  TMP = []; n = 2; while (n <= acars) { TMP.push(n); n++; } n = 0;
  while (n < acars) {
    // (the places are painted on the asphalt: 8 m apart, left and right in turn)
    k = Math.floor((0 - 6.4 - 8 * n) / LSTEP + 0.5); la = -2.6; if (mod(n, 2) == 1) la = 2.6; if (n + 1 == anum) c = 1; else { i = rand(1, TMP.length); c = TMP[i]; TMP.removeAt(i); aiQ[c] = (PACE + rand(-60, 60) / 10000) * MPS[mapN * MPN - MPN + 20]; }
    carReset(c, k, la); aiI[c] = mod(k + NLINE, NLINE) + 1; aiO[c] = la - LGR[aiI[c]]; aiG[c] = aiO[c]; n++;
  }
  raT = 0; pT0 = 0; pLast = 0; bad = 0; offT = 0; wrongT = 0; phOut(); lapStep(0.001);
}
