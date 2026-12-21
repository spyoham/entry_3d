// ============================================================
// The cars: how one drives, what happens when it meets something, and who drives the others.
//
// A car's number is its instance's (1 to NCAR): its place is IX, IZ and its heading's cosine and
// sine are ICS, ISN. The V.. lists hold the rest. A car is a few circles in a row for everything
// that can be in its way (TYN of them, TYR across their half, the outermost TYO from the middle).
//
//   kind (VKD)  0 nobody's (parked or left standing)   1 traffic   2 police   3 the player's   4 not there
//   numbers     1 .. NPARK parked ones, then NTRAF of the traffic, NPOL police, NSPC that have
//               their own places (two helicopters, three two-wheelers: heli.js), 2 for the jobs
// A motorbike and a bicycle are cars with two wheels: the mesh with a rider (TYM2) while somebody
// rides one. A helicopter (heli.js) is as high as VY says.
// ============================================================
const T_SPORT = 1, T_SALOON = 2, T_TAXI = 3, T_POLICE = 4, T_VAN = 5, T_LORRY = 6, T_BUS = 7, T_BIKE = 8, T_CYCLE = 9, T_HELI = 10;
const NSPC = 5;
const CK_FREE = 0, CK_TRAF = 1, CK_POL = 2, CK_PLAY = 3, CK_NONE = 4;
const NPARK = 64, NTRAF = 40, NPOL = 6;
const C_TRAF0 = NPARK, C_POL0 = NPARK + NTRAF, C_X0 = NPARK + NTRAF + NPOL, C_S1 = NCAR - 1, C_S2 = NCAR;

// a kind of car: its mesh; how hard it pulls (m/s2); its top speed (m/s); its tyres' grip; its weight
// (a saloon is about 1); from axle to axle; how far behind it and how high the eye follows
let TYM = [MESH_SPORT, MESH_SALOON, MESH_TAXI, MESH_POLICE, MESH_VAN, MESH_LORRY, MESH_BUS, MESH_BIKE, MESH_CYCLE, MESH_HELI];
let TYM2 = [0, 0, 0, 0, 0, 0, 0, MESH_BIKER, MESH_CYCLER, 0];
let TYA = [9.5, 6, 6.2, 8.8, 4.6, 3.6, 3, 12.5, 3.4, 9];
let TYV = [52, 42, 43, 50, 35, 29, 26, 56, 11.5, 55];
let TYG = [9.5, 8, 8, 9, 7, 6.5, 6, 10, 9, 5];
let TYW = [1, 1.1, 1.1, 1.25, 1.6, 3, 5, 0.3, 0.12, 2.5];
let TYB = [2.6, 2.7, 2.7, 2.7, 2.95, 4, 6.2, 1.45, 1.08, 4];
let TYC = [6.2, 6.4, 6.4, 6.4, 7.6, 10, 14.5, 5, 4.6, 13];
let TYK = [1.2, 1.45, 1.5, 1.5, 1.9, 2.6, 2.9, 1.4, 1.45, 2.7];
// (worked out from the meshes when the work starts: half its length, the circles)
let TYL = [], TYR = [], TYO = [], TYN = [];
let TYNM = ['스포츠카', '승용차', '택시', '경찰차', '승합차', '화물차', '버스', '오토바이', '자전거', '헬리콥터'];

let VYAW = [], VVX = [], VVZ = [], VSTE = [], VHP = [], VKD = [], VTY = [], VSP = [], VAW = [];
// how high it is (a car: 0) and how fast it rises
let VY = [], VVY = [];
// burning: the seconds until it blows up (0: not burning, -1: burnt out; fx.js)
let VBT = [];
// who drives the others: the direction it follows, the crossing it heads for, the turn it will take
// there (0 on, 1 right, 2 back, 3 left), its cruising speed, how fast what is in its way lets it go,
// how long it has been held up, knocked about, stuck, backing; police: 1 after the player, 1 steering straight at him
let VDR = [], VNI = [], VNJ = [], VTN = [], VTV = [], VOB = [], VBLK = [], VKO = [], VSTK = [], VREV = [], VPU = [], VMD = [];
// the cars near the player (the only ones that can run into each other): NRC[1 .. nNear], VNR 1 for each
let NRC = [], VNR = [];
// how far from the street's middle the car drives (its lane), and how far it wants to (on a
// boulevard: LANE or LANE2); VLB 1: another car is beside it on that side
let VLN = [], VLW = [], VLB = [];
let nNear = 0;
// the player's place and speed, for those who are after him
let tgX = 0, tgZ = 0, tgVX = 0, tgVZ = 0, tgSp = 0;
// what happened in this step: the hardest knock the player's car took (m/s), and the hardest any car gave another
let evCrash = 0, evPolHit = 0, evCarHit = 0;
let spOk = 0;

