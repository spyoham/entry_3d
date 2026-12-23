// ============================================================
// What does a ray meet?
//
// The ray walks through the grid's cells in the order it crosses them (seen from above). A cell
// whose things all end below the ray is passed without a look. In the others every primitive and
// every mesh instance of the cell is tried, and as soon as the nearest meeting found lies inside
// the cell just left, nothing farther on can be nearer.
//
//   cast(o, d, tmax, 0) the nearest meeting before tmax: its distance (tmax when there is none),
//                       and in hitP what was met: a primitive (> 0), an instance (< 0, hitK its
//                       triangle) or nothing (0). For a cylinder hitK is 1 on its lid.
//   occl(o, d, tmax)    1 when anything at all is in the way before tmax
//
// d has length 1. The ground (y = 0) is not looked for here: the caller knows where the ray
// reaches it and gives that as tmax.
// ============================================================
let hitP = 0, hitK = 0;
// every walk has a number; MB and MBI: the walk that last tried a primitive or an instance (a thing
// that lies in several cells is tried once)
let rayN = 0;
let MB = [], MBI = [];
// 1 while a picture for the graphics card is made ($GPU_picture in render.js): its pixels know nothing of one
// another, so there is no such mark, and what lies in several cells is tried in each
let picG = 0;

// 1 / d for each axis (a d of nothing counts as a very small one, of the same sign)
function M_INVDIR() {
  idx = 1000000;
  if (dx > 0.000001 || dx < -0.000001) idx = 1 / dx;
  else if (dx < 0) idx = -1000000;
  idy = 1000000;
  if (dy > 0.000001 || dy < -0.000001) idy = 1 / dy;
  else if (dy < 0) idy = -1000000;
  idz = 1000000;
  if (dz > 0.000001 || dz < -0.000001) idz = 1 / dz;
  else if (dz < 0) idz = -1000000;
}

// one primitive against the ray; ANY: 1 stops the search at the first meeting
function M_PRIM(p, ANY) {
  ty = PT[p]; tn = -1; kk = 0;
  if (ty == 1 || (ty >= 4 && ty < 8)) {
    ta = (PA[p] - ox) * idx; tb = (PB[p] - ox) * idx;
    if (ta > tb) { tt = ta; ta = tb; tb = tt; }
    tc = (PC[p] - oy) * idy; td = (PD[p] - oy) * idy;
    if (tc > td) { tt = tc; tc = td; td = tt; }
    if (tc > ta) ta = tc;
    if (td < tb) tb = td;
    tc = (PE[p] - oz) * idz; td = (PF[p] - oz) * idz;
    if (tc > td) { tt = tc; tc = td; td = tt; }
    if (tc > ta) ta = tc;
    if (td < tb) tb = td;
    if (ta <= tb) {
      if (ty > 1) {
        // a slope: of the box what lies under the slanting top; how high over the top the ray is: aa + bb * t
        if (ty <= 5) { ds = (PD[p] - PSD[p]) / (PB[p] - PA[p]); if (ty == 4) { aa = ox - PA[p]; bb = dx; } else { aa = PB[p] - ox; bb = 0 - dx; } }
        else { ds = (PD[p] - PSD[p]) / (PF[p] - PE[p]); if (ty == 6) { aa = oz - PE[p]; bb = dz; } else { aa = PF[p] - oz; bb = 0 - dz; } }
        aa = oy - PSD[p] - ds * aa; bb = dy - ds * bb;
        if (bb > 0.0000001) { tt = (0 - aa) / bb; if (tt < tb) tb = tt; }
        else if (bb < -0.0000001) { tt = (0 - aa) / bb; if (tt > ta) ta = tt; }
        else if (aa > 0) tb = ta - 1;
      }
      // (from inside a box its far wall is what is seen)
      if (ta <= tb) { tn = ta; if (ta < EPS) tn = tb; }
    }
  } else if (ty == 2) {
    lx = PA[p] - ox; ly = PB[p] - oy; lz = PC[p] - oz;
    bb = lx * dx + ly * dy + lz * dz;
    ds = bb * bb - (lx * lx + ly * ly + lz * lz - PE[p]);
    if (ds > 0) {
      ds = Math.sqrt(ds);
      tn = bb - ds;
      if (tn < EPS) tn = bb + ds;
    }
  } else if (ty == 8) {
    // a cell of land: its two triangles (how high over each one's plane the ray is: aa + bb * t)
    lx = (ox - PA[p]) / CS; lz = (oz - PB[p]) / CS; xx = dx / CS; zz = dz / CS;
    tc = PD[p] - PC[p]; td = PF[p] - PD[p];
    aa = oy - PC[p] - tc * lx - td * lz; bb = dy - tc * xx - td * zz;
    if (bb > 0.0000001 || bb < -0.0000001) {
      ta = (0 - aa) / bb; tc = lx + xx * ta; td = lz + zz * ta;
      if (ta > EPS && td >= -0.0001 && tc >= td && tc <= 1.0001) tn = ta;
    }
    tc = PF[p] - PE[p]; td = PE[p] - PC[p];
    aa = oy - PC[p] - tc * lx - td * lz; bb = dy - tc * xx - td * zz;
    if (bb > 0.0000001 || bb < -0.0000001) {
      ta = (0 - aa) / bb; tc = lx + xx * ta; td = lz + zz * ta;
      if (ta > EPS && tc >= -0.0001 && td >= tc && td <= 1.0001) { if (tn < 0 || ta < tn) tn = ta; }
    }
  } else if (ANY == 0 || thinSh == 1 || PC[p] > 0.31) {
    lx = ox - PA[p]; lz = oz - PB[p];
    aa = dx * dx + dz * dz; bb = lx * dx + lz * dz;
    if (aa > 0.000001) {
      ds = bb * bb - aa * (lx * lx + lz * lz - PF[p]);
      if (ds > 0) {
        ta = (0 - bb - Math.sqrt(ds)) / aa;
        yy = oy + dy * ta;
        if (ta > EPS && yy >= PD[p] && yy <= PE[p]) tn = ta;
      }
    }
    // the lid
    ta = (PE[p] - oy) * idy;
    if (ta > EPS && (tn < 0 || ta < tn)) {
      xx = lx + dx * ta; zz = lz + dz * ta;
      if (xx * xx + zz * zz <= PF[p]) { tn = ta; kk = 1; }
    }
  }
  if (tn > EPS && tn < best) { best = tn; hp = p; hk = kk; if (ANY == 1) { run = 0; k = ke; } }
}

