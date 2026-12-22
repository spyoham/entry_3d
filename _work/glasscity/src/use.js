// ============================================================
// The places where F does something (lifts, counters, a bed, a wardrobe, drink machines), the
// shards of glass to find, and the two jobs that go with them: the shooting range (6) and the
// helicopter taxi (7).
// ============================================================
// the place at hand (0: none); shards found; seconds until the range's targets stand up again
let useI = 0, gemN = 0, rgT = 0, useT = 0;
// seconds a coffee still works; how long a gun has been held on somebody behind a till; tills emptied
let cafT = 0, robT = 0, stRob = 0;
// where a helicopter's fares wait and want to go: the tower's roof, the square of the mirror ball,
// the top of the building site, the square with the pool
// (in the square with the mirror ball beside the pad: the other helicopter stands on it)
let LSX = [455, 441.5, 323, 528], LSY = [96.3, 0, 18, 0], LSZ = [504, 406, 530, 404];
let LSNM = ['유리탑 옥상', '거울 공 광장', '공사장 꼭대기', '분수 광장'];
let hjA = 0, hjB = 0;
// the rifle's job (8): six delivery drones gone astray, to be brought down from the tower's roof.
// Each flies a small round (its middle DRX DRY DRZ, DRR across); DRS 0 gone, 1 flying, 2 falling (DRV: how fast)
const NDR = 6;
let DRX = [0, 0, 0, 0, 0, 0], DRY = [0, 0, 0, 0, 0, 0], DRZ = [0, 0, 0, 0, 0, 0], DRR = [0, 0, 0, 0, 0, 0], DRS = [0, 0, 0, 0, 0, 0], DRV = [0, 0, 0, 0, 0, 0];
let drN = 0, snPay = 0, snY = 0, stDrone = 0;

// which place is at hand; what it offers (for the bottom line)
function useFind() {
  let k = 1, best = 0, bd = 3.3, dx = 0, dz = 0, d = 0;
  if (plCar == 0) {
    while (k <= nUse) {
      dx = plX - UX[k]; dz = plZ - UZ[k];
      if (dx < 2 && dx > -2 && dz < 2 && dz > -2 && Math.abs(plY - UY[k]) < 1.2) {
        d = dx * dx + dz * dz;
        if (d < bd) { bd = d; best = k; }
      }
      k++;
    }
  }
  useI = best;
}
function useText() {
  let k = UK[useI], s = '';
  if (k == U_LIFT) { if (UB[useI] > plY) s = 'F: 승강기 (위로)'; else s = 'F: 승강기 (아래로)'; }
  else if (k == U_STORE) s = 'F: 도시락 사 먹기  ₩40 (체력 +45)';
  else if (k == U_VEND) s = 'F: 음료 뽑아 마시기  ₩15 (체력 +14)';
  else if (k == U_GUNS) s = str('총포사 — 1 권총 ₩', WCOST[1], ' · 2 기관단총 ₩', WCOST[2], ' · 3 산탄총 ₩', WCOST[3], ' · 4 방탄복 ₩400 · 5 저격총 ₩', WCOST[4], '  (가진 총은 탄약)');
  else if (k == U_RANGE) s = 'F: 사격 연습  ₩50 (45초, 맞힌 만큼 상금 · 권총을 빌려 줍니다)';
  else if (k == U_BED) s = 'F: 자기 (8시간 뒤, 체력 회복)';
  else if (k == U_WARD) s = 'F: 옷 갈아입기';
  else if (k == 8) s = 'F: 헬기 택시 일 맡기';
  else if (k == U_SNIPE) s = 'F: 저격 의뢰 맡기 — 고장 나 떠도는 드론 여섯 대 (저격총이 없으면 빌려 줍니다)';
  else if (k == U_DINER) s = 'F: 국밥 한 그릇  ₩60 (체력 +70)';
  else if (k == U_CAFE) s = 'F: 커피 한 잔  ₩25 (90초 동안 더 빨리 달립니다)';
  else if (k == U_CLOTH) s = 'F: 새 옷으로 갈아입기  ₩30';
  else if (k == U_PHARM) s = 'F: 구급약  ₩120 (체력 모두 회복)';
  else if (k == U_ARCADE) s = 'F: 오락 한 판  ₩10';
  else if (k == U_ICE) s = 'F: 아이스크림  ₩20 (체력 +25)';
  else if (k == U_LIFT2) {
    if (lfOn == 0) s = str('F: 승강기 — 로비', '  ·  ', fbUp(UA[useI]), '개 층');
    else {
      s = '승강기  ';
      if (lfSel > 1) s = str(s, '◀ ', liftName(lfSel - 1), '   ');
      s = str(s, '[ ', liftName(lfSel), ' ]');
      if (lfSel < liftMax(lfB)) s = str(s, '   ', liftName(lfSel + 1), ' ▶');
    }
    if (lfOn == 0 && FBRY[UA[useI]] > 0) s = str(s, '  ·  옥상');
  }
  // (a gun in hand, at a till)
  if (wpn > 0 && (k == U_STORE || (k >= U_DINER && k <= U_ARCADE))) s = str(s, '  ·  총을 겨누고 있으면 계산대를 텁니다');
  return s;
}

