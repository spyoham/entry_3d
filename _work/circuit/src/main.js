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
// the eye: 1 behind the car, 2 inside, 3 on the bonnet, 4 beside the circuit (in the air: src/fly.js)
// (eyIn: how much of the glass's tint is left out for somebody who sits behind it)
// (cmO: how high the car is over the smooth ground, cmA: how it is speeded up, cmP, cmR: nose up, left side up; all of them as a head on a neck would have them)
let cmO = 0, cmA = 0, cmP = 0, cmR = 0, cmS = 0, dtS = 0.0167, dtR = 0;
let eyIn = 0, camMode = 1, cmY = 0, cmH = 0, cmF = 62, cmX = 0, cmZ = 0, cmD = 0, cmT = 0, shk = 0;
// (for the tests: see test/views.mjs, test/lap.mjs)
let tsQ = 0, tsL = 0, tsV = 1, raceT = 0, tsG = 0, tsC = 0, tsK = 1, tsX = 0, tsZ = 0, tsA = 0, tsS = 0, tsY = 0, tsP = 0, tsF = 60, tsN = 0, tsW = 0, tsAuto = 0, tsM = 0, tsB = 0, tsR = 0;
const NPAINT = 8;
let PTN = ['순정', '빨강', '파랑', '흰색', '은색', '검정', '노랑', '초록'], PTC = [-1, 0, 0, 0.5, 0.006, 0.005, 0.01, 0.035, 0.21, 0.72, 0.72, 0.7, 0.34, 0.35, 0.37, 0.008, 0.008, 0.009, 0.75, 0.4, 0.01, 0.01, 0.14, 0.05];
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
  // (the shapes of the cars)
  if (ldSt == 3) { ldPc = 99; slWork(40); if (slotsOk == 1) { state = 1; stT = 0; } }
  while (i < ldN && ldDone == 0 && ldSt < 3) { loadStep(); i++; }
  t = timer(); d = t - ldT; ldT = t;
  if (d < 0.05) ldN = Math.ceil(ldN * 1.4); if (d > 0.1) ldN = Math.ceil(ldN / 2);
  ldPc = (ldJ - JBS[ldP]) / (JBS[ldP + 1] - JBS[ldP]) * 100; if (ld1 == 1) { if (ldSt == 1) ldPc = ldPc * 0.6; else ldPc = 60 + ldPc * 0.4; }
  if (ldSt == 3) ldPc = 99;
  else if (ldDone == 1 && ldSt == 1) {
    IB3 = IMB[IASP]; IBT = IMB[TREEIMG];
    i = 0; while (i < NMAT) { t = MT[i * 12 + 9]; if (t > 0) { MT[i * 12 + 10] = IMB[t]; MT[i * 12 + 11] = IMS[t * 2 - 1]; MT[i * 12 + 12] = IMS[t * 2]; } i++; }
    ldSt = 2; ldBegin(mapN + 1);
  } else if (ldDone == 1) {
    IB1 = IMB[IALB]; IB2 = IMB[IFAR]; $GPU_SEND += 1; skySet(chS); lineMake(); roomFor(1440000); titleBegin(); state = 0; ldSt = 3; ld1 = 0; slotsOk = 0;
  }
}
// another circuit: what the last one had goes, its own text is read (some seconds)
function mapGo(an) { mapN = an * 1; txOff(1, NTX); ldSt = 2; ldN = 4; ldBegin(mapN + 1); state = 0; ldPc = 0; histOk = 0; }
// the cars that are there: the chosen one, in a race with five others
function carsMake() {
  let i = 0, k = chK, p = chP * 3 - 3;
  carsClear(); i = 1; while (i <= 6) { if (SLD[i] == 1) SLD[i] = 2; i++; } vK = chK; lineFor(chK); lineShow(chK); PS = []; PW = []; PCR = []; PCM = [];
  carNew(chK, PTC[p + 1], PTC[p + 2], PTC[p + 3]);
  if (chM != 2) { i = 1; while (i < chN) { k = mod(k, NCAR) + 1; p = mod(chP + i * 3, NPAINT) * 3; if (i < 5) p = 0; carNew(k, PTC[p + 1], PTC[p + 2], PTC[p + 3]); i++; } }
}
function titleBegin() {
  carsMake(); gridSet(NC, NC); inT = 0; inB = 0; inS = 14; PS[26] = 14; camMode = 1; flOn = 0; carsShow(0.01); carsPlace(); carsPlace(); state = 1; stT = 0; histOk = 0; txOff(1, NTX); cmT = 0;
}
function raceBegin() {
  let n = NC; txOff(1, NTX); gridSet(NC, NC); if (chM == 2) { carReset(1, NLINE - 60, 0); aiP[1] = NLINE - 60; aiI[1] = NLINE - 60; phOut(); }
  state = 2; stT = 0; inS = 0; inT = 0; inB = 1; cmY = vYaw; histOk = 0; hitV = 0; laps = 3; if (chM > 1) laps = 99; if (chM == 2) state = 3;
  cmF = 62; cmO = 0; cmP = vTh; cmR = vPh; cmS = 0; cmA = 0; tsAuto = 0;
  // (to look on: from the air, behind the grid to begin with)
  if (chM == 3) { tsAuto = 1; flyGo(1); flC = 1; flO = 1; flA = vYaw; flB = vYaw; flP = -20; flD = 26; }
}

