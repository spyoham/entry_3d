// ============================================================
// What stands at a circuit. The text has it as parts (bake/ops.mjs): boxes, faces with four and three corners, wheels, trees. Here they become
// triangles, and the tree of boxes over them is made, when a circuit is loaded: a hundred thousand triangles out of twenty thousand parts.
// ============================================================
// the circuits' own numbers (build.mjs: MPS): points of the middle line, how far apart, the highest ground, the picture of its grass and where that one's bumps begin,
// the colour of the trees (3) and of the clumps of grass (3), what makes its asphalt's picture light, the colour of the strips beside it (3), how far each of the four skies is turned (degrees),
// how fast the others are here (where it goes left and right at once, nobody comes as near to the reckoned speed as in long bends)
let mapN = 1, NLINE = 2, LSTEP = 2, topH = 1000, grI = 0, grD = 0, ltR = 1, ltG = 1, ltB = 1, lcR = 1, lcG = 1, lcB = 1, asQ = 1, wRt = 1, stR = 0, stG = 0, stB = 0;
// how long the lists that all circuits share are without a circuit's own
let kM = 0, kT = 0, kA = 0, kB = 0, kI = 0;
// the parts' last numbers (what the next ones are told from), the shapes of boxes so far
let WS = [], WSH = [], QC = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
// triangles and trees as they come (10 numbers, 9 numbers, the box round them 6), their order in the tree, the parts of it still to do, the bins
let WT = [], WA = [], WB = [], WOR = [], NS = [], BNC = [], BNX = [], BNA = [];
// a box's faces: which corner of it (-1, 1) each of their four corners is
let FCS = [-1, -1, 1, 1, -1, 1, 1, 1, 1, -1, 1, 1, 1, -1, -1, -1, -1, -1, -1, 1, -1, 1, 1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1, 1, 1, -1, -1, -1, -1, -1, 1, -1, 1, 1, -1, 1, -1, -1, 1, 1, 1, 1, 1, 1, 1, -1, -1, 1, -1, -1, -1, -1, 1, -1, -1, 1, -1, 1, -1, -1, 1];

// everything of the last circuit away (as much as fits into a step)
function ldClear() {
  let n = 0, i = 0, b = 0;
  if (ldS == 0) {
    $GPU_H = []; $GPU_N = []; $GPU_I = []; $GPU_K = []; LEL = []; LER = []; LKL = []; LKR = []; LTL = []; LTR = []; LGR = []; WLL = []; LL = []; TMP = []; LS = []; VX = []; VY = []; WS = []; WSH = []; WT = []; WA = []; WB = [];
    if (kM == 0) { kM = $GPU_M.length; kT = $GPU_T.length; kA = $GPU_A.length; kB = $GPU_B.length; kI = IMB.length; }
    while (IMB.length > kI) IMB.removeAt(IMB.length);
    b = mapN * MPN - MPN; NLINE = MPS[b + 1]; LSTEP = MPS[b + 2]; topH = MPS[b + 3]; grI = IMB[IASP + MPS[b + 4]]; grD = MPS[b + 5]; ltR = MPS[b + 6]; ltG = MPS[b + 7]; ltB = MPS[b + 8]; lcR = MPS[b + 9]; lcG = MPS[b + 10]; lcB = MPS[b + 11]; asQ = MPS[b + 12]; stR = MPS[b + 13]; stG = MPS[b + 14]; stB = MPS[b + 15];
    i = 0; while (i < 70) { WS.push(0); i++; }
    ldS = 1; slE1 = 0; slE2 = 0; slE3 = 0;
  } else {
    while (n < 100000 && $GPU_M.length > kM) { $GPU_M.removeAt($GPU_M.length); n++; }
    while (n < 100000 && $GPU_T.length > kT) { $GPU_T.removeAt($GPU_T.length); n++; }
    while (n < 100000 && $GPU_A.length > kA) { $GPU_A.removeAt($GPU_A.length); n++; }
    while (n < 100000 && $GPU_B.length > kB) { $GPU_B.removeAt($GPU_B.length); n++; }
    if (n < 100000) ldNext();
  }
}

