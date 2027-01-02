// ============================================================
// The computer's crews: where they go, what they aim at, when they hide. They know only what somebody of their side has seen (src/mind.js: seeStep).
//   Every crew chooses its place by itself: out of a dozen places that would do for its part in the battle the one from which most is seen that matters, where the least of the tank shows, that is not too far (planStep).
//   WEK (bake/weak.mjs), WEN numbers a kind: where a tank has to be aimed at. For seven directions (0, 30 .. 180 degrees from its bow, its left side) three places: the hull from near by, the hull from afar, the turret: aside (cm), high (cm), how much there is to go through (mm)
// ============================================================
// of every crew: what it does (0 wants a plan, 1 on its way, 2 at its place, 3 backs away, 4 hidden, 5 comes out again), since when (s); where it wants to be, which way it looks there; its part (0 takes the point, 1 covers, 2 goes round);
// how far it backs, how far still (m); how good its shell is for whom it aims at (-1: not worth one), how dangerous that one is (0 .. 1); aside of his middle (m); 1: only his turret shows; how many of its better shells are left; who has just hit it; whom it aimed at last (it still knows how far off that one is)
let WLT = [], WMO = [], WTI = [], WGX = [], WGZ = [], WGA = [], WRO = [], WBD = [], WBK = [], WOK = [], WDG = [], WAU = [], WTR = [], WSP = [], WHT = [];
// where every tank was when the other side saw it last
let SPX = [], SPZ = [];
// how clever they are (0 .. 3), one number a side
let WIT = [2, 2];
function witsClear() { let i = 0; WLT = []; WMO = []; WTI = []; WGX = []; WGZ = []; WGA = []; WRO = []; WBD = []; WBK = []; WOK = []; WDG = []; WAU = []; WTR = []; WSP = []; WHT = []; SPX = []; SPZ = []; while (i < 16) { i++; WLT.push(0); WMO.push(0); WTI.push(0); WGX.push(0); WGZ.push(0); WGA.push(0); WRO.push(1); WBD.push(0); WBK.push(0); WOK.push(1); WDG.push(0); WAU.push(0); WTR.push(0); WSP.push(6); WHT.push(0); SPX.push(0); SPZ.push(0); } wpC = 0; wpT = 0; wpR = 0; }
// who does what when a battle begins, of side at: the two fastest over the fields make for the point, the next one goes round, the slow ones cover (battles against the same crews with their parts by number: 17 points better, 84 battles; the toughest at the point: 17 worse)
function roles(at) {
  let n = 0, i = 0, e = 0, q = 0, d = 0;
  while (n < 3) { n++; e = 0; q = 0; i = 0; while (i < NU) { i++; if (UTM[i] == at && WRO[i] == 1 && UBO[i] == 1) { d = TKS[TNK[i] * SPN - SPN + 5]; if (d > q) { q = d; e = i; } } } if (e > 0) { WRO[e] = 0; if (n == 3) WRO[e] = 2; } }
}
// a crew gets a (new) tank
function witsNew(ac) { let i = 0; while (i < 16) { i++; if (WLT[i] == ac) WLT[i] = 0; } WLT[ac] = 0; WMO[ac] = 0; WTI[ac] = 0; WRO[ac] = 1; WBK[ac] = 0; WTR[ac] = 0; WSP[ac] = 6; WHT[ac] = 0; }
// ---- how tank ac has to aim at tank ae (af 0 from near by, 1 from afar, 2 only its turret shows) -> wkU aside of its middle (m, to the gunner's left), wkY how high (m), wkM how much is there (mm)
let wkU = 0, wkY = 0, wkM = 0;
function spot(ac, ae, af) {
  let e = ae * 1, k = TNK[e] * WEN - WEN, h = ang(TPX[ac] - TPX[e], TPZ[ac] - TPZ[e]) - UHD[e], a = wrap(h), m = 1, j = 0;
  if (a < 0) { m = -1; a = 0 - a; } j = k + Math.floor(a / 30 + 0.5) * 9 + af * 3; wkM = 9999; if (af < 2) { wkU = WEK[j + 1] * m / 100; wkY = WEK[j + 2] / 100; wkM = WEK[j + 3]; }
  a = wrap(h - TTU[e]); m = 1; if (a < 0) { m = -1; a = 0 - a; } j = k + Math.floor(a / 30 + 0.5) * 9 + 6; if (WEK[j + 3] < wkM) { wkU = WEK[j + 1] * m / 100; wkY = WEK[j + 2] / 100; wkM = WEK[j + 3]; }
}
// how likely the shell of tank ac goes through tank ae there (0 .. 1), from ad m
function odds(ac, ae, ad, af) { let p = 0; spot(ac, ae, af); p = (pierce(shellOf(ac), ad) / wkM - 0.85) / 0.3; if (p < 0) p = 0; if (p > 1) p = 1; return p; }
// where tank ac has to aim at the end of the track of tank ae that is nearer to it -> wkU wkY
function trackOf(ac, ae) {
  let c = ac * 1, e = ae * 1, k = TNK[e] * SPN - SPN, x = TPX[e] - TPX[c], z = TPZ[e] - TPZ[c], s = sind(UHD[e]), d = cosd(UHD[e]), f = TKS[k + 30] - 0.45, w = TKS[k + 32] - 0.25;
  if (x * s + z * d > 0) f = TKS[k + 31] + 0.45; if (x * d - z * s > 0) w = 0 - w; wkU = (z * (s * f + d * w) - x * (d * f - s * w)) / Math.sqrt(x * x + z * z); wkY = 0.5;
}
// ---- the plans: one crew after the other: whose turn it is, 0 it looks for a place 1 the way there is worked out, how many places it has looked at (then: how often it has gone over the map, and how often in a row that has changed nothing), the best of them; what has to be seen from it; when the parts are given out next
let wpC = 0, wpS = 0, wpN = 0, wpQ = 0, wpB = 0, wpX = 0, wpZ = 0, wpT = 0, wpR = 0, wpO = 0, PFX = [0, 0, 0], PFZ = [0, 0, 0];
function planStep(adt) {
  let i = 0, c = wpC, b = mapN * FGN - FGN, x = 0, z = 0;
  wpR -= adt; if (wpR < 0) { wpR = 3; parts(1); parts(2); }
  if (c == 0) { while (i < NU && c == 0) { i++; wpT = mod(wpT, NU) + 1; if (UAL[wpT] > 0 && WMO[wpT] == 0 && UBO[wpT] == 1) c = wpT; } if (c > 0) { wpC = c; wpS = 0; wpN = 0; wpB = -99; wpX = TPX[c]; wpZ = TPZ[c]; looked(c); } }
  else if (UAL[c] == 0 || UBO[c] == 0) wpC = 0;
  else if (wpS == 0) {
    i = 0; while (i < 3) { i++; wpN++; place(c, wpN); }
    if (wpN > 5 + WIT[UTM[c]] * 5) {
      wpS = 1; wpN = 0; wpQ = 0; WGX[c] = wpX; WGZ[c] = wpZ; WGA[c] = ang(PFX[1] - wpX, PFZ[1] - wpZ); x = (c - 1) * 65536; navFill(c - 1);
      FLD[x + Math.floor(wpZ / 8) * 256 + Math.floor(wpX / 8) + 1] = 0;
    }
  } else {
    // (there and back by turns, as many times as fit into 2 ms: on a slow computer four of them cost a whole picture. Done when neither way has changed anything)
    x = timer(); while (i < 4) { i++; nvD = 0; navSweep(c - 1, 1 - 2 * mod(wpN, 2)); wpN++; wpQ++; if (nvD > 0) wpQ = 0; if (wpQ > 1 || timer() - x > 0.0015) i = 4; }
    if (wpQ > 1 || wpN > 66) { WMO[c] = 1; WTI[c] = 0; wpC = 0; }
  }
}
// what the crew of tank ac has to see: the ones that were seen lately, the nearest first, else where they come from; wpO: which way its own side is from the point
function looked(ac) {
  let i = 0, n = 0, d = 0, b = mapN * FGN - FGN, s = 0, x = 0, z = 0, e = 0, q = 1000000000, r = 0;
  s = b + 3 + sideOf(UTM[ac]) * 25 + 6; wpO = ang(FGT[s + 1] - FGT[b + 1], FGT[s + 2] - FGT[b + 2]); s = b + 3 + sideOf(UTM[ac] + 1) * 25 + 6; x = FGT[s + 1] - FGT[b + 1]; z = FGT[s + 2] - FGT[b + 2]; d = Math.sqrt(x * x + z * z);
  while (n < 3) {
    n++; q = 1000000000; e = 0; i = 0; while (i < NU) { i++; if (UTM[i] != UTM[ac] && UAL[i] > 0 && SPT[i] < 30 && (n == 1 || PFX[1] != SPX[i]) && (n < 3 || PFX[2] != SPX[i])) { r = (SPX[i] - TPX[ac]) * (SPX[i] - TPX[ac]) + (SPZ[i] - TPZ[ac]) * (SPZ[i] - TPZ[ac]); if (r < q) { q = r; e = i; } } }
    if (e > 0) { PFX[n] = SPX[e]; PFZ[n] = SPZ[e]; } else { r = n * 150 - 110; PFX[n] = FGT[b + 1] + x / d * r; PFZ[n] = FGT[b + 2] + z / d * r; }
  }
}
// (how far off they like the others to be, m: farther in wide country and with the guns of later days)
let enD = 420;
function farFrom() { enD = MPS[mapN * MPN]; if (TKS[(erF + 1) * SPN - SPN + 37] > 1955) enD += 130; }
// place number an for the crew of tank ac: is it better than what it has?
function place(ac, an) {
  let c = ac * 1, b = mapN * FGN - FGN, a = 0, r = 0, x = 0, z = 0, y = 0, q = 0, i = 0, d = 0, w = 0, u = WRO[c], g = 0;
  if (u == 0) { a = rand(0, 360); r = Math.sqrt(rand(0, 100) / 100) * FGT[b + 3] * 0.8; x = FGT[b + 1] + sind(a) * r; z = FGT[b + 2] + cosd(a) * r; }
  if (u == 1) { a = wpO + rand(-105, 105); r = (80 + rand(0, 330)) * enD / 420; x = FGT[b + 1] + sind(a) * r; z = FGT[b + 2] + cosd(a) * r; if (an < 6) { i = b + 3 + sideOf(UTM[c]) * 25 + 15 + an * 2 - 1; x = FGT[i] + rand(-12, 12); z = FGT[i + 1] + rand(-12, 12); } }
  if (u == 2) { a = wpO + (90 + rand(-25, 45)) * AIN[c]; r = 170 + rand(0, 280); x = FGT[b + 1]; z = FGT[b + 2]; i = AIT[c]; if (i > 0) { a = UHD[i] + (105 + rand(-45, 45)) * AIN[c]; r = 130 + rand(0, 260); if (WOK[c] < 0.1) { a += 30 * AIN[c]; r = 60 + rand(0, 140); } x = TPX[i]; z = TPZ[i]; } x += sind(a) * r; z += cosd(a) * r; }
  if (x > 40 && z > 40 && x < 2008 && z < 2008) {
    i = NVC[Math.floor(z / 8) * 256 + Math.floor(x / 8) + 1];
    if (i > 0 && i < 26) {
      y = gUp(x, z); i = 0;
      while (i < 3) {
        i++; r = PFX[i] - x; w = PFZ[i] - z; d = Math.sqrt(r * r + w * w); g = gUp(PFX[i], PFZ[i]);
        if (d > 60 && d < 780 + enD) {
          sees(x, y + 2.4, z, PFX[i], g + 1.7, PFZ[i], 5);
          // (it sees him; he sees no more of it than its turret)
          if (svR == 1) { q += 1.1 - Math.abs(d - enD) / 1100; sees(PFX[i], g + 2.4, PFZ[i], x, y + 0.8, z, 5); if (svR == 0) q += 0.7; }
        }
      }
      r = x - TPX[c]; w = z - TPZ[c]; q = q - Math.sqrt(r * r + w * w) / 700; i = 0; while (i < NU) { i++; if (i != c && UTM[i] == UTM[c] && UAL[i] > 0) { r = WGX[i] - x; w = WGZ[i] - z; if (r * r + w * w < 1600) q -= 0.7; } }
      if (q > wpB) { wpB = q; wpX = x; wpZ = z; }
    }
  }
}
// who does what: two (one, when it is theirs) take the point, the others cover them, one goes round
function parts(at) {
  let i = 0, n = 0, w = 2, e = 0, f = 0, d = 0, p = 1000000000, q = 0, b = mapN * FGN - FGN;
  if (cpO == at) w = 1; else if (cpO > 0 && WIT[at] > 1) w = 3;
  while (i < NU) { i++; if (UTM[i] == at && UAL[i] > 0 && UBO[i] == 1) { d = (TPX[i] - FGT[b + 1]) * (TPX[i] - FGT[b + 1]) + (TPZ[i] - FGT[b + 2]) * (TPZ[i] - FGT[b + 2]); if (WRO[i] == 0) { n++; if (d >= q) { q = d; f = i; } } else if (d < p && AIT[i] == 0) { p = d; e = i; } } }
  if (n < w && e > 0) { WRO[e] = 0; WMO[e] = 0; } if (n > w && f > 0) { WRO[f] = 1; WMO[f] = 0; }
}
// how far tank ac has to back (m) until tank ae does not see it any more; 0: there is no such place
function hideOf(ac, ae) {
  let c = ac * 1, e = ae * 1, n = 0, r = 0, x = 0, z = 0, y = 0, s = sind(UHD[c]), d = cosd(UHD[c]);
  while (n < 5 && r == 0) { n++; x = TPX[c] - s * n * 7; z = TPZ[c] - d * n * 7; if (NVC[Math.floor(z / 8) * 256 + Math.floor(x / 8) + 1] == 0) n = 9; else { y = gUp(x, z); sees(TPX[e], TPY[e] + 2.5, TPZ[e], x, y + 2.4, z, 5); if (svR == 0) r = n * 7 + 1; } }
  return r;
}
// on its way: the farthest of the next three squares to which nothing stands in the straight line -> nvX nvZ, nvL
function ahead(ac) {
  let c = ac * 1, n = 3, i = 0, k = 1, x = 0, z = 0;
  while (k > 0) {
    navNext(c - 1, TPX[c], TPZ[c], n); k = 0; i = 0;
    while (i < n * 4 && n > 1) { i++; if (k == 0) { x = TPX[c] + (nvX - TPX[c]) * i / (n * 4); z = TPZ[c] + (nvZ - TPZ[c]) * i / (n * 4); k = standsAt(x, z, TKS[TNK[c] * SPN - SPN + 32] + 0.2, 0); } }
    n += -1;
  }
}
// ---- crew ac for adt seconds: what the driver and the gunner want (UTH UST UYW UPT), and whether it fires
function wits(ac, adt) {
  let c = ac * 1, dt = adt * 1, k = TNK[c] * SPN - SPN, t = AIT[c], e = 0, i = 1, d = 0, best = 1000000000, x = 0, y = 0, z = 0, a = 0, v = 0, w = 0, s = shellOf(c), q = 0, h = 0, b = 0, lv = WIT[UTM[c]], sk = 0.6 + lv * 0.3, m = WMO[c];
  WTI[c] += dt; AIC[c] -= dt;
  if (AIC[c] <= 0) {
    AIC[c] = 0.4 + rand(0, 10) / 50;
    // whom: the nearest it sees, rather one it can go through, rather the one it has already
    while (i <= NU) { if (UTM[i] != UTM[c] && UAL[i] > 0 && SEE[c * 16 - 16 + i] >= 1) { x = TPX[i] - TPX[c]; z = TPZ[i] - TPZ[c]; d = x * x + z * z; if (i == t) d = d * 0.4; if (lv > 0) d = d * (2.5 - 1.5 * odds(c, i, Math.sqrt(x * x + z * z), 0)); if (d < best) { best = d; e = i; } } i++; }
    if (e != t) { t = e; AIT[c] = t; AIU[c] = 0; AIH[c] = 0; if (e > 0 && e != WLT[c]) { WLT[c] = e; AIA[c] = 0.42 / sk * (1 - 0.28 * TKS[k + 42]); } AIE[c] = AIA[c] * rand(-100, 100) / 100; AIF[c] = AIA[c] * rand(-70, 70) / 100; WTR[c] = 0; }
    if (t > 0) {
      // how it stands against him; where to aim (the beginners: just at the middle of him)
      x = TPX[t] - TPX[c]; z = TPZ[t] - TPZ[c]; d = Math.sqrt(x * x + z * z); WDG[c] = odds(t, c, d, 0); i = 0; if (d > 550) i = 1; if (WTR[c] == 1) i = 2; WOK[c] = odds(c, t, d, i); if (lv > 0 && WOK[c] < 0.05) {
        // (it cannot go through him there: from near by it takes his track)
        if (lv > 1 && d < 420 && UKL[t] <= 0 && UKR[t] <= 0) trackOf(c, t);
      }
      WAU[c] = wkU; AIP[c] = wkY; if (lv == 0) { WAU[c] = 0; AIP[c] = 1.3; }
      // (the better shell, when the usual one would not go through)
      i = TKS[k + 26]; USH[c] = 1; if (lv > 0 && WSP[c] > 0 && TKS[k + 27] > 1) { q = SHL[i * SHN + SHN + 1]; if (q > 2 && q < 5) { if (pierce(i, d) < wkM * 1.02) USH[c] = 2; } }
    }
    if (m == 1) { ahead(c); AIX[c] = nvX; AIZ[c] = nvZ; AIL[c] = nvL; if (nvL < 14) { m = 2; WTI[c] = 0; } if (nvL > 900000) m = 0; }
  }
  d = 0;
  if (t > 0) {
    // the gun: where it will be when the shell arrives, so much higher as the shell falls; and the error, less with every shot and with time
    x = TPX[t] - TPX[c]; z = TPZ[t] - TPZ[c]; d = Math.sqrt(x * x + z * z); q = timeOf(s, d) * UVL[t]; b = t * 9 - 9; x += TRO[b + 7] * q + z / d * WAU[c]; z += TRO[b + 9] * q - x / d * WAU[c]; y = TPY[t] + AIP[c] - TPY[c] - TKI[TNK[c] * TKN2 - TKN2 + 16];
    AIU[c] += dt; AIA[c] = AIA[c] * (1 - dt * 0.06); if (AIA[c] < 0.05) AIA[c] = 0.05;
    UYW[c] = ang(x, z) + AIE[c]; UPT[c] = atand(y / (d + 0.1)) + rise(s, d) + AIF[c];
    if (URL[c] <= 0 && USG[c] <= 0 && UBR[c] > 0 && AIU[c] > 0.9 / sk && d < 1600 && WOK[c] > -0.5) {
      gunAt(c, TKS[k + 15] + 0.4); a = wrap(ang(gnU, gnW) - UYW[c]); h = asind(gnV) - UPT[c];
      if (Math.abs(a) < 0.09 + 6 / (d + 20) && Math.abs(h) < 0.07 + 4 / (d + 20)) {
        // is the way free (nobody of its own side in it)?
        ox = gnX; oy = gnY; oz = gnZ; h = x; b = z; x = TPX[c] + x - ox; y = TPY[t] + AIP[c] - oy; z = TPZ[c] + z - oz; q = Math.sqrt(x * x + y * y + z * z); dx = x / q; dy = y / q; dz = z / q; x = h; z = b; noTr = 1; anyH = 1; trace(q - 5); noTr = 0; anyH = 0;
        if (hK == 0) {
          if (UCH[c] == 2) WSP[c] -= 1; fire(c); AIA[c] = AIA[c] * 0.62; AIE[c] = AIA[c] * rand(-100, 100) / 100; AIF[c] = AIA[c] * rand(-70, 70) / 100;
          // out of sight while it loads, if he can hurt it
          if (lv > 1 && WDG[c] > 0.3 && m < 3 && (m == 2 || WRO[c] > 0) && TKS[k + 12] > 4) { h = hideOf(c, t); if (h > 0) { m = 3; WBD[c] = h; WBK[c] = h; WTI[c] = 0; } }
        } else { if (WTR[c] == 0) { WTR[c] = 1; AIC[c] = 0; } else if (AIU[c] > 5) { AIW[c] = 5; AIU[c] = 0; WTR[c] = 0; } }
      }
    }
    // (men under the open sky: the machine gun, while the gun is loaded)
    if (d < 420 && URL[c] > 0.7 && USG[c] <= 0 && AIU[c] > 1.5 && TKS[TNK[t] * SPN - SPN + 51] == 1 && lvK > 0) rake(c, t, d, dt);
  } else if (m < 3) { a = UHD[c]; if (m == 2) a = WGA[c]; a += sind(btT * 22 + c * 77) * 32; UYW[c] = a; UPT[c] = asind(TRO[c * 9 - 1]) * cosd(a - UHD[c]); }
  // hit by somebody else than whom it aims at: out of his sight
  if (WHT[c] > 0) { i = WHT[c]; WHT[c] = 0; if (i != t && lv > 0 && m < 3 && UTM[i] != UTM[c]) { h = hideOf(c, i); if (h > 0) { m = 3; WBD[c] = h; WBK[c] = h; WTI[c] = 0; } } }
  // ---- the driver
  if (AIW[c] > 0) AIW[c] -= dt; h = 0; if (UKL[c] > 0 || UKR[c] > 0 || UEN[c] <= 0 || UGB[c] <= 0 || USD[c] > 0) h = 1;
  // it cannot go through him there: round to his side
  if (t > 0 && lv > 0 && WOK[c] < 0.1 && AIU[c] > 9 && WRO[c] > 0 && m == 2 && AIW[c] <= 0) { WRO[c] = 2; m = 0; AIU[c] = 0; AIW[c] = 9; }
  if (AIR[c] > 0) { AIR[c] -= dt; v = -0.9; w = AIS[c]; }
  else if (m == 3) { v = -1; WBK[c] = WBK[c] - Math.abs(UVL[c]) * dt; if (WBK[c] <= 0 || WTI[c] > 9 || h == 1) { m = 4; WBD[c] = WBD[c] - WBK[c]; WTI[c] = 0; } }
  else if (m == 4) { if ((URL[c] < 1.2 && UBR[c] > 0 || WTI[c] > 25) && h == 0) { m = 5; WBK[c] = WBD[c] + 1; WTI[c] = 0; } }
  else if (m == 5) { v = 0.8; WBK[c] = WBK[c] - Math.abs(UVL[c]) * dt; if (WBK[c] <= 0 || WTI[c] > 9) { m = 2; WTI[c] = 0; } }
  else if (t > 0 && AIW[c] <= 0 && d < 1300 && WOK[c] > -0.5 && (d > 45 || WRO[c] != 0) && (m != 1 || TKS[k + 38] < 2 && (lv == 0 || WRO[c] != 0 || URL[c] < 1.3))) {
    // (a gun that is held both ways fires on the move)
    // it halts, its front towards him (slanted, if that makes it thicker); who takes the point drives on while it loads
    AIH[c] += dt; if (AIH[c] > 24 && m == 1) { AIH[c] = 0; AIW[c] = 7; } i = TNK[c] * WEN - WEN; q = 4; if (WEK[i + 12] > WEK[i + 3] * 1.08) q = 26; a = wrap(ang(x, z) + AIN[c] * q - UHD[c]); w = a / 15; if (Math.abs(a) < 5) w = 0; if (URL[c] > 1.5 && d < 200 && Math.abs(a) < 60) v = -0.5;
    if (UBR[c] <= 0 && m < 3) { i = hideOf(c, t); if (i > 0) { m = 3; WBD[c] = i; WBK[c] = i; WTI[c] = 0; } }
  } else if (m == 1) {
    a = wrap(ang(AIX[c] - TPX[c], AIZ[c] - TPZ[c]) - UHD[c]); w = a / 18; v = 1 - Math.abs(a) / 60; if (v < 0) v = 0;
    // (behind another tank it waits; round one that stands it goes, on the side that is nearer; beside one it falls back)
    i = 1; while (i <= NT) { if (i != c) { x = TPX[i] - TPX[c]; z = TPZ[i] - TPZ[c]; if (x * x + z * z < 170) {
      q = x * sind(UHD[c]) + z * cosd(UHD[c]); a = x * cosd(UHD[c]) - z * sind(UHD[c]);
      if (Math.abs(a) < 3.6 && q > 3) { if (UAL[i] > 0 && Math.abs(UVL[i]) < 0.5 && AIL[c] < 60) { m = 2; WTI[c] = 0; } if (UAL[i] == 0 || Math.abs(UVL[i]) < 0.5) { w = 0.8 * AIN[c]; if (a > 0.8) w = -0.8; if (a < -0.8) w = 0.8; if (v < 0.45) v = 0.45; } else if (c > i) v = 0.2; }
      else if (c > i && Math.abs(a) < 4.6 && Math.abs(q) < 5 && UVL[i] > 0.5) v = v * 0.35;
    } } i++; }
    if (v > 0.25 && Math.abs(UVL[c]) < 0.4 && h == 0) { AIK[c] += dt; if (AIK[c] > 2.4) { AIK[c] = 0; AIR[c] = 1.6 + rand(0, 20) / 10; AIS[c] = rand(0, 2) - 1; } } else AIK[c] = 0;
  } else if (m == 2) {
    // at its place: it looks where they come from; after a while it looks for another place (not while it takes the point)
    a = wrap(WGA[c] - UHD[c]); if (Math.abs(a) > 12) w = a / 40; if (WTI[c] > 24 + mod(c * 7, 20) && (WRO[c] > 0 || cpO == UTM[c])) { m = 0; if (WRO[c] == 2 && rand(0, 1) == 0) AIN[c] = 0 - AIN[c]; }
  }
  if (w > 1) w = 1; if (w < -1) w = -1; UTH[c] = v; UST[c] = w; WMO[c] = m;
}
