// ============================================================
// Several people in one battle, over Entry's real-time variables. Every player has one of 24 for himself and writes there, some seven times a second: who he is, what the tanks do that his computer moves, what
// has just happened to them (the last events again and again for more than a second: a variable keeps its last value only, and not every one of them arrives). Four more are the rooms: whoever leads one writes there how
// the battle stands, and moves the computer's tanks in it; when he leaves, the next one does.
//   Everybody's tanks have the same numbers everywhere (1 .. 5 the one side, 6 .. 10 the other), but the player's side is always 1 (UTM). UOW: 1 this computer says what becomes of the tank; UBO: 1 its crew is the computer's, and here.
//   A shell is reckoned by the computer of whoever fired it: whom it hits, what it breaks; the others show it flying and are told the rest. Barrages and bombs fall everywhere in the same places (rs: numbers that look thrown, but are the same for the same seed); what they do to a tank its own computer says.
//   Numbers are written with 84 letters (nO1 .. nO3, read by nI1 .. nI3).
// ============================================================
let RT_전투원1 = '~', RT_전투원2 = '~', RT_전투원3 = '~', RT_전투원4 = '~', RT_전투원5 = '~', RT_전투원6 = '~', RT_전투원7 = '~', RT_전투원8 = '~', RT_전투원9 = '~', RT_전투원10 = '~', RT_전투원11 = '~', RT_전투원12 = '~';
let RT_전투원13 = '~', RT_전투원14 = '~', RT_전투원15 = '~', RT_전투원16 = '~', RT_전투원17 = '~', RT_전투원18 = '~', RT_전투원19 = '~', RT_전투원20 = '~', RT_전투원21 = '~', RT_전투원22 = '~', RT_전투원23 = '~', RT_전투원24 = '~';
let RT_방1 = '~', RT_방2 = '~', RT_방3 = '~', RT_방4 = '~';
// ---- Does the server know these variables at all? Whoever shares a work on the site, or changes its title there, strikes them off the server's list (the site sends the work without them): then everybody writes on his own computer only, until the work is saved in the editor once more.
// A zero with a minus tells: it has come back from the server as an ordinary 0, or it has never been there. svO: 0 not known yet, 1 the server has them, 2 it has not; svT: how long ago it was asked (s)
let RT_서버확인 = 0, svO = 0, svT = 0;
// (serverLook is not packed: the packed code's memory makes an ordinary 0 of it)
function serverLook() { svO = 1; if (1 / RT_서버확인 < 0) svO = 2; }
function serverAsk(adt) { svT += adt; if (svT > 1.3 && svT < 40) { svT = 40; serverLook(); } if (svT > 43 && svO == 2) { svT = 0; post(36, '~'); } }
// (places 1 .. 24 the players, 25 .. 28 the rooms)
function rtGet(ai) { let r = '~'; if (ai <= 14) { if (ai <= 7) { if (ai <= 4) { if (ai == 1) r = RT_전투원1; if (ai == 2) r = RT_전투원2; if (ai == 3) r = RT_전투원3; if (ai == 4) r = RT_전투원4; } else { if (ai == 5) r = RT_전투원5; if (ai == 6) r = RT_전투원6; if (ai == 7) r = RT_전투원7; } } else { if (ai <= 11) { if (ai == 8) r = RT_전투원8; if (ai == 9) r = RT_전투원9; if (ai == 10) r = RT_전투원10; if (ai == 11) r = RT_전투원11; } else { if (ai == 12) r = RT_전투원12; if (ai == 13) r = RT_전투원13; if (ai == 14) r = RT_전투원14; } } } else { if (ai <= 21) { if (ai <= 18) { if (ai == 15) r = RT_전투원15; if (ai == 16) r = RT_전투원16; if (ai == 17) r = RT_전투원17; if (ai == 18) r = RT_전투원18; } else { if (ai == 19) r = RT_전투원19; if (ai == 20) r = RT_전투원20; if (ai == 21) r = RT_전투원21; } } else { if (ai <= 25) { if (ai == 22) r = RT_전투원22; if (ai == 23) r = RT_전투원23; if (ai == 24) r = RT_전투원24; if (ai == 25) r = RT_방1; } else { if (ai == 26) r = RT_방2; if (ai == 27) r = RT_방3; if (ai == 28) r = RT_방4; } } } return r; }
// (a write waits for the server, and whatever it stands in waits with it: rtPut is called by postOut only, which a thread of its own works off; everybody else puts what is to be written here, post. What has not gone out yet is replaced by the newer one)
//   places: 1 .. 24 the players, 25 .. 28 the rooms, 31 what somebody says, 32 the oldest of that goes, 34 a new line in the ranking, 36 the question to the server, 100 + n: line n of the ranking
let PSK = [], PSV = [];
function post(ak, atext) { let i = 0, k = ak * 1, n = PSK.length; if (k < 29) while (i < n) { i++; if (PSK[i] == k) { PSV[i] = atext; k = 0; i = n + 1; } } if (k > 0) { PSK.push(k); PSV.push(atext); } }
function postOut() {
  let k = PSK[1] * 1, s = PSV[1]; PSK.removeAt(1); PSV.removeAt(1);
  if (k < 29) rtPut(k, s); else if (k == 31) RT_채팅.push(s); else if (k == 32) { if (RT_채팅.length > 40) RT_채팅.removeAt(1); } else if (k == 34) RT_순위.push(s); else if (k == 36) RT_서버확인 = 0 / (0 - k); else if (k > 100) { if (RT_순위.length >= k - 100) RT_순위[k - 100] = s; }
}
on('start', 'main', function () { for (;;) { if (PSK.length > 0) postOut(); } });
function rtPut(ai, atext) { if (ai <= 14) { if (ai <= 7) { if (ai <= 4) { if (ai == 1) RT_전투원1 = atext; if (ai == 2) RT_전투원2 = atext; if (ai == 3) RT_전투원3 = atext; if (ai == 4) RT_전투원4 = atext; } else { if (ai == 5) RT_전투원5 = atext; if (ai == 6) RT_전투원6 = atext; if (ai == 7) RT_전투원7 = atext; } } else { if (ai <= 11) { if (ai == 8) RT_전투원8 = atext; if (ai == 9) RT_전투원9 = atext; if (ai == 10) RT_전투원10 = atext; if (ai == 11) RT_전투원11 = atext; } else { if (ai == 12) RT_전투원12 = atext; if (ai == 13) RT_전투원13 = atext; if (ai == 14) RT_전투원14 = atext; } } } else { if (ai <= 21) { if (ai <= 18) { if (ai == 15) RT_전투원15 = atext; if (ai == 16) RT_전투원16 = atext; if (ai == 17) RT_전투원17 = atext; if (ai == 18) RT_전투원18 = atext; } else { if (ai == 19) RT_전투원19 = atext; if (ai == 20) RT_전투원20 = atext; if (ai == 21) RT_전투원21 = atext; } } else { if (ai <= 25) { if (ai == 22) RT_전투원22 = atext; if (ai == 23) RT_전투원23 = atext; if (ai == 24) RT_전투원24 = atext; if (ai == 25) RT_방1 = atext; } else { if (ai == 26) RT_방2 = atext; if (ai == 27) RT_방3 = atext; if (ai == 28) RT_방4 = atext; } } } }
// (NETH: how every message begins; its letter is another one when the messages are: who plays an older version is not there)
const NPM = 24, NRO = 4, NGONE = 4, NETH = '~a';
let NWA = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#$%()*+,-./:;=?@[]^_{';
// ---- the message in the making; the one that is read, up to where, how long it is
let nwO = '', nwI = '', nwJ = 0, nwN = 0;
function nO1(av) { let v = Math.floor(av + 0.5); if (v < 0) v = 0; if (v > 83) v = 83; nwO = str(nwO, charAt(NWA, v + 1)); }
function nO2(av) { let v = Math.floor(av + 0.5); if (v < 0) v = 0; if (v > 7055) v = 7055; nwO = str(nwO, charAt(NWA, Math.floor(v / 84) + 1), charAt(NWA, mod(v, 84) + 1)); }
function nO3(av) { let v = Math.floor(av + 0.5); if (v < 0) v = 0; if (v > 592703) v = 592703; nwO = str(nwO, charAt(NWA, Math.floor(v / 7056) + 1), charAt(NWA, mod(Math.floor(v / 84), 84) + 1), charAt(NWA, mod(v, 84) + 1)); }
function nI1() { let v = -1; nwJ++; if (nwJ <= nwN) v = indexOf(NWA, charAt(nwI, nwJ)) - 1; return v; }
function nI2() { let a = nI1(), b = nI1(); return a * 84 + b; }
function nI3() { let a = nI1(), b = nI1(), c = nI1(); return (a * 84 + b) * 84 + c; }
// ---- numbers that look thrown, the same on every computer after the same seed
let rsN = 1;
function rs(a, b) { rsN = mod(rsN * 16807, 2147483647); return a + Math.floor(rsN / 2147483647 * (b - a + 1)); }
function seed() { rsN = rand(1, 590000); }
// ---- this player: 0 alone, 1 looks who is there, 2 in the hall or in a room; his place (0: none), a number by which he knows his own messages, how many he has sent, the room (0: none), 1 he leads it; since when (s); until his next message, the room's next (s), how many of the room's there were
let nwM = 0, nwP = 0, nwK = 0, nwC = 0, nwR = 0, nwH = 0, nwT = 0, nwS = 0, nwQ = 0, nwU = 0, nwE = '~';
// the battle: 1 this computer leads it (alone: always), 1 it is one with others, the player's tank in it, his side (1 or 2), what he had chosen for the crews before; seconds to be added to btT for what everybody's clock says; for how long he has had no place in it any more
let nwL = 1, nwB = 0, nwA = 0, nwD = 1, lvO = 2, btO = 0, nwX = 0;
// ---- the players: what was there last, how long ago it changed (s); out of it: his number, room, 0 he is loading 1 in the hall 2 in the battle, his tank (0 .. 9), points, level, battles, name; the last event of his that was dealt with (-1: none yet); the tank he had in this battle
let NPV = [], NPA = [], NPT = [], NPR = [], NPG = [], NPK = [], NPP = [], NPL = [], NPB = [], NPN = [], NPE = [], NPS = [];
// ---- the rooms: the same; who leads it, 0 nothing 1 they gather 2 a battle 3 it is over, its era, its map, how long still or already (s), how many people
let RMV = [], RMA = [], RMH = [], RMF = [], RME = [], RMM = [], RMT = [], RMN = [];
// ---- the player's own room: as above, its battle's number, sky, how good the crews are, which side begins where; whose every tank is (0: the computer's), its kind, and those that are tried
let rmF = 0, rmT = 0, rmB = 0, rmE = 1, rmM = 1, rmS = 1, rmL = 2, rmN = 0, NSL = [], NSK = [], NKT = [];
// ---- of every tank: which one it is on its place (goes up with every new one), by whom and how it was lost; where the message said it is, where it points, how fast it is, how old that is (s); for how long its own computer's word on its state does not count (it has not heard yet);
// what this computer has done to somebody else's tank and not told yet (1 2 a track, 4 fire, 8 lost); its machine gun fires; it makes smoke (s since the last puff)
let ULF = [], UBY = [], UHW = [], UOW = [], UBO = [], NGX = [], NGZ = [], NGH = [], NGV = [], NGA = [], NHO = [], NHT = [], NMG = [], NES = [];
// (which things in them: tank * 100 + thing; whose shell did it; 1: what happens now was told by somebody, so nobody has to be told)
let NHQ = [], nhB = 1, nhI = 0;
// ---- what has happened here lately: texts, how old they are (s); the number of the next one
let EVQ = [], EVA = [], evN = 0;
function evBegin(at) { nwO = ''; nO1(at); }
function evEnd() { if (EVQ.length > 20) { EVQ.removeAt(1); EVA.removeAt(1); } EVQ.push(nwO); EVA.push(0); evN = mod(evN + 1, 84); if (nwS > 0.02) nwS = 0.02; }
// a shell leaves the gun of tank ac along ax ay az
function evShot(ac, ax, ay, az) { evBegin(1); nO1(ac); nO1(UCH[ac]); nO3(mod(ang(ax, az) + 360, 360) * 1646); nO3((asind(ay) + 30) * 6000); evEnd(); }
// (shells of the guns beyond the horizon; an aeroplane; smoke)
function evGuns(ax, az, an, ar, as) { if (nwB == 1 && nhI == 0) { evBegin(3); nO3(ax * 289); nO3(az * 289); nO1(an); nO1(ar); nO1(as * 10); nO3(rsN); nO1(brO); evEnd(); } }
function evPlane(ax, az, as, ac) { let s = nwD * 1; if (as == 2) s = 3 - nwD; if (nwB == 1 && nhI == 0) { evBegin(4); nO3(ax * 289); nO3(az * 289); nO1(s); nO1(ac); nO1(avB); nO1(avA); nO3(rsN); nO1(avI); evEnd(); } }
function evSmoke(ac) { if (nwB == 1) { if (UOW[ac] == 1) { evBegin(5); nO1(ac); evEnd(); } } }
// ---- something was done to tank ac, which another computer moves: that has to be told (ab: what)
function noted(ac, ab) { if (UOW[ac] == 0 && nhI == 0) { if (mod(Math.floor(NHT[ac] / ab), 2) == 0) NHT[ac] += ab; } }
function harmed(ac, am) { let i = 0, v = ac * 100 + am, n = 0; if (UOW[ac] == 0 && nhI == 0) { while (i < NHQ.length) { i++; if (NHQ[i] == v) n = 1; } if (n == 0 && NHQ.length < 60) NHQ.push(v); noted(ac, 16); } }
// tank aw has hit tank ac; ak 1: a shell that met it (ht.. says how), 0: what flew about
function evHit(ac, aw, ak) {
  let c = ac * 1, i = 1, v = 0, f = NHT[c] * 8;
  evBegin(2); nO1(c); nO1(ULF[c]); nO1(aw); if (ak == 1) { nO1(htR); nO2(htA); nO1(htG); nO1(htM); f += htB + htF * 2 + htV * 4; } else { nO1(0); nO2(0); nO1(0); nO1(0); }
  nO2(f); nO1(UHW[c]); while (i <= NHQ.length) { v = NHQ[i]; if (Math.floor(v / 100) == c) { v = mod(v, 100); nO1(v); nO1(Math.ceil(MDS[c * MMX - MMX + v] * 0.8)); NHQ.removeAt(i); } else i++; } nO1(0); evEnd(); NHT[c] = 0; NHO[c] = 1.5;
}
// ---- what a tank is doing, 41 letters
// (how whole a thing in it is: 0 not at all .. 3)
function wholeOf(av) { let r = 3; if (av < 75) r = 2; if (av < 35) r = 1; if (av <= 0) r = 0; return r; }
function tankOut(ac) {
  let c = ac * 1, m = c * MMX - MMX, i = 0, f = UAL[c] * 1, e = Math.floor(UEN[c] * 2 + 0.5) + UGB[c] * 3;
  if (UFI[c] > 0) f += 2; if (UKL[c] > 0) f += 4; if (UKR[c] > 0) f += 8; if (c == PL && mgP == 1 || rkC == c && rkN > 0 && c != PL) f += 16; if (c == PL && esO == 1) f += 32; if (UBR[c] > 0) e += 6; if (UTG[c] == 1) e += 12;
  nO1(c); nO1(TNK[c] - erF - 1); nO1(ULF[c]); nO1(f); nO1(e); nO3(TPX[c] * 289); nO3(TPZ[c] * 289); nO2(mod(UHD[c] + 360, 360) * 19.59); nO2((UVL[c] + 20) * 100); nO1(UTH[c] * 41 + 41); nO1(UST[c] * 41 + 41); nO2(mod(UYW[c] + 360, 360) * 19.59); nO2((UPT[c] + 30) * 60);
  nO2(SCR[c]); nO1(SCK[c]); nO1(SCD[c]); nO1(AST[c]); nO1(UBY[c]); nO1(UHW[c]); while (i < 30) { nO1(wholeOf(MDS[m + i + 1]) + 4 * wholeOf(MDS[m + i + 2]) + 16 * wholeOf(MDS[m + i + 3])); i += 3; }
}
// whose word counts for tank ac: a player's place
function ownerOf(ac) { let o = NSL[ac]; if (o == 0) o = RMH[nwR]; return o; }
// one tank out of the message of player ap
function tankIn(ap) {
  let c = nI1(), k = nI1(), l = nI1(), f = nI1(), e = nI1(), x = nI3() / 289, z = nI3() / 289, h = nI2() / 19.59, v = nI2() / 100 - 20, t = (nI1() - 41) / 41, s = (nI1() - 41) / 41, a = nI2() / 19.59, p = nI2() / 60 - 30, sc = nI2(), sk = nI1(), sd = nI1(), sa = nI1(), by = nI1(), hw = nI1(), i = 0, j = 0, q = 0, ok = 0, was = nhI * 1;
  if (c > 0 && c < 11 && k >= 0 && k < erM && l >= 0 && f >= 0 && e >= 0 && x >= 0 && z >= 0) { if (UOW[c] == 0) { if (ownerOf(c) == ap) ok = 1; } }
  if (ok == 1) {
    nhI = 1; h = wrap(h);
    // (another one than before: the crew has got a new tank)
    if (l != ULF[c] || TNK[c] != erF + k + 1) { if (UAL[c] == 0 && ULF[c] >= 0) wreck(c); TNK[c] = erF + k + 1; TSC[c] = TNK[c]; unitPut(c, x, z, h); ULF[c] = l; NHO[c] = 0; SPT[c] = 99; DMB[c] = 0; NGA[c] = 9; }
    NGX[c] = x + sind(h) * v * 0.06; NGZ[c] = z + cosd(h) * v * 0.06; NGH[c] = h; NGV[c] = v; NGA[c] = 0; UTH[c] = t; UST[c] = s; UYW[c] = wrap(a); UPT[c] = p; SCR[c] = sc; SCK[c] = sk; SCD[c] = sd; AST[c] = sa; NMG[c] = mod(Math.floor(f / 16), 2); if (f < 32) NES[c] = 0; else if (NES[c] == 0) NES[c] = 0.33;
    if (mod(f, 2) == 0 && UAL[c] > 0) { if (by > 10 || by < 0) by = 0; if (hw < 1 || hw > 6) hw = 2; lost(c, by, hw); }
    if (NHO[c] <= 0 && mod(f, 2) == 1) {
      if (UAL[c] == 0) { UAL[c] = 1; TBR[c] = 0; THW[c] = 0; UBN[c] = 0; }
      if (mod(Math.floor(f / 2), 2) == 0) UFI[c] = 0; else if (UFI[c] == 0) UFI[c] = 0.1; if (mod(Math.floor(f / 4), 2) == 0) UKL[c] = 0; else if (UKL[c] <= 0) UKL[c] = 15; if (mod(Math.floor(f / 8), 2) == 0) UKR[c] = 0; else if (UKR[c] <= 0) UKR[c] = 15;
      UEN[c] = mod(e, 3) / 2; UGB[c] = mod(Math.floor(e / 3), 2); UBR[c] = mod(Math.floor(e / 6), 2); UTG[c] = 1; if (e < 12) UTG[c] = 0.22;
      j = c * MMX - MMX; while (i < 30) { q = nI1(); if (q >= 0) { thing(j + i + 1, mod(q, 4)); thing(j + i + 2, mod(Math.floor(q / 4), 4)); thing(j + i + 3, Math.floor(q / 16)); } i += 3; }
    }
    nhI = was;
  }
  if (i == 0) nwJ += 10;
}
// (place aj of MDS is as whole as al says)
function thing(aj, al) { if (wholeOf(MDS[aj]) != al) { MDS[aj] = 100; if (al == 2) MDS[aj] = 55; if (al == 1) MDS[aj] = 20; if (al <= 0) MDS[aj] = 0; } }
// ---- a hit that somebody else's computer has reckoned
function hitIn() {
  let c = nI1(), l = nI1(), w = nI1(), r = nI1(), a = nI2(), g = nI1(), m = nI1(), f = nI2(), h = nI1(), i = 1, v = 0, j = 0, ok = 0, k = 0, g0 = 0, d0 = 0;
  if (c > 0 && c < 11 && w > 0 && w < 11 && f >= 0) { if (ULF[c] == l && UAL[c] > 0) ok = 1; }
  if (ok == 1) { k = TNK[c] * SPN - SPN; g0 = crewOf(c, TKS[k + 40]); d0 = crewOf(c, 4); j = c * MMX - MMX; }
  while (i > 0 && nwJ < nwN) { i = nI1(); if (i > 0) { v = nI1() / 0.8; if (ok == 1 && i <= MMX) { if (MDS[j + i] > v) MDS[j + i] = v; } } }
  if (ok == 1) {
    htO = w; htC = c; htR = r; htA = a; htG = g; htM = m; htB = mod(f, 2); htF = mod(Math.floor(f / 2), 2); htV = mod(Math.floor(f / 4), 2); htD = 0; f = Math.floor(f / 8);
    if (mod(f, 2) == 1 && UKL[c] <= 0) torn(c, 1); if (mod(Math.floor(f / 2), 2) == 1 && UKR[c] <= 0) torn(c, 2); if (mod(Math.floor(f / 4), 2) == 1) ablaze(c, w);
    if (g0 > 0 && crewOf(c, TKS[k + 40]) == 0) USG[c] = 6; if (d0 > 0 && crewOf(c, 4) == 0) USD[c] = 6; if (UOW[c] == 0) NHO[c] = 1.5;
    if (r > 1 && r < 5) { fxNew(); puffs(fxG, 8, 5, TPX[c], TPY[c] + 1.9, TPZ[c], 0.5, 0, 6, 0, 7, 0.3, 0.16); } i = 3; if (r == 1) i = 4; if (r == 2) i = 2; if (r > 0) sndHit(TPX[c], TPY[c] + 1.5, TPZ[c], i);
    if (h < 1 || h > 6) h = 2; if (mod(Math.floor(f / 8), 2) == 1) { if (htB == 1) h = 1; lost(c, w, h); } else after(c, w);
    if (r > 0) told(c, w); else hurtBy(c, w);
  }
}
// ---- one thing that has happened at player ap's
function eventIn(ap) {
  let t = nI1(), c = 0, n = 0, x = 0, z = 0, r = 0, s = 0, o = 0, was = nhI * 1;
  nhI = 1;
  if (t == 1) { c = nI1(); n = nI1(); x = nI3() / 1646; z = nI3() / 6000 - 30; if (c > 0 && c < 11 && n > 0) { if (UOW[c] == 0 && UAL[c] > 0 && ownerOf(c) == ap && n <= TKS[TNK[c] * SPN - SPN + 27]) { UCH[c] = n; USH[c] = n; r = cosd(z); shoot(c, sind(x) * r, sind(z), cosd(x) * r); } } }
  if (t == 2) hitIn();
  if (t == 3) { x = nI3() / 289; z = nI3() / 289; n = nI1(); r = nI1(); s = nI1() / 10; rsN = nI3() + 0; o = nI1(); if (o < 0 || o > 10) o = 0; if (rsN > 0 && x > 0 && z > 0 && n > 0) { brO = o; barrage(x, z, n, r, s); brO = 0; if (o > 0) { if (UTM[o] == 1) brW = 0; } } }
  if (t == 4) {
    x = nI3() / 289; z = nI3() / 289; s = nI1(); c = nI1(); n = nI1(); r = nI1(); rsN = nI3() + 0; o = nI1(); if (o < 0 || o > 10) o = 0; if (c < 0 || c > 10) c = 0;
    if (rsN > 0 && x > 0 && z > 0 && (s == 1 || s == 2)) {
      // (one is there already: only its bombs)
      if (s == nwD) s = 1; else s = 2; if (avS == 0) { avB = n * 1; avA = r * 1; avI = o * 1; planeGo(x, z, s, c); } else { brO = o; r = rs(-42, 42); while (n > 0) { n += -1; falls(x + sind(r) * (n * 16 - 24), z + cosd(r) * (n * 16 - 24), 125, 14.5 + n * 0.13); } brO = 0; }
    }
  }
  if (t == 5) { c = nI1(); if (c > 0 && c < 11) { if (UOW[c] == 0 && UAL[c] > 0) { if (USM[c] < 1) USM[c] = 1; smokeOut(c); } } }
  nhI = was;
}
// ---- player ai has written
function playerIn(ai) {
  let i = ai * 1, n = 0, t = 0, j = 0, f = 0, l = 0, e = 0, d = 0, m = 0;
  nwI = NPV[i]; nwN = strlen(nwI); nwJ = 2;
  if (nwN < 17 || indexOf(nwI, NETH) != 1) { NPA[i] = 99; NPR[i] = 0; }
  else {
    NPA[i] = 0; t = nI3(); if (t != NPT[i]) { NPT[i] = t; NPE[i] = -1; NPS[i] = 0; } t = nI2(); NPR[i] = nI1(); NPG[i] = nI1(); NPK[i] = nI1(); NPP[i] = nI2(); NPL[i] = nI2(); NPB[i] = nI1(); n = nI1(); if (n < 1 || nwJ + n > nwN) n = 1; if (NPK[i] < 0 || NPK[i] > 9) NPK[i] = 0; if (NPP[i] < 0) NPP[i] = 0; NPN[i] = substr(nwI, nwJ + 1, nwJ + n); nwJ += n;
    if (nwB == 1 && state == 2 && NPR[i] == nwR && NPG[i] == 2 && nwJ < nwN) {
      n = nI1(); if (n > 10) n = 0; while (j < n) { j++; tankIn(i); }
      // (its events: those that are new)
      f = nI1(); n = nI1(); j = 0; if (f < 0) n = 0; if (NPE[i] < 0) NPE[i] = mod(f + n + 83, 84);
      while (j < n && nwJ < nwN) { l = nI1(); e = nwJ + l; d = mod(f + j, 84); m = mod(d - NPE[i] + 84, 84); if (m > 0 && m < 42) { NPE[i] = d; eventIn(i); } nwJ = e; j++; }
    }
  }
}
// ---- the player's own message
function netSay() {
  let i = 0, n = 0, g = 1, s = myN;
  if (state == 0) g = 0; if (nwB == 1) { if (state == 2) g = 2; else g = 0; } else if (nwR > 0 && (rmE != erN || rmM != mapN)) g = 0; if (rkOn == 0) s = '손님'; n = strlen(s); if (n > 12) { n = 12; s = substr(s, 1, 12); } levelOf(RKD[4]);
  nwC = mod(nwC + 1, 7056); nwO = NETH; nO3(nwK); nO2(nwC); nO1(nwR); nO1(g); nO1(plK - erF - 1); nO2(RKD[1]); nO2(lvN); nO1(RKD[2]); nO1(n); nwO = str(nwO, s);
  NPA[nwP] = 0; NPR[nwP] = nwR * 1; NPG[nwP] = g; NPK[nwP] = plK - erF - 1; NPP[nwP] = RKD[1] * 1; NPL[nwP] = lvN * 1; NPB[nwP] = RKD[2] * 1; NPN[nwP] = s;
  nwS = 0.6;
  if (g == 2) {
    n = 0; while (i < 10) { i++; n += UOW[i]; } nO1(n); nwS = 0.14; if (n > 3) nwS = 0.17; i = 0; while (i < 10) { i++; if (UOW[i] == 1) tankOut(i); }
    n = EVQ.length; nO1(mod(evN - n + 84, 84)); nO1(n); i = 0; while (i < n) { i++; nO1(strlen(EVQ[i])); nwO = str(nwO, EVQ[i]); }
  }
  post(nwP, nwO);
}
// ---- the room's message, by whoever leads it (ah: his place; 0: he leaves, somebody else has to)
function roomSay(ah) {
  let i = 0, j = 0, v = 0, b = 1, a = TKT[1] * 1, c = TKT[2] * 1, o = cpO * 1, p = cpV * 1, w = 0;
  if (nwD == 2) { a = TKT[2] * 1; c = TKT[1] * 1; if (o > 0) o = 3 - o; p = 0 - p; } if (nwB == 0) { a = 100; c = 100; o = 0; p = 0; } else { w = btW * 1; if (nwD == 2 && w > 0 && w < 3) w = 3 - w; }
  nwU = mod(nwU + 1, 7056); nwO = NETH; nO1(ah); nO2(nwU); nO1(rmF); nO1(rmB); nO1(rmE); nO1(rmM); nO1(rmS); nO1(rmL); nO1(rmN); if (rmF == 1) nO2(rmT * 10); else nO2((btT + btO) * 4); nO2(a * 50); nO2(c * 50); nO1(o); nO2((p + 1) * 3000); nO1(w);
  while (i < 10) { i++; nO1(NSL[i]); } i = 0; while (i < 10) { i++; if (nwB == 1) NSK[i] = TNK[i] - erF - 1; nO1(NSK[i]); }
  // (the houses that have fallen)
  i = 0; while (i < 8) { j = 0; v = 0; b = 1; while (j < 6) { j++; if (i * 6 + j <= HSL.length && nwB == 1) { if (HSL[i * 6 + j] <= 0) v += b; } b = b * 2; } nO1(v); i++; }
  RMA[nwR] = 0; RMH[nwR] = ah * 1; RMF[nwR] = rmF * 1; nwQ = 0.33; post(NPM + nwR, nwO);
}
// ---- room ar has written
function roomIn(ar) {
  let r = ar * 1, h = 0, t = 0, f = 0, b = 0, e = 0, m = 0, s = 0, l = 0, g = 0, a1 = 0, a2 = 0, o = 0, v = 0, w = 0, i = 0, n = 0, my = 0, c = 0, j = 0, late = 0;
  nwI = RMV[r]; nwN = strlen(nwI); nwJ = 2; RMA[r] = 99; RMF[r] = 0; RMN[r] = 0;
  if (nwN > 48 && indexOf(nwI, NETH) == 1) {
    RMA[r] = 0; h = nI1(); t = nI2(); f = nI1(); b = nI1(); e = nI1(); m = nI1(); s = nI1(); l = nI1(); g = nI1(); t = nI2(); a1 = nI2() / 50; a2 = nI2() / 50; o = nI1(); v = nI2() / 3000 - 1; w = nI1(); if (h < 1 || h > NPM) { h = 0; RMA[r] = 2.4; }
    if (e < 1 || e > NERA || m < 1 || m > NMAP || s < 1 || s > 6 || l < 1 || l > 4) f = 0; if (f == 1) t = t / 10; else t = t / 4; RMH[r] = h; RMF[r] = f; RME[r] = e; RMM[r] = m; RMT[r] = t;
    // (what he has written himself comes back from the server: he knows it already, and more)
    if (r == nwR && f > 0 && h != nwP && (nwB == 0 || btW == 0)) { my = 1; if (nwH == 1 && h != nwP) { my = 0; if (h > 0 && h < nwP) { if (NPA[h] < NGONE && NPR[h] == r) { nwH = 0; nwL = 0; my = 1; } } } }
    if (my == 1) { late = rmB * 1; rmF = f * 1; rmB = b * 1; rmE = e * 1; rmM = m * 1; rmS = s * 1; rmL = l * 1; rmN = g * 1; rmT = t * 1; }
    while (i < 10) { i++; n = nI1(); if (n < 0 || n > NPM) n = 0; if (n > 0) c++; if (my == 1) { if (NSL[i] != n && nwB == 1) came(i, n); NSL[i] = n; } } RMN[r] = c; i = 0; while (i < 10) { i++; n = nI1(); if (n < 0 || n > 9) n = 0; if (my == 1) NSK[i] = n; }
    // (how the battle stands, as its leader says)
    if (my == 1 && nwB == 1 && nwH == 0) {
      owners();
      if (b == late && f > 1) {
        if (nwD == 2) { TKT[1] = a2; TKT[2] = a1; if (o > 0) o = 3 - o; v = 0 - v; if (w > 0 && w < 3) w = 3 - w; } else { TKT[1] = a1; TKT[2] = a2; } btO = t - btT; cpV = v; if (o != cpO) held(o); if (w > 0 && btW == 0) btW = w;
        i = 0; while (i < 8) { v = nI1(); j = 0; while (j < 6) { j++; if (mod(v, 2) == 1 && i * 6 + j <= HSL.length) { if (HSL[i * 6 + j] > 0) fallen(i * 6 + j); } v = Math.floor(v / 2); } i++; }
      }
    }
  }
}
// (somebody has taken tank ac, or left it)
function came(ac, an) { if (an > 0 && an != nwP) feed(str(NPN[an], '   들어옴'), PALE); else if (NSL[ac] > 0 && NSL[ac] != nwP) feed(str(NPN[NSL[ac]], '   나감'), '#aeb6ae'); }
// house ag has fallen at the leader's (for whoever comes late: long ago)
function fallen(ag) { let g = ag * 1; HSL[g] = 0; if (btT < 2 && btO > 4) { houseGone(g, 0); ruins(g); } else if (HFG.length < 12) { HFG.push(g); HFT.push(0); houseDust(g, 0); } }
// ---- whose the tanks are now: what has been the computer's may be somebody's, and the other way round
function owners() {
  let i = 0, o = 0, u = 0, b = 0;
  while (i < 10) {
    i++; o = NSL[i]; u = 0; b = 0; if (o == nwP) { u = 1; if (auP == 1) b = 1; } if (o == 0 && nwH == 1) { u = 1; b = 1; }
    if (u != UOW[i] || b != UBO[i]) { if (b == 1 && UBO[i] == 0) { mindNew(i); witsNew(i); UTH[i] = 0; UST[i] = 0; if (URS[i] < 2) URS[i] = 2; } UOW[i] = u; UBO[i] = b; NGX[i] = TPX[i]; NGZ[i] = TPZ[i]; NGH[i] = UHD[i]; NGV[i] = 0; NGA[i] = 0; NHT[i] = 0; NMG[i] = 0; NES[i] = 0; }
  }
}
// where player ai is in the table, 0: nowhere
function slotOf(ai) { let i = 0, r = 0; while (i < 10) { i++; if (NSL[i] == ai) r = i * 1; } return r; }
// a tank for player ai: the one he had, or on the side with fewer people (as many: with fewer points), rather one that is lost just now
function placeFor(ai) {
  let i = 0, a = 0, b = 0, p = 0, q = 0, s = 1, k = 0;
  while (i < 10) { i++; if (NSL[i] > 0) { if (i < 6) { a++; p += NPP[NSL[i]]; } else { b++; q += NPP[NSL[i]]; } } } if (b < a || b == a && q < p) s = 6; i = 0;
  if (NPS[ai] > 0) { if (NSL[NPS[ai]] == 0) k = NPS[ai] * 1; } while (i < 5 && k == 0) { if (NSL[s + i] == 0 && nwB == 1) { if (UAL[s + i] == 0) k = s + i; } i++; } i = 0; while (i < 5 && k == 0) { if (NSL[s + i] == 0) k = s + i; i++; }
  if (k > 0) { if (nwB == 1) came(k, ai); NSL[k] = ai * 1; NPS[ai] = k; }
}
// ---- which tanks the computer's crews get: no kind twice on a side, both sides about as strong
function kindsNew() {
  let n = 0, s = 0, j = 0, d = 0, e = 9999, k = 0, t = 0, ok = 0;
  while (n < 16) {
    n++; d = 0; s = 0;
    while (s < 10) { s++; k = 0; if (NSL[s] > 0) k = NPK[NSL[s]] * 1; else { t = 0; ok = 0; while (t < 12 && ok == 0) { t++; k = rand(0, erM - 1); ok = 1; j = 1; if (s > 5) j = 6; while (j < s) { if (NKT[j] == k) ok = 0; j++; } } } NKT[s] = k; if (s < 6) d += STR[erF + k + 1]; else d -= STR[erF + k + 1]; }
    d = Math.abs(d) + rand(0, 40) / 10; if (d < e) { e = d; s = 0; while (s < 10) { s++; NSK[s] = NKT[s] * 1; } }
  }
}
// ---- the player's room, adt seconds
function roomStep(adt) {
  let i = 0, s = 0, k = 0, c = 0, n = 0;
  // (somebody has won: whoever goes now keeps his name in the result; the leader goes on saying so until he goes himself)
  if (nwB == 1 && btW > 0) { if (nwH == 1) { nwQ -= adt; if (nwQ <= 0) roomSay(nwP); } }
  else if (nwH == 1) {
    while (s < 10) { s++; i = NSL[s]; if (i > 0 && i != nwP) { if (NPA[i] > NGONE || NPR[i] != nwR) { if (nwB == 1) came(s, 0); NSL[s] = 0; c = 1; } } }
    i = 0; if (rmF < 3) while (i < NPM) { i++; if (NPA[i] < 1.5 && NPR[i] == nwR) { if ((rmF == 1 || NPG[i] > 0) && slotOf(i) == 0) { placeFor(i); c = 1; if (rmT < 8 && rmF == 1) rmT = 8; } } }
    if (rmF == 1) {
      // (when the time is up it begins; who is still loading comes later, but for a few seconds they wait)
      rmT -= adt; s = 0; n = 0; while (s < 10) { s++; i = NSL[s]; if (i > 0) { n++; if (NPG[i] != 1) k = 1; } } if (n == 10 && rmT > 3) rmT = 3;
      if (rmT <= 0 && state == 5 && (k == 0 || rmT < -9)) { s = 0; while (s < 10) { s++; i = NSL[s]; if (i > 0) { if (NPG[i] != 1 && i != nwP) NSL[s] = 0; } } kindsNew(); rmB = mod(rmB + 1, 84); rmF = 2; rmT = 0; rmN = rand(0, 1); roomSay(nwP); netBattle(); }
    }
    if (c == 1) { if (nwQ > 0.05) nwQ = 0.05; if (nwB == 1) owners(); } nwQ -= adt; if (nwQ <= 0) roomSay(nwP);
  } else {
    // (nobody leads it any more: the first of those who are left does)
    if (RMA[nwR] > 2.5) { i = 0; while (i < nwP - 1) { i++; if (NPR[i] == nwR && NPA[i] < NGONE) k++; } if (RMA[nwR] > 2.5 + k * 0.7) { nwH = 1; nwQ = 0; s = 0; while (s < 10) { s++; if (NSL[s] > 0) NPS[NSL[s]] = s * 1; } if (rmF == 0) rmF = 1; if (rmT < 5 && rmF == 1) rmT = 5; if (nwB == 1) { nwL = 1; owners(); } } }
    if (state == 5 && rmF == 2 && rmE == erN && rmM == mapN) { if (slotOf(nwP) > 0) netBattle(); } if (state == 5 && rmF == 3) netLeave();
    // (the room is full)
    if (state == 5 && nwR > 0) { if (slotOf(nwP) == 0 && RMN[nwR] > 9) { nwX += adt; if (nwX > 3) { nwX = 0; netLeave(); } } else nwX = 0; }
    // (his place is gone: he has been away for too long)
    if (nwB == 1 && state == 2) { if (slotOf(nwP) != nwA) { nwX += adt; if (nwX > 5) { nwX = 0; btW = 2; over(); big('연결이 끊겼습니다', '자리를 AI가 이어받았습니다', PALE); } } else nwX = 0; }
  }
}
// ---- into the battle of his room
function netBattle() {
  let i = 0;
  nwA = slotOf(nwP); nwB = 1; nwX = 0; nwD = 1; if (nwA > 5) nwD = 2; nwL = nwH * 1; PL = nwA * 1; lvO = lvK * 1; lvK = rmL * 1; btO = 0; btN = mod(rmN + nwD + 1, 2); if (skK != rmS) { skK = rmS * 1; skySet(skK); } NSK[nwA] = plK - erF - 1;
  while (i < NPM) { i++; NPE[i] = -1; } EVQ = []; EVA = []; NHQ = []; nwS = 0; battleNew(); if (rmT > 3 && nwH == 0) { btO = rmT * 1; i = 0; while (i < 10) { i++; if (UOW[i] == 0) ULF[i] = -1; } }
}
// out of the room
function netLeave() {
  let i = 0, n = 0;
  if (nwB == 1) lvK = lvO * 1;
  if (nwH == 1) { while (i < NPM) { i++; if (i != nwP && NPR[i] == nwR && NPA[i] < NGONE) n++; } if (n == 0) rmF = 0; roomSay(0); } nwH = 0; nwR = 0; nwB = 0; nwL = 1; nwA = 0; nwD = 1; nwS = 0; rmF = 0; btO = 0;
}
// ---- a room for whoever wants to fight: one where they gather, one where they fight already and the computer still has a tank, else a new one
function seek() {
  let r = 0, b = 0, q = 0, e = 0, f = 0, i = 0;
  while (r < NRO) { r++; q = 0; if (RMA[r] < 3 && RMF[r] > 0) { if (RMN[r] < 10 && RMN[r] > 0) { if (RMF[r] == 1) { q = 100 + RMN[r]; if (RME[r] == erN) q += 20; } if (RMF[r] == 2 && RMT[r] < TLIM - 200) q = 50 - RMN[r]; } } else if (f == 0) f = r * 1; if (q > e) { e = q * 1; b = r * 1; } }
  if (b > 0) { nwR = b; nwH = 0; rmB = -1; roomIn(b); nwS = 0; }
  else if (f > 0) { nwR = f; nwH = 1; rmF = 1; rmT = 15; rmB = rand(0, 83); rmE = erN * 1; rmM = mapN * 1; rmS = skK * 1; rmL = lvK * 1; if (rmL < 1) rmL = 2; while (i < 10) { i++; NSL[i] = 0; NSK[i] = 0; } i = 0; while (i < NPM) { i++; NPS[i] = 0; } NSL[1 + 5 * rand(0, 1)] = nwP * 1; nwQ = 0; nwS = 0; }
}
// ---- in and out of the hall
function netOpen() {
  let i = 0;
  NPV = []; NPA = []; NPT = []; NPR = []; NPG = []; NPK = []; NPP = []; NPL = []; NPB = []; NPN = []; NPE = []; NPS = []; while (i < NPM) { i++; NPV.push(rtGet(i)); NPA.push(99); NPT.push(0); NPR.push(0); NPG.push(0); NPK.push(0); NPP.push(0); NPL.push(1); NPB.push(0); NPN.push('~'); NPE.push(-1); NPS.push(0); }
  RMV = []; RMA = []; RMH = []; RMF = []; RME = []; RMM = []; RMT = []; RMN = []; i = 0; while (i < NRO) { i++; RMV.push(rtGet(NPM + i)); RMA.push(99); RMH.push(0); RMF.push(0); RME.push(1); RMM.push(1); RMT.push(0); RMN.push(0); } NSL = []; NSK = []; NKT = []; i = 0; while (i < 10) { i++; NSL.push(0); NSK.push(0); NKT.push(0); }
  nwM = 1; nwT = 0; nwP = 0; nwR = 0; nwH = 0; nwC = rand(0, 7000); nwK = rand(1, 590000); nwO = NETH; nO3(nwK); nwE = nwO; EVQ = []; EVA = []; evN = 0; svO = 0; svT = 0; post(36, '~'); hallNew();
}
function netClose() { if (nwR > 0) netLeave(); if (nwP > 0) post(nwP, '~'); nwM = 0; nwP = 0; }
// ---- all of it, adt seconds
function netStep(adt) {
  let dt = adt * 1, i = 0, n = 0, s = '~';
  serverAsk(dt); while (i < NPM) { i++; NPA[i] += dt; s = rtGet(i); if (s != NPV[i]) { NPV[i] = s; if (i != nwP) { playerIn(i); if (indexOf(s, nwE) == 1) NPA[i] = 99; } else if (indexOf(s, nwE) != 1) { /* (somebody else has taken the same place: both look for another one) */ nwP = 0; nwM = 1; nwT = 0.9 - rand(0, 9) / 10; playerIn(i); } } }
  i = 0; while (i < NRO) { i++; RMA[i] += dt; s = rtGet(NPM + i); if (s != RMV[i]) { RMV[i] = s; roomIn(i); } }
  nwT += dt; if (nwM == 1 && nwT > 1.4) { i = 0; s = '~'; n = 0; while (i < NPM) { i++; if (NPA[i] > NGONE) { n++; if (rand(1, n) == 1) nwP = i * 1; } } if (nwP > 0) { nwM = 2; nwS = 0; NPE[nwP] = -1; NPS[nwP] = 0; } else nwT = 0; }
  i = 1; while (i <= EVQ.length) { EVA[i] += dt; if (EVA[i] > 1.3) { EVQ.removeAt(i); EVA.removeAt(i); } else i++; }
  if (nwB == 1 && state == 2) { i = 0; while (i < 10) { i++; if (UOW[i] == 0) { if (NHO[i] > 0) NHO[i] -= dt; if (NHT[i] > 0) evHit(i, nhB, 0); } } }
  if (nwR > 0 && nwP > 0) roomStep(dt); if (nwP > 0) { nwS -= dt; if (nwS <= 0) netSay(); }
}
// ---- tank ac, which another computer moves: towards where that one says it is
function pulled(ac, adt) {
  let c = ac * 1, x = 0, z = 0, q = 0;
  NGA[c] += adt; if (NGA[c] < 1) { NGX[c] += sind(NGH[c]) * NGV[c] * adt; NGZ[c] += cosd(NGH[c]) * NGV[c] * adt; } else { UTH[c] = 0; UST[c] = 0; NMG[c] = 0; }
  x = NGX[c] - TPX[c]; z = NGZ[c] - TPZ[c]; if (x * x + z * z > 80) { TPX[c] = NGX[c]; TPZ[c] = NGZ[c]; UHD[c] = NGH[c]; UVL[c] = NGV[c]; } else { q = 1 - 1 / (1 + adt * 5); TPX[c] += x * q; TPZ[c] += z * q; UHD[c] = wrap(UHD[c] + wrap(NGH[c] - UHD[c]) * q); UVL[c] += (NGV[c] - UVL[c]) * q; }
  if (NMG[c] == 1) rattle(c, adt); if (NES[c] > 0) trail(c, adt);
}
// (smoke out of its exhaust, as src/aim.js engineSmoke)
function trail(ac, adt) {
  let c = ac * 1, k = TNK[c] * SPN - SPN, b = c * 9 - 9, x = TKS[k + 33], y = TKS[k + 34], z = TKS[k + 35] - 0.4;
  NES[c] += adt; if (NES[c] > 0.33) { NES[c] = 0.01; x = TPX[c] + TRO[b + 1] * TKS[k + 33] + TRO[b + 4] * y + TRO[b + 7] * z; z = TPZ[c] + TRO[b + 3] * TKS[k + 33] + TRO[b + 6] * y + TRO[b + 9] * z; y = TPY[c] + y; puffs(c, 5, 1, x, y, z, 0.3, 0 - TRO[b + 7] * 5, 0.8, 0 - TRO[b + 9] * 5, 1.2, 0.8, 13); if (rand(0, 2) == 0) { SKX.push(x); SKZ.push(z); SKT.push(btT + 13); } }
}
// ---- who sits in tank ac: a player's name; of the computer's the tank's; with an: his tank too
function nameOf(ac, an) { let c = ac * 1, s = TNM[TNK[c]]; if (nwB == 1 && c < 11) { if (NSL[c] > 0) { s = NPN[NSL[c]]; if (an == 1) s = str(s, ' (', TNM[TNK[c]], ')'); } } return s; }
// how many people there are (at 0: in the hall and everywhere, else in room at)
function people(at) { let i = 0, n = 0; while (i < NPM) { i++; if (NPA[i] < NGONE && (at == 0 || NPR[i] == at)) n++; } return n; }
