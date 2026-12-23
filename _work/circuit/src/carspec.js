// ============================================================
// The cars as things in the picture: five objects each (the body, then the wheels front left, front right, rear left, rear right).
// ============================================================
// of every car: which kind (1 P1, 2 930, 3 M3, 4 R32, 5 C8), where the middle of its axles is on the ground, its left, up, forward (9 numbers)
let NC = 0, CKN = [], CPX = [], CPY = [], CPZ = [], CRO = [];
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
  NOB = NC * 5;
}
function carsClear() { NC = 0; NOB = 0; CKN = []; CPX = []; CPY = []; CPZ = []; CBL = []; CRO = []; WUP = []; WST = []; WRO = []; OBL = []; OBR = []; OBG = []; OBU = []; OBK = []; OBJ = []; OBJ0 = []; }
// car c, turned ayaw degrees (0: towards +z, 90: towards +x), standing on a plane that rises by agx, agz along x and z
function carTurn(ac, ayaw, agx, agz) {
  let b = ac * 9 - 9, ux = 0 - agx, uy = 1, uz = 0 - agz, l = 0, x = sind(ayaw), y = 0, z = cosd(ayaw);
  l = 1 / Math.sqrt(ux * ux + 1 + uz * uz); ux = ux * l; uy = l; uz = uz * l;
  l = x * ux + z * uz; x -= ux * l; y = 0 - uy * l; z -= uz * l; l = 1 / Math.sqrt(x * x + y * y + z * z); x = x * l; y = y * l; z = z * l;
  CRO[b + 7] = x; CRO[b + 8] = y; CRO[b + 9] = z; CRO[b + 4] = ux; CRO[b + 5] = uy; CRO[b + 6] = uz;
  CRO[b + 1] = uy * z - uz * y; CRO[b + 2] = uz * x - ux * z; CRO[b + 3] = ux * y - uy * x;
}
// the cars' places -> OBJ (what was there -> OBJ0)
function carsPlace() {
  let i = 1, n = NC * 80, c = 1, o = 0, b = 0, w = 0, k = 0, lx = 0, ly = 0, lz = 0, ux = 0, uy = 0, uz = 0, fx = 0, fy = 0, fz = 0, x = 0, y = 0, z = 0, s = 0, d = 0, gx = 0, gy = 0, gz = 0, m = 1, q = 0, a = 0;
  while (i <= n) { OBJ0[i] = OBJ[i]; i++; }
  while (c <= NC) {
    o = c * 80 - 80; b = c * 9 - 9; lx = CRO[b + 1]; ly = CRO[b + 2]; lz = CRO[b + 3]; ux = CRO[b + 4]; uy = CRO[b + 5]; uz = CRO[b + 6]; fx = CRO[b + 7]; fy = CRO[b + 8]; fz = CRO[b + 9]; k = CKN[c];
    OBJ[o + 1] = lx; OBJ[o + 2] = ly; OBJ[o + 3] = lz; OBJ[o + 4] = ux; OBJ[o + 5] = uy; OBJ[o + 6] = uz; OBJ[o + 7] = fx; OBJ[o + 8] = fy; OBJ[o + 9] = fz; OBJ[o + 10] = CPX[c]; OBJ[o + 11] = CPY[c]; OBJ[o + 12] = CPZ[c];
    OBJ[o + 13] = MRT[3 * k - 2]; OBJ[o + 14] = 1; OBJ[o + 15] = 2.75; OBJ[o + 16] = 4;
    w = 0;
    while (w < 4) {
      o += 16; q = c * 4 - 3 + w; i = (k - 1) * 10; if (w > 1) i += 5; m = 1; if (mod(w, 2) == 1) m = -1;
      x = CWH[i + 1] * m; y = CWH[i + 2] + WUP[q]; z = CWH[i + 3];
      OBJ[o + 10] = CPX[c] + lx * x + ux * y + fx * z; OBJ[o + 11] = CPY[c] + ly * x + uy * y + fy * z; OBJ[o + 12] = CPZ[c] + lz * x + uz * y + fz * z;
      s = sind(WST[q]); d = cosd(WST[q]); gx = fx * d + lx * s; gy = fy * d + ly * s; gz = fz * d + lz * s;
      OBJ[o + 1] = lx * d - fx * s; OBJ[o + 2] = ly * d - fy * s; OBJ[o + 3] = lz * d - fz * s;
      a = WRO[q]; s = sind(a); d = cosd(a);
      OBJ[o + 4] = ux * d + gx * s; OBJ[o + 5] = uy * d + gy * s; OBJ[o + 6] = uz * d + gz * s; OBJ[o + 7] = gx * d - ux * s; OBJ[o + 8] = gy * d - uy * s; OBJ[o + 9] = gz * d - uz * s;
      OBJ[o + 13] = MRT[3 * k - 1]; if (w > 1) OBJ[o + 13] = MRT[3 * k]; OBJ[o + 14] = m; OBJ[o + 15] = 0; OBJ[o + 16] = 0;
      w++;
    }
    i = c * 5 - 4; while (i <= c * 5) { OBK[i] = CBL[c]; i++; }
    c++;
  }
}
// how high the ground is at (ax, az); its slopes -> gsX, gsZ
let gsX = 0, gsZ = 0;
function groundAt(ax, az) {
  let x = ax / 2, z = az / 2, i = 0, j = 0, u = 0, v = 0, q = 0, a = 0, b = 0, c = 0, d = 0;
  if (x < 0) x = 0; if (z < 0) z = 0; if (x > 1022.99) x = 1022.99; if (z > 1022.99) z = 1022.99;
  i = Math.floor(x); j = Math.floor(z); u = x - i; v = z - j; q = j * 1024 + i + 1; a = $GPU_H[q]; b = $GPU_H[q + 1]; c = $GPU_H[q + 1024]; d = $GPU_H[q + 1025];
  gsX = ((b - a) * (1 - v) + (d - c) * v) / 2; gsZ = ((c - a) * (1 - u) + (d - b) * u) / 2;
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
