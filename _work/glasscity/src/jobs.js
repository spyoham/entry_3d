// ============================================================
// Money, the police, the jobs, the garages.
//
// The police: what the player does wrong adds to `offence`; from it comes the level of the chase
// (heat, 0 to 5), and with the level the number of police cars after him. They lose him when none
// has been near for a while; they catch him when he stands still with one beside him.
//
// A job is taken by going into its beacon: 1 parcels, 2 taxi, 3 race, 4 drawing the police off,
// 5 fetching a car. Markers 6 and 7 are the garages, 8 to 11 the jobs outside the town (wild.js).
// ============================================================
let JX = [414, 569.5, 300, 774.5, 150, 665.5, 236, 1206, 1296, 2062, 960];
let JZ = [486.5, 440, 678.5, 200, 294.5, 620, 872.9, 1190, 2166, 890, 1236];
let JST = [26, 29, 25, 23, 24, 27, 27, 23, 25, 28, 26];
let JNM = ['퀵 배달', '택시 영업', '거리 경주', '경찰 따돌리기', '차량 회수', '정비소', '정비소', '묘기 대회', '서킷 경주', '하늘길 비행', '섬 바퀴 보트'];
// the races: crossings to pass, (i, j) pairs; RCS where each race starts in RC, RCN how many crossings
let RC = [4, 7, 6, 7, 6, 4, 3, 4, 3, 6, 1, 6, 1, 8, 4, 8, 4, 7,
  4, 7, 8, 7, 8, 2, 5, 2, 5, 5, 2, 5, 2, 9, 4, 9, 4, 7,
  4, 7, 9, 7, 9, 1, 1, 1, 1, 9, 4, 9, 4, 7];
let RCS = [1, 19, 37], RCN = [9, 9, 7], RBEST = [0, 0, 0];
let RCNM = ['공원 한 바퀴', '도심 일주', '바닷가 크게 한 바퀴'];
// how many police cars are after the player at each level
let HEATN = [1, 2, 3, 4, 6];

let money = 500, heat = 0, offence = 0, escT = 0, bustT = 0, heatTop = 0, polNear = 999, polT = 0, garT = 0;
// the job in hand: which (0 none), how far along, seconds left, where to, and what each job counts
let msKind = 0, msStage = 0, msT = 0, msTX = 0, msTZ = 0, msLen = 0, msCargo = 100, msN = 0, msCp = 0, msCourse = 0, msPar = 0;
let msClock = 0, msFreeze = 0, msOut = 0, msSeen = 0, msCool = 0, msTxt = '';
// 1 when the player has been outside every beacon since the last job (a job that ends in a beacon does not begin again at once)
let msArm = 1;
let stJobs = 0, stEarn = 0, stRaces = 0, stBust = 0;
// the words in the middle of the screen: what, for how long, and a number that changes with each new one
let tC1 = '', tC2 = '', tCt = 0, tCn = 0;

function say(atext, asecs) {
  tC1 = atext; tC2 = ''; tCt = asecs * 1; tCn++;
}
function say2(atext, amore, asecs) {
  tC1 = atext; tC2 = amore; tCt = asecs * 1; tCn++;
}

function crime(apts) {
  if (god == 0) offence += apts * 1;
}

function markers() {
  let k = 1;
  while (k <= 11) {
    if (k < 6 || k > 7) { if (msKind == 0) bkSet(k, JX[k], JZ[k], JST[k], 0.75); else bkOff(k); }
    k++;
  }
  bkSet(6, JX[6], JZ[6], JST[6], 0.55); bkSet(7, JX[7], JZ[7], JST[7], 0.55);
}

