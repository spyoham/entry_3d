// ============================================================
// The physics: rigid bodies that move and turn in all directions.
//
// A body is an instance (the number is the same): a car, or one of the NPR loose things. Its axes -
// forward, up, right - are the instance's own (IFX.. IUX.. IRX..), its velocity VVX VVY VVZ, its spin
// WX WY WZ (radians a second), BX BY BZ the centre of its mass. Its shape is a box or a ball (PKH)
// about a point PKC above its origin. What stands is a body as well, WB: one that nothing moves.
//
// A step of the world is cut into parts of about 11 ms. In each: the forces (the wheels' springs and
// tyres, rotor, wings, water, weight); the contacts - a box against a box by the face that is the
// shortest way out, the other's face clipped to it; the corners against the land and slopes -; the
// contacts solved together, eight rounds of impulses with friction that is limited by the pressure;
// then all are moved. What lies still falls asleep and costs nothing until something touches it.
//
// The cars within PHR metres of the player are bodies; those farther off drive on rails (cars.js).
// BON: 0 not a body now, 1 awake, 2 asleep, 3 carried by the player.
// ============================================================
const PHR = 78, GRAV = 9.81, NTY = 14, KWORLD = 33, WB = NOWN + 1, MAXC = 240, DROOP = 0.1;
// a kind's mass (tonnes), half its length, height and width, its box's middle over (and ahead of) its
// origin, the mass's middle over its origin, 1 a box 2 a ball, friction, bounce, how well it floats
// (over 1: it does): the 14 kinds of vehicles, then the loose things (LK_..), then the
// world: what stands (its box is that of whatever is being looked at)
let PKM = [1, 1.1, 1.1, 1.25, 1.6, 3, 5, 0.26, 0.1, 2.2, 1.3, 0.7, 1.1, 1.2,   0.05, 0.03, 0.14, 0.4, 0.3, 0.1, 0.15, 0.006, 0.05, 0.06, 0.002, 0.02, 0.012, 0.05, 0.25, 0.03, 0.02, 0.9, 1];
let PKX = [2.25, 2.2, 2.2, 2.2, 2.4, 3, 5, 0.95, 0.85, 2.2, 2, 2.3, 3.7, 3,   0.23, 0.27, 0.15, 0.55, 0.35, 0.22, 0.14, 0.17, 0.5, 0.31, 0.16, 1.3, 0.32, 0.3, 0.6, 0.05, 0.05, 1.1, 0];
let PKY = [0.42, 0.54, 0.54, 0.54, 0.78, 1.2, 1.3, 0.45, 0.45, 1.25, 0.55, 0.4, 0.85, 0.6,   0.45, 0.45, 0.42, 0.5, 0.95, 0.57, 3.9, 0.35, 0.5, 0.45, 0.16, 1.3, 0.12, 1.05, 0.7, 1.25, 0.57, 1.1, 0];
let PKZ = [0.9, 0.9, 0.9, 0.9, 0.96, 1.1, 1.23, 0.2, 0.16, 1.05, 0.93, 0.92, 0.62, 1.05,   0.8, 0.27, 0.15, 0.55, 0.5, 0.22, 0.14, 0.17, 0.5, 0.31, 0.16, 1.3, 0.32, 0.3, 0.7, 0.5, 1.15, 1.1, 0];
let PKC = [0.64, 0.86, 0.86, 0.86, 1.12, 1.62, 1.7, 0.6, 0.55, 1.25, 1.05, 0.52, 1.55, 0.72,   0.45, 0.45, 0.42, 0.5, 0.95, 0.57, 3.9, 0.35, 0.5, 0.45, 0, 0, 0.12, 1.05, 0.7, 1.25, 0.57, 0, 0];
let PKG = [0.42, 0.52, 0.52, 0.52, 0.75, 1, 1.1, 0.55, 0.6, 1.1, 0.62, 0.3, 1.25, 0.5,   0.35, 0.4, 0.4, 0.4, 0.8, 0.5, 3.6, 0.2, 0.5, 0.45, 0, 0, 0.12, 0.8, 0.7, 1.4, 0.5, 0, 0];
let PKH = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1,   1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 1, 1, 1, 1, 1, 2, 1];
let PKF = [0.45, 0.45, 0.45, 0.45, 0.45, 0.45, 0.45, 0.5, 0.5, 0.5, 0.45, 0.4, 0.4, 0.25,   0.6, 0.5, 0.6, 0.7, 0.5, 0.5, 0.5, 0.6, 0.6, 0.45, 0.6, 0.5, 0.8, 0.5, 0.8, 0.5, 0.6, 0.5, 0];
let PKR = [0.08, 0.08, 0.08, 0.08, 0.06, 0.05, 0.05, 0.1, 0.1, 0.1, 0.12, 0.1, 0.1, 0.1,   0.2, 0.3, 0.2, 0.05, 0.1, 0.1, 0.1, 0.3, 0.2, 0.25, 0.62, 0.72, 0.5, 0.25, 0.1, 0.2, 0.2, 0.25, 0];
let PKB = [0.8, 0.8, 0.8, 0.8, 0.85, 0.7, 0.75, 0.3, 0.4, 0.6, 0.8, 0.6, 0.9, 1,   1.5, 1.6, 0.2, 0.3, 0.6, 0.5, 0.3, 2, 1.8, 1.7, 4, 6, 1.3, 1.4, 1.4, 0.5, 1.6, 0.3, 0];
// (worked out: one over the mass and over the inertia about its three axes; the radius round it all)
let PKI = [], PKIF = [], PKIU = [], PKIR = [], PKQ = [];
let BON = [], BKI = [], BX = [], BY = [], BZ = [], WX = [], WY = [], WZ = [], BIM = [], BIF = [], BIU = [], BIR = [], BSL = [], LYW = [];
// what the one at the wheel wants: the pedal, the wheel, the hand brake (in the air: up); how long it has
// lain on its roof; its wheels on the ground; what that ground is worth to its tyres
let VTH = [], VSR = [], VHB = [], VFL = [], VWN = [], VGR = [];
// the bodies of this step; the contacts: the two bodies, the place, the normal (it pushes the first), one over
// the mass that meets there, the speed to be reached, the impulses so far, the friction
let BL = [], nB = 0;
let CA = [], CB = [], CX = [], CY = [], CZ = [], CNX = [], CNY = [], CNZ = [], CK = [], CV = [], CJ = [], CTX = [], CTY = [], CTZ = [], CF = [];
let nC = 0, phH = 0.011, cMax = 0, phAlt = 0;
// the loose things' slots: which one (LO..) each holds (0: none), how long since it was last touched; a barrel's fuse
let PLO = [], PAG = [], PFU = [];

