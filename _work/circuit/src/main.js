// ============================================================
// The game: loading, the title with the car on the grid, the race, the pause; the camera; the keys.
// ============================================================
let $SCREEN = [], $SCREEN_W = 0, $SCREEN_H = 0, $SCREEN_FRAME = 0, $ACCEL = 0;
// 0 loading, 1 the title, 2 the lights before the start, 3 driving, 4 done, 5 pause
// (ldSt: 0 nothing is loaded, 1 what all circuits share comes, 2 a circuit comes, 3 there; ldPc: how much of it, per cent)
let state = 0, stT = 0, picN = 0, histOk = 0, ldN = 1, ldT = 0, ldSt = 0, ldPc = 0, ld1 = 0;
// the card: 0 not asked for yet, 1 being got ready, 2 it draws, 3 it cannot; how large the pictures are (rays, by the step in QW)
let gpS = 0, gpT = 0, gpN = 0, qA = 1, qR = 4, qT = 0, qCap = 9, qMs = 16, QW = [480, 640, 800, 960, 1120, 1280, 1440, 1600], qSet = 1;
// what is chosen in the title: the circuit (mapN), the car, its paint, the sky, race or time, the row the marker is on
let chK = 5, chP = 1, chS = 1, chM = 1, chR = 1, chN = 6, helpOn = 0;
// the eye: 1 behind the car, 2 inside, 3 on the bonnet, 4 beside the circuit
// (eyIn: how much of the glass's tint is left out for somebody who sits behind it)
let eyIn = 0, camMode = 1, cmY = 0, cmH = 0, cmF = 62, cmX = 0, cmZ = 0, cmD = 0, cmT = 0, shk = 0;
// (for the tests: see test/views.mjs, test/lap.mjs)
let tsQ = 0, tsL = 0, tsV = 1, raceT = 0, tsG = 0, tsC = 0, tsK = 1, tsX = 0, tsZ = 0, tsA = 0, tsS = 0, tsY = 0, tsP = 0, tsF = 60, tsN = 0, tsW = 0, tsAuto = 0, tsM = 0, tsB = 0, tsR = 0;
const NPAINT = 8;
let PTN = ['순정', '빨강', '파랑', '흰색', '은색', '검정', '노랑', '초록'], PTC = [-1, 0, 0, 0.5, 0.006, 0.005, 0.01, 0.035, 0.21, 0.72, 0.72, 0.7, 0.34, 0.35, 0.37, 0.008, 0.008, 0.009, 0.75, 0.4, 0.01, 0.01, 0.14, 0.05];
let CNM = ['맥라렌 P1 GTR', '포르쉐 911 터보 (930)', 'BMW M3 (E30)', '닛산 스카이라인 GT-R (R32)', '쉐보레 콜벳 C8'], CSH = ['P1 GTR', '911 터보', 'M3', 'GT-R', '콜벳'];
let CIN = ['1000마력 · 1440 kg · V8 터보 하이브리드 · 뒷바퀴 굴림 · 7단', '260마력 · 1195 kg · 수평대향 6기통 터보 · 뒷바퀴 굴림 · 4단', '200마력 · 1200 kg · 직렬 4기통 · 뒷바퀴 굴림 · 5단', '280마력 · 1430 kg · 직렬 6기통 트윈터보 · 네바퀴 굴림 · 5단', '495마력 · 1655 kg · V8 · 뒷바퀴 굴림 · 8단'];
let SKM = ['한낮 구름', '늦은 오후', '해 질 녘', '흐림'];
function halton(ai, ab) { let i = ai * 1, f = 1, r = 0; while (i > 0) { f = f / ab; r += f * mod(i, ab); i = idiv(i, ab); } return r; }

