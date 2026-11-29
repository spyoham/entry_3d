// ===================================================================== playing together (v2.1)
// Online play through Entry Sync (a Chrome extension): a global whose entry name starts with ?!
// (SY_ here) is shared live by everybody playing this work, and kept when the last one leaves; a
// variable named exactly ?! says whether the line is up (1), down (-1) or there is no extension (0).
// The extension sends a whole variable or list when it changes and the last one to arrive wins,
// so nothing here is written by two players:
// - SY_p1..16, the players' slots: each player holds one and only ever writes that one. A fixed-width
//   line (where they are, what they do) then '|' nickname '|' their last events (block changes,
//   chat, ...), each `id:type:fields`, fields split by ^.
// - SY_m1..99 and SY_e1..99, the servers (v2.4.1: 99 places, declared and reached by code build.mjs writes): the settings and what is kept of each server (owner, ops,
//   bans, the whitelist, plugins, the players' things by nickname, chests, signs) and the blocks
//   changed in its world (x, y, z, block, world: 5 items each). Only the server's host writes
//   them: the player in it with the lowest slot. Anybody's wish to change them is an event the
//   host carries out (after checking the player may).
// Players are known by their Entry nickname (the account).
let SY_ = 0;
let SY_p1 = '', SY_p2 = '', SY_p3 = '', SY_p4 = '', SY_p5 = '', SY_p6 = '', SY_p7 = '', SY_p8 = '';
let SY_p9 = '', SY_p10 = '', SY_p11 = '', SY_p12 = '', SY_p13 = '', SY_p14 = '', SY_p15 = '', SY_p16 = '';
// (v2.7.2) SY_gb: the nicknames banned from every server, 'nick^why' each - written by SUPER alone
// (the title's 전체 차단 목록), read by everyone joining, making a server or playing on one
let SY_gb = [];
// (v2.7.4) its revision, one up with each change SUPER makes: the copies kept in tessvm (@전체차단, svback.js) go by it
let SY_gbr = 0;
// (v3.5, 11-28) SY_hb: the room kept AWAKE. The user: "서버 삭제하고 그자리에 새로운 서버를 넣고, 새로고침하면 서버가
// 안바뀌어 있음". Asked of the real room server (plain sockets, rooms of their own): once nobody in a room has sent
// anything for ten seconds (9 s: kept, 12 s: lost), what a page writes next is passed on to the others and kept
// NOWHERE - whoever comes in is given the room as it was before the silence, and so is the writer after a reload.
// It stays so until somebody new connects; a line from any page every few seconds prevents it. The game was silent
// on the title screen (a slot's line is written only in the multiplayer list and on a server): a page alone in the
// room for ten seconds, then a server deleted and another made - nothing of it was kept.
// So every page that runs writes this variable every two or three seconds - unless another page has written it
// since this one last looked: one page keeps the room awake for all, the next takes over within six seconds.
// A game that itself stood still for nine seconds (paused, its tab frozen, one frame that long) wrote nothing
// meanwhile: it looks three times without writing (hbGap 1..3) - a page that is running writes within three
// seconds - and if nobody did, the room has been silent and may keep nothing of what is done next until somebody
// connects: the player is told to reload (hbQuiet). A line that went down and came up again is a new connection,
// which wakes the room: no word then. (The other players' slots are looked at as well - hbSlots: a page of the work
// as it was writes no ?!hb, and its slot's line every second on a server keeps the room awake all the same.)
let SY_hb = 0;
let hbId = 0, hbN = 0, hbSeen = 0 - 1, hbWall = 0 - 1, hbPrev = 0 - 1, hbGap = 0, hbGapV = 0, hbGapS = '.';
function hbSlots() {
  let s = '.', k = 1;
  while (k <= NSLOT) { if (k != netMy) { s = `${s}${nsGet(k)}`; } k = k + 1; }
  return s;
}
function hbStep() {
  if (SY_ == 1) {
    let w = wallNow();
    if (hbPrev >= 0) { if (wallDiff(w, hbPrev) >= 9) { hbGap = 1; hbGapV = SY_hb * 1; hbGapS = hbSlots(); hbWall = w; } }
    hbPrev = w;
    if (hbWall < 0 || wallDiff(w, hbWall) >= 2) {
      hbWall = w;
      let v = SY_hb * 1;
      if (hbGap > 0) {
        if (v != hbGapV) { hbGap = 0; }
        if (hbGap > 0) { if (hbSlots() != hbGapS) { hbGap = 0; } }
        if (hbGap > 0) { hbGap = hbGap + 1; if (hbGap > 3) { hbGap = 0; hbSeen = v; hbQuiet(); } }
      }
      if (hbGap == 0) {
        if (v == hbSeen) {
          if (hbId == 0) { hbId = rand(1000, 9999); }
          hbN = mod(hbN + 1, 1000);
          v = hbId * 1000 + hbN;
          SY_hb = v;
        }
        hbSeen = v;
      }
    }
  } else { hbWall = 0 - 1; hbSeen = 0 - 1; hbPrev = 0 - 1; hbGap = 0; }
}
function hbQuiet() {
  let t = '게임이 오래 멈춰 있어 방 서버가 쉬고 있습니다 · 지금부터 바꾸는 것은 저장되지 않을 수 있으니 새로고침(F5)한 뒤 이어 하세요';
  netMsg = t;
  if (netSrv > 0) { if (netSt == 2) { chatAdd(`[알림] ${t}`); } }
}
const NSLOT = 16;
const NSTALE = 8;
const NHDR = 59;
let netOn = 0, netMy = 0, netSid = 0, netSeq = 0, netSrv = 0, netSt = 0, netHost = 0, netClock = 0, netNick = '';
let netWriteT = 0, netLastWrite = '', netHostT = 0, netUserT = 0, netUserAct = 0, netApplying = 0, netMsg = '', netStartT = 0;
let netPX = 0, netPY = 0, netPZ = 0, netYaw = 0;
// (1 while a command runs on every screen at once: what it says or changes is not sent again)
let netQuiet = 0;
// what each slot said (NSS) and when it last changed (NST), read into fields
let NSS = [], NST = [], NSID = [], NLE = [], NLIVE = [], NSRVk = [], NSTT = [], NDIM = [], NPX = [], NPY = [], NPZ = [], NYAW = [], NPIT = [];
let NHELD = [], NFLG = [], NHP = [], NMODE = [], NNICK = [], NENT = [], NWALL = [], NSEEN = [], NTD = [];
// ((v3.0, 11-18) how many times a slot changed after it was first seen: one that never did may be a ghost)
let NCHG = [];
// my last events (EVI ids, EVT lines)
let EVI = [], EVT = [], evN = 0;
// ((v3.1) EVC when each was made: the line carried the last 12 whatever their age, so a thirteenth in one
// frame (/give @a to 13, a burst of chest slots) pushed the first out before it was ever sent. Now an
// event stays 2 s at least, 48 at most, and never fewer than the last 12)
let EVC = [];
// ((v3.5, 11-28) And while the host's line stands still an event waits for it: a host whose screen stood for a few
// seconds - less than the NSTALE after which another takes over - came back to lines that held the last two
// seconds of each player, and what was built before that was in nobody's record: gone when the server was next
// empty (test/net31.mjs, the screen that stood still - when it happened to be the host's: 12 of 30 blocks). An
// event goes once the host's line has changed a second after it was made (the host was running, and has read
// it); 96 at most meanwhile.)
function evTrim() {
  let go = 1, cap = 48, hq = 0 - 1;
  if (netSrv > 0) { if (netHost == 0) { let h = srvHost(netSrv); if (h > 0) { hq = NST[h]; cap = 96; } } }
  while (go == 1) {
    go = 0;
    if (EVI.length > 12) {
      let old = 0;
      if (netClock - EVC[1] > 2) { old = 1; if (hq >= 0) { if (hq < EVC[1] + 1) { old = 0; } } }
      if (EVI.length > cap || old == 1) { EVI.removeAt(1); EVT.removeAt(1); EVC.removeAt(1); go = 1; }
    }
  }
}
let SPL = [], SPL2 = [];
// (texts built from nothing: globals, as a function's local holding '' reads 0 in Entry)
let gS = '', gS2 = '', ansS = '';

function netInit() {
  if (NSS.length == 0) {
    let k = 0;
    while (k < NSLOT) {
      NSS.push(''); NST.push(0 - 999); NSID.push(0); NLE.push(0); NLIVE.push(0); NSRVk.push(0); NSTT.push(0); NDIM.push(0); NPX.push(0); NPY.push(0); NPZ.push(0); NYAW.push(0); NPIT.push(0);
      NHELD.push(0); NFLG.push(0); NHP.push(20); NMODE.push(0); NNICK.push(''); NENT.push(0); NWALL.push(0); NSEEN.push(0); NTD.push(0); NCHG.push(0);
      k = k + 1;
    }
  }
}

// ---------------------------------------------------------------- small helpers
function padN(v, w) {
  let n = Math.max(0, Math.floor(v)), top = 1, i = 0;
  while (i < w) { top = top * 10; i = i + 1; }
  if (n >= top) { n = top - 1; }
  let s = `${n}`;
  while (strlen(s) < w) { s = `0${s}`; }
  return s;
}
// the parts of s between the separators into SPL (an empty part stays, as ' ')
function splitBy(s, sep) {
  SPL = [];
  let n = strlen(s), i = 1, cur = ' ', has = 0;
  while (i <= n) {
    let c = charAt(s, i);
    if (c == sep) { SPL.push(cur); cur = ' '; has = 0; }
    else { if (has == 0) { cur = c; has = 1; } else { cur = `${cur}${c}`; } }
    i = i + 1;
  }
  SPL.push(cur);
}
// words a player typed, safe to carry in a slot: | ~ ^ (the separators) as look-alikes (｜ ∼ ＾),
// put back by netDec where the words are used (a command's ~ and ^ coordinates work again)
function netClean(s) {
  let t = replace(replace(replace(`${s}`, '|', '｜'), '~', '∼'), '^', '＾');
  if (strlen(t) > 160) { t = substr(t, 1, 160); }
  return t;
}
function netDec(s) { return replace(replace(replace(`${s}`, '｜', '|'), '∼', '~'), '＾', '^'); }
function wallNow() { return mod(dateDay() * 86400 + dateHour() * 3600 + dateMin() * 60 + dateSec(), 100000); }
function wallDiff(a, b) { let d = mod(a - b, 100000); if (d > 50000) { d = 100000 - d; } return d; }
// is the player signed in to Entry (a nickname to be known by)
function netNickOk() {
  let n = `${nickname()}`, r = 1;
  if (strlen(n) < 1 || n == ' ' || n == 'guest' || n == '0') { r = 0; }
  return r;
}

// ---------------------------------------------------------------- the slots (SY_p1..16)
function nsGet(k) {
  let s = '';
  if (k == 1) { s = SY_p1; } if (k == 2) { s = SY_p2; } if (k == 3) { s = SY_p3; } if (k == 4) { s = SY_p4; }
  if (k == 5) { s = SY_p5; } if (k == 6) { s = SY_p6; } if (k == 7) { s = SY_p7; } if (k == 8) { s = SY_p8; }
  if (k == 9) { s = SY_p9; } if (k == 10) { s = SY_p10; } if (k == 11) { s = SY_p11; } if (k == 12) { s = SY_p12; }
  if (k == 13) { s = SY_p13; } if (k == 14) { s = SY_p14; } if (k == 15) { s = SY_p15; } if (k == 16) { s = SY_p16; }
  return `${s}`;
}
function nsPut(k, s) {
  if (k == 1) { SY_p1 = s; } if (k == 2) { SY_p2 = s; } if (k == 3) { SY_p3 = s; } if (k == 4) { SY_p4 = s; }
  if (k == 5) { SY_p5 = s; } if (k == 6) { SY_p6 = s; } if (k == 7) { SY_p7 = s; } if (k == 8) { SY_p8 = s; }
  if (k == 9) { SY_p9 = s; } if (k == 10) { SY_p10 = s; } if (k == 11) { SY_p11 = s; } if (k == 12) { SY_p12 = s; }
  if (k == 13) { SY_p13 = s; } if (k == 14) { SY_p14 = s; } if (k == 15) { SY_p15 = s; } if (k == 16) { SY_p16 = s; }
}
// my slot as a line:
//   B sid6 seq5 wall5 st1 srv2 dim1 x7 y4 z7 yaw3 pitch3 held4 flags2 hp2 mode1 tday4 (59) | nick | events
function slotLine() {
  let fl = 0;
  if (sneaking == 1) { fl = fl + 1; } if (swingT > 0) { fl = fl + 2; } if (hurtT > 0) { fl = fl + 4; } if (flying == 1) { fl = fl + 8; }
  // ((v2.6.1) and the weather: 16 x it, so the host's is everyone's)
  fl = fl + 16 * wthr;
  let s = `B${padN(netSid, 6)}${padN(netSeq, 5)}${padN(wallNow(), 5)}${netSt}${padN(netSrv, 2)}${dim}${padN(px * 10 + 5000000, 7)}${padN((py + 100) * 10, 4)}${padN(pz * 10 + 5000000, 7)}`;
  s = `${s}${padN(mod(yaw, 360), 3)}${padN(pitch + 90, 3)}${padN(INVI[hotSel], 4)}${padN(fl, 2)}${padN(hp, 2)}${gameMode}${padN(tday * 9999, 4)}|${netNick}|`;
  let i = 1;
  gS = s;
  while (i <= EVI.length) { if (i > 1) { gS = `${gS}~`; } gS = `${gS}${EVI[i]}:${EVT[i]}`; i = i + 1; }
  return gS;
}
function netWrite() {
  evTrim();
  netSeq = mod(netSeq + 1, 100000);
  let s = slotLine();
  netLastWrite = s;
  nsPut(netMy, s);
  netWriteT = 0;
}
// an event of mine (type: b block, c chat, w whisper, r run, t title, k kick, h hit, x chest, s sign, q wish, u my things)
function evAdd(t, f) {
  evN = mod(evN + 1, 100000);
  EVI.push(evN); EVT.push(`${t}:${f}`); EVC.push(netClock);
  evTrim();
  netWriteT = 99;
  if (netSrv > 0) { rgAdd(netMy, t, f); }
}
// ((v3.0) the lasting events of the last seconds on my server, everybody's and mine: a host gone
// without a word (the tab closed, the line down) is seen gone only NSTALE s later, and what was done
// in those seconds reached nobody's record - whoever is host next puts them in (rgReplay))
let RGT = [], RGK = [], RGE = [], RGF = [];
function rgAdd(k, t, f) {
  if (t == 'b' || t == 'x' || t == 's' || t == 'K' || t == 'F' || t == 'u' || t == 'B' || t == 'J' || t == 'j') {
    RGT.push(netClock); RGK.push(k); RGE.push(t); RGF.push(f);
    while (RGT.length > 600) { RGT.removeAt(1); RGK.removeAt(1); RGE.removeAt(1); RGF.removeAt(1); }
  }
}
function rgReplay() {
  let i = 1;
  while (i <= RGT.length) {
    if (netClock - RGT[i] <= NSTALE + 8) {
      let t = RGE[i], f = RGF[i];
      // a block: as it is here now (a blast or another change after it ran on this screen too)
      if (t == 'b') { splitBy(f, '^'); if (SPL.length >= 5) { let x = SPL[1] * 1, y = SPL[2] * 1, z = SPL[3] * 1, b = SPL[4] * 1, d = SPL[5] * 1; if (d == dim && cOK(x, z) == 1) { b = blockAt(x, y, z); } hostKeepEdit(x, y, z, b, d); } }
      else { hostEvent(RGK[i], t, f); }
    }
    i = i + 1;
  }
}