// ---- the eye
function camera(adt) {
  let d = 0, a = 0, h = 0, t = 0, x = 0, y = 0, z = 0, sy = 0, cy = 0, p = 0, r = 0, b = 0, k = 0, g = 0;
  eyIn = 0; if (camMode == 2 && state > 1 && flOn == 0) eyIn = 0.75;
  sy = sind(vYaw); cy = cosd(vYaw);
  if (flOn == 1) fly(adt);
  else if (state == 1 || state == 0) {
    // round the car on the grid
    cmT += adt; a = cmT * 9 + 205; d = 6.6 + 0.8 * sind(cmT * 13); h = 0.95 + 0.55 * sind(cmT * 11 + 200); x = CPX[1] + sind(a + vYaw) * d; z = CPZ[1] + cosd(a + vYaw) * d; cX = x; cZ = z; g = gUp(x, z); cY = CPY[1] + h; if (cY < g + 0.35) cY = g + 0.35;
    // (the car stands right of the middle: the menu is on the left)
    t = a + vYaw + 180 + 14; look(t, atand((CPY[1] + 0.5 - cY) / d), 0, 58);
  } else {
    d = Math.sqrt(vU * vU + vV * vV); t = 60 + d * 0.16; cmF += (t - cmF) * adt * 3;
    k = 1 - 1 / (1 + adt * 5); h = gUp(vX, vZ); cmO += (vH - h - cmO) * k; cmA += (vAx - cmA) * k; k = 1 - 1 / (1 + adt * 14); cmP += (vTh - cmP) * k; cmR += (vPh - cmR) * k; h += cmO;
    if (camMode == 1) {
      // behind it, looking where it goes; it swings out in a turn
      a = vYaw; if (d > 4 && vU > 0) a = vYaw + clampS(vV / vU) * 32; k = a - cmY; k = k - 360 * Math.floor((k + 180) / 360); cmS += (k * 7 - cmS) * (1 - 1 / (1 + adt * 16)); cmY += cmS * adt; a = cmY; if (key(86)) a = vYaw + 180;
      // (as far behind and as high as it takes to see the road over its roof; higher while another car is where the eye is)
      k = 6.7 + d * 0.008; if (cmA > 0) k += cmA * 0.03; cX = vX - sind(a) * k; cZ = vZ - cosd(a) * k; g = 0; b = 2; while (b <= NC) { x = CPX[b] - cX; z = CPZ[b] - cZ; t = 1 - Math.sqrt(x * x + z * z) / 7; if (t > g) g = t; b++; }
      cmL += (g * 1.7 - cmL) * (1 - 1 / (1 + adt * 4)); g = gUp(cX, cZ); cY = h + 2.3 + cmL; if (cY < g + 1.3) cY = g + 1.3;
      // (the road's own slope tilts the look)
      p = (h + 1.1 - cY) / k; look(a, atand(p), 0, cmF);
    } else {
      // in the car: its own axes. x to the left, y up, z ahead
      x = EYX[vK]; y = EYY[vK]; z = EYZ[vK]; if (camMode == 3) { x = 0; y = HDY[vK]; z = HDZ[vK]; }
      // (looking back: from the car's tail)
      if (key(86)) { x = 0; y = 1.1; z = CWH[vK * 10 - 2] - 1.15; eyIn = 0; }
      cX = CPX[1] + CRO[1] * x + CRO[4] * y + CRO[7] * z; cY = CPY[1] + CRO[2] * x + CRO[5] * y + CRO[8] * z; cZ = CPZ[1] + CRO[3] * x + CRO[6] * y + CRO[9] * z;
      a = vYaw; p = asind(cmP) - 2.5; if (camMode == 3) p += 1; if (key(86)) { a += 180; p = 0 - p - 3; } else a += clampS(vR * 0.6) * 5; look(a, p, asind(cmR) * 0.8, cmF + 4);
    }
    if (camMode == 4) {
      // cameras beside the circuit: every 220 m one, eight metres outside the edge; it follows the car
      k = Math.floor((rdK + 40) / 110) * 110; k = mod(k, NLINE); b = k * TKN; a = 1; if (mod(k / 110, 2) == 1) a = -1; if (a > 0) d = LER[k + 1] + 5; else d = 0 - LEL[k + 1] - 5;
      x = $GPU_K[b + 1] - $GPU_K[b + 4] * d; z = $GPU_K[b + 2] + $GPU_K[b + 3] * d; if (cmD != k) { cmD = k; histOk = 0; } cX = x; cZ = z; cY = gUp(x, z); g = $GPU_K[b + 5] + 5; if (cY + 3.6 > g) g = cY + 3.6; cY = g; x = vX - cX; z = vZ - cZ; t = Math.sqrt(x * x + z * z); a = atand(x / (z + 0.00001)); if (z < 0) a += 180; k = atand(6 / t) * 2; if (k > 60) k = 60; if (k < 9) k = 9;
      look(a, atand((h + 0.5 - cY) / t), 0, k);
    }
  }
}

