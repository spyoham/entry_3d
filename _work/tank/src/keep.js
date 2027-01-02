// ============================================================
// The account: what a player has come to (src/rank.js RKD), sealed into fifty letters. In that form it is kept in the browser and stands in the list of the best, and in that form the player can take it away and bring it back (state 6).
// Every letter depends on all the others and on numbers that stand in the work only: one letter changed, and nothing opens any more. It carries the id of whoever was signed in and opens for nobody else.
// (The numbers are in the work: this stops changing an account and sharing it, not somebody who takes the packed work itself apart. In these sources they are not.)
// ============================================================
let $CLIPBOARD = '';
// kept in the browser: a text for each who has played here, the one of the last battle last; which of them is the player's (0: none yet)
let AT_계정 = [], rkI = 0;
// so many letters, rounds (the numbers they begin with, KPK, come from data/seal.json, which is not in git: build.mjs); the letters (none that looks like another), and how they may be typed; those of an id
const KPN = 50, KPR = 6, KPP = 33554393;
let KPA = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', KPB = '0123456789abcdefghjkmnpqrstvwxyz', KPL = 'abcdefghijklmnopqrstuvwxyz0123456789_-.@ABCDEFGHIJKLMNOPQRSTUVWXYZ';
// (KPH, 2350 syllables, comes from build.mjs); what the rounds begin with besides: 0 for what the player has, for a line of the best the number of his name, so that it opens under no other
let kpY = 0;
// the fifty numbers (0 .. 31) that are sealed or opened, up to where they are written or read; how many letters the last text had
let KPX = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], kpJ = 0, kpM = 0;
// what the last text says that was opened: as RKD, then the day on which it was sealed
let OPD = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
// ---- six rounds over all of them, forwards and backwards by turns; what has just been sealed decides how the next one is: ad 1 seals, -1 opens
function kpTurn(ad) {
  let r = 0, p = 0, i = 0, j = 0, h = 0, v = 0, w = 0;
  while (r < KPR) {
    r++; p = r * 1; if (ad < 0) p = KPR + 1 - r; h = mod(KPK[p] + kpY, KPP); i = 0;
    while (i < KPN) {
      i++; j = i * 1; if (mod(p, 2) == 0) j = KPN + 1 - i;
      v = KPX[j] * 1; w = mod(v + ad * mod(Math.floor(h / 331), 32) + 32, 32); KPX[j] = w; if (ad < 0) w = v * 1;
      h = mod(mod(h * h, KPP) * h + w * 1048583 + KPK[p] + i * 7919, KPP);
    }
  }
}
// (a number as an of the fifty, the highest first; and back)
function kpPut(av, an) { let i = an * 1, d = 1, v = Math.floor(av + 0.5); while (i > 1) { d = d * 32; i += -1; } if (v < 0) v = 0; if (v > d * 32 - 1) v = d * 32 - 1; while (d >= 1) { kpJ++; KPX[kpJ] = mod(Math.floor(v / d), 32); d = d / 32; } }
function kpGet(an) { let i = 0, v = 0; while (i < an) { i++; kpJ++; v = v * 32 + KPX[kpJ]; } return v; }
// (a number for a text: a name, an id)
function textKey(atext) { let i = 0, n = strlen(atext), h = 7919, v = 0, c = ''; if (n > 40) n = 40; while (i < n) { i++; c = charAt(atext, i); v = indexOf(KPL, c); if (v == 0) v = indexOf(KPH, c) + 100; h = mod(mod(h * h, KPP) * 5 + h * 31 + v * 65537 + i * 257, KPP); } return h; }
// ---- the account as a text; and what a text says (1: it is whole). Whatever else stands before the letters or between them is left out
function kpSeal(akey) {
  let i = 0, s = '';
  kpY = akey * 1; kpJ = 0; kpPut(1, 1); kpPut(rand(0, 32767), 3); kpPut(0, 7); kpPut(RKD[9], 4); kpPut(RKD[1], 3); kpPut(RKD[7], 3); kpPut(RKD[2], 4); kpPut(RKD[3], 4); kpPut(RKD[8], 4); kpPut(RKD[5], 4); kpPut(RKD[6], 4); kpPut(RKD[4], 6); kpPut(today(), 3);
  kpTurn(1); while (i < KPN) { i++; s = str(s, charAt(KPA, KPX[i] + 1)); } return s;
}
function kpOpen(atext, akey) {
  let i = strlen(atext), n = strlen(atext) - 400, k = KPN * 1, c = '', v = 0, ok = 0;
  while (i > 0 && i > n && k > 0) {
    c = charAt(atext, i); v = indexOf(KPA, c); if (v == 0) v = indexOf(KPB, c); if (v == 0) { if (c == 'O' || c == 'o') v = 1; if (c == 'I' || c == 'i' || c == 'L' || c == 'l') v = 2; if (c == 'U' || c == 'u') v = 28; }
    if (v > 0) { KPX[k] = v - 1; k += -1; } i += -1;
  }
  kpM = KPN - k; kpY = akey * 1;
  if (k == 0) {
    kpTurn(-1); kpJ = 0; i = kpGet(1); v = kpGet(3); v = kpGet(7); if (i == 1 && v == 0) ok = 1;
    if (ok == 1) { OPD[9] = kpGet(4); OPD[1] = kpGet(3); OPD[7] = kpGet(3); OPD[2] = kpGet(4); OPD[3] = kpGet(4); OPD[8] = kpGet(4); OPD[5] = kpGet(4); OPD[6] = kpGet(4); OPD[4] = kpGet(6); OPD[10] = kpGet(3); }
  }
  return ok;
}
// (tsW 1 seals the account into tsT, 2 opens tsT, tsO 1 when it does, 3 seals it for a line of the best under the name tsT: test/keep.mjs) // (tests)
function keepTest() { if (tsW == 1) { tsW = 0; tsT = kpSeal(0); } if (tsW == 2) { tsW = 0; tsO = kpOpen(tsT, 0); } if (tsW == 3) { tsW = 0; tsT = kpSeal(textKey(tsT)); } } // (tests)
// ---- a number for the id of whoever is signed in (0: nobody); a day as a number, and as it is written
function whoseId() {
  let s = userId(), r = 0;
  if (s == ' ' || s == '' || s == 'guest') s = myN; if (rkOn == 1) { r = textKey(s); r = mod(r, 1048575) + 1; } return r;
}
function today() { return (dateYear() - 2026) * 372 + dateMonth() * 31 + dateDay() - 32; }
function dayText(av) { let m = mod(Math.floor(av / 31), 12) + 1, d = mod(av, 31) + 1, a = '-', b = '-'; if (m < 10) a = '-0'; if (d < 10) b = '-0'; return str(2026 + Math.floor(av / 372), a, m, b, d); }
// the place of account aw among those that are kept, 0: it is not there (OPD says then what it has)
function keptOf(aw) { let i = AT_계정.length, r = 0; while (i > 0 && r == 0) { if (kpOpen(AT_계정[i], 0) == 1) { if (OPD[9] == aw) r = i * 1; } i += -1; } return r; }
// ---- the page (state 6): 0 the account, 1 its text too, 2 a text has come: what it says (CAD) beside the account at hand, 3 that is the account now; what is said about it, in which colour; 1 a text is being typed (the thread in src/hall.js asks for it), 2 it is there: kpW; what the clipboard held last; until it is looked at after Ctrl+V; the two lines of letters
let kpS = 0, kpT = '~', kpK = PALE, kpQ = 0, kpW = '', kpC = '', kpD = 0, kpU = '~', kpV = '~', CAD = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
function keepNew() { state = 6; txOff(1, NTX); rankLoad(); kpS = 0; kpT = '~'; kpC = $CLIPBOARD; if (kpQ == 2) kpQ = 0; keepText(); }
// the account goes out: to the clipboard, and onto the picture for whoever would rather write it down
function keepGive() {
  let s = '~', i = 0, a = '';
  kpS = 0; kpK = REDD; kpT = '아직 싸운 적이 없어 내보낼 것이 없습니다';
  if (RKD[2] > 0) {
    s = kpSeal(0); kpU = ''; kpV = ''; while (i < 10) { if (i > 0) a = str(a, '-'); a = str(a, substr(s, i * 5 + 1, i * 5 + 5)); if (i < 5) kpU = str(kpU, substr(s, i * 5 + 1, i * 5 + 5), '   '); else kpV = str(kpV, substr(s, i * 5 + 1, i * 5 + 5), '   '); i++; }
    s = '전차전 계정 ('; if (rkOn == 1) s = str(s, myN, ', '); kpC = str(s, tierText(RKD[1]), ', ', RKD[2], '전, ', dayText(today()), ') ', a); $CLIPBOARD = kpC;
    kpS = 1; kpK = PALE; kpT = '코드를 복사했습니다. 메모장 같은 곳에 붙여 넣어 두십시오';
  }
}
// a text has come in: is it whole, is it his, is it not behind what he has?
function keepRead(atext) {
  let me = whoseId(), i = 0, o = 0, b = 0, x = 0, p = 0;
  kpS = 0; kpK = REDD;
  if (kpOpen(atext, 0) == 0) { kpT = '열리지 않는 코드입니다. 한 글자만 달라도 열리지 않습니다'; if (kpM < KPN) kpT = str('글자가 모자랍니다 (', kpM, ' / ', KPN, ')'); }
  else {
    while (i < 10) { i++; CAD[i] = OPD[i] * 1; } if (me > 0 && CAD[9] == 0) CAD[9] = me * 1; o = CAD[9] * 1;
    if (o == RKD[9]) { b = RKD[2] * 1; x = RKD[4] * 1; p = RKD[1] * 1; } else if (keptOf(o) > 0) { b = OPD[2] * 1; x = OPD[4] * 1; p = OPD[1] * 1; }
    if (me > 0 && o != me) kpT = '다른 아이디의 코드입니다. 내보낸 아이디로 로그인하십시오';
    else if (CAD[2] < b || CAD[2] == b && CAD[4] < x) kpT = str('지금 계정이 더 앞서 있어 그대로 둡니다 (지금 ', b, '전, 코드 ', CAD[2], '전)');
    else if (CAD[2] == b && CAD[4] == x && CAD[1] == p) { kpT = '지금 계정과 같은 코드입니다'; kpK = PALE; }
    else { kpS = 2; kpT = '~'; }
  }
}
function keepTake() { let i = 0; if (CAD[9] != RKD[9]) rkI = keptOf(CAD[9]); while (i < 9) { i++; RKD[i] = CAD[i] * 1; } rankSave(); kpS = 3; kpK = '#9be27a'; kpT = '계정을 불러왔습니다'; }
function keepStep(adt) {
  let n = 0, x = mouseX(), y = mouseY(), s = '', go = 0;
  titleEye(adt);
  if (msN == 1 && y > -112 && y < -94) { if (x > -236 && x < -148) n = 1; if (x > -144 && x < -56) n = 2; if (x > -52 && x < 18) n = 3; if (kpS == 2 && n == 2) n = 1; } if (kyN == 49) n = 1; if (kyN == 50) n = 2; if (kyN == 27) n = 3; if (kpQ == 1) n = 0;
  if (kyN == 86 && key(17)) kpD = 0.25; if (kpD > 0) { kpD -= adt; if (kpD <= 0) kpC = '~'; }
  if (kpQ == 2) { kpQ = 0; s = str('', kpW); go = 1; kpT = '~'; keepText(); } if ($CLIPBOARD != kpC) { kpD = 0; kpC = $CLIPBOARD; s = str('', kpC); go = 1; } if (strlen(s) < 2) go = 0; // (an empty line comes back as 0)
  if (go == 1) keepRead(s);
  else if (kpS == 2) { if (kyN == 13 || n == 1) { keepTake(); n = 1; } else if (n == 3) kpS = 0; }
  else { if (n == 1) keepGive(); if (n == 2 && kpQ == 0) kpQ = 1; if (n == 3) titleNew(); }
  if (state == 6 && (go == 1 || n > 0)) keepText();
}
// (an account in three lines from line al on, at height ay: the one at hand, or aw 1: the one that has come)
function manText(al, aw, ay) {
  let p = RKD[1] * 1, b = RKD[2] * 1, g = RKD[3] * 1, x = RKD[4] * 1, d = RKD[5] * 1, l = RKD[6] * 1, q = RKD[8] * 1, s = '배치 전투'; if (aw == 1) { p = CAD[1] * 1; b = CAD[2] * 1; g = CAD[3] * 1; x = CAD[4] * 1; d = CAD[5] * 1; l = CAD[6] * 1; q = CAD[8] * 1; }
  if (b >= PLACE) { s = tierText(p); s = str(s, '    LP ', tiL); } tx(al, s, -228, ay, 9.5, -1, PALE); levelOf(x); tx(al + 1, str('Lv ', lvN, '   ', levelText(), '    EXP ', x), -228, ay - 13, 7.5, -1, '#c4cac2'); tx(al + 2, str(b, '전 ', g, '승    사람과 ', q, '전    격파 ', d, '    잃음 ', l), -228, ay - 24.5, 7.5, -1, '#c4cac2');
}
function keepText() {
  let s = '지금 계정';
  tx(1, '계정', -228, 116, 18, -1, GOLD); if (rkOn == 1) tx(2, '전적은 이 컴퓨터의 크롬(엔트리 가속기)과 서버의 순위표에 남습니다.', -228, 98.5, 6.8, -1, '#c4cac2'); else tx(2, '전적은 이 컴퓨터의 크롬(엔트리 가속기) 안에만 남습니다.', -228, 98.5, 6.8, -1, '#c4cac2'); tx(3, '가속기를 지우거나 컴퓨터를 바꾸기 전에 코드를 내보내 두십시오.', -228, 89, 6.8, -1, '#c4cac2');
  if (rkOn == 1) s = str(s, '    ', myN); tx(4, s, -228, 69, 7, -1, BLUE); manText(5, 0, 56); txOff(8, 13);
  if (kpS == 1) { tx(8, '내보낸 코드', -228, 12, 7, -1, GOLD); tx(12, kpU, -226, -4, 11, -1, PALE); tx(13, kpV, -226, -21, 11, -1, PALE); }
  if (kpS == 2) { tx(8, str('코드의 계정    ', dayText(CAD[10]), '에 내보냄'), -228, 12, 7, -1, GOLD); manText(9, 1, -1); }
  if (kpQ == 1) tx(14, '아래 칸에 코드를 붙여 넣고(Ctrl+V) Enter를 누르십시오', -228, -48, 7.5, -1, GOLD); else if (kpT == '~') txOff(14, 14); else tx(14, kpT, -228, -48, 7.5, -1, kpK);
  if (kpS == 2) { tx(15, '이 계정으로 바꿀까요?', -228, -48, 8, -1, PALE); tx(16, 'Enter  바꾸기', -146, -103, 8.5, 0, INK); txOff(17, 17); s = 'Esc  그만두기'; } else { s = '코드를 붙여 넣으려면 Ctrl+V를 눌러도 됩니다'; if (kpQ == 1) s = '그만두려면 빈칸으로 Enter를 누르십시오'; tx(15, s, -228, -81, 6.5, -1, '#aeb6ae'); tx(16, '1  내보내기', -192, -103, 8, 0, INK); tx(17, '2  불러오기', -100, -103, 8, 0, PALE); s = 'Esc  나가기'; }
  tx(18, s, -17, -103, 7.5, 0, PALE); cardText();
}
function keepDraw() {
  box(-240, -135, 24, 135, 0, INK, 15); cardDraw(); if (kpS == 1) box(-234, -31, 18, 5, 2, '#ffffff', 90);
  if (kpS == 2) box(-236, -112, -56, -94, 2, GOLD, 14); else { box(-236, -112, -148, -94, 2, GOLD, 14); box(-144, -112, -56, -94, 2, '#ffffff', 84); } box(-52, -112, 18, -94, 2, '#ffffff', 84);
}
