// ============================================================
// The picture. Seven programs for the graphics card (functions whose names begin with $GPU), one after the other. In one they took 90 seconds to make (the compilers of the browser and of the
// driver need more than twice as long for twice the program), and the browser's got it wrong at first.
//   $GPU_ray    what each ray of a picture tW x tH meets
//   $GPU_look   what it looks like there: its colour, which way it faces, how rough it is
//   $GPU_half   what changes softly, half as wide and half as high: the smoke before it; near the tanks one more ray for how much of the sky is seen from there
//   $GPU_sun    the light: a ray to the sun, everything put together
//   $GPU_show   the picture, sW x sH: this one's rays with those of the last pictures, moved to where they belong now
//   $GPU_tone   as the screen shows it
//   $GPU_keep   it becomes the last picture
// Without the card the same blocks run on the processor (the accelerator shares them among its threads), as a small picture.
// ============================================================
let $GPU_STATE = 0, $GPU_LEFT = 0, $GPU_LISTS = 0, $GPU_SEND = 0;
// what a ray has met: what (8 x its number + its kind), where on it, which thing, how far; there: which way it faces, its colour, what it is like (rough, metal, sky, kind; below 0: the sky, as
// light as that), how far (in the grass); the smoke: three colours, what comes through; how much sky is seen (behind the point; before it: how far, in eighths of a metre); the light (two numbers for three colours, 8 for a thing that moves); the picture; the last one
let $GPU_QA = [], $GPU_QB = [], $GPU_QO = [], $GPU_QD = [], $GPU_QN = [], $GPU_QC = [], $GPU_QM = [], $GPU_QT = [], $GPU_S1 = [], $GPU_S2 = [], $GPU_S3 = [], $GPU_S4 = [], $GPU_S5 = [], $GPU_PA = [], $GPU_PB = [], $GPU_NA = [], $GPU_NB = [], $GPU_OA = [], $GPU_OB = [];
// the eye: where, forward, right, up; half the picture's width one metre away; the same of the last picture
let cX = 0, cY = 0, cZ = 0, fX = 0, fY = 0, fZ = 1, rX = 1, rY = 0, rZ = 0, uX = 0, uY = 1, uZ = 0, tanH = 1;
let cX0 = 0, cY0 = 0, cZ0 = 0, fX0 = 0, fY0 = 0, fZ0 = 1, rX0 = 1, rY0 = 0, rZ0 = 0, uX0 = 0, uY0 = 1, uZ0 = 0, tanH0 = 1;
// where in its pixel the ray goes through (0 .. 1); how light the picture is; how much of a new ray the picture takes at least; haze by the metre
// (exR, exB: the picture's white, for a sky that is all blue)
let exR = 1, exB = 1, WBR = [1, 1, 1, 1.06, 1, 1.04], WBB = [1, 1, 1, 0.87, 1, 0.92];
// the weather: 1 a clear day, 2 late afternoon, 3 a morning with fog in the hollows, 4 rain, 5 snow lies and a low sun shines on it, 6 it snows: which of the skies, how thick the haze is everywhere (by the metre)
let SKR = [1, 2, 2, 3, 2, 3], SKH = [0.00007, 0.00007, 0.0003, 0.0009, 0.00011, 0.0013];
// 1: snow lies; it falls
let snK = 0, snF = 0;
// the wind (it blows where smoke goes: wiX wiZ in src/smoke.js): how strong under each sky; now: how strong, how far its gusts have come (degrees: the trees, the waves over grass and corn, where these are strong, how blades tremble)
let SKW = [1, 0.8, 0.25, 1.7, 0.6, 1.1], wnK = 1, wsK = 0.014, wsT = 0, wsP = 0, wsQ = 0, wsF = 0;
// the clouds' shadows: how much of the sun they take under each sky; now, and how far they have come (m)
let SKC = [0.74, 0.55, 0, 0, 0.5, 0], clK = 0, clX = 0, clZ = 0;
const WDX = 0.923, WDZ = 0.385;
function windStep() { let t = timer() + 40; wsT = mod(t * 75, 360); wsP = mod(t * 98, 360); wsQ = mod(t * 21.7, 360); wsF = mod(t * 430, 360); wsK = wnK * (0.011 + 0.006 * sind(t * 23) * sind(t * 9)); clX = t * 9 * WDX; clZ = t * 9 * WDZ; }
// (-1 .. 1: gusts that run over the fields at X Z, each some 25 m after the other, strong here and weak there)
function M_WAVE(o, X, Z) { o = sind((X * WDX + Z * WDZ) * 14 - wsP + 55 * sind((Z * WDX - X * WDZ) * 5 + 20 * sind(X * 3))) * (0.5 + 0.5 * sind((X * WDX + Z * WDZ) * 3.1 - wsQ + (Z * WDX - X * WDZ) * 2.3)); }
// (how much of the sun the clouds leave at X Z: patches 150 to 400 m wide with soft edges)
function M_CLOUD(o, X, Z, a, b) { a = X - clX; b = Z - clZ; o = (sind(a * 0.83 + 70 * sind(b * 0.47 + 30)) + sind(b * 0.97 + 80 * sind(a * 0.39)) + 0.5 * sind(a * 2.1 + b * 1.3 + 60 * sind(b * 1.7)) - 0.4) * 1.9; if (o < 0) o = 0; if (o > 1) o = 1; o = 1 - clK * o * o * (3 - 2 * o); }
// the fog: how thick at its ground (by the metre), how high that lies, in how many metres above it thins out to a third; how thick it is where the eye is; the rain: 1 it falls (all is wet), for how long now
let fgK = 0, fgY = 0, fgH = 10, fgE = 0, rnK = 0, rnT = 0;
// the haze's colour is another one on every side: how much is added towards +x and +z; how much lighter it is before the sun
let hazR = 0, hazG = 0, hazB = 0, hbzR = 0, hbzG = 0, hbzB = 0, hzS = 0.4;
// what the fog hides on the next T metres of the ray (its optical depth) -> added to o; a, b: for a moment
function M_FOG(o, T, a, b) { if (fgK > 0) { a = T * dy / fgH; if (Math.abs(a) < 0.001) a = 0.001; b = a; if (b > 30) b = 30; if (b < -12) b = -12; o += fgE * T * (1 - ex(0 - b)) / a; } }
function fogEye() { let u = (cY - fgY) / fgH; if (u < -1) u = -1; if (u > 12) u = 12; fgE = fgK * ex(0 - u); }
let jX = 0.5, jY = 0.5, expo = 1, taA = 0.1, hzK = 0.0001, sunS = 0.0047, sAX = 1, sAZ = 0, aoOn = 1, aoR = 3, aoD = 120, HALTON = [], OBJ0 = [];
let tW = 0, tH = 0, sW = 0, sH = 0, sgK = 0, eyN = 0.5;
// 1: a picture of what is warm instead of what is light (thW: the gunner wants it)
let thM = 0, thW = 0;

