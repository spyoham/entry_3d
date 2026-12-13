// ============================================================
// core.js - the grid, its lists, and what is built from the cell types
//
// The fluid lives on a staggered grid (the "matrix"): a cell holds its smoke in its
// middle and its speeds on its faces. Every number is a whole number: 4096 stands for 1
// (one cell a step for a speed, full strength for smoke), because tessvm works whole
// numbers many times faster than fractions.
//
// A cell (i, j, k) of the padded grid (one ring of border cells round the W x H x D inside)
// is item 1 + i + j * gS + k * gT of every list. U[c] is the x speed on the left face of
// cell c, V[c] the y speed on its bottom face, W[c] the z speed on its back face.
// In 2D there is one layer (k = 0) and no z.
// ============================================================
let $TESSVM = 0;
let dim = 2, res2 = 3, res3 = 2;
let gW = 0, gH = 0, gD = 0, gS = 0, gR = 0, gT = 0, gN = 0, gKZ = 0;
let RW2 = [64, 96, 128, 160], RH2 = [40, 60, 80, 100];
let RW3 = [18, 24, 30, 36], RH3 = [12, 16, 20, 24], RD3 = [12, 16, 20, 24];
// speeds: now, the half step of the advection, the next
let U = [], V = [], W = [], UH = [], VH = [], WH = [], UN = [], VN = [], WN = [];
// smoke in three colours, likewise; DS their sum
let DR = [], DG = [], DB = [], DRH = [], DGH = [], DBH = [], DRN = [], DGN = [], DBN = [], DS = [];
// pressure and what it has to cancel; cell type (0 fluid, 1 solid, 2 open), the speed of a
// solid cell, its shade, what the 3D picture draws of a cell, its light
let P = [], DV = [], T = [], SU = [], SV = [], SW = [], SH = [], M = [], LG = [];
// the fluid cells in the order the pressure is relaxed (red, black, then those next to a
// solid with their neighbours listed: a solid neighbour is the cell itself)
let CF = [], NL = [], NR = [], ND = [], NU = [], NB = [], NF = [], NM = [];
let nInt = 0, nAll = 0, wmInt = 0;
// faces held at a solid's speed, and border nodes that copy an inner one
let FUI = [], FUV = [], FVI = [], FVV = [], FWI = [], FWV = [];
let GUD = [], GUS = [], GVD = [], GVS = [], GWD = [], GWS = [];
// solid cells inside, and solid cells that touch fluid with those fluid neighbours
let SC = [], SB = [], SBA = [], SBB = [], SBC = [], SBD = [], SBE = [], SBF = [], SBK = [];
// settings
let wind = 0, buoy = 0, visc = 0, fade = 0, iters = 30, advMode = 2, bnd = 0, lines = 1, view = 1, dens = 3;
// the objects: type (1 round, 2 box, 3 nozzle), place and half sizes in world units
// (the tank is 960 wide), turn, heading, strength, colour, speed while it is dragged
let OT = [], OX = [], OY = [], OZ = [], OA = [], OB = [], OC = [], ORO = [], OQ = [], OP = [], OK = [], OVX = [], OVY = [], OVZ = [];
let sel = 0, dirty = 1;
// The wind-tunnel test build (CAR = 1) has a car made at build time (car.mjs): carOn is
// which one stands in the tunnel (0 none, 1 facing the wind, 2 turned in it). CARG are the
// build's grids (cells along, up, across, for each resolution), CARC the solid cells of
// every car on every grid, each a cell's item * 256 + its shade, and CARO[v] where those of
// variant v = (carOn - 1) * 4 + res3 begin. build.mjs puts the lists in place of the next
// line; without CAR they stay empty.
let carOn = 0;
let CARG = [], CARO = [], CARC = [];
// by setting: how much smoke fades a step (of 4096); passes of stickiness and how much each
// moves a speed toward its neighbours' mean (of 4096; more than a quarter in 2D or a sixth
// in 3D a pass would not hold)
let FADEK = [0, 4, 10, 24, 60, 140];
let VISN = [0, 1, 1, 1, 1, 2, 4], VISK = [0, 41, 123, 328, 819, 819, 819], VISK3 = [0, 41, 123, 328, 614, 614, 614];