// ---------------- the police ----------------
function heatStep(adt) {
  let dt = adt * 1, lv = 0, want = 0, count = 0, patrols = 0, near = 999, c = C_POL0 + 1, dx = 0, dz = 0, d = 0, k = 0;
  if (evPed == 1) crime(1.6);
  if (evPolHit > 3) crime(1.3);
  if (evCarHit > 7) crime(0.35);
  if (offence >= 1) lv = 1;
  if (offence >= 3) lv = 2;
  if (offence >= 6.5) lv = 3;
  if (offence >= 11) lv = 4;
  if (offence >= 17) lv = 5;
  if (lv > heat) {
    heat = lv; escT = 0;
    say(str('수배 ', lv, '단계: 경찰이 쫓아옵니다'), 3);
  }
  if (heat > heatTop) heatTop = heat;
  if (heat > 0) want = HEATN[heat];
  if (polT > 0) polT -= dt;
  // (first those that are already after him are counted)
  while (c <= C_POL0 + NPOL) {
    if (VKD[c] == CK_POL && VPU[c] == 1) count++;
    c++;
  }
  c = C_POL0 + 1;
  while (c <= C_POL0 + NPOL) {
    k = VKD[c];
    dx = IX[c] - tgX; dz = IZ[c] - tgZ; d = Math.sqrt(dx * dx + dz * dz);
    if (k == CK_POL) {
      if (heat > 0) {
        if (VPU[c] == 0 && count < want) { VPU[c] = 1; VMD[c] = 0; VKO[c] = 0; count++; }
        if (VPU[c] == 1) {
          if (d > 340 && polT <= 0) {
            trafSpawn(c, tgX, tgZ, 90, 210, T_POLICE, CK_POL);
            if (spOk == 1) { VPU[c] = 1; polT = 2; }
          } else if (d < near) near = d;
        }
      } else {
        // nobody to chase: back on patrol (two stay about, the others drive off and are gone)
        if (VPU[c] == 1) { VPU[c] = 0; VMD[c] = 1; }
        patrols++;
        if (patrols > 2 && d > 170) { carHide(c); patrols--; }
        else if (d > 320) trafSpawn(c, tgX, tgZ, 120, 270, T_POLICE, CK_POL);
      }
    } else if (k == CK_NONE) {
      if (heat > 0) {
        if (count < want && polT <= 0) {
          trafSpawn(c, tgX, tgZ, 80, 190, T_POLICE, CK_POL);
          if (spOk == 1) { VPU[c] = 1; count++; polT = 2.5; }
        }
      } else if (patrols < 2 && polT <= 0) {
        trafSpawn(c, tgX, tgZ, 120, 270, T_POLICE, CK_POL);
        if (spOk == 1) { patrols++; polT = 1; }
      }
    } else if (k == CK_FREE) {
      // a police car the player left standing is taken away when he is gone
      if (d > 220) carHide(c);
    }
    c++;
  }
  polNear = near;
  barOn = 0;
  if (heat > 0) {
    barOn = 1;
    // a long chase gets worse
    if (near < 35) offence += 0.06 * dt;
    if (near > 75 + 12 * heat) escT += dt;
    else { escT -= dt * 2; if (escT < 0) escT = 0; }
    if (escT > 9 + 3 * heat) {
      heat = 0; offence = 0; escT = 0; bustT = 0;
      say('경찰을 따돌렸습니다. 수배가 풀렸습니다', 3.5);
    }
    if (plCar == 0 && near < 6) bustT += dt * 2;
    else if (plCar > 0 && tgSp < 2.5 && near < 7.5) bustT += dt;
    else { bustT -= dt * 0.5; if (bustT < 0) bustT = 0; }
  } else {
    bustT = 0;
    if (offence > 0) { offence -= 0.012 * dt; if (offence < 0) offence = 0; }
  }
}

// the player is set down somewhere on foot, with nobody after him
function setDown(ax, az) {
  let c = C_POL0 + 1;
  if (plCar > 0) carLeave();
  floorClear(); lfOn = 0; ragOff(plRag); plRag = 0; hdDrop(0);
  plX = ax * 1; plZ = az * 1; plVX = 0; plVZ = 0; plHP = 100; plHurt = 9;
  plY = 0; plVY = 0; plGnd = 1; plSw = 0; plChute = 0;
  xtOff(1);
  IX[I_PLAYER] = plX; IY[I_PLAYER] = 0; IZ[I_PLAYER] = plZ; IMS[I_PLAYER] = MESH_MAN_S;
  tgX = plX; tgZ = plZ; tgVX = 0; tgVZ = 0; tgSp = 0;
  heat = 0; offence = 0; escT = 0; bustT = 0;
  while (c <= C_POL0 + NPOL) {
    if (VKD[c] == CK_POL) carHide(c);
    c++;
  }
}

