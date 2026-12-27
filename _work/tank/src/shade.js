// ============================================================
// What a place looks like: its colour, which way it faces, how rough it is; and the light on it.
// ============================================================
// the place, its direction, its colour (light, not screen values), rough, metal, clear coat, how much of the sky it sees; what it shines itself
let pX = 0, pY = 0, pZ = 0, nX = 0, nY = 1, nZ = 0, aR = 0, aG = 0, aB = 0, sRo = 1, sMe = 0, sCo = 0, sAO = 1, emR = 0, emG = 0, emB = 0, sTh = 0;
// a colour out of a picture
let tR = 0, tG = 0, tB = 0;
// the sun: its direction, its light; how bright and what turned the sky's picture is; the light from all sides (nine numbers a colour); the haze's colour
let suX = 0, suY = 1, suZ = 0, suR = 0, suG = 0, suB = 0, skT = 1, skI = 0, skTurn = 0, hzR = 0, hzG = 0, hzB = 0;
let hr1 = 0, hr2 = 0, hr3 = 0, hr4 = 0, hr5 = 0, hr6 = 0, hr7 = 0, hr8 = 0, hr9 = 0, hg1 = 0, hg2 = 0, hg3 = 0, hg4 = 0, hg5 = 0, hg6 = 0, hg7 = 0, hg8 = 0, hg9 = 0, hb1 = 0, hb2 = 0, hb3 = 0, hb4 = 0, hb5 = 0, hb6 = 0, hb7 = 0, hb8 = 0, hb9 = 0;
// (how far a ray may go astray in the sky's picture, pixels: seen through a sight each of them is a large patch)
let skS = 0;
let IB1 = 0, IB2 = 0, IB3 = 0, IBT = 0;

// The picture that begins after item `ab` of $GPU_C (below nothing: after -1 - ab of $GPU_M: the card's numbers know whole ones up to 2^24 only,
// and the pictures are more), w x h pixels, at (u, v) in pixels of the whole, its half number l; it repeats.
function texel(ab, aw, ah, au, av, al) {
  let w = aw * 1, h = ah * 1, l = al * 1, k = 1, u = 0, v = 0, b = ab * 1, o = 1, x = 0, y = 0, x1 = 0, y1 = 0, a = 0, c = 0, d = 0, e = 0, r = 0, g = 0;
  while (l >= 1 && w > 4 && h > 4) { o += w * h; w = w / 2; h = h / 2; k = k * 0.5; l = l - 1; }
  u = au * k - 0.5; v = av * k - 0.5; x = Math.floor(u); y = Math.floor(v); u = u - x; v = v - y;
  x = x - Math.floor(x / w) * w; y = y - Math.floor(y / h) * h; x1 = x + 1; if (x1 >= w) x1 = 0; y1 = y + 1; if (y1 >= h) y1 = 0;
  y = y * w + o; y1 = y1 * w + o;
  if (b >= 0) { a = $GPU_C[b + y + x]; c = $GPU_C[b + y + x1]; d = $GPU_C[b + y1 + x]; e = $GPU_C[b + y1 + x1]; }
  else { b = 0 - 1 - b; a = $GPU_M[b + y + x]; c = $GPU_M[b + y + x1]; d = $GPU_M[b + y1 + x]; e = $GPU_M[b + y1 + x1]; }
  k = u * v; h = u - k; w = v - k; u = 1 - h - w - k;
  // (the three parts of each number)
  r = Math.floor(a / 65536); g = Math.floor(a / 256) - r * 256; tR = r * u; tG = g * u; tB = (a - r * 65536 - g * 256) * u;
  r = Math.floor(c / 65536); g = Math.floor(c / 256) - r * 256; tR += r * h; tG += g * h; tB += (c - r * 65536 - g * 256) * h;
  r = Math.floor(d / 65536); g = Math.floor(d / 256) - r * 256; tR += r * w; tG += g * w; tB += (d - r * 65536 - g * 256) * w;
  r = Math.floor(e / 65536); g = Math.floor(e / 256) - r * 256; tR += r * k; tG += g * k; tB += (e - r * 65536 - g * 256) * k;
  tR = tR * tR * 0.0000153787; tG = tG * tG * 0.0000153787; tB = tB * tB * 0.0000153787;
}

