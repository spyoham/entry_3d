// ============================================================
// The jobs outside the town (jobs.js has those in it): 8 a contest of leaps on the stunt ground, 9 a
// race of laps against four rivals, 10 a round flight, 11 a round with a boat. Their markers are the
// 8th to the 11th; as kinds of jobs (msKind) they are 9 to 12.
// ============================================================
// the rounds: places to pass, (x, z) pairs - from ARS, ARN of them (1 the flight, 2 the boat)
let AR = [2080, 200, 1530, 480, 480, 480, 420, 2120, 372, 1664, 1240, 1500, 1790, 1650, 2080, 500,
  860, 1300, 740, 1640, 480, 1395, 300, 1100, 160, 1240, 600, 1200, 905, 1229];
let ARS = [1, 17], ARN = [8, 7];
// the rivals: the point of the track each heads for (counted on over the laps), how fast each is at heart
let RVI = [0, 0, 0, 0], RVS = [0.9, 0.94, 0.985, 1.03];
let rcI = 0, rcPos = 1, wcPts = 0, wcProp = 0, wcRag = 0;
let PLN = ['1위', '2위', '3위', '4위', '5위'];

// how fast one may take the track's bend at the point i (from how much it turns over the next ones)
function trackBend(ai) {
  let n = TKX.length, i = mod(ai - 1, n) + 1, j = mod(ai + 1, n) + 1, k = mod(ai + 3, n) + 1;
  let ax = TKX[j] - TKX[i], az = TKZ[j] - TKZ[i], bx = TKX[k] - TKX[j], bz = TKZ[k] - TKZ[j], la = Math.sqrt(ax * ax + az * az) + 0.01, lb = Math.sqrt(bx * bx + bz * bz) + 0.01;
  let s = Math.abs((ax * bz - az * bx) / (la * lb)) * 2 / (la + lb);
  return Math.sqrt(12 / (s + 0.0022));
}
// a rival, one step
function aiRace(ac, adt) {
  let c = ac * 1, r = c - C_RC0, n = TKX.length, i = RVI[r], dx = 0, dz = 0, d = 0, vt = 80, k = 0, v = VSP[c], lat = 0, fwd = 0, o = 0, b = 0;
  // (each keeps to its own line, a little beside the middle)
  o = r * 1.7 - 4.2;
  dx = 100; k = 0;
  while (dx * dx + dz * dz > 0 && k < 4) {
    i = mod(RVI[r], n) + 1; b = mod(i, n) + 1;
    lat = TKX[b] - TKX[i]; fwd = TKZ[b] - TKZ[i]; d = Math.sqrt(lat * lat + fwd * fwd) + 0.01;
    dx = TKX[i] - fwd / d * o - IX[c]; dz = TKZ[i] + lat / d * o - IZ[c];
    d = 6 + v * 0.42;
    if (dx * dx + dz * dz < d * d || dx * lat + dz * fwd < 0) { RVI[r]++; k++; } else k = 4;
  }
  k = 0;
  while (k < 9) {
    // (what the bends ahead allow, with the way there to brake in)
    d = trackBend(RVI[r] + k - 1); d = Math.sqrt(d * d + 13 * k * 9);
    if (d < vt) vt = d;
    k += 2;
  }
  vt = vt * RVS[r];
  // (those far ahead of the player ease off a little, those behind push on)
  if (RVI[r] > rcI + 12) vt = vt * 0.93;
  if (RVI[r] < rcI - 12) vt = vt * 1.06;
  if (msFreeze > 0) vt = 0;
  steerTo(c, dx, dz, vt, adt);
}
// a driver heads for the place (dx, dz) from him at the speed vt; when he is stuck he backs out
function steerTo(ac, adx, adz, avt, adt) {
  let c = ac * 1, dx = adx * 1, dz = adz * 1, vt = avt * 1, dt = adt * 1, v = VSP[c], ty = VTY[c], lock = 0, lk = 0, ste = 0, thr = 0, hb = 0;
  let fwd = dx * ICS[c] + dz * ISN[c], lat = dz * ICS[c] - dx * ISN[c];
  M_LOCKDEG(lock, v, ty);
  ste = atand(TYB[ty] * 2 * lat / (dx * dx + dz * dz + 0.01)) / lock;
  if (fwd < 0) { ste = 1; if (lat < 0) ste = -1; if (vt > 6) vt = 6; }
  if (ste > 1) ste = 1;
  if (ste < -1) ste = -1;
  thr = (vt - v) * 0.4;
  if (thr > 1) thr = 1;
  if (thr < -1) thr = -1;
  if (VREV[c] > 0) { VREV[c] -= dt; thr = -0.8; ste = 0 - ste; }
  else if (vt < 1) { thr = 0; hb = 1; VSTK[c] = 0; }
  else if (Math.abs(v) < 1) { VSTK[c] += dt; if (VSTK[c] > 1.5) { VSTK[c] = 0; VREV[c] = 1.2; } } else VSTK[c] = 0;
  carStep(c, thr, ste, hb, dt);
}