function physInit() {
  let k = 1, m = 0, x = 0, y = 0, z = 0;
  while (k <= KWORLD) {
    m = 3 / PKM[k]; x = PKX[k] * PKX[k]; y = PKY[k] * PKY[k]; z = PKZ[k] * PKZ[k];
    PKQ.push(Math.sqrt(x + y + z));
    if (PKH[k] == 2) { m = m * 1.67; PKQ[k] = PKX[k]; }
    PKI.push(1 / PKM[k]); PKIF.push(m / (y + z + 0.0001)); PKIU.push(m / (x + z + 0.0001)); PKIR.push(m / (x + y + 0.0001));
    k++;
  }
  k = 1;
  while (k <= WB) {
    BON.push(0); BKI.push(KWORLD); BX.push(0); BY.push(0); BZ.push(0); WX.push(0); WY.push(0); WZ.push(0); BIM.push(0); BIF.push(0); BIU.push(0); BIR.push(0); BSL.push(0); LYW.push(9999); BL.push(0);
    if (k > NCAR) { VYAW.push(0); VVX.push(0); VVZ.push(0); VVY.push(0); }
    VTH.push(0); VSR.push(0); VHB.push(0); VFL.push(0); VWN.push(0); VGR.push(1);
    k++;
  }
  k = 0;
  while (k < MAXC) { CA.push(0); CB.push(0); CX.push(0); CY.push(0); CZ.push(0); CNX.push(0); CNY.push(0); CNZ.push(0); CK.push(0); CV.push(0); CJ.push(0); CTX.push(0); CTY.push(0); CTZ.push(0); CF.push(0); k++; }
  k = 0;
  while (k < NPR) { PLO.push(0); PAG.push(0); PFU.push(0); k++; }
}

// upright, looking where VYAW says
function bodyUp(ab) {
  let b = ab * 1, c = cosd(VYAW[b]), s = sind(VYAW[b]);
  ICS[b] = c; ISN[b] = s; IFX[b] = c; IFY[b] = 0; IFZ[b] = s; IUX[b] = 0; IUY[b] = 1; IUZ[b] = 0; IRX[b] = 0 - s; IRY[b] = 0; IRZ[b] = c;
  WX[b] = 0; WY[b] = 0; WZ[b] = 0; ITL[b] = 0; LYW[b] = VYAW[b]; BSL[b] = 0;
}
// what a body's mass is in this step: awake (1) its own; asleep it weighs what the world does
function heavy(ab, aon) {
  let b = ab * 1, o = aon * 1, k = BKI[b];
  BIM[b] = PKI[k] * o; BIF[b] = PKIF[k] * o; BIU[b] = PKIU[k] * o; BIR[b] = PKIR[k] * o;
  if (o == 0) { VVX[b] = 0; VVY[b] = 0; VVZ[b] = 0; WX[b] = 0; WY[b] = 0; WZ[b] = 0; }
}
function bodyIn(ab, ak) {
  let b = ab * 1, g = PKG[ak];
  BKI[b] = ak * 1;
  BX[b] = IX[b] + IUX[b] * g; BY[b] = IY[b] + IUY[b] * g; BZ[b] = IZ[b] + IUZ[b] * g;
  heavy(b, 2 - BON[b]);
  nB++; BL[nB] = b;
}
function wake(ab) {
  let b = ab * 1;
  if (BON[b] == 2) { BON[b] = 1; BSL[b] = 0; heavy(b, 1); if (b <= NCAR) VAW[b] = 1; }
}

// the velocity of body b at a place -> pvX pvY pvZ
let pvX = 0, pvY = 0, pvZ = 0;
function velAt(ab, ax, ay, az) {
  let b = ab * 1, x = ax - BX[b], y = ay - BY[b], z = az - BZ[b];
  pvX = VVX[b] + WY[b] * z - WZ[b] * y; pvY = VVY[b] + WZ[b] * x - WX[b] * z; pvZ = VVZ[b] + WX[b] * y - WY[b] * x;
}
// f, u, r along a body's own axes added to its velocity; to its spin
function goBy(ab, af, au, ar) {
  let b = ab * 1, f = af * 1, u = au * 1, r = ar * 1;
  VVX[b] += f * IFX[b] + u * IUX[b] + r * IRX[b]; VVY[b] += f * IFY[b] + u * IUY[b] + r * IRY[b]; VVZ[b] += f * IFZ[b] + u * IUZ[b] + r * IRZ[b];
}
function turnBy(ab, af, au, ar) {
  let b = ab * 1, f = af * 1, u = au * 1, r = ar * 1;
  WX[b] += f * IFX[b] + u * IUX[b] + r * IRX[b]; WY[b] += f * IFY[b] + u * IUY[b] + r * IRY[b]; WZ[b] += f * IFZ[b] + u * IUZ[b] + r * IRZ[b];
}
// the velocity and the spin of body b along its own axes
let vF = 0, vU = 0, vR = 0, wF = 0, wU = 0, wR = 0;
function own(ab) {
  let b = ab * 1;
  vF = VVX[b] * IFX[b] + VVY[b] * IFY[b] + VVZ[b] * IFZ[b]; vU = VVX[b] * IUX[b] + VVY[b] * IUY[b] + VVZ[b] * IUZ[b]; vR = VVX[b] * IRX[b] + VVY[b] * IRY[b] + VVZ[b] * IRZ[b];
  wF = WX[b] * IFX[b] + WY[b] * IFY[b] + WZ[b] * IFZ[b]; wU = WX[b] * IUX[b] + WY[b] * IUY[b] + WZ[b] * IUZ[b]; wR = WX[b] * IRX[b] + WY[b] * IRY[b] + WZ[b] * IRZ[b];
}
// what a pull (dx, dy, dz) at a place turns body b by, about its own axes
let tF = 0, tU = 0, tR = 0;
function lever(ab, ax, ay, az, adx, ady, adz) {
  let b = ab * 1, x = ax - BX[b], y = ay - BY[b], z = az - BZ[b], dx = adx * 1, dy = ady * 1, dz = adz * 1;
  let tx = y * dz - z * dy, ty = z * dx - x * dz, tz = x * dy - y * dx;
  tF = tx * IFX[b] + ty * IFY[b] + tz * IFZ[b]; tU = tx * IUX[b] + ty * IUY[b] + tz * IUZ[b]; tR = tx * IRX[b] + ty * IRY[b] + tz * IRZ[b];
}
// an impulse on a body at a place
function push(ab, ax, ay, az, ajx, ajy, ajz) {
  let b = ab * 1, m = BIM[b];
  lever(b, ax, ay, az, ajx, ajy, ajz);
  VVX[b] += ajx * m; VVY[b] += ajy * m; VVZ[b] += ajz * m;
  turnBy(b, tF * BIF[b], tU * BIU[b], tR * BIR[b]);
}
// how easily a body gives way at a place in the direction n
function give(ab, ax, ay, az, anx, any, anz) {
  let b = ab * 1;
  lever(b, ax, ay, az, anx, any, anz);
  return BIM[b] + tF * tF * BIF[b] + tU * tU * BIU[b] + tR * tR * BIR[b];
}

