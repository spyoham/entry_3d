// ============================================================
// What is written and drawn over the picture: the lines of text (each a clone of the work's one object, which is a
// text box) and the small map in the picture's corner.
// ============================================================
// top left: money and the hour (A1), health or the car, and the police (A2); bottom: the job (B1) and
// its clock (B2); the middle: what has just happened (C1, C2: jobs.js); bottom right: the speed (D);
// the panel in the middle: the title and the help (its lines: TIL; tipN changes when it is another one).
let tA1 = '', tA2 = '', tB1 = '', tB2 = '', tD = '', tipN = 0, tipS = 0, TIL = [];
let hudT = 0, helpOn = 0;
// (v0.6: one object for everything. A clone cannot be given another alignment, so all are centred, and those that are to
// stand at the stage's edge are moved by half their width, which follows from their "size": half of width + height.)
// where the lines 1 .. 7 (A1 A2 B1 B2 C1 C2 D) stand, the height of their letters (the object's own: 13), and -1 at the left edge, 1 at the right
let HLX = [-237, -237, 36, 36, 0, 0, 237], HLY = [126, 113, -109, -122, 78, 60, -122], HLS = [9, 8, 8, 8, 13, 9, 12], HLE = [-1, -1, 0, 0, 0, 0, 1];
let main$me = 0, main$seen = '', main$tip = 0;
function hudLine(ak) {
  let k = ak * 1, s = tD;
  if (k == 1) s = tA1;
  else if (k == 2) s = tA2;
  else if (k == 3) s = tB1;
  else if (k == 4) s = tB2;
  else if (k == 5) s = tC1;
  else if (k == 6) s = tC2;
  return s;
}
// the panel: away with the old one; a line more. tipS = 1 shows it: the object's script makes a clone for the panel
// itself and one for each line. (Not a function: what a clone is, is a variable of the object. The editor gives those
// new ids in a copy of the object and changes them in its scripts, but not in the functions: see test/site.mjs.)
function tipOff() { tipN++; while (TIL.length > 0) TIL.removeAt(1); }
function tipAdd(s) { TIL.push(s); }
on('start', 'main', function () {
  for (;;) {
    while (tipS > 0) {
      main$me = 9 + tipS; cloneSelf();
      if (tipS > TIL.length) tipS = 0; else tipS++;
    }
  }
});
on('clone', 'main', function () {
  let k = 0, z = 0, line = '';
  if (main$me >= 10) {
    main$tip = tipN; k = TIL.length;
    if (main$me == 10) {
      // the panel: the object's own text is spaces only, stretched to 440 by as much as the lines need
      textBg('#0c121ee6');
      z = selfSize(); stretchW(z * (440 / (2 * z - 15) - 1));
      z = selfSize(); stretchH(z * ((k * 11 + 11) / 15 - 1));
      goto(0, 8);
    } else {
      textBg('#00000000');
      setSize(selfSize() * 9 / 13);
      write(TIL[main$me - 10]);
      goto(0, 8 + (k + 1) * 5.5 - (main$me - 10) * 11);
    }
    show();
    for (;;) { if (main$tip != tipN) deleteClone(); }
  } else {
    setSize(selfSize() * HLS[main$me] / 13);
    for (;;) {
      line = hudLine(main$me);
      if (line != main$seen) {
        main$seen = line;
        if (line == '' || line == 0) hide();
        else {
          write(line);
          goto(HLX[main$me] - HLE[main$me] * (selfSize() - HLS[main$me] * 0.577), HLY[main$me]);
          show();
        }
      }
    }
  }
});
// the small map: its side in pixels, the corner block it takes (mmW wide and high, from row mmY), metres a pixel
let mmS = 0, mmW = 0, mmY = 100000, mmPP = 2;
// what is marked on the maps: where, colour, 1 when it stays at the small map's edge while it is off it
let MKX = [], MKZ = [], MKC = [], MKE = [];
let mkN = 0;
// the beacons' colours on the maps (styles 23 .. 30)
let BKC = [0xff3a2a, 0xff4fa0, 0x30e0ff, 0xffd428, 0x46e060, 0x5a8cff, 0xff8a20, 0xffffff];

