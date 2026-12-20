// ============================================================
// The pictures and the keys.
//
// While the eye moves, a whole picture is made for every frame, with as few pixels as it takes to
// keep the pace (the screen stretches it). When the eye rests, the world stops and the picture
// is made at the chosen size: first one pixel of every 4 x 4, then of every 2 x 2, then all of
// them (mode 0 of radiance: nothing random), and after that sample upon sample is added to every
// pixel (mode 1) for as long as the eye rests: edges get smooth, shadows soft, and the light that
// things throw on each other comes in.
//
// The accelerator's screen: the list $SCREEN holds a pixel an item (red * 65536 + green * 256 +
// blue), $SCREEN_W and $SCREEN_H say how many, and changing $SCREEN_FRAME shows it.
// ============================================================
let $ACCEL = 0;
let $SCREEN = [];
let $SCREEN_W = 0, $SCREEN_H = 0, $SCREEN_FRAME = 0;

// what every pixel has gathered (the sum of its samples) and how many samples a row has
let ACR = [], ACG = [], ACB = [], ROWN = [];
// a moving picture's pixels that got a ray: their shades and what they show
let MVR = [], MVG = [], MVB = [], MVI = [];
// 256 x 256 random numbers from 0 to 1, laid over the picture like tiles
let RBT = [];
// the keys that do something once when pressed: KP 1 while held, KQ 1 when pressed since the last frame
let KP = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], KQ = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
// the sizes of a resting picture
let RW = [480, 960, 1280, 1920], RH = [270, 540, 720, 1080];
// places to look from: x y z, turn, tilt
let VP = [
  388, 6, 466, -38, 4,
  566, 2.2, 383.5, 180, 6,
  120, 210, 900, -45, -14,
  489, 5, 331, 40, 12,
  481.5, 1.8, 640, -90, 9,
  700, 60, 330, 172, -18,
  516, 4.5, 396, 71, 14];

let camX = 0, camY = 0, camZ = 0, yaw = 0, pitch = 0;
// the eye of the picture in the making (the keys move cam.. on while it is made)
let eyeX = 0, eyeY = 0, eyeZ = 0;
let fX = 1, fY = 0, fZ = 0, rX = 0, rZ = 1, uX = 0, uY = 1, uZ = 0;
let stW = 0, stH = 0, stPhase = 0, stY = 0, stX = -1, stN = 0, stShow = 0, prY = -1, stShown = 0;
let mvW = 0, mvH = 0, mvRound = 0, mvY = 0;
let userD = 8, tod = 0, resI = 2, carsOn = 0, helpOn = 1, exact = 0;
let hudT = '', hudN = 0, tipT = '', tipN = 0;
let pA = 0.1, pB = 0.2;
// todSet: the hour the light is set for; redo: 1 starts the resting picture anew (a test's handle)
let todSet = -1, redo = 0;
// samples a pixel at most (a test sets it to stop at a known picture)
let stMax = 4096;

const TANH = 0.72;       // half the picture's width, one step away from the eye
const WC = 3;            // what the first, plain picture counts for among the samples
const NEAR = 30;         // two pixels are nearly of one colour: the three shades differ by less than this in all
const FRAME = 0.025;     // seconds of work in a frame (of a thirtieth of a second)

// one part of a colour (light, however much) as a number from 0 to 255; D: 0.5, or anything
// from 0 to 1 to hide the steps between two shades
function M_TONE(o, c, D) {
  tc = c;
  o = Math.floor(TL[Math.floor(tc / (1 + tc) * 4095) + 1] + D);
}

function camBasis() {
  let cp = cosd(pitch), sp = sind(pitch), cy = cosd(yaw), sy = sind(yaw);
  fX = cp * cy; fY = sp; fZ = cp * sy;
  rX = 0 - sy; rZ = cy;
  uX = 0 - sp * cy; uY = cp; uZ = 0 - sp * sy;
}

