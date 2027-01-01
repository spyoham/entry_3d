// ============================================================
// What only the tests ask for (test/*.mjs): fxTest, clock.
// ============================================================
// am: 1 tank ac burns, 2 it has blown up, 3 it has fired, 4 it drives through dust, 5 a smoke screen before it, 6 a shell into the ground beside it; all of it as it is aw seconds later
let tsL = 6.4;
function fxTest(am, ac, aw) {
  let t = 0, c = ac * 1, b = c * 9 - 9, x = TPX[c], y = TPY[c], z = TPZ[c], k = TNK[c] * TKN2 - TKN2, s = 0, d = 0, dt = 0.0333333, l = 0, h = 0;
  flP = 0; if (am > 9) puffsClear();
  s = TTU[c] + atand(TRO[b + 7] / (TRO[b + 9] + 0.00001)); if (TRO[b + 9] < 0) s += 180; d = cosd(s); s = sind(s);
  // (7: the marks its tracks have left)
  if (am == 7) { treadsOff(); UHD[c] = atand(TRO[b + 7] / (TRO[b + 9] + 0.00001)); if (TRO[b + 9] < 0) UHD[c] += 180; l = 0; while (l < 160) { tread(c, l * 0.35); l++; } }
  if (am == 2) fxBoom(x, y + 1.6, z, 1);
  if (am == 3) fxShot(x + s * tsL, y + TKI[k + 16], z + d * tsL, s, 0, d, TKI[k + 16], 1);
  if (am == 5) { l = -3; while (l <= 3) { fxScreen(x + s * 22 + d * l * 7, gUp(x + s * 22 + d * l * 7, z + d * 22 - s * l * 7), z + d * 22 - s * l * 7); l++; } }
  if (am == 6) fxEarth(x + d * 9, gUp(x + d * 9, z - s * 9), z - s * 9, 1);
  // (8: craters before it)
  if (am == 8) { treadsOff(); pitNew(x + s * 15, z + d * 15, 5.5, 1.9); pitNew(x + s * 10 + d * 8, z + d * 10 - s * 8, 2.6, 0.9); pitNew(x + s * 24 - d * 9, z + d * 24 + s * 9, 2.4, 0.85); pitNew(x + s * 9 - d * 6, z + d * 9 + s * 6, 1.2, 0.4); pitNew(x + s * 32 + d * 3, z + d * 32 - s * 3, 3, 1); }
  // (9: bombs before it: on the land, on the next house)
  if (am == 9) { burst(x + s * 34, z + d * 34, 125); burst(x + s * 20 + d * 12, z + d * 20 - s * 12, 7); } // (tests)
  // (11: an aeroplane over it, its bomb; 12: a bomb on the open land before it)
  if (am == 11) { avS = 1; avX = x + s * 30; avZ = z + d * 30; avY = y + 24; avU = d; avW = 0 - s; avV = 120; avF = 5.5; avR = 8; avP = TSC[c]; falls(avX + avU * 30, avZ + avW * 30, 125, 0.1); } // (tests)
  if (am == 12) burst(x + s * 60, z + d * 60, 125); // (tests)
  if (am == 1 || am == 4) fxNew();
  h = fxG;
  while (t < aw) {
    if (am == 1) { flX = x; flY = y + 2.6; flZ = z; flP = 9 + 5 * rand(0, 100) / 100; fxBurn(h, x - TRO[b + 7] * 1.7, y + 1.5, z - TRO[b + 9] * 1.7, dt); }
    if (am == 4) { l = aw - t; fxDust(h, x - TRO[b + 7] * (2.8 + l * 9) + TRO[b + 1] * 1.4, y, z - TRO[b + 9] * (2.8 + l * 9) + TRO[b + 3] * 1.4, 9, dt); fxDust(h + 1, x - TRO[b + 7] * (2.8 + l * 9) - TRO[b + 1] * 1.4, y, z - TRO[b + 9] * (2.8 + l * 9) - TRO[b + 3] * 1.4, 9, dt); }
    if (am == 9 || am == 12) fieldStep(dt); // (tests)
    if (am != 1) flP = flP * (1 - dt * 9);
    puffsStep(dt); t += dt;
  }
}
// the battle for the clock: all tanks turn their turrets, every other one drives and raises dust; the second and the sixth burn; one fires every second. The eye goes behind the first
let ckT = 0, ckY = 0, ckS = 0;
function clock(adt) {
  let c = 1, b = 0, v = 0, i = 0;
  ckT += adt; puffsStep(adt); flP = flP * (1 - adt * 9);
  while (c <= NT) {
    b = c * 9 - 9; v = 0; if (mod(c, 2) == 1) v = 7; TTU[c] = sind(ckT * 20 + c * 77) * 40; TRL[c] += v * adt; TRR[c] += v * adt; i = 0; while (i < 32) { TWH[c * 32 - 31 + i] = sind(ckT * 300 + i * 55 + c * 31) * 0.03; i++; }
    if (v > 0) { tankSet(c, TPX[c] + TRO[b + 7] * v * adt, TPZ[c] + TRO[b + 9] * v * adt, tsA + sind(ckT * 40 + c * 50) * 4); fxDust(c, TPX[c] - TRO[b + 7] * 3 + TRO[b + 1] * 1.4, TPY[c], TPZ[c] - TRO[b + 9] * 3 + TRO[b + 3] * 1.4, v, adt); fxDust(c, TPX[c] - TRO[b + 7] * 3 - TRO[b + 1] * 1.4, TPY[c], TPZ[c] - TRO[b + 9] * 3 - TRO[b + 3] * 1.4, v, adt); }
    if (c == 2 || c == 6) { fxBurn(c, TPX[c], TPY[c] + 1.7, TPZ[c], adt); TBR[c] = 1; }
    c++;
  }
  if (ckT > ckS) { ckS = ckT + 1; c = mod(ckS, NT) + 1; c = Math.floor(c); fxShot(TPX[c] + sind(tsA + TTU[c]) * tsL, TPY[c] + 2.1, TPZ[c] + cosd(tsA + TTU[c]) * tsL, sind(tsA + TTU[c]), 0, cosd(tsA + TTU[c]), 2.1, 1); }
  cX = TPX[1] - sind(tsA + ckY) * 13; cZ = TPZ[1] - cosd(tsA + ckY) * 13; cY = gUp(cX, cZ) + 4.2; if (cY < TPY[1] + 3.2) cY = TPY[1] + 3.2; look(tsA + ckY, -5, 0, tsF);
}