// a triangle of the corners that begin after aa, ab, ac in QC, their places in the picture, their light (0 .. 15)
function wPut(am, aa, ab, ac, u1, v1, u2, v2, u3, v3, l1, l2, l3) {
  let m = am * 1, a = aa * 1, b = ab * 1, c = ac * 1, x = QC[a + 1], y = QC[a + 2], z = QC[a + 3], ex = QC[b + 1] - x, ey = QC[b + 2] - y, ez = QC[b + 3] - z, fx = QC[c + 1] - x, fy = QC[c + 2] - y, fz = QC[c + 3] - z;
  let nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx, s = Math.abs(nx) + Math.abs(ny) + Math.abs(nz), u = 0, w = 0, t = 0, i = 0, p = 0, q = 0, r = 0, hi = 0;
  if (s > 0.000002) {
    u = nx / s; w = ny / s;
    if (nz < 0) { t = 1 - Math.abs(w); if (u < 0) t = 0 - t; s = 1 - Math.abs(u); if (w < 0) s = 0 - s; u = t; w = s; }
    t = Math.floor((u + 1) * 127 + 0.5) * 256 + Math.floor((w + 1) * 127 + 0.5);
    WT.push(x); WT.push(y); WT.push(z); WT.push(ex); WT.push(ey); WT.push(ez); WT.push(fx); WT.push(fy); WT.push(fz);
    i = MT[12 * m - 11]; if (i != 2 && i != 4) i = 0; WT.push(m + 1000 * i);
    WA.push(l1 * 65536 + t); WA.push(l2 * 65536 + t); WA.push(l3 * 65536 + t); WA.push(u1); WA.push(1 - v1); WA.push(u2); WA.push(1 - v2); WA.push(u3); WA.push(1 - v3);
    // (the box round it)
    i = 1; while (i <= 3) { p = QC[a + i]; q = QC[b + i]; r = QC[c + i]; if (q < p) p = q; if (r < p) p = r; WB.push(p); i++; }
    i = 1; while (i <= 3) { p = QC[a + i]; q = QC[b + i]; r = QC[c + i]; if (q > p) p = q; if (r > p) p = r; WB.push(p); i++; }
  }
}
function wQuad(am, u0, v0, u1, v1, lo, hi) { wPut(am, 0, 3, 6, u0, v0, u1, v0, u1, v1, lo, lo, hi); wPut(am, 0, 6, 9, u0, v0, u1, v1, u0, v1, lo, hi, hi); }
// a box: shape as (its first number in WSH - 1), its middle (cm), its turn
function wBox(as, ax, ay, az, at) {
  let s = as * 1, x = ax / 100, y = ay / 100, z = az / 100, t = at * 0.087890625, dx = cosd(t), dz = sind(t), X = WSH[s + 2] / 200, Y = WSH[s + 3] / 200, Z = WSH[s + 4] / 200, U = 16 * X / WSH[s + 5], V = 16 * Z / WSH[s + 5], H = 16 * Y / WSH[s + 6], T = 16 * Z / WSH[s + 6], f = WSH[s + 7], ao = WSH[s + 8], lo = WSH[s + 9], m = WSH[s + 1], k = 0, i = 0, a = 0, b = 0, c = 0, p = 0;
  while (k < 6) {
    if (mod(f, 2) == 1) {
      i = 0; while (i < 12) { p = k * 12 + i; a = FCS[p + 1] * X; b = FCS[p + 2] * Y; c = FCS[p + 3] * Z; QC[i + 1] = x + a * dx - c * dz; QC[i + 2] = y + b; QC[i + 3] = z + a * dz + c * dx; i += 3; }
      if (k < 2) wQuad(m, 0, 0, U, H, lo, ao); else if (k < 4) wQuad(m, 0, 0, V, H, lo, ao); else if (k == 4) wQuad(WSH[s + 10], 0, 0, U, T, ao, ao); else wQuad(m, 0, 0, U, T, lo, lo);
    }
    f = Math.floor(f / 2); k++;
  }
}
function wWheel(am, ax, ay, az, ar, at, aw) {
  let m = am * 1, x = ax / 100, y = ay / 100, z = az / 100, r = ar / 100, t = at * 0.087890625, dx = cosd(t), dz = sind(t), w = aw * 1, k = 0, c = 0, s = 0, c2 = r, s2 = 0;
  while (k < 8) {
    c = c2; s = s2; c2 = cosd(k * 45 + 45) * r; s2 = sind(k * 45 + 45) * r;
    // (the tread's four: this side and that side of it, then the next ones)
    QC[1] = x + dx * c + dz * 0.14; QC[2] = y + s; QC[3] = z + dz * c - dx * 0.14; QC[4] = x + dx * c - dz * 0.14; QC[5] = y + s; QC[6] = z + dz * c + dx * 0.14;
    QC[7] = x + dx * c2 - dz * 0.14; QC[8] = y + s2; QC[9] = z + dz * c2 + dx * 0.14; QC[10] = x + dx * c2 + dz * 0.14; QC[11] = y + s2; QC[12] = z + dz * c2 - dx * 0.14;
    if (w == 0) wQuad(m, 0, 0, 0, 0, 15, 15);
    if (w != 2) { QC[1] = x - dz * 0.14; QC[2] = y; QC[3] = z + dx * 0.14; wPut(m, 3, 0, 6, 0, 0, 0, 0, 0, 0, 15, 15, 15); }
    if (w != 1) { QC[7] = x + dx * c + dz * 0.14; QC[8] = y + s; QC[9] = z + dz * c - dx * 0.14; QC[1] = x + dz * 0.14; QC[2] = y; QC[3] = z - dx * 0.14; wPut(m, 6, 0, 9, 0, 0, 0, 0, 0, 0, 15, 15, 15); }
    k++;
  }
}
// ---- the parts: an of them; the rubber's material; WS: 1 .. 3 where the last one was, 4 its turn, 5 its kind, 11 .. the last shape, 21 .. the last
// face with four corners, 41 .. with three, 61 .. the last wheel
function ldParts(an, arub, ac) {
  let n = an * 1, c = ac * 1, k = 0, i = 0, j = 0, d = 0, x = 0, y = 0, z = 0;
  while (k < 200 && ldR < n) {
    d = rdN(c + 48 * WS[5]); WS[5] = d;
    if (d == 0) {
      j = rdN(c + 192);
      if (j == 0) { i = 0; while (i < 10) { d = rdS(c + 240 + 48 * i); if (i == 9) d += WS[11]; else d += WS[11 + i]; WS[11 + i] = d; WSH.push(d); i++; } j = 1; }
      j = WSH.length - 10 * j; i = 1; while (i <= 3) { WS[i] += rdS(c + 672 + 48 * i); i++; }
      WS[4] = mod(WS[4] + rdS(c + 864) + 4096, 4096); wBox(j, WS[1], WS[2], WS[3], WS[4]);
    } else if (d == 1) {
      WS[22] += rdS(c + 960); i = 1; while (i <= 3) { WS[i] += rdS(c + 960 + 48 * i); QC[i] = WS[i] / 100; i++; }
      i = 1; while (i <= 3) { WS[25 + i] += rdS(c + 1104 + 48 * i); i++; } i = 1; while (i <= 3) { WS[28 + i] += rdS(c + 1248 + 48 * i); i++; }
      i = 1; while (i <= 3) { x = WS[i]; y = x + WS[25 + i]; z = y + WS[28 + i]; QC[3 + i] = y / 100; QC[6 + i] = z / 100; QC[9 + i] = (x + WS[28 + i] + rdS(c + 1392 + 48 * i)) / 100; WS[i] = y; i++; }
      i = 1; while (i <= 6) { WS[34 + i] += rdS(c + 1536 + 48 * i); i++; }
      wQuad(WS[22], WS[35] / 256, WS[36] / 256, WS[37] / 256, WS[38] / 256, WS[39], WS[40]);
    } else if (d == 2) {
      WS[42] += rdS(c + 1920); i = 1; while (i <= 3) { WS[i] += rdS(c + 1920 + 48 * i); QC[i] = WS[i] / 100; i++; }
      i = 1; while (i <= 6) { j = i; if (i > 3) j = i - 3; QC[3 + i] = (WS[j] + rdS(c + 2064 + 48 * i)) / 100; i++; }
      i = 1; while (i <= 7) { WS[51 + i] += rdS(c + 2352 + 48 * i); i++; }
      wPut(WS[42], 0, 3, 6, WS[52] / 256, WS[53] / 256, WS[54] / 256, WS[55] / 256, WS[56] / 256, WS[57] / 256, WS[58], WS[58], WS[58]);
    } else {
      i = 1; while (i <= 3) { WS[i] += rdS(c + 2736 + 48 * i); i++; } WS[61] += rdS(c + 2928); WS[62] = mod(WS[62] + rdS(c + 2976) + 4096, 4096); d = rdN(c + 3024); wWheel(arub, WS[1], WS[2], WS[3], WS[61], WS[62], d);
    }
    ldR++; k++;
  }
  if (ldR >= n) { i = 1; while (i <= 5) { WS[i] = 0; i++; } ldNext(); }
}
// ---- the trees: they stand on the ground, wherever that is there; which side is seen and how light they are goes by chance
function ldTrees(an, ac) {
  let n = an * 1, c = ac * 1, k = 0, d = 0, x = 0, y = 0, z = 0, w = 0, h = 0, r = 0;
  while (k < 400 && ldR < n) {
    d = 0; if (WS[3] == 3) d = 48; d = rdN(c + 3168 + d); WS[1] += rdS(c + 3072); WS[2] += rdS(c + 3120); WS[3] = d; x = WS[1] / 10; z = WS[2] / 10;
    if (d == 3) { w = rdN(c + 3264) / 10; h = w * 1.127; } else { w = rdN(c + 3312) / 10; h = (rdS(c + 3360) + 24) / 8 * w; }
    y = gUp(x, z) - 0.15; if (d == 3) y += 0.11;
    WT.push(100000 + x); WT.push(y); WT.push(z); WT.push(w); WT.push(h); WT.push(d); M_RND(r, ldR * 7 + 3); WT.push(Math.floor(r * 8)); M_RND(r, ldR * 5 + 1); WT.push(Math.floor(8 + r * 4.99) / 10); WT.push(0); WT.push(0);
    d = 0; while (d < 9) { WA.push(0); d++; }
    WB.push(x - w); WB.push(y); WB.push(z - w); WB.push(x + w); WB.push(y + h); WB.push(z + w);
    ldR++; k++;
  }
  if (ldR >= n) ldNext();
}
// ---- the tree of boxes over all of it: every time cut in two where the two halves' boxes are smallest for what is in them (up to 16 places on each axis).
// Its records come in the order in which a ray goes down: a box, all of its first half, all of its second
// (atri, anode: the numbers - 1 of its first triangle and of its first box; acar 1: into the places of the six cars, where the lists have room already.
// trS 3: done; trR: its first box)
let trS = 0, trA = 0, trB = 0, trR = 1, trX = 0, trN = 0, trQ = 0;
function trBegin(atri, anode, acar) {
  let i = 1, n = WB.length / 6;
  WOR = []; while (i <= n) { WOR.push(i); i++; } NS = []; trA = atri * 1; trB = anode * 1; trR = trB + 1; trX = acar * 1; trN = n; trQ = 0; trS = 1; NS.push(0); NS.push(n); NS.push(-1); NS.push(0);
  if (BNC.length == 0) { i = 0; while (i < 48) { BNC.push(0); BNA.push(0); i++; } i = 0; while (i < 288) { BNX.push(0); i++; } }
}
function ldTree2() {
  if (ldS == 0) { trBegin($GPU_T.length / 10, $GPU_B.length / 14, 0); wRt = trR; ldS = 1; }
  else { trStep(); if (trS == 3) ldNext(); }
}
function trStep() {
  let work = 0, a = 0, e = 0, bs = 0, sd = 0, k = 0, i = 0, q = 0, m = 0, o = 0, x0 = 0, y0 = 0, z0 = 0, x1 = 0, y1 = 0, z1 = 0, c0 = 0, c1 = 0, c2 = 0, d0 = 0, d1 = 0, d2 = 0, u = 0, v = 0, w = 0, nb = 0, s = 0, ax = 0, best = 0, bk = 0, bp = 0, A = 0, r = 0, n = 0, f0 = 0, f1 = 0, f2 = 0, p0 = 0, p1 = 0, p2 = 0, p3 = 0, p4 = 0, p5 = 0;
  if (trS == 1) {
    while (work < 3000 && NS.length > 0) {
      k = NS.length; a = NS[k - 3]; e = NS[k - 2]; bs = NS[k - 1]; sd = NS[k]; i = 0; while (i < 4) { NS.removeAt(NS.length); i++; }
      m = e - a; work += 40 + m;
      // the box round it, and round the middles (twice them)
      x0 = 1000000; y0 = x0; z0 = x0; x1 = -1000000; y1 = x1; z1 = x1; c0 = x0; c1 = x0; c2 = x0; d0 = x1; d1 = x1; d2 = x1; q = a + 1;
      while (q <= e) {
        o = WOR[q] * 6 - 6; p0 = WB[o + 1]; p1 = WB[o + 2]; p2 = WB[o + 3]; p3 = WB[o + 4]; p4 = WB[o + 5]; p5 = WB[o + 6];
        if (p0 < x0) x0 = p0; if (p1 < y0) y0 = p1; if (p2 < z0) z0 = p2; if (p3 > x1) x1 = p3; if (p4 > y1) y1 = p4; if (p5 > z1) z1 = p5;
        u = p0 + p3; if (u < c0) c0 = u; if (u > d0) d0 = u; u = p1 + p4; if (u < c1) c1 = u; if (u > d1) d1 = u; u = p2 + p5; if (u < c2) c2 = u; if (u > d2) d2 = u; q++;
      }
      if (bs >= 0) { o = bs + 6 * sd; $GPU_B[o + 1] = x0; $GPU_B[o + 2] = y0; $GPU_B[o + 3] = z0; $GPU_B[o + 4] = x1; $GPU_B[o + 5] = y1; $GPU_B[o + 6] = z1; }
      bk = -1; best = 0;
      if (m > 1) {
        nb = 16; if (m < 24) nb = 8; if (m < 7) nb = 4; f0 = 0; f1 = 0; f2 = 0; if (d0 - c0 > 0.0001) f0 = nb / (d0 - c0) * 0.99999; if (d1 - c1 > 0.0001) f1 = nb / (d1 - c1) * 0.99999; if (d2 - c2 > 0.0001) f2 = nb / (d2 - c2) * 0.99999;
        ax = 0; while (ax < 3) { i = 1; while (i <= nb) { BNC[ax * 16 + i] = 0; o = (ax * 16 + i) * 6 - 6; BNX[o + 1] = 1000000; BNX[o + 2] = 1000000; BNX[o + 3] = 1000000; BNX[o + 4] = -1000000; BNX[o + 5] = -1000000; BNX[o + 6] = -1000000; i++; } ax++; }
        q = a + 1;
        while (q <= e) {
          o = WOR[q] * 6 - 6; p0 = WB[o + 1]; p1 = WB[o + 2]; p2 = WB[o + 3]; p3 = WB[o + 4]; p4 = WB[o + 5]; p5 = WB[o + 6]; ax = 0;
          while (ax < 3) {
            if (ax == 0) s = Math.floor((p0 + p3 - c0) * f0); else if (ax == 1) s = Math.floor((p1 + p4 - c1) * f1) + 16; else s = Math.floor((p2 + p5 - c2) * f2) + 32;
            BNC[s + 1] += 1; o = s * 6; if (p0 < BNX[o + 1]) BNX[o + 1] = p0; if (p1 < BNX[o + 2]) BNX[o + 2] = p1; if (p2 < BNX[o + 3]) BNX[o + 3] = p2; if (p3 > BNX[o + 4]) BNX[o + 4] = p3; if (p4 > BNX[o + 5]) BNX[o + 5] = p4; if (p5 > BNX[o + 6]) BNX[o + 6] = p5;
            ax++;
          }
          q++;
        }
        ax = 0; best = 1000000000000;
        while (ax < 3) {
          u = f0; if (ax == 1) u = f1; if (ax == 2) u = f2;
          if (u > 0) {
            // from the right: what everything right of a place would cost; then from the left
            p0 = 1000000; p1 = p0; p2 = p0; p3 = -1000000; p4 = p3; p5 = p3; n = 0; i = nb;
            while (i > 1) {
              s = ax * 16 + i; if (BNC[s] > 0) { o = s * 6 - 6; if (BNX[o + 1] < p0) p0 = BNX[o + 1]; if (BNX[o + 2] < p1) p1 = BNX[o + 2]; if (BNX[o + 3] < p2) p2 = BNX[o + 3]; if (BNX[o + 4] > p3) p3 = BNX[o + 4]; if (BNX[o + 5] > p4) p4 = BNX[o + 5]; if (BNX[o + 6] > p5) p5 = BNX[o + 6]; n += BNC[s]; }
              u = p3 - p0; v = p4 - p1; w = p5 - p2; r = 0; if (n > 0) r = (u * v + v * w + w * u) * n; BNA[i] = r; i = i - 1;
            }
            p0 = 1000000; p1 = p0; p2 = p0; p3 = -1000000; p4 = p3; p5 = p3; n = 0; i = 1;
            while (i < nb) {
              s = ax * 16 + i; if (BNC[s] > 0) { o = s * 6 - 6; if (BNX[o + 1] < p0) p0 = BNX[o + 1]; if (BNX[o + 2] < p1) p1 = BNX[o + 2]; if (BNX[o + 3] < p2) p2 = BNX[o + 3]; if (BNX[o + 4] > p3) p3 = BNX[o + 4]; if (BNX[o + 5] > p4) p4 = BNX[o + 5]; if (BNX[o + 6] > p5) p5 = BNX[o + 6]; n += BNC[s]; }
              if (n > 0 && n < m) { u = p3 - p0; v = p4 - p1; w = p5 - p2; r = (u * v + v * w + w * u) * n + BNA[i + 1]; if (r < best) { best = r; bk = ax; bp = i; } }
              i++;
            }
          }
          ax++;
        }
      }
      u = x1 - x0; v = y1 - y0; w = z1 - z0; A = u * v + v * w + w * u; r = 0;
      if (m <= 3) { if (bk < 0) r = 1; else if (best + 1.6 * A >= A * m) r = 1; }
      if (r == 1) { if (bs >= 0) $GPU_B[bs + 13 + sd] = 0 - ((trA + a) * 8 + m); }
      else {
        n = a + Math.floor(m / 2);
        if (bk >= 0) {
          i = a + 1; q = e; u = c0; v = f0; o = 1; if (bk == 1) { u = c1; v = f1; o = 2; } if (bk == 2) { u = c2; v = f2; o = 3; }
          while (i <= q) { s = WOR[i]; k = s * 6 - 6 + o; if (Math.floor((WB[k] + WB[k + 3] - u) * v) < bp) i++; else { WOR[i] = WOR[q]; WOR[q] = s; q = q - 1; } }
          n = i - 1; if (n == a || n == e) n = a + Math.floor(m / 2);
        }
        o = trB * 14; trB++; if (trX == 0) { i = 0; while (i < 14) { $GPU_B.push(0); i++; } } if (bs >= 0) $GPU_B[bs + 13 + sd] = o / 14 + 1;
        NS.push(n); NS.push(e); NS.push(o); NS.push(1); NS.push(a); NS.push(n); NS.push(o); NS.push(0);
      }
    }
    if (NS.length == 0) trS = 2;
  } else {
    // everything in that order
    k = 0;
    if (trX == 0) {
      while (k < 1500 && trQ < trN) {
        trQ++; k++; i = WOR[trQ]; o = i * 10 - 10; q = 1; while (q <= 10) { $GPU_T.push(WT[o + q]); q++; } o = i * 9 - 9; q = 1; while (q <= 9) { $GPU_A.push(WA[o + q]); q++; }
      }
    } else {
      while (k < 1500 && trQ < trN) {
        a = trA + trQ; trQ++; k++; i = WOR[trQ]; o = i * 10 - 10; e = a * 10; q = 1; while (q <= 10) { $GPU_T[e + q] = WT[o + q]; q++; } o = i * 6 - 6; e = a * 6; q = 1; while (q <= 6) { $GPU_A[e + q] = WA[o + q]; q++; }
      }
    }
    if (trQ >= trN) { WT = []; WA = []; WB = []; WOR = []; trS = 3; }
  }
}