// (what is left behind by some rays only: no pixel is to find another one's)
function M_CLEAR() {
  hT = 0; hK = 0; hP = 0; hU = 0; hV = 0; hO = 0; anyH = 0; nX = 0; nY = 0; nZ = 0; pX = 0; pY = 0; pZ = 0; aR = 0; aG = 0; aB = 0; sRo = 1; sMe = 0; sCo = 0; sAO = 1; emR = 0; emG = 0; emB = 0; sTh = 0; sDn = 0;
  tR = 0; tG = 0; tB = 0; cR = 0; cG = 0; cB = 0; nz0 = 0; nz1 = 0; skC = 0; skA = 0; skE = 0; skO = 0; skX = 0; skY = 0; skZ = 0; gT = 0; gR = 0; gH = 0; mkU = 9; mkW = 0; mkX = 1; mkZ = 0; ptD = 0; ptX = 0; ptZ = 0; ptB = 0; ptM = 0; trM = 0.5; smR = 0; smG = 0; smB = 0; smT = 1; ox = 0; oy = 0; oz = 0; dx = 0; dy = 0; dz = 0;
}
// the ray through pixel ax ay of aw x ah, and its two numbers by chance
function eyeRay(ax, ay, aw, ah) {
  let u = 0, v = 0, f = 0;
  nz0 = 0.06711056 * ax + 0.00583715 * ay; nz0 = 52.9829189 * (nz0 - Math.floor(nz0)) + frN * 0.6180340; nz0 = nz0 - Math.floor(nz0);
  nz1 = 0.00583715 * ax + 0.06711056 * ay; nz1 = 52.9829189 * (nz1 - Math.floor(nz1)) + frN * 0.7548777; nz1 = nz1 - Math.floor(nz1);
  u = ((ax + jX) / aw * 2 - 1) * tanH; v = (ah - 2 * (ay + jY)) / aw * tanH;
  dx = fX + rX * u + uX * v; dy = fY + rY * u + uY * v; dz = fZ + rZ * u + uZ * v; f = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz); dx = dx * f; dy = dy * f; dz = dz * f; ox = cX; oy = cY; oz = cZ;
}
function $GPU_ray(aw, ah) {
  let w = aw * 1, h = ah * 1, x = 0, y = 0, i = 0, q = 0;
  while (y < h) {
    x = 0;
    while (x < w) {
      M_CLEAR(); eyeRay(x, y, w, h); trM = eyN + nz0 * 1.5; trace(60000); trM = 0.5;
      // (of a tree: the pixel of its picture; the place on a triangle: never a small number, one step more or less is then nothing to those who compare the card with the processor)
      q = hU; if (hK == 3) q = (Math.floor(hU * 2047 + 0.5) + 2048) * 4096 + Math.floor(hV * 4095 + 0.5);
      x++; i = y * w + x; $GPU_QA[i] = hP * 8 + hK; $GPU_QB[i] = q; $GPU_QO[i] = hO; $GPU_QD[i] = hT;
    }
    y++;
  }
  M_CLEAR();
}
// The accelerator (1.13) compares how long the card and the processor take for a program, and gives it back to the processor for 2, 8, 32 .. seconds when the card is late a few times
// (another program draws, its clock is low). For the short programs that is soon so, and the lists that live on the card have to come back for it: 90 ms a picture instead of 20.
// So the processor is slow at them, but only while it is measured: in the small first pictures (gpS < 2)
function M_HEAVY(v) { if (gpS < 2) { v = nil; while (v < 400) v++; } }
// three numbers from 0 to 1 in one (between two steps: by chance)
// (the first one from 64 up: were it near nothing, a single step of it would be more than a hundredth of the whole number, and card and processor would seem to disagree)
function M_PACK(o, a, b, c) { r = Math.floor(a * 191 + 64 + nz1); if (r > 255) r = 255; g = Math.floor(b * 255 + nz1); if (g > 255) g = 255; o = Math.floor(c * 255 + nz1); if (o > 255) o = 255; o = (r * 256 + g) * 256 + o; }
function $GPU_look(aw, ah) {
  let w = aw * 1, h = ah * 1, x = 0, y = 0, i = 0, q = 0, n = 0, c = 0, m = 0, r = 0, g = 0, u = 0, v = 0;
  while (y < h) {
    x = 0;
    while (x < w) {
      M_HEAVY(q); M_CLEAR(); eyeRay(x, y, w, h); x++; i = y * w + x; q = $GPU_QA[i]; hP = Math.floor(q / 8); hK = q - hP * 8; hO = $GPU_QO[i]; hT = $GPU_QD[i]; hU = $GPU_QB[i];
      if (hK == 3) { q = Math.floor(hU / 4096); hV = (hU - q * 4096) / 4095; hU = (q - 2048) / 2047; }
      surface(); n = 0;
      if (hK == 0) { m = cR; if (cG > m) m = cG; if (cB > m) m = cB; m = m + 0.000001; M_PACK(c, cR / m, cG / m, cB / m); m = 0 - m; }
      else {
        M_PACK(c, Math.sqrt(aR), Math.sqrt(aG), Math.sqrt(aB));
        q = Math.abs(nX) + Math.abs(nY) + Math.abs(nZ); u = nX / q; v = nY / q; if (nZ < 0) { q = u; u = 1 - Math.abs(v); if (q < 0) u = 0 - u; v = 1 - Math.abs(q); if (nY < 0) v = 0 - v; }
        n = Math.floor(u * 2047 + 2048) * 4096 + Math.floor(v * 2047 + 2048); q = 0; if (hK == 3) q = 1; if (sTh > 0) q = 2;
        m = ((Math.floor(sRo * 63 + 0.5) * 64 + Math.floor(sMe * 63 + 0.5)) * 64 + Math.floor(sAO * 63 + 0.5)) * 4 + q;
      }
      $GPU_QN[i] = n; $GPU_QC[i] = c; $GPU_QM[i] = m; $GPU_QT[i] = hT;
    }
    y++;
  }
  M_CLEAR();
}
// which way a place faces, out of its number -> nX nY nZ
function unfold(an) {
  let q = an * 1, f = Math.floor(q / 4096), u = (f - 2047.5) / 2047, v = (q - f * 4096 - 2047.5) / 2047, c = 0;
  nZ = 1 - Math.abs(u) - Math.abs(v); if (nZ < 0) { f = u; u = 1 - Math.abs(v); if (f < 0) u = 0 - u; c = v; v = 1 - Math.abs(f); if (c < 0) v = 0 - v; }
  f = 1 / Math.sqrt(u * u + v * v + nZ * nZ); nX = u * f; nY = v * f; nZ = nZ * f;
}
// (aw x ah: half of the rays' picture, abw x abh; of four pixels one, by chance)
function $GPU_half(aw, ah, abw, abh) {
  let w = aw * 1, h = ah * 1, bw = abw * 1, bh = abh * 1, x = 0, y = 0, i = 0, j = 0, k = 0, t = 0, near = 0, px = 0, py = 0, pz = 0, u = 0, v = 0, f = 0, a = 0, c = 0, r = 0, o = 0;
  while (y < h) {
    x = 0;
    while (x < w) {
      M_CLEAR(); eyeRay(x, y, w, h); i = 2 * x + Math.floor(nz0 * 2); if (i > bw - 1) i = bw - 1; j = 2 * y + Math.floor(nz1 * 2); if (j > bh - 1) j = bh - 1; eyeRay(i, j, bw, bh); k = j * bw + i + 1; t = $GPU_QT[k]; hT = t;
      smoke(); r = 1;
      if ($GPU_QM[k] >= 0 && t < aoD) {
        // is a tank near? 
        pX = ox + dx * t; pY = oy + dy * t; pZ = oz + dz * t; near = nil; o = nil; while (o < NTB) { px = pX - TBA[o * 6 + 1]; py = pY - TBA[o * 6 + 2]; pz = pZ - TBA[o * 6 + 3]; if (px * px + py * py + pz * pz < TBA[o * 6 + 6] * TBA[o * 6 + 6] * 1.28) near = 1; o++; }
        if (near == 1) {
          // a way out by chance, more often straight than flat (two directions across the one it faces): how far it is to the next thing there. What is near hides more, a little light comes back from it
          // (the chances of four by four neighbours are sixteen different ones, spread evenly: $GPU_sun looks at all of them)
          unfold($GPU_QN[k]); u = x - Math.floor(x / 4) * 4 + (y - Math.floor(y / 4) * 4) * 4 + 16 * frN; nz0 = 0.5 + u * 0.7548777; nz0 = nz0 - Math.floor(nz0); nz1 = 0.5 + u * 0.5698403; nz1 = nz1 - Math.floor(nz1); f = Math.sqrt(nz1); u = f * cosd(nz0 * 360 + 77); v = f * sind(nz0 * 360 + 77); f = Math.sqrt(1 - nz1); a = 1; if (nZ < 0) a = -1; c = 0 - 1 / (a + nZ); k = nX * nY * c;
          dx = (1 + a * nX * nX * c) * u + k * v + nX * f; dy = a * k * u + (a + nY * nY * c) * v + nY * f; dz = 0 - a * nX * u - nY * v + nZ * f; k = 0.008 + t * pixA * 0.7; ox = pX + nX * k; oy = pY + nY * k; oz = pZ + nZ * k;
          trace(aoR); r = 0.99; if (hK > 0) { r = hT / aoR; r = 0.14 + 0.85 * r * r; }
        }
      }
      x++; i = y * w + x; $GPU_S1[i] = smR; $GPU_S2[i] = smG; $GPU_S3[i] = smB; $GPU_S4[i] = smT; $GPU_S5[i] = Math.floor(t * 8) + r * 0.97;
    }
    y++;
  }
  M_CLEAR();
}
function $GPU_sun(aw, ah, ahw, ahh) {
  let w = aw * 1, h = ah * 1, hw = ahw * 1, hh = ahh * 1, x = 0, y = 0, i = 0, n = 0, q = 0, t = 0, kd = 0, sh = 0, o = 0, u = 0, v = 0, f = 0, k = 0, c = 0, r = 0, g = 0, b = 0, X = 0;
  while (y < h) {
    x = 0;
    while (x < w) {
      M_CLEAR(); eyeRay(x, y, w, h); i = y * w + x + 1; t = $GPU_QT[i]; q = $GPU_QM[i]; sh = nil;
      if (q >= 0) {
        // the ray to the sun before anything else is read: what must be kept in mind through its long loops makes them slow (it took twice as long after the rest)
        kd = q - Math.floor(q / 4) * 4; if (kd == 2) sTh = 1; unfold($GPU_QN[i]); pX = ox + dx * t; pY = oy + dy * t; pZ = oz + dz * t;
        // (a point a little out from it: the ray to the sun begins there)
        k = 0.012 + t * pixA * 0.7; if (kd == 1) k = 0.004 + t * pixA * 0.7; ox = pX + nX * k; oy = pY + nY * k; oz = pZ + nZ * k;
        // (a crown is round, its picture flat: out from it on the side it faces there, then some way towards the sun by chance)
        if (kd == 2) { k = $GPU_T[Math.floor($GPU_QA[i] / 8) * 10 + 4]; q = k * (0.12 + 0.75 * nz0); k = k * 0.45; ox = pX + nX * k + suX * q; oy = pY + nY * k + suY * q; oz = pZ + nZ * k + suZ * q; }
        if (nX * suX + nY * suY + nZ * suZ > 0 || sTh > 0) {
          // (its disc has a width; a crown lets some light through, and so does smoke)
          anyH = 1; f = Math.sqrt(nz1) * sunS; u = f * cosd(nz0 * 360); v = f * sind(nz0 * 360); dx = suX + sAX * u - suY * sAZ * v; dy = suY + (suX * sAZ - suZ * sAX) * v * -1; dz = suZ + sAZ * u + suY * sAX * v;
          trace(60000); sh = 1; if (hK > 0) sh = 0; if (hK == 4) sh = 0.12; if (sh > 0 && NSG > 0) { dim(); sh = sh * smT; }
        }
        eyeRay(x, y, w, h);
      }
      q = $GPU_QC[i]; aR = Math.floor(q / 65536); q = q - aR * 65536; aG = Math.floor(q / 256); aB = (q - aG * 256) / 255; aR = (aR - 64) / 191; aG = aG / 255; q = $GPU_QM[i]; o = 0;
      if (q < 0) { f = 0 - q; cR = aR * f; cG = aG * f; cB = aB * f; if (thM == 1) { cR = 0.05 - Math.abs(dy) * 0.12; if (cR < 0.008) cR = 0.008; } f = 0; M_FOG(f, 60000, u, v); if (rnK > 0) { u = dy; if (u < 0.004) u = 0.004; f = hzK * 170 / u; } }
      else {
        aR = aR * aR; aG = aG * aG; aB = aB * aB; o = $GPU_QO[i];
        f = Math.floor(q / 16384); sRo = f / 63; q = q - f * 16384; f = Math.floor(q / 256); sMe = f / 63; q = q - f * 256; f = Math.floor(q / 4); sAO = f / 63; kd = q - f * 4; if (kd == 2) sTh = 1;
        unfold($GPU_QN[i]); pX = ox + dx * t; pY = oy + dy * t; pZ = oz + dz * t;
        // how much sky is seen: the four nearest of the half picture, near a tank four by four, those as far off as this
        if (aoOn == 1 && t < aoD * 1.1) {
          u = nil; v = nil; n = nil; g = 4;
          while (n < g) {
            X = mod(n, 2); k = Math.floor(n / 2); if (n > 3) { X = mod(n, 4) - 1; k = Math.floor(n / 4) - 2; if (n == 4) { u = nil; v = nil; } } X += Math.floor((x - 1) / 2); k += Math.floor((y - 1) / 2);
            if (X < 0) X = 0; if (X > hw - 1) X = hw - 1; if (k < 0) k = 0; if (k > hh - 1) k = hh - 1; q = $GPU_S5[k * hw + X + 1]; c = Math.floor(q); if (n < 4 && q - c < 0.965) g = 20;
            f = 1; if (Math.abs(c / 8 - t) > 0.3 + t * 0.02) f = 0.001; u += (q - c) / 0.97 * f; v += f; n++;
          }
          sAO = sAO * u / v;
        }
        if (thM == 1) {
          // the ground by its colour, warmer where the sun shines on it; a tank's engine, its tracks, a barrel that has fired
          k = nX * suX + nY * suY + nZ * suZ; if (k < 0) k = 0; u = aR + aG + aB; if (snK > 0) u = 0.2 + u * 0.05; cR = (0.025 + u * 0.09) * (0.8 + 0.45 * k * sh) * (0.6 + 0.4 * sAO);
          if (o > 0) { n = o * 16 - 16; u = obR(n + 7, pX - OBJ[n + 10], pY - OBJ[n + 11], pZ - OBJ[n + 12]); cR = cR * 0.5 + OHT[o] * (0.72 + 0.28 * sAO) * (1 - 0.24 * nY); q = (OHZ[o] - u) * 2.5; f = OHE[o]; if (f < 0) { q = 0 - q; f = 0 - f; } if (q > 1) q = 1; if (q > 0) cR += f * q * (0.35 + 0.65 * Math.abs(nY)); }
        } else {
          // (the sun through the fog above)
          if (fgK > 0) { u = (pY - fgY) / fgH; if (u < -1) u = -1; if (u > 12) u = 12; sh = sh * ex(0 - ex(0 - u) * fgK * fgH / suY); }
          if (clK > 0) { M_CLOUD(c, pX, pZ, u, v); sh = sh * c; }
          light(sh);
        }
        f = t * hzK; M_FOG(f, t, u, v);
      }
      // the haze, the fog (a picture of what is warm looks through most of it)
      if (f > 0) {
        if (thM == 1) f = f * 0.22; f = 1 - 1 / (1 + f * (1 + f * (0.5 + f * 0.1667))); k = dx * suX + dy * suY + dz * suZ; if (k < 0) k = 0; k = 1 + k * k * k * k * hzS;
        if (thM == 1) cR += (0.03 - cR) * f; else { cR += ((hzR + hazR * dx + hbzR * dz) * k - cR) * f; cG += ((hzG + hazG * dx + hbzG * dz) * k - cG) * f; cB += ((hzB + hazB * dx + hbzB * dz) * k - cB) * f; }
      }
      // the smoke before it (its picture is half as large: one of the nearest four pixels by chance)
      if (NSG > 0 && thM == 0) {
        X = Math.floor(x / 2 - 0.25 + nz0); if (X < 0) X = 0; if (X > hw - 1) X = hw - 1; k = Math.floor(y / 2 - 0.25 + nz1); if (k < 0) k = 0; if (k > hh - 1) k = hh - 1; k = k * hw + X + 1;
        f = $GPU_S4[k]; cR = cR * f + $GPU_S1[k]; cG = cG * f + $GPU_S2[k]; cB = cB * f + $GPU_S3[k];
      }
      r = cR * exR; g = cG * expo; b = cB * exB; if (thM == 1) { r = cR * 1; g = cR * 1; b = cR * 1; } f = r; if (g > f) f = g; if (b > f) f = b; f = 1 / (1 + f);
      // (in roots: more steps for what is dark)
      r = Math.sqrt(r * f) * 4095 + nz1; g = Math.sqrt(g * f) * 4095 + nz1; b = Math.sqrt(b * f) * 4095 + nz1; k = 0; if (o > 0) k = 8;
      x++; $GPU_PA[i] = Math.floor(r) * 4096 + Math.floor(g); $GPU_PB[i] = Math.floor(b) * 16 + k;
    }
    y++;
  }
  M_CLEAR();
}

