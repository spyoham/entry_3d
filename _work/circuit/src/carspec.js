// ============================================================
// The cars as things in the picture: five objects each (the body, then the wheels front left, front right, rear left, rear right).
// ============================================================
// of every car: which kind (1 P1, 2 930, 3 M3, 4 R32, 5 C8), where the middle of its axles is on the ground, its left, up, forward (9 numbers)
let NC = 0, CKN = [], CPX = [], CPY = [], CPZ = [], CRO = [], CSL = [];
// of every wheel (four a car): how far it is up or down, how it is turned (degrees to the left), how far it has rolled (degrees)
let WUP = [], WST = [], WRO = [];
// brake lights
let CBL = [];
function carNew(ak, ar, ag, ab) {
  let i = 0;
  NC++; CKN.push(ak * 1); CPX.push(0); CPY.push(0); CPZ.push(0); CBL.push(0);
  while (i < 9) { CRO.push(0); i++; }
  i = 0;
  while (i < 4) { WUP.push(0); WST.push(0); WRO.push(0); i++; }
  i = 0;
  while (i < 5) { OBL.push(ak * 1); OBR.push(ar * 1); OBG.push(ag * 1); OBU.push(ab * 1); OBK.push(0); i++; }
  i = 0;
  while (i < 80) { OBJ.push(0); OBJ0.push(0); i++; }
  // (all have the engine and the weight of the player's: a race of equals)
  phNew(ak, vK); if (dmM > 3) dmM = 1;
  NOB = NC * 5;
}
function carsClear() { NC = 0; CSL = []; NOB = 0; CKN = []; CPX = []; CPY = []; CPZ = []; CBL = []; CRO = []; WUP = []; WST = []; WRO = []; OBL = []; OBR = []; OBG = []; OBU = []; OBK = []; OBJ = []; OBJ0 = []; }
// the cars' places -> OBJ (what was there -> OBJ0)
// (CSL: which of the six places on the card is its shape: the one with its kind; cars of the same kind that is there twice take one each)
function slOf() {
  let c = 1, s = 0, k = 0, u = 0, i = 0;
  CSL = [];
  while (c <= NC) { s = 1; k = 0; while (s <= 6) { if (SLK[s] == CKN[c]) { u = 0; i = 1; while (i < c) { if (CSL[i] == s) u = 1; i++; } if (k == 0 || u == 0) { if (k == 0 || u == 0) k = s; if (u == 0) s = 7; } } s++; } CSL.push(k); c++; }
}
function carsPlace() {
  let i = 1, n = NC * 80, c = 1, o = 0, b = 0, w = 0, k = 0, r1 = 1, r2 = 1, r3 = 1, lx = 0, ly = 0, lz = 0, ux = 0, uy = 0, uz = 0, fx = 0, fy = 0, fz = 0, x = 0, y = 0, z = 0, s = 0, d = 0, gx = 0, gy = 0, gz = 0, m = 1, q = 0, a = 0, e = 0;
  if (CSL.length != NC) slOf();
  while (i <= n) { OBJ0[i] = OBJ[i]; i++; }
  while (c <= NC) {
    o = c * 80 - 80; b = c * 9 - 9; lx = CRO[b + 1]; ly = CRO[b + 2]; lz = CRO[b + 3]; ux = CRO[b + 4]; uy = CRO[b + 5]; uz = CRO[b + 6]; fx = CRO[b + 7]; fy = CRO[b + 8]; fz = CRO[b + 9]; k = CKN[c]; e = CSL[c]; r1 = 0; r2 = 0; r3 = 0; if (e > 0) { r1 = MRT[3 * e - 2]; r2 = MRT[3 * e - 1]; r3 = MRT[3 * e]; }
    OBJ[o + 1] = lx; OBJ[o + 2] = ly; OBJ[o + 3] = lz; OBJ[o + 4] = ux; OBJ[o + 5] = uy; OBJ[o + 6] = uz; OBJ[o + 7] = fx; OBJ[o + 8] = fy; OBJ[o + 9] = fz; OBJ[o + 10] = CPX[c]; OBJ[o + 11] = CPY[c]; OBJ[o + 12] = CPZ[c];
    OBJ[o + 13] = r1; OBJ[o + 14] = 1; OBJ[o + 15] = 2.85; OBJ[o + 16] = 4;
    w = 0;
    while (w < 4) {
      o += 16; q = c * 4 - 3 + w; i = (k - 1) * 10; if (w > 1) i += 5; m = 1; if (mod(w, 2) == 1) m = -1;
      x = CWH[i + 1] * m; y = CWH[i + 2] + WUP[q]; z = CWH[i + 3];
      OBJ[o + 10] = CPX[c] + lx * x + ux * y + fx * z; OBJ[o + 11] = CPY[c] + ly * x + uy * y + fy * z; OBJ[o + 12] = CPZ[c] + lz * x + uz * y + fz * z;
      s = sind(WST[q]); d = cosd(WST[q]); gx = fx * d + lx * s; gy = fy * d + ly * s; gz = fz * d + lz * s;
      OBJ[o + 1] = lx * d - fx * s; OBJ[o + 2] = ly * d - fy * s; OBJ[o + 3] = lz * d - fz * s;
      a = WRO[q]; s = sind(a); d = cosd(a);
      OBJ[o + 4] = ux * d + gx * s; OBJ[o + 5] = uy * d + gy * s; OBJ[o + 6] = uz * d + gz * s; OBJ[o + 7] = gx * d - ux * s; OBJ[o + 8] = gy * d - uy * s; OBJ[o + 9] = gz * d - uz * s;
      OBJ[o + 13] = r2; if (w > 1) OBJ[o + 13] = r3; OBJ[o + 14] = m; OBJ[o + 15] = 0; OBJ[o + 16] = 0;
      w++;
    }
    i = c * 5 - 4; while (i <= c * 5) { OBK[i] = CBL[c]; i++; }
    c++;
  }
}
// the slopes of the ground where gUp (phys.js) was asked last
let gsX = 0, gsZ = 0;