// read a slot that changed
function slotRead(k) {
  let s = nsGet(k);
  if (s != NSS[k]) {
    let first = 0;
    if (NSEEN[k] == 0) { first = 1; NSEEN[k] = 1; }
    NSS[k] = s;
    if (strlen(s) > NHDR) {
      if (charAt(s, 1) == 'B') {
        let sid = substr(s, 2, 7) * 1;
        let wall = substr(s, 13, 17) * 1;
        NST[k] = netClock; NWALL[k] = wall;
        // a value left over (Entry Sync keeps the last one): on first sight it is as old as its clock
        // says ((v3.0, 11-18) it counted as new for NSTALE s, so a tab closed and opened again within 20 s
        // saw its own ghost: '같은 닉네임이 이미 접속해 있습니다', and the ghost was host for 8 s)
        if (first == 1) { NST[k] = netClock - wallDiff(wall, wallNow()); NCHG[k] = 0; } else { NCHG[k] = Math.min(9, NCHG[k] + 1); }
        // ((v3.0, 11-18) a session seen before (in this slot or another) goes on from its last event heard)
        if (sid != NSID[k]) { NSID[k] = sid; NLE[k] = sidLast(sid); }
        let oldSrv = NSRVk[k];
        NSTT[k] = substr(s, 18, 18) * 1; NSRVk[k] = substr(s, 19, 20) * 1; NDIM[k] = substr(s, 21, 21) * 1;
        if (k != netMy) { if (netSrv > 0) { if (oldSrv == netSrv) { if (NSRVk[k] != netSrv) { if (NLIVE[k] == 1) { chatAdd(`${NNICK[k]} 님이 나갔습니다`); if (netHost == 1) { plugRun('quit', ' ', NNICK[k]); } } } } } }
        NPX[k] = (substr(s, 22, 28) * 1 - 5000000) / 10; NPY[k] = substr(s, 29, 32) / 10 - 100; NPZ[k] = (substr(s, 33, 39) * 1 - 5000000) / 10;
        NYAW[k] = substr(s, 40, 42) * 1; NPIT[k] = substr(s, 43, 45) - 90; NHELD[k] = substr(s, 46, 49) * 1; NFLG[k] = substr(s, 50, 51) * 1;
        NHP[k] = substr(s, 52, 53) * 1; NMODE[k] = substr(s, 54, 54) * 1; NTD[k] = substr(s, 55, 58) / 9999;
        // the nickname and the events
        let rest = substr(s, NHDR + 1, strlen(s)), bar = indexOf(rest, '|');
        if (bar > 1) { NNICK[k] = substr(rest, 1, bar - 1); } else { NNICK[k] = '?'; }
        if (k != netMy) { if (strlen(rest) > bar) { slotEvents(k, substr(rest, bar + 1, strlen(rest)), first); } else { if (NLE[k] < 0) { NLE[k] = 0; } } }
      }
    }
  }
}
// the events of slot k not yet heard (on first sight only the lasting kinds: blocks, chests, signs)
function slotEvents(k, evs, first) {
  splitBy(evs, '~');
  SPL2 = [];
  let i = 1;
  while (i <= SPL.length) { SPL2.push(SPL[i]); i = i + 1; }
  let last = NLE[k], top = last, seenAny = 0;
  i = 1;
  while (i <= SPL2.length) {
    let e = SPL2[i], c1 = indexOf(e, ':');
    if (c1 > 1) {
      let id = substr(e, 1, c1 - 1) * 1, rest = substr(e, c1 + 1, strlen(e));
      // ((v3.1) the oldest one in the line is not the one after the last I heard: some were missed (this
      // screen stood still too long) - the end of the server's record is put here again in a moment)
      if (seenAny == 0) { seenAny = 1; if (last >= 0) { if (NSRVk[k] == netSrv && netSrv > 0 && netSt == 2) { let gap = mod(id - last, 100000); if (gap > 1 && gap < 50000) { netTailAsk(200, 1.5); } } } }
      let t = charAt(rest, 1), f = ' ';
      if (strlen(rest) > 2) { f = substr(rest, 3, strlen(rest)); }
      let isNew = 0;
      if (last < 0) { isNew = 1; } else { if (mod(id - last, 100000) > 0 && mod(id - last, 100000) < 50000) { isNew = 1; } }
      if (isNew == 1) {
        let lasting = 0;
        if (t == 'b' || t == 'x' || t == 's') { lasting = 1; }
        // ((v3.0, 11-18) mobs given by one leaving: their line already says they left)
        if (first == 0 || last >= 0 || lasting == 1) { if (NSRVk[k] == netSrv || t == 'M' || t == 'J' || t == 'j') { if (netSrv > 0) { netEvent(k, t, f); } } }
        if (netHost == 1) { if (netSrv > 0) { if (NSRVk[k] == netSrv || t == 'u' || t == 'J' || t == 'j') { hostEvent(k, t, f); } } }
        if (netSrv > 0) { if (NSRVk[k] == netSrv) { rgAdd(k, t, f); } }
        top = id;
      }
    }
    i = i + 1;
  }
  NLE[k] = top; sidKeep(NSID[k], top);
}
// ((v3.0, 11-18) the last event heard of each session (64 kept))
let SIDK = [], SIDV = [];
function sidLast(s) { let r = 0 - 1, i = 1; while (i <= SIDK.length) { if (SIDK[i] == s) { r = SIDV[i]; } i = i + 1; } return r; }
function sidKeep(s, v) {
  let i = 1, f = 0;
  while (i <= SIDK.length) { if (SIDK[i] == s) { f = i; } i = i + 1; }
  if (f > 0) { SIDV[f] = v; } else { SIDK.push(s); SIDV.push(v); while (SIDK.length > 64) { SIDK.removeAt(1); SIDV.removeAt(1); } }
}

// ---------------------------------------------------------------- the servers (SY_m1..99, SY_e1..99)
// their first line: H^name^owner^motd^seed^mode^pvp^max^whitelist^rev^flat^id^day^lava^tnt (v2.4.1: the day it was last played,
// dayNow; v2.7: lava and TNT may be put, 1 / 0 - the owner's choice)
// (metaLen metaItem metaPut editLen editItem editsPut: written by build.mjs, one branch per place)
// a server's header read into SH*: does it exist
let shName = '', shOwner = '', shMotd = '', shSeed = 0, shMode = 0, shPvp = 1, shMax = 16, shWl = 0, shRev = 0, shFlat = '-', shId = '', shDay = 0, shLava = 1, shTnt = 1, shWe = 1;
// ((v3.1) the 17th: who wrote the settings and their how-manieth write (sid 's' count). Two writers (a host
// back from a still tab, the owner's edit in the menu) could write the same revision and nobody read again)
let shStamp = '-', metaStamp = '-', metaWrites = 0, shGen = 0, shBoss = 0;
// (v3.5, 11-26) A server deleted came back (the user: "서버 삭제가 안먹히는 버그"). A game that was on it - a tab
// standing still, someone just coming in: nobody the one deleting could see - found it gone, left, and leaving as
// its host wrote the settings once more: a header with no name and no owner in the place just cleared, a server
// on everyone's list that nobody but SUPER could delete. And a host that had not heard yet wrote the whole
// header back. So: nothing is written of a server that is gone (netLeave); a header with no owner, or with the
// id of a server deleted on purpose (?!gone), is no server (shDead 1: not listed, not joined, its place free for
// a new one) and is cleared by whoever has the list open (svback.js srvAgeCheck).
let shDead = 0, shH20 = 0;
function srvHas(k) {
  let h = metaItem(k, 1), r = 0;
  shDead = 0;
  shName = ''; shOwner = ''; shMotd = ''; shSeed = 0; shMode = 0; shPvp = 1; shMax = 16; shWl = 0; shRev = 0; shFlat = '-'; shId = ''; shDay = 0; shLava = 1; shTnt = 1; shWe = 1; shStamp = '-'; shGen = 0; shBoss = 0;
  if (strlen(h) > 3) { if (charAt(h, 1) == 'H') {
    splitBy(h, '^');
    if (SPL.length >= 10) {
      shName = SPL[2]; shOwner = SPL[3]; shMotd = SPL[4]; shSeed = SPL[5] * 1; shMode = SPL[6] * 1; shPvp = SPL[7] * 1; shMax = SPL[8] * 1; shWl = SPL[9] * 1; shRev = SPL[10] * 1;
      if (SPL.length >= 11) { shFlat = SPL[11]; }
      // (v2.3: a server's own id, for the copies kept on the players' computers: svback.js)
      shId = `${shName}/${shOwner}`;
      if (SPL.length >= 12) { shId = SPL[12]; }
      if (SPL.length >= 13) { shDay = SPL[13] * 1; }
      if (SPL.length >= 15) { shLava = SPL[14] * 1; shTnt = SPL[15] * 1; }
      // ((v2.8) may the admins use world edit here)
      if (SPL.length >= 16) { shWe = SPL[16] * 1; }
      if (SPL.length >= 17) { shStamp = SPL[17]; }
      // ((v3.2) the kind of its other worlds (dims.js genVer), the warden of the void gone)
      if (SPL.length >= 19) { shGen = SPL[18] * 1; shBoss = SPL[19] * 1; }
      // ((11-29) how many may be on it: the 20th. The 8th is written 0 - "full" to the work of before, which would
      // read a record written short (below) as numbers and write its own over it. shH20: the header has it)
      shH20 = 0;
      if (SPL.length >= 20) { shMax = SPL[20] * 1; shH20 = 1; }
      if (shMax < 1) { shMax = 16; }
      r = 1;
      if (shOwner == ' ' || shOwner == '') { r = 0; shDead = 1; } else { if (bkGone(shId) == 1) { r = 0; shDead = 1; } }
    }
  } }
  return r;
}
// (the same, as a statement)
function srvHead(k) { let q = srvHas(k); }
// how many are on server k now
function srvCount(k) {
  let n = 0, j = 1;
  while (j <= NSLOT) { if (NLIVE[j] == 1) { if (NSRVk[j] == k) { if (NSTT[j] >= 1) { n = n + 1; } } } j = j + 1; }
  return n;
}
// the host of server k: its player in the lowest slot (0: nobody)
function srvHost(k) {
  let j = 1, r = 0;
  // ((v3.0, 11-18) a line with my nickname that is not mine is what my closed tab left: never the host)
  while (j <= NSLOT) { if (r == 0) { if (NLIVE[j] == 1) { if (NSRVk[j] == k) { if (NSTT[j] >= 2) { if (j == netMy || NNICK[j] != netNick || netSrv != k) { r = j; } } } } } j = j + 1; }
  return r;
}