// which way a corner of a triangle faces (packed: the sky's light, then two numbers of an octahedron), times w -> added to nX nY nZ sAO
function M_CORNER(I, w) {
  q = I; g = Math.floor(q / 65536); q = q - g * 65536; r = Math.floor(g / 16); g = g - r * 16; sDn += r * w; r = Math.floor(q / 256); q = (q - r * 256) / 127 - 1; r = r / 127 - 1;
  // (r: along x, q: along y)
  c = 1 - Math.abs(r) - Math.abs(q);
  if (c < 0) { b = r; if (b >= 0) r = 1 - Math.abs(q); else r = Math.abs(q) - 1; if (q >= 0) q = 1 - Math.abs(b); else q = Math.abs(b) - 1; }
  b = 1 / Math.sqrt(r * r + q * q + c * c) * w; nX += r * b; nY += q * b; nZ += c * b; sAO += g * w;
}
let sDn = 0;
// (sDn: how worn it is there, 0 .. 15: a tank's edges)
// the direction of triangle ap at (au, av) of the object ao -> nX nY nZ (towards the ray), sAO
function facing(ap, au, av, ao) {
  let a = ap * 9, u = au * 1, v = av * 1, o = ao * 16 - 16, q = 0, g = 0, r = 0, b = 0, c = 0, x = 0, y = 0, z = 0;
  nX = 0; nY = 0; nZ = 0; sAO = 0; sDn = 0;
  M_CORNER($GPU_A[a + 1], (1 - u - v)); M_CORNER($GPU_A[a + 2], u); M_CORNER($GPU_A[a + 3], v);
  if (o >= 0) {
    x = nX * OBJ[o + 14]; y = nY; z = nZ;
    nX = obC(o + 1, x, y, z); nY = obC(o + 2, x, y, z); nZ = obC(o + 3, x, y, z);
  }
  c = 1 / Math.sqrt(nX * nX + nY * nY + nZ * nZ + 0.000001); if (nX * dx + nY * dy + nZ * dz > 0) c = 0 - c;
  nX = nX * c; nY = nY * c; nZ = nZ * c; sAO = sAO / 15;
}

// how many halvings a picture takes until a pixel of it is as wide as fp (both in one measure)
function M_LOD(o, fp) { o = 0; if (fp > 1) o = Math.log(fp) * 1.442695 + nz1; }
let nz1 = 0.5;