// the root's root's ... : light -> what a screen shows for it
function M_TONE(o, a) {
  q = a; q = q * (2.51 * q + 0.03) / (q * (2.43 * q + 0.59) + 0.14); if (q > 1) q = 1; if (q < 0) q = 0;
  q = Math.sqrt(q); e = Math.sqrt(q); q = 0.585122381 * q + 0.783140355 * e - 0.368262736 * Math.sqrt(e); if (q < 0) q = 0; o = q * 255;
}
// (aw x ah on the screen, from abw x abh rays; ahist 0: there is no last picture)
// a packed colour (roots, 12 bits each, in two numbers) -> three colours, q: what else is in the second one (above 2: a thing that moves)
function M_UNPACK(a, b, o1, o2, o3, q) { q = a; o1 = Math.floor(q / 4096); o2 = (q - o1 * 4096) / 4095; o1 = o1 / 4095; o1 = o1 * o1; o2 = o2 * o2; q = b; o3 = Math.floor(q / 16); q = q - o3 * 16; o3 = o3 / 4095; o3 = o3 * o3; }
function $GPU_show(aw, ah, abw, abh, ahist) {
  let w = aw * 1, h = ah * 1, bw = abw * 1, bh = abh * 1, hist = ahist * 1, x = 0, y = 0, i = 0, j = 0, k = 0, sx = 0, sy = 0, ix = 0, iy = 0, r = 0, g = 0, b = 0, c = 0, d = 0, e = 0, q = 0, s = 0, m1 = 0, m2 = 0, m3 = 0, v1 = 0, v2 = 0, v3 = 0, l1 = 0, l2 = 0, l3 = 0, t1 = 0, t2 = 0, t3 = 0, a1 = 0, a2 = 0, a3 = 0, px = 0, py = 0, near = 0, X = 0, Y = 0, f = 0, o1 = 0, o2 = 0, o3 = 0;
  let w0 = 0, nm = 0, om = 0, mc = 0, w1 = 0, w2 = 0, w3 = 0, z0 = 0, z1 = 0, z2 = 0, z3 = 0, ws = 0;
  while (y < h) {
    x = 0;
    while (x < w) {
      M_HEAVY(k); sx = (x + 0.5) * bw / w; sy = (y + 0.5) * bh / h; ix = Math.floor(sx - jX + 0.5); iy = Math.floor(sy - jY + 0.5);
      k = 0; r = 0; g = 0; b = 0; s = 0; m1 = 0; m2 = 0; m3 = 0; v1 = 0; v2 = 0; v3 = 0; l1 = 9; l2 = 9; l3 = 9; t1 = 0; t2 = 0; t3 = 0; near = 0; c = 0; nm = 0; z0 = 0; z1 = 0;
      while (k < 9) {
        j = Math.floor(k / 3); X = ix + k - 3 * j - 1; Y = iy + j - 1;
        d = X + jX - sx; e = Y + jY - sy; d = (d * d + e * e) * 1.1; if (k == 4) near = d;
        if (X < 0) X = 0; if (Y < 0) Y = 0; if (X > bw - 1) X = bw - 1; if (Y > bh - 1) Y = bh - 1; i = Y * bw + X + 1; if (k == 4) { c = i; z0 = X; z1 = Y; }
        M_UNPACK($GPU_PA[i], $GPU_PB[i], a1, a2, a3, q); if (q > 2) nm++;
        d = 1 - d * 0.36; if (d < 0) d = 0; d = d * d * d * d; d = d * d;
        r += a1 * d; g += a2 * d; b += a3 * d; s += d;
        m1 += a1; m2 += a2; m3 += a3; v1 += a1 * a1; v2 += a2 * a2; v3 += a3 * a3;
        if (a1 < l1) l1 = a1; if (a2 < l2) l2 = a2; if (a3 < l3) l3 = a3; if (a1 > t1) t1 = a1; if (a2 > t2) t2 = a2; if (a3 > t3) t3 = a3;
        k++;
      }
      s = s + 0.00001; r = (r + 0.00001 * m1 / 9) / s; g = (g + 0.00001 * m2 / 9) / s; b = (b + 0.00001 * m3 / 9) / s;
      m1 = m1 / 9; m2 = m2 / 9; m3 = m3 / 9;
      // where this was in the last picture (a thing may have moved)
      mc = 0; px = -1; py = 0; w0 = ((z0 + jX) / bw * 2 - 1) * tanH; w1 = (bh - 2 * (z1 + jY)) / bw * tanH; z2 = $GPU_QT[c] / Math.sqrt(1 + w0 * w0 + w1 * w1); w0 = w0 * z2; w1 = w1 * z2; i = $GPU_QO[c];
      d = cX + fX * z2 + rX * w0 + uX * w1; e = cY + fY * z2 + rY * w0 + uY * w1; f = cZ + fZ * z2 + rZ * w0 + uZ * w1;
      if (i > 0) {
        mc = 4; i = i * 16 - 16; d = d - OBJ[i + 10]; e = e - OBJ[i + 11]; f = f - OBJ[i + 12]; w1 = obR(i + 1, d, e, f); w2 = obR(i + 4, d, e, f); w3 = obR(i + 7, d, e, f);
        d = OBJ0[i + 1] * w1 + OBJ0[i + 4] * w2 + OBJ0[i + 7] * w3 + OBJ0[i + 10]; e = OBJ0[i + 2] * w1 + OBJ0[i + 5] * w2 + OBJ0[i + 8] * w3 + OBJ0[i + 11]; f = OBJ0[i + 3] * w1 + OBJ0[i + 6] * w2 + OBJ0[i + 9] * w3 + OBJ0[i + 12];
      }
      d = d - cX0; e = e - cY0; f = f - cZ0; q = d * fX0 + e * fY0 + f * fZ0;
      if (q > 0.01) { q = 0.5 / (q * tanH0); px = x + 0.5 + (0.5 + (d * rX0 + e * rY0 + f * rZ0) * q - (z0 + jX) / bw) * w; py = y + 0.5 + (0.5 * bh / bw - (d * uX0 + e * uY0 + f * uZ0) * q - (z1 + jY) / bw) * w; }
      if (hist > 0 && px > 0.5 && py > 0.5 && px < w - 0.5 && py < h - 0.5) {
        // the last picture there (four by four of its pixels, so that it stays sharp)
        px = px - 0.5; py = py - 0.5; X = Math.floor(px); Y = Math.floor(py); d = px - X; e = py - Y;
        w0 = d * (-0.5 + d * (1 - 0.5 * d)); w1 = 1 + d * d * (1.5 * d - 2.5); w2 = d * (0.5 + d * (2 - 1.5 * d)); w3 = d * d * (0.5 * d - 0.5);
        z0 = e * (-0.5 + e * (1 - 0.5 * e)); z1 = 1 + e * e * (1.5 * e - 2.5); z2 = e * (0.5 + e * (2 - 1.5 * e)); z3 = e * e * (0.5 * e - 0.5);
        k = 0; o1 = 0; o2 = 0; o3 = 0; om = 0;
        while (k < 16) {
          j = Math.floor(k / 4); i = k - 4 * j; q = w0; if (i == 1) q = w1; if (i == 2) q = w2; if (i == 3) q = w3; f = z0; if (j == 1) f = z1; if (j == 2) f = z2; if (j == 3) f = z3; q = q * f;
          i = X + i - 1; j = Y + j - 1; if (i < 0) i = 0; if (j < 0) j = 0; if (i > w - 1) i = w - 1; if (j > h - 1) j = h - 1; i = j * w + i + 1;
          M_UNPACK($GPU_OA[i], $GPU_OB[i], a1, a2, a3, f); o1 += a1 * q; o2 += a2 * q; o3 += a3 * q; if (f > 2 && (k == 5 || k == 6 || k == 9 || k == 10)) om++; k++;
        }
        // (nothing that this picture has nothing like round here)
        f = 1.25; q = v1 / 9 - m1 * m1; if (q < 0) q = 0; q = Math.sqrt(q) * f; d = m1 - q; if (l1 > d) d = l1; e = m1 + q; if (t1 < e) e = t1; if (o1 < d) o1 = d; if (o1 > e) o1 = e;
        q = v2 / 9 - m2 * m2; if (q < 0) q = 0; q = Math.sqrt(q) * f; d = m2 - q; if (l2 > d) d = l2; e = m2 + q; if (t2 < e) e = t2; if (o2 < d) o2 = d; if (o2 > e) o2 = e;
        q = v3 / 9 - m3 * m3; if (q < 0) q = 0; q = Math.sqrt(q) * f; d = m3 - q; if (l3 > d) d = l3; e = m3 + q; if (t3 < e) e = t3; if (o3 < d) o3 = d; if (o3 > e) o3 = e;
        d = 1 - near * 1.4; if (d < 0.12) d = 0.12; d = d * taA;
        // (the ground where a car was, a car where the ground was: begin anew)
        if (nm == 0 && om > 0) d = 1; if (nm == 9 && om < 4) d = 1;
        r = o1 + (r - o1) * d; g = o2 + (g - o2) * d; b = o3 + (b - o3) * d;
      }
      x++; i = y * w + x;
      if (r < 0) r = 0; if (g < 0) g = 0; if (b < 0) b = 0; if (r > 0.9995) r = 0.9995; if (g > 0.9995) g = 0.9995; if (b > 0.9995) b = 0.9995;
      // (rounded by chance: what changes by less than a step from picture to picture gets there all the same)
      q = 0.06711056 * x + 0.00583715 * y; q = 52.9829189 * (q - Math.floor(q)) + frN * 0.6180340; q = q - Math.floor(q);
      $GPU_NA[i] = Math.floor(Math.sqrt(r) * 4095 + q) * 4096 + Math.floor(Math.sqrt(g) * 4095 + q); $GPU_NB[i] = Math.floor(Math.sqrt(b) * 4095 + q) * 16 + mc;
    }
    y++;
  }
}
// that picture as the screen shows it, a little sharper. (By itself: only what the processor wants to see comes back from the card)
function $GPU_tone(aw, ah) {
  let w = aw * 1, h = ah * 1, x = 0, y = 0, i = 0, k = 0, j = 0, r = 0, g = 0, b = 0, f = 0, q = 0, e = 0, o1 = 0, o2 = 0, o3 = 0, d = 0, a1 = 0, a2 = 0, a3 = 0, s1 = 0, s2 = 0, s3 = 0, lo = 0, hi = 0, l = 0, m = 0, X = 0, Y = 0;
  while (y < h) {
    x = 0;
    while (x < w) {
      M_HEAVY(k); i = y * w + x + 1; M_UNPACK($GPU_NA[i], $GPU_NB[i], r, g, b, q); l = r + 2 * g + b; lo = l; hi = l; k = 0; s1 = 0; s2 = 0; s3 = 0;
      while (k < 4) {
        j = i; if (k == 0 && x > 0) j = i - 1; if (k == 1 && x < w - 1) j = i + 1; if (k == 2 && y > 0) j = i - w; if (k == 3 && y < h - 1) j = i + w;
        M_UNPACK($GPU_NA[j], $GPU_NB[j], a1, a2, a3, q); s1 += a1; s2 += a2; s3 += a3; m = a1 + 2 * a2 + a3; if (m < lo) lo = m; if (m > hi) hi = m; k++;
      }
      // (less where the difference is great already)
      f = 0.42 * (1 - (hi - lo) / (hi + 0.02)); r += (r - s1 / 4) * f; g += (g - s2 / 4) * f; b += (b - s3 / 4) * f; if (r < 0) r = 0; if (g < 0) g = 0; if (b < 0) b = 0;
      f = r; if (g > f) f = g; if (b > f) f = b; if (f > 0.985) f = 0.985; f = 1 / (1 - f); r = r * f; g = g * f; b = b * f;
      // (what glows on its way through the air, src/shell.js: a streak from where it was in the last picture to where it is now, unless something is before it. Never write i in here:
      // the accelerator would no longer see that the dots are written one after the other and would fetch the whole picture back from the card, 10 ms each time: test/ways.mjs)
      k = 0;
      while (k < NGL) {
        j = k * 9; k++; X = x + 0.5 - GLO[j + 1]; Y = y + 0.5 - GLO[j + 2]; q = (X * GLO[j + 3] + Y * GLO[j + 4]) * GLO[j + 5]; if (q < 0) q = 0; if (q > 1) q = 1; X = X - GLO[j + 3] * q; Y = Y - GLO[j + 4] * q; d = (X * X + Y * Y) * GLO[j + 8];
        if (d < 24) { m = Math.floor((y + 0.5) * tH / h) * tW + Math.floor((x + 0.5) * tW / w) + 1; if (GLO[j + 6] + GLO[j + 7] * q < $GPU_QT[m] + 1) { d = GLO[j + 9] * (0.25 + 0.75 * q) * (ex(0 - d * 1.3) + 0.03 * (1 - d / 24)); r += d; if (thM == 1) { g += d; b += d; } else { g += d * 0.42; b += d * 0.1; } } }
      }
      M_TONE(o1, r); M_TONE(o2, g); M_TONE(o3, b);
      // the rain: three veils of it, each farther off, its streaks thinner
      if (rnK > 0) {
        k = 0;
        while (k < 3) {
          d = h * (0.034 - 0.009 * k); e = (x + y * (0.10 + 0.03 * k)) / d + k * 37.3 - viA * (9 + k * 4); j = Math.floor(e); q = e - j; M_RND(m, j * 5 + k * 77); j = Math.floor(m * 289); M_RND(f, j * 3 + k); m = y / h * (1.1 + 0.5 * k) + m * 7 - rnT * (3.1 + f); m = m - Math.floor(m); l = 0.2 + 0.12 * f;
          if (m < l) { q = Math.abs(q - 0.3 - 0.4 * f) * d; q = 1 - q / (0.55 + 0.0008 * h); if (q > 0) { m = m / l; q = q * m * (1 - m) * 4 * (0.24 - 0.05 * k); o1 += (178 - o1) * q; o2 += (188 - o2) * q; o3 += (196 - o3) * q; } }
          k++;
        }
      }
      // the snow: three veils of flakes, each farther off; they sway as they come down
      if (snF > 0) {
        k = 0;
        while (k < 3) {
          d = h * (0.1 - 0.032 * k); e = x / d + k * 37.3 - viA * (3.5 + k * 2); j = Math.floor(e); r = e - j; M_RND(m, j * 5 + k * 77); e = y / d + m * 7 + viP * (3.5 + k * 2) - rnT * (1.5 + 0.7 * m - 0.2 * k); s1 = Math.floor(e); g = e - s1; M_RND(f, j * 7 + s1 * 13 + k * 31); M_RND(l, Math.floor(f * 289) + s1 * 3);
          r = r - 0.24 - 0.52 * f - 0.14 * sind(rnT * (70 + 80 * l) + f * 720); g = g - 0.2 - 0.6 * l; q = 0.024 + 0.02 * l; q = 1 - (r * r + g * g) / (q * q); if (q > 0 && f > 0.2) { q = q * (0.75 - 0.13 * k); o1 += (236 - o1) * q; o2 += (240 - o2) * q; o3 += (246 - o3) * q; }
          k++;
        }
      }
      // (through the sight: the tube round it)
      if (sgK > 0) { d = (2 * x + 1 - w) / h; e = (2 * y + 1 - h) / h; d = Math.sqrt(d * d + e * e); q = (sgK - d) * 22; if (q > 1) q = 1; if (q < 0) q = 0; d = d / sgK; q = q * (1 - 0.4 * d * d * d * d); o1 = o1 * q; o2 = o2 * q; o3 = o3 * q * 0.97; }
      // (half a step of noise: no bands in the sky)
      d = 0.06711056 * x + 0.00583715 * y; d = 52.9829189 * (d - Math.floor(d)); d = d - Math.floor(d);
      a1 = Math.floor(o1 + d); a2 = Math.floor(o2 + d); a3 = Math.floor(o3 + d); if (a1 > 255) a1 = 255; if (a2 > 255) a2 = 255; if (a3 > 255) a3 = 255;
      k = (a1 * 256 + a2) * 256 + a3; if (hxS > 0) { X = x - hxX; Y = y - hxY; if (X >= 0 && Y >= 0 && X < hxW && Y < hxH) k = $GPU_XR[Y * hxW + X + 1]; }
      x++; $SCREEN[i] = k * 1;
    }
    y++;
  }
}
function $GPU_keep(aw, ah) {
  let w = aw * 1, h = ah * 1, x = 0, y = 0, i = 0, k = 0;
  while (y < h) {
    x = 0;
    while (x < w) { M_HEAVY(k); x++; i = y * w + x; $GPU_OA[i] = $GPU_NA[i] * 1; $GPU_OB[i] = $GPU_NB[i] * 1; }
    y++;
  }
}

