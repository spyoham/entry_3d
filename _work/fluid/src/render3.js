// ============================================================
// render3.js - the 3D picture
//
// The smoke is a volume: every ray of sight goes through the cells from the front to the
// back and gathers light from the smoke it passes until it is used up (or a solid cell
// stops it). The engine cannot draw see-through shapes cheaply, so that is done here, in
// whole numbers, and only opaque fills are drawn.
//
// Shear-warp: the rays are followed slice by slice along the grid axis the view is most
// along (A). In a slice a ray is at a whole cell; from one slice to the next it moves by a
// fixed amount, which is put into tables (XB, XC) once for a camera. The picture of the
// rays (MB x MC, two rays to a cell) is then drawn slanted, each ray a parallelogram.
// ============================================================
let camAz = 28, camEl = 20, camZoom = 0.2, camGen = 1, camShown = 0;
let ex = 0, ey = 0, ez = 0, rx = 0, ry = 0, rz = 0, ux = 0, uy = 0, uz = 0;
let axA = 1, nA = 0, dirn = 1, MB = 0, MC = 0, IST = 0, castK = 0, fA = 0, fB = 0, fC = 0;
let hM0 = 0, hM1 = -1, hN0 = 0, hN1 = -1;
let XB = [], XC = [], TLB = [], THB = [], TLC = [], THC = [], PXT = [], PYT = [];
let IR = [], IG = [], IB = [], IT = [], IF = [];
// the background behind a ray (4096 = full): outside the tank, floor or ceiling, the walls
// across x, the walls across z; the solid cells by shade (17.. the chosen object)
let BGR = [180, 482, 353, 273], BGG = [230, 610, 466, 369], BGB = [360, 900, 707, 578];
let SHR = [], SHG = [], SHB = [], KD = [500, 900, 1500, 2400, 3600], HV = [480, 320, 320], EV = [0, 0, 0], VA = [0, 0, 0];
let EDGC = '#56627c', EDGB = '#333c50';

// sixteen shades of a material: from its colour in shadow to its colour in the light, the
// last four on toward the glint on it
function ramp(r0, g0, b0, r1, g1, b1, r2, g2, b2) {
  let k = 0, f = 0;
  while (k < 16) {
    if (k <= 11) {
      f = k / 11;
      SHR.push(Math.round(r0 + (r1 - r0) * f)); SHG.push(Math.round(g0 + (g1 - g0) * f)); SHB.push(Math.round(b0 + (b1 - b0) * f));
    } else {
      f = (k - 11) / 4;
      SHR.push(Math.round(r1 + (r2 - r1) * f)); SHG.push(Math.round(g1 + (g2 - g1) * f)); SHB.push(Math.round(b1 + (b2 - b1) * f));
    }
    k = k + 1;
  }
}

function init3() {
  let k = 1, l = 0;
  while (k <= 16) {
    l = 0.3 + 0.7 * (k - 1) / 15;
    SHR.push(Math.round(2460 * l)); SHG.push(Math.round(2660 * l)); SHB.push(Math.round(3030 * l));
    k = k + 1;
  }
  k = 1;
  while (k <= 16) {
    l = 0.38 + 0.62 * (k - 1) / 15;
    SHR.push(Math.round(4090 * l)); SHG.push(Math.round(3300 * l)); SHB.push(Math.round(1250 * l));
    k = k + 1;
  }
  if (CAR == 1) {
    // the car's materials (car.mjs): paint, glass, tyre, wheel, dark trim, head lamp, tail lamp
    ramp(1150, 1230, 1460, 3620, 3680, 3760, 4096, 4096, 4096);
    ramp(110, 150, 230, 430, 580, 830, 2700, 3100, 3700);
    ramp(80, 80, 90, 400, 400, 430, 800, 800, 860);
    ramp(700, 720, 790, 2900, 2960, 3060, 4096, 4096, 4096);
    ramp(150, 160, 185, 760, 790, 870, 1700, 1760, 1880);
    ramp(2500, 2700, 2900, 3900, 4000, 4096, 4096, 4096, 4096);
    ramp(1500, 110, 80, 4000, 380, 260, 4096, 1500, 1200);
  }
  k = 0;
  while (k < IMAX) { IR.push(0); IG.push(0); IB.push(0); IT.push(4096); IF.push(0); PXT.push(0); PYT.push(0); k = k + 1; }
  k = 0;
  while (k < XMAX) { XB.push(0); XC.push(0); k = k + 1; }
  k = 0;
  while (k < TMAX) { TLB.push(0); THB.push(0); TLC.push(0); THC.push(0); k = k + 1; }
}

