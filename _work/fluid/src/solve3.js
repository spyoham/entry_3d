// ============================================================
// solve3.js - one step of the 3D fluid: the same as solve2.js with a third direction
// (eight values round a point instead of four, six neighbours instead of four)
// ============================================================
function M_SPLIT3(gx, gy, gz) {
  if (gx < 0) { gx = 0; }
  if (gx > xm) { gx = xm; }
  if (gy < 0) { gy = 0; }
  if (gy > ym) { gy = ym; }
  if (gz < 0) { gz = 0; }
  if (gz > zm) { gz = zm; }
  i0 = idiv(gx, 4096); fx = gx - i0 * 4096;
  j0 = idiv(gy, 4096); fy = gy - j0 * 4096;
  k0 = idiv(gz, 4096); fz = gz - k0 * 4096;
  b = i0 + j0 * s + k0 * t + 1; b2 = b + s; b3 = b + t; b4 = b3 + s;
}
function M_TRILIN(F, out) {
  a0 = F[b]; a1 = F[b + 1]; a2 = F[b2]; a3 = F[b2 + 1];
  a4 = F[b3]; a5 = F[b3 + 1]; a6 = F[b4]; a7 = F[b4 + 1];
  a0 = a0 + idiv((a1 - a0) * fx + 2048, 4096);
  a2 = a2 + idiv((a3 - a2) * fx + 2048, 4096);
  a4 = a4 + idiv((a5 - a4) * fx + 2048, 4096);
  a6 = a6 + idiv((a7 - a6) * fx + 2048, 4096);
  a0 = a0 + idiv((a2 - a0) * fy + 2048, 4096);
  a4 = a4 + idiv((a6 - a4) * fy + 2048, 4096);
  out = a0 + idiv((a4 - a0) * fz + 2048, 4096);
}
function M_MM8() {
  mn = a0; mx = a0;
  if (a1 < mn) { mn = a1; } else { if (a1 > mx) { mx = a1; } }
  if (a2 < mn) { mn = a2; } else { if (a2 > mx) { mx = a2; } }
  if (a3 < mn) { mn = a3; } else { if (a3 > mx) { mx = a3; } }
  if (a4 < mn) { mn = a4; } else { if (a4 > mx) { mx = a4; } }
  if (a5 < mn) { mn = a5; } else { if (a5 > mx) { mx = a5; } }
  if (a6 < mn) { mn = a6; } else { if (a6 > mx) { mx = a6; } }
  if (a7 < mn) { mn = a7; } else { if (a7 > mx) { mx = a7; } }
}
function M_VEL3U() {
  uu = U[c];
  vv = idiv(V[c] + V[c + s] + V[c - 1] + V[c - 1 + s] + 2, 4);
  ww = idiv(W[c] + W[c + t] + W[c - 1] + W[c - 1 + t] + 2, 4);
}
function M_VEL3V() {
  vv = V[c];
  uu = idiv(U[c] + U[c + 1] + U[c - s] + U[c - s + 1] + 2, 4);
  ww = idiv(W[c] + W[c + t] + W[c - s] + W[c - s + t] + 2, 4);
}
function M_VEL3W() {
  ww = W[c];
  uu = idiv(U[c] + U[c + 1] + U[c - t] + U[c - t + 1] + 2, 4);
  vv = idiv(V[c] + V[c + s] + V[c - t] + V[c - t + s] + 2, 4);
}
// the three loops over the nodes of one kind: k 1..kn, j 1..jn, i 1..(w + iw)
function M_LOOP3_HEAD() {
  s = gS; t = gT; w = gW; h = gH; dd = gD;
  xm = (gS - 1) * 4096 - 1; ym = (gR - 1) * 4096 - 1; zm = gKZ * 4096 - 1;
}

