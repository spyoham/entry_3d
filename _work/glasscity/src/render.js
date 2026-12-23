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
// what the grid's rays have met (see hitId)
let MVI = [];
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
let FRAME = 0.0128;     // seconds of work in a frame (of a sixtieth of a second; see SPEED in build.mjs)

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
// Most of a picture is what the last one showed, seen from a step farther on. So a pixel first looks
// there: PXS holds, for this picture and for the last (PXH items farther on, by turns), what each
// pixel shows as one number - its colour (24 bits), for how many pictures that may still be kept (5),
// where in the pixel the ray went through (4 and 4, in sixteenths) and how near the place is (16:
// 1 / its depth) - and with that the place can be seen again from the new eye. A sample is a ray's: it
// moves over the screen with its place, it is never blended or smeared.
//   1  Every fourth pixel of every fourth row (the grid; it moves by some pixels from picture to picture,
//      so that every pixel is looked at anew within sixteen) gets a ray, with all that follows from
//      it: a ray towards the sun, and the mirrored ray where the thing mirrors. What it finds is compared
//      with what the last picture had there: where they disagree (a shadow or a car has moved, a light
//      has changed, or the place was not in sight) the four squares round it are made anew.
//   2  Every other pixel looks for a sample of the last picture that has come to lie in it. Finding none,
//      it gets a ray if both its numbers in the grid are even, so nothing two pixels wide is missed;
//      whether the sun reaches the place and what its mirror shows it takes from the grid's rays round it,
//      where those met the same thing and agree.
//   3  What is still missing is the mean of its neighbours, where they are alike, or gets a ray.
// The picture has a margin (4 pixels and more), so that every pixel has all its neighbours.
const PXH = 2621440, WQ = 32767, R24 = 1 / 16777216, R29 = 1 / 536870912, R37 = 1 / 137438953472, RWQ = 1 / 32767;
let tolA = 0.5, tolB = 0.95;
let PXS = [];
// this picture's size with its margin, the last one's; where each begins in PXS; the grid: its first pixel, columns, rows
let pBW = 0, pBH = 0, oBW = 0, oBH = 0, cb = 0, ob = 0, gOX = 0, gOY = 0, gNC = 0, gNR = 0, picN = 0, dth = 0;
// gSt: the grid's step in pixels (even): 4, wider in a large picture (gStp: the tests may say)
let gSt = 4, gStp = 0, bldT = 6.5;
// the grid's rays: how near (as in PXS), 1 where the last picture shows something else, 2 where it is of no use at all, how far from here the place was in it
// GPU: how many pixels of the square to the right of and below the ray are still missing after the second round
let GPW = [], GPN = [], GPX = [], GPY = [], GPO = [], GPU = [];
// the eyes of this picture and the last: place, forward, right, up, tanH, pixA, height; and how a pixel of the one is
// found in the other (camMap)
let CAM = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
let CMF = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
// a handle for the tests: 1: every pixel gets its own ray and shares nothing
let lfD = 16777216, refM = 0, meanL = 5, mirL = 0.25;

function camDot(aa, ab) {
  let a = aa * 1, b = ab * 1;
  return CAM[a] * CAM[b] + CAM[a + 1] * CAM[b + 1] + CAM[a + 2] * CAM[b + 2];
}
// From the pixel (X, Y) of the eye at CAM[af + 1] .., whose place is at the nearness w, to the pixel of the eye at CAM[at + 1] ..:
// (n1 + n2 X + n3 Y + n4 w) are, from CMF[ao + 1] on: the depth, and the two numbers of the pixel, both times the depth
function camMap(af, at, ao) {
  let f = af * 1, t = at * 1, o = ao * 1, j = 0, a = 0, d = 0, e = 0, p = CAM[f + 14], m = 0 - 3.5 * p - CAM[f + 13], n = (CAM[f + 15] / 2 + 3.5) * p, q = CAM[t + 14];
  while (j < 3) {
    a = t + 4 + 3 * j; d = camDot(f + 7, a); e = camDot(f + 10, a);
    CMF[o + 1] = camDot(f + 4, a) + m * d + n * e; CMF[o + 2] = p * d; CMF[o + 3] = 0 - p * e;
    CMF[o + 4] = camDot(f + 1, a) - camDot(t + 1, a);
    j++; o += 4;
  }
  j = 1; o -= 12;
  while (j <= 4) {
    d = CMF[o + j];
    CMF[o + 4 + j] = CMF[o + 4 + j] / q + (CAM[t + 13] / q + 3.5) * d;
    CMF[o + 8 + j] = (CAM[t + 15] / 2 + 3.5) * d - CMF[o + 8 + j] / q;
    j++;
  }
}