// ---------------------------------------------------------------- the joined server's settings, read (MO.. lists)
// ops MOP, bans MBAN (MBANR why), whitelist MWL, plugin rules PLN (plugin) PLO (on) PLE (event) PLC (if)
// PLT (who) PLX (command), players' things MUN (nick) MUD (data), chests MCK (place) MCD, signs MSK MST
let MOP = [], MBAN = [], MBANR = [], MWL = [], PLN = [], PLO = [], PLE = [], PLC = [], PLT = [], PLX = [], MUN = [], MUD = [], MCK = [], MCD = [], MSK = [], MST = [];
// (v2.3) command rights: MPC command, MPL level; MGN nick, MGC command let to them
let MPC = [], MPL = [], MGN = [], MGC = [];
// (v2.7.2) who poured lava here: MLN nick, MLC how many times, MLD the day last, MLP the place last (x,y,z,world)
// ((v3.4, 11-22) and who put TNT: the same lists, MLK the kind (0 lava - an L line, 1 TNT - a T line))
let MLN = [], MLC = [], MLD = [], MLP = [], MLK = [];
let NMW = [], NEW = [], metaRev = 0 - 1, metaDirty = 0, metaT = 0, editDirty = 0, editT = 0, plugT = 0, skDirty = 0, skDT = 0;
// ((v3.5, 11-28) the machines' state: MEV its lines in the settings (E), the rest for stKeep and stHead - mapdata.js)
let MEV = [], stQ = 0, stBusy = 0, stSince = 9, stSlot = 0, stL = 0, stCells = 0, stCmpS = '-', SMP = [];
const STSMALL = 200, STMAX = 30000;
function metaRead(k) {
  srvHead(k);
  metaRev = shRev; metaStamp = shStamp;
  MOP = []; MBAN = []; MBANR = []; MWL = []; PLN = []; PLO = []; PLE = []; PLC = []; PLT = []; PLX = []; MUN = []; MUD = []; MCK = []; MCD = []; MSK = []; MST = [];
  MPC = []; MPL = []; MGN = []; MGC = []; MLN = []; MLC = []; MLD = []; MLP = []; MLK = []; MEV = [];
  skClear();
  let i = 2, n = metaLen(k);
  while (i <= n) {
    let s = metaItem(k, i), t = charAt(s, 1);
    // ((11-28) the machines' state: its lines as they are (a piece is 5,000 letters: not split))
    if (t == 'E') { MEV.push(s); }
    if (t == 'O' || t == 'W' || t == 'B' || t == 'P' || t == 'U' || t == 'C' || t == 'S' || t == 'R' || t == 'G' || t == 'L' || t == 'K' || t == 'T') {
      splitBy(s, '^');
      if (t == 'O') { MOP.push(SPL[2]); }
      if (t == 'W') { MWL.push(SPL[2]); }
      if (t == 'B') { MBAN.push(SPL[2]); if (SPL.length >= 3) { MBANR.push(SPL[3]); } else { MBANR.push(' '); } }
      if (t == 'P') { if (SPL.length >= 7) { PLN.push(SPL[2]); PLO.push(SPL[3] * 1); PLE.push(SPL[4]); PLC.push(SPL[5]); PLT.push(SPL[6]); PLX.push(SPL[7]); } }
      if (t == 'U') { MUN.push(SPL[2]); MUD.push(substr(s, strlen(SPL[2]) + 4, strlen(s))); }
      if (t == 'C') { MCK.push(SPL[2]); MCD.push(SPL[3]); }
      if (t == 'S') { MSK.push(SPL[2]); MST.push(SPL[3]); }
      if (t == 'R') { if (SPL.length >= 3) { MPC.push(SPL[2]); MPL.push(SPL[3] * 1); } }
      if (t == 'G') { if (SPL.length >= 3) { MGN.push(SPL[2]); MGC.push(SPL[3]); } }
      if (t == 'L' || t == 'T') { if (SPL.length >= 5) { let kd = 0; if (t == 'T') { kd = 1; } MLN.push(SPL[2]); MLC.push(SPL[3] * 1); MLD.push(SPL[4] * 1); MLP.push(SPL[5]); MLK.push(kd); } }
      // ((v3.4) the mobs the server keeps: netkeep.js)
      if (t == 'K') { if (SPL.length >= 6) { MKU.push(SPL[2] * 1); MKW.push(SPL[3] * 1); MKX.push(SPL[4] * 1); MKZ.push(SPL[5] * 1); MKR.push(SPL[6]); } }
    }
    i = i + 1;
  }
}
function headLine() { return `H^${shName}^${shOwner}^${shMotd}^${shSeed}^${shMode}^${shPvp}^0^${shWl}^${shRev}^${shFlat}^${shId}^${shDay}^${shLava}^${shTnt}^${shWe}^${shStamp}^${shGen}^${shBoss}^${shMax}`; }
// (the header of place k written again from sh*, its other lines as they are)
function headPut(k) {
  let i = 2, n = metaLen(k);
  NMW = []; NMW.push(headLine());
  while (i <= n) { NMW.push(metaItem(k, i)); i = i + 1; }
  metaPut(k);
}
// the host writes them back (after a change)
function metaWrite(k) {
  shRev = shRev + 1; metaRev = shRev;
  metaWrites = metaWrites + 1; if (netSid == 0) { netSid = rand(100000, 999999); } shStamp = `${netSid}s${metaWrites}`; metaStamp = shStamp;
  NMW = [];
  NMW.push(headLine());
  let i = 1;
  while (i <= MOP.length) { NMW.push(`O^${MOP[i]}`); i = i + 1; }
  i = 1; while (i <= MWL.length) { NMW.push(`W^${MWL[i]}`); i = i + 1; }
  i = 1; while (i <= MBAN.length) { NMW.push(`B^${MBAN[i]}^${MBANR[i]}`); i = i + 1; }
  i = 1; while (i <= PLN.length) { NMW.push(`P^${PLN[i]}^${PLO[i]}^${PLE[i]}^${PLC[i]}^${PLT[i]}^${PLX[i]}`); i = i + 1; }
  i = 1; while (i <= MUN.length) { NMW.push(`U^${MUN[i]}^${MUD[i]}`); i = i + 1; }
  i = 1; while (i <= MCK.length) { NMW.push(`C^${MCK[i]}^${MCD[i]}`); i = i + 1; }
  i = 1; while (i <= MSK.length) { NMW.push(`S^${MSK[i]}^${MST[i]}`); i = i + 1; }
  i = 1; while (i <= MPC.length) { NMW.push(`R^${MPC[i]}^${MPL[i]}`); i = i + 1; }
  i = 1; while (i <= MGN.length) { NMW.push(`G^${MGN[i]}^${MGC[i]}`); i = i + 1; }
  i = 1; while (i <= MLN.length) { let lt = 'L'; if (MLK[i] == 1) { lt = 'T'; } NMW.push(`${lt}^${MLN[i]}^${MLC[i]}^${MLD[i]}^${MLP[i]}`); i = i + 1; }
  i = 1; while (i <= MKU.length) { NMW.push(`K^${MKU[i]}^${MKW[i]}^${MKX[i]}^${MKZ[i]}^${MKR[i]}`); i = i + 1; }
  i = 1; while (i <= MEV.length) { NMW.push(MEV[i]); i = i + 1; }
  metaPut(k);
  metaDirty = 0; metaT = 0; skDirty = 0;
}
function isOp(n) {
  let r = 0, i = 1;
  if (n == shOwner || n == SUPER) { r = 1; }
  while (i <= MOP.length) { if (MOP[i] == n) { r = 1; } i = i + 1; }
  return r;
}
function isBanned(n) {
  let r = 0, i = 1;
  while (i <= MBAN.length) { if (MBAN[i] == n) { r = i; } i = i + 1; }
  if (n == SUPER) { r = 0; }
  return r;
}
function onWhitelist(n) {
  let r = 0, i = 1;
  if (shWl == 0 || isOp(n) == 1) { r = 1; }
  while (i <= MWL.length) { if (MWL[i] == n) { r = 1; } i = i + 1; }
  return r;
}
function iAmOp() { let r = 0; if (netSrv > 0) { r = isOp(netNick); } return r; }
// ---------------------------------------------------------------- (v2.7.2) banned from every server
let GBT = [], gbT = 0;
function iAmSuper() { let r = 0; if (netClean(`${nickname()}`) == SUPER) { r = 1; } return r; }
// the place of n in SY_gb (0: not banned; SUPER never is)
function gbanOf(n) {
  let r = 0, i = 1, p = `${n}^`, L = strlen(p);
  if (n != SUPER) { while (i <= SY_gb.length) { if (substr(`${SY_gb[i]}`, 1, L) == p) { r = i; } i = i + 1; } }
  return r;
}
function gbanWhy(i) {
  let w = '운영자의 결정';
  if (i >= 1 && i <= SY_gb.length) { splitBy(SY_gb[i], '^'); if (SPL.length >= 2) { w = netDec(SPL[2]); } }
  return w;
}
function gbanAdd(n, why) {
  n = netClean(n);
  let w = netClean(why);
  if (strlen(w) < 1 || w == '0' || w == ' ') { w = '운영자의 결정'; }
  if (iAmSuper() == 1 && strlen(n) > 0 && n != ' ' && n != SUPER && SY_gb.length < 500) { if (gbanOf(n) == 0) { SY_gb.push(`${n}^${w}`); SY_gbr = SY_gbr * 1 + 1; gbKeep(); } }
}
// (written again whole, as the servers' lists: one change sent)
function gbanDel(k) {
  if (iAmSuper() == 1 && k >= 1 && k <= SY_gb.length) {
    GBT = []; let i = 1;
    while (i <= SY_gb.length) { if (i != k) { GBT.push(SY_gb[i]); } i = i + 1; }
    SY_gb = []; i = 1;
    while (i <= GBT.length) { SY_gb.push(GBT[i]); i = i + 1; }
    SY_gbr = SY_gbr * 1 + 1; gbKeep();
  }
}

// ---------------------------------------------------------------- making, changing, ending a server
// a new server in the first free place: 0 none free, else its number (its header written by me)
function srvCreate(name, motd, seedv, mode, flat) {
  let k = 1, r = 0;
  // ((11-29) and nobody on it: svback.js bkCheck)
  netInit();
  while (k <= NSRV) { if (r == 0) { if (srvHas(k) == 0) { if (srvCount(k) == 0) { r = k; } } } k = k + 1; }
  if (r > 0) {
    shName = netClean(name); shOwner = netNick; shMotd = netClean(motd); shSeed = seedv; shMode = mode; shPvp = 1; shMax = 16; shWl = 0; shRev = 0; shLava = 1; shTnt = 1; shGen = GENV; shBoss = 0; shFlat = netClean(flat); shId = `${rand(100000, 999999)}${rand(100000, 999999)}`; shDay = dayNow();
    MOP = []; MBAN = []; MBANR = []; MWL = []; PLN = []; PLO = []; PLE = []; PLC = []; PLT = []; PLX = []; MUN = []; MUD = []; MCK = []; MCD = []; MSK = []; MST = [];
    MPC = []; MPL = []; MGN = []; MGC = []; MLN = []; MLC = []; MLD = []; MLP = []; MLK = []; MEV = [];
    skClear();
    // a plugin to start from: a greeting
    PLN.push('환영'); PLO.push(1); PLE.push('join'); PLC.push('*'); PLT.push('me'); PLX.push('/title @s title {server}');
    metaWrite(r);
    edsEmpty(r);
  }
  return r;
}
// the owner changes the name and words of server k (when nobody is on it, or as its host)
function srvEdit(k, name, motd) {
  if (srvHas(k) == 1) { if (shOwner == netNick || netNick == SUPER) {
    metaRead(k); srvHead(k);
    shName = netClean(name); shMotd = netClean(motd); shLava = esLava; shTnt = esTnt; shWe = esWe;
    // ((v3.0, 11-18) past the host's next ones: with the same revision nobody read it again)
    shRev = shRev + 10;
    metaWrite(k);
  } }
}
// ((v3.0, 11-18) another server's place emptied (deleted, too old, a copy twice) without touching NEW, the
// record of the server I host: it was emptied with it and written over mine at the next write)
let NEWK = [];
function newAside() { let i = 1; NEWK = []; while (i <= NEW.length) { NEWK.push(NEW[i]); i = i + 1; } NEW = []; }
function newBack() { let i = 1; NEW = []; while (i <= NEWK.length) { NEW.push(NEWK[i]); i = i + 1; } NEWK = []; }
function srvWipe(k) {
  newAside();
  // ((v3.3, 11-20) not empty lists: Entry Sync's room keeps no empty list at all, so on the next start the list
  // has what the WORK was saved with - and a work saved in the editor while Entry Sync had put the room's
  // servers into its lists has them in it: a server deleted was back after every reload. A line that is no
  // header (srvHas 0), and a record of one cell in no world (edPushD keeps none of world 9))
  NMW = []; NMW.push('X^gone'); metaPut(k); edGone(); editsPut(k);
  newBack();
}
// ((v3.4) the record of place k emptied, NEW (the record of the server I host) left as it is: a server made
// while another was hosted took the host's record with it)
function edsEmpty(k) { newAside(); edGone(); editsPut(k); newBack(); }
// (the record of a place with nothing in it: one cell of world 9, which is nowhere)
function edGone() { NEW.push(0); NEW.push(0); NEW.push(0); NEW.push(0); NEW.push(9); }
// ((11-26) its id named in ?!gone here, once it is sure to go: it was named before the asking - a server that
// could not be deleted after all was still named, and the copies of it dropped)
function srvDelete(k) {
  let h = srvHas(k);
  // (what is left of one named deleted already - its owner's, or SUPER's, to clear as well)
  if (h == 1 || shDead == 1) { if (shOwner == netNick || netNick == SUPER) { if (srvCount(k) == 0) { if (h == 1) { svBackDrop(k); } srvWipe(k); } } }
}

// ---------------------------------------------------------------- (v3.5, 11-29) a server's record, written short
// The user, after the room was kept awake (SY_hb): "아직 서버 삭제가 새로고침하면 반영이 안됨". Asked of the real room
// server (rooms of their own, made-up letters; each list heard by a second socket before the next, then everybody out
// for half a minute, then a newcomer): a room whose lists hold more than about 120,000 ITEMS in all is given back
// EMPTY - 116,000 numbers are kept, 120,000 are not; 140,000 short strings are not; 600 strings of 5,000 letters
// (3 M letters) are. Not the letters: the items. A record was five numbers a changed block, and the work's room had
// come to about 150,000 of them: while somebody was in it the room server held it all, and once everybody had left -
// one player reloading alone - nothing; the page coming back showed what the WORK was saved with (the servers as the
// editor last had them, days old), a deleted server among them.
// Now a record is 'R2' and then strings of cells, twelve letters a cell in the 64 digits of PA - x + 8,388,608 (4),
// z + 8,388,608 (4), y + 256 * world (2), block (2): BASEPC cells an item when written whole (editsPut); what the
// host adds goes on as an item of its own (editsAdd) and the record is written whole again once there are forty
// items more than its cells need. (A cell farther than 8,388,608 from the middle is not kept.) The work's 28,600
// cells: 143,000 items before, about 100 now.
// What the record HOLDS is read as before - editLen(k) numbers, editItem(k, i) the i-th, five a cell - by a cursor
// that goes forward (every reader goes through the record in order; editLen forgets the cursor, so a list that
// changed is never read with an old one). A record still of numbers (a server not played since) is read as it is,
// and written short by whoever comes into it alone (netJoin), by its host's first write, or from the list by any
// game while nobody is on it (svback.js recStep); in a new-form record an item shorter than a cell (a number put
// on by a game of the work of before) holds nothing. The copies on the players' computers hold the items as they
// are (svback.js).
let qrK = 0, qrF = 0, qrN = 0, qrIt = 1, qrOff = 0, qrCnt = 0, qrC = 0 - 1, qrS = '', qrX = 0, qrY = 0, qrZ = 0, qrB = 0, qrD = 0;
function qrDig(s, j, n) { let r = 0, q = 0; while (q < n) { r = r * 64 + indexOf(PA, charAt(s, j + q)) - 1; q = q + 1; } return r; }
// (how many cells an item holds)
function qrCells(s) { return idiv(strlen(s), 12); }
// the form of the record of place k: 0 nothing, 1 numbers (before), 2 short
function recForm(k) { let r = 0; if (erLen(k) > 0) { r = 1; if (`${erItem(k, 1)}` == 'R2') { r = 2; } } return r; }
function editLen(k) {
  let n = erLen(k), r = n, i = 2;
  qrK = 0;
  if (recForm(k) == 2) { r = 0; while (i <= n) { r = r + qrCells(`${erItem(k, i)}`); i = i + 1; } r = r * 5; }
  return r;
}
function editItem(k, i) {
  let v = 0;
  if (qrK != k) { qrK = k; qrF = recForm(k); qrN = erLen(k); qrC = 0 - 1; qrIt = 1; qrOff = 0; qrCnt = 0; }
  if (qrF == 1) { v = erItem(k, i); }
  if (qrF == 2) {
    let c = idiv(i - 1, 5), f = i - c * 5;
    if (c != qrC) {
      if (c < qrC) { qrC = 0 - 1; qrIt = 1; qrOff = 0; qrCnt = 0; }
      while (qrC < c && qrIt <= qrN) {
        if (c - qrC <= qrCnt - qrOff) { qrOff = qrOff + c - qrC; qrC = c; }
        else { qrC = qrC + qrCnt - qrOff; qrIt = qrIt + 1; qrOff = 0; qrCnt = 0; if (qrIt <= qrN) { qrS = `${erItem(k, qrIt)}`; qrCnt = qrCells(qrS); } }
      }
      qrX = 0; qrY = 0; qrZ = 0; qrB = 0; qrD = 9;
      if (qrC == c) { let j = qrOff * 12 - 11, yd = qrDig(qrS, j + 8, 2); qrX = qrDig(qrS, j, 4) - 8388608; qrZ = qrDig(qrS, j + 4, 4) - 8388608; qrD = idiv(yd, 256); qrY = yd - qrD * 256; qrB = qrDig(qrS, j + 10, 2); }
    }
    v = qrX;
    if (f == 2) { v = qrY; } if (f == 3) { v = qrZ; } if (f == 4) { v = qrB; } if (f == 5) { v = qrD; }
  }
  return v;
}
// NEW from its q-th number on, onto the record of place k
function recPush(k, q) {
  let n = NEW.length, m = 0;
  gS = '';
  while (q + 4 <= n) {
    let x = NEW[q] * 1 + 8388608, y = NEW[q + 1] * 1, z = NEW[q + 2] * 1 + 8388608, b = NEW[q + 3] * 1, d = NEW[q + 4] * 1;
    if (x >= 0 && x < 16777216 && z >= 0 && z < 16777216 && y >= 0 && y < 256 && d >= 0 && d < 16 && b >= 0 && b < 4096) {
      b64two(idiv(x, 4096)); b64two(mod(x, 4096)); b64two(idiv(z, 4096)); b64two(mod(z, 4096)); b64two(y + d * 256); b64two(b);
      m = m + 1;
      if (m >= BASEPC) { erPush(k, gS); gS = ''; m = 0; }
    }
    q = q + 5;
  }
  if (m > 0) { erPush(k, gS); }
  gS = ''; qrK = 0;
}
// NEW as the whole record of place k
function editsPut(k) { erClear(k); erPush(k, 'R2'); recPush(k, 1); }
// (the host) what NEW holds from its q-th number on, added to the record of place k
function editsAdd(k, q) {
  if (recForm(k) != 2) { editsPut(k); }
  else { recPush(k, q); if (erLen(k) > idiv(NEW.length, 5 * BASEPC) + 42) { editsPut(k); } }
}
// a record still of numbers written short (NEW - the record of the server I host - left as it is), and its header
// with it when there is one
function recShort(k) {
  let n = erLen(k), i = 1;
  newAside();
  while (i <= n) { NEW.push(erItem(k, i)); i = i + 1; }
  editsPut(k);
  newBack();
}
// (v3.5, 11-29) What the WORK was saved with is not the servers: a work saved in the editor while Entry Sync had the
// room's lists in it holds the servers of that day, and a page shows them until the room's come - for good, when the
// room has none (lost, or a list the room server does not hold). So before the room's values come the lists are
// emptied here: at the game's first step the line is not up yet (SY_ is not 1), and what a game changes while it
// starts is not sent by the extension (it waits for the room's values, or four seconds - and with the line not up
// nothing can be sent). With the line up already (a game started again on the same page) they are left.
function syFresh() {
  if (SY_ != 1) {
    let k = 1;
    while (k <= NSRV) { metaClear(k); erClear(k); k = k + 1; }
    k = 1;
    while (k <= NBASE) { baseClear(k); k = k + 1; }
    SY_gone = [];
  }
}