// ---- x speed -------------------------------------------------
// (The backward half of the precise mode puts right what the forward half got wrong. Where
// the forward half changed a speed by no more than ADVEPS - smooth flow far from anything -
// there is next to nothing to put right, and the node is left as the forward half made it:
// most of the tunnel of the test build. Without the test build ADVEPS is -1: every node.)
function adv3U() {
  let s = 0, t = 0, w = 0, h = 0, dd = 0, xm = 0, ym = 0, zm = 0, k = 1, j = 1, c = 0, e = 0, x = 0, y = 0, z = 0;
  M_LOOP3_HEAD();
  while (k <= dd) {
    z = k * 4096; j = 1;
    while (j <= h) {
      c = j * s + k * t + 2; e = c + w; x = 4096; y = j * 4096;
      while (c <= e) {
        M_VEL3U();
        gx = x - uu; gy = y - vv; gz = z - ww;
        M_SPLIT3(gx, gy, gz);
        M_TRILIN(U, r);
        UH[c] = r;
        c = c + 1; x = x + 4096;
      }
      j = j + 1;
    }
    k = k + 1;
  }
}
function back3U() {
  let eps = ADVEPS, s = 0, t = 0, w = 0, h = 0, dd = 0, xm = 0, ym = 0, zm = 0, k = 1, j = 1, c = 0, e = 0, x = 0, y = 0, z = 0;
  M_LOOP3_HEAD();
  while (k <= dd) {
    z = k * 4096; j = 1;
    while (j <= h) {
      c = j * s + k * t + 2; e = c + w; x = 4096; y = j * 4096;
      while (c <= e) {
        r = UH[c];
        if (Math.abs(r - U[c]) > eps) {
        M_VEL3U();
        gx = x - uu; gy = y - vv; gz = z - ww;
        M_SPLIT3(gx, gy, gz);
        a0 = U[b]; a1 = U[b + 1]; a2 = U[b2]; a3 = U[b2 + 1]; a4 = U[b3]; a5 = U[b3 + 1]; a6 = U[b4]; a7 = U[b4 + 1];
        M_MM8();
        gx = x + uu; gy = y + vv; gz = z + ww;
        M_SPLIT3(gx, gy, gz);
        M_TRILIN(UH, r);
        r = UH[c] + idiv(uu - r + 1, 2);
        if (r < mn) { r = mn; }
        if (r > mx) { r = mx; }
        }
        UN[c] = r;
        c = c + 1; x = x + 4096;
      }
      j = j + 1;
    }
    k = k + 1;
  }
}
// ---- y speed -------------------------------------------------
function adv3V() {
  let s = 0, t = 0, w = 0, h = 0, dd = 0, xm = 0, ym = 0, zm = 0, k = 1, j = 1, c = 0, e = 0, x = 0, y = 0, z = 0;
  M_LOOP3_HEAD();
  while (k <= dd) {
    z = k * 4096; j = 1;
    while (j <= h + 1) {
      c = j * s + k * t + 2; e = c + w - 1; x = 4096; y = j * 4096;
      while (c <= e) {
        M_VEL3V();
        gx = x - uu; gy = y - vv; gz = z - ww;
        M_SPLIT3(gx, gy, gz);
        M_TRILIN(V, r);
        VH[c] = r;
        c = c + 1; x = x + 4096;
      }
      j = j + 1;
    }
    k = k + 1;
  }
}
function back3V() {
  let eps = ADVEPS, s = 0, t = 0, w = 0, h = 0, dd = 0, xm = 0, ym = 0, zm = 0, k = 1, j = 1, c = 0, e = 0, x = 0, y = 0, z = 0;
  M_LOOP3_HEAD();
  while (k <= dd) {
    z = k * 4096; j = 1;
    while (j <= h + 1) {
      c = j * s + k * t + 2; e = c + w - 1; x = 4096; y = j * 4096;
      while (c <= e) {
        r = VH[c];
        if (Math.abs(r - V[c]) > eps) {
        M_VEL3V();
        gx = x - uu; gy = y - vv; gz = z - ww;
        M_SPLIT3(gx, gy, gz);
        a0 = V[b]; a1 = V[b + 1]; a2 = V[b2]; a3 = V[b2 + 1]; a4 = V[b3]; a5 = V[b3 + 1]; a6 = V[b4]; a7 = V[b4 + 1];
        M_MM8();
        gx = x + uu; gy = y + vv; gz = z + ww;
        M_SPLIT3(gx, gy, gz);
        M_TRILIN(VH, r);
        r = VH[c] + idiv(vv - r + 1, 2);
        if (r < mn) { r = mn; }
        if (r > mx) { r = mx; }
        }
        VN[c] = r;
        c = c + 1; x = x + 4096;
      }
      j = j + 1;
    }
    k = k + 1;
  }
}
// ---- z speed -------------------------------------------------
function adv3W() {
  let s = 0, t = 0, w = 0, h = 0, dd = 0, xm = 0, ym = 0, zm = 0, k = 1, j = 1, c = 0, e = 0, x = 0, y = 0, z = 0;
  M_LOOP3_HEAD();
  while (k <= dd + 1) {
    z = k * 4096; j = 1;
    while (j <= h) {
      c = j * s + k * t + 2; e = c + w - 1; x = 4096; y = j * 4096;
      while (c <= e) {
        M_VEL3W();
        gx = x - uu; gy = y - vv; gz = z - ww;
        M_SPLIT3(gx, gy, gz);
        M_TRILIN(W, r);
        WH[c] = r;
        c = c + 1; x = x + 4096;
      }
      j = j + 1;
    }
    k = k + 1;
  }
}
function back3W() {
  let eps = ADVEPS, s = 0, t = 0, w = 0, h = 0, dd = 0, xm = 0, ym = 0, zm = 0, k = 1, j = 1, c = 0, e = 0, x = 0, y = 0, z = 0;
  M_LOOP3_HEAD();
  while (k <= dd + 1) {
    z = k * 4096; j = 1;
    while (j <= h) {
      c = j * s + k * t + 2; e = c + w - 1; x = 4096; y = j * 4096;
      while (c <= e) {
        r = WH[c];
        if (Math.abs(r - W[c]) > eps) {
        M_VEL3W();
        gx = x - uu; gy = y - vv; gz = z - ww;
        M_SPLIT3(gx, gy, gz);
        a0 = W[b]; a1 = W[b + 1]; a2 = W[b2]; a3 = W[b2 + 1]; a4 = W[b3]; a5 = W[b3 + 1]; a6 = W[b4]; a7 = W[b4 + 1];
        M_MM8();
        gx = x + uu; gy = y + vv; gz = z + ww;
        M_SPLIT3(gx, gy, gz);
        M_TRILIN(WH, r);
        r = WH[c] + idiv(ww - r + 1, 2);
        if (r < mn) { r = mn; }
        if (r > mx) { r = mx; }
        }
        WN[c] = r;
        c = c + 1; x = x + 4096;
      }
      j = j + 1;
    }
    k = k + 1;
  }
}
function copy3UVW() {
  let s = gS, t = gT, w = gW, h = gH, dd = gD, k = 1, j = 1, c = 0, e = 0;
  while (k <= dd + 1) {
    j = 1;
    while (j <= h + 1) {
      c = j * s + k * t + 2; e = c + w;
      while (c <= e) { UN[c] = UH[c]; VN[c] = VH[c]; WN[c] = WH[c]; c = c + 1; }
      j = j + 1;
    }
    k = k + 1;
  }
}

