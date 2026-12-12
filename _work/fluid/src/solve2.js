// ============================================================
// solve2.js - one step of the 2D fluid
//
//   1. advection: every speed and the smoke are carried along the flow. A value is looked
//      up where the fluid that arrives came from (semi-Lagrangian); the precise mode then
//      carries the result back again and takes half of what did not return off the error
//      (MacCormack), kept between the smallest and largest of the values it came from.
//   2. forces: lift of the smoke, nozzles, the pointer.
//   3. pressure: the matrix equation  A p = d  (A the grid's Laplacian, d how much more
//      flows out of a cell than in) relaxed red cells then black cells, each a little past
//      its neighbours' mean; the speeds then lose the pressure's slope, and nothing piles up.
// ============================================================

// lattice coordinates (4096 a node) kept inside the grid; then b the item of the lower left
// node, b2 the one above it, fx fy how far along
function M_SPLIT2(gx, gy) {
  if (gx < 0) { gx = 0; }
  if (gx > xm) { gx = xm; }
  if (gy < 0) { gy = 0; }
  if (gy > ym) { gy = ym; }
  i0 = idiv(gx, 4096); fx = gx - i0 * 4096;
  j0 = idiv(gy, 4096); fy = gy - j0 * 4096;
  b = i0 + j0 * s + 1; b2 = b + s;
}
function M_BILIN(F, out) {
  a0 = F[b]; a1 = F[b + 1]; a2 = F[b2]; a3 = F[b2 + 1];
  a0 = a0 + idiv((a1 - a0) * fx + 2048, 4096);
  a2 = a2 + idiv((a3 - a2) * fx + 2048, 4096);
  out = a0 + idiv((a2 - a0) * fy + 2048, 4096);
}
// the smallest and largest of a0..a3
function M_MM4() {
  mn = a0; mx = a0;
  if (a1 < mn) { mn = a1; } else { if (a1 > mx) { mx = a1; } }
  if (a2 < mn) { mn = a2; } else { if (a2 > mx) { mx = a2; } }
  if (a3 < mn) { mn = a3; } else { if (a3 > mx) { mx = a3; } }
}
// the flow at an x node (the y speed is the mean of the four round it), at a y node
function M_VEL2U() { uu = U[c]; vv = idiv(V[c] + V[c + s] + V[c - 1] + V[c - 1 + s] + 2, 4); }
function M_VEL2V() { vv = V[c]; uu = idiv(U[c] + U[c + 1] + U[c - s] + U[c - s + 1] + 2, 4); }