function rgUp() {
  let k = Math.floor(rnd() * nTg) + 1, n = 0;
  while (n < nTg && PM[TGP[k]] == ST_TARGET) { k = mod(k, nTg) + 1; n++; }
  PM[TGP[k]] = ST_TARGET;
}
function rgAll(astyle) {
  let k = 1;
  while (k <= nTg) { PM[TGP[k]] = astyle * 1; k++; }
}

// the next fare of the helicopter taxi: from one landing place to another
function hjNext() {
  let k = 1, bd = BIG, dx = 0, dz = 0, d = 0, near = 1;
  while (k <= 4) {
    dx = tgX - LSX[k]; dz = tgZ - LSZ[k]; d = dx * dx + dz * dz;
    if (d < bd) { bd = d; near = k; }
    k++;
  }
  hjA = mod(near + Math.floor(rnd() * 3), 4) + 1;
  hjB = mod(hjA + Math.floor(rnd() * 3), 4) + 1;
  msStage = 1; msTX = LSX[hjA]; msTZ = LSZ[hjA];
  dx = tgX - msTX; dz = tgZ - msTZ;
  msT = Math.sqrt(dx * dx + dz * dz) / 14 + 70;
  bkSet(1, msTX, msTZ, 29, 1.2); IY[I_BK0 + 1] = LSY[hjA];
  msTxt = str('헬기 택시 (손님 ', msN + 1, '/3): ', LSNM[hjA], '에 내려 손님을 태우세요');
}

