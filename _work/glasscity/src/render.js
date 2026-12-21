// ============================================================
// The pictures.
//
// While the game runs, a whole picture is made for every frame, with as few pixels as it takes to
// keep the pace (the screen stretches it), and the small map is drawn into its corner. In the
// photo mode the world stands still: the picture is made at the chosen size, first one pixel of
// every 4 x 4, then of every 2 x 2, then all of them, and after that sample upon sample is added
// to every pixel for as long as the eye rests.
//
// The accelerator's screen: the list $SCREEN holds a pixel an item (red * 65536 + green * 256 +
// blue), $SCREEN_W and $SCREEN_H say how many, and changing $SCREEN_FRAME shows it.
// ============================================================
let $ACCEL = 0;
let $SCREEN = [];
let $SCREEN_W = 0, $SCREEN_H = 0, $SCREEN_FRAME = 0;
// the pointer: 1 holds it (a click on the stage gives it), and how far it moved in the frame
let $M_LOCK = 0, $DELTA_X = 0, $DELTA_Y = 0;
// the mouse's buttons that are down: 1 the left, 2 the right, 4 the middle (added up)
let $M_BUTTONS = 0;

// what every pixel has gathered (the sum of its samples) and how many samples a row has
let ACR = [], ACG = [], ACB = [], ROWN = [];
// a moving picture's pixels that got a ray: their shades and what they show
let MVR = [], MVG = [], MVB = [], MVI = [];
// 256 x 256 random numbers from 0 to 1, laid over the picture like tiles
let RBT = [];
// the sizes of a resting picture
let RW = [480, 960, 1280, 1920], RH = [270, 540, 720, 1080];

let camX = 0, camY = 0, camZ = 0, yaw = 0, pitch = 0;
// the eye of the picture in the making
let eyeX = 0, eyeY = 0, eyeZ = 0;
let fX = 1, fY = 0, fZ = 0, rX = 0, rZ = 1, uX = 0, uY = 1, uZ = 0;
// half the picture's width, one step away from the eye (wider the faster the player drives)
let tanH = 0.72;
let stW = 0, stH = 0, stPhase = 0, stY = 0, stX = -1, stN = 0, stShow = 0, prY = -1, stShown = 0;
let mvW = 0, mvH = 0, mvRound = 0, mvY = 0;
// rays of the picture in the making (those of its second round), and of the last picture: all, and per pixel
let mvRays = 0, rayPic = 0, rayShare = 0;
// two pixels are nearly of one colour: the three shades differ by less than this in all
let nearC = 40;
// samples a pixel at most (a test sets it to stop at a known picture)
let stMax = 4096;

const WC = 3;            // what the first, plain picture counts for among the samples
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

// ---------------- the game's pictures ----------------
// the ray through pixel (X, Y) of a picture mvW wide -> cr cg cb, shades of the screen (0 to 255, not yet whole)
function M_SHOOT(X, Y) {
  v = tv - (Y + 0.5) * px; u = (X + 0.5) * px - tanH;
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
    if (Math.abs(MVR[a] - MVR[b]) + Math.abs(MVG[a] - MVG[b]) + Math.abs(MVB[a] - MVB[b]) < nearC) {
      ok = 1;
      cr = (MVR[a] + MVR[b]) * 0.5; cg = (MVG[a] + MVG[b]) * 0.5; cb = (MVB[a] + MVB[b]) * 0.5;
    }
  }
}

// what the ray of the pixel at i has just learnt of the light there, kept for its neighbours
function M_KEEP(i) {
  MVR[i] = cr; MVG[i] = cg; MVB[i] = cb; MVI[i] = hitId;
  MSV[i] = OUT[4]; MRW[i] = OUT[5]; MRR[i] = OUT[6]; MRG[i] = OUT[7]; MRB[i] = OUT[8];
}

