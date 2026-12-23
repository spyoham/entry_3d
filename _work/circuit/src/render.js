// ============================================================
// The picture. Four programs for the graphics card (functions whose names begin with $GPU):
//   $GPU_trace  a ray for every pixel of a picture tW x tH, with the sun's shadow and what glass and paint mirror
//   $GPU_show   the picture, sW x sH: this one's rays with those of the last pictures, moved to where they belong now
//   $GPU_tone   as the screen shows it
//   $GPU_keep   it becomes the last picture
// Without the card the same blocks run on the processor (the accelerator shares them among its threads), as a small picture.
// ============================================================
let $GPU_STATE = 0, $GPU_LEFT = 0, $GPU_LISTS = 0, $GPU_SEND = 0;
// the rays' colours, and how far each has moved on the screen since the last picture; the picture; the last one
let $GPU_PR = [], $GPU_PG = [], $GPU_PB = [], $GPU_PU = [], $GPU_PV = [], $GPU_NR = [], $GPU_NG = [], $GPU_NB = [], $GPU_OR = [], $GPU_OG = [], $GPU_OB = [];
// the eye: where, forward, right, up; half the picture's width one metre away; the same of the last picture
let cX = 0, cY = 0, cZ = 0, fX = 0, fY = 0, fZ = 1, rX = 1, rY = 0, rZ = 0, uX = 0, uY = 1, uZ = 0, tanH = 1;
let cX0 = 0, cY0 = 0, cZ0 = 0, fX0 = 0, fY0 = 0, fZ0 = 1, rX0 = 1, rY0 = 0, rZ0 = 0, uX0 = 0, uY0 = 1, uZ0 = 0, tanH0 = 1;
// where in its pixel the ray goes through (0 .. 1); how light the picture is; how much of a new ray the picture takes at least; haze by the metre
// (exR, exB: the picture's white, for a sky that is all blue)
let exR = 1, exB = 1, WBR = [1, 1, 1.1, 1.06], WBB = [1, 1, 0.74, 0.87];
let jX = 0.5, jY = 0.5, expo = 1, taA = 0.1, hzK = 0.0001, sunS = 0.0047, sAX = 1, sAZ = 0, mirOn = 1, HALTON = [], OBJ0 = [];
let tW = 0, tH = 0, sW = 0, sH = 0;