// how bright (0 to 255) the light a is on the screen
function tone(a) {
  let k = a * expo;
  return TL[Math.floor(k / (1 + k) * 4095) + 1];
}

// The ray through the pixel (X, Y), PXS's item i. (hA .. hD: the grid's rays round it, hP .. hS their weights)
function shoot(ai, ax, ay) {
  let i = ai * 1, X = ax * 1, Y = ay * 1, u = (X - 3.5) * pixA - tanH, v = (mvH * 0.5 - Y + 3.5) * pixA, dx = fX + uX * v + rX * u, dy = fY + uY * v, dz = fZ + uZ * v + rZ * u;
  let k = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz), c = 0, w = 0, off = 0;
  // (no rays under the small map, nor outside the rifle's glass)
  if (Y - 4 >= mmY && X - 4 < mmW) off = 1;
  if (scOn == 1) { u = X - 4 - mvW * 0.5; v = Y - 4 - mvH * 0.5; if (u * u + v * v > (mvH * 0.47 + 3) * (mvH * 0.47 + 3)) off = 1; }
  // (every pixel leaves its own numbers behind: a thread must not find those of another one's)
  if (off == 1) { PXS[i] = 0; hitId = -999999; lifeT = 0; OUT[4] = 2; OUT[5] = 0; OUT[6] = 0; OUT[7] = 0; OUT[8] = 0; }
  else {
    radiance(eyeX, eyeY, eyeZ, dx * k, dy * k, dz * k, 0, 0, 0);
    w = Math.floor(WQ / (hitT * k) + 0.5);
    if (w > 65535) { w = 65535; lifeT = 0; }
    c = (Math.floor(tone(OUT[1]) + 0.5) * 256 + Math.floor(tone(OUT[2]) + 0.5)) * 256 + Math.floor(tone(OUT[3]) + 0.5);
    PXS[i] = (((w * 16 + 8) * 16 + 8) * 32 + lifeT) * 16777216 + c;
    if (X >= 4 && X < mvW + 4 && Y >= 4 && Y < mvH + 4) $SCREEN[(Y - 4) * mvW + X - 3] = c;
  }
}

// ---------------- the picture made by the graphics card ----------------
// The accelerator turns the loops of a function whose name begins with $GPU into a program for the graphics card
// (its v1.12): every pixel is worked out by itself, all of them at once. So there is nothing here of what the
// pixels hand on to one another or take over from the last picture: each has a ray of its own with all that
// follows from it. (What the rays need no more is told by the numbers given right before the loop: picG, hA .. hD, and the
// mode 0 of radiance.) Without the card these blocks run as any others do, and are slow: main.js asks for
// a whole picture only when $GPU_STATE is 2.
// gpN: rays a pixel (1, 2, 4 or 8), at the places GSY in it: the mean of their colours is an edge without steps.
let $GPU_STATE = 0, gpN = 1;
let GSY = [0.5, 0.25, 0.75, 0.375, 0.875, 0.125, 0.625, 0.4375, 0.8125, 0.1875, 0.5625, 0.9375, 0.3125, 0.6875, 0.0625];
function $GPU_picture(aw, ah) {
  let w = aw * 1, h = ah * 1, x = 0, y = 0, u = 0, v = 0, dx = 0, dy = 0, dz = 0, k = 0, c = 0, s = 0, n = gpN, r = 0, g = 0, b = 0, p = pixA;
  picG = 1; hA = 0; hB = 0; hC = 0; hD = 0;
  // (what a ray stands for is that much narrower)
  pixA = p / Math.sqrt(n);
  while (y < h) {
    x = 0;
    while (x < w) {
      // (what radiance leaves behind for some rays only: no pixel is to find another one's)
      hitId = 0; hitT = 0; lifeT = 0; hitP = 0; hitK = 0;
      // (no rays under the small map, nor outside the rifle's glass)
      s = 0; r = 0; g = 0; b = 0;
      if (y >= mmY && x < mmW) s = n;
      if (scOn == 1) { u = x - w * 0.5; v = y - h * 0.5; if (u * u + v * v > h * h * 0.2209) s = n; }
      while (s < n) {
        u = (x + (s + 0.5) / n) * p - tanH; v = (h * 0.5 - y - GSY[n + s]) * p;
        dx = fX + uX * v + rX * u; dy = fY + uY * v; dz = fZ + uZ * v + rZ * u;
        k = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);
        radiance(eyeX, eyeY, eyeZ, dx * k, dy * k, dz * k, 0, 0, 0);
        r += tone(OUT[1]); g += tone(OUT[2]); b += tone(OUT[3]);
        s++;
      }
      c = (Math.floor(r / n + 0.5) * 256 + Math.floor(g / n + 0.5)) * 256 + Math.floor(b / n + 0.5);
      x++;
      $SCREEN[y * w + x] = c;
    }
    y++;
  }
  // (nobody asks what the last pixel has left there: the card need not say it)
  picG = 0; hitId = 0; hitT = 0; lifeT = 0; hitP = 0; hitK = 0; pixA = p;
}

