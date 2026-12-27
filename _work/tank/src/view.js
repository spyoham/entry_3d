// ============================================================
// The viewer of the first test (not a part of the game): a tank to look at, to drive and to fire, two targets, a battle of ten for the clock;
// and what the tests ask for (test/*.mjs): fxTest, battle.
// ============================================================
// am: 1 tank ac burns, 2 it has blown up, 3 it has fired, 4 it drives through dust, 5 a smoke screen before it, 6 a shell into the ground beside it; all of it as it is aw seconds later
let tsL = 6.4;
function fxTest(am, ac, aw) {
  let t = 0, c = ac * 1, b = c * 9 - 9, x = TPX[c], y = TPY[c], z = TPZ[c], k = TNK[c] * TKN2 - TKN2, s = 0, d = 0, dt = 0.0333333, l = 0, h = 0;
  flP = 0; if (am > 9) puffsClear();
  s = TTU[c] + atand(TRO[b + 7] / (TRO[b + 9] + 0.00001)); if (TRO[b + 9] < 0) s += 180; d = cosd(s); s = sind(s);
  if (am == 2) fxBoom(x, y + 1.6, z, 1);
  if (am == 3) fxShot(x + s * tsL, y + TKI[k + 16], z + d * tsL, s, 0, d, TKI[k + 16], 1);
  if (am == 5) { l = -3; while (l <= 3) { fxScreen(x + s * 22 + d * l * 7, gUp(x + s * 22 + d * l * 7, z + d * 22 - s * l * 7), z + d * 22 - s * l * 7); l++; } }
  if (am == 6) fxEarth(x + d * 9, gUp(x + d * 9, z - s * 9), z - s * 9, 1);
  if (am == 1 || am == 4) fxNew();
  h = fxG;
  while (t < aw) {
    if (am == 1) { flX = x; flY = y + 2.6; flZ = z; flP = 9 + 5 * rand(0, 100) / 100; fxBurn(h, x - TRO[b + 7] * 1.7, y + 1.5, z - TRO[b + 9] * 1.7, dt); }
    if (am == 4) { l = aw - t; fxDust(h, x - TRO[b + 7] * (2.8 + l * 9) + TRO[b + 1] * 1.4, y, z - TRO[b + 9] * (2.8 + l * 9) + TRO[b + 3] * 1.4, 9, dt); fxDust(h + 1, x - TRO[b + 7] * (2.8 + l * 9) - TRO[b + 1] * 1.4, y, z - TRO[b + 9] * (2.8 + l * 9) - TRO[b + 3] * 1.4, 9, dt); }
    if (am != 1) flP = flP * (1 - dt * 9);
    puffsStep(dt); t += dt;
  }
}
// the battle for the clock: all tanks turn their turrets, every other one drives and raises dust; the second and the sixth burn; one fires every second. The eye goes behind the first
let btT = 0, btY = 0, btS = 0;
function battle(adt) {
  let c = 1, b = 0, v = 0, i = 0;
  btT += adt; puffsStep(adt); flP = flP * (1 - adt * 9);
  while (c <= NT) {
    b = c * 9 - 9; v = 0; if (mod(c, 2) == 1) v = 7; TTU[c] = sind(btT * 20 + c * 77) * 40; TRL[c] += v * adt; TRR[c] += v * adt; i = 0; while (i < 16) { TWH[c * 16 - 15 + i] = sind(btT * 300 + i * 55 + c * 31) * 0.03; i++; }
    if (v > 0) { tankSet(c, TPX[c] + TRO[b + 7] * v * adt, TPZ[c] + TRO[b + 9] * v * adt, tsA + sind(btT * 40 + c * 50) * 4); fxDust(c, TPX[c] - TRO[b + 7] * 3 + TRO[b + 1] * 1.4, TPY[c], TPZ[c] - TRO[b + 9] * 3 + TRO[b + 3] * 1.4, v, adt); fxDust(c, TPX[c] - TRO[b + 7] * 3 - TRO[b + 1] * 1.4, TPY[c], TPZ[c] - TRO[b + 9] * 3 - TRO[b + 3] * 1.4, v, adt); }
    if (c == 2 || c == 6) { fxBurn(c, TPX[c], TPY[c] + 1.7, TPZ[c], adt); TBR[c] = 1; }
    c++;
  }
  if (btT > btS) { btS = btT + 1; c = mod(btS, NT) + 1; c = Math.floor(c); fxShot(TPX[c] + sind(tsA + TTU[c]) * tsL, TPY[c] + 2.1, TPZ[c] + cosd(tsA + TTU[c]) * tsL, sind(tsA + TTU[c]), 0, cosd(tsA + TTU[c]), 2.1, 1); }
  cX = TPX[1] - sind(tsA + btY) * 13; cZ = TPZ[1] - cosd(tsA + btY) * 13; cY = gUp(cX, cZ) + 4.2; if (cY < TPY[1] + 3.2) cY = TPY[1] + 3.2; look(tsA + btY, -5, 0, tsF);
}

