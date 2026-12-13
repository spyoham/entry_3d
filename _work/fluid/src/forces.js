// ============================================================
// forces.js - what puts smoke and motion into the fluid:
// nozzles, the streaks of smoke the wind brings in, the pointer (2D)
// ============================================================
// the smoke colours (4096 = full): white, red, orange, yellow, green, cyan, blue, violet
let CKR = [4096, 4096, 4096, 4096, 600, 300, 700, 3000];
let CKG = [4096, 900, 2200, 3700, 3900, 3700, 1700, 900];
let CKB = [4096, 700, 300, 500, 1000, 4096, 4096, 4096];
// cells of the inlet that carry a streak, and the colour of each
let LNC = [], LNK = [];
// the test build's tunnel: how high its streaks come in (world units; a car is 115 high)
let CARLY = [29, 63, 98, 132, 178];
// the pointer stirring: on, place (world units), speed (4096 = a cell a step), colour
let stirOn = 0, stirX = 0, stirY = 0, stirVX = 0, stirVY = 0, stirK = 2, stirR = 30;

// which inlet cells carry smoke: seven streaks
function buildLines() {
  let j = 0, p = 0, th = 0, jc = 0, kc = 0, c = 0, col = 0, k = 0;
  LNC = []; LNK = [];
  if (wind > 0 && lines == 1) {
    if (dim == 2) {
      th = Math.floor(gH / 60);
      p = 1;
      while (p <= 7) {
        jc = Math.round((p - 0.5) * gH / 7 + 0.5);
        col = 1 + p;
        j = jc - th;
        while (j <= jc + th) {
          c = 2 + j * gS;
          if (T[c] == 0) { LNC.push(c); LNK.push(col); }
          j = j + 1;
        }
        p = p + 1;
      }
    } else { if (CAR == 1) {
      // the tunnel: a rake of streaks up the middle plane, two cells thick on the finer
      // grids (a cell is a thin thread there)
      th = 1;
      if (gW >= 54) { th = 2; }
      kc = idiv(gD + 3 - th, 2);
      p = 1;
      while (p <= CARLY.length) {
        jc = idiv(CARLY[p] * gW, 960) + 1;
        j = jc;
        while (j < jc + th) {
          k = kc;
          while (k < kc + th) {
            c = 2 + j * gS + k * gT;
            if (T[c] == 0) { LNC.push(c); LNK.push(1 + p); }
            k = k + 1;
          }
          j = j + 1;
        }
        p = p + 1;
      }
    } else {
      // thin streaks one above the other, in the upright plane through the middle of the
      // tank (not the middle one: it would wrap whatever stands there in smoke)
      kc = idiv(gD, 2) + 1;
      p = 1;
      while (p <= 7) {
        jc = Math.round((p - 0.5) * gH / 7 + 0.5);
        c = 2 + jc * gS + kc * gT;
        if (T[c] == 0 && p != 4) { LNC.push(c); LNK.push(1 + p); }
        p = p + 1;
      }
    } }
  }
}

// the cells of a ball round a point: the corners of the box of cells that holds it
function M_BALLBOX(ox, oy, oz, rr) {
  i0 = Math.floor((ox - rr) / cw) + 1; i1 = Math.floor((ox + rr) / cw) + 1;
  j0 = Math.floor((oy - rr) / cw) + 1; j1 = Math.floor((oy + rr) / cw) + 1;
  if (i0 < 1) { i0 = 1; }
  if (i1 > gW) { i1 = gW; }
  if (j0 < 1) { j0 = 1; }
  if (j1 > gH) { j1 = gH; }
  k0 = 0; k1 = 0;
  if (dim == 3) {
    k0 = Math.floor((oz - rr) / cw) + 1; k1 = Math.floor((oz + rr) / cw) + 1;
    if (k0 < 1) { k0 = 1; }
    if (k1 > gD) { k1 = gD; }
  }
}

