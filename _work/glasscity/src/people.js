// ============================================================
// The people on the pavements, and the player on foot.
//
// Person k (1 to NPED) is instance NCAR + k. They walk from corner to corner of the blocks: a
// corner is (block i, block j, which of its four: 0 north-west, 1 north-east, 2 south-west,
// 3 south-east), WALK metres in from the streets' middle lines. At a corner one goes on round the
// block or crosses a street to the next block, and waits there for the cars' red light.
//
//   state (QST)  0 not there   1 walking   2 waiting to cross   3 running out of a car's way
//                4 knocked down   5 standing (waits for a taxi)   6 riding (not seen)
// The last person (NPED) is kept for the jobs.
// ============================================================
let QST = [], QBI = [], QBJ = [], QCQ = [], QPV = [], QGX = [], QGZ = [], QSP = [], QT = [], QPH = [], QFX = [], QFZ = [], QCR = [], QWI = [], QWJ = [], QOF = [], QYW = [];
// the player: where, heading, speed; health; the car driven (0: on foot); how far walked (for the
// stride); how long since a car last hurt him
let plX = 0, plZ = 0, plYaw = 0, plVX = 0, plVZ = 0, plHP = 100, plCar = 0, plPh = 0, plHurt = 9;
// how high his feet are and how fast he rises; plGnd 1 on a floor, plSw 1 swimming, plChute 1 under
// the parachute; evFall: how hard he has just landed; plTop: the height he began to fall from
let plY = 0, plVY = 0, plGnd = 1, plSw = 0, plChute = 0, evFall = 0, plAir = 0;
// this step: 1 when the player's car knocked somebody down; how hard a car hit the player on foot
let evPed = 0, evHurt = 0;

function pedsInit() {
  let k = 1;
  while (k <= NPED) {
    QST.push(0); QBI.push(0); QBJ.push(0); QCQ.push(0); QPV.push(-1); QGX.push(0); QGZ.push(0); QSP.push(1.3); QT.push(0); QPH.push(0);
    QFX.push(0); QFZ.push(0); QCR.push(0); QWI.push(1); QWJ.push(1); QOF.push(0); QYW.push(0);
    k++;
  }
}

// the next corner to walk to, from the one just reached
function pedGoal(ak) {
  let k = ak * 1, bi = QBI[k], bj = QBJ[k], cq = QCQ[k], b0 = mod(cq, 2), b1 = Math.floor(cq / 2);
  let old = bi * 100 + bj * 10 + cq, prev = QPV[k], tries = 0, ok = 0, o = 0, ei = 0, ej = 0, eq = 0, cr = 0;
  while (ok == 0) {
    o = Math.floor(rnd() * 4); ei = bi; ej = bj; eq = cq; cr = 0; ok = 1;
    if (o == 0) eq = (1 - b0) + b1 * 2;
    else if (o == 1) eq = b0 + (1 - b1) * 2;
    else if (o == 2) {
      cr = 1;
      if (b0 == 0) { ei = bi - 1; eq = 1 + b1 * 2; } else { ei = bi + 1; eq = b1 * 2; }
    } else {
      cr = 2;
      if (b1 == 0) { ej = bj - 1; eq = b0 + 2; } else { ej = bj + 1; eq = b0; }
    }
    if (ei < 0 || ei > 9 || ej < 0 || ej > 9) ok = 0;
    // (the beach's blocks have corners only along the coast road)
    if (ej == 9 && eq >= 2 && ei >= 2 && ei <= 7) ok = 0;
    tries++;
    if (ei * 100 + ej * 10 + eq == prev && tries < 12) ok = 0;
  }
  QPV[k] = old; QBI[k] = ei; QBJ[k] = ej; QCQ[k] = eq; QCR[k] = cr;
  QWI[k] = bi + b0; QWJ[k] = bj + b1;
  QGX[k] = ei * PITCH + WALK + mod(eq, 2) * (PITCH - 2 * WALK) + QOF[k];
  QGZ[k] = ej * PITCH + WALK + Math.floor(eq / 2) * (PITCH - 2 * WALK) + QOF[k];
}