// A picture is made in three rounds.
//   1  Every fourth pixel of every fourth row gets a ray, with all that follows from it: a ray
//      towards the sun, and the mirrored ray where the thing mirrors.
//   2  The other pixels with even numbers in the even rows get a ray each, so nothing two pixels
//      wide is missed. But whether the sun reaches the place and what its mirror shows they take
//      from the two (or four) pixels of the first round around them, where those show the same
//      thing and agree; only where they do not, the pixel asks with rays of its own.
//   3  A pixel between two (or four) of those that show the same thing in nearly the same colour
//      gets their mean; where they differ it gets a ray, and the light is handed on as in round 2.
// So edges stay sharp, plain stretches cost a quarter, and shadows and mirrors are worked out for
// a sixteenth of the pixels and wherever something changes. The corner where the small map goes
// (the columns before mmW of the rows from mmY on; mmW is a multiple of 4, mmY one more than one)
// gets no rays.
// Through the rifle's glass only its round is seen: a row's pixels from x to we, a little past
// the round on both sides (the rounds after the first look at their neighbours); OFF: where the
// row's own pixels begin
function M_CHORD(OFF) {
  k = y - Math.floor(mvH / 2);
  tc = (mvH * 0.47 + 9) * (mvH * 0.47 + 9) - k * k;
  if (tc <= 0) x = w;
  else {
    tc = Math.sqrt(tc);
    k = Math.floor((w / 2 - tc) / 4) * 4;
    if (k > x) x = k + OFF;
    k = Math.floor((w / 2 + tc) / 4) * 4 + 4;
    if (k < we) we = k;
  }
}

function moveRowA(ay) {
  let y = ay * 1, w = mvW;
  let px = 2 * tanH / w, tv = tanH * mvH / w;
  let x = 0, i = 0, v = 0, u = 0, dx = 0, dy = 0, dz = 0, k = 0, tc = 0, cr = 0, cg = 0, cb = 0, we = w;
  if (y >= mmY) x = mmW;
  if (scOn == 1) { M_CHORD(0); }
  i = y * w + x + 1;
  hA = 0; hB = 0; hC = 0; hD = 0;
  while (x < we) {
    M_SHOOT(x, y);
    M_KEEP(i);
    $SCREEN[i] = (Math.floor(cr + 0.5) * 256 + Math.floor(cg + 0.5)) * 256 + Math.floor(cb + 0.5);
    x += 4; i += 4;
  }
}

function moveRowB(ay) {
  let y = ay * 1, w = mvW, h = mvH;
  let px = 2 * tanH / w, tv = tanH * h / w;
  let x = 0, i = 0, v = 0, u = 0, dx = 0, dy = 0, dz = 0, k = 0, tc = 0, cr = 0, cg = 0, cb = 0, w2 = w * 2, low = 0, n = 0, we = w;
  if (y >= mmY) x = mmW;
  if (scOn == 1) { M_CHORD(0); }
  if (mod(y, 4) == 0) {
    // between two of the first round, left and right
    x += 2;
    while (x < we) {
      i = y * w + x + 1;
      hA = i - 2; hB = 0; hC = 0; hD = 0;
      if (x + 2 < w) hB = i + 2;
      M_SHOOT(x, y);
      M_KEEP(i);
      $SCREEN[i] = (Math.floor(cr + 0.5) * 256 + Math.floor(cg + 0.5)) * 256 + Math.floor(cb + 0.5);
      x += 4; n++;
    }
  } else {
    // between two of the first round, above and below; or between four, in the middle
    if (y + 2 < h) low = 1;
    while (x < we) {
      i = y * w + x + 1;
      hA = i - w2; hB = 0; hC = 0; hD = 0;
      if (mod(x, 4) == 0) {
        if (low == 1) hB = i + w2;
      } else {
        hA = i - w2 - 2;
        if (x + 2 < w) hB = i - w2 + 2;
        if (low == 1) {
          hC = i + w2 - 2;
          if (x + 2 < w) hD = i + w2 + 2;
        }
      }
      M_SHOOT(x, y);
      M_KEEP(i);
      $SCREEN[i] = (Math.floor(cr + 0.5) * 256 + Math.floor(cg + 0.5)) * 256 + Math.floor(cb + 0.5);
      x += 2; n++;
    }
  }
  mvRays += n;
}