// ---- smoke ---------------------------------------------------
function M_DSUM8() { ds = DS[b] + DS[b + 1] + DS[b2] + DS[b2 + 1] + DS[b3] + DS[b3 + 1] + DS[b4] + DS[b4 + 1]; }
function adv3D() {
  let s = 0, t = 0, w = 0, h = 0, dd = 0, xm = 0, ym = 0, zm = 0, k = 1, j = 1, c = 0, e = 0, x = 0, y = 0, z = 0, ds = 0;
  M_LOOP3_HEAD();
  while (k <= dd) {
    z = k * 4096; j = 1;
    while (j <= h) {
      c = j * s + k * t + 2; e = c + w - 1; x = 4096; y = j * 4096;
      while (c <= e) {
        gx = x - idiv(U[c] + U[c + 1] + 1, 2); gy = y - idiv(V[c] + V[c + s] + 1, 2); gz = z - idiv(W[c] + W[c + t] + 1, 2);
        M_SPLIT3(gx, gy, gz);
        M_DSUM8();
        // (kept for the backward half, which follows the same path: DV is free until the
        // pressure is worked out)
        DV[c] = ds;
        if (ds == 0) { DRH[c] = 0; DGH[c] = 0; DBH[c] = 0; }
        else {
          M_TRILIN(DR, r); DRH[c] = r;
          M_TRILIN(DG, r); DGH[c] = r;
          M_TRILIN(DB, r); DBH[c] = r;
        }
        c = c + 1; x = x + 4096;
      }
      j = j + 1;
    }
    k = k + 1;
  }
}
function M_BACKD3(F, FH, FN) {
  a0 = F[b]; a1 = F[b + 1]; a2 = F[b2]; a3 = F[b2 + 1]; a4 = F[b3]; a5 = F[b3 + 1]; a6 = F[b4]; a7 = F[b4 + 1];
  M_MM8();
  if (mx == 0) { FN[c] = 0; }
  else {
    a0 = FH[d]; a1 = FH[d + 1]; a2 = FH[d2]; a3 = FH[d2 + 1]; a4 = FH[d3]; a5 = FH[d3 + 1]; a6 = FH[d4]; a7 = FH[d4 + 1];
    a0 = a0 + idiv((a1 - a0) * ex + 2048, 4096);
    a2 = a2 + idiv((a3 - a2) * ex + 2048, 4096);
    a4 = a4 + idiv((a5 - a4) * ex + 2048, 4096);
    a6 = a6 + idiv((a7 - a6) * ex + 2048, 4096);
    a0 = a0 + idiv((a2 - a0) * ey + 2048, 4096);
    a4 = a4 + idiv((a6 - a4) * ey + 2048, 4096);
    r = a0 + idiv((a4 - a0) * ez + 2048, 4096);
    r = FH[c] + idiv(F[c] - r + 1, 2);
    if (r < mn) { r = mn; }
    if (r > mx) { r = mx; }
    FN[c] = r;
  }
}
// the backward half of the precise mode, one colour a call (F: 1 red, 2 green, 3 blue):
// a function of all three would be too long for the engine to make fast. A cell the
// forward half found no smoke coming to (DV) is not followed again: most cells are such.
function M_BACK3D_BODY(F, FH, FN) {
  M_LOOP3_HEAD();
  while (k <= dd) {
    z = k * 4096; j = 1;
    while (j <= h) {
      c = j * s + k * t + 2; e = c + w - 1; x = 4096; y = j * 4096;
      while (c <= e) {
        if (DV[c] == 0) { FN[c] = 0; }
        else {
          uu = idiv(U[c] + U[c + 1] + 1, 2); vv = idiv(V[c] + V[c + s] + 1, 2); ww = idiv(W[c] + W[c + t] + 1, 2);
          gx = x - uu; gy = y - vv; gz = z - ww;
          M_SPLIT3(gx, gy, gz);
          d = b; d2 = b2; d3 = b3; d4 = b4;
          gx = x + uu; gy = y + vv; gz = z + ww;
          M_SPLIT3(gx, gy, gz);
          ex = fx; ey = fy; ez = fz;
          i0 = b; b = d; d = i0; i0 = b2; b2 = d2; d2 = i0; i0 = b3; b3 = d3; d3 = i0; i0 = b4; b4 = d4; d4 = i0;
          M_BACKD3(F, FH, FN);
        }
        c = c + 1; x = x + 4096;
      }
      j = j + 1;
    }
    k = k + 1;
  }
}
function back3DR() {
  let s = 0, t = 0, w = 0, h = 0, dd = 0, xm = 0, ym = 0, zm = 0, k = 1, j = 1, c = 0, e = 0, x = 0, y = 0, z = 0, ds = 0, ex = 0, ey = 0, ez = 0;
  M_BACK3D_BODY(DR, DRH, DRN);
}
function back3DG() {
  let s = 0, t = 0, w = 0, h = 0, dd = 0, xm = 0, ym = 0, zm = 0, k = 1, j = 1, c = 0, e = 0, x = 0, y = 0, z = 0, ds = 0, ex = 0, ey = 0, ez = 0;
  M_BACK3D_BODY(DG, DGH, DGN);
}
function back3DB() {
  let s = 0, t = 0, w = 0, h = 0, dd = 0, xm = 0, ym = 0, zm = 0, k = 1, j = 1, c = 0, e = 0, x = 0, y = 0, z = 0, ds = 0, ex = 0, ey = 0, ez = 0;
  M_BACK3D_BODY(DB, DBH, DBN);
}
// the new smoke becomes the smoke; M is what the picture draws of the cell (its strongest colour)
function M_COMMIT3(SR, SG, SBL) {
  while (c <= e) {
    r = SR[c]; g = SG[c]; b = SBL[c];
    if (r + g + b == 0) { if (DS[c] != 0) { DR[c] = 0; DG[c] = 0; DB[c] = 0; DS[c] = 0; M[c] = 0; } }
    else {
      if (fk > 0) { r = r - idiv(r * fk + 4095, 4096); g = g - idiv(g * fk + 4095, 4096); b = b - idiv(b * fk + 4095, 4096); }
      DR[c] = r; DG[c] = g; DB[c] = b; DS[c] = r + g + b;
      if (g > r) { r = g; }
      if (b > r) { r = b; }
      if (r < 24) { r = 0; }
      M[c] = r;
    }
    c = c + 1;
  }
}
function commit3D(src) {
  let s = gS, t = gT, w = gW, h = gH, dd = gD, k = 1, j = 1, c = 0, e = 0, r = 0, g = 0, b = 0, fk = FADEK[fade + 1];
  while (k <= dd) {
    j = 1;
    while (j <= h) {
      c = j * s + k * t + 2; e = c + w - 1;
      if (src == 1) { M_COMMIT3(DRH, DGH, DBH); } else { M_COMMIT3(DRN, DGN, DBN); }
      j = j + 1;
    }
    k = k + 1;
  }
}