function allocAll() {
  let k = 0;
  while (k < NMAX) {
    U.push(0); V.push(0); W.push(0); UH.push(0); VH.push(0); WH.push(0); UN.push(0); VN.push(0); WN.push(0);
    DR.push(0); DG.push(0); DB.push(0); DRH.push(0); DGH.push(0); DBH.push(0); DRN.push(0); DGN.push(0); DBN.push(0); DS.push(0);
    P.push(0); DV.push(0); T.push(0); SU.push(0); SV.push(0); SW.push(0); SH.push(0); M.push(0); LG.push(0);
    k = k + 1;
  }
}

// the sizes of the grid for the dimension and resolution chosen
function setGrid() {
  if (dim == 2) { gW = RW2[res2]; gH = RH2[res2]; gD = 1; }
  else { gW = RW3[res3]; gH = RH3[res3]; gD = RD3[res3]; }
  gS = gW + 2; gR = gH + 2;
  if (dim == 2) { gT = 0; gKZ = 0; gN = gS * gR; }
  else { gT = gS * gR; gKZ = gD + 1; gN = gT * (gD + 2); }
}

// everything still: no smoke, the wind's speed everywhere, no pressure
function clearFluid() {
  let c = 1, wu = idiv(wind * gW * 4096, 480);
  while (c <= gN) {
    U[c] = wu; V[c] = 0; W[c] = 0; UN[c] = wu; VN[c] = 0; WN[c] = 0; UH[c] = 0; VH[c] = 0; WH[c] = 0;
    DR[c] = 0; DG[c] = 0; DB[c] = 0; DS[c] = 0; DRH[c] = 0; DGH[c] = 0; DBH[c] = 0; DRN[c] = 0; DGN[c] = 0; DBN[c] = 0;
    P[c] = 0; DV[c] = 0; M[c] = 0; LG[c] = 256;
    c = c + 1;
  }
}

// ------------------------------------------------------------
// cell types: the border ring first
//   wind: the left wall blows in, the right side is open, the other walls slide along
//   closed: walls all round;  open: no lid (with the sides open as well, any draught through
//   the tank would be as good a flow as none, and one soon sets in and sweeps the smoke away)
// ------------------------------------------------------------
function setTypes() {
  let c = 1, i = 0, j = 0, k = 0, t = 0, su = 0, bd = 0, wu = idiv(wind * gW * 4096, 480);
  k = 0;
  while (k <= gKZ) {
    j = 0;
    while (j < gR) {
      i = 0;
      while (i < gS) {
        t = 0; su = 0; bd = 0;
        if (i == 0 || i == gS - 1 || j == 0 || j == gR - 1) { bd = 1; }
        if (dim == 3) { if (k == 0 || k == gKZ) { bd = 1; } }
        if (bd == 1) {
          if (wind > 0) { if (i == gS - 1) { t = 2; } else { t = 1; su = wu; } }
          else { if (bnd == 1 && j == gR - 1) { t = 2; } else { t = 1; } }
        }
        T[c] = t; SU[c] = su; SV[c] = 0; SW[c] = 0; SH[c] = 0;
        if (M[c] < 0) { M[c] = 0; }
        c = c + 1; i = i + 1;
      }
      j = j + 1;
    }
    k = k + 1;
  }
}

