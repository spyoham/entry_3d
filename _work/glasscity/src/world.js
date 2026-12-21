// ============================================================
// The game's world: what the streets are for a driver, what stands in the way, the beacons.
//
// The streets run along x = i * PITCH and z = j * PITCH. A crossing is (i, j), with i and j from
// 1 to 9 for those the traffic uses (the outermost lines are the walk along the sea wall).
// A direction is 0 east (+x), 1 south (+z), 2 west, 3 north; a car heading that way has turned
// direction * 90 degrees, and keeps to the right of the middle line: LANE metres from it.
// ============================================================
// (a boulevard has a second lane, LANE2 from the middle, and its kerb is farther out: KERB2)
const LANE = 2.2, KERB = 6.5, WALK = 11.4, LANE2 = 5.5, KERB2 = 8.9;
// by how much a slope may be higher than `lo` where hitWorld's circle is nearest to it and still
// not be a wall (a car's ends are higher up a ramp than its middle)
let hwSl = 0;
// east, south, west, north: the step along x and along z
let DXV = [1, 0, -1, 0], DZV = [0, 1, 0, -1];

// what hitWorld found: where the circle may be, which way it was pushed, how deep it was in, whether at all
let hwX = 0, hwZ = 0, hwNX = 0, hwNZ = 0, hwPen = 0, hwHit = 0;
// hwPond 1: the pond of the park is a wall (to cars), 0: it is not (to a swimmer)
let hwPond = 1;
// what floorAt found: the floor's height, the lowest thing overhead, 1 when the floor is water
let flY = 0, flC = 1000, flW = 0;
// how deep a swimmer's feet are; how high a step can be taken (two treads of a stair: a walker's
// circle is wider than a tread is deep)
const SWIM = -1.25, STEP = 0.62;
// a place at a kerb (rndKerb): where, and the direction of the cars that pass it
let rkX = 0, rkZ = 0, rkD = 0;

// the turn (in degrees) of the direction (dx, dz)
function ang(adx, adz) {
  let dx = adx * 1, dz = adz * 1, a = 90;
  if (dx > 0.00001 || dx < -0.00001) {
    a = atand(dz / dx);
    if (dx < 0) a += 180;
  } else if (dz < 0) a = -90;
  return a;
}

// the difference of two turns, from -180 to 180
function angDiff(aa, ab) {
  let d = mod(aa * 1 - ab * 1 + 180, 360) - 180;
  return d;
}

// a round thing at (ccx, ccz), rr across its half, against the circle (x, z, r) of hitWorld
function M_HCIRC(ccx, ccz, rr) {
  dx = x - ccx; dz = z - ccz; d2 = dx * dx + dz * dz; m = rr + r;
  if (d2 < m * m) {
    if (d2 > 0.0001) { d = Math.sqrt(d2); nx = dx / d; nz = dz / d; }
    else { d = 0; nx = 1; nz = 0; }
    pn = m - d;
    x += nx * pn; z += nz * pn; hit = 1;
    if (pn > pen) { pen = pn; nxs = nx; nzs = nz; }
  }
}