// a person who is off the pavements' lines: first to the nearest corner of the block he is in
function pedHome(ak) {
  let k = ak * 1, i = NCAR + k, bi = Math.floor(IX[i] / PITCH), bj = Math.floor(IZ[i] / PITCH), cq = 0;
  if (bi < 0) bi = 0;
  if (bi > 9) bi = 9;
  if (bj < 0) bj = 0;
  if (bj > 9) bj = 9;
  if (IX[i] - bi * PITCH > 48) cq = 1;
  if (IZ[i] - bj * PITCH > 48) cq += 2;
  if (bj == 9 && cq >= 2 && bi >= 2 && bi <= 7) cq -= 2;
  QBI[k] = bi; QBJ[k] = bj; QCQ[k] = cq; QPV[k] = -1; QCR[k] = 0;
  QGX[k] = bi * PITCH + WALK + mod(cq, 2) * (PITCH - 2 * WALK) + QOF[k];
  QGZ[k] = bj * PITCH + WALK + Math.floor(cq / 2) * (PITCH - 2 * WALK) + QOF[k];
}

function pedDress(ak) {
  let k = ak * 1, i = NCAR + k, sc = 0.93 + rnd() * 0.14;
  IST[i] = ST_CLOTH + Math.floor(rnd() * 7); ISC[i] = sc; IIS[i] = 1 / sc; IY[i] = 0; IDM[i] = 0.8 + rnd() * 0.3;
  QSP[k] = 1.15 + rnd() * 0.55; QOF[k] = rnd() * 1.2 - 0.6; QPH[k] = rnd() * 3;
}

// a person at a corner near the player, not right in front of him
function pedSpawn(ak, admin) {
  let k = ak * 1, i = NCAR + k, dmin = admin * 1, tries = 0, ok = 0, bi = 0, bj = 0, cq = 0, x = 0, z = 0, dx = 0, dz = 0, dd = 0;
  while (ok == 0 && tries < 6) {
    tries++;
    bi = Math.floor(tgX / PITCH) + Math.floor(rnd() * 3) - 1; bj = Math.floor(tgZ / PITCH) + Math.floor(rnd() * 3) - 1;
    cq = Math.floor(rnd() * 4);
    if (bj == 9 && cq >= 2 && bi >= 2 && bi <= 7) cq -= 2;
    if (bi >= 0 && bi <= 9 && bj >= 0 && bj <= 9) {
      x = bi * PITCH + WALK + mod(cq, 2) * (PITCH - 2 * WALK); z = bj * PITCH + WALK + Math.floor(cq / 2) * (PITCH - 2 * WALK);
      dx = x - tgX; dz = z - tgZ; dd = dx * dx + dz * dz;
      if (dd > dmin * dmin && dd < 17000) ok = 1;
    }
  }
  if (ok == 1) {
    pedDress(k);
    IX[i] = x + QOF[k]; IZ[i] = z + QOF[k]; IMS[i] = MESH_MAN_S;
    QBI[k] = bi; QBJ[k] = bj; QCQ[k] = cq; QPV[k] = -1; QST[k] = 1; QT[k] = 0;
    pedGoal(k);
    if (QCR[k] != 0) QST[k] = 2;
  }
}

// somebody steps out of a car at (ax, az) and runs off, away from (afx, afz): the person farthest from the player is taken
function pedEject(ax, az, afx, afz) {
  let k = 1, best = 1, bd = -1, i = 0, dx = 0, dz = 0, d = 0;
  while (k < NPED) {
    i = NCAR + k;
    dx = IX[i] - tgX; dz = IZ[i] - tgZ; d = dx * dx + dz * dz;
    if (QST[k] == 0) d = 1000000;
    if (d > bd) { bd = d; best = k; }
    k++;
  }
  k = best; i = NCAR + k;
  pedDress(k);
  IX[i] = ax * 1; IZ[i] = az * 1; IMS[i] = MESH_MAN_S;
  d = Math.sqrt(afx * afx + afz * afz) + 0.001;
  QFX[k] = afx / d; QFZ[k] = afz / d; QST[k] = 3; QT[k] = 3.5;
  pedHome(k);
}