// F at the place at hand
function useDo() {
  let k = UK[useI], s = 0;
  if (k == U_LIFT2) {
    if (lfOn == 1) liftGo(); else liftOpen();
  } else if (k == U_LIFT) {
    plX = UA[useI]; plY = UB[useI]; plZ = UC[useI]; plVX = 0; plVZ = 0; plVY = 0; plGnd = 1;
    IX[I_PLAYER] = plX; IY[I_PLAYER] = plY; IZ[I_PLAYER] = plZ;
    tgX = plX; tgZ = plZ; camD = 1.2; useT = 0.8;
    say(str('승강기: ', Math.round(plY), ' m'), 1.5);
  } else if (k == U_STORE || k == U_VEND || k == U_ICE) {
    s = 40;
    if (k == U_VEND) s = 15;
    if (k == U_ICE) s = 20;
    if (plHP >= 100) say('지금은 배가 부릅니다', 1.5);
    else if (money < s) say('돈이 모자랍니다', 1.5);
    else {
      money -= s; plHP += s * 1.1 + 1;
      if (k == U_ICE) { plHP += 2; stIce++; }
      if (plHP > 100) plHP = 100;
      if (k == U_STORE) say('도시락을 먹었습니다  −₩40', 2);
      else if (k == U_ICE) say('아이스크림을 먹었습니다  −₩20', 2);
      else say('음료를 마셨습니다  −₩15', 2);
    }
  } else if (k == U_GUNS) say('숫자 키 1 2 3 4 5 로 고릅니다', 2);
  else if (k == U_SNIPE) {
    if (msKind != 0) say('하던 일을 먼저 끝내세요', 2);
    else {
      msKind = 8; msStage = 1; msN = 0; msT = 210; msOut = 0; msClock = 0; msFreeze = 0; msTX = plX; msTZ = plZ;
      markers();
      snStart();
      msTxt = '드론 격추: 옥상 가장자리에서 저격총으로 드론 여섯 대를 떨어뜨리세요 (오른쪽 버튼 조준경 · C 배율 · Shift 숨 참기)';
      say2('저격 의뢰', '지도(M)의 빨간 점이 드론입니다. 초록 표시를 드론에 맞추고 쏘세요', 5);
    }
  }
  else if (k == U_RANGE) {
    if (msKind != 0) say('하던 일을 먼저 끝내세요', 2);
    else if (money < 50) say('돈이 모자랍니다 (₩50)', 2);
    else {
      money -= 50;
      msKind = 6; msStage = 1; msN = 0; msT = 45; msOut = 0; msClock = 0; msFreeze = 0; msTX = plX; msTZ = plZ;
      markers();
      rgOn = 1; rgAll(ST_TDOWN); rgUp(); rgUp();
      msTxt = '사격 연습: 불이 켜진 과녁을 맞히세요 (왼쪽 버튼·E 쏘기, 오른쪽 버튼·Q 조준)';
      say('시작!', 1.2);
    }
  } else if (k == U_BED) {
    if (heat > 0) say('경찰이 쫓는 동안은 잘 수 없습니다', 2);
    else if (msKind != 0) say('일을 하는 중에는 잘 수 없습니다', 2);
    else {
      todH += 8;
      if (todH >= 24) todH -= 24;
      plHP = 100;
      say2('푹 잤습니다', str('지금은 ', Math.floor(todH), '시 · 체력이 모두 돌아왔습니다'), 3.5);
    }
  } else if (k == U_WARD) {
    IST[I_PLAYER] = ST_CLOTH + mod(IST[I_PLAYER] - ST_CLOTH + 1, N_CLOTH);
    say('옷을 갈아입었습니다', 1.2);
  } else if (k == U_DINER) {
    if (plHP >= 100) say('지금은 배가 부릅니다', 1.5);
    else if (money < 60) say('돈이 모자랍니다', 1.5);
    else {
      money -= 60; plHP += 70;
      if (plHP > 100) plHP = 100;
      say('국밥을 먹었습니다  −₩60', 2);
    }
  } else if (k == U_CAFE) {
    if (money < 25) say('돈이 모자랍니다', 1.5);
    else { money -= 25; cafT = 90; say2('커피를 마셨습니다  −₩25', '90초 동안 더 빨리 달립니다 (Shift)', 2.5); }
  } else if (k == U_CLOTH) {
    if (money < 30) say('돈이 모자랍니다', 1.5);
    else {
      money -= 30;
      IST[I_PLAYER] = ST_CLOTH + mod(IST[I_PLAYER] - ST_CLOTH + 1, N_CLOTH);
      say('새 옷으로 갈아입었습니다  −₩30', 1.5);
    }
  } else if (k == U_PHARM) {
    if (plHP >= 100) say('다친 데가 없습니다', 1.5);
    else if (money < 120) say('돈이 모자랍니다 (₩120)', 1.5);
    else { money -= 120; plHP = 100; say('구급약을 썼습니다  −₩120', 2); }
  } else if (k == U_ARCADE) {
    if (money < 10) say('돈이 모자랍니다', 1.5);
    else {
      money -= 10;
      s = rnd();
      if (s < 0.04) { money += 100; say2('오락 한 판: 최고 기록!', '상품권 +₩100', 2.5); }
      else if (s < 0.22) { money += 25; say2('오락 한 판: 잘했습니다', '상품권 +₩25', 2); }
      else say('오락 한 판: 아깝네요  −₩10', 1.5);
    }
  } else if (k == 8) {
    if (msKind != 0) say('하던 일을 먼저 끝내세요', 2);
    else {
      msKind = 7; msN = 0; msOut = 0; msClock = 0; msFreeze = 0;
      markers();
      hjNext();
      say2('헬기 택시를 맡았습니다', '헬기: W S 앞뒤 · A D 돌기 · Space 올라가기 · Shift 내려가기', 5);
    }
  }
}

