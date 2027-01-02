// ============================================================
// The player: the keys, the mouse, the eye behind the tank and the sight on the gun.
// ============================================================
let PL = 1, $M_LOCK = 0, $DELTA_X = 0, $DELTA_Y = 0, $M_BUTTONS = 0;
// from where: 0 behind the tank, 1 through the sight, 2 the commander's binoculars; where the mouse points (degrees); how far behind (a number of VWD; for a tank of 6 m, farther for a longer one), which power; how the picture shakes; how fast the mouse is
// (the sight's round picture is so many times as high as the screen: what one aims at is larger so)
const SGR = 1.55;
let viM = 0, viA = 0, viP = 0, viD = 2, viZ = 1, viS = 0, msK = 1, viY = 0, VWD = [9.5, 14.5, 19, 26];
// the range the sight is set to (m); until it has been measured (s); what the crosshair is on: how far (m); where the gun points on the screen, how far that is, what the shell would do there (0 nothing to say, 1 it goes through, 2 perhaps, 3 no)
// (a tank with a computer: how fast the sight follows the target (degrees/s), where it pointed, how far the gun is ahead of it)
let rgW = 0, rgV = 0, rgL = 0;
let rgS = 400, rgT = 0, rgG = 0, tgD = 0, gmU = 0, gmV = 0, gmO = 0, gmD = 0, gmC = 0, gmH = 0;
// the keys of the last picture: only what has just gone down counts (kyN: the key's code)
let KYO = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], kyN = 0, msO = 0, msN = 0;
// what the keys have set going (they are War Thunder's as far as there is the same thing here): the speed that is held (-1 back, 0 none, 1 2 3 a third, two thirds, all); 1: the eye looks about by itself (C), where it was before; 1: they are mending (F), how long F has been held; how long J has been held;
// 1: the engine is off, seconds until it runs; 1: it makes smoke, for how long still (s), until the next puff, the next cloud, whose group; seconds until the fire is out; the binoculars' power
let crU = 0, lkF = 0, lkA = 0, lkP = 0, rpO = 0, rpH = 0, jmT = 0, egO = 0, egT = 0, esO = 0, esL = 0, esN = 0, esC = 0, esG = 17, esK = 0, exT = 0, viB = 1, viE = 99;
// a place of the world on the screen (480 x 270) -> prU prV, prW how far ahead
let prU = 0, prV = 0, prW = 0;
function project(ax, ay, az) { let x = ax - cX, y = ay - cY, z = az - cZ; prW = x * fX + y * fY + z * fZ; if (prW > 0.1) { prU = (x * rX + y * rY + z * rZ) / (prW * tanH) * 240; prV = (x * uX + y * uY + z * uZ) / (prW * tanH) * 240; } else { prU = 999; prV = 999; } }
// the key that has just gone down (its code) or 0; the same for the mouse: msN 1 left, 2 right
function M_ONE(q, i) { if (key(q)) { if (KYO[i] == 0) { KYO[i] = 1; kyN = q; } } else KYO[i] = 0; }
function keysOnce() {
  let b = 0;
  kyN = 0;
  M_ONE(13, 1); M_ONE(27, 2); M_ONE(49, 3); M_ONE(50, 4); M_ONE(51, 5); M_ONE(52, 6); M_ONE(53, 7); M_ONE(54, 8); M_ONE(16, 9); M_ONE(86, 10); M_ONE(88, 11); M_ONE(77, 12); M_ONE(80, 13); M_ONE(72, 14); M_ONE(37, 15); M_ONE(38, 16); M_ONE(39, 17); M_ONE(40, 18); M_ONE(81, 19); M_ONE(69, 20); M_ONE(84, 21); M_ONE(71, 22); M_ONE(82, 23); M_ONE(90, 24); M_ONE(66, 25); M_ONE(70, 26); M_ONE(73, 27); M_ONE(32, 28); M_ONE(55, 29); M_ONE(56, 30); M_ONE(57, 31); M_ONE(48, 32); M_ONE(79, 33); M_ONE(75, 34);
  if (mouseDown()) b = 1; if (mod($M_BUTTONS, 2) == 1) b = 1; msN = 0; if (b == 1 && msO == 0) msN = 1; msO = b;
}
// ---- what the player wants of the tank
function hands(adt) {
  let c = PL, k = TNK[c] * SPN - SPN, v = 0, w = 0, s = 0, b = 0, q = 0, x = 0, y = 0;
  if (key(87)) v = 1; if (key(83)) v -= 1; if (key(65)) w = 1; if (key(68)) w -= 1;
  // a speed that is held: of what the field allows; W and S end it
  if (v != 0) crU = 0; if (kyN == 69 && crU < 3) crU++; if (kyN == 81 && crU > -1) crU -= 1;
  if (crU != 0) { v = 1; if (crU < 0) v = -1; else if (crU < 3) { q = crU / 3; v = q * (0.4 + 0.6 * q) + (q - UVL[c] / TKS[k + 5]) * 4; if (v > 1) v = 1; if (v < 0) v = 0; } }
  // the engine off, on again (also by driving off)
  if (kyN == 73 && egO == 0 && egT <= 0 && UEN[c] > 0) { egO = 1; crU = 0; v = 0; w = 0; } else if (egO == 1 && (kyN == 73 || v != 0 || w != 0)) { egO = 0; egT = 1.3; sndStart(); }
  if (egT > 0) { egT -= adt; v = 0; w = 0; }
  // to mend what is broken they have to stop: F held for half a second; F again, and they leave it
  if (rpO == 1) { if (kyN == 70 || broken(c) <= 0) { rpO = 0; rpH = -9; } } if (key(70)) { rpH += adt; if (rpH > 0.5 && rpO == 0 && broken(c) > 0) { rpO = 1; rpH = -9; } } else rpH = 0;
  if (rpO == 1) { crU = 0; w = 0; v = 0; if (UVL[c] > 0.4) v = -1; if (UVL[c] < -0.4) v = 1; }
  UTH[c] = v; UST[c] = w;
  // the fire put out; the tank left (J held)
  if (kyN == 54 && UFI[c] > 0 && UEX[c] > 0 && exT <= 0) { UEX[c] -= 1; exT = 1.3; cue(Q_EXTI, 0, 0); } if (exT > 0) { exT -= adt; if (exT <= 0) { exT = 0; UFI[c] = 0; } }
  if (key(74) && UAL[c] > 0) { jmT += adt; if (jmT > 2.5) { jmT = 0; lost(c, 0, 4); } } else jmT = 0;
  // smoke out of the exhaust
  if (kyN == 72 && ESK[TNK[c]] == 1 && esL > 0) { esO = 1 - esO; esN = 0; esC = 0; } if (esO == 1) engineSmoke(c, adt);
  // to look about while the gun stays where it is
  if (key(67) && viM == 0) { if (lkF == 0) { lkF = 1; lkA = viA * 1; lkP = viP * 1; } } else if (lkF == 1) { lkF = 0; viA = lkA * 1; viP = lkP * 1; }
  // the mouse turns the eye: as far as the picture is wide, not more
  s = 0.3 * tanH / 0.577 * msK; viA = wrap(viA - $DELTA_X * s); viP += $DELTA_Y * s;
  // (the browser does not give the mouse away: the further it is from the middle, the faster the eye turns)
  if ($M_LOCK == 0) { s = adt * tanH * 210; x = mouseX() / 240; y = mouseY() / 135; if (Math.abs(x) > 0.12) viA = wrap(viA - x * Math.abs(x) * s); if (Math.abs(y) > 0.12) viP += y * Math.abs(y) * s * 0.5; }
  if (viP > 40) viP = 40; if (viP < -40) viP = -40;
  // which shell comes next
  if (kyN > 48 && kyN - 48 <= TKS[k + 27] && kyN < 53) { USH[c] = kyN - 48; if (URL[c] > 0) UCH[c] = USH[c]; else if (AMO[UCH[c]] < 1) UCH[c] = USH[c]; }
  // the sight, its power, its range; the picture of heat
  if (kyN == 84) thW = 1 - thW; if (kyN == 71) smokeOut(c);
  if (kyN == 16 || kyN == 86) { if (viM == 1) sight(0); else { if (viM == 2) glasses(0); sight(1); } } if (kyN == 66) { if (viM == 2) glasses(0); else { if (viM == 1) sight(0); glasses(1); } }
  if ($SCROLL_Y != 0) {
    if (viM == 2) { viB = 1; if ($SCROLL_Y < 0) viB = 2; } else if (viM == 1) { if ($SCROLL_Y < 0) { if (viZ < 2) viZ = 2; } else if (viZ > 1) viZ = 1; else sight(0); }
    else if ($SCROLL_Y < 0) { if (viD > 1) viD = viD - 1; else sight(1); } else if (viD < 4) viD++;
    $SCROLL_Y = 0;
  }
  if (rgT > 0) { rgT -= adt; if (rgT <= 0) { rgT = 0; if (tgD > 0) { q = 25; x = 0.03; if (TKS[k + 42] == 1) x = 0.012; if (TKS[k + 42] == 2) { x = 0; q = 5; } rgS = Math.floor(tgD * (1 - x + rand(0, 100) / 50 * x) / q + 0.5) * q; if (rgS > 2000) rgS = 2000; rgG = 6; } } } if (rgG > 0) rgG -= adt;
  if (kyN == 82 && rgT <= 0) { rgT = 1.1; if (TKS[k + 42] == 1) rgT = 1.8; if (TKS[k + 42] == 2) { rgT = 0.25; cue(Q_LASE, 0, 0); } }
  if (viM == 1) { if (kyN == 90) rgS -= 50; if (kyN == 88) rgS += 50; if (rgS < 0) rgS = 0; if (rgS > 2000) rgS = 2000; }
  x = wrap(viA - rgV); rgV = viA * 1; if (Math.abs(x) > 3) x = 0; rgW += (x / adt - rgW) * (1 - 1 / (1 + adt * 4)); y = 0; if (TKS[k + 44] == 1 && viM == 1 && UAL[c] > 0 && Math.abs(rgW) < 6) y = rgW * timeOf(shellOf(c), rgS); rgL += (y - rgL) * (1 - 1 / (1 + adt * 6));
  if (key(32) && UAL[c] > 0) { rattle(c, adt); mgP = 1; }
  // (Enter: for those without a mouse button)
  b = 0; if (msO == 1 && ($M_LOCK == 1 || lkN > 2)) b = 1; if (kyN == 13) b = 1;
  if (b == 1 && UAL[c] > 0 && URL[c] <= 0 && USG[c] <= 0 && UBR[c] > 0 && AMO[UCH[c]] > 0) { AMO[UCH[c]] -= 1; fire(c); viS = 1; if (AMO[UCH[c]] < 1) { q = 1; while (q <= TKS[k + 27]) { if (AMO[q] > 0) { UCH[c] = q; USH[c] = q; q = 9; } q++; } } }
}
let AMO = [0, 0, 0, 0, 0], mgP = 0;
// how long it takes to mend all that is broken in tank ac (s)
function broken(ac) { let c = ac * 1, t = 0; if (UKL[c] > 0) t += UKL[c]; if (UKR[c] > 0) t += UKR[c]; if (UEN[c] < 1 || UGB[c] < 1 || UBR[c] < 1 || UTG[c] < 1) t += 18 - UMN[c]; return t; }
// oil sprayed into the exhaust: a trail of white smoke
function engineSmoke(ac, adt) {
  let c = ac * 1, k = TNK[c] * SPN - SPN, b = c * 9 - 9, x = TKS[k + 33], y = TKS[k + 34], z = TKS[k + 35] - 0.4;
  x = TPX[c] + TRO[b + 1] * TKS[k + 33] + TRO[b + 4] * y + TRO[b + 7] * z; z = TPZ[c] + TRO[b + 3] * TKS[k + 33] + TRO[b + 6] * y + TRO[b + 9] * z; y = TPY[c] + y;
  esL -= adt; esN -= adt; esC -= adt; if (esL <= 0 || UEN[c] <= 0 || egO == 1 || UAL[c] == 0) esO = 0;
  if (esN <= 0) { esN = 0.33; if (mod(esK, 30) == 0) { fxNew(); esG = fxG * 1; } esK++; puffs(esG, 5, 1, x, y, z, 0.3, 0 - TRO[b + 7] * 5, 0.8, 0 - TRO[b + 9] * 5, 1.2, 0.8, 13); }
  if (esC <= 0) { esC = 1; SKX.push(x); SKZ.push(z); SKT.push(btT + 13); }
}
// the commander puts the binoculars up (1), down (0): the gun stays where it is, and afterwards the eye is there again
function glasses(am) { if (am == 1 && UAL[PL] > 0) { if (lkF == 0) { lkA = viA * 1; lkP = viP * 1; } lkF = 0; viM = 2; viB = 1; } if (am == 0) { viM = 0; viA = lkA * 1; viP = lkP * 1; } histOk = 0; }
// a tank's first moment: nothing is set going
function handsNew() { crU = 0; lkF = 0; rpO = 0; rpH = -9; jmT = 0; egO = 0; egT = 0; esO = 0; esL = 45; exT = 0; }
// into the sight (1) or out of it (0): it goes on pointing where it pointed; the crew guesses the range
function sight(am) {
  if (am == 1 && UAL[PL] > 0) { viM = 1; if (tgD > 0) rgS = Math.floor(tgD * (0.94 + rand(0, 120) / 1000) / 50 + 0.5) * 50; else rgS = 800; if (rgS > 2000) rgS = 2000; viA = UYW[PL]; viP = UPT[PL] - rise(shellOf(PL), rgS); viZ = 1; }
  if (am == 0) viM = 0; histOk = 0;
}
// ---- the eye, and through it the gun: first where the eye is, then what is in the middle of the picture, then the gun is to point there
function eyeStep(adt) {
  let c = PL, k = TNK[c] * SPN - SPN, b = c * 9 - 9, d = 0, x = 0, y = 0, z = 0, f = 0, a = 0, p = 0, h = 0, s = shellOf(c), l = 0;
  viS = viS * (1 - adt * 7); a = viS * sind(btT * 1900) * 0.35; eyN = 3; if (viM == 2 && UAL[c] == 0) viM = 0;
  if (viM == 2) {
    // out of the commander's hatch: his eye turns with the turret, the picture does not
    l = TNK[c] * TKN2 - TKN2; x = sind(TTU[c]); y = cosd(TTU[c]); z = TKI[l + 14] - TKS[k + 23] * x + TKS[k + 25] * y; x = TKI[l + 12] + TKS[k + 23] * y + TKS[k + 25] * x; y = TKI[l + 13] + TKS[k + 24] + 0.35; cX = TPX[c] + TRO[b + 1] * x + TRO[b + 4] * y + TRO[b + 7] * z; cZ = TPZ[c] + TRO[b + 3] * x + TRO[b + 6] * y + TRO[b + 9] * z; cY = TPY[c] + TRO[b + 2] * x + TRO[b + 5] * y + TRO[b + 8] * z;
    f = 12; if (viB == 2) f = 7.5; if (mod(Math.floor($M_BUTTONS / 2), 2) == 1) f = f * 0.6; look(viA + a * 0.3, viP + a, 0, f); ox = cX + fX * 6; oy = cY + fY * 6; oz = cZ + fZ * 6; dx = fX; dy = fY; dz = fZ; noTr = 1; anyH = 0; trace(4000); noTr = 0; tgD = 0; if (hK > 0) tgD = hT + 6; gmO = 0; gmC = 0; gmD = 0;
  } else if (viM == 1 && UAL[c] > 0) {
    // on the gun, lower than it by what the range asks for
    gunAt(c, 0); x = TKS[k + 16]; y = TKS[k + 17]; z = TKS[k + 18] + 0.12;
    // (a periscope stands on the roof: where the gun would swing it down into the turret it stays, only its mirror turns)
    if (y > 0.3) { p = sind(TGU[c]); h = cosd(TGU[c]); if (y * h + z * p < y) { l = y * h - z * p; z = y * p + z * h; y = l * 1; } }
    cX = gnX + gnL * x + gnA * y + gnU * z; cY = gnY + gnM * x + gnB * y + gnV * z; cZ = gnZ + gnN * x + gnC * y + gnW * z;
    f = TKS[k + 18 + viZ] / SGR; if (mod(Math.floor($M_BUTTONS / 2), 2) == 1) f = f / 2; p = asind(gnV); l = cosd(p); p = p - rise(s, rgS); d = ang(gnU, gnW) - rgL; h = 0 - gnM / l; if (h > 0.9) h = 0.9; if (h < -0.9) h = -0.9;
    // (f: what is seen from the top of the picture to its bottom)
    look(d + a * 0.3, p + a, asind(h), 2 * atand(tand(f / 2) * 1.7778));
    // the mouse may run ahead of the gun, but not out of the picture
    h = f * 0.42; x = wrap(viA - d); if (x > h) x = h; if (x < 0 - h) x = 0 - h; y = viP - p; if (y > h) y = h; if (y < 0 - h) y = 0 - h; viA = wrap(d + x); viP = p + y; if (auP == 0) { UYW[c] = wrap(viA + rgL); UPT[c] = viP + rise(s, rgS); }
    ox = cX + fX * 6; oy = cY + fY * 6; oz = cZ + fZ * 6; dx = fX; dy = fY; dz = fZ; noTr = 1; anyH = 0; trace(4000); noTr = 0; tgD = 0; if (hK > 0) tgD = hT + 6; gmU = 0; gmV = 0; gmO = 1; gmD = tgD; bite(s);
  } else {
    d = VWD[viD] * (0.55 + 0.075 * (TKS[k + 30] - TKS[k + 31])); f = 62; eyN = d - 1.5; if (mod(Math.floor($M_BUTTONS / 2), 2) == 1) f = 24; viY += (TPY[c] + 3.1 + d * 0.06 - viY) * (1 - 1 / (1 + adt * 9)); if (Math.abs(TPY[c] + 3.1 - viY) > 4) viY = TPY[c] + 3.1;
    look(viA + a * 0.4, viP + a, 0, f);
    // (a wall behind it: the eye comes nearer at once, and goes back slowly)
    ox = TPX[c]; oy = viY; oz = TPZ[c]; dx = 0 - fX; dy = 0 - fY; dz = 0 - fZ; h = 0; x = 0; noTr = 1; anyH = 0; while (x < 4) { x++; trace(d + 0.8 - h); if (hK == 3 && hO > 0) { hT += 0.3; h += hT; ox += dx * hT; oy += dy * hT; oz += dz * hT; if (h > d) x = 9; } else { if (hK == 3) { d = h + hT - 0.8; if (d < 2.8) d = 2.8; } x = 9; } } noTr = 0;
    if (d > viE) viE += (d - viE) * (1 - 1 / (1 + adt * 3)); else viE = d * 1; d = viE * 1; eyN = d - 1.5;
    cX = TPX[c] - fX * d; cY = viY - fY * d; cZ = TPZ[c] - fZ * d; y = gAny(cX, cZ) + 0.8; if (cY < y) cY = y;
    ox = cX + fX * (d + 4); oy = cY + fY * (d + 4); oz = cZ + fZ * (d + 4); dx = fX; dy = fY; dz = fZ; noTr = 1; anyH = 0; trace(4000); noTr = 0; l = hT; if (hK == 0) l = 1500; x = ox + dx * l; y = oy + dy * l; z = oz + dz * l;
    gunAt(c, 0); x = x - gnX; y = y - gnY; z = z - gnZ; l = Math.sqrt(x * x + z * z); tgD = 0; if (hK > 0) tgD = l * 1; h = l * 1; if (h > 3000) h = 3000; if (auP == 0 && lkF == 0) { UYW[c] = ang(x, z); UPT[c] = atand(y / (l + 0.01)) + rise(s, h); }
    // where the gun really points
    if (UAL[c] > 0) {
      p = asind(gnV) - rise(s, h); a = ang(gnU, gnW); l = cosd(p); ox = gnX + gnU * (TKS[k + 15] + 0.5); oy = gnY + gnV * (TKS[k + 15] + 0.5); oz = gnZ + gnW * (TKS[k + 15] + 0.5); dx = sind(a) * l; dy = sind(p); dz = cosd(a) * l; noTr = 1; trace(3000); noTr = 0; bite(s); l = hT; if (hK == 0) l = h; gmD = l * 1;
      project(ox + dx * l, oy + dy * l, oz + dz * l); gmU = prU; gmV = prV; gmO = 0; if (prW > 0) gmO = 1;
    } else gmO = 0;
  }
}
// what the ray has just met (src/trace.js): does shell ai go through there? -> gmC
function bite(ai) {
  let c = 1, k = 1.42, q = 0, n = 0, d = gmD * 1;
  gmC = 0;
  if (hK == 3 && hO > 0) {
    while (c < NT && TFE[c] < hO) c++; if (UTM[c] != UTM[PL] && UAL[c] > 0) {
      plateAt(); while (n < 4 && skA < 12 && hK == 3) { n++; ox += dx * (hT + 0.01); oy += dy * (hT + 0.01); oz += dz * (hT + 0.01); noTr = 1; trace(9); noTr = 0; if (hK == 3 && hO > 0) plateAt(); }
      n = SHL[ai * SHN + 1]; if (n > 4) k = 1; if (n == 8) k = 0; if (n == 6) skA = skE; if (n == 3) k = 1.75; if (n == 4) k = 1.6; if (SHL[ai * SHN + 2] > skA * 2.5 && k > 1.15) k = 1.15; q = skC; if (q < 0.12) q = 0.12; q = skA / ex(k * Math.log(q)) / pierce(ai, d); gmC = 2; if (q < 0.9) gmC = 1; if (q > 1.05) gmC = 3; if (skC < 0.4 && n < 5) gmC = 3;
    }
  }
}