function carsInit() {
  let c = 1, t = 1, m = 0, r = 0, o = 0;
  while (t <= 10) {
    m = TYM[t];
    r = MLZ[m] + 0.04; o = MLX[m] - r;
    // (a helicopter: its cabin and skids, without the tail)
    if (t == T_HELI) { TYL.push(2.2); r = 1.2; o = 1.3; }
    else TYL.push(MLX[m] * 1);
    TYR.push(r); TYO.push(o);
    if (o > r * 1.7) TYN.push(5); else TYN.push(3);
    t++;
  }
  while (c <= NCAR) {
    VYAW.push(0); VVX.push(0); VVZ.push(0); VSTE.push(0); VHP.push(100); VKD.push(CK_NONE); VTY.push(T_SALOON); VSP.push(0); VAW.push(0);
    VDR.push(0); VNI.push(1); VNJ.push(1); VTN.push(0); VTV.push(10); VOB.push(99); VBLK.push(0); VKO.push(0); VSTK.push(0); VREV.push(0); VPU.push(0); VMD.push(0);
    NRC.push(0); VNR.push(0); VY.push(0); VVY.push(0); VBT.push(0);
    VLN.push(LANE); VLW.push(LANE); VLB.push(0);
    c++;
  }
}

function carPlace(ac, ax, az, ayaw, atype, akind, astyle) {
  let c = ac * 1, ty = atype * 1, yw = ayaw * 1;
  IX[c] = ax * 1; IY[c] = 0; IZ[c] = az * 1; ICS[c] = cosd(yw); ISN[c] = sind(yw); ISC[c] = 1; IIS[c] = 1;
  IMS[c] = TYM[ty]; IST[c] = astyle * 1; IDM[c] = 1; VY[c] = 0; VVY[c] = 0;
  if (TYM2[ty] > 0 && akind * 1 == CK_TRAF) IMS[c] = TYM2[ty];
  VYAW[c] = yw; VVX[c] = 0; VVZ[c] = 0; VSTE[c] = 0; VHP[c] = 100; VKD[c] = akind * 1; VTY[c] = ty; VSP[c] = 0; VAW[c] = 0;
  VOB[c] = 99; VBLK[c] = 0; VKO[c] = 0; VSTK[c] = 0; VREV[c] = 0; VPU[c] = 0; VMD[c] = 0; VBT[c] = 0;
}

function carHide(ac) {
  let c = ac * 1;
  IMS[c] = 0; VKD[c] = CK_NONE; VAW[c] = 0; VPU[c] = 0; VVX[c] = 0; VVZ[c] = 0; VSP[c] = 0;
}

// a kind of car for the traffic, and a paint for a kind
function rndType() {
  let r = rnd(), t = T_SALOON;
  if (r < 0.08) t = T_BIKE;
  if (r > 0.44) t = T_SPORT;
  if (r > 0.56) t = T_TAXI;
  if (r > 0.7) t = T_VAN;
  if (r > 0.83) t = T_LORRY;
  if (r > 0.93) t = T_BUS;
  return t;
}
function rndPaint(atype) {
  let t = atype * 1, s = ST_PAINT + Math.floor(rnd() * N_PAINT);
  if (t == T_TAXI) s = ST_PAINT + 1;
  if (t == T_POLICE) s = ST_PAINT + 2;
  if (t == T_BUS) { s = ST_PAINT + 7; if (rnd() < 0.5) s = ST_PAINT + 4; }
  if (t == T_LORRY) { s = ST_PAINT + 5; if (rnd() < 0.4) s = ST_PAINT + 6; }
  return s;
}

// how far the front wheels can turn at the speed v (degrees): no farther than the tyres hold
function M_LOCKDEG(o, v, ty) {
  o = 32;
  lk = TYG[ty] * 1.25 * TYB[ty] / (v * v + 0.01);
  if (lk < 0.62) o = atand(lk);
}

