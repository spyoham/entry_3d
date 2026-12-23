// ============================================================
// The map (M). It shows the world from above, from all of it down to a few streets: first in the colours the
// small map has found (MPC, 4 m a square), then with a ray for every pixel, row by row; what has been found stays
// while the map is moved. The
// wheel (or + and -) goes nearer and farther, dragging (or W A S D) moves it, a click sets the target. To the target
// there is a way along the roads: every square of the grid that has road in it knows how far it is from
// there (NVD; aslant counts as two squares, or the way would cut every corner of the town), so the way from
// anywhere is the way down.
// ============================================================
const MAPW = 960, MAPH = 540, MPFULL = 4.4;
// (the picture is kept in rows of MPLW; a colour that a ray has found is MPOK more than it is, 0 is not known yet)
const MPLW = 1024, MPOK = 16777216;
// the middle of what is shown, metres a pixel (mpX0 mpZ0 mpS0: of what is in the list), the next row that gets its rays
// (MAPH: all have) and how many of them in a frame, 1 when it has to be shown anew, whether the page held the mouse before
let mpX = WORLD / 2, mpZ = WORLD / 2, mpS = MPFULL, mpX0 = 0, mpZ0 = 0, mpS0 = 0, mpR = MAPH, mpN = 4, mpNew = 0, mpLk = 0;
let $SCROLL_Y = 0;
// the mouse: 1 while its button is down, how far it has gone since, where it was; what is said of the place under it, when next
let mpB = 0, mpGo = 0, mpU = 0, mpV = 0, mpT = 0;
let MPL = [], MPM = [];
// the target: 1 when there is one, where; the way to it (nNv points), when it is looked at next, how long it is (m; 0: none)
let tgO = 0, tgtX = 0, tgtZ = 0, nNv = 0, nvT = 0, nvLen = 0;
let NVX = [], NVZ = [], NVD = [], NVQ = [], NVR = [];
let NVO = [1, -1, GW, 0 - GW, GW + 1, GW - 1, 1 - GW, -1 - GW], NVW = [1, 1, 1, 1, 2, 2, 2, 2];
const NAVC = 0xb060ff;
// the names of places: from (ANX0, ANZ0) to (ANX1, ANZ1), the first that fits
let ANX0 = [480, 384, 288, 384, 192, 204, 0, 1056, 960, 1650, 952, 1190, 1196, 560, 226, 98, 694, 1600, 1030, 0, 944];
let ANZ0 = [384, 384, 480, 480, 576, 860, 288, 672, 0, 60, 960, 1092, 1836, 1590, 1392, 1140, 2096, 1440, 1330, 0, 960];
let ANX1 = [576, 480, 384, 480, 384, 756, 960, 1248, 1552, 2236, 1120, 1436, 1552, 654, 694, 204, 838, 2010, 1500, 960, 2304];
let ANZ1 = [480, 480, 576, 576, 768, 990, 384, 976, 976, 946, 1240, 1276, 2166, 1700, 1892, 1232, 2220, 1860, 1790, 960, 2304];
let ANN = ['분수 광장', '거울 광장', '공사장', '가게 골목', '공원', '해수욕장', '운하', '공장 지대', '동쪽 시가지', '공항', '항구', '묘기 공원', '경주장', '섬마을', '섬', '작은 섬', '작은 섬', '산', '농장', '시내', '들판과 숲'];
let RMN = ['편의점', '식당', '카페', '옷 가게', '약국', '총포사', '오락실', '승강기'];

function placeName(ax, az) {
  let k = 1, n = 0, x = ax * 1, z = az * 1, s = '바다';
  while (k <= ANX0.length && n == 0) { if (x >= ANX0[k] && x < ANX1[k] && z >= ANZ0[k] && z < ANZ1[k]) n = k; k++; }
  if (n > 0) { if (n < 20 || landY(x, z) > 0) s = ANN[n]; }
  return s;
}