// ---- what is written
let DMN = ['실제처럼', '모습만', '끔'], LVN = ['쉬움', '보통', '어려움', '프로'];
// (the line on the road: whether the player wants it, whether it is drawn now; how far along the circuit the car is and how fast)
let liM = 1, liOn = 0, liS = 0, liV = 0, cmL = 0;
function titleText() {
  let i = 1, c = '#cfd8e6', y = 40, n = '~', a = 0;
  tx(1, '광선 서킷', -226, 112, 25, -1, '#ffffff'); tx(2, MPI[mapN], -225, 92, 7, -1, '#b8c4d8');
  tx(3, CNM[chK], -226, 62, 13, -1, '#ffffff'); tx(4, str(CYR[chK], ' · ', CIN[chK]), -225, 48, 6.5, -1, '#d6deea');
  while (i <= 10) {
    c = '#b4bfce'; if (i == chR) c = '#ffffff'; y = 30 - i * 11.3; n = '~';
    if (i == 1) n = str('서킷    ◀ ', MPT2[mapN], ' ▶');
    if (i == 2) n = str('차        ◀ ', chK, ' / ', NCAR, ' ▶');
    if (i == 3) n = str('색        ◀ ', PTN[chP], ' ▶');
    if (i == 4) n = str('하늘    ◀ ', SKM[chS], ' ▶');
    if (i == 5) { n = '경기    ◀ 6대 레이스 · 3바퀴 ▶'; if (chM == 2) n = '경기    ◀ 혼자 기록 재기 ▶'; if (chM == 3) n = '경기    ◀ 관전 · 날아다니며 보기 ▶'; }
    if (i == 6) n = str('난이도 ◀ ', LVN[lvN], ' ▶');
    if (i == 7) n = str('파손    ◀ ', DMN[dmM], ' ▶');
    if (i == 8) { if (liM == 1) n = '라인    ◀ 보기 ▶'; else n = '라인    ◀ 끔 ▶'; }
    if (i == 9) { if (qA == 1) n = '화질    ◀ 자동 ▶'; else n = str('화질    ◀ 광선 ', QW[qA * 2 - 2], ' × ', QW[qA * 2 - 2] * 9 / 16, ' ▶'); }
    if (i == 10) n = '출발  (Enter)';
    a = 4 + i; if (i > 8) a = 19 + i; tx(a, n, -225, y, 8.2, -1, c); i++;
  }
  tx(13, '↑↓ 고르기 · ←→ 바꾸기 · Enter 출발 · H 조작법', -225, -124, 6.5, -1, '#cfd8e6');
  i = 0; while (i < 4) { n = '최고 출력'; if (i == 1) n = '무게'; if (i == 2) n = '최고 속도'; if (i == 3) n = '0 → 100 km/h'; y = 0 - 60 - i * 18.5; tx(20 + i, n, 106, y, 6.5, -1, '#cfd8e6'); n = str(CHP[chK], ' 마력'); if (i == 1) n = str(CKG[chK], ' kg'); if (i == 2) n = str(CTS[chK], ' km/h'); if (i == 3) n = str(CZH[chK], ' 초'); tx(24 + i, n, 228, y, 7.5, 1, '#ffffff'); i++; }
  n = '~'; if (gpS < 2) { n = '그래픽 카드용 프로그램을 만드는 중입니다 (처음 한 번, 40초쯤)'; } if (gpS == 3) n = '그래픽 카드로 그릴 수 없어 작은 그림으로 돕니다 (가속기 막대에서 JS 연산 · WebGL을 확인하세요)'; if ($GPU_LISTS == 0) n = '엔트리 가속기 1.13 이상이 필요합니다'; tx(14, n, 0, -104, 7.5, 0, '#ffd24a');
}
function helpText() {
  tx(16, '조작법', 0, 90, 14, 0, '#ffffff'); tx(17, 'W 또는 ↑ 가속 · S 또는 ↓ 브레이크, 멈춘 뒤 후진 · A D 또는 ← → 핸들', 0, 50, 7.5, 0, '#e6ecf5'); tx(18, 'Space 핸드브레이크 · Q E 기어 내리고 올리기 · G 자동 / 수동 기어', 0, 35, 7.5, 0, '#e6ecf5');
  tx(19, 'C 카메라 (뒤 · 안 · 앞유리 · 중계) · V 뒤 보기 · R 고치고 길로 돌아가기', 0, 20, 7.5, 0, '#e6ecf5'); tx(20, 'T 운전 보조 (미끄럼 방지) · L 주행 라인 · X 자동 운전 · M 소리 · P 멈춤', 0, 5, 7.5, 0, '#e6ecf5'); tx(21, 'H 닫기', 0, -60, 7.5, 0, '#ffd24a');
  tx(22, 'F 날아서 보기 (차는 스스로 달림) · W A S D 날기 · Q E 아래로 위로 · Shift 빨리', 0, -20, 7.5, 0, '#e6ecf5'); tx(23, '화살표나 마우스 끌기로 둘러보기 · Z X 당기기 밀기 · C 차 따라가기, 다음 차 · P 멈춘 채로 보기', 0, -35, 7.5, 0, '#e6ecf5');
}
function pauseText() { if (flOn == 1) flT = 10; else { tx(13, '멈춤', 0, 40, 18, 0, '#ffffff'); tx(10, 'P 계속 · Enter 처음으로', 0, 12, 8.5, 0, '#cfd8e6'); } }
let hdT = 0, msT = 0;
function say(atext, asec) { tx(13, atext, 0, 52, 12, 0, '#ffffff'); msT = asec * 1; }
function raceText(adt) {
  let i = 1, c = 0, n = 0, t = 0, best = 0, s = '~', a = 0, r = 1, k = 1;
  hdT -= adt; if (msT > 0) { msT -= adt; if (msT <= 0) tx(13, '~', 0, 52, 12, 0, '#ffffff'); }
  if (flOn == 0) { s = str(eG); if (eG == 0) s = 'R'; if (eS > 0 && sSH[vK] > 0.1) s = '-'; tx(1, s, 192, -83, 19, 0, '#ffffff'); tx(2, Math.floor(Math.abs(vU) * 3.6 + 0.5), 192, -107, 13, 0, '#ffffff'); }
  if (hdT <= 0) {
    hdT = 0.1;
    if (flOn == 1) {
      // from the air: whom it follows, how fast that one is
      k = flC * 1; r = ORD[1]; tx(4, '날아서 보기', 0, 121, 11, 0, '#ffffff'); tx(5, 'C 차 따라가기', 0, 108, 7, 0, '#ffd24a'); if (k > 0) { tx(4, CNM[CKN[k]], 0, 121, 9.5, 0, '#ffffff'); tx(5, str(Math.floor(aiV[k] * 3.6 + 0.5), ' km/h'), 0, 108, 8, 0, '#ffd24a'); }
    } else {
    tx(3, 'km/h', 192, -118.5, 5, 0, '#b8c4d8'); i = 0; c = Math.ceil(sRD[vK] / 1000 + 0.3); while (i <= c) { a = 260 * i / c - 130; tx(28 + i, i, 192 + sind(a) * 22.5, cosd(a) * 22.5 - 87, 5, 0, '#dfe6f0'); i++; }
    t = raT - pT0; if (pLap < 0) t = 0; tx(4, timeText(t), 0, 122, 12, 0, '#ffffff');
    s = '~'; if (pLast > 0) s = str('지난 바퀴 ', timeText(pLast)); if (pBest > 0 && pLast > 0) s = str(s, '   최고 ', timeText(pBest)); tx(5, s, 0, 109, 7, 0, '#ffd24a');
    s = '~'; if (aidOn == 0) s = '보조 꺼짐  '; if (autoG == 0) { if (aidOn == 1) s = '수동 기어'; else s = '보조 꺼짐 · 수동 기어'; } if (PS[33] > 0.25) s = '엔진 손상 (R 고치기)'; tx(8, s, 192, -39, 6, 0, '#ffd24a');
    s = '~'; if (wrongT > 1) s = '반대 방향입니다'; if (bad == 1 && offT > 0) s = '트랙 이탈 – 이번 바퀴는 기록에서 빠집니다'; tx(9, s, 0, 82, 8, 0, '#ff8a70');
    }
    if (chM != 2) { a = pLap + 1; s = str(pPos, ' / ', NC); if (flOn == 1) { a = Math.floor(PRG[r] / NLINE / LSTEP); s = '관전'; } if (a < 1) a = 1; if (a > laps) a = laps; tx(6, s, -229, 120, 15, -1, '#ffffff'); s = str(a, ' / ', laps, ' 바퀴'); if (laps > 9) s = str(a, '바퀴째'); tx(7, s, -150, 104, 7, 1, '#ffffff');
      // who is where
      i = 1; while (i <= NC) { n = 0; c = 1; best = -1; a = 1; while (c <= NC) { n = 1; t = 1; while (t <= NC) { if (PRG[t] > PRG[c]) n++; t++; } if (n == i) best = c; c++; } if (best > 0) { ORD[i] = best * 1; if (best == k) flK = i * 1; s = str(i, '  ', CSH[CKN[best]]); n = '#dfe6f0'; if (best == k) n = '#ffffff'; if (best != 1 || chM == 3) s = str(s, ' ', DRN[mod(CKN[best] - 1, 5) + 1]); if (best != r) s = str(s, '  ', Math.floor(Math.abs(PRG[best] - PRG[r]) + 0.5), ' m'); tx(13 + i, s, -230, 98.5 - i * 10.5, 6.5, -1, n); } i++; }
    }
  }
}
// ---- keys that count once
// KN: 1 while the key of that number is down, KE: 1 for the one picture in which it went down
let KN = [], KE = [], KQ = [];
function keysRead() {
  let i = 1;
  while (KN.length < 17) { KN.push(0); KE.push(0); KQ.push(0); }
  while (i <= 17) { KQ[i] = KN[i]; KN[i] = 0; i++; }
  if (key(38)) KN[1] = 1; if (key(40)) KN[2] = 1; if (key(37)) KN[3] = 1; if (key(39)) KN[4] = 1; if (key(13)) KN[5] = 1; if (key(81)) KN[6] = 1; if (key(69)) KN[7] = 1; if (key(71)) KN[8] = 1; if (key(67)) KN[9] = 1; if (key(84)) KN[10] = 1; if (key(82)) KN[11] = 1; if (key(88)) KN[12] = 1; if (key(72)) KN[13] = 1; if (key(77)) KN[14] = 1; if (key(80)) KN[15] = 1; if (key(76)) KN[16] = 1; if (key(70)) KN[17] = 1;
  i = 1; while (i <= 17) { KE[i] = 0; if (KN[i] > KQ[i]) KE[i] = 1; i++; }
}
function titleKeys() {
  let a = 0, d = 0, e = 0;
  if (KE[1] == 1) { chR = chR - 1; if (chR < 1) chR = 10; }
  if (KE[2] == 1) { chR++; if (chR > 10) chR = 1; }
  if (KE[3] == 1) d = -1;
  if (KE[4] == 1) d = 1;
  if (d != 0) {
    if (chR == 1) mapGo(mod(mapN - 1 + d + NMAP, NMAP) + 1);
    if (chR == 2) { chK = mod(chK - 1 + d + NCAR, NCAR) + 1; e = cmT; titleBegin(); cmT = e; }
    if (chR == 3) { chP = mod(chP - 1 + d + NPAINT, NPAINT) + 1; e = cmT; titleBegin(); cmT = e; }
    if (chR == 4) { chS = mod(chS - 1 + d + 4, 4) + 1; skySet(chS); histOk = 0; }
    if (chR == 5) { chM = mod(chM - 1 + d + 3, 3) + 1; e = cmT; titleBegin(); cmT = e; }
    if (chR == 6) lvN = mod(lvN - 1 + d + 4, 4) + 1;
    if (chR == 7) dmM = mod(dmM - 1 + d + 3, 3) + 1;
    if (chR == 8) liM = 1 - liM;
    if (chR == 9) { qA = mod(qA - 1 + d + 5, 5) + 1; qCap = 9; if (qA > 1) qR = qA * 2 - 2; }
  }
  if (KE[5] == 1) { raceBegin(); }
}
function driveKeys(adt) {
  let a = 0, st = 0, g = 0, t = 0, b = 0;
  if (key(87)) t = 1; if (key(38)) t = 1; if (key(83)) b = 1; if (key(40)) b = 1; if (key(65)) st += 1; if (key(37)) st += 1; if (key(68)) st -= 1; if (key(39)) st -= 1; if (st > 1) st = 1; if (st < -1) st = -1;
  inH = 0; if (key(32)) inH = 1; aiG[1] = aiO[1]; aiU[1] = 0; aiX[1] = 0; aiZ[1] = 0; aiM[1] = 0;
  // back: the brake held once it stands
  if (eG == 0) { g = t; t = b; b = g; if (g == 1 && vU > -0.6) { eG = 1; PS[20] = 1; PS[21] = 0.1; } }
  else if (b == 1 && vU < 0.6 && t == 0 && autoG == 1) { eG = 0; PS[20] = 0; PS[21] = 0.15; b = 0; }
  g = adt * 5; if (inT < t) { inT += g; if (inT > t) inT = t; } else { inT -= g * 2; if (inT < t) inT = t; }
  g = adt * 4.5; if (inB < b) { inB += g; if (inB > b) inB = b; } else { inB -= g * 2.4; if (inB < b) inB = b; }
  steer(st, adt);
  if (KE[6] == 1) { autoG = 0; shift(1, -1); } if (KE[7] == 1) { autoG = 0; shift(1, 1); }
}
function otherKeys() {
  let a = 0;
  if (KE[8] == 1) { autoG = 1 - autoG; if (autoG == 1) say('자동 기어', 1.2); else say('수동 기어 (Q E)', 1.2); }
  if (KE[9] == 1) { camMode = mod(camMode, 4) + 1; histOk = 0; }
  if (KE[10] == 1) { aidOn = 1 - aidOn; if (aidOn == 1) say('운전 보조 켬', 1.2); else say('운전 보조 끔', 1.2); }
  if (KE[11] == 1) { carReset(1, rdK - 2, LGR[mod(rdK + NLINE - 2, NLINE) + 1]); carMend(1); phOut(); bad = 1; histOk = 0; cmY = vYaw; cmS = 0; cmO = 0; }
  if (KE[16] == 1) { liM = 1 - liM; if (liM == 1) say('주행 라인 보기', 1.2); else say('주행 라인 끔', 1.2); }
  if (KE[12] == 1) { tsAuto = 1 - tsAuto; if (tsAuto == 1) say('자동 운전', 1.2); else say('직접 운전', 1.2); }
}