// ---- the traffic outside the town: a car on the segment VNI of a road, VDR 4 towards its end, 5 back ----
function landSpawn(ac, aty) {
  let c = ac * 1, ty = aty * 1, s = Math.floor(rnd() * nRs) + 1, x = (RSX[s] + RTX[s]) * 0.5, z = (RSZ[s] + RTZ[s]) * 0.5, dx = x - tgX, dz = z - tgZ, d = dx * dx + dz * dz, ux = 0, uz = 0;
  if (RSK[s] == 1 && d > 10000 && d < 78000) {
    if (clearAt(c, x, z, 15) == 1) {
      ux = RTX[s] - RSX[s]; uz = RTZ[s] - RSZ[s]; VDR[c] = 4;
      if (rnd() < 0.5) { ux = 0 - ux; uz = 0 - uz; VDR[c] = 5; }
      d = 1 / Math.sqrt(ux * ux + uz * uz); ux = ux * d; uz = uz * d; d = RSW[s] * 0.5;
      carPlace(c, x - uz * d, z + ux * d, ang(ux, uz), ty, CK_TRAF, rndPaint(ty));
      VNI[c] = s; VAW[c] = 1; VTV[c] = 13 + rnd() * 6; VVX[c] = ux * 10; VVZ[c] = uz * 10; VSP[c] = 10; VLN[c] = 0; VLW[c] = 0;
    }
  }
}
function aiLand(ac, adt) {
  let c = ac * 1, s = VNI[c], d = 9 - VDR[c] * 2, x0 = RSX[s], z0 = RSZ[s], x1 = RTX[s], z1 = RTZ[s], ux = 0, uz = 0, l = 0, p = 0, o = RSW[s] * 0.5, v = VSP[c], vt = VTV[c], dx = 0, dz = 0, n = 0;
  if (d < 0) { x0 = x1; z0 = z1; x1 = RSX[s]; z1 = RSZ[s]; }
  ux = x1 - x0; uz = z1 - z0; l = Math.sqrt(ux * ux + uz * uz); ux = ux / l; uz = uz / l;
  // (how far along it he is; he looks at a place in his lane a little way ahead)
  p = (IX[c] - x0) * ux + (IZ[c] - z0) * uz;
  if (p > l - 2) {
    // on to the next one - or, where the road ends, round and back
    n = s + d; dx = 9;
    if (n > 0 && n <= nRs) { if (RSK[n] == 1) { if (d > 0) dx = Math.abs(RSX[n] - x1) + Math.abs(RSZ[n] - z1); else dx = Math.abs(RTX[n] - x1) + Math.abs(RTZ[n] - z1); } }
    if (dx < 1) VNI[c] = n; else VDR[c] = 9 - VDR[c];
  }
  p += 6 + v * 0.5;
  if (p > l) p = l;
  dx = x0 + ux * p - uz * o - IX[c]; dz = z0 + uz * p + ux * o - IZ[c];
  // slower where the road turns, and behind others
  l = Math.abs(dz * ICS[c] - dx * ISN[c]) / Math.sqrt(dx * dx + dz * dz + 0.01) * 2.2;
  if (l > 0.65) l = 0.65;
  vt = vt * (1 - l);
  if (VOB[c] < vt) vt = VOB[c];
  steerTo(c, dx, dz, vt, adt);
}