// a contact: bodies a and b, the place, the normal towards a, how deep. cMax: how fast they come
// together at the worst of the contacts since it was set to 0
function touch(aa, ab, ax, ay, az, anx, any, anz, apen) {
  let a = aa * 1, b = ab * 1, x = ax * 1, y = ay * 1, z = az * 1, nx = anx * 1, ny = any * 1, nz = anz * 1, v = 0, m = 0, t = 0, e = PKR[BKI[a]];
  if (nC < MAXC) {
    velAt(a, x, y, z); v = pvX * nx + pvY * ny + pvZ * nz;
    velAt(b, x, y, z); v -= pvX * nx + pvY * ny + pvZ * nz;
    m = give(a, x, y, z, nx, ny, nz) + give(b, x, y, z, nx, ny, nz);
    if (0 - v > cMax) cMax = 0 - v;
    if (m > 0) {
      nC++;
      CA[nC] = a; CB[nC] = b; CX[nC] = x; CY[nC] = y; CZ[nC] = z; CNX[nC] = nx; CNY[nC] = ny; CNZ[nC] = nz;
      CK[nC] = 1 / m; CJ[nC] = 0; CTX[nC] = 0; CTY[nC] = 0; CTZ[nC] = 0; CF[nC] = PKF[BKI[a]];
      // out of each other: not at once, or it would throw them
      t = (apen - 0.008) * 0.16 / phH;
      if (t < 0) t = 0;
      if (t > 2.4) t = 2.4;
      if (PKR[BKI[b]] > e) e = PKR[BKI[b]];
      if (v < -1 && 0 - v * e > t) t = 0 - v * e;
      CV[nC] = t;
    }
  }
}
function solve() {
  let it = 0, c = 0, a = 0, b = 0, x = 0, y = 0, z = 0, vx = 0, vy = 0, vz = 0, vn = 0, j = 0, o = 0, nx = 0, ny = 0, nz = 0, tx = 0, ty = 0, tz = 0, l = 0;
  while (it < 8) {
    c = 1;
    while (c <= nC) {
      a = CA[c]; b = CB[c]; nx = CNX[c]; ny = CNY[c]; nz = CNZ[c]; x = CX[c]; y = CY[c]; z = CZ[c];
      velAt(a, x, y, z); vx = pvX; vy = pvY; vz = pvZ;
      velAt(b, x, y, z); vx -= pvX; vy -= pvY; vz -= pvZ;
      vn = vx * nx + vy * ny + vz * nz;
      o = CJ[c]; j = o + (CV[c] - vn) * CK[c];
      if (j < 0) j = 0;
      CJ[c] = j;
      // along the face: friction, no more than the pressure gives
      l = CK[c] * 0.5;
      tx = CTX[c] - (vx - vn * nx) * l; ty = CTY[c] - (vy - vn * ny) * l; tz = CTZ[c] - (vz - vn * nz) * l;
      l = Math.sqrt(tx * tx + ty * ty + tz * tz); vn = CF[c] * j;
      if (l > vn) { vn = vn / l; tx = tx * vn; ty = ty * vn; tz = tz * vn; }
      j -= o;
      vx = j * nx + tx - CTX[c]; vy = j * ny + ty - CTY[c]; vz = j * nz + tz - CTZ[c];
      CTX[c] = tx; CTY[c] = ty; CTZ[c] = tz;
      push(a, x, y, z, vx, vy, vz);
      if (b != WB) push(b, x, y, z, 0 - vx, 0 - vy, 0 - vz);
      c++;
    }
    it++;
  }
}

// ---- two boxes ----
// the first's three axes (items 1 2 3) and the second's (4 5 6), half how long each is; the two middles
let QX = [0, 0, 0, 0, 0, 0], QY = [0, 0, 0, 0, 0, 0], QZ = [0, 0, 0, 0, 0, 0], QE = [0, 0, 0, 0, 0, 0], QCX = [0, 0], QCY = [0, 0], QCZ = [0, 0];
// a face's outline while it is cut: along the other's face (u, v), and out of it (w)
let PU = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], PV = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], PW = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
let QU = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], QV = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], QW = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
function boxOf(ab, ai) {
  let b = ab * 1, i = ai * 1, o = i * 3 - 3, k = BKI[b], d = PKC[k] - PKG[k], e = 0;
  // (an aeroplane's body lies behind its middle)
  if (k == T_PLANE) e = -1.4;
  QX[o + 1] = IFX[b]; QY[o + 1] = IFY[b]; QZ[o + 1] = IFZ[b]; QX[o + 2] = IUX[b]; QY[o + 2] = IUY[b]; QZ[o + 2] = IUZ[b]; QX[o + 3] = IRX[b]; QY[o + 3] = IRY[b]; QZ[o + 3] = IRZ[b];
  QE[o + 1] = PKX[k]; QE[o + 2] = PKY[k]; QE[o + 3] = PKZ[k];
  QCX[i] = BX[b] + IUX[b] * d + IFX[b] * e; QCY[i] = BY[b] + IUY[b] * d + IFY[b] * e; QCZ[i] = BZ[b] + IUZ[b] * d + IFZ[b] * e;
}
// the contacts of the boxes a and b; 1 when they touch
function boxBox(aa, ab) {
  let a = aa * 1, b = ab * 1, i = 1, j = 0, k = 0, n = 0, m = 0, x = 0, y = 0, z = 0, d = 0, r = 0, best = 1000, bi = 0, nx = 0, ny = 0, nz = 0, rc = 1, ic = 2, o = 0, s = 0, e = 0;
  let u = 0, v = 0, w = 0, u0 = 0, v0 = 0, w0 = 0, e1 = 0, e2 = 0, t = 0, r1 = 0, r2 = 0, ok = 0;
  boxOf(a, 1); boxOf(b, 2);
  while (i <= 6) {
    x = QX[i]; y = QY[i]; z = QZ[i];
    d = (QCX[1] - QCX[2]) * x + (QCY[1] - QCY[2]) * y + (QCZ[1] - QCZ[2]) * z;
    r = 0 - Math.abs(d); k = 1;
    while (k <= 6) { r += QE[k] * Math.abs(QX[k] * x + QY[k] * y + QZ[k] * z); k++; }
    if (r < best) { best = r; bi = i; s = 1; if (d < 0) s = -1; nx = x * s; ny = y * s; nz = z * s; }
    i++;
  }
  if (best > 0) {
    ok = 1;
    // the face that is the way out, seen from its own box (s: the normal is that way round); of the other box the
    // face that looks at it most
    s = -1;
    if (bi > 3) { rc = 2; ic = 1; s = 1; }
    o = ic * 3 - 3; i = 1; r = -1;
    while (i <= 3) {
      d = (QX[o + i] * nx + QY[o + i] * ny + QZ[o + i] * nz) * s;
      if (Math.abs(d) > r) { r = Math.abs(d); k = o + i; e = QE[k]; if (d > 0) e = 0 - e; }
      i++;
    }
    i = rc * 3 - 3; r1 = i + mod(bi, 3) + 1; r2 = i + mod(bi + 1, 3) + 1; e1 = QE[r1]; e2 = QE[r2];
    i = o + mod(k, 3) + 1; j = o + mod(k + 1, 3) + 1;
    while (n < 4) {
      u = QE[i]; v = QE[j];
      if (n == 1 || n == 2) u = 0 - u;
      if (n > 1) v = 0 - v;
      x = QCX[ic] + QX[k] * e + QX[i] * u + QX[j] * v - QCX[rc]; y = QCY[ic] + QY[k] * e + QY[i] * u + QY[j] * v - QCY[rc]; z = QCZ[ic] + QZ[k] * e + QZ[i] * u + QZ[j] * v - QCZ[rc];
      n++;
      PU[n] = x * QX[r1] + y * QY[r1] + z * QZ[r1]; PV[n] = x * QX[r2] + y * QY[r2] + z * QZ[r2]; PW[n] = (x * nx + y * ny + z * nz) * s;
    }
    // cut at the face's four sides in turn; each round leaves (u, v) turned by a quarter, so that it is always u <= e1
    j = 0;
    while (j < 4) {
      m = 0; i = 1; u0 = PU[n]; v0 = PV[n]; w0 = PW[n];
      while (i <= n) {
        u = PU[i]; v = PV[i]; w = PW[i];
        if ((u0 <= e1 && u > e1) || (u0 > e1 && u <= e1)) { t = (e1 - u0) / (u - u0); m++; QU[m] = v0 + (v - v0) * t; QV[m] = 0 - e1; QW[m] = w0 + (w - w0) * t; }
        if (u <= e1) { m++; QU[m] = v; QV[m] = 0 - u; QW[m] = w; }
        u0 = u; v0 = v; w0 = w; i++;
      }
      i = 1; while (i <= m) { PU[i] = QU[i]; PV[i] = QV[i]; PW[i] = QW[i]; i++; }
      n = m; t = e1; e1 = e2; e2 = t; j++;
    }
    i = 1; e = QE[bi];
    while (i <= n) {
      u = PU[i]; v = PV[i]; w = PW[i] * s;
      if (PW[i] - e < 0.004) touch(a, b, QCX[rc] + QX[r1] * u + QX[r2] * v + nx * w, QCY[rc] + QY[r1] * u + QY[r2] * v + ny * w, QCZ[rc] + QZ[r1] * u + QZ[r2] * v + nz * w, nx, ny, nz, e - PW[i]);
      i++;
    }
  }
  return ok;
}
// a ball of the radius r at a place against body b's box: how deep it is in (0: not at all), the way out -> otX otY otZ
let otX = 0, otY = 0, otZ = 0;
function outOf(ab, ax, ay, az, ar) {
  let x = 0, y = 0, z = 0, i = 4, d = 0, e = 0, s = 0, o = 0, best = 1000, in1 = 1;
  boxOf(ab, 2);
  x = ax - QCX[2]; y = ay - QCY[2]; z = az - QCZ[2];
  otX = 0; otY = 0; otZ = 0;
  while (i <= 6) {
    d = x * QX[i] + y * QY[i] + z * QZ[i]; e = Math.abs(d) - QE[i]; s = 1; if (d < 0) s = -1;
    // (outside this pair of faces: that much of the way; inside of all three: out through the nearest)
    if (e > 0) { if (in1 == 1) { in1 = 0; otX = 0; otY = 0; otZ = 0; } otX += QX[i] * e * s; otY += QY[i] * e * s; otZ += QZ[i] * e * s; }
    else if (in1 == 1 && 0 - e < best) { best = 0 - e; otX = QX[i] * s; otY = QY[i] * s; otZ = QZ[i] * s; }
    i++;
  }
  if (in1 == 1) o = ar + best;
  else {
    d = Math.sqrt(otX * otX + otY * otY + otZ * otZ) + 0.000001; o = ar - d; otX = otX / d; otY = otY / d; otZ = otZ / d;
    if (o < 0) o = 0;
  }
  return o;
}
// the ball a against the box b
function ballBox(aa, ab) {
  let a = aa * 1, r = PKX[BKI[a]], d = outOf(ab, BX[a], BY[a], BZ[a], r), ok = 0;
  if (d > 0) { ok = 1; r -= d; touch(a, ab, BX[a] - otX * r, BY[a] - otY * r, BZ[a] - otZ * r, otX, otY, otZ, d); }
  return ok;
}