function moveRowC(ay) {
  let y = ay * 1, w = mvW, h = mvH;
  let px = 2 * tanH / w, tv = tanH * h / w;
  let odd = mod(y, 2);
  let x = 1 - odd, i = 0, v = 0, u = 0, dx = 0, dy = 0, dz = 0, k = 0, tc = 0, cr = 0, cg = 0, cb = 0, ok = 0, a = 0, b = 0, n = 0, we = w;
  if (y >= mmY) x += mmW;
  if (scOn == 1) { M_CHORD(1 - odd); }
  while (x < we) {
    i = y * w + x + 1;
    ok = 0;
    hA = 0; hB = 0; hC = 0; hD = 0;
    if (odd == 0) {
      hA = i - 1;
      if (x + 1 < w) { a = i - 1; b = i + 1; hB = b; M_PAIR(a, b); }
    } else if (mod(x, 2) == 0) {
      hA = i - w;
      if (y + 1 < h) { a = i - w; b = i + w; hB = b; M_PAIR(a, b); }
    } else {
      hA = i - w - 1;
      if (x + 1 < w) hB = i - w + 1;
      if (y + 1 < h) {
        hC = i + w - 1;
        if (x + 1 < w) {
          hD = i + w + 1;
          a = hA; b = hD;
          M_PAIR(a, b);
          if (ok == 1) {
            ok = 0;
            tc = cr; u = cg; v = cb;
            a = hB; b = hC;
            if (MVI[a] == MVI[hA]) { M_PAIR(a, b); }
            if (ok == 1) { cr = (cr + tc) * 0.5; cg = (cg + u) * 0.5; cb = (cb + v) * 0.5; }
          }
        }
      }
    }
    if (ok == 0) { M_SHOOT(x, y); n++; }
    $SCREEN[i] = (Math.floor(cr + 0.5) * 256 + Math.floor(cg + 0.5)) * 256 + Math.floor(cb + 0.5);
    x += 1 + (1 - odd);
  }
  mvRays += n;
}

// Rain over the finished picture: short slanting strokes, other ones in every picture
function rainDraw() {
  let w = mvW, h = mvH, n = Math.floor(rain * w * h / 420), s = mod(frameN * 7919, 65521) + 1;
  let x = 0, y = 0, len = 0, i = 0, v = 0, r = 0, g = 0, b = 0, k = 0, j = 0, lmax = Math.floor(h / 30) + 2, a = 0.07 + 0.11 * dayK;
  while (k < n) {
    s = mod(s * 75, 65537);
    x = mod(s, w);
    s = mod(s * 75, 65537);
    y = mod(s, h);
    len = 2 + mod(Math.floor(s / 7), lmax);
    j = 0;
    while (j < len) {
      if (y + j < h && x >= 0) {
        i = (y + j) * w + x + 1;
        v = $SCREEN[i];
        r = Math.floor(v / 65536); g = mod(Math.floor(v / 256), 256); b = mod(v, 256);
        r = Math.floor(r + (225 - r) * a); g = Math.floor(g + (232 - g) * a); b = Math.floor(b + (245 - b) * a);
        $SCREEN[i] = (r * 256 + g) * 256 + b;
      }
      j++;
      if (mod(j, 3) == 0) x--;
    }
    k++;
  }
}

// amap: 1 leaves the corner for the small map
function moveStart(aw, ah, amap) {
  let w = aw * 1, h = ah * 1;
  while ($SCREEN.length < w * h) $SCREEN.push(0);
  while (MVR.length < w * h) { MVR.push(0); MVG.push(0); MVB.push(0); MVI.push(0); MSV.push(2); MRW.push(0); MRR.push(0); MRG.push(0); MRB.push(0); }
  mvW = w; mvH = h; mvRound = 1; mvY = 0; mvRays = 0;
  pixA = 2 * tanH / w;
  if (amap * 1 == 1) {
    mmS = 4 * Math.floor(h * 0.07); mmW = mmS + 4;
    mmY = h - mmW;
    mmY = mmY - mod(mmY - 1, 4);
    mmPP = 220 / mmS;
  } else { mmS = 0; mmW = 0; mmY = 100000; }
}