// Whether the pictures are to come from the card: gpOn is the player's wish (the key U), gpS how it stands: 0 not asked for
// yet, 1 being got ready, 2 the card draws, 3 it cannot. While the program for the card is being made (half a minute
// or so; Chrome keeps it as long as it is open) the picture comes from the processor as before.
let gpOn = 0, gpS = 0, gpT = 0, lvC = 10;
function gpuSet(aon) {
  gpOn = aon * 1;
  if (gpS == 2) { lv = lvC; ema = 0.003; }
  gpS = gpOn; gpT = 0;
}
// is the next picture the card's? (the size is that of the picture, but while nothing is ready the function is only asked
// for a tiny one, now and then: that is what makes the accelerator turn it into a program, and compare what comes out)
function gpuReady() {
  let k = 0;
  if (gpS == 1) {
    if (timer() > gpT) {
      gpT = timer() + 0.7;
      pixA = 2 * tanH / 16; mmY = 100000; gpN = 1;
      $GPU_picture(16, 9);
      if ($GPU_STATE == 0) { gpS = 3; say2('그래픽 카드로 그릴 수 없습니다', '엔트리 가속기 1.12 이상 · JS 연산 · WebGL 켬이 필요합니다', 5); }
      else if ($GPU_STATE == 2) { gpS = 2; lvC = lv; lv = 40; gpMs = 8; say2('이제 그래픽 카드로 그립니다', 'U 끄기 · K L 화질', 3); }
    }
  } else if (gpS == 2) {
    k = 1;
    if ($GPU_STATE != 2) { gpS = 1; k = 0; lv = lvC; ema = 0.003; }
  }
  return k;
}
// the whole picture from the card: lv is its size, amap 1 with the small map
function gpuPic(amap) {
  picOk = 0;
  moveStart(lv * 16, lv * 9, amap);
  $GPU_picture(mvW, mvH);
  mvRound = 0; picOk = 0;
  rayPic = mvW * mvH; rayShare = 1;
  picShow();
}

// how far apart two colours are (the three differences added up)
function colD(aa, ab) {
  let a = aa * 1, b = ab * 1, a1 = Math.floor(a / 65536), b1 = Math.floor(b / 65536), a2 = Math.floor(a / 256), b2 = Math.floor(b / 256);
  return Math.abs(a1 - b1) + Math.abs(a2 - a1 * 256 - b2 + b1 * 256) + Math.abs(a - a2 * 256 - b + b2 * 256);
}