function pedStep(ak, adt) {
  let k = ak * 1, dt = adt * 1, i = NCAR + k, st = QST[k], x = IX[i], z = IZ[i], yw = QYW[k], pose = MESH_MAN_S;
  let n = 1, b = 0, v = 0, dx = 0, dz = 0, al = 0, sd = 0, hl = 0, hw = 0, sg = 0, d2 = 0, d = 0, sp = 0, t = 0, ryh = 0, rxl = 0;
  if (st == 4) {
    QT[k] -= dt;
    pose = MESH_MAN_D;
    if (QT[k] <= 0) {
      // up again, and away from the road
      st = 3; QT[k] = 2.2;
      dx = x - tgX; dz = z - tgZ; d = Math.sqrt(dx * dx + dz * dz) + 0.001;
      QFX[k] = dx / d; QFZ[k] = dz / d;
      pedHome(k);
    }
  } else {
    // the cars
    while (n <= nNear) {
      b = NRC[n];
      v = VSP[b];
      if (v > 2 || v < -2) {
        dx = x - IX[b]; dz = z - IZ[b];
        if (dx < 16 && dx > -16 && dz < 16 && dz > -16 && VY[b] < 1.5) {
          al = dx * ICS[b] + dz * ISN[b]; sd = dz * ICS[b] - dx * ISN[b];
          if (v < 0) { al = 0 - al; v = 0 - v; }
          hl = TYL[VTY[b]]; hw = TYR[VTY[b]];
          sg = 1;
          if (sd < 0) sg = -1;
          if (al > 0 - hl - 0.3 && al < hl + 0.35 && sd < hw + 0.3 && sd > 0 - hw - 0.3) {
            if (v > 3.4) {
              // knocked down (and up again in a while)
              st = 4; QT[k] = 5 + rnd() * 3; pose = MESH_MAN_D;
              yw = VYAW[b] + 180;
              x += ICS[b] * (1.2 + v * 0.12) - ISN[b] * sg * 0.9; z += ISN[b] * (1.2 + v * 0.12) + ICS[b] * sg * 0.9;
              if (b == plCar) evPed = 1;
              n = nNear;
            } else { x -= ISN[b] * sg * 0.3; z += ICS[b] * sg * 0.3; }
          } else if (st < 3) {
            if (v > 4.5 && al > 0 && al < 5 + v * 0.9 && sd < hw + 1.2 && sd > 0 - hw - 1.2) {
              st = 3; QT[k] = 1.2;
              QFX[k] = 0 - ISN[b] * sg; QFZ[k] = ICS[b] * sg;
            }
          }
        }
      }
      n++;
    }
    if (st == 1) {
      dx = QGX[k] - x; dz = QGZ[k] - z; d2 = dx * dx + dz * dz;
      if (d2 < 0.4) {
        pedGoal(k);
        if (QCR[k] != 0) st = 2;
      } else {
        d = Math.sqrt(d2);
        sp = QSP[k];
        if (QCR[k] != 0) sp = 1.95;
        x += dx / d * sp * dt; z += dz / d * sp * dt;
        yw = ang(dx, dz);
        QPH[k] += sp * dt;
        pose = MESH_MAN_A;
        if (mod(Math.floor(QPH[k] / 0.75), 2) == 1) pose = MESH_MAN_B;
      }
    } else if (st == 2) {
      // across when the cars that would cross his way have just got their red light
      t = mod(sgT + mod(QWI[k] * 7 + QWJ[k] * 11, 4) * 6 + (2 - QCR[k]) * 12, 24);
      if (t >= 11.5 && t < 14.5) st = 1;
      if (QWI[k] < 1 || QWI[k] > 9 || QWJ[k] < 1 || QWJ[k] > 9) st = 1;
    } else if (st == 3) {
      x += QFX[k] * 4.4 * dt; z += QFZ[k] * 4.4 * dt;
      hitWorld(x, z, 0.3, 1.7, 0.25);
      x = hwX; z = hwZ;
      yw = ang(QFX[k], QFZ[k]);
      QPH[k] += 4.4 * dt;
      pose = MESH_MAN_A;
      if (mod(Math.floor(QPH[k] / 0.9), 2) == 1) pose = MESH_MAN_B;
      QT[k] -= dt;
      if (QT[k] <= 0) st = 1;
    }
  }
  QST[k] = st; QYW[k] = yw;
  IX[i] = x; IZ[i] = z; ICS[i] = cosd(yw); ISN[i] = sind(yw); IMS[i] = pose;
  // (over a bridge's hump)
  M_ROADY(d2, x, z, 0);
  IY[i] = d2;
}