// ---------------- the jobs ----------------
function msEnd() {
  bkOff(1); bkOff(2); bkOff(3);
  rgOn = 0; rgAll(ST_TARGET);
  if (msKind == 8) snEnd();
  wildEnd();
  if (QST[NPED] == 5 || QST[NPED] == 6) { QST[NPED] = 0; IMS[NCAR + NPED] = 0; }
  msKind = 0; msStage = 0; msCool = 3; msFreeze = 0; msArm = 0;
  markers();
}

function msWin(apay, awhat) {
  let pay = Math.round(apay * 1);
  money += pay; stEarn += pay; stJobs++;
  say2(str('임무 완료!  +₩', pay), awhat, 4.5);
  msEnd();
}

function msFail(awhy) {
  if (msKind != 0) {
    say(str('임무 실패: ', awhy), 4);
    msEnd();
  }
}

// a place at a kerb for a job, with no car standing on it -> rkX rkZ rkD, msLen (how far it is from (ax, az))
function jobSpot(ax, az, admin, admax) {
  let tries = 0, ok = 0, dx = 0, dz = 0;
  while (ok == 0 && tries < 12) {
    tries++;
    rndKerb(ax, az, admin, admax);
    ok = clearAt(0, rkX, rkZ, 7);
  }
  dx = rkX - ax; dz = rkZ - az;
  msLen = Math.sqrt(dx * dx + dz * dz);
}

// the next fare: somebody waits on the pavement
function taxiNext() {
  let i = NCAR + NPED, d = 0;
  jobSpot(tgX, tgZ, 150, 380);
  d = rkD;
  msTX = rkX; msTZ = rkZ; msStage = 1; msT = msLen / 8 + 24;
  pedDress(NPED);
  IX[i] = rkX - DZV[d + 1] * 3; IZ[i] = rkZ + DXV[d + 1] * 3; IMS[i] = MESH_MAN_S;
  ICS[i] = cosd(d * 90 - 90); ISN[i] = sind(d * 90 - 90);
  QST[NPED] = 5;
  bkSet(1, msTX, msTZ, 29, 0.8);
  msTxt = str('택시 영업 (손님 ', msN + 1, '/4): 손님을 태우세요');
}

function raceMarks() {
  let b = RCS[msCourse] + (msCp - 1) * 2;
  msTX = RC[b] * PITCH; msTZ = RC[b + 1] * PITCH;
  bkSet(1, msTX, msTZ, 25, 1.4);
  if (msCp < RCN[msCourse]) bkSet(2, RC[b + 2] * PITCH, RC[b + 3] * PITCH, 28, 0.9); else bkOff(2);
  msTxt = str('거리 경주 "', RCNM[msCourse], '": 하늘색 빛기둥 ', msCp, '/', RCN[msCourse]);
}