// ---- x speed -------------------------------------------------
function adv2U() {
  let s = gS, w = gW, h = gH, xm = (gS - 1) * 4096 - 1, ym = (gR - 1) * 4096 - 1, j = 1, c = 0, e = 0, x = 0, y = 0;
  while (j <= h) {
    c = j * s + 2; e = c + w; x = 4096; y = j * 4096;
    while (c <= e) {
      M_VEL2U();
      gx = x - uu; gy = y - vv;
      M_SPLIT2(gx, gy);
      M_BILIN(U, r);
      UH[c] = r;
      c = c + 1; x = x + 4096;
    }
    j = j + 1;
  }
}
function back2U() {
  let s = gS, w = gW, h = gH, xm = (gS - 1) * 4096 - 1, ym = (gR - 1) * 4096 - 1, j = 1, c = 0, e = 0, x = 0, y = 0;
  while (j <= h) {
    c = j * s + 2; e = c + w; x = 4096; y = j * 4096;
    while (c <= e) {
      M_VEL2U();
      gx = x - uu; gy = y - vv;
      M_SPLIT2(gx, gy);
      a0 = U[b]; a1 = U[b + 1]; a2 = U[b2]; a3 = U[b2 + 1];
      M_MM4();
      gx = x + uu; gy = y + vv;
      M_SPLIT2(gx, gy);
      M_BILIN(UH, r);
      r = UH[c] + idiv(uu - r + 1, 2);
      if (r < mn) { r = mn; }
      if (r > mx) { r = mx; }
      UN[c] = r;
      c = c + 1; x = x + 4096;
    }
    j = j + 1;
  }
}
// ---- y speed -------------------------------------------------
function adv2V() {
  let s = gS, w = gW, h = gH, xm = (gS - 1) * 4096 - 1, ym = (gR - 1) * 4096 - 1, j = 1, c = 0, e = 0, x = 0, y = 0;
  while (j <= h + 1) {
    c = j * s + 2; e = c + w - 1; x = 4096; y = j * 4096;
    while (c <= e) {
      M_VEL2V();
      gx = x - uu; gy = y - vv;
      M_SPLIT2(gx, gy);
      M_BILIN(V, r);
      VH[c] = r;
      c = c + 1; x = x + 4096;
    }
    j = j + 1;
  }
}
function back2V() {
  let s = gS, w = gW, h = gH, xm = (gS - 1) * 4096 - 1, ym = (gR - 1) * 4096 - 1, j = 1, c = 0, e = 0, x = 0, y = 0;
  while (j <= h + 1) {
    c = j * s + 2; e = c + w - 1; x = 4096; y = j * 4096;
    while (c <= e) {
      M_VEL2V();
      gx = x - uu; gy = y - vv;
      M_SPLIT2(gx, gy);
      a0 = V[b]; a1 = V[b + 1]; a2 = V[b2]; a3 = V[b2 + 1];
      M_MM4();
      gx = x + uu; gy = y + vv;
      M_SPLIT2(gx, gy);
      M_BILIN(VH, r);
      r = VH[c] + idiv(vv - r + 1, 2);
      if (r < mn) { r = mn; }
      if (r > mx) { r = mx; }
      VN[c] = r;
      c = c + 1; x = x + 4096;
    }
    j = j + 1;
  }
}
// the quick mode: the half step is the whole step
function copy2UV() {
  let s = gS, w = gW, h = gH, j = 1, c = 0, e = 0;
  while (j <= h + 1) {
    c = j * s + 2; e = c + w;
    while (c <= e) { UN[c] = UH[c]; VN[c] = VH[c]; c = c + 1; }
    j = j + 1;
  }
}