// a number between 0 and 1 for every whole one (whole numbers below 2^24 on the way: the card has the same)
function M_RND(o, a) { o = a; o = o - Math.floor(o / 289) * 289; o = (34 * o + 1) * o; o = o - Math.floor(o / 289) * 289; o = (34 * o + 10) * o; o = (o - Math.floor(o / 289) * 289 + 0.5) / 289; }
// how high what grows at X Z stands (m): grass, corn (far 0); beyond the map (far 1): woods where its picture is dark, else what is left of hedges and bushes
function M_TALL(o, X, Z) {
  if (far == 1) { r = Math.floor((X + 5120) / 8); l = Math.floor((Z + 5120) / 8); if (r < 0) r = 0; if (l < 0) l = 0; if (r > 1535) r = 1535; if (l > 1535) l = 1535; q = $GPU_M[l * 1536 + r - IB2]; o = 0.5; if (Math.floor(q / 256) - Math.floor(q / 65536) * 256 < 64) o = 7.5; }
  else { r = Math.floor(X / 2 + nz0 - 0.5); l = Math.floor(Z / 2 + nz1 - 0.5); if (r < 0) r = 0; if (l < 0) l = 0; if (r > 1023) r = 1023; if (l > 1023) l = 1023; q = $GPU_I[l * 1024 + r + 1]; o = (q - Math.floor(q / 4096) * 4096) / 200; }
}
// What grows on the ground: the ray has met something at pX pY pZ, ao above the ground (which faces nX nY nZ there), and came through it. Its blades
// (aw wide; farther off, where a pixel is wider: tufts, clumps) stand in rows across the way the ray goes most, more of them the steeper it comes down.
// -> gT: how high up a blade it has met one (0: none, down to the thing it met), gR: a number of that blade, gH: how high it stands there; hT and pX pY pZ go there
let gT = 0, gR = 0, gH = 0;
function grass(ao, afar, aw) {
  let far = afar * 1, H = nil, h = 0, wc = aw * 1, k = 0 - (dx * nX + dy * nY + dz * nZ) / nY, s = 0, a = dx, b = dz, u = pX, w = pZ, c = 0, m = 0, q = 0, f = 0, y = 0, n = nil, r = 0, l = 0, ls = 0, e = 0, i = 1, o = ao * 1;
  if (k < 0.0004) k = 0.0004; if (Math.abs(dz) > Math.abs(dx)) { a = dz; b = dx; u = pZ; w = pX; } if (a < 0) i = -1;
  // (as high as the highest of it on the ray's way: at its end and where it is a quarter, a half, a whole metre up; woods: nine)
  f = 1; if (far == 1) f = 9;
  while (n < 4) { s = nil; if (n > 0) s = (f * (n * n * 0.06 + 0.13 * n) - o) / k; if (s > hT * 0.9) s = hT * 0.9; if (s < 0) s = 0; M_TALL(h, pX - dx * s, pZ - dz * s); if (n == 0) gH = h; if (h > H) H = h; n++; }
  n = nil; gT = 0; gR = 0.5; if (H < o) H = 0;
  if (H > 0.02) {
  l = Math.log(hT * pixA * 1.2 / wc + 0.0001) * 1.442695 + nz1; while (l >= 1 && wc < 200) { wc = wc * 2; l = l - 1; } c = wc * 4;
  l = Math.log(H / (k * 70 * c) + 0.0001) * 1.442695 + nz0; while (l >= 1 && c < 800) { c = c * 2; l = l - 1; }
  s = (H - o) / k; if (s > hT * 0.9) s = hT * 0.9; m = Math.floor((u - a * s) / c); if (i > 0) m++; s = (u - m * c) / a; c = c / Math.abs(a);
  while (n < 24 && s > 0) {
    // (every row stands a little before or behind its line, and begins with another blade)
    M_RND(r, m); ls = s - r * c * 0.8; q = (w - b * ls) / wc + r * 700; e = Math.floor(q); f = (q - e) * 2 - 1; M_RND(y, e + Math.floor(r * 289) * 7); s = s - c; m += i; n++;
    if (ls > 0) {
      // (corn stands evenly high, on thin stalks, its ears are thick)
      M_TALL(h, pX - dx * ls, pZ - dz * ls); q = (o + ls * k) / (h + 0.001); f = f * f;
      if (h > 0.5 && far == 0) { y = 0.76 + 0.24 * y; r = q / y; l = 0.1 + 0.1 * r; if (r > 0.76) { l = (r - 0.88) * 8.3; l = 1 - l * l; } if (f > l) y = 0; } else y = (0.25 + 0.75 * y) * (1 - f);
      if (h > 0.02 && (q < y || (n == 24 && q < 1))) { gT = q; gH = h; M_RND(gR, e * 3 + m); hT = hT - ls; pX = pX - dx * ls; pY = pY - dy * ls; pZ = pZ - dz * ls; s = 0; }
    }
  } }
}
// what the ray has met -> the place. Each kind of thing says which pictures it wants, they are looked up at one place for all (a program for the card grows with every place),
// then each makes its colour out of them.
function surface() {
  // the first picture: where it begins, its size, the place in it, its half number; the second one; the bumps: where they begin, the place, the half number
  let ask = 0, tb = 0, tl = 0, tu = 0, tv = 0, mw = 1, mh = 1, as2 = 0, gb = 0, gm = 1, gu = 0, gv = 0, gl = 0, br = 0, bu = 0, bv = 0, bl = 0, bs = 0, r1 = 0, g1 = 0, b1 = 0, bx = 0, bz = 0;
  let a = 0, b = 0, c = 0, k = 0, q = 0, x = 0, y = 0, z = 0, f = 0, m = 0, w = 0, u = 0, v = 0, s = 0, kd = 0, fp = hT * pixA, l = 0, e = 0, ax = 0, ay = 0, az = 0, ex = 0, ey = 0, ez = 0, r = 0, g = 0, fac = 0, o = 0, sd = 0, up = 0, wh = 0, p = 0, lv = 0, lo = 0;
  pX = ox + dx * hT; pY = oy + dy * hT; pZ = oz + dz * hT; sMe = 0; sCo = 0; sAO = 1; emR = 0; emG = 0; emB = 0; sTh = 0; sRo = 0.95; aR = 1; aG = 1; aB = 1; nX = 0; nY = 1; nZ = 0;
  if (hK > 2 && pX > 2 && pZ > 2 && pX < 2044 && pZ < 2044) {
    x = pX / 2; z = pZ / 2; a = Math.floor(x); b = Math.floor(z); u = x - a; v = z - b; k = b * 1024 + a + 1; o = pY - ($GPU_H[k] * (1 - u) + $GPU_H[k + 1] * u) * (1 - v) - ($GPU_H[k + 1024] * (1 - u) + $GPU_H[k + 1025] * u) * v; if (o < 1) lo = 1; if (o < 0) o = 0;
  }
  if (hK == 0) {
    // ---- the sky
    tu = atand(Math.abs(dz) / (Math.abs(dx) + 0.0000001)); if (dx < 0) tu = 180 - tu; if (dz < 0) tu = 360 - tu;
    c = dy; if (c > 0.99999) c = 0.99999; tv = (90 - asind(c)) * 5.688889; if (tv > 510.5) tv = 510.5; if (tv < 0.5) tv = 0.5;
    ask = 1; tb = skI; mw = 2048; mh = 512; tu = (tu + skTurn) * 5.688889 + (nz0 - 0.5) * skS; tv += (nz1 - 0.5) * skS;
  } else if (hK <= 2 || lo == 1) {
    // ---- the ground: how it lies
    x = pX / 2; z = pZ / 2; m = 1024; q = 0; if (hK == 2) { x = (pX + 7168) / 32; z = (pZ + 7168) / 32; m = 512; q = NF; }
    if (x < 0) x = 0; if (z < 0) z = 0; if (x > m - 1.001) x = m - 1.001; if (z > m - 1.001) z = m - 1.001;
    a = Math.floor(x); b = Math.floor(z); u = x - a; v = z - b; k = q + b * m + a + 1; w = 0; nX = 0; nZ = 0;
    while (w < 4) {
      c = k; f = 1; if (w == 1 || w == 3) { c++; f = u; } else f = 1 - u; if (w > 1) { c += m; f = f * v; } else f = f * (1 - v);
      q = $GPU_N[c]; r = Math.floor(q / 4096); nX += (r / 2047.5 - 1) * f; nZ += ((q - r * 4096) / 2047.5 - 1) * f; w++;
    }
    f = 1 - nX * nX - nZ * nZ; if (f < 0.04) f = 0.04; nY = Math.sqrt(f);
    fac = Math.abs(nX * dx + nY * dy + nZ * dz); if (fac < 0.05) fac = 0.05; gT = 0;
    kd = 2; e = 1; f = 2.2;
    if (hK < 2 || lo == 1) {
      a = Math.floor(z + nz0 - 0.5); b = Math.floor(x + nz1 - 0.5); if (a < 0) a = 0; if (b < 0) b = 0; q = Math.floor($GPU_I[a * 1024 + b + 1] / 4096); w = Math.floor(q / 64); q = q - w * 64;
      // (which kind of ground: by chance, as often as there is of it)
      f = nz0 * 7.7 + nz1 * 3.1; f = (f - Math.floor(f)) * 63; if (f < q + w) kd = 1; if (f < q) kd = 0; e = 0; f = 0.012;
    }
    grass(o, e, f); if (gT > 0) kd = 2; if (kd == 2 && gH > 0.5 && e == 0) kd = 3;
  }
  if (lo == 1 && gT > 0) { hK = 1; hO = 0; lo = 0; }
  if (hK > 0 && hK <= 2) {
    // (seen at a flat angle a pixel covers more of it)
    l = fp / Math.sqrt(fac); ask = 1;
    if (hK == 2) { M_LOD(tl, l / 8); tb = IB2; mw = 1536; mh = 1536; tu = (pX + 5120) / 8; tv = (pZ + 5120) / 8; }
    else {
      M_LOD(tl, l); tb = IB1; mw = 2048; mh = 2048; tu = pX; tv = pZ;
      // the grain of that kind of ground, close by
      gm = 512; q = 170; br = kd * 349524; gb = IB3 + br;
      // (farther off the same grain four, sixteen ... times as large: there is something to see at every distance)
      f = Math.log(l * q + 0.0001) * 1.442695; lv = 0; if (f > 1.4) lv = Math.floor((f - 1.4) / 2 + nz1); if (lv > 5) lv = 5; k = 1; if (lv == 1) k = 0.25; if (lv == 2) k = 0.0625; if (lv == 3) k = 0.015625; if (lv == 4) k = 0.0039; if (lv == 5) k = 0.00098;
      q = q * k; gu = pX * q; gv = pZ * q; M_LOD(e, l * q);
      if (e < 7) { as2 = 1; gl = e; bs = 1; if (lv > 0) bs = 0.6; bl = e; bu = gu; bv = gv; }
    }
  } else if (hK == 3) {
    facing(hP, hU, hV, hO);
    a = hP * 10; q = $GPU_T[a + 10]; q = q - Math.floor(q / 1000) * 1000; p = q * 12 - 12; kd = MT[p + 1]; ax = $GPU_T[a + 4]; ay = $GPU_T[a + 5]; az = $GPU_T[a + 6]; ex = $GPU_T[a + 7]; ey = $GPU_T[a + 8]; ez = $GPU_T[a + 9];
    aR = MT[p + 6]; aG = MT[p + 7]; aB = MT[p + 8]; sRo = MT[p + 3]; sMe = MT[p + 4]; u = Math.abs(ay * ez - az * ey); v = Math.abs(az * ex - ax * ez); w = Math.abs(ax * ey - ay * ex); fac = Math.abs(nX * dx + nY * dy + nZ * dz); if (fac < 0.1) fac = 0.1;
    if (kd == 5) {
      // ---- a tank: its pictures lie on it from the side it faces most (where it faces between two of them: by chance)
      x = $GPU_T[a + 1] + ax * hU + ex * hV; y = $GPU_T[a + 2] + ay * hU + ey * hV; z = $GPU_T[a + 3] + az * hU + ez * hV; f = 1 / (u + v + w); u = u * f; v = v * f; w = w * f; up = v / Math.sqrt(u * u + v * v + w * w);
      u = u * u; u = u * u; u = u * u; v = v * v; v = v * v; v = v * v; w = w * w; w = w * w; w = w * w; f = nz0 * 3.7 + nz1 * 1.9; f = (f - Math.floor(f)) * (u + v + w); sd = 2; ax = x; az = y; if (f < u + v) { sd = 1; az = z; } if (f < u) { sd = 0; ax = z; az = y; }
      wh = OBY[hO] + y; f = fp / Math.sqrt(fac); M_LOD(tl, f * 51.2); ask = 1; tb = TKC; mw = 256; mh = 256; tu = ax * 51.2; tv = az * 51.2;
      M_LOD(gl, f * 204.8); as2 = 1; gb = TKG; gm = 512; gu = ax * 204.8; gv = 0 - az * 204.8; bs = 1; br = TKB; bu = ax * 512; bv = az * 512; M_LOD(bl, f * 512);
    } else if (MT[p + 9] > 0) {
      c = hP * 9; f = 1 - hU - hV; mw = MT[p + 11]; mh = MT[p + 12]; tu = $GPU_A[c + 4]; tv = $GPU_A[c + 5]; ax = $GPU_A[c + 6] - tu; az = $GPU_A[c + 7] - tv; ex = $GPU_A[c + 8] - tu; ez = $GPU_A[c + 9] - tv;
      // (how large its pixels are there: the triangle's size in the picture and in the world)
      w = Math.sqrt(u * u + v * v + w * w) + 0.0000001; q = Math.abs(ax * ez - az * ex) * mw * mh / w;
      M_LOD(tl, fp * Math.sqrt(q / fac)); ask = 1; tb = MT[p + 10]; tu = (tu + ax * hU + ex * hV) * mw; tv = (tv + az * hU + ez * hV) * mh;
    }
  } else if (hK == 4) {
    // ---- a tree
    k = $GPU_T[hP * 10 + 6]; q = $GPU_F[hU]; q = q - Math.floor(q / 65536) * 65536; u = Math.floor(q / 2048); q = q - u * 2048; v = Math.floor(q / 64); q = q - v * 64;
    c = $GPU_C[IBT + hU]; r = Math.floor(c / 65536); g = Math.floor(c / 256) - r * 256; b = c - r * 65536 - g * 256; f = $GPU_T[hP * 10 + 8] * 0.0000067;
    aR = r * r * f * ltR; aG = g * g * f * ltG; aB = b * b * f * ltB;
    u = u / 15.5 - 1; v = v / 15.5 - 1; w = 1 - u * u - v * v; if (w < 0.01) w = 0.01; w = Math.sqrt(w); f = 1 / Math.sqrt(dx * dx + dz * dz + 0.000001);
    v = v + 0.35; ex = 0 - dz * f; ez = dx * f; nX = ex * u - dx * f * w; nY = v; nZ = ez * u - dz * f * w; f = 1 / Math.sqrt(nX * nX + nY * nY + nZ * nZ); nX = nX * f; nY = nY * f; nZ = nZ * f;
    sAO = q / 63 * 1.7 + 0.08; if (sAO > 1) sAO = 1; sTh = 1; sRo = 0.9;
  }
  if (ask == 1) texel(tb, mw, mh, tu, tv, tl);
  r1 = tR; g1 = tG; b1 = tB;
  if (as2 == 1) texel(gb, gm, gm, gu, gv, gl);
  if (bs > 0) {
    // (one pixel of 512)
    b = 512; k = bl; q = 1; while (k >= 1 && b > 8) { br += b * b; b = b / 2; q = q / 2; k = k - 1; }
    u = Math.floor(bu * q + nz0 - 0.5); v = Math.floor(bv * q + nz1 - 0.5); u = u - Math.floor(u / b) * b; v = v - Math.floor(v / b) * b;
    q = $GPU_D[br + v * b + u + 1]; k = Math.floor(q / 256); bx = (k / 127.5 - 1) * bs; bz = ((q - k * 256) / 127.5 - 1) * bs;
  }
  if (hK == 0) {
    cR = r1 * skT; cG = g1 * skT; cB = b1 * skT; c = dx * suX + dy * suY + dz * suZ;
    // the sun: its disc, and the light round it
    if (c > 0.99) { f = 0.0006 / (1.0006 - c); f = f * f * 0.12; if (c > 0.999985) f = f + 25; cR += suR * f; cG += suG * f; cB += suB * f; }
  } else if (hK <= 2) {
    aR = r1; aG = g1; aB = b1;
    if (as2 == 1) { f = 1 - lv * 0.13; if (kd == 0) f = f * 0.85; if (kd > 0 && lv > 0) f = f * 1.15; aR = aR * (1 + (tR * 4 - 1) * f); aG = aG * (1 + (tG * 4 - 1) * f); aB = aB * (1 + (tB * 4 - 1) * f); }
    if (kd >= 2 || hK == 2) sRo = 1;
    // (corn: dark between its stalks, the ears light)
    if (kd == 3) { f = 0.3 + 0.5 * gT; if (gT > 0.6) f += (gT - 0.6) * 1.5; if (gT == 0) f = 0.34; f = f * (0.78 + 0.44 * gR); aR = aR * f * 1.06; aG = aG * f; aB = aB * f * 0.86; sAO = 0.35 + gT * 0.85; if (sAO > 1) sAO = 1; bx = (gR - 0.5) * 0.7; f = gR * 7.3; bz = (f - Math.floor(f) - 0.5) * 0.7; }
    if (kd == 2 || hK == 2) { f = (0.5 + 1.05 * gT) * (0.74 + 0.52 * gR); aR = aR * f; aG = aG * f; aB = aB * f; sAO = 0.5 + gT * 0.8; if (sAO > 1) sAO = 1; bx = (gR - 0.5) * 0.6; f = gR * 7.3; bz = (f - Math.floor(f) - 0.5) * 0.6; }
    nX += bx; nZ += bz; f = 1 / Math.sqrt(nX * nX + nY * nY + nZ * nZ); nX = nX * f; nY = nY * f; nZ = nZ * f;
  } else if (hK == 3 && kd != 5) { if (ask == 1) { aR = aR * r1; aG = aG * g1; aB = aB * b1; } }
  else if (hK == 3) {
    // ---- a tank's paint, steel, rubber. r1 g1: the noises of its colours; tR: how light, tG: where paint comes off first, tB: streaks
    m = MT[p + 2]; s = OBS[hO] * PNN - PNN; e = sDn / 15; w = 0.45; k = 1;
    if (m <= 2) {
      aR = aR * PNT[s + 1]; aG = aG * PNT[s + 2]; aB = aB * PNT[s + 3];
      f = (r1 - 1 + PNT[s + 10]) * PNT[s + 12] + 0.5; if (f > 1) f = 1; if (f > 0) { aR += (PNT[s + 4] - aR) * f; aG += (PNT[s + 5] - aG) * f; aB += (PNT[s + 6] - aB) * f; }
      f = (g1 - 1 + PNT[s + 11]) * PNT[s + 12] + 0.5; if (f > 1) f = 1; if (f > 0) { aR += (PNT[s + 7] - aR) * f; aG += (PNT[s + 8] - aG) * f; aB += (PNT[s + 9] - aB) * f; }
      // (what comes off at the edges)
      f = (tG - 1 + e * PNT[s + 15]) * 9; if (f > 1) f = 1; if (f > 0) { aR += (0.075 - aR) * f; aG += (0.06 - aG) * f; aB += (0.05 - aB) * f; sRo += (0.45 - sRo) * f; sMe = 0.35 * f; }
      if (m == 2) k = 2.4;
    }
    if (m == 3) { f = (tG - 0.72) * 5; if (f > 1) f = 1; if (f > 0) { aR += (0.17 - aR) * f; aG += (0.075 - aG) * f; aB += (0.035 - aB) * f; sMe = sMe * (1 - f); sRo += (0.85 - sRo) * f; } }
    // (a track: bright where it runs on the ground and where the wheels run)
    if (m == 4) { w = 0.85; k = 2; f = 0; if (y < -0.046) f = 0.9; if (y > 0.034 && y < 0.05) f = 0.55; f = f * (0.45 + tG * 0.7); if (f > 1) f = 1; aR += (0.33 - aR) * f; aG += (0.305 - aG) * f; aB += (0.28 - aB) * f; sMe += (0.85 - sMe) * f; sRo += (0.34 - sRo) * f; w = w * (1 - f); }
    if (m == 5) w = 0.55;
    if (m == 7) { f = tG * 1.6; aR = aR * f; aG = aG * (0.6 + f * 0.4); }
    if (m < 8 || m == 10) {
      // how light it is here and there, streaks on upright faces
      f = (0.74 + 0.52 * tR) * (1 + (tB - 0.5) * 0.5 * (1 - up)) * (0.86 + 0.28 * g1); aR = aR * f; aG = aG * f; aB = aB * f;
      // dust on what looks up; mud up to some height (on wheels and tracks: everywhere a little)
      f = up * up * PNT[s + 13] * (0.45 + 0.9 * (1 - tG)); if (nY < 0) f = 0; if (wh > 40) f = 0; if (f > 0.85) f = 0.85; if (f > 0) { aR += (0.27 - aR) * f; aG += (0.215 - aG) * f; aB += (0.145 - aB) * f; sRo += (0.95 - sRo) * f; sMe = sMe * (1 - f); }
      f = (PNT[s + 14] + (tR - 0.5) * 0.9 + (r1 - 0.5) * 0.35 - wh) * 3.2; if (wh > 40) f = (tR * 1.1 + r1 * 0.6 + 0.35 - tG * 0.5 - 0.72) * 2.2; if (m == 4) f = 0.5 + tR * 0.8 - tG * 0.35; if (f > 1) f = 1; f = f * w * 1.7; if (f > 0.92) f = 0.92;
      if (f > 0) { u = 0.7 + tB * 0.6; aR += (0.115 * u - aR) * f; aG += (0.083 * u - aG) * f; aB += (0.052 * u - aB) * f; sRo += (0.96 - sRo) * f; sMe = sMe * (1 - f); }
    }
    // (burnt)
    f = OBK[hO]; if (f > 0) { u = 0.022 + 0.05 * tG * tR; aR += (u * 1.25 - aR) * f; aG += (u - aG) * f; aB += (u * 0.9 - aB) * f; sRo += (0.95 - sRo) * f; }
    // the bumps, along the two ways the picture lies
    f = 0.25 * k; if (m >= 8) f = 0; x = bx * f; y = bz * f; z = 0; if (sd == 0) { z = x; x = 0; } if (sd == 1) { z = y; y = 0; } o = hO * 16 - 16; x = x * OBJ[o + 14];
    nX += obC(o + 1, x, y, z); nY += obC(o + 2, x, y, z); nZ += obC(o + 3, x, y, z); f = 1 / Math.sqrt(nX * nX + nY * nY + nZ * nZ); nX = nX * f; nY = nY * f; nZ = nZ * f;
  }
}