// the colours of the rooms' dots on the maps, by kind
let RMC = [0x7dff8a, 0xff9a3c, 0xffe060, 0xff7ad0, 0xffffff, 0xc890ff, 0x40e8ff, 0x6aa0ff];
const C_SEA = 0x1d3f63, C_BLD = 0x2a2f38, C_FRAME = 0x0c0f15;

// a whole number with a comma at the thousands
function fmtN(an) {
  let n = Math.round(an * 1), s = '', m = 0;
  if (n < 0) n = 0;
  s = str(n, '');
  if (n >= 1000) {
    m = mod(n, 1000);
    s = str(m, '');
    if (m < 100) s = str('0', s);
    if (m < 10) s = str('0', s);
    s = str(Math.floor(n / 1000), ',', s);
  }
  return s;
}

// The maps show the world as it looks from above: for each square of MPS metres the colour of what a
// ray straight down meets. That is found when a map first needs it - what is still missing is noted
// in MPQ, and mapLook sees to it before the next picture.
const MPS = 4, MPN = 576, MQMAX = 5000;
let MPC = [], MPQ = [], mqN = 0;
function mapLook() {
  let k = 1, i = 0;
  while (k <= mqN) { i = MPQ[k]; MPC[i] = mapCol((mod(i - 1, MPN) + 0.52) * MPS, (Math.floor((i - 1) / MPN) + 0.52) * MPS, 1.5, 0); k++; }
  mqN = 0;
}
function M_MAPC(col, wx, wz) {
  col = C_SEA;
  if (wx > 0 && wx < WORLD && wz > 0 && wz < WORLD) {
    a = Math.floor(wz / MPS) * MPN + Math.floor(wx / MPS) + 1; col = MPC[a];
    if (col == 0) { col = C_BLD; if (mqN < MQMAX) { mqN++; MPQ[mqN] = a; } }
  }
}

function mkAdd(ax, az, acol, aedge) {
  mkN++;
  if (MKX.length < mkN) { MKX.push(0); MKZ.push(0); MKC.push(0); MKE.push(0); }
  MKX[mkN] = ax * 1; MKZ[mkN] = az * 1; MKC[mkN] = acol * 1; MKE[mkN] = aedge * 1;
}

// what the maps mark now: the job's places (or the jobs to take), the garages, the police
function marksNow() {
  let k = 1, c = C_POL0 + 1, col = 0;
  mkN = 0;
  if (msKind == 0) {
    while (k <= 11) { mkAdd(JX[k], JZ[k], BKC[JST[k] - 22], 0); k++; }
  } else {
    k = 1;
    while (k <= 2) {
      if (IMS[I_BK0 + k] > 0) mkAdd(IX[I_BK0 + k], IZ[I_BK0 + k], BKC[IST[I_BK0 + k] - 22], 2 - k);
      k++;
    }
  }
  mkAdd(JX[6], JZ[6], BKC[5], 0); mkAdd(JX[7], JZ[7], BKC[5], 0);
  if (msKind == 8) {
    k = 1;
    while (k <= NDR) { if (DRS[k] == 1) mkAdd(DRX[k], DRZ[k], 0xff5040, 0); k++; }
  }
  // the corner shop, the gun shop, home; helicopters, aeroplanes, boats, jeeps, racing cars
  mkAdd(406, 497, 0xa8ffb0, 0); mkAdd(426, 497, 0xc890ff, 0); mkAdd(408, 529, 0xffffff, 0);
  k = C_X0 + 1;
  while (k <= C_CL0) { if (IMS[k] > 0 && VKD[k] == CK_FREE) mkAdd(IX[k], IZ[k], 0xb8c0c8, 0); k++; }
  if (tgO == 1) mkAdd(tgtX, tgtZ, NAVC, 1);
  if (phOn == 1) mkAdd(phX, phZ, 0x3060ff, 0);
  col = 0x3060ff;
  if (mod(Math.floor(gT * 4), 2) == 0) col = 0xff3030;
  while (c <= C_POL0 + NPOL) {
    if (VKD[c] == CK_POL) {
      if (VPU[c] == 1) mkAdd(IX[c], IZ[c], col, 0); else mkAdd(IX[c], IZ[c], 0x7f9cff, 0);
    }
    c++;
  }
}