// ---- smoke ---------------------------------------------------
// Where the four cells a value would come from hold no smoke at all (DS, the sum of the
// three colours), the answer is none: most of the tank most of the time.
function adv2D() {
  let s = gS, w = gW, h = gH, xm = (gS - 1) * 4096 - 1, ym = (gR - 1) * 4096 - 1, j = 1, c = 0, e = 0, x = 0, y = 0;
  while (j <= h) {
    c = j * s + 2; e = c + w - 1; x = 4096; y = j * 4096;
    while (c <= e) {
      gx = x - idiv(U[c] + U[c + 1] + 1, 2); gy = y - idiv(V[c] + V[c + s] + 1, 2);
      M_SPLIT2(gx, gy);
      if (DS[b] + DS[b + 1] + DS[b2] + DS[b2 + 1] == 0) { DRH[c] = 0; DGH[c] = 0; DBH[c] = 0; }
      else {
        M_BILIN(DR, r); DRH[c] = r;
        M_BILIN(DG, r); DGH[c] = r;
        M_BILIN(DB, r); DBH[c] = r;
      }
      c = c + 1; x = x + 4096;
    }
    j = j + 1;
  }
}
function M_BACKD(F, FH, FN) {
  a0 = F[b]; a1 = F[b + 1]; a2 = F[b2]; a3 = F[b2 + 1];
  M_MM4();
  if (mx == 0) { FN[c] = 0; }
  else {
    a0 = FH[d]; a1 = FH[d + 1]; a2 = FH[d2]; a3 = FH[d2 + 1];
    a0 = a0 + idiv((a1 - a0) * ex + 2048, 4096);
    a2 = a2 + idiv((a3 - a2) * ex + 2048, 4096);
    r = a0 + idiv((a2 - a0) * ey + 2048, 4096);
    r = FH[c] + idiv(F[c] - r + 1, 2);
    if (r < mn) { r = mn; }
    if (r > mx) { r = mx; }
    FN[c] = r;
  }
}
function back2D() {
  let s = gS, w = gW, h = gH, xm = (gS - 1) * 4096 - 1, ym = (gR - 1) * 4096 - 1, j = 1, c = 0, e = 0, x = 0, y = 0;
  let d = 0, d2 = 0, ex = 0, ey = 0;
  while (j <= h) {
    c = j * s + 2; e = c + w - 1; x = 4096; y = j * 4096;
    while (c <= e) {
      uu = idiv(U[c] + U[c + 1] + 1, 2); vv = idiv(V[c] + V[c + s] + 1, 2);
      gx = x - uu; gy = y - vv;
      M_SPLIT2(gx, gy);
      if (DS[b] + DS[b + 1] + DS[b2] + DS[b2 + 1] == 0) { DRN[c] = 0; DGN[c] = 0; DBN[c] = 0; }
      else {
        d = b; d2 = b2;
        gx = x + uu; gy = y + vv;
        M_SPLIT2(gx, gy);
        ex = fx; ey = fy; i0 = b; b = d; d = i0; i0 = b2; b2 = d2; d2 = i0;
        M_BACKD(DR, DRH, DRN);
        M_BACKD(DG, DGH, DGN);
        M_BACKD(DB, DBH, DBN);
      }
      c = c + 1; x = x + 4096;
    }
    j = j + 1;
  }
}
// the new smoke becomes the smoke: a little of it fades, and DS is their sum
function commit2D(src) {
  let s = gS, w = gW, h = gH, j = 1, c = 0, e = 0, r = 0, g = 0, b = 0, fk = FADEK[fade + 1];
  while (j <= h) {
    c = j * s + 2; e = c + w - 1;
    if (src == 1) {
      while (c <= e) {
        r = DRH[c]; g = DGH[c]; b = DBH[c];
        if (r + g + b == 0) { if (DS[c] != 0) { DR[c] = 0; DG[c] = 0; DB[c] = 0; DS[c] = 0; } }
        else {
          if (fk > 0) { r = r - idiv(r * fk + 4095, 4096); g = g - idiv(g * fk + 4095, 4096); b = b - idiv(b * fk + 4095, 4096); }
          DR[c] = r; DG[c] = g; DB[c] = b; DS[c] = r + g + b;
        }
        c = c + 1;
      }
    } else {
      while (c <= e) {
        r = DRN[c]; g = DGN[c]; b = DBN[c];
        if (r + g + b == 0) { if (DS[c] != 0) { DR[c] = 0; DG[c] = 0; DB[c] = 0; DS[c] = 0; } }
        else {
          if (fk > 0) { r = r - idiv(r * fk + 4095, 4096); g = g - idiv(g * fk + 4095, 4096); b = b - idiv(b * fk + 4095, 4096); }
          DR[c] = r; DG[c] = g; DB[c] = b; DS[c] = r + g + b;
        }
        c = c + 1;
      }
    }
    j = j + 1;
  }
}