// ---- the world ----
// the ground with nothing on it at (x, z): its height, its slope -> gnX gnZ, 1 when there is water over it -> gnW
let gnX = 0, gnZ = 0, gnW = 0;
function gndY(ax, az) {
  let x = ax * 1, z = az * 1, y = 0, w = 0, tn = 0, wlx = 0, wlz = 0, wbt = 0;
  gnX = 0; gnZ = 0;
  M_TOWN(tn, x, z);
  if (tn == 0) { y = landY(x, z); gnX = lnX; gnZ = lnZ; if (y < 0) w = 1; }
  else {
    M_WET(w, x, z);
    if (w == 1) y = SWIM;
    else if (z > BCHW && x > BCHX0 && x < BCHX1) {
      // the beach: from the water's edge the sea's floor falls away slowly
      M_SHORE(wlx, x); wlx = z - wlx - 1;
      if (wlx > 0) { y = 0 - wlx * 0.085; w = 1; }
    }
  }
  gnW = w;
  return y;
}
// how high the slope p is at (x, z) (past its ends as high as they are); how steep -> gnX gnZ
function slopeY(ap, ax, az) {
  let p = ap * 1, t = 0, h = PD[p] - PSD[p];
  gnX = 0; gnZ = 0;
  if (PT[p] <= 5) { t = (ax - PA[p]) / (PB[p] - PA[p]); gnX = h / (PB[p] - PA[p]); } else { t = (az - PE[p]) / (PF[p] - PE[p]); gnZ = h / (PF[p] - PE[p]); }
  if (t < 0) t = 0;
  if (t > 1) t = 1;
  if (mod(PT[p], 2) == 1) { t = 1 - t; gnX = 0 - gnX; gnZ = 0 - gnZ; }
  return PSD[p] + h * t;
}
// the corners of the box in QX.. (body b; a ball: its lowest place) against the ground (p 0) or the slope p
function corners(ab, ap) {
  let b = ab * 1, p = ap * 1, i = 0, u = 0, v = 0, w = 0, x = QCX[1], y = 0, z = QCZ[1], d = 0, n = 0, m = 8;
  if (PKH[BKI[b]] == 2) m = 1;
  while (i < m) {
    if (m == 1) y = QCY[1] - QE[1];
    else {
      u = QE[1]; v = QE[2]; w = QE[3];
      if (mod(i, 2) == 1) u = 0 - u;
      if (mod(i, 4) > 1) w = 0 - w;
      if (i > 3) v = 0 - v;
      x = QCX[1] + QX[1] * u + QX[2] * v + QX[3] * w; y = QCY[1] + QY[1] * u + QY[2] * v + QY[3] * w; z = QCZ[1] + QZ[1] * u + QZ[2] * v + QZ[3] * w;
    }
    d = 0;
    if (p == 0) d = gndY(x, z) - y;
    else if (x > PA[p] && x < PB[p] && z > PE[p] && z < PF[p]) { d = slopeY(p, x, z) - y; if (d > 0.7) d = 0; }
    if (d > 0) { n = 1 / Math.sqrt(1 + gnX * gnX + gnZ * gnZ); touch(b, WB, x, y, z, 0 - gnX * n, n, 0 - gnZ * n, d * n); }
    i++;
  }
}
// body b against all that stands where it is
function bodyWorld(ab) {
  let b = ab * 1, kd = BKI[b], i = 0, u = 0, v = 0, w = 0, x = 0, y = 0, z = 0, ex = 0, ey = 0, ez = 0, sp = Math.abs(VVX[b]) + Math.abs(VVY[b]) * 0.5 + Math.abs(VVZ[b]), ok = 0;
  let cx = 0, cz = 0, cx0 = 0, cx1 = 0, cz0 = 0, cz1 = 0, c = 0, k = 0, ke = 0, p = 0, ty = 0, x0 = 0, x1 = 0, y0 = 0, y1 = 0, z0 = 0, z1 = 0, d = 0, lk = 0, st = 0;
  boxOf(b, 1);
  x = QCX[1]; y = QCY[1]; z = QCZ[1]; i = 1;
  while (i <= 3) { ex += Math.abs(QX[i]) * QE[i]; ey += Math.abs(QY[i]) * QE[i]; ez += Math.abs(QZ[i]) * QE[i]; i++; }
  cMax = 0;
  d = gndY(x, z);
  if (y - ey < d + 0.05 + (Math.abs(gnX) + Math.abs(gnZ)) * (ex + ez)) corners(b, 0);
  cx0 = Math.floor(clampW(x - ex) / CS); cx1 = Math.floor(clampW(x + ex) / CS); cz0 = Math.floor(clampW(z - ez) / CS); cz1 = Math.floor(clampW(z + ez) / CS);
  cz = cz0;
  while (cz <= cz1) {
    cx = cx0;
    while (cx <= cx1) {
      c = cz * GW + cx + 1;
      k = GS[c]; ke = k + GN[c];
      while (k < ke) {
        p = GI[k]; ty = PT[p]; st = PM[p];
        if (ty != 8 && st != ST_LEAF && st != ST_GEM) {
          if (ty == 3) { d = PC[p]; x0 = PA[p] - d; x1 = PA[p] + d; z0 = PB[p] - d; z1 = PB[p] + d; y0 = PD[p]; y1 = PE[p]; }
          else if (ty == 2) { d = PD[p]; x0 = PA[p] - d; x1 = PA[p] + d; z0 = PC[p] - d; z1 = PC[p] + d; y0 = PB[p] - d; y1 = PB[p] + d; }
          else { x0 = PA[p]; x1 = PB[p]; y0 = PC[p]; y1 = PD[p]; z0 = PE[p]; z1 = PF[p]; }
          if (x0 < x + ex && x1 > x - ex && y0 < y + ey && y1 > y - ey && z0 < z + ez && z1 > z - ez) {
            // (what lies in several cells is looked at in the first of them that both reach)
            u = Math.floor(x0 / CS); if (u < cx0) u = cx0;
            v = Math.floor(z0 / CS); if (v < cz0) v = cz0;
            if (u == cx && v == cz) {
              lk = POB[p];
              // (a thing that gives way when it is hit hard enough)
              if (lk > 0 && sp * PKM[kd] > 0.4 + LKT[LOK[lk]] * PKM[kd]) free(lk);
              else {
                u = 1; w = 0; d = 1;
                if (ty >= 4) {
                  // a slope: its top against the corners, and a box as high as it is at the lowest place over it
                  corners(b, p);
                  if (x0 < x - ex) x0 = x - ex;
                  if (x1 > x + ex) x1 = x + ex;
                  if (z0 < z - ez) z0 = z - ez;
                  if (z1 > z + ez) z1 = z + ez;
                  y1 = slopeY(p, x0, z0); v = slopeY(p, x1, z1);
                  if (v < y1) y1 = v;
                } else if (ty > 1) {
                  // a round thing: a box that turns its face to the body
                  u = x - (x0 + x1) * 0.5; w = z - (z0 + z1) * 0.5; d = Math.sqrt(u * u + w * w) + 0.001;
                  u = u / d; w = w / d; d = 0.8;
                }
                IFX[WB] = u; IFZ[WB] = w; IRX[WB] = 0 - w; IRZ[WB] = u;
                BX[WB] = (x0 + x1) * 0.5; BY[WB] = (y0 + y1) * 0.5; BZ[WB] = (z0 + z1) * 0.5;
                PKX[KWORLD] = (x1 - x0) * 0.5; PKY[KWORLD] = (y1 - y0) * 0.5; PKZ[KWORLD] = (z1 - z0) * 0.5 * d;
                if (PKH[kd] == 2) ok = ballBox(b, WB); else ok = boxBox(b, WB);
                boxOf(b, 1);
              }
            }
          }
        }
        k++;
      }
      // the things that are meshes and still stand where they were put
      k = DH0[c];
      while (k > 0) {
        i = DP[k]; lk = POI[i];
        if (lk > 0) {
          p = NTY + LOK[lk];
          if (outOf(b, IX[i], IY[i] + PKC[p], IZ[i], (PKX[p] + PKZ[p]) * 0.5 + 0.12) > 0) free(lk);
        }
        k = DN[k];
      }
      cx++;
    }
    cz++;
  }
  // (come down on its wheels from a leap: the springs take the half of it)
  if (VVY[b] < -4 && IUY[b] > 0.7) cMax = cMax * 0.5;
  if (cMax > 2.5) crash(b, WB, cMax);
}
function bodyPairs() {
  let i = 1, j = 0, a = 0, b = 0, d = 0, ok = 0, x = 0, y = 0, z = 0, r = 0, ka = 0, kb = 0, n0 = 0;
  while (i <= nB) {
    a = BL[i]; j = i + 1; ka = BKI[a];
    while (j <= nB) {
      b = BL[j]; kb = BKI[b];
      if (BON[a] == 1 || BON[b] == 1) {
        x = BX[a] - BX[b]; y = BY[a] - BY[b]; z = BZ[a] - BZ[b]; d = Math.sqrt(x * x + y * y + z * z) + 0.0001; r = PKX[ka] + PKX[kb];
        if (d < PKQ[ka] + PKQ[kb] + 0.6) {
          cMax = 0; n0 = nC; ok = 0;
          if (PKH[ka] + PKH[kb] == 4) { if (d < r) { ok = 1; x = x / d; y = y / d; z = z / d; touch(a, b, BX[b] + x * PKX[kb], BY[b] + y * PKX[kb], BZ[b] + z * PKX[kb], x, y, z, r - d); } }
          else if (PKH[ka] == 2) ok = ballBox(a, b);
          else if (PKH[kb] == 2) ok = ballBox(b, a);
          else ok = boxBox(a, b);
          if (ok == 1) {
            if (BON[a] + BON[b] == 3 && cMax > 0.2) {
              // the one that slept wakes up; the contacts are made anew with its weight
              wake(a); wake(b); nC = n0; j--;
            } else if (cMax > 2) crash(a, b, cMax);
          }
        }
      }
      j++;
    }
    i++;
  }
}

