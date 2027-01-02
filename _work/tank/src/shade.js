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
let sDn = 0, fcX = 0, fcY = 0, fcZ = 0;
// (sDn: how worn it is there, 0 .. 15: a tank's edges; fcX fcY fcZ: the direction in the thing's own space)
// the direction of triangle ap at (au, av) of the object ao -> nX nY nZ (towards the ray), sAO
function facing(ap, au, av, ao) {
  let a = ap * 9, u = au * 1, v = av * 1, o = ao * 16 - 16, q = 0, g = 0, r = 0, b = 0, c = 0, x = 0, y = 0, z = 0;
  nX = 0; nY = 0; nZ = 0; sAO = 0; sDn = 0;
  M_CORNER($GPU_A[a + 1], (1 - u - v)); M_CORNER($GPU_A[a + 2], u); M_CORNER($GPU_A[a + 3], v);
  fcX = nX; fcY = nY; fcZ = nZ;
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
  if (far == 1) { r = Math.floor((X + 5120) / 8); l = Math.floor((Z + 5120) / 8); if (r < 0) r = 0; if (l < 0) l = 0; if (r > 1535) r = 1535; if (l > 1535) l = 1535; q = $GPU_M[l * 1536 + r - IB2]; o = 0.5 - 0.5 * snK; if (Math.floor(q / 256) - Math.floor(q / 65536) * 256 < 64) o = 7.5; if (dsK > 0) o = 0; }
  else { r = Math.floor(X / 2 + nz0 - 0.5); l = Math.floor(Z / 2 + nz1 - 0.5); if (r < 0) r = 0; if (l < 0) l = 0; if (r > 1023) r = 1023; if (l > 1023) l = 1023; q = $GPU_I[l * 1024 + r + 1]; o = (q - Math.floor(q / 4096) * 4096) / 200; if (snK > 0) { o = (o - 0.2) * 0.5; if (o < 0) o = 0; } }
}
// ---- where the tanks have been: for every square of 1 m (512 x 512 of them: the land goes round in it; so small that never two tracks of one tank run through it) the last track that went through, as a line with a width: 1 + the piece of land (0 .. 15)
// + 16 * (which way across it the tank's middle lies: 256 steps a turn, from +x towards +z; + 256 * (how far from the square's middle the track's middle lies that way: 0 .. 255 for -1.2 .. 1.2 m
// + 256 * (how wide it is: 1 .. 7; 0: the tank went over it between its tracks))). src/battle.js, tread(), writes it
let TMK = [], mkN = 0;
// at ax az -> mkW: half the width of the track there (0: nobody has been there, below 0: only the hull went over it), mkU: how far from its middle, towards the tank's; mkX mkZ: that way
let mkU = 9, mkW = 0, mkX = 1, mkZ = 0;
function mark(ax, az) {
  let i = Math.floor(ax), j = Math.floor(az), a = Math.floor(i / 512), b = Math.floor(j / 512), q = nil, s = nil, d = nil;
  mkW = nil; mkU = 9 + nil; mkX = 1 + nil; mkZ = nil; if (i >= 0 && j >= 0 && i < 2048 && j < 2048) q = TMK[(j - b * 512) * 512 + i - a * 512 + 1];
  if (q > 0) {
    q = q - 1; s = Math.floor(q / 16);
    if (q - s * 16 == b * 4 + a) {
      q = Math.floor(s / 256); d = (s - q * 256) * 1.40625; s = Math.floor(q / 256);
      if (s == 0) { mkW = nil - 1; if (d > 1) mkW = nil - 2; } else { mkX = cosd(d); mkZ = sind(d); mkU = (ax - i - 0.5) * mkX + (az - j - 0.5) * mkZ - (q - s * 256) * 0.0094118 + 1.2; mkW = 0.11 + s * 0.04; }
    }
  }
}
// (what stands there is flat under the track; the hull bends down what is taller than its floor)
// (how bare a crater has left the ground at X Z, after pit(): its rim is torn, clods lie round it)
function M_BARE(o, X, Z) { o = ptB + 0.34 * sind(X * 83 + 70 * sind(Z * 61)) * sind(Z * 97 + 60 * sind(X * 53)) + 0.16 * sind(X * 331) * sind(Z * 287); if (ptB < 0.02) o = 0; }
function M_FLAT(o) { if (mkW < 0 || mkU > 0) { if (o > 0.4) o = 0.4; } if (Math.abs(mkU) < mkW || mkW < -1.5) o = 0; }
// What grows on the ground: the ray has met something at pX pY pZ, ao above the ground (which faces nX nY nZ there), and came through it. Its blades
// (aw wide; farther off, where a pixel is wider: tufts, clumps) stand in rows across the way the ray goes most, more of them the steeper it comes down.
// -> gT: how high up a blade it has met one (0: none, down to the thing it met), gR: a number of that blade, gH: how high it stands there; hT and pX pY pZ go there
let gT = 0, gR = 0, gH = 0;
function grass(ao, afar, aw) {
  let far = afar * 1, H = nil, h = 0, wc = aw * 1, k = 0 - (dx * nX + dy * nY + dz * nZ) / nY, s = 0, a = dx, b = dz, u = pX, w = pZ, c = 0, m = 0, q = 0, f = 0, y = 0, n = nil, r = 0, l = 0, ls = 0, e = 0, i = 1, o = ao * 1, mk = nil, sw = nil;
  if (k < 0.0004) k = 0.0004; if (Math.abs(dz) > Math.abs(dx)) { a = dz; b = dx; u = pZ; w = pX; } if (a < 0) i = -1;
  // (as high as the highest of it on the ray's way: at its end and where it is a quarter, a half, a whole metre up; woods: nine)
  f = 1; if (far == 1) f = 9;
  while (n < 4) { s = nil; if (n > 0) s = (f * (n * n * 0.06 + 0.13 * n) - o) / k; if (s > hT * 0.9) s = hT * 0.9; if (s < 0) s = 0; M_TALL(h, pX - dx * s, pZ - dz * s); if (mkN == 1 && far == 0) { mark(pX - dx * s, pZ - dz * s); if (mkW != 0) { mk = 1; M_FLAT(h); } } if (n == 0) gH = h; if (h > H) H = h; n++; }
  n = nil; gT = nil; gR = 0.5 + nil; if (H < o) H = nil;
  if (H > 0.02) {
  l = Math.log(hT * pixA * 1.2 / wc + 0.0001) * 1.442695 + nz1; while (l >= 1 && wc < 200) { wc = wc * 2; l = l - 1; } c = wc * 4;
  l = Math.log(H / (k * 70 * c) + 0.0001) * 1.442695 + nz0; while (l >= 1 && c < 800) { c = c * 2; l = l - 1; }
  s = (H - o) / k; if (s > hT * 0.9) s = hT * 0.9; m = Math.floor((u - a * s) / c); if (i > 0) m++; s = (u - m * c) / a; c = c / Math.abs(a);
  // (the wind bends them, the more the higher up)
  if (far == 0 && snK == 0) { M_WAVE(sw, pX, pZ); sw = (sw * 0.11 + 0.035 * sind(wsF + pX * 70 + pZ * 47)) * wnK / (H * wc); }
  while (n < 24 && s > 0) {
    // (every row stands a little before or behind its line, and begins with another blade)
    M_RND(r, m); ls = s - r * c * 0.8; y = o + ls * k; q = (w - b * ls) / wc + r * 700 + sw * y * y; e = Math.floor(q); f = (q - e) * 2 - 1; M_RND(y, e + Math.floor(r * 289) * 7); s = s - c; m += i; n++;
    if (ls > 0) {
      // (corn stands evenly high, on thin stalks, its ears are thick)
      M_TALL(h, pX - dx * ls, pZ - dz * ls); if (mk == 1) { mark(pX - dx * ls, pZ - dz * ls); if (mkW != 0) M_FLAT(h); } q = (o + ls * k) / (h + 0.001); f = f * f;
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
  let a = 0, b = 0, c = 0, k = 0, q = 0, x = 0, y = 0, z = 0, f = 0, m = 0, w = 0, u = 0, v = 0, s = 0, kd = 0, fp = hT * pixA, l = 0, e = 0, ax = 0, ay = 0, az = 0, ex = 0, ey = 0, ez = 0, r = 0, g = 0, fac = 0, o = 0, sd = 0, up = 0, wh = 0, p = 0, lv = 0, lo = nil, pg = nil, pb = nil;
  pX = ox + dx * hT; pY = oy + dy * hT; pZ = oz + dz * hT; sMe = 0; sCo = 0; sAO = 1; emR = 0; emG = 0; emB = 0; sTh = 0; sRo = 0.95; aR = 1; aG = 1; aB = 1; nX = 0; nY = 1; nZ = 0;
  if (hK > 0) { M_PITS(pg, pX, pZ); if (pg > 0) pit(pg, pX, pZ); }
  if (hK > 2 && pX > 2 && pZ > 2 && pX < 2044 && pZ < 2044) {
    x = pX / 2; z = pZ / 2; a = Math.floor(x); b = Math.floor(z); u = x - a; v = z - b; k = b * 1024 + a + 1; o = pY - ($GPU_H[k] * (1 - u) + $GPU_H[k + 1] * u) * (1 - v) - ($GPU_H[k + 1024] * (1 - u) + $GPU_H[k + 1025] * u) * v; o += ptD; if (o < 1) lo = 1; if (o < 0) o = 0;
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
    // (a crater: how it slopes, how bare it is)
    if (hK < 2 || lo == 1) { if (pg > 0) { nX = nX - ptX * nY; nZ = nZ - ptZ * nY; f = 1 / Math.sqrt(nX * nX + nY * nY + nZ * nZ); nX = nX * f; nY = nY * f; nZ = nZ * f; M_BARE(pb, pX, pZ); } }
    fac = Math.abs(nX * dx + nY * dy + nZ * dz); if (fac < 0.05) fac = 0.05; gT = 0;
    kd = 2; e = 1; f = 2.2; if (dsK > 0) kd = 1;
    if (hK < 2 || lo == 1) {
      a = Math.floor(z + nz0 - 0.5); b = Math.floor(x + nz1 - 0.5); if (a < 0) a = 0; if (b < 0) b = 0; q = Math.floor($GPU_I[a * 1024 + b + 1] / 4096); w = Math.floor(q / 64); q = q - w * 64;
      // (which kind of ground: by chance, as often as there is of it)
      f = nz0 * 7.7 + nz1 * 3.1; f = (f - Math.floor(f)) * 63; if (f < q + w) kd = 1; if (f < q) kd = 0; e = 0; f = 0.012; if (pb > 0.5) kd = 1;
    }
    grass(o, e, f); if (gT > 0) kd = 2; if (kd == 2 && gH > 0.5 && e == 0) kd = 3;
  }
  if (lo == 1 && gT > 0) { hK = 1; hO = 0; lo = nil; }
  if (hK > 0 && hK <= 2) {
    // (seen at a flat angle a pixel covers more of it)
    l = fp / Math.sqrt(fac); ask = 1;
    if (hK == 2) { M_LOD(tl, l / 8); tb = IB2; mw = 1536; mh = 1536; tu = (pX + 5120) / 8; tv = (pZ + 5120) / 8; }
    else { M_LOD(tl, l); tb = IB1; mw = 2048; mh = 2048; tu = pX; tv = pZ; }
    if (hK < 2 || dsK > 0) {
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
      // (which way it faces: as round as it looks. By its triangles the camouflage of a casting broke off along their edges)
      x = $GPU_T[a + 1] + ax * hU + ex * hV; y = $GPU_T[a + 2] + ay * hU + ey * hV; z = $GPU_T[a + 3] + az * hU + ez * hV; u = Math.abs(fcX); v = Math.abs(fcY); w = Math.abs(fcZ); f = 1 / (u + v + w + 0.0001); u = u * f; v = v * f; w = w * f; up = v / Math.sqrt(u * u + v * v + w * w);
      // (the colours of its paint: where it faces between two sides one of them alone, now this, now that one, in waves. By chance, as for the rest, their borders were hatched)
      r = 0.07 * sind(x * 290 + 120 * sind(y * 230 + z * 170)); g = 0.07 * sind(z * 270 + 120 * sind(y * 250 - x * 190)); tu = x; tv = y; if (v - r > w + g && v - r > u + r) tv = z; if (u + r >= v - r && u + r > w + g) tu = z;
      u = u * u; u = u * u; u = u * u; v = v * v; v = v * v; v = v * v; w = w * w; w = w * w; w = w * w; f = nz0 * 3.7 + nz1 * 1.9; f = (f - Math.floor(f)) * (u + v + w); sd = 2; ax = x; az = y; if (f < u + v) { sd = 1; az = z; } if (f < u) { sd = 0; ax = z; az = y; }
      wh = OBY[hO] + y; f = fp / Math.sqrt(fac); e = 51.2 - PNT[OBS[hO] * PNN]; M_LOD(tl, f * e); ask = 1; tb = TKC; mw = 256; mh = 256; tu = tu * e; tv = tv * e;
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
    // (lying on the ground, driven over: its leaves look up; bruised, a little paler)
    if ($GPU_L[hP - trA + 1] > 0) { nX = u * 0.4; nZ = (v - 0.35) * 0.4; nY = 1 / Math.sqrt(1 + nX * nX + nZ * nZ); nX = nX * nY; nZ = nZ * nY; aR = aR * 1.2; aG = aG * 1.1; sTh = 0.25; }
    // (snow on its twigs, more on those above)
    if (snK > 0) { f = (aR + aG + aB) * 0.32; aR = f * 1.2; aG = f * 1.02; aB = f * 0.9; f = 0.36 + 0.5 * nY; if (f < 0.1) f = 0.1; aR += (0.77 - aR) * f; aG += (0.81 - aG) * f; aB += (0.87 - aB) * f; sTh = 0.3; }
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
    if (as2 == 1) { f = 1 - lv * 0.13; if (kd == 0) f = f * 0.85; if (kd > 0 && lv > 0) f = f * (1.15 - 0.55 * dsK); aR = aR * (1 + (tR * 4 - 1) * f); aG = aG * (1 + (tG * 4 - 1) * f); aB = aB * (1 + (tB * 4 - 1) * f); }
    if (kd >= 2 || hK == 2) sRo = 1;
    // (corn: dark between its stalks, the ears light)
    if (kd == 3) { f = 0.3 + 0.5 * gT; if (gT > 0.6) f += (gT - 0.6) * 1.5; if (gT == 0) f = 0.34; f = f * (0.78 + 0.44 * gR); aR = aR * f * 1.06; aG = aG * f; aB = aB * f * 0.86; sAO = 0.35 + gT * 0.85; if (sAO > 1) sAO = 1; bx = (gR - 0.5) * 0.7; f = gR * 7.3; bz = (f - Math.floor(f) - 0.5) * 0.7; }
    if (kd == 2) { f = (0.5 + 1.05 * gT) * (0.74 + 0.52 * gR); aR = aR * f; aG = aG * f; aB = aB * f; sAO = 0.5 + gT * 0.8; if (sAO > 1) sAO = 1; bx = (gR - 0.5) * 0.6; f = gR * 7.3; bz = (f - Math.floor(f) - 0.5) * 0.6; }
    // (gusts run over it: lighter where the blades lie over)
    if (kd >= 2 && hK == 1 && gT > 0 && snK == 0) { M_WAVE(f, pX, pZ); f = f * wnK * (0.06 + 0.11 * gT) / (1 + hT * hT * 0.000006); aR = aR * (1 + f); aG = aG * (1 + f); aB = aB * (1 + f * 0.8); bx += f * 0.8; bz += f * 0.35; }
    // (snow: deep on the fields, soft in its form, trodden on the roads; dry stalks look out of it; the woods far off are dark under it)
    if (snK > 0) {
      g = 0.25; if (as2 == 1) g = tR; f = 0.97; if (kd == 1) f = 0.93; if (kd == 0) f = 0.3 + g * 1.9; c = r1 + g1 + b1; if (c > 0.5) c = 0.5; c = (0.86 + g * 0.24) * (0.92 + 0.32 * c);
      if (gT > 0) { f = 0.12 + 0.3 * gR + l; if (f > 0.55) f = 0.55; aR = 0.31 * (0.6 + 0.6 * gR); aG = aR * 0.8; aB = aR * 0.5; if (hK == 2) { f = 0.22 + 0.5 * gT; aR = 0.07; aG = 0.062; aB = 0.05; } }
      if (f > 1) f = 1; aR += (0.77 * c - aR) * f; aG += (0.81 * c - aG) * f; aB += (0.87 * c - aB) * f; sAO += (1 - sAO) * f * 0.8;
      c = 0.03 * f; if (l > 0.25) c = c * 0.25 / l; bx = bx * (1 - 0.6 * f) + c * sind(pX * 53 + 90 * sind(pZ * 37) + 50 * sind(pX * 19)); bz = bz * (1 - 0.6 * f) + c * sind(pZ * 61 + 100 * sind(pX * 41) + 50 * sind(pZ * 23));
    }
    // (a crater: clods of fresh earth, burnt in the middle)
    if (pb > 0.1 && gT == 0) {
      g = 0.25; if (as2 == 1) g = tR; f = (pb - 0.5 + (g - 0.25) * 1.1) * 3.2; if (f > 1) f = 1;
      if (f > 0) {
        x = 0.112; y = 0.082; z = 0.053; if (dsK > 0) { x = 0.27; y = 0.205; z = 0.135; } if (rnK > 0) { x = x * 0.8; y = y * 0.8; z = z * 0.8; }
        k = (0.45 + g * 2.2) * (1 - 0.62 * ptM * ptM * (0.7 + 0.5 * sind(pX * 61 + 80 * sind(pZ * 47)))); aR += (x * k - aR) * f; aG += (y * k - aG) * f; aB += (z * k - aB) * f; sAO = sAO * (1 - 0.3 * ptM * f); sRo = 0.95; bx = bx * (1 + f * 0.7); bz = bz * (1 + f * 0.7);
      }
    }
    // (a tank's track: earth, pressed by its links, a low bank on both sides)
    if (mkN == 1 && hK == 1 && gT == 0) {
      mark(pX, pZ); s = (pX * mkZ - pZ * mkX) / 0.16; f = (mkW - Math.abs(mkU) - 0.045 * (1 + sind(s * 31) * sind(s * 13 + 50))) / (l + 0.05) + 0.5; if (f > 1) f = 1;
      if (mkW > 0 && f > 0) {
        // (how much of it is earth, how much pressed grass: in patches; the links' ribs are clear only where it is earth)
        w = 0.2 + tR * 2 + 0.25 * sind(pX * 97 + 60 * sind(pZ * 71)) * sind(pZ * 83); if (kd == 1) w += 0.25; if (w < 0.15) w = 0.15; if (w > 0.9) w = 0.9; if (kd == 0) w = w * 0.4; if (snK > 0) w = w * 0.5;
        x = 0.118; y = 0.087; z = 0.058; if (dsK > 0) { x = aR * 0.86; y = aG * 0.82; z = aB * 0.78; } s = s - Math.floor(s); g = (1 - l * 18) * w; if (g < 0) g = 0; k = 1.06; if (s < 0.42) k = 0.78; k = (1 + (k - 1) * g) * (0.6 + tR * 1.6); c = 1 - 0.3 * f; if (snK > 0) { c = 1 - 0.24 * f; if (s < 0.42 && l < 0.05) c -= (0.05 - l) * 3 * f; } aR = aR * c * 1.04; aG = aG * c; aB = aB * c * 0.9; w = w * f;
        aR = aR * (1 - w) + x * k * w; aG = aG * (1 - w) + y * k * w; aB = aB * (1 - w) + z * k * w; sAO = sAO * (1 - f) + 0.82 * f;
        c = 0; if (s < 0.1) c = 0.4; if (s > 0.42 && s < 0.52) c = -0.4; c = c * g * f; bx = bx * (1 - 0.6 * f) + mkZ * c; bz = bz * (1 - 0.6 * f) - mkX * c;
        c = 0; if (mkU > mkW - 0.08) c = -0.5; if (mkU < 0.08 - mkW) c = 0.5; c = c * f; bx += mkX * c; bz += mkZ * c;
      }
    }
    // (rain: earth and tar are dark and gleam; water stands in the ruts, where the ground is level, its drops make it tremble)
    if (rnK > 0) {
      f = 0.8; if (kd < 2) { f = 0.6; sRo = 0.42; if (kd == 1) sRo = 0.6; } aR = aR * f; aG = aG * f; aB = aB * f;
      if (kd < 2 && hK < 2) { f = (sind(pX * 61 + 70 * sind(pZ * 47)) * sind(pZ * 71 + 80 * sind(pX * 39)) - 0.35 - 0.2 * kd - (1 - nY) * 40) * 7; if (f > 1) f = 1; if (f > 0) { aR = aR * (1 - 0.7 * f); aG = aG * (1 - 0.7 * f); aB = aB * (1 - 0.72 * f); sRo += (0.03 - sRo) * f; nX = nX * (1 - f); nZ = nZ * (1 - f); bx = bx * (1 - f) + (nz0 - 0.5) * 0.05 * f; bz = bz * (1 - f) + (nz1 - 0.5) * 0.05 * f; } }
    }
    nX += bx; nZ += bz; f = 1 / Math.sqrt(nX * nX + nY * nY + nZ * nZ); nX = nX * f; nY = nY * f; nZ = nZ * f;
  } else if (hK == 3 && kd != 5) { if (ask == 1) { aR = aR * r1; aG = aG * g1; aB = aB * b1; } if (rnK > 0) { f = 0.92; if (nY > 0.25) { f = 0.68; sRo = sRo * 0.45; } aR = aR * f; aG = aG * f; aB = aB * f; }
    if (snK > 0 && nY > 0.2) { f = (nY - 0.2) * 3.2; if (f > 0.96) f = 0.96; aR += (0.77 - aR) * f; aG += (0.81 - aG) * f; aB += (0.87 - aB) * f; sRo += (0.85 - sRo) * f; sMe = sMe * (1 - f); } }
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
      if (f > 0) { u = 0.7 + tB * 0.6; x = 0.115; y = 0.083; z = 0.052; if (dsK > 0) { x = 0.26; y = 0.205; z = 0.14; } if (snK > 0) { x = 0.3; y = 0.285; z = 0.27; } aR += (x * u - aR) * f; aG += (y * u - aG) * f; aB += (z * u - aB) * f; sRo += (0.96 - sRo) * f; sMe = sMe * (1 - f); }
      // (snow on what looks up, where it has not slid off)
      if (snK > 0 && nY > 0.1 && wh < 40) { f = (up * up * 1.7 - 1.05 + (tR - 0.5) * 1.5 + (r1 - 0.5) * 0.9) * 2.6; if (f > 0.93) f = 0.93; if (f > 0) { aR += (0.76 - aR) * f; aG += (0.8 - aG) * f; aB += (0.86 - aB) * f; sRo += (0.9 - sRo) * f; sMe = sMe * (1 - f); } }
    }
    // (burnt)
    f = OBK[hO]; if (f > 0) { u = 0.022 + 0.05 * tG * tR; aR += (u * 1.25 - aR) * f; aG += (u - aG) * f; aB += (u * 0.9 - aB) * f; sRo += (0.95 - sRo) * f; }
    // (rain on it: darker, it gleams)
    if (rnK > 0) { f = 0.8 + 0.2 * sMe; aR = aR * f; aG = aG * f; aB = aB * f; sRo = sRo * (0.62 - 0.2 * nY); if (sRo < 0.16) sRo = 0.16; }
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
  if (sTh > 0 && nl < 0) { k = 0 - nl * 0.45 * sh * 0.31831; r = 1.2; g = 1.3; b = 0.5; if (snK > 0) { r = 0.8; g = 0.8; b = 0.8; } cR += aR * suR * k * r; cG += aG * suG * k * g; cB += aB * suB * k * b; }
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