// A circle (x, z, radius r) of something that reaches from the height lo to h, against everything
// that stands there: it is pushed out of walls, posts, statues and the pond -> hw..
// (what ends below lo is stepped on, what begins above h is walked under)
function hitWorld(ax, az, ar, ah, alo) {
  let x = ax * 1, z = az * 1, r = ar * 1, h = ah * 1, lo = alo * 1, r2 = r * r;
  let cx0 = Math.floor((x - r) / CS), cx1 = Math.floor((x + r) / CS), cz0 = Math.floor((z - r) / CS), cz1 = Math.floor((z + r) / CS);
  let cx = 0, cz = 0, c = 0, k = 0, ke = 0, p = 0, ty = 0, qx = 0, qz = 0, dx = 0, dz = 0, d2 = 0, d = 0, m = 0, nx = 0, nz = 0, pn = 0;
  let nxs = 0, nzs = 0, pen = 0, hit = 0, bt = 0, hq = 0;
  if (cx0 < 0) cx0 = 0;
  if (cz0 < 0) cz0 = 0;
  if (cx1 > GW - 1) cx1 = GW - 1;
  if (cz1 > GW - 1) cz1 = GW - 1;
  cz = cz0;
  while (cz <= cz1) {
    cx = cx0;
    while (cx <= cx1) {
      c = cz * GW + cx + 1;
      k = GS[c]; ke = k + GN[c];
      while (k < ke) {
        p = GI[k]; ty = PT[p];
        if (ty == 1 || ty >= 4) {
          qx = x;
          if (qx < PA[p]) qx = PA[p];
          if (qx > PB[p]) qx = PB[p];
          qz = z;
          if (qz < PE[p]) qz = PE[p];
          if (qz > PF[p]) qz = PF[p];
          // (a slope is as high as its top is at the nearest place on it)
          hq = PD[p];
          if (ty == 4) hq = PSD[p] + (PD[p] - PSD[p]) * (qx - PA[p]) / (PB[p] - PA[p]);
          else if (ty == 5) hq = PSD[p] + (PD[p] - PSD[p]) * (PB[p] - qx) / (PB[p] - PA[p]);
          else if (ty == 6) hq = PSD[p] + (PD[p] - PSD[p]) * (qz - PE[p]) / (PF[p] - PE[p]);
          else if (ty == 7) hq = PSD[p] + (PD[p] - PSD[p]) * (PF[p] - qz) / (PF[p] - PE[p]);
          if (ty >= 4) hq -= hwSl;
          if (PC[p] < h && hq > lo) {
            dx = x - qx; dz = z - qz; d2 = dx * dx + dz * dz;
            if (d2 < r2) {
              if (d2 > 0.0001) { d = Math.sqrt(d2); nx = dx / d; nz = dz / d; pn = r - d; }
              else {
                // inside it: out through the nearest wall
                m = x - PA[p]; nx = -1; nz = 0;
                if (PB[p] - x < m) { m = PB[p] - x; nx = 1; }
                if (z - PE[p] < m) { m = z - PE[p]; nx = 0; nz = -1; }
                if (PF[p] - z < m) { m = PF[p] - z; nx = 0; nz = 1; }
                pn = m + r;
              }
              x += nx * pn; z += nz * pn; hit = 1;
              if (pn > pen) { pen = pn; nxs = nx; nzs = nz; }
            }
          }
        } else if (ty == 2) {
          // a ball: as wide as it is at the height h (or at its middle, when that is lower)
          if (PB[p] - PD[p] < h && PB[p] + PD[p] > lo) {
            m = PE[p];
            if (PB[p] > h) m = PE[p] - (PB[p] - h) * (PB[p] - h);
            if (m > 0) { m = Math.sqrt(m); M_HCIRC(PA[p], PC[p], m); }
          }
        } else if (PD[p] < h && PE[p] > lo) {
          M_HCIRC(PA[p], PB[p], PC[p]);
        }
        k++;
      }
      cx++;
    }
    cz++;
  }
  // the pond in the park is nothing a ray meets (the ground is painted as water there)
  if (x > 0 && x < WORLD && z > 0 && z < WORLD) {
    bt = BTY[Math.floor(z / PITCH) * NBLK + Math.floor(x / PITCH) + 1];
    if (bt == 5 && hwPond == 1) { M_HCIRC(Math.floor(x / PITCH) * PITCH + 48, Math.floor(z / PITCH) * PITCH + 48, 19.4); }
  }
  if (x < 1) { x = 1; hit = 1; nxs = 1; nzs = 0; }
  if (x > WORLD - 1) { x = WORLD - 1; hit = 1; nxs = -1; nzs = 0; }
  if (z < 1) { z = 1; hit = 1; nxs = 0; nzs = 1; }
  if (z > WORLD - 1) { z = WORLD - 1; hit = 1; nxs = 0; nzs = -1; }
  hwX = x; hwZ = z; hwNX = nxs; hwNZ = nzs; hwPen = pen; hwHit = hit;
}

// Is there water at (x, z) of the ground? -> o (the canal, the pool of the square, the pond)
function M_WET(o, x, z) {
  o = 0;
  // (the sea off the beach, where one no longer stands)
  if (z > 930 && x > BCHX0 && x < BCHX1) {
    M_SHORE(wlx, x);
    if (z - wlx > 15.7) o = 1;
  }
  if (x > 12 && x < WORLD - 12 && z > 12 && z < WORLD - 12) {
    wlx = mod(x, PITCH); wlz = mod(z, PITCH);
    // (the canal runs on under its bridges)
    if (z > 318 && z < 354 && x > 84 && x < 876) { if (x < FLYX - 12 || x > FLYX + 12) o = 1; }
    if (wlx > 12.7 && wlx < 83.3 && wlz > 12.7 && wlz < 83.3) {
      wbt = BTY[Math.floor(z / PITCH) * NBLK + Math.floor(x / PITCH) + 1];
      if (wbt == 3) o = 1;
      else if (wbt == 4) { if (Math.abs(wlx - 48) < 20 && Math.abs(wlz - 48) < 20) o = 1; }
      else if (wbt == 5) { if ((wlx - 48) * (wlx - 48) + (wlz - 48) * (wlz - 48) < 380) o = 1; }
    }
  }
}

