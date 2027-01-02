// ============================================================
// The tanks as things that weigh something: what each one is doing (lists whose names begin with U, one number a tank), how it drives, what stands in its way, how its turret and gun are laid.
// What the kinds are (bake/<tank>.mjs: spec) is in TKS, SPN numbers each:
//   1 mass (t), 2 what its engine gives at the tracks (kW), 3 fastest ahead, 4 behind, 5 across country (m/s), 6 turns (degrees/s), 7: 1 on the spot, 8 turret, 9 gun (degrees/s), 10 11 the gun down, up (degrees), 12 loading (s),
//   13 rounds, 14 crew, 15 from the trunnions to the muzzle (m), 16 .. 18 the sight from the trunnions, 19 20 its fields (degrees), 21 22 its powers, 23 .. 25 the commander's eye from the turret's middle, 26 first of its shells - 1, 27 how many,
//   28 first of what is inside - 1, 29 how many, 30 31 front and rear of its tracks, 32 half its width, 33 .. 35 an exhaust, 36 nation, 37 year,
//   38 how its gun is held while it drives (0 not at all, 1 up and down, 2 to the sides too), 39 who loads (3 the loader, 1 the commander, 0 a machine), 40 who lays the gun (2 the gunner, 1 the commander),
//   41 how far ahead of the trunnions its barrel begins (m: what is hit there is the barrel, what is behind it the shield, or the whole upper part of a turret that rocks with the gun),
//   42 how it finds the range (0 by eye, 1 a rangefinder of two eyes, 2 a laser), 43 1 a sight that sees heat, 44 1 a computer that leads the gun, 45 where along the hull its engine begins (m), 46 how often it can throw smoke,
//   47 how many rounds lie ready where they are loaded from (0: all of them), 48 how long loading takes when these are gone, and how long it takes to bring one there (s; standing still),
//   49 from which turn of the turret on its gun is lifted over the engine (degrees), 50 how low it goes there (degrees; bake/stop.mjs), 51 1 its turret has no roof, 52 .. 54 the muzzle of its machine gun from the trunnions (aside, up, ahead: m)
// ============================================================
// team (1, 2), 1 alive; heading, speed, turning (degrees/s); how far its hull rocks (pitch, roll, slopes) and how fast; what the driver wants (-1 .. 1; to the left)
let UTM = [], UAL = [], UHD = [], UVL = [], UTN = [], UPA = [], UPV = [], URA = [], URV = [], UTH = [], UST = [];
// where the gunner wants to point (world, degrees); how fast turret and gun turn now; loading left (s), what is in the gun, what comes next; the tracks (s until they are mended), engine, gearbox, breech, traverse gear (1 whole .. 0), on fire (s)
let UYW = [], UPT = [], UTV = [], UGV = [], URL = [], UCH = [], USH = [], UKL = [], UKR = [], UEN = [], UGB = [], UBR = [], UTG = [], UFI = [];
// how long until somebody else sits at the driver's, at the gunner's place (s); where the gun was to point in the last step (world), and how far that was round and up then as the hull sees it (degrees)
let USD = [], USG = [], UYO = [], UPO = [], UWO = [], UEO = [];
// how the ground's unevenness tilts it (pitch, roll: slopes)
let bpP = 0, bpR = 0;
// how often it can still throw smoke; the rounds that lie ready, how long the next one has been on its way there (s)
let USM = [], URD = [], URN = [];
// extinguishers it has left
let UEX = [];
// (an accident of the sums: nobody's tank goes faster than this)
let drC = 0;
function unitsClear() { UTM = []; UAL = []; UHD = []; UVL = []; UTN = []; UPA = []; UPV = []; URA = []; URV = []; UTH = []; UST = []; UYW = []; UPT = []; UTV = []; UGV = []; URL = []; UCH = []; USH = []; UKL = []; UKR = []; UEN = []; UGB = []; UBR = []; UTG = []; UFI = []; UBN = []; UMN = []; UFB = []; UFX = []; UFP = []; USD = []; USG = []; UYO = []; UPO = []; UWO = []; UEO = []; USM = []; URD = []; URN = []; UEX = []; ULF = []; UBY = []; UHW = []; UOW = []; UBO = []; NGX = []; NGZ = []; NGH = []; NGV = []; NGA = []; NHO = []; NHT = []; NMG = []; NES = []; tanksClear(); }
// one more tank: kind ak, team at, at ax az, heading ah
function unitNew(ak, at, ax, az, ah) {
  tankNew(ak, ak); UTM.push(at * 1); UAL.push(1); UHD.push(0); UVL.push(0); UTN.push(0); UPA.push(0); UPV.push(0); URA.push(0); URV.push(0); UTH.push(0); UST.push(0); UYW.push(0); UPT.push(0); UTV.push(0); UGV.push(0); URL.push(0); UCH.push(1); USH.push(1); UKL.push(0); UKR.push(0); UEN.push(1); UGB.push(1); UBR.push(1); UTG.push(1); UFI.push(0); UBN.push(0); UMN.push(0); UFB.push(0); UFX.push(0); UFP.push(0); USD.push(0); USG.push(0); UYO.push(0); UPO.push(0); UWO.push(0); UEO.push(0); USM.push(0); URD.push(0); URN.push(0); UEX.push(0); ULF.push(0); UBY.push(0); UHW.push(1); UOW.push(1); UBO.push(0); NGX.push(0); NGZ.push(0); NGH.push(0); NGV.push(0); NGA.push(0); NHO.push(0); NHT.push(0); NMG.push(0); NES.push(0);
  unitPut(NT, ax, az, ah);
}
// tank ac new again, at ax az
function unitPut(ac, ax, az, ah) {
  let c = ac * 1, i = 0;
  UAL[c] = 1; UHD[c] = ah * 1; UVL[c] = 0; UTN[c] = 0; UTH[c] = 0; UST[c] = 0; UYW[c] = ah * 1; UPT[c] = 0; UTV[c] = 0; UGV[c] = 0; URL[c] = 0; UCH[c] = 1; USH[c] = 1; UKL[c] = 0; UKR[c] = 0; UEN[c] = 1; UGB[c] = 1; UBR[c] = 1; UTG[c] = 1; UFI[c] = 0; UBN[c] = 0; UMN[c] = 0; UFB[c] = 0; UFX[c] = 9; USD[c] = 0; USG[c] = 0; USM[c] = TKS[TNK[c] * SPN - SPN + 46]; URD[c] = TKS[TNK[c] * SPN - SPN + 47]; URN[c] = 0; UEX[c] = 1; if (TKS[TNK[c] * SPN - SPN + 37] > 1959) UEX[c] = 2; i = c * MMX - MMX; while (i < c * MMX) { i++; MDS[i] = 100; } i = 0;
  TPX[c] = ax * 1; TPZ[c] = az * 1; TTU[c] = 0; TGU[c] = 0; TBR[c] = 0; THW[c] = 0; while (i < 32) { TWH[c * 32 - 31 + i] = 0; i++; } i = 1; while (i <= ERU.length) { if (Math.floor(ERU[i] / 1048576) == c) ERU.removeAt(i); else i++; }
  UPV[c] = 0; URV[c] = 0; stand(c); UPA[c] = stP; URA[c] = stR; stand(c);
}
// ---- degrees from +z towards +x
function ang(ax, az) { let a = atand(ax / (Math.abs(az) + 0.0000001)); if (az < 0) a = 180 - a; return a; }
function wrap(aa) { let a = aa * 1; a = a - Math.floor((a + 180) / 360) * 360; return a; }
// ---- how the ground lies under tank ac: stP, stR slopes along it and across; then its frame
let stP = 0, stR = 0, stY = 0;
function stand(ac) {
  let c = ac * 1, b = c * 9 - 9, k = TNK[c] * SPN - SPN, s = sind(UHD[c]), d = cosd(UHD[c]), zf = TKS[k + 30] * 0.62, zr = TKS[k + 31] * 0.62, w = TKS[k + 32] * 0.8, x = TPX[c], z = TPZ[c], h1 = 0, h2 = 0, h3 = 0, h4 = 0, fx = 0, fy = 0, fz = 0, lx = 0, ly = 0, lz = 0, l = 0;
  h1 = gUp(x + s * zf + d * w, z + d * zf - s * w); h2 = gUp(x + s * zf - d * w, z + d * zf + s * w); h3 = gUp(x + s * zr + d * w, z + d * zr - s * w); h4 = gUp(x + s * zr - d * w, z + d * zr + s * w);
  stP = (h1 + h2 - h3 - h4) / 2 / (zf - zr); stR = (h1 + h3 - h2 - h4) / (4 * w); stY = (h3 + h4) / 2 - zr * stP;
  l = 1 / Math.sqrt(1 + UPA[c] * UPA[c]); fx = s * l; fy = UPA[c] * l; fz = d * l; lx = d; ly = URA[c]; lz = 0 - s; l = lx * fx + ly * fy + lz * fz; lx = lx - fx * l; ly = ly - fy * l; lz = lz - fz * l; l = 1 / Math.sqrt(lx * lx + ly * ly + lz * lz); lx = lx * l; ly = ly * l; lz = lz * l;
  TRO[b + 1] = lx; TRO[b + 2] = ly; TRO[b + 3] = lz; TRO[b + 4] = fy * lz - fz * ly; TRO[b + 5] = fz * lx - fx * lz; TRO[b + 6] = fx * ly - fy * lx; TRO[b + 7] = fx; TRO[b + 8] = fy; TRO[b + 9] = fz; TPY[c] = stY - 0.02;
}
// ---- tank ac for adt seconds
function drive(ac, adt) {
  let c = ac * 1, dt = adt * 1, k = TNK[c] * SPN - SPN, b = c * 9 - 9, v = UVL[c], th = UTH[c], s = UST[c], P = TKS[k + 2] / TKS[k + 1] * UEN[c], q = 0, r = 0, h = 0, vm = 0, f = 0, a = 0, w = 0, e = 0, i = 0, n = 0, x = 0, y = 0, z = 0, side = 0, t = 0, near = 0;
  if (UAL[c] == 0 || UGB[c] <= 0 || UKL[c] > 0 || UKR[c] > 0 || UEN[c] <= 0 || USD[c] > 0) { th = 0; s = 0; if (UAL[c] == 0 || UKL[c] > 0 || UKR[c] > 0) { v = v * (1 - dt * 3); } }
  // (how warm it is)
  q = 0.25; if (UAL[c] > 0 && UEN[c] > 0 && (c != PL || egO == 0)) q = 0.6 + 0.4 * Math.abs(th); THE[c] += (q - THE[c]) * dt * 0.05; q = Math.abs(v) / 9; if (q > 1) q = 1; THR[c] += (q - THR[c]) * dt * 0.04; THG[c] -= THG[c] * dt * 0.02;
  // the ground: road, field, a hedge (src/load.js $GPU_I)
  x = Math.floor(TPX[c] / 2); z = Math.floor(TPZ[c] / 2); if (x < 0) x = 0; if (z < 0) z = 0; if (x > 1023) x = 1023; if (z > 1023) z = 1023; q = $GPU_I[z * 1024 + x + 1]; r = Math.floor(q / 4096); h = q - r * 4096; r = (r - Math.floor(r / 64) * 64) / 63;
  // (what is uneven in it: smaller than the heights every 2 m can say; a field's ruts and clods, a road's little)
  q = 0.024 * (1 - 0.85 * r); bpP = q * (0.6 * sind(TPX[c] * 52 + TPZ[c] * 31) + 0.4 * sind(TPZ[c] * 79 - TPX[c] * 23 + 97)); bpR = q * (0.6 * sind(TPZ[c] * 47 - TPX[c] * 38 + 40) + 0.4 * sind(TPX[c] * 71 + TPZ[c] * 29 + 160));
  vm = TKS[k + 5] * (1 - 0.12 * rnK - 0.1 * snK); vm += (TKS[k + 3] - vm) * r; if (h > 74 && h < 86) vm = vm * 0.45;
  // (what slows it is as strong as its engine at that speed)
  f = TKS[k + 2] / TKS[k + 1] / vm * (0.4 + 0.6 * Math.abs(v) / vm) * (1 + 0.8 * Math.abs(UTN[c]) / TKS[k + 6]);
  if (th > 0 && v > -0.3) { e = v; if (e < 1) e = 1; a = P * th / e; if (a > 6.5) a = 6.5; }
  else if (th < 0 && v < 0.3) { e = 0 - v; if (e < 1) e = 1; a = P * th / e; if (a < -6.5) a = -6.5; }
  else if (th * v < 0) { a = -5; if (v < 0) a = 5; }
  else { if (TKS[k + 7] == 0 && Math.abs(s) > 0.1 && Math.abs(v) < 0.8) a = f + 0.8; else f = f + 0.35; }
  // (what the ground takes; and uphill. It pulls hard, but does not jump)
  e = 0; if (v > 0.02 || th > 0) e = 1; if (v < -0.02 || th < 0 && v < 0.02) e = -1; a = a - f * e; a = a - 9.81 * TRO[b + 8]; e = 0.8 + 0.09 * P; if (th > 0 && v > -0.3 && a > e) a = e; if (th < 0 && v < 0.3 && a < -1.3) a = -1.3; if (v > TKS[k + 3]) a = a - (v - TKS[k + 3]) * 3; if (v < 0 - TKS[k + 4]) a = a - (v + TKS[k + 4]) * 5;
  e = v; v += a * dt; if (th == 0 && Math.abs(TRO[b + 8]) < 0.5 && (e * v <= 0 || Math.abs(v) < 0.12) && Math.abs(s) < 0.1) { v = 0; a = 0; } UVL[c] = v;
  // turning
  w = s * TKS[k + 6]; if (TKS[k + 7] == 0) { e = Math.abs(v) / 2.5; if (e > 1) e = 1; w = w * (0.5 + 0.5 * e); } w = w * (0.35 + 0.65 * UEN[c]); UTN[c] += (w - UTN[c]) * (1 - 1 / (1 + dt * 4)); if (UKL[c] > 0 || UKR[c] > 0) UTN[c] = 0;
  UHD[c] = wrap(UHD[c] + UTN[c] * dt); s = sind(UHD[c]); w = cosd(UHD[c]); TPX[c] += s * v * dt; TPZ[c] += w * v * dt;
  e = UTN[c] * 0.01745 * TKI[TNK[c] * TKN2 - TKN2 + 2]; if (UKL[c] <= 0) TRL[c] += (v - e) * dt; if (UKR[c] <= 0) TRR[c] += (v + e) * dt;
  blocked(c);
  // the hull on its springs: after the ground, back when it speeds up, ahead when it brakes
  stand(c); n = Math.ceil(dt * 60); t = dt / n; i = 0; if (a > 6) a = 6; if (a < -6) a = -6;
  while (i < n) { UPV[c] += ((stP + bpP + a * 0.011 - UPA[c]) * 55 - UPV[c] * 6.5) * t; UPA[c] += UPV[c] * t; URV[c] += ((stR + bpR - URA[c]) * 70 - URV[c] * 8) * t; URA[c] += URV[c] * t; i++; }
  stand(c); drC = c;
  // its wheels find the ground (those that are seen)
  x = TPX[c] - cX; z = TPZ[c] - cZ; near = 0; if (x * x + z * z < 12000) near = 1; if (near == 1) {
    k = TNK[c] * TKN2 - TKN2; n = TKI[k + 4]; e = 1 - 1 / (1 + dt * 22);
    while (side < 2) {
      i = 0; t = TKI[k + 2]; if (side == 1) t = 0 - t;
      while (i < n) { r = TWL[TKI[k + 5] + i * 3 + 1]; x = TPX[c] + TRO[b + 1] * t + TRO[b + 7] * r; z = TPZ[c] + TRO[b + 3] * t + TRO[b + 9] * r; y = gUp(x, z) - 0.02 - TPY[c] - TRO[b + 2] * t - TRO[b + 8] * r; if (y > 0.13) y = 0.13; if (y < -0.13) y = -0.13; q = c * 32 - 32 + side * 16 + i + 1; TWH[q] += (y - TWH[q]) * e; i++; }
      side++;
    }
  }
}
// ---- walls and houses (BLK), the other tanks, the edge of the map: three circles along the tank, pushed out of whatever they are in
function blocked(ac) {
  let c = ac * 1, k = TNK[c] * SPN - SPN, r = TKS[k + 32], z0 = 0, dz = 0, i = 0, n = 0, m = 0, x = 0, z = 0, u = 0, w = 0, cu = 0, cw = 0, d = 0, p = 0, nx = 0, nz = 0, co = 0, si = 0, o = 0, l = 0, s = sind(UHD[c]), q = cosd(UHD[c]), e = 0, o2 = 0, e2 = 0;
  dz = (TKS[k + 30] - TKS[k + 31]) / 2 - r; z0 = (TKS[k + 30] + TKS[k + 31]) / 2;
  x = Math.floor(TPX[c] / 32); z = Math.floor(TPZ[c] / 32); if (x >= 0 && z >= 0 && x < 64 && z < 64) n = BKH[z * 64 + x + 1];
  while (n > 0) {
    i = BKI[n]; n = BKN[n]; x = TPX[c] - BLK[i + 1]; z = TPZ[c] - BLK[i + 2]; e = BLK[i + 3] + BLK[i + 4] + 5;
    if (Math.abs(x) < e && Math.abs(z) < e) {
      co = cosd(BLK[i + 5]); si = sind(BLK[i + 5]); m = -1;
      while (m < 2) {
        l = z0 + m * dz; x = TPX[c] + s * l - BLK[i + 1]; z = TPZ[c] + q * l - BLK[i + 2]; u = x * co + z * si; w = z * co - x * si; cu = u; cw = w; if (cu > BLK[i + 3]) cu = BLK[i + 3]; if (cu < 0 - BLK[i + 3]) cu = 0 - BLK[i + 3]; if (cw > BLK[i + 4]) cw = BLK[i + 4]; if (cw < 0 - BLK[i + 4]) cw = 0 - BLK[i + 4];
        d = Math.sqrt((u - cu) * (u - cu) + (w - cw) * (w - cw));
        if (d < r) {
          if (d > 0.001) { p = r - d; nx = (u - cu) / d; nz = (w - cw) / d; } else { p = BLK[i + 4] - Math.abs(w) + r; nx = 0; nz = 1; if (w < 0) nz = -1; o = BLK[i + 3] - Math.abs(u) + r; if (o < p) { p = o; nz = 0; nx = 1; if (u < 0) nx = -1; } }
          // (what is thin gives way to who is fast enough, or, a pole, to everybody)
          o = 0; if (BLK[i + 4] < 0.7 && BLK[i + 6] < 2 && Math.abs(UVL[c]) > 1.3) o = 1; if (BLK[i + 4] < 0.15) o = 2;
          if (o > 0) { if (o == 1) { UVL[c] = UVL[c] * 0.72; UPV[c] += 0.1; } breaks(i); m = 2; } else pushed(c, nx * co - nz * si, nz * co + nx * si, p, l, 0, 1);
        }
        m++;
      }
    }
  }
  // (the heavier of two moves less)
  i = 1;
  while (i <= NT) {
    x = TPX[c] - TPX[i]; z = TPZ[c] - TPZ[i];
    if (i != c && x * x + z * z < 80) {
      m = -1; e = TNK[i] * SPN - SPN; o = (TKS[e + 30] - TKS[e + 31]) / 2 - TKS[e + 32]; u = sind(UHD[i]); w = cosd(UHD[i]); cw = TKS[k + 1]; cw = TKS[e + 1] / (cw + TKS[e + 1]);
      while (m < 2) { l = -1; while (l < 2) { cu = (TKS[e + 30] + TKS[e + 31]) / 2 + l * o; x = TPX[c] + s * (z0 + m * dz) - TPX[i] - u * cu; z = TPZ[c] + q * (z0 + m * dz) - TPZ[i] - w * cu; d = Math.sqrt(x * x + z * z) + 0.0001; p = r + TKS[e + 32] - d; if (p > 0) { x = x / d; z = z / d; o2 = UVL[c] * (s * x + q * z); e2 = UVL[i] * (u * x + w * z); pushed(c, x, z, p * cw, z0 + m * dz, e2, cw); pushed(i, 0 - x, 0 - z, p * (1 - cw), cu, 0 - o2, 1 - cw); } l++; } m++; }
    }
    i++;
  }
  if (TPX[c] < 14) TPX[c] = 14; if (TPZ[c] < 14) TPZ[c] = 14; if (TPX[c] > 2032) TPX[c] = 2032; if (TPZ[c] > 2032) TPZ[c] = 2032;
}
// tank ac is pushed by ap along anx anz, al ahead of its middle, by something that moves at av that way; ah: how much of the speed with which it runs into it goes (two that drive side by side take nothing from each other)
function pushed(ac, anx, anz, ap, al, av, ah) {
  let s = sind(UHD[ac]), q = cosd(UHD[ac]), d = anx * s + anz * q, t = anx * q - anz * s;
  TPX[ac] += anx * ap; TPZ[ac] += anz * ap; if (al < 0) t = 0 - t; UHD[ac] += t * ap * 5;
  t = d * UVL[ac] - av; if (t < 0) { if (0 - t > hitV) { hitV = 0 - t; hitC = ac * 1; } UVL[ac] -= d * t * ah; }
}
let hitV = 0, hitC = 0;
// how low the gun of tank ac goes as its turret stands now
function gunLow(ac) { let k = TNK[ac] * SPN - SPN, r = TKS[k + 10] * 1, d = (Math.abs(TTU[ac]) - TKS[k + 49]) / 15; if (d > 0) { if (d > 1) d = 1; r += (TKS[k + 50] - r) * d; } return r; }
// ---- turret and gun of tank ac towards the direction UYW UPT
function lay(ac, adt) {
  let c = ac * 1, dt = adt * 1, k = TNK[c] * SPN - SPN, b = c * 9 - 9, p = cosd(UPT[c]), x = sind(UYW[c]) * p, y = sind(UPT[c]), z = cosd(UYW[c]) * p, u = trR3(b + 1, x, y, z), v = trR3(b + 4, x, y, z), w = trR3(b + 7, x, y, z), e = 0, m = 0, a = 0, q = 0, r = 0, h = 0, f = 0;
  // a gun that is held: what the hull has done under it since the last step is made good at once (the old wish, as the hull sees it now)
  q = TKS[k + 38]; if (q > 0 && UTG[c] == 1 && USG[c] <= 0) {
    p = cosd(UPO[c]); x = sind(UYO[c]) * p; y = sind(UPO[c]); z = cosd(UYO[c]) * p; r = trR3(b + 1, x, y, z); h = trR3(b + 4, x, y, z); f = trR3(b + 7, x, y, z);
    e = atand(h / Math.sqrt(r * r + f * f + 0.000001)) - UEO[c]; if (q == 1) { e = e * 0.6; if (Math.abs(UVL[c]) > 6.7) e = 0; } else TTU[c] = wrap(TTU[c] + wrap(ang(r, f) - UWO[c]) * 0.95); TGU[c] += e * 0.95;
  }
  UYO[c] = UYW[c] * 1; UPO[c] = UPT[c] * 1; UWO[c] = ang(u, w); UEO[c] = atand(v / Math.sqrt(u * u + w * w + 0.000001));
  e = wrap(UWO[c] - TTU[c]); m = TKS[k + 8] * UTG[c]; if (USG[c] > 0) m = 0; a = e * 7; if (a > m) a = m; if (a < 0 - m) a = 0 - m; e = a - UTV[c]; a = m * 4 * dt; if (e > a) e = a; if (e < 0 - a) e = 0 - a; UTV[c] += e; TTU[c] = wrap(TTU[c] + UTV[c] * dt);
  e = UEO[c] - TGU[c]; m = TKS[k + 9]; if (USG[c] > 0) m = 0; a = e * 9; if (a > m) a = m; if (a < 0 - m) a = 0 - m; e = a - UGV[c]; a = m * 6 * dt; if (e > a) e = a; if (e < 0 - a) e = 0 - a; UGV[c] += e; TGU[c] += UGV[c] * dt; a = gunLow(c); if (TGU[c] < a) TGU[c] = a; if (TGU[c] > TKS[k + 11]) TGU[c] = TKS[k + 11];
}
// where the gun of tank ac is and points, out of how it is turned now (m from the trunnions along it) -> gnX gnY gnZ, gnU gnV gnW (along), gnA gnB gnC (up), gnL gnM gnN (left)
let gnX = 0, gnY = 0, gnZ = 0, gnU = 0, gnV = 0, gnW = 0, gnA = 0, gnB = 0, gnC = 0, gnL = 0, gnM = 0, gnN = 0;
function gunAt(ac, am) {
  let c = ac * 1, b = c * 9 - 9, k = TNK[c] * TKN2 - TKN2, s = sind(TTU[c]), d = cosd(TTU[c]), x = 0, y = 0, z = 0, a1 = 0, a2 = 0, a3 = 0;
  gnL = TRO[b + 1] * d - TRO[b + 7] * s; gnM = TRO[b + 2] * d - TRO[b + 8] * s; gnN = TRO[b + 3] * d - TRO[b + 9] * s; a1 = TRO[b + 7] * d + TRO[b + 1] * s; a2 = TRO[b + 8] * d + TRO[b + 2] * s; a3 = TRO[b + 9] * d + TRO[b + 3] * s;
  x = TKI[k + 15] - TKI[k + 12]; y = TKI[k + 16]; z = TKI[k + 17] - TKI[k + 14];
  gnX = TPX[c] + TRO[b + 1] * TKI[k + 12] + TRO[b + 7] * TKI[k + 14] + gnL * x + TRO[b + 4] * y + a1 * z; gnY = TPY[c] + TRO[b + 2] * TKI[k + 12] + TRO[b + 8] * TKI[k + 14] + gnM * x + TRO[b + 5] * y + a2 * z; gnZ = TPZ[c] + TRO[b + 3] * TKI[k + 12] + TRO[b + 9] * TKI[k + 14] + gnN * x + TRO[b + 6] * y + a3 * z;
  s = sind(TGU[c]); d = cosd(TGU[c]); gnU = a1 * d + TRO[b + 4] * s; gnV = a2 * d + TRO[b + 5] * s; gnW = a3 * d + TRO[b + 6] * s; gnA = TRO[b + 4] * d - a1 * s; gnB = TRO[b + 5] * d - a2 * s; gnC = TRO[b + 6] * d - a3 * s; gnX += gnU * am; gnY += gnV * am; gnZ += gnW * am;
}
