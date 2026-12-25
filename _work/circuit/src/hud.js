// ============================================================
// What is written over the picture (each line a clone of the work's one object, a text box), and what is drawn over it with the brush by one clone more,
// which lies under the words: the dial, the map, the car's state, the menu's side, smoke and dust.
// ============================================================
// the lines: text, x, y, size, -1 begins at x, 0 is in the middle of it, 1 ends there, colour; TV goes up with every change
let TX = [], TXX = [], TXY = [], TXS = [], TXA = [], TXC = [], TV = [];
const NTX = 38;
let main$me = 0, main$seen = -1, main$sz = 13;
function txInit() { let i = 0; while (i < NTX) { TX.push('~'); TXX.push(0); TXY.push(0); TXS.push(9); TXA.push(0); TXC.push('#ffffff'); TV.push(0); i++; } }
function tx(ai, atext, ax, ay, asize, aalign, acol) {
  let i = ai * 1;
  if (TX[i] != atext || TXS[i] != asize || TXC[i] != acol || TXX[i] != ax || TXY[i] != ay) { TX[i] = atext; TXX[i] = ax * 1; TXY[i] = ay * 1; TXS[i] = asize * 1; TXA[i] = aalign * 1; TXC[i] = acol; TV[i] += 1; }
}
function txOff(afrom, ato) { let i = afrom * 1; while (i <= ato) { if (TX[i] != '~') { TX[i] = '~'; TV[i] += 1; } i++; } }
on('clone', 'main', function () {
  let s = 0;
  if (main$me > NTX) { hide(); fillStart(); fillStop(); for (;;) hudDraw(); }
  for (;;) {
    if (TV[main$me] != main$seen) {
      main$seen = TV[main$me];
      if (TX[main$me] == '~') hide();
      else {
        write(TX[main$me]); textColorHex(TXC[main$me]); s = TXS[main$me]; setSize(selfSize() * s / main$sz); main$sz = s;
        goto(TXX[main$me] - TXA[main$me] * (selfSize() - s * 0.577), TXY[main$me]); show();
      }
    }
  }
});
// 83.4567 -> 1:23.456
function timeText(at) {
  let t = Math.floor(at * 1000 + 0.5), m = Math.floor(t / 60000), s = 0, r = '~';
  t = t - m * 60000; s = Math.floor(t / 1000); t = t - s * 1000; r = str(m, ':'); if (s < 10) r = str(r, '0'); r = str(r, s, '.'); if (t < 100) r = str(r, '0'); if (t < 10) r = str(r, '0');
  return str(r, t);
}
// ---- the brush: its colour, how thick, how transparent (0 .. 100)
function pen(acol, aw, aalpha) { penUp(); penColorHex(acol); penSize(aw); penAlpha(aalpha); fillStop(); }
function ln(ax, ay, bx, by) { goto(ax, ay); penDown(); goto(bx, by); penUp(); }
// part of a circle, degrees from the top to the right
function arc(ax, ay, ar, a0, a1) {
  let n = Math.ceil(Math.abs(a1 - a0) / 6), i = 0, a = 0;
  if (n < 1) n = 1; while (i <= n) { a = a0 + (a1 - a0) * i / n; goto(ax + sind(a) * ar, ay + cosd(a) * ar); if (i == 0) penDown(); i++; } penUp();
}
function disc(ax, ay, ar, acol, aalpha) { pen(acol, ar, aalpha); arc(ax, ay, ar / 2, 0, 360); }
// a face from (ax, ay) to (bx, by), its corners round by ar, leaning by as
function box(ax, ay, bx, by, ar, as, acol, aalpha) {
  let i = 0, a = 0, x = 0, y = 0;
  penUp(); fillColorHex(acol); penAlpha(aalpha);
  while (i < 28) { a = Math.floor(i / 7); x = bx - ar; if (a > 1) x = ax + ar; y = by - ar; if (a == 1 || a == 2) y = ay + ar; a = a * 90 + mod(i, 7) * 15; y += cosd(a) * ar; goto(x + sind(a) * ar + (y - ay) * as, y); if (i == 0) fillStart(); i++; }
  fillStop();
}
// a stroke of a wide dry brush from (ax, ay) on, aw long, ah high: every bristle begins and ends where it likes
function swash(ax, ay, aw, ah, acol, aalpha) {
  let i = 0, y = 0;
  pen(acol, ah / 13, aalpha);
  while (i < 14) { y = (i / 13 - 0.5) * ah; ln(ax + y * 0.35 + sind(i * 137) * ah * 0.16 + Math.abs(i - 6.5) * ah * 0.02, ay + y, ax + aw + y * 0.35 + (sind(i * 211 + 40) + sind(i * 83)) * ah * 0.32 - Math.abs(i - 6.5) * ah * 0.05, ay + y + aw * 0.012); i++; }
}
// 0 cold and blue, 0.5 green, 1 hot and red -> the colour
function heat(av) {
  let v = av * 1, r = 0, b = 0;
  if (v < 0) v = 0; if (v > 1) v = 1; r = v * 2; if (r > 1) r = 1; b = 1.2 - v * 2.4; if (b < 0) b = 0; if (b > 1) b = 1;
  return rgb(Math.floor(60 + 195 * r), Math.floor(235 - 330 * (v - 0.5) * (v - 0.5) - 90 * v * v), Math.floor(60 + 195 * b));
}
// ---- the circuit from above, as wide or high, its line aw thick
let mpX = 0, mpZ = 0, mpK = 1, mpN = 0;
function mapDraw(ax, ay, as, aw) {
  let i = 0, j = 0, x0 = 1000000, x1 = 0, z0 = 1000000, z1 = 0, x = 0, z = 0;
  if (mpN != mapN) {
    mpN = mapN; while (i < NLINE) { x = $GPU_K[i * TKN + 1]; z = $GPU_K[i * TKN + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; i++; }
    mpX = (x0 + x1) / 2; mpZ = (z0 + z1) / 2; z = z1 - z0; if (x1 - x0 > z) z = x1 - x0; mpK = 1 / z;
  }
  while (j < 2) {
    if (j == 0) pen('#070a10', aw * 3.2, 40); else pen('#f4f7fb', aw, 0);
    i = 0; while (i < NLINE + 8) { z = i; if (z > NLINE) z = 0; if (z == NLINE) z = 0; goto(ax + ($GPU_K[z * TKN + 1] - mpX) * mpK * as, ay - ($GPU_K[z * TKN + 2] - mpZ) * mpK * as); if (i == 0) penDown(); i += 8; } penUp(); j++;
  }
  pen('#ff5a36', aw * 1.6, 0); x = ax + ($GPU_K[1] - mpX) * mpK * as; z = ay - ($GPU_K[2] - mpZ) * mpK * as; ln(x - $GPU_K[4] * aw * 2, z - $GPU_K[3] * aw * 2, x + $GPU_K[4] * aw * 2, z + $GPU_K[3] * aw * 2);
}
// ---- the player's car from above: where it is pushed in, how warm its tyres are, how the front ones are turned
let RNG = [1, 2, 4, 6, 8, 10, 12, 14, 16, 15, 13, 11, 9, 7, 5, 3];
function carDraw(ax, ay) {
  let i = 0, k = 0, c = 0, x = 0, y = 0;
  pen('#ffffff', 1.4, 0);
  while (i <= 16) { k = RNG[mod(i, 16) + 1]; c = PCR[k] * 2.4; if (c > 1) c = 1; penColorHex(rgb(255, Math.floor(240 - 190 * c), Math.floor(240 - 215 * c))); goto(ax - PPX[k] * 8.5 + PNX[k] * PCR[k] * 9, ay + PPZ[k] * 18 - PNZ[k] * PCR[k] * 9); if (i == 0) penDown(); i++; } penUp();
  pen('#ffffff', 0.8, 45); ln(ax - 5.5, ay + 6, ax + 5.5, ay + 6); ln(ax - 5, ay - 8, ax + 5, ay - 8);
  i = 0; while (i < 4) { x = ax - 6.6; if (mod(i, 2) == 1) x = ax + 6.6; y = ay + 10.5; if (i > 1) y = ay - 11; k = sind(WST[i + 1]) * -4; pen(heat((PW[i * PWN + 9] - 40) / 110), 3.6, 0); ln(x - k, y - 4, x + k, y + 4); i++; }
}
// ---- the dial's hand, the bars of the title, the menu's marker follow slowly
let huN = 0, tiY = 0, tiB = [0, 0, 0, 0], hdP = 1;
function dialDraw(x0, y0) {
  let x = x0 * 1, y = y0 * 1, i = 0, m = Math.ceil(sRD[vK] / 1000 + 0.3), a = 0, q = 0, s = '#ffffff';
  huN += (eN - huN) * 0.4; q = 260 * huN / 1000 / m - 130; if (q > 130) q = 130; if (q < -130) q = -130;
  box(x - 42, y - 42, x + 42, y + 42, 42, 0, '#070a10', 36);
  pen('#ffffff', 1, 70); arc(x, y, 33, -130, 130); a = 260 * sRD[vK] / 1000 / m - 130; pen('#ff3b30', 3, 25); arc(x, y, 33, a, 130);
  if (eN > sRD[vK] * 0.93) s = '#ff5a36'; pen(s, 3.2, 0); arc(x, y, 33, -130, q);
  pen('#ffffff', 0.9, 20); while (i <= m) { a = 260 * i / m - 130; ln(x + sind(a) * 30.5, y + cosd(a) * 30.5, x + sind(a) * 27.5, y + cosd(a) * 27.5); i++; }
  pen('#ff5a36', 1.5, 0); ln(x + sind(q) * 15, y + cosd(q) * 15, x + sind(q) * 33, y + cosd(q) * 33);
  // (the turbo)
  if (sTB[vK] > 0) { pen('#58c8ff', 1.3, 10); arc(x, y, 16.5, -130, 260 * PS[22] - 130); }
  // brake and throttle round it, the steering at the top
  pen('#ffffff', 2.4, 82); arc(x, y, 38.5, -130, -42); arc(x, y, 38.5, 130, 42); arc(x, y, 38.5, -34, 34);
  pen('#ff4b3a', 2.4, 0); if (inB > 0.02) arc(x, y, 38.5, -130, 88 * inB - 130); pen('#5be08a', 2.4, 0); if (inT > 0.02) arc(x, y, 38.5, 130, 130 - 88 * inT);
  a = 0 - inS * 0.95; if (a > 30) a = 30; if (a < -30) a = -30; pen('#ffffff', 2.8, 0); arc(x, y, 38.5, a - 4, a + 4);
}
function raceDraw() {
  let i = 1, x = 0, y = 0, a = 0, k = 1;
  // (from the air: the car that is followed instead of the player's, no dial)
  if (flOn == 1) { k = flC * 1; box(-78, 101, 78, 135, 5, 0.17, '#070a10', 38); }
  else {
    dialDraw(192, -87); box(112, -132, 142, -84, 7, 0, '#070a10', 50); carDraw(127, -108);
    // the lap: its time, how far it is
    if (pLast > 0) y = 28; box(-52 - y, 101, 40 + y, 136, 5, 0.17, '#070a10', 38); if (TX[9] != '~') box(-94, 74, 88, 90, 4, 0.17, '#070a10', 30); a = mod(PRG[1], NLINE * LSTEP) / NLINE / LSTEP; if (pLap < 0) a = 0; pen('#ffffff', 1.2, 75); ln(-46, 102, 46, 102); pen('#ff5a36', 2, 0); ln(-46, 102, 92 * a - 46, 102);
  }
  mapDraw(-196, -90, 68, 1.1);
  i = NC; while (i >= 1) { x = (CPX[i] - mpX) * mpK * 68 - 196; y = 0 - 90 - (CPZ[i] - mpZ) * mpK * 68; if (i == k) { disc(x, y, 3.2, '#ffffff', 0); disc(x, y, 2.4, '#ff5a36', 0); } else disc(x, y, 2.1, '#58b4ff', 0); i = i - 1; }
  if (flOn == 1) { x = (cX - mpX) * mpK * 68 - 196; y = 0 - 90 - (cZ - mpZ) * mpK * 68; pen('#ffd24a', 1.6, 0); ln(x, y, x + fX * 9, y - fZ * 9); disc(x, y, 3, '#ffd24a', 0); }
  if (chM != 2) {
    a = pPos * 1; if (flOn == 1) a = flK * 1; hdP += (a - hdP) * 0.15; swash(-236, 120, 58, 19, '#ff5a36', 18);
    box(-236, 93 - NC * 10.5, -146, 109.5, 4, 0, '#070a10', 40); y = 98.5 - hdP * 10.5; if (k > 0) box(-236, y - 4.9, -146, y + 4.9, 3, 0, '#ff5a36', 45);
  }
  if (msT > 0) swash(-62, 53, 124, 19, '#070a10', 30);
  if (state == 2) { box(-52, 62, 52, 90, 9, 0, '#070a10', 18); i = 0; while (i < 5) { x = i * 19 - 38; if (stT > 0.4 + i * 0.6) { disc(x, 76, 9.5, '#ff2a1a', 78); disc(x, 76, 7, '#ff3524', 0); } else disc(x, 76, 7, '#39414e', 20); i++; } }
}
function titleDraw() {
  let i = 0, v = 0, x = 0, y = 0;
  box(-330, -140, -72, 140, 0, 0.2, '#070a10', 26); pen('#ff5a36', 2.6, 0); ln(-72, -140, -16, 140); pen('#ff5a36', 1, 45); ln(-66.5, -140, -10.5, 140);
  swash(-232, 111, 112, 27, '#ff5a36', 20);
  tiY += (30.5 - chR * 11.3 - tiY) * 0.3; if (tiY > 30) tiY = 19; swash(-234, tiY, 150, 10.5, '#ff5a36', 38);
  // the car's numbers
  box(98, -130, 236, -50, 8, 0, '#070a10', 40);
  while (i < 4) {
    v = CHP[chK] / 1000; if (i == 1) v = CKG[chK] / 2400; if (i == 2) v = CTS[chK] / 360; if (i == 3) v = 2.6 / CZH[chK]; tiB[i + 1] += (v - tiB[i + 1]) * 0.12; y = 0 - 68 - i * 18.5; pen('#ffffff', 2, 82); ln(107, y, 227, y); pen('#ff5a36', 2.6, 0); ln(107, y, 120 * tiB[i + 1] + 107, y); i++;
  }
  mapDraw(188, 82, 82, 1.5);
}
function hudDraw() {
  eraseAll();
  if (state == 0) {
    box(-240, -135, 240, 135, 0, 0, '#0a0e16', 0); swash(-86, 26, 172, 40, '#ff5a36', 12); pen('#ffffff', 1.6, 80); ln(-130, -30, 130, -30); pen('#ff5a36', 3, 0); ln(-130, -30, 2.6 * ldPc - 130, -30); disc(2.6 * ldPc - 130, -30, 3.4, '#ffffff', 0);
  } else {
    if (state > 1) fxDraw();
    if (state == 1) { if (helpOn == 0) titleDraw(); } else if (state < 4 && helpOn == 0) raceDraw();
    if (flOn == 1 && TX[20] != '~') box(-240, -135, 240, -123.5, 0, 0, '#070a10', 45);
    if (state == 4 && TX[11] != '~') { box(-150, -12, 150, 84, 10, 0, '#070a10', 30); swash(-112, 60, 224, 27, '#ff5a36', 18); }
    if (helpOn == 1 || (state == 5 && flOn == 0)) box(-240, -135, 240, 135, 0, 0, '#070a10', 40);
    if (helpOn == 1) swash(-50, 90, 100, 24, '#ff5a36', 15); else if (state == 5 && flOn == 0) swash(-56, 40, 112, 28, '#ff5a36', 15);
  }
}
// ============================================================
// Smoke of tyres that slide, dust beside the road, sparks and dust where something is hit: soft discs of the brush at places in the world
// ============================================================
const NFX = 40;
let FXX = [], FXY = [], FXZ = [], FXS = [], FXA = [], FXK = [], fxI = 0, fxT = 0;
function fxNew(ax, ay, az, asize, akind) { fxI = mod(fxI, NFX) + 1; FXX[fxI] = ax * 1; FXY[fxI] = ay * 1; FXZ[fxI] = az * 1; FXS[fxI] = asize * 1; FXK[fxI] = akind * 1; FXA[fxI] = 0; }
function fxStep(adt) {
  let c = 1, i = 0, o = 0, b = 0, k = 0;
  while (FXA.length < NFX) { FXX.push(0); FXY.push(0); FXZ.push(0); FXS.push(1); FXA.push(1); FXK.push(1); }
  i = 1; while (i <= NFX) { FXA[i] += adt * 0.9; if (FXK[i] == 3) FXA[i] += adt * 2.5; else FXY[i] += adt * 0.5; i++; }
  if (hitV > 2) { i = 0; b = PS[hitC * PSN - PSN + 2] - 0.25; while (i < 5) { fxNew(hitX, b + i * 0.1, hitZ, 0.25 + hitV * 0.02, 3); i++; } fxNew(hitX, b + 0.3, hitZ, 0.4 + hitV * 0.02, 2); }
  fxT -= adt;
  if (fxT < 0) {
    fxT = 0.045; if (rubV > 5) fxNew(rubX, rubY + 0.1 + mod(fxI, 3) * 0.08, rubZ, 0.3 + rubV * 0.01, 3);
    while (c <= NC) {
      i = 0; while (i < 4) {
        o = (c * 4 - 4 + i) * PWN; b = c * 80 - 64 + i * 16; k = 0; if (PW[o + 6] > 400) { if (PW[o + 8] > 1 && PW[o + 8] < 4 && Math.abs(PW[o + 1]) > 18) k = 2; else if (PW[o + 8] < 2 && PW[o + 7] > 1.45 && Math.abs(PW[o + 1]) > 5) k = 1; }
        if (k > 0) fxNew(OBJ[b + 10], OBJ[b + 11] - 0.25, OBJ[b + 12], 0.28, k); i++;
      }
      // (a broken engine steams)
      b = c * PSN - PSN; if (PS[b + 33] > 0.25) fxNew(PS[b + 1] + PS[b + 16] * 1.6, PS[b + 2] + 0.35, PS[b + 3] + PS[b + 18] * 1.6, 0.22, 1);
      c++;
    }
  }
}
function fxDraw() {
  let i = 1, x = 0, y = 0, z = 0, d = 0, u = 0, v = 0, s = 0, a = 0, k = 0, n = '~';
  while (i <= FXA.length) {
    a = FXA[i];
    if (a < 1) {
      x = FXX[i] - cX; y = FXY[i] - cY; z = FXZ[i] - cZ; d = x * fX + y * fY + z * fZ;
      if (d > 1.5) {
        k = FXK[i]; s = 240 / (tanH * d); u = (x * rX + y * rY + z * rZ) * s; v = (x * uX + y * uY + z * uZ) * s; s = s * FXS[i] * (1 + a * 4);
        if (Math.abs(u) < 300 && Math.abs(v) < 200) {
          if (k == 3) { if (s > 26) s = 26; pen('#ffd98a', 0.6, a * 100); x = sind(i * 77) * s; y = Math.abs(cosd(i * 77)) * s - a * a * s * 1.6; ln(u + x * 0.75, v + y * 0.75, u + x, v + y); }
          else { n = '#e4e8ee'; if (k == 2) n = '#b8a484'; y = 0; while (y < 7) { x = s * (0.62 + 0.3 * sind(i * 53 + y * 131)); z = u + sind(i * 71 + y * 113) * s * 0.55; d = v + cosd(i * 37 + y * 97) * s * 0.42; box(z - x, d - x, z + x, d + x, x, 0, n, 95.5 + a * 4.5); y++; } }
        }
      }
    }
    i++;
  }
}