// an obstacle into the cells: a cell is solid when its middle is inside the shape.
// Whole numbers: places in 1/8 world units, ratios in 1/1024.
function voxObj(o) {
  let ty = OT[o], ox = Math.round(OX[o] * 8), oy = Math.round(OY[o] * 8), oz = Math.round(OZ[o] * 8);
  let a = Math.round(OA[o] * 8), b = Math.round(OB[o] * 8), cc = Math.round(OC[o] * 8), rr = 0;
  let cr = Math.round(cosd(ORO[o]) * 1024), sr = Math.round(sind(ORO[o]) * 1024);
  let i0 = 0, i1 = 0, j0 = 0, j1 = 0, k0 = 0, k1 = 0, i = 0, j = 0, k = 0, c = 0;
  let dx = 0, dy = 0, dz = 0, lx = 0, ly = 0, lz = 0, qx = 0, qy = 0, qz = 0, ins = 0, nx = 0, ny = 0, nz = 0, len = 0, lam = 0, hi = 0;
  let vx = OVX[o], vy = OVY[o], vz = OVZ[o], cw = 7680 / gW;
  if (a < 8) { a = 8; }
  if (b < 8) { b = 8; }
  if (cc < 8) { cc = 8; }
  rr = a + b;
  if (dim == 3) { rr = rr + cc; }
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
  if (sel == o) { hi = 16; }
  k = k0;
  while (k <= k1) {
    dz = 0;
    if (dim == 3) { dz = idiv((2 * k - 1) * 3840, gW) - oz; }
    j = j0;
    while (j <= j1) {
      dy = idiv((2 * j - 1) * 3840, gW) - oy;
      i = i0;
      c = 1 + i + j * gS + k * gT;
      while (i <= i1) {
        dx = idiv((2 * i - 1) * 3840, gW) - ox;
        lx = idiv(dx * cr + dy * sr, 1024); ly = idiv(dy * cr - dx * sr, 1024); lz = dz;
        qx = idiv(lx * 1024, a); qy = idiv(ly * 1024, b); qz = idiv(lz * 1024, cc);
        ins = 0;
        if (ty == 1) { if (qx * qx + qy * qy + qz * qz <= 1048576) { ins = 1; } }
        else { if (Math.abs(qx) <= 1024 && Math.abs(qy) <= 1024 && Math.abs(qz) <= 1024) { ins = 1; } }
        if (ins == 1) {
          T[c] = 1; SU[c] = vx; SV[c] = vy; SW[c] = vz;
          if (dim == 3) {
            // the shade of a solid cell: how its outside faces the light
            if (ty == 1) { nx = idiv(qx * 1024, a); ny = idiv(qy * 1024, b); nz = idiv(qz * 1024, cc); }
            else {
              nx = 0; ny = 0; nz = 0;
              if (Math.abs(qx) >= Math.abs(qy) && Math.abs(qx) >= Math.abs(qz)) { nx = 1024; if (qx < 0) { nx = -1024; } }
              else { if (Math.abs(qy) >= Math.abs(qz)) { ny = 1024; if (qy < 0) { ny = -1024; } } else { nz = 1024; if (qz < 0) { nz = -1024; } } }
            }
            lx = idiv(nx * cr - ny * sr, 1024); ly = idiv(nx * sr + ny * cr, 1024);
            len = Math.sqrt(lx * lx + ly * ly + nz * nz);
            lam = 0;
            if (len > 0) { lam = (lx * LIX + ly * LIY + nz * LIZ) / len; }
            if (lam < 0) { lam = 0; }
            SH[c] = 1 + Math.round(lam * 15) + hi;
          }
        }
        c = c + 1; i = i + 1;
      }
      j = j + 1;
    }
    k = k + 1;
  }
}

// the car of the test build into the cells
function voxCar() {
  let v = (carOn - 1) * 4 + res3, k = CARO[v], n = CARO[v + 1], e = 0, c = 0;
  while (k < n) {
    e = CARC[k]; c = idiv(e, 256);
    T[c] = 1; SH[c] = e - c * 256;
    k = k + 1;
  }
}