// The small map: the town round (acx, acz), turned so that the way the eye looks is up, into the
// bottom left corner of the picture that has just been made (mvW wide).
function miniDraw(acx, acz) {
  let cx = acx * 1, cz = acz * 1, S = mmS, pad = 2, w = mvW, cy = cosd(yaw), sy = sind(yaw), pp = mmPP, mh = mvH - mmY, top = mvH - mmY - mmS - 2;
  let py = 0, px = 0, i = 0, wx = 0, wz = 0, u = 0, v = 0, col = 0, k = 1, dx = 0, dz = 0, sz = 1, x0 = 0, y0 = 0, e = 0, a = 0;
  let sxu = 0 - sy * pp, szu = cy * pp, half = S / 2;
  while (py < mh) {
    i = (mmY + py) * w + 1;
    if (py < top || py >= top + S) {
      px = 0;
      while (px < mmW) { $SCREEN[i] = C_FRAME; i++; px++; }
    } else {
      px = 0;
      while (px < pad) { $SCREEN[i] = C_FRAME; i++; px++; }
      u = (0.5 - half) * pp; v = (half - (py - top) - 0.5) * pp;
      wx = cx - sy * u + cy * v; wz = cz + cy * u + sy * v;
      px = 0;
      while (px < S) {
        M_MAPC(col, wx, wz);
        $SCREEN[i] = col;
        wx += sxu; wz += szu;
        i++; px++;
      }
      px = 0;
      while (px < pad) { $SCREEN[i] = C_FRAME; i++; px++; }
    }
    py++;
  }
  // the rooms near by: a dot each, in its kind's colour
  k = 1;
  while (k <= nRm) {
    dx = RMX[k] - cx; dz = RMZ[k] - cz;
    if (dx < 160 && dx > -160 && dz < 160 && dz > -160) {
      u = (dz * cy - dx * sy) / pp; v = (dx * cy + dz * sy) / pp;
      if (u < half - 2 && u > 2 - half && v < half - 2 && v > 2 - half) {
        x0 = Math.floor(pad + half + u); y0 = Math.floor(top + half - v);
        $SCREEN[(mmY + y0) * w + x0 + 1] = RMC[RMK[k]];
        if (S >= 40) { $SCREEN[(mmY + y0) * w + x0 + 2] = RMC[RMK[k]]; $SCREEN[(mmY + y0 + 1) * w + x0 + 1] = RMC[RMK[k]]; $SCREEN[(mmY + y0 + 1) * w + x0 + 2] = RMC[RMK[k]]; }
      }
    }
    k++;
  }
  // the way to the target
  if (S >= 40) sz = 2;
  k = 2;
  while (k <= nNv) {
    dx = NVX[k] - cx; dz = NVZ[k] - cz;
    if (Math.abs(dx) + Math.abs(dz) < half * pp * 1.7) {
      e = Math.ceil((Math.abs(NVX[k] - NVX[k - 1]) + Math.abs(NVZ[k] - NVZ[k - 1])) / pp); a = 0;
      while (a < e) {
        dx = NVX[k] + (NVX[k - 1] - NVX[k]) * a / e - cx; dz = NVZ[k] + (NVZ[k - 1] - NVZ[k]) * a / e - cz;
        u = (dz * cy - dx * sy) / pp; v = (dx * cy + dz * sy) / pp;
        if (u < half - 2 && u > 2 - half && v < half - 2 && v > 2 - half) {
          i = (mmY + Math.floor(top + half - v)) * w + Math.floor(pad + half + u) + 1;
          $SCREEN[i] = NAVC; if (sz == 2) { $SCREEN[i + 1] = NAVC; $SCREEN[i + w] = NAVC; $SCREEN[i + w + 1] = NAVC; }
        }
        a++;
      }
    }
    k++;
  }
  k = 1;
  // the marks

  while (k <= mkN) {
    dx = MKX[k] - cx; dz = MKZ[k] - cz;
    u = (dz * cy - dx * sy) / pp; v = (dx * cy + dz * sy) / pp;
    e = 0;
    if (u > half - 2 || u < 2 - half || v > half - 2 || v < 2 - half) e = 1;
    if (e == 0 || MKE[k] == 1) {
      if (u > half - 2) u = half - 2;
      if (u < 2 - half) u = 2 - half;
      if (v > half - 2) v = half - 2;
      if (v < 2 - half) v = 2 - half;
      x0 = Math.floor(pad + half + u - sz / 2); y0 = Math.floor(top + half - v - sz / 2);
      py = 0;
      while (py <= sz) {
        px = 0;
        while (px <= sz) {
          $SCREEN[(mmY + y0 + py) * w + x0 + px + 1] = MKC[k];
          px++;
        }
        py++;
      }
    }
    k++;
  }
  // the player in the middle: a white dot, and a darker one where he heads
  x0 = Math.floor(pad + half - sz / 2); y0 = Math.floor(top + half - sz / 2);
  a = plYaw - yaw;
  if (plCar > 0) a = VYAW[plCar] - yaw;
  py = 0;
  while (py <= sz) {
    px = 0;
    while (px <= sz) { $SCREEN[(mmY + y0 + py) * w + x0 + px + 1] = 0xffffff; px++; }
    py++;
  }
  px = Math.floor(pad + half + sind(a) * (sz + 1.5)); py = Math.floor(top + half - cosd(a) * (sz + 1.5));
  $SCREEN[(mmY + py) * w + px + 1] = 0xffffff;
}