// one instance against the ray: the ray in the mesh's own space, then down the mesh's tree
function M_INST(i, ANY) {
  inv = IIS[i];
  lx = (ox - IX[i]) * inv; ly = (oy - IY[i]) * inv; lz = (oz - IZ[i]) * inv;
  if (ITL[i] == 0) {
    ic = ICS[i]; isn = ISN[i];
    rox = ic * lx + isn * lz; roy = ly; roz = ic * lz - isn * lx;
    rdx = ic * dx + isn * dz; rdy = dy; rdz = ic * dz - isn * dx;
    iry = idy;
  } else {
    // (turned about any axis)
    rox = lx * IFX[i] + ly * IFY[i] + lz * IFZ[i]; roy = lx * IUX[i] + ly * IUY[i] + lz * IUZ[i]; roz = lx * IRX[i] + ly * IRY[i] + lz * IRZ[i];
    rdx = dx * IFX[i] + dy * IFY[i] + dz * IFZ[i]; rdy = dx * IUX[i] + dy * IUY[i] + dz * IUZ[i]; rdz = dx * IRX[i] + dy * IRY[i] + dz * IRZ[i];
    ax = rdy; if (Math.abs(ax) < 0.000001) ax = 0.000001;
    iry = 1 / ax;
  }
  ax = rdx; if (Math.abs(ax) < 0.000001) ax = 0.000001;
  irx = 1 / ax;
  ax = rdz; if (Math.abs(ax) < 0.000001) ax = 0.000001;
  irz = 1 / ax;
  bl = best * inv;
  n = MRT[IMS[i]];
  while (n != 0) {
    ta = (NX0[n] - rox) * irx; tb = (NX1[n] - rox) * irx;
    if (ta > tb) { tt = ta; ta = tb; tb = tt; }
    tc = (NY0[n] - roy) * iry; td = (NY1[n] - roy) * iry;
    if (tc > td) { tt = tc; tc = td; td = tt; }
    if (tc > ta) ta = tc;
    if (td < tb) tb = td;
    tc = (NZ0[n] - roz) * irz; td = (NZ1[n] - roz) * irz;
    if (tc > td) { tt = tc; tc = td; td = tt; }
    if (tc > ta) ta = tc;
    if (td < tb) tb = td;
    if (ta <= tb && tb > 0 && ta < bl) {
      cn = NCN[n];
      if (cn > 0) {
        f = NFI[n]; fe = f + cn;
        while (f < fe) {
          e1x = TUX[f]; e1y = TUY[f]; e1z = TUZ[f]; e2x = TVX[f]; e2y = TVY[f]; e2z = TVZ[f];
          pvx = rdy * e2z - rdz * e2y; pvy = rdz * e2x - rdx * e2z; pvz = rdx * e2y - rdy * e2x;
          det = e1x * pvx + e1y * pvy + e1z * pvz;
          if (det > 0.000001 || det < -0.000001) {
            det = 1 / det;
            tvx = rox - TAX[f]; tvy = roy - TAY[f]; tvz = roz - TAZ[f];
            uu = (tvx * pvx + tvy * pvy + tvz * pvz) * det;
            if (uu >= 0 && uu <= 1) {
              qvx = tvy * e1z - tvz * e1y; qvy = tvz * e1x - tvx * e1z; qvz = tvx * e1y - tvy * e1x;
              vv = (rdx * qvx + rdy * qvy + rdz * qvz) * det;
              if (vv >= 0 && uu + vv <= 1) {
                tt = (e2x * qvx + e2y * qvy + e2z * qvz) * det;
                if (tt > EPS && tt < bl) {
                  bl = tt; best = tt * ISC[i]; hp = 0 - i; hk = f;
                  if (ANY == 1) { run = 0; k = 0; n = 0; f = fe; }
                }
              }
            }
          }
          f++;
        }
        if (n != 0) n = NSK[n];
      } else n = n + 1;
    } else n = NSK[n];
  }
}

