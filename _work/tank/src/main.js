// ============================================================
// The first test: loading, how large the pictures are, the tests' own hooks (test/*.mjs), the viewer (view.js).
// ============================================================
let $SCROLL_Y = 0, $SCREEN = [], $SCREEN_W = 0, $SCREEN_H = 0, $SCREEN_FRAME = 0, $ACCEL = 0;
// 0 loading, 1 there
let state = 0, picN = 0, histOk = 0, ldN = 1, ldT = 0, ldSt = 0, ldPc = 0;
// the card: 0 not asked for yet, 2 it draws, 3 it cannot; how large the pictures are (rays, by the step in QW), so large that one takes no longer than qLim ms. (After a step down the next try comes after 3 s, 6 s ..: something else may have kept the computer busy)
let gpS = 0, gpN = 0, qR = 4, qT = 0, qCap = 9, qMs = 16, qLim = 27, qWt = 3, QW = [480, 640, 800, 960, 1120, 1280, 1440, 1600];
let TKC = 0, TKG = 0;
// the tests' (test/views.mjs): 1 on; a picture; a tank: number, kind, place, turn, turret, gun, tracks, paint, burnt; the eye
let tsN = 0, tsG = 0, tsC = 0, tsK = 1, tsX = 0, tsZ = 0, tsA = 0, tsU = 0, tsE = 0, tsR = 0, tsI = 1, tsB = 0, tsY = 0, tsP = 0, tsF = 60, tsS = 0;
// (something that happens, tsW seconds after it began)
let tsM = 0, tsW = 0, tsV = 1;
function ldRoom() { ldNext(); }
function halton(ai, ab) { let i = ai * 1, f = 1, r = 0; while (i > 0) { f = f / ab; r += f * mod(i, ab); i = idiv(i, ab); } return r; }
// one whole picture: tW x tH rays, sW x sH on the screen
function picture() {
  skS = 0; if (pixA < 0.0004) skS = 7; if (pixA < 0.00015) skS = 10;
  picN++; frN = mod(picN, 64); jX = halton(mod(picN, 16) + 1, 2); jY = halton(mod(picN, 16) + 1, 3); pixA = 2 * tanH / tW;
  roomFor(sW * sH);
  $GPU_ray(tW, tH);
  $GPU_look(tW, tH);
  if (NSG > 0 || aoOn == 1 || gpS < 2) $GPU_half(Math.ceil(tW / 2), Math.ceil(tH / 2), tW, tH);
  $GPU_sun(tW, tH, Math.ceil(tW / 2), Math.ceil(tH / 2));
  $GPU_show(sW, sH, tW, tH, histOk);
  $GPU_tone(sW, sH);
  $GPU_keep(sW, sH);
  histOk = 1; eyeKeep(); $SCREEN_W = sW; $SCREEN_H = sH; $SCREEN_FRAME += 1;
}
// how large the next picture is; asks for the card's programs until they are there
function sizes(adt) {
  let w = 0;
  if (gpS < 2) {
    if ($GPU_STATE == 2 && $GPU_LEFT == 0 && gpN > 3) { gpS = 2; histOk = 0; qT = -1; }
    if ($GPU_STATE == 0 && gpN > 6) gpS = 3;
    gpN++; tW = 160; tH = 90; sW = 320; sH = 180;
  }
  if (gpS == 3) { tW = 192; tH = 108; sW = 384; sH = 216; }
  if (gpS == 2) {
    qMs += (adt * 1000 - qMs) * 0.08; qT += adt;
    if (qT > 0.7) {
      if (qMs > qLim && qR > 1) { qCap = qR - 1; qR = qR - 1; qT = 0; qMs = qLim * 0.85; }
      else if (qMs < qLim * 0.9 && qR < 8 && qR < qCap && qT > 1) { qR++; qT = 0; }
      else if (qCap < 9 && qT > qWt) { qCap = 9; qT = 0; qWt = qWt * 2; if (qWt > 60) qWt = 60; }
    }
    w = QW[qR]; tW = w; tH = w * 9 / 16; w = 1600; if (qR < 3) w = 1280; if (w != sW) histOk = 0; sW = w; sH = w * 9 / 16;
  }
}
// some of the loader's work: as much as fits into a frame
function loadSome() {
  let i = 0, t = 0, d = 0;
  if (ldSt == 0) { ldBegin(1); ldSt = 1; }
  while (i < ldN && ldDone == 0 && ldSt < 3) { loadStep(); i++; }
  t = timer(); d = t - ldT; ldT = t; if (d < 0.05) ldN = Math.ceil(ldN * 1.4); if (d > 0.1) ldN = Math.ceil(ldN / 2);
  ldPc = (ldJ - JBS[ldP]) / (JBS[ldP + 1] - JBS[ldP]) * 50 + ldSt * 50 - 50;
  if (ldDone == 1 && ldSt == 1) {
    IB3 = IMB[IASP]; IBT = IMB[TREEIMG]; TKC = IMB[ITKC]; TKG = IMB[ITKG]; smI = IMB[ITKP]; puffsClear();
    i = 0; while (i < NMAT) { t = MT[i * 12 + 9]; if (t > 0) { MT[i * 12 + 10] = IMB[t]; MT[i * 12 + 11] = IMS[t * 2 - 1]; MT[i * 12 + 12] = IMS[t * 2]; } i++; }
    ldSt = 2; ldBegin(mapN + 1);
  } else if (ldDone == 1) { IB1 = IMB[IALB]; IB2 = IMB[IFAR]; $GPU_SEND += 1; skySet(1); roomFor(1440000); state = 1; ldSt = 3; histOk = 0; }
}
on('start', 'main', function () {
  let now = 0, last = 0, dt = 0;
  // (the viewer's lines of text and its brush)
  main$me = 1; while (main$me < 6) { if (main$me != 4) cloneSelf(); main$me++; }
  timerStart(); hide();
  for (;;) {
    now = timer(); dt = now - last; last = now; if (dt > 0.1) dt = 0.1; if (dt < 0.001) dt = 0.001;
    if (state == 0) {
      if ($ACCEL != 1) { write('이 작품은 크롬 확장 프로그램 “엔트리 가속기”(1.13 이상)에서만 움직입니다.'); show(); } else loadSome();
    } else if (tsN > 0) {
      // ---- the tests' own way: nothing but what they ask for
      if (tsC > 0) { while (NT < tsC) tankNew(tsK, tsI); TNK[tsC] = tsK; TSC[tsC] = tsI; TTU[tsC] = tsU; TGU[tsC] = tsE; TRL[tsC] = tsR; TRR[tsC] = tsR; TBR[tsC] = tsB; tankSet(tsC, tsX, tsZ, tsA); tsC = 0; }
      if (tsS > 0) { skySet(tsS); tsS = 0; }
      if (tsM > 0) { fxTest(tsM, tsV, tsW); tsM = 0; }
      if (tsN == 2) { battle(dt); pixA = 2 * tanH / tW; tanksPlace(); puffsPlace(); picture(); }
      if (tsG > 0) { look(tsY, tsP, 0, tsF); pixA = 2 * tanH / tW; if (tsG == 2) { histOk = 0; eyeKeep(); } tanksPlace(); puffsPlace(); picture(); tsG = 0; }
    } else {
      view(dt);
    }
  }
});
