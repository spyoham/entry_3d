// ============================================================
// What burns, and what watches from above.
//
// A car whose engine is gone (VHP 0: shot at, or driven into too many walls) catches fire, and a
// few seconds later it blows up: whoever stands near falls, cars near are knocked about, and what
// is left is a black wreck. VBT: the seconds until then (0 not burning, -1 burnt out).
//
// From four wanted levels on a police helicopter comes: it keeps over the middle of the street
// the player is in, and gets there along the streets (never through a house).
// The game's spare instances: 1 the parachute, 2 3 the rotors, 4 5 the police helicopter and its
// rotor, 6 7 flames, 8 the flash of a blast.
// ============================================================
let boomT = 0, boomX = 0, boomY = 0, boomZ = 0, stBoom = 0, evBoom = 0;
let phOn = 0, phX = 0, phY = 0, phZ = 0, phA = 0;

function fxSet(ak, ax, ay, az, asc, ayaw) {
  let i = I_XT0 + ak * 1, sc = asc * 1;
  IX[i] = ax * 1; IY[i] = ay * 1; IZ[i] = az * 1; ICS[i] = cosd(ayaw); ISN[i] = sind(ayaw);
  ISC[i] = sc; IIS[i] = 1 / sc; IST[i] = ST_NEON + 6; IMS[i] = MESH_FLAME;
}

// car c blows up
function boom(ac) {
  let c = ac * 1, x = IX[c], z = IZ[c], k = 1, i = 0, b = 1, dx = 0, dz = 0, d = 0;
  stBoom++; evBoom = 1; boomT = 0.4; boomX = x; boomY = VY[c]; boomZ = z;
  IDM[c] = 0.1; VVX[c] = 0; VVZ[c] = 0; VSP[c] = 0;
  if (VKD[c] == CK_TRAF || VKD[c] == CK_POL) { VKD[c] = CK_FREE; VPU[c] = 0; VAW[c] = 0; }
  while (k < NPED) {
    i = NCAR + k;
    if (QST[k] >= 1 && QST[k] <= 3) {
      dx = IX[i] - x; dz = IZ[i] - z;
      if (dx * dx + dz * dz < 81) { QST[k] = 4; QT[k] = 8 + rnd() * 6; IMS[i] = MESH_MAN_D; }
    }
    k++;
  }
  while (b <= NCAR) {
    if (b != c && VKD[b] != CK_NONE && IMS[b] > 0) {
      dx = IX[b] - x; dz = IZ[b] - z; d = dx * dx + dz * dz;
      if (d < 64 && Math.abs(VY[b] - VY[c]) < 4) {
        d = Math.sqrt(d) + 0.5;
        carHurt(b, 22 * (1 - d / 9) + 2.5);
        VVX[b] += dx / d * 5; VVZ[b] += dz / d * 5;
        if (VKD[b] == CK_FREE) VAW[b] = 1;
      }
    }
    b++;
  }
  dx = tgX - x; dz = tgZ - z; d = Math.sqrt(dx * dx + dz * dz);
  if (c == plCar) {
    plHP -= 75; plHurt = 0;
    carLeave();
    say('차가 폭발했습니다!', 2.5);
  } else if (d < 10 && plCar == 0 && Math.abs(plY - VY[c]) < 4) {
    plHP -= 62 * (1 - d / 10); plHurt = 0;
    plVX += dx / (d + 0.1) * 7; plVZ += dz / (d + 0.1) * 7;
  }
  if (d < 45) shake = 0.9 * (1 - d / 45);
  pedsScare(x, z, 45);
}