// One step of a car. thr: 1 full ahead .. -1 brake, then back; ste: -1 left .. 1 right; hb: 1 the hand brake
function carStep(ac, athr, aste, ahb, adt) {
  let c = ac * 1, thr = athr * 1, ste = aste * 1, hb = ahb * 1, dt = adt * 1;
  let ty = VTY[c], yw = VYAW[c], cs = ICS[c], sn = ISN[c];
  let vf = VVX[c] * cs + VVZ[c] * sn, vl = VVZ[c] * cs - VVX[c] * sn;
  let acc = TYA[ty], vmax = TYV[ty], grip = TYG[ty] * gripK, hp = VHP[c];
  let a = 0, k = 0, lk = 0, lock = 0, st = 0, yr = 0, ryh = 0, rxl = 0;
  // a knocked-about engine pulls less, a wrecked one not at all
  if (hp <= 0) { if (thr > 0) thr = 0; if (thr < 0 && vf < 0.5) thr = 0; }
  else if (hp < 45) { acc = acc * (0.45 + hp / 82); vmax = vmax * (0.6 + hp / 112); }
  if (thr > 0) {
    if (vf >= -0.5) { a = acc * thr * (1 - vf / vmax); if (a < 0) a = 0; }
    else a = 15 * thr;
  } else if (thr < 0) {
    if (vf > 0.5) a = 16 * thr * (0.4 + 0.6 * gripK);
    else { a = acc * 0.6 * thr * (1 + vf / (vmax * 0.28)); if (a > 0) a = 0; }
  }
  vf += a * dt;
  // the air and the wheels; with no foot on anything the engine holds it back as well
  k = 0.05 + 0.0005 * Math.abs(vf);
  if (thr == 0) k += 0.3;
  vf -= vf * k * dt;
  if (hb == 1) {
    if (vf > 0) { vf -= 10 * dt; if (vf < 0) vf = 0; }
    else { vf += 10 * dt; if (vf > 0) vf = 0; }
    grip = grip * 0.2;
  }
  M_LOCKDEG(lock, vf, ty);
  if (hb == 1) lock = lock * 1.9;
  st = VSTE[c];
  k = 9 * dt;
  if (k > 1) k = 1;
  st += (ste * lock - st) * k;
  VSTE[c] = st;
  yr = vf / TYB[ty] * tand(st) * 57.29578;
  yw += yr * dt;
  // sliding sideways dies away as the tyres hold (a fast slide more slowly)
  k = grip * dt;
  if (vl > 6 || vl < -6) k = k * 0.5;
  if (k > 1) k = 1;
  vl -= vl * k;
  VVX[c] = vf * cs - vl * sn; VVZ[c] = vf * sn + vl * cs;
  IX[c] += VVX[c] * dt; IZ[c] += VVZ[c] * dt;
  VYAW[c] = yw; ICS[c] = cosd(yw); ISN[c] = sind(yw);
  VSP[c] = vf;
  // up a bridge and down again (the car the player drives: driveStep)
  if (c != plCar) {
    M_ROADY(k, IX[c], IZ[c], VY[c]);
    VY[c] = k; IY[c] = k;
  }
}

// what a knock of `imp` m/s does to car c
function carHurt(ac, aimp) {
  let c = ac * 1, imp = aimp * 1, hp = VHP[c];
  if (imp > 2.5) {
    hp -= (imp - 2.5) * 2.1;
    if (hp < 0) hp = 0;
    VHP[c] = hp;
    IDM[c] = 0.3 + 0.7 * hp / 100;
  }
}

// A car against what stands in the town: pushed out, turned by a push off its middle, and what
// of its speed went into the wall is lost.
function carWorld(ac) {
  let c = ac * 1, ty = VTY[c], n = TYN[ty], r = TYR[ty], o = TYO[ty], cs = ICS[c], sn = ISN[c];
  let k = 0, off = 0, px = 0, pz = 0, dx = 0, dz = 0, lat = 0, turn = 0, vn = 0, imp = 0, ry = 0, ryh = 0, rxl = 0;
  while (k < n) {
    off = o * (2 * k / (n - 1) - 1);
    px = IX[c] + cs * off; pz = IZ[c] + sn * off;
    // (as high as the road is under this end of it: a long car's nose is on the bridge before its middle is)
    M_ROADY(ry, px, pz, VY[c]);
    if (ry < VY[c]) ry = VY[c];
    hwSl = 0.6;
    hitWorld(px, pz, r, ry + 1.5, ry + 0.25);
    hwSl = 0;
    if (hwHit == 1) {
      dx = hwX - px; dz = hwZ - pz;
      IX[c] += dx; IZ[c] += dz;
      lat = dz * cs - dx * sn;
      turn += lat * off * 9;
      vn = VVX[c] * hwNX + VVZ[c] * hwNZ;
      if (vn < 0) {
        VVX[c] -= 1.15 * vn * hwNX; VVZ[c] -= 1.15 * vn * hwNZ;
        VVX[c] = VVX[c] * 0.96; VVZ[c] = VVZ[c] * 0.96;
        if (0 - vn > imp) imp = 0 - vn;
      }
    }
    k++;
  }
  if (turn != 0) {
    if (turn > 10) turn = 10;
    if (turn < -10) turn = -10;
    VYAW[c] += turn; ICS[c] = cosd(VYAW[c]); ISN[c] = sind(VYAW[c]);
  }
  if (imp > 2.5) {
    carHurt(c, imp);
    if (VKD[c] == CK_PLAY) { if (imp > evCrash) evCrash = imp; }
    else if (VKO[c] < 0.6) VKO[c] = 0.6;
  }
}