// the hour: 0 day, 1 sunset, 2 night
function setTime(m) {
  let k = 0;
  if (m == 0) {
    sunX = 0.5; sunY = 0.74; sunZ = 0.45; sunR = 3.1; sunG = 2.9; sunB = 2.6;
    skZR = 0.16; skZG = 0.34; skZB = 0.8; skHR = 0.72; skHG = 0.83; skHB = 1;
    aSR = 0.4; aSG = 0.5; aSB = 0.7; aGR = 0.22; aGG = 0.2; aGB = 0.18;
    litP = 0.05; litI = 0.35; neonI = 1.2; lampI = 0; shopI = 0.35; expo = 0.5; fogD = 3200;
    clR = 1.75; clG = 1.75; clB = 1.8; cloudT = 0.5; starI = 0;
  } else if (m == 1) {
    sunX = 0.8; sunY = 0.17; sunZ = 0.52; sunR = 3.4; sunG = 1.5; sunB = 0.5;
    skZR = 0.1; skZG = 0.15; skZB = 0.38; skHR = 1.1; skHG = 0.52; skHB = 0.22;
    aSR = 0.26; aSG = 0.27; aSB = 0.42; aGR = 0.17; aGG = 0.11; aGB = 0.08;
    litP = 0.17; litI = 0.9; neonI = 2.2; lampI = 4; shopI = 0.8; expo = 0.8; fogD = 4200;
    clR = 1.5; clG = 0.72; clB = 0.5; cloudT = 0.47; starI = 0;
  } else {
    sunX = -0.42; sunY = 0.62; sunZ = 0.5; sunR = 0.13; sunG = 0.16; sunB = 0.27;
    skZR = 0.004; skZG = 0.006; skZB = 0.02; skHR = 0.035; skHG = 0.032; skHB = 0.055;
    aSR = 0.03; aSG = 0.035; aSB = 0.06; aGR = 0.035; aGG = 0.028; aGB = 0.022;
    litP = 0.2; litI = 1; neonI = 3.2; lampI = 11; shopI = 0.7; expo = 1.5; fogD = 2600;
    clR = 0.035; clG = 0.034; clB = 0.05; cloudT = 0.5; starI = 2.5;
  }
  k = 1 / Math.sqrt(sunX * sunX + sunY * sunY + sunZ * sunZ);
  sunX = sunX * k; sunY = sunY * k; sunZ = sunZ * k;
  // two directions across the sun's
  k = 1 / Math.sqrt(sunZ * sunZ + sunX * sunX);
  sUX = 0 - sunZ * k; sUY = 0; sUZ = sunX * k;
  sVX = sunY * sUZ - sunZ * sUY; sVY = sunZ * sUX - sunX * sUZ; sVZ = sunX * sUY - sunY * sUX;
}

// ---------------- while the eye moves ----------------
// the ray through pixel (X, Y) of a picture mvW wide -> cr cg cb, shades of the screen (0 to 255, not yet whole)
function M_SHOOT(X, Y) {
  v = tv - (Y + 0.5) * px; u = (X + 0.5) * px - TANH;
  dx = fX + uX * v + rX * u; dy = fY + uY * v; dz = fZ + uZ * v + rZ * u;
  k = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);
  radiance(eyeX, eyeY, eyeZ, dx * k, dy * k, dz * k, 0, 0, 0);
  tc = OUT[1] * expo; cr = TL[Math.floor(tc / (1 + tc) * 4095) + 1];
  tc = OUT[2] * expo; cg = TL[Math.floor(tc / (1 + tc) * 4095) + 1];
  tc = OUT[3] * expo; cb = TL[Math.floor(tc / (1 + tc) * 4095) + 1];
}

// are the pixels at a and b of one thing and nearly of one colour? -> ok (1 and their mean in cr cg cb)
function M_PAIR(a, b) {
  if (MVI[a] == MVI[b]) {
    if (Math.abs(MVR[a] - MVR[b]) + Math.abs(MVG[a] - MVG[b]) + Math.abs(MVB[a] - MVB[b]) < NEAR) {
      ok = 1;
      cr = (MVR[a] + MVR[b]) * 0.5; cg = (MVG[a] + MVG[b]) * 0.5; cb = (MVB[a] + MVB[b]) * 0.5;
    }
  }
}