// a point of the tank (from its middle, world units) on the stage
function M_PROJ(x, y, z) {
  px = CX3 + camZoom * (x * rx + y * ry + z * rz); py = CY3 + camZoom * (x * ux + y * uy + z * uz);
}

// the tables of a camera
function camBuild() {
  let sa = sind(camAz), ca = cosd(camAz), se = sind(camEl), ce = cosd(camEl);
  let ea = 0, eb = 0, ec = 0, sb = 0, sc = 0, nB = 0, nC = 0, sA = 0, sB = 0, sC = 0, ra = 0, rb = 0, rc = 0, ua = 0, ub = 0, uc = 0;
  let b0 = 0, c0 = 0, b0q = 0, c0q = 0, ob = 0, t = 0, m = 0, n = 0, q = 0, cb = 0, k = 0, lo = 0, hi = 0, p = 0;
  let zh = 0, x0 = 0, y0 = 0, ax = 0, ay = 0, bx = 0, by = 0, x = 0, y = 0, cq = 1024 * QSUB;
  ex = sa * ce; ey = se; ez = ca * ce;
  rx = ca; ry = 0; rz = 0 - sa;
  ux = 0 - sa * se; uy = ce; uz = 0 - ca * se;
  EV[1] = ex; EV[2] = ey; EV[3] = ez;
  HV[1] = 480; HV[2] = 480 * gH / gW; HV[3] = 480 * gD / gW;
  axA = 1; ea = ex;
  if (Math.abs(ey) > Math.abs(ea)) { axA = 2; ea = ey; }
  if (Math.abs(ez) > Math.abs(ea)) { axA = 3; ea = ez; }
  if (axA == 1) { nA = gW; nB = gH; nC = gD; eb = ey; ec = ez; sA = 1; sB = gS; sC = gT; ra = rx; rb = ry; rc = rz; ua = ux; ub = uy; uc = uz; fA = 2; fB = 1; fC = 3; }
  if (axA == 2) { nA = gH; nB = gD; nC = gW; eb = ez; ec = ex; sA = gS; sB = gT; sC = 1; ra = ry; rb = rz; rc = rx; ua = uy; ub = uz; uc = ux; fA = 1; fB = 3; fC = 2; }
  if (axA == 3) { nA = gD; nB = gW; nC = gH; eb = ex; ec = ey; sA = gT; sB = 1; sC = gS; ra = rz; rb = rx; rc = ry; ua = uz; ub = ux; uc = uy; fA = 3; fB = 2; fC = 1; }
  sb = eb / ea; sc = ec / ea;
  dirn = 1;
  if (ea < 0) { dirn = -1; }
  // the rays' picture: where a ray is in slice 0, from b0 (c0) on
  b0 = 0; c0 = 0;
  if (sb > 0) { b0 = 0 - nA * sb; }
  if (sc > 0) { c0 = 0 - nA * sc; }
  MB = Math.ceil((nB + nA * Math.abs(sb)) * QSUB - 0.001);
  MC = Math.ceil((nC + nA * Math.abs(sc)) * QSUB - 0.001);
  IST = MB + 2;
  b0q = Math.round(b0 * cq); c0q = Math.round(c0 * cq);
  // the cell of ray m in slice t, as its part of the cell's item; the slices a ray is inside
  m = 1;
  while (m <= MB) { TLB[m] = 9999; THB[m] = -1; m = m + 1; }
  n = 1;
  while (n <= MC) { TLC[n] = 9999; THC[n] = -1; n = n + 1; }
  t = 0;
  while (t < nA) {
    ob = Math.round((t + 0.5) * sb * cq) + b0q + 512;
    m = 1; q = t * MB + 1; k = 1 + (t + 1) * sA + sB;
    while (m <= MB) {
      cb = idiv(ob, cq);
      if (cb >= 0 && cb < nB) {
        XB[q] = k + cb * sB;
        if (TLB[m] > t) { TLB[m] = t; }
        THB[m] = t;
      } else { XB[q] = 1; }
      ob = ob + 1024; m = m + 1; q = q + 1;
    }
    ob = Math.round((t + 0.5) * sc * cq) + c0q + 512;
    n = 1; q = t * MC + 1;
    while (n <= MC) {
      cb = idiv(ob, cq);
      if (cb >= 0 && cb < nC) {
        XC[q] = (cb + 1) * sC;
        if (TLC[n] > t) { TLC[n] = t; }
        THC[n] = t;
      } else { XC[q] = 0; }
      ob = ob + 1024; n = n + 1; q = q + 1;
    }
    t = t + 1;
  }
  // the corners of the rays' squares on the stage
  zh = camZoom * 960 / gW;
  x0 = CX3 + zh * (rb * (b0 - nB / 2) + rc * (c0 - nC / 2) - ra * nA / 2);
  y0 = CY3 + zh * (ub * (b0 - nB / 2) + uc * (c0 - nC / 2) - ua * nA / 2);
  ax = zh * rb / QSUB; ay = zh * ub / QSUB; bx = zh * rc / QSUB; by = zh * uc / QSUB;
  n = 0; p = 1;
  while (n <= MC) {
    x = x0 + n * bx; y = y0 + n * by;
    m = 0;
    while (m <= MB) {
      PXT[p] = x; PYT[p] = y;
      x = x + ax; y = y + ay;
      m = m + 1; p = p + 1;
    }
    n = n + 1;
  }
  // the picture cleared: rays that miss the tank stay as they are here
  p = 1; k = IST * (MC + 2);
  while (p <= k) { IR[p] = 0; IG[p] = 0; IB[p] = 0; IT[p] = 4096; IF[p] = 0; p = p + 1; }
  // how much of a ray a cell of full smoke takes: the same for a finer grid or a slanted ray
  castK = Math.round(KD[dens] * 24 / gW / Math.abs(ea));
  if (castK > 4096) { castK = 4096; }
}