// Two cars: do any of their circles overlap? Then they are pushed apart (the lighter one more),
// trade what speed they had towards each other, and both are knocked.
function carPair(aa, ab) {
  let a = aa * 1, b = ab * 1, ta = VTY[a], tb = VTY[b];
  let na = TYN[ta], nb = TYN[tb], ra = TYR[ta], rb = TYR[tb], oa = TYO[ta], ob = TYO[tb];
  let ka = 0, kb = 0, fa = 0, fb = 0, ax = 0, az = 0, bx = 0, bz = 0, dx = 0, dz = 0, d2 = 0, d = 0, m = ra + rb, m2 = m * m;
  let best = 0, nx = 0, nz = 0, ha = 0, hb = 0, wa = 0, wb = 0, rel = 0, j = 0, lat = 0, ma = TYW[ta], mb = TYW[tb];
  while (ka < na) {
    fa = oa * (2 * ka / (na - 1) - 1);
    ax = IX[a] + ICS[a] * fa; az = IZ[a] + ISN[a] * fa;
    kb = 0;
    while (kb < nb) {
      fb = ob * (2 * kb / (nb - 1) - 1);
      bx = IX[b] + ICS[b] * fb; bz = IZ[b] + ISN[b] * fb;
      dx = ax - bx; dz = az - bz; d2 = dx * dx + dz * dz;
      if (d2 < m2 && d2 > 0.0001) {
        d = Math.sqrt(d2);
        if (m - d > best) { best = m - d; nx = dx / d; nz = dz / d; ha = fa; hb = fb; }
      }
      kb++;
    }
    ka++;
  }
  if (best > 0) {
    // (a parked car with its brake on is harder to shove)
    if (VAW[a] == 0) ma = ma * 1.6;
    if (VAW[b] == 0) mb = mb * 1.6;
    wa = mb / (ma + mb); wb = ma / (ma + mb);
    IX[a] += nx * best * wa; IZ[a] += nz * best * wa;
    IX[b] -= nx * best * wb; IZ[b] -= nz * best * wb;
    rel = (VVX[a] - VVX[b]) * nx + (VVZ[a] - VVZ[b]) * nz;
    if (rel < 0) {
      j = 0 - 1.25 * rel / (1 / ma + 1 / mb);
      VVX[a] += j / ma * nx; VVZ[a] += j / ma * nz;
      VVX[b] -= j / mb * nx; VVZ[b] -= j / mb * nz;
      rel = 0 - rel;
      carHurt(a, rel * wa * 1.6); carHurt(b, rel * wb * 1.6);
      if (rel > 2) {
        if (VKD[a] == CK_PLAY || VKD[b] == CK_PLAY) {
          if (rel > evCrash) evCrash = rel;
          if (VKD[a] == CK_POL || VKD[b] == CK_POL) { if (rel > evPolHit) evPolHit = rel; }
          else if (VKD[a] == CK_TRAF || VKD[b] == CK_TRAF) { if (rel > evCarHit) evCarHit = rel; }
        }
        if (VKD[a] != CK_PLAY) { if (VKO[a] < 0.5 + rel * 0.12) VKO[a] = 0.5 + rel * 0.12; }
        if (VKD[b] != CK_PLAY) { if (VKO[b] < 0.5 + rel * 0.12) VKO[b] = 0.5 + rel * 0.12; }
      }
    }
    // a push off the middle turns a car
    lat = nz * ICS[a] - nx * ISN[a];
    lat = lat * ha * best * 9 * wa;
    if (lat > 8) lat = 8;
    if (lat < -8) lat = -8;
    VYAW[a] += lat; ICS[a] = cosd(VYAW[a]); ISN[a] = sind(VYAW[a]);
    lat = nx * ISN[b] - nz * ICS[b];
    lat = lat * hb * best * 9 * wb;
    if (lat > 8) lat = 8;
    if (lat < -8) lat = -8;
    VYAW[b] += lat; ICS[b] = cosd(VYAW[b]); ISN[b] = sind(VYAW[b]);
    VAW[a] = 1; VAW[b] = 1;
  }
}

// the cars near (ax, az), and all pairs of them that are close enough to touch
function nearCars(ax, az) {
  let x = ax * 1, z = az * 1, c = 1, n = 0, dx = 0, dz = 0;
  while (c <= NCAR) {
    VNR[c] = 0;
    if (VKD[c] != CK_NONE) {
      dx = IX[c] - x; dz = IZ[c] - z;
      if (dx < 140 && dx > -140 && dz < 140 && dz > -140) { n++; NRC[n] = c; VNR[c] = 1; }
    }
    c++;
  }
  nNear = n;
}
function carPairs() {
  let i = 1, j = 0, a = 0, b = 0, dx = 0, dz = 0;
  while (i <= nNear) {
    a = NRC[i];
    j = i + 1;
    while (j <= nNear) {
      b = NRC[j];
      if (VAW[a] == 1 || VAW[b] == 1) {
        dx = IX[b] - IX[a]; dz = IZ[b] - IZ[a];
        if (dx < 9.5 && dx > -9.5 && dz < 9.5 && dz > -9.5 && Math.abs(VY[a] - VY[b]) < 2.4) carPair(a, b);
      }
      j++;
    }
    i++;
  }
}