// ---- forces --------------------------------------------------
// smoke is lighter (or heavier) than the clear fluid: it lifts the faces it lies on
function buoy2() {
  let s = gS, w = gW, h = gH, j = 2, c = 0, e = 0, d = 0, bk = Math.round(buoy * gW * 4 / 96);
  while (j <= h) {
    c = j * s + 2; e = c + w - 1;
    while (c <= e) {
      d = DS[c] + DS[c - s];
      if (d != 0) { VN[c] = VN[c] + idiv(d * bk + 2048, 4096); }
      c = c + 1;
    }
    j = j + 1;
  }
}
// stickiness: each speed moves toward the mean of its neighbours (n passes of v each)
function visc2(n, v) {
  let s = gS, w = gW, h = gH, j = 1, c = 0, e = 0;
  for (const _ of rep(n)) {
    c = 1;
    while (c <= gN) { UH[c] = UN[c]; VH[c] = VN[c]; c = c + 1; }
    j = 1;
    while (j <= h) {
      c = j * s + 2; e = c + w;
      while (c <= e) {
        UN[c] = UH[c] + idiv((UH[c - 1] + UH[c + 1] + UH[c - s] + UH[c + s] - UH[c] * 4) * v + 2048, 4096);
        c = c + 1;
      }
      j = j + 1;
    }
    j = 1;
    while (j <= h + 1) {
      c = j * s + 2; e = c + w - 1;
      while (c <= e) {
        VN[c] = VH[c] + idiv((VH[c - 1] + VH[c + 1] + VH[c - s] + VH[c + s] - VH[c] * 4) * v + 2048, 4096);
        c = c + 1;
      }
      j = j + 1;
    }
    fixNext();
  }
}

// ---- pressure ------------------------------------------------
// d: what flows out of each fluid cell more than in (8 to a unit of speed)
function rhs2() {
  let s = gS, k = 1, n = nAll, c = 0;
  while (k <= n) {
    c = CF[k];
    DV[c] = (UN[c + 1] - UN[c] + VN[c + s] - VN[c]) * 8;
    k = k + 1;
  }
}
function sor2(n) {
  let s = gS, k = 0, q = 0, c = 0, p = 0, wm = wmInt, ni = nInt, na = nAll;
  for (const _ of rep(n)) {
    k = 1;
    while (k <= ni) {
      c = CF[k]; p = P[c];
      P[c] = p + idiv((P[c - 1] + P[c + 1] + P[c - s] + P[c + s] - p * 4 - DV[c]) * wm + 2048, 4096);
      k = k + 1;
    }
    q = 1;
    while (k <= na) {
      c = CF[k]; p = P[c];
      P[c] = p + idiv((P[NL[q]] + P[NR[q]] + P[ND[q]] + P[NU[q]] - p * 4 - DV[c]) * NM[q] + 2048, 4096);
      k = k + 1; q = q + 1;
    }
  }
}
// the speeds lose the slope of the pressure
function grad2() {
  let s = gS, w = gW, h = gH, j = 1, c = 0, e = 0, p = 0;
  while (j <= h) {
    c = j * s + 2; e = c + w - 1;
    while (c <= e) {
      p = P[c];
      U[c] = UN[c] - idiv(p - P[c - 1] + 4, 8);
      V[c] = VN[c] - idiv(p - P[c - s] + 4, 8);
      c = c + 1;
    }
    U[c] = UN[c] - idiv(P[c] - P[c - 1] + 4, 8);
    j = j + 1;
  }
  c = j * s + 2; e = c + w - 1;
  while (c <= e) {
    V[c] = VN[c] - idiv(P[c] - P[c - s] + 4, 8);
    c = c + 1;
  }
}
// the largest flow left over in a cell (4096 = a cell a step), for the panel
function resid2() {
  let s = gS, k = 1, n = nAll, c = 0, d = 0, m = 0;
  while (k <= n) {
    c = CF[k];
    d = Math.abs(U[c + 1] - U[c] + V[c + s] - V[c]);
    if (d > m) { m = d; }
    k = k + 1;
  }
  return m;
}

function step2() {
  emitDye();
  adv2U(); adv2V();
  if (advMode == 2) { back2U(); back2V(); } else { copy2UV(); }
  adv2D();
  if (advMode == 2) { back2D(); commit2D(2); } else { commit2D(1); }
  dyeSolid();
  if (buoy != 0) { buoy2(); }
  emitVel();
  fixNext();
  if (visc > 0) { visc2(VISN[visc + 1], VISK[visc + 1]); }
  rhs2();
  sor2(iters);
  grad2();
  fixNow();
}
