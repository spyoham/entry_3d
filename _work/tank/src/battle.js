// ============================================================
// The battle: two sides of five fight for one point; who is lost comes back as long as his side has strength. The title with the choice of the tank, the words over the picture.
// ============================================================
// the strength of the sides (1: the player's); the point: who holds it (0 nobody), how far it is taken (1 the player's side .. -1 the others); how long the battle runs, 1: the player's side begins in the north; who has won
let TKT = [100, 100], cpO = 0, cpV = 0, btT = 0, btN = 0, btW = 0;
// until tank c is back (s); how many it has destroyed, how often it was lost; the player's shots, hits, the ones that went through, points taken
let URS = [], SCK = [], SCD = [], scS = 0, scH = 0, scP = 0, scC = 0;
// the player: 0 lives, else since when it is lost (s); 1: paused, the large map, the help; which line of the menu; which tank, which sky, how good the others are (1 .. 4); the wrecks: the next one's place; how long the mouse has been held, how often that was refused; 1: the computer drives the player's tank too (tests)
let plD = 0, paU = 0, mpO = 0, hpO = 0, meR = 0, plK = 1, skK = 1, lvK = 2, wrN = 0, lkW = 0, lkN = 0, auP = 0;
// what has happened: four lines, how old they are; the large words in the middle, how long still; the tank shown in the title: its bars; the eye's way round it
let FDT = ['~', '~', '~', '~'], FDC = ['', '', '', ''], FDA = [0, 0, 0, 0], bgS = 0, SPB = [0, 0, 0, 0], tiA = 140, wdT = 0;
const TLIM = 900, BACK = 14;
let HOW = ['탄약이 터짐', '승무원을 잃음', '불에 탐'], SKN2 = ['맑은 낮', '늦은 오후'], LVN = ['쉬움', '보통', '어려움', '실전'];
function feed(atext, acol) { let i = 4; while (i > 1) { FDT[i] = FDT[i - 1]; FDC[i] = FDC[i - 1]; FDA[i] = FDA[i - 1]; i = i - 1; } FDT[1] = atext; FDC[1] = acol; FDA[1] = 9; }
function big(atext, asub, acol) { tx(11, atext, 0, 68, 15, 0, acol); tx(12, asub, 0, 54, 8, 0, PALE); bgS = 3.6; }
// ---- the title: one tank in a meadow
function titleNew() {
  state = 1; unitsClear(); mindsClear(); shellsClear(); puffsClear(); flP = 0; witsClear(); NU = 1; PL = 1; unitNew(plK, 1, 708, 1076, 40); TTU[1] = 14; TGU[1] = 1.5; hxT = 0; meR = plK - erF - 1; plD = 0; paU = 0; mpO = 0; viM = 0; eyN = 0.5; txOff(1, NTX); histOk = 0; $M_LOCK = 0; skySet(skK);
}
// (its eye)
function titleEye(adt) {
  let d = 0, y = 0;
  puffsStep(adt); tiA += adt * 5; if (tiA > 360) tiA -= 360; d = 12.6; look(tiA, -5, 0, 46); cX = TPX[1] - fX * d; cZ = TPZ[1] - fZ * d; cY = TPY[1] + 1.35 - fY * d; y = gUp(cX, cZ) + 0.6; if (cY < y) cY = y;
  // (the tank stands in the free part of the picture)
  cX -= rX * 1.8; cZ -= rZ * 1.8;
}
function titleStep(adt) {
  let i = 1, n = 0, m = 0, e = 0;
  titleEye(adt); if (hpO == 1) { if (kyN > 0 || msN == 1) { hpO = 0; txOff(1, NTX); } }
  else {
    e = erM; if (NERA > 1) e++; m = e + 4; if (kyN == 38) meR = mod(meR + m - 1, m); if (kyN == 40) meR = mod(meR + 1, m); i = 0;
    while (i < m) { if (mouseX() < -84 && mouseX() > -230 && Math.abs(mouseY() - menuY(i)) < 7) { if (msN == 1) { meR = i; n = 1; } } i++; }
    if (kyN == 13 || kyN == 32) n = 1; if (kyN == 37 || kyN == 39) { if (meR >= erM && meR < e + 2) n = 1; }
    if (meR < erM && plK != erF + meR + 1) { plK = erF + meR + 1; TNK[1] = plK; TSC[1] = plK; unitPut(1, 708, 1076, 40); TTU[1] = 14; TGU[1] = 1.5; histOk = 0; n = 0; }
    // (e: the first line after the tanks and the era)
    if (n == 1 && meR == e) { skK = 3 - skK; skySet(skK); histOk = 0; }
    if (n == 1 && meR == e + 1) { if (kyN == 37) lvK = mod(lvK + 2, 4) + 1; else lvK = mod(lvK, 4) + 1; }
    if (n == 1 && meR == e + 2) hpO = 1; if (n == 1 && (meR < erM && kyN == 13 || meR == e + 3)) battleNew(); else if (hpO == 1) helpText();
    else if (n == 1 && meR == erM && e > erM) { if (kyN == 37) erN = mod(erN + NERA - 2, NERA) + 1; else erN = mod(erN, NERA) + 1; loadGo(1); plK = erF + 1; } else titleText();
  }
}
function menuY(ai) { let y = 58 - ai * 14.5, m = erM + 3; if (NERA > 1) m++; if (ai >= erM) y -= 10; if (ai >= m) y -= 10; return y; }
function titleText() {
  let i = 0, k = plK * SPN - SPN, b = 0, s = PALE;
  tx(1, '전차전', -228, 108, 24, -1, PALE); tx(2, str(MTI[mapN * 2 - 1], '  ·  5 대 5 점령전'), -227, 86, 8, -1, GOLD);
  while (i < erM) { s = '#c4cac2'; if (erF + i + 1 == plK) s = PALE; if (i == meR) s = INK; tx(27 + i, TNM[erF + i + 1], -222, menuY(i), 9.5, -1, s); i++; }
  if (NERA > 1) { s = '#c4cac2'; if (meR == i) s = INK; tx(27 + i, str('시대   ', ERT[erN]), -222, menuY(i), 8.5, -1, s); i++; }
  s = '#c4cac2'; if (meR == i) s = INK; tx(27 + i, str('하늘   ', SKN2[skK]), -222, menuY(i), 8.5, -1, s); i++; s = '#c4cac2'; if (meR == i) s = INK; tx(27 + i, str('상대   ', LVN[lvK]), -222, menuY(i), 8.5, -1, s); i++; s = '#c4cac2'; if (meR == i) s = INK; tx(27 + i, '조작법', -222, menuY(i), 8.5, -1, s); i++; s = GOLD; if (meR == i) s = INK; tx(27 + i, '전투 시작   Enter', -222, menuY(i), 11, -1, s);
  // what it can do
  b = TKS[k + 26] * SHN; tx(5, TNM[plK], 94, -24, 11, -1, PALE); tx(6, str(NAT[TKS[k + 36]], '  ', TKS[k + 37], '년  ·  ', Math.floor(TKS[k + 1] * 10 + 0.5) / 10, ' t  ·  ', TKS[k + 14], '명'), 94, -38, 6.5, -1, GOLD);
  tx(7, str('관통력  ', Math.floor(SHL[b + 7] + 0.5), ' mm (500 m)'), 94, -52, 6.5, -1, PALE); tx(8, str('장전  ', TKS[k + 12], '초'), 94, -68, 6.5, -1, PALE); tx(9, str('속도  ', Math.floor(TKS[k + 3] * 3.6 + 0.5), ' km/h (들판 ', Math.floor(TKS[k + 5] * 3.6 + 0.5), ')'), 94, -84, 6.5, -1, PALE); tx(10, str('포탑  ', TKS[k + 8], '°/초'), 94, -100, 6.5, -1, PALE);
  tx(19, str('포  ', SHL[b + 2], ' mm  ·  포신 ', TKS[k + 10], '° ~ +', TKS[k + 11], '°'), 94, -120, 6.5, -1, '#c4cac2');
  SPB[1] += (SHL[b + 7] / 240 - SPB[1]) * 0.15; SPB[2] += (4 / TKS[k + 12] - SPB[2]) * 0.15; SPB[3] += (TKS[k + 3] / 16.7 - SPB[3]) * 0.15; SPB[4] += (TKS[k + 8] / 40 - SPB[4]) * 0.15; i = 1; while (i < 5) { if (SPB[i] > 1) SPB[i] = 1; i++; }
}
let NAT = ['독일', '소련', '영국', '프랑스', '미국'], HLP = ['W A S D  운전      마우스  조준      왼쪽 단추·스페이스  발사', 'Shift 또는 휠  조준경 (휠: 배율)      오른쪽 단추  멀리 보기', 'X  거리 재기      Q E  조준경의 거리 고치기 (50 m씩)', '1 2 3 4  다음에 넣을 포탄      M  지도      P  잠시 멈춤',
  '포탄은 날아가며 떨어집니다. 조준경에서는 거리를 맞춰야 합니다.', '표시의 색: 초록이면 뚫을 수 있고, 노랑은 아슬아슬, 빨강은 못 뚫습니다.', '두꺼운 앞보다 옆과 뒤를 노리세요. 내 전차는 비스듬히 세우면 더 단단합니다.', '체력은 없습니다. 승무원, 탄약, 엔진, 포가 저마다 다칩니다.', '궤도가 끊어지면 멈춰 서서 고칩니다. 불은 저절로 꺼지거나 탄약에 옮겨붙습니다.', '가운데 농장(원 안)을 차지하면 상대의 힘이 줄어듭니다.'];
