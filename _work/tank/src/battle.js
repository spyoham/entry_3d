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
let HOW = ['탄약이 터짐', '승무원을 잃음', '불에 탐', '버리고 나옴', '포격에 맞음', '폭탄에 맞음'], SKN2 = ['맑은 낮', '늦은 오후', '안개 낀 아침', '비', '눈 덮인 겨울', '눈 내리는 날'], LVN = ['연습', '쉬움', '보통', '어려움', '실전'];
function feed(atext, acol) { let i = 4; while (i > 1) { FDT[i] = FDT[i - 1]; FDC[i] = FDC[i - 1]; FDA[i] = FDA[i - 1]; i = i - 1; } FDT[1] = atext; FDC[1] = acol; FDA[1] = 9; }
function big(atext, asub, acol) { tx(11, atext, 0, 68, 15, 0, acol); tx(12, asub, 0, 54, 8, 0, PALE); bgS = 3.6; }
// (the best of the era's tanks: first shell, loading, speed, turret; the line chosen after something was loaded: 1 the era, 2 the map)
let BMX = [1, 1, 1, 1], meK = 0;
function bars() {
  let i = 0, k = 0, b = 0;
  BMX = []; BMX.push(1); BMX.push(99); BMX.push(1); BMX.push(1);
  while (i < erM) { i++; k = (erF + i) * SPN - SPN; b = TKS[k + 26] * SHN; BMX[1] = Math.max(BMX[1], SHL[b + 7] * 1.04); BMX[2] = Math.min(BMX[2], TKS[k + 12] * 0.96); BMX[3] = Math.max(BMX[3], TKS[k + 3] * 1.04); BMX[4] = Math.max(BMX[4], TKS[k + 8] * 1.04); }
}
// ---- the title: one tank in a meadow
function titleNew() {
  state = 1; pitsClear(); regrow(); fieldClear(); unitsClear(); mindsClear(); shellsClear(); puffsClear(); flP = 0; witsClear(); NU = 1; PL = 1; unitNew(plK, 1, hmX, hmZ, hmA); TTU[1] = 14; TGU[1] = 1.5; treadsOff(); treads(); hxT = 0; meR = plK - erF - 1; if (meK > 0) meR = erM; if (meK == 2 && NERA > 1) meR++; meK = 0; menuRows(); bars(); plD = 0; paU = 0; mpO = 0; viM = 0; eyN = 0.5; txOff(1, NTX); histOk = 0; $M_LOCK = 0; skySet(skK);
}
// (its eye)
function titleEye(adt) {
  let d = 0, y = 0;
  puffsStep(adt); tiA += adt * 5; if (tiA > 360) tiA -= 360; d = 13.4; look(tiA, -5, 0, 46); cX = TPX[1] - fX * d; cZ = TPZ[1] - fZ * d; cY = TPY[1] + 0.7 - fY * d; y = gUp(cX, cZ) + 0.6; if (cY < y) { cY = y; look(tiA, 0 - asind((cY - TPY[1] - 0.7) / d), 0, 46); }
  // (the tank stands in the free part of the picture)
  cX -= rX * 1.95; cZ -= rZ * 1.95;
}
function titleStep(adt) {
  let i = 1, n = 0, m = 0, e = 0;
  titleEye(adt); if (hpO == 1) { if (kyN > 0 || msN == 1) { hpO = 0; txOff(1, NTX); } }
  else {
    e = erM; if (NERA > 1) e++; if (NMAP > 1) e++; m = MNY.length; if (kyN == 38) meR = mod(meR + m - 1, m); if (kyN == 40) meR = mod(meR + 1, m); i = 0;
    while (i < m) { if (mouseX() < -80 && mouseX() > -230 && Math.abs(mouseY() - MNY[i + 1]) < 5.4) { if (msN == 1) { meR = i; n = 1; } } i++; }
    // (Enter: into the battle, but for the two lines that open something; the space bar changes what the line says)
    if (kyN == 32) n = 1; if (kyN == 13) { n = 1; if (meR < e + 2) meR = e + 4; } if (kyN == 37 || kyN == 39) { if (meR >= erM && meR < e + 2) n = 1; }
    if (meR < erM && plK != erF + meR + 1) { plK = erF + meR + 1; TNK[1] = plK; TSC[1] = plK; unitPut(1, hmX, hmZ, hmA); TTU[1] = 14; TGU[1] = 1.5; treads(); histOk = 0; n = 0; }
    // (e: the first line after the tanks, the era and the map)
    if (n == 1 && meR == e) { if (kyN == 37) skK = mod(skK + SKN2.length - 2, SKN2.length) + 1; else skK = mod(skK, SKN2.length) + 1; skySet(skK); histOk = 0; }
    if (n == 1 && meR == e + 1) { if (kyN == 37) lvK = mod(lvK + 4, 5); else lvK = mod(lvK + 1, 5); }
    if (n == 1 && meR == e + 3) hpO = 1; if (n == 1 && meR == e + 4) battleNew(); else if (n == 1 && meR == e + 2 || kyN == 86) garageNew(); else if (hpO == 1) helpText();
    else if (n == 1 && meR == erM && NERA > 1) { if (kyN == 37) erN = mod(erN + NERA - 2, NERA) + 1; else erN = mod(erN, NERA) + 1; i = 1; if (ERP[erN] != mapN) { mapN = ERP[erN] * 1; i = 3; } loadGo(i); plK = erF + 1; meK = 1; }
    else if (n == 1 && meR >= erM && meR < e) { if (kyN == 37) mapN = mod(mapN + NMAP - 2, NMAP) + 1; else mapN = mod(mapN, NMAP) + 1; loadGo(2); meK = 2; } else titleText();
  }
}
// how high the lines of the menu stand: the tanks (those of a country close together), then the era, the map, the sky, the others' crews, a look at the tank, the keys, the beginning
let MNY = [];
function menuRows() {
  let i = 0, y = 68, m = erM + 5; if (NERA > 1) m++; if (NMAP > 1) m++; MNY = [];
  while (i < m) { if (i > 0) { y -= 10.7; if (i < erM) { if (TKS[(erF + i) * SPN - SPN + 36] != TKS[(erF + i + 1) * SPN - SPN + 36]) y -= 2.6; } if (i == erM) y -= 5.4; if (i == m - 1) y -= 4.6; } MNY.push(y); i++; }
}
// (the era's tanks: their names, the countries beside them)
function tankList() {
  let i = 0, n = 44, s = PALE, a = 0, b = 0;
  while (i < erM) { s = '#c4cac2'; if (erF + i + 1 == plK) s = PALE; if (i == meR) s = INK; tx(27 + i, TNM[erF + i + 1], -202, MNY[i + 1], 9, -1, s); a = TKS[(erF + i + 1) * SPN - SPN + 36]; if (a != b && n < 49) { tx(n, NAT[a], -226, MNY[i + 1], 6.2, -1, GOLD); n++; b = a * 1; } i++; }
}
// (one line more of the title's menu: which of the names 49 .. 52 it has, 0 none; what it says)
function menuLine(ai, an, aname, atext) { let i = ai * 1, s = '#c4cac2'; if (meR == i) s = INK; tx(27 + i, atext, -202, MNY[i + 1], 8.5, -1, s); if (an > 0) tx(48 + an, aname, -226, MNY[i + 1], 6.2, -1, '#aeb6ae'); }
function titleText() {
  let i = 0, k = plK * SPN - SPN, b = 0, s = PALE;
  tx(1, '전차전', -228, 108, 24, -1, PALE); tx(2, str(MTI[mapN * 3 - 2], '  ·  5 대 5 점령전'), -227, 86, 8, -1, GOLD);
  tankList(); i = erM * 1; if (NERA > 1) { menuLine(i, 1, '시대', ERT[erN]); i++; } if (NMAP > 1) { menuLine(i, 2, '지도', MTI[mapN * 3 - 2]); i++; }
  menuLine(i, 3, '하늘', SKN2[skK]); menuLine(i + 1, 4, '상대', LVN[lvK + 1]); menuLine(i + 2, 0, '', '살펴보기   V'); menuLine(i + 3, 0, '', '조작법'); i += 4; s = GOLD; if (meR == i) s = INK; tx(27 + i, '전투 시작   Enter', -202, MNY[i + 1], 11, -1, s);
  // what it can do
  b = TKS[k + 26] * SHN; tx(5, TNM[plK], -60, -88, 11, -1, PALE); tx(6, str(NAT[TKS[k + 36]], '  ', TKS[k + 37], '년  ·  ', Math.floor(TKS[k + 1] * 10 + 0.5) / 10, ' t  ·  ', TKS[k + 14], '명'), -60, -103, 6.5, -1, GOLD);
  tx(7, str('관통력  ', Math.floor(SHL[b + 7] + 0.5), ' mm (500 m)'), 54, -86, 6.5, -1, PALE); tx(8, str('장전  ', TKS[k + 12], '초'), 54, -107, 6.5, -1, PALE); tx(9, str('속도  ', Math.floor(TKS[k + 3] * 3.6 + 0.5), ' km/h (들판 ', Math.floor(TKS[k + 5] * 3.6 + 0.5), ')'), 148, -86, 6.5, -1, PALE); tx(10, str('포탑  ', TKS[k + 8], '°/초'), 148, -107, 6.5, -1, PALE);
  tx(19, str('포  ', SHL[b + 2], ' mm  ·  포신 ', TKS[k + 10], '° ~ +', TKS[k + 11], '°'), -60, -117, 6.5, -1, '#c4cac2');
  SPB[1] += (SHL[b + 7] / BMX[1] - SPB[1]) * 0.15; SPB[2] += (BMX[2] / TKS[k + 12] - SPB[2]) * 0.15; SPB[3] += (TKS[k + 3] / BMX[3] - SPB[3]) * 0.15; SPB[4] += (TKS[k + 8] / BMX[4] - SPB[4]) * 0.15; i = 1; while (i < 5) { if (SPB[i] > 1) SPB[i] = 1; i++; }
}
let NAT = ['독일', '소련', '영국', '프랑스', '미국'], HLP = ['W A S D  운전      E Q  정속 주행 올리기·내리기      마우스  조준      왼쪽 단추  발사      스페이스  기관총', 'Shift 또는 V  조준경      휠  배율·거리      오른쪽 단추  멀리 보기      B  쌍안경      C 누른 채  둘러보기', '1 2 3 4  다음에 넣을 포탄      R  거리 재기      Z X  조준경의 거리 고치기      T  열상 (있는 전차만)', 'F 누른 채  수리      6  불 끄기      G  연막탄      H  엔진 연막      I  엔진 끄기·켜기      J 누른 채  전차 버리기', '5  바라보는 곳에 포격 요청      M  지도      Tab 누른 채  전적      Esc 또는 P  잠시 멈춤',
  '포탄은 날아가며 떨어집니다. 조준경에서는 거리를 맞춰야 합니다.', '표시의 색: 초록이면 뚫을 수 있고, 노랑은 아슬아슬, 빨강은 못 뚫습니다.', '두꺼운 앞보다 옆과 뒤를 노리세요. 내 전차는 비스듬히 세우면 더 단단합니다.', '체력은 없습니다. 승무원, 탄약, 엔진, 포가 저마다 다칩니다.', '궤도가 끊어지거나 엔진이 부서지면 F로 고칩니다. 불은 6으로 끕니다.', '가운데 원 안을 차지하면 상대의 힘이 줄어듭니다.'];
