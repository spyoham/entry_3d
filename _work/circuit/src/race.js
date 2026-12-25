// ============================================================
// The lines, how fast they can be taken, the cars that follow them, laps.
// ============================================================
// Three lines (bake/lines.mjs): 0 the fastest one of the whole road, 1 of its left half, 2 of its right half: two cars that go round a bend side by side take one half
// each. Point i (1 ..) of line p is number p * NLINE + i: how far it is to the right of the road's middle, how it bends (left > 0), how long the step to the next
// one is; how fast (m/s) each kind of car takes it: kind k from LNB[k] on
// (lnU: how the road bends up (> 0, a dip) or down (< 0, a brow), 1/m: over a brow a car is light)
// (lnS: which way the next bend goes, 1 left, -1 right; lnD: how many metres until it begins, 0 in it)
let lnA = [], lnK = [], lnL = [], lnV = [], lnU = [], lnS = [], lnD = [], lnX = [], lnZ = [];
// the numbers in TMP evened with their neighbours, an times, round the circuit
function lineEven(an) {
  let n = an * 1, i = 0, a = 0, b = 0, c = 0, f = 0;
  while (n > 0) { f = TMP[1]; a = TMP[NLINE]; i = 1; while (i <= NLINE) { b = TMP[i]; c = f; if (i < NLINE) c = TMP[i + 1]; TMP[i] = (a + 2 * b + c) / 4; a = b; i++; } n = n - 1; }
}
function lineCode(an) { let q = an * 2; return (indexOf(PKA, charAt(LNP[mapN], q + 1)) * RADIX - RADIX + indexOf(PKA, charAt(LNP[mapN], q + 2)) - 1) / 100 - 15; }
function lineMake() {
  let p = 0, q = 0, n = Math.ceil(NLINE / 4), i = 1, a = 0, b = 0, c = 0, x1 = 0, z1 = 0, x2 = 0, z2 = 0, r = 0, g = 0;
  lnA = []; lnK = []; lnL = []; lnV = []; lnU = []; lnS = []; lnD = []; lnX = []; lnZ = []; mpS = 0; LNB = []; while (i <= NCAR) { LNB.push(-1); i++; }
  while (p < 3) {
    q = p * NLINE; i = 0; TMP = []; while (i < NLINE) { b = idiv(i, 4); r = NLINE - 4 * b; if (r > 4) r = 4; r = (i - 4 * b) / r; a = lineCode(p * n + b); TMP.push(a + (lineCode(p * n + mod(b + 1, n)) - a) * r); i++; }
    lineEven(8); i = 1; while (i <= NLINE) { lnA.push(TMP[i]); i++; }
    i = 0; while (i < NLINE) { TMP[i + 1] = $GPU_K[i * TKN + 1] - $GPU_K[i * TKN + 4] * lnA[q + i + 1]; i++; } lineEven(6); i = 1; while (i <= NLINE) { lnX.push(TMP[i]); i++; }
    i = 0; while (i < NLINE) { TMP[i + 1] = $GPU_K[i * TKN + 2] + $GPU_K[i * TKN + 3] * lnA[q + i + 1]; i++; } lineEven(6); i = 1; while (i <= NLINE) { lnZ.push(TMP[i]); i++; }
    i = 1;
    while (i <= NLINE) {
      a = q + mod(i - 5 + NLINE, NLINE) + 1; b = q + mod(i + 3, NLINE) + 1; x1 = lnX[q + i] - lnX[a]; z1 = lnZ[q + i] - lnZ[a]; x2 = lnX[b] - lnX[q + i]; z2 = lnZ[b] - lnZ[q + i]; r = Math.sqrt(x1 * x1 + z1 * z1); g = Math.sqrt(x2 * x2 + z2 * z2);
      // (to the left is towards (z, -x) of the way there)
      c = (x2 * z1 - z2 * x1) / (r * g); lnK.push(asind(clampS(c)) / 57.29578 / ((r + g) / 2)); b = q + mod(i, NLINE) + 1; x2 = lnX[b] - lnX[q + i]; z2 = lnZ[b] - lnZ[q + i]; lnL.push(Math.sqrt(x2 * x2 + z2 * z2)); i++;
    }
    p++;
  }
  i = 1;
  while (i <= NLINE) {
    LGR[i] = lnA[i];
    a = mod(i - 6 + NLINE, NLINE); b = mod(i + 4, NLINE); c = ($GPU_K[a * TKN + 5] - 2 * $GPU_K[i * TKN - TKN + 5] + $GPU_K[b * TKN + 5]) / 100; if (c > 0.012) c = 0.012; if (c < -0.03) c = -0.03; lnU.push(c); lnS.push(0); lnD.push(0); i++;
  }
  i = 2 * NLINE; r = 1; g = 0; while (i > 0) { a = mod(i - 1, NLINE) + 1; g += lnL[a]; if (Math.abs(lnK[a]) > 0.0065) { g = 0; r = 1; if (lnK[a] < 0) r = -1; } lnS[a] = r; lnD[a] = g; i = i - 1; }
}
// the fastest line for the card (src/shade.js draws it, and the rubber on it), with how fast car kind ak goes there: the card gets it anew when the list's length changes
function lineShow(ak) { let i = 0; while (i < NLINE) { $GPU_K[i * TKN + 11] = Math.floor(lnV[LNB[ak] + i + 1] * 8) * 4096 + Math.floor((lnA[i + 1] + 20) * 100 + 0.5); i++; } if ($GPU_K.length > NLINE * TKN) $GPU_K.removeAt(NLINE * TKN + 1); else $GPU_K.push(0); }
// how fast car kind ak can go everywhere: by its grip and what presses it down, then braking in time, then what its engine gives
function lineSpeed(ak) {
  let k = ak * 1, z = 0, b = lnV.length, i = 1, j = 0, v = 0, mu = sMU[k] * 0.97, m = sMA[k], a = 0, g = 0, n = 0, s = 0, f = 0, bk = 0, c = 0;
  while (z < 3 * NLINE) {
    i = 1;
    while (i <= NLINE) {
      // (the sharpest bend within ten metres: no car turns from one side to the other at once)
      c = 0; j = -5; while (j <= 5) { a = Math.abs(lnK[z + mod(i - 1 + j + NLINE, NLINE) + 1]); if (a > c) c = a; j++; }
      bk = $GPU_K[i * TKN - TKN + 6]; if (lnK[z + i] < 0) bk = 0 - bk;
      g = 9.81 * (mu + bk); v = c - mu * sCL[k] / m - mu * lnU[i]; if (v < 0.0005) v = 110; else { v = Math.sqrt(g / v); if (v > 110) v = 110; }
      // (and never so fast over a brow that the wheels hardly touch)
      if (lnU[i] < -0.001) { a = Math.sqrt(7 / (0 - lnU[i])); if (v > a) v = a; }
      lnV.push(v); i++;
    }
    n = 0;
    while (n < 2) {
      i = NLINE;
      while (i >= 1) {
        j = mod(i, NLINE) + 1; s = ($GPU_K[j * TKN - TKN + 5] - $GPU_K[i * TKN - TKN + 5]) / lnL[z + i]; v = lnV[b + j]; a = mu + (sCL[k] / m + lnU[i]) * v * v * mu / 9.81; if (a < 0.2) a = 0.2; if (a > sBK[k]) a = sBK[k]; f = v * v * Math.abs(lnK[z + i]) / (9.81 * a); if (f > 0.95) f = 0.95; f = Math.sqrt(1 - f * f);
        a = (a * f * 0.9 + s) * 9.81 + sCD[k] * v * v / m; if (a < 0.5) a = 0.5; v = Math.sqrt(v * v + 2 * a * lnL[z + i]); if (v < lnV[b + i]) lnV[b + i] = v; i = i - 1;
      }
      i = 1;
      while (i <= NLINE) {
        j = mod(i, NLINE) + 1; v = lnV[b + i]; s = ($GPU_K[j * TKN - TKN + 5] - $GPU_K[i * TKN - TKN + 5]) / lnL[z + i];
        // (a little more than its engine gives: on a straight the engine and somebody's slipstream are to be the limit, not the driver)
        a = pull(k, v) * 1.15 + 0.6; g = (mu * 9.81 + (sCL[k] / m + lnU[i]) * v * v * mu) * (1 - sFR[k] + s4W[k] * 0.9 + 0.08); f = v * v * Math.abs(lnK[z + i]) / (9.81 * mu + sCL[k] / m * v * v * mu); if (f > 0.98) f = 0.98; f = Math.sqrt(1 - f * f); if (a > g * f) a = g * f;
        a -= s * 9.81 + sCD[k] * v * v / m + 0.15; v = v * v + 2 * a * lnL[z + i]; if (v < 25) v = 25; v = Math.sqrt(v); if (v < lnV[b + j]) lnV[b + j] = v; i++;
      }
      n++;
    }
    z += NLINE; b += NLINE;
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
// ---- who is where: of every car the point of the road that is nearest and how far it is past it (points), how far to the right of the road's middle, how far beside the
// line; how good its driver is, laps done, half of one seen, seconds it has been stuck; how far it has come; the grid's point it was at last
let aiI = [], aiA = [], aiY = [], aiO = [], aiQ = [], aiL = [], aiH = [], aiT = [], PRG = [], aiP = [];
// ---- what each driver is like. One for each kind of car, and one for the player's when it drives itself, DRS numbers: 1 how bold (0 .. 1: how small a gap is enough, how near it sits, how little room it leaves), 2 how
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
  0.75, 0.7, 0.996, 0.06, 2, 0.9, 0.3, 0.6, 0.12,
  0.6, 0.3, 1, 0.03, 0, 0, 0.6, 0.4, 0.1];
let DRN = ['돌격', '여우', '냉정', '철벽', '욱함'];
// of every car: which line it wants (-1 the left half's, 0 the fastest, 1 the right half's), how far it has gone over to it (-1 .. 1) and how fast it does; how far beside
// that it steers for (m) to leave somebody room; until it thinks again (s), how heated it is (0 .. 1), how much longer it brakes too late (s), its mood for this bend (0 .. 1)
let aiM = [], aiU = [], aiX = [], aiG = [], aiZ = [], aiW = [], aiF = [], aiE = [], aiR = [], aiB = [];
// the race: laps to go, seconds since the start; the player: laps done, when this lap began, the last one, the best one; the place
let laps = 3, raT = 0, pLap = 0, pT0 = 0, pLast = 0, pBest = 0, pPos = 1, wrongT = 0, offT = 0, bad = 0;
function aiClear() { let i = 0; aiI = []; aiA = []; aiY = []; aiO = []; aiG = []; aiQ = []; aiL = []; aiH = []; aiT = []; PRG = []; aiP = []; aiM = []; aiU = []; aiX = []; aiZ = []; aiW = []; aiF = []; aiE = []; aiR = []; aiB = []; while (i < NC) { aiB.push(0); aiM.push(0); aiU.push(0); aiX.push(0); aiZ.push(0); aiW.push(0); aiF.push(0); aiE.push(0); aiR.push(0.5); aiI.push(1); aiA.push(0); aiY.push(0); aiO.push(0); aiG.push(0); aiQ.push(1); aiL.push(-1); aiH.push(0); aiT.push(0); PRG.push(0); aiP.push(NLINE - 3); i++; } }
// where line aw (-1 .. 1) is at point ai
function wayAt(aw, ai) { let w = Math.abs(aw), i = ai * 1, p = NLINE; if (aw > 0) p = 2 * NLINE; return lnA[i] + w * (lnA[p + i] - lnA[i]); }
// how fast kind ak goes there on line aw, squared
function wayV(ak, aw, ai) { let w = Math.abs(aw), n = LNB[ak] + mod(ai - 1, NLINE) + 1, v = lnV[n], q = v * v; if (w > 0.01) { v = lnV[n + NLINE]; if (aw > 0) v = lnV[n + 2 * NLINE]; q = 1 / ((1 - w) / q + w / (v * v)); } return q; }
// ---- a driver: keeps to its way, brakes in time, no faster than amax. It knows how the way bends where the car will be in a moment, turns the wheel for that, and corrects what is left
function pilot(ac, adt, afast, amax) {
  let c = ac * 1, b = c * PSN - PSN, vf = PS[b + 4] * PS[b + 16] + PS[b + 6] * PS[b + 18], k = PS[b + 31], i = aiI[c], h = mod(i - 2 + NLINE, NLINE) + 1, j = mod(i, NLINE) + 1, q = i * TKN - TKN, u = aiU[c], w = Math.abs(u), p = NLINE, sl = 0, e = 0, d = 0, n = 0, s = 0, t = 0, v = 0, f = 0, a = 0, g = 0;
  if (u > 0) p = 2 * NLINE; sl = ((1 - w) * (lnA[j] - lnA[h]) + w * (lnA[p + j] - lnA[p + h])) / 2;
  // (e: how far it is to the right of its way, d: how fast it leaves it)
  e = aiY[c] - lnA[i] - w * (lnA[p + i] - lnA[i]) - aiG[c] - sl * aiA[c]; s = PS[b + 4] * $GPU_K[q + 3] + PS[b + 6] * $GPU_K[q + 4]; d = PS[b + 6] * $GPU_K[q + 3] - PS[b + 4] * $GPU_K[q + 4] - s * ($GPU_K[q + 7] * aiA[c] * LSTEP + sl / LSTEP) - aiX[c] * Math.abs(lnA[p + i] - lnA[i]) - aiZ[c];
  g = Math.abs(e); if (g > 5) g = 5; if (e > 2.5) e = 2.5; if (e < -2.5) e = -2.5;
  n = mod(i + Math.floor(vf * PVT / LSTEP + aiA[c] + 0.5) - 1, NLINE) + 1; a = (1 - w) * lnK[n] + w * lnK[p + n]; t = vf * vf; if (t < 80) t = 80; a += lim1((PW1 * e + PW2 * d - piA) / t, 0.05);
  s = CWH[CKN[c] * 10 - 7] - CWH[CKN[c] * 10 - 2]; t = atand(s * a) * (1 + vf * vf * PKU) + (a * vf - PS[b + 8]) * PYR;
  // (no further than the front tyres hold best: which way they go, and a few degrees more; so it steers into a slide as well)
  v = 0; if (vf > 4) v = atand((PS[b + 4] * PS[b + 10] + PS[b + 5] * PS[b + 11] + PS[b + 6] * PS[b + 12] + PS[b + 8] * s * 0.55) / vf); t = v + lim1(t - v, PSA);
  // (as a hand turns a wheel: no jumps)
  s = PS[b + 26]; s += lim1((t - s) * (1 - 1 / (1 + adt * 26)), 220 * adt); PS[b + 26] = lim1(s, 32);
  n = i + Math.floor(vf * PVV / LSTEP + aiA[c] + 0.5); q = wayV(k, u, n); v = Math.sqrt(q) * afast; q = (q - wayV(k, u, n + 2)) * afast * afast / (4 * LSTEP) - sCD[k] * vf * vf / sMA[k]; if (v > amax) { v = amax * 1; q = 0; }
  // (beside where it wants to be it slides or has been pushed: slower until it is back, or it would go on sliding with its foot down)
  if (g > PE0) v = v * (1 - (g - PE0) * PE1);
  t = 0; s = 0; if (vf < v) { t = (v - vf) * 0.9; if (t > 1) t = 1; } else { s = (vf - v) * PBG; if (q > 0) s += q / 10.4 / sBK[k]; if (s < 0) s = 0; if (s > 1) s = 1; }
  // (they slide: a little off the brake)
  p = c * 4 * PWN - 4 * PWN + 7; f = PW[p]; if (PW[p + PWN] > f) f = PW[p + PWN]; if (f > 0.95) { f = 1 - (f - 0.95) * PBS; if (f < 0.2) f = 0.2; s = s * f; }
  // (a foot takes its time as well)
  PS[b + 24] += lim1(t - PS[b + 24], adt * 9); PS[b + 25] += lim1(s - PS[b + 25], adt * 9);
}
let PVT = 0.13, PW1 = 7.2, PW2 = 8, PKU = 0.0006, PYR = 18, PSA = 7.2, PBS = 0.85, PVV = 0.13, PBG = 0.65, PE0 = 0.5, PE1 = 0.085;
// the player's car driven by itself (after the finish, X, the tests)
function autoDrive(adt, afast) { aiQ[1] = afast * 1; aiStep(adt, 1, 1); inS = PS[26]; inT = PS[24]; inB = PS[25]; }
// how far car ao is ahead of car ac (m)
function ahead(ao, ac) { let s = PRG[ao] - PRG[ac]; return s - NLINE * LSTEP * Math.floor(s / (NLINE * LSTEP) + 0.5); }
// ---- how good the others are: 1 easy .. 4 like professionals. LVP how much of what the car can do they use in bends and on the brakes; LVA how sure they are of themselves
// beside others; LVE how often they make mistakes; LVW how far apart they are from one another
let lvN = 2, LVP = [0.8, 0.87, 0.94, 1], LVA = [0.45, 0.75, 1, 1.15], LVE = [2.5, 1.5, 0.8, 0.25];
// ---- which way? A bend is decided before it: somebody ahead is attacked only if the car will be beside it when they turn in, on the inside if that is free. In the bend everybody
// keeps to the line of his half as long as somebody is beside him, else to the fastest one: nobody changes his mind there
function aiThink(ac, av, ag) {
  let c = ac * 1, i = aiI[c], sd = lnS[i], dc = lnD[i], y = aiY[c], n = 0 - sd, m = aiM[c], t = 0, o = 1, s = 0, k = 0, g = 0, p = 0, q = 0, al = 0, bs = 1000, bk = 0, f1 = 1, f2 = 1, f3 = 1, ib = 0, ob = 0, th = 0, tr = CKN[c] * DRS - DRS;
  if (c == 1 && chM < 3) tr = NCAR * DRS;
  while (o <= NC) {
    if (o != c) {
      s = ahead(o, c); k = aiV[o]; g = aiY[o]; p = av - k; q = p; if (q > 0) q = 0;
      if (s < 6.2 && s > q * 1.2 - 7) {
        // beside it, or nearly: the lines on the other side of that car, or where it is, are not to be had
        q = y - g; p = lnA[NLINE + i] - g; if (Math.abs(p) < 2.2 || p * q < 0) f1 = 0; p = lnA[i] - g; if (Math.abs(p) < 2.2 || p * q < 0) f2 = 0; p = lnA[2 * NLINE + i] - g; if (Math.abs(p) < 2.2 || p * q < 0) f3 = 0;
        if (Math.abs(s) < 4.8 && Math.abs(q) > 1.2) { if (q > 0) al++; else al = al - 1; }
      } else if (s > 0 && s < 70) {
        q = aiI[o]; if (Math.abs(lnA[q] - g) < 2.1 && s < bs) { bs = s; bk = k; }
        if (s < 14 + p * 2.5) { if (Math.abs(wayAt(n, q) - g) < 2.1) ib = 1; if (Math.abs(wayAt(0 - n, q) - g) < 2.1) ob = 1; }
      } else if (s < 0 && s > -17 && p < 0.6) th = 1;
    }
    o++;
  }
  // (tt: seconds until they turn in)
  p = av - bk; q = dc / (av + 1);
  if (dc == 0) aiR[c] = rand(0, 100) / 100;
  if (al > 0) t = 1; else if (al < 0) t = -1;
  else if (bs < 60 && bk < av * 0.55) { t = n; if (ib == 1) t = 0 - n; }
  else if (aiB[c] < 0) t = 0;
  else if (dc > av * 0.45 && bs < 45) {
    // (how far behind it would still be then: by how fast it comes nearer, and what later brakes bring)
    k = bs - p * q * 0.8 - 1.2 - GAK * ag; if (m == n) k = k - 2;
    if (k < 2.8 && bs < 8.5 + (GAK + 0.3) * ag + p * 2.4) { if (ib == 0) t = n; else if (ob == 0 && (aiR[c] < DRV[tr + 8] || q > 3)) t = 0 - n; }
    if (t == 0 && m != 0 && k < 4) t = m;
  } else if (th == 1 && dc > 12 && dc < 330 && aiR[c] < DRV[tr + 2]) t = n;
  // (not through somebody)
  if (t != m) { if (t < 0 && f1 == 0) t = m; if (t == 0 && f2 == 0) t = m; if (t > 0 && f3 == 0) t = m; }
  aiM[c] = t;
}
// how fast it goes sideways towards something ar metres to the right, now av m/s, with aa m/s2 at most
function glide(ar, av, aa, adt) { let t = Math.sqrt(1.4 * aa * Math.abs(ar)), q = Math.abs(ar) * 2.5; if (q < t) t = q; if (t > 4) t = 4; if (ar < 0) t = 0 - t; return av + lim1(t - av, aa * adt); }
let GLA = 4.5, GLB = 2.4, GLC = 2, GQB = 0.7, GQD = 0.8, GAK = 6, GAQ = 100, GAL = 1, GAS = 13, GAY = 12, piA = 0;
// how fast every car is (m/s)
let aiV = [];
// ---- the drivers of the cars from the afirst-th to the alast-th
function aiStep(adt, afirst, alast) {
  let c = 1, i = 0, v = 0, w = 0, d = 0, s = 0, o = 1, k = 0, y = 0, lo = 0, hi = 0, a = 0, b = 0, t = 0, ag = 0, f = 0, g = 0, held = 0, q = 0, near = 0, late = 0, dc = 0, L = lvN, j = 0, e0 = 0, e1 = 0, al = 0, hw = 0, sl = 0, sr = 0, ss = 0, sv = 0;
  while (aiV.length < NC) aiV.push(0); while (c <= NC) { b = c * PSN - PSN; aiV[c] = Math.sqrt(PS[b + 4] * PS[b + 4] + PS[b + 6] * PS[b + 6]); c++; }
  c = afirst * 1;
  while (c <= alast) {
    i = aiI[c]; b = c * PSN - PSN; t = CKN[c] * DRS - DRS; v = aiV[c]; w = 200; held = 0; near = 1000; late = 0; dc = lnD[i]; sl = 0; sr = 0; ss = 99; sv = 200;
    // (the player's car, when it drives by itself, is driven by the best there is; when somebody only looks on, it is one like the others)
    L = lvN; if (c == 1 && chM < 3) { L = 4; t = NCAR * DRS; }
    ag = (DRV[t + 1] + aiF[c] * DRV[t + 6] * 0.5) * LVA[L]; if (ag > 1.2) ag = 1.2;
    aiW[c] -= adt; if (aiW[c] <= 0) { aiW[c] = DRV[t + 9] * (0.7 + rand(0, 60) / 100); aiThink(c, v, ag); }
    // over to the line it wants, smoothly; in a bend more slowly
    a = NLINE + i; if (aiU[c] > 0 || (aiU[c] == 0 && aiM[c] > 0)) a += NLINE; hw = Math.abs(lnA[a] - lnA[i]); if (hw < 3.5) hw = 3.5;
    al = GLA; if (PS[b + 25] > 0.2 || dc < v * 0.6) al = GLB; if (dc == 0) al = GLC;
    // (what the bend leaves of the tyres' hold)
    q = 8.5 - Math.abs(lnK[mod(i + Math.floor(v * 0.12), NLINE) + 1]) * v * v; if (q < 1.2) q = 1.2; if (q < al) al = q; q = aiX[c]; aiX[c] = glide((aiM[c] - aiU[c]) * hw, q * hw, al, adt) / hw; aiU[c] = lim1(aiU[c] + aiX[c] * adt, 1); piA = (aiX[c] - q) * hw / adt;
    // (the road's edges; Laguna Seca's pit wall stands on the asphalt beside the start)
    a = mod(i + Math.floor(v * 0.15), NLINE) + 1; lo = 1.1 - LEL[a]; hi = LER[a] - 1.1; if (mapN == 1 && (i < 95 || i > 1720)) lo += 2;
    e0 = lo; e1 = hi; y = wayAt(aiU[c], i); f = aiQ[c] * DRV[t + 3]; o = 1;
    if (aiB[c] < 0) { aiB[c] += adt; f -= 0.03; if (aiB[c] > 0) aiB[c] = 0; } else if (aiB[c] > adt) aiB[c] -= adt * 0.3;
    while (o <= NC) {
      if (o != c) {
        s = ahead(o, c);
        if (Math.abs(s) < 60) {
          g = aiY[o]; k = aiV[o]; d = aiY[c] - g; q = Math.abs(wayAt(aiU[c], aiI[o]) + aiG[c] - g);
          if (s > 2 && s < 16) { if (d > 0) sl = 1; else sr = 1; if (k < sv) sv = k; if (s < ss) ss = s; }
          // (where the two of them will be in a moment: their lines meet at the bend's inside)
          j = 0; while (j < 3) { a = aiI[o] + Math.floor(j * v * 0.2); a = Math.abs(wayAt(aiM[c], a) + aiG[c] - wayAt(aiU[o], a) - aiG[o]); if (a < q) q = a; j++; }
          if (Math.abs(s) < 5.2 && Math.abs(d) > 1) {
            // beside somebody: as much room as it is ready to leave
            // (after GAY seconds of it the one that is behind gives up for a while, and does not attack: two equal ones would stay side by side for the whole race)
            if (aiB[c] >= 0) { aiB[c] += adt * 1.3; if (aiB[c] > GAY && s > 0 && aiB[o] >= 0) { aiB[c] = -9; aiB[o] = 0; } }
            a = 2.75 - 0.4 * ag; if (d > 0) { if (g + a > lo) lo = g + a; } else if (g - a < hi) hi = g - a;
          }
          if (s > 0 && (s > 3 || Math.abs(d) < 1.9) && (q < 2.1 || (s < 11 && Math.abs(d) < 1.9))) {
            // behind somebody: as near as it dares, nearer when it is about to pass; while the other one brakes there is less left to brake with
            a = 5.3 + (1.15 - 0.8 * ag) * (1.2 + v * 0.05); if (dc > 60 && a > 6.2) a = 6.2; if (aiM[c] != 0 && Math.abs(d) > 2) { a = 5.2; if (dc > v * 0.45 || s < 4.2) a = 3.4; }
            q = 3.5 + 2 * ag; if (PS[o * PSN - PSN + 25] > 0.2 || dc < v * GQD) q = GQB; if (s < a) k -= (a - s) * 0.9; else k += Math.sqrt(2 * q * (s - a)); if (k < w) w = k; if (s < 14) held = 1;
          }
          if (aiB[c] < 0 && s > 0 && s < 9 && k - 1 < w) w = k - 1;
          // an attack: later on the brakes
          if (s > -3 && s < GAS && Math.abs(d) > 1.2 && aiM[c] != 0) { if (DRV[t + 4] > late) late = DRV[t + 4]; }
        }
        if (s > 0 && s < near) near = s;
        // (somebody at its tail: more mistakes)
        if (s < 0 && s > -12) held += 2;
      }
      o++;
    }
    // (two beside one another ahead: a third one waits behind them)
    if (sl + sr == 2 && ss > 3) { if (ss < 7) sv -= (7 - ss) * 0.9; else sv += Math.sqrt(6 * (ss - 7)); if (sv < w) w = sv; }
    // no room between them and the edge: the one that is not ahead gives way
    d = 0; if (lo > hi) { d = (lo + hi) / 2; if (d < e0) d = e0; if (d > e1) d = e1; d = d - y; if (w > v - 1.2) w = v - 1.2; } else { if (y < lo) d = lo - y; if (y > hi) d = hi - y; }
    q = aiZ[c]; aiZ[c] = glide(d - aiG[c], q, al + 1, adt); aiG[c] += aiZ[c] * adt; piA += (aiZ[c] - q) / adt;
    f += late * LVP[L] * GAL; if (near < 250 && near > 25) f += 0.012; if (near > 900) f -= 0.006;
    if (mod(held, 2) == 1) aiF[c] += adt * 0.12; else aiF[c] -= adt * 0.08; if (aiF[c] < 0) aiF[c] = 0; if (aiF[c] > 1) aiF[c] = 1;
    if (f > 1.012) f = 1.012; if (aiE[c] > 0) { aiE[c] -= adt; f += 0.045; } else if (PS[b + 25] > 0.6 && v > 25) { k = 0.02; if (held > 1) k = 0.07; if (rand(0, 10000) < 10000 * adt * k * DRV[t + 5] * LVE[L]) aiE[c] = 1.1; }
    // (nobody lets the clutch go at the very moment the lights go out)
    if (raT < DRV[t + 9] * 1.6 && state == 3) w = 0;
    pilot(c, adt, f, w);
    // (stuck, off the road, on its roof: back on the line, once nobody is there)
    if (v < 1.5 || Math.abs(aiO[c]) > 18 || PS[b + 14] < 0.4) aiT[c] += adt; else aiT[c] = 0;
    if (aiT[c] > 3.5 && state == 3) { k = 0; o = 1; while (o <= NC) { if (o != c) if (Math.abs(ahead(o, c)) < 14) k = 1; o++; } if (k == 0) { carReset(c, i - 2, LGR[i]); carMend(c); aiT[c] = 0; aiG[c] = 0; aiZ[c] = 0; aiU[c] = 0; aiX[c] = 0; aiM[c] = 0; } }
    c++;
  }
}
// ---- everybody's laps, and the order
function lapStep(adt) {
  let c = 1, k = 0, a = 0, p = 0, b = 0;
  while (c <= NC) {
    b = c * PSN - PSN; p = aiP[c]; rdK = p; roadAt(PS[b + 1], PS[b + 3]); k = rdK; aiI[c] = k + 1; aiA[c] = rdA / LSTEP; aiY[c] = rdL; aiO[c] = rdL - LGR[k + 1];
    if (k > NLINE * 0.4 && k < NLINE * 0.6) aiH[c] = 1;
    if (p > NLINE * 0.9 && k < NLINE * 0.1) {
      if (aiH[c] == 1 || aiL[c] < 0) { aiL[c] += 1; if (c == 1) { if (aiL[c] > 0) { pLast = raT - pT0; if (bad == 0 && (pBest == 0 || pLast < pBest)) pBest = pLast; } pT0 = raT; bad = 0; } aiH[c] = 0; }
    } else if (p < NLINE * 0.1 && k > NLINE * 0.9 && aiH[c] == 0 && aiL[c] == 0) aiL[c] = -1;
    aiP[c] = k; PRG[c] = (aiL[c] + 1 + k / NLINE) * NLINE * LSTEP + rdA; c++;
  }
  roadAt(PS[1], PS[3]); pLap = aiL[1]; pPos = 1; c = 2; while (c <= NC) { if (PRG[c] > PRG[1]) pPos++; c++; }
  // the wrong way round? off the road with all four?
  k = rdK; a = vU * (PS[16] * $GPU_K[k * TKN + 3] + PS[18] * $GPU_K[k * TKN + 4]); if (a < -3) wrongT += adt; else wrongT = 0;
  if (wK[1] > 1 && wK[2] > 1 && wK[3] > 1 && wK[4] > 1) { offT += adt; bad = 1; } else offT = 0;
}
// all on the grid: the player is the anum-th
function gridSet(anum, acars) {
  let n = 0, i = 0, k = 0, la = 0, c = 0;
  aiClear();
  // (the others stand in any order, and nobody is equally good every day)
  TMP = []; n = 2; while (n <= acars) { TMP.push(n); n++; } n = 0;
  while (n < acars) {
    // (the places are painted on the asphalt: 8 m apart, left and right in turn)
    k = Math.floor((0 - 6.4 - 8 * n) / LSTEP + 0.5); la = -2.6; if (mod(n, 2) == 1) la = 2.6; if (n + 1 == anum) c = 1; else { i = rand(1, TMP.length); c = TMP[i]; TMP.removeAt(i); aiQ[c] = LVP[lvN] + rand(0 - GAQ, GAQ) / 10000; }
    carReset(c, k, la); aiI[c] = mod(k + NLINE, NLINE) + 1; aiG[c] = la - LGR[aiI[c]]; n++;
  }
  raT = 0; pT0 = 0; pLast = 0; bad = 0; offT = 0; wrongT = 0; phOut(); lapStep(0.001);
}