// A moving picture is made in two rounds. In the first every other pixel of every other row gets a
// ray. In the second a pixel between two (or four) of those that show the same thing in nearly
// the same colour gets their mean, and a ray of its own only where they differ: edges stay sharp,
// and plain stretches cost a quarter.
function moveRowA(ay) {
  let y = ay * 1, w = mvW;
  let px = 2 * TANH / w, tv = TANH * mvH / w;
  let x = 0, i = y * w + 1, v = 0, u = 0, dx = 0, dy = 0, dz = 0, k = 0, tc = 0, cr = 0, cg = 0, cb = 0;
  while (x < w) {
    M_SHOOT(x, y);
    MVR[i] = cr; MVG[i] = cg; MVB[i] = cb; MVI[i] = hitId;
    $SCREEN[i] = (Math.floor(cr + 0.5) * 256 + Math.floor(cg + 0.5)) * 256 + Math.floor(cb + 0.5);
    x += 2; i += 2;
  }
}

function moveRowB(ay) {
  let y = ay * 1, w = mvW, h = mvH;
  let px = 2 * TANH / w, tv = TANH * h / w;
  let odd = mod(y, 2);
  let x = 1 - odd, i = 0, v = 0, u = 0, dx = 0, dy = 0, dz = 0, k = 0, tc = 0, cr = 0, cg = 0, cb = 0, ok = 0, a = 0, b = 0;
  while (x < w) {
    i = y * w + x + 1;
    ok = 0;
    if (odd == 0) {
      if (x + 1 < w) { a = i - 1; b = i + 1; M_PAIR(a, b); }
    } else if (mod(x, 2) == 0) {
      if (y + 1 < h) { a = i - w; b = i + w; M_PAIR(a, b); }
    } else if (x + 1 < w && y + 1 < h) {
      a = i - w - 1; b = i + w + 1;
      M_PAIR(a, b);
      if (ok == 1) {
        ok = 0;
        tc = cr; u = cg; v = cb;
        a = i - w + 1; b = i + w - 1;
        if (MVI[a] == MVI[i - w - 1]) { M_PAIR(a, b); }
        if (ok == 1) { cr = (cr + tc) * 0.5; cg = (cg + u) * 0.5; cb = (cb + v) * 0.5; }
      }
    }
    if (ok == 0) { M_SHOOT(x, y); }
    $SCREEN[i] = (Math.floor(cr + 0.5) * 256 + Math.floor(cg + 0.5)) * 256 + Math.floor(cb + 0.5);
    x += 1 + (1 - odd);
  }
}

function moveStart(aw, ah) {
  let w = aw * 1, h = ah * 1;
  while ($SCREEN.length < w * h) $SCREEN.push(0);
  while (MVR.length < w * h) { MVR.push(0); MVG.push(0); MVB.push(0); MVI.push(0); }
  mvW = w; mvH = h; mvRound = 1; mvY = 0;
  pixA = 2 * TANH / w;
}

// Works on the moving picture until the timer shows `until`; mvRound is 0 when the picture is shown.
// (A picture that is not done in a frame goes on in the next: with "Entry arithmetic" it takes several.)
function moveWork(until) {
  let go = 1, rows = 0;
  while (go == 1) {
    if (mvRound == 1) {
      moveRowA(mvY);
      mvY += 2;
      if (mvY >= mvH) { mvRound = 2; mvY = 0; }
    } else {
      moveRowB(mvY);
      mvY++;
      if (mvY >= mvH) {
        mvRound = 0; go = 0;
        $SCREEN_W = mvW; $SCREEN_H = mvH;
        $SCREEN_FRAME += 1;
      }
    }
    rows++;
    if (timer() >= until || rows >= mvH * 2) go = 0;
  }
}

// ---------------- while the eye rests ----------------
function stillStart(aw, ah) {
  let w = aw * 1, h = ah * 1;
  let n = w * h, y = 1;
  while (ACR.length < n) { ACR.push(0); ACG.push(0); ACB.push(0); }
  while ($SCREEN.length < n) $SCREEN.push(0);
  while (ROWN.length < h) ROWN.push(0);
  while (y <= h) { ROWN[y] = WC; y++; }
  stW = w; stH = h; stPhase = 0; stY = 1; stX = -1; stN = 0; stShow = 0; prY = -1; stShown = timer();
  pixA = 2 * TANH / w;
}