// ---- the way ----
// is there road in the square c? (each is asked once)
function navRoad(ac) {
  let c = ac - 1, x = (mod(c, GW) + 0.5) * CS, z = (Math.floor(c / GW) + 0.5) * CS, o = 0, k = Math.floor(x / PITCH + 0.5), j = Math.floor(z / PITCH + 0.5), tn = 0, i = 0, f = 0, s = 0, u = 0, v = 0;
  M_TOWN(tn, x, z);
  if (tn == 1) {
    if (j <= 10) { if (Math.abs(z - j * PITCH) < HWZ[j + 1]) o = 1; }
    // (not from the road over the canal down to the street under it)
    if (k <= 16 && (k * PITCH != FLYX || z < FLY0 || z > FLY3)) { if (Math.abs(x - k * PITCH) < HWX[k + 1]) o = 1; }
  } else {
    // (the bridge to the island stands in no list of roads)
    if (Math.abs(z - 1640) < 5 && x > 680 && x < 1024) o = 1;
    i = RGS[ac]; f = i + RGN[ac];
    while (i < f) {
      s = RGI[i]; u = RTX[s] - RSX[s]; v = RTZ[s] - RSZ[s];
      k = ((x - RSX[s]) * u + (z - RSZ[s]) * v) / (u * u + v * v);
      if (k < 0) k = 0;
      if (k > 1) k = 1;
      u = x - RSX[s] - u * k; v = z - RSZ[s] - v * k; k = RSW[s] + 2;
      if (u * u + v * v < k * k && RSK[s] != 3 && RSK[s] != 4) o = 1;
      i++;
    }
  }
  if (Math.abs(x - WORLD / 2) > WORLD / 2 - CS || Math.abs(z - WORLD / 2) > WORLD / 2 - CS) o = 0;
  return o;
}
// the square with road in it that is nearest to (x, z), no more than 15 squares off (0: none)
function navNear(ax, az) {
  let i = Math.floor(clampW(ax) / CS), j = Math.floor(clampW(az) / CS), r = 0, u = 0, v = 0, c = 0, best = 0, bd = 1000;
  v = -15;
  while (v <= 15) {
    u = -15;
    while (u <= 15) {
      if (i + u >= 0 && i + u < GW && j + v >= 0 && j + v < GW) {
        c = (j + v) * GW + i + u + 1; r = u * u + v * v;
        if (r < bd && NVR[c] == 1) { bd = r; best = c; }
      }
      u++;
    }
    v++;
  }
  return best;
}
function navSet() {
  let c = 1, h = 1, t = 1, k = 0, n = 0, d = 0;
  if (NVR.length == 0) { while (c <= NCELL) { NVR.push(navRoad(c)); NVD.push(0); NVQ.push(0); c++; } }
  c = 1;
  while (c <= NCELL) { NVD[c] = 1000000; c++; }
  c = navNear(tgtX, tgtZ);
  if (c > 0) {
    NVD[c] = 0; NVQ[1] = c; t = 2;
    while (h != t) {
      c = NVQ[h]; h = mod(h, NCELL) + 1; d = NVD[c]; k = 1;
      while (k <= 8) {
        n = c + NVO[k];
        if (NVR[n] == 1 && d + NVW[k] < NVD[n]) { NVD[n] = d + NVW[k]; NVQ[t] = n; t = mod(t, NCELL) + 1; }
        k++;
      }
    }
  }
  nvT = 0;
}
function navAdd(ax, az) {
  nNv++;
  if (NVX.length < nNv) { NVX.push(0); NVZ.push(0); }
  NVX[nNv] = ax * 1; NVZ[nNv] = az * 1;
}
// the way from where he is now
function navPath() {
  let c = navNear(tgX, tgZ), n = 0, k = 0, b = 0, bd = 0, go = 1, was = 1;
  nNv = 0; nvLen = 0;
  if (c > 0) {
    if (NVD[c] < 1000000) {
      navAdd(tgX, tgZ);
      while (go == 1 && nNv < 1500) {
        navAdd((mod(c - 1, GW) + 0.5) * CS, (Math.floor((c - 1) / GW) + 0.5) * CS);
        // (straight on as long as that is no longer than another way)
        k = 0; b = 0; bd = NVD[c];
        while (k <= 8 && b == 0) { if (k > 0) was = k; n = c + NVO[was]; if (NVD[n] + NVW[was] <= bd) b = n; k++; }
        nvLen += 8; if (was > 4) nvLen += 3.3;
        if (b > 0) c = b; else go = 0;
      }
      navAdd(tgtX, tgtZ);
      // (the corners of the squares rounded off)
      go = 0;
      while (go < 3) {
        k = 2;
        while (k < nNv) { NVX[k] = (NVX[k - 1] + 2 * NVX[k] + NVX[k + 1]) / 4; NVZ[k] = (NVZ[k - 1] + 2 * NVZ[k] + NVZ[k + 1]) / 4; k++; }
        go++;
      }
    }
  }
}
function tgtSet(ax, az) {
  tgO = 1; tgtX = clampW(ax); tgtZ = clampW(az);
  floorAt(tgtX, tgtZ, 0.5);
  bkSet(12, tgtX, tgtZ, 30, 1.3);
  navSet(); navPath();
}
function tgtOff() { tgO = 0; nNv = 0; nvLen = 0; bkOff(12); }
// how far it still is (m): along the road, or as the crow flies
function tgtDist() {
  let d = Math.sqrt((tgX - tgtX) * (tgX - tgtX) + (tgZ - tgtZ) * (tgZ - tgtZ));
  if (nvLen > d && gFly == 0) { if (plCar == 0) d = nvLen; else if (VTY[plCar] != T_HELI && VTY[plCar] != T_PLANE) d = nvLen; }
  return d;
}
// once a step
function tgtStep(adt) {
  if (tgO == 1) {
    nvT -= adt;
    if (nvT <= 0) { nvT = 0.4; navPath(); }
    if (Math.abs(tgX - tgtX) < 11 && Math.abs(tgZ - tgtZ) < 11) { tgtOff(); say('목표 지점에 도착했습니다', 2.5); }
  }
}