// What a knock of v m/s does. (The heavier the other, the worse.)
function crash(aa, ab, av) {
  let a = aa * 1, b = ab * 1, v = av * 1, t = 0, m = 0, k = 0, i = 0;
  while (i < 2) {
    if (a <= NCAR) {
      m = v;
      if (b != WB) m = v * 1.6 * PKM[BKI[b]] / (PKM[BKI[a]] + PKM[BKI[b]]);
      carHurt(a, m);
      k = VKD[a];
      if (k == CK_PLAY) {
        if (m > evHeli && (VTY[a] == T_HELI || VTY[a] == T_PLANE)) evHeli = m;
        if (m > 1 && v > evCrash) evCrash = v;
        if (b <= NCAR && v > 2) {
          if (VKD[b] == CK_POL) { if (v > evPolHit) evPolHit = v; }
          else if (VKD[b] == CK_TRAF) { if (v > evCarHit) evCarHit = v; }
        }
      } else if (m > 0.8 && VKO[a] < 0.5 + v * 0.12) VKO[a] = 0.5 + v * 0.12;
    } else if (a != WB) {
      a -= I_PR0; PAG[a] = 0;
      if (LOK[PLO[a]] == LK_BARREL && v > 7 && PFU[a] == 0) PFU[a] = 0.05;
      a += I_PR0;
    }
    t = a; a = b; b = t; i++;
  }
}