function helpText() { let i = 0; txOff(1, NTX); tx(1, '조작법', 0, 104, 18, 0, GOLD); while (i < 10) { i++; tx(26 + i, HLP[i], 0, 88 - i * 16 - Math.floor((i - 1) / 4) * 4, 8.5, 0, PALE); } tx(26, '아무 글쇠나 누르면 돌아갑니다', 0, -122, 7, 0, '#c4cac2'); }
// ---- a battle begins: five on each side, of every kind one
function battleNew() {
  let i = 0, k = 0, n = 0, t = 1;
  txOff(1, NTX); state = 2; hpO = 0; btN = rand(0, 1); unitsClear(); mindsClear(); shellsClear(); puffsClear(); flP = 0; witsClear(); NU = 10; PL = 1; URS = []; SCK = []; SCD = []; while (i < 16) { URS.push(0); SCK.push(0); SCD.push(0); i++; } i = 0;
  while (i < 10) {
    if (i == 5) t = 2; k = mod(i, 5); n = erF + mod(k + plK - erF - 1, erM) + 1; if (t == 2) n = erF + mod(k + rand(0, erM - 1), erM) + 1;
    unitNew(n, t, 0, 0, 0); comes(i + 1, k); mindNew(i + 1); witsNew(i + 1, k); i++;
  }
  // (how clever the crews are: the player's friends, the others)
  WIT[1] = Math.floor((lvK + 1) / 2); WIT[2] = lvK - 1; gmK = 0.55 + lvK * 0.2; TKT[1] = 100; TKT[2] = 100; cpO = 0; cpV = 0; btT = 0; btW = 0; scS = 0; scH = 0; scP = 0; scC = 0; wrN = 0; hxT = 0; i = 0; while (i < 4) { i++; FDA[i] = 0; } plD = 0; paU = 0; lkW = 0; $M_LOCK = 1; loads(); eyeHome(); big('가운데 농장을 차지하십시오', str(MTI[mapN * 2 - 1], '   ', MTI[mapN * 2]), GOLD); tx(26, 'W A S D 운전  ·  마우스 조준  ·  왼쪽 단추 발사  ·  Shift 조준경  ·  X 거리 재기  ·  M 지도  ·  P 멈춤', 0, 98, 6.5, 0, PALE);
}
// which side (0 the north, 1 the south) team at has
function sideOf(at) { let s = btN + at; return mod(s, 2); }
// tank ac at place ak of its side (or the next one that is free)
function comes(ac, ak) {
  let c = ac * 1, n = 0, b = 0, i = 0, k = ak * 1, ok = 0, x = 0, z = 0;
  while (n < 5 && ok == 0) { b = mapN * FGN - FGN + 3 + sideOf(UTM[c]) * 25 + mod(k + n, 5) * 3; ok = 1; i = 1; while (i <= NT) { x = TPX[i] - FGT[b + 1]; z = TPZ[i] - FGT[b + 2]; if (i != c && x * x + z * z < 200) ok = 0; i++; } n++; }
  unitPut(c, FGT[b + 1], FGT[b + 2], FGT[b + 3]);
}
// the player's shells: most of them of the first kind
function loads() { let k = plK * SPN - SPN, i = 1, d = 0, q = 0; while (d < 5) { d++; AMO[d] = 0; } while (i <= TKS[k + 27]) { d = SHL[(TKS[k + 26] + i - 1) * SHN + 1]; q = 0.6; if (d == 3 || d == 4) q = 0.12; if (d == 5) q = 0.2; if (d == 6) q = 0.08; AMO[i] = Math.floor(TKS[k + 13] * q); i++; } }
// (the first round lies in the gun)
function eyeHome() { viM = 0; viA = UHD[PL]; viP = -4; viY = TPY[PL] + 3.4; viS = 0; rgT = 0; histOk = 0; plD = 0; }
// ---- what a lost tank means
function fell(ac, aw, ah) {
  let c = ac * 1, w = aw * 1, s = HOW[ah];
  URS[c] = BACK + rand(0, 40) / 10; SCD[c] += 1; if (state == 2) TKT[UTM[c]] -= 6; if (w > 0 && UTM[w] != UTM[c]) SCK[w] += 1;
  if (w > 0) feed(str(TNM[TNK[w]], '  ▸  ', TNM[TNK[c]], '   ', s), teamCol(w)); else feed(str(TNM[TNK[c]], '   ', s), teamCol(c));
  if (c == PL) { plD = 0.01; viM = 0; histOk = 0; big('전차를 잃었습니다', str(TNM[TNK[w]], '   ', s), REDD); } else if (w == PL) big('격파', str(TNM[TNK[c]], '   ', s), GOLD);
}
// ---- what a hit was like: for the player's words; and who is hit looks where it came from
function told(ac, aw) {
  let c = ac * 1, w = aw * 1, s = '~', r = '~', k = PALE;
  if (SEE[c * 16 - 16 + w] < 1.3) SEE[c * 16 - 16 + w] = 1.3; WHT[c] = w;
  if (w == PL || c == PL) {
    s = '관통'; k = GOLD; if (htR == 2) { s = '도탄'; k = PALE; } if (htR == 3) { s = '못 뚫음'; k = PALE; } if (htR == 4) { s = '겉에서 터짐'; k = PALE; } if (htR == 5) { s = '궤도를 끊음'; k = GOLD; } if (htR == 6) { s = '포신을 부숨'; k = GOLD; }
    r = str(TNM[TNK[c]], '   장갑 ', Math.floor(htA + 0.5), ' mm'); if (htM > 0) r = str(r, '   승무원 ', htM, '명'); if (htF == 1) r = str(r, '   불이 남');
    if (w == PL) { scH += 1; if (htR == 1) scP += 1; if (htD == 0) big(s, r, k); }
    else { viS = 1.6; if (htD == 0) { if (htR == 1) { s = '뚫렸습니다'; k = REDD; } if (htR == 2) s = '튕겨 냈습니다'; if (htR == 3 || htR == 4) s = '막아 냈습니다'; if (htR == 5) { s = '궤도가 끊어졌습니다'; k = REDD; } if (htR == 6) { s = '포신이 맞았습니다'; k = REDD; } big(s, r, k); } }
  }
}
// ---- the wreck stays where it is when its crew gets another tank: places 11 .. 16, the oldest goes first
function wreck(ac) {
  let c = ac * 1, w = 0, i = 0;
  if (NT < 16) { unitNew(TNK[c], UTM[c], 0, 0, 0); w = NT; } else { wrN = mod(wrN, 6) + 1; w = 10 + wrN; }
  TNK[w] = TNK[c]; TSC[w] = TSC[c]; TPX[w] = TPX[c]; TPY[w] = TPY[c]; TPZ[w] = TPZ[c]; TTU[w] = TTU[c]; TGU[w] = TGU[c]; TRL[w] = TRL[c]; TRR[w] = TRR[c]; TBR[w] = 1; THW[w] = THW[c]; THX[w] = THX[c]; THY[w] = THY[c]; THZ[w] = THZ[c]; THP[w] = THP[c]; THQ[w] = THQ[c]; THU[w] = THU[c]; THV[w] = THV[c];
  UTM[w] = UTM[c]; UAL[w] = 0; UHD[w] = UHD[c]; UVL[w] = 0; UTN[w] = 0; UPA[w] = UPA[c]; UPV[w] = 0; URA[w] = URA[c]; URV[w] = 0; UBN[w] = UBN[c]; UKL[w] = 0; UKR[w] = 0; UFI[w] = 0; while (i < 9) { i++; TRO[w * 9 - 9 + i] = TRO[c * 9 - 9 + i]; } i = 0; while (i < 32) { i++; TWH[w * 32 - 32 + i] = TWH[c * 32 - 32 + i]; }
}
function back(adt) {
  let c = 1;
  while (c <= NU) {
    if (UAL[c] == 0) { URS[c] -= adt; if (c != PL && URS[c] <= 0) { wreck(c); comes(c, rand(0, 4)); mindNew(c); witsNew(c, 2); } }
    c++;
  }
}
// ---- the point: whoever is alone in its circle takes it
function point(adt) {
  let c = 1, n = 0, m = 0, b = mapN * FGN - FGN, x = 0, z = 0, v = cpV, o = cpO;
  while (c <= NU) { if (UAL[c] > 0) { x = TPX[c] - FGT[b + 1]; z = TPZ[c] - FGT[b + 2]; if (x * x + z * z < FGT[b + 3] * FGT[b + 3]) { if (UTM[c] == 1) n++; else m++; } } c++; }
  if (n > 0 && m == 0) v += adt / 12; if (m > 0 && n == 0) v = v - adt / 12; if (n + m == 0) { x = 0; if (o == 1) x = 1; if (o == 2) x = -1; if (v < x) v += adt / 30; if (v > x) v = v - adt / 30; if (Math.abs(v - x) < adt / 20) v = x; }
  if (v >= 1) { v = 1; if (o != 1) { cpO = 1; scC += 1; big('거점을 차지했습니다', '지키고 있으면 상대의 힘이 줄어듭니다', BLUE); sndBell(1); } } if (v <= -1) { v = -1; if (o != 2) { cpO = 2; big('상대가 거점을 차지했습니다', '되찾아야 합니다', REDD); sndBell(2); } }
  if (o == 1 && v <= 0) cpO = 0; if (o == 2 && v >= 0) cpO = 0; cpV = v; if (cpO == 1) TKT[2] -= adt * 0.2; if (cpO == 2) TKT[1] -= adt * 0.2;
}
// ---- everything that goes on in the world for adt seconds
function war(adt) {
  let c = 1, b = 0, v = 0, dt = adt * 1, x = 0, z = 0, i = 0;
  btT += dt; puffsStep(dt); flP = flP * (1 - dt * 9); seeStep(dt); planStep(dt);
  while (c <= NU) { if (UAL[c] > 0) { if (c != PL || auP == 1) wits(c, dt); } c++; }
  c = 1;
  while (c <= NT) {
    if (UAL[c] > 0 || Math.abs(UVL[c]) > 0.05) {
      drive(c, dt); if (UAL[c] > 0) { lay(c, dt); if (Math.abs(UVL[c]) > 0.4) crush(c); }
      // dust behind the tracks
      v = UVL[c]; b = c * 9 - 9; x = TPX[c] - cX; z = TPZ[c] - cZ; if (Math.abs(v) > 2 && x * x + z * z < 250000) { x = 2.9; if (v < 0) x = -2.9; fxDust(c, TPX[c] - TRO[b + 7] * x + TRO[b + 1] * 1.4, TPY[c], TPZ[c] - TRO[b + 9] * x + TRO[b + 3] * 1.4, v * 0.7, dt); fxDust(c, TPX[c] - TRO[b + 7] * x - TRO[b + 1] * 1.4, TPY[c], TPZ[c] - TRO[b + 9] * x - TRO[b + 3] * 1.4, v * 0.7, dt); }
    }
    c++;
  }
  shellsStep(dt); harm(dt); point(dt); back(dt);
  if (btW == 0) { if (TKT[2] <= 0) btW = 1; else if (TKT[1] <= 0) btW = 2; else if (btT > TLIM) { btW = 1; i = Math.ceil(TKT[1]) - Math.ceil(TKT[2]); if (i < 0) btW = 2; if (i == 0) btW = 3; } if (btW > 0) { btN = 0; plE = 0; } }
}
let plE = 0, hnT = 0;
// ---- one picture of the battle
function battleStep(adt) {
  let i = 0, m = erM, n = 0;
  if ($M_LOCK == 1) { lkW += adt; if (lkW > 1) { lkW = 1; lkN = 0; } } else { if (lkW > 0.6) paU = 1; else if (paU == 0 && msN == 1) { $M_LOCK = 1; lkN++; } lkW = 0; }
  if (kyN == 80 || kyN == 27) { if (paU == 0) { paU = 1; $M_LOCK = 0; lkW = 0; } else kyN = 13; }
  if (paU == 1) { bgS = 0; txOff(19, 20); }
  if (paU == 1) { if (msN == 1 || kyN == 13) { paU = 0; $M_LOCK = 1; msO = 1; txOff(27, NTX); } if (kyN == 84) { paU = 0; titleNew(); } }
  else {
    if (kyN == 77) mpO = 1 - mpO;
    if (plD == 0) { if (auP == 0) hands(adt); } else {
      // lost: after a while the next tank
      plD += adt; viA = wrap(viA + adt * 6 - $DELTA_X * 0.2); if (viP > -8) viP -= adt * 3;
      if (plD > 3.2) { if (kyN == 38) meR = mod(meR + m - 1, m); if (kyN == 40) meR = mod(meR + 1, m); if (kyN > 48 && kyN - 48 <= m) meR = kyN - 49; plK = erF + meR + 1; if (plD > 5 && (kyN == 13 || kyN == 32 || msN == 1)) { txOff(27, NTX); wreck(PL); TNK[PL] = plK; TSC[PL] = plK; comes(PL, rand(0, 4)); SPT[PL] = 99; loads(); eyeHome(); msO = 1; } } else meR = plK - erF - 1;
    }
    war(adt); if (btW > 0) { plE += adt; if (plE > 3) { state = 3; $M_LOCK = 0; txOff(1, NTX); resultText(); } }
  }
  if (state == 2) { eyeStep(adt); words(adt); }
}
function resultText() {
  let i = 0, s = '승리', k = GOLD, a = Math.ceil(TKT[1]), b = Math.ceil(TKT[2]); if (btW == 2) { s = '패배'; k = REDD; } if (btW == 3) { s = '무승부'; k = PALE; } if (a < 0) a = 0; if (b < 0) b = 0;
  tx(1, s, 0, 78, 34, 0, k); tx(2, str(MTI[mapN * 2 - 1], '   ', Math.floor(btT / 60), '분 ', Math.floor(mod(btT, 60)), '초   남은 힘 ', a, ' 대 ', b), 0, 48, 9, 0, PALE);
  tx(27, str('격파  ', SCK[PL], '대'), 0, 20, 12, 0, PALE); tx(28, str('쏜 포탄  ', scS, '    명중  ', scH, '    관통  ', scP), 0, 0, 9, 0, PALE); tx(29, str('잃은 전차  ', SCD[PL], '대    차지한 거점  ', scC, '번'), 0, -16, 9, 0, PALE); tx(30, 'Enter  처음 화면으로', 0, -58, 10, 0, GOLD);
}
// ---- the words over the battle: ten times a second
function words(adt) {
  let i = 0, k = TNK[PL] * SPN - SPN, s = PALE, m = '', x = 0, y = 0, a = 0, b = 0;
  wdT -= adt; bgS -= adt; if ((bgS < 0 || mpO == 1) && TX[11] != '~') txOff(11, 12); if (mpO == 1 && TX[26] != '~') txOff(26, 26); while (i < 4) { i++; FDA[i] -= adt; }
  if (wdT <= 0) {
    wdT = 0.1; a = Math.ceil(TKT[1]); if (a < 0) a = 0; b = Math.ceil(TKT[2]); if (b < 0) b = 0; tx(1, a, -88, 126.5, 9, 0, BLUE); tx(2, b, 88, 126.5, 9, 0, REDD); a = Math.floor(TLIM - btT); if (a < 0) a = 0; m = ':'; if (mod(a, 60) < 10) m = ':0'; tx(3, str(Math.floor(a / 60), m, mod(a, 60)), 0, 111, 7, 0, PALE); tx(4, 'A', 0, 126.5, 7, 0, PALE);
    i = 1; while (i < 4) { if (FDA[i] > 0) tx(12 + i, FDT[i], -234, 122 - i * 10, 7, -1, FDC[i]); else txOff(12 + i, 12 + i); i++; }
    if (plD == 0 && mpO == 0) {
      tx(5, str(Math.floor(Math.abs(UVL[PL]) * 3.6 + 0.5), ' km/h'), -180, -76, 8, -1, PALE); m = '장전됨'; s = '#7be495'; if (URL[PL] > 0) { m = str('장전 ', Math.floor(URL[PL] * 10) / 10, '초'); s = GOLD; } if (UBR[PL] <= 0) { m = '포를 쏠 수 없음'; s = REDD; } if (URL[PL] > 0 && crewOf(PL, 3) == 0) m = str(m, ' (장전수 없음)'); tx(6, m, -180, -88, 7.5, -1, s);
      i = 0; while (i < 4) { i++; if (i <= TKS[k + 27]) { s = '#aeb6ae'; if (UCH[PL] == i) s = PALE; if (USH[PL] == i && USH[PL] != UCH[PL]) s = GOLD; if (AMO[i] < 1) s = '#6c736c'; tx(6 + i, str(i, '  ', SHM[TKS[k + 26] + i], '  ', AMO[i]), -180, -89 - i * 9, 6.5, -1, s); } else txOff(6 + i, 6 + i); }
    } else txOff(5, 10);
    // a hit: what it was
    if (hxT > 0) { x = 240 * (2 * hxX + hxW) / sW - 240; y = 135 - 270 * (hxY + hxH) / sH; m = '관통'; if (hsR == 2) m = '도탄'; if (hsR == 3) m = '못 뚫음'; if (hsR == 4) m = '겉에서 터짐'; if (hsR == 5) m = '궤도'; if (hsR == 6) m = '포신'; tx(17, str(TNM[TNK[hxC]], '   ', m), x, y - 8, 8, 0, PALE); m = str('장갑 ', Math.floor(hsA + 0.5), ' mm   각도 ', Math.floor(hsG + 0.5), '°'); if (hsM > 0) m = str(m, '   승무원 ', hsM, '명'); if (hsB == 1) m = str(m, '   탄약'); if (hsF == 1) m = str(m, '   불'); tx(18, m, x, y - 18, 6.5, 0, GOLD); } else txOff(17, 18);
    if (viM == 1 && plD == 0 && paU == 0 && mpO == 0) { m = str('거리  ', rgS, ' m'); if (rgT > 0) m = '거리 재는 중'; tx(19, m, 0, -103, 8.5, 0, PALE); tx(20, str(TKS[k + 20 + viZ], '배   Q E 거리   X 재기'), 52, -112, 6, -1, '#c4cac2'); } else if (gmD > 0 && plD == 0 && paU == 0 && mpO == 0) { tx(19, str(Math.floor(gmD + 0.5), ' m'), 16, -12, 6.5, -1, PALE); txOff(20, 20); } else txOff(19, 20);
    // what is broken
    m = '~'; s = GOLD; if (UTG[PL] < 1) m = '포탑을 손으로 돌립니다'; if (UEN[PL] < 1) m = '엔진이 약해졌습니다'; if (UBR[PL] <= 0) m = '포미가 부서졌습니다 — 멈춰 서면 고칩니다'; if (UEN[PL] <= 0) m = '엔진이 부서졌습니다 — 멈춰 서면 고칩니다'; if (UGB[PL] <= 0) m = '변속기가 부서졌습니다 — 멈춰 서면 고칩니다'; a = UKL[PL] * 1; if (UKR[PL] > 0) a += UKR[PL]; if (a > 0) m = str('궤도를 고치는 중  ', Math.ceil(a), '초'); if (UFI[PL] > 0) { m = '전차에 불이 났습니다'; s = REDD; } if (plD > 0) m = '~'; if (m == '~') txOff(25, 25); else tx(25, m, 0, -72, 8.5, 0, s);
    if ($M_LOCK == 0 && paU == 0 && plD == 0 && auP == 0) { m = '화면을 누르면 마우스로 조준합니다'; if (lkN > 2) m = '마우스를 화면 가장자리로 움직이면 그쪽으로 돕니다'; tx(26, m, 0, 98, 7.5, 0, GOLD); hnT = btT + 4; } else if (btT > 25 && btT > hnT) txOff(26, 26);
    // the next tank
    if (plD > 3.2) { tx(33, '다음 전차', -222, 82, 11, -1, GOLD); i = 0; while (i < erM) { s = PALE; if (i == meR) s = INK; tx(27 + i, TNM[erF + i + 1], -222, menuY(i), 9.5, -1, s); i++; } m = '위아래 글쇠로 고르고 Enter'; if (plD < 5) m = str('준비 중  ', Math.ceil(5 - plD)); tx(34, m, -222, menuY(erM + 1), 7, -1, PALE); }
    if (paU == 1) { tx(27, '잠시 멈춤', 0, 30, 20, 0, PALE); tx(28, '누르면 이어서 합니다', 0, 4, 9, 0, GOLD); tx(29, 'T  처음 화면으로', 0, -14, 8, 0, PALE); }
  }
}
