// ============================================================
// What is written and drawn over the picture: the lines of text (each a text box of its own that
// writes its line when the line's number changes) and the small map in the picture's corner.
// ============================================================
// top left: money and the hour (A1), health or the car, and the police (A2); bottom: the job (B1) and
// its clock (B2); the middle: what has just happened (C1, C2: jobs.js); bottom right: the speed (D);
// the box in the middle: the title and the help (tip). Each has a number that changes with the text.
let tA1 = '', tA2 = '', tAn = 0, tB1 = '', tB2 = '', tBn = 0, tD = '', tDn = 0, tipT = '', tipN = 0;
let hudT = 0, helpOn = 0;
// the small map: its side in pixels, the corner block it takes (mmW wide and high, from row mmY), metres a pixel
let mmS = 0, mmW = 0, mmY = 100000, mmPP = 2;
// what is marked on the maps: where, colour, 1 when it stays at the small map's edge while it is off it
let MKX = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], MKZ = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
let MKC = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], MKE = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
let mkN = 0;
// the beacons' colours on the maps (styles 23 .. 30)
let BKC = [0xff3a2a, 0xff4fa0, 0x30e0ff, 0xffd428, 0x46e060, 0x5a8cff, 0xff8a20, 0xffffff];

const C_SITE = 0x7a6248;
// the colours of the rooms' dots on the maps, by kind
let RMC = [0x7dff8a, 0xff9a3c, 0xffe060, 0xff7ad0, 0xffffff, 0xc890ff, 0x40e8ff, 0x6aa0ff];
const C_SAND = 0xcdb98a;
const C_SEA = 0x1d3f63, C_PROM = 0xb4ad9f, C_ROAD = 0x8b9099, C_PAVE = 0x5d6169, C_BLD = 0x2a2f38, C_PLAZA = 0x6a645c, C_PARK = 0x2f6b36, C_WATER = 0x2d6a9c, C_FRAME = 0x0c0f15;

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

// what is at a place of the town, as a colour of the map
function M_MAPC(col, wx, wz) {
  if (wx < 0 || wx > WORLD || wz < 0 || wz > WORLD) col = C_SEA;
  else if (wz > BCHZ && wx > BCHX0 && wx < BCHX1) {
    // the beach: planks, sand, the sea, the pier
    col = C_SAND;
    if (wz < BCHW) col = C_PROM;
    else if (wz > 934) col = C_SEA;
    if (wz > BCHW && wx > PIERX - 3 && wx < PIERX + 3) col = C_PROM;
  }
  else if (wx < 8 || wx > WORLD - 8 || wz < 8 || wz > WORLD - 8) col = C_PROM;
  else {
    lx = mod(wx, PITCH); lz = mod(wz, PITCH);
    ax = lx; if (ax > 48) ax = PITCH - ax;
    az = lz; if (az > 48) az = PITCH - az;
    if (ax < HWX[Math.round(wx / PITCH) + 1] || az < HWZ[Math.round(wz / PITCH) + 1]) col = C_ROAD;
    else if (ax < 12 || az < 12) col = C_PAVE;
    else {
      bt = BTY[Math.floor(wz / PITCH) * NBLK + Math.floor(wx / PITCH) + 1];
      col = C_BLD;
      if (bt == 1) col = C_PLAZA;
      else if (bt == 2) col = C_PARK;
      else if (bt == 3) col = C_WATER;
      else if (bt == 4) { col = C_PLAZA; if (Math.abs(lx - 48) < 20 && Math.abs(lz - 48) < 20) col = C_WATER; }
      else if (bt == 5) { col = C_PARK; if ((lx - 48) * (lx - 48) + (lz - 48) * (lz - 48) < 380) col = C_WATER; }
      else if (bt == 6) { col = C_SITE; if (lx > 20 && lx < 50 && lz > 38 && lz < 62) col = C_BLD; }
      else if (bt == 7) { if (lx < 34 && lz > 26 && lz < 46) col = C_PLAZA; }
    }
  }
}

function mkAdd(ax, az, acol, aedge) {
  if (mkN < 20) {
    mkN++;
    MKX[mkN] = ax * 1; MKZ[mkN] = az * 1; MKC[mkN] = acol * 1; MKE[mkN] = aedge * 1;
  }
}