function msStart(akind) {
  let kind = akind * 1, k = 0, b = 0, len = 0, x = 0, z = 0, ty = 0;
  if (kind == 3 && plCar > 0) { if (VTY[plCar] == T_HELI || VTY[plCar] >= T_PLANE) k = 1; }
  if (kind == 3 && (plCar == 0 || k == 1)) {
    if (msCool <= 0) { say('거리 경주: 차를 타고 오세요', 2.5); msCool = 3; }
  } else {
    msKind = kind; msStage = 1; msCargo = 100; msN = 0; msOut = 0; msClock = 0; msSeen = 0; msFreeze = 0;
    markers();
    k = 0;
    if (kind > 8) wildStart(kind);
    else if (kind == 1) {
      jobSpot(tgX, tgZ, 200, 460);
      msTX = rkX; msTZ = rkZ; msT = msLen / 8 + 30;
      bkSet(1, msTX, msTZ, 26, 1);
      msTxt = '퀵 배달: 노란 빛기둥에서 물건을 받으세요';
      say('퀵 배달을 맡았습니다', 2.5);
    } else if (kind == 2) {
      if (plCar > 0 && VTY[plCar] == T_TAXI) {
        // (already in a taxi: that one will do)
        if (plCar != C_S1) {
          carPlace(C_S1, IX[plCar], IZ[plCar], VYAW[plCar], T_TAXI, CK_PLAY, IST[plCar]);
          VY[C_S1] = VY[plCar]; IY[C_S1] = VY[plCar]; VVX[C_S1] = VVX[plCar]; VVZ[C_S1] = VVZ[plCar]; VHP[C_S1] = VHP[plCar]; IDM[C_S1] = IDM[plCar]; VAW[C_S1] = 1;
          carHide(plCar);
          plCar = C_S1;
        }
        say('택시 영업을 시작합니다', 2.5);
        taxiNext();
      } else {
        carPlace(C_S1, JX[2], JZ[2] + 12, 90, T_TAXI, CK_FREE, ST_PAINT + 1);
        msStage = 0; msT = 50; msTX = JX[2]; msTZ = JZ[2] + 12;
        bkSet(1, msTX, msTZ, 29, 0.45);
        msTxt = '택시 영업: 주황 빛기둥의 택시에 타세요';
        say('택시 영업을 맡았습니다', 2.5);
      }
    } else if (kind == 3) {
      msCourse = mod(stRaces, 3) + 1; stRaces++;
      msCp = 1; msFreeze = 3.3;
      // the time to beat, from the length of the way
      b = RCS[msCourse]; len = Math.abs(RC[b] * PITCH - tgX) + Math.abs(RC[b + 1] * PITCH - tgZ);
      k = 1;
      while (k < RCN[msCourse]) {
        len += (Math.abs(RC[b + 2] - RC[b]) + Math.abs(RC[b + 3] - RC[b + 1])) * PITCH;
        b += 2; k++;
      }
      msPar = Math.round(len / 19 + RCN[msCourse] * 2);
      msT = msPar * 1.5 + 3.3;
      raceMarks();
    } else if (kind == 4) {
      if (offence < 6.5) offence = 6.5;
      msT = 240;
      msTxt = '경찰 따돌리기: 수배가 풀릴 때까지 달아나세요';
      say('미끼가 되어 경찰을 끌어내세요', 3);
    } else {
      jobSpot(tgX, tgZ, 260, 520);
      ty = T_SPORT;
      if (rnd() < 0.35) ty = T_VAN;
      carPlace(C_S2, rkX, rkZ, rkD * 90, ty, CK_FREE, ST_PAINT + Math.floor(rnd() * N_PAINT));
      msTX = rkX; msTZ = rkZ; msT = msLen / 7 + 50;
      bkSet(1, msTX, msTZ, 24, 0.45);
      msTxt = str('차량 회수: 분홍 빛기둥의 ', TYNM[ty], '를 찾아 타세요');
      say('차량 회수를 맡았습니다', 2.5);
    }
  }
}