function pedsStep(adt, aframe) {
  let dt = adt * 1, fr = aframe * 1, k = 1, i = 0, dx = 0, dz = 0;
  while (k < NPED) {
    if (QST[k] >= 1 && QST[k] <= 4) pedStep(k, dt);
    k++;
  }
  // those left far behind come back in near the player
  k = 1 + mod(fr, NPED - 1);
  i = NCAR + k;
  dx = IX[i] - tgX; dz = IZ[i] - tgZ;
  if (QST[k] == 0 || dx * dx + dz * dz > 24000) pedSpawn(k, 40);
}

// ---------------- the player on foot ----------------
// mx, mz: where the keys point (right, ahead), as the eye looks; run: 1 running
function footStep(amx, amz, arun, ajump, adt) {
  let mx = amx * 1, mz = amz * 1, run = arun * 1, jump = ajump * 1, dt = adt * 1, i = I_PLAYER;
  let sp = 2.6, k = 0, cy = cosd(yaw), sy = sind(yaw), wx = 0, wz = 0, n = 1, b = 0, dx = 0, dz = 0, al = 0, sd = 0, hl = 0, hw = 0, v = 0, m = 0, pose = MESH_MAN_S;
  let yb = plY, ny = 0;
  if (run == 1) sp = 6.4;
  // (after a coffee)
  if (run == 1 && cafT > 0) sp = 7.8;
  if (plSw == 1) { sp = 1.7; if (run == 1) sp = 2.7; }
  // (wading: the deeper, the slower)
  else if (plY < -0.12 && plGnd == 1) sp = sp * (1 + plY * 0.44);
  if (plChute == 1) sp = 7.5;
  if (aimOn == 1 && plGnd == 1) sp = 2.2;
  if (mx != 0 || mz != 0) {
    k = sp / Math.sqrt(mx * mx + mz * mz);
    wx = (cy * mz - sy * mx) * k; wz = (sy * mz + cy * mx) * k;
  }
  k = 10 * dt;
  // (in the air he keeps most of the way he had; under the parachute he steers slowly)
  if (plGnd == 0) { k = 1.2 * dt; if (plChute == 1) k = 2.2 * dt; }
  if (k > 1) k = 1;
  if (plGnd == 1 || mx != 0 || mz != 0) { plVX += (wx - plVX) * k; plVZ += (wz - plVZ) * k; }
  plX += plVX * dt; plZ += plVZ * dt;
  // (a swimmer gets out over what is no higher than the canal's wall)
  if (plSw == 1) yb = 0.65;
  hwPond = 0;
  // (his head is where it is: he swims on under a bridge)
  hitWorld(plX, plZ, 0.35, plY + 1.7, yb + STEP);
  hwPond = 1;
  plX = hwX; plZ = hwZ;
  floorAt(plX, plZ, yb);
  evFall = 0;
  if (plGnd == 1) {
    if (jump >= 1 && plSw == 0) { plVY = 6.2; plGnd = 0; plAir = plY; }
    else if (flY < plY - STEP - 0.05) { plGnd = 0; plVY = 0; plAir = plY; }
    else plY = flY;
  }
  if (plGnd == 0) {
    plVY -= 16 * dt;
    if (plChute == 1) { if (plVY < -4.2) plVY += (-4.2 - plVY) * 6 * dt; }
    else if (jump == 2 && plVY < -8 && plY - flY > 7) { plChute = 1; say('낙하산을 폈습니다', 1.5); }
    ny = plY + plVY * dt;
    if (plVY > 0 && ny + 1.75 > flC) { ny = flC - 1.75; plVY = 0; }
    if (ny <= flY) {
      ny = flY;
      if (flW == 0) evFall = 0 - plVY;
      plVY = 0; plGnd = 1; plChute = 0;
    }
    plY = ny;
  }
  plSw = 0;
  if (flW == 1 && plGnd == 1) plSw = 1;
  // the cars: he cannot walk through one, and a fast one hurts
  plHurt += dt;
  while (n <= nNear) {
    b = NRC[n];
    dx = plX - IX[b]; dz = plZ - IZ[b];
    if (dx < 8 && dx > -8 && dz < 8 && dz > -8 && plY < VY[b] + 1.6 && plY > VY[b] - 1.7) {
      al = dx * ICS[b] + dz * ISN[b]; sd = dz * ICS[b] - dx * ISN[b];
      hl = TYL[VTY[b]] + 0.35; hw = TYR[VTY[b]] + 0.3;
      if (al < hl && al > 0 - hl && sd < hw && sd > 0 - hw) {
        v = Math.abs(VSP[b]);
        if (v > 3.5 && plHurt > 0.8) {
          evHurt = v; plHurt = 0;
          plVX = VVX[b] * 0.8; plVZ = VVZ[b] * 0.8;
        }
        // out through the nearer side (or end)
        if (hw - Math.abs(sd) < hl - Math.abs(al)) {
          m = hw - Math.abs(sd) + 0.02;
          if (sd < 0) m = 0 - m;
          plX -= ISN[b] * m; plZ += ICS[b] * m;
        } else {
          m = hl - Math.abs(al) + 0.02;
          if (al < 0) m = 0 - m;
          plX += ICS[b] * m; plZ += ISN[b] * m;
        }
      }
    }
    n++;
  }
  v = Math.sqrt(plVX * plVX + plVZ * plVZ);
  if (v > 0.4) {
    plYaw += angDiff(ang(plVX, plVZ), plYaw) * k;
    plPh += v * dt;
    pose = MESH_MAN_A;
    if (mod(Math.floor(plPh / 0.8), 2) == 1) pose = MESH_MAN_B;
  }
  if (plGnd == 0) pose = MESH_MAN_A;
  if (aimOn == 1) { pose = MESH_MAN_G; plYaw = yaw; }
  IX[i] = plX; IY[i] = plY; IZ[i] = plZ; ICS[i] = cosd(plYaw); ISN[i] = sind(plYaw); IMS[i] = pose;
  // the parachute over him
  if (plChute == 1) { xtSet(1, MESH_CHUTE, plX, plY + 1.9, plZ, plYaw, ST_PAINT + 6); } else xtOff(1);
  tgX = plX; tgZ = plZ; tgVX = plVX; tgVZ = plVZ; tgSp = v;
}