// the two jobs' steps (from msStep); d2: how far (squared) from the job's place
function extraJobs(adt, ad2) {
  let dt = adt * 1, d2 = ad2 * 1, pay = 0, dx = 0, dz = 0, c = plCar, ok = 0;
  if (msKind == 6) {
    if (evShotTg > 0) { msN += evShotTg; rgUp(); if (evShotTg > 1) rgUp(); }
    if (d2 > 30) msFail('사격장을 떠났습니다');
    else if (msT <= 0) {
      pay = msN * 12;
      if (msN >= 20) pay += 200;
      if (msN == 0) msFail('하나도 못 맞혔습니다');
      else msWin(pay, str('과녁 ', msN, '개'));
    }
  } else if (msKind == 8) {
    drStep(dt);
    msN = drN;
    if (plY < snY - 8) msFail('옥상을 떠났습니다');
    else if (drN >= NDR) msWin(snPay + 400, str('드론 ', NDR, '대를 모두 떨어뜨렸습니다'));
    else if (msT <= 0 || (WAMMO[4] <= 0 && BLT[1] <= 0 && BLT[2] <= 0 && BLT[3] <= 0)) {
      if (drN == 0) msFail('드론을 하나도 못 맞혔습니다');
      else msWin(snPay, str('드론 ', drN, '대'));
    }
  } else if (msKind == 7) {
    if (c > 0) { if (VTY[c] == T_HELI) ok = 1; }
    if (ok == 0) msOut += dt; else msOut = 0;
    if (msOut > 60) msFail('헬기를 타지 않았습니다');
    else if (ok == 1 && d2 < 64 && tgSp < 2 && Math.abs(VY[c] - LSY[hjA * (2 - msStage) + hjB * (msStage - 1)]) < 0.7) {
      if (msStage == 1) {
        msStage = 2; msTX = LSX[hjB]; msTZ = LSZ[hjB];
        dx = tgX - msTX; dz = tgZ - msTZ; msLen = Math.sqrt(dx * dx + dz * dz);
        msT = msLen / 14 + 60; msCargo = 100;
        bkSet(1, msTX, msTZ, 29, 1.2); IY[I_BK0 + 1] = LSY[hjB];
        msTxt = str('헬기 택시 (손님 ', msN + 1, '/3): ', LSNM[hjB], '까지 모셔다 드리세요');
        say('손님이 탔습니다', 2);
      } else {
        pay = 160 + msLen * 0.9 + msT * 2;
        money += Math.round(pay); stEarn += Math.round(pay);
        msN++;
        if (msN >= 3) msWin(260, '헬기 택시: 손님 셋을 모두 모셨습니다');
        else { say(str('요금 +₩', Math.round(pay)), 2.5); hjNext(); }
      }
    }
  }
}