// one whole picture: tW x tH rays, sW x sH on the screen
function picture() {
  picN++; frN = mod(picN, 64); jX = halton(mod(picN, 16) + 1, 2); jY = halton(mod(picN, 16) + 1, 3);
  roomFor(sW * sH);
  $GPU_trace(tW, tH);
  $GPU_show(sW, sH, tW, tH, histOk);
  $GPU_tone(sW, sH);
  $GPU_keep(sW, sH);
  histOk = 1; eyeKeep();
}
function pictureShow() { $SCREEN_W = sW; $SCREEN_H = sH; $SCREEN_FRAME += 1; }
// how large the next picture is; asks for the card's programs until they are there
function sizes(adt) {
  let w = 0;
  if (gpS < 2) {
    // (the processor's pictures are small; the accelerator makes the programs meanwhile)
    if ($GPU_STATE == 2 && $GPU_LEFT == 0 && gpN > 3) { gpS = 2; histOk = 0; qT = -1; }
    if ($GPU_STATE == 0 && gpN > 6) gpS = 3;
    gpN++; tW = 160; tH = 90; sW = 320; sH = 180;
  }
  if (gpS == 3) { tW = 192; tH = 108; sW = 384; sH = 216; }
  if (gpS == 2) {
    // (as many rays as leave it 60 pictures a second; a size that was too much is not tried again at once)
    qMs += (adt * 1000 - qMs) * 0.08; qT += adt;
    if (qA == 1 && qT > 0.7) {
      if (qMs > 19.5 && qR > 1) { qCap = qR - 1; qR = qR - 1; qT = 0; qMs = 16.7; }
      else if (qMs < 17.6 && qR < 8 && qR < qCap && qT > 1.5) { qR++; qT = 0; }
      else if (qT > 25) { qCap = 9; qT = 0; }
    }
    if (qA > 1) qR = qA * 2 - 2 + 0;
    w = QW[qR]; tW = w; tH = w * 9 / 16; w = 1600; if (qR < 3) w = 1280; if (w != sW) histOk = 0; sW = w; sH = w * 9 / 16;
  }
}

// some of the loader's work: as much as fits into a frame
function loadSome() {
  let i = 0, t = 0, d = 0;
  if (ldSt == 0) { ldBegin(1); ldSt = 1; ld1 = 1; }
  while (i < ldN && ldDone == 0) { loadStep(); i++; }
  t = timer(); d = t - ldT; ldT = t;
  if (d < 0.05) ldN = Math.ceil(ldN * 1.4); if (d > 0.1) ldN = Math.ceil(ldN / 2);
  ldPc = (ldJ - JBS[ldP]) / (JBS[ldP + 1] - JBS[ldP]) * 100; if (ld1 == 1) { if (ldSt == 1) ldPc = ldPc * 0.6; else ldPc = 60 + ldPc * 0.4; }
  if (ldDone == 1 && ldSt == 1) {
    IB3 = IMB[IASP]; IBT = IMB[TREEIMG];
    i = 0; while (i < NMAT) { t = MT[i * 16 + 9]; if (t > 0) { MT[i * 16 + 10] = IMB[t]; MT[i * 16 + 11] = IMS[t * 2 - 1]; MT[i * 16 + 12] = IMS[t * 2]; } i++; }
    ldSt = 2; ldBegin(mapN + 1);
  } else if (ldDone == 1) {
    IB1 = IMB[IALB]; IB2 = IMB[IFAR]; $GPU_SEND += 1; skySet(chS); lineMake(); roomFor(1440000); state = 1; stT = 0; ldSt = 3; ld1 = 0;
  }
}
// another circuit: what the last one had goes, its own text is read (some seconds)
function mapGo(an) { mapN = an * 1; rect(0, 0, sW, sH, 0.62, 10, 14, 22); pictureShow(); txOff(1, NTX); ldSt = 2; ldN = 4; ldBegin(mapN + 1); state = 0; ldPc = 0; histOk = 0; }
// the player's car moves on by adt seconds
function carFrame(adt) {
  let n = Math.ceil(adt * 240), h = adt / n, i = 0;
  gearbox(adt);
  while (i < n) { phStep(h); i++; }
  wallsHit(); if (NC > 1) carsHit();
}
// the cars that are there: the chosen one, in a race with five others
function carsMake() {
  let i = 0, k = chK, p = chP * 3 - 3;
  carsClear(); vK = chK; lineFor(chK);
  carNew(chK, PTC[p + 1], PTC[p + 2], PTC[p + 3]);
  if (chM == 1) { i = 1; while (i < chN) { k = mod(k, 5) + 1; p = mod(chP + i * 3, NPAINT) * 3; if (i < 5) p = 0; carNew(k, PTC[p + 1], PTC[p + 2], PTC[p + 3]); i++; } }
}
function titleBegin() {
  carsMake(); aiClear(); if (NC > 1) gridSet(NC, NC); else { gridSet(1, 1); } inT = 0; inB = 0; inS = 14; camMode = 1; carShow(0.01); carsPlace(); carsPlace(); state = 1; stT = 0; histOk = 0; txOff(1, NTX); cmT = 0;
}
function raceBegin() {
  let n = NC; txOff(1, NTX); gridSet(NC, NC); if (chM == 2) { carReset(vK, NLINE - 60, 0); pPrev = NLINE - 60; }
  state = 2; stT = 0; inS = 0; inT = 0; inB = 1; cmY = vYaw; histOk = 0; hitV = 0; laps = 3; if (chM == 2) laps = 99; if (chM == 2) state = 3;
  cmF = 62; tcT = 1;
}