// The plain picture's row y: the pixels x0, x0 + xs, ... Each is written to a square of bs x bs
// pixels in which it lies at (bo, bo), so that the picture is whole at every stage.
// A row may take longer than a frame has (a wide picture, slow arithmetic): the clock is looked at
// every few pixels, and stX says where to go on (-1 when the row is done).
function cleanRow(ay, ax0, axs, abs, abo, auntil) {
  let y = ay * 1, x0 = ax0 * 1, xs = axs * 1, bs = abs * 1, bo = abo * 1, until = auntil * 1;
  let px = 2 * TANH / stW, tv = TANH * stH / stW;
  let v = tv - (y + 0.5) * px, u = 0.5 * px - TANH;
  let bx = fX + uX * v + rX * u, by = fY + uY * v, bz = fZ + uZ * v + rZ * u;
  let x = stX, dx = 0, dz = 0, k = 0, r = 0, g = 0, b = 0, i = 0, xx = 0, yy = 0, bx1 = 0, by1 = 0, n = 0, go = 1;
  if (x < 0) x = x0;
  while (go == 1) {
    u = x * px;
    dx = bx + rX * u; dz = bz + rZ * u;
    k = 1 / Math.sqrt(dx * dx + by * by + dz * dz);
    radiance(eyeX, eyeY, eyeZ, dx * k, by * k, dz * k, 0, 0, 0);
    r = OUT[1] * WC; g = OUT[2] * WC; b = OUT[3] * WC;
    if (bs == 1) {
      i = y * stW + x + 1;
      ACR[i] = r; ACG[i] = g; ACB[i] = b;
    } else {
      by1 = y - bo + bs;
      if (by1 > stH) by1 = stH;
      bx1 = x - bo + bs;
      if (bx1 > stW) bx1 = stW;
      yy = y - bo;
      while (yy < by1) {
        i = yy * stW + x - bo + 1;
        xx = x - bo;
        while (xx < bx1) { ACR[i] = r; ACG[i] = g; ACB[i] = b; i++; xx++; }
        yy++;
      }
    }
    x += xs; n++;
    if (x >= stW) { go = 0; x = -1; }
    else if (mod(n, 16) == 0) { if (timer() >= until) go = 0; }
  }
  stX = x;
}

// one more sample for every pixel of row y; sn: which sample it is
function accRow(ay, asn, auntil) {
  let y = ay * 1, sn = asn * 1, until = auntil * 1;
  let px = 2 * TANH / stW, tv = TANH * stH / stW;
  let x = stX, i = 0, rbase = mod(y, 256) * 256 + 1, xm = 0;
  let rb = 0, jx = 0, jy = 0, u = 0, v = 0, dx = 0, dy = 0, dz = 0, k = 0, n = 0, go = 1;
  if (x < 0) x = 0;
  i = y * stW + x + 1; xm = mod(x, 256);
  while (go == 1) {
    rb = RBT[rbase + xm];
    // where in the pixel
    M_QR(jx, 17, 0.6180339887);
    M_QR(jy, 59, 0.3247179572);
    u = (x + jx) * px - TANH; v = tv - (y + jy) * px;
    dx = fX + uX * v + rX * u; dy = fY + uY * v; dz = fZ + uZ * v + rZ * u;
    k = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);
    radiance(eyeX, eyeY, eyeZ, dx * k, dy * k, dz * k, 1, rb, sn);
    ACR[i] += OUT[1]; ACG[i] += OUT[2]; ACB[i] += OUT[3];
    i++; x++; xm++; n++;
    if (xm == 256) xm = 0;
    if (x >= stW) { go = 0; x = -1; }
    else if (mod(n, 16) == 0) { if (timer() >= until) go = 0; }
  }
  stX = x;
  if (x < 0) ROWN[y + 1] += 1;
}

// one row of what has been gathered so far, to the screen's list
function presentRow(ay) {
  let y = ay * 1;
  let x = 0, i = y * stW + 1, k = expo / ROWN[y + 1], d = 0, rbase = mod(y * 7 + 131, 256) * 256 + 1, xm = 97, r8 = 0, g8 = 0, b8 = 0, tc = 0;
  // (a row in the making has one sample more in its left part: it is shown when it is done)
  if (y == stY && stX >= 0) k = 0;
  if (k > 0) {
    while (x < stW) {
      d = RBT[rbase + xm];
      M_TONE(r8, ACR[i] * k, d);
      M_TONE(g8, ACG[i] * k, d);
      M_TONE(b8, ACB[i] * k, d);
      $SCREEN[i] = (r8 * 256 + g8) * 256 + b8;
      i++; x++; xm++;
      if (xm == 256) xm = 0;
    }
  }
}