// ---------------- who drives the others ----------------
// the turn a car will take at the crossing it heads for
function aiPlan(ac) {
  let c = ac * 1, d = VDR[c], qi = VNI[c], qj = VNJ[c], turn = 0, r = rnd();
  let okS = 0, okR = 0, okL = 0, e = 0, a = 0, b = 0, best = 0, cost = 0, cl = 0, w = LANE;
  a = qi + DXV[d + 1]; b = qj + DZV[d + 1];
  if (a >= 1 && a <= 9 && b >= 1 && b <= 9) okS = 1;
  e = mod(d + 1, 4); a = qi + DXV[e + 1]; b = qj + DZV[e + 1];
  if (a >= 1 && a <= 9 && b >= 1 && b <= 9) okR = 1;
  e = mod(d + 3, 4); a = qi + DXV[e + 1]; b = qj + DZV[e + 1];
  if (a >= 1 && a <= 9 && b >= 1 && b <= 9) okL = 1;
  // (where the road over the canal passes over a street nobody turns: there is no way from one to the other)
  if (qi == 7 && (qj == 3 || qj == 4)) { okR = 0; okL = 0; }
  if (VPU[c] == 1) {
    // after the player: the way whose next crossing is nearest to him (back only when the others are much worse)
    a = qi - DXV[d + 1]; b = qj - DZV[d + 1];
    best = Math.abs(a * PITCH - tgX) + Math.abs(b * PITCH - tgZ) + 170; turn = 2;
    if (okS == 1) {
      cost = Math.abs((qi + DXV[d + 1]) * PITCH - tgX) + Math.abs((qj + DZV[d + 1]) * PITCH - tgZ) - 12;
      if (cost < best) { best = cost; turn = 0; }
    }
    if (okR == 1) {
      e = mod(d + 1, 4);
      cost = Math.abs((qi + DXV[e + 1]) * PITCH - tgX) + Math.abs((qj + DZV[e + 1]) * PITCH - tgZ);
      if (cost < best) { best = cost; turn = 1; }
    }
    if (okL == 1) {
      e = mod(d + 3, 4);
      cost = Math.abs((qi + DXV[e + 1]) * PITCH - tgX) + Math.abs((qj + DZV[e + 1]) * PITCH - tgZ);
      if (cost < best) { best = cost; turn = 3; }
    }
  } else if (okS == 1) {
    if (okR == 1 && r < 0.34 && VTY[c] != T_BUS) turn = 1;
  } else if (okR == 1 && okL == 1) {
    turn = 1;
    if (r < 0.5) turn = 3;
  } else if (okR == 1) turn = 1;
  else turn = 3;
  VTN[c] = turn;
  // its lane: on a boulevard the outer one to turn right from (and for a bus, and for every other
  // car that goes straight on), the inner one to turn left from
  if (mod(d, 2) == 0) cl = LCZ[qj + 1]; else cl = LCX[qi + 1];
  if (cl == 1) {
    if (turn == 1) w = LANE2;
    else if (turn == 0) { if (mod(c, 2) == 1 || VTY[c] == T_BUS) w = LANE2; }
  }
  VLW[c] = w;
}

// a car that left its lane (the police, after a chase): the lane nearest to where it is and heads
function aiSnap(ac) {
  let c = ac * 1, d = mod(Math.round(VYAW[c] / 90), 4), qi = 0, qj = 0;
  if (d == 0 || d == 2) {
    qj = Math.round(IZ[c] / PITCH);
    if (d == 0) qi = Math.floor(IX[c] / PITCH) + 1; else qi = Math.floor((IX[c] - 0.01) / PITCH);
  } else {
    qi = Math.round(IX[c] / PITCH);
    if (d == 1) qj = Math.floor(IZ[c] / PITCH) + 1; else qj = Math.floor((IZ[c] - 0.01) / PITCH);
  }
  if (qi < 1) qi = 1;
  if (qi > 9) qi = 9;
  if (qj < 1) qj = 1;
  if (qj > 9) qj = 9;
  VDR[c] = d; VNI[c] = qi; VNJ[c] = qj;
  aiPlan(c);
}