// ---- the picture ----
// the world's colour at (x, z) as it looks from above; fp: how much of it a pixel covers; sh 1: with shadows
function mapCol(ax, az, afp, ash) {
  let x = ax * 1, z = az * 1, t = cast(x, 900, z, 0.00001, -1, 0.00001, 900, 0), r = 0, g = 0, b = 0, q = 0;
  surf(x, 900, z, 0.00001, -1, 0.00001, t, afp);
  // (what is upright to the light from the north-west is brighter; water, that mirrors, is blue; a thing that glows, in its colour)
  q = 1.25 + 0.9 * (0 - SF[4] - SF[6]); if (q < 0.5) q = 0.5;
  r = SF[7] * q + SF[10] * 0.2; g = SF[8] * q + SF[11] * 0.2; b = SF[9] * q + SF[12] * 0.2;
  if (hitP == 0 && SF[13] > 0.015 && SF[7] < 0.09) { r += 0.02; g += 0.09; b += 0.19; }
  if (ash * 1 == 1) { if (occl(x - 0.05, 900.06 - t, z - 0.05, -0.5145, 0.686, -0.5145, 220) == 1) { r = r * 0.5; g = g * 0.52; b = b * 0.6; } }
  if (r > 1) r = 1;
  if (g > 1) g = 1;
  if (b > 1) b = 1;
  return (Math.floor(Math.sqrt(r) * 250) * 256 + Math.floor(Math.sqrt(g) * 250)) * 256 + Math.floor(Math.sqrt(b) * 250) + 1;
}
// The list for the place and the scale of now: what it held is moved (or stretched), the rest is what the
// squares of the small map know.
function mapFit() {
  let y = 0, x = 0, i = 0, wx = 0, wz = 0, col = 0, a = 0, u = 0, v = 0, q = mpS / mpS0, same = 0, u0 = 0;
  if (mpS == mpS0) same = 1;
  u0 = (mpX - mpX0) / mpS0 + MAPW / 2 + (0.5 - MAPW / 2) * q;
  while (y < MAPH) { i = y * MPLW + 1; x = 0; while (x < MAPW) { MPM[i] = MPL[i]; i++; x++; } y++; }
  y = 0;
  while (y < MAPH) {
    i = y * MPLW + 1; x = 0; wz = mpZ + (y - MAPH / 2 + 0.5) * mpS; wx = mpX + (0.5 - MAPW / 2) * mpS;
    v = Math.floor((mpZ - mpZ0) / mpS0 + MAPH / 2 + (y - MAPH / 2 + 0.5) * q); u = u0;
    while (x < MAPW) {
      col = 0;
      if (u >= 0 && u < MAPW && v >= 0 && v < MAPH) { col = MPM[v * MPLW + Math.floor(u) + 1]; if (same == 0 && col >= MPOK) col -= MPOK; }
      if (col == 0) {
        if (wx > 0 && wx < WORLD && wz > 0 && wz < WORLD) {
          a = Math.floor(wz / MPS) * MPN + Math.floor(wx / MPS) + 1; col = MPC[a];
          if (col == 0 && mqN < MQMAX) { mqN++; MPQ[mqN] = a; }
        } else col = MPOK + C_SEA;
      }
      MPL[i] = col;
      i++; x++; wx += mpS; u += q;
    }
    y++;
  }
  mpX0 = mpX; mpZ0 = mpZ; mpS0 = mpS; mpR = 0;
}
// a row's rays: a pixel each, where none has been yet
function mapFine(ay) {
  let y = ay * 1, i = y * MPLW + 1, x = 0, wx = mpX + (0.5 - MAPW / 2) * mpS, wz = mpZ + (y - MAPH / 2 + 0.5) * mpS;
  while (x < MAPW) { if (MPL[i] < MPOK) MPL[i] = MPOK + mapCol(wx, wz, mpS * 0.8, 1); i++; x++; wx += mpS; }
}
// a mark: a square of 2 n + 1 pixels with a dark (or bright) edge
function mapDot(ax, az, an, acol, aedge) {
  let x = Math.floor((ax - mpX) / mpS + MAPW / 2), y = Math.floor((az - mpZ) / mpS + MAPH / 2), n = an * 1, u = 0, v = 0 - n, col = 0;
  if (x > n && x < MAPW - n - 1 && y > n && y < MAPH - n - 1) {
    while (v <= n) {
      u = 0 - n;
      while (u <= n) { col = acol * 1; if (Math.abs(u) == n || Math.abs(v) == n) col = aedge * 1; $SCREEN[(y + v) * MAPW + x + u + 1] = col; u++; }
      v++;
    }
  }
}
// a line of the map, three pixels wide
function mapLine(ax0, az0, ax1, az1, acol) {
  let x0 = (ax0 - mpX) / mpS + MAPW / 2, y0 = (az0 - mpZ) / mpS + MAPH / 2, x1 = (ax1 - mpX) / mpS + MAPW / 2, y1 = (az1 - mpZ) / mpS + MAPH / 2, k = -1;
  if (Math.max(x0, x1) > 0 && Math.min(x0, x1) < MAPW && Math.max(y0, y1) > 0 && Math.min(y0, y1) < MAPH) {
    while (k <= 1) { lineDraw(x0 + k, y0, x1 + k, y1, acol); lineDraw(x0, y0 + k, x1, y1 + k, acol); k++; }
  }
}
function mapShow() {
  let i = 0, n = MAPW * MAPH, k = 1, a = plYaw, u = 2, s = 0, x = 0, y = 0, c = 0;
  while ($SCREEN.length < n) $SCREEN.push(0);
  while (y < MAPH) {
    i = y * MPLW; k = y * MAPW; x = 1;
    while (x <= MAPW) {
      c = MPL[i + x];
      if (c >= MPOK) c -= MPOK; else if (c == 0) c = C_BLD;
      $SCREEN[k + x] = c;
      x++;
    }
    y++;
  }
  mvW = MAPW; mvH = MAPH; mmW = 0; mmY = 100000;
  if (mpS < 2) u = 3;
  k = 2;
  while (k <= nNv) { mapLine(NVX[k - 1], NVZ[k - 1], NVX[k], NVZ[k], NAVC); k++; }
  k = 1;
  while (k <= nRm) { mapDot(RMX[k], RMZ[k], u - 1, RMC[RMK[k]], 0x101010); k++; }
  marksNow();
  k = 1;
  while (k <= mkN) { mapDot(MKX[k], MKZ[k], u + 1, MKC[k], 0x101010); k++; }
  if (tgO == 1) { mapDot(tgtX, tgtZ, 7, NAVC, 0xffffff); mapDot(tgtX, tgtZ, 1, 0xffffff, 0xffffff); }
  // he himself: an arrow head
  if (plCar > 0) a = VYAW[plCar];
  s = 9 * mpS;
  mapDot(tgX, tgZ, 4, 0xffffff, 0x101010);
  mapLine(tgX, tgZ, tgX + cosd(a) * s * 1.8, tgZ + sind(a) * s * 1.8, 0xffffff);
  $SCREEN_W = MAPW; $SCREEN_H = MAPH;
  $SCREEN_FRAME += 1;
}