// how much light reaches each cell of smoke from above (256 = all of it)
function light3() {
  let s = gS, t = gT, w = gW, h = gH, dd = gD, k = 1, i = 1, c = 0, j = 0, l = 0, v = 0, kl = castK;
  // (the tunnel's streaks stand one above the other: they would put each other in the dark)
  if (CAR == 1) { kl = idiv(castK, 3); }
  while (k <= dd) {
    i = 1;
    while (i <= w) {
      c = 1 + i + h * s + k * t; j = h; l = 256;
      while (j >= 1) {
        v = M[c];
        if (v != 0) {
          if (v > 0) {
            LG[c] = 70 + idiv(186 * l, 256);
            l = l - idiv(l * idiv(v * kl, 4096), 4096);
          } else { l = 0; }
        }
        c = c - s; j = j - 1;
      }
      i = i + 1;
    }
    k = k + 1;
  }
}

// every ray from the front to the back
function cast3() {
  let mb = MB, mc = MC, st = IST, na1 = nA - 1, dn = dirn, ka = castK, fa = fA, fb = fB, fc = fC;
  let n = 0, m = 0, p = 0, cl = 0, ch = 0, lo = 0, hi = 0, tb = 0, tc = 0, dtb = 0, dtc = 0, cnt = 0, f = 0;
  let tr = 0, cr = 0, cg = 0, cb = 0, c = 0, v = 0, tk = 0, w = 0, m0 = 9999, m1 = -1, n0 = 9999, n1 = -1;
  dtb = mb; dtc = mc;
  if (dn == 1) { dtb = 0 - mb; dtc = 0 - mc; }
  while (n < mc) {
    cl = TLC[n + 1]; ch = THC[n + 1];
    if (cl <= ch) {
      m = 0; p = (n + 1) * st + 2;
      while (m < mb) {
        lo = TLB[m + 1]; hi = THB[m + 1];
        // (f: the wall the ray leaves by, for the background behind it)
        f = fb;
        if (dn == 1) {
          if (cl > lo) { lo = cl; f = fc; }
          if (ch < hi) { hi = ch; }
          if (lo == 0) { f = fa; }
        } else {
          if (ch < hi) { hi = ch; f = fc; }
          if (cl > lo) { lo = cl; }
          if (hi == na1) { f = fa; }
        }
        if (lo <= hi) {
          tr = 4096; cr = 0; cg = 0; cb = 0;
          cnt = hi - lo + 1;
          if (dn == 1) { tb = hi * mb + m + 1; tc = hi * mc + n + 1; } else { tb = lo * mb + m + 1; tc = lo * mc + n + 1; }
          while (cnt > 0) {
            c = XB[tb] + XC[tc];
            v = M[c];
            if (v != 0) {
              if (v > 0) {
                tk = idiv(tr * ka, 4096);
                w = idiv(tk * LG[c], 256);
                cr = cr + w * DR[c]; cg = cg + w * DG[c]; cb = cb + w * DB[c];
                tr = tr - idiv(tk * v, 4096);
                if (tr < 40) { tr = 0; cnt = 0; }
              } else {
                v = 0 - v;
                cr = cr + tr * SHR[v]; cg = cg + tr * SHG[v]; cb = cb + tr * SHB[v];
                tr = 0; cnt = 0;
              }
            }
            tb = tb + dtb; tc = tc + dtc; cnt = cnt - 1;
          }
          IR[p] = cr; IG[p] = cg; IB[p] = cb; IT[p] = tr; IF[p] = f;
          if (tr < 4096) {
            if (m < m0) { m0 = m; }
            if (m > m1) { m1 = m; }
            if (n < n0) { n0 = n; }
            n1 = n;
          }
        }
        m = m + 1; p = p + 1;
      }
    }
    n = n + 1;
  }
  hM0 = m0; hM1 = m1; hN0 = n0; hN1 = n1;
}