// the first round: the grid's row r
let sprT = 60;
function moveRowA(ar) {
  let r = ar * 1, Y = gOY + gSt * r, c = 0, g = r * gNC + 1, X = gOX, i = cb + Y * pBW + X + 1, s = 0, col = 0, w = 0, z = 0, px = 0, py = 0, ok = 0, q = 0, n = 0, e = 0;
  hA = 0; hB = 0; hC = 0; hD = 0;
  while (c < gNC) {
    shoot(i, X, Y);
    MVI[g] = hitId; MSV[g] = OUT[4]; MRW[g] = OUT[5]; MRR[g] = OUT[6]; MRG[g] = OUT[7]; MRB[g] = OUT[8];
    s = PXS[i]; e = Math.floor(s * R24); col = s - e * 16777216; w = Math.floor(e / 8192) * RWQ;
    GPW[g] = w; GPO[g] = w;
    ok = 2;
    // (in the margin nothing is missed)
    if (X < 4 || X > mvW + 3 || Y < 4 || Y > mvH + 3) { if (oBW > 0) ok = 0; }
    if (oBW > 0 && lifeT > 0 && s > 0) {
      z = CMF[13] + CMF[14] * X + CMF[15] * Y + CMF[16] * w;
      if (z > 0.0001) {
        z = 1 / z;
        px = (CMF[17] + CMF[18] * X + CMF[19] * Y + CMF[20] * w) * z; py = (CMF[21] + CMF[22] * X + CMF[23] * Y + CMF[24] * w) * z; w = w * z;
        GPX[g] = px - X; GPY[g] = py - Y; GPO[g] = w;
        px = Math.floor(px + 0.5); py = Math.floor(py + 0.5);
        if (px > 0 && px < oBW - 1 && py > 0 && py < oBH - 1) {
          q = ob + py * oBW + px + 1; n = 0;
          if (ok == 2) ok = 1;
          while (n < 5) {
            s = PXS[q];
            if (s >= 0) {
              e = Math.floor(s / 16777216); z = Math.floor(e / 8192) / WQ;
              if (Math.abs(z - w) < 0.1 * w + 0.0003) { if (colD(col, s - e * 16777216) < sprT) { ok = 0; n = 9; } }
            }
            n++;
            if (n == 1) q -= 1; else if (n == 2) q += 2; else if (n == 3) q -= 1 + oBW; else q += 2 * oBW;
          }
        }
      }
    }
    GPN[g] = ok;
    c++; g++; X += gSt; i += gSt;
  }
}