function helpText() {
  tipOff();
  tipAdd('유리 도시 v0.6  —  조작');
  tipAdd('W A S D 걷기·운전 · Shift 달리기 · Space 뛰기(떨어질 땐 낙하산)·사이드 브레이크 · F 타기·내리기·쓰기');
  tipAdd('R 물건 집기·던지기, 차에서는 길 위로 세우기 · B 탈것 고르기 → Enter 부르기(돈이 듭니다)');
  tipAdd('차로 뛰어올랐을 때: A D 구르기 · S 앞머리 들기. 바퀴로 내려앉으면 점프 보너스');
  tipAdd('헬기: W S 앞뒤 · A D 돌기 · Space 위 · Shift 아래');
  tipAdd('비행기: W 엔진 · A D 기울이기 · Space 기수 위 · Shift 아래');
  tipAdd('총: 1 맨손 2 권총 3 기관단총 4 산탄총 5 저격총 · 왼쪽 버튼(E) 쏘기');
  tipAdd('오른쪽 버튼(Q) 조준 · 조준경: C 배율, Shift 숨 참기');
  tipAdd('마우스(화면을 누르면 잡힘, Esc 풀기)·방향키 둘러보기 · V 시점 · P 사진 모드 · T 시간 · G 날씨');
  tipAdd('K L 화질 · U 그래픽 카드로 그리기(더 크고 세밀하게) · Z X 반사 횟수');
  tipAdd('Backspace 일 그만두기 · H 도움말 · 승강기: F로 열고 W S A D로 층, F로 가기');
  tipAdd('M 지도: 휠·E Q 확대·축소, 끌기·W A S D 옮기기, 누르면 목표 지점(보랏빛 길이 이어집니다)');
  tipAdd('O 신 모드: Space 두 번 날기 · 왼쪽 버튼 벼락 · 오른쪽 버튼 들어서 던지기');
  tipAdd('I 충격파 · J 느린 시간 · N 순간 이동(지도에서는 T)');
  tipAdd('일(빛기둥): 노랑 배달 · 주황 택시 · 하늘 경주 · 빨강 따돌리기 · 분홍 회수 · 초록 정비소(수리, 수배 풀기)');
  tipAdd('도시 밖의 일: 묘기 공원(남동쪽) · 서킷 경주(남쪽) · 비행장(동쪽 끝) · 보트 선착장(남쪽 바닷가)');
  tipAdd('지도의 회색 점은 서 있는 비행기·헬기·보트·지프·경주차');
  tipS = 1;
}