// the rays' picture as fills: each ray with its four neighbours mixed in (the cells would
// show as blocks otherwise), over the background of the wall behind it; rays that met
// nothing are not drawn
function draw3() {
  let st = IST, mb1 = MB + 1, n = hN0 - 1, n1 = hN1 + 1, m = 0, m0 = hM0 - 1, m1 = hM1 + 1;
  let p = 0, q = 0, pq = 0, tt = 0, cr = 0, cg = 0, cb = 0, f = 0, pa = 0, ps = 0, k = 0;
  if (n < 0) { n = 0; }
  if (n1 > MC - 1) { n1 = MC - 1; }
  if (m0 < 0) { m0 = 0; }
  if (m1 > MB - 1) { m1 = MB - 1; }
  while (n <= n1) {
    m = m0; p = (n + 1) * st + m + 2; pq = 0;
    pa = n * mb1 + m + 1;
    while (m <= m1) {
      tt = IT[p] * 4 + IT[p - 1] + IT[p + 1] + IT[p - st] + IT[p + st];
      f = IF[p] + 1;
      // (a ray that misses the tank is not drawn, whatever its neighbours hold)
      if (tt >= 32400 || f == 1) { q = 0; }
      else {
        cr = idiv(IR[p] * 4 + IR[p - 1] + IR[p + 1] + IR[p - st] + IR[p + st], 32768) + idiv(tt * BGR[f], 32768);
        cg = idiv(IG[p] * 4 + IG[p - 1] + IG[p + 1] + IG[p - st] + IG[p + st], 32768) + idiv(tt * BGG[f], 32768);
        cb = idiv(IB[p] * 4 + IB[p - 1] + IB[p + 1] + IB[p - st] + IB[p + st], 32768) + idiv(tt * BGB[f], 32768);
        q = 1 + idiv(cr * 31 + 2048, 4096) + idiv(cg * 31 + 2048, 4096) * 32 + idiv(cb * 31 + 2048, 4096) * 1024;
      }
      if (q != pq) {
        if (pq != 0) { k = ps + mb1; goto(PXT[k], PYT[k]); k = pa + mb1; goto(PXT[k], PYT[k]); goto(PXT[pa], PYT[pa]); }
        if (q != 0) {
          if (pq == 0) { fillStop(); goto(PXT[pa], PYT[pa]); fillStart(); }
          fillColorHex(PAL[q]); ps = pa;
        }
        pq = q;
      }
      m = m + 1; p = p + 1; pa = pa + 1;
    }
    if (pq != 0) { k = ps + mb1; goto(PXT[k], PYT[k]); k = pa + mb1; goto(PXT[k], PYT[k]); goto(PXT[pa], PYT[pa]); }
    n = n + 1;
  }
  fillStop();
}

// the colour of a wall with nothing in front of it, as the rays' picture would give it
function bgIndex(f) {
  let q = 1 + idiv(BGR[f + 1] * 31 + 2048, 4096) + idiv(BGG[f + 1] * 31 + 2048, 4096) * 32 + idiv(BGB[f + 1] * 31 + 2048, 4096) * 1024;
  return q;
}

// the tank's edges: those behind everything (back = 1) or the others
function boxEdges(back) {
  let d = 1, p = 0, q = 0, s1 = 0, s2 = 0, isBack = 0, px = 0, py = 0;
  while (d <= 3) {
    p = d + 1; if (p > 3) { p = 1; }
    q = p + 1; if (q > 3) { q = 1; }
    s1 = -1;
    while (s1 <= 1) {
      s2 = -1;
      while (s2 <= 1) {
        isBack = 0;
        if (s1 * EV[p] < 0 && s2 * EV[q] < 0) { isBack = 1; }
        if (isBack == back) {
          VA[p] = s1 * HV[p]; VA[q] = s2 * HV[q];
          VA[d] = 0 - HV[d];
          M_PROJ(VA[1], VA[2], VA[3]); goto(px, py); penDown();
          VA[d] = HV[d];
          M_PROJ(VA[1], VA[2], VA[3]); goto(px, py); penUp();
        }
        s2 = s2 + 2;
      }
      s1 = s1 + 2;
    }
    d = d + 1;
  }
}

