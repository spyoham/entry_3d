// ============================================================
// Loading, how large the pictures are, the game's states, the tests' own hooks (test/*.mjs, src/probe.js).
// ============================================================
let $SCROLL_Y = 0, $SCREEN = [], $SCREEN_W = 0, $SCREEN_H = 0, $SCREEN_FRAME = 0, $ACCEL = 0;
// 0 loading, 1 the title, 2 the battle, 3 how it went
let state = 0, picN = 0, histOk = 0, ldN = 1, ldT = 0, ldSt = 0, ldPc = 0;
// which texts are still to be read, one after the other; the era: its number, its first tank's - 1, how many it has
let LDQ = [], ldQ = 0, erN = 2, erF = 0, erM = 0; // (it begins with the era that belongs to the first map)
// the card: 0 not asked for yet, 2 it draws, 3 it cannot; how large the pictures are (rays, by the step in QW): so large that the card has them done in three quarters of the time there is.
// (Once in 64 pictures the accelerator waits for the card: then picture() takes as long as the card needs, and some 4.5 ms for the asking. qPk: the longest of the last qN pictures, qP1: of those before; QL: how long it may be)
let gpS = 0, gpN = 0, qR = 4, qN = 0, qPk = 0, qP1 = 0, QW = [480, 640, 800, 960, 1120, 1280, 1440, 1600], QL = [99, 27, 22, 19, 19, 19, 19, 19];
// how far apart the pictures come (ms; one long stop counts little: that is somebody else's doing), how many since the last step, what the processor does of it before picture() and what it needs there to hand the work to the card (smoothed, qPn; the one picture in 64 that waits for the card hardly counts). Up to 1.13 the accelerator waits in every picture: then picture() as a whole, qPm, is much longer, and nobody can tell: qHa is 2
let qMs = 16, qNo = 0, qPu = 2, qPn = 2, qPm = 2, qHa = 2;
// how far apart they may come after the last step down for it to have helped (0: that is known); for how many seconds there is no other (it has not helped), for how many no step up (it has); how much time the accelerator has still to make up for
let qBe = 0, qHo = 0, qUp = 0, qOw = 0;
let TKC = 0, TKG = 0;
// the tests' (test/views.mjs): 1 on; a picture; a tank: number, kind, place, turn, turret, gun, tracks, paint, burnt; the eye
let tsN = 0;
let tsG = 0, tsC = 0, tsK = 1, tsX = 0, tsZ = 0, tsA = 0, tsU = 0, tsE = 0, tsR = 0, tsI = 1, tsB = 0, tsY = 0, tsP = 0, tsF = 60, tsS = 0; // (tests)
// (something that happens, tsW seconds after it began)
let tsM = 0, tsW = 0, tsV = 1, tsQ = 0, tsT = '~', tsO = 0; // (tests)
function ldRoom() { ldNext(); }
function halton(ai, ab) { let i = ai * 1, f = 1, r = 0; while (i > 0) { f = f / ab; r += f * mod(i, ab); i = idiv(i, ab); } return r; }
// one whole picture: tW x tH rays, sW x sH on the screen
function picture() {
  let b = 1, q = 0, t = timer();
  // (lists that seldom change stay on the card and go there again when they have another length: everything else is compared with what is there, item by item, for every program in every picture)
  if (lyQ == 1) { lyQ = 0; if ($GPU_L.length > lyN) $GPU_L.removeAt(lyN + 1); else $GPU_L.push(0); }
  if (ptQ == 1) { ptQ = 0; if ($GPU_G.length > 16384) $GPU_G.removeAt(16385); else $GPU_G.push(0); }
  skS = 0; if (sgK > 0) { b = (TFO[PL] + 3) * 16 - 3; q = OBJ[b]; OBJ[b] = 0; } if (pixA < 0.0004) skS = 7; if (pixA < 0.00015) skS = 10;
  fogEye(); windStep(); rnT = mod(timer(), 500); picN++; if (state == 4 && gaX == 1) glass(); else {
  frN = mod(picN, 64); jX = halton(mod(picN, 16) + 1, 2); jY = halton(mod(picN, 16) + 1, 3); pixA = 2 * tanH / tW;
  roomFor(sW * sH);
  $GPU_ray(tW, tH);
  $GPU_look(tW, tH);
  if (NSG > 0 || aoOn == 1 || gpS < 2) $GPU_half(Math.ceil(tW / 2), Math.ceil(tH / 2), tW, tH);
  $GPU_sun(tW, tH, Math.ceil(tW / 2), Math.ceil(tH / 2));
  $GPU_show(sW, sH, tW, tH, histOk); if (sgK > 0) OBJ[b] = q;
  if (hxS == 1) { xrO = xrB; $GPU_xray(hxW, hxH); xrO = 0; }
  t = (timer() - t) * 1000; if (t > qPn * 2 + 1) t = qPn * 2 + 1; qPn += (t - qPn) * 0.05;
  $GPU_tone(sW, sH);
  $GPU_keep(sW, sH);
  histOk = 1; eyeKeep(); }
  $SCREEN_W = sW; $SCREEN_H = sH; $SCREEN_FRAME += 1;
}
// what a picture of step ar costs the card, of what the finest does
// (never does anything: the accelerator looks for loops that it could share among threads, builds them in the middle of the battle and stands still meanwhile: 0.07 s here, three times 0.6 s on a processor four times slower.
// What is called from within three loops somewhere it leaves alone, and nothing of this is worth sharing)
function calm() { let i = 0; while (i < 0) { while (i < 0) { while (i < 0) { tanksPlace(); puffsPlace(); drive(1, 0); crush(1); blocked(1); i++; } i++; } i++; } }
function costs(ar) { let c = QW[ar] * QW[ar] / 2940000 + 0.13; if (ar < 4) c -= 0.047; return c; }
// how long the longest picture, ap ms now, will take at step ar
function takes(ap, ar) { let t = ap - 4.5; if (t < 0) t = 0; t = t * costs(ar) / costs(qR) + 4.5; return t; }
// how large the next picture is; asks for the card's programs until they are there
function sizes(adt) {
  let w = 0, l = 0, n = 0, a = 0, b = 0, i = 0, v = 0;
  if (gpS < 2) {
    if ($GPU_STATE == 2 && $GPU_LEFT == 0 && gpN > 3) { gpS = 2; histOk = 0; qMs = 16; qNo = -60; qN = -30; }
    if ($GPU_STATE == 0 && gpN > 6) gpS = 3;
    gpN++; tW = 160; tH = 90; sW = 320; sH = 180;
  }
  if (gpS == 3) { tW = 192; tH = 108; sW = 384; sH = 216; }
  if (gpS == 2) {
    a = adt * 1000; if (a > 45) a = 45; qMs += (a - qMs) * 0.1; qN++; qNo++; a = qPk * 1; b = qP1 * 1; if (a > b) { a = b; b = qPk * 1; } if (qHo > 0) qHo -= adt; if (qUp > 0) qUp -= adt;
    if (qBe > 0 && qNo > 30) { if (qMs > qBe) qHo = 8; else qUp = 5; qBe = 0; }
    // the pictures come late, and it is not the processor: coarser, at once
    l = QL[qR] + 1; if (qNo > 30 && qMs > l && qPu + qHa < qMs * 0.5 && qHo <= 0 && qR > 1) { n = 1; if (qMs > l * 1.4) n = 2; if (qMs > l * 2) n = 3; v = 1; }
    if (qN < 0) qPk = 0;
    // what the card needs: coarser if that has been too much twice, finer if that fits as well
    if (qN > 66) {
      qP1 = qPk * 1; qPk = 0; qN = 0; qHa = qPn * 1; if (qPm > qPn * 1.5 + 0.5) qHa = 2; /* a slow processor is slow at the asking, too */ l = (qHa - 2) * 2.25; if (l > 0) { a -= l; b -= l; }
      if (n == 0) { if (qR > 5 && a > 23) n = 1; else if (qUp <= 0) { i = 3; while (i > 0) { i--; if (qR - n < 8) { if (takes(b, qR - n + 1) < QL[qR - n + 1]) n--; } } } }
    }
    if (n >= qR) n = qR - 1; if (n != 0) { qP1 = takes(qP1, qR - n); qPk = takes(qPk, qR - n); qBe = v * qMs * (1 + costs(qR - n) / costs(qR)) / 2; qR -= n; qMs = 16; qNo = 0; }
    w = QW[qR]; tW = w; tH = w * 9 / 16; w = 1600; if (qR < 4) w = 1280; if (w != sW) histOk = 0; sW = w; sH = w * 9 / 16;
  }
}
// what is to be loaded: aw 0 everything, 1 another era's tanks, 2 another map, 3 both
function loadGo(aw) {
  LDQ = []; if (aw == 0) LDQ.push(1); if (aw != 1) LDQ.push(NERA + mapN * 2); if (aw != 2) LDQ.push(1 + erN); LDQ.push(NERA + mapN * 2 + 1);
  erF = ERF[erN] * 1; erM = ERF[erN + 1] - erF; ldQ = 1; ldSt = 1; state = 0; ldBegin(LDQ[1]);
  txOff(1, NTX); tx(1, NAME, 0, 24, 30, 0, PALE); tx(2, '불러오는 중', 0, -44, 8, 0, '#c4cac2');
}
// some of the loader's work: as much as fits into a frame
function loadSome() {
  let i = 0, t = 0, d = 0;
  if (ldSt == 0) IMB = []; // (tests)
  if (ldSt == 0) { while (TMK.length < 262144) TMK.push(0); loadGo(0); plK = erF + 1; }
  while (i < ldN && ldDone == 0) { loadStep(); i++; }
  t = timer(); d = t - ldT; ldT = t; if (d < 0.05) ldN = Math.ceil(ldN * 1.4); if (d > 0.1) ldN = Math.ceil(ldN / 2);
  ldPc = ((ldJ - JBS[ldP]) / (JBS[ldP + 1] - JBS[ldP]) + ldQ - 1) / LDQ.length * 84;
  if (ldDone == 1) {
   if (ldP == 1) {
    IB3 = IMB[IASP]; IBT = IMB[TREEIMG]; TKC = IMB[ITKC]; TKG = IMB[ITKG]; smI = IMB[ITKP]; puffsClear(); pitsClear();
    i = 0; while (i < NMAT) { t = MT[i * 12 + 9]; if (t > 0) { MT[i * 12 + 10] = IMB[t]; MT[i * 12 + 11] = IMS[t * 2 - 1]; MT[i * 12 + 12] = IMS[t * 2]; } i++; }
   }
   if (ldP == 1 + erN) { kT = $GPU_T.length; kA = $GPU_A.length; kB = $GPU_B.length; }
   ldQ++; if (ldQ <= LDQ.length) ldBegin(LDQ[ldQ]); else { IB1 = IMB[IALB]; IB2 = IMB[IFAR]; $GPU_SEND += 1; skySet(skK); roomFor(1440000); ldSt = 3; histOk = 0; nvS = 0; }
  }
}
on('start', 'main', function () {
  let now = 0, last = 0, dt = 0, i = 0, t = 0;
  // (a clone for the brush, one for every line of text)
  txInit(); main$me = NTX + 1; cloneSelf(); main$me = 0; while (main$me < NTX) { main$me++; cloneSelf(); }
  calm(); timerStart(); hide(); tx(1, NAME, 0, 24, 30, 0, PALE);
  for (;;) {
    now = timer();
    // (after a stop the accelerator makes up for the frames that are missing, one right behind the other: nobody would see those pictures, and the card would be busy with them)
    if (now - last < 0.012 && qOw > 0.008 && state > 0 && tsN == 0) qOw -= 0.016;
    else {
    dt = now - last; last = now; if (dt > 0.1) dt = 0.1; if (dt < 0.001) dt = 0.001; qOw += dt - 0.016; if (qOw < 0) qOw = 0; if (dt > 0.099 || qOw > 0.128) qOw = 0.128; if (nwM > 0) { netStep(dt); chatStep(dt); }
    if (state == 0) {
      if ($ACCEL != 1) { tx(2, '이 작품은 크롬 확장 프로그램 “엔트리 가속기”(1.13 이상)에서만 움직입니다', 0, -44, 9, 0, GOLD); }
      else if (ldSt < 3) loadSome();
      else if (nvS < 9) { i = 0; while (i < 3 && nvS < 9) { navMake(); i++; } ldPc = 90; }
      else if (tsN == 3) { ldSt = 4; auP = 1; battleNew(); } // (tests)
      else if (tsN == 5) { ldSt = 4; auP = 1; if (nwM > 0) hallNew(); else titleNew(); } // (tests)
      else if (gpS >= 2 && tsN == 0) { ldSt = 4; if (nwM > 0) hallNew(); else titleNew(); }
      else {
        // the card's programs, while small pictures are made: a tank, a hit, the smoke
        if (ldSt == 3) { ldSt = 4; titleNew(); state = 0; tx(1, NAME, 0, 24, 30, 0, PALE); if (gpS < 2) tx(2, '그래픽 카드를 준비하는 중', 0, -44, 8, 0, '#c4cac2'); fxNew(); puffs(fxG, 3, 6, hmX - 4, TPY[1] + 1, hmZ - 8, 1, 0, 1, 0, 1, 1, 60); }
        hxC = 1; hxT = 3; if (HMD.length == 0) hitOpen(1); sizes(dt); titleEye(0.0001); tanksPlace(); xrayPlace(0); puffsPlace(); picture(); ldPc = 94 + gpS; if (gpS >= 2) { hxT = 0; hxS = 0; if (tsN == 0) titleNew(); else { state = 1; unitsClear(); puffsClear(); } }
      }
    } else if (tsN > 0) { // (tests)
      // ---- the tests' own way: nothing but what they ask for // (tests)
      if (tsC > 0) { while (NT < tsC) tankNew(tsK, tsI); TNK[tsC] = tsK; TSC[tsC] = tsI; TTU[tsC] = tsU; TGU[tsC] = tsE; TRL[tsC] = tsR; TRR[tsC] = tsR; TBR[tsC] = tsB; tankSet(tsC, tsX, tsZ, tsA); tsC = 0; } // (tests)
      if (tsS > 0 && tsN != 3) { skySet(tsS); tsS = 0; } // (tests)
      if (tsM > 0) { fxTest(tsM, tsV, tsW); tsM = 0; } // (tests)
      if (tsN == 3) { if (tsS == 9) { tsS = 0; battleNew(); } i = 0; while (i < tsF) { war(0.0333333); tanksPlace(); i++; } tsF = 0; } // (tests)
      // (battles with others without pictures: test/net.mjs. tsW 1: into the hall, 2: looks for a battle) // (tests)
      if (tsN == 5) { if (tsW == 1 && nwM == 0) { tsW = 0; netOpen(); } if (tsW == 2 && nwM == 2 && nwR == 0) { tsW = 0; seek(); } if (state == 5) hallStep(dt); else if (state == 2) { war(dt); if (btW > 0) { plE += dt; if (plE > 3) over(); } } if (state == 3 && tsW == 3) { tsW = 0; hallNew(); } tanksPlace(); } // (tests)
      if (tsN == 6) { keepTest(); keysOnce(); if (state == 1) titleStep(dt); else if (state == 5) hallStep(dt); else if (state == 6) keepStep(dt); } // (tests)
      if (tsN == 4) { if (state != 4) { titleNew(); garageNew(); } if (tsU > 0) { meR = tsU - 1; garageTurn(0); tsU = 0; } picN = 9; msO = 0; msN = 0; kyN = 0; tanksPlace(); garageStep(dt); } // (tests)
      if (tsN == 2) { clock(dt); pixA = 2 * tanH / tW; tanksPlace(); puffsPlace(); picture(); } // (tests)
      if (tsG > 0) { look(tsY, tsP, 0, tsF); pixA = 2 * tanH / tW; if (tsG == 2) { histOk = 0; eyeKeep(); } tanksPlace(); puffsPlace(); picture(); tsG = 0; } // (tests)
    } else {
      // ---- the game
      keysOnce(); if (state != 2 || paU == 1) $SCROLL_Y = 0; sizes(dt); pixA = 2 * tanH / tW; xPu = sind(now * 900);
      // (the tests put a tank somewhere, whole again)
      if (tsC > 0) { TNK[tsC] = tsK; TSC[tsC] = tsK; unitPut(tsC, tsX, tsZ, tsA); AIW[tsC] = tsW; URL[tsC] = tsW; AIC[tsC] = tsW; WMO[tsC] = 2; WTI[tsC] = 0 - tsW * 9; WGA[tsC] = tsA * 1; WGX[tsC] = tsX * 1; WGZ[tsC] = tsZ * 1; tsC = 0; } // (tests)
      if (state == 1) titleStep(dt); else if (state == 2) battleStep(dt); else if (state == 3) { puffsStep(dt); resultStep(dt); if (kyN == 13 || kyN == 32) { if (nwM > 0) hallNew(); else titleNew(); } } else if (state == 4) garageStep(dt); else if (state == 5) hallStep(dt); else if (state == 6) keepStep(dt);
      if (state == 2 && paU == 0) sndStep(dt); if (state > 0 && paU == 0) sndAir(dt);
      pixA = 2 * tanH / tW; sgK = 0; if (state == 2 && viM == 1 && plD == 0) sgK = SGR; i = 0; if (sgK > 0 && thW == 1 && TKS[TNK[PL] * SPN - SPN + 43] == 1) i = 1; if (i != thM) { thM = i * 1; histOk = 0; } if (state == 2 && viM == 2 && plD == 0) sgK = 1.3; tanksPlace(); xrayPlace(dt); puffsPlace(); NGL = 0; if (state == 2) glows();
      t = timer(); qPu += ((t - now) * 1000 - qPu) * 0.1; picture(); t = (timer() - t) * 1000; if (t > qPk) qPk = t; if (t > qPm * 2 + 1) t = qPm * 2 + 1; qPm += (t - qPm) * 0.05; if (NTB > NT) NTB = NT * 1;
    }
    }
  }
});
