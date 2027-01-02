// ============================================================
// The hall (state 5): who is there, the room where people gather, the best players, what everybody says. Who moves what in the battle that follows: src/net.js.
// ============================================================
// what was said, one text each: ~ name │ words
let RT_채팅 = [];
// 1: a line is being typed (the thread below asks for it), 2: it is there; what; seconds until the next one may be sent; how many lines there were, the last of them, how long ago it came (s)
let chQ = 0, chT = '', chS = 0, chN = -1, chL = '~', chA = 99;
// (words that are not for a game for everybody)
let BAD = ['시발', '씨발', '시바', '씨바', 'ㅅㅂ', 'ㅆㅂ', '병신', 'ㅂㅅ', '븅신', '개새', '새끼', '쌔끼', '지랄', 'ㅈㄹ', '좆', '존나', '닥쳐', '꺼져', '미친놈', '미친년', '애미', '느금', '엠창', '섹스', '보지', '자지', '창녀', 'fuck', 'shit', 'bitch'];
// the best eight of the list: name, points, experience; the same as they are being looked up, how far that has come; until the words are written again, until the best are looked up again
let HBN = ['~', '~', '~', '~', '~', '~', '~', '~'], HBP = [0, 0, 0, 0, 0, 0, 0, 0], HBX = [0, 0, 0, 0, 0, 0, 0, 0], HCN = ['~', '~', '~', '~', '~', '~', '~', '~'], HCP = [-1, -1, -1, -1, -1, -1, -1, -1], HCX = [0, 0, 0, 0, 0, 0, 0, 0], hlI = 0, hlT = 0, hlR = 0;
// (the thread that asks: the picture goes on meanwhile; the keys belong to the line as long as it is open)
on('start', 'main', function () { hideAnswer(); for (;;) { if (chQ == 1) { ask('할 말을 쓰고 Enter를 누르십시오 (그만두려면 빈칸)'); chT = answer(); chQ = 2; } if (kpQ == 1) { ask('계정 코드를 붙여 넣고(Ctrl+V) Enter를 누르십시오 (그만두려면 빈칸)'); kpW = answer(); kpQ = 2; } } });
function chatStep(adt) {
  let s = '~', i = 0, n = RT_채팅.length;
  chS -= adt; chA += adt; if (n > 0) s = RT_채팅[n]; if (n != chN || s != chL) { if (chN >= 0) chA = 0; chN = n; chL = s; }
  if (chQ == 2) {
    chQ = 0; s = replace(str('', chT), '│', ' '); if (strlen(s) > 40) s = substr(s, 1, 40); while (i < BAD.length) { i++; s = replace(s, BAD[i], '**'); }
    // (an empty line comes back as 0)
    if (strlen(s) > 0 && s != '0' && chS <= 0 && nwM > 0) { chS = 1.5; if (rkOn == 1) post(31, str('~', myN, '│', s)); else post(31, str('~손님│', s)); post(32, '~'); }
  }
}
// (line ai of them, to be read)
function chatOf(ai) { let s = RT_채팅[ai], i = indexOf(s, '│'), r = '~'; if (i > 2 && strlen(s) > i) r = str(substr(s, 2, i - 1), ' :  ', substr(s, i + 1, strlen(s))); return r; }
// (three of the list each time: an account is opened for each)
function topSome() {
  let c = 0, j = 0, n = RT_순위.length, go = 0;
  while (c < 3 && hlI < n) {
    c++; hlI++; go = 0; if (entry(hlI) == 1) { if (OPD[2] >= PLACE && OPD[1] > HCP[8]) go = 1; }
    if (go == 1) { j = 8; while (go == 1) { go = 0; if (j > 1) { if (OPD[1] > HCP[j - 1]) { HCN[j] = HCN[j - 1]; HCP[j] = HCP[j - 1]; HCX[j] = HCX[j - 1]; j += -1; go = 1; } } } HCN[j] = prS; HCP[j] = OPD[1] * 1; HCX[j] = OPD[4] * 1; }
  }
  if (hlI >= n) { j = 0; while (j < 8) { j++; HBN[j] = HCN[j]; HBP[j] = HCP[j] * 1; HBX[j] = HCX[j] * 1; HCN[j] = '~'; HCP[j] = -1; } hlI = 0; hlR = 6; }
}
// ---- into the hall: the title's tank in the meadow behind it
function hallNew() { let i = 0; titleNew(); state = 5; hpO = 0; hlT = 0; hlR = 0; }
// how somebody is written: his tier, or that he has none yet
function tierOfMan(ai) { let s = '배치 중'; if (NPB[ai] >= PLACE) s = tierText(NPP[ai]); return s; }
// another era or map, as the room has it
function hallLoad() { let k = plK - erF - 1, w = 0; if (rmE != erN) w = 1; if (rmM != mapN) w += 2; erN = rmE * 1; mapN = rmM * 1; loadGo(w); plK = erF + k + 1; }
function hallStep(adt) {
  let n = 0, k = plK - erF - 1, x = mouseX(), y = mouseY();
  titleEye(adt);
  if (kyN == 38) k = mod(k + erM - 1, erM); if (kyN == 40) k = mod(k + 1, erM); if (msN == 1 && x > -236 && x < 18 && y > -88 && y < -70) k = mod(k + 1, erM);
  if (k != plK - erF - 1) { plK = erF + k + 1; TNK[1] = plK; TSC[1] = plK; unitPut(1, hmX, hmZ, hmA); TTU[1] = 14; TGU[1] = 1.5; treads(); histOk = 0; if (nwS > 0.05) nwS = 0.05; hlT = 0; }
  if (msN == 1 && y > -112 && y < -94) { if (x > -236 && x < -130) n = 1; if (x > -126 && x < -60) n = 2; if (x > -56 && x < 18) n = 3; } if (kyN == 13 || kyN == 32) n = 1; if (kyN == 79) n = 2; if (kyN == 27) n = 3;
  if (n == 1 && nwR == 0 && nwM == 2) { seek(); hlT = 0; } if (n == 2 && chQ == 0) chQ = 1;
  if (n == 3) { if (nwR > 0) { netLeave(); hlT = 0; } else { netClose(); titleNew(); } }
  if (state == 5) { hlR -= adt; if (hlR < 0) topSome(); hlT -= adt; if (hlT <= 0) { hlT = 0.2; hallText(); } if (nwR > 0 && nwB == 0 && rmF > 0 && (rmE != erN || rmM != mapN)) hallLoad(); }
}
// (one of the ten places of the room: line al)
function placeText(al, as, ax, ay) { let s = as * 1, i = NSL[s], k = '#8f978f', m = 'AI'; if (i > 0) { m = str(NPN[i], '   ', tierOfMan(i)); k = PALE; if (NPG[i] == 0) m = str(NPN[i], '   불러오는 중'); if (i == nwP) k = GOLD; } tx(al, m, ax, ay, 7.5, -1, k); }
function hallText() {
  let i = 0, n = people(0), s = '~', j = 0, r = 0, a = '~';
  cardText(); tx(1, '온라인 대전', -228, 116, 18, -1, GOLD); s = str('지금 ', n, '명이 들어와 있습니다'); if (nwM == 1) s = '누가 있는지 살피는 중'; if (nwR > 0) { s = '전투에 들어가는 중'; if (rmF == 1) { s = '곧 시작합니다'; if (rmT > 0) s = str('함께할 사람을 기다리는 중   ', Math.ceil(rmT), '초'); } } a = PALE; if (svO == 2 && rkOn == 1) { a = REDD; if (nwR == 0) s = '실시간 서버에 이어지지 않았습니다'; } tx(2, s, -228, 97, 9, -1, a);
  s = 'Enter를 누르면 방을 찾고, 없으면 새로 엽니다'; if (nwR > 0) s = '시간이 되면 빈자리는 AI가 채웁니다'; if (rkOn == 0) s = '엔트리에 로그인하고 작품 페이지에서 실행해야 다른 사람을 만납니다'; else if (svO == 2) s = '작품을 공유한 뒤에는 만든 사람이 만들기 화면에서 한 번 더 저장해야 합니다'; tx(3, s, -228, 81.5, 6.5, -1, '#aeb6ae');
  if (nwR > 0) {
    // the room: its two sides
    txOff(21, 24); tx(4, '1팀', -228, 66, 7, -1, BLUE); tx(5, '2팀', -102, 66, 7, -1, REDD); while (i < 5) { i++; placeText(5 + i, i, -228, 65 - i * 13); placeText(10 + i, i + 5, -102, 65 - i * 13); }
    tx(16, str(MTI[rmM * 3 - 2], '   ·   ', ERT[rmE], '   ·   ', SKN2[rmS], '   ·   AI ', LVN[rmL + 1]), -228, -24, 7, -1, '#c4cac2');
  } else {
    // everybody who is there; the rooms
    tx(4, '들어와 있는 사람', -228, 66, 7, -1, BLUE); txOff(5, 5); txOff(16, 16); while (i < NPM && j < 10) { i++; if (NPA[i] < NGONE) { j++; a = tierOfMan(i); if (NPR[i] > 0) { a = str(a, '   ', NPR[i], '번 방'); } s = PALE; if (i == nwP) s = GOLD; n = 65 - j * 13; r = -228; if (j > 5) { r = -102; n += 65; } tx(5 + j, str(NPN[i], '   ', a), r, n, 7.5, -1, s); } } while (j < 10) { j++; txOff(5 + j, 5 + j); }
    i = 0; n = 0; while (i < NRO) { i++; if (RMA[i] < 3 && RMF[i] > 0 && RMF[i] < 3) { n++; s = str(i, '번 방   ', MTI[RMM[i] * 3 - 2], '  ·  ', ERT[RME[i]], '   ', RMN[i], '명   '); if (RMF[i] == 1) s = str(s, '모이는 중'); else s = str(s, '전투 ', Math.floor(RMT[i] / 60), '분째'); tx(20 + n, s, -228, -6 - n * 11, 7, -1, '#c4cac2'); } } while (n < 4) { n++; txOff(20 + n, 20 + n); }
  }
  tx(17, str('내 전차    ', TNM[plK], '      ↑ ↓ 바꾸기'), -228, -79, 8, -1, PALE); s = 'Enter  대전 찾기'; if (nwR > 0) s = '기다리는 중'; tx(18, s, -183, -103, 8.5, 0, INK); tx(19, 'O  대화', -93, -103, 7.5, 0, PALE); s = 'Esc  나가기'; if (nwR > 0) s = 'Esc  그만두기'; tx(20, s, -19, -103, 7.5, 0, PALE);
  // the best; what was said
  tx(25, '순위', 34, 58, 7.5, -1, GOLD); i = 0; while (i < 8) { i++; if (HBN[i] != '~') { levelOf(HBX[i]); s = str(i, '   ', HBN[i], '   ', tierText(HBP[i]), '   LP ', HBP[i], '   Lv ', lvN); a = '#c4cac2'; if (HBN[i] == myN) a = GOLD; tx(25 + i, s, 34, 58 - i * 9.6, 6.8, -1, a); } else if (i == 1) tx(26, '배치 전투 다섯 판을 마치면 이름이 오릅니다', 34, 48.4, 6.5, -1, '#aeb6ae'); else txOff(25 + i, 25 + i); }
  tx(34, '대화', 34, -32, 7.5, -1, GOLD); chatText(35, 9, 34, -43, 9.8); levelOf(RKD[4]);
}
// (the last an lines of what was said: from line al on, the oldest at ax ay)
function chatText(al, an, ax, ay, ad) { let n = RT_채팅.length, i = n - an, j = 0; if (i < 0) i = 0; while (j < an) { if (i < n) { i++; tx(al + j, chatOf(i), ax, ay - j * ad, 6.8, -1, PALE); } else txOff(al + j, al + j); j++; } }
function hallDraw() {
  let i = 0;
  box(-240, -135, 24, 135, 0, INK, 30); box(24, -135, 240, 67, 0, INK, 30); cardDraw(); if (nwR == 0 && nwM == 2) box(-236, -112, -130, -94, 2, GOLD, 14); else box(-236, -112, -130, -94, 2, '#8a8f88', 30); box(-126, -112, -60, -94, 2, '#ffffff', 84); box(-56, -112, 18, -94, 2, '#ffffff', 84); box(-236, -88, 18, -70, 2, '#ffffff', 90);
  if (nwR > 0) { pen('#ffffff', 0.8, 75); ln(-228, 59, -110, 59); ln(-102, 59, 14, 59); if (rmF == 1 && rmT > 0) gauge(-228, 89.5, 240, rmT / 15, GOLD); }
}
