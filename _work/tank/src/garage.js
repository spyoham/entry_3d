// ============================================================
// The garage: a tank to walk round. Where the mouse points: how thick the plate is, how it leans, how much a shell has to go through there and who of its time can do that; with X the tank becomes glass
// and the mouse names what sits in it.
// ============================================================
// the eye round the tank (degrees, m), 1: glass; the mouse as it was, 1: held; what it points at: the first plate (mm, degrees), all there is to go through (mm: for a shell, gaR for a long rod, gaC for a jet; gaE the first plate against a jet, gaB 1 a brick that goes off), the thing it is a part of (1 hull 2 turret 3 gun, above: wheels, tracks; -1 nothing); inside: which thing
let gaA = 140, gaP = -7, gaD = 11.5, gaX = 0, gaU = 0, gaV = 0, gaH = 0, gaF = 0, gaI = 0, gaM = 0, gaE = 0, gaR = 0, gaC = 0, gaB = 0, gaO = -1, gaN = 0, gaS = 0;
let INM = ['전차장', '포수', '장전수', '조종수', '무전수', '탄약', '엔진', '변속기', '연료', '포미', '포탑 장치', '분리된 탄약'];
let INE = ['절반을 잃으면 전차를 버립니다', '절반을 잃으면 전차를 버립니다', '잃으면 장전이 두 배 가까이 느립니다', '절반을 잃으면 전차를 버립니다', '절반을 잃으면 전차를 버립니다', '맞으면 터지거나 불이 납니다', '다치면 힘이 줄고, 부서지면 멈춥니다', '부서지면 움직이지 못합니다', '맞으면 불이 납니다', '부서지면 쏘지 못합니다', '부서지면 포탑이 느려집니다', '터져도 위로 빠져나가 승무원은 삽니다'];
let KNM = ['철갑', '철갑·작약', '경심 철갑', '분리 철갑', '고폭', '성형 작약', '날개 안정', '점착'];
let GAL = []; // (tests)
function garageNew() { state = 4; meR = plK - erF - 1; gaX = 0; gaA = tiA * 1; gaP = -7; gaD = 11.5; gaO = -1; gaN = 0; txOff(1, NTX); histOk = 0; garageText(); }
function garageTurn(ad) { meR = mod(meR + ad + erM, erM); plK = erF + meR + 1; TNK[1] = plK; TSC[1] = plK; unitPut(1, hmX, hmZ, hmA); TTU[1] = 14; TGU[1] = 1.5; treads(); histOk = 0; garageText(); }
function garageStep(adt) {
  let i = 0, k = plK * SPN - SPN, u = mouseX() / 240, v = mouseY() / 240, x = 0, y = 0, z = 0, q = 0, back = 0;
  puffsStep(adt);
  if (kyN == 38) garageTurn(-1); if (kyN == 40) garageTurn(1); if (kyN == 27 || kyN == 13) back = 1;
  if (msN == 1 && u < -0.35) { i = 0; while (i < erM) { if (Math.abs(mouseY() - MNY[i + 1]) < 5.4 && meR != i) garageTurn(i - meR); i++; } if (Math.abs(mouseY() - TXY[41]) < 8) back = 1; if (Math.abs(mouseY() - TXY[40]) < 7) kyN = 88; }
  if (kyN == 88) { gaX = 1 - gaX; histOk = 0; garageText(); }
  // round it: the mouse held, or the arrows; nearer, farther with the wheel
  if (msO == 1 && gaH == 1 && u > -0.33) { gaA = wrap(gaA + (u - gaU) * 170); gaP += (v - gaV) * 120; } gaH = msO * 1; gaU = u * 1; gaV = v * 1;
  if (key(37)) gaA = wrap(gaA + adt * 55); if (key(39)) gaA = wrap(gaA - adt * 55); if (gaP < -80) gaP = -80; if (gaP > 6) gaP = 6;
  if ($SCROLL_Y < 0) gaD = gaD * 0.9; if ($SCROLL_Y > 0) gaD = gaD / 0.9; $SCROLL_Y = 0; if (gaD < 4) gaD = 4; if (gaD > 13) gaD = 13;
  // its turret and gun
  if (key(81)) TTU[1] = wrap(TTU[1] + TKS[k + 8] * adt); if (key(69)) TTU[1] = wrap(TTU[1] - TKS[k + 8] * adt); if (key(82)) TGU[1] += adt * 8; if (key(70)) TGU[1] -= adt * 8; if (TGU[1] > TKS[k + 11]) TGU[1] = TKS[k + 11] * 1; if (TGU[1] < gunLow(1)) TGU[1] = gunLow(1);
  look(gaA, gaP, 0, 46); cX = TPX[1] - fX * gaD; cZ = TPZ[1] - fZ * gaD; cY = TPY[1] + 1.35 - fY * gaD; y = gUp(cX, cZ) + 0.35; if (cY < y) cY = y; cX -= rX * gaD * 0.14; cZ -= rZ * gaD * 0.14;
  // what the mouse points at (a little behind the picture: the tank's things are where the last one had them)
  gaO = -1; gaN = 0; gaF = 0; gaM = 0; gaE = 0; gaR = 0; gaC = 0; gaB = 0; ox = cX * 1; oy = cY * 1; oz = cZ * 1; x = fX + (rX * u + uX * v) * tanH; y = fY + (rY * u + uY * v) * tanH; z = fZ + (rZ * u + uZ * v) * tanH; q = 1 / Math.sqrt(x * x + y * y + z * z); dx = x * q; dy = y * q; dz = z * q;
  if (u > -0.33 && picN > 3 && TFO.length > 0) {
    if (gaX == 1) { inside(1, 0, 40); gaN = mdI * 1; }
    else { noTr = 1; anyH = 0; trace(40); noTr = 0; if (hK == 3 && hO >= TFO[1] && hO <= TFE[1]) { gaO = hO - TFO[1]; plumb(); } }
  }
  gaS -= adt; if (gaS < 0) { gaS = 0.08; garageTell(); }
  if (back == 1) { state = 1; hxS = 0; histOk = 0; meR = plK - erF - 1; tiA = gaA * 1; if (tiA < 0) tiA += 360; txOff(1, NTX); }
}
// ---- the whole picture as if the tank were glass, seen with the game's own eye
function glass() {
  let n = sW * sH;
  while ($GPU_XR.length < n) $GPU_XR.push(0);
  hxS = 1; hxW = sW; hxH = sH; hxX = 0; hxY = 0; xE1 = cX; xE2 = cY; xE3 = cZ; xF1 = fX; xF2 = fY; xF3 = fZ; xR1 = rX; xR2 = rY; xR3 = rZ; xU1 = uX; xU2 = uY; xU3 = uZ; xT = tanH;
  xrayThings(1); if (gaN > 0) XBX[gaN * 10] = 1; xrO = xrB; $GPU_xray(hxW, hxH); xrO = 0; $GPU_tone(sW, sH); histOk = 0;
}
// along the ray, plate by plate, until the inside begins: more than 35 cm with nothing in it behind a real plate (behind a skirt, over the track: more than a metre)
function plumb() {
  let n = 0, l = 0, q = 0, a = 0, w = 0, g = 9;
  GAL = []; // (tests)
  while (n < 14) {
    n++; plateAt();
    GAL.push(hO - TFO[1]); GAL.push(Math.floor(skA * 10) / 10); GAL.push(Math.floor(skC * 100) / 100); GAL.push(Math.floor(w * 100) / 100); GAL.push(n); // (tests)
    // (a roof met almost along it, right behind a side: no)
    if (skC > 0.01 && skA > 0.4 && (g == 9 || skC > 0.15)) {
      if (w > g) n = 14;
      else {
        q = skC * 1; if (q < 0.12) q = 0.12; a = skA * 1; if (hO - TFO[1] > 3 && a > 25) a = 25; gaM += a / ex(1.42 * Math.log(q)); gaR += a / q; if (skO == 1) { gaC += skE; gaB = 1; } else gaC += skE / q; if (gaF == 0 && skA > 7) { gaF = skA * 1; gaE = skE * 1; gaI = acosd(skC); }
        if (skA > 11 && hO - TFO[1] < 4) { w = 0; g = 0.35; local(1, ox, oy, oz); if (lcY < 1.15 && Math.abs(lcX) > TKS[plK * SPN - SPN + 32] - 0.15) g = 1.1; }
      }
    }
    l = hT + 0.004; ox += dx * l; oy += dy * l; oz += dz * l; noTr = 1; trace(1.1); noTr = 0; w += hT; if (hK != 3) n = 14;
  }
}
// what there is to go through for the first shell of kind ak of tank (mm)
function needOf(ak) { let i = SHL[TKS[ak * SPN - SPN + 26] * SHN + 1], r = gaM * 1; if (i == 7) r = gaR * 1; if (i == 6) r = gaC * 1; return r; }
// ---- the words beside the mouse (GAN: of every tank of the era 1: it goes through)
let GAN = [];
function garageTell() {
  let x = mouseX() + 12, y = mouseY() - 6, i = 0, s = '', n = 0, b = 0, p = 0, o = '', m = 0;
  if (x > 100) x = 100; if (y < -37) y = -37;
  if (gaX == 1 && gaN > 0) {
    b = (TKS[plK * SPN - SPN + 28] + gaN - 1) * INN; i = INS[b + 1]; s = INM[i]; if (i == 6 || i == 12) s = str(s, '  ', INS[b + 9], '발');
    tx(16, s, x + 5, y - 7, 9, -1, PALE); tx(17, INE[i], x + 5, y - 19, 6.5, -1, GOLD); txOff(18, 18); txOff(20, 20);
  } else if (gaX == 0 && gaO >= 0) {
    if (gaF > 0) {
      s = str('장갑 ', Math.floor(gaF + 0.5), ' mm   기울기 ', Math.floor(gaI + 0.5), '°'); if (gaE > gaF) s = str('복합 장갑 ', Math.floor(gaF + 0.5), ' mm   기울기 ', Math.floor(gaI + 0.5), '°'); if (gaB == 1) s = str('반응 장갑 + ', Math.floor(gaF + 0.5), ' mm   기울기 ', Math.floor(gaI + 0.5), '°'); tx(16, s, x + 5, y - 7, 9, -1, PALE);
      i = SHL[TKS[plK * SPN - SPN + 26] * SHN + 1]; s = str('철갑탄이 뚫어야 할 두께 ', Math.floor(gaM + 0.5), ' mm'); if (gaI > 71) s = '너무 비스듬해서 철갑탄이 튕겨 나갑니다'; if (i > 5) s = str('뚫어야 할 두께  날탄 ', Math.floor(gaR + 0.5), ' · 성형 작약 ', Math.floor(gaC + 0.5), ' mm'); else if (gaI <= 71 && gaC > gaM * 1.1) s = str('뚫어야 할 두께  철갑탄 ', Math.floor(gaM + 0.5), ' · 성형 작약 ', Math.floor(gaC + 0.5), ' mm'); i = 0; tx(17, s, x + 5, y - 19, 6.5, -1, GOLD); s = '';
      // (more than half of them: only those that cannot are named; three names in the first line, the others in one below it)
      GAN = []; while (i < erM) { i++; p = 0; if (pierce(TKS[(erF + i) * SPN - SPN + 26], 500) > needOf(erF + i)) { p = 1; n++; } GAN.push(p); }
      m = 1; if (n * 2 > erM) { m = 0; s = '모두 ('; } i = 0;
      while (i < erM) { i++; if (GAN[i] == m) { b++; if (b < 4) { if (b > 1) s = str(s, ', '); s = str(s, TNM[erF + i]); } else { if (b == 4) s = str(s, ','); else o = str(o, ', '); o = str(o, TNM[erF + i]); } } }
      if (m == 0) { if (b > 3) o = str(o, ' 빼고)'); else s = str(s, ' 빼고)'); } if (n == erM) s = '모두'; if (n == 0) s = '없음'; if (x + TXW[18] > 226) x = 226 - TXW[18]; tx(18, str('500 m에서 뚫는 전차: ', s), x + 5, y - 29, 6, -1, '#c4cac2'); if (b > 3) { tx(20, o, x + 5, y - 38, 6, -1, '#c4cac2'); } else txOff(20, 20); if (TXX[16] != x + 5) { TXX[16] = x + 5; TV[16] += 1; TXX[17] = x + 5; TV[17] += 1; }
    } else { s = '얇은 부품'; if (gaO > 3) s = '궤도와 바퀴'; tx(16, s, x + 5, y - 7, 9, -1, PALE); tx(17, '포탄을 거의 막지 못합니다', x + 5, y - 19, 6.5, -1, GOLD); txOff(18, 18); txOff(20, 20); }
  } else { txOff(16, 18); txOff(20, 20); }
}
// ---- the words that stay: the tanks, the keys, what this one is, its shells
function garageText() {
  let i = 0, k = plK * SPN - SPN, b = 0, s = PALE, y = 0;
  tx(1, '살펴보기', -228, 108, 20, -1, PALE); tx(2, str('시대   ', ERT[erN]), -227, 88, 8, -1, GOLD);
  tankList(); y = MNY[erM] - 17; if (y > -22) y = -22;
  tx(37, '돌려 보기   마우스 끌기, ← →', -222, y, 6.5, -1, PALE); tx(38, '당겨 보기   휠', -222, y - 10, 6.5, -1, PALE); tx(39, '포탑   Q E        포신   R F', -222, y - 20, 6.5, -1, PALE); s = '속 보기   X'; if (gaX == 1) s = '겉 보기   X'; tx(40, s, -222, y - 38, 10, -1, GOLD); tx(41, '돌아가기   Esc', -222, y - 57, 10, -1, PALE); y = 0; i = 0;
  tx(5, TNM[plK], -58, -86, 12, -1, PALE); tx(6, str(NAT[TKS[k + 36]], '  ', TKS[k + 37], '년  ·  ', Math.floor(TKS[k + 1] * 10 + 0.5) / 10, ' t  ·  ', TKS[k + 14], '명'), -58, -99, 6.5, -1, GOLD);
  tx(3, ABT[plK * 3 - 2], -58, -110, 5.8, -1, '#d4dad2'); tx(4, ABT[plK * 3 - 1], -58, -118, 5.8, -1, '#d4dad2'); tx(19, ABT[plK * 3], -58, -126, 5.8, -1, '#d4dad2');
  tx(7, '뚫는 두께 (mm)     100 · 500 · 1000 · 2000 m', 230, -86, 5.6, 1, '#c4cac2'); i = 0;
  while (i < 4) {
    y = -96 - i * 9.5; if (i < TKS[k + 27]) { b = (TKS[k + 26] + i) * SHN; tx(8 + i, str(SHM[TKS[k + 26] + i + 1], '   ', KNM[SHL[b + 1]]), 96, y, 6.2, -1, PALE); tx(12 + i, str(Math.floor(SHL[b + 6] + 0.5), ' · ', Math.floor(SHL[b + 7] + 0.5), ' · ', Math.floor(SHL[b + 8] + 0.5), ' · ', Math.floor(SHL[b + 10] + 0.5)), 230, y, 6.2, 1, GOLD); }
    else { txOff(8 + i, 8 + i); txOff(12 + i, 12 + i); } i++;
  }
}
// ---- what the brush draws for it
function garageDraw() {
  let x = 0, y = 0, n = 0, i = 16;
  box(-240, -135, -76, 135, 0, INK, 34); menuBox(27 + meR); box(-66, -131, 236, -77, 3, INK, 40);
  if (TX[16] != '~') { while (i < 21) { if (TX[i] != '~' && i != 19) { x = TXW[i] * 1; if (x > n) n = x * 1; y = TXY[i] - 6; } i++; } box(TXX[16] - 5, y, TXX[16] + n + 5, TXY[16] + 7, 2, INK, 30); }
}