// The second round, the squares of the grid's row r.
// Where the four rays round a square met one even surface, how far each of its pixels has moved lies between
// what those four have moved: no more has to be worked out for them. (seek does the others)
let sDX = 0, sDY = 0, flT = 0.03;
// (of the sample that was found: its item in PXS, and how far it lies from the pixel's middle)
let sQ = 0, sEX = 0, sEY = 0;
function moveRowB(ar) {
  let r = ar * 1, nc = gNC, c = 0, g = r * nc + 1, h = g + nc, bw = pBW, obw = oBW, X0 = gOX, Y0 = gOY + gSt * r, rg = 1 / gSt, m1 = gSt + 2, fx = 0, fy = 0, i = 0, i0 = 0, out = 0, nr = 0, kind = 0, k = 0, m = 0;
  let nA = GPN[g], nB = 0, nC = GPN[h], nD = 0, oA = GPO[g], oB = 0, oC = GPO[h], oD = 0, xA = GPX[g], xB = 0, xC = GPX[h], xD = 0, yA = GPY[g], yB = 0, yC = GPY[h], yD = 0, wA = GPW[g], wB = 0, wC = GPW[h], wD = 0;
  let px = 0, py = 0, pw = 0, po = 0, ix = 0, iy = 0, iw = 0, io = 0, lx = 0, ly = 0, tw = 0, s = 0, h1 = 0, low = 0, h2 = 0, ox = 0, oy = 0, ex = 0, ey = 0, u = 0, n = 0, qx = 0, qy = 0, fgX = 0, fgY = 0, fgW = 0, best = 0;
  let o = 0, vy = 0, x0 = 4 - X0, x1 = mvW + 3 - X0, w = mvW, q = 0, d = 0, e = 0, cr = 0, cg = 0, cb2 = 0, wa = 0, nu = 0;
  // (a life's step: with a wide grid only every other picture, for it takes longer until each pixel had its ray;
  // the one row in this picture, the next in the next, or every other picture would have twice the work)
  lfD = 16777216;
  if (gSt > 4 && mod(picN + r, 2) == 1) lfD = 0;
  sDX = xA; sDY = yA; sQ = 0; sEX = 0; sEY = 0;
  while (c < nc - 1) {
    g++; h++;
    nB = GPN[g]; nD = GPN[h]; oB = GPO[g]; oD = GPO[h]; xB = GPX[g]; xD = GPX[h]; yB = GPY[g]; yD = GPY[h]; wB = GPW[g]; wD = GPW[h];
    // kind: 0 nothing to be had from the last picture, 1 one surface, 2 an edge
    kind = 0;
    if (nA < 2 && nB < 2 && nC < 2 && nD < 2) {
      tw = (oA + oB + oC + oD) * flT + 0.0002; kind = 2;
      if (Math.abs(oA + oD - oB - oC) < tw && Math.abs(oA - oD) < tw * 6 && Math.abs(oB - oC) < tw * 6) {
        if (X0 + xA > 1 && X0 + xB < obw - m1 && X0 + xC > 1 && X0 + xD < obw - m1 && Y0 + yA > 1 && Y0 + yB > 1 && Y0 + yC < oBH - m1 && Y0 + yD < oBH - m1) kind = 1;
      }
      if (kind == 2) {
        fgW = wA; fgX = xA; fgY = yA;
        if (wB > fgW) { fgW = wB; fgX = xB; fgY = yB; }
        if (wC > fgW) { fgW = wC; fgX = xC; fgY = yC; }
        if (wD > fgW) { fgW = wD; fgX = xD; fgY = yD; }
        fgW = fgW * 0.85;
      }
      tw = tw * 0.8 * WQ;
    }
    // (wholly under the small map: nothing)
    if (Y0 >= mmY + 4 && X0 + gSt <= mmW + 4) kind = -1;
    fy = 0; i0 = cb + Y0 * bw + X0 + 1; nu = 0;
    while (fy < gSt) {
      vy = 0; o = (Y0 + fy - 4) * w + X0 - 3;
      if (Y0 + fy >= 4 && Y0 + fy < mvH + 4) vy = 1;
      if (kind == 1) {
        // (along this row of the square: where its pixels were, how near they were and are; and by how much each goes on)
        u = fy * rg;
        px = xA + (xC - xA) * u; ix = (xB + (xD - xB) * u - px) * rg + 1; px += X0;
        py = yA + (yC - yA) * u; iy = (yB + (yD - yB) * u - py) * rg; py += Y0 + fy;
        po = oA + (oC - oA) * u; io = (oB + (oD - oB) * u - po) * rg * WQ; po = po * WQ;
        pw = wA + (wC - wA) * u; iw = (wB + (wD - wB) * u - pw) * rg * WQ; pw = pw * WQ + dth;
      }
      fx = 0; i = i0; m = nA; k = nB;
      if (fy * 2 >= gSt) { m = nC; k = nD; }
      if (fy == 0) { fx = 1; i++; px += ix; py += iy; po += io; pw += iw; }
      while (fx < gSt) {
        out = -1;
        if (fx * 2 == gSt) m = k;
        if (m == 0 && kind == 1) {
          n = 0; best = tolB;
          while (n < 2) {
            n++;
            qx = Math.floor(px - lx + 0.5); qy = Math.floor(py - ly + 0.5);
            s = PXS[ob + qy * obw + qx + 1];
            if (s > 0) {
              h1 = Math.floor(s * R29); low = s - h1 * 536870912; h2 = Math.floor(h1 * 0.00390625); u = h1 - h2 * 256;
              ox = Math.floor(u * 0.0625); oy = (u - ox * 16) * 0.125 - 1; ox = ox * 0.125 - 1;
              lx = ox; ly = oy;
              if (low >= 16777216 && Math.abs(h2 - po) < tw) {
                ex = qx + ox - px; ey = qy + oy - py;
                u = Math.abs(ex);
                if (Math.abs(ey) > u) u = Math.abs(ey);
                if (u < best) {
                  out = ((Math.floor(pw) * 16 + Math.floor(ex * 8 + 8 + dth)) * 16 + Math.floor(ey * 8 + 8 + dth)) * 536870912 + low - lfD;
                  best = u; sEX = ex; sEY = ey; sQ = ob + qy * obw + qx + 1;
                  if (u < tolA) n = 2;
                }
              }
            } else { n = 2; lx = 0; ly = 0; }
          }
        }
        if (m == 0 && (kind == 2 || (kind == 1 && out < 0))) {
          if (kind == 2) out = seek(X0 + fx, Y0 + fy, fgX, fgY, fgW, sDX, sDY);
          if (out < 0 && kind == 1) out = seek(X0 + fx, Y0 + fy, sDX, sDY, 0, px - X0 - fx, py - Y0 - fy);
        }
        if (out >= 0) {
          PXS[i] = out;
          if (vy == 1 && fx >= x0 && fx <= x1) {
            // to the screen; when the sample does not lie in the pixel's middle, with some of its neighbour on the other side
            cr = out - Math.floor(out * R24) * 16777216;
            if (sEX > 0.2) M_SIDE(sQ - 1, sEX); else if (sEX < -0.2) M_SIDE(sQ + 1, 0 - sEX);
            if (sEY > 0.2) M_SIDE(sQ - obw, sEY); else if (sEY < -0.2) M_SIDE(sQ + obw, 0 - sEY);
            $SCREEN[o + fx] = cr;
          }
        } else if (kind >= 0) {
          if (mod(fx, 2) + mod(fy, 2) == 0) {
            hA = g - 1; hB = g; hC = h - 1; hD = h;
            hS = fx * fy * rg * rg; hQ = fx * rg - hS; hR = fy * rg - hS; hP = 1 - hQ - hR - hS;
            shoot(i, X0 + fx, Y0 + fy); nr++;
          } else { PXS[i] = -1; nu++; }
        } else PXS[i] = -1;
        fx++; i++; px += ix; py += iy; po += io; pw += iw;
      }
      fy++; i0 += bw;
    }
    nA = nB; nC = nD; oA = oB; oC = oD; xA = xB; xC = xD; yA = yB; yC = yD; wA = wB; wC = wD;
    GPU[g - 1] = nu;
    c++; X0 += gSt; x0 -= gSt; x1 -= gSt;
  }
  mvRays += nr;
}

