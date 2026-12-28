// ============================================================
// The picture of a hit: the tank as if it were glass, what sits in it, and the shell's way through. One more program for the card ($GPU_xray) into a list of its own; $GPU_tone puts it into a corner
// of the picture; the ways are drawn over it with the brush (src/hud.js).
// ============================================================
let $GPU_XR = [];
// which ball of TBA it is in (src/main.js hands it to the rays, for this program only)
let xrB = 0;
// what is inside, 10 numbers each: middle in the world, half its size, where its body's directions begin in OBJ, what it is, how whole (1 .. 0), 1: this hit has done it
let XBX = [], xbN = 0;
// how long it is still shown (s), where on the screen (pixels) and how large; whose tank; the shell's direction as the hull sees it (degrees); before the hit how whole everything was
let hxT = 0, hxS = 0, hxX = 0, hxY = 0, hxW = 520, hxH = 330, hxC = 1, hxA = 0, hxG = 0, HMD = [];
// its eye: where, ahead, to the right, up; half its width one metre away
let xE1 = 0, xE2 = 0, xE3 = 0, xF1 = 0, xF2 = 0, xF3 = 1, xR1 = 1, xR2 = 0, xR3 = 0, xU1 = 0, xU2 = 1, xU3 = 0, xT = 0.4;
// what is to be told about it (the last hit that concerns the player)
let hsR = 0, hsA = 0, hsM = 0, hsB = 0, hsF = 0, hsD = 0, hsG = 0, hsO = 0;
// ---- a hit begins: whom; and it is over
function hitOpen(ac) { let i = 0, m = ac * MMX - MMX; while (HMD.length < MMX) HMD.push(0); while (i < MMX) { i++; HMD[i] = MDS[m + i]; } hcN = 0; }
function hitDone(ac) { hxC = ac * 1; hxT = 5.5; hsR = htR; hsA = htA; hsM = htM; hsB = htB; hsF = htF; hsD = htD; hsG = htG; hsO = htO; hxA = ang(HCS[4] - HCS[1], HCS[6] - HCS[3]); }
// ---- where its eye is now, and what the card has to know
function xrayPlace(adt) {
  let c = hxC, b = c * 9 - 9, a = 0, p = -17, s = 0, d = 0, q = 0, r = 0, x = 0, y = 0, z = 0, n = 0, m = c * MMX - MMX, i = 0;
  hxT -= adt; hxG += adt; hxS = 0;
  if (hxT > 0 && NT >= c && mpO == 0) {
    hxS = 1; a = hxA + 26 + (5.5 - hxT) * 7; s = sind(a); d = cosd(a); q = sind(p); r = cosd(p);
    x = s * r; y = q; z = d * r; xF1 = trC3(b + 1, x, y, z); xF2 = trC3(b + 2, x, y, z); xF3 = trC3(b + 3, x, y, z);
    x = 0 - d; z = s; xR1 = x * TRO[b + 1] + z * TRO[b + 7]; xR2 = x * TRO[b + 2] + z * TRO[b + 8]; xR3 = x * TRO[b + 3] + z * TRO[b + 9];
    x = 0 - s * q; y = r; z = 0 - d * q; xU1 = trC3(b + 1, x, y, z); xU2 = trC3(b + 2, x, y, z); xU3 = trC3(b + 3, x, y, z);
    // (towards the middle of its hull, not of its turret; the longer it is, the farther off)
    xT = 0.36; i = TNK[c] * SPN - SPN; a = (TKS[i + 30] + TKS[i + 31]) / 2; q = 1.9 * (TKS[i + 30] - TKS[i + 31]); if (q < 11) q = 11; xE1 = TPX[c] + TRO[b + 4] * 1.3 + TRO[b + 7] * a - xF1 * q; xE2 = TPY[c] + TRO[b + 5] * 1.3 + TRO[b + 8] * a - xF2 * q; xE3 = TPZ[c] + TRO[b + 6] * 1.3 + TRO[b + 9] * a - xF3 * q;
    hxW = Math.floor(sW * 0.325); hxH = Math.floor(sH * 0.36); hxX = sW - hxW - Math.floor(sW * 0.012); hxY = Math.floor(sH * 0.1); while ($GPU_XR.length < 200000) $GPU_XR.push(0);
    xrayThings(c); while (n < xbN) { i = n * 10; n++; if (MDS[m + n] < HMD[n] - 1 && 5.5 - hxT > 0.8) XBX[i + 10] = 1; if (5.5 - hxT <= 0.8) XBX[i + 9] = HMD[n] / 100; }
  } else xrB = 0;
}
// what sits in tank ac, where it is now; and which ball of the list is the tank's
function xrayThings(ac) {
  let c = ac * 1, k = TNK[c] * SPN - SPN, m = c * MMX - MMX, n = 0, i = 0, j = 0, e = 0, x = 0, y = 0, z = 0;
  xrB = 1; while (xrB < NTB && TBA[xrB * 6 - 1] != TFE[c]) xrB++;
  xbN = TKS[k + 29]; e = TKS[k + 28] * INN; while (XBX.length < MMX * 10) XBX.push(0);
  while (n < xbN) {
    i = n * 10; j = (TFO[c] + INS[e + 2] + 1) * 16 - 16; x = INS[e + 3]; y = INS[e + 4]; z = INS[e + 5]; n++;
    XBX[i + 1] = OBJ[j + 10] + obC(j + 1, x, y, z); XBX[i + 2] = OBJ[j + 11] + obC(j + 2, x, y, z); XBX[i + 3] = OBJ[j + 12] + obC(j + 3, x, y, z);
    XBX[i + 4] = INS[e + 6]; XBX[i + 5] = INS[e + 7]; XBX[i + 6] = INS[e + 8]; XBX[i + 7] = j; XBX[i + 8] = INS[e + 1]; XBX[i + 9] = MDS[m + n] / 100; XBX[i + 10] = 0; e += INN;
  }
}
// what kind av is painted like (3 colours)
let XCO = [0.72, 0.8, 0.84, 0.72, 0.8, 0.84, 0.72, 0.8, 0.84, 0.72, 0.8, 0.84, 0.72, 0.8, 0.84, 0.86, 0.6, 0.16, 0.42, 0.5, 0.56, 0.5, 0.46, 0.58, 0.66, 0.42, 0.2, 0.55, 0.58, 0.62, 0.36, 0.55, 0.48, 0.86, 0.6, 0.16];
function $GPU_xray(aw, ah) {
  let w = aw * 1, h = ah * 1, x = 0, y = 0, i = 0, n = 0, b = 0, j = 0, u = 0, v = 0, f = 0, near = 0, kd = 0, sh = 0, st = 0, hi = 0, wx = 0, wy = 0, wz = 0, lx = 0, ly = 0, lz = 0, ex = 0, ey = 0, ez = 0, t0 = 0, t1 = 0, a = 0, c = 0, d = 0, e = 0, T = 0, r = 0, g = 0, l = 0, q = 0, hx = 0, hy = 0, hz = 0;
  while (y < h) {
    x = 0;
    while (x < w) {
      M_HEAVY(q); M_CLEAR(); u = ((x + 0.5) / w * 2 - 1) * xT; v = (h - 2 * y - 1) / w * xT; dx = xF1 + xR1 * u + xU1 * v; dy = xF2 + xR2 * u + xU2 * v; dz = xF3 + xR3 * u + xU3 * v; f = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz); dx = dx * f; dy = dy * f; dz = dz * f; ox = xE1; oy = xE2; oz = xE3;
      // the nearest of the things inside: people are a body and a head, everything else a box
      near = 40 + nil; kd = nil; sh = nil; st = nil; hi = nil; n = nil;
      while (n < xbN) {
        b = n * 10; n++; j = XBX[b + 7]; wx = ox - XBX[b + 1]; wy = oy - XBX[b + 2]; wz = oz - XBX[b + 3]; hx = XBX[b + 4]; hy = XBX[b + 5]; hz = XBX[b + 6];
        lx = obR(j + 1, wx, wy, wz); ly = obR(j + 4, wx, wy, wz); lz = obR(j + 7, wx, wy, wz); ex = obR(j + 1, dx, dy, dz); ey = obR(j + 4, dx, dy, dz); ez = obR(j + 7, dx, dy, dz);
        t0 = 99; f = 0;
        if (XBX[b + 8] < 6) {
          c = ly - hy * 0.74; d = lx * ex + c * ey + lz * ez; e = d * d - lx * lx - c * c - lz * lz + 0.0144; if (e > 0) { e = Math.sqrt(e); t0 = 0 - d - e; f = e / 0.12; }
          lx = lx / hx; ly = (ly / hy + 0.24) / 0.76; lz = lz / hz; ex = ex / hx; ey = ey / hy / 0.76; ez = ez / hz; a = ex * ex + ey * ey + ez * ez; d = lx * ex + ly * ey + lz * ez; e = d * d - a * (lx * lx + ly * ly + lz * lz - 1); if (e > 0) { e = Math.sqrt(e); c = (0 - d - e) / a; if (c < t0) { t0 = c; f = e / Math.sqrt(a); } }
        } else {
          M_INV(c, ex); u = 0 - lx * c; v = Math.abs(hx * c); t0 = u - v; t1 = u + v; f = 0.62; M_INV(c, ey); u = 0 - ly * c; v = Math.abs(hy * c); if (u - v > t0) { t0 = u - v; f = 0.95; } if (u + v < t1) t1 = u + v; M_INV(c, ez); u = 0 - lz * c; v = Math.abs(hz * c); if (u - v > t0) { t0 = u - v; f = 0.78; } if (u + v < t1) t1 = u + v; if (t0 > t1) t0 = 99;
        }
        if (t0 > 0 && t0 < near) { near = t0; kd = XBX[b + 8]; sh = f; st = XBX[b + 9]; hi = XBX[b + 10]; }
      }
      // the armour before it, plate by plate: the more it is seen from the side and the thicker it is, the less comes through
      T = 1 + nil; r = nil; g = nil; l = nil; n = nil;
      while (n < 9) {
        n++; trace(near);
        if (hK == 3) {
          plateAt(); q = skA / 90; if (q > 1) q = 1; a = 1 - Math.abs(skC); a = 0.02 + 0.075 * q + a * a * (0.1 + 0.5 * q); c = 0.45 + 0.55 * Math.abs(skY); r += T * a * 0.5 * c; g += T * a * 0.68 * c; l += T * a * 0.82 * c; T = T * (1 - a);
          f = hT + 0.003; ox += dx * f; oy += dy * f; oz += dz * f; near = near - f; if (near < 0.004) n = 99;
        } else n = 99;
      }
      if (kd > 0) {
        f = 0.35 + 0.65 * sh; j = kd * 3 - 3; u = XCO[j + 1]; v = XCO[j + 2]; c = XCO[j + 3]; q = 1 - st; if (st < 0.01) q = 1.15; u += (0.86 - u) * q; v += (0.1 - v) * q; c += (0.06 - c) * q; if (hi > 0) f = f * (1.1 + 0.35 * xPu);
        // (what one looks through tints it only a little)
        T = T * 0.55 + 0.45; r = r * 0.5 + T * f * u; g = g * 0.5 + T * f * v; l = l * 0.5 + T * f * c;
      } else { f = 1 - y / h; r += T * (0.035 + 0.02 * f); g += T * (0.05 + 0.035 * f); l += T * (0.065 + 0.055 * f); }
      if (r > 1) r = 1; if (g > 1) g = 1; if (l > 1) l = 1; if (r < 0) r = 0; if (g < 0) g = 0; if (l < 0) l = 0;
      x++; i = y * w + x; $GPU_XR[i] = (Math.floor(Math.sqrt(r) * 255) * 256 + Math.floor(Math.sqrt(g) * 255)) * 256 + Math.floor(Math.sqrt(l) * 255);
    }
    y++;
  }
  M_CLEAR();
}
let xPu = 0;