// ---------------------------------------------------------------- each frame
function netStep(dt) {
  netClock = netClock + dt;
  // ((11-28) on every screen, the title's too: the room is not left silent)
  hbStep();
  svBackStep(dt);
  if (netSrv > 0) { weStep(dt); }
  if (netOn == 1) {
    netInit();
    // ((v3.0, 11-18) only after a second of reading the slots: on the first frame none looked live, and a
    // newcomer could take a player's slot - everyone then heard that player's last 12 events again)
    if (netMy == 0) { if (netClock - netStartT > 1) { netClaim(); } }
    let k = 1;
    while (k <= NSLOT) {
      slotRead(k);
      let live = 0;
      if (netClock - NST[k] < NSTALE) { live = 1; }
      if (NSTT[k] == 1) { if (netClock - NST[k] < 60) { live = 1; } }
      if (k == netMy) { live = 1; }
      // gone: they left the server (the host says so and runs the quit plugins)
      if (live == 0) { if (NLIVE[k] == 1) { if (NSRVk[k] == netSrv) { if (netSrv > 0) { if (netHost == 1) { plugRun('quit', ' ', NNICK[k]); } chatAdd(`${NNICK[k]} 님이 나갔습니다`); } } } }
      NLIVE[k] = live;
      k = k + 1;
    }
    // someone else took my slot too: the lower session id keeps it
    let mine = nsGet(netMy);
    if (mine != netLastWrite) { if (strlen(mine) > NHDR) { let sid = substr(mine, 2, 7) * 1; if (sid != netSid) { if (sid < netSid) { netMy = 0; netClaim(); } else { netWrite(); } } } }
    if (netSrv > 0) { netInServer(dt); }
    // my slot: every second, a tenth when playing and moving, at once with an event
    netWriteT = netWriteT + dt;
    let moved = 0;
    if (netSt == 2) { if (Math.abs(px - netPX) + Math.abs(py - netPY) + Math.abs(pz - netPZ) > 0.05 || Math.abs(yaw - netYaw) > 2) { moved = 1; } }
    if (netWriteT >= 1 || (moved == 1 && netWriteT >= 0.1)) { netPX = px; netPY = py; netPZ = pz; netYaw = yaw; netWrite(); }
  }
}
// a free slot (no one live in it)
function netClaim() {
  netInit();
  if (netSid == 0) { netSid = rand(100000, 999999); }
  netNick = netClean(`${nickname()}`);
  let tries = 0, k = 0;
  while (k == 0 && tries < 40) { let j = rand(1, NSLOT); if (NLIVE[j] == 0) { if (strlen(nsGet(j)) <= NHDR || netClock - NST[j] >= NSTALE) { k = j; } } tries = tries + 1; }
  if (k == 0) { netMsg = '자리가 모두 찼습니다 (16명)'; }
  else { netMy = k; NLIVE[k] = 1; netWrite(); }
}
// online at all (the multiplayer screen opened)
function netEnter() {
  if (netOn == 0) { netOn = 1; netStartT = netClock; netInit(); txMore = 1; }
}
// out of the online part (back to the title): the slot left to go stale
function netLeaveAll() {
  if (netSrv > 0) { netLeave(); }
  netOn = 0;
}

// ---------------------------------------------------------------- joining and leaving a server
let joinErr = '';
// can I join server k: '' or why not
function netJoinCheck(k) {
  joinErr = '';
  if (netNickOk() == 0) { joinErr = '엔트리에 로그인해야 멀티플레이를 할 수 있습니다 (닉네임이 계정입니다)'; }
  else {
    if (srvHas(k) == 0) { joinErr = '그 서버가 없습니다'; }
    else {
      metaRead(k); srvHead(k);
      // ((v3.4, 11-22) or a nickname this computer was banned under here: banMine, svback.js)
      let b = banMine();
      if (b > 0) { joinErr = banText(b); }
      if (onWhitelist(netNick) == 0) { joinErr = '화이트리스트에 없습니다'; }
      if (srvCount(k) >= shMax && netNick != SUPER) { joinErr = '서버가 가득 찼습니다'; }
      // ((v3.5) a server of the world 128 high with somebody in it: they play the work of before - its heights are not these)
      // ((11-29) or one whose record is still numbers: a game of the work of before on it writes numbers on)
      if (((GENV >= 3 && shGen < GENV) || recForm(k) == 1) && srvCount(k) > 0) { joinErr = '이 서버에 옛 판 작품으로 들어와 있는 사람이 있습니다. 모두 나간 뒤(또는 새 판으로 새로고침한 뒤) 들어오세요'; }
      let j = 1;
      // ((v3.0, 11-18) only a line that changed since I first saw it: one left by my closed tab does not)
      while (j <= NSLOT) { if (j != netMy) { if (NLIVE[j] == 1) { if (NSRVk[j] == k) { if (NNICK[j] == netNick) { if (NCHG[j] > 0) { joinErr = '같은 닉네임이 이미 접속해 있습니다'; } } } } } j = j + 1; }
      let g = gbanMine();
      if (g > 0) { joinErr = gbanText(g); }
    }
  }
  return joinErr;
}
function netJoin(k) {
  netSrv = k; netSt = 1; netHost = 0; skReset();
  svAck(); RGT = []; RGK = []; RGE = []; RGF = [];
  metaRead(k); srvHead(k);
  EVI = []; EVT = []; EVC = []; netTailT = 0; netUserLast = ''; netUserCore = ''; netUserT = 0; netUserT2 = 0; netFresh = 0;
  // a new world from the server's seed, its changed blocks put in the log (they come back as the chunks are made)
  gameMode = shMode; defMode = shMode;
  thingsInit(); petsClear();
  let fbad = flatSet(shFlat);
  // ((v3.5) a server made in the world 128 high: what it holds is moved up with the land, once, by the first
  // of this version to come into it (alone: netJoinCheck) - landup.js)
  let old = 0;
  if (shGen < GENV) { old = 1; if (GENV >= 3) { if (srvCount(k) == 0) { serverUp(k); } } }
  // ((11-29) its record still numbers, nobody on it: written short now - whoever comes next reads it so)
  if (recForm(k) == 1) { if (srvCount(k) == 0) { recShort(k); srvHead(k); headPut(k); } }
  genStart(shSeed);
  // ((11-28) nothing the spark engine had yet to do in the world before is due here)
  rsWorldNew();
  genPhase = 0;
  // ((v3.4) every server has the land of this version, whatever it was made with (the user: the old lands
  // are not kept); genOld: one made before, said once on arriving)
  bossDead = shBoss; genVer = GENV; genOld = old; genOrigin();
  storesInit(); invInit();
  // ((11-26) the map the server was made from, if it has one (mapdata.js), then what was changed since)
  srvHead(k);
  let hasBase = baseLoad();
  // ((11-28) and its machines as they last stood still (mapdata.js stHead): after the part of the record they were
  // kept after, before what was changed since - a block put or broken later is not undone by them)
  let n = editLen(k), i = 1, hasSt = stHead(), cut = 0;
  cut = n;
  if (hasSt == 1) { if (stL < n) { cut = stL; } }
  while (i + 4 <= cut) { edPushD(editItem(k, i), editItem(k, i + 1), editItem(k, i + 2), editItem(k, i + 3), editItem(k, i + 4)); i = i + 5; }
  if (hasSt == 1) { stApply(0); }
  while (i + 4 <= n) { edPushD(editItem(k, i), editItem(k, i + 1), editItem(k, i + 2), editItem(k, i + 3), editItem(k, i + 4)); i = i + 5; }
  // (and what the map came with: the chunks to keep, the comparators, where one begins)
  mpSpOn = 0;
  if (hasBase == 1) { mapMore(0); }
  if (hasSt == 1) { stCmp(); }
  stDirty = 0; stQ = 0; stBusy = 0;
  // ((v3.1) what the host writes in the next seconds (blocks changed just before I came, heard by nobody
  // here yet) is read too)
  netTailFrom = n + 1; netTailT = 3; netTailLen = n;
  // chests and signs kept by the server
  i = 1;
  while (i <= MCK.length) { netChestLoad(MCK[i], MCD[i]); i = i + 1; }
  i = 1;
  while (i <= MSK.length) { splitBy(MSK[i], ','); SGX.push(SPL[1] * 1); SGY.push(SPL[2] * 1); SGZ.push(SPL[3] * 1); SGD.push(SPL[4] * 1); SGT.push(netDec(MST[i])); i = i + 1; }
  // my things, kept by nickname
  let u = 0;
  i = 1;
  while (i <= MUN.length) { if (MUN[i] == netNick) { u = i; } i = i + 1; }
  let tx0 = 0, tz0 = 0, td0 = 0;
  if (u > 0) { netUserLoad(MUD[u]); td0 = dim; tx0 = px; tz0 = pz; }
  else { startKit(); spawnSet = 0; td0 = 0; tx0 = gsX + 0.5; tz0 = gsZ + 0.5; netFresh = 1; if (mpSpOn == 1) { tx0 = mpSpX; tz0 = mpSpZ; } }
  netWrite();
  startTravel(td0, tx0, tz0, 7);
}
let netFresh = 0, netArrX = 0, netArrY = 0, netArrZ = 0;
// arrived (dims.js arrive, kind 7)
function netArrive() {
  if (netFresh == 1) {
    netFresh = 0; findSpawn();
    // ((11-26) a server made from a map that says where one begins)
    if (mpSpOn == 1) { spawnX = mpSpX; spawnY = mpSpY; spawnZ = mpSpZ; }
    px = spawnX; py = spawnY; pz = spawnZ; respawn0();
    if (mpSpOn == 1) { if (mpYaw >= 0) { yaw = mpYaw; pitch = 0; } }
  }
  else { px = netArrX; py = netArrY; pz = netArrZ; let k = 0; solidBox(px - 0.3, px + 0.3, py, py + 1.8, pz - 0.3, pz + 0.3); while (solidHit == 1 && k < WY) { py = py + 1; k = k + 1; solidBox(px - 0.3, px + 0.3, py, py + 1.8, pz - 0.3, pz + 0.3); } }
  mpSpOn = 0;
  netSt = 2; dead = 0; uiMode = 0; helpT = 0;
  netWrite();
  chatAdd(`${netNick} 님이 ${shName}에 들어왔습니다`);
  if (genOld == 1) { genOld = 0; chatAdd('이 서버는 v3.5 전에 만든 것입니다 - 세계가 256칸 높이가 되어 지은 것을 땅과 함께 33칸 위로 옮겼습니다'); }
  evAdd('c', `${netNick} 님이 들어왔습니다`);
  plugRun('join', ' ', netNick);
}
function netLeave() {
  if (netSrv > 0) {
    if (netSt == 2) {
      // ((v3.5) the server's own header first: the sh* globals are whatever server was looked at last, and the
      // host's last write puts them into this server's settings - with another's they made it that server)
      // ((11-26) of a server that is gone nothing is written: its host leaving wrote a header with no name into
      // the place just cleared)
      let alive = srvHas(netSrv);
      if (alive == 1) {
        // ((v3.4) my kept mobs as they are now, into the server's record)
        skLeave();
        // (the host keeps its own things and what is not written yet before it goes)
        // ((11-28) and the machines, if they stand still: one left at work is kept as it last stood)
        if (netHost == 1) { if (stDirty == 1) { if (scN == 0 && BEX.length == 0 && MVX.length == 0) { stKeep(); } } }
        if (netHost == 1) { hostKeepUser(netNick, netUserPack()); if (editDirty == 1) { editsWrite(); } metaWrite(netSrv); }
        else { evUser(`${netSrv}^${netUserPack()}`); }
      }
      // ((v3.0, 11-18) my mobs to the others near them; the others' go from here)
      netMobsLeave();
      netWrite();
      // ((v3.3, 11-20) the copy on this computer after the host's last writes (it was taken before them))
      svBackLeave();
    }
    netMobsClear(); NPLN = 0; nmDim = 0 - 1;
    netSrv = 0; netSt = 0; netHost = 0;
    netWrite();
    netRemoveEnts();
  }
}
// thrown out (kicked, banned, the server gone)
function netDisconnect(why) {
  netLeave();
  gState = 0; uiMode = 0; txClear(); mouseFree();
  menuMsg('서버와 연결이 끊겼습니다', why); menuKeep = 1;
}