function burnStep(adt) {
  let dt = adt * 1, c = 1, n = 0, sc = 0, l = 0, dx = 0, dz = 0;
  evBoom = 0;
  xtOff(6); xtOff(7);
  while (c <= NCAR) {
    if (VBT[c] > 0) {
      VBT[c] -= dt;
      if (VBT[c] <= 0) { VBT[c] = -1; boom(c); }
      else if (n < 2) {
        // a flame over its engine: higher the longer it burns, never still
        n++;
        sc = 0.05 + 0.01 * sind(gT * 900 + c * 70) + 0.04 * (1 - VBT[c] / 6.5);
        l = TYL[VTY[c]] * 0.35;
        // (out of its bonnet; out of the roof of what is too high to see over)
        dx = MHT[IMS[c]] * 0.6;
        if (dx > 1.1) dx = MHT[IMS[c]] - 0.25;
        fxSet(5 + n, IX[c] + ICS[c] * l, VY[c] + dx, IZ[c] + ISN[c] * l, sc, gT * 500 + c * 40);
      }
    } else if (VBT[c] == 0) {
      if (VHP[c] <= 0 && IMS[c] > 0 && VKD[c] != CK_NONE && VTY[c] != T_CYCLE) {
        VBT[c] = 6.5;
        if (c == plCar) say2('차에 불이 붙었습니다!', 'F로 내려서 멀리 떨어지세요', 3);
      }
    } else {
      // a wreck: mended it is a car again; left far behind it is taken away (a parked one: another stands there)
      dx = IX[c] - tgX; dz = IZ[c] - tgZ;
      if (VHP[c] > 0) VBT[c] = 0;
      else if (dx * dx + dz * dz > 32400 && c != plCar) {
        VBT[c] = 0;
        if (c > NPARK && c <= C_X0) carHide(c);
        else { VHP[c] = 100; IDM[c] = 1; }
      }
    }
    c++;
  }
  // the flash of a blast: a ball of fire that grows and is gone
  if (boomT > 0) {
    boomT -= dt;
    fxSet(8, boomX, boomY, boomZ, 0.05 + (0.4 - boomT) * 0.45, gT * 700);
  } else xtOff(8);
}

// the nearest street's middle line to a place, one way: a (whole streets only)
function M_STREET(o, a) {
  o = Math.round(a / PITCH);
  if (o < 1) o = 1;
  if (o > NBLK - 1) o = NBLK - 1;
  o = o * PITCH;
}

function phStep(adt) {
  let dt = adt * 1, gx = 0, gz = 0, hx = 0, hz = 0, tx = 0, tz = 0, wx = 0, wz = 0, wy = 46, dx = 0, dz = 0, d = 0, k = 0, off = 20 * sind(gT * 24);
  if (heat >= 4 && gMode == 1) {
    M_STREET(gx, tgX);
    M_STREET(gz, tgZ);
    if (phOn == 0) {
      // it comes in along the player's street, from three blocks away
      phOn = 1; phY = 120;
      if (Math.abs(tgX - gx) < Math.abs(tgZ - gz)) { phX = gx; phZ = gz - 3 * PITCH; if (phZ < PITCH) phZ = gz + 3 * PITCH; }
      else { phZ = gz; phX = gx - 3 * PITCH; if (phX < PITCH) phX = gx + 3 * PITCH; }
      say('경찰 헬기가 떴습니다', 2.5);
    }
    M_STREET(hx, phX);
    M_STREET(hz, phZ);
    if (Math.abs(tgX - gx) < Math.abs(tgZ - gz)) {
      // he is in the street x = gx
      tx = gx; tz = tgZ + off;
      wx = tx; wz = tz;
      if (Math.abs(phX - tx) > 1) {
        if (Math.abs(phZ - hz) < 1) wz = hz;
        else { wx = hx; M_STREET(wz, tz); }
      }
    } else {
      tx = tgX + off; tz = gz;
      wx = tx; wz = tz;
      if (Math.abs(phZ - tz) > 1) {
        if (Math.abs(phX - hx) < 1) wx = hx;
        else { wz = hz; M_STREET(wx, tx); }
      }
    }
  } else if (phOn == 1) {
    // nobody to watch: up and away
    wx = phX; wz = phZ; wy = 400;
    if (phY > 300) { phOn = 0; xtOff(4); xtOff(5); }
  }
  if (phOn == 1) {
    dx = wx - phX; dz = wz - phZ; d = Math.sqrt(dx * dx + dz * dz);
    k = 30 * dt;
    if (d > k) { phX += dx / d * k; phZ += dz / d * k; }
    else { phX = wx; phZ = wz; }
    k = 22 * dt;
    if (wy > phY + k) phY += k;
    else if (wy < phY - k) phY -= k;
    else phY = wy;
    // its nose to the player
    phA += angDiff(ang(tgX - phX, tgZ - phZ), phA) * 0.1;
    xtSet(4, MESH_HELI, phX, phY, phZ, phA, ST_PAINT + 2);
    xtSet(5, MESH_ROTOR, phX, phY + 2.74, phZ, gT * 1900, ST_PAINT + 3);
    ISC[I_XT0 + 4] = 1; IIS[I_XT0 + 4] = 1; ISC[I_XT0 + 5] = 1; IIS[I_XT0 + 5] = 1;
  }
}