// the lists the pictures lie in: room for n pixels (nothing of it is ever read by the processor while the card draws)
function roomFor(an) {
  let n = an * 1;
  while ($GPU_QA.length < n) { $GPU_QA.push(0); $GPU_QB.push(0); $GPU_QO.push(0); $GPU_QD.push(0); $GPU_QN.push(0); $GPU_QC.push(0); $GPU_QM.push(0); $GPU_QT.push(0); $GPU_PA.push(0); $GPU_PB.push(0); $GPU_NA.push(0); $GPU_NB.push(0); $GPU_OA.push(0); $GPU_OB.push(0); $SCREEN.push(0); }
  while ($GPU_S1.length * 4 < n + 4000) { $GPU_S1.push(0); $GPU_S2.push(0); $GPU_S3.push(0); $GPU_S4.push(1); $GPU_S5.push(0); }
}

// ---- the eye: at (cX, cY, cZ), turned by ayaw (0: towards +z, 90: towards +x) and apitch (up), aroll; afov the picture's width in degrees
function look(ayaw, apitch, aroll, afov) {
  let sy = sind(ayaw), cy = cosd(ayaw), sp = sind(apitch), cp = cosd(apitch), sr = sind(aroll), cr = cosd(aroll), a = 0, b = 0, c = 0, d = 0, e = 0, f = 0;
  fX = sy * cp; fY = sp; fZ = cy * cp;
  // (the right side of someone who looks along +z is -x: x east, z south, y up)
  a = 0 - cy; b = 0; c = sy; d = 0 - sy * sp; e = cp; f = 0 - cy * sp;
  rX = a * cr + d * sr; rY = b * cr + e * sr; rZ = c * cr + f * sr; uX = d * cr - a * sr; uY = e * cr - b * sr; uZ = f * cr - c * sr;
  tanH = tand(afov / 2);
}
function eyeKeep() {
  cX0 = cX; cY0 = cY; cZ0 = cZ; fX0 = fX; fY0 = fY; fZ0 = fZ; rX0 = rX; rY0 = rY; rZ0 = rZ; uX0 = uX; uY0 = uY; uZ0 = uZ; tanH0 = tanH;
}