// the car the player could get into: the nearest whose side he stands at (0: none)
function carAtHand() {
  let n = 1, b = 0, best = 0, bd = 1000, dx = 0, dz = 0, al = 0, sd = 0, hl = 0, hw = 0, d = 0;
  while (n <= nNear) {
    b = NRC[n];
    dx = plX - IX[b]; dz = plZ - IZ[b];
    if (dx < 9 && dx > -9 && dz < 9 && dz > -9 && Math.abs(plY - VY[b]) < 1.2) {
      al = dx * ICS[b] + dz * ISN[b]; sd = dz * ICS[b] - dx * ISN[b];
      hl = TYL[VTY[b]] + 1.5; hw = TYR[VTY[b]] + 1.5;
      if (al < hl && al > 0 - hl && sd < hw && sd > 0 - hw) {
        d = dx * dx + dz * dz;
        if (d < bd) { bd = d; best = b; }
      }
    }
    n++;
  }
  return best;
}

// into car c (whoever drove it gets out and runs)
function carEnter(ac) {
  let c = ac * 1, k = VKD[c];
  if (k == CK_TRAF || (k == CK_POL && VPU[c] == 0)) {
    pedEject(IX[c] + ISN[c] * 2, IZ[c] - ICS[c] * 2, ISN[c] - ICS[c], 0 - ICS[c] - ISN[c]);
  }
  plCar = c; VKD[c] = CK_PLAY; VAW[c] = 1; VPU[c] = 0; VKO[c] = 0;
  IMS[I_PLAYER] = 0;
  if (TYM2[VTY[c]] > 0) IMS[c] = TYM2[VTY[c]];
  plVX = 0; plVZ = 0; plSw = 0; plChute = 0; plGnd = 1; plVY = 0; aimOn = 0;
  xtOff(1);
}