// ---- the eye
function camera(adt) {
  let d = 0, a = 0, h = 0, t = 0, x = 0, y = 0, z = 0, sy = 0, cy = 0, p = 0, r = 0, b = 0, k = 0, g = 0;
  eyIn = 0; if (camMode == 2 && state > 1) eyIn = 0.75;
  sy = sind(vYaw); cy = cosd(vYaw);
  if (state == 1 || state == 0) {
    // round the car on the grid
    cmT += adt; a = cmT * 9 + 205; d = 6.6 + 0.8 * sind(cmT * 13); h = 0.95 + 0.55 * sind(cmT * 11 + 200); x = CPX[1] + sind(a + vYaw) * d; z = CPZ[1] + cosd(a + vYaw) * d; cX = x; cZ = z; g = groundAt(x, z); cY = CPY[1] + h; if (cY < g + 0.35) cY = g + 0.35;
    // (the car stands right of the middle: the menu is on the left)
    t = a + vYaw + 180 + 14; look(t, atand((CPY[1] + 0.5 - cY) / d), 0, 58);
  } else {
    d = Math.sqrt(vU * vU + vV * vV); t = 60 + d * 0.16; cmF += (t - cmF) * adt * 3;
    if (camMode == 1) {
      // behind it, looking where it goes; it swings out in a turn
      a = vYaw; if (d > 4 && vU > 0) a = vYaw + atand(vV / vU) * 0.55; k = a - cmY; k = k - 360 * Math.floor((k + 180) / 360); cmY += k * (1 - 1 / (1 + adt * 7)); a = cmY; if (key(86)) a = vYaw + 180;
      k = 4.95 + d * 0.006 + vAx * 0.03; cX = vX - sind(a) * k; cZ = vZ - cosd(a) * k; g = groundAt(cX, cZ); cY = vH + 1.52; if (cY < g + 0.8) cY = g + 0.8;
      // (the road's own slope tilts the look)
      p = (vH + 0.86 - cY) / k; look(a, atand(p), 0, cmF);
    } else {
      // in the car: its own axes. x to the left, y up, z ahead
      b = 1; k = CRO[1]; x = EYX[vK]; y = EYY[vK]; z = EYZ[vK]; if (camMode == 3) { x = 0; y = HDY[vK]; z = HDZ[vK]; }
      // (looking back: from the car's tail)
      if (key(86)) { x = 0; y = 1.1; z = CWH[vK * 10 - 2] - 1.15; eyIn = 0; }
      cX = CPX[1] + CRO[1] * x + CRO[4] * y + CRO[7] * z; cY = CPY[1] + CRO[2] * x + CRO[5] * y + CRO[8] * z; cZ = CPZ[1] + CRO[3] * x + CRO[6] * y + CRO[9] * z;
      a = vYaw; p = asind(CRO[8]) - 2.5; if (camMode == 3) p += 1; if (key(86)) { a += 180; p = 0 - p - 3; } else a += clampS(vR * 0.6) * 5; look(a, p, asind(CRO[2]) * 0.8, cmF + 4);
    }
    if (camMode == 4) {
      // cameras beside the circuit: every 220 m one, eight metres outside the edge; it follows the car
      k = Math.floor((rdK + 40) / 110) * 110; k = mod(k, NLINE); b = k * TKN; a = 1; if (mod(k / 110, 2) == 1) a = -1; if (a > 0) d = LER[k + 1] + 5; else d = 0 - LEL[k + 1] - 5;
      x = $GPU_K[b + 1] - $GPU_K[b + 4] * d; z = $GPU_K[b + 2] + $GPU_K[b + 3] * d; if (cmD != k) { cmD = k; histOk = 0; } cX = x; cZ = z; cY = groundAt(x, z); g = $GPU_K[b + 5] + 5; if (cY + 3.6 > g) g = cY + 3.6; cY = g; x = vX - cX; z = vZ - cZ; t = Math.sqrt(x * x + z * z); a = atand(x / (z + 0.00001)); if (z < 0) a += 180; k = atand(6 / t) * 2; if (k > 60) k = 60; if (k < 9) k = 9;
      look(a, atand((vH + 0.5 - cY) / t), 0, k);
    }
  }
}
// where the driver's eyes are (x to the left, y up, z ahead of the middle of the axles); the place on the bonnet
let EYX = [0.36, 0.36, 0.35, -0.37, 0.36], EYY = [0.95, 1.05, 1.08, 1.12, 1.0], EYZ = [0.1, -0.12, -0.2, -0.2, 0.12], HDY = [1.02, 1.04, 1.05, 1.08, 0.94], HDZ = [0.72, 0.62, 0.75, 0.75, 1.25];