function msStep(adt) {
  let dt = adt * 1, k = 1, dx = 0, dz = 0, d2 = 0, pay = 0, tip = 0, i = 0, t = 0, at = 0;
  if (msCool > 0) msCool -= dt;
  if (msKind == 0) {
    // free: into a beacon to take its job
    while (k <= 11) {
      dx = tgX - JX[k]; dz = tgZ - JZ[k];
      if (k < 6 || k > 7) { if (dx * dx + dz * dz < 16 && plY < roadY(JX[k], JZ[k], 0) + 3) at = k; }
      k++;
    }
    if (at > 7) at++;
    if (at == 0) msArm = 1;
    else if (msArm == 1 && msCool <= 0 && tgSp < 5) msStart(at);
  } else {
    msClock += dt;
    if (msFreeze > 0) { msFreeze -= dt; msClock = 0; if (msFreeze <= 0) say('출발!', 1.2); }
    msT -= dt;
    dx = tgX - msTX; dz = tgZ - msTZ; d2 = dx * dx + dz * dz;
    if (msKind == 1) {
      if (msStage == 1) {
        if (d2 < 26 && tgSp < 3) {
          jobSpot(msTX, msTZ, 260, 620);
          msTX = rkX; msTZ = rkZ; msStage = 2; msT = msLen / 9 + 24; msCargo = 100;
          bkSet(1, msTX, msTZ, 26, 1);
          msTxt = '퀵 배달: 물건을 노란 빛기둥까지 배달하세요';
          say('물건을 실었습니다. 깨지지 않게 조심!', 2.5);
        }
      } else {
        if (evCrash > 5) { msCargo -= evCrash * 1.6; if (msCargo < 10) msCargo = 10; }
        if (d2 < 26 && tgSp < 3) msWin((80 + msLen * 0.45) * msCargo / 100 + msT * 2, str('배달 완료 (물건 상태 ', Math.round(msCargo), '%)'));
      }
    } else if (msKind == 2) {
      if (plCar != C_S1 && msStage > 0) msOut += dt; else msOut = 0;
      if (msStage == 0) {
        if (plCar == C_S1) { say('택시 영업을 시작합니다', 2.5); taxiNext(); }
      } else if (msStage == 1) {
        if (plCar == C_S1 && d2 < 34 && tgSp < 1.2) {
          QST[NPED] = 6; IMS[NCAR + NPED] = 0;
          jobSpot(msTX, msTZ, 240, 560);
          msTX = rkX; msTZ = rkZ; msStage = 2; msT = msLen / 9 + 26; msCargo = 100;
          bkSet(1, msTX, msTZ, 29, 1);
          msTxt = str('택시 영업 (손님 ', msN + 1, '/4): 손님을 주황 빛기둥까지');
          say('손님이 탔습니다', 2);
        }
      } else {
        if (evCrash > 4) { msCargo -= 22; if (msCargo < 0) msCargo = 0; say('손님이 놀랐습니다 (팁이 줄어듭니다)', 2); }
        if (plCar == C_S1 && d2 < 34 && tgSp < 1.2) {
          pay = Math.round(25 + msLen * 0.24); tip = Math.round(pay * 0.5 * msCargo / 100);
          money += pay + tip; stEarn += pay + tip; msN++;
          // the passenger gets out and walks off
          i = NCAR + NPED;
          IX[i] = rkX - DZV[rkD + 1] * 3; IZ[i] = rkZ + DXV[rkD + 1] * 3; IMS[i] = MESH_MAN_S;
          k = 1;
          while (k < NPED) {
            if (QST[k] == 0) { IX[NCAR + k] = IX[i]; IZ[NCAR + k] = IZ[i]; IMS[NCAR + k] = MESH_MAN_S; IST[NCAR + k] = IST[i]; ISC[NCAR + k] = ISC[i]; IIS[NCAR + k] = IIS[i]; QST[k] = 1; pedHome(k); k = NPED; }
            k++;
          }
          QST[NPED] = 0; IMS[i] = 0;
          if (msN >= 4) msWin(120, str('요금 ₩', pay, ' + 팁 ₩', tip, ' · 네 손님을 모두 태웠습니다'));
          else { say(str('요금 ₩', pay, ' + 팁 ₩', tip), 2.5); taxiNext(); }
        }
      }
      if (msKind == 2) {
        if (msOut > 12) msFail('택시를 떠났습니다');
        else if (VHP[C_S1] <= 0) msFail('택시가 고장났습니다');
      }
    } else if (msKind == 3) {
      if (msFreeze <= 0) {
        if (d2 < 130) {
          msCp++;
          if (msCp > RCN[msCourse]) {
            t = Math.round(msClock * 10) / 10;
            pay = 200; msTxt = '동메달';
            if (t <= msPar * 1.2) { pay = 350; msTxt = '은메달'; }
            if (t <= msPar) { pay = 600; msTxt = '금메달'; }
            if (RBEST[msCourse] == 0 || t < RBEST[msCourse]) RBEST[msCourse] = t;
            msWin(pay, str(RCNM[msCourse], ' ', t, '초 · ', msTxt));
          } else raceMarks();
        }
        if (plCar == 0) msOut += dt; else msOut = 0;
        if (msKind == 3 && msOut > 10) msFail('차에서 내렸습니다');
      }
    } else if (msKind == 4) {
      if (heat > 0) msSeen = 1;
      if (msSeen == 1 && heat == 0) msWin(450 + 70 * heatTop, '경찰을 모두 따돌렸습니다');
    } else if (msKind >= 9) wildStep(dt, d2);
    else if (msKind >= 6) extraJobs(dt, d2);
    else if (msKind == 5) {
      if (VHP[C_S2] <= 0) msFail('차가 망가졌습니다');
      else if (msStage == 1) {
        if (plCar == C_S2) {
          msStage = 2; crime(1.2);
          msTX = JX[5]; msTZ = JZ[5];
          dx = tgX - msTX; dz = tgZ - msTZ; msLen = Math.sqrt(dx * dx + dz * dz);
          msT = msLen / 8 + 40;
          bkSet(1, msTX, msTZ, 24, 1);
          msTxt = '차량 회수: 차를 분홍 빛기둥(의뢰인)까지 가져가세요';
          say('경보가 울립니다! 흠집 없이 가져가세요', 3);
        }
      } else {
        if (plCar != C_S2) msOut += dt; else msOut = 0;
        if (msOut > 20) msFail('차를 두고 떠났습니다');
        else if (plCar == C_S2 && d2 < 34 && tgSp < 1.5) {
          pay = 180 + VHP[C_S2] * 3.2;
          carLeave();
          carHide(C_S2);
          msWin(pay, str('차를 넘겼습니다 (차체 ', Math.round(VHP[C_S2]), '%)'));
        }
      }
    }
    if (msKind != 0 && msT <= 0) msFail('시간이 다 됐습니다');
  }
}

