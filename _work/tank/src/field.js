// ============================================================
// What else happens on the field: shells of guns that stand beyond the horizon, bombs and the aeroplanes that bring them, houses that fall and burn.
// ============================================================
// on their way down: until they are there (s), where, how much goes off (kg of TNT; from 50 up: a bomb), 1: it has been heard
// (and whose it is: 0 nobody's, the player's own guns'; brO: of what is being reckoned now)
let FLT = [], FLX = [], FLZ = [], FLK = [], FLH = [], FLO = [], brO = 0;
// what every house can still take (kg), those that are falling: which, since when (s)
let HSL = [], HFG = [], HFT = [];
// what burns after it: how long still (s), where
let FRT = [0, 0, 0, 0], FRX = [0, 0, 0, 0], FRY = [0, 0, 0, 0], FRZ = [0, 0, 0, 0];
// how long every tank has stood still (s); until the next barrage, until the player's guns may fire again; whistles: until the next one
let STL = [], brT = 0, myT = 0, whT = 0, brX = 0, brZ = 0, brW = 0, myX = 0, myZ = 0, myS = 0;
const MYWAIT = 75;
function fieldClear() {
  let i = 0, g = 0;
  FLT = []; FLX = []; FLZ = []; FLK = []; FLH = []; FLO = []; brO = 0; HFG = []; HFT = []; HSL = []; STL = []; brT = 38 + rand(0, 25); myT = 20; myS = 0; whT = 0; brW = 0; avS = 0; avT = 50 + rand(0, 40); while (i < 16) { i++; STL.push(0); } i = 0; while (i < 4) { i++; FRT[i] = 0; }
  // (how strong a house is: by the ground it covers)
  i = 0; while (i < BLG.length) { i++; g = BLG[i]; if (g > 0) { while (HSL.length < g && HSL.length < 44) HSL.push(1); HSL[g] += BLK[i * 6 - 3] * BLK[i * 6 - 2] * 0.11; } }
}
function cubeRoot(av) { let v = ex(Math.log(av) / 3); return v; }
// ---- the house at ax az, am metres round it -> its number, 0: none
function houseAt(ax, az, am) {
  let x = ax * 1, z = az * 1, n = 0, i = 0, r = 0, u = 0, w = 0, co = 0, si = 0;
  if (x > 0 && z > 0 && x < 2048 && z < 2048) n = BKH[Math.floor(z / 32) * 64 + Math.floor(x / 32) + 1];
  while (n > 0) {
    i = BKI[n]; n = BKN[n];
    if (BLG[i / 6 + 1] > 0 && BLK[i + 3] > 0) { co = cosd(BLK[i + 5]); si = sind(BLK[i + 5]); u = x - BLK[i + 1]; w = z - BLK[i + 2]; if (Math.abs(u * co + w * si) < BLK[i + 3] + am && Math.abs(w * co - u * si) < BLK[i + 4] + am) { r = BLG[i / 6 + 1]; n = 0; } }
  }
  return r;
}
// it is hit by so many kg
function hurtHouse(ag, akg) { let g = ag * 1; if (g > 0) { if (HSL[g] > 0) { HSL[g] -= akg; /* (in a battle with others its leader's computer says when one falls) */ if (HSL[g] <= 0 && nwL == 0) HSL[g] = 0.01; if (HSL[g] <= 0 && HFG.length < 12) { HFG.push(g); HFT.push(0); houseDust(g, 0); } } } }
// the dust of its walls; aend 1: what was it lies there
function houseDust(ag, aend) {
  let i = 0, b = 0, n = 0, x = 0, z = 0, y = 0, hx = 0, hz = 0, co = 0, si = 0, k = 0, u = 0, h = 0, d = 99999;
  while (i < BLG.length && n < 4) {
    i++;
    if (BLG[i] == ag) {
      b = i * 6 - 6; x = BLK[b + 1]; z = BLK[b + 2]; hx = BLK[b + 3]; if (hx < -500) hx += 1000; hz = BLK[b + 4]; h = BLK[b + 6]; co = cosd(BLK[b + 5]); si = sind(BLK[b + 5]); y = gUp(x, z); n++; k = -2; u = sFar(x, z); if (u < d) { d = u * 1; brU = x * 1; brV = z * 1; }
      fxNew();
      while (k < 3) { u = k * hx * 0.42; if (aend == 1) { puffs(fxG, 11, 5, x + co * u, y + 1, z + si * u, hz * 0.6, 0, 0.7, 0, 3.4, 1.6 + hz * 0.16, 8); } else { puffs(fxG, 11, 5, x + co * u, y + h * 0.5, z + si * u, hz * 0.7, 0, 0.4, 0, 2.6, 1.3 + hz * 0.16, 4.5); puffs(fxG, 7, 2, x + co * u, y + h * 0.8, z + si * u, hz * 0.7, 0, 2, 0, 4, 0.22, 1.6); } k++; }
    }
  }
  if (aend == 0 && d < 420) sNear(d, Q_CRUM);
}
let brU = 0, brV = 0;
// something burns at ax ay az for as s
function fire4(ax, ay, az, as) { let i = 1, k = 1; while (i < 5) { if (FRT[i] < FRT[k]) k = i * 1; i++; } FRT[k] = as * 1; FRX[k] = ax * 1; FRY[k] = ay * 1; FRZ[k] = az * 1; }
// ---- akg go off at ax az: the crater, the trees and walls round it, houses, tanks
function burst(ax, az, akg) {
  let x = ax * 1, z = az * 1, k = akg * 1, c = cubeRoot(k), y = gUp(x, z), g = houseAt(x, z, 0.3), i = 0, n = 1, a = 0, r = 0, d = sFar(x, z), b = 0;
  if (g > 0) { b = 1; hurtHouse(g, k * 1.6); } else if (standsAt(x, z, 0.9 * c, 0) == 0) pitNew(x, z, 1.15 * c, 0.38 * c);
  if (k < 50) fxHeavy(x, y + b * 3, z, 0.52 * c * (1 - b * 0.25)); else fxBomb(x, y + b * 2, z); if (k > 50) { i = 0; while (i < 8) { a = i * 45; houseNear(x + sind(a) * 5, z + cosd(a) * 5, k * 0.2); houseNear(x + sind(a) * 10, z + cosd(a) * 10, k * 0.07); i++; } } else { i = 0; while (i < 4) { a = i * 90 + 45; houseNear(x + sind(a) * 2, z + cosd(a) * 2, k * 0.3); i++; } }
  i = 0; while (i < 9 && n > 0) { n = standsAt(x, z, c * 1.1, 1); if (n > 0) breaks(n - 1); i++; } blown(x, z, c * 1.5);
  if (k > 50) { if (d < 330) sNear(d, Q_BOOM); else later(d, Q_BOOF, x, z, -1); } else sndHit(x, y, z, 5);
  r = c * 9 / (5 + d); if (r > 0.25 && r > viS) viS = r; i = 0; while (i < NT) { i++; if (UAL[i] > 0) burstAt(i, x, y, z, k, c); }
}
// (a house is only hurt once by the same)
function houseNear(ax, az, akg) { let g = houseAt(ax, az, 0.2); hurtHouse(g, akg); }
// what it does to tank ac: right on it, close by, near enough for its tracks
function burstAt(ac, ax, ay, az, ak, ar) {
  let c = ac * 1, k = TNK[c] * SPN - SPN, u = 0, w = 0, e = 0, h = 5, o = brO * 1;
  if (o > 0) { if (UTM[o] == UTM[c]) o = 0; }
  if (Math.abs(TPX[c] - ax) + Math.abs(TPZ[c] - az) < 30) {
    local(c, ax, ay + 0.4, az); u = Math.abs(lcX) - TKS[k + 32]; if (u < 0) u = 0; w = 0; if (lcZ > TKS[k + 30]) w = lcZ - TKS[k + 30]; if (lcZ < TKS[k + 31]) w = TKS[k + 31] - lcZ; e = Math.sqrt(u * u + w * w) / ar; if (ak > 50) h = 6;
    htB = 0; htF = 0; htM = 0;
    if (e < 1.5) hurtBy(c, o);
    if (UOW[c] == 0) e = 99;
    if (e < 0.02 && rand(1, 100) < 75 || e < 0.75 && h == 6) lost(c, o, h);
    else if (e < 1.5) {
      if (lcX > 0) torn(c, 1); else torn(c, 2); if (e < 0.5) { ox = ax * 1; oy = ay + 1.2; oz = az * 1; wave(c, o, ak * 300); }
      if (e < 0.9 && UEN[c] > 0.5) UEN[c] = 0.5; after(c, o); if (UAL[c] > 0 && c == PL) { viS = 3; big('포탄이 바로 옆에 떨어졌습니다', '궤도가 끊어졌습니다', REDD); }
    }
    if (UAL[c] > 0 && TKS[k + 51] == 1 && UOW[c] == 1) rained(c, o, ak * 1000, ax, ay + 0.3, az);
    // (a crew that is shelled does not stay)
    if (e < 9 && UBO[c] == 1 && lvK > 0 && WMO[c] == 2) { WMO[c] = 0; WTI[c] = 0; }
  }
}
// ---- an shells in ten seconds on a place, ar metres round it, the first one as seconds from now; two before them to find the range
function barrage(ax, az, an, ar, as) {
  let i = 0, a = rs(0, 360), r = ar * 0.9;
  falls(ax + sind(a) * r, az + cosd(a) * r, 7, as); falls(ax - sind(a) * r * 0.5, az - cosd(a) * r * 0.5, 7, as + 2.2);
  while (i < an) { a = rs(0, 360); r = Math.sqrt(rs(0, 1000) / 1000) * ar; falls(ax + sind(a) * r, az + cosd(a) * r, 7, as + 6 + i * 10 / an + rs(0, 60) / 100); i++; }
  brX = ax * 1; brZ = az * 1; brW = as * 1;
}
function falls(ax, az, akg, as) { if (FLT.length < 40 && ax > 20 && az > 20 && ax < 2028 && az < 2028) { FLT.push(as * 1); FLX.push(ax * 1); FLZ.push(az * 1); FLK.push(akg * 1); FLH.push(0); FLO.push(brO * 1); } }
// where the guns beyond the horizon fire next: at somebody who has not moved for long, or round the point; never where tanks come from
function barrageNew() {
  let b = mapN * FGN - FGN, x = 0, z = 0, i = 0, n = 0, c = 0, d = 0, ok = 1, r = 34 + rand(0, 22), h = 0;
  while (i < NU) { i++; if (UAL[i] > 0 && STL[i] > 14) { n++; if (rand(1, n) == 1) c = i * 1; } }
  if (c > 0 && rand(0, 99) < 45) { x = TPX[c] + rand(-14, 14); z = TPZ[c] + rand(-14, 14); } else {
    d = rand(0, 360); i = rand(20, 150); x = FGT[b + 1] + sind(d) * i; z = FGT[b + 2] + cosd(d) * i;
    // (or on a house that still stands not too far from the point)
    if (rand(0, 99) < 60) { i = 0; n = 0; while (i < BLG.length) { i++; if (BLG[i] > 0) { d = i * 6 - 6; if (BLK[d + 3] > 0 && Math.abs(BLK[d + 1] - FGT[b + 1]) + Math.abs(BLK[d + 2] - FGT[b + 2]) < 420) { n++; if (rand(1, n) == 1) h = d * 1; } } } if (n > 0) { x = BLK[h + 1]; z = BLK[h + 2]; r = 24 + rand(0, 10); } }
  }
  i = 0; while (i < 10) { n = b + 3 + (i - mod(i, 5)) * 5 + mod(i, 5) * 3; if (Math.abs(FGT[n + 1] - x) + Math.abs(FGT[n + 2] - z) < 150) ok = 0; i++; }
  if (ok == 1) { n = 9 + rand(0, 5); seed(); evGuns(x, z, n, r, 2.5); barrage(x, z, n, r, 2.5); brT = 42 + rand(0, 45); } else brT = 4;
}
// ---- the player's own guns (5): where the eye looks
function callGuns() {
  let x = 0, z = 0;
  if (myT > 0) big('포병이 아직 준비되지 않았습니다', str(Math.ceil(myT), '초 뒤에 부를 수 있습니다'), PALE);
  else {
    ox = cX; oy = cY; oz = cZ; dx = fX; dy = fY; dz = fZ; noTr = 1; anyH = 0; trace(2600); noTr = 0;
    if (hK == 0 || hK == 2) big('그곳에는 쏠 수 없습니다', '땅을 겨누고 5를 누르십시오', PALE);
    else { x = cX + fX * hT; z = cZ + fZ * hT; brO = PL * 1; seed(); evGuns(x, z, 10, 32, 7); barrage(x, z, 10, 32, 7); brO = 0; brW = 0; myT = MYWAIT * 1; myX = x * 1; myZ = z * 1; myS = 24; big('포격을 요청했습니다', str('7초 뒤   ', Math.floor(hT / 10 + 0.5) * 10, ' m 앞'), GOLD); }
  }
}
// ---- an aeroplane of the player's side with four bombs (7): where the eye looks; for SP
function callPlane() {
  let x = 0, z = 0;
  if (lvK > 0) {
    if (spN < SPAIR) big('SP가 모자랍니다', str('공습에는 ', SPAIR, ' SP가 듭니다'), PALE);
    else if (avS > 0) big('지금은 부를 수 없습니다', '공격기가 이미 떠 있습니다', PALE);
    else {
      ox = cX; oy = cY; oz = cZ; dx = fX; dy = fY; dz = fZ; noTr = 1; anyH = 0; trace(2600); noTr = 0;
      if (hK == 0 || hK == 2) big('그곳에는 부를 수 없습니다', '땅을 겨누고 7을 누르십시오', PALE);
      else { x = cX + fX * hT; z = cZ + fZ * hT; spN = spN - SPAIR; avB = 4; avA = 0; avI = PL * 1; seed(); evPlane(x, z, 1, 0); planeGo(x, z, 1, 0); myX = x * 1; myZ = z * 1; myS = 30; big('공습을 요청했습니다', str(Math.floor(avD / avV + 0.5), '초 뒤   ', Math.floor(hT / 10 + 0.5) * 10, ' m 앞'), GOLD); }
    }
  }
}
// ---- everything that goes on here by itself
function fieldStep(adt) {
  let i = 1, dt = adt * 1, x = 0, z = 0, k = 0, t = 0, g = 0;
  while (i <= NU) { if (Math.abs(UVL[i]) > 0.5 || UAL[i] == 0) STL[i] = 0; else STL[i] += dt; i++; }
  if (myT > 0) myT -= dt; if (myS > 0) myS -= dt; if (whT > 0) whT -= dt;
  if (lvK > 0 && btW == 0) { if (nwL == 1) brT -= dt; if (brT <= 0) barrageNew(); planeStep(dt); }
  // (who stands where it is going to come down is told when the first one is heard)
  if (brW > 0) { brW -= dt; if (brW <= 1.5) { brW = 0; if (UAL[PL] > 0 && Math.abs(TPX[PL] - brX) + Math.abs(TPZ[PL] - brZ) < 110) big('포격이 떨어집니다', '자리를 옮기십시오', REDD); } }
  i = 1;
  while (i <= FLT.length) {
    FLT[i] -= dt;
    if (FLT[i] < 1.72 && FLH[i] == 0) { FLH[i] = 1; if (whT <= 0 && sFar(FLX[i], FLZ[i]) < 190) { whT = 0.7; cue(Q_WHIS, 0, -1); } }
    if (FLT[i] <= 0) { x = FLX[i]; z = FLZ[i]; k = FLK[i]; FLT.removeAt(i); FLX.removeAt(i); FLZ.removeAt(i); FLK.removeAt(i); FLH.removeAt(i); brO = FLO[i] * 1; FLO.removeAt(i); burst(x, z, k); brO = 0; } else i++;
  }
  // houses: first the roof and the upper walls, then the rest
  i = 1;
  while (i <= HFG.length) {
    t = HFT[i]; g = HFG[i]; HFT[i] += dt;
    if (t < 0.25 && HFT[i] >= 0.25) houseGone(g, 0.74);
    if (HFT[i] >= 0.55) { houseGone(g, 0); ruins(g); houseDust(g, 1); HFG.removeAt(i); HFT.removeAt(i); if (rand(0, 99) < 60) fire4(brU, gUp(brU, brV) + 0.6, brV, 35 + rand(0, 50)); } else i++;
  }
  i = 1; while (i < 5) { if (FRT[i] > 0) { FRT[i] -= dt; fxBurn(FGL + i, FRX[i], FRY[i], FRZ[i], dt); } i++; }
}