// the rifle's job begins: six drones over the streets, each in sight of one of the roof's edges
function snStart() {
  let k = 1, tries = 0, ok = 0, a = 0, d = 0, x = 0, y = 0, z = 0, dx = 0, dy = 0, dz = 0, l = 0, ex = 0, ez = 0, i = 0;
  let cx = 452, cz = 508;
  snY = plY; drN = 0; snPay = 0;
  while (k <= NDR) {
    ok = 0; tries = 0;
    while (ok == 0 && tries < 120) {
      tries++;
      a = rnd() * 360; d = 90 + rnd() * (62 * k);
      x = cx + cosd(a) * d; z = cz + sind(a) * d;
      // (over the middle of a street)
      if (rnd() < 0.5) x = Math.round(x / PITCH) * PITCH; else z = Math.round(z / PITCH) * PITCH;
      y = 14 + rnd() * 40;
      if (x > 30 && x < 930 && z > 30 && z < 930) {
        // seen from the middle of the roof's edge on its side?
        ex = cx; ez = cz;
        if (Math.abs(x - cx) > Math.abs(z - cz)) { if (x > cx) ex = cx + 13.3; else ex = cx - 13.3; }
        else if (z > cz) ez = cz + 13.3; else ez = cz - 13.3;
        dx = x - ex; dy = y - snY - 1.6; dz = z - ez; l = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (l > 70) { if (occl(ex, snY + 1.6, ez, dx / l, dy / l, dz / l, l - 8) == 0) ok = 1; }
      }
    }
    DRX[k] = x; DRY[k] = y; DRZ[k] = z; DRR[k] = 2.5 + rnd() * 3.5; DRS[k] = 1; DRV[k] = 0;
    i = I_XT0 + 8 + k;
    ISC[i] = 1.5; IIS[i] = 1 / 1.5;
    k++;
  }
  // (who has no rifle is lent one; rounds enough for the job)
  if (WOWN[4] == 0) { snLend = 1; WOWN[4] = 1; WAMMO[4] = 0; }
  if (WAMMO[4] < 16) WAMMO[4] = 16;
  wpn = 4;
  drStep(0);
}
// the drones, one step
function drStep(adt) {
  let dt = adt * 1, k = 1, a = 0, i = 0;
  while (k <= NDR) {
    i = I_XT0 + 8 + k;
    if (DRS[k] == 1) {
      a = gT * (34 + 5 * k) + k * 60;
      xtSet(8 + k, MESH_DRONE, DRX[k] + cosd(a) * DRR[k], DRY[k] + 0.5 * sind(gT * 50 + k * 77), DRZ[k] + sind(a) * DRR[k], a + 90, ST_PAINT + mod(k, 4));
    } else if (DRS[k] == 2) {
      DRV[k] += 9.8 * dt;
      IY[i] -= DRV[k] * dt;
      a = gT * 700;
      ICS[i] = cosd(a); ISN[i] = sind(a);
      if (IY[i] < 0.1) { DRS[k] = 0; xtOff(8 + k); }
    }
    k++;
  }
}
// a shot has met drone k
function droneHit(ak) {
  let k = ak * 1, i = I_XT0 + 8 + k, d = 0, pay = 0;
  if (k >= 1 && k <= NDR) {
    if (DRS[k] == 1) {
      DRS[k] = 2; DRV[k] = 0; drN++; stDrone++;
      d = Math.sqrt((IX[i] - plX) * (IX[i] - plX) + (IZ[i] - plZ) * (IZ[i] - plZ));
      pay = 60 + Math.round(d * 0.5);
      snPay += pay;
      say(str('드론 ', drN, '/', NDR, '  ·  ', Math.round(d), ' m  ·  +₩', pay), 2.5);
    }
  }
}
// the rifle's job is over: the drones go, and a lent rifle is given back
function snEnd() {
  let k = 1;
  while (k <= NDR) { DRS[k] = 0; xtOff(8 + k); k++; }
  if (snLend == 1) {
    snLend = 0; WOWN[4] = 0; WAMMO[4] = 0;
    if (wpn == 4) wpn = 0;
  }
}

// once a step: what is at hand, the shards, the targets standing up again
function useStep(adt) {
  let dt = adt * 1, k = 0, dx = 0, dz = 0, pay = 0;
  if (useT > 0) useT -= dt;
  if (cafT > 0) cafT -= dt;
  useFind();
  // a gun held on somebody behind a till: the till is emptied, and the police hear of it
  if (useI > 0) k = UK[useI];
  if (wpn > 0 && aimOn == 1 && plCar == 0 && (k == U_STORE || (k >= U_DINER && k <= U_ARCADE))) {
    if (UC[useI] > gT) {
      if (robT == 0) say('계산대는 이미 비어 있습니다', 1.5);
      robT = 0.01;
    } else {
      if (robT == 0) { say('"도, 돈은 여기 있어요!"', 2.2); crime(1.2); pedsScare(plX, plZ, 20); }
      robT += dt;
      if (robT >= 2.4) {
        pay = 120 + Math.floor(rnd() * 28) * 10;
        money += pay; stRob++;
        UC[useI] = gT + 300;
        crime(3.4);
        say2(str('계산대를 털었습니다  +₩', pay), '곧 경찰이 옵니다', 3);
        robT = 0;
      }
    }
  } else robT = 0;
  k = 1;
  if (plCar == 0) {
    while (k <= nGem) {
      if (GMG[k] == 0) {
        dx = plX - GMX[k]; dz = plZ - GMZ[k];
        if (dx < 1.2 && dx > -1.2 && dz < 1.2 && dz > -1.2 && Math.abs(plY - GMY[k]) < 1.8) {
          GMG[k] = 1; gemN++;
          // (the ball that showed it goes where no ray finds it)
          PB[GMP[k]] = -80;
          money += 150;
          if (gemN >= nGem) { money += 2000; say2('유리 조각을 모두 찾았습니다!', '+₩2,150', 6); }
          else say2(str('유리 조각 ', gemN, '/', nGem), '+₩150', 3);
        }
      }
      k++;
    }
  }
  if (msKind != 6) {
    if (evShotTg > 0) rgT = 4;
    if (rgT > 0) { rgT -= dt; if (rgT <= 0) rgAll(ST_TARGET); }
  }
}