// ------------------------------------------------------------
// faces and border nodes
// A face with a solid cell on either side keeps that solid's speed. A node of the border
// ring that is not such a face and that the advection does not reach copies the nearest
// node it does reach.
// ------------------------------------------------------------
function buildFaces() {
  let c = 1, i = 0, j = 0, k = 0, t = 0, fx = 0, val = 0, ii = 0, jj = 0, kk = 0;
  FUI = []; FUV = []; FVI = []; FVV = []; FWI = []; FWV = [];
  GUD = []; GUS = []; GVD = []; GVS = []; GWD = []; GWS = [];
  k = 0;
  while (k <= gKZ) {
    j = 0;
    while (j < gR) {
      i = 0;
      while (i < gS) {
        t = T[c];
        // x speed: the face between c - 1 and c
        fx = 0;
        if (t == 1) { fx = 1; val = SU[c]; }
        else { if (i > 0) { if (T[c - 1] == 1) { fx = 1; val = SU[c - 1]; } } }
        if (fx == 1) { FUI.push(c); FUV.push(val); }
        else {
          ii = i; jj = j; kk = k;
          if (ii < 1) { ii = 1; }
          if (jj < 1) { jj = 1; }
          if (jj > gH) { jj = gH; }
          if (dim == 3) { if (kk < 1) { kk = 1; } if (kk > gD) { kk = gD; } }
          if (ii != i || jj != j || kk != k) { GUD.push(c); GUS.push(1 + ii + jj * gS + kk * gT); }
        }
        // y speed: the face between c - gS and c
        fx = 0;
        if (t == 1) { fx = 1; val = SV[c]; }
        else { if (j > 0) { if (T[c - gS] == 1) { fx = 1; val = SV[c - gS]; } } }
        if (fx == 1) { FVI.push(c); FVV.push(val); }
        else {
          ii = i; jj = j; kk = k;
          if (ii < 1) { ii = 1; }
          if (ii > gW) { ii = gW; }
          if (jj < 1) { jj = 1; }
          if (dim == 3) { if (kk < 1) { kk = 1; } if (kk > gD) { kk = gD; } }
          if (ii != i || jj != j || kk != k) { GVD.push(c); GVS.push(1 + ii + jj * gS + kk * gT); }
        }
        // z speed: the face between c - gT and c
        if (dim == 3) {
          fx = 0;
          if (t == 1) { fx = 1; val = SW[c]; }
          else { if (k > 0) { if (T[c - gT] == 1) { fx = 1; val = SW[c - gT]; } } }
          if (fx == 1) { FWI.push(c); FWV.push(val); }
          else {
            ii = i; jj = j; kk = k;
            if (ii < 1) { ii = 1; }
            if (ii > gW) { ii = gW; }
            if (jj < 1) { jj = 1; }
            if (jj > gH) { jj = gH; }
            if (kk < 1) { kk = 1; }
            if (ii != i || jj != j || kk != k) { GWD.push(c); GWS.push(1 + ii + jj * gS + kk * gT); }
          }
        }
        c = c + 1; i = i + 1;
      }
      j = j + 1;
    }
    k = k + 1;
  }
}