// ---- forces --------------------------------------------------
function buoy3() {
  let s = gS, t = gT, w = gW, h = gH, dd = gD, k = 1, j = 2, c = 0, e = 0, d = 0, bk = Math.round(buoy * gW * 4 / 24);
  while (k <= dd) {
    j = 2;
    while (j <= h) {
      c = j * s + k * t + 2; e = c + w - 1;
      while (c <= e) {
        d = DS[c] + DS[c - s];
        if (d != 0) { VN[c] = VN[c] + idiv(d * bk + 2048, 4096); }
        c = c + 1;
      }
      j = j + 1;
    }
    k = k + 1;
  }
}
function visc3(n, v) {
  let s = gS, t = gT, w = gW, h = gH, dd = gD, k = 1, j = 1, c = 0, e = 0;
  for (const _ of rep(n)) {
    c = 1;
    while (c <= gN) { UH[c] = UN[c]; VH[c] = VN[c]; WH[c] = WN[c]; c = c + 1; }
    k = 1;
    while (k <= dd) {
      j = 1;
      while (j <= h) {
        c = j * s + k * t + 2; e = c + w;
        while (c <= e) {
          UN[c] = UH[c] + idiv((UH[c - 1] + UH[c + 1] + UH[c - s] + UH[c + s] + UH[c - t] + UH[c + t] - UH[c] * 6) * v + 2048, 4096);
          c = c + 1;
        }
        j = j + 1;
      }
      j = 1;
      while (j <= h + 1) {
        c = j * s + k * t + 2; e = c + w - 1;
        while (c <= e) {
          VN[c] = VH[c] + idiv((VH[c - 1] + VH[c + 1] + VH[c - s] + VH[c + s] + VH[c - t] + VH[c + t] - VH[c] * 6) * v + 2048, 4096);
          c = c + 1;
        }
        j = j + 1;
      }
      k = k + 1;
    }
    k = 1;
    while (k <= dd + 1) {
      j = 1;
      while (j <= h) {
        c = j * s + k * t + 2; e = c + w - 1;
        while (c <= e) {
          WN[c] = WH[c] + idiv((WH[c - 1] + WH[c + 1] + WH[c - s] + WH[c + s] + WH[c - t] + WH[c + t] - WH[c] * 6) * v + 2048, 4096);
          c = c + 1;
        }
        j = j + 1;
      }
      k = k + 1;
    }
    fixNext();
  }
}