// what is at the place under the mouse
function mapSay(ax, az) {
  let x = ax * 1, z = az * 1, k = 1, s = ' ', d = 0, bd = 7 * mpS;
  if (bd < 4) bd = 4;
  while (k <= nRm) { d = Math.abs(RMX[k] - x) + Math.abs(RMZ[k] - z); if (d < bd) { bd = d; s = RMN[RMK[k]]; } k++; }
  k = 1;
  while (k <= 11) { d = Math.abs(JX[k] - x) + Math.abs(JZ[k] - z); if (d < bd) { bd = d; s = JNM[k]; } k++; }
  k = C_X0 + 1;
  while (k <= C_CL0) { d = Math.abs(IX[k] - x) + Math.abs(IZ[k] - z); if (d < bd && IMS[k] > 0 && VKD[k] == CK_FREE) { bd = d; s = TYNM[VTY[k]]; } k++; }
  if (s != ' ') s = str(' (', s, ')');
  d = Math.sqrt((x - tgX) * (x - tgX) + (z - tgZ) * (z - tgZ));
  s = str(' 지도  ·  ', placeName(x, z), s, '  ·  여기서 ', Math.round(d), ' m ');
  if (tgO == 1) { s = str(s, ' ·  목표까지 ', Math.round(tgtDist())); s = str(s, ' m '); }
  if (s != tB1) { tB1 = s; tBn++; }
}