function tourMark() {
  let b = ARS[msKind - 10] + msCp * 2 - 2, n = ARN[msKind - 10];
  msTX = AR[b]; msTZ = AR[b + 1];
  bkSet(1, msTX, msTZ, 25, 2.4);
  if (msCp < n) bkSet(2, AR[b + 2], AR[b + 3], 28, 1.6); else bkOff(2);
  if (msKind == 11) msTxt = str('하늘길: 하늘색 빛기둥 옆을 지나세요 ', msCp, '/', n); else msTxt = str('섬 바퀴: 하늘색 빛기둥으로 ', msCp, '/', n);
}
// a vehicle c of a kind set down for the job, and the player in it
function jobRide(ac, ax, az, ayaw, aty, ast) {
  if (plCar > 0) carLeave();
  carPlace(ac, ax, az, ayaw, aty, CK_FREE, ast);
  carEnter(ac); yaw = ayaw * 1; pitch = -10; camIdle = 9;
  tgX = ax * 1; tgZ = az * 1; plX = tgX; plZ = tgZ; plY = VY[ac];
}
function wildStart(akind) {
  let k = 1, n = TKX.length, i = 0, ty = 0;
  if (plCar > 0) ty = VTY[plCar];
  if (akind == 9) {
    wcPts = 0; wcProp = stProp; msT = 100; msTX = 1296; msTZ = 1160;
    msTxt = '묘기 대회: 뛰어오르고, 돌고, 부수세요';
    say2('묘기 대회', '점프 1 m에 1점, 한 바퀴에 30점, 넘어뜨린 물건 하나에 3점  ·  동 80 · 은 200 · 금 400', 6);
    if (plCar == 0) jobRide(C_S2, 1204, 1184, 0, T_JEEP, ST_PAINT);
  } else if (akind == 10) {
    // the grid: two and two behind the line, the player last
    while (k <= 4) {
      i = mod(n - 1 - k, n) + 1;
      carPlace(C_RC0 + k, TKX[i], TKZ[i] + mod(k, 2) * 5 - 2.5, ang(TKX[mod(i, n) + 1] - TKX[i], TKZ[mod(i, n) + 1] - TKZ[i]), T_RACER, CK_RACE, ST_PAINT + k * 2 - 1);
      RVI[k] = n - 1; VAW[C_RC0 + k] = 1;
      k++;
    }
    i = n - 5;
    jobRide(C_S2, TKX[i], TKZ[i], ang(TKX[i + 1] - TKX[i], TKZ[i + 1] - TKZ[i]), T_RACER, ST_PAINT);
    rcI = n - 1; rcPos = 5; msFreeze = 3.5; msT = 420; msTX = TKX[1]; msTZ = TKZ[1];
    msTxt = '서킷 경주';
    say2('서킷 경주: 세 바퀴', '경쟁자는 네 명입니다. 준비…', 3.3);
  } else {
    msCp = 1;
    if (akind == 11) {
      if (ty != T_PLANE && ty != T_HELI) jobRide(C_S2, 2080, 900, -90, T_PLANE, ST_PAINT + 4);
      msT = 330; say2('하늘길: 섬과 산을 돌아오는 비행', 'W 엔진 · Space 기수 올리기 · Shift 내리기 · A D 기울이기  ·  시속 90 km가 넘으면 뜹니다', 7);
    } else {
      if (ty != T_BOAT) jobRide(C_S2, 892, 1240, 180, T_BOAT, ST_PAINT + 4);
      msT = 170; say2('섬 바퀴: 보트로 바다를 한 바퀴', 'W 가속 · A D 방향', 4);
    }
    tourMark();
  }
}
function wildStep(adt, ad2) {
  let k = 1, n = TKX.length, i = 0, t = 0, lap = 0, dx = 0, dz = 0, pay = 0, u = 0;
  if (msKind == 9) {
    t = Math.floor(wcPts + (stProp - wcProp) * 3);
    msTxt = str('묘기 대회: ', t, '점  (동 80 · 은 200 · 금 400)');
    if (msT <= 0.1) {
      if (t < 80) msFail(str(t, '점: 80점은 넘어야 합니다'));
      else {
        pay = 250; msTxt = '동메달';
        if (t >= 200) { pay = 500; msTxt = '은메달'; }
        if (t >= 400) { pay = 1000; msTxt = '금메달'; }
        msWin(pay, str('묘기 대회 ', t, '점 · ', msTxt));
      }
    }
  } else if (msKind == 10) {
    // how far the player has come: the farthest of the next points he is near
    k = 1; t = 0;
    while (k <= 7) {
      i = mod(rcI + k - 1, n) + 1; dx = TKX[i] - tgX; dz = TKZ[i] - tgZ;
      if (dx * dx + dz * dz < 380) t = k;
      k++;
    }
    rcI += t;
    rcPos = 1; k = 1;
    while (k <= 4) { if (RVI[k] - 2 > rcI) rcPos++; k++; }
    lap = Math.floor((rcI - n) / n) + 1;
    if (lap < 1) lap = 1;
    i = mod(rcI + 8, n) + 1; msTX = TKX[i]; msTZ = TKZ[i];
    msTxt = str('서킷 경주: ', lap, '/3 바퀴  ·  ', PLN[rcPos]);
    if (rcI >= n * 4) {
      pay = 150;
      if (rcPos <= 3) pay = 2000 - rcPos * 500;
      msWin(pay, str('서킷 경주 ', PLN[rcPos], '  ·  ', Math.floor(msClock), '초'));
    } else if (VHP[C_S2] <= 0) msFail('차가 망가졌습니다');
    if (plCar == 0) msOut += adt; else msOut = 0;
    if (msKind == 10 && msOut > 12) msFail('차에서 내렸습니다');
  } else if (msKind > 10) {
    t = 500;
    // (from the air it is enough to pass by)
    if (msKind == 11) t = 4200;
    if (ad2 < t && plCar > 0) {
      msCp++; u = msKind - 10;
      if (msCp > ARN[u]) {
        if (msKind == 11) msWin(1100 + msT * 3, '섬과 산을 돌아 무사히 돌아왔습니다'); else msWin(600 + msT * 4, '바다를 한 바퀴 돌았습니다');
      } else { tourMark(); say(str(msCp - 1, '/', ARN[u]), 1); }
    }
    if (plCar == 0) msOut += adt; else msOut = 0;
    if (msKind > 10 && msOut > 25) msFail('탈것을 두고 떠났습니다');
  }
}
// the rivals out of the way when a race is over
function wildEnd() {
  let k = 1;
  if (msKind == 10) while (k <= 4) { if (VKD[C_RC0 + k] == CK_RACE) VKD[C_RC0 + k] = CK_FREE; k++; }
}