// ---------------------------------------------------------------- (v3.1) the server's record caught up with
// netTailAsk(cells, secs): in `secs` s the last `cells` changes of the record are put here again (only
// cells that differ change); after joining, what was added since it was read. Not for the host (its own
// record), not when the record was made short meanwhile (its places moved).
let netTailT = 0, netTailFrom = 0, netTailLen = 0;
function netTailAsk(cells, secs) {
  if (netHost == 0) { if (netTailT <= 0) {
    let n = editLen(netSrv);
    netTailFrom = Math.max(0, idiv(n, 5) - cells) * 5 + 1; netTailLen = 0; netTailT = secs;
  } }
}
function netTailStep(dt) {
  if (netTailT > 0) {
    netTailT = netTailT - dt;
    if (netTailT <= 0) {
      netTailT = 0;
      let n = editLen(netSrv), i = netTailFrom;
      if (netHost == 0 && n >= netTailLen) {
        netApplying = 1;
        while (i + 4 <= n) { netEditApply(editItem(netSrv, i) * 1, editItem(netSrv, i + 1) * 1, editItem(netSrv, i + 2) * 1, editItem(netSrv, i + 3) * 1, editItem(netSrv, i + 4) * 1); i = i + 5; }
        netApplying = 0;
      }
    }
  }
}

// ---------------------------------------------------------------- my things (by nickname): packed for the host to keep
// (v3.0, 11-18) kept: by the host itself (in the record, written within a second), by the others as a 'u'
// event the host keeps; only when they changed, unless `must`
let netUserLast = '', netUserCore = '', netUserT2 = 0;
function netUserSave(must) {
  let d = netUserPack();
  if (d != netUserLast) {
    // (the fields after x^y^z)
    let c = d, q = 0;
    while (q < 3) { c = substr(c, indexOf(c, '^') + 1, strlen(c)); q = q + 1; }
    // (the host's own go in the settings list, read again by everyone at each write: every 3 s at most)
    // ((v3.3, 11-20) 1 s: a host's tab closed 3 s after a thing was got came back without it)
    if (must == 1 || (c != netUserCore && (netHost == 0 || netUserT > 1)) || netUserT > 10) {
      netUserLast = d; netUserCore = c; netUserT = 0;
      if (netHost == 1) { hostKeepUser(netNick, d); } else { evUser(`${netSrv}^${d}`); }
    }
  }
}
// a 'u' event: only the last one counts, so an older one still in my line goes (the line stays short)
function evUser(f) {
  let i = 1;
  while (i <= EVT.length) { if (charAt(EVT[i], 1) == 'u') { EVI.removeAt(i); EVT.removeAt(i); EVC.removeAt(i); } else { i = i + 1; } }
  evAdd('u', f);
}
function netUserPack() {
  let s = `${Math.round(px * 10) / 10}^${Math.round(py * 10) / 10}^${Math.round(pz * 10) / 10}^${dim}^${Math.round(hp)}^${Math.round(food)}^${xpLevel}^${xpPts}^${gameMode}^${spawnX}^${spawnY}^${spawnZ}^${spawnSet}^`;
  let i = 1, n = 0;
  gS2 = '-';
  while (i <= 41) { if (INVI[i] > 0) { n = n + 1; if (n == 1) { gS2 = `${i}.${INVI[i]}.${INVN[i]}.${INVD[i]}`; } else { gS2 = `${gS2},${i}.${INVI[i]}.${INVN[i]}.${INVD[i]}`; } } i = i + 1; }
  // (v2.3.1) the effects: kind.seconds.level
  gS = '-'; i = 1; n = 0;
  while (i <= EFT.length) { if (EFT[i] > 0) { n = n + 1; let e = `${i}.${Math.ceil(EFT[i])}.${EFL[i]}`; if (n == 1) { gS = e; } else { gS = `${gS},${e}`; } } i = i + 1; }
  // ((v3.0, 11-18) and the world one comes back to (an anchor in the deep): it was not kept)
  // ((v3.3, 11-20) and a 1: the mode in it was held by right (netUserLoad))
  return `${s}${gS2}^${gS}^${spawnDim}^1`;
}
function netUserLoad(d) {
  splitBy(d, '^');
  if (SPL.length >= 14) {
    netArrX = SPL[1] * 1; netArrY = SPL[2] * 1; netArrZ = SPL[3] * 1; dim = SPL[4] * 1; px = netArrX; pz = netArrZ;
    hp = SPL[5] * 1; food = SPL[6] * 1; xpLevel = SPL[7] * 1; xpPts = SPL[8] * 1; gameMode = SPL[9] * 1;
    // ((v3.3, 11-20) a mode kept before 11-20 may be one taken with the game menu's button (anyone could): whoever
    // may not use /gamemode starts from the server's mode again; kept since, it was given by one who may)
    if (SPL.length < 17) { if (permOk(netNick, 'gamemode') == 0) { gameMode = shMode; } }
    spawnX = SPL[10] * 1; spawnY = SPL[11] * 1; spawnZ = SPL[12] * 1; spawnSet = SPL[13] * 1;
    let inv = SPL[14], efs = '-';
    if (SPL.length >= 15) { efs = SPL[15]; }
    spawnDim = 0;
    if (SPL.length >= 16) { spawnDim = SPL[16] * 1; }
    // ((v3.0, 11-18) kept while dead (the tab closed on the death screen): back alive where one comes back
    // to - with hp 0 one came in dead, with no screen to come back from)
    if (hp <= 0) {
      if (spawnSet > 0) { dim = spawnDim; netArrX = spawnX; netArrY = spawnY; netArrZ = spawnZ; px = spawnX; pz = spawnZ; hp = 20; food = 20; }
      else { dim = 0; px = 8.5; pz = 8.5; netFresh = 1; }
    }
    if (inv != '-') {
      splitBy(inv, ',');
      SPL2 = [];
      let i = 1;
      while (i <= SPL.length) { SPL2.push(SPL[i]); i = i + 1; }
      i = 1;
      while (i <= SPL2.length) { splitBy(SPL2[i], '.'); if (SPL.length >= 4) { let s = SPL[1] * 1; INVI[s] = SPL[2] * 1; INVN[s] = SPL[3] * 1; INVD[s] = SPL[4] * 1; } i = i + 1; }
    }
    if (efs != '-') {
      splitBy(efs, ',');
      SPL2 = [];
      let i = 1;
      while (i <= SPL.length) { SPL2.push(SPL[i]); i = i + 1; }
      i = 1;
      while (i <= SPL2.length) { splitBy(SPL2[i], '.'); if (SPL.length >= 3) { let k = SPL[1] * 1; if (k >= 1 && k <= EFT.length) { EFT[k] = SPL[2] * 1; EFL[k] = SPL[3] * 1; } } i = i + 1; }
    }
  }
}

// ---------------------------------------------------------------- in a server, each frame
let netTabOn = 0, nmDim = 0 - 1;
function netInServer(dt) {
  let h = srvHost(netSrv), was = netHost;
  netHost = 0;
  if (h == netMy) { netHost = 1; }
  if (netSt == 2) { if (h == 0) { netHost = 1; } }
  if (netHost == 1) { if (was == 0) { netEditsLoad(); metaRead(netSrv); srvHead(netSrv); editDirty = 0; metaDirty = 0; if (netSt == 2) { rgReplay(); stAdopt(); } } }
  // the settings changed (the host wrote them): read again; banned now: out
  if (srvHas(netSrv) == 0) { if (netSt == 2) { netDisconnect('서버가 삭제되었습니다'); } }
  else {
    // ((v3.1) or its stamp: written by another; a host that reads again keeps its own things for the next write)
    if (shRev != metaRev || shStamp != metaStamp) { let op0 = permOk(netNick, 'gamemode'); metaRead(netSrv); srvHead(netSrv); if (op0 == 1) { netOpLost(); } if (netHost == 1) { netUserLast = ''; } let bb = banMine(); if (bb > 0) { netDisconnect(banText(bb)); } }
  }
  if (netSt == 2) {
    // my things every 10 s when they changed ((v3.0, 11-18) was every 30 s, and the host's never: its own
    // 'u' never reached its own record, so a host whose tab closed came back with nothing, where it began)
    // (what one has: within a second of a change; only where one is: every 10 s)
    netUserT = netUserT + dt; netUserT2 = netUserT2 + dt;
    if (netUserT2 > 1) { netUserT2 = 0; netUserSave(0); }
    // the day follows the host's
    if (skyHoldT > 0) { skyHoldT = skyHoldT - dt; if (h > 0) { if (idiv(NFLG[h], 16) == skyHoldW && Math.abs(NTD[h] - skyHoldD) < 0.02) { skyHoldT = 0; } } }
    if (h > 0) { if (h != netMy) { if (skyHoldT <= 0) { if (Math.abs(NTD[h] - tday) > 0.01) { tday = NTD[h]; } if (idiv(NFLG[h], 16) != wthr) { wthr = idiv(NFLG[h], 16); } } } }
    netEnts(dt);
    // ((v3.0, 11-18) the mobs: one owner each, seen by all (netmob.js))
    if (dim != nmDim) { nmDim = dim; netMobsClear(); }
    netMobsStep(dt);
    skStep(dt);
    pnT = pnT + dt;
    if (pnT >= 2) { pnT = 0; pnFlush(); }
    netChestWatch();
    if (netHost == 1) { hostStep(dt); }
  }
  netTailStep(dt);
  // ((v2.7.2) banned from every server while on one: out, within a second)
  gbT = gbT + dt;
  if (gbT >= 1) { gbT = 0; let g = gbanMine(); if (g > 0) { if (netSt >= 1) { netDisconnect(gbanText(g)); } } }
}

