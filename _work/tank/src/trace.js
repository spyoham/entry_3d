// ============================================================
// A ray and what it meets first: the ground (a march over the heights that passes over everything lower than the ray in as large steps as
// it can), then what stands on it (two boxes at a time, nearest first), then the tanks, each thing of them in its own space.
// ============================================================
// the ray, and how far it looks; anyH 1: whether there is anything is all that is asked (shadows)
let ox = 0, oy = 0, oz = 0, dx = 0, dy = 0, dz = 0, anyH = 0;
// what it met: how far, what (0 nothing, 1 the ground, 2 the land beyond, 3 a triangle, 4 a tree), which record, where in it, of which object
let hT = 0, hK = 0, hP = 0, hU = 0, hV = 0, hO = 0;
// the width of a pixel one metre away; a random number of the pixel from 0 to 1; which picture
let pixA = 0.001, nz0 = 0.5, frN = 0;
// things, 16 numbers each: left, up, forward in the world (9), where (3), the root of its boxes (0: a group of the next ones), 1 or -1: a mirrored one, 0, how many of the next ones are in the group
let OBJ = [], NOB = 0;
// the balls round the tanks, 6 numbers each: where (3), the thing before its first one (all of it: its frame is the tank's), its last one, how large; the farthest from the eye first
let TBA = [], NTB = 0;
// noTr 1: trees are nothing (shells); xrO: only the tank in this ball, nothing else (src/hitcam.js)
// trM: trees nearer than this are not seen (what stands between the eye and the player's tank, by the picture's own rays only)
let noTr = 0, xrO = 0, trM = 0.5;
let ST = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
let SE = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
// Always 0, but the card's compiler does not know it. (Microsoft's, under every browser on Windows, follows the constants a variable begins with through the loops and gets some wrong: things that
// have been met were forgotten again, shadows were missing. What goes through a loop begins with this. test/views.mjs --cmp shows whether card and processor agree, test/misread.mjs which constant it is)
let nil = 0;
// 1 / a, large where a is nothing
// (a row or a column of the turning matrix in OBJ or TRO, from the cell `ai` on, times a direction; with a `let`, for the card refuses a function of nothing but a `return`: see build.mjs)
function obR(ai, ax, ay, az) { let v = OBJ[ai] * ax; return v + OBJ[ai + 1] * ay + OBJ[ai + 2] * az; }
function obC(ai, ax, ay, az) { let v = OBJ[ai] * ax; return v + OBJ[ai + 3] * ay + OBJ[ai + 6] * az; }
function trR3(ai, ax, ay, az) { let v = TRO[ai] * ax; return v + TRO[ai + 1] * ay + TRO[ai + 2] * az; }
function trC3(ai, ax, ay, az) { let v = TRO[ai] * ax; return v + TRO[ai + 3] * ay + TRO[ai + 6] * az; }
function M_INV(o, a) { o = a; if (Math.abs(o) < 0.0000001) o = 0.0000001; o = 1 / o; }