// ---- the viewer. vwM: 0 round the tank, 1 through its sight, 2 the battle; the way round it: from where, how high, how far; its heading, speed, turning, rocking (and how fast that changes); until it is loaded
let vwM = -1, vwK = 1, vwA = 235, vwP = 9, vwD = 12, vwT = 0, vwV = 0, vwW = 0, vwQ = 0, vwR = 0, vwL = 0, vwZ = 1, vwF = [25, 14, 5], vwX0 = 0, vwY0 = 0, vwB = 0, vwH = 0, vwE = 16.7, vwKy = 0, VWH = [];
// the shell on its way (shT > 0): where, how fast
let shT = 0, shX = 0, shY = 0, shZ = 0, shU = 0, shV = 0, shW = 0;
// the lines of text (a clone each; the fifth clone draws the sight)
let TX = ['', '', '', ''], main$me = 0, main$sn = '', main$sz = 13, main$dr = 0;
const TXH = 7.5;
on('clone', 'main', function () {
  let i = 0;
  if (main$me == 5) {
    hide(); fillStop();
    for (;;) if (main$dr != vwM * 10 + vwZ) {
      main$dr = vwM * 10 + vwZ; eraseAll();
      if (vwM == 1) { penColorHex('#101010'); penSize(1.2); penAlpha(0); goto(-5, -8); penDown(); goto(0, 0); goto(5, -8); penUp(); i = 1; while (i < 5) { goto(i * 24, -8); penDown(); goto(i * 24, -3); penUp(); goto(i * -24, -8); penDown(); goto(i * -24, -3); penUp(); i++; } }
    }
  }
  for (;;) if (TX[main$me] != main$sn) { main$sn = TX[main$me]; if (main$sn == '') hide(); else { write(main$sn); setSize(selfSize() * TXH / main$sz); main$sz = TXH; goto(selfSize() - TXH * 0.577 - 236, 137 - main$me * 10); show(); } }
});
function viewText() {
  if (vwH == 1) { TX[1] = ''; TX[2] = ''; TX[3] = ''; }
  else {
    TX[1] = str('전차 시험 (0단계)   1초에 ', Math.floor(1000 / vwE + 0.5), '장, 광선 ', tW, ' × ', tH, '   보이는 것 ', NOB, '개');
    TX[2] = 'W A S D 운전   Q E 포탑   R F 포신   스페이스 발사   V 조준경 (휠: 배율)   마우스로 끌어 둘러보기, 휠로 멀고 가깝게';
    TX[3] = '1 티거 I   2 T-34-85   B 전차 열 대의 전투   G 연막   N 옆에 포탄   5 6 7 8 하늘   H 이 글 숨기기';
  }
}
// am 0: one tank and two targets, 400 and 150 m off; 2: ten tanks
function viewNew(am) {
  let c = 1, k = 3 - vwK, x = 1548, z = 1848, s = sind(215), d = cosd(215);
  tanksClear(); puffsClear(); flP = 0; shT = 0; vwV = 0; vwW = 0; vwQ = 0; vwR = 0; VWH = []; vwM = am * 1; histOk = 0;
  if (am == 2) {
    tsA = 215; btT = 0; btS = 0; btY = 0; while (c <= 10) { tankNew(2 - mod(c, 2), 2 - mod(c, 2)); tankSet(c, x + s * BTF[c] + d * BTS[c], z + d * BTF[c] - s * BTS[c], 215); c++; }
  } else { vwT = -89.6; vwA = 235; tankNew(vwK, vwK); tankSet(1, 1447.2, 1948.3, vwT); tankNew(k, k); tankSet(2, 1047.2, 1951.3, 50); tankNew(k, k); tankSet(3, 1301, 1968, 140); TTU[3] = -50; }
  while (VWH.length < NT) VWH.push(0);
}
let BTF = [0, 22, 14, 38, 30, 90, 130, 190, 270, 420], BTS = [0, -10, 13, 6.5, -20, -14, 24, -30, 35, -5];
// it drives: speed and turning by the keys, the hull rocks, the wheels find the ground
function viewDrive(adt) {
  let v = 0, t = 0, s = 0, q = 2.2, i = 0, x = 0, y = 0, z = 0, w = 0, k = vwK * TKN2 - TKN2, n = TKI[k + 4], side = 0;
  if (key(87)) v = 10; if (key(83)) v = -4; if (key(65)) t = 26; if (key(68)) t = -26; if (v == 0 || v * vwV < 0) q = 5;
  q = q * adt; s = v - vwV; if (s > q) s = q; if (s < 0 - q) s = 0 - q; vwV += s; vwW += (t - vwW) * (1 - 1 / (1 + adt * 6)); vwT += vwW * adt; if (vwM == 0) vwA += vwW * adt;
  vwR += (0 - vwQ * 60 - vwR * 7 + s / adt * 9) * adt; vwQ += vwR * adt;
  tankSet(1, TPX[1] + sind(vwT) * vwV * adt, TPZ[1] + cosd(vwT) * vwV * adt, vwT); w = vwW * 0.0244; TRL[1] += (vwV - w) * adt; TRR[1] += (vwV + w) * adt;
  while (side < 2) {
    i = 0;
    while (i < n) { t = TKI[k + 2]; if (side == 1) t = 0 - t; v = TWL[TKI[k + 5] + i * 3 + 1]; x = TPX[1] + TRO[1] * t + TRO[7] * v; z = TPZ[1] + TRO[3] * t + TRO[9] * v; y = gUp(x, z) - 0.02 - TPY[1] - TRO[2] * t - TRO[8] * v - v * sind(vwQ); if (y > 0.13) y = 0.13; if (y < -0.13) y = -0.13; q = side * 8 + i + 1; TWH[q] += (y - TWH[q]) * (1 - 1 / (1 + adt * 14)); i++; }
    side++;
  }
  // (nose up by vwQ degrees)
  s = sind(vwQ); q = cosd(vwQ); i = 4; while (i < 7) { x = TRO[i]; y = TRO[i + 3]; TRO[i] = x * q - y * s; TRO[i + 3] = y * q + x * s; i++; }
  if (key(81)) TTU[1] += adt * 20; if (key(69)) TTU[1] -= adt * 20; if (key(82) && TGU[1] < 17) TGU[1] += adt * 7; if (key(70) && TGU[1] > -6) TGU[1] -= adt * 7;
  if (Math.abs(vwV) > 1.5) { fxDust(23, TPX[1] - TRO[7] * 3 + TRO[1] * 1.4, TPY[1], TPZ[1] - TRO[9] * 3 + TRO[3] * 1.4, vwV, adt); fxDust(24, TPX[1] - TRO[7] * 3 - TRO[1] * 1.4, TPY[1], TPZ[1] - TRO[9] * 3 - TRO[3] * 1.4, vwV, adt); }
}
// the gun's muzzle (the fourth thing is the gun) -> qX qY qZ, m7 m8 m9
function viewMuzzle(aon) {
  let j = (TKI[vwK * TKN2 - TKN2 + 1] + 2) * 6 - 6, l = TKX[j + 3] + TKX[j + 6] + aon; m7 = OBJ[55]; m8 = OBJ[56]; m9 = OBJ[57]; qX = OBJ[58] + m7 * l; qY = OBJ[59] + m8 * l; qZ = OBJ[60] + m9 * l;
}
function viewFire() {
  viewMuzzle(0); fxShot(qX, qY, qZ, m7, m8, m9, qY - gUp(qX, qZ), 1); shT = 5; shX = qX; shY = qY; shZ = qZ; shU = m7 * 785; shV = m8 * 785; shW = m9 * 785; vwL = 2.2; vwR += 12 * cosd(TTU[1]);
}
// the shell flies: it falls, and meets a tank or the ground
function viewShell(adt) {
  let n = 0, c = 0, b = 0, x = 0, y = 0, z = 0, h = adt / 14, u = 0, v = 0, w = 0;
  while (n < 14 && shT > 0) {
    n++; shV -= 9.8 * h; shX += shU * h; shY += shV * h; shZ += shW * h; shT -= h; c = 2;
    while (c <= NT && shT > 0) {
      b = c * 9 - 9; x = shX - TPX[c]; y = shY - TPY[c]; z = shZ - TPZ[c]; u = x * TRO[b + 1] + y * TRO[b + 2] + z * TRO[b + 3]; v = x * TRO[b + 4] + y * TRO[b + 5] + z * TRO[b + 6]; w = x * TRO[b + 7] + y * TRO[b + 8] + z * TRO[b + 9];
      if (Math.abs(u) < 1.75 && Math.abs(w) < 3.2 && v > 0.2 && v < 2.8) { shT = 0; VWH[c] += 1; fxFlash(shX, shY, shZ, 200); if (VWH[c] == 2) { fxBoom(TPX[c], TPY[c] + 1.6, TPZ[c], 1); TBR[c] = 1; } }
      c++;
    }
    if (shT > 0) { y = gUp(shX, shZ); if (shY < y) { shT = 0; fxEarth(shX, y, shZ, 0.9); } }
  }
}
// a key that has just gone down: its code, once
function viewKeys() {
  let k = 0;
  if (key(49)) k = 49; if (key(50)) k = 50; if (key(53)) k = 53; if (key(54)) k = 54; if (key(55)) k = 55; if (key(56)) k = 56; if (key(66)) k = 66; if (key(71)) k = 71; if (key(72)) k = 72; if (key(78)) k = 78; if (key(86)) k = 86;
  if (k == vwKy) k = 0; else vwKy = k;
  if (k == 49 || k == 50) { vwK = k - 48; viewNew(0); }
  if (k > 52 && k < 57) { skySet(k - 52); histOk = 0; }
  if (k == 66) { if (vwM == 2) viewNew(0); else viewNew(2); }
  if (k == 71) fxTest(5, 1, 0); if (k == 78) fxTest(6, 1, 0);
  if (k == 72) vwH = 1 - vwH;
  if (k == 86 && vwM != 2) { vwM = 1 - vwM; histOk = 0; }
}
function view(adt) {
  let x = 0, z = 0, g = 0, c = 2, d = 0, b = 0;
  if (vwM < 0) viewNew(0);
  vwE += (adt * 1000 - vwE) * 0.05; viewKeys(); viewText();
  // the mouse: drawn, it turns the view; the wheel
  x = mouseX(); z = mouseY(); if (mouseDown()) { if (vwB == 1) { vwA -= (x - vwX0) * 0.5; btY -= (x - vwX0) * 0.5; vwP -= (z - vwY0) * 0.35; } vwB = 1; } else vwB = 0; vwX0 = x; vwY0 = z;
  if (key(37)) vwA += adt * 60; if (key(39)) vwA -= adt * 60; if (key(38)) vwP += adt * 30; if (key(40)) vwP -= adt * 30; if (vwP > 85) vwP = 85; if (vwP < -4) vwP = -4;
  if ($SCROLL_Y != 0) { if (vwM == 1) { if ($SCROLL_Y < 0 && vwZ < 3) vwZ++; if ($SCROLL_Y > 0 && vwZ > 1) vwZ = vwZ - 1; histOk = 0; } else vwD = vwD * (1 + clampS($SCROLL_Y) * 0.13); $SCROLL_Y = 0; if (vwD < 4) vwD = 4; if (vwD > 60) vwD = 60; }
  sizes(adt); pixA = 2 * tanH / tW;
  // (tanksPlace once a picture and not more: it also keeps where everything was in the last one)
  if (vwM == 2) { tsF = 60; battle(adt); tanksPlace(); }
  else {
    viewDrive(adt); if (vwL > 0) vwL -= adt; puffsStep(adt); flP = flP * (1 - adt * 9);
    while (c <= NT) { if (VWH[c] > 0) { b = c * 9 - 9; fxBurn(c, TPX[c] - TRO[b + 7] * 1.7, TPY[c] + 1.5, TPZ[c] - TRO[b + 9] * 1.7, adt); } c++; }
    tanksPlace(); if (shT > 0) viewShell(adt); if (key(32) && vwL <= 0) viewFire();
    if (vwM == 1) { viewMuzzle(0.25); cX = qX + OBJ[52] * 0.22; cY = qY + OBJ[53] * 0.22; cZ = qZ + OBJ[54] * 0.22; d = atand(m7 / (Math.abs(m9) + 0.00001)); if (m9 < 0) d = 180 - d; look(d, asind(m8), 0, vwF[vwZ]); }
    else { x = TPX[1] - sind(vwA) * cosd(vwP) * vwD; z = TPZ[1] - cosd(vwA) * cosd(vwP) * vwD; cX = x; cZ = z; cY = TPY[1] + 1.3 + sind(vwP) * vwD; g = gUp(x, z) + 0.5; if (cY < g) cY = g; look(vwA, 0 - vwP, 0, 55); }
  }
  pixA = 2 * tanH / tW; puffsPlace(); picture();
}
function clampS(a) { let v = a * 1; if (v > 1) v = 1; if (v < -1) v = -1; return v; }