// ---- an aeroplane: down towards somebody of the other side, low over him with two bombs or with its guns, then up and away in a turn.
// avS 1: there is one; where, which way (x z), how fast (m/s), how far still to the place it is after (m), how high over it at the end (m), how long its bombs fall (s), how many it still has; 1: it has been heard; its paint, how it is banked, how steep it flies (degrees); until the next (s);
// (avI: who has called it, 0 nobody; avJ: the middle of its bombs)
// whom it is after, whose it is; from where on it flies level (m); 1: it fires its guns, until the next round, until the next piece of their sound (s); to which side it turns away
let avS = 0, avX = 0, avY = 0, avZ = 0, avU = 0, avW = 1, avV = 120, avD = 0, avH = 90, avF = 5, avB = 0, avQ = 0, avP = 1, avR = 0, avK = 0, avT = 60, avG = 0, avO = 0, avL = 300, avA = 0, avC = 0, avM = 0, avN = 1, avI = 0, avJ = 1.5;
function planeNew() {
  let b = mapN * FGN - FGN, i = 0, n = 0, c = 0, x = FGT[b + 1] + rand(-90, 90), z = FGT[b + 2] + rand(-90, 90), s = rand(1, 2), q = 0, ok = 1;
  // (whom: anybody of theirs, sooner somebody who stands; where the other tanks are close to him nobody throws anything)
  while (i < NU) { i++; if (UTM[i] != s && UAL[i] > 0) { q = 1 + Math.floor(STL[i] / 6); if (q > 4) q = 4; n += q; if (rand(1, n) <= q) c = i * 1; } }
  if (c > 0) { x = TPX[c] + TRO[c * 9 - 2] * UVL[c] * 4 + rand(-11, 11); z = TPZ[c] + TRO[c * 9] * UVL[c] * 4 + rand(-11, 11); i = 0; while (i < NU) { i++; if (UTM[i] == s && UAL[i] > 0 && Math.abs(TPX[i] - x) + Math.abs(TPZ[i] - z) < 45) ok = 0; } }
  avB = 0; avA = 0; if (ok == 1) { if (c > 0 && rand(0, 99) < 62) avB = 2; else avA = 1; } avI = 0; seed(); evPlane(x, z, s, c); planeGo(x, z, s, c);
}
// one of side as on its way to ax az, where tank ac stands (0: nobody) with what avB and avA say
function planeGo(ax, az, as, ac) {
  let b = mapN * FGN - FGN, i = 0, n = 0, c = ac * 1, x = ax * 1, z = az * 1, a = 0, s = as * 1, y = 0, q = 0, e = 0, u = 0, v = 0, h = 0; avJ = (avB + 1) / 2;
  // (from its own side's part of the land)
  i = b + 3 + sideOf(s) * 25; n = b + 3 + sideOf(3 - s) * 25; a = ang(FGT[n + 7] - FGT[i + 7], FGT[n + 8] - FGT[i + 8]) + rs(-42, 42); avU = sind(a); avW = cosd(a);
  avV = 118; e = 76 + rs(0, 20); if (ERJ[erN] == 1) { avV = 185; e = 90 + rs(0, 24); } avF = Math.sqrt(2 * e / 9.81); avL = 230; if (avB > 0) avL = avV * avF + 70;
  // (so high that it comes over every hill on its way)
  avD = 1750; n = gUp(x, z); q = n + e; i = -9; while (i < 24) { i++; u = x - avU * i * 60; v = z - avW * i * 60; if (u > 4 && u < 2044 && v > 4 && v < 2044) { h = 0; if (i * 60 > avL) h = (i * 60 - avL) * 0.11; if (i < -3) h = (-3 - i) * 12; y = gUp(u, v) + 44 - h; if (y > q) q = y; } }
  avH = q - n; avF = Math.sqrt(2 * avH / 9.81); if (avB > 0) avL = avV * avF + 70; avX = x - avU * avD; avZ = z - avW * avD; avY = q + (avD - avL) * 0.11; avK = -6.3; avS = 1; avQ = 0; avR = 0; avG = c * 1; avO = s * 1; avC = 0; avM = 0; avN = rs(0, 1) * 2 - 1; i = 1; while (i < NU && UTM[i] != s) i++; avP = TNK[i] * 1;
}
function planeStep(adt) {
  let t = 0, x = 0, y = 0, z = 0, l = 0, p = 0;
  if (avS == 0) { if (nwL == 1) avT -= adt; if (avT <= 0) planeNew(); }
  else {
    avX += avU * avV * adt; avZ += avW * avV * adt; avD -= avV * adt;
    // down, level, up; straight, then round
    p = -6.3; if (avD < avL) p = 0; if (avD < -130) p = 13; avK += (p - avK) * (1 - 1 / (1 + adt * 2.2)); avY += avV * sind(avK) * adt;
    p = sind(avD * 0.9) * 4; if (avD < -170) p = 44 * avN; avR += (p - avR) * (1 - 1 / (1 + adt * 1.6)); if (avD < -170) { p = ang(avU, avW) - avR * 0.13 * adt; avU = sind(p); avW = cosd(p); }
    // (heard so early that the recording is loudest when it is nearest)
    if (avQ == 0) { x = cX - avX; z = cZ - avZ; t = (x * avU + z * avW) / avV; if (t < 3.5) { avQ = 1; x = Math.abs(x * avW - z * avU); if (x < 620) { if (ERJ[erN] == 1) cue(Q_JETF, 0, -1); else cue(Q_PROP, 0, -1); } if (avB + avA > 0 && avO != UTM[PL] && UAL[PL] > 0) { x = avX + avU * avD - TPX[PL]; z = avZ + avW * avD - TPZ[PL]; if (Math.abs(x) + Math.abs(z) < 130) big('적 공격기', '움직이거나 몸을 숨기십시오', REDD); } } }
    if (avB > 0 && avD < avV * avF + (avB - avJ) * 16) { avB -= 1; brO = avI * 1; falls(avX + avU * avV * avF, avZ + avW * avV * avF, 125, avF); brO = 0; if (avB == 0) myS = 0; }
    // its guns: a line of strikes that runs over the place
    if (avA == 1 && avD < 660 && avD > 250) {
      if (avC == 0) { fxNew(); mgG = fxG * 1; mgL = 0; if (avG > 0) { if (UBO[avG] == 1) { WMO[avG] = 0; WTI[avG] = 0; } } } avC += adt; avM -= adt; if (avM <= 0) { x = sFar(avX, avZ); if (x < 700) { p = 2; if (ERJ[erN] == 1) p = 3; cue(Q_MGUN, p, -1); } avM = MGL * 1; }
      while (avC >= 0.056) {
        avC -= 0.055; avN = 0 - avN; p = 42 - (avD - 250) * 0.26; x = avX + avU * (avD + p) + rand(-50, 50) / 10; z = avZ + avW * (avD + p) + rand(-50, 50) / 10; y = gUp(x, z); ox = avX + avW * avN * 2.3 + avU * 3; oz = avZ - avU * avN * 2.3 + avW * 3; oy = avY - 0.5; x -= ox; y -= oy; z -= oz; l = Math.sqrt(x * x + y * y + z * z);
        if (BUT.length < 22) { puffs(mgG, 8, 1, ox, oy, oz, 0, avU * avV, 0, avW * avV, 0, 0.5, 0.06); BUX.push(ox * 1); BUY.push(oy * 1); BUZ.push(oz * 1); BUU.push(x / l * 800); BUV.push(y / l * 800 + l * 0.0061); BUW.push(z / l * 800); BUP.push(ox * 1); BUQ.push(oy * 1); BUR.push(oz * 1); BUT.push(0); BUO.push(0); }
      }
    }
    if (avD < -1900) { avS = 0; avI = 0; avT = 45 + rand(0, 55); }
  }
}
