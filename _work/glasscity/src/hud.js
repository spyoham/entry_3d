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
  else if (wx < 8 || wx > WORLD - 8 || wz < 8 || wz > WORLD - 8) col = C_PROM;
  else {
    lx = mod(wx, PITCH); lz = mod(wz, PITCH);
    ax = lx; if (ax > 48) ax = PITCH - ax;
    az = lz; if (az > 48) az = PITCH - az;
    if (ax < 8 || az < 8) col = C_ROAD;
    else if (ax < 12 || az < 12) col = C_PAVE;
    else {
      bt = BTY[Math.floor(wz / PITCH) * NBLK + Math.floor(wx / PITCH) + 1];
      col = C_BLD;
      if (bt == 1) col = C_PLAZA;
      else if (bt == 2) col = C_PARK;
      else if (bt == 3) col = C_WATER;
      else if (bt == 4) { col = C_PLAZA; if (Math.abs(lx - 48) < 20 && Math.abs(lz - 48) < 20) col = C_WATER; }
      else if (bt == 5) { col = C_PARK; if ((lx - 48) * (lx - 48) + (lz - 48) * (lz - 48) < 380) col = C_WATER; }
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
  let s = '유리 도시 v0.1  —  조작\n';
  s = str(s, 'W A S D  걷기 · 운전 (W 가속, S 브레이크·후진, A D 핸들)\n');
  s = str(s, 'Shift 달리기  ·  Space 사이드 브레이크  ·  F 차 타기·내리기\n');
  s = str(s, '마우스(화면을 누르면 잡힘, Esc 풀기)나 방향키: 둘러보기\n');
  s = str(s, 'V 시점  ·  M 지도  ·  P 사진 모드(멈추고 다듬기)  ·  R 차를 길 위로\n');
  s = str(s, 'Z X 반사 횟수  ·  T 시간 넘기기  ·  G 날씨 바꾸기  ·  Backspace 일 그만두기  ·  H 도움말\n');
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
    if (plCar == 0) s2 = str(' 체력 ', Math.round(plHP), ' ');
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
        d = Math.sqrt((tgX - msTX) * (tgX - msTX) + (tgZ - msTZ) * (tgZ - msTZ));
        if (msKind != 4) s2 = str(s2, '  ·  ', Math.round(d), ' m');
      }
      if (heat > 0 && bustT > 0.5) s2 = '경찰이 붙었습니다! 움직이세요';
    } else if (heat > 0) {
      s = '경찰을 따돌리세요: 멀리 달아나거나, 초록 빛기둥의 정비소에서 새로 칠하기';
      if (escT > 1) s2 = str('따돌리는 중…  ', Math.floor(9 + 3 * heat - escT) + 1, '초');
      if (bustT > 0.5) s2 = '경찰이 붙었습니다! 움직이세요';
    } else if (plCar == 0) {
      c = carAtHand();
      if (c > 0) s = str('F: ', TYNM[VTY[c]], ' 타기');
    } else if (VHP[plCar] <= 0) s = '차가 고장났습니다. F로 내려 다른 차를 구하세요';
    if (s == '' && msKind == 0) {
      k = 1;
      while (k <= 7) {
        if (Math.abs(tgX - JX[k]) < 30 && Math.abs(tgZ - JZ[k]) < 30) s = str(JNM[k], ': 빛기둥 안에 서면 됩니다');
        k++;
      }
    }
    if (s != '') s = str(' ', s, ' ');
    if (s2 != '') s2 = str(' ', s2, ' ');
    if (s != tB1 || s2 != tB2) { tB1 = s; tB2 = s2; tBn++; }
    // bottom right: the speed
    s = '';
    if (plCar > 0) s = str(' ', Math.round(Math.abs(VSP[plCar]) * 3.6), ' km/h ');
    if (s != tD) { tD = s; tDn++; }
  }
}