// ------------------------------------------------------------
// the fluid cells in relaxing order, and the solid cells
// ------------------------------------------------------------
function buildCells() {
  let c = 0, i = 0, j = 0, k = 0, k0 = 0, k1 = 0, t = 0, ns = 0, nn = 4, cls = 0, pass = 0, a = 0, cnt = 0, om = OMEGA2;
  CF = []; NL = []; NR = []; ND = []; NU = []; NB = []; NF = []; NM = [];
  SC = []; SB = []; SBA = []; SBB = []; SBC = []; SBD = []; SBE = []; SBF = []; SBK = [];
  if (dim == 3) { k0 = 1; k1 = gD; nn = 6; om = OMEGA3; }
  // (with very few rounds a step, a gentler push: it must not overshoot what it cannot settle)
  if (iters <= 6 && om > 1.5) { om = 1.5; }
  wmInt = Math.round(om * 4096 / nn);
  // the class of every inside cell, kept in DV for the three passes below
  k = k0;
  while (k <= k1) {
    j = 1;
    while (j <= gH) {
      c = 2 + j * gS + k * gT; i = 1;
      while (i <= gW) {
        t = T[c]; cls = 0;
        if (t == 0) {
          ns = 0;
          if (T[c - 1] == 1) { ns = ns + 1; }
          if (T[c + 1] == 1) { ns = ns + 1; }
          if (T[c - gS] == 1) { ns = ns + 1; }
          if (T[c + gS] == 1) { ns = ns + 1; }
          if (dim == 3) {
            if (T[c - gT] == 1) { ns = ns + 1; }
            if (T[c + gT] == 1) { ns = ns + 1; }
          }
          if (ns == 0) { cls = 1 + mod(i + j + k, 2); } else { if (ns < nn) { cls = 3; } }
        } else {
          P[c] = 0;
          if (t == 1) { SC.push(c); }
        }
        DV[c] = cls;
        c = c + 1; i = i + 1;
      }
      j = j + 1;
    }
    k = k + 1;
  }
  pass = 1;
  while (pass <= 3) {
    k = k0;
    while (k <= k1) {
      j = 1;
      while (j <= gH) {
        c = 2 + j * gS + k * gT; i = 1;
        while (i <= gW) {
          if (DV[c] == pass) {
            CF.push(c);
            if (pass == 3) {
              ns = 0;
              a = c - 1; if (T[a] == 1) { a = c; ns = ns + 1; } NL.push(a);
              a = c + 1; if (T[a] == 1) { a = c; ns = ns + 1; } NR.push(a);
              a = c - gS; if (T[a] == 1) { a = c; ns = ns + 1; } ND.push(a);
              a = c + gS; if (T[a] == 1) { a = c; ns = ns + 1; } NU.push(a);
              if (dim == 3) {
                a = c - gT; if (T[a] == 1) { a = c; ns = ns + 1; } NB.push(a);
                a = c + gT; if (T[a] == 1) { a = c; ns = ns + 1; } NF.push(a);
              }
              NM.push(Math.round(om * 4096 / (nn - ns)));
            }
          }
          c = c + 1; i = i + 1;
        }
        j = j + 1;
      }
      k = k + 1;
    }
    if (pass == 2) { nInt = CF.length; }
    pass = pass + 1;
  }
  nAll = CF.length;
  // solid cells with fluid beside them: they are given their fluid neighbours' smoke, so
  // that the smoke next to a wall is not thinned by the nothing inside it
  c = 1; k = 0;
  while (k <= gKZ) {
    j = 0;
    while (j < gR) {
      i = 0;
      while (i < gS) {
        if (T[c] == 1) {
          cnt = 0; a = 1; ns = 1; t = 1; cls = 1; pass = 1; nn = 1;
          if (i > 0) { if (T[c - 1] == 0) { a = c - 1; cnt = cnt + 1; } }
          if (i < gS - 1) { if (T[c + 1] == 0) { ns = c + 1; cnt = cnt + 1; } }
          if (j > 0) { if (T[c - gS] == 0) { t = c - gS; cnt = cnt + 1; } }
          if (j < gR - 1) { if (T[c + gS] == 0) { cls = c + gS; cnt = cnt + 1; } }
          if (dim == 3) {
            if (k > 0) { if (T[c - gT] == 0) { pass = c - gT; cnt = cnt + 1; } }
            if (k < gKZ) { if (T[c + gT] == 0) { nn = c + gT; cnt = cnt + 1; } }
          }
          if (cnt > 0) { SB.push(c); SBA.push(a); SBB.push(ns); SBC.push(t); SBD.push(cls); SBE.push(pass); SBF.push(nn); SBK.push(cnt); }
        }
        c = c + 1; i = i + 1;
      }
      j = j + 1;
    }
    k = k + 1;
  }
}