// (what is left behind by some rays only: no pixel is to find another one's)
function M_CLEAR() {
  hT = 0; hK = 0; hP = 0; hU = 0; hV = 0; hO = 0; gT = 0; gP = 0; gU = 0; gV = 0; gO = 0; anyH = 0; nX = 0; nY = 0; nZ = 0; pX = 0; pY = 0; pZ = 0; aR = 0; aG = 0; aB = 0; sRo = 1; sMe = 0; sCo = 0; sAO = 1; emR = 0; emG = 0; emB = 0; sTh = 0;
  tR = 0; tG = 0; tB = 0; cR = 0; cG = 0; cB = 0; nz0 = 0; nz1 = 0; ox = 0; oy = 0; oz = 0; dx = 0; dy = 0; dz = 0;
}
function $GPU_trace(aw, ah) {
  let w = aw * 1, h = ah * 1, x = 0, y = 0, i = 0, n = 0, go = 1, mode = 0, left = 1, wr = 1, wg = 1, wb = 1, qx = 0, qy = 0, qz = 0, qu = 0, qv = 0, qw = 0, mr = 0, mg = 0, mb = 0, vx = 0, vy = 0, vz = 0, vt = 0, lit = 0, sh = 0, r = 0, g = 0, b = 0, f = 0, k = 0, u = 0, v = 0, z = 0, mu = 0, mv = 0, mo = 0, px = 0, py = 0, pz = 0, o = 0, a = 0, c = 0;
  while (y < h) {
    x = 0;
    while (x < w) {
      M_CLEAR();
      nz0 = 0.06711056 * x + 0.00583715 * y; nz0 = 52.9829189 * (nz0 - Math.floor(nz0)) + frN * 0.6180340; nz0 = nz0 - Math.floor(nz0);
      nz1 = 0.00583715 * x + 0.06711056 * y; nz1 = 52.9829189 * (nz1 - Math.floor(nz1)) + frN * 0.7548777; nz1 = nz1 - Math.floor(nz1);
      u = ((x + jX) / w * 2 - 1) * tanH; v = (h - 2 * (y + jY)) / w * tanH;
      dx = fX + rX * u + uX * v; dy = fY + rY * u + uY * v; dz = fZ + rZ * u + uZ * v; f = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz); dx = dx * f; dy = dy * f; dz = dz * f;
      ox = cX; oy = cY; oz = cZ;
      n = 0; go = 1; mode = 0; left = mirOn; wr = 1; wg = 1; wb = 1; qx = 0; qy = 0; qz = 0; qu = 0; qv = 0; qw = 0; mr = 0; mg = 0; mb = 0; r = 0; g = 0; b = 0; vx = dx; vy = dy; vz = dz; vt = 0; lit = 0; sh = 0; mu = 0; mv = 0; mo = 0;
      while (go == 1 && n < 4) {
        anyH = mode;
        trace(60000);
        lit = 0;
        if (mode == 0) {
          if (n == 0) {
            // where this was in the last picture
            f = hT; if (hK == 0) f = 50000;
            px = ox + dx * f; py = oy + dy * f; pz = oz + dz * f;
            if (hO > 0) {
              // (100 more: this is a thing that moves)
              mo = 100; o = hO * 16 - 16; px = px - OBJ[o + 10]; py = py - OBJ[o + 11]; pz = pz - OBJ[o + 12];
              a = px * OBJ[o + 1] + py * OBJ[o + 2] + pz * OBJ[o + 3]; c = px * OBJ[o + 4] + py * OBJ[o + 5] + pz * OBJ[o + 6]; k = px * OBJ[o + 7] + py * OBJ[o + 8] + pz * OBJ[o + 9];
              px = OBJ0[o + 1] * a + OBJ0[o + 4] * c + OBJ0[o + 7] * k + OBJ0[o + 10]; py = OBJ0[o + 2] * a + OBJ0[o + 5] * c + OBJ0[o + 8] * k + OBJ0[o + 11]; pz = OBJ0[o + 3] * a + OBJ0[o + 6] * c + OBJ0[o + 9] * k + OBJ0[o + 12];
            }
            px = px - cX0; py = py - cY0; pz = pz - cZ0; z = px * fX0 + py * fY0 + pz * fZ0;
            if (z > 0.01) { z = 0.5 / (z * tanH0); mu = 0.5 + (px * rX0 + py * rY0 + pz * rZ0) * z - (x + jX) / w; mv = 0.5 * h / w - (px * uX0 + py * uY0 + pz * uZ0) * z - (y + jY) / w; } else mu = 9;
          }
          vt = hT; vx = dx; vy = dy; vz = dz;
          if (left == 1 && gP > 0 && gT < hT) {
            // a pane of glass: what it mirrors, and less of what is behind it
            facing(gP, gU, gV, gO); f = 1 + nX * dx + nY * dy + nZ * dz; f = f * f * f * f * f * 0.9 + 0.07; k = $GPU_T[gP * 10 + 10]; k = (k - Math.floor(k / 1000) * 1000) * 16 - 16;
            mr = f; mg = f; mb = f; a = 1 - f; c = a * eyIn; a = a - c; wr = a * MT[k + 6] + c; wg = a * MT[k + 7] + c; wb = a * MT[k + 8] + c; left = 0;
            f = 0 - 2 * (nX * dx + nY * dy + nZ * dz); qu = dx + nX * f; qv = dy + nY * f; qw = dz + nZ * f; qx = ox + dx * gT + nX * 0.004; qy = oy + dy * gT + nY * 0.004; qz = oz + dz * gT + nZ * 0.004;
          }
          surface();
          if (hK == 0) lit = 2;
          else {
            if (hK <= 2) beside();
            if (left == 1 && hK == 3) {
              f = 1 + nX * dx + nY * dy + nZ * dz; if (f < 0) f = 0; f = f * f * f * f * f; k = 0;
              if (sCo > 0) { k = 0.04 + 0.9 * f; mr = k; mg = k; mb = k; }
              else if (sMe > 0.3 && sRo < 0.36) { k = 1; mr = aR + (1 - aR) * f; mg = aG + (1 - aG) * f; mb = aB + (1 - aB) * f; }
              if (k > 0) {
                left = 0; mr = mr * wr * sAO; mg = mg * wg * sAO; mb = mb * wb * sAO;
                f = 0 - 2 * (nX * dx + nY * dy + nZ * dz); qu = dx + nX * f; qv = dy + nY * f; qw = dz + nZ * f; qx = pX + nX * 0.004; qy = pY + nY * 0.004; qz = pZ + nZ * 0.004;
              }
            }
            lit = 1; sh = 0;
            if (nX * suX + nY * suY + nZ * suZ > 0 || sTh > 0) if (suR > 0.05) {
              // is the sun behind something? (its disc has a width)
              lit = 0; mode = 1; k = 0.012 + vt * 0.0006; if (sTh > 0) k = $GPU_T[hP * 10 + 4] * 0.35;
              ox = pX + nX * k; oy = pY + nY * k; oz = pZ + nZ * k; if (sTh > 0) { ox = pX + suX * k; oy = pY + suY * k; oz = pZ + suZ * k; }
              f = Math.sqrt(nz1) * sunS; u = f * cosd(nz0 * 360); v = f * sind(nz0 * 360);
              dx = suX + sAX * u - suY * sAZ * v; dy = suY + (suX * sAZ - suZ * sAX) * v * -1; dz = suZ + sAZ * u + suY * sAX * v;
            }
          }
        } else {
          // (a crown lets some light through)
          mode = 0; lit = 1; sh = 1; if (hK > 0) sh = 0; if (hK == 4) sh = 0.12; dx = vx; dy = vy; dz = vz;
        }
        if (lit > 0) {
          if (lit == 1) {
            light(sh);
            // the haze
            f = vt * hzK; f = 1 - 1 / (1 + f * (1 + f * (0.5 + f * 0.1667))); k = dx * suX + dy * suY + dz * suZ; if (k < 0) k = 0; k = 1 + k * k * k * k * 0.8;
            cR += (hzR * k - cR) * f; cG += (hzG * k - cG) * f; cB += (hzB * k - cB) * f;
          }
          r += cR * wr; g += cG * wg; b += cB * wb;
          if (mr > 0.004) {
            // on to what is mirrored
            wr = mr; wg = mg; wb = mb; mr = 0; ox = qx; oy = qy; oz = qz; dx = qu; dy = qv; dz = qw;
          } else go = 0;
        }
        n++;
      }
      r = r * exR; g = g * expo; b = b * exB; f = r; if (g > f) f = g; if (b > f) f = b; f = 1 / (1 + f);
      x++; i = y * w + x;
      $GPU_PR[i] = r * f; $GPU_PG[i] = g * f; $GPU_PB[i] = b * f; $GPU_PU[i] = mu + mo; $GPU_PV[i] = mv;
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
function $GPU_show(aw, ah, abw, abh, ahist) {
  let w = aw * 1, h = ah * 1, bw = abw * 1, bh = abh * 1, hist = ahist * 1, x = 0, y = 0, i = 0, j = 0, k = 0, sx = 0, sy = 0, ix = 0, iy = 0, r = 0, g = 0, b = 0, c = 0, d = 0, e = 0, q = 0, s = 0, m1 = 0, m2 = 0, m3 = 0, v1 = 0, v2 = 0, v3 = 0, l1 = 0, l2 = 0, l3 = 0, t1 = 0, t2 = 0, t3 = 0, a1 = 0, a2 = 0, a3 = 0, px = 0, py = 0, near = 0, X = 0, Y = 0, f = 0, o1 = 0, o2 = 0, o3 = 0;
  let w0 = 0, nm = 0, om = 0, mc = 0, w1 = 0, w2 = 0, w3 = 0, z0 = 0, z1 = 0, z2 = 0, z3 = 0, ws = 0;
  while (y < h) {
    x = 0;
    while (x < w) {
      sx = (x + 0.5) * bw / w; sy = (y + 0.5) * bh / h; ix = Math.floor(sx - jX + 0.5); iy = Math.floor(sy - jY + 0.5);
      k = 0; r = 0; g = 0; b = 0; s = 0; m1 = 0; m2 = 0; m3 = 0; v1 = 0; v2 = 0; v3 = 0; l1 = 9; l2 = 9; l3 = 9; t1 = 0; t2 = 0; t3 = 0; near = 0; c = 0; nm = 0;
      while (k < 9) {
        j = Math.floor(k / 3); X = ix + k - 3 * j - 1; Y = iy + j - 1;
        d = X + jX - sx; e = Y + jY - sy; d = (d * d + e * e) * 1.1; if (k == 4) near = d;
        if (X < 0) X = 0; if (Y < 0) Y = 0; if (X > bw - 1) X = bw - 1; if (Y > bh - 1) Y = bh - 1; i = Y * bw + X + 1; if (k == 4) c = i;
        a1 = $GPU_PR[i]; a2 = $GPU_PG[i]; a3 = $GPU_PB[i]; if ($GPU_PU[i] > 50) nm++;
        d = 1 - d * 0.36; if (d < 0) d = 0; d = d * d * d * d; d = d * d;
        r += a1 * d; g += a2 * d; b += a3 * d; s += d;
        m1 += a1; m2 += a2; m3 += a3; v1 += a1 * a1; v2 += a2 * a2; v3 += a3 * a3;
        if (a1 < l1) l1 = a1; if (a2 < l2) l2 = a2; if (a3 < l3) l3 = a3; if (a1 > t1) t1 = a1; if (a2 > t2) t2 = a2; if (a3 > t3) t3 = a3;
        k++;
      }
      s = s + 0.00001; r = (r + 0.00001 * m1 / 9) / s; g = (g + 0.00001 * m2 / 9) / s; b = (b + 0.00001 * m3 / 9) / s;
      m1 = m1 / 9; m2 = m2 / 9; m3 = m3 / 9;
      mc = 0; px = $GPU_PU[c]; if (px > 50) { px = px - 100; mc = 4; } px = x + 0.5 + px * w; py = y + 0.5 + $GPU_PV[c] * w;
      if (hist > 0 && px > 0.5 && py > 0.5 && px < w - 0.5 && py < h - 0.5) {
        // the last picture there (four by four of its pixels, so that it stays sharp)
        px = px - 0.5; py = py - 0.5; X = Math.floor(px); Y = Math.floor(py); d = px - X; e = py - Y;
        w0 = d * (-0.5 + d * (1 - 0.5 * d)); w1 = 1 + d * d * (1.5 * d - 2.5); w2 = d * (0.5 + d * (2 - 1.5 * d)); w3 = d * d * (0.5 * d - 0.5);
        z0 = e * (-0.5 + e * (1 - 0.5 * e)); z1 = 1 + e * e * (1.5 * e - 2.5); z2 = e * (0.5 + e * (2 - 1.5 * e)); z3 = e * e * (0.5 * e - 0.5);
        k = 0; o1 = 0; o2 = 0; o3 = 0; om = 0;
        while (k < 16) {
          j = Math.floor(k / 4); i = k - 4 * j; q = w0; if (i == 1) q = w1; if (i == 2) q = w2; if (i == 3) q = w3; f = z0; if (j == 1) f = z1; if (j == 2) f = z2; if (j == 3) f = z3; q = q * f;
          i = X + i - 1; j = Y + j - 1; if (i < 0) i = 0; if (j < 0) j = 0; if (i > w - 1) i = w - 1; if (j > h - 1) j = h - 1; i = j * w + i + 1;
          o1 += $GPU_OR[i] * q; o2 += $GPU_OG[i] * q; f = $GPU_OB[i]; if (f > 2) { f = f - 4; if (k == 5 || k == 6 || k == 9 || k == 10) om++; } o3 += f * q; k++;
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
      if (r < 0) r = 0; if (g < 0) g = 0; if (b < 0) b = 0; if (mc > 0 && b > 1.9) b = 1.9; $GPU_NR[i] = r; $GPU_NG[i] = g; $GPU_NB[i] = b + mc;
    }
    y++;
  }
}
// that picture as the screen shows it, a little sharper. (By itself: only what the processor wants to see comes back from the card)
function $GPU_tone(aw, ah) {
  let w = aw * 1, h = ah * 1, x = 0, y = 0, i = 0, k = 0, j = 0, r = 0, g = 0, b = 0, f = 0, q = 0, e = 0, o1 = 0, o2 = 0, o3 = 0, d = 0, a1 = 0, a2 = 0, a3 = 0, s1 = 0, s2 = 0, s3 = 0, lo = 0, hi = 0, l = 0, m = 0;
  while (y < h) {
    x = 0;
    while (x < w) {
      i = y * w + x + 1; r = $GPU_NR[i]; g = $GPU_NG[i]; b = $GPU_NB[i]; if (b > 2) b = b - 4; l = r + 2 * g + b; lo = l; hi = l; k = 0; s1 = 0; s2 = 0; s3 = 0;
      while (k < 4) {
        j = i; if (k == 0 && x > 0) j = i - 1; if (k == 1 && x < w - 1) j = i + 1; if (k == 2 && y > 0) j = i - w; if (k == 3 && y < h - 1) j = i + w;
        a1 = $GPU_NR[j]; a2 = $GPU_NG[j]; a3 = $GPU_NB[j]; if (a3 > 2) a3 = a3 - 4; s1 += a1; s2 += a2; s3 += a3; m = a1 + 2 * a2 + a3; if (m < lo) lo = m; if (m > hi) hi = m; k++;
      }
      // (less where the difference is great already)
      f = 0.42 * (1 - (hi - lo) / (hi + 0.02)); r += (r - s1 / 4) * f; g += (g - s2 / 4) * f; b += (b - s3 / 4) * f; if (r < 0) r = 0; if (g < 0) g = 0; if (b < 0) b = 0;
      f = r; if (g > f) f = g; if (b > f) f = b; if (f > 0.985) f = 0.985; f = 1 / (1 - f);
      M_TONE(o1, r * f); M_TONE(o2, g * f); M_TONE(o3, b * f);
      // (half a step of noise: no bands in the sky)
      d = 0.06711056 * x + 0.00583715 * y; d = 52.9829189 * (d - Math.floor(d)); d = d - Math.floor(d);
      a1 = Math.floor(o1 + d); a2 = Math.floor(o2 + d); a3 = Math.floor(o3 + d); if (a1 > 255) a1 = 255; if (a2 > 255) a2 = 255; if (a3 > 255) a3 = 255;
      x++; $SCREEN[i] = (a1 * 256 + a2) * 256 + a3;
    }
    y++;
  }
}
function $GPU_keep(aw, ah) {
  let w = aw * 1, h = ah * 1, x = 0, y = 0, i = 0;
  while (y < h) {
    x = 0;
    while (x < w) { x++; i = y * w + x; $GPU_OR[i] = $GPU_NR[i] * 1; $GPU_OG[i] = $GPU_NG[i] * 1; $GPU_OB[i] = $GPU_NB[i] * 1; }
    y++;
  }
}

// the lists the pictures lie in: room for n pixels (nothing of it is ever read by the processor while the card draws)
function roomFor(an) {
  let n = an * 1;
  while ($GPU_PR.length < n) { $GPU_PR.push(0); $GPU_PG.push(0); $GPU_PB.push(0); $GPU_PU.push(0); $GPU_PV.push(0); $GPU_NR.push(0); $GPU_NG.push(0); $GPU_NB.push(0); $GPU_OR.push(0); $GPU_OG.push(0); $GPU_OB.push(0); $SCREEN.push(0); }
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

// ---- which sky: 1 clouds and sun, 2 late afternoon, 3 sunset, 4 overcast
function M_TURN(z, x, xy, yz, xz, d) { dx = x; x = dx * l + z * i; z = z * l - dx * i; dx = xy; xy = dx * l + yz * i; yz = yz * l - dx * i; dx = xz; xz = dx * (l * l - i * i) - 4 * d * l * i; d = d * (l * l - i * i) + dx * l * i; }
function skySet(ak) {
  let k = ak * 1, b = (k - 1) * SKN, i = 0, l = 0;
  suX = SKY[b + 1]; suY = SKY[b + 2]; suZ = SKY[b + 3]; suR = SKY[b + 4]; suG = SKY[b + 5]; suB = SKY[b + 6]; skT = SKY[b + 7]; skI = IMB[SKY[b + 8]];
  b += 8;
  hr1 = SKY[b + 1]; hg1 = SKY[b + 2]; hb1 = SKY[b + 3]; hr2 = SKY[b + 4]; hg2 = SKY[b + 5]; hb2 = SKY[b + 6]; hr3 = SKY[b + 7]; hg3 = SKY[b + 8]; hb3 = SKY[b + 9]; b += 9;
  hr4 = SKY[b + 1]; hg4 = SKY[b + 2]; hb4 = SKY[b + 3]; hr5 = SKY[b + 4]; hg5 = SKY[b + 5]; hb5 = SKY[b + 6]; hr6 = SKY[b + 7]; hg6 = SKY[b + 8]; hb6 = SKY[b + 9]; b += 9;
  hr7 = SKY[b + 1]; hg7 = SKY[b + 2]; hb7 = SKY[b + 3]; hr8 = SKY[b + 4]; hg8 = SKY[b + 5]; hb8 = SKY[b + 6]; hr9 = SKY[b + 7]; hg9 = SKY[b + 8]; hb9 = SKY[b + 9];
  // (every circuit has it turned another way: with it turn the sun and the nine numbers)
  skTurn = MPS[mapN * MPN - MPN + 15 + ak]; l = cosd(skTurn); i = sind(skTurn); dx = suX; suX = dx * l + suZ * i; suZ = suZ * l - dx * i;
  M_TURN(hr3, hr4, hr5, hr6, hr8, hr9); M_TURN(hg3, hg4, hg5, hg6, hg8, hg9); M_TURN(hb3, hb4, hb5, hb6, hb8, hb9); i = 0;
  l = 1 / Math.sqrt(suX * suX + suZ * suZ + 0.000001); sAX = 0 - suZ * l; sAZ = suX * l;
  // the haze has the colour of the sky low down
  hzR = 0; hzG = 0; hzB = 0; l = suR; b = suG; k = suB; suR = 0; suG = 0; suB = 0;
  while (i < 32) { dx = cosd(i * 11.25); dy = 0.03; dz = sind(i * 11.25); sky(3); hzR += tR / 32; hzG += tG / 32; hzB += tB / 32; i++; }
  suR = l; suG = b; suB = k; k = ak * 1;
  l = 0.21 * (hr1 + hr2 + 2 * hr7) + 0.72 * (hg1 + hg2 + 2 * hg7) + 0.07 * (hb1 + hb2 + 2 * hb7); l = l * 0.31831 + suY * (0.21 * suR + 0.72 * suG + 0.07 * suB) * 0.31831;
  expo = 0.75 / l; if (ak == 3) expo = expo * 0.8; exR = expo * WBR[ak]; exB = expo * WBB[ak]; lampF = 0; hzK = 0.00007; if (k == 4) hzK = 0.00016; if (k >= 3) lampF = 8 / expo;
}