function trace(atm) {
  let t = nil, tm = atm * 1, n = nil, run = 1 + nil, S = 2 + nil, og = nil, W = 1024 + nil, hb = nil, mb = HM + nil, cs = 8 + nil, cw = 128 + nil, ix = 0, iy = 0, iz = 0, ep = 0, i = 0, j = 0, te = 0, tz = 0, y0 = 0, y1 = 0, h = 0, q = 0;
  let h0 = 0, h1 = 0, h2 = 0, h3 = 0, fa = 0, fb = 0, ta = 0, tb = 0, u = 0, v = 0, fm = 0, k = 0, g = 0, m = 0;
  hT = tm; hK = nil; hP = nil; hU = nil; hV = nil; hO = nil;
  M_INV(ix, dx); M_INV(iy, dy); M_INV(iz, dz);
  ep = 0.002 / (Math.abs(dx) + Math.abs(dz) + 0.0001);
  // (nothing is higher than this)
  if (dy >= 0 && oy > topH) run = 0; if (xrO > 0) run = 0;
  while (run == 1 && n < 220) {
    n++;
    i = Math.floor((ox + dx * t - og) / (cs * S)); j = Math.floor((oz + dz * t - og) / (cs * S));
    if (i < 0 || j < 0 || i >= cw || j >= cw) {
      if (S > 2) run = 0;
      else { S = 32; og = -7168; W = 512; hb = HF; mb = HFM; cs = 1; cw = 512; }
    } else {
      te = tm;
      q = i; if (dx > 0) q = i + 1;
      tz = (og + q * cs * S - ox) * ix; if (tz < te) te = tz;
      q = j; if (dz > 0) q = j + 1;
      tz = (og + q * cs * S - oz) * iz; if (tz < te) te = tz;
      if (te < t) te = t;
      y0 = oy + dy * t; y1 = oy + dy * te;
      h = $GPU_H[mb + (W * W - cw * cw) / 3 * 4 + j * cw + i + 1];
      q = y0; if (y1 < y0) q = y1;
      k = 0;
      if (q > h) k = 1;
      else if (cs > 1) { cs = cs / 2; cw = cw * 2; if (y0 > h) { q = (h - oy) * iy; if (q > t) t = q; } }
      else {
        // one square: its four heights
        q = hb + j * W + i + 1; k = 1; if (i >= W - 1) k = 0;
        h0 = $GPU_H[q]; h1 = $GPU_H[q + k]; if (j < W - 1) q += W;
        h2 = $GPU_H[q]; h3 = $GPU_H[q + k]; k = 1;
        u = (ox + dx * t - og) / S - i; v = (oz + dz * t - og) / S - j;
        fa = y0 - (h0 + (h1 - h0) * u + (h2 - h0) * v + (h0 - h1 - h2 + h3) * u * v);
        u = (ox + dx * te - og) / S - i; v = (oz + dz * te - og) / S - j;
        fb = y1 - (h0 + (h1 - h0) * u + (h2 - h0) * v + (h0 - h1 - h2 + h3) * u * v);
        if (fa <= 0 || fb <= 0) {
          ta = t; tb = te; g = nil; m = nil; if (ptN > 0 && S < 3) g = $GPU_G[Math.floor(j / 8) * 128 + Math.floor(i / 8) + 1];
          if (g > 0) {
            // (a crater: in steps through the layer in which its ground lies, to where the ray is under it)
            q = h0; if (h1 < q) q = h1; if (h2 < q) q = h2; if (h3 < q) q = h3; u = (h - oy) * iy; v = (q - 4 - oy) * iy; if (u > v) { q = u; u = v; v = q; } if (u > ta) ta = u; if (v < tb) tb = v;
            te = tb; q = ta; fm = nil;
            while (m < 7) {
              h = ta + (te - ta) * m / 6; m++; pit(g, ox + dx * h, oz + dz * h); u = (ox + dx * h - og) / S - i; v = (oz + dz * h - og) / S - j; fb = oy + dy * h - (h0 + (h1 - h0) * u + (h2 - h0) * v + (h0 - h1 - h2 + h3) * u * v) + ptD;
              if (fb <= 0) { tb = h; if (m > 1) tb = q + (h - q) * fm / (fm - fb); m = 9; } else { q = h; fm = fb; }
            }
          } else if (fa <= 0) tb = t;
          else {
            // (where the line between the two goes through nothing; once more from there)
            q = ta + (tb - ta) * fa / (fa - fb);
            u = (ox + dx * q - og) / S - i; v = (oz + dz * q - og) / S - j;
            fm = oy + dy * q - (h0 + (h1 - h0) * u + (h2 - h0) * v + (h0 - h1 - h2 + h3) * u * v);
            if (fm > 0) { ta = q; fa = fm; } else { tb = q; fb = fm; }
            if (fa - fb > 0.000001) tb = ta + (tb - ta) * fa / (fa - fb);
          }
          // (over the crater's ground all the way: on into the next square)
          if (m != 7) { run = 0; k = 0; if (tb < tm) { hT = tb; hK = 1; if (S > 2) hK = 2; } }
        }
      }
      if (k == 1) {
        t = te + ep;
        if (t >= tm) run = 0;
        if (cs < 64) { cs = cs * 2; cw = cw / 2; }
        // (above everything and on its way up)
        if (dy >= 0 && y1 > topH) run = 0;
      }
    }
  }
  if (anyH == 0 || hK == 0) things(ix, iy, iz);
}