// in: ox oy oz dx dy dz tmax    out: best hp hk
// Two grids, one in the other: the large cells (MS x MS small ones) are walked first, and a
// large cell whose things all end below the ray is passed in one step.
function M_WALK(ANY) {
  best = tmax; hp = 0; hk = 0;
  M_INVDIR();
  // the stretch of the ray that is over the town and not above its highest roof
  t0 = 0; t1 = tmax;
  ta = (0 - ox) * idx; tb = (WORLD - ox) * idx;
  if (ta > tb) { tt = ta; ta = tb; tb = tt; }
  if (ta > t0) t0 = ta;
  if (tb < t1) t1 = tb;
  ta = (0 - oz) * idz; tb = (WORLD - oz) * idz;
  if (ta > tb) { tt = ta; ta = tb; tb = tt; }
  if (ta > t0) t0 = ta;
  if (tb < t1) t1 = tb;
  ta = (0 - 1 - oy) * idy; tb = (hmax - oy) * idy;
  if (ta > tb) { tt = ta; ta = tb; tb = tt; }
  if (ta > t0) t0 = ta;
  if (tb < t1) t1 = tb;
  if (t0 < t1) {
    if (picG == 0) { rayN++; ray = rayN; }
    mx = Math.floor((ox + dx * t0) / MSZ); mz = Math.floor((oz + dz * t0) / MSZ);
    if (mx < 0) mx = 0;
    if (mx > GWM - 1) mx = GWM - 1;
    if (mz < 0) mz = 0;
    if (mz > GWM - 1) mz = GWM - 1;
    if (idx > 0) { sx = 1; ex = 1; tMx = ((mx + 1) * MSZ - ox) * idx; tDx = MSZ * idx; tdx = CS * idx; }
    else { sx = -1; ex = 0; tMx = (mx * MSZ - ox) * idx; tDx = 0 - MSZ * idx; tdx = 0 - CS * idx; }
    if (idz > 0) { sz = 1; ez = 1; tMz = ((mz + 1) * MSZ - oz) * idz; tDz = MSZ * idz; tdz = CS * idz; }
    else { sz = -1; ez = 0; tMz = (mz * MSZ - oz) * idz; tDz = 0 - MSZ * idz; tdz = 0 - CS * idz; }
    tE = t0; run = 1;
    while (run == 1) {
      tX = tMx;
      if (tMz < tX) tX = tMz;
      if (t1 < tX) tX = t1;
      ya = oy + dy * tE; yb = oy + dy * tX;
      if (yb < ya) ya = yb;
      if (ya <= GM[mz * GWM + mx + 1]) {
        // the small cells of this large one, from where the ray comes into it
        cx = Math.floor((ox + dx * tE) / CS); cz = Math.floor((oz + dz * tE) / CS);
        k = mx * MS;
        if (cx < k) cx = k;
        if (cx > k + MS - 1) cx = k + MS - 1;
        k = mz * MS;
        if (cz < k) cz = k;
        if (cz > k + MS - 1) cz = k + MS - 1;
        tmx = ((cx + ex) * CS - ox) * idx; tmz = ((cz + ez) * CS - oz) * idz;
        te = tE; inner = 1;
        while (inner == 1) {
          tx = tmx;
          if (tmz < tx) tx = tmz;
          c = cz * GW + cx + 1;
          ya = oy + dy * te; yb = oy + dy * tx;
          if (yb < ya) ya = yb;
          if (ya <= GH[c]) {
            k = GS[c]; ke = k + GN[c];
            while (k < ke) {
              p = GI[k];
              if (MB[p] != ray || picG == 1) {
                if (picG == 0) MB[p] = ray;
                M_PRIM(p, ANY);
              }
              k++;
            }
            if (run == 1) {
              k = DH[c];
              while (k != 0) {
                i = DP[k];
                if (MBI[i] != ray || picG == 1) {
                  if (picG == 0) MBI[i] = ray;
                  // (a beacon is light: it throws no shadow)
                  if (ANY == 0 || IMS[i] != MESH_BEACON) { M_INST(i, ANY); }
                }
                if (k != 0) k = DN[k];
              }
            }
          }
          if (run == 0) inner = 0;
          else if (best <= tx) { run = 0; inner = 0; }
          else if (tx >= tX) inner = 0;
          else if (tmx < tmz) { cx += sx; te = tmx; tmx += tdx; }
          else { cz += sz; te = tmz; tmz += tdz; }
        }
      }
      if (run == 1) {
        if (tX >= t1) run = 0;
        else if (tMx < tMz) {
          mx += sx; tE = tMx; tMx += tDx;
          if (mx < 0 || mx >= GWM) run = 0;
        } else {
          mz += sz; tE = tMz; tMz += tDz;
          if (mz < 0 || mz >= GWM) run = 0;
        }
      }
    }
  }
}