// ---- what is written
function titleText() {
  let i = 1, c = '#cfd8e6', y = 40, n = '~';
  tx(1, '광선 서킷', -226, 112, 25, -1, '#ffffff'); tx(2, MPI[mapN], -225, 93, 8, -1, '#b8c4d8');
  tx(3, CNM[chK], -226, 62, 13, -1, '#ffd24a'); tx(4, CIN[chK], -225, 48, 6.5, -1, '#d6deea');
  while (i <= 7) {
    c = '#aab6c8'; if (i == chR) c = '#ffffff'; y = 33 - i * 13; n = '~';
    if (i == 1) n = str('서킷    ◀ ', MPT2[mapN], ' ▶');
    if (i == 2) n = str('차        ◀ ', chK, ' / 5 ▶');
    if (i == 3) n = str('색        ◀ ', PTN[chP], ' ▶');
    if (i == 4) n = str('하늘    ◀ ', SKM[chS], ' ▶');
    if (i == 5) { if (chM == 1) n = '경기    ◀ 6대 레이스 · 3바퀴 ▶'; else n = '경기    ◀ 혼자 기록 재기 ▶'; }
    if (i == 6) { if (qA == 1) n = '화질    ◀ 자동 ▶'; else n = str('화질    ◀ 광선 ', QW[qA * 2 - 2], ' × ', QW[qA * 2 - 2] * 9 / 16, ' ▶'); }
    if (i == 7) n = '출발  (Enter)';
    if (i == chR) n = str('▸ ', n);
    tx(4 + i, n, -225, y, 8.5, -1, c); i++;
  }
  tx(12, '↑↓ 고르기 · ←→ 바꾸기 · Enter 출발 · H 조작법', -225, -124, 7, -1, '#cfd8e6');
  n = '~'; if (gpS < 2) { n = '그래픽 카드용 프로그램을 만드는 중입니다 (처음 한 번, 40초쯤)'; } if (gpS == 3) n = '그래픽 카드로 그릴 수 없어 작은 그림으로 돕니다 (가속기 막대에서 JS 연산 · WebGL을 확인하세요)'; if ($GPU_LISTS == 0) n = '엔트리 가속기 1.13 이상이 필요합니다'; tx(14, n, 0, -108, 7.5, 0, '#ffd24a');
}
function helpText() {
  tx(16, '조작법', 0, 74, 14, 0, '#ffffff'); tx(17, 'W 또는 ↑ 가속 · S 또는 ↓ 브레이크, 멈춘 뒤 후진 · A D 또는 ← → 핸들', 0, 50, 7.5, 0, '#e6ecf5'); tx(18, 'Space 핸드브레이크 · Q E 기어 내리고 올리기 · G 자동 / 수동 기어', 0, 35, 7.5, 0, '#e6ecf5');
  tx(19, 'C 카메라 (뒤 · 안 · 앞유리 · 중계) · V 뒤 보기 · R 길로 돌아가기', 0, 20, 7.5, 0, '#e6ecf5'); tx(20, 'T 운전 보조 (미끄럼 방지) · M 소리 · P 멈춤 · X 자동 운전', 0, 5, 7.5, 0, '#e6ecf5'); tx(21, 'H 닫기', 0, -16, 7.5, 0, '#ffd24a');
}
let hdT = 0, msT = 0;
function say(atext, asec) { tx(13, atext, 0, 52, 12, 0, '#ffffff'); msT = asec * 1; }
function raceText(adt) {
  let i = 1, c = 0, n = 0, t = 0, best = 0, s = '~', a = 0;
  hdT -= adt; if (msT > 0) { msT -= adt; if (msT <= 0) tx(13, '~', 0, 52, 12, 0, '#ffffff'); }
  s = str(eG); if (eG == 0) s = 'R'; if (eS > 0 && sSH[vK] > 0.1) s = '-'; tx(1, s, 197, -92, 19, 0, '#ffffff'); tx(2, Math.floor(Math.abs(vU) * 3.6 + 0.5), 197, -112, 11, 0, '#ffffff'); 
  if (hdT <= 0) {
    hdT = 0.1; tx(3, 'km/h', 197, -122, 5, 0, '#b8c4d8');
    t = raT - pT0; if (pLap < 0) t = 0; tx(4, timeText(t), 0, 122, 12, 0, '#ffffff');
    s = '~'; if (pLast > 0) s = str('지난 바퀴 ', timeText(pLast)); if (pBest > 0 && pLast > 0) s = str(s, '   최고 ', timeText(pBest)); tx(5, s, 0, 109, 7, 0, '#ffd24a');
    if (chM == 1) { a = pLap + 1; if (a < 1) a = 1; if (a > laps) a = laps; tx(6, str(pPos, ' / ', NC), -228, 120, 15, -1, '#ffffff'); tx(7, str(a, ' / ', laps, ' 바퀴'), -227, 105, 8, -1, '#cfd8e6'); 
      // who is where
      i = 1; while (i <= NC) { n = 0; c = 1; best = -1; a = 1; while (c <= NC) { n = 1; t = 1; while (t <= NC) { if (PRG[t] > PRG[c]) n++; t++; } if (n == i) best = c; c++; } if (best > 0) { s = str(i, '  ', CSH[CKN[best]]); if (best == 1) { s = str(s, '  ◀'); tx(13 + i, s, -227, 98 - i * 9.5, 6.5, -1, '#ffd24a'); } else { a = PRG[best] - PRG[1]; s = str(s, '  ', Math.floor(Math.abs(a) + 0.5), ' m'); tx(13 + i, s, -227, 98 - i * 9.5, 6.5, -1, '#dfe6f0'); } } i++; }
    }
    s = '~'; if (aidOn == 0) s = '보조 꺼짐  '; if (autoG == 0) { if (aidOn == 1) s = '수동 기어'; else s = '보조 꺼짐 · 수동 기어'; } tx(8, s, 160, -128, 6, 1, '#cfd8e6');
    s = '~'; if (wrongT > 1) s = '반대 방향입니다'; if (bad == 1 && offT > 0) s = '트랙 이탈 – 이번 바퀴는 기록에서 빠집니다'; tx(9, s, 0, 82, 9, 0, '#ff6a50');
  }
}
// darker behind what is written: a bright sky leaves nothing to read
function raceBack() {
  if (chM == 1) rect(sW * 0.012, sH * 0.02, sW * 0.135, sH * 0.355, 0.42, 10, 14, 22);
  rect(sW * 0.425, sH * 0.008, sW * 0.15, sH * 0.075, 0.42, 10, 14, 22);
}
function raceDraw() {
  let r = 0, x = 0, y = 0, w = 0;
  dialMake(); mapMake(); x = Math.floor(sW * 0.9104); y = Math.floor(sH * 0.862); dial(x, y, eN, sRD[vK], Math.ceil(sRD[vK] / 1000 + 0.3) * 1000);
  mapDraw(Math.floor(sH * 0.17 + 14), Math.floor(sH * 0.835));
  // throttle and brake beside the dial
  r = DLR; w = Math.floor(r * 0.07); x = x - r - w * 4; rect(x, y - r * 0.6, w, r * 1.2, 0.5, 10, 14, 20); rect(x, y + r * 0.6 - r * 1.2 * inT, w, r * 1.2 * inT, 0.9, 80, 220, 120); x = x - w * 2; rect(x, y - r * 0.6, w, r * 1.2, 0.5, 10, 14, 20); rect(x, y + r * 0.6 - r * 1.2 * inB, w, r * 1.2 * inB, 0.9, 240, 70, 50);
}

