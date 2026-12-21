// ============================================================
// The helicopters, and the vehicles that have a place of their own.
//
// A helicopter is a car with a height (VY) and no wheels: W S tilt it forward and back, A D turn
// it, Space lifts it, Shift lets it down; left alone it hovers. It lands on anything flat - a
// roof, the street - and meets walls with three circles (the cabin's two and the tail's).
// Its rotor is another instance (the 2nd and 3rd of the spare ones), turned a little more each step.
// ============================================================
// the helicopters' cars; how far each rotor has turned; 1 while its engine runs
const NHELI = 2;
let HRA = [0, 0], HON = [0, 0];
// what it met in this step, as a car's knock (m/s)
let evHeli = 0;

// the vehicles with places of their own: two helicopters, then the two-wheelers (site.js says where)
function specInit() {
  let k = 1, c = C_X0 + 1;
  while (k <= NHELI) {
    carPlace(c, HPX[k], HPZ[k], -90, T_HELI, CK_FREE, ST_PAINT + 2 + k * 2);
    VY[c] = HPY[k]; IY[c] = HPY[k];
    c++; k++;
  }
  k = 1;
  while (k <= NSPC - NHELI) {
    carPlace(c, BKX[k], BKZ[k], BKW[k], T_BIKE + BKT[k], CK_FREE, ST_PAINT + k * 2);
    c++; k++;
  }
}

// One step of helicopter c. thr: 1 forward .. -1 back; ste: -1 left .. 1 right; up: 1 rise, -1 sink
function heliStep(ac, athr, aste, aup, adt) {
  let c = ac * 1, thr = athr * 1, ste = aste * 1, up = aup * 1, dt = adt * 1;
  let yw = VYAW[c], cs = ICS[c], sn = ISN[c], y = VY[c], vy = VVY[c], vx = VVX[c], vz = VVZ[c];
  let k = 0, n = 0, off = 0, px = 0, pz = 0, vn = 0, imp = 0, air = 0, hp = VHP[c], lift = 9;
  floorAt(IX[c], IZ[c], y);
  if (y > flY + 0.05) air = 1;
  if (hp <= 0) { up = -1; thr = 0; lift = 3; }
  if (air == 1) {
    yw += ste * 85 * dt;
    cs = cosd(yw); sn = sind(yw);
    vx += cs * thr * 11 * dt; vz += sn * thr * 11 * dt;
    k = 0.24 * dt;
    // (with no hand on it, it comes to a stand)
    if (thr == 0) k = 0.7 * dt;
    vx -= vx * k; vz -= vz * k;
  } else {
    k = 5 * dt;
    if (k > 1) k = 1;
    vx -= vx * k; vz -= vz * k;
  }
  // up and down: towards 6 m/s either way, or to a hover
  vy += (up * 6.5 - vy) * 2.2 * dt;
  if (hp <= 0) vy -= lift * dt;
  y += vy * dt;
  if (y > 420) { y = 420; if (vy > 0) vy = 0; }
  IX[c] += vx * dt; IZ[c] += vz * dt;
  // walls: the cabin and the tail
  while (n < 3) {
    off = 1.1 - n * 2.3;
    px = IX[c] + cs * off; pz = IZ[c] + sn * off;
    hitWorld(px, pz, 1.25, y + 2.9, y + 0.55);
    if (hwHit == 1) {
      IX[c] += hwX - px; IZ[c] += hwZ - pz;
      vn = vx * hwNX + vz * hwNZ;
      if (vn < 0) {
        vx -= 1.3 * vn * hwNX; vz -= 1.3 * vn * hwNZ;
        if (0 - vn > imp) imp = 0 - vn;
      }
    }
    n++;
  }
  // the floor under it
  floorAt(IX[c], IZ[c], y);
  if (y <= flY) {
    y = flY;
    if (flW == 1) y = 0;
    if (0 - vy > imp + 5) imp = 0 - vy - 5;
    if (vy < 0) vy = 0;
  }
  if (imp > 2.5) {
    carHurt(c, imp * 1.5);
    if (imp > evHeli) evHeli = imp;
  }
  VYAW[c] = yw; ICS[c] = cs; ISN[c] = sn; VY[c] = y; IY[c] = y; VVY[c] = vy; VVX[c] = vx; VVZ[c] = vz;
  VSP[c] = vx * cs + vz * sn;
}

// the helicopters nobody flies, and every rotor: called once a step
function helisStep(adt) {
  let dt = adt * 1, k = 1, c = C_X0 + 1, on = 0;
  while (k <= NHELI) {
    on = 0;
    if (c == plCar) on = 1;
    else {
      // (left in the air, it comes down by itself)
      floorAt(IX[c], IZ[c], VY[c]);
      if (VY[c] > flY + 0.05 || VVY[c] != 0) { heliStep(c, 0, 0, -1, dt); on = 1; }
    }
    HON[k] = on;
    if (on == 1) HRA[k] = mod(HRA[k] + 1900 * dt, 360);
    xtSet(1 + k, MESH_ROTOR, IX[c], VY[c] + 2.74, IZ[c], VYAW[c] + HRA[k], ST_PAINT + 3);
    c++; k++;
  }
}