// ---- pressure ------------------------------------------------
function rhs3() {
  let s = gS, t = gT, k = 1, n = nAll, c = 0;
  while (k <= n) {
    c = CF[k];
    DV[c] = (UN[c + 1] - UN[c] + VN[c + s] - VN[c] + WN[c + t] - WN[c]) * 8;
    k = k + 1;
  }
}
function sor3(n) {
  let s = gS, t = gT, k = 0, q = 0, c = 0, p = 0, wm = wmInt, ni = nInt, na = nAll;
  for (const _ of rep(n)) {
    k = 1;
    while (k <= ni) {
      c = CF[k]; p = P[c];
      P[c] = p + idiv((P[c - 1] + P[c + 1] + P[c - s] + P[c + s] + P[c - t] + P[c + t] - p * 6 - DV[c]) * wm + 2048, 4096);
      k = k + 1;
    }
    q = 1;
    while (k <= na) {
      c = CF[k]; p = P[c];
      P[c] = p + idiv((P[NL[q]] + P[NR[q]] + P[ND[q]] + P[NU[q]] + P[NB[q]] + P[NF[q]] - p * 6 - DV[c]) * NM[q] + 2048, 4096);
      k = k + 1; q = q + 1;
    }
  }
}
function grad3() {
  let s = gS, t = gT, w = gW, h = gH, dd = gD, k = 1, j = 1, c = 0, e = 0, p = 0;
  while (k <= dd) {
    j = 1;
    while (j <= h) {
      c = j * s + k * t + 2; e = c + w - 1;
      while (c <= e) {
        p = P[c];
        U[c] = UN[c] - idiv(p - P[c - 1] + 4, 8);
        V[c] = VN[c] - idiv(p - P[c - s] + 4, 8);
        W[c] = WN[c] - idiv(p - P[c - t] + 4, 8);
        c = c + 1;
      }
      U[c] = UN[c] - idiv(P[c] - P[c - 1] + 4, 8);
      j = j + 1;
    }
    c = j * s + k * t + 2; e = c + w - 1;
    while (c <= e) {
      V[c] = VN[c] - idiv(P[c] - P[c - s] + 4, 8);
      c = c + 1;
    }
    k = k + 1;
  }
  j = 1;
  while (j <= h) {
    c = j * s + k * t + 2; e = c + w - 1;
    while (c <= e) {
      W[c] = WN[c] - idiv(P[c] - P[c - t] + 4, 8);
      c = c + 1;
    }
    j = j + 1;
  }
}
function resid3() {
  let s = gS, t = gT, k = 1, n = nAll, c = 0, d = 0, m = 0;
  while (k <= n) {
    c = CF[k];
    d = Math.abs(U[c + 1] - U[c] + V[c + s] - V[c] + W[c + t] - W[c]);
    if (d > m) { m = d; }
    k = k + 1;
  }
  return m;
}

function step3() {
  emitDye();
  adv3U(); adv3V(); adv3W();
  if (advMode == 2) { back3U(); back3V(); back3W(); } else { copy3UVW(); }
  adv3D();
  if (advMode == 2) { back3DR(); back3DG(); back3DB(); commit3D(2); } else { commit3D(1); }
  dyeSolid();
  if (buoy != 0) { buoy3(); }
  emitVel();
  fixNext();
  if (visc > 0) { visc3(VISN[visc + 1], VISK3[visc + 1]); }
  rhs3();
  sor3(iters);
  grad3();
  fixNow();
}