// ---- keys that count once
let KQ = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], kDn = 0;
function M_ONCE(o, code, slot) { kDn = 0; if (key(code)) kDn = 1; o = 0; if (kDn == 1 && KQ[slot] == 0) o = 1; KQ[slot] = kDn; }
function titleKeys() {
  let a = 0, d = 0, e = 0;
  M_ONCE(a, 38, 1); if (a == 1) { chR = chR - 1; if (chR < 1) chR = 7; }
  M_ONCE(a, 40, 2); if (a == 1) { chR++; if (chR > 7) chR = 1; }
  M_ONCE(a, 37, 3); if (a == 1) d = -1;
  M_ONCE(a, 39, 4); if (a == 1) d = 1;
  if (d != 0) {
    if (chR == 1) mapGo(mod(mapN - 1 + d + NMAP, NMAP) + 1);
    if (chR == 2) { chK = mod(chK - 1 + d + 5, 5) + 1; e = cmT; titleBegin(); cmT = e; }
    if (chR == 3) { chP = mod(chP - 1 + d + NPAINT, NPAINT) + 1; e = cmT; titleBegin(); cmT = e; }
    if (chR == 4) { chS = mod(chS - 1 + d + 4, 4) + 1; skySet(chS); histOk = 0; }
    if (chR == 5) { chM = 3 - chM; e = cmT; titleBegin(); cmT = e; }
    if (chR == 6) { qA = mod(qA - 1 + d + 5, 5) + 1; qCap = 9; if (qA > 1) qR = qA * 2 - 2; }
  }
  M_ONCE(a, 13, 5); if (a == 1) { raceBegin(); }
}
function driveKeys(adt) {
  let a = 0, st = 0, g = 0, t = 0, b = 0;
  if (key(87)) t = 1; if (key(38)) t = 1; if (key(83)) b = 1; if (key(40)) b = 1; if (key(65)) st += 1; if (key(37)) st += 1; if (key(68)) st -= 1; if (key(39)) st -= 1; if (st > 1) st = 1; if (st < -1) st = -1;
  inH = 0; if (key(32)) inH = 1;
  // back: the brake held once it stands
  if (eG == 0) { g = t; t = b; b = g; if (g == 1 && vU > -0.6) { eG = 1; eS = 0.1; } }
  else if (b == 1 && vU < 0.6 && t == 0 && autoG == 1) { eG = 0; eS = 0.15; b = 0; }
  g = adt * 5; if (inT < t) { inT += g; if (inT > t) inT = t; } else { inT -= g * 2; if (inT < t) inT = t; }
  g = adt * 4.5; if (inB < b) { inB += g; if (inB > b) inB = b; } else { inB -= g * 2.4; if (inB < b) inB = b; }
  steer(st, adt);
  M_ONCE(a, 81, 6); if (a == 1) { autoG = 0; shift(-1); } M_ONCE(a, 69, 7); if (a == 1) { autoG = 0; shift(1); }
}
function otherKeys() {
  let a = 0;
  M_ONCE(a, 71, 8); if (a == 1) { autoG = 1 - autoG; if (autoG == 1) say('자동 기어', 1.2); else say('수동 기어 (Q E)', 1.2); }
  M_ONCE(a, 67, 9); if (a == 1) { camMode = mod(camMode, 4) + 1; histOk = 0; }
  M_ONCE(a, 84, 10); if (a == 1) { aidOn = 1 - aidOn; if (aidOn == 1) say('운전 보조 켬', 1.2); else say('운전 보조 끔', 1.2); }
  M_ONCE(a, 82, 11); if (a == 1) { a = pPrev; carReset(vK, rdK - 2, LGR[mod(rdK + NLINE - 2, NLINE) + 1]); bad = 1; histOk = 0; cmY = vYaw; }
  M_ONCE(a, 88, 12); if (a == 1) { tsAuto = 1 - tsAuto; if (tsAuto == 1) say('자동 운전', 1.2); else say('직접 운전', 1.2); }
}