// behind the fluid: the stage's background, and the three walls of the tank that face the
// eye from behind (the first fills of a picture, so everything else is over them)
function drawBack3() {
  let d = 1, p = 0, q = 0, s = 0, px = 0, py = 0, FI = 0;
  penUp(); fillStop();
  goto(-240, -135);
  fillColorHex(PAL[bgIndex(0)]); fillStart();
  goto(240, -135); goto(240, 135); goto(-240, 135);
  fillStop();
  if (dim == 3) {
    while (d <= 3) {
      p = d + 1; if (p > 3) { p = 1; }
      q = p + 1; if (q > 3) { q = 1; }
      if (EV[d] != 0) {
        s = -1;
        if (EV[d] < 0) { s = 1; }
        FI = 2;
        if (d == 2) { FI = 1; }
        if (d == 3) { FI = 3; }
        VA[d] = s * HV[d];
        VA[p] = 0 - HV[p]; VA[q] = 0 - HV[q];
        M_PROJ(VA[1], VA[2], VA[3]); goto(px, py);
        fillColorHex(PAL[bgIndex(FI)]); fillStart();
        VA[p] = HV[p];
        M_PROJ(VA[1], VA[2], VA[3]); goto(px, py);
        VA[q] = HV[q];
        M_PROJ(VA[1], VA[2], VA[3]); goto(px, py);
        VA[p] = 0 - HV[p];
        M_PROJ(VA[1], VA[2], VA[3]); goto(px, py);
        fillStop();
      }
      d = d + 1;
    }
  }
}

// over the fluid: the tank's edges, the nozzles, a ring round the chosen object
function drawOver3() {
  let o = 1, n = OT.length, px = 0, py = 0, x = 0, y = 0, z = 0, r = 0, k = 0, ang = 0, cx = 0, cy = 0, len = 0, dx = 0, dy = 0, dz = 0;
  penUp();
  penColorHex(EDGB); penSize(1);
  boxEdges(1);
  penColorHex(EDGC);
  boxEdges(0);
  while (o <= n) {
    x = OX[o] - 480; y = OY[o] - HV[2]; z = OZ[o] - HV[3];
    M_PROJ(x, y, z);
    cx = px; cy = py;
    r = OA[o];
    if (OT[o] < 3) {
      if (OB[o] > r) { r = OB[o]; }
      if (OC[o] > r) { r = OC[o]; }
      r = r * 1.15;
    }
    r = r * camZoom;
    if (OT[o] == 3 || sel == o) {
      penSize(1.5);
      if (sel == o) { penColorHex(SELC); } else { penColorHex(CKH[OK[o]]); }
      goto(cx + r, cy); penDown();
      k = 1;
      while (k <= 16) { ang = k * 22.5; goto(cx + r * cosd(ang), cy + r * sind(ang)); k = k + 1; }
      penUp();
    }
    if (OT[o] == 3) {
      // the jet's heading
      len = OA[o] + 60 + OP[o] * 22;
      dx = cosd(ORO[o]) * cosd(OQ[o]); dy = sind(ORO[o]); dz = cosd(ORO[o]) * sind(OQ[o]);
      penColorHex(CKH[OK[o]]);
      goto(cx, cy); penDown();
      M_PROJ(x + dx * len, y + dy * len, z + dz * len);
      goto(px, py);
      penUp();
      // (a dot at the tip)
      penSize(4);
      penDown(); goto(px + 0.01, py); penUp();
      penSize(1);
    }
    o = o + 1;
  }
}

function render3() {
  if (camGen != camShown) { camBuild(); camShown = camGen; }
  eraseAll();
  drawBack3();
  light3();
  cast3();
  draw3();
  drawOver3();
}

// the object whose ring on the stage holds the point (the nearest to the eye), or 0
function pick3(mx, my) {
  let o = 1, n = OT.length, hit = 0, best = -9999999, px = 0, py = 0, x = 0, y = 0, z = 0, r = 0, dp = 0;
  while (o <= n) {
    x = OX[o] - 480; y = OY[o] - HV[2]; z = OZ[o] - HV[3];
    M_PROJ(x, y, z);
    r = OA[o];
    if (OT[o] < 3) {
      if (OB[o] > r) { r = OB[o]; }
      if (OC[o] > r) { r = OC[o]; }
    }
    r = r * camZoom;
    if (r < 8) { r = 8; }
    if ((mx - px) * (mx - px) + (my - py) * (my - py) <= r * r) {
      dp = x * ex + y * ey + z * ez;
      if (dp > best) { best = dp; hit = o; }
    }
    o = o + 1;
  }
  return hit;
}