// Works on the resting picture until the timer shows `until` (a frame's share of time: the page
// must get its turn between two frames). A showing (stShow = 1 asks for one) is work like the rest,
// a row at a time: prY is its next row, -1 when none is under way.
function stillWork(until) {
  let go = 1, rows = 0;
  while (go == 1) {
    if (prY >= 0) {
      presentRow(prY);
      prY++;
      if (prY >= stH) {
        prY = -1;
        $SCREEN_W = stW; $SCREEN_H = stH;
        $SCREEN_FRAME += 1;
        stShown = timer();
      }
    } else if (stShow == 1 && stX < 0) { stShow = 0; prY = 0; }
    else if (stPhase == 0) {
      cleanRow(stY, 1, 4, 4, 1, until);
      if (stX < 0) {
        stY += 4;
        if (stY >= stH) { stPhase = 1; stY = 1; stShow = 1; }
      }
    } else if (stPhase == 1) {
      if (mod(stY, 4) == 1) cleanRow(stY, 3, 4, 2, 1, until);
      else cleanRow(stY, 1, 2, 2, 1, until);
      if (stX < 0) {
        stY += 2;
        if (stY >= stH) { stPhase = 2; stY = 0; stShow = 1; }
      }
    } else if (stPhase == 2) {
      if (mod(stY, 2) == 0) cleanRow(stY, 0, 1, 1, 0, until);
      else cleanRow(stY, 0, 2, 1, 0, until);
      if (stX < 0) {
        stY++;
        if (stY >= stH) {
          stPhase = 3; stY = 0; stShow = 1;
          if (stMax <= 0) stPhase = 4;
        }
      }
    } else if (stPhase == 3) {
      accRow(stY, stN, until);
      if (stX < 0) {
        stY++;
        if (stY >= stH) {
          stY = 0; stN++;
          if (stN >= stMax) { stPhase = 4; stShow = 1; }
        }
      }
    } else go = 0;
    // (rows are counted too: a clock that stands still within a frame must not hold the work up)
    rows++;
    if (timer() >= until || rows >= stH * 2) go = 0;
  }
}

// 1 when a key has been pressed since the last frame: it is seen held down now and was not before,
// or its own script (keyHit, below) has taken the press - a key tapped and let go between two
// frames is never seen held down.
function M_EDGE(o, code, slot) {
  kn = 0;
  if (key(code)) kn = 1;
  o = KQ[slot];
  if (kn == 1 && KP[slot] == 0) o = 1;
  KQ[slot] = 0;
  KP[slot] = kn;
}

// (a key held down keeps "pressing" by itself, and a press that the frame has seen is not counted again)
function keyHit(slot) {
  if (KP[slot] == 0) KQ[slot] = 1;
}

function gotoView(n) {
  let b = (n - 1) * 5;
  camX = VP[b + 1]; camY = VP[b + 2]; camZ = VP[b + 3]; yaw = VP[b + 4]; pitch = VP[b + 5];
}

function hud(live, rate) {
  let s = '엔트리 레이트레이서 v2.0  ·  ';
  let tn = '낮';
  if (tod == 1) tn = '해질녘';
  if (tod == 2) tn = '밤';
  if (live == 1) s = str(s, '움직이는 중 ', mvW, '×', mvH, '  ·  1초에 ', rate, '장');
  else {
    s = str(s, stW, '×', stH, '  ·  ');
    if (stPhase < 3) s = str(s, '그리는 중 ', stPhase + 1, '/3');
    else if (stPhase == 3) s = str(s, '다듬는 중: 화소마다 광선 ', stN, '개');
    else s = str(s, '다 됨: 화소마다 광선 ', stN, '개');
  }
  s = str(s, '  ·  반사 ', userD, '번  ·  ', tn);
  if (carsOn == 1) s = str(s, '  ·  자동차 달림');
  if (exact == 1) s = str(s, '\n※ 지금은 "엔트리 연산"이라 스무 배쯤 느립니다. 가속기 막대에서 "JS 연산"을 골라 주세요.');
  if (helpOn == 1) s = str(s, '\nWASD 이동 · Q E 내려가기/올라가기 · 방향키나 마우스로 끌기: 둘러보기 · Shift 빠르게\n1 2 3 4 화질(해상도) · Z X 반사 횟수 · T 낮/해질녘/밤 · C 장소 · Space 자동차 · H 도움말');
  if (helpOn == 2) s = '';
  hudT = s;
  hudN++;
}