// ---- forces ----
// what the ground is worth to a tyre at (x, z): 1 asphalt .. 0.5 sand
function gripAt(ax, az, aty) {
  let x = ax * 1, z = az * 1, o = 1, tn = 0, c = 0, i = 0, f = 0, s = 0, u = 0, v = 0, k = 0;
  M_TOWN(tn, x, z);
  if (tn == 0) {
    c = Math.floor(z / CS) * GW + Math.floor(x / CS) + 1;
    o = 0.68;
    if (GKD[c] == 3) o = 0.52;
    if (GKD[c] == 2 || GKD[c] == 6) o = 0.92;
    i = RGS[c]; f = i + RGN[c];
    while (i < f) {
      s = RGI[i]; u = RTX[s] - RSX[s]; v = RTZ[s] - RSZ[s];
      k = ((x - RSX[s]) * u + (z - RSZ[s]) * v) / (u * u + v * v);
      if (k < 0) k = 0;
      if (k > 1) k = 1;
      u = x - RSX[s] - u * k; v = z - RSZ[s] - v * k;
      if (u * u + v * v < RSW[s] * RSW[s]) { k = 1; if (RSK[s] == 2) k = 0.8; if (k > o) o = k; }
      i++;
    }
    // (made for it)
    if (aty == T_JEEP || aty == T_BIKE || aty == T_CYCLE) o = 0.4 + 0.6 * o;
  }
  return o;
}
// a car's (or an aeroplane's) wheels: springs, tyres, engine and brakes
function wheels(ac, ah) {
  let c = ac * 1, h = ah * 1, ty = VTY[c], thr = VTH[c], hb = VHB[c], nw = 4, i = 0, on = 0, m = PKM[ty], st = VSTE[c], cs = 1, sn = 0, hp = VHP[c], vf = vF, g = PKG[ty];
  let a = 0, k = 0, lk = 0, lock = 0, acc = TYA[ty], vmax = TYV[ty], x = 0, y = 0, z = 0, d = 0, nx = 0, ny = 0, nz = 0, vx = 0, vy = 0, vz = 0, f = 0, fx = 0, fy = 0, fz = 0, sx = 0, sy = 0, sz = 0, js = 0, jl = 0;
  let mu = TYG[ty] / GRAV * gripK * VGR[c], lim = 0, half = TYR[ty] - 0.14, wb = TYB[ty] * 0.5, u = 0, p = 0;
  if (ty == T_BIKE || ty == T_CYCLE) { nw = 2; half = 0; }
  if (ty == T_PLANE) { hb = 0; half = 1.1; if (thr > 0) thr = 0; }
  // (a knocked-about engine pulls less, a wrecked one not at all)
  if (hp <= 0) { if (thr > 0 || vf < 0.5) thr = 0; }
  else if (hp < 45) { acc = acc * (0.45 + hp / 82); vmax = vmax * (0.6 + hp / 112); }
  if (thr > 0) { a = acc * thr * (1 - vf / vmax); if (vf < -0.5) a = 15 * thr; if (a < 0) a = 0; }
  else if (thr < 0) { a = 16 * thr; if (vf < 0.5) { a = acc * 0.6 * thr * (1 + vf / (vmax * 0.28)); if (a > 0) a = 0; } }
  k = 0.05 + 0.0005 * Math.abs(vf);
  if (thr == 0) { k += 0.3; if (hb == 1 || VKD[c] == CK_FREE) k = 14; }
  // (soft ground holds the wheels back)
  if (VGR[c] < 0.7) k += (0.7 - VGR[c]) * 0.8;
  a -= vf * k;
  M_LOCKDEG(lock, vf, ty);
  if (hb == 1) lock = lock * 1.6;
  st += (VSR[c] * lock - st) * 9 * h;
  VSTE[c] = st;
  if (ty == T_PLANE) st = VSR[c] * 14 / (1 + Math.abs(vf) * 0.2);
  a = a * m / nw * h;
  while (i < nw) {
    u = wb; if (i >= nw / 2) { u = 0 - wb; if (ty == T_PLANE) u = -0.75; }
    // (left and right take turns at being first: or it would creep aside)
    p = half; if (mod(i, 2) == phAlt) p = 0 - half;
    x = IX[c] + IFX[c] * u + IRX[c] * p; y = IY[c] + IFY[c] * u + IRY[c] * p; z = IZ[c] + IFZ[c] * u + IRZ[c] * p;
    floorAt(x, z, y - 0.12);
    d = flY - y + DROOP;
    if (d > 0 && flW == 0 && d < 1 && IUY[c] > 0.2) {
      on++;
      ny = 1 / Math.sqrt(1 + flGX * flGX + flGZ * flGZ); nx = 0 - flGX * ny; nz = 0 - flGZ * ny;
      velAt(c, x, y, z); vx = pvX; vy = pvY; vz = pvZ;
      // the spring and its damper: at rest the wheel is DROOP in, under a quarter of the weight
      f = GRAV / DROOP * d - 11 * (vx * nx + vy * ny + vz * nz);
      if (d > 0.3) f += (d - 0.3) * 500;
      if (f < 0) f = 0;
      if (f > 90) f = 90;
      f = f * m / nw * h;
      // where the wheel points, and to its right
      cs = 1; sn = 0;
      if (u > 0) { cs = cosd(st); sn = sind(st); }
      fx = IFX[c] * cs + IRX[c] * sn; fy = IFY[c] * cs + IRY[c] * sn; fz = IFZ[c] * cs + IRZ[c] * sn;
      k = fx * nx + fy * ny + fz * nz; fx -= nx * k; fy -= ny * k; fz -= nz * k;
      k = 1 / Math.sqrt(fx * fx + fy * fy + fz * fz + 0.000001); fx = fx * k; fy = fy * k; fz = fz * k;
      sx = fy * nz - fz * ny; sy = fz * nx - fx * nz; sz = fx * ny - fy * nx;
      js = 0 - (vx * sx + vy * sy + vz * sz) * m / nw * 0.85; jl = a; lim = mu * f;
      // (the hand brake: the back wheels stand still and slide)
      if (hb == 1 && u < 0) { jl = 0 - (vx * fx + vy * fy + vz * fz) * m / nw * 0.6; lim = lim * 0.62; }
      k = Math.sqrt(js * js + jl * jl);
      if (k > lim) { k = lim / k; js = js * k; jl = jl * k; }
      push(c, x, y, z, nx * f, ny * f, nz * f);
      // (the tyres' pull is taken to act a little higher up than it does: fewer cars on their roofs)
      k = g * 0.62;
      push(c, x + IUX[c] * k, y + IUY[c] * k, z + IUZ[c] * k, sx * js + fx * jl, sy * js + fy * jl, sz * js + fz * jl);
    }
    i++;
  }
  VWN[c] = on;
  if (nw == 2 && VKD[c] != CK_FREE) {
    // a rider keeps it up: leaning into the bend as the bend asks
    k = 0 - wU * vf / GRAV;
    if (k > 1) k = 1;
    if (k < -1) k = -1;
    if (on == 0) k = VSR[c] * 0.3;
    // (how far to the right it leans now: its right side points down)
    turnBy(c, ((k + IRY[c]) * 95 - wF * 15) * h, 0, 0);
  } else if (on == 0 && c == plCar && ty != T_PLANE) {
    // in the air: A D roll it, S lifts its nose, W lowers it a little; let go it comes down nose along its way
    k = 0 - thr * 2.4;
    if (thr >= 0) k = (VVY[c] / (tgSp + 4) - IFY[c] - thr * 0.15) * 4 - wR * 1.5;
    turnBy(c, (VSR[c] * 2.8 - wF * 0.4) * h, 0, k * h);
  }
  if (on > 0) { k = 1 - 0.9 * h; WX[c] = WX[c] * k; WY[c] = WY[c] * k; WZ[c] = WZ[c] * k; }
}
// turning body c towards a spin about its own axes, g: how quickly
function spinTo(ac, af, au, ar, ag) { turnBy(ac, (af - wF) * ag, (au - wU) * ag, (ar - wR) * ag); }
// a helicopter: it tilts the way it is to go, and its rotor pulls it there
function heliFly(ac, ah) {
  let c = ac * 1, h = ah * 1, thr = VTH[c], ste = VSR[c], up = VHB[c], cs = ICS[c], sn = ISN[c], k = 0.24;
  floorAt(IX[c], IZ[c], IY[c]);
  if (c != plCar) { up = 0; if (IY[c] > flY + 0.4) up = -1; }
  if (VHP[c] > 0 && (c == plCar || up < 0)) {
    // (on its skids the rotor idles)
    if (up <= 0 && IY[c] < flY + 0.12) spinTo(c, 0, 0 - ste * 0.4, 0, 3 * h);
    else {
      if (thr == 0) k = 0.7;
      VVX[c] += (cs * thr * 24 - VVX[c] * k) * h; VVZ[c] += (sn * thr * 24 - VVZ[c] * k) * h;
      // up and down: towards 16 m/s either way, or to a hover
      // (near the ground it comes down slowly)
      k = up * 16;
      if (up < 0 && IY[c] - flY < 20) k = -1.2 - (IY[c] - flY) * 0.74;
      VVY[c] += (GRAV + (k - VVY[c]) * 2.2) * h;
      if (IY[c] > 800 && VVY[c] > 0) VVY[c] = 0;
      // nose down to go forward, over to the side in a bend
      spinTo(c, (ste * (0.06 + Math.abs(vF) * 0.006) + IRY[c]) * 5, 0 - ste * 1.48, (0 - thr * 0.2 - vF * 0.0022 - IFY[c]) * 5, 6 * h);
    }
  }
}
// an aeroplane: the wings carry it once it is fast enough; Space and Shift lift and lower the nose
function planeFly(ac, ah) {
  let c = ac * 1, h = ah * 1, thr = VTH[c], ste = VSR[c], up = VHB[c], al = 0, l = 0, k = 0, q = vF / 26, bank = 0 - IRY[c], a = 0, air = 0;
  if (VWN[c] == 0) air = 1;
  if (VHP[c] > 0 && c == plCar && thr >= 0) { a = thr; if (thr == 0 && air == 1) a = 0.42; a = a * 22 * (1 - vF / 170); }
  if (thr < 0 && air == 1) a -= vF * 0.12;
  if (vF > 1) al = (0 - vU) / vF;
  // the wings' lift grows with the angle they meet the air at - until it is too steep, and they stall
  k = al;
  if (k > 0.3) { k = 0.75 - al * 1.5; if (k < 0) k = 0; }
  if (k < -0.2) k = -0.2;
  l = 0.022 * vF * Math.abs(vF) * (0.13 + 4.6 * k);
  if (l > 45) l = 45;
  if (l < -25) l = -25;
  goBy(c, (a - vF * Math.abs(vF) * (0.0011 + 0.02 * al * al)) * h, l * h, 0 - vR * 1.6 * h);
  // the rudders bite as the air goes by
  if (q > 1) q = 1;
  if (q > 0.1) {
    if (VWN[c] < 2) {
      // (A D: how far it leans; let go it rights itself. It turns the way it leans)
      k = (ste * 0.9 - bank) * 2.6;
      if (IUY[c] < 0) { l = 2; if (k < 0) l = -2; k = l; }
      l = up * 0.95 + (0.02 - IFY[c] * 0.35) * (1 - Math.abs(up)) + Math.abs(bank) * GRAV / (vF + 8) * 0.5;
      if (al > 0.28 && l > 0) l = -0.4;
      spinTo(c, k, 0 - GRAV * bank / (vF + 6) * 1.1, l, 4.5 * q * h);
    } else spinTo(c, 0, wU, up * 0.7 * q, 5 * q * h);
  }
}
// a boat: the water carries its bottom at four places; the screw pushes and steers only under water
function boatFloat(ac, ah) {
  let c = ac * 1, h = ah * 1, i = 0, u = 0, p = 0, x = 0, y = 0, z = 0, d = 0, n = 0, vf = vF, k = 0, thr = VTH[c];
  while (i < 4) {
    u = 1.9; if (i > 1) u = -2.1;
    p = 0.72; if (mod(i, 2) == 1) p = -0.72;
    x = IX[c] + IFX[c] * u + IRX[c] * p; y = IY[c] + IFY[c] * u + IRY[c] * p + 0.1; z = IZ[c] + IFZ[c] * u + IRZ[c] * p;
    k = gndY(x, z);
    d = 0.05 * sind(x * 24 + wt * 62) + 0.045 * sind(z * 29 - wt * 77) - y;
    if (gnW == 1 && d > 0) {
      n++;
      if (d > 1) d = 1;
      velAt(c, x, y, z);
      push(c, x, y, z, 0, (d / 0.34 * GRAV - pvY * 3.4) * PKM[T_BOAT] * 0.25 * h, 0);
    }
    i++;
  }
  VWN[c] = n;
  if (n > 1) {
    if (VHP[c] <= 0 || VKD[c] == CK_FREE) thr = 0;
    k = thr * 7.5 * (1 - vf / 27) - vf * 0.16;
    if (thr < 0) k = thr * 4 - vf * 0.6;
    goBy(c, k * h, 0, 0 - vR * 1.9 * h);
    // it turns the faster the more water runs past it; it leans into the bend, its nose comes up as it runs
    u = 0;
    if (VKD[c] != CK_FREE) u = VSR[c] * (0.35 * Math.abs(thr) + vf * 0.045);
    spinTo(c, (VSR[c] * vf * 0.012 + IRY[c]) * 3, 0 - u, (vf * 0.0032 - IFY[c]) * 3, 2.4 * h);
  }
}
function bodyForce(ab, ah) {
  let b = ab * 1, h = ah * 1, k = BKI[b], s = 0, d = 0.5, e = PKY[k];
  VVY[b] -= GRAV * h;
  if (k <= NTY) {
    own(b); d = 0;
    if (k == T_HELI) heliFly(b, h);
    else if (k == T_BOAT) boatFloat(b, h);
    else { if (k == T_PLANE) planeFly(b, h); wheels(b, h); }
  }
  // in the water: it is carried (how well: PKB) and held back
  if (BY[b] < e && k != T_BOAT) {
    s = gndY(BX[b], BZ[b]); s = 0;
    if (gnW == 1) {
      if (e > 0.6) e = 0.6;
      s = (e - BY[b]) / (2 * e);
      if (s < 0) s = 0;
      if (s > 1) s = 1;
      VVY[b] += GRAV * PKB[k] * s * h; d += 2.2 * s;
    }
  }
  d = 1 - d * h; WX[b] = WX[b] * d; WY[b] = WY[b] * d; WZ[b] = WZ[b] * d;
  d = 1 - (2.2 * s + 0.06) * h;
  if (k > NTY || s > 0) { VVX[b] = VVX[b] * d; VVY[b] = VVY[b] * d; VVZ[b] = VVZ[b] * d; }
}
// one part of a step for all: moved, turned, and asleep once they have lain still for a while
function bodyMove(ah) {
  let h = ah * 1, i = 1, b = 0, k = 0, x = 0, y = 0, z = 0, wx = 0, wy = 0, wz = 0, l = 0, g = 0;
  while (i <= nB) {
    b = BL[i];
    if (BON[b] == 1) {
      k = BKI[b];
      l = VVX[b] * VVX[b] + VVY[b] * VVY[b] + VVZ[b] * VVZ[b]; g = WX[b] * WX[b] + WY[b] * WY[b] + WZ[b] * WZ[b];
      if (l < 0.02 && g < 0.03) BSL[b] += h; else BSL[b] = 0;
      // (nothing goes faster than 120 m/s or turns faster than 14 radians a second)
      if (l > 14400) { l = 120 / Math.sqrt(l); VVX[b] = VVX[b] * l; VVY[b] = VVY[b] * l; VVZ[b] = VVZ[b] * l; }
      if (g > 200) { g = Math.sqrt(200 / g); WX[b] = WX[b] * g; WY[b] = WY[b] * g; WZ[b] = WZ[b] * g; }
      BX[b] += VVX[b] * h; BY[b] += VVY[b] * h; BZ[b] += VVZ[b] * h;
      // its axes turn with it; then they are made square to each other again
      wx = WX[b] * h; wy = WY[b] * h; wz = WZ[b] * h;
      x = IUX[b] + wy * IUZ[b] - wz * IUY[b]; y = IUY[b] + wz * IUX[b] - wx * IUZ[b]; z = IUZ[b] + wx * IUY[b] - wy * IUX[b];
      l = 1 / Math.sqrt(x * x + y * y + z * z); x = x * l; y = y * l; z = z * l;
      IRX[b] += wy * IRZ[b] - wz * IRY[b]; g = IRY[b] + wz * IRX[b] - wx * IRZ[b]; wz = IRZ[b] + wx * IRY[b] - wy * IRX[b]; wx = IRX[b]; wy = g;
      l = wx * x + wy * y + wz * z; wx -= x * l; wy -= y * l; wz -= z * l;
      l = 1 / Math.sqrt(wx * wx + wy * wy + wz * wz); wx = wx * l; wy = wy * l; wz = wz * l;
      IUX[b] = x; IUY[b] = y; IUZ[b] = z; IRX[b] = wx; IRY[b] = wy; IRZ[b] = wz;
      IFX[b] = y * wz - z * wy; IFY[b] = z * wx - x * wz; IFZ[b] = x * wy - y * wx;
      g = PKG[k];
      IX[b] = BX[b] - x * g; IY[b] = BY[b] - y * g; IZ[b] = BZ[b] - z * g;
      if (BSL[b] > 0.5) {
        if (b > NCAR) BON[b] = 2;
        else if (VKD[b] == CK_FREE && k != T_BOAT && (VWN[b] > 0 || y < 0.5 || k == T_HELI)) { BON[b] = 2; VAW[b] = 0; }
        if (BON[b] == 2) heavy(b, 0);
      }
    }
    i++;
  }
}