// (how much farther the sky is turned than the map says)
let skAdd = 0;
// ---- which weather (see SKR)
function M_TURN(z, x, xy, yz, xz, d) { dx = x; x = dx * l + z * i; z = z * l - dx * i; dx = xy; xy = dx * l + yz * i; yz = yz * l - dx * i; dx = xz; xz = dx * (l * l - i * i) - 4 * d * l * i; d = d * (l * l - i * i) + dx * l * i; }
function skySet(ak) {
  let k = ak * 1, b = (SKR[ak] - 1) * SKN, i = 0, l = 0;
  suX = SKY[b + 1]; suY = SKY[b + 2]; suZ = SKY[b + 3]; suR = SKY[b + 4]; suG = SKY[b + 5]; suB = SKY[b + 6]; skT = SKY[b + 7]; skI = IMB[SKY[b + 8]];
  b += 8;
  hr1 = SKY[b + 1]; hg1 = SKY[b + 2]; hb1 = SKY[b + 3]; hr2 = SKY[b + 4]; hg2 = SKY[b + 5]; hb2 = SKY[b + 6]; hr3 = SKY[b + 7]; hg3 = SKY[b + 8]; hb3 = SKY[b + 9]; b += 9;
  hr4 = SKY[b + 1]; hg4 = SKY[b + 2]; hb4 = SKY[b + 3]; hr5 = SKY[b + 4]; hg5 = SKY[b + 5]; hb5 = SKY[b + 6]; hr6 = SKY[b + 7]; hg6 = SKY[b + 8]; hb6 = SKY[b + 9]; b += 9;
  hr7 = SKY[b + 1]; hg7 = SKY[b + 2]; hb7 = SKY[b + 3]; hr8 = SKY[b + 4]; hg8 = SKY[b + 5]; hb8 = SKY[b + 6]; hr9 = SKY[b + 7]; hg9 = SKY[b + 8]; hb9 = SKY[b + 9];
  // (every map has it turned another way: with it turn the sun and the nine numbers)
  i = 2; if (ak == 1) i = 1; skTurn = MPS[mapN * MPN - MPN + 4 + i] + skAdd; if (ak == 3) skTurn += 180; if (skTurn >= 360) skTurn -= 360; l = cosd(skTurn); i = sind(skTurn); dx = suX; suX = dx * l + suZ * i; suZ = suZ * l - dx * i;
  M_TURN(hr3, hr4, hr5, hr6, hr8, hr9); M_TURN(hg3, hg4, hg5, hg6, hg8, hg9); M_TURN(hb3, hb4, hb5, hb6, hb8, hb9); i = 0;
  l = 1 / Math.sqrt(suX * suX + suZ * suZ + 0.000001); sAX = 0 - suZ * l; sAZ = suX * l;
  // the haze has the colour of the sky low down
  hzR = 0; hzG = 0; hzB = 0; hazR = 0; hazG = 0; hazB = 0; hbzR = 0; hbzG = 0; hbzB = 0; l = suR; b = suG; k = suB; suR = 0; suG = 0; suB = 0;
  while (i < 32) { dx = cosd(i * 11.25); dy = 0.03; dz = sind(i * 11.25); sky(3); hzR += tR / 32; hzG += tG / 32; hzB += tB / 32; hazR += tR * dx / 16; hazG += tG * dx / 16; hazB += tB * dx / 16; hbzR += tR * dz / 16; hbzG += tG * dz / 16; hbzB += tB * dz / 16; i++; }
  suR = l; suG = b; suB = k; k = ak * 1;
  l = 0.21 * (hr1 + hr2 + 2 * hr7) + 0.72 * (hg1 + hg2 + 2 * hg7) + 0.07 * (hb1 + hb2 + 2 * hb7); l = l * 0.31831 + suY * (0.21 * suR + 0.72 * suG + 0.07 * suB) * 0.31831;
  expo = 0.75 / l; exR = expo * WBR[ak]; exB = expo * WBB[ak]; hzK = SKH[ak] * 1; hzS = 0.4; if (ak == 3) hzS = 0.9; wnK = SKW[ak] * 1; clK = SKC[ak] * 1;
  // (snow: light comes from below too)
  snK = 0; snF = 0; if (ak > 4) snK = 1; if (ak == 6) snF = 1;
  if (snK > 0) { l = 0.26 * (hr1 + hr2 + 2 * hr7 + suY * suR); hr1 += l; hr2 -= l; l = 0.26 * (hg1 + hg2 + 2 * hg7 + suY * suG); hg1 += l; hg2 -= l; l = 0.26 * (hb1 + hb2 + 2 * hb7 + suY * suB); hb1 += l; hb2 -= l; expo = expo * 0.92; exR = exR * 0.92; exB = exB * 0.92; }
  fgK = 0; rnK = 0; if (ak == 3) fgK = 0.012; if (ak == 4) rnK = 1; fgY = MPS[mapN * MPN - MPN + 10]; fgH = MPS[mapN * MPN - MPN + 11];
}