// the same without the grid: every primitive and every instance (to check the walk against)
function M_BRUTE(ANY) {
  best = tmax; hp = 0; hk = 0;
  M_INVDIR();
  run = 1; k = 1; ke = np + 1;
  while (k < ke) {
    p = k;
    M_PRIM(p, ANY);
    k++;
  }
  if (run == 1) {
    // (what the camera marked as "not in between" is passed by, as the walk passes it by)
    rayN++;
    k = 1;
    while (k != 0) {
      i = k;
      if (IMS[i] > 0 && MBI[i] != rayN && (ANY == 0 || IMS[i] != MESH_BEACON)) { M_INST(i, ANY); }
      if (k != 0) { k++; if (k > ni) k = 0; }
    }
  }
}

// (M_FIND is M_WALK, or M_BRUTE in a build made to check the walk: see build.mjs)
// (a parameter times 1: the accelerator then knows it for a number, and the rest of the function with it)
// (any 1: the first thing in the way will do - and what the last trace has found stays noted. The walk is
// long: it stands in the work once, for both)
function cast(aox, aoy, aoz, adx, ady, adz, atmax, aany) {
  let ox = aox * 1, oy = aoy * 1, oz = aoz * 1, dx = adx * 1, dy = ady * 1, dz = adz * 1, tmax = atmax * 1, any = aany * 1;
  M_FIND(any);
  if (any == 0) { hitP = hp; hitK = hk; }
  return best;
}
function occl(aox, aoy, aoz, adx, ady, adz, atmax) {
  let any = 0;
  if (cast(aox, aoy, aoz, adx, ady, adz, atmax, 1) < atmax * 1) any = 1;
  return any;
}
