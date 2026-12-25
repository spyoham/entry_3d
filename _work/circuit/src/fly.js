// ============================================================
// Flying: somebody looks at the race from the air while every car, the player's too, goes round by itself (F, or 관전 in the title). The eye is (cX, cY, cZ) itself.
// ============================================================
// flOn: 1 while somebody flies; flA, flP: which way it looks, flR, flQ: how fast it turns; flU, flV, flW: how fast it goes (in the world); flC: the car it follows (0: none), flD: from how
// far, flB: which way that car has been going lately, flO 1: another car from now on, flI, flJ, flL: what is left of the way over to it; flM 1: the mouse is held down, it was at (flX, flY)
let flOn = 0, flA = 0, flP = 0, flR = 0, flQ = 0, flU = 0, flV = 0, flW = 0, flC = 0, flD = 14, flB = 0, flO = 0, flI = 0, flJ = 0, flL = 0, flM = 0, flX = 0, flY = 0;
// flT: how much longer the keys are written (s); flS: the car nearest to the eye, flE: how far it is, flN: how fast it goes away; ORD: the cars in their order, flK: the place of the one followed
let flT = 0, flS = 1, flE = 0, flN = 0, ORD = [1, 2, 3, 4, 5, 6], flK = 1;
// into the air (1), from where the eye is now, or back to the car (0)
function flyGo(aon) {
  flOn = aon * 1; flC = 0; flU = 0; flV = 0; flW = 0; flR = 0; flQ = 0; flT = 14; cmF = 62; histOk = 0; hdT = 0; cmY = vYaw; cmS = 0;
  flP = asind(fY); flA = atand(fX / (Math.abs(fZ) + 0.0000001)); if (fZ < 0) flA = 180 - flA;
  txOff(1, NTX); if (state == 5) pauseText();
}
function fly(adt) {
  let k = 1 - 1 / (1 + adt * 6), a = 0, b = 0, c = 1, d = 0, s = 0, t = 0, x = 0, y = 0, z = 0;
  // where to: ahead is where it looks; faster high up, three times as fast with Shift. Whoever follows a car lets it go with that
  s = 10 + (cY - gUp(cX, cZ)) * 0.5; if (s > 70) s = 70; if (key(16)) s = s * 3;
  if (key(87)) a = s; if (key(83)) a -= s; if (key(68)) b = s; if (key(65)) b -= s; if (key(69)) d = s; if (key(81)) d -= s; if (Math.abs(a) + Math.abs(b) + Math.abs(d) > 0) flC = 0;
  flU += (fX * a + rX * b - flU) * k; flV += (fY * a + d - flV) * k; flW += (fZ * a + rZ * b - flW) * k;
  // round: the arrows, or the mouse held down
  if (key(37)) x = 1; if (key(39)) x -= 1; if (key(38)) y = 1; if (key(40)) y -= 1; flR += (x * cmF - flR) * k; flQ += (y * cmF * 0.6 - flQ) * k; flA += flR * adt; flP += flQ * adt;
  if (mouseDown()) { if (flM == 1) { flA -= (mouseX() - flX) * cmF * 0.006; flP += (mouseY() - flY) * cmF * 0.006; } flM = 1; } else flM = 0; flX = mouseX(); flY = mouseY();
  // Z nearer, X farther: the glass, or the way to the car
  t = 1; if (key(90)) t = 1 - adt; if (key(88)) t = 1 + adt;
  if (KE[9] == 1) {
    // the nearest car first, then always the next one in their order; from behind it, a little above
    a = 1; if (flC == 0) { flC = flS * 1; flB = flA; flP = -14; flD = 14; cmF = 62; } else { while (a < NC && ORD[a] != flC) a++; flC = ORD[mod(a, NC) + 1]; } flO = 1; flT = 14; hdT = 0;
  }
  if (flP > 80) flP = 80; if (flP < -89) flP = -89;
  if (flC > 0) {
    // (it swings round with the car, slowly)
    if (flP > 4) flP = 4; flD = flD * t; if (flD < 4) flD = 4; if (flD > 300) flD = 300;
    b = flC * PSN - PSN; a = atand(PS[b + 16] / (Math.abs(PS[b + 18]) + 0.0000001)); if (PS[b + 18] < 0) a = 180 - a; a -= flB; a = (a - 360 * Math.floor((a + 180) / 360)) * (1 - 1 / (1 + adt * 1.6)); flB += a; flA += a;
    flU = PS[b + 4]; flV = PS[b + 5]; flW = PS[b + 6]; s = cosd(flP) * flD; x = CPX[flC] - sind(flA) * s; y = CPY[flC] + 0.9 - sind(flP) * flD; z = CPZ[flC] - cosd(flA) * s;
    if (flO == 1) { flO = 0; flI = cX - x; flJ = cY - y; flL = cZ - z; if (Math.abs(flI) + Math.abs(flL) > 300) { flI = 0; flJ = 0; flL = 0; histOk = 0; } }
    t = 1 / (1 + adt * 3.5); flI = flI * t; flJ = flJ * t; flL = flL * t; cX = x + flI; cY = y + flJ; cZ = z + flL;
  } else { cmF = cmF * t; if (cmF < 8) cmF = 8; if (cmF > 90) cmF = 90; cX += flU * adt; cY += flV * adt; cZ += flW * adt; }
  // (over the surveyed two kilometres only, and never in the ground)
  if (cX < 8) cX = 8; if (cX > 2038) cX = 2038; if (cZ < 8) cZ = 8; if (cZ > 2038) cZ = 2038; d = gUp(cX, cZ); if (cY < d + 0.6) cY = d + 0.6; if (cY > d + 900) cY = d + 900;
  look(flA, flP, 0, cmF);
  // the nearest car is the one that is heard (src/sound.js)
  d = 100000; while (c <= NC) { x = CPX[c] - cX; y = CPY[c] - cY; z = CPZ[c] - cZ; t = Math.sqrt(x * x + y * y + z * z); if (t < d) { d = t; a = c; } c++; }
  if (a == flS) flN += ((d - flE) / adt - flN) * k; else flN = 0; flS = a * 1; flE = d;
}
// the keys for a while, and over every car its name (far off, where they are all in one place, one above the other)
function flyText(adt) {
  let i = 1, s = '~', x = 0, y = 0, z = 0, d = 0, u = 0, v = 0;
  if (flT > 0) {
    flT -= adt; s = 'W A S D 날기 · Q E 아래로 위로 · 화살표나 마우스 끌기로 둘러보기 · Shift 빨리 · Z X 당기기 밀기 · C 차 따라가기 · F 내 차로';
    if (flC > 0) s = '화살표나 마우스 끌기로 돌아보기 · Z X 가까이 멀리 · C 다음 차 · W A S D Q E 놓고 날기 · P 멈춘 채로 보기 · F 내 차로';
    if (state == 5) s = 'P 계속 · Enter 처음으로 · W A S D Q E 날기 · 화살표나 마우스 끌기로 둘러보기 · Z X 당기기 밀기'; if (flT <= 0) { s = '~'; txOff(10, 13); }
  }
  tx(20, s, 0, -129, 6.3, 0, '#ffffff');
  while (i <= NC) {
    s = '~'; u = 0; v = 0; x = CPX[i] - cX; y = CPY[i] + 2.4 - cY; z = CPZ[i] - cZ; d = x * fX + y * fY + z * fZ;
    if (d > 4 && state < 5 && i != flC) { s = d * 0.03; if (s > 7) s = 7; d = 240 / (tanH * d); u = (x * rX + z * rZ) * d; v = (x * uX + y * uY + z * uZ) * d + i * s; s = '~'; if (Math.abs(u) < 230 && v < 96 && v > -120 && (u > -140 || v < 30)) s = CSH[CKN[i]]; }
    tx(20 + i, s, u, v, 6, 0, '#ffd24a'); i++;
  }
}
