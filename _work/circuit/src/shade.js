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
// lamps: how bright the cars' front lamps, day lights are; the brake lights are each car's own (OBL)
let lampF = 0;
// of every object: which kind of car it belongs to, its paint (below nothing: the picture's own), how bright its brake lights are
let OBL = [], OBR = [], OBG = [], OBU = [], OBK = [];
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
// (sDn: how much it has been knocked about, 0 .. 15)
// the direction of triangle ap at (au, av) of the object ao -> nX nY nZ (towards the ray), sAO
function facing(ap, au, av, ao) {
  let a = ap * 9 - CTN * 3, u = au * 1, v = av * 1, o = ao * 16 - 16, q = 0, g = 0, r = 0, b = 0, c = 0, x = 0, y = 0, z = 0;
  nX = 0; nY = 0; nZ = 0; sAO = 0; sDn = 0; if (ap < CTN) a = ap * 6;
  M_CORNER($GPU_A[a + 1], (1 - u - v)); M_CORNER($GPU_A[a + 2], u); M_CORNER($GPU_A[a + 3], v);
  if (o >= 0) {
    x = nX * OBJ[o + 14]; y = nY; z = nZ;
    nX = OBJ[o + 1] * x + OBJ[o + 4] * y + OBJ[o + 7] * z; nY = OBJ[o + 2] * x + OBJ[o + 5] * y + OBJ[o + 8] * z; nZ = OBJ[o + 3] * x + OBJ[o + 6] * y + OBJ[o + 9] * z;
  }
  c = 1 / Math.sqrt(nX * nX + nY * nY + nZ * nZ + 0.000001); if (nX * dx + nY * dy + nZ * dz > 0) c = 0 - c;
  nX = nX * c; nY = nY * c; nZ = nZ * c; sAO = sAO / 15;
}

// how many halvings a picture takes until a pixel of it is as wide as fp (both in one measure)
function M_LOD(o, fp) { o = 0; if (fp > 1) o = Math.log(fp) * 1.442695 + nz1; }
let nz1 = 0.5;

