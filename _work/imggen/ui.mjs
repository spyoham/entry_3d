// The part of the work a person sees: loading with a percentage, the question, reading the
// description, the progress while a picture is made (stage, percent, time gone and left, the bar,
// rough pictures on the way), and the painters that put the picture on the stage.
// Objects: main (the script that does the work), panel (the text at the right), bar (the progress
// bar), pen (32 clones, each paints a band of the picture), bg (the backdrop).
export const uiConsts = {
    PX0: -234, PY1: 128,              // the picture: its left edge and its top, 256 units a side
    BX0: 36, BX1: 230, BY: 97,        // the progress bar (under the title, above the text)
    DCH: 24,                          // items of DS unpacked a tick
};

export const uiSource = () => `
let uiText = ''; let uiVer = 0; let barPct = -1; let state = 0;
let tStart = 0; let tkSec = -1; let tkCount = 0; let tkFirst = 1; let fmtOut = ''; let genSecs = 0;
let bandNext = 0;
let pen$band = 0; let pen$seen = 0; let panel$seen = 0; let bar$seen = -2;
let inText = ''; let pT = ''; let numOut = 0; let parseOK = 0; let qText = ''; let pMsg = '';
let DP = []; let DN = []; let DC = []; let GL = []; let CN = [];

function nowSec() {
  return dateHour() * 3600 + dateMin() * 60 + dateSec();
}
function fmtTime(t) {
  let m = idiv(t, 60); let s = t - m * 60;
  if (s < 10) { fmtOut = str(m, ':0', s); } else { fmtOut = str(m, ':', s); }
}
function say(t) {
  uiText = t; uiVer = uiVer + 1;
}

// ---------------------------------------------------------------- reading the description
// the number after 'key' in pT (both are taken out of pT); -1 when there is none
function readNum(key) {
  let p = indexOf(pT, key); let q = 0; let v = 0; let n = 0; let d = 0; let go = 1; let len = strlen(pT);
  numOut = -1;
  if (p > 0) {
    q = p + strlen(key);
    while (go == 1) { if (q > len) { go = 0; } else { if (indexOf(' =:', charAt(pT, q)) > 0) { q = q + 1; } else { go = 0; } } }
    go = 1;
    while (go == 1) {
      if (q > len) { go = 0; } else {
        d = indexOf('0123456789', charAt(pT, q));
        if (d > 0) { if (n < 10) { v = v * 10 + d - 1; } n = n + 1; q = q + 1; } else { go = 0; }
      }
    }
    if (n > 0) {
      numOut = v;
      if (q > len) { pT = str(substr(pT, 1, p - 1), ' '); } else { pT = str(substr(pT, 1, p - 1), ' ', substr(pT, q, len)); }
    }
  }
}
// a class of a general word: one of the three digit numbers of GL[g] (after its first letter), by chance
function pickGeneral(g) {
  let s = GL[g]; let k = rand(1, idiv(strlen(s) - 1, 3));
  numOut = substr(s, k * 3 - 1, k * 3 + 1) - 0;
}
// the dictionary as it is stored (DP: 'name=code|name=code|...' in long pieces) -> DN (names, longest first), DC
function unpackDict() {
  let i = 1; let n = DP.length; let s = ''; let len = 0; let p = 0; let st = 1; let c = ''; let nm = '';
  while (i <= n) {
    s = DP[i]; len = strlen(s); p = 1; st = 1;
    while (p <= len) {
      c = charAt(s, p);
      if (c == '=') { nm = substr(s, st, p - 1); st = p + 1; }
      else { if (c == '|') { DN.push(nm); DC.push(substr(s, st, p - 1) - 0); st = p + 1; } }
      p = p + 1;
    }
    i = i + 1;
  }
}
// inText -> gCA, gCB, gMIX, gSEED, gDV, qText; parseOK 0 when no class was found
function parse() {
  let i = 1; let nd = DN.length; let c = 0; let ca = -1; let cb = -1; let mixp = -1; let nm = ''; let two = 0; let pa = 0;
  pT = str(' ', lower(inText), ' ');
  // two things are mixed only when that is asked for (a + b, 'a b 섞기', two numbers)
  if (indexOf(pT, '+') > 0 || indexOf(pT, '섞') > 0 || indexOf(pT, 'mix') > 0) { two = 1; }
  pT = replace(pT, ',', ' '); pT = replace(pT, '.', ' '); pT = replace(pT, '!', ' '); pT = replace(pT, '?', ' ');
  pT = replace(pT, '+', ' '); pT = replace(pT, '(', ' '); pT = replace(pT, ')', ' '); pT = replace(pT, '~', ' ');
  pT = replace(pT, '  ', ' '); pT = replace(pT, '  ', ' ');
  gSEED = rand(1, 2147483646); gDV = 64; gMIX = 0; parseOK = 0;
  readNum('씨앗'); if (numOut < 0) { readNum('시드'); } if (numOut < 0) { readNum('seed'); }
  if (numOut > 0) { gSEED = numOut; if (gSEED > 2147483646) { gSEED = 2147483646; } }
  readNum('다양성'); if (numOut < 0) { readNum('div'); }
  if (numOut >= 0) { if (numOut > 100) { numOut = 100; } gDV = idiv(numOut * 64 + 50, 100); }
  readNum('섞기'); if (numOut < 0) { readNum('mix'); }
  if (numOut >= 0) { if (numOut > 100) { numOut = 100; } mixp = numOut; }
  readNum('#');
  if (numOut >= 0) { if (numOut < NCLS) { ca = numOut; } }
  readNum('#');
  if (numOut >= 0) { if (numOut < NCLS) { cb = numOut; } }
  // the names, longest first: the first one found is the best; one more when two are to be mixed
  // (DC: class + 1, or 5000 + a general word's number; + 10000 when the name counts only as a word of its own)
  while (i <= nd) {
    nm = DN[i]; c = DC[i];
    if (c >= 10000) { c = c - 10000; nm = str(' ', nm, ' '); }
    if (indexOf(pT, nm) > 0) {
      if (c > 5000) { pickGeneral(c - 5000); c = numOut; } else { c = c - 1; }
      if (ca < 0) { ca = c; pa = indexOf(pT, nm); pT = replace(pT, nm, ' | '); if (two == 0) { i = nd; } }
      else {
        // of two names the one that comes first in the text is the main one (what is before it in the text has not moved)
        if (cb < 0) { if (c != ca) { cb = c; if (indexOf(pT, nm) < pa) { cb = ca; ca = c; } i = nd; } } else { i = nd; }
      }
    }
    i = i + 1;
  }
  if (indexOf(pT, '아무') > 0 || indexOf(pT, 'random') > 0) { if (ca < 0) { ca = rand(0, NCLS - 1); } }
  if (ca >= 0) {
    parseOK = 1; gCA = ca; gCB = ca;
    qText = str(CN[ca + 1], ' (#', ca, ')');
    if (cb >= 0) {
      if (mixp < 0) { mixp = 50; }
      gCB = cb; gMIX = idiv(mixp * 16 + 50, 100);
      qText = str(qText, ' + ', CN[cb + 1], ' (#', cb, ') ', mixp, '%');
    }
    qText = str(qText, NL, '씨앗 ', gSEED, ' · 다양성 ', idiv(gDV * 100 + 32, 64), '%');
  }
}

// ---------------------------------------------------------------- the progress, once a tick
function pace() {
  let s = dateSec(); let nb = 0;
  if (s != tkSec) {
    if (tkFirst == 0) {
      // the ticks of the last whole second: about three a second is the aim (the screen is drawn
      // once a tick, and that costs time too). More: a tick can do more, in proportion (at most
      // double); fewer than two: it does too much at a time.
      if (tkCount > 4) { nb = idiv(BUD * tkCount, 3); if (nb > BUD * 2) { nb = BUD * 2; } BUD = nb; }
      else { if (tkCount < 2) { BUD = idiv(BUD * 6, 10); } }
      if (BUD < 2000) { BUD = 2000; }
      if (BUD > 400000) { BUD = 400000; }
    }
    if (tkSec >= 0) { tkFirst = 0; }
    tkSec = s; tkCount = 0;
  }
  tkCount = tkCount + 1;
}
function showProgress() {
  let el = nowSec() - tStart; let pm = idiv(DONE, idiv(TOTAL, 1000)); let left = 0; let t = '';
  if (el < 0) { el = el + 86400; }
  if (pm > 1000) { pm = 1000; }
  fmtTime(el);
  t = str(qText, NL, NL, PN[K[SB + 3]], NL, idiv(pm, 10), '.', pm % 10, '%  ·  걸린 시간 ', fmtOut);
  if (pm >= 20) { if (el >= 2) { left = idiv(el * (1000 - pm), pm); fmtTime(left); t = str(t, '  ·  남은 시간 약 ', fmtOut); } }
  t = str(t, NL, NL, '왼쪽은 지금까지 계산한 중간 그림입니다.', NL, '단계가 지날수록 또렷해집니다.');
  say(t);
  barPct = pm;
}

on('start', 'main', function () {
  let u = 0;
  hide();
  if ($TESSVM == 0 && SIMRUN == 0) { stopThread(); }
  say(str('불러오는 중…', NL, '(가중치를 푸는 중입니다)'));
  barPct = 0;
  unpackDict();
  decodeK();
  for (;;) {
    decodeW(DCH);
    barPct = idiv(dI * 850, NDS);
    say(str('불러오는 중… ', idiv(barPct, 10), '%', NL, '가중치 ', W.length, ' / ', WDEC, '개'));
    if (dDone == 1) { break; }
  }
  if (dCk != CKSUM) { say(str('가중치 데이터가 저장되면서 바뀌었습니다.', NL, '(확인 값 ', dCk, ', 원래 ', CKSUM, ')', NL, '작품을 다시 올려야 합니다.')); barPct = -1; stopThread(); }
  if (W.length != WDEC) { say('가중치 개수가 맞지 않습니다. 작품을 다시 올려야 합니다.'); barPct = -1; stopThread(); }
  for (;;) {
    if (u >= NMU) { break; }
    mergeUp(u); u = u + 1;
    barPct = 850 + idiv(u * 50, NMU);
    say(str('불러오는 중… ', idiv(barPct, 10), '%', NL, '합성곱 묶음 ', u, ' / ', NMU));
  }
  for (;;) {
    allocChunk(1500000);
    barPct = 900 + idiv((A.length + X.length) * 100, ASIZE + XSIZE);
    say(str('불러오는 중… ', idiv(barPct, 10), '%', NL, '계산할 자리를 만드는 중'));
    if (alDone == 1) { break; }
  }
  barPct = -1; state = 1;
  for (;;) {
    say(str('무엇을 그릴까요?', NL, NL, HELP));
    ask('그릴 것을 적어 주세요');
    inText = answer();
    parse();
    if (parseOK == 0) {
      say(str('아는 낱말을 찾지 못했어요: ', inText, NL, NL, HELP));
      waitSec(2.5);
    } else {
      state = 2;
      startGen();
      tStart = nowSec(); tkSec = -1; tkFirst = 1;
      for (;;) {
        runUnits();
        pace();
        showProgress();
        if (RUN == 0) { break; }
      }
      genSecs = nowSec() - tStart;
      if (genSecs < 0) { genSecs = genSecs + 86400; }
      fmtTime(genSecs);
      state = 3; barPct = 1000;
      say(str(qText, NL, NL, '완성! (', fmtOut, ' 걸림)', NL, NL, '화면을 누르면 다른 그림을 그립니다.'));
      waitUntil(mouseDown());
      barPct = -1;
    }
  }
});

on('start', 'panel', function () {
  if ($TESSVM == 0 && SIMRUN == 0) {
    write(str('이 작품은 tessvm 확장 프로그램에서만 실행됩니다.', NL, NL, '크롬에 tessvm을 설치하고 켠 뒤 이 페이지를 다시 열어 주세요.'));
    stopThread();
  }
  for (;;) {
    if (uiVer != panel$seen) { panel$seen = uiVer; write(uiText); }
  }
});

// the backdrop: the stage, the square the picture goes in
on('start', 'bg', function () {
  hide(); penUp();
  penColorHex('#14161c'); penSize(280); goto(-250, 0); penDown(); goto(250, 0); penUp();
  penColorHex('#20242e'); penSize(256); goto(PX0, PY1 - 128); penDown(); goto(PX0 + 256, PY1 - 128); penUp();
});

on('start', 'bar', function () {
  hide(); penUp();
  for (;;) {
    if (barPct != bar$seen) {
      bar$seen = barPct;
      eraseAll();
      if (barPct >= 0) {
        penSize(7);
        penColorHex('#2b303c'); goto(BX0, BY); penDown(); goto(BX1, BY); penUp();
        if (barPct > 0) { penColorHex('#5fb0ff'); goto(BX0, BY); penDown(); goto(BX0 + (BX1 - BX0) * barPct / 1000, BY); penUp(); }
      }
    }
  }
});

// one band of the picture (a 32nd of its height): runs of equal colour, one stroke each
function paintBand(b) {
  let r = picR; let ps = 256 / r; let rows = idiv(r, 32); let j = b * rows; let je = j + rows;
  let i = 0; let c = 0; let prev = 0; let y = 0; let p = 0; let cr = 0; let cg = 0;
  eraseAll(); penUp(); penSize(ps);
  while (j < je) {
    y = PY1 - (j + 0.5) * ps; p = j * r + 1; prev = -1; i = 0;
    goto(PX0, y); penDown();
    while (i < r) {
      c = IM[p + i];
      if (c != prev) {
        if (i > 0) { goto(PX0 + i * ps, y); }
        cr = idiv(c, 65536); cg = idiv(c - cr * 65536, 256);
        penColorHex(rgb(cr, cg, c - cr * 65536 - cg * 256));
        prev = c;
      }
      i = i + 1;
    }
    goto(PX0 + r * ps, y); penUp();
    j = j + 1;
  }
}
on('start', 'pen', function () {
  let i = 0;
  hide();
  if ($TESSVM == 0 && SIMRUN == 0) { stopThread(); }
  while (i < 32) { cloneSelf(); i = i + 1; }
});
on('clone', 'pen', function () {
  pen$band = bandNext; bandNext = bandNext + 1; pen$seen = 0;
  for (;;) {
    if (BV[pen$band + 1] != pen$seen) { pen$seen = BV[pen$band + 1]; paintBand(pen$band); }
  }
});
`;