// out of the car, to its left when there is room (else to its right)
function carLeave() {
  let c = plCar, hw = TYR[VTY[c]] + 0.75, x = IX[c] + ISN[c] * hw, z = IZ[c] - ICS[c] * hw, y = VY[c];
  hitWorld(x, z, 0.35, y + 1.7, y + 0.55);
  if (hwHit == 1) { x = IX[c] - ISN[c] * hw; z = IZ[c] + ICS[c] * hw; hitWorld(x, z, 0.35, y + 1.7, y + 0.55); x = hwX; z = hwZ; }
  // (out of a helicopter in the air he falls: there is the parachute)
  plX = x; plZ = z; plYaw = VYAW[c]; plVX = VVX[c]; plVZ = VVZ[c]; plY = y; plVY = 0; plGnd = 0; plAir = y; plSw = 0; plChute = 0;
  VKD[c] = CK_FREE; VAW[c] = 1;
  IMS[c] = TYM[VTY[c]];
  plCar = 0;
  IMS[I_PLAYER] = MESH_MAN_S; IX[I_PLAYER] = plX; IZ[I_PLAYER] = plZ; IY[I_PLAYER] = plY;
}

// the player's car, one step (in pieces short enough for walls)
function driveStep(athr, aste, ahb, arun, adt) {
  let c = plCar, dt = adt * 1, n = Math.floor(dt / 0.034) + 1, h = dt / n, k = 0, ty = VTY[c], imp = 0;
  while (k < n) {
    if (ty == T_HELI) heliStep(c, athr, aste, ahb * 1 - arun * 1, h);
    else {
      carStep(c, athr, aste, ahb, h); carWorld(c);
      // what is under its wheels: a ramp, a bridge, a pier - or the sea
      floorAt(IX[c], IZ[c], VY[c]);
      // (off the beach the water is over its bonnet some way out)
      if (flW == 1 || flY < -0.75) {
        if (VHP[c] > 0) { VHP[c] = 0; say('차가 물에 빠졌습니다 — F로 내려서 헤엄치세요', 3); }
        if (flY < -1.05) flY = -1.05;
      }
      if (flY < VY[c] - 0.5) { VY[c] -= 14 * h; if (VY[c] < flY) VY[c] = flY; }
      else VY[c] = flY;
      IY[c] = VY[c];
    }
    k++;
  }
  tgX = IX[c]; tgZ = IZ[c]; tgVX = VVX[c]; tgVZ = VVZ[c]; tgSp = Math.sqrt(tgVX * tgVX + tgVZ * tgVZ);
  plX = tgX; plZ = tgZ; plY = VY[c];
  // a hard knock throws a rider off his two wheels
  if (ty == T_BIKE || ty == T_CYCLE) {
    imp = evCrash;
    if (evCarHit > imp) imp = evCarHit;
    if (imp > 7.5) {
      carLeave();
      plHP -= (imp - 5) * 2.2; plHurt = 0; plGnd = 1;
      say('넘어졌습니다!', 1.6);
    }
  }
}