// What is under and over the feet at (x, z, y): the highest top of anything that can be stepped on
// from y (no more than STEP above it) -> flY; the lowest underside above the head -> flC; flW 1
// when that floor is water (the feet are then SWIM deep).
function floorAt(ax, az, ay) {
  let x = ax * 1, z = az * 1, y = ay * 1, top = y + STEP, f = 0, cl = 1000, w = 0;
  let cx = Math.floor(x / CS), cz = Math.floor(z / CS), c = 0, k = 0, ke = 0, p = 0, ty = 0, dx = 0, dz = 0;
  let wlx = 0, wlz = 0, wbt = 0;
  if (cx >= 0 && cx < GW && cz >= 0 && cz < GW) {
    c = cz * GW + cx + 1;
    k = GS[c]; ke = k + GN[c];
    while (k < ke) {
      p = GI[k]; ty = PT[p];
      if (ty == 1) {
        if (x >= PA[p] && x <= PB[p] && z >= PE[p] && z <= PF[p]) {
          if (PD[p] <= top) { if (PD[p] > f) f = PD[p]; }
          else if (PC[p] > y + 1 && PC[p] < cl) cl = PC[p];
        }
      } else if (ty == 3) {
        dx = x - PA[p]; dz = z - PB[p];
        if (dx * dx + dz * dz <= PF[p]) {
          if (PE[p] <= top) { if (PE[p] > f) f = PE[p]; }
          else if (PD[p] > y + 1 && PD[p] < cl) cl = PD[p];
        }
      } else if (ty >= 4) {
        if (x >= PA[p] && x <= PB[p] && z >= PE[p] && z <= PF[p]) {
          // a slope: its top where he stands
          if (ty == 4) dx = PSD[p] + (PD[p] - PSD[p]) * (x - PA[p]) / (PB[p] - PA[p]);
          else if (ty == 5) dx = PSD[p] + (PD[p] - PSD[p]) * (PB[p] - x) / (PB[p] - PA[p]);
          else if (ty == 6) dx = PSD[p] + (PD[p] - PSD[p]) * (z - PE[p]) / (PF[p] - PE[p]);
          else dx = PSD[p] + (PD[p] - PSD[p]) * (PF[p] - z) / (PF[p] - PE[p]);
          if (dx <= top) { if (dx > f) f = dx; }
          else if (PC[p] > y + 1 && PC[p] < cl) cl = PC[p];
        }
      }
      k++;
    }
  }
  if (f == 0) {
    M_WET(w, x, z);
    if (w == 1) f = SWIM;
    else if (z > BCHW && x > BCHX0 && x < BCHX1) {
      // the beach: from the water's edge the sea's floor falls away slowly
      M_SHORE(dx, x);
      dx = z - dx - 1;
      if (dx > 0) f = 0 - dx * 0.085;
    }
  }
  flY = f; flC = cl; flW = w;
}

// A place at the kerb of a street, away from the crossings: between dmin and dmax metres from (ax, az).
function rndKerb(ax, az, admin, admax) {
  let x0 = ax * 1, z0 = az * 1, dmin = admin * 1, dmax = admax * 1;
  let tries = 0, ok = 0, k = 0, t = 0, x = 0, z = 0, d = 0, dd = 0, sd = 0, cl = 0, kb = 0, bad = 0;
  while (ok == 0) {
    k = Math.floor(rnd() * 9) + 1;
    t = Math.floor(rnd() * NBLK) * PITCH + 22 + rnd() * 52;
    sd = 1;
    if (rnd() < 0.5) sd = -1;
    bad = 0;
    if (rnd() < 0.5) {
      // along x: the cars on the +z side head east
      cl = LCZ[k + 1]; kb = KERB;
      if (cl == 1) kb = KERB2;
      x = t; z = k * PITCH + sd * kb; d = 0;
      if (sd < 0) d = 2;
    } else {
      cl = LCX[k + 1]; kb = KERB;
      if (cl == 1) kb = KERB2;
      x = k * PITCH - sd * kb; z = t; d = 1;
      if (sd < 0) d = 3;
      // (not on a bridge, not where the road over the canal goes up, not where the beach is)
      if (z > 296 && z < 376) bad = 1;
      if (k == 7 && z > FLY0 - 16 && z < FLY3 + 16) bad = 1;
      if (z > 872 && k >= 3 && k <= 7) bad = 1;
    }
    // (nobody parks in a lane)
    if (cl == 2) bad = 1;
    dd = Math.sqrt((x - x0) * (x - x0) + (z - z0) * (z - z0));
    tries++;
    if (bad == 0) {
      if (dd >= dmin && dd <= dmax) ok = 1;
      if (tries > 60) ok = 1;
    }
  }
  rkX = x; rkZ = z; rkD = d;
}

// ---- beacons: columns of light that mark a place (k from 1 to NBK) ----
function bkSet(ak, ax, az, astyle, asize) {
  let i = I_BK0 + ak * 1, sc = asize * 1;
  IX[i] = ax * 1; IY[i] = 0; IZ[i] = az * 1; ISC[i] = sc; IIS[i] = 1 / sc; IST[i] = astyle * 1; IMS[i] = MESH_BEACON;
}
// ---- the game's other own instances (k from 1 to NXT): a parachute, rotors ----
function xtSet(ak, amesh, ax, ay, az, ayaw, astyle) {
  let i = I_XT0 + ak * 1;
  IX[i] = ax * 1; IY[i] = ay * 1; IZ[i] = az * 1; ICS[i] = cosd(ayaw); ISN[i] = sind(ayaw); IST[i] = astyle * 1; IMS[i] = amesh * 1;
}
function xtOff(ak) {
  let i = I_XT0 + ak * 1;
  IMS[i] = 0;
}
function bkOff(ak) {
  let i = I_BK0 + ak * 1;
  IMS[i] = 0;
}