// ((v3.4, 11-22) I could use /gamemode and now may not (/deop, a right taken back): my game mode is the server's
// again - one taken out of the ops stayed in creative, and flew on)
function netOpLost() {
  if (netSt == 2) { if (permOk(netNick, 'gamemode') == 0) {
    if (gameMode != shMode) { setMode(shMode); netUserT = 99; }
    msgShow('관리자에서 빠졌습니다. 게임 모드가 서버의 모드로 돌아갑니다', 4);
  } }
}
// ---------------------------------------------------------------- events heard
function netEvent(k, t, f) {
  netApplying = 1;
  if (t == 'b') { splitBy(f, '^'); if (SPL.length >= 5) { netEditApply(SPL[1] * 1, SPL[2] * 1, SPL[3] * 1, SPL[4] * 1, SPL[5] * 1); } }
  if (t == 'c') { chatAdd(netDec(f)); }
  if (t == 'w') { splitBy(f, '^'); if (SPL.length >= 2) { if (SPL[1] == netNick) { chatAdd(`${NNICK[k]} 님의 귓속말: ${netDec(SPL[2])}`); } } }
  // ((v3.0, 11-18) from whoever a plugin's event happened to (join, chat, break...), not only the host: then
  // only a command an 'all' plugin that is on could give)
  if (t == 'r') { splitBy(f, '^'); if (SPL.length >= 2) { if (SPL[1] == '*' || SPL[1] == netNick) { let cmd = netDec(SPL[2]); if (k == srvHost(netSrv) || plugAllHas(cmd) == 1) { netQuiet = 1; netRunAs(cmd); netQuiet = 0; } } } }
  if (t == 't') { titleS = netDec(f); titleT = 4; }
  // ((v2.6.1) /time or /weather by someone: here too (the host's is followed after it))
  if (t == 'y') { splitBy(f, '^'); if (SPL.length >= 3) { tday = SPL[1] * 1; wthr = SPL[2] * 1; wthrT = SPL[3] * 1; } }
  // (v2.3) a command for me from someone who may give it (cmdaim.js)
  // ((v3.0, 11-18) every command in it (/execute ... run ...) one the sender may give, and none of the server's
  // own: /execute as <an op> run op me ran /op as the op)
  if (t == 'a') { splitBy(f, '^'); if (SPL.length >= 2) { if (SPL[1] == netNick) { let cmd = netDec(SPL[2]); if (aCmdOk(NNICK[k], cmd) == 1) { netRunAs(cmd); } } } }
  if (t == 'k') { splitBy(f, '^'); if (SPL.length >= 2 && permOk(NNICK[k], 'kick') == 1) { if (SPL[1] == netNick && netNick != SUPER) {
    // ((v3.4, 11-22) put out by a ban (/ban sends this before the settings come): kept on my computer, as
    // not yet seen in the server's list (svback.js))
    let kwy = netDec(SPL[2]);
    if (indexOf(kwy, '이 서버에서 차단') > 0) { if (strlen(`${shId}`) > 0) { bmMark(`S^${shId}^${netNick}^`, `0^${dayNow()}`); } }
    netDisconnect(kwy);
  } } }
  if (t == 'h') { splitBy(f, '^'); if (SPL.length >= 4) { if (SPL[1] == netNick) { if (netSt == 2) { if (mod(gameMode, 2) == 0) { hurt(SPL[2] * 1, `${NNICK[k]} 님에게 당했습니다`); pvx = pvx + SPL[3] * 1; pvz = pvz + SPL[4] * 1; pvy = 4; } } } } }
  // (v2.4.4) a button pressed, TNT lit, a blast (an anchor, a bed, a creeper), a /fill or /clone: the same on every screen
  if (t == 'p') { splitBy(f, '^'); if (SPL.length >= 4) { if (SPL[4] * 1 == dim) { let px0 = SPL[1] * 1, py0 = SPL[2] * 1, pz0 = SPL[3] * 1; if (cOK(px0, pz0) == 1) { if (BRS[blockAt(px0, py0, pz0) + 1] == RS_BUTTON) { if (pressLevel(px0, py0, pz0) == 0) { btnDown(px0, py0, pz0); } } } } } }
  if (t == 'n') { splitBy(f, '^'); if (SPL.length >= 4) { if (SPL[4] * 1 == dim) { tntLight(SPL[1] * 1, SPL[2] * 1, SPL[3] * 1, 0, 4); } } }
  if (t == 'e') { splitBy(f, '^'); if (SPL.length >= 5) { if (SPL[5] * 1 == dim) { exDrops = 0; explode(SPL[1] * 1, SPL[2] * 1, SPL[3] * 1, SPL[4] * 1, 1); exDrops = 1; } } }
  if (t == 'F') { splitBy(f, '^'); if (SPL.length >= 10) { if (SPL[10] * 1 == dim) { netQuiet = 1; fillBox(SPL[1] * 1, SPL[2] * 1, SPL[3] * 1, SPL[4] * 1, SPL[5] * 1, SPL[6] * 1, SPL[7] * 1, SPL[8], SPL[9] * 1, 0); netQuiet = 0; } } }
  if (t == 'K') { splitBy(f, '^'); if (SPL.length >= 12) { if (SPL[12] * 1 == dim) { netQuiet = 1; cloneBox(SPL[1] * 1, SPL[2] * 1, SPL[3] * 1, SPL[4] * 1, SPL[5] * 1, SPL[6] * 1, SPL[7] * 1, SPL[8] * 1, SPL[9] * 1, SPL[10], SPL[11]); netQuiet = 0; } } }
  // ((v3.0, 11-18) with its world (8th): a chest in another world was put in this one)
  if (t == 'x') { splitBy(f, '^'); if (SPL.length >= 7) { let cd = dim; if (SPL.length >= 8) { cd = SPL[8] * 1; } netChestSlot(SPL[1] * 1, SPL[2] * 1, SPL[3] * 1, SPL[4] * 1, SPL[5] * 1, SPL[6] * 1, SPL[7] * 1, cd); } }
  // ((v3.0, 11-18) the cells a /fill, /clone or blast left, from the one who made it: kept where this world is not made)
  if (t == 'R') { splitBy(f, '^'); if (SPL.length >= 8) { netRunsLog(SPL[1] * 1, SPL[2] * 1, SPL[3] * 1, SPL[4] * 1, SPL[5] * 1, SPL[6] * 1, SPL[7] * 1, SPL[8]); } }
  // ((v3.0, 11-18) the mobs (netmob.js): a blow on mine, my mob's... their mob's blow on me, my kill's drops, mobs given, asked for)
  if (t == 'g') { nmHitMine(k, f); }
  if (t == 'H') { nmHurtMe(f); }
  if (t == 'D') { nmLoot(f); }
  if (t == 'M') { nmTake(k, f); }
  if (t == 'm') { nmAsked(k, f); }
  // ((v3.1) things on the ground asked for and given, an arrow flown off)
  if (t == 'P') { nmItemAsked(k, f); }
  if (t == 'T') { nmItemGot(f); }
  if (t == 'S') { nmArrow(k, f); }
  // ((v3.4) a kept mob said, or its end (netkeep.js; the host hears them in hostEvent))
  if (t == 'J') { if (netHost == 0) { skHear(f); } }
  if (t == 'j') { if (netHost == 0) { skHearGone(f); } }
  if (t == 'B') { netPistonLog(f, 0); }
  if (t == 'W') { bossFall(); }
  if (t == 's') { splitBy(f, '^'); if (SPL.length >= 5) { netSignSet(SPL[1] * 1, SPL[2] * 1, SPL[3] * 1, SPL[4] * 1, netDec(SPL[5])); } }
  netApplying = 0;
}
function aCmdOk(who, cmd) {
  cmdSplit(substr(cmd, 2, strlen(cmd)));
  let r = 1, i = 1, at = 1;
  while (i <= CMW.length) {
    if (i == at) {
      let w = lower(bare(`${CMW[i]}`));
      if (charAt(w, 1) == '/') { w = substr(w, 2, strlen(w)); }
      w = cmdCanon(w);
      if (permOk(who, w) == 0) { r = 0; }
      if (w == 'op' || w == 'deop' || w == 'unop' || w == 'op해제' || w == '관리자해제' || w == 'ban' || w == 'pardon' || w == 'unban' || w == 'kick' || w == 'whitelist' || w == 'server' || w == 'plugin' || w == 'pl' || w == 'plugins' || w == 'perm' || w == 'permission' || w == 'perms' || w == 'lavalog' || w == 'tntlog' || w == 'say') { r = 0; }
    }
    if (lower(`${CMW[i]}`) == 'run') { at = i + 1; }
    i = i + 1;
  }
  return r;
}
// a block someone changed: in this world now, or in the log for another
function netEditApply(x, y, z, b, d) {
  // (v2.4.4: in a chunk not made here yet it went nowhere: now it waits in the log like another world's)
  if (d == dim && cOK(x, z) == 1) {
    let o = blockAt(x, y, z);
    if (o != b) {
      if (BUSE[o + 1] == U_CHEST || BUSE[o + 1] == U_FURNACE) { chestOrFurnaceGone(x, y, z, o); }
      logOn = 1; setBlock(x, y, z, b); logOn = 0;
      if (BUSE[b + 1] == U_CHEST) { chestAt(x, y, z); }
    }
  } else { edPushD(x, y, z, b, d); }
}
// a block change of mine goes out (the player's own doing only: redstone, water and the rest run on every screen)
function netEdit(x, y, z, b) {
  if (netSrv > 0) { if (netSt == 2) { if (netApplying == 0) { if (netUserAct == 1) {
    if (netQuiet == 0) { evAdd('b', `${x}^${y}^${z}^${b}^${dim}`); }
    if (netHost == 1) { hostKeepEdit(x, y, z, b, dim); }
  } } } }
}
// (v3.2) The blocks a piston moved were in nobody's record: the circuits run on every screen, so they
// were told to no one, and a server played again (or a player coming later) had the lever down and the
// blocks where they were before. Now every screen that runs a piston notes the cells it wrote (power.js
// psNote: the last block of each cell), and every 2 s the host keeps them, the others tell them to the
// host in one event ('B': world^x,y,z,block;... 16 cells at most). Nobody puts them in their world from
// that event (each screen moved them itself) - only where the chunk or the world is not made here.
let PNX = [], PNY = [], PNZ = [], PNB = [], pnT = 0, pnDim = 0;
function psNote(x, y, z, b) {
  if (netSrv > 0) { if (netSt == 2) {
    if (pnDim != dim) { pnFlush(); pnDim = dim; }
    let i = 1, f = 0;
    while (i <= PNX.length) { if (PNX[i] == x && PNY[i] == y && PNZ[i] == z) { f = i; } i = i + 1; }
    if (f > 0) { PNB[f] = b; } else { if (PNX.length < 96) { PNX.push(x); PNY.push(y); PNZ.push(z); PNB.push(b); } }
  } }
}
function pnFlush() {
  if (PNX.length > 0) {
    if (netHost == 1) {
      // ((11-28) the host's own are in the machines' state now (stKeep), with all else the machine is: written into
      // the record as they moved they were all that was kept of a machine at work, and it came back with its pistons
      // halfway and the rest as built. Only a log too long for the state (save.js ecOn 0) has them as before.)
      let i = 1;
      if (ecOn == 0) { while (i <= PNX.length) { hostKeepEdit(PNX[i], PNY[i], PNZ[i], PNB[i], pnDim); i = i + 1; } }
      PNX = []; PNY = []; PNZ = []; PNB = [];
    } else {
      gS2 = `${pnDim}^`;
      let n = 0;
      while (PNX.length > 0 && n < 16) {
        if (n > 0) { gS2 = `${gS2};`; }
        gS2 = `${gS2}${PNX[1]},${PNY[1]},${PNZ[1]},${PNB[1]}`;
        PNX.removeAt(1); PNY.removeAt(1); PNZ.removeAt(1); PNB.removeAt(1);
        n = n + 1;
      }
      evAdd('B', gS2);
    }
  }
}
// (heard: keep 1 the host's record, 0 the log of a place not made here)
function netPistonLog(f, keep) {
  splitBy(f, '^');
  if (SPL.length >= 2) {
    let d = SPL[1] * 1, i = 1;
    splitBy(SPL[2], ';');
    NMR = [];
    while (i <= SPL.length) { NMR.push(SPL[i]); i = i + 1; }
    i = 1;
    while (i <= NMR.length) {
      splitBy(NMR[i], ',');
      if (SPL.length >= 4) {
        let x = SPL[1] * 1, y = SPL[2] * 1, z = SPL[3] * 1, b = SPL[4] * 1;
        // ((11-28) the host: only where its own screen does not run that machine)
        if (keep == 1) { if (d != dim || cOK(x, z) == 0 || ecOn == 0) { hostKeepEdit(x, y, z, b, d); } }
        else { if (d != dim || cOK(x, z) == 0) { edPushD(x, y, z, b, d); } }
      }
      i = i + 1;
    }
  }
}
// a command a plugin (or the host) runs here, with every right
function netRunAs(cmd) {
  netApplying = 0;
  let a0 = netUserAct;
  netUserAct = 1; cmdFromBlock = 2; cmdX = px; cmdY = py; cmdZ = pz; cmdYaw = yaw; cmdPitch = pitch;
  runCommand(cmd);
  cmdFromBlock = 0; netUserAct = a0;
}