// the sky towards (dx, dy, dz), looked at with half number al -> tR tG tB
function sky(al) {
  let u = 0, v = 0, c = 0, f = 0;
  u = atand(Math.abs(dz) / (Math.abs(dx) + 0.0000001)); if (dx < 0) u = 180 - u; if (dz < 0) u = 360 - u;
  c = dy; if (c > 0.99999) c = 0.99999; v = (90 - asind(c)) * 5.688889; if (v > 510.5) v = 510.5; if (v < 0.5) v = 0.5;
  texel(skI, 2048, 512, (u + skTurn) * 5.688889, v, al * 1);
  tR = tR * skT; tG = tG * skT; tB = tB * skT;
  c = dx * suX + dy * suY + dz * suZ;
  if (c > 0.99) {
    // the sun: its disc, and the light round it
    f = 0.0006 / (1.0006 - c); f = f * f * 0.12; if (c > 0.999985) f = f + 25; tR += suR * f; tG += suG * f; tB += suB * f;
  }
}
// The light from all sides on a face (ax, ay, az) (irradiance / pi) -> tR tG tB
function around(ax, ay, az) {
  let x = ax * 1, y = ay * 1, z = az * 1, a = x * y, b = y * z, c = 3 * y * y - 1, d = x * z, e = x * x - z * z;
  tR = (hr1 + hr2 * y + hr3 * z + hr4 * x + hr5 * a + hr6 * b + hr7 * c + hr8 * d + hr9 * e) * 0.31831; if (tR < 0) tR = 0;
  tG = (hg1 + hg2 * y + hg3 * z + hg4 * x + hg5 * a + hg6 * b + hg7 * c + hg8 * d + hg9 * e) * 0.31831; if (tG < 0) tG = 0;
  tB = (hb1 + hb2 * y + hb3 * z + hb4 * x + hb5 * a + hb6 * b + hb7 * c + hb8 * d + hb9 * e) * 0.31831; if (tB < 0) tB = 0;
}
// The light that leaves the place towards the eye, the sun reaching it by ash (0 .. 1) -> cR cG cB
let cR = 0, cG = 0, cB = 0;
function light(ash) {
  let nl = nX * suX + nY * suY + nZ * suZ, nv = 0 - nX * dx - nY * dy - nZ * dz, hx = suX - dx, hy = suY - dy, hz = suZ - dz, l = 0, nh = 0, vh = 0, a = 0, d = 0, f = 0, g = 0, sh = ash * 1, k = 0, m = 1 - sMe, r = 0, s0 = 0, r1 = 0, g1 = 0, b1 = 0;
  if (nv < 0.02) nv = 0.02;
  around(nX, nY, nZ); r1 = tR; g1 = tG; b1 = tB; f = sAO * m;
  cR = emR + aR * r1 * f; cG = emG + aG * g1 * f; cB = emB + aB * b1 * f;
  if (flP > 0) { r = flX - pX; g = flY - pY; d = flZ - pZ; a = r * r + g * g + d * d + 1; k = (nX * r + nY * g + nZ * d) / Math.sqrt(a); if (k > 0) { k = k * flP / a; cR += aR * k; cG += aG * k * 0.62; cB += aB * k * 0.28; } }
  if (sTh > 0 && nl < 0) { k = 0 - nl * 0.45 * sh * 0.31831; cR += aR * suR * k * 1.2; cG += aG * suG * k * 1.3; cB += aB * suB * k * 0.5; }
  if (nl > 0 && sh > 0) {
    k = nl * sh * 0.31831 * m; cR += aR * suR * k; cG += aG * suG * k; cB += aB * suB * k;
    // the sun's own gleam on it
    l = 1 / Math.sqrt(hx * hx + hy * hy + hz * hz); nh = (nX * hx + nY * hy + nZ * hz) * l; vh = 0 - (dx * hx + dy * hy + dz * hz) * l; if (nh < 0) nh = 0;
    r = sRo; if (r < 0.12) r = 0.12; a = r * r; a = a * a; d = nh * nh * (a - 1) + 1; d = a / (3.14159 * d * d); g = 0.25 / ((nl * (1 - r * 0.5) + r * 0.5) * (nv * (1 - r * 0.5) + r * 0.5));
    f = 1 - vh; f = f * f * f * f * f; k = d * g * nl * sh; if (k > 40) k = 40; s0 = 0.04 * m;
    cR += suR * k * (s0 + aR * sMe + (1 - s0 - aR * sMe) * f); cG += suG * k * (s0 + aG * sMe + (1 - s0 - aG * sMe) * f); cB += suB * k * (s0 + aB * sMe + (1 - s0 - aB * sMe) * f);
  }
  // what a rough thing mirrors: the blurred surroundings
  k = 2 * nv; hx = dx + nX * k; hy = dy + nY * k; hz = dz + nZ * k; a = hy * 5 + 0.5; if (a > 1) a = 1; if (a < 0) a = 0; if (hy < 0) hy = 0; around(hx, hy, hz); f = 1 - nv; f = f * f * f * f * f * (1 - sRo * 0.75); g = sAO * (0.65 + 0.35 * a);
  // (grass: its blades hide the sky from one another)
  s0 = 0.04 * m; if (sRo > 0.99) { s0 = 0.012; f = f * 0.1; } k = 1; if (sMe > 0 && sRo < 0.36) k = 0;
  cR += tR * g * (s0 + aR * sMe * k + f * (1 - s0)); cG += tG * g * (s0 + aG * sMe * k + f * (1 - s0)); cB += tB * g * (s0 + aB * sMe * k + f * (1 - s0));
}