// What is in a car's way: how fast it may go so as to stop behind it (99: nothing) -> VOB
function aiScan(ac) {
  let c = ac * 1, ty = VTY[c], cs = ICS[c], sn = ISN[c], v = VSP[c], x = IX[c], z = IZ[c];
  let hl = TYL[ty], half = TYR[ty] + 0.4, look = 9 + v * v / 6.5, vo = 99, far = 0;
  let b = 1, dx = 0, dz = 0, ah = 0, sd = 0, c2 = 0, tb = 0, gap = 0, vb = 0, al = 0, k = 0, pu = VPU[c], lw = VLW[c] - VLN[c], blk = 0, y = VY[c];
  if (pu == 1) look = 6 + v * v / 14;
  far = look + 8;
  while (b <= NCAR) {
    if (b != c && VKD[b] != CK_NONE) {
      dx = IX[b] - x; dz = IZ[b] - z;
      if (dx < far && dx > 0 - far && dz < far && dz > 0 - far && Math.abs(VY[b] - y) < 2.4) {
        ah = dx * cs + dz * sn;
        // (somebody beside it, on the side of the lane it wants to move to)
        if (lw != 0 && ah < 8 && ah > -8) {
          sd = dz * cs - dx * sn;
          if (sd * lw > 0 && Math.abs(sd) < 5) blk = 1;
        }
        if (ah > 0.5) {
          sd = dz * cs - dx * sn;
          tb = VTY[b];
          c2 = Math.abs(ICS[b] * cs + ISN[b] * sn);
          // (how far it reaches across the way and along it, by how it stands)
          if (Math.abs(sd) < half + TYR[tb] * c2 + TYL[tb] * (1 - c2)) {
            gap = ah - hl - TYL[tb] * c2 - TYR[tb] * (1 - c2) - 1.3;
            if (gap < look) {
              if (pu == 1 && b == plCar) gap = look;
              else {
                vb = VVX[b] * cs + VVZ[b] * sn;
                if (vb < 0) vb = 0;
                al = 0;
                if (gap > 0.3) al = vb + Math.sqrt(5 * gap);
                if (al < vo) vo = al;
              }
            }
          }
        }
      }
    }
    b++;
  }
  // people (the player on foot is the last of them)
  if (pu == 0) {
    b = NCAR + 1;
    while (b <= I_PLAYER) {
      if (IMS[b] > 0) {
        dx = IX[b] - x; dz = IZ[b] - z;
        if (dx < look && dx > 0 - look && dz < look && dz > 0 - look && Math.abs(IY[b] - y) < 2.4) {
          ah = dx * cs + dz * sn;
          if (ah > 0.5 && ah < look) {
            sd = dz * cs - dx * sn;
            if (Math.abs(sd) < half + 0.7) {
              gap = ah - hl - 1.8;
              al = 0;
              if (gap > 0.3) al = Math.sqrt(5 * gap);
              if (al < vo) vo = al;
            }
          }
        }
      }
      b++;
    }
  }
  VOB[c] = vo; VLB[c] = blk;
}