// ---------------------------------------------------------------- the host's work
function hostEvent(k, t, f) {
  if (t == 'b') { splitBy(f, '^'); if (SPL.length >= 5) { hostKeepEdit(SPL[1] * 1, SPL[2] * 1, SPL[3] * 1, SPL[4] * 1, SPL[5] * 1); } }
  if (t == 'u') { let c = indexOf(f, '^'); if (c > 1) { if (substr(f, 1, c - 1) * 1 == netSrv) { hostKeepUser(NNICK[k], substr(f, c + 1, strlen(f))); } } }
  if (t == 'q') { hostWish(NNICK[k], f); }
  if (t == 'x') { hostKeepChest(f); }
  if (t == 'B') { netPistonLog(f, 1); }
  if (t == 'W') { shBoss = 1; metaWrite(netSrv); }
  if (t == 'J') { skHear(f); }
  if (t == 'j') { skHearGone(f); }
  if (t == 'F') { splitBy(f, '^'); if (SPL.length >= 10) { hostKeepBox(SPL[1] * 1, SPL[2] * 1, SPL[3] * 1, SPL[4] * 1, SPL[5] * 1, SPL[6] * 1, SPL[10] * 1); } }
  if (t == 'K') { splitBy(f, '^'); if (SPL.length >= 12) {
    let w0 = Math.abs(SPL[4] * 1 - SPL[1] * 1), h0 = Math.abs(SPL[5] * 1 - SPL[2] * 1), d0 = Math.abs(SPL[6] * 1 - SPL[3] * 1), gx = SPL[7] * 1, gy = SPL[8] * 1, gz = SPL[9] * 1, gd = SPL[12] * 1;
    hostKeepBox(gx, gy, gz, gx + w0, gy + h0, gz + d0, gd);
    if (SPL[11] == 'move') { hostKeepBox(SPL[1] * 1, SPL[2] * 1, SPL[3] * 1, SPL[4] * 1, SPL[5] * 1, SPL[6] * 1, gd); }
  } }
  if (t == 'R') { splitBy(f, '^'); if (SPL.length >= 8) { hostKeepRuns(SPL[1] * 1, SPL[2] * 1, SPL[3] * 1, SPL[4] * 1, SPL[5] * 1, SPL[6] * 1, SPL[7] * 1, SPL[8]); } }
  if (t == 's') { splitBy(f, '^'); if (SPL.length >= 5) { hostKeepSign(`${SPL[1]},${SPL[2]},${SPL[3]},${SPL[4]}`, SPL[5]); } }
}
// ((v3.0, 11-18) a box's cells as runs (wedit.js weRunsOf: -1 a cell not known), from the one who changed
// them: the host had kept only the cells of the chunks made on its own screen, in its own world - a /fill,
// //paste or blast far from it was lost when the server was played again)
function hostKeepRuns(d, x0, y0, z0, x1, y1, z1, runs) {
  weX0 = x0; weY0 = y0; weZ0 = z0; weX1 = x1; weY1 = y1; weZ1 = z1; weFromRuns(runs);
  let x = x0, i = 1;
  while (x <= x1) { let z = z0; while (z <= z1) { let y = y0; while (y <= y1) { if (i <= WEN.length) { if (WEN[i] >= 0) { hostKeepEdit(x, y, z, WEN[i], d); } } i = i + 1; y = y + 1; } z = z + 1; } x = x + 1; }
}
// (the others: the cells of a world or chunk not made here go in the log, they come when it is made)
function netRunsLog(d, x0, y0, z0, x1, y1, z1, runs) {
  weX0 = x0; weY0 = y0; weZ0 = z0; weX1 = x1; weY1 = y1; weZ1 = z1; weFromRuns(runs);
  let x = x0, i = 1;
  while (x <= x1) { let z = z0; while (z <= z1) { let y = y0; while (y <= y1) { if (i <= WEN.length) { if (WEN[i] >= 0) { if (d != dim || cOK(x, z) == 0) { edPushD(x, y, z, WEN[i], d); } } } i = i + 1; y = y + 1; } z = z + 1; } x = x + 1; }
}
// the one who did it (not the host): the box as it is here now, to the host (a box too varied to carry: as before)
function netBoxSay(x0, y0, z0, x1, y1, z1) {
  if (netSrv > 0) { if (netSt == 2) { if (netHost == 0) { if (netQuiet == 0) {
    weX0 = x0; weY0 = y0; weZ0 = z0; weX1 = x1; weY1 = y1; weZ1 = z1;
    if (weCells() <= 65536) { weFill(0); let r = weRunsOf(1); if (strlen(r) <= 4000) { evAdd('R', `${dim}^${x0}^${y0}^${z0}^${x1}^${y1}^${z1}^${r}`); } }
  } } } }
}
// (v2.4.4) every cell of a box as it is here now (after a /fill or /clone ran here)
function hostKeepBox(x0, y0, z0, x1, y1, z1, d) {
  if (d == dim) {
    let ax = Math.min(x0, x1), bx = Math.max(x0, x1), ay = Math.max(0, Math.min(y0, y1)), by = Math.min(WY - 1, Math.max(y0, y1)), az = Math.min(z0, z1), bz = Math.max(z0, z1), x = ax;
    while (x <= bx) { let z = az; while (z <= bz) { if (cOK(x, z) == 1) { let y = ay; while (y <= by) { hostKeepEdit(x, y, z, blockAt(x, y, z), d); y = y + 1; } } z = z + 1; } x = x + 1; }
  }
}
// (v2.4.4) a world's doing that leaves something (a dispenser's item, a part that fell off, a blast's
// blocks): in a single game by the rules, on a server only on the host's screen (it ran on every
// screen: one item each)
function worldDrops() {
  let r = 0;
  if (netSrv == 0 || netSt != 2) { if (mod(gameMode, 2) == 0) { r = 1; } } else { if (netHost == 1) { r = 1; } }
  return r;
}
// (v2.4.4) one of mine to everyone (a button, a blast, ...)
function netSay(t, f) { if (netSrv > 0) { if (netSt == 2) { if (netApplying == 0) { if (netQuiet == 0) { evAdd(t, f); } } } } }
function hostKeepEdit(x, y, z, b, d) {
  if (NEW.length == 0) { netEditsLoad(); }
  NEW.push(x); NEW.push(y); NEW.push(z); NEW.push(b); NEW.push(d);
  editDirty = 1;
}
function netEditsLoad() {
  NEW = [];
  let n = editLen(netSrv), i = 1;
  while (i <= n) { NEW.push(editItem(netSrv, i)); i = i + 1; }
  ewLen = NEW.length; ewTail = editsTail();
}
// ((v3.0) the host holds the server's record (NEW) and writes it whole. A host whose tab was in
// the background stood still - its line went stale, another became host and wrote what was done -
// and coming back it was still host in its own eyes and wrote its old record over that, the other
// host's blocks gone. So the shared record is checked against what I last read or wrote (length
// and last entry) before each write: written by another, it is read again and only what I added
// since goes on it.)
let ewLen = 0, ewTail = '', EWK = [];
function editsTail() {
  let n = NEW.length, r = `${n}`;
  if (n >= 5) { r = `${n}:${NEW[n - 4]},${NEW[n - 3]},${NEW[n - 2]},${NEW[n - 1]},${NEW[n]}`; }
  return r;
}
function editsTailShared() {
  let n = editLen(netSrv), r = `${n}`;
  if (n >= 5) { r = `${n}:${editItem(netSrv, n - 4)},${editItem(netSrv, n - 3)},${editItem(netSrv, n - 2)},${editItem(netSrv, n - 1)},${editItem(netSrv, n)}`; }
  return r;
}
function editsWrite() {
  if (editsTailShared() != ewTail) {
    EWK = [];
    let q = ewLen + 1;
    while (q <= NEW.length) { EWK.push(NEW[q]); q = q + 1; }
    netEditsLoad();
    q = 1;
    while (q <= EWK.length) { NEW.push(EWK[q]); q = q + 1; }
    EWK = [];
  }
  // made short when long: the last of each cell (and written whole); else ((v3.0, 11-18)) the shared record is
  // NEW up to ewLen (just checked): only what came after it is pushed on
  // ((11-28) the record's places moved: the machines' state says anew which part of it came before - stKeep, at once)
  if (NEW.length > 30000) { hostEditsCompact(); editsPut(netSrv); stDirty = 1; stQ = 99; }
  else { editsAdd(netSrv, ewLen + 1); }
  editDirty = 0;
  ewLen = NEW.length; ewTail = editsTail();
}
function hostKeepUser(nick, d) {
  let i = 1, f = 0;
  while (i <= MUN.length) { if (MUN[i] == nick) { f = i; } i = i + 1; }
  if (f == 0) { MUN.push(nick); MUD.push(d); } else { MUD[f] = d; }
  metaDirty = 1;
}
// ((v2.7.2) who poured lava: one line a nickname, its count, the day and the place of the last)
// ((v3.4, 11-22) and who put TNT, a block or a cart of it: kd 1 - a line of its own for each nickname)
function hostKeepLava(nick, p, kd) {
  let i = 1, f = 0;
  while (i <= MLN.length) { if (MLN[i] == nick) { if (MLK[i] == kd) { f = i; } } i = i + 1; }
  if (f == 0) { if (MLN.length < 300) { MLN.push(nick); MLC.push(1); MLD.push(dayNow()); MLP.push(p); MLK.push(kd); } }
  else { MLC[f] = MLC[f] + 1; MLD[f] = dayNow(); MLP[f] = p; }
  metaDirty = 1;
}
// lava poured by me on a server: told to the host
function lavaNote(x, y, z) { if (netSrv > 0) { if (netSt == 2) { if (netApplying == 0) { netWish(`lava^${x}^${y}^${z}^${dim}`); } } } }
// ((v3.4, 11-22) TNT put by me on a server, a block or a cart of it: told to the host the same way)
function tntNote(x, y, z) { if (netSrv > 0) { if (netSt == 2) { if (netApplying == 0) { netWish(`tnt^${x}^${y}^${z}^${dim}`); } } } }
function hostKeepSign(key, t) {
  let i = 1, f = 0;
  while (i <= MSK.length) { if (MSK[i] == key) { f = i; } i = i + 1; }
  if (f == 0) { MSK.push(key); MST.push(t); } else { MST[f] = t; }
  metaDirty = 1;
}
function hostStep(dt) {
  netHostT = netHostT + dt; metaT = metaT + dt; editT = editT + dt;
  // (v2.4.1) the day it was last played, for the clearing of servers nobody plays (svback.js)
  // ((v3.0, 11-18) written at once: the sh* globals are read again from the list every frame (netInServer
  // srvHas), so a day set here and written a frame later was the old day again - it showed once the host
  // wrote its own things often and the settings' timer was seldom past due at that moment)
  if (netHostT > 5) { netHostT = 0; let td = dayNow(); if (shDay != td) { shDay = td; metaWrite(netSrv); }
    // ((v3.4) a server made before: its land is this version's now, and its settings say so)
    if (shGen < GENV) { shGen = GENV; metaWrite(netSrv); } }
  // the block changes and the settings written at most once a second / two
  // ((v3.0, 11-18) half a second / one: a tab closed right after a block lost it; the first change after a
  // quiet spell goes at once)
  if (editDirty == 1) { if (editT > 0.5) {
    editsWrite(); editT = 0;
  } }
  // ((11-28) the machines' state: once they have stood still a second and a half (and four seconds after the last
  // time: it goes whole to everyone in the room). Machines that never stand still - a clock, a farm - every twenty
  // seconds, while little is due: a machine with much to do yet (a calculator multiplying, or left behind in a
  // chunk let go) is not written in the middle - kept so and its ticks lost, it would never finish.)
  stSince = stSince + dt;
  if (stDirty == 1) {
    stBusy = stBusy + dt;
    if (scN == 0 && BEX.length == 0 && MVX.length == 0) { stQ = stQ + dt; } else { if (stQ < 90) { stQ = 0; } }
    if (stQ > 90) { stKeep(); }
    else { if (stSince > 4) { if (stQ > 1.5 || (stBusy > 20 && scN + MVX.length <= 12)) { stKeep(); } } }
  }
  // ((v3.4, 11-22) the kept mobs that only moved: into the settings every 15 s at most (netkeep.js skPut))
  skDT = skDT + dt;
  if (skDirty == 1) { if (skDT > 15) { skDirty = 0; skDT = 0; metaDirty = 1; } }
  if (metaDirty == 1) { if (metaT > 1) { metaWrite(netSrv); } }
  // timers of the plugins
  plugT = plugT + dt;
  if (plugT >= 1) { plugT = plugT - 1; plugTimers(); }
}
let plugSec = 0;
function plugTimers() {
  plugSec = plugSec + 1;
  let i = 1;
  while (i <= PLE.length) {
    if (PLO[i] == 1) { if (PLE[i] == 'timer') { let n = Math.max(1, PLC[i] * 1); if (mod(plugSec, n) == 0) { plugDo(i, netNick, ' '); } } }
    i = i + 1;
  }
}
// the server's block changes made short: the newest of each cell (and world) stays, in order
function hostEditsCompact() {
  if (EHK.length == 0) { let i = 0; while (i < EHN) { EHK.push(0); EHG.push(0); EHV.push(0); i = i + 1; } }
  ehGen = ehGen + 1;
  let n = NEW.length, q = 1;
  while (q + 4 <= n) {
    let key = hsKey(NEW[q], NEW[q + 1], NEW[q + 2]) + NEW[q + 4] * 4000000000000, h = mod(key, EHN) + 1, go = 1, t = 0;
    while (go == 1 && t < EHN) {
      if (EHG[h] != ehGen) { EHG[h] = ehGen; EHK[h] = key; EHV[h] = q; go = 0; }
      else { if (EHK[h] == key) { EHV[h] = q; go = 0; } else { h = h + 1; if (h > EHN) { h = 1; } t = t + 1; } }
    }
    q = q + 5;
  }
  NMW = [];
  q = 1;
  while (q + 4 <= n) {
    let key = hsKey(NEW[q], NEW[q + 1], NEW[q + 2]) + NEW[q + 4] * 4000000000000, h = mod(key, EHN) + 1, go = 1, t = 0, last = 0;
    while (go == 1 && t < EHN) {
      if (EHG[h] != ehGen) { go = 0; }
      else { if (EHK[h] == key) { last = EHV[h]; go = 0; } else { h = h + 1; if (h > EHN) { h = 1; } t = t + 1; } }
    }
    if (last == q) { NMW.push(NEW[q]); NMW.push(NEW[q + 1]); NMW.push(NEW[q + 2]); NMW.push(NEW[q + 3]); NMW.push(NEW[q + 4]); }
    q = q + 5;
  }
  NEW = [];
  q = 1;
  while (q <= NMW.length) { NEW.push(NMW[q]); q = q + 1; }
}
// ---------------------------------------------------------------- (v3.5, 11-28) the machines of a server, kept
// The host writes what the spark engine has changed on its screen (save.js EDO: the cells that are other than they
// were before it) and the comparators' outputs: few cells into the settings, more into a list of the pool
// (mapdata.js, where they are read). Whole each time - a machine is kept as it stood at one moment, never a part
// of it. Not of a log too long for the cells' table (ecOn 0): then an empty state, so that an old one is not read.
function stKeep() {
  if (editDirty == 1) { editsWrite(); }
  stDirty = 0; stQ = 0; stBusy = 0; stSince = 0;
  let n = EDX.length, f = 1, c = 0, m = 0, L = editLen(netSrv);
  SMP = []; gS = '';
  if (ecOn == 1 && EDO.length == n) {
    while (f <= n) {
      let o = EDO[f];
      if (o != 0 - 2) {
        let b = EDB[f];
        if (b != o) {
          let x = EDX[f] + 131072, z = EDZ[f] + 131072, y = EDY[f], d = EDD[f];
          if (x >= 0 && x < 262144 && z >= 0 && z < 262144 && y >= 0 && y < 256 && d >= 0 && d < 9 && b >= 0 && b < 4096) {
            b64three(x); b64three(z); b64two(y + d * 256); b64two(b);
            c = c + 1; m = m + 1;
            if (m >= BASEPC) { SMP.push(gS); gS = ''; m = 0; }
          }
        }
      }
      f = f + 1;
    }
    if (m > 0) { SMP.push(gS); }
  }
  gS = '';
  // (more than a server keeps: none of it)
  if (c > STMAX) { SMP = []; c = 0; }
  let ct = '-', i = 1;
  // (begun with its first entry: an empty text in a function's own variable reads as 0)
  if (ecOn == 1) { while (i <= CMX.length && i <= 400) { let e = `${CMX[i]},${CMY[i]},${CMZ[i]},${CMD[i]},${CML[i]};`; if (i == 1) { ct = e; } else { ct = `${ct}${e}`; } i = i + 1; } }
  let s = stOf(), had = MEV.length;
  if (c <= STSMALL) {
    MEV = [];
    if (c > 0 || ct != '-') { MEV.push(`E^h^${c}^${L}^${ct}`); i = 1; while (i <= SMP.length) { MEV.push(`E^p^${SMP[i]}`); i = i + 1; } }
    if (s > 0) { baseGone(s); }
    // (written now: the settings are read again from the list at any change of them, and MEV with them)
    if (MEV.length > 0 || had > 0) { metaWrite(netSrv); }
  } else {
    if (s == 0) { s = bpFree(1); srvHead(netSrv); }
    if (s > 0) {
      baseClear(s);
      basePush(s, `S^${shId}^${c}^${dayNow() * 86400 + dateHour() * 3600 + dateMin() * 60 + dateSec()}^${L}`);
      basePush(s, ct);
      i = 1; while (i <= SMP.length) { basePush(s, SMP[i]); i = i + 1; }
    }
    if (had > 0) { MEV = []; metaWrite(netSrv); }
  }
  SMP = [];
}
// I am the host now: what the host before me kept of the machines my screen has not made is mine to keep on -
// first as they were built, then as that state has them (what my own screen runs is as my screen has it)
function stAdopt() {
  let d0 = stDirty, f = 1, n = EDX.length;
  if (EDO.length == n) {
    while (f <= n) {
      if (EDO[f] >= 0) { if (EDD[f] != dim || cOK(EDX[f], EDZ[f]) == 0) { EDB[f] = EDO[f]; EDO[f] = 0 - 2; } }
      f = f + 1;
    }
  }
  if (stHead() == 1) { stApply(2); }
  stDirty = d0;
}
// a wish to change the server from player `who` (they must be an op)
function hostWish(who, f) {
  if (substr(f, 1, 5) == 'lava^') { splitBy(f, '^'); if (SPL.length >= 5) { hostKeepLava(who, `${SPL[2]},${SPL[3]},${SPL[4]},${SPL[5]}`, 0); } }
  if (substr(f, 1, 4) == 'tnt^') { splitBy(f, '^'); if (SPL.length >= 5) { hostKeepLava(who, `${SPL[2]},${SPL[3]},${SPL[4]},${SPL[5]}`, 1); } }
  splitBy(f, '^');
  // ((v3.0, 11-18) the right the wish needs (/perm can give them to others than ops; it was isOp alone, so
  // a right given by /perm was told yes and done by nobody); lava, TNT and world edit are the owner's
  let wc = 'server', w0 = SPL[1];
  if (w0 == 'op' || w0 == 'deop' || w0 == 'ban' || w0 == 'pardon') { wc = w0; }
  if (w0 == 'wladd' || w0 == 'wldel') { wc = 'whitelist'; }
  if (w0 == 'padd' || w0 == 'pdel' || w0 == 'pon' || w0 == 'poff') { wc = 'plugin'; }
  if (w0 == 'pset' || w0 == 'pallow' || w0 == 'pdeny' || w0 == 'preset') { wc = 'perm'; }
  let may = permOk(who, wc);
  if (w0 == 'set') { if (SPL.length >= 2) { if (SPL[2] == 'lava' || SPL[2] == 'tnt' || SPL[2] == 'we') { if (who != shOwner && who != SUPER) { may = 0; } } } }
  if (w0 == 'lava' || w0 == 'tnt') { may = 0; }
  // ((v3.5) the host's own right to /gamemode before the change: taken away by it, the host too goes back to the
  // server's mode - netOpLost was asked only where the settings came from another)
  let op0 = permOk(netNick, 'gamemode');
  if (may == 1) {
    splitBy(f, '^');
    let a = SPL[1], b = ' ';
    if (SPL.length >= 2) { b = SPL[2]; }
    if (a == 'op') { if (isOp(b) == 0) { MOP.push(b); } }
    if (a == 'deop') { let i = 1; while (i <= MOP.length) { if (MOP[i] == b) { MOP.removeAt(i); } else { i = i + 1; } } }
    if (a == 'ban') { if (isBanned(b) == 0) { MBAN.push(b); if (SPL.length >= 3) { MBANR.push(SPL[3]); } else { MBANR.push('관리자의 결정'); } } }
    if (a == 'pardon') { let i = 1; while (i <= MBAN.length) { if (MBAN[i] == b) { MBAN.removeAt(i); MBANR.removeAt(i); } else { i = i + 1; } } }
    if (a == 'wladd') { MWL.push(b); }
    if (a == 'wldel') { let i = 1; while (i <= MWL.length) { if (MWL[i] == b) { MWL.removeAt(i); } else { i = i + 1; } } }
    if (a == 'set') { let v = ' '; if (SPL.length >= 3) { v = SPL[3]; } if (b == 'motd') { shMotd = v; } if (b == 'pvp') { shPvp = v * 1; } if (b == 'lava') { shLava = v * 1; } if (b == 'tnt') { shTnt = v * 1; } if (b == 'we') { shWe = v * 1; } if (b == 'mode') { shMode = v * 1; } if (b == 'wl') { shWl = v * 1; } if (b == 'max') { shMax = Math.max(1, Math.min(NSLOT, v * 1)); } if (b == 'name') { shName = v; } }
    if (a == 'padd') { if (SPL.length >= 6) { PLN.push(b); PLO.push(1); PLE.push(SPL[3]); PLC.push(SPL[4]); PLT.push(SPL[5]); PLX.push(SPL[6]); } }
    if (a == 'pdel') { let n = 0; if (SPL.length >= 3) { n = SPL[3] * 1; } let i = 1, m = 0; while (i <= PLN.length) { if (PLN[i] == b) { m = m + 1; if (n == 0 || m == n) { PLN.removeAt(i); PLO.removeAt(i); PLE.removeAt(i); PLC.removeAt(i); PLT.removeAt(i); PLX.removeAt(i); } else { i = i + 1; } } else { i = i + 1; } } }
    if (a == 'pset') { let lv = 1; if (SPL.length >= 3) { lv = SPL[3] * 1; } let i = 1; while (i <= MPC.length) { if (MPC[i] == b) { MPC.removeAt(i); MPL.removeAt(i); } else { i = i + 1; } } if (lv != cmdLvDefault(b)) { MPC.push(b); MPL.push(lv); } }
    if (a == 'pallow') { if (SPL.length >= 3) { let i = 1, has = 0; while (i <= MGN.length) { if (MGN[i] == b && MGC[i] == SPL[3]) { has = 1; } i = i + 1; } if (has == 0) { MGN.push(b); MGC.push(SPL[3]); } } }
    if (a == 'pdeny') { if (SPL.length >= 3) { let i = 1; while (i <= MGN.length) { if (MGN[i] == b && (MGC[i] == SPL[3] || SPL[3] == '*')) { MGN.removeAt(i); MGC.removeAt(i); } else { i = i + 1; } } } }
    if (a == 'preset') { MPC = []; MPL = []; MGN = []; MGC = []; }
    if (a == 'pon' || a == 'poff') { let i = 1; while (i <= PLN.length) { if (PLN[i] == b) { if (a == 'pon') { PLO[i] = 1; } else { PLO[i] = 0; } } i = i + 1; } }
    metaWrite(netSrv);
    if (op0 == 1) { netOpLost(); }
  }
}
// a change to the server: done here when I am the host, else asked of the host
function netWish(f) {
  if (netHost == 1) { hostWish(netNick, f); } else { evAdd('q', f); }
}