// the boxes; aix ..: 1 / the ray's direction
function things(aix, aiy, aiz) {
  let lx = ox, ly = oy, lz = oz, ex = dx, ey = dy, ez = dz, ix = aix * 1, iy = aiy * 1, iz = aiz * 1, nd = wRt, sp = nil, ob = nil, n = nil, a = 0, b = 0, sx = 0, sy = 0, sz = 0, t0 = 0, t1 = 0, tn = 0, tf = 0, un = 0, uf = 0, go = 1 + nil;
  let q = 0, c = 0, k = 0, m = 0, e1x = 0, e1y = 0, e1z = 0, e2x = 0, e2y = 0, e2z = 0, px = 0, py = 0, pz = 0, det = 0, wx = 0, wy = 0, wz = 0, u = 0, v = 0, t = 0, oe = nil, ca = nil, cb = nil, vx = 0, vy = 0, vz = 0, jx = 0, jy = 0, jz = 0, qx = 0, qy = 0, qz = 0;
  // which tanks does it come near? (All rays ask this at the same time, before anything else: ten rounds of the long loop less for each.) Up to ten, the nearest on top of two piles of five in one number each
  if (xrO > 0) { ca = xrO; nd = 0; n = NTB; }
  while (n < NTB) {
    b = n * 6; wx = ox - TBA[b + 1]; wy = oy - TBA[b + 2]; wz = oz - TBA[b + 3]; t = 0 - (wx * dx + wy * dy + wz * dz); if (t < 0) t = 0;
    px = wx + dx * t; py = wy + dy * t; pz = wz + dz * t; n++; q = TBA[b + 6];
    if (px * px + py * py + pz * pz < q * q && t - q < hT) { if (cb < 160000) cb = cb * 20 + n; else ca = ca * 20 + n; }
  }
  if (ca == 0) { ca = cb; cb = 0; }
  n = nil;
  if (ix < 0) sx = 3; if (iy < 0) sy = 3; if (iz < 0) sz = 3;
  while (go == 1 && n < 900) {
    n++;
    if (nd > 0) {
      a = nd * 14 - 14;
      tn = ($GPU_B[a + 1 + sx] - lx) * ix; tf = ($GPU_B[a + 4 - sx] - lx) * ix;
      t0 = ($GPU_B[a + 2 + sy] - ly) * iy; t1 = ($GPU_B[a + 5 - sy] - ly) * iy; if (t0 > tn) tn = t0; if (t1 < tf) tf = t1;
      t0 = ($GPU_B[a + 3 + sz] - lz) * iz; t1 = ($GPU_B[a + 6 - sz] - lz) * iz; if (t0 > tn) tn = t0; if (t1 < tf) tf = t1;
      un = ($GPU_B[a + 7 + sx] - lx) * ix; uf = ($GPU_B[a + 10 - sx] - lx) * ix;
      t0 = ($GPU_B[a + 8 + sy] - ly) * iy; t1 = ($GPU_B[a + 11 - sy] - ly) * iy; if (t0 > un) un = t0; if (t1 < uf) uf = t1;
      t0 = ($GPU_B[a + 9 + sz] - lz) * iz; t1 = ($GPU_B[a + 12 - sz] - lz) * iz; if (t0 > un) un = t0; if (t1 < uf) uf = t1;
      nd = 0;
      if (tn <= tf && tf >= 0 && tn < hT) nd = $GPU_B[a + 13];
      if (un <= uf && uf >= 0 && un < hT) {
        b = $GPU_B[a + 14];
        if (nd == 0) nd = b;
        else {
          sp++;
          if (un < tn) { ST[sp] = nd; SE[sp] = tn; nd = b; } else { ST[sp] = b; SE[sp] = un; }
        }
      }
    } else if (nd < 0) {
      // a leaf: its first one; the rest of it stays for the next round
      b = 0 - nd; c = Math.floor(b / 8); k = b - c * 8; nd = 0; if (k > 1) nd = 0 - ((c + 1) * 8 + k - 1);
      a = c * 10; q = $GPU_T[a + 1];
      if (q > 90000) {
        // a tree: a card that faces the ray, with the picture of the side it is seen from. It stands, but leans half as far back as it is looked down at,
        // round its middle (from right above there would be nothing of it else); its shadow is that of a card that stands
        wx = q - 100000 - ox; wz = $GPU_T[a + 3] - oz; det = dx * dx + dz * dz + 0.000001; wy = $GPU_T[a + 2] + $GPU_T[a + 5] * 0.5 - oy; e1y = 1; e2x = 0; px = 1;
        if (anyH == 0) { e1y = 1 + Math.sqrt(det); e2x = dy; px = Math.sqrt(2 / e1y); }
        t = ((wx * dx + wz * dz) / Math.sqrt(det) * e1y + wy * e2x) / (Math.sqrt(det) * e1y + dy * e2x); m = $GPU_T[a + 4]; pz = nil; u = 2 + nil; v = nil;
        // (one that has been driven over lies there, spread on the ground, its crown where the tank was going: src/nav.js crush())
        if (hK == 1 && anyH == 0 && noTr == 0 && dy < -0.01) { e2y = hT + 0.2 / dy; e1x = dx * e2y - wx; e1z = dz * e2y - wz; if (Math.abs(e1x) < m && Math.abs(e1z) < m && e2y > trM) pz = $GPU_L[c - trA + 1]; }
        if (pz > 0) { t = e2y; e2x = cosd(pz - 1); e2z = sind(pz - 1); u = 0.5 + (e1z * e2z - e1x * e2x) / (2 * m); v = 0.5 + (e1x * e2z + e1z * e2x) / (2 * m); }
        else if (t > trM && t < hT && noTr == 0) { det = Math.sqrt(det); u = 0.5 + ((ox + dx * t - ox - wx) * (0 - dz) + (dz * t - wz) * dx) / (det * 2 * m); v = 0.5 + (dy * t - wy) * px / $GPU_T[a + 5]; u += v * v * wsK * sind(wsT + q * 9 + $GPU_T[a + 3] * 5); }
        if (u > 0.002 && u < 0.998) {
          if (v > 0.002 && v < 0.998) {
            // (the side: the angle to the eye, a little by chance between two of them)
            e1x = 0 - dx; e1z = 0 - dz; e2x = atand(e1x / (Math.abs(e1z) + 0.000001)); if (e1z < 0) e2x = 180 - e2x;
            e2y = nz0 + c * 0.381966; e2y = e2y - Math.floor(e2y); k = Math.floor(e2x / 45 + $GPU_T[a + 7] + 16 + e2y); k = k - Math.floor(k / 8) * 8;
            e2z = t * pixA * 128 / m; b = 1; if (e2z > 1.3) b = 2; if (e2z > 2.6) b = 4; if (e2z > 5.2) b = 8; if (e2z > 10.4) b = 16; if (e2z > 21) b = 32;
            wy = 256 / b; e1y = u * wy; e1z = (1 - v) * wy;
            // (close by its pixels are as large as leaves: each is torn into sixteen that take their colour from round about, and moves a little by chance)
            if (e2z < 0.7) { e2x = Math.floor(e1y * 4 + nz0) + Math.floor(e1z * 4 + nz1) * 61 + c * 17; M_RND(px, e2x); M_RND(e2x, e2x + 131); e1y += (px - 0.5) * 1.7; e1z += (e2x - 0.5) * 1.7; if (e1y < 0) e1y = 0; if (e1z < 0) e1z = 0; if (e1y > wy - 1) e1y = wy - 1; if (e1z > wy - 1) e1z = wy - 1; }
            det = $GPU_T[a + 6] * TRN + (524288 - wy * wy * 8) / 3 * 4 + Math.floor(e1z) * wy * 8 + k * wy + Math.floor(e1y) + 1;
            wx = Math.floor($GPU_F[det] / 65536);
            e2y = e2y * 7.13 + nz0 * 3.7; e2y = e2y - Math.floor(e2y);
            if (wx > 30 + 190 * e2y) { if (pz == 0) { if ($GPU_L[c - trA + 1] == 0) pz = 1 + nil; } if (pz > 0) { hT = t; hK = 4; hP = c; hU = det; hV = v; hO = 0; if (anyH == 1) go = 0; } }
          }
        }
      } else {
        e1x = $GPU_T[a + 4]; e1y = $GPU_T[a + 5]; e1z = $GPU_T[a + 6]; e2x = $GPU_T[a + 7]; e2y = $GPU_T[a + 8]; e2z = $GPU_T[a + 9];
        px = ey * e2z - ez * e2y; py = ez * e2x - ex * e2z; pz = ex * e2y - ey * e2x; det = e1x * px + e1y * py + e1z * pz;
        if (Math.abs(det) > 0.000000001) {
          det = 1 / det; wx = lx - q; wy = ly - $GPU_T[a + 2]; wz = lz - $GPU_T[a + 3];
          u = (wx * px + wy * py + wz * pz) * det;
          if (u >= 0 && u <= 1) {
            px = wy * e1z - wz * e1y; py = wz * e1x - wx * e1z; pz = wx * e1y - wy * e1x; v = (ex * px + ey * py + ez * pz) * det;
            if (v >= 0 && u + v <= 1) {
              t = (e2x * px + e2y * py + e2z * pz) * det;
              if (t > 0.0005 && t < hT) {
                // (what has been broken is not there any more: src/nav.js)
                q = 0; if (ob == 0) q = $GPU_L[c - trA + 1];
                if (q == 0) { hT = t; hK = 3; hP = c; hU = u; hV = v; hO = ob; if (anyH == 1) go = 0; }
              }
            }
          }
        }
      }
    } else {
      if (ob < oe) {
        // the next thing of the tank, if the ray meets the box round it (as the tank sees both)
        ob++; b = ob * 6 - 6;
        tn = (OBX[b + 1 + qx] - vx) * jx; tf = (OBX[b + 4 - qx] - vx) * jx;
        t0 = (OBX[b + 2 + qy] - vy) * jy; t1 = (OBX[b + 5 - qy] - vy) * jy; if (t0 > tn) tn = t0; if (t1 < tf) tf = t1;
        t0 = (OBX[b + 3 + qz] - vz) * jz; t1 = (OBX[b + 6 - qz] - vz) * jz; if (t0 > tn) tn = t0; if (t1 < tf) tf = t1;
        b = ob * 16 - 16;
        if (tn <= tf && tf >= 0 && tn < hT) {
          nd = OBJ[b + 13];
          if (nd != 0) {
            wx = ox - OBJ[b + 10]; wy = oy - OBJ[b + 11]; wz = oz - OBJ[b + 12]; t = OBJ[b + 14];
            lx = (obR(b + 1, wx, wy, wz)) * t; ly = obR(b + 4, wx, wy, wz); lz = obR(b + 7, wx, wy, wz);
            ex = (obR(b + 1, dx, dy, dz)) * t; ey = obR(b + 4, dx, dy, dz); ez = obR(b + 7, dx, dy, dz);
            M_INV(ix, ex); M_INV(iy, ey); M_INV(iz, ez);
            sx = 0; sy = 0; sz = 0; if (ix < 0) sx = 3; if (iy < 0) sy = 3; if (iz < 0) sz = 3;
          }
        } else ob += OBJ[b + 16];
      } else if (ca > 0) {
        // the next tank: the ray as it sees it
        q = Math.floor(ca / 20); b = (ca - q * 20) * 6 - 6; ca = q; if (ca == 0) { ca = cb; cb = 0; } ob = TBA[b + 4]; oe = TBA[b + 5];
        b = ob * 16; wx = ox - OBJ[b + 10]; wy = oy - OBJ[b + 11]; wz = oz - OBJ[b + 12];
        vx = obR(b + 1, wx, wy, wz); vy = obR(b + 4, wx, wy, wz); vz = obR(b + 7, wx, wy, wz);
        M_INV(jx, obR(b + 1, dx, dy, dz)); M_INV(jy, obR(b + 4, dx, dy, dz)); M_INV(jz, obR(b + 7, dx, dy, dz));
        qx = 0; qy = 0; qz = 0; if (jx < 0) qx = 3; if (jy < 0) qy = 3; if (jz < 0) qz = 3;
      } else go = 0;
    }
    // (nothing left here: the next from the pile, if it is not behind what has been met since)
    while (nd == 0 && sp > 0) { nd = ST[sp]; if (SE[sp] > hT) nd = 0; sp = sp - 1; }
  }
}