// One step of a car that drives itself (traffic, and the police on patrol or after the player).
function aiDrive(ac, adt) {
  let c = ac * 1, dt = adt * 1;
  let ty = VTY[c], pu = VPU[c], d = VDR[c], qi = VNI[c], qj = VNJ[c], v = VSP[c], cs = ICS[c], sn = ISN[c], x = IX[c], z = IZ[c];
  let thr = 0, ste = 0, hb = 0, vt = 0, direct = 0, dist = 0, k = 0, tx = 0, tz = 0, dx = 0, dz = 0;
  let ux = 0, uz = 0, rx = 0, rz = 0, s = 0, turn = 0, sw = 0, la = 0, fwd = 0, lat = 0, lock = 0, lk = 0, sl = 0, sig = 0, sq = 0, slow = 0;
  let cn = 0, cl = 0, ln2 = LANE, hwc = 8, fly = 0;
  if (VKO[c] > 0) {
    // knocked about: the driver takes a moment
    VKO[c] -= dt;
    carStep(c, 0, 0, 0, dt);
  } else {
    if (pu == 1) {
      dx = tgX - x; dz = tgZ - z; dist = Math.sqrt(dx * dx + dz * dz);
      if (dist < 45) direct = 1;
      else if (dist < 230) {
        // the player is farther down this very street
        if (dz < 7 && dz > -7) { if (mod(z + 8, PITCH) < 16) direct = 1; }
        if (dx < 7 && dx > -7) { if (mod(x + 8, PITCH) < 16) direct = 1; }
      }
    }
    if (direct == 1) {
      // straight at where the player will be
      k = dist / 30;
      if (k > 1) k = 1;
      tx = tgX + tgVX * k; tz = tgZ + tgVZ * k;
      vt = TYV[ty] * (0.6 + 0.07 * heat);
      if (dist < 16) {
        vt = tgSp + 5;
        if (plCar == 0) { vt = 5; if (dist < 4.5) vt = 0; }
      }
      VMD[c] = 1;
    } else {
      if (VMD[c] == 1) { VMD[c] = 0; aiSnap(c); d = VDR[c]; qi = VNI[c]; qj = VNJ[c]; }
      ux = DXV[d + 1]; uz = DZV[d + 1];
      s = (qi * PITCH - x) * ux + (qj * PITCH - z) * uz;
      turn = VTN[c];
      // the street it is in (cl: its class), the one it comes to (cn; hwc: half its width)
      if (mod(d, 2) == 0) { cl = LCZ[qj + 1]; cn = LCX[qi + 1]; hwc = HWX[qi + 1]; }
      else { cl = LCX[qi + 1]; cn = LCZ[qj + 1]; hwc = HWZ[qj + 1]; }
      if (qi == 7 && (qj == 3 || qj == 4)) fly = 1;
      sw = 0; ln2 = LANE;
      // (to the right into a boulevard: into its outer lane)
      if (turn == 1) { if (cn == 1) ln2 = LANE2; sw = 7.1 + ln2 + (TYB[ty] - 2.7) * 1.2; }
      // (a long car begins its turn to the left earlier: it cannot turn as tightly)
      if (turn == 3) sw = 1 + (TYB[ty] - 2.7) * 1.6;
      if (turn == 2) sw = 5;
      if (s < sw) {
        // into the next street
        d = mod(d + turn, 4);
        ux = DXV[d + 1]; uz = DZV[d + 1];
        qi += ux; qj += uz;
        VDR[c] = d; VNI[c] = qi; VNJ[c] = qj;
        aiPlan(c);
        if (turn != 0) VLN[c] = ln2;
        turn = VTN[c];
        s = (qi * PITCH - x) * ux + (qj * PITCH - z) * uz;
        cl = cn; fly = 0;
        if (mod(d, 2) == 0) hwc = HWX[qi + 1]; else hwc = HWZ[qj + 1];
        if (qi == 7 && (qj == 3 || qj == 4)) fly = 1;
      }
      // from lane to lane, when nobody is beside it (and not while it still swings out of a turn)
      k = VLW[c] - VLN[c];
      if (k != 0 && VLB[c] == 0 && s < 80 && s > 24) {
        if (k > 1.2 * dt) k = 1.2 * dt;
        if (k < -1.2 * dt) k = -1.2 * dt;
        VLN[c] += k;
      }
      rx = 0 - uz; rz = ux;
      la = 5 + v * 0.55;
      tx = qi * PITCH - ux * (s - la) + rx * VLN[c]; tz = qj * PITCH - uz * (s - la) + rz * VLN[c];
      // (faster on a boulevard, slowly through a lane)
      vt = VTV[c];
      if (cl == 1) vt = vt * 1.3;
      if (cl == 2) vt = vt * 0.68;
      slow = 5.5;
      if (pu == 1) { vt = 20 + 2.5 * heat; slow = 9; }
      if (turn != 0 && s < 30) { if (vt > slow) vt = slow; }
      if (pu == 0 && fly == 0) {
        // the lights: stop with the nose at the line
        sl = s - hwc - 7.5;
        if (sl > -0.5 && sl < 45) {
          M_SIG(sig, mod(d, 2), mod(qi * 7 + qj * 11, 4));
          if (sig == 1) { if (sl < v * v / 8) sig = 0; }
          if (sig != 0) {
            k = 0;
            if (sl > 0.7) k = Math.sqrt(5 * sl);
            if (k < vt) vt = k;
          }
        }
      }
    }
    // what is in the way
    if (VOB[c] < vt) {
      vt = VOB[c];
      if (vt < 0.5 && v < 0.5) VBLK[c] += dt;
    } else if (VBLK[c] > 0) VBLK[c] -= dt;
    // (held up for long: it edges forward - two cars that each wait for the other would wait for ever)
    if (VBLK[c] > 5 + mod(c, 5)) {
      vt = 2.5;
      if (VBLK[c] > 8 + mod(c, 5)) VBLK[c] = 0;
    }
    // steering at (tx, tz)
    dx = tx - x; dz = tz - z;
    fwd = dx * cs + dz * sn; lat = dz * cs - dx * sn;
    M_LOCKDEG(lock, v, ty);
    if (fwd > 0.5) ste = atand(TYB[ty] * 2 * lat / (dx * dx + dz * dz)) / lock;
    else {
      ste = 1;
      if (lat < 0) ste = -1;
      if (vt > 4.5) vt = 4.5;
    }
    if (ste > 1) ste = 1;
    if (ste < -1) ste = -1;
    if (v < vt - 0.4) { thr = (vt - v) * 0.6 + 0.15; if (thr > 1) thr = 1; }
    else if (v > vt + 0.6) { thr = 0 - (v - vt) * 0.35 - 0.1; if (thr < -1) thr = -1; }
    if (vt < 0.3 && v < 0.6) { thr = 0; hb = 1; }
    // stuck against something: back a little, the wheels the other way
    if (VREV[c] > 0) { VREV[c] -= dt; thr = -0.7; ste = 0 - ste; hb = 0; }
    else if (vt > 2 && v < 0.6 && v > -0.6) {
      VSTK[c] += dt;
      if (VSTK[c] > 1.6) { VSTK[c] = 0; VREV[c] = 1.3; }
    } else VSTK[c] = 0;
    carStep(c, thr, ste, hb, dt);
  }
  if (VNR[c] == 1) carWorld(c);
}