// held faces and copied nodes, on the next speeds and on the speeds themselves
function fixNext() {
  let k = 1, n = FUI.length;
  while (k <= n) { UN[FUI[k]] = FUV[k]; k = k + 1; }
  k = 1; n = FVI.length;
  while (k <= n) { VN[FVI[k]] = FVV[k]; k = k + 1; }
  k = 1; n = GUD.length;
  while (k <= n) { UN[GUD[k]] = UN[GUS[k]]; k = k + 1; }
  k = 1; n = GVD.length;
  while (k <= n) { VN[GVD[k]] = VN[GVS[k]]; k = k + 1; }
  if (dim == 3) {
    k = 1; n = FWI.length;
    while (k <= n) { WN[FWI[k]] = FWV[k]; k = k + 1; }
    k = 1; n = GWD.length;
    while (k <= n) { WN[GWD[k]] = WN[GWS[k]]; k = k + 1; }
  }
}
function fixNow() {
  let k = 1, n = FUI.length;
  while (k <= n) { U[FUI[k]] = FUV[k]; k = k + 1; }
  k = 1; n = FVI.length;
  while (k <= n) { V[FVI[k]] = FVV[k]; k = k + 1; }
  k = 1; n = GUD.length;
  while (k <= n) { U[GUD[k]] = U[GUS[k]]; k = k + 1; }
  k = 1; n = GVD.length;
  while (k <= n) { V[GVD[k]] = V[GVS[k]]; k = k + 1; }
  if (dim == 3) {
    k = 1; n = FWI.length;
    while (k <= n) { W[FWI[k]] = FWV[k]; k = k + 1; }
    k = 1; n = GWD.length;
    while (k <= n) { W[GWD[k]] = W[GWS[k]]; k = k + 1; }
  }
}

// smoke of the solid cells: none inside, the neighbours' at the fluid's edge
function dyeSolid() {
  let k = 1, n = SC.length, c = 0, r = 0, g = 0, b = 0, kk = 0, a0 = 0, a1 = 0, a2 = 0, a3 = 0, a4 = 0, a5 = 0;
  while (k <= n) {
    c = SC[k];
    DR[c] = 0; DG[c] = 0; DB[c] = 0; DS[c] = 0; M[c] = 0 - SH[c];
    k = k + 1;
  }
  k = 1; n = SB.length;
  if (dim == 2) {
    while (k <= n) {
      c = SB[k]; a0 = SBA[k]; a1 = SBB[k]; a2 = SBC[k]; a3 = SBD[k]; kk = SBK[k];
      r = idiv(DR[a0] + DR[a1] + DR[a2] + DR[a3], kk);
      g = idiv(DG[a0] + DG[a1] + DG[a2] + DG[a3], kk);
      b = idiv(DB[a0] + DB[a1] + DB[a2] + DB[a3], kk);
      DR[c] = r; DG[c] = g; DB[c] = b; DS[c] = r + g + b;
      k = k + 1;
    }
  } else {
    while (k <= n) {
      c = SB[k]; a0 = SBA[k]; a1 = SBB[k]; a2 = SBC[k]; a3 = SBD[k]; a4 = SBE[k]; a5 = SBF[k]; kk = SBK[k];
      r = idiv(DR[a0] + DR[a1] + DR[a2] + DR[a3] + DR[a4] + DR[a5], kk);
      g = idiv(DG[a0] + DG[a1] + DG[a2] + DG[a3] + DG[a4] + DG[a5], kk);
      b = idiv(DB[a0] + DB[a1] + DB[a2] + DB[a3] + DB[a4] + DB[a5], kk);
      DR[c] = r; DG[c] = g; DB[c] = b; DS[c] = r + g + b;
      k = k + 1;
    }
  }
}

// the cells and lists again, after the objects, the walls or the grid changed
function rebuild() {
  let o = 1;
  setTypes();
  if (dim == 3 && carOn > 0) { voxCar(); }
  while (o <= OT.length) {
    if (OT[o] < 3) { voxObj(o); }
    o = o + 1;
  }
  buildFaces();
  buildCells();
  fixNext();
  fixNow();
  dyeSolid();
  dirty = 0;
}