// Works on the picture until the timer shows `until`; mvRound is 0 when the picture is shown.
// (A picture that is not done in a frame goes on in the next: with "Entry arithmetic" it takes several.)
function moveWork(until) {
  let go = 1, rows = 0;
  while (go == 1) {
    if (mvRound == 1) {
      moveRowA(mvY);
      mvY += 4;
      if (mvY >= mvH) { mvRound = 2; mvY = 0; }
    } else if (mvRound == 2) {
      moveRowB(mvY);
      mvY += 2;
      if (mvY >= mvH) { mvRound = 3; mvY = 0; }
    } else {
      moveRowC(mvY);
      mvY++;
      if (mvY >= mvH) {
        mvRound = 0; go = 0;
        hA = 0; hB = 0; hC = 0; hD = 0;
        rayPic = mvRays + mvW * mvH / 16; rayShare = rayPic / (mvW * mvH);
        if (rain > 0.02) rainDraw();
        if (gMode == 1) gunDraw();
        if (mmS > 0) { marksNow(); miniDraw(tgX, tgZ); }
        $SCREEN_W = mvW; $SCREEN_H = mvH;
        $SCREEN_FRAME += 1;
      }
    }
    rows++;
    if (timer() >= until || rows >= mvH * 2) go = 0;
  }
}

// ---------------- the photo mode's resting picture ----------------
function stillStart(aw, ah) {
  let w = aw * 1, h = ah * 1;
  let n = w * h, y = 1;
  while (ACR.length < n) { ACR.push(0); ACG.push(0); ACB.push(0); }
  while ($SCREEN.length < n) $SCREEN.push(0);
  while (ROWN.length < h) ROWN.push(0);
  while (y <= h) { ROWN[y] = WC; y++; }
  stW = w; stH = h; stPhase = 0; stY = 1; stX = -1; stN = 0; stShow = 0; prY = -1; stShown = timer();
  hA = 0; hB = 0; hC = 0; hD = 0;
  pixA = 2 * tanH / w;
}

// The plain picture's row y: the pixels x0, x0 + xs, ... Each is written to a square of bs x bs
// pixels in which it lies at (bo, bo), so that the picture is whole at every stage.
// A row may take longer than a frame has: the clock is looked at every few pixels, and stX says
// where to go on (-1 when the row is done).
function cleanRow(ay, ax0, axs, abs, abo, auntil) {
  let y = ay * 1, x0 = ax0 * 1, xs = axs * 1, bs = abs * 1, bo = abo * 1, until = auntil * 1;
  let px = 2 * tanH / stW, tv = tanH * stH / stW;
  let v = tv - (y + 0.5) * px, u = 0.5 * px - tanH;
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
  let px = 2 * tanH / stW, tv = tanH * stH / stW;
  let x = stX, i = 0, rbase = mod(y, 256) * 256 + 1, xm = 0;
  let rb = 0, jx = 0, jy = 0, u = 0, v = 0, dx = 0, dy = 0, dz = 0, k = 0, n = 0, go = 1;
  if (x < 0) x = 0;
  i = y * stW + x + 1; xm = mod(x, 256);
  while (go == 1) {
    rb = RBT[rbase + xm];
    // where in the pixel
    M_QR(jx, 17, 0.6180339887);
    M_QR(jy, 59, 0.3247179572);
    u = (x + jx) * px - tanH; v = tv - (y + jy) * px;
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

// Works on the resting picture until the timer shows `until`. A showing (stShow = 1 asks for one)
// is work like the rest, a row at a time: prY is its next row, -1 when none is under way.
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
    rows++;
    if (timer() >= until || rows >= stH * 2) go = 0;
  }
}