// A car of the traffic (or a police car) put on a lane, between dmin and dmax metres from (ax, az)
// and not where it is seen along a street -> spOk (0: no such place was found this time)
function trafSpawn(ac, ax, az, admin, admax, atype, akind) {
  let c = ac * 1, x0 = ax * 1, z0 = az * 1, dmin = admin * 1, dmax = admax * 1, ty = atype * 1;
  let tries = 0, ok = 0, d = 0, qi = 0, qj = 0, s = 0, ux = 0, uz = 0, x = 0, z = 0, dx = 0, dz = 0, dd = 0, b = 0;
  let bi = Math.round(x0 / PITCH), bj = Math.round(z0 / PITCH);
  while (ok == 0 && tries < 8) {
    tries++;
    d = Math.floor(rnd() * 4);
    qi = bi + Math.floor(rnd() * 7) - 3; qj = bj + Math.floor(rnd() * 7) - 3;
    if (qi >= 1 && qi <= 9 && qj >= 1 && qj <= 9) {
      ux = DXV[d + 1]; uz = DZV[d + 1];
      s = 22 + rnd() * 50;
      // (the beach has no streets)
      if (qj == 9 && d == 3 && qi >= 3 && qi <= 7) s = 9000;
      x = qi * PITCH - ux * s - uz * LANE; z = qj * PITCH - uz * s + ux * LANE;
      dx = x - x0; dz = z - z0; dd = Math.sqrt(dx * dx + dz * dz);
      if (dd >= dmin && dd <= dmax) {
        ok = 1;
        // not down the street the player is on (unless far off)
        if (dd < 190) { if ((dx < 13 && dx > -13) || (dz < 13 && dz > -13)) ok = 0; }
        b = 1;
        while (b <= NCAR) {
          if (b != c && VKD[b] != CK_NONE) {
            dx = IX[b] - x; dz = IZ[b] - z;
            if (dx < 15 && dx > -15 && dz < 15 && dz > -15) ok = 0;
          }
          b++;
        }
      }
    }
  }
  if (ok == 1) {
    carPlace(c, x, z, d * 90, ty, akind, rndPaint(ty));
    VDR[c] = d; VNI[c] = qi; VNJ[c] = qj; VAW[c] = 1;
    VTV[c] = 9 + rnd() * 4.5;
    if (ty == T_BUS || ty == T_LORRY) VTV[c] = 8 + rnd() * 2.5;
    VVX[c] = ux * VTV[c] * 0.8; VVZ[c] = uz * VTV[c] * 0.8; VSP[c] = VTV[c] * 0.8;
    VLN[c] = LANE; VLB[c] = 0;
    VY[c] = roadY(x, z, 99); IY[c] = VY[c];
    aiPlan(c);
  }
  spOk = ok;
}

// the parked cars, once: at kerbs all over the town, none on a job's marker
function parkInit() {
  let c = 2, ok = 0, tries = 0, b = 0, k = 0, dx = 0, dz = 0, ty = 0;
  while (c <= NPARK) {
    ok = 0; tries = 0;
    while (ok == 0 && tries < 20) {
      tries++;
      rndKerb(480, 480, 0, 3000);
      ok = 1;
      // (the kerb ahead of the player's own car stays free: he pulls away without steering)
      if (rkZ > 483 && rkZ < 490 && rkX > 396 && rkX < 475) ok = 0;
      b = 1;
      while (b < c) {
        dx = IX[b] - rkX; dz = IZ[b] - rkZ;
        if (dx < 8 && dx > -8 && dz < 8 && dz > -8) ok = 0;
        b++;
      }
      k = 1;
      while (k <= JX.length) {
        dx = JX[k] - rkX; dz = JZ[k] - rkZ;
        if (dx < 12 && dx > -12 && dz < 12 && dz > -12) ok = 0;
        k++;
      }
    }
    ty = rndType();
    if (ty == T_BUS) ty = T_VAN;
    if (rnd() < 0.07) ty = T_CYCLE;
    // (two wheels stand close to the kerb)
    if (ty >= T_BIKE) { rkX += DZV[rkD + 1] * 0.9; rkZ -= DXV[rkD + 1] * 0.9; }
    carPlace(c, rkX, rkZ, rkD * 90, ty, CK_FREE, rndPaint(ty));
    c++;
  }
}

// All cars, one step. (The player's own car is stepped by the player: player.js.)
function carsStep(adt, aframe) {
  let dt = adt * 1, fr = aframe * 1, c = 1, k = 0, v2 = 0, dx = 0, dz = 0;
  while (c <= NCAR) {
    k = VKD[c];
    if (k == CK_TRAF || k == CK_POL) {
      if (mod(c + fr, 2) == 0) aiScan(c);
      aiDrive(c, dt);
    } else if (k == CK_FREE && VAW[c] == 1) {
      // left standing: it rolls to a stop
      carStep(c, 0, 0, 1, dt);
      if (VNR[c] == 1) carWorld(c);
      v2 = VVX[c] * VVX[c] + VVZ[c] * VVZ[c];
      if (v2 < 0.01) { VVX[c] = 0; VVZ[c] = 0; VSP[c] = 0; VAW[c] = 0; }
    }
    c++;
  }
  // the traffic that has fallen far behind comes back in near the player
  k = 0;
  while (k < 3) {
    c = C_TRAF0 + 1 + mod(fr * 3 + k, NTRAF);
    if (VKD[c] == CK_TRAF) {
      dx = IX[c] - tgX; dz = IZ[c] - tgZ;
      if (dx * dx + dz * dz > 96100 || VBLK[c] > 30) {
        v2 = rndType();
        trafSpawn(c, tgX, tgZ, 110, 270, v2, CK_TRAF);
      }
    } else if (VKD[c] == CK_NONE) {
      v2 = rndType();
      trafSpawn(c, tgX, tgZ, 110, 270, v2, CK_TRAF);
    }
    k++;
  }
}