// ---------------------------------------------------------------- plugins
// A rule: when `event` happens (and its `if` fits), `who` (me: the player it happened to, all:
// everybody on the server) runs the command. Events: join, quit, chat (if: the words, * any),
// break / place (if: the block, * any), command (if: the name, then /name works for all), timer
// (if: every so many seconds, run on the host), death, respawn.
// In the command {player} {x} {y} {z} {msg} {block} {server} {online} are filled in.
let plugHits = 0;
function plugRun(ev, arg, who) {
  let i = 1, n = 0;
  while (i <= PLE.length) {
    if (PLO[i] == 1) { if (PLE[i] == ev) {
      let c = PLC[i], fits = 0;
      if (c == '*' || c == ' ') { fits = 1; }
      if (c == arg) { fits = 1; }
      if (ev == 'chat') { if (indexOf(arg, c) > 0) { fits = 1; } }
      if (fits == 1) { plugDo(i, who, arg); n = n + 1; }
    } }
    i = i + 1;
  }
  plugHits = n;
}
function plugDo(i, who, arg) {
  let c = netDec(PLX[i]);
  c = replace(c, '{player}', who); c = replace(c, '{msg}', arg); c = replace(c, '{block}', arg);
  c = replace(c, '{x}', `${Math.floor(px)}`); c = replace(c, '{y}', `${Math.floor(py)}`); c = replace(c, '{z}', `${Math.floor(pz)}`);
  c = replace(c, '{server}', shName); c = replace(c, '{online}', `${srvCount(netSrv)}`);
  if (PLT[i] == 'all') { evAdd('r', `*^${netClean(c)}`); netQuiet = 1; netRunAs(c); netQuiet = 0; }
  else { netRunAs(c); }
}
// ((v3.0, 11-18) is there an 'all' plugin, on, whose command starts with the same word as cmd)
function plugAllHas(cmd) {
  let r = 0, i = 1, w = cmdFirst(cmd);
  while (i <= PLN.length) { if (PLO[i] == 1) { if (PLT[i] == 'all') { if (cmdFirst(netDec(PLX[i])) == w) { r = 1; } } } i = i + 1; }
  return r;
}
function cmdFirst(c) {
  let s = `${c}`, sp = indexOf(s, ' ');
  if (sp > 0) { s = substr(s, 1, sp - 1); }
  return lower(s);
}
// a typed command a plugin answers (command:name): 1 when one did
function plugCommand(name, rest) {
  let r = 0;
  if (netSrv > 0) { plugRun('command', name, netNick); if (plugHits > 0) { r = 1; } }
  return r;
}

// ---------------------------------------------------------------- the others, drawn (mobs of the kind netPlayer)
function netEnts(dt) {
  let k = 1;
  while (k <= NSLOT) {
    let want = 0;
    if (k != netMy) { if (NLIVE[k] == 1) { if (NSRVk[k] == netSrv) { if (NSTT[k] >= 2) { if (NDIM[k] == dim) { if (NMODE[k] != 3) { if (cOK(Math.floor(NPX[k]), Math.floor(NPZ[k])) == 1) { want = 1; } } } } } } }
    let e = NENT[k];
    if (e > 0) { if (ET[e] != M_NETPLAYER) { e = 0; NENT[k] = 0; } }
    if (want == 1) {
      if (e == 0) { mobAdd(M_NETPLAYER, NPX[k], NPY[k], NPZ[k]); e = lastMob; NENT[k] = e; if (e > 0) { EST[e] = k; } }
      if (e > 0) {
        let a = Math.min(1, 12 * dt), ox = EX[e], oz = EZ[e];
        EX[e] = EX[e] + (NPX[k] - EX[e]) * a; EY[e] = EY[e] + (NPY[k] - EY[e]) * a; EZ[e] = EZ[e] + (NPZ[k] - EZ[e]) * a;
        if (Math.abs(NPX[k] - EX[e]) + Math.abs(NPZ[k] - EZ[e]) > 8) { EX[e] = NPX[k]; EY[e] = NPY[k]; EZ[e] = NPZ[k]; }
        EVX[e] = (EX[e] - ox) / Math.max(dt, 0.01); EVZ[e] = (EZ[e] - oz) / Math.max(dt, 0.01);
        EWALK[e] = EWALK[e] + Math.sqrt((EX[e] - ox) * (EX[e] - ox) + (EZ[e] - oz) * (EZ[e] - oz)) * 1.6;
        EYAW[e] = NYAW[k]; EHP[e] = 99; EST[e] = k;
        EHURT[e] = 0; if (mod(idiv(NFLG[k], 4), 2) == 1) { EHURT[e] = 0.3; }
      }
    } else { if (e > 0) { ET[e] = 0; NENT[k] = 0; } }
    k = k + 1;
  }
}
function netRemoveEnts() {
  let k = 1;
  while (k <= NSLOT) { let e = NENT[k]; if (e > 0) { if (ET[e] == M_NETPLAYER) { ET[e] = 0; } } NENT[k] = 0; k = k + 1; }
}
// I hit another player (the mob e stands for slot EST[e])
// ((v2.9) a mob that stands for a player on the server (not one from a spawn egg: that one is a mob
// like the others, hit, killed and gone; it was untouchable and stayed for ever)
function isProxy(e) {
  let r = 0;
  if (ET[e] == M_NETPLAYER) { let k = EST[e]; if (k >= 1 && k <= NENT.length) { if (NENT[k] == e) { r = 1; } } }
  return r;
}
function netHit(e, dmg) {
  let k = EST[e];
  if (shPvp == 1) {
    let dx = EX[e] - px, dz = EZ[e] - pz, l = Math.max(0.1, Math.sqrt(dx * dx + dz * dz));
    evAdd('h', `${NNICK[k]}^${dmg}^${Math.round(dx / l * 60) / 10}^${Math.round(dz / l * 60) / 10}`);
    EHURT[e] = 0.4;
  } else { msgShow('이 서버는 플레이어끼리 싸울 수 없습니다', 1.5); }
}
// names over the heads (text slots 124..139), or the list of players while Tab is held
function netHud() {
  let k = 1, slot = 123;
  if (netSrv > 0) { if (netSt == 2) {
    if (key(9) && uiMode == 0) {
      penAlpha(55); box(-110, 108, 110, 92 - srvCount(netSrv) * 11, '#000000'); fillStop(); penAlpha(0);
      tx(124, `${shName} - ${srvCount(netSrv)}명`, 0, 100, 9, '#ffffa0', 0);
      slot = 124;
      while (k <= NSLOT) {
        if (NLIVE[k] == 1) { if (NSRVk[k] == netSrv) { if (NSTT[k] >= 1) {
          slot = slot + 1;
          let tag = '';
          if (isOp(NNICK[k]) == 1) { tag = ' [관리자]'; }
          if (k == srvHost(netSrv)) { tag = `${tag} [호스트]`; }
          if (slot <= 139) { tx(slot, `${NNICK[k]}${tag}`, 0, 100 - (slot - 124) * 11, 8, '#ffffff', 0); }
        } } }
        k = k + 1;
      }
    } else {
      while (k <= NSLOT) {
        let e = NENT[k];
        if (e > 0) { if (ET[e] == M_NETPLAYER) {
          let dx = EX[e] - camX, dy = EY[e] + 2.15 - camY, dz = EZ[e] - camZ;
          let vz = r31 * dx + r32 * dy + r33 * dz;
          if (vz > 0.5 && dx * dx + dz * dz < 1600) {
            slot = slot + 1;
            if (slot <= 139) {
              let sx = (r11 * dx + r13 * dz) * FOC / vz, sy = (r21 * dx + r22 * dy + r23 * dz) * FOC / vz;
              tx(slot, NNICK[k], sx, sy, 7, '#ffffff', 0);
            }
          }
        } }
        k = k + 1;
      }
    }
  } }
  slot = slot + 1;
  while (slot <= 139) { txOff(slot); slot = slot + 1; }
}

// ---------------------------------------------------------------- chests and signs on a server
let NCW = [], ncwC = 0;
// the chest open now: what changed in it goes out
function netChestWatch() {
  if (uiMode == 4) { if (curChest > 0) { if (CHON[curChest] == 1) {
    let c = curChest, k = 1, base = (c - 1) * 27;
    if (ncwC != c) { ncwC = c; NCW = []; while (k <= 81) { NCW.push(0); k = k + 1; } k = 1; while (k <= 27) { NCW[k] = CHI[base + k]; NCW[k + 27] = CHN[base + k]; NCW[k + 54] = CHD[base + k]; k = k + 1; } }
    else {
      k = 1;
      while (k <= 27) {
        if (NCW[k] != CHI[base + k] || NCW[k + 27] != CHN[base + k] || NCW[k + 54] != CHD[base + k]) {
          NCW[k] = CHI[base + k]; NCW[k + 27] = CHN[base + k]; NCW[k + 54] = CHD[base + k];
          let y = CHY[c] - dim * 1000;
          evAdd('x', `${CHX[c]}^${y}^${CHZ[c]}^${k}^${CHI[base + k]}^${CHN[base + k]}^${CHD[base + k]}^${dim}`);
          if (netHost == 1) { hostKeepChest(`${CHX[c]}^${y}^${CHZ[c]}^${k}^${CHI[base + k]}^${CHN[base + k]}^${CHD[base + k]}^${dim}`); }
        }
        k = k + 1;
      }
    }
  } } } else { ncwC = 0; }
}
function netChestSlot(x, y, z, k, id, n, d, cd) {
  let d0 = dim;
  dim = cd; chestAt(x, y, z); dim = d0;
  if (cFound > 0) { let s = (cFound - 1) * 27 + k; CHI[s] = id; CHN[s] = n; CHD[s] = d; chestTouched(cFound); if (cFound == ncwC) { NCW[k] = id; NCW[k + 27] = n; NCW[k + 54] = d; } }
}
// the host keeps a chest as `x,y,z,dim` and its 27 slots (id.n.d,...)
function hostKeepChest(f) {
  splitBy(f, '^');
  if (SPL.length >= 7) {
    let cd = dim; if (SPL.length >= 8) { cd = SPL[8] * 1; }
    let key = `${SPL[1]},${SPL[2]},${SPL[3]},${cd}`, k = SPL[4] * 1, v = `${SPL[5]}.${SPL[6]}.${SPL[7]}`;
    let i = 1, f0 = 0;
    while (i <= MCK.length) { if (MCK[i] == key) { f0 = i; } i = i + 1; }
    if (f0 == 0) { let s = '0.0.0', j = 2; while (j <= 27) { s = `${s},0.0.0`; j = j + 1; } MCK.push(key); MCD.push(s); f0 = MCK.length; }
    splitBy(MCD[f0], ',');
    SPL[k] = v;
    let s = SPL[1], j = 2;
    while (j <= SPL.length) { s = `${s},${SPL[j]}`; j = j + 1; }
    MCD[f0] = s;
    metaDirty = 1;
  }
}
function netChestLoad(key, d) {
  splitBy(key, ',');
  if (SPL.length >= 4) {
    let x = SPL[1] * 1, y = SPL[2] * 1, z = SPL[3] * 1, dd = SPL[4] * 1, d0 = dim;
    dim = dd; chestAt(x, y, z); dim = d0;
    if (cFound > 0) {
      let c = cFound;
      splitBy(d, ',');
      SPL2 = [];
      let i = 1;
      while (i <= SPL.length) { SPL2.push(SPL[i]); i = i + 1; }
      i = 1;
      while (i <= SPL2.length && i <= 27) { splitBy(SPL2[i], '.'); if (SPL.length >= 3) { let s = (c - 1) * 27 + i; CHI[s] = SPL[1] * 1; CHN[s] = SPL[2] * 1; CHD[s] = SPL[3] * 1; } i = i + 1; }
    }
  }
}
function netSignSet(x, y, z, d, t) {
  let i = 1, f = 0;
  while (i <= SGX.length) { if (SGX[i] == x && SGY[i] == y && SGZ[i] == z && SGD[i] == d) { f = i; } i = i + 1; }
  if (f == 0) { SGX.push(x); SGY.push(y); SGZ.push(z); SGD.push(d); SGT.push(t); } else { SGT[f] = t; }
}
// a sign written here goes out
function netSign(x, y, z, t) {
  if (netSrv > 0) { if (netSt == 2) {
    let s = netClean(t);
    evAdd('s', `${x}^${y}^${z}^${dim}^${s}`);
    if (netHost == 1) { hostKeepSign(`${x},${y},${z},${dim}`, s); }
  } }
}
// the log entry of a change in another world (save.js edPush writes the one of this world)
function edPushD(x, y, z, b, d) {
  // ((v3.3, 11-20) world 9 is nowhere: the cell an emptied record holds (edGone))
  if (d < 9) {
    let d0 = dim;
    dim = d; edPush(x, y, z, b); dim = d0;
  }
}