function clampW(ax) {
  let x = ax * 1;
  if (x < 2) x = 2;
  if (x > WORLD - 2) x = WORLD - 2;
  return x;
}
function physStep(adt) {
  let dt = adt * 1, n = Math.floor(dt / 0.0125) + 1, s = 0, c = 1, i = 0, d = 0, x = 0, z = 0;
  phH = dt / n; nB = 0;
  while (c <= NCAR) {
    if (BON[c] != 0 || VNR[c] == 1) {
      x = IX[c] - tgX; z = IZ[c] - tgZ;
      if (IMS[c] > 0 && x * x + z * z < PHR * PHR) {
        // (placed or turned by somebody else since)
        if (VYAW[c] != LYW[c]) bodyUp(c);
        BON[c] = 1;
        if (VKD[c] == CK_FREE && VAW[c] == 0) BON[c] = 2;
        else VGR[c] = gripAt(IX[c], IZ[c], VTY[c]);
        IY[c] = VY[c];
        bodyIn(c, VTY[c]);
      } else if (BON[c] != 0) {
        // (left behind: on its wheels again and back on the rails, or a wreck where it lies)
        BON[c] = 0;
        if (IUY[c] > 0.6 || VKD[c] != CK_FREE) bodyUp(c);
      }
    }
    c++;
  }
  c = 1;
  while (c <= NPR) {
    if (PLO[c] > 0 && BON[I_PR0 + c] != 3) bodyIn(I_PR0 + c, NTY + LOK[PLO[c]]);
    c++;
  }
  while (s < n) {
    nC = 0; i = 1; phAlt = 1 - phAlt;
    while (i <= nB) {
      c = BL[i];
      if (BON[c] == 1) { bodyForce(c, phH); bodyWorld(c); }
      i++;
    }
    bodyPairs();
    solve();
    bodyMove(phH);
    s++;
  }
  // what the rest of the game reads
  i = 1;
  while (i <= nB) {
    c = BL[i];
    ITL[c] = 0;
    if (IUY[c] < 0.99996) ITL[c] = 1;
    d = Math.sqrt(IFX[c] * IFX[c] + IFZ[c] * IFZ[c]);
    if (d > 0.1) { ICS[c] = IFX[c] / d; ISN[c] = IFZ[c] / d; VYAW[c] += angDiff(ang(IFX[c], IFZ[c]), VYAW[c]); }
    LYW[c] = VYAW[c]; IX[c] = clampW(IX[c]); IZ[c] = clampW(IZ[c]);
    if (c <= NCAR) {
      VY[c] = IY[c]; own(c); VSP[c] = vF;
      if (IUY[c] < 0.4 && VWN[c] < 2) VFL[c] += dt; else VFL[c] = 0;
      // (a driver whose car lies on its roof gets out and leaves it)
      if (VFL[c] > 3 && (VKD[c] == CK_TRAF || VKD[c] == CK_POL)) { VKD[c] = CK_FREE; VPU[c] = 0; pedEject(IX[c] + ISN[c] * 2, IZ[c] - ICS[c] * 2, ISN[c], 0 - ICS[c]); }
    }
    i++;
  }
}