// the lines of text, a few times a second
function hudStep(adt) {
  let dt = adt * 1, s = '', s2 = '', k = 0, h = 0, c = 0, d = 0;
  if (tCt > 0) { tCt -= dt; if (tCt <= 0) { tC1 = ''; tC2 = ''; } }
  hudT -= dt;
  if (hudT <= 0 && gMode == 1) {
    hudT = 0.2;
    // top left
    h = Math.floor(todH);
    s = str(' ₩ ', fmtN(money), '   ·   ');
    if (h < 12) s = str(s, '오전 '); else s = str(s, '오후 ');
    k = mod(h, 12);
    if (k == 0) k = 12;
    s = str(s, k, '시 ');
    if (rain > 0.3) s = str(s, '  ·   비 ');
    else if (cloud > 0.6) s = str(s, '  ·   흐림 ');
    if (gemN > 0) s = str(s, '  ·   조각 ', gemN, '/', nGem, ' ');
    if (god == 1) { s = str(s, '  ·   신 모드 '); if (gSlow == 1) s = str(s, '(느린 시간) '); }
    if (plCar == 0) {
      s2 = str(' 체력 ', Math.round(plHP), ' ');
      if (armor > 0) s2 = str(s2, ' ·  방탄 ', Math.round(armor), ' ');
      if (rgOn == 1) s2 = str(s2, ' ·  사격장 권총 ');
      else if (wpn > 0) s2 = str(s2, ' ·  ', WNM[wpn], ' ', WAMMO[wpn], '발 ');
      if (plSw == 1) s2 = str(s2, ' ·  수영 ');
      if (cafT > 0) s2 = str(s2, ' ·  커피 ', Math.floor(cafT), '초 ');
    }
    else s2 = str(' ', TYNM[VTY[plCar]], ' · 차체 ', Math.round(VHP[plCar]), '% ');
    if (heat > 0) {
      s2 = str(s2, '  ·   수배 ');
      k = 1;
      while (k <= 5) { if (k <= heat) s2 = str(s2, '●'); else s2 = str(s2, '○'); k++; }
      s2 = str(s2, ' ');
    }
    tA1 = s; tA2 = s2;
    // bottom: the job, or what can be done here
    s = ''; s2 = '';
    if (msKind != 0) {
      s = msTxt;
      if (msFreeze > 0) s2 = str('준비…  ', Math.floor(msFreeze) + 1);
      else {
        s2 = str('남은 시간 ', Math.floor(msT), '초');
        if (msKind == 1 && msStage == 2) s2 = str(s2, '  ·  물건 상태 ', Math.round(msCargo), '%');
        if (msKind == 2 && msStage == 2) s2 = str(s2, '  ·  손님 기분 ', Math.round(msCargo), '%');
        if (msKind == 3) s2 = str(s2, '  ·  기록 ', Math.floor(msClock), '초 (금메달 ', msPar, '초)');
        if (msKind == 6) s2 = str(s2, '  ·  맞힌 과녁 ', msN);
        if (msKind == 8) s2 = str(s2, '  ·  드론 ', drN, '/', NDR, '  ·  탄약 ', WAMMO[4], '발');
        d = Math.sqrt((tgX - msTX) * (tgX - msTX) + (tgZ - msTZ) * (tgZ - msTZ));
        if (msKind != 4 && msKind != 6 && (msKind < 8 || msKind > 10)) s2 = str(s2, '  ·  ', Math.round(d), ' m');
      }
      if (heat > 0 && bustT > 0.5) s2 = '경찰이 붙었습니다! 움직이세요';
    } else if (heat > 0) {
      s = '경찰을 따돌리세요: 멀리 달아나거나, 초록 빛기둥의 정비소에서 새로 칠하기';
      if (escT > 1) s2 = str('따돌리는 중…  ', Math.floor(9 + 3 * heat - escT) + 1, '초');
      if (bustT > 0.5) s2 = '경찰이 붙었습니다! 움직이세요';
    } else if (plCar == 0) {
      c = carAtHand();
      if (useI > 0) s = useText();
      else if (c > 0) s = str('F: ', TYNM[VTY[c]], ' 타기');
      else if (plChute == 1) s = '낙하산: W A S D 로 방향을 잡습니다';
      else if (gFly == 1) s = '';
      else if (plGnd == 0 && god == 1) s = 'Space: 날기';
      else if (plGnd == 0 && plVY < -9) s = 'Space: 낙하산 펴기';
      else if (hdI > 0) s = 'R: 던지기';
    } else if (VBT[plCar] > 0) s = '차에 불이 붙었습니다! F로 내려서 멀리 떨어지세요';
    else if (VHP[plCar] <= 0) s = '고장났습니다. F로 내려 다른 탈것을 구하세요';
    if (msKind != 0 && plCar == 0 && useI > 0) { if (UK[useI] == U_LIFT || UK[useI] == U_LIFT2) s2 = useText(); }
    // the lift's menu
    if (lfOn == 1) {
      if (msKind != 0 || heat > 0) s = s2;
      s2 = 'W S: 한 층씩  ·  A D: 다섯 층씩  ·  F: 가기  ·  Space: 닫기';
      if (useI > 0) { if (msKind == 0 && heat == 0) s = useText(); else s2 = useText(); }
    }
    if (s == '' && msKind == 0) {
      k = 1;
      while (k <= 11) {
        if (Math.abs(tgX - JX[k]) < 30 && Math.abs(tgZ - JZ[k]) < 30) s = str(JNM[k], ': 빛기둥 안에 서면 됩니다');
        k++;
      }
    }
    // through the rifle's glass: how much it enlarges, how far the place under the mark is, the breath
    if (scOn == 1) {
      if (s2 != '') s2 = str(s2, '  ·  ');
      s2 = str(s2, '조준경 ', ZMK[scZ], '배');
      if (ipOk == 1) s2 = str(s2, '  ·  거리 ', Math.round(ipD), ' m');
      if (brOn == 1) s2 = str(s2, '  ·  숨 참는 중 ', Math.floor(brT) + 1);
      else s2 = str(s2, '  ·  C 배율 · Shift 숨 참기');
    }
    if (s != '') s = str(' ', s, ' ');
    if (s2 != '') s2 = str(' ', s2, ' ');
    tB1 = s; tB2 = s2;
    // bottom right: the speed
    s = '';
    if (plCar > 0) {
      s = str(' ', Math.round(Math.abs(VSP[plCar]) * 3.6), ' km/h ');
      if (VTY[plCar] == T_HELI || VTY[plCar] == T_PLANE) s = str(' 높이 ', Math.round(VY[plCar]), ' m  · ', s);
    } else if (gFly == 1) s = str(' 높이 ', Math.round(plY), ' m  ·  ', Math.round(Math.sqrt(plVX * plVX + plVY * plVY + plVZ * plVZ) * 3.6), ' km/h ');
    else if (plY > 2.5) s = str(' 높이 ', Math.round(plY), ' m ');
    if (tgO == 1) s = str(' 목표 ', Math.round(tgtDist()), ' m  ·', s);
    tD = s;
  }
}