on('start', 'main', function () {
  let i = 0, now = 0, last = 0, dt = 0, a = 0, k = 0;
  timerStart(); txInit();
  // (the one that draws is the first: every later clone lies over the ones before)
  i = NTX + 1; while (i > 0) { main$me = i; cloneSelf(); i = i - 1; } main$me = 0; hide();
  for (;;) {
    keysRead();
    now = timer(); dt = now - last; last = now; if (dt > 0.1) dt = 0.1; if (dt < 0.001) dt = 0.001;
    // (the time a picture stands for, evened: the browser gives the frames a little early or late, and at 200 km/h every thousandth is 6 cm)
    if (dt < 0.05) { dtR += dt; dtS += (dt - dtS) * 0.08; dt = dtS + (dtR - dtS) * 0.12; dtR -= dt; } else { dtR = 0; }
    if (state == 0) {
      if ($ACCEL != 1) { tx(1, '광선 서킷', 0, 30, 24, 0, '#ffffff'); tx(2, '이 작품은 크롬 확장 프로그램 “엔트리 가속기”(1.13 이상)에서만 움직입니다.', 0, -4, 8, 0, '#ffd24a'); tx(3, '화소마다 광선을 쏘아 그리는 게임이라 엔트리만으로는 너무 느립니다.', 0, -20, 7.5, 0, '#cfd8e6'); }
      else { loadSome(); tx(1, '광선 서킷', 0, 24, 26, 0, '#ffffff'); tx(2, str(MPT2[mapN], ' 서킷을 짓는 중 ', Math.floor(ldPc), '%'), 0, -46, 8.5, 0, '#cfd8e6'); }
    } else if (tsN > 0) {
      // ---- the tests' own way: nothing but what they ask for
      if (tsN == 1) { carsClear(); tsN = 2; }
      if (tsQ > 0) { lineFor(tsQ); if (NC == 0) carNew(tsQ, -1, 0, 0); CKN[1] = tsQ; vK = tsQ; PS[31] = tsQ; CSL = []; slotsOk = 0; aiClear(); carReset(1, NLINE - 12, 2); aiI[1] = NLINE - 12; phOut(); lapStep(0.001); hitV = 0; tsQ = 0; }
      if (tsL > 0) { i = 0; while (i < tsL) { if (tsV > 0) autoDrive(1 / 60, tsV); phFrame(1 / 60); lapStep(1 / 60); raceT += 1 / 60; i++; } }
      while (slotsOk == 0) slWork(1000);
      slWork(1000);
      if (tsC > 0) { if (tsC > NC) { carNew(tsK, -1, 0, 0); slotsOk = 0; while (slotsOk == 0) slWork(1000); } CPX[tsC] = tsX; CPZ[tsC] = tsZ; CPY[tsC] = gUp(tsX, tsZ); i = tsC * PSN - PSN; PS[i + 13] = 0 - gsX; PS[i + 14] = 1; PS[i + 15] = 0 - gsZ; PS[i + 16] = sind(tsA); PS[i + 17] = 0; PS[i + 18] = cosd(tsA); k = PS[i + 16] * PS[i + 13] + PS[i + 18] * PS[i + 15]; PS[i + 17] = 0 - k; phEven(i); k = 1; while (k <= 9) { CRO[tsC * 9 - 9 + k] = PS[i + 9 + k]; k++; } carsPlace(); tsC = 0; }
      if (tsS > 0) { skySet(tsS); tsS = 0; }
      if (tsW > 0) { mapGo(tsW); tsW = 0; }
      // (a race from the grid's place tsB; tsR steps of it, driven by the work's own driver)
      if (tsB > 0) { carsMake(); gridSet(tsB, NC); tsB = 0; }
      if (tsR > 0) { i = 0; while (i < tsR) { if (tsV > 0) { if (tsAuto == 1) { pilot(1, 1 / 60, tsV, 200); inS = PS[26]; inT = PS[24]; inB = PS[25]; } else autoDrive(1 / 60, tsV); aiStep(1 / 60, 2, NC); } phFrame(1 / 60); raT += 1 / 60; lapStep(1 / 60); i++; } carsShow(0.01); }
      // (the game's own eye)
      if (tsG == 3) { state = 3; camMode = tsM; carsShow(0.01); carsPlace(); cmY = vYaw; cmF = 62; camera(0.001); picture(); pictureShow(); state = 1; tsG = 0; }
      if (tsG > 0) { look(tsY, tsP, 0, tsF); if (tsG == 2) { histOk = 0; eyeKeep(); } carsPlace(); picture(); pictureShow(); tsG = 0; }
    } else {
      if (KE[13] == 1) { helpOn = 1 - helpOn; if (helpOn == 1) { txOff(1, NTX); helpText(); } else txOff(16, 23); }
      if (KE[14] == 1) { sdOn = 1 - sdOn; if (sdOn == 0) stopSounds(); }
      if (state == 1) {
        if (helpOn == 0) titleKeys();
        if (state == 1) { stT += dt; if (helpOn == 0) titleText(); }
      } else {
        if (KE[15] == 1) { if (state == 5) { state = 3; txOff(1, NTX); } else if (state == 3) { state = 5; stopSounds(); txOff(1, NTX); pauseText(); } }
        if (KE[17] == 1 && helpOn == 0) flyGo(1 - flOn);
        if (state == 5 || state == 4) { if (KE[5] == 1) { stopSounds(); titleBegin(); } }
        if (state > 1 && state != 5 && flOn == 0) otherKeys();
        if (state == 2) {
          // the lights
          stT += dt; if (flOn == 0) driveKeys(dt); k = inT; inT = 0; inB = 1; inT = k; if (stT < 3.6) { i = Math.ceil(3.6 - stT); if (i > 3) i = 3; if (tx13 != i) { tx13 = i; sound('beep1'); } } else { state = 3; tx13 = 0; say('출발!', 1.3); sound('beep2'); inB = 0; }
          phHold = 1; phFrame(dt); phHold = 0;
        } else if (state == 3 || state == 4) {
          if (tsAuto == 1 || state == 4 || flOn == 1) { k = 0.985; if (chM == 3) k = LVP[lvN]; autoDrive(dt, k); inH = 0; } else driveKeys(dt);
          aiStep(dt, 2, NC); phFrame(dt); raT += dt; lapStep(dt);
          if (state == 3 && pLap >= laps) { state = 4; stT = 0; camMode = 4; histOk = 0; flT = 14; txOff(1, NTX); tx(13, str(pPos, '위로 들어왔습니다'), 0, 60, 18, 0, '#ffffff'); msT = 100000; tx(10, str('최고 바퀴 ', timeText(pBest), '  ·  모두 ', timeText(raT)), 0, 18, 9, 0, '#ffffff'); tx(11, 'Enter 처음으로', 0, 0, 8, 0, '#cfd8e6'); }
        }
      }
      if (state > 0) {
        // (the chosen car comes in as fast as it can: until then there is none)
        k = 12; if (state == 1) k = 40; slWork(k); sizes(dt); liS = (aiI[1] - 1 + aiA[1]) * LSTEP; liV = vU * 1; liOn = 0; if (flOn == 0 && (state == 2 || state == 3 || state == 5)) liOn = liM;
        if (state > 1 && state != 5) carsShow(dt); carsPlace();
        camera(dt); if (flOn == 1 && helpOn == 0) flyText(dt); picture();
        if (state == 3 || state == 2) { if (helpOn == 0) raceText(dt); }
        if (state == 3 || state == 4) fxStep(dt);
        pictureShow();
        if (state > 1 && state != 5 && sdOn == 1) sndStep(dt);
        hitV = 0; rubV = 0;
      }
    }
  }
});
let tx13 = 0;
