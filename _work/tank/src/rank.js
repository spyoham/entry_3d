// ============================================================
// What a player has come to. In one battle: score, and spawn points (SP) for the next tank and for an air strike. From battle to battle: tier and league points (LP), experience (EXP) and level.
// It is kept in this browser by the accelerator (names that begin with @), and for whoever is signed in on Entry's server too, in the real-time list of the best: in both as a sealed text (src/keep.js).
// ============================================================
// what he has: 1 league points in all (seven tiers of 4 x 100, from 2800 on a ladder without end; -1: nothing has been read yet), 2 battles, 3 won, 4 experience, 5 tanks destroyed, 6 lost, 7 the most points ever, 8 battles against people, 9 whose it is (a number for his id, 0: nobody was signed in)
let RKD = [-1, 0, 0, 0, 0, 0, 0, 0, 0], AT_확장프로그램 = 0, svS = 0;
function AT_비동기저장() { svS = 1; }
// the best, one text each: ~ name │ his account, sealed together with the name
let RT_순위 = [];
const LP0 = 1000, PLACE = 5, TOPN = 100;
let TIN = ['아이언', '브론즈', '실버', '골드', '플래티넘', '에메랄드', '다이아몬드', '마스터', '그랜드마스터', '챌린저'], ROM = ['I', 'II', 'III', 'IV'];
// (the tiers' colours: light, as it is, dark)
let TCL = ['#a79f98', '#dda07a', '#e6eef3', '#ffe08a', '#a5f0e4', '#9df5b4', '#cfe4ff', '#ecc4ff', '#ffc2b8', '#fff2b8'], TCM = ['#6b635d', '#9c6540', '#9fb0bc', '#d9a02f', '#3fb3a6', '#25b45c', '#5f9bf5', '#a44be0', '#e0402f', '#49c8f0'], TCD = ['#3a3531', '#56331e', '#5d6b76', '#8a5c12', '#1c6a66', '#0f6a38', '#2b4fae', '#5a1f8f', '#7d1414', '#1b6fb0'];
// what a level is called, from which on
let LVA = ['이병', '일병', '상병', '병장', '하사', '중사', '상사', '원사', '준위', '소위', '중위', '대위', '소령', '중령', '대령', '준장', '소장', '중장', '대장', '원수'], LVF = [1, 3, 6, 10, 14, 18, 22, 26, 30, 34, 38, 43, 48, 54, 60, 67, 75, 83, 91, 100];
// ---- of so many points: the tier (0 .. 9), the division (4 .. 1; 0: none any more), the points in it
let tiT = 0, tiD = 0, tiL = 0;
function tierOf(ap) {
  let p = ap * 1; if (p < 0) p = 0;
  if (p < 2800) { tiT = Math.floor(p / 400); tiD = 4 - Math.floor(mod(p, 400) / 100); tiL = mod(p, 100); } else { tiT = 7; if (p >= 3200) tiT = 8; if (p >= 3600) tiT = 9; tiD = 0; tiL = p - 2800; }
}
function tierText(ap) { let s = '~'; tierOf(ap); s = TIN[tiT + 1]; if (tiD > 0) s = str(s, ' ', ROM[tiD]); return s; }
// ---- of so much experience: the level, how much of it there is towards the next one, how much that takes
let lvN = 1, lvX = 0, lvM = 1;
function levelOf(ax) { lvN = 1; lvX = ax * 1; lvM = 400; while (lvX >= lvM && lvN < 999) { lvX = lvX - lvM; lvN++; lvM = 300 + 100 * lvN; } }
function levelText() { let i = 1, n = 1; while (i <= LVF.length) { if (lvN >= LVF[i]) n = i * 1; i++; } return LVA[n]; }
// ---- the player's name (nobody signed in: none), and what was kept
let myN = '~', rkOn = 0, rkQ = 0;
// (who is in place ai of the list: prS, and what he has: OPD; 1: it opens)
let prS = '~', rkLen = -1;
function entry(ai) { let s = RT_순위[ai], i = indexOf(s, '│'), r = 0; prS = '~'; if (i > 2 && i < strlen(s)) { prS = substr(s, 2, i - 1); r = kpOpen(substr(s, i + 1, strlen(s)), textKey(prS)); } return r; }
function rankLoad() {
  let s = nickname(), i = 0, b = -1, k = 0, me = 0, go = 0;
  myN = '~'; rkOn = 0; if (s != 'guest' && s != ' ' && s != '' && s != '0') { myN = s; rkOn = 1; } me = whoseId();
  if (RKD[1] < 0) go = 1; else if (me > 0 && RKD[9] > 0 && RKD[9] != me) go = 1;
  if (go == 1) {
    // his own, or what was played here before anybody signed in, which is his from now on; nobody is signed in: the account of the last battle
    rkI = 0; while (i < AT_계정.length) { i++; if (kpOpen(AT_계정[i], 0) == 1) { k = -1; if (me == 0) k = i * 1; else if (OPD[9] == me) k = OPD[2] + 1; else if (OPD[9] == 0) k = 0; if (k > b) { b = k * 1; rkI = i * 1; } } }
    i = 0; while (i < 9) { i++; RKD[i] = 0; } RKD[1] = LP0; if (rkI > 0) { if (kpOpen(AT_계정[rkI], 0) == 1) { i = 0; while (i < 9) { i++; RKD[i] = OPD[i] * 1; } } }
  }
  if (me > 0) RKD[9] = me;
  // (on the server there is more of it: played on another computer, or lost here)
  rankFind(); if (rkQ > 0) { if (entry(rkQ) == 1) { if (OPD[9] == RKD[9] && OPD[2] > RKD[2]) { i = 0; while (i < 8) { i++; RKD[i] = OPD[i] * 1; } } } } rkLen = RT_순위.length;
}
// (where the player stands in the list: rkQ, 0 nowhere)
function rankFind() { let i = 0, s = str('~', myN, '│'); rkQ = 0; if (rkOn == 1) while (i < RT_순위.length) { i++; if (indexOf(RT_순위[i], s) == 1) rkQ = i * 1; } }
function rankSave() {
  let s = kpSeal(0), i = 0, k = 0, m = 99999, p = 0;
  // (only what opens again gives way to nothing)
  if (kpOpen(s, 0) == 1) { if (OPD[1] == RKD[1] && OPD[2] == RKD[2] && OPD[4] == RKD[4] && OPD[9] == RKD[9]) p = 1; }
  if (p == 1) {
    if (rkI > 0 && rkI <= AT_계정.length) AT_계정.removeAt(rkI); AT_계정.push(s); if (AT_계정.length > 8) AT_계정.removeAt(1); rkI = AT_계정.length; AT_비동기저장();
    if (rkOn == 1) {
      s = kpSeal(textKey(myN)); s = str('~', myN, '│', s); rankFind();
      if (rkQ > 0) post(100 + rkQ, s);
      else {
        // (full: whoever has the least gives way, before all what does not open)
        if (RT_순위.length >= TOPN) { while (i < RT_순위.length) { i++; p = -1; if (entry(i) == 1) p = OPD[1] * 1; if (p < m) { m = p * 1; k = i * 1; } } if (m < RKD[1]) post(100 + k, s); } else post(34, s);
      }
    }
  }
}
// ---- the points of a battle: everybody's; who has hurt whom since he came (a bit for each); how many tanks they helped to destroy; the player's SP, how often he has taken each kind; the last things that brought something
let SCR = [], DMB = [], AST = [], spN = 0, SPU = [], GNT = ['~', '~', '~'], GNA = [0, 0, 0], spQ = 0;
const SPAIR = 250, SPBEG = 150;
function scoreClear() {
  let i = 0; SCR = []; DMB = []; AST = []; SPU = []; while (i < 16) { i++; SCR.push(0); DMB.push(0); AST.push(0); SPU.push(0); }
  i = 0; while (i < 3) { i++; GNT[i] = '~'; GNA[i] = 0; } spN = SPBEG * 1; spQ = 0; if (plK > erF) SPU[plK - erF] = 1;
}
function gain(ac, ap, atext) {
  let c = ac * 1, i = 3;
  if (state == 2 && lvK > 0 && c > 0 && btW == 0 && UOW[c] == 1) { SCR[c] += ap; if (c == PL) { spN += ap; while (i > 1) { GNT[i] = GNT[i - 1]; GNA[i] = GNA[i - 1]; i = i - 1; } GNT[1] = str(atext, '   +', ap); GNA[1] = 3.4; } }
}
function bitOf(av, an) { return mod(Math.floor(av / pow2(an)), 2); }
function pow2(an) { let i = 0, r = 1; while (i < an) { r = r * 2; i++; } return r; }
// tank aw has hurt tank ac
function hurtBy(ac, aw) { if (aw > 0) { if (bitOf(DMB[ac], aw) == 0) DMB[ac] += pow2(aw); } }
// tank ac is lost, by tank aw: what that brings him and whoever helped
function lostBy(ac, aw) {
  let c = ac * 1, w = aw * 1, i = 0;
  if (w > 0) { if (UTM[w] != UTM[c]) gain(w, 100, '격파'); }
  while (i < NU) { i++; if (i != w && UTM[i] != UTM[c] && bitOf(DMB[c], i) == 1 && UOW[i] == 1) { AST[i] += 1; gain(i, 50, '격파 도움'); } } DMB[c] = 0;
}
// what a tank costs: by its worth, more every time it is taken again; the cheapest is free for whoever can pay none
function price(ak) { let k = ak - erF, p = (130 + STR[ak] * 5) * (1 + 0.5 * SPU[k]); return Math.floor(p / 10 + 0.5) * 10; }
function cost(ak) { let i = 0, m = 9999, n = 0, p = 0; while (i < erM) { i++; p = price(erF + i); if (p < m) { m = p * 1; n = i * 1; } } p = price(ak); if (m > spN && n == ak - erF) p = 0; return p; }
// ---- how strong the others are (the computer's crews: by how good they are), the own side; what a battle is worth: ar 1 won, 0.5 neither, 0 lost; ap how well, 0 .. 1
let CRS = [800, 1500, 2200, 3000], rkE = 0, rkM = 0, rkO = 0, rkG = 0, xpG = 0, xpO = 0, rkP = 1, rsT = 0;
function lpGain(ar, ap) {
  let e = 1 / (1 + ex(2.302585 * (rkE - rkM) / 800)), d = 0, k = 40; if (RKD[2] < PLACE) k = 200;
  d = k * (ar - e); if (ar > 0.9) d += 24 * ap * (1 - e); else d += 24 * ap * e; d = Math.floor(d + 0.5); if (ar > 0.9 && d < 1) d = 1; if (ar < 0.1 && d > -1) d = -1; if (rkO + d < 0) d = 0 - rkO; if (rkJ == 1 && d < 0) d = 0; return d;
}
// (with others: what both sides are worth on an average, the computer's crews too; rkW: how many people)
// rkJ 1: he has come into a battle that had gone on for more than a minute: nothing is taken from him when it is lost
let rkW = 1, rkJ = 0;
function strengths() {
  let s = 0, p = 0; rkW = 1; rkJ = 0; if (nwB == 1 && nwH == 0 && rmT > 60) rkJ = 1; rkM = rkO * 1; rkE = CRS[lvK] * 1;
  if (nwB == 1) { rkM = 0; rkE = 0; rkW = 0; while (s < 10) { s++; p = CRS[lvK] * 1; if (NSL[s] > 0) { rkW++; p = NPP[NSL[s]] * 1; } if (s == PL) p = rkO * 1; if (UTM[s] == 1) rkM += p / 5; else rkE += p / 5; } }
}
// a battle begins: until it is over it counts as lost (whoever leaves has lost it)
function rankBegin() {
  scoreClear(); if (RKD[1] < 0) rankLoad(); rkO = RKD[1] * 1; xpO = RKD[4] * 1; rkM = rkO * 1; rkG = 0; xpG = 0;
  if (lvK > 0) { strengths(); RKD[1] = rkO + lpGain(0, 0); RKD[2] += 1; rankSave(); }
}
// it is over
function rankEnd() {
  let c = 0, a = 0, n = 1, f = 1;
  if (lvK > 0) {
    RKD[2] = RKD[2] - 1; while (c < NU) { c++; if (UTM[c] == 1 && SCR[c] > SCR[PL]) n++; } rkP = n * 1; n = (5 - n) / 4; if (n < 0 || SCR[PL] < 1) n = 0; if (btW == 1) a = 1; if (btW == 3) a = 0.5;
    rkG = lpGain(a, n); RKD[1] = rkO + rkG; RKD[2] += 1; if (a == 1) RKD[3] += 1; if (RKD[1] > RKD[7]) RKD[7] = RKD[1] * 1;
    f = 0.6 + lvK * 0.2; if (nwB == 1) { if (people(nwR) > rkW) rkW = people(nwR); if (rkW > 1) { f = f * 1.3; RKD[8] += 1; } } xpG = Math.floor((SCR[PL] + btT * 0.6 + 60 + a * 200) * f); RKD[4] = xpO + xpG; RKD[5] += SCK[PL]; RKD[6] += SCD[PL]; rankSave();
  }
  rsT = 0;
}
// ---- the sign of a tier: a shield with a tank on it, feathers beside it (more the higher it is), points under it for the division, a crown from master on. In the middle of ax ay, as: half as high; at -1: none yet
let emX = 0, emY = 0, emS = 1;
// a face of four corners and the same on the other side, each in its colour
function wedge(acl, acr, a1, b1, a2, b2, a3, b3, a4, b4) {
  let s = -1, k = 0; fillColorHex(acl);
  while (s < 2) { k = s * emS; goto(emX + a1 * k, emY + b1 * emS); fillStart(); goto(emX + a2 * k, emY + b2 * emS); goto(emX + a3 * k, emY + b3 * emS); goto(emX + a4 * k, emY + b4 * emS); fillStop(); s += 2; fillColorHex(acr); }
}
function emblem(ax, ay, as, at, ad) {
  let t = at * 1, l = '#8b918c', m = '#565c58', d = '#2e3230', i = 0, n = 0, a = 0, b = 0;
  if (t >= 0) { l = TCL[t + 1]; m = TCM[t + 1]; d = TCD[t + 1]; } emX = ax * 1; emY = ay * 1; emS = as * 1; penUp(); penAlpha(0);
  n = Math.floor((t + 1) / 2) + 1; if (t < 1) n = 0; if (t > 7) n = 5;
  i = n * 1; while (i > 0) { a = 0.28 - i * 0.2; b = 0.62 + i * 0.07; wedge(d, d, 0.4, a + 0.1, 0.44, a - 0.16, b + 0.34, a + 0.44, b + 0.3, a + 0.66); wedge(l, m, 0.44, a + 0.06, 0.48, a - 0.08, b + 0.28, a + 0.46, b + 0.25, a + 0.58); i = i - 1; }
  if (t >= 7) { wedge('#8a5c12', '#8a5c12', 0, 0.66, 0.46, 0.5, 0.56, 1, 0, 0.84); wedge('#ffe08a', '#d9a02f', 0, 0.7, 0.4, 0.56, 0.5, 0.92, 0.22, 0.76); wedge('#ffe08a', '#d9a02f', 0, 0.7, 0.14, 0.74, 0.07, 1.06, 0, 1.12); }
  wedge(d, d, 0, 0.74, 0.58, 0.6, 0.58, -0.14, 0, -0.86); wedge(l, m, 0, 0.64, 0.49, 0.52, 0.49, -0.1, 0, -0.73); wedge(m, d, 0, 0.5, 0.38, 0.41, 0.38, -0.06, 0, -0.57);
  // (the tank: its tracks, its turret, its gun ahead; seen from before)
  wedge(l, l, 0, -0.06, 0.27, -0.06, 0.27, -0.24, 0, -0.24); wedge(l, l, 0, 0.1, 0.17, 0.08, 0.2, -0.03, 0, -0.03); wedge(d, d, 0.15, -0.1, 0.22, -0.1, 0.22, -0.24, 0.15, -0.24); wedge(d, d, 0, 0.07, 0.045, 0.07, 0.045, -0.02, 0, -0.02);
  if (t > 1) { wedge(l, l, 0, 0.4, 0.05, 0.27, 0.16, 0.27, 0, 0.16); wedge(l, l, 0, 0.19, 0.1, 0.13, 0.06, 0.25, 0, 0.25); }
  i = 0; n = 5 - ad; if (ad > 0) while (i < n) { i++; a = emX + (i - (n + 1) / 2) * 0.36 * emS; b = emY - 1.02 * emS; fillColorHex(l); goto(a, b + 0.13 * emS); fillStart(); goto(a + 0.13 * emS, b); goto(a, b - 0.13 * emS); goto(a - 0.13 * emS, b); fillStop(); }
}
// (the sign of whoever has played so many battles, at so many points)
function emblemOf(ax, ay, as, ap, an) { if (an < PLACE) emblem(ax, ay, as, -1, 0); else { tierOf(ap); emblem(ax, ay, as, tiT, tiD); } }
// a bar from ax ay, al long, af of it (0 .. 1) in colour acol
function gauge(ax, ay, al, af, acol) { let f = af * 1; if (f > 1) f = 1; pen('#ffffff', 2.4, 82); ln(ax, ay, ax + al, ay); if (f > 0.004) { pen(acol, 2.4, 0); ln(ax, ay, ax + al * f, ay); } }
// ---- the player's card in the title: lines 58 .. 62, its sign and its bar (src/hud.js)
function cardText() {
  let s = '배치 전투', k = PALE, n = RKD[2] * 1, a = '~'; if (n >= PLACE) { s = tierText(RKD[1]); k = TCL[tiT + 1]; a = str('LP ', tiL, '   ·   ', n, '전 ', RKD[3], '승'); } else a = str(n, ' / ', PLACE, '판'); levelOf(RKD[4]);
  if (rkOn == 1) tx(58, myN, 150, 121.5, 7.5, -1, PALE); else tx(58, '로그인하지 않음', 150, 121.5, 6.5, -1, '#aeb6ae'); tx(59, s, 150, 109, 10, -1, k); tx(60, a, 150, 97.5, 6.5, -1, '#c4cac2'); tx(61, str('Lv ', lvN, '   ', levelText()), 150, 86.5, 7.5, -1, GOLD);
}
function cardDraw() { box(104, 72, 236, 131, 3, INK, 38); emblemOf(127, 104, 19, RKD[1], RKD[2]); gauge(150, 78.5, 80, lvX / lvM, GOLD); }
// ---- the result: what the battle has brought (lines 58 .. 64), counted up in the first two seconds
function resultStep(adt) {
  let u = 0, v = 0, p = 0, n = RKD[2] * 1, s = '~', k = GOLD, a = '~';
  rsT += adt; u = (rsT - 0.7) / 1.3; if (u < 0) u = 0; if (u > 1) u = 1; u = u * u * (3 - 2 * u); p = Math.floor(rkO + rkG * u + 0.5); v = Math.floor(xpG * u + 0.5);
  if (lvK > 0) {
    if (rkG < 0) k = REDD; if (n < PLACE) { s = '배치 전투'; a = str(n, ' / ', PLACE, '판   LP ', rkG); tx(58, s, -158, 57, 11, -1, PALE); if (rkG >= 0) a = str(n, ' / ', PLACE, '판   LP +', rkG); tx(59, a, -158, 42, 8, -1, k); }
    else { s = tierText(p); tx(58, s, -158, 57, 11, -1, TCL[tiT + 1]); a = str('LP ', tiL, '   ', rkG); if (rkG >= 0) a = str('LP ', tiL, '   +', rkG); tx(59, a, -158, 42, 8.5, -1, k); }
    a = str('최고  ', tierText(RKD[7])); k = '#c4cac2'; if (u == 1 && n > PLACE) { tierOf(rkO); v = tiT * 4 - tiD; tierOf(p); if (tiT * 4 - tiD > v) { a = '승급했습니다'; k = GOLD; } if (tiT * 4 - tiD < v) { a = '강등되었습니다'; k = REDD; } v = xpG * 1; } if (u == 1 && n == PLACE) { a = '배치가 끝났습니다'; k = GOLD; } if (n < PLACE) a = str('배치가 끝나면 티어가 정해집니다'); tx(60, a, -158, 16, 6.5, -1, k);
    levelOf(xpO + v); tx(61, str('Lv ', lvN, '   ', levelText()), 92, 57, 11, -1, PALE); tx(62, str('EXP +', v), 92, 42, 8.5, -1, GOLD); tx(63, str('다음 레벨까지  ', lvM - lvX), 92, 16, 6.5, -1, '#c4cac2'); n = lvN * 1; levelOf(xpO); if (u == 1 && n > lvN) tx(63, '레벨이 올랐습니다', 92, 16, 6.5, -1, GOLD); levelOf(xpO + v);
  }
}
function resultDraw() {
  let n = RKD[2] * 1, u = (rsT - 0.7) / 1.3, p = 0, s = 24; if (u < 0) u = 0; if (u > 1) u = 1; u = u * u * (3 - 2 * u); p = Math.floor(rkO + rkG * u + 0.5);
  box(-232, 2, -76, 74, 3, INK, 46); box(76, 2, 232, 74, 3, INK, 46); if (rsT > 2 && rsT < 2.5 && n >= PLACE) s = 24 + 5 * sind((rsT - 2) * 360);
  emblemOf(-194, 40, s, p, n); tierOf(p); if (n >= PLACE) { if (tiD > 0) gauge(-158, 30, 74, tiL / 100, TCM[tiT + 1]); else gauge(-158, 30, 74, 1, TCM[tiT + 1]); } gauge(92, 30, 130, lvX / lvM, GOLD);
}