on('start', 'main', function () {
  let i = 0, now = 0, last = 0, dt = 0, a = 0, k = 0;
  timerStart(); txInit();
  i = 1; while (i <= NTX) { main$me = i; cloneSelf(); i++; } main$me = 0; hide();
  for (;;) {
    now = timer(); dt = now - last; last = now; if (dt > 0.1) dt = 0.1; if (dt < 0.001) dt = 0.001;
    if (state == 0) {
      if ($ACCEL != 1) { tx(1, '광선 서킷', 0, 30, 24, 0, '#ffffff'); tx(2, '이 작품은 크롬 확장 프로그램 “엔트리 가속기”(1.13 이상)에서만 움직입니다.', 0, -4, 8, 0, '#ffd24a'); tx(3, '화소마다 광선을 쏘아 그리는 게임이라 엔트리만으로는 너무 느립니다.', 0, -20, 7.5, 0, '#cfd8e6'); }
      else { loadSome(); tx(1, '광선 서킷', 0, 24, 26, 0, '#ffffff'); tx(2, str(MPT2[mapN], ' 서킷을 짓는 중 ', Math.floor(ldPc), '%'), 0, -10, 9, 0, '#cfd8e6'); if (state == 1) titleBegin(); }
    } else if (tsN > 0) {
      // ---- the tests' own way: nothing but what they ask for
      if (tsN == 1) { carsClear(); tsN = 2; }
      if (tsQ > 0) { lineFor(tsQ); if (NC == 0) carNew(tsQ, -1, 0, 0); CKN[1] = tsQ; carReset(tsQ, NLINE - 12, 2); hitV = 0; tsQ = 0; }
      if (tsL > 0) { i = 0; while (i < tsL) { autoDrive(1 / 60, tsV); carFrame(1 / 60); raceT += 1 / 60; i++; } }
      if (tsC > 0) { if (tsC > NC) carNew(tsK, -1, 0, 0); CPX[tsC] = tsX; CPZ[tsC] = tsZ; CPY[tsC] = groundAt(tsX, tsZ); carTurn(tsC, tsA, gsX, gsZ); carsPlace(); tsC = 0; }
      if (tsS > 0) { skySet(tsS); tsS = 0; }
      if (tsW > 0) { mapGo(tsW); tsW = 0; }
      // (a race from the grid's place tsB; tsR steps of it, driven by the work's own driver)
      if (tsB > 0) { carsMake(); gridSet(tsB, NC); tsB = 0; }
      if (tsR > 0) { i = 0; while (i < tsR) { autoDrive(1 / 60, tsV); carFrame(1 / 60); raT += 1 / 60; lapStep(1 / 60); aiStep(1 / 60, 1); i++; } carShow(0.01); }
      // (the game's own eye)
      if (tsG == 3) { state = 3; camMode = tsM; carShow(0.01); carsPlace(); cmY = vYaw; cmF = 62; camera(0.001); picture(); pictureShow(); state = 1; tsG = 0; }
      if (tsG > 0) { look(tsY, tsP, 0, tsF); if (tsG == 2) { histOk = 0; eyeKeep(); } carsPlace(); picture(); pictureShow(); tsG = 0; }
    } else {
      M_ONCE(a, 72, 13); if (a == 1) { helpOn = 1 - helpOn; if (helpOn == 1) { txOff(1, NTX); helpText(); } else txOff(16, 21); }
      M_ONCE(a, 77, 14); if (a == 1) { sdOn = 1 - sdOn; if (sdOn == 0) stopSounds(); }
      if (state == 1) {
        if (helpOn == 0) titleKeys();
        if (state == 1) { stT += dt; if (helpOn == 0) titleText(); }
      } else {
        M_ONCE(a, 80, 15); if (a == 1) { if (state == 5) { state = 3; txOff(1, NTX); } else if (state == 3) { state = 5; stopSounds(); tx(13, '멈춤', 0, 40, 18, 0, '#ffffff'); tx(10, 'P 계속 · Enter 처음으로', 0, 16, 8.5, 0, '#cfd8e6'); } }
        if (state == 5 || state == 4) { M_ONCE(a, 13, 5); if (a == 1) { stopSounds(); titleBegin(); } }
        if (state > 1 && state != 5) otherKeys();
        if (state == 2) {
          // the lights
          stT += dt; driveKeys(dt); k = inT; inT = 0; inB = 1; eN = 900 + 3800 * k; if (stT < 3.6) { i = Math.ceil(3.6 - stT); if (i > 3) i = 3; if (tx13 != i) { tx13 = i; tx(13, i, 0, 40, 34, 0, '#ff5a40'); sound('beep1'); } } else { state = 3; tx13 = 0; say('출발!', 1.3); sound('beep2'); inB = 0; }
          carFrameHold(dt); aiStep(dt, 0);
        } else if (state == 3 || state == 4) {
          if (tsAuto == 1 || state == 4) { autoDrive(dt, 0.93); inH = 0; } else driveKeys(dt);
          carFrame(dt); raT += dt; lapStep(dt); if (NC > 1) aiStep(dt, 1);
          if (state == 3 && pLap >= laps) { state = 4; stT = 0; camMode = 4; histOk = 0; txOff(1, NTX); tx(13, str(pPos, '위로 들어왔습니다'), 0, 44, 20, 0, '#ffd24a'); msT = 100000; tx(10, str('최고 바퀴 ', timeText(pBest), '  ·  모두 ', timeText(raT)), 0, 18, 9, 0, '#ffffff'); tx(11, 'Enter 처음으로', 0, 0, 8, 0, '#cfd8e6'); }
        }
      }
      if (state > 0) {
        sizes(dt);
        if (state != 5) { if (state > 1) carShow(dt); carsPlace(); }
        camera(dt); picture();
        if (state == 1 && helpOn == 0) rect(0, sH * 0.0, sW * 0.4, sH, 0.52, 10, 14, 22); if (helpOn == 1) rect(sW * 0.1, sH * 0.16, sW * 0.8, sH * 0.46, 0.7, 10, 14, 22);
        if (state == 4) rect(sW * 0.24, sH * 0.27, sW * 0.52, sH * 0.27, 0.5, 10, 14, 22);
        if (state == 5) { raceBack(); raceDraw(); if (helpOn == 0) rect(sW * 0.36, sH * 0.27, sW * 0.28, sH * 0.22, 0.55, 10, 14, 22); }
        if (state == 3 || state == 2) { if (helpOn == 0) { raceText(dt); raceBack(); } raceDraw(); }
        pictureShow();
        if (state > 1 && state != 5 && sdOn == 1) sndStep(dt);
      }
    }
  }
});
let tx13 = 0;
// on its place until the lights are off: the springs only
function carFrameHold(adt) { let x = vX, z = vZ, y = vYaw, e = eN; carFrame(adt); vX = x; vZ = z; vYaw = y; vU = 0; vV = 0; vR = 0; eN = e; }