// what the maps mark now: the job's places (or the jobs to take), the garages, the police
function marksNow() {
  let k = 1, c = C_POL0 + 1, col = 0;
  mkN = 0;
  if (msKind == 0) {
    while (k <= 5) { mkAdd(JX[k], JZ[k], BKC[JST[k] - 22], 0); k++; }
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
  // the corner shop, the gun shop, home, the helicopters
  mkAdd(406, 497, 0xa8ffb0, 0); mkAdd(426, 497, 0xc890ff, 0); mkAdd(408, 529, 0xffffff, 0);
  mkAdd(IX[C_X0 + 1], IZ[C_X0 + 1], 0xb8c0c8, 0); mkAdd(IX[C_X0 + 2], IZ[C_X0 + 2], 0xb8c0c8, 0);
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
  let py = 0, px = 0, i = 0, wx = 0, wz = 0, u = 0, v = 0, col = 0, lx = 0, lz = 0, ax = 0, az = 0, bt = 0, k = 1, dx = 0, dz = 0, sz = 1, x0 = 0, y0 = 0, e = 0, a = 0;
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
  k = 1;
  // the marks
  if (S >= 40) sz = 2;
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

// The whole town as a map (north is up), 480 x 270, with everything that is marked.
function mapDraw() {
  let w = 480, h = 270, S = 262, x0 = 109, y0 = 4, pp = WORLD / S;
  let py = 0, px = 0, i = 1, wx = 0, wz = 0, col = 0, lx = 0, lz = 0, ax = 0, az = 0, bt = 0, k = 1, mx = 0, my = 0, a = 0;
  while ($SCREEN.length < w * h) $SCREEN.push(0);
  while (py < h) {
    px = 0;
    wz = (py - y0 + 0.5) * pp;
    while (px < w) {
      col = C_FRAME;
      if (px >= x0 && px < x0 + S && py >= y0 && py < y0 + S) {
        wx = (px - x0 + 0.5) * pp;
        M_MAPC(col, wx, wz);
      }
      $SCREEN[i] = col;
      i++; px++;
    }
    py++;
  }
  // the rooms: a dot each
  while (k <= nRm) {
    mx = Math.floor(x0 + RMX[k] / pp); my = Math.floor(y0 + RMZ[k] / pp);
    col = RMC[RMK[k]];
    $SCREEN[my * w + mx + 1] = col; $SCREEN[my * w + mx + 2] = col; $SCREEN[(my + 1) * w + mx + 1] = col; $SCREEN[(my + 1) * w + mx + 2] = col;
    k++;
  }
  k = 1;
  marksNow();
  while (k <= mkN) {
    mx = Math.floor(x0 + MKX[k] / pp); my = Math.floor(y0 + MKZ[k] / pp);
    py = -2;
    while (py <= 2) {
      px = -2;
      while (px <= 2) {
        col = MKC[k];
        if (py == -2 || py == 2 || px == -2 || px == 2) col = 0x101010;
        $SCREEN[(my + py) * w + mx + px + 1] = col;
        px++;
      }
      py++;
    }
    k++;
  }
  mx = Math.floor(x0 + tgX / pp); my = Math.floor(y0 + tgZ / pp);
  a = plYaw;
  if (plCar > 0) a = VYAW[plCar];
  py = -2;
  while (py <= 2) {
    px = -2;
    while (px <= 2) { $SCREEN[(my + py) * w + mx + px + 1] = 0xffffff; px++; }
    py++;
  }
  k = 3;
  while (k <= 6) {
    py = my + Math.floor(sind(a) * k + 0.5); px = mx + Math.floor(cosd(a) * k + 0.5);
    if (py >= 0 && py < h && px >= 0 && px < w) $SCREEN[py * w + px + 1] = 0xffffff;
    k++;
  }
  $SCREEN_W = w; $SCREEN_H = h;
  $SCREEN_FRAME += 1;
}

function helpText() {
  let s = '유리 도시 v0.3  —  조작\n';
  s = str(s, 'W A S D  걷기 · 운전 (W 가속, S 브레이크·후진, A D 핸들)  ·  Shift 달리기\n');
  s = str(s, 'Space 뛰기(떨어지는 중엔 낙하산) · 사이드 브레이크  ·  F 타기·내리기·쓰기(승강기, 계산대, 침대)\n');
  s = str(s, '총: 1 맨손(주먹) 2 권총 3 기관단총 4 산탄총 5 저격총 · 왼쪽 버튼(E) 쏘기·치기 · 오른쪽 버튼(Q) 조준\n');
  s = str(s, '저격총: 조준하면 조준경(C 배율 4·10배, Shift 숨 참기). 총알은 날아가는 동안 떨어집니다: 초록 표시가 탄착점\n');
  s = str(s, '헬기: W S 앞뒤 · A D 돌기 · Space 올라가기 · Shift 내려가기\n');
  s = str(s, '마우스(화면을 누르면 잡힘, Esc 풀기)·방향키 둘러보기  ·  V 시점  ·  M 지도  ·  P 사진 모드  ·  R 차를 길 위로\n');
  s = str(s, '로비의 승강기: F로 열고 W S(한 층)·A D(다섯 층)로 층을 골라 F. 층 사이는 계단으로도 다닙니다  ·  남쪽 해변: 바다로 걸어 들어가 헤엄\n');
  s = str(s, 'K L 화질(30장 · 15장 · 8장 · 4장/초: 느릴수록 크고 세밀)  ·  Z X 반사 횟수  ·  T 시간 넘기기  ·  G 날씨\n');
  s = str(s, '간판이 켜진 유리문 가게는 들어갈 수 있습니다(지도 M에 점으로 표시)  ·  Backspace 일 그만두기  ·  H 도움말\n');
  s = str(s, '빛기둥에 들어가면 일을 맡습니다: 노랑 퀵 배달 · 주황 택시 · 하늘 경주\n');
  s = str(s, '빨강 경찰 따돌리기 · 분홍 차량 회수 · 초록 정비소(수리, 수배 풀기)');
  return s;
}

// the lines of text, a few times a second
function hudStep(adt) {
  let dt = adt * 1, s = '', s2 = '', k = 0, h = 0, c = 0, d = 0;
  if (tCt > 0) { tCt -= dt; if (tCt <= 0) { tC1 = ''; tC2 = ''; tCn++; } }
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
    if (s != tA1 || s2 != tA2) { tA1 = s; tA2 = s2; tAn++; }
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
        if (msKind != 4 && msKind != 6 && msKind != 8) s2 = str(s2, '  ·  ', Math.round(d), ' m');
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
      else if (plGnd == 0 && plVY < -9) s = 'Space: 낙하산 펴기';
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
      while (k <= 7) {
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
    if (s != tB1 || s2 != tB2) { tB1 = s; tB2 = s2; tBn++; }
    // bottom right: the speed
    s = '';
    if (plCar > 0) {
      s = str(' ', Math.round(Math.abs(VSP[plCar]) * 3.6), ' km/h ');
      if (VTY[plCar] == T_HELI) s = str(' 높이 ', Math.round(VY[plCar]), ' m  · ', s);
    } else if (plY > 2.5) s = str(' 높이 ', Math.round(plY), ' m ');
    if (s != tD) { tD = s; tDn++; }
  }
}