// The work's speed is 30 frames a second, and no frame takes much more than FRAME seconds of it:
// the accelerator's timer calls for a frame every thirtieth of a second whether or not the last
// one is done, and frames that take longer than that leave the page no time to answer.
on('start', 'main', function () {
  let last = 0, now = 0, dt = 0, idle = 1, moved = 0, e = 0, sp = 0, mvx = 0, mvz = 0, mvy = 0;
  let lv = 8, ema = 0.003, ideal = 0, t0 = 0, rateA = 30, mvT = 0, carT = 0, shownAt = 0;
  let kn = 0, stillOk = 0, lastHud = -1, view = 1, mDown = 0, mX = 0, mY = 0, i = 0, rs = 12345, wasLive = 1;
  if ($ACCEL != 1) {
    tipT = '이 작품은 크롬 확장 프로그램 "엔트리 가속기"에서만 움직입니다.\n화소마다 광선을 쏘아 그리는 작품이라, 엔트리만으로는 너무 느립니다.';
    tipN = 1;
  } else {
    if (pA + pB == 0.3) exact = 1;
    timerStart();
    i = 0;
    while (i < 65536) {
      rs = mod(rs * 16807, 2147483647);
      RBT.push(rs / 2147483647);
      i++;
    }
    i = 0;
    while (i < 1024) { CSN.push(cosd(i * 0.3515625)); SNN.push(sind(i * 0.3515625)); i++; }
    genCity();
    gridBuild();
    instBucket();
    gotoView(1);
    for (;;) {
      now = timer();
      rayReset();
      dt = now - last; last = now;
      if (dt > 0.1) dt = 0.1;
      moved = 0;
      // ---- keys ----
      sp = 14;
      if (key(16)) sp = 60;
      mvx = 0; mvz = 0; mvy = 0;
      if (key(87)) mvz += 1;
      if (key(83)) mvz -= 1;
      if (key(68)) mvx += 1;
      if (key(65)) mvx -= 1;
      if (key(69)) mvy += 1;
      if (key(81)) mvy -= 1;
      if (mvx != 0 || mvz != 0 || mvy != 0) {
        camX += (fX * mvz + rX * mvx) * sp * dt;
        camY += (fY * mvz + mvy) * sp * dt;
        camZ += (fZ * mvz + rZ * mvx) * sp * dt;
        moved = 1;
      }
      if (key(37)) { yaw -= 70 * dt; moved = 1; }
      if (key(39)) { yaw += 70 * dt; moved = 1; }
      if (key(38)) { pitch += 50 * dt; moved = 1; }
      if (key(40)) { pitch -= 50 * dt; moved = 1; }
      if (mouseDown()) {
        if (mDown == 1) {
          if (mouseX() != mX || mouseY() != mY) {
            yaw += (mouseX() - mX) * 0.3; pitch += (mouseY() - mY) * 0.3;
            moved = 1;
          }
        }
        mDown = 1; mX = mouseX(); mY = mouseY();
      } else mDown = 0;
      if (pitch > 88) pitch = 88;
      if (pitch < -88) pitch = -88;
      if (camY < 0.4) camY = 0.4;
      if (camY > 900) camY = 900;
      M_EDGE(e, 49, 1); if (e == 1) { resI = 1; moved = 1; }
      M_EDGE(e, 50, 2); if (e == 1) { resI = 2; moved = 1; }
      M_EDGE(e, 51, 3); if (e == 1) { resI = 3; moved = 1; }
      M_EDGE(e, 52, 4); if (e == 1) { resI = 4; moved = 1; }
      M_EDGE(e, 90, 5); if (e == 1) { if (userD > 0) userD--; moved = 1; }
      M_EDGE(e, 88, 6); if (e == 1) { if (userD < 32) userD++; moved = 1; }
      M_EDGE(e, 84, 7); if (e == 1) { tod++; if (tod > 2) tod = 0; moved = 1; }
      M_EDGE(e, 67, 8); if (e == 1) { view++; if (view > VP.length / 5) view = 1; gotoView(view); moved = 1; }
      M_EDGE(e, 32, 10); if (e == 1) { carsOn = 1 - carsOn; moved = 1; }
      M_EDGE(e, 72, 11); if (e == 1) { helpOn++; if (helpOn > 2) helpOn = 0; lastHud = -1; }
      if (tod != todSet) { setTime(tod); todSet = tod; }
      if (redo == 1) { redo = 0; stillOk = 0; }
      if (moved == 1) idle = 0; else idle += dt;
      if (idle < 0.15 || carsOn == 1) {
        // ---- moving: a picture for this frame ----
        carT += dt;
        if (mvRound == 0) {
          // a new one: the world and the eye as they are now
          driveCars(carT);
          instBucket();
          wt += carT; carT = 0;
          camBasis();
          eyeX = camX; eyeY = camY; eyeZ = camZ;
          maxD = userD;
          if (maxD > 3) maxD = 3;
          tMin = 0.05; lampSh = 0;
          moveStart(lv * 16, lv * 9);
          mvT = 0;
        }
        t0 = timer();
        moveWork(now + FRAME);
        mvT += timer() - t0;
        if (mvRound == 0) {
          if (mvT > 0) {
            ema = ema * 0.7 + mvT * 1000 / (lv * lv * 144) * 0.3;
            // how large the next one can be: one that is done in a frame
            ideal = Math.sqrt(FRAME * 880 / (ema * 144));
            if (ideal < lv - 0.2) lv = Math.floor(ideal);
            else if (ideal > lv + 1.3) lv = Math.floor(ideal - 0.3);
          }
          if (lv < 6) lv = 6;
          if (lv > 60) lv = 60;
          if (now > shownAt) rateA = rateA * 0.8 + 0.2 / (now - shownAt);
          shownAt = now;
        }
        stillOk = 0; wasLive = 1;
        if (now - lastHud > 0.3) { hud(1, Math.round(rateA)); lastHud = now; }
      } else {
        // ---- the resting picture ----
        if (stillOk == 0) {
          mvRound = 0; carT = 0;
          camBasis();
          eyeX = camX; eyeY = camY; eyeZ = camZ;
          maxD = userD; tMin = 0.012; lampSh = 1;
          stillStart(RW[resI], RH[resI]);
          stillOk = 1;
        }
        // (a showing now and then while it is being made: the larger the picture, the less often)
        if (stPhase >= 1 && stPhase <= 3 && prY < 0 && stShow == 0) { if (now - stShown > 0.12 + stW * stH / 2600000) stShow = 1; }
        stillWork(now + FRAME);
        if (now - lastHud > 0.3 || wasLive == 1) { hud(0, 0); lastHud = now; wasLive = 0; }
      }
    }
  }
});

on('start', 'hud', function () {
  let seen = 0;
  for (;;) {
    if (hudN != seen) { seen = hudN; write(hudT); }
  }
});

on('start', 'hud2', function () {
  let seen = 0;
  for (;;) {
    if (hudN != seen) { seen = hudN; write(hudT); }
  }
});

on('start', 'tip', function () {
  let seen = 0;
  for (;;) {
    if (tipN != seen) { seen = tipN; write(tipT); show(); }
  }
});

on('key:49', 'main', function () { keyHit(1); });
on('key:50', 'main', function () { keyHit(2); });
on('key:51', 'main', function () { keyHit(3); });
on('key:52', 'main', function () { keyHit(4); });
on('key:90', 'main', function () { keyHit(5); });
on('key:88', 'main', function () { keyHit(6); });
on('key:84', 'main', function () { keyHit(7); });
on('key:67', 'main', function () { keyHit(8); });
on('key:32', 'main', function () { keyHit(10); });
on('key:72', 'main', function () { keyHit(11); });