function mapOpen() {
  let i = MPL.length;
  gMode = 2; mvRound = 0; mpLk = $M_LOCK; $M_LOCK = 0; $SCROLL_Y = 0; picOk = 0;
  while (i < MPLW * MAPH) { MPL.push(0); MPM.push(0); i++; }
  // (what stood there may have gone since)
  i = 1;
  while (i <= MPLW * MAPH) { MPL[i] = 0; i++; }
  if (mpS < MPFULL - 0.1) { mpX = tgX; mpZ = tgZ; }
  mpX0 = mpX; mpZ0 = mpZ; mpS0 = mpS;
  if (tgO == 1) navPath();
  mpNew = 2; mpB = 2; mpT = 0;
  tB1 = ' 지도 ';
  tB2 = ' 휠·E Q 확대·축소  ·  끌기·W A S D 옮기기  ·  누르기: 목표 찍기(목표를 누르면 지움)  ·  Space 내 위치  ·  M 닫기 ';
  if (god == 1) tB2 = str(tB2, ' ·  T 마우스 자리로 순간 이동 ');
  tBn++;
  tA1 = str(' 번 돈 ₩ ', fmtN(stEarn), '  ·  끝낸 일 ', stJobs, '  ·  유리 조각 ', gemN, '/', nGem, ' ');
  tA2 = str(' 쏜 총알 ', stShots, '  ·  턴 계산대 ', stRob, '  ·  터진 차 ', stBoom, '  ·  붙잡힘 ', stBust, '  ·  가장 높았던 수배 ', heatTop, ' '); tAn++;
  tD = ''; tDn++;
}