// what the ray has met -> the place
// a number between 0 and 1 for every whole one (whole numbers below 2^24 on the way: the card has the same)
function M_RND(o, a) { o = a; o = o - Math.floor(o / 289) * 289; o = (34 * o + 1) * o; o = o - Math.floor(o / 289) * 289; o = (34 * o + 10) * o; o = (o - Math.floor(o / 289) * 289 + 0.5) / 289; }
// what the years left on the circuit: the lanes it was laid in and the seams between them, mended pieces, the streaks and the marks of tyres.
// ala: metres to the right of its middle, as: along it, agr: from the driving line, al: how much a pixel covers -> how light it is, in hU
function asphalt(ala, as, agr, al) {
  let la = ala * 1, s = as * 1, gr = agr * 1, l = al * 1, f = 1, u = 0, v = 0, k = 0, a = 0, b = 0, c = 0, n = 0, t = 0;
  u = la / 3.8 + 0.37; n = Math.floor(u + 0.5); v = Math.abs(u - n) * 3.8; v = 1.9 - v; M_RND(a, n + 7); f = 0.95 + 0.1 * a;
  k = (0.025 + l * 0.5 - v) / (l * 0.5 + 0.012); if (k > 1) k = 1; if (k > 0) f = f * (1 - 0.45 * k * 0.04 / (0.04 + l));
  // (mended: some of the pieces of 31 m in some lanes)
  c = Math.floor(s / 31); M_RND(a, c * 3 + n * 11 + 5); t = s - c * 31; if (a < 0.16) { M_RND(b, c + n * 5); if (t > b * 12 && t < 16 + b * 14) f = f * 0.83; }
  // (streaks along it where they all drive)
  u = la * 5; n = Math.floor(u); u = u - n; M_RND(a, n + 40); M_RND(b, n + 41); a = a + (b - a) * u * u * (3 - 2 * u); b = 0.2 / (0.2 + l); f = f * (1 + (a - 0.5) * 0.26 * b / (1 + gr * gr * 0.15));
  // (marks of two wheels, 27 m long at most)
  k = 0;
  while (k < 2) {
    c = Math.floor(s / 27 + k * 0.5); t = s / 27 + k * 0.5 - c; M_RND(a, c * 2 + k * 57 + 3); M_RND(b, c * 2 + k * 91 + 8); M_RND(n, c + k * 23 + 19);
    if (n > 0.35) { v = gr - (a * 5 - 2.5) - (b - 0.5) * 2.2 * t * t; v = Math.abs(Math.abs(v) - 0.76); u = (0.1 + l * 0.5 - v) / (l * 0.5 + 0.05); if (u > 1) u = 1; if (u > 0) f = f * (1 - u * 0.1 / (0.1 + l * 0.35) * t * (1 - t) * 4 * (n - 0.2) * 0.62); }
    k++;
  }
  hU = f;
}
function surface() {
  // (a picture is looked up at one place for the sky, the ground, the land beyond and all things: a program for the card grows with every place)
  let ask = 0, tb = 0, tl = 0, rv = 0;
  let a = 0, b = 0, c = 0, k = 0, q = 0, x = 0, z = 0, al = 0, la = 0, eo = 0, sd = 0, f = 0, m = 0, w = 0, u = 0, v = 0, s = 0, kd = 0, fp = hT * pixA, l = 0, bx = 0, bz = 0, ck = 0, tw = 0, ed = 0, e = 0, mu = 0, ax = 0, az = 0, ex = 0, ez = 0, r = 0, g = 0, d = 0, mb = 0, mw = 1, mh = 1, tu = 0, tv = 0, gr = 0, fac = 0, qq = 1, bw = 1, lv = 0;
  pX = ox + dx * hT; pY = oy + dy * hT; pZ = oz + dz * hT; sMe = 0; sCo = 0; sAO = 1; emR = 0; emG = 0; emB = 0; sTh = 0; sRo = 0.95; aR = 1; aG = 1; aB = 1; nX = 0; nY = 1; nZ = 0;
  if (hK == 0) {
    // ---- the sky
    tu = atand(Math.abs(dz) / (Math.abs(dx) + 0.0000001)); if (dx < 0) tu = 180 - tu; if (dz < 0) tu = 360 - tu;
    c = dy; if (c > 0.99999) c = 0.99999; tv = (90 - asind(c)) * 5.688889; if (tv > 510.5) tv = 510.5; if (tv < 0.5) tv = 0.5;
    ask = 1; tb = skI; mw = 2048; mh = 512; tu = (tu + skTurn) * 5.688889;
  } else if (hK <= 2) {
    // ---- the ground: how it lies
    x = pX / 2; z = pZ / 2; m = 1024; q = 0; if (hK == 2) { x = (pX + 7168) / 32; z = (pZ + 7168) / 32; m = 512; q = NF; }
    if (x < 0) x = 0; if (z < 0) z = 0; if (x > m - 1.001) x = m - 1.001; if (z > m - 1.001) z = m - 1.001;
    a = Math.floor(x); b = Math.floor(z); u = x - a; v = z - b; k = q + b * m + a + 1; w = 0; nX = 0; nZ = 0;
    while (w < 4) {
      c = k; f = 1; if (w == 1 || w == 3) { c++; f = u; } else f = 1 - u; if (w > 1) { c += m; f = f * v; } else f = f * (1 - v);
      q = $GPU_N[c]; r = Math.floor(q / 4096); nX += (r / 2047.5 - 1) * f; nZ += ((q - r * 4096) / 2047.5 - 1) * f; w++;
    }
    f = 1 - nX * nX - nZ * nZ; if (f < 0.04) f = 0.04; nY = Math.sqrt(f);
    // (seen at a flat angle a pixel covers more of it)
    fac = Math.abs(nX * dx + nY * dy + nZ * dz); if (fac < 0.05) fac = 0.05; l = fp / Math.sqrt(fac);
    if (hK == 2) { M_LOD(tl, l / 8); ask = 1; tb = IB2; mw = 1536; mh = 1536; tu = (pX + 5120) / 8; tv = (pZ + 5120) / 8; }
    else {
      q = $GPU_I[Math.floor(z + 0.5) * 1024 + Math.floor(x + 0.5) + 1]; k = q - Math.floor(q / 4096) * 4096;
      a = Math.floor(z + nz0); b = Math.floor(x + nz1); q = Math.floor($GPU_I[a * 1024 + b + 1] / 4096); w = Math.floor(q / 64); q = q - w * 64;
      // (which kind of ground: by chance, as often as there is of it)
      f = nz0 * 7.7 + nz1 * 3.1; f = (f - Math.floor(f)) * 63; kd = 2; if (f < q + w) kd = 1; if (f < q) kd = 0;
      ax = pX; az = pZ; eo = 99; ck = 0; tw = 0; mu = 0;
      if (k < NOLINE) {
        c = k * TKN; ex = $GPU_K[c + 3]; ez = $GPU_K[c + 4]; u = pX - $GPU_K[c + 1]; v = pZ - $GPU_K[c + 2]; al = u * ex + v * ez; la = v * ex - u * ez; la = la - 0.5 * $GPU_K[c + 7] * al * al;
        // (how far along the middle line that is: inside a bend a metre beside it is more of it, outside less)
        f = 1 - $GPU_K[c + 7] * la; if (f < 0.25) f = 0.25; al = al / f; if (al > LSTEP) al = LSTEP; if (al < 0 - LSTEP) al = 0 - LSTEP;
        m = k + 1; if (al < 0) m = k - 1; if (m < 0) m = NLINE - 1; if (m >= NLINE) m = 0; m = m * TKN;
        f = Math.abs(al) / LSTEP; if (f > 1) f = 1; s = k * LSTEP + al;
        a = $GPU_K[c + 8]; b = $GPU_K[m + 8]; q = Math.floor(a / 4096); r = Math.floor(b / 4096); a = a - q * 4096; b = b - r * 4096;
        // (out from the edge)
        sd = 1; ed = (a + (b - a) * f) / 100; eo = la - ed; if (la < 0) { sd = -1; ed = (q + (r - q) * f) / 100; eo = 0 - la - ed; }
        a = $GPU_K[c + 9]; b = $GPU_K[m + 9]; q = Math.floor(a / 4096); r = Math.floor(b / 4096); a = a - q * 4096; b = b - r * 4096; if (sd < 0) { a = q; b = r; } rv = 0; if (a >= 2048) { a = a - 2048; rv = 1; } if (b >= 2048) b = b - 2048; tw = (a + (b - a) * f) / 100;
        q = $GPU_K[c + 10]; ck = Math.floor(q / 4); if (sd > 0) ck = q - ck * 4;
        // (where it is driven, and how fast: src/race.js lineShow)
        a = $GPU_K[c + 11]; b = $GPU_K[m + 11]; q = Math.floor(a / 4096); r = Math.floor(b / 4096); lv = (q + (r - q) * f) / 8; a = a - q * 4096; b = b - r * 4096; gr = la + 20 - (a + (b - a) * f) / 100;
        // (the picture from the air is blurred across the lines and kerbs: its colour is taken a little away from them)
        w = 1.1; if (ck > 0) w = 1.9; if (tw > 0.3) w = tw + 0.9;
        q = 0; if (eo > -1.1 && eo < 0.25) q = 0 - 1.1 - eo; if (eo >= 0.25 && eo < w) q = w - eo;
        ax = pX - ez * sd * q; az = pZ + ex * sd * q;
        if (eo < 0.25) kd = 0;
      }
      M_LOD(tl, l); ask = 1; tb = IB1; mw = 2048; mh = 2048; tu = ax; tv = az;
    }
  } else if (hK == 3) {
    facing(hP, hU, hV, hO);
    a = hP * 10; q = $GPU_T[a + 10]; q = q - Math.floor(q / 1000) * 1000; b = q * 12 - 12; k = MT[b + 1];
    aR = -1; if (hO > 0) { c = OBL[hO]; if (MPT[c] == q) { aR = OBR[hO]; aG = OBG[hO]; aB = OBU[hO]; } }
    if (aR < 0) { aR = MT[b + 6]; aG = MT[b + 7]; aB = MT[b + 8]; }
    sRo = MT[b + 3]; sMe = MT[b + 4]; sCo = MT[b + 5];
    // (dents: paint comes off in flakes, what is left of it is dull)
    if (sDn > 0.5) { M_RND(f, hP); if (f * 34 < sDn - 5) { aR = 0.19; aG = 0.185; aB = 0.18; sMe = 0.5; sCo = 0; } f = 1 - sDn * 0.025; aR = aR * f; aG = aG * f; aB = aB * f; sRo += (0.5 - sRo) * sDn / 15; if (sDn > 9) sCo = 0; }
    if (MT[b + 9] > 0) {
      c = hP * 9 - CTN * 3; f = 1 - hU - hV; mw = MT[b + 11]; mh = MT[b + 12];
      if (hP < CTN) {
        // (a car's: two in one number, in 1/1024)
        c = hP * 6; q = $GPU_A[c + 4]; tu = Math.floor(q / 4096); tv = (q - tu * 4096) / 1024; tu = tu / 1024; q = $GPU_A[c + 5]; ax = Math.floor(q / 4096); az = (q - ax * 4096) / 1024 - tv; ax = ax / 1024 - tu; q = $GPU_A[c + 6]; ex = Math.floor(q / 4096); ez = (q - ex * 4096) / 1024 - tv; ex = ex / 1024 - tu;
      } else { tu = $GPU_A[c + 4]; tv = $GPU_A[c + 5]; ax = $GPU_A[c + 6] - tu; az = $GPU_A[c + 7] - tv; ex = $GPU_A[c + 8] - tu; ez = $GPU_A[c + 9] - tv; }
      // (how large its pixels are there: the triangle's size in the picture and in the world)
      u = $GPU_T[a + 5] * $GPU_T[a + 9] - $GPU_T[a + 6] * $GPU_T[a + 8]; v = $GPU_T[a + 6] * $GPU_T[a + 7] - $GPU_T[a + 4] * $GPU_T[a + 9]; w = $GPU_T[a + 4] * $GPU_T[a + 8] - $GPU_T[a + 5] * $GPU_T[a + 7];
      w = Math.sqrt(u * u + v * v + w * w) + 0.0000001; q = Math.abs(ax * ez - az * ex) * mw * mh / w;
      fac = Math.abs(nX * dx + nY * dy + nZ * dz); if (fac < 0.1) fac = 0.1;
      M_LOD(tl, fp * Math.sqrt(q / fac)); ask = 1; tb = MT[b + 10]; tu = (tu + ax * hU + ex * hV) * mw; tv = (tv + az * hU + ez * hV) * mh;
    }
    mb = k;
  } else {
    // ---- a tree
    k = $GPU_T[hP * 10 + 6]; q = $GPU_F[hU]; q = q - Math.floor(q / 65536) * 65536; u = Math.floor(q / 2048); q = q - u * 2048; v = Math.floor(q / 64); q = q - v * 64;
    c = $GPU_C[IBT + hU]; r = Math.floor(c / 65536); g = Math.floor(c / 256) - r * 256; b = c - r * 65536 - g * 256; f = $GPU_T[hP * 10 + 8] * 0.0000067;
    if (k == 3) { aR = r * r * f * lcR; aG = g * g * f * lcG; aB = b * b * f * lcB; } else { aR = r * r * f * ltR; aG = g * g * f * ltG; aB = b * b * f * ltB; }
    u = u / 15.5 - 1; v = v / 15.5 - 1; w = 1 - u * u - v * v; if (w < 0.01) w = 0.01; w = Math.sqrt(w); f = 1 / Math.sqrt(dx * dx + dz * dz + 0.000001);
    v = v + 0.35; ex = 0 - dz * f; ez = dx * f; nX = ex * u - dx * f * w; nY = v; nZ = ez * u - dz * f * w; f = 1 / Math.sqrt(nX * nX + nY * nY + nZ * nZ); nX = nX * f; nY = nY * f; nZ = nZ * f;
    sAO = q / 63 * 1.7 + 0.08; if (sAO > 1) sAO = 1; sTh = 1; sRo = 0.9;
  }
  if (ask == 1) texel(tb, mw, mh, tu, tv, tl);
  if (hK == 0) {
    cR = tR * skT; cG = tG * skT; cB = tB * skT; c = dx * suX + dy * suY + dz * suZ;
    // the sun: its disc, and the light round it
    if (c > 0.99) { f = 0.0006 / (1.0006 - c); f = f * f * 0.12; if (c > 0.999985) f = f + 25; cR += suR * f; cG += suG * f; cB += suB * f; }
  } else if (hK == 1) {
    aR = tR; aG = tG; aB = tB;
      // (the circuit's own asphalt is grey and nearly even; everything else is as light and as coloured as bake/surface.py has made it)
      if (kd == 0 && eo < 0.25) { q = (0.3 * aR + 0.59 * aG + 0.11 * aB) * asQ; u = (0.13 + 0.45 * q) * 0.72 * (1 - 0.3 / (1 + gr * gr * 0.6)); aR = u * 1.02; aG = u; aB = u * 0.97; asphalt(la, s, gr, l); aR = aR * hU; aG = aG * hU; aB = aB * hU; }
      // the grain of that kind of ground, close by
      c = IB3; m = 1024; q = 300; r = 0; if (kd == 1) { c = IMB[IASP + 1]; m = 512; q = 200; r = 349524; } if (kd == 2) { c = grI; m = 512; q = 170; r = grD; }
      // (farther off the same grain four, sixteen ... times as large: there is something to see at every distance. On the circuit it is drawn out
      // along the way it is driven)
      f = Math.log(l * q + 0.0001) * 1.442695; b = 0; if (f > 1.4) b = Math.floor((f - 1.4) / 2 + nz1); if (b > 5) b = 5; k = 1; if (b == 1) k = 0.25; if (b == 2) k = 0.0625; if (b == 3) k = 0.015625; if (b == 4) k = 0.0039; if (b == 5) k = 0.00098;
      q = q * k; u = pX * q; v = pZ * q; if (kd == 0 && eo < 0.25 && b > 0) { u = la * q * 1.7; v = s * q * 0.21; }
      M_LOD(e, l * q);
      if (e < 7) {
        texel(c, m, m, u, v, e);
        f = 1 - b * 0.13; if (kd == 0) f = f * 0.75; if (kd == 0 && b > 0) f = f * 0.55; if (kd > 0 && b > 0) f = f * 1.15;
        aR = aR * (1 + (tR * 4 - 1) * f); aG = aG * (1 + (tG * 4 - 1) * f); aB = aB * (1 + (tB * 4 - 1) * f);
        // (bumps, one pixel of 512)
        qq = q; q = q * 512 / m; bw = 1; if (b > 0) bw = 0.6; b = 512; k = 1; if (kd > 0) k = e; else k = e - 1;
        while (k >= 1 && b > 8) { r += b * b; b = b / 2; q = q / 2; k = k - 1; }
        u = Math.floor(u * q / qq + nz0 - 0.5); v = Math.floor(v * q / qq + nz1 - 0.5); u = u - Math.floor(u / b) * b; v = v - Math.floor(v / b) * b;
        q = $GPU_D[r + v * b + u + 1]; k = Math.floor(q / 256); bx = k / 127.5 - 1; bz = (q - k * 256) / 127.5 - 1; if (kd == 0) bw = bw * 0.5; bx = bx * bw; bz = bz * bw;
      }
      sRo = 0.95; if (kd == 0) { sRo = 0.55; if (Math.abs(gr) < 2) sRo = 0.42 + 0.065 * Math.abs(gr); }
      if (eo < 14 && eo > -14) {
        // paint, kerbs
        mu = aR * 3 + 0.35; if (mu > 1) mu = 1;
        q = 0.05 + l * 0.35; f = (q + 0.085 - Math.abs(eo)) / (2 * q); if (f > 1) f = 1; if (f < 0) f = 0; f = f * 0.85;
        // (the line across, and the places on the grid)
        a = s; if (a > NLINE * LSTEP / 2) a = a - LSTEP * NLINE;
        if (eo < 0) { if (Math.abs(a) < 0.25 + l) f = 0.85; if (a < -4 && a > -132) { u = 0 - a - 4; v = Math.floor(u / 8); u = u - v * 8; b = la + 2.6; if (v - Math.floor(v / 2) * 2 == 1) b = la - 2.6; if (u < 0.14 + l && Math.abs(b) < 1.3) f = 0.8; if (u < 1.6 && Math.abs(Math.abs(b) - 1.3) < 0.07 + l * 0.5) f = 0.8; } }
        aR += (0.72 * mu - aR) * f; aG += (0.71 * mu - aG) * f; aB += (0.68 * mu - aB) * f;
        if (tw > 0.3 && eo > 0.1 && eo < tw) { aR = stR * mu; aG = stG * mu; aB = stB * mu; if (rv == 1) { aR = 0.42 * mu; aG = 0.045 * mu; aB = 0.04 * mu; } sRo = 0.6; kd = 0; }
        q = 1.0; if (ck == 3) q = 1.7;
        if (ck > 0 && eo > 0.1 && eo < q) {
          sRo = 0.5; bx = bx * 0.5; bz = bz * 0.5; r = 0.60; g = 0.59; b = 0.56;
          if (ck == 2 && s - Math.floor(s / 2) * 2 < 1) { r = 0.42; g = 0.035; b = 0.03; }
          if (ck == 3 && eo > 0.8) { r = 0.62; g = 0.42; b = 0.03; }
          aR = r * mu; aG = g * mu; aB = b * mu;
          // (ribs across)
          if (l < 0.05) { u = (s * 4 - Math.floor(s * 4) - 0.5) * 0.7; bx += ex * u; bz += ez * u; }
        }
      }
      // the best way round, for who wants to see it: arrows, green where the car may go faster, yellow, red where it is too fast for that place as it goes now
      if (liOn == 1 && eo < -0.1) {
        a = s - liS; if (a < 0) a = a + NLINE * LSTEP;
        if (a > 3 && a < 260) {
          q = l * 0.6 + 0.03; f = (0.2 + a * 0.0032 - Math.abs(gr)) / q; if (f > 1) f = 1;
          if (f > 0) {
            u = (s + Math.abs(gr) * 1.6) / 5; u = u - Math.floor(u); v = (0.36 - Math.abs(u - 0.4)) * 5 / q; if (v > 1) v = 1; if (v < 0) v = 0; if (l > 0.5) { w = (l - 0.5) * 0.5; if (w > 1) w = 1; v += (0.75 - v) * w; }
            f = f * v * 0.85; if (a < 8) f = f * (a - 3) / 5; if (a > 160) f = f * (260 - a) / 100;
            q = (liV / (lv + 0.1) - 0.97) * 14; if (q < 0) q = 0; if (q > 1.6) q = 1.6; r = q; if (r > 1) r = 1; g = 0.75; if (q > 0.6) g = 0.75 * (1.6 - q); b = 0.1 * (1 - r);
            r = r * 0.9 + 0.02; g = g + 0.02; aR += (r * 0.5 - aR) * f; aG += (g * 0.5 - aG) * f; aB += (b * 0.5 - aB) * f; f = f * 0.22 / expo; emR = r * f; emG = g * f; emB = b * f;
          }
        }
      }
      nX += bx; nZ += bz; f = 1 / Math.sqrt(nX * nX + nY * nY + nZ * nZ); nX = nX * f; nY = nY * f; nZ = nZ * f;
  } else if (hK == 2) { aR = tR; aG = tG; aB = tB; }
  else if (hK == 3) {
    if (ask == 1) { aR = aR * tR; aG = aG * tG; aB = aB * tB; }
    if (mb == 3) {
      // a lamp: 1 the front ones, 2 the rear ones (brighter as it brakes), 3 day lights
      f = lampF; m = MT[b + 2]; if (m == 2) { f = lampF * 0.12; if (hO > 0) f += OBK[hO]; } if (m == 3) f = 4;
      emR = aR * f; emG = aG * f; emB = aB * f; sRo = 0.2; sCo = 1;
    }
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
// how much of the sky the cars leave to a place near them
function beside() {
  let o = 0, x = 0, y = 0, z = 0, a = 0, f = 0, u = 0, k = 1;
  while (o < NOB) {
    x = pX - OBJ[o * 16 + 10]; y = pY - OBJ[o * 16 + 11]; z = pZ - OBJ[o * 16 + 12];
    if (x * x + y * y + z * z < 16) {
      a = Math.abs(x * OBJ[o * 16 + 1] + y * OBJ[o * 16 + 2] + z * OBJ[o * 16 + 3]) - 0.82; f = Math.abs(x * OBJ[o * 16 + 7] + y * OBJ[o * 16 + 8] + z * OBJ[o * 16 + 9]) - 2.05; u = x * OBJ[o * 16 + 4] + y * OBJ[o * 16 + 5] + z * OBJ[o * 16 + 6];
      if (u < 0.12) {
        if (a > 0 && f > 0) y = Math.sqrt(a * a + f * f); else { y = a; if (f > a) y = f; }
        // (y: how far outside the car's outline, less than nothing under it)
        if (y > 0) y = 1 - 0.55 / (1 + y * y * 9); else { y = 0.45 + y * 1.5; if (y < 0.05) y = 0.05; }
        k = k * y;
      }
    }
    o += 5;
  }
  sAO = sAO * k;
}
// The light that leaves the place towards the eye, the sun reaching it by ash (0 .. 1) -> cR cG cB
let cR = 0, cG = 0, cB = 0;
function light(ash) {
  let nl = nX * suX + nY * suY + nZ * suZ, nv = 0 - nX * dx - nY * dy - nZ * dz, hx = suX - dx, hy = suY - dy, hz = suZ - dz, l = 0, nh = 0, vh = 0, a = 0, d = 0, f = 0, g = 0, sh = ash * 1, k = 0, m = 1 - sMe, r = 0, s0 = 0, r1 = 0, g1 = 0, b1 = 0;
  if (nv < 0.02) nv = 0.02;
  around(nX, nY, nZ); r1 = tR; g1 = tG; b1 = tB; f = sAO * m;
  cR = emR + aR * r1 * f; cG = emG + aG * g1 * f; cB = emB + aB * b1 * f;
  if (sTh > 0 && nl < 0) { k = 0 - nl * 0.45 * sh * 0.31831; cR += aR * suR * k * 1.2; cG += aG * suG * k * 1.3; cB += aB * suB * k * 0.5; }
  if (nl > 0 && sh > 0) {
    k = nl * sh * 0.31831 * m; cR += aR * suR * k; cG += aG * suG * k; cB += aB * suB * k;
    // the sun's own gleam on it
    l = 1 / Math.sqrt(hx * hx + hy * hy + hz * hz); nh = (nX * hx + nY * hy + nZ * hz) * l; vh = 0 - (dx * hx + dy * hy + dz * hz) * l; if (nh < 0) nh = 0;
    r = sRo; if (r < 0.12) r = 0.12; a = r * r; a = a * a; d = nh * nh * (a - 1) + 1; d = a / (3.14159 * d * d); g = 0.25 / ((nl * (1 - r * 0.5) + r * 0.5) * (nv * (1 - r * 0.5) + r * 0.5));
    f = 1 - vh; f = f * f * f * f * f; k = d * g * nl * sh; if (k > 40) k = 40; s0 = 0.04 * m;
    cR += suR * k * (s0 + aR * sMe + (1 - s0 - aR * sMe) * f); cG += suG * k * (s0 + aG * sMe + (1 - s0 - aG * sMe) * f); cB += suB * k * (s0 + aB * sMe + (1 - s0 - aB * sMe) * f);
    if (sCo > 0) { a = 0.0004; d = nh * nh * (a - 1) + 1; d = a / (3.14159 * d * d); k = d * 0.25 * nl * sh * (0.04 + 0.96 * f); if (k > 30) k = 30; cR += suR * k; cG += suG * k; cB += suB * k; }
  }
  // what a rough thing mirrors: the blurred surroundings
  k = 2 * nv; hx = dx + nX * k; hy = dy + nY * k; hz = dz + nZ * k; a = hy * 5 + 0.5; if (a > 1) a = 1; if (a < 0) a = 0; if (hy < 0) hy = 0; around(hx, hy, hz); f = 1 - nv; f = f * f * f * f * f * (1 - sRo * 0.75); g = sAO * (0.65 + 0.35 * a);
  s0 = 0.04 * m; k = 1; if (sMe > 0 && sRo < 0.36) k = 0;
  cR += tR * g * (s0 + aR * sMe * k + f * (1 - s0)); cG += tG * g * (s0 + aG * sMe * k + f * (1 - s0)); cB += tB * g * (s0 + aB * sMe * k + f * (1 - s0));
}