// A sample of the last picture that has come to lie in the pixel (X, Y) of this one: looked for first at what lies
// (X + fx, Y + fy) there, as long as it is no farther than fw now, then from (dx, dy) on. Every sample found says how far off it
// has come to lie, and so where to look next. -> what to put into PXS, or -1; (sDX, sDY) how far that was
function seek(aX, aY, afx, afy, afw, adx, ady) {
  let X = aX * 1, Y = aY * 1, tx = afx * 1, ty = afy * 1, fw = afw * 1, n = 0, st = 1, best = tolB, qx = 0, qy = 0, s = 0, h1 = 0, h2 = 0, low = 0, u = 0, xs = 0, ys = 0, w = 0, z = 0, ex = 0, ey = 0, out = -1;
  while (n < 3) {
    n++;
    qx = Math.floor(X + tx + 0.5); qy = Math.floor(Y + ty + 0.5); s = -1;
    if (qx >= 0 && qx < oBW && qy >= 0 && qy < oBH) s = PXS[ob + qy * oBW + qx + 1];
    if (s > 0) {
      h1 = Math.floor(s * R29); low = s - h1 * 536870912; h2 = Math.floor(h1 * 0.00390625); u = h1 - h2 * 256;
      xs = Math.floor(u * 0.0625); ys = qy + (u - xs * 16) * 0.125 - 1; xs = qx + xs * 0.125 - 1; w = h2 * RWQ;
      z = 1 / (CMF[1] + CMF[2] * xs + CMF[3] * ys + CMF[4] * w);
      ex = (CMF[5] + CMF[6] * xs + CMF[7] * ys + CMF[8] * w) * z - X; ey = (CMF[9] + CMF[10] * xs + CMF[11] * ys + CMF[12] * w) * z - Y; w = w * z;
      tx = xs - ex - X; ty = ys - ey - Y;
      if (low >= 16777216 && z > 0 && w > fw) {
        u = Math.abs(ex);
        if (Math.abs(ey) > u) u = Math.abs(ey);
        if (u < best) {
          best = u;
          u = Math.floor(w * WQ + dth);
          if (u > 65535) u = 65535;
          out = ((u * 16 + Math.floor(ex * 8 + 8 + dth)) * 16 + Math.floor(ey * 8 + 8 + dth)) * 536870912 + low - lfD;
          sDX = tx; sDY = ty; sEX = ex; sEY = ey; sQ = ob + qy * oBW + qx + 1;
          if (best < tolA) { n = 3; st = 0; }
        }
      }
    } else n = 3;
    if (n == 3 && st == 1 && out < 0) { st = 0; n = 0; tx = adx * 1; ty = ady * 1; fw = -1; }
  }
  return out;
}