function helpText() { let i = 0; txOff(1, NTX); tx(1, '조작법', 0, 104, 18, 0, GOLD); while (i < 11) { i++; tx(26 + i, HLP[i], 0, 92 - i * 15.5 - Math.floor((i - 1) / 5) * 6, 7.8, 0, PALE); } tx(26, '아무 글쇠나 누르면 돌아갑니다', 0, -122, 7, 0, '#c4cac2'); }
// ---- a battle begins: five on each side
// which kinds: of an era with ten (two of every country) each side gets one of every country, the player's own on his. Of the 16 ways to share out the others one that makes the sides about as strong as each other (STR: what each kind is worth, build.mjs); fewer kinds: each side has all of them
let SDK = [];
function sides() {
  let i = 0, j = 0, m = 0, d = 0, e = 999, b = 0, o = plK - erF - 1, p = Math.floor(o / 2), q = mod(o, 2), r = rand(0, 4), a = 0;
  SDK = [];
  if (erM == 10) {
    while (i < 16) {
      d = 0; j = 0; m = i * 2 + q; while (j < 5) { a = erF + mod(p + j, 5) * 2; if (mod(m, 2) == 0) d += STR[a + 1] - STR[a + 2]; else d += STR[a + 2] - STR[a + 1]; m = Math.floor(m / 2); j++; }
      d = Math.abs(d) + rand(0, 120) / 10; if (d < e) { e = d * 1; b = i * 1; } i++;
    }
    m = b * 2 + q; j = 0; while (j < 5) { SDK.push(erF + mod(p + j, 5) * 2 + mod(m, 2) + 1); m = Math.floor(m / 2); j++; }
    // (the others: which of the two is left of each country)
    j = 0; while (j < 5) { a = SDK[mod(r + j, 5) + 1]; if (mod(a - erF, 2) == 1) SDK.push(a + 1); else SDK.push(a - 1); j++; }
  } else { r = rand(0, erM - 1); while (i < 10) { m = o * 1; if (i > 4) m = r * 1; SDK.push(erF + mod(mod(i, 5) + m, erM) + 1); i++; } }
}
// the first 25 seconds: what the keys do (not over the sight's marks)
function hint() { tx(26, 'W A S D 운전  ·  마우스 조준  ·  왼쪽 단추 발사  ·  스페이스 기관총  ·  Shift 조준경  ·  R 거리 재기  ·  F 수리  ·  5 포격 요청  ·  M 지도  ·  Esc 멈춤', 0, 98, 6.5, 0, PALE); }
function battleNew() {
  let i = 0, t = 1;
  txOff(1, NTX); state = 2; hpO = 0; btN = rand(0, 1); farFrom(); treadsOff(); pitsClear(); regrow(); fieldClear(); unitsClear(); mindsClear(); shellsClear(); puffsClear(); flP = 0; witsClear(); NU = 10; PL = 1; URS = []; SCK = []; SCD = []; while (i < 16) { URS.push(0); SCK.push(0); SCD.push(0); i++; } i = 0; sides();
  while (i < 10) { if (i == 5) t = 2; unitNew(SDK[i + 1], t, 0, 0, 0); comes(i + 1, mod(i, 5)); mindNew(i + 1); witsNew(i + 1); i++; }
  roles(1); roles(2);
  // (how clever the crews are: the player's friends, the others)
  WIT[1] = Math.floor((lvK + 1) / 2); WIT[2] = lvK - 1; gmK = 0.55 + lvK * 0.2; TKT[1] = 100; TKT[2] = 100; cpO = 0; cpV = 0; btT = 0; btW = 0; scS = 0; scH = 0; scP = 0; scC = 0; wrN = 0; hxT = 0; i = 0; while (i < 4) { i++; FDA[i] = 0; } plD = 0; paU = 0; lkW = 0; $M_LOCK = 1; loads(); eyeHome(); if (lvK == 0) big('연습', '250 m에서 1,200 m까지 표적 다섯. 쏘지도 움직이지도 않습니다', GOLD); else big(str(MTI[mapN * 3], '을 차지하십시오'), str(MTI[mapN * 3 - 2], '   ', MTI[mapN * 3 - 1]), GOLD); hint();
}
// which side (0 the north, 1 the south) team at has
function sideOf(at) { let s = btN + at; return mod(s, 2); }
// tank ac at place ak of its side (or the next one that is free)
function comes(ac, ak) {
  let c = ac * 1, n = 0, b = 0, i = 0, k = ak * 1, ok = 0, x = 0, z = 0;
  // (lvK 0, to try things out: the player's side stands in a row, before it the targets)
  if (lvK == 0) { n = 9; i = c - 5; if (i < 0) i = 0; b = mapN * FGN - 18 + i * 3; if (c > 1 && c < 6) { x = c * 14 - 56; if (c > 3) x += 14; } z = FGT[b + 3]; unitPut(c, FGT[b + 1] + x * cosd(z), FGT[b + 2] - x * sind(z), z); }
  while (n < 5 && ok == 0) { b = mapN * FGN - FGN + 3 + sideOf(UTM[c]) * 25 + mod(k + n, 5) * 3; ok = 1; i = 1; while (i <= NT) { x = TPX[i] - FGT[b + 1]; z = TPZ[i] - FGT[b + 2]; if (i != c && x * x + z * z < 200) ok = 0; i++; } n++; }
  if (lvK > 0) unitPut(c, FGT[b + 1], FGT[b + 2], FGT[b + 3]);
}
// the player's shells: a share of every other kind, the rest of the first one
// (and how far to the right the panel of the own tank reaches: as its longest line)
let lbR = -104;
function loads() { let k = plK * SPN - SPN, i = 1, d = 0, q = 0; lbR = -104; if (TKS[k + 47] > 0) lbR = -96; if (ESK[plK] == 1 && TKS[k + 46] > 0) lbR = -78; while (d < 5) { d++; AMO[d] = 0; } while (i <= TKS[k + 27]) { d = SHL[(TKS[k + 26] + i - 1) * SHN + 1]; q = 0.2; if (d == 3 || d == 4) q = 0.12; if (d == 6) q = 0.15; if (d == 7) q = 0.3; AMO[i] = Math.floor(TKS[k + 13] * q); q = strlen(SHM[TKS[k + 26] + i]) * 3.5 - 156; if (q > lbR) lbR = q * 1; i++; } AMO[1] = TKS[k + 13] - AMO[2] - AMO[3] - AMO[4]; }
// (the first round lies in the gun)
function eyeHome() { handsNew(); viM = 0; viA = UHD[PL]; viP = -4; viY = TPY[PL] + 3.4; viS = 0; rgT = 0; histOk = 0; plD = 0; }
// ---- what a lost tank means
function fell(ac, aw, ah) {
  let c = ac * 1, w = aw * 1, s = HOW[ah], x = 0, z = 0;
  URS[c] = BACK + rand(0, 40) / 10; SCD[c] += 1; if (state == 2 && lvK > 0) TKT[UTM[c]] -= 6; if (w > 0 && UTM[w] != UTM[c]) SCK[w] += 1;
  if (w > 0) feed(str(TNM[TNK[w]], '  ▸  ', TNM[TNK[c]], '   ', s), teamCol(w)); else feed(str(TNM[TNK[c]], '   ', s), teamCol(c));
  // (the eye turns past the one who did it)
  if (c == PL) { plD = 0.01; viM = 0; histOk = 0; if (w > 0) { x = TPX[w] - TPX[c]; z = TPZ[w] - TPZ[c]; viA = wrap(ang(x, z) - 26); viP = -3; big('전차를 잃었습니다', str(TNM[TNK[w]], '   ', Math.floor(Math.sqrt(x * x + z * z) / 10 + 0.5) * 10, ' m   ', s), REDD); } else big('전차를 잃었습니다', s, REDD); } else if (w == PL) big('격파', str(TNM[TNK[c]], '   ', s), GOLD);
}
// ---- what a hit was like: for the player's words; and who is hit looks where it came from
function told(ac, aw) {
  let c = ac * 1, w = aw * 1, s = '~', r = '~', k = PALE, d = 0;
  if (SEE[c * 16 - 16 + w] < 1.3) SEE[c * 16 - 16 + w] = 1.3; WHT[c] = w;
  // (the crews throw smoke when a hit has hurt them)
  if (c != PL && htR == 1 && USM[c] > 0 && lvK > 0) smokeOut(c);
  if (w == PL || c == PL) {
    s = '관통'; k = GOLD; if (htR == 2) { s = '도탄'; k = PALE; } if (htR == 3) { s = '못 뚫음'; k = PALE; } if (htR == 4) { s = '겉에서 터짐'; k = PALE; } if (htR == 5) { s = '궤도를 끊음'; k = GOLD; } if (htR == 6) { s = '포신을 부숨'; k = GOLD; }
    r = TNM[TNK[c]];
    // (who is hit is told where it came from, as the crew says it: by the clock, 12 is ahead)
    if (c == PL) { d = wrap(ang(TPX[w] - TPX[c], TPZ[w] - TPZ[c]) - UHD[c]); r = str(mod(Math.floor(23.5 - d / 30), 12) + 1, '시 방향'); if (lvK < 4) r = str(TNM[TNK[w]], '   ', r); }
    if (c == PL) r = str(r, '   장갑 ', Math.floor(htA + 0.5), ' mm'); if (htM > 0) r = str(r, '   승무원 ', htM, '명'); if (htF == 1) r = str(r, '   불이 남'); if (htV == 1) r = str(r, '   탄약이 위로 터짐');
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
    if (UAL[c] == 0) { URS[c] -= adt; if ((c != PL || auP == 1) && URS[c] <= 0) { if (lvK > 0) { wreck(c); comes(c, rand(0, 4)); } else comes(c, 0); mindNew(c); witsNew(c); } }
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
// ---- the tracks leave their marks (src/shade.js, TMK): tank ac, where the end of its tracks was ad metres ago
function tread(ac, ad) {
  let c = ac * 1, k = TNK[c] * TKN2 - TKN2, h = UHD[c], u = sind(h), v = cosd(h), q = TKS[TNK[c] * SPN - SPN + 31], s = 1, x = 0, z = 0, i = 0, j = 0, a = 0, m = 0, l = 0, e = 0, w = TKI[k + 25] / 1000, n = 0, t = 0;
  if (UVL[c] < 0) q = TKS[TNK[c] * SPN - SPN + 30]; q = q - ad; m = Math.floor((w - 0.11) / 0.04 + 0.5); if (m < 1) m = 1; if (m > 7) m = 7;
  while (s > -2) {
    x = TPX[c] + u * q + v * s * TKI[k + 2]; z = TPZ[c] + v * q - u * s * TKI[k + 2]; a = 0 - h; if (s == 1) a = 180 - h; a = mod(Math.floor(a / 1.40625 + 0.5), 256); n = -1;
    while (n < 2) {
      e = cosd(a * 1.40625); t = sind(a * 1.40625); i = Math.floor(x + e * n * w * 1.1); j = Math.floor(z + t * n * w * 1.1);
      if (i >= 0 && j >= 0 && i < 2048 && j < 2048) { l = Math.floor(((x - i - 0.5) * e + (z - j - 0.5) * t + 1.2) / 0.0094118 + 0.5); if (l < 0) l = 0; if (l > 255) l = 255; TMK[mod(j, 512) * 512 + mod(i, 512) + 1] = 1 + Math.floor(j / 512) * 4 + Math.floor(i / 512) + 16 * (a + 256 * (l + 256 * m)); }
      n++;
    }
    s -= 2;
  }
  // (between them, where no track has been)
  s = -1; while (s < 2) {
    i = Math.floor(TPX[c] + u * q + v * s * 0.45); j = Math.floor(TPZ[c] + v * q - u * s * 0.45);
    if (i >= 0 && j >= 0 && i < 2048 && j < 2048) { e = 1 + Math.floor(j / 512) * 4 + Math.floor(i / 512); n = mod(j, 512) * 512 + mod(i, 512) + 1; t = TMK[n]; if (t < 17 || mod(t, 16) != mod(e, 16)) TMK[n] = e; }
    s += 2;
  }
}
function treadsOff() { let i = 0; while (i < 262144) { i++; TMK[i] = 0; } mkN = 1; }
// ---- the marks behind the title's tank: it has just come there; none anywhere else
function treads() { let i = 0, x = Math.floor(hmX) - 54, z = Math.floor(hmZ) - 54, j = 0; while (i < 110) { j = 0; while (j < 110) { TMK[mod(z + i, 512) * 512 + mod(x + j, 512) + 1] = 0; j++; } i++; } i = 0; while (i < 130) { tread(1, i * 0.35); i++; } }
// ---- everything that goes on in the world for adt seconds
function war(adt) {
  let c = 1, b = 0, v = 0, dt = adt * 1, x = 0, z = 0, i = 0;
  btT += dt; puffsStep(dt); flP = flP * (1 - dt * 9); seeStep(dt);
  if (lvK > 0) { planStep(dt); while (c <= NU) { if (UAL[c] > 0) { if (c != PL || auP == 1) wits(c, dt); } c++; } }
  c = 1;
  while (c <= NT) {
    if (UAL[c] > 0 || Math.abs(UVL[c]) > 0.05) {
      drive(c, dt); if (UAL[c] > 0) { lay(c, dt); if (Math.abs(UVL[c]) > 0.4) crush(c); } if (Math.abs(UVL[c]) + Math.abs(UTN[c]) * 0.02 > 0.06 && Math.abs(TPX[c] - cX) + Math.abs(TPZ[c] - cZ) < 250) { tread(c, 0); if (Math.abs(UVL[c]) * dt > 0.35) tread(c, Math.abs(UVL[c]) * dt / 2); }
      // dust behind the tracks
      v = UVL[c]; b = c * 9 - 9; x = TPX[c] - cX; z = TPZ[c] - cZ; if (Math.abs(v) > 2 && x * x + z * z < 250000) { x = 2.9; if (v < 0) x = -2.9; fxDust(c, TPX[c] - TRO[b + 7] * x + TRO[b + 1] * 1.4, TPY[c], TPZ[c] - TRO[b + 9] * x + TRO[b + 3] * 1.4, v * 0.7, dt); fxDust(c, TPX[c] - TRO[b + 7] * x - TRO[b + 1] * 1.4, TPY[c], TPZ[c] - TRO[b + 9] * x - TRO[b + 3] * 1.4, v * 0.7, dt); }
    }
    c++;
  }
  shellsStep(dt); bulletsStep(dt); fieldStep(dt); harm(dt); if (lvK > 0) point(dt); back(dt);
  if (btW == 0 && lvK > 0) { if (TKT[2] <= 0) btW = 1; else if (TKT[1] <= 0) btW = 2; else if (btT > TLIM) { btW = 1; i = Math.ceil(TKT[1]) - Math.ceil(TKT[2]); if (i < 0) btW = 2; if (i == 0) btW = 3; } if (btW > 0) { btN = 0; plE = 0; } }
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
    if (kyN == 77) mpO = 1 - mpO; if (kyN == 53 && plD == 0) callGuns();
    if (plD == 0) { if (auP == 0) hands(adt); } else {
      // lost: after a while the next tank
      plD += adt; viA = wrap(viA + adt * 6 - $DELTA_X * 0.2); if (viP > -8) viP -= adt * 3;
      if (plD > 3.2) { if (kyN == 38) meR = mod(meR + m - 1, m); if (kyN == 40) meR = mod(meR + 1, m); if (kyN > 48 && kyN < 58 && kyN - 48 <= m) meR = kyN - 49; if (kyN == 48 && m > 9) meR = 9; plK = erF + meR + 1; if (plD > 5 && (kyN == 13 || kyN == 32 || msN == 1)) { txOff(27, NTX); wreck(PL); TNK[PL] = plK; TSC[PL] = plK; comes(PL, rand(0, 4)); SPT[PL] = 99; loads(); eyeHome(); msO = 1; } } else meR = plK - erF - 1;
    }
    war(adt); if (btW > 0) { plE += adt; if (plE > 3) { state = 3; $M_LOCK = 0; txOff(1, NTX); resultText(); } }
  }
  if (state == 2) { eyeStep(adt); words(adt); }
}
// ---- who has done what: a line for each of team at's crews, from line ai on, at ax, ay (the player's is golden, the lost ones are dim)
let tbO = 0, tbH = 0, CRN = ['정속 후진', '~', '정속 1', '정속 2', '정속 최대'];
function team(at, ai, ax, ay) {
  let c = 0, n = ai * 1, y = ay * 1, s = BLUE, q = '우리 편'; if (at == 2) { s = REDD; q = '상대'; }
  tx(n, str(q, '      격파 · 잃음'), ax, y, 7, -1, s); y -= 3;
  while (c < NU) { c++; if (UTM[c] == at && (lvK > 0 || at == 2 || c == PL)) { n++; y -= 10.5; s = PALE; if (c == PL) s = GOLD; if (UAL[c] == 0 && state == 2) s = '#8a928c'; tx(n, str(SCK[c], ' · ', SCD[c], '    ', TNM[TNK[c]]), ax, y, 7, -1, s); } }
}
function resultText() {
  let i = 0, s = '승리', k = GOLD, a = Math.ceil(TKT[1]), b = Math.ceil(TKT[2]); if (btW == 2) { s = '패배'; k = REDD; } if (btW == 3) { s = '무승부'; k = PALE; } if (a < 0) a = 0; if (b < 0) b = 0;
  tx(1, s, 0, 92, 32, 0, k); tx(2, str(MTI[mapN * 3 - 2], '   ', Math.floor(btT / 60), '분 ', Math.floor(mod(btT, 60)), '초   남은 힘 ', a, ' 대 ', b), 0, 62, 9, 0, PALE);
  tx(5, str('격파  ', SCK[PL], '대'), 0, 38, 12, 0, PALE); tx(6, str('쏜 포탄  ', scS, '    명중  ', scH, '    관통  ', scP), 0, 20, 8.5, 0, PALE); tx(7, str('잃은 전차  ', SCD[PL], '대    차지한 거점  ', scC, '번'), 0, 6, 8.5, 0, PALE); team(1, 27, -146, -20); team(2, 33, 40, -20); tx(8, 'Enter  처음 화면으로', 0, -112, 10, 0, GOLD);
}
// ---- the words over the battle: ten times a second
function words(adt) {
  let i = 0, k = TNK[PL] * SPN - SPN, s = PALE, m = '', x = 0, y = 0, a = 0, b = 0;
  wdT -= adt; bgS -= adt; if ((bgS < 0 || mpO == 1) && TX[11] != '~') txOff(11, 12); if ((mpO == 1 || plD > 0 || viM > 0 && $M_LOCK == 1) && TX[26] != '~') txOff(26, 26); while (i < 4) { i++; FDA[i] -= adt; }
  // (Tab held: at once, not with the next words)
  i = 0; if (key(9) && plD == 0 && paU == 0 && mpO == 0) i = 1; if (i != tbH) { tbH = i * 1; wdT = 0; } i = 0;
  if (wdT <= 0) {
    wdT = 0.1; a = Math.ceil(TKT[1]); if (a < 0) a = 0; b = Math.ceil(TKT[2]); if (b < 0) b = 0; tx(1, a, -88, 126.5, 9, 0, BLUE); tx(2, b, 88, 126.5, 9, 0, REDD); a = Math.floor(TLIM - btT); if (a < 0) a = 0; m = ':'; if (mod(a, 60) < 10) m = ':0'; tx(3, str(Math.floor(a / 60), m, mod(a, 60)), 0, 111, 7, 0, PALE); tx(4, 'A', 0, 126.5, 7, 0, PALE);
    i = 1; while (i < 4) { if (FDA[i] > 0) tx(12 + i, FDT[i], -234, 122 - i * 10, 7, -1, FDC[i]); else txOff(12 + i, 12 + i); i++; }
    // (to try things out: the shells never run out)
    if (lvK == 0) { i = 0; a = 0; while (i < TKS[k + 27]) { i++; if (AMO[i] < 2) a = 1; } if (a == 1) loads(); }
    if (plD == 0 && mpO == 0) {
      s = PALE; m = str(Math.floor(Math.abs(UVL[PL]) * 3.6 + 0.5), ' km/h'); if (crU != 0) m = str(m, '   ', CRN[crU + 2]); if (egO == 1) m = '엔진 꺼짐'; if (egT > 0) m = '시동 거는 중'; if (USD[PL] > 0) { m = str('조종수 교대 ', Math.ceil(USD[PL]), '초'); s = REDD; } tx(5, m, -180, -76, 8, -1, s); m = '장전됨'; s = '#7be495'; if (URL[PL] > 0) { m = str('장전 ', Math.floor(URL[PL] * 10) / 10, '초'); s = GOLD; } if (TKS[k + 47] > 0) m = str(m, '   준비탄 ', URD[PL]); if (UBR[PL] <= 0) { m = '포를 쏠 수 없음'; s = REDD; } if (URL[PL] > 0 && TKS[k + 39] == 3 && crewOf(PL, 3) == 0) m = str(m, ' (장전수 없음)'); if (USG[PL] > 0) { m = str('포수 교대 ', Math.ceil(USG[PL]), '초'); s = REDD; } tx(6, m, -180, -88, 7.5, -1, s);
      i = 0; while (i < 4) { i++; if (i <= TKS[k + 27]) { s = '#aeb6ae'; if (UCH[PL] == i) s = PALE; if (USH[PL] == i && USH[PL] != UCH[PL]) s = GOLD; if (AMO[i] < 1) s = '#6c736c'; tx(6 + i, str(i, '  ', SHM[TKS[k + 26] + i], '  ', AMO[i]), -180, -89 - i * 9, 6.5, -1, s); } else if (i == TKS[k + 27] + 1 && TKS[k + 46] + ESK[TNK[PL]] > 0) { s = '#aeb6ae'; if (USM[PL] + esL * ESK[TNK[PL]] < 1) s = '#6c736c'; m = str('G  연막  ', USM[PL]); if (ESK[TNK[PL]] == 1) { m = str(m, '    H  엔진 연막  ', Math.ceil(esL), '초'); if (TKS[k + 46] < 1) m = str('H  엔진 연막  ', Math.ceil(esL), '초'); if (esO == 1) s = GOLD; } tx(6 + i, m, -180, -89 - i * 9, 6.5, -1, s); } else txOff(6 + i, 6 + i); }
      m = '5  포격 요청'; s = PALE; if (myT > 0) { m = str('5  포격   ', Math.ceil(myT), '초'); s = '#8f978f'; } if (myS > 0) { m = '포격 중'; s = GOLD; } tx(22, m, 200, -52, 6.5, 0, s);
    } else { txOff(5, 10); txOff(22, 22); }
    // a hit: what it was
    if (hxT > 0 && mpO == 0) { x = 240 * (2 * hxX + hxW) / sW - 240; y = 135 - 270 * (hxY + hxH) / sH; m = '관통'; if (hsR == 2) m = '도탄'; if (hsR == 3) m = '못 뚫음'; if (hsR == 4) m = '겉에서 터짐'; if (hsR == 5) m = '궤도'; if (hsR == 6) m = '포신'; tx(17, str(TNM[TNK[hxC]], '   ', m), x, y - 8, 8, 0, PALE); m = str('장갑 ', Math.floor(hsA + 0.5), ' mm   각도 ', Math.floor(hsG + 0.5), '°'); if (hsM > 0) m = str(m, '   승무원 ', hsM, '명'); if (hsB == 1) m = str(m, '   탄약'); if (hsF == 1) m = str(m, '   불'); tx(18, m, x, y - 18, 6.5, 0, GOLD); } else txOff(17, 18);
    if (viM == 1 && plD == 0 && paU == 0 && mpO == 0) { m = str('거리  ', rgS, ' m'); if (TKS[k + 42] == 2) m = str('레이저  ', rgS, ' m'); if (rgT > 0) m = '거리 재는 중'; tx(19, m, 0, -103, 8.5, 0, PALE); tx(20, str(TKS[k + 20 + viZ], '배   Z X 거리   R 재기'), 52, -112, 6, -1, '#c4cac2'); }
    else if (viM == 2 && plD == 0 && paU == 0 && mpO == 0) { m = '쌍안경'; if (rgT > 0) m = '거리 재는 중'; else if (rgG > 0) m = str('거리  ', rgS, ' m'); tx(19, m, 0, -103, 8.5, 0, PALE); tx(20, 'R 거리 재기   B 내리기', 52, -112, 6, -1, '#c4cac2'); } else if (gmD > 0 && plD == 0 && paU == 0 && mpO == 0 && tbH == 0) { tx(19, str(Math.floor(gmD + 0.5), ' m'), 16, -12, 6.5, -1, PALE); txOff(20, 20); } else txOff(19, 20);
    // what is broken
    m = '~'; s = GOLD; if (UTG[PL] < 1) m = '포탑을 손으로 돌립니다'; if (UEN[PL] < 1) m = '엔진이 약해졌습니다'; if (UBR[PL] <= 0) m = '포미가 부서졌습니다'; if (UEN[PL] <= 0) m = '엔진이 부서졌습니다'; if (UGB[PL] <= 0) m = '변속기가 부서졌습니다'; if (UKL[PL] > 0 || UKR[PL] > 0) m = '궤도가 끊어졌습니다'; if (m != '~') { a = Math.ceil(broken(PL)); if (rpO == 1) m = str('수리 중  ', a, '초   ·   F  그만두기'); else m = str(m, '   ·   F를 누르고 있으면 고칩니다 (', a, '초)'); }
    if (egO == 1 && m == '~') m = '엔진을 껐습니다   ·   I 또는 W로 켭니다'; if (UFI[PL] > 0) { m = '전차에 불이 났습니다'; if (UEX[PL] > 0) m = '전차에 불이 났습니다   ·   6  불 끄기'; if (exT > 0) m = '불을 끄는 중'; s = REDD; } if (jmT > 0.2) { m = str('전차를 버립니다  ', Math.ceil(2.5 - jmT), '초'); s = REDD; } if (plD > 0) m = '~'; if (m == '~') txOff(25, 25); else tx(25, m, 0, -36, 8, 0, s);
    if ($M_LOCK == 0 && paU == 0 && plD == 0 && auP == 0) { m = '화면을 누르면 마우스로 조준합니다'; if (lkN > 2) m = '마우스를 화면 가장자리로 움직이면 그쪽으로 돕니다'; tx(26, m, 0, 98, 7.5, 0, GOLD); hnT = btT + 4; } else if (btT > 25) { if (btT > hnT) txOff(26, 26); } else if (TX[26] == '~' && viM == 0 && mpO == 0 && plD == 0) hint();
    // (on the large map: who has done what)
    if (mpO == 1 && plD == 0 && paU == 0) { tbO = 1; team(1, 27, -233, -6); team(2, 33, 129, -6); } else if (tbH == 1) { tbO = 1; team(1, 27, -146, 52); team(2, 33, 40, 52); } else if (tbO == 1) { tbO = 0; txOff(27, 38); }
    // the next tank
    if (plD > 3.2) { tx(37, '다음 전차', -226, 88, 11, -1, GOLD); tankList(); m = '위아래 글쇠로 고르고 Enter'; if (plD < 5) m = str('준비 중  ', Math.ceil(5 - plD)); tx(38, m, -226, MNY[erM] - 18, 7, -1, PALE); }
    if (paU == 1) { tx(27, '잠시 멈춤', 0, 30, 20, 0, PALE); tx(28, '누르면 이어서 합니다', 0, 4, 9, 0, GOLD); tx(29, 'T  처음 화면으로', 0, -14, 8, 0, PALE); }
  }
}