// ---------------- the garages ----------------
function garageStep(adt) {
  let dt = adt * 1, g = 6, dx = 0, dz = 0, c = plCar, cost = 0, spray = 0, s = 0;
  if (garT > 0) garT -= dt;
  else if (c > 0 && tgSp < 1.5) {
    while (g <= 7) {
      dx = tgX - JX[g]; dz = tgZ - JZ[g];
      if (dx * dx + dz * dz < 22) {
        if (VHP[c] < 99) cost = 40 + Math.round((100 - VHP[c]) * 2);
        if (heat > 0 && polNear > 45) { cost += 120; spray = 1; }
        if (cost > 0) {
          if (money >= cost) {
            money -= cost; VHP[c] = 100; IDM[c] = 1;
            if (spray == 1) {
              if (VTY[c] != T_TAXI && VTY[c] != T_POLICE) {
                s = ST_PAINT + Math.floor(rnd() * N_PAINT);
                if (s == IST[c]) s = ST_PAINT + mod(s - ST_PAINT + 3, N_PAINT);
                IST[c] = s;
              }
              heat = 0; offence = 0; escT = 0; bustT = 0;
              say2(str('정비소: 고치고 새로 칠했습니다  −₩', cost), '수배가 풀렸습니다', 3.5);
            } else say(str('정비소: 다 고쳤습니다  −₩', cost), 3);
          } else say(str('정비소: 돈이 모자랍니다 (₩', cost, ')'), 3);
          garT = 5;
        } else if (heat > 0) { say('정비소: 경찰이 보고 있어 칠할 수 없습니다', 2.5); garT = 4; }
      }
      g++;
    }
  }
}

// caught, or knocked out: what it costs and where the player wakes up
function fateStep(adt) {
  let dt = adt * 1, fine = 0;
  if (god == 1) { evHurt = 0; evFall = 0; plHP = 100; bustT = 0; }
  if (evHurt > 0) { plHP -= evHurt * 2.6; say('차에 치였습니다!', 1.5); }
  else if (evFall > 12) { plHP -= (evFall - 12) * 5.5; plHurt = 0; shake = 0.4; say('높은 데서 떨어져 다쳤습니다', 1.5); }
  else if (plHurt > 6 && plHP < 100) { plHP += 2 * dt; if (plHP > 100) plHP = 100; }
  if (bustT > 3) {
    fine = Math.round(money * 0.15);
    if (fine < 50) fine = 50;
    if (fine > money) fine = money;
    money -= fine; stBust++;
    msFail('검거되었습니다');
    setDown(304, 202.5);
    yaw = 90;
    // (what he carried is taken from him)
    if (WOWN[1] + WOWN[2] + WOWN[3] > 0) {
      WOWN[1] = 0; WOWN[2] = 0; WOWN[3] = 0; WAMMO[1] = 0; WAMMO[2] = 0; WAMMO[3] = 0; wpn = 0;
      say2(str('검거되었습니다. 벌금 ₩', fine), '총을 모두 압수당하고 경찰서 앞에서 풀려났습니다', 4.5);
    } else say2(str('검거되었습니다. 벌금 ₩', fine), '경찰서 앞에서 풀려났습니다', 4.5);
  } else if (plHP <= 0) {
    fine = Math.round(money * 0.1);
    money -= fine;
    msFail('다쳤습니다');
    setDown(500, 586.5);
    yaw = 0;
    say(str('병원에서 깨어났습니다. 치료비 ₩', fine), 4.5);
  }
}