// back to the game
function mapClose() { gMode = 1; hudT = 0; if (mpLk == 1) $M_LOCK = 1; }
// the god: he (and what he drives) is where the mouse is
function mapJump() {
  let x = mpX + (mpU - MAPW / 2) * mpS, z = mpZ + (mpV - MAPH / 2) * mpS, c = plCar;
  if (x > 4 && x < WORLD - 4 && z > 4 && z < WORLD - 4) {
    godPut(x, 900 - cast(x, 900, z, 0.00001, -1, 0.00001, 900, 0), z);
    mapClose();
  }
}

// one frame of the map
function mapStep(adt) {
  let dt = adt * 1, u = Math.round((mouseX() + 240) * 2), v = Math.round((135 - mouseY()) * 2), z = 0, x = 0, y = 0, dx = 0, dz = 0, t0 = 0;
  // nearer and farther: the place under the mouse stays where it is
  z = 0 - $SCROLL_Y; $SCROLL_Y = 0;
  if (key(69) || key(187) || key(107)) z -= 6 * dt;
  if (key(81) || key(189) || key(109)) z += 6 * dt;
  if (u < 0 || u > MAPW || v < 0 || v > MAPH) { u = MAPW / 2; v = MAPH / 2; }
  if (z != 0) {
    x = mpX + (u - MAPW / 2) * mpS; y = mpZ + (v - MAPH / 2) * mpS;
    if (z > 0) mpS = mpS * (1 + 0.25 * z); else mpS = mpS / (1 - 0.25 * z);
    if (mpS > MPFULL) mpS = MPFULL;
    if (mpS < 0.1) mpS = 0.1;
    mpX = x - (u - MAPW / 2) * mpS; mpZ = y - (v - MAPH / 2) * mpS;
  }
  // (whole pixels, so that what is there can stay)
  y = Math.ceil(700 * dt);
  if (key(68) || key(39)) dx += y;
  if (key(65) || key(37)) dx -= y;
  if (key(83) || key(40)) dz += y;
  if (key(87) || key(38)) dz -= y;
  if (key(32)) { mpX = tgX; mpZ = tgZ; }
  // the mouse: a drag moves the map, a press without one is a click
  if (mouseDown()) {
    if (mpB == 0) { mpB = 1; mpGo = 0; }
    else if (mpB == 1) {
      mpGo += Math.abs(u - mpU) + Math.abs(v - mpV);
      if (mpGo > 6) { dx -= u - mpU; dz -= v - mpV; }
    }
  } else {
    if (mpB == 1 && mpGo <= 6) {
      x = mpX + (u - MAPW / 2) * mpS; y = mpZ + (v - MAPH / 2) * mpS;
      if (tgO == 1 && Math.abs(x - tgtX) < 9 * mpS && Math.abs(y - tgtZ) < 9 * mpS) tgtOff();
      else if (x > 0 && x < WORLD && y > 0 && y < WORLD) tgtSet(x, y);
      mpNew = 1;
    }
    mpB = 0;
  }
  mpU = u; mpV = v;
  mpX += dx * mpS; mpZ += dz * mpS;
  // (the edge of the world does not go past the middle)
  mpX = clampW(mpX); mpZ = clampW(mpZ);
  instBucket();
  if (mqN > 0) { mapLook(); mpNew = 2; }
  if (mpX != mpX0 || mpZ != mpZ0 || mpS != mpS0) mpNew = 2;
  if (mpNew == 2) mapFit();
  if (mpR < MAPH) {
    // (a picture that is being moved has less time for its rays)
    t0 = timer(); y = mpN; x = 0;
    if (mpNew == 2) y = Math.ceil(mpN * 0.4);
    if (y > MAPH - mpR) y = MAPH - mpR;
    while (x < y) { mapFine(mpR + x); x++; }
    mpR += y; mpNew = 1;
    t0 = (timer() - t0) / y;
    if (t0 > 0) { x = Math.floor(0.007 / t0); if (x < 1) x = 1; if (x > mpN * 2) x = mpN * 2; if (x > 60) x = 60; mpN = x; }
  }
  if (mpNew > 0) mapShow();
  mpNew = 0;
  mpT -= dt;
  if (mpT <= 0) { mpT = 0.15; mapSay(mpX + (u - MAPW / 2) * mpS, mpZ + (v - MAPH / 2) * mpS); }
}