// smoke of colour col into the cells within rr of a point (1/8 world units)
function dyeBall(ox, oy, oz, rr, col) {
  let cw = 7680 / gW, i0 = 0, i1 = 0, j0 = 0, j1 = 0, k0 = 0, k1 = 0, i = 0, j = 0, k = 0, c = 0, dx = 0, dy = 0, dz = 0, r2 = rr * rr;
  let cr = CKR[col], cg = CKG[col], cb = CKB[col], m = 0;
  M_BALLBOX(ox, oy, oz, rr);
  m = cr;
  if (cg > m) { m = cg; }
  if (cb > m) { m = cb; }
  k = k0;
  while (k <= k1) {
    dz = 0;
    if (dim == 3) { dz = idiv((2 * k - 1) * 3840, gW) - oz; }
    j = j0;
    while (j <= j1) {
      dy = idiv((2 * j - 1) * 3840, gW) - oy;
      i = i0; c = 1 + i + j * gS + k * gT;
      while (i <= i1) {
        dx = idiv((2 * i - 1) * 3840, gW) - ox;
        if (dx * dx + dy * dy + dz * dz <= r2) {
          if (T[c] == 0) {
            if (DR[c] < cr) { DR[c] = cr; }
            if (DG[c] < cg) { DG[c] = cg; }
            if (DB[c] < cb) { DB[c] = cb; }
            DS[c] = DR[c] + DG[c] + DB[c];
            if (dim == 3) { if (M[c] < m) { M[c] = m; } }
          }
        }
        c = c + 1; i = i + 1;
      }
      j = j + 1;
    }
    k = k + 1;
  }
}
// the faces of those cells set to a jet's speed
function jetBall(ox, oy, oz, rr, ju, jv, jw) {
  let cw = 7680 / gW, i0 = 0, i1 = 0, j0 = 0, j1 = 0, k0 = 0, k1 = 0, i = 0, j = 0, k = 0, c = 0, dx = 0, dy = 0, dz = 0, r2 = rr * rr;
  M_BALLBOX(ox, oy, oz, rr);
  k = k0;
  while (k <= k1) {
    dz = 0;
    if (dim == 3) { dz = idiv((2 * k - 1) * 3840, gW) - oz; }
    j = j0;
    while (j <= j1) {
      dy = idiv((2 * j - 1) * 3840, gW) - oy;
      i = i0; c = 1 + i + j * gS + k * gT;
      while (i <= i1) {
        dx = idiv((2 * i - 1) * 3840, gW) - ox;
        if (dx * dx + dy * dy + dz * dz <= r2) {
          UN[c] = ju; UN[c + 1] = ju; VN[c] = jv; VN[c + gS] = jv;
          if (dim == 3) { WN[c] = jw; WN[c + gT] = jw; }
        }
        c = c + 1; i = i + 1;
      }
      j = j + 1;
    }
    k = k + 1;
  }
}
// the pointer's pull on the faces round it, strongest in the middle
function stirBall(ox, oy, rr, su, sv) {
  let cw = 7680 / gW, i0 = 0, i1 = 0, j0 = 0, j1 = 0, k0 = 0, k1 = 0, i = 0, j = 0, c = 0, dx = 0, dy = 0, r2 = rr * rr, d2 = 0, wt = 0, oz = 0;
  M_BALLBOX(ox, oy, oz, rr);
  j = j0;
  while (j <= j1) {
    dy = idiv((2 * j - 1) * 3840, gW) - oy;
    i = i0; c = 1 + i + j * gS;
    while (i <= i1) {
      dx = idiv((2 * i - 1) * 3840, gW) - ox;
      d2 = dx * dx + dy * dy;
      if (d2 <= r2) {
        wt = 4096 - idiv(d2 * 4096, r2);
        UN[c] = UN[c] + idiv(su * wt, 4096);
        VN[c] = VN[c] + idiv(sv * wt, 4096);
      }
      c = c + 1; i = i + 1;
    }
    j = j + 1;
  }
}

// smoke: the nozzles, the wind's streaks, the pointer
function emitDye() {
  let o = 1, k = 1, n = LNC.length, c = 0, col = 0, m = 0;
  while (o <= OT.length) {
    if (OT[o] == 3) { dyeBall(Math.round(OX[o] * 8), Math.round(OY[o] * 8), Math.round(OZ[o] * 8), Math.round(OA[o] * 8), OK[o]); }
    o = o + 1;
  }
  while (k <= n) {
    c = LNC[k]; col = LNK[k];
    DR[c] = CKR[col]; DG[c] = CKG[col]; DB[c] = CKB[col]; DS[c] = DR[c] + DG[c] + DB[c];
    if (dim == 3) {
      m = DR[c];
      if (DG[c] > m) { m = DG[c]; }
      if (DB[c] > m) { m = DB[c]; }
      M[c] = m;
    }
    k = k + 1;
  }
  if (stirOn == 1 && dim == 2) { dyeBall(Math.round(stirX * 8), Math.round(stirY * 8), 0, Math.round(stirR * 4), stirK); }
}
// motion: the nozzles' jets, the pointer
function emitVel() {
  let o = 1, sp = 0, ca = 0;
  while (o <= OT.length) {
    if (OT[o] == 3) {
      if (OP[o] > 0) {
        sp = OP[o] * gW * 4096 / 480; ca = cosd(ORO[o]);
        if (dim == 2) { jetBall(Math.round(OX[o] * 8), Math.round(OY[o] * 8), 0, Math.round(OA[o] * 8), Math.round(sp * ca), Math.round(sp * sind(ORO[o])), 0); }
        else { jetBall(Math.round(OX[o] * 8), Math.round(OY[o] * 8), Math.round(OZ[o] * 8), Math.round(OA[o] * 8), Math.round(sp * ca * cosd(OQ[o])), Math.round(sp * sind(ORO[o])), Math.round(sp * ca * sind(OQ[o]))); }
      }
    }
    o = o + 1;
  }
  if (stirOn == 1 && dim == 2) { stirBall(Math.round(stirX * 8), Math.round(stirY * 8), Math.round(stirR * 8), stirVX, stirVY); }
}