// the third round: what is still missing in the squares of the grid's row r
function moveRowC(ar) {
  let r = ar * 1, bw = pBW, g = r * gNC + 1, X0 = gOX, Y0 = gOY + gSt * r, Xc = 0, fx = 0, fy = 0, i = 0, i0 = 0, a = 0, b = 0, c = 0, d = 0, e = 0, n = 0, s = 0, ok = 0, sum = 0, wa = 0, wb = 0, cr = 0, cg = 0, nr = 0, lf = 0, end = g + gNC - 1;
  while (g < end) {
    if (GPU[g] > 0) {
      fy = 0; i0 = cb + Y0 * bw + X0 + 1;
      while (fy < gSt) {
        if (Y0 + fy >= 4 && Y0 + fy < mvH + 4) {
          fx = 0; i = i0;
          while (fx < gSt) {
            Xc = X0 + fx;
            if (PXS[i] < 0 && Xc >= 4 && Xc < mvW + 4) {
              ok = 0; lf = meanL;
              if (refM == 0) {
                if (mod(fy, 2) == 0) { a = i - 1; b = i + 1; }
                else if (mod(fx, 2) == 0) { a = i - bw; b = i + bw; }
                else { a = i - bw - 1; b = i + bw + 1; }
                M_PAIR(a, b);
                if (ok == 1 && mod(fy, 2) == 1 && mod(fx, 2) == 1) {
                  s = sum; a = i - bw + 1; b = i + bw - 1; ok = 0;
                  M_PAIR(a, b);
                  if (ok == 1) {
                    if (colD(s, sum) < nearC) {
                      e = Math.floor(s / 256); c = Math.floor(sum / 256); d = Math.floor(e / 256); n = Math.floor(c / 256);
                      sum = (Math.floor((d + n) / 2) * 256 + Math.floor((e - d * 256 + c - n * 256) / 2)) * 256 + Math.floor((s - e * 256 + sum - c * 256) / 2);
                    } else ok = 0;
                  }
                }
              }
              if (ok == 1) { PXS[i] = (((wa * 16 + 8) * 16 + 8) * 32 + lf) * 16777216 + sum; $SCREEN[(Y0 + fy - 4) * mvW + Xc - 3] = sum; }
              else {
                hA = g; hB = g + 1; hC = g + gNC; hD = hC + 1;
                hS = fx * fy / (gSt * gSt); hQ = fx / gSt - hS; hR = fy / gSt - hS; hP = 1 - hQ - hR - hS;
                if (refM == 1) { hA = 0; hB = 0; hC = 0; hD = 0; }
                shoot(i, Xc, Y0 + fy); nr++;
              }
            }
            fx++; i++;
          }
        }
        fy++; i0 += bw;
      }
    }
    g++; X0 += gSt;
  }
  mvRays += nr;
}
// the colour cr of a sample that lies A of a pixel off, mixed with that of the neighbour at Q
function M_SIDE(Q, A) {
  s = PXS[Q];
  if (s > 0) {
    u = Math.floor(s * R24); s = s - u * 16777216;
    // (alike in red and in green: nothing to be seen)
    d = s - cr;
    if (Math.abs(d) > bldT * 65536 || Math.abs(d - Math.floor(d * 0.0000152587890625 + 0.5) * 65536) > bldT * 256) {
      wa = A / (1 + A);
      // (what moves is not there any more)
      if (u - Math.floor(u * 0.03125) * 32 == 0) wa = 0;
      e = Math.floor(cr * 0.00390625); n = Math.floor(s * 0.00390625); u = Math.floor(e * 0.00390625); d = Math.floor(n * 0.00390625);
      cg = cr - e * 256; cb2 = s - n * 256; e -= u * 256; n -= d * 256;
      cr = (Math.floor(u + (d - u) * wa) * 256 + Math.floor(e + (n - e) * wa)) * 256 + Math.floor(cg + (cb2 - cg) * wa);
    }
  }
}
// do the pixels a and b show places alike, one as near as the other? -> ok, and their mean in sum
function M_PAIR(a, b) {
  c = PXS[a]; d = PXS[b];
  // (of something that moves: its mean is not kept either)
  if (c - Math.floor(c * R29) * 536870912 < 16777216) lf = 0;
  wa = Math.floor(c * R37); wb = Math.floor(d * R37);
  if (Math.abs(wa - wb) < 0.06 * wa + 8) {
    c = c - Math.floor(c * R24) * 16777216; d = d - Math.floor(d * R24) * 16777216;
    if (colD(c, d) < nearC) {
      ok = 1;
      e = Math.floor(c / 256); n = Math.floor(d / 256); cr = Math.floor(e / 256); cg = Math.floor(n / 256);
      sum = (Math.floor((cr + cg) / 2) * 256 + Math.floor((e - cr * 256 + n - cg * 256) / 2)) * 256 + Math.floor((c - e * 256 + d - n * 256) / 2);
    }
  }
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
let IMK = [], IMO = [], evM = 0;
function moveStart(aw, ah, amap) {
  let w = aw * 1, h = ah * 1, k = 1, s = 0, n = 0;
  while ($SCREEN.length < w * h) $SCREEN.push(0);
  while (PXS.length < 2 * PXH) PXS.push(-1);
  // the last picture's things step back (if it was done)
  oBW = 0;
  if (picOk == 1) { oBW = pBW; oBH = pBH; ob = cb; }
  cb = PXH - cb; picOk = 0;
  while (k <= 15) { CAM[k + 15] = CAM[k]; k++; }
  picN++;
  gSt = 4; if (w > 700) gSt = 6; if (w > 1300) gSt = 8;
  if (gStp > 0) gSt = gStp;
  k = mod(picN * 23, gSt * gSt); gOY = Math.floor(k / gSt); gOX = k - gOY * gSt; k = 1;
  dth = picN * 0.6180339887; dth = (dth - Math.floor(dth)) * 0.99 + 0.005;
  gNC = Math.ceil((w + 8) / gSt) + 1; gNR = Math.ceil((h + 8) / gSt) + 1;
  pBW = 256 * Math.ceil((w + 24) / 256); pBH = gNR * gSt + gSt;
  while (MVI.length < gNC * gNR) { MVI.push(0); MSV.push(2); MRW.push(0); MRR.push(0); MRG.push(0); MRB.push(0); GPW.push(0); GPN.push(0); GPX.push(0); GPY.push(0); GPO.push(0); GPU.push(0); }
  mvW = w; mvH = h; mvRound = 1; mvY = 0; mvRays = 0;
  pixA = 2 * tanH / w;
  CAM[1] = eyeX; CAM[2] = eyeY; CAM[3] = eyeZ; CAM[4] = fX; CAM[5] = fY; CAM[6] = fZ; CAM[7] = rX; CAM[8] = 0; CAM[9] = rZ; CAM[10] = uX; CAM[11] = uY; CAM[12] = uZ; CAM[13] = tanH; CAM[14] = pixA; CAM[15] = h;
  evM = 0;
  if (oBW > 0) {
    camMap(15, 0, 0); camMap(0, 15, 12);
    evM = Math.abs(CAM[1] - CAM[16]) + Math.abs(CAM[2] - CAM[17]) + Math.abs(CAM[3] - CAM[18]);
  }
  // which of the things that can move have moved since
  k = 1;
  while (IMO.length < ni) { IMO.push(0); IMK.push(0); }
  while (k <= NOWN) {
    s = IX[k] + IY[k] * 1.7 + IZ[k] * 1.3 + ICS[k] * 3.1 + ISN[k] * 2.3 + IMS[k] * 0.37;
    if (ITL[k] == 1) s += IFY[k] * 5.3 + IUX[k] * 2.9 + IUZ[k] * 1.9;
    IMO[k] = 0;
    if (s != IMK[k]) IMO[k] = 1;
    IMK[k] = s;
    k++;
  }
  if (amap * 1 == 1) {
    mmS = 4 * Math.floor(h * 0.07); mmW = mmS + 4;
    mmY = h - mmW;
    mmY = mmY - mod(mmY - 1, 4);
    mmPP = 220 / mmS;
  } else { mmS = 0; mmW = 0; mmY = 100000; }
}
let picOk = 0;

// what is drawn over the picture's rays; and it is shown
function picShow() {
  if (rain > 0.02) rainDraw();
  if (gMode == 1) gunDraw();
  if (mmS > 0) { marksNow(); miniDraw(tgX, tgZ); }
  $SCREEN_W = mvW; $SCREEN_H = mvH;
  $SCREEN_FRAME += 1;
}

// Works on the picture until the timer shows `until`; mvRound is 0 when the picture is shown.
// (A picture that is not done in a frame goes on in the next: with "Entry arithmetic" it takes several.)
function moveWork(until) {
  let go = 1, rows = 0;
  while (go == 1) {
    if (mvRound == 1) {
      moveRowA(mvY);
      mvY++;
      if (mvY >= gNR) { mvRound = 2; mvY = 0; }
    } else if (mvRound == 2) {
      moveRowB(mvY);
      mvY++;
      if (mvY >= gNR - 1) { mvRound = 3; mvY = 0; }
    } else {
      moveRowC(mvY);
      mvY++;
      if (mvY >= gNR - 1) {
        mvRound = 0; go = 0; picOk = 1;
        hA = 0; hB = 0; hC = 0; hD = 0;
        rayPic = mvRays + gNC * gNR; rayShare = rayPic / (mvW * mvH);
        picShow();
      }
    }
    rows++;
    if (timer() >= until || rows >= mvH * 3) go = 0;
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
