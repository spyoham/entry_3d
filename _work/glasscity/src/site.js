// ============================================================
// What is made by hand: the building site, the block of the shops one can go into, and what
// stands along the streets. With them come the places where F does something (U..), the shards
// of glass to find (GM..) and the targets of the shooting range (TGP).
//
// A room is a floor, a ceiling and walls with a gap for the door; its walls' seed is the number of
// the side that is out of doors (as surf numbers a box's sides), which is painted as a house's
// wall and not lit by the room.
// ============================================================
// a place where F does something: where, what, and three numbers (a lift: where it goes)
let UX = [], UY = [], UZ = [], UK = [], UA = [], UB = [], UC = [];
let nUse = 0;
const U_LIFT = 1, U_STORE = 2, U_GUNS = 3, U_RANGE = 4, U_BED = 5, U_WARD = 6, U_VEND = 7, U_SNIPE = 14;
// the shards: where, the ball that shows one, 1 when it has been found
let GMX = [], GMY = [], GMZ = [], GMP = [], GMG = [];
let nGem = 0;
// the targets of the range (primitives), and where the helicopters and the two-wheelers stand at first
let TGP = [];
let nTg = 0;
// the other vehicles with a place of their own (gen/places.js): two aeroplanes, four boats, four jeeps, four racing cars;
// the race track's middle line
let SVT = [], SVX = [], SVZ = [], SVW = [], TKX = [], TKZ = [];
let HPX = [], HPY = [], HPZ = [], BKX = [], BKZ = [], BKT = [], BKW = [];
let fSeed = 7919;

function frnd() {
  fSeed = mod(fSeed * 16807, 2147483647);
  return fSeed / 2147483647;
}

function addUse(x, y, z, kind, a, b, c) {
  UX.push(x * 1); UY.push(y * 1); UZ.push(z * 1); UK.push(kind * 1); UA.push(a * 1); UB.push(b * 1); UC.push(c * 1);
  nUse++;
}
function addGem(x, y, z) {
  addSphere(x, y * 1 + 1, z, 0.3, ST_GEM, 0);
  GMX.push(x * 1); GMY.push(y * 1); GMZ.push(z * 1); GMP.push(np); GMG.push(0);
  nGem++;
}
// a lift between two floors: a lit plate at each end
function liftPair(x0, y0, z0, x1, y1, z1) {
  addBox(x0 * 1 - 0.8, x0 * 1 + 0.8, y0, y0 * 1 + 0.05, z0 * 1 - 0.8, z0 * 1 + 0.8, ST_PAD, 0);
  addBox(x1 * 1 - 0.8, x1 * 1 + 0.8, y1, y1 * 1 + 0.05, z1 * 1 - 0.8, z1 * 1 + 0.8, ST_PAD, 0);
  addUse(x0, y0, z0, U_LIFT, x1, y1 * 1 + 0.05, z1);
  addUse(x1, y1, z1, U_LIFT, x0, y0 * 1 + 0.05, z0);
}

// a room: its floor, its ceiling with n lamps in it, and three walls (the one at z0 is front's)
function room(x0, x1, z0, z1, h, wall, fl, n) {
  let k = 0, cx = 0;
  addBox(x0, x1, 0, 0.08, z0, z1, fl, 0);
  addBox(x0, x1, h, h * 1 + 0.35, z0, z1, ST_WALL, 0);
  addBox(x0, x0 * 1 + 0.25, 0.08, h, z0 * 1 + 0.25, z1, wall, 1);
  addBox(x1 * 1 - 0.25, x1, 0.08, h, z0 * 1 + 0.25, z1, wall, 2);
  addBox(x0 * 1 + 0.25, x1 * 1 - 0.25, 0.08, h, z1 * 1 - 0.25, z1, wall, 6);
  while (k < n) {
    cx = x0 * 1 + (x1 - x0) * (k + 0.5) / n;
    addBox(cx - 0.7, cx + 0.7, h * 1 - 0.05, h, (z0 * 1 + z1 * 1) / 2 - 2, (z0 * 1 + z1 * 1) / 2 + 2, ST_CEIL, 0);
    k++;
  }
}
// the wall at z0, with a door dw wide at dx; glass 1: a shop's window on each side of the door
function front(x0, x1, z0, h, dx, dw, glass, wall) {
  let a = dx * 1 - dw / 2, b = dx * 1 + dw / 2, zf = z0 * 1;
  addBox(a, b, 2.4, h, zf, zf + 0.25, wall, 5);
  if (glass == 1) {
    addBox(x0, a, 0.08, 0.5, zf, zf + 0.25, wall, 5);
    addBox(x0, a, 0.5, 2.7, zf + 0.09, zf + 0.15, ST_PANE, 0);
    addBox(x0, a, 2.7, h, zf, zf + 0.25, wall, 5);
    addBox(b, x1, 0.08, 0.5, zf, zf + 0.25, wall, 5);
    addBox(b, x1, 0.5, 2.7, zf + 0.09, zf + 0.15, ST_PANE, 0);
    addBox(b, x1, 2.7, h, zf, zf + 0.25, wall, 5);
  } else {
    addBox(x0, a, 0.08, h, zf, zf + 0.25, wall, 5);
    addBox(b, x1, 0.08, h, zf, zf + 0.25, wall, 5);
  }
}

// ---------------- the building site ----------------
function genSite(bx, bz) {
  let keep = gSeed, i = 0, j = 0, n = 0, k = 0, x = 0, z = 0, yb = 0, rise = 0, lane = 0, lx0 = 0, hx0 = 0, hx1 = 0;
  let fx0 = bx * 1 + 20, fx1 = bx * 1 + 50, fz0 = bz * 1 + 38, fz1 = bz * 1 + 62, zs = bz * 1 + 45.2, ze = bz * 1 + 48.8;
  let cx = bx * 1 + 36, cz = bz * 1 + 29;
  // the fence round it: a gate in the north and one in the east, their posts striped
  addBox(bx + 13, bx + 43, 0, 2.4, bz + 13, bz + 13.15, ST_HOARD, 0);
  addBox(bx + 53, bx + 83, 0, 2.4, bz + 13, bz + 13.15, ST_HOARD, 0);
  addBox(bx + 13, bx + 83, 0, 2.4, bz + 82.85, bz + 83, ST_HOARD, 0);
  addBox(bx + 13, bx + 13.15, 0, 2.4, bz + 13.15, bz + 82.85, ST_HOARD, 0);
  addBox(bx + 82.85, bx + 83, 0, 2.4, bz + 13.15, bz + 58, ST_HOARD, 0);
  addBox(bx + 82.85, bx + 83, 0, 2.4, bz + 66, bz + 82.85, ST_HOARD, 0);
  addBox(bx + 42.6, bx + 43, 0, 3, bz + 12.8, bz + 13.3, ST_WARN, 0);
  addBox(bx + 53, bx + 53.4, 0, 3, bz + 12.8, bz + 13.3, ST_WARN, 0);
  addBox(bx + 82.7, bx + 83.2, 0, 3, bz + 57.6, bz + 58, ST_WARN, 0);
  addBox(bx + 82.7, bx + 83.2, 0, 3, bz + 66, bz + 66.4, ST_WARN, 0);
  // ---- the frame: a slab on the ground, six rows of five columns, five floors ----
  addBox(fx0 - 0.5, fx1 + 0.5, 0, 0.15, fz0 - 0.5, fz1 + 0.5, ST_CONC, 0);
  j = 0;
  while (j <= 4) {
    i = 0;
    while (i <= 5) {
      x = fx0 + i * 6; z = fz0 + j * 6;
      if (i == 0 || i == 5 || j == 0 || j == 4) {
        addBox(x - 0.25, x + 0.25, 0.15, 19.2, z - 0.25, z + 0.25, ST_CONC, 0);
        // (the steel that the next floor's column will be cast round)
        addCyl(x - 0.14, z - 0.14, 0.025, 19.2, 20.3, ST_RUST, 0);
        addCyl(x + 0.14, z + 0.14, 0.025, 19.2, 20.3, ST_RUST, 0);
      } else addBox(x - 0.25, x + 0.25, 0.15, 17.7, z - 0.25, z + 0.25, ST_CONC, 0);
      i++;
    }
    j++;
  }
  // the floors, each with a hole over the stairs that come up to it; the stairs turn back at every floor
  n = 0;
  while (n < 5) {
    lane = mod(n, 2);
    lx0 = fx0 + 1 + 2 * lane;
    yb = 3.6 * n;
    if (n == 0) yb = 0.15;
    rise = (3.6 * (n + 1) - yb) / 12;
    k = 1;
    while (k <= 12) {
      if (lane == 0) addBox(lx0, lx0 + 1.5, yb, yb + k * rise, zs + (k - 1) * 0.3, zs + k * 0.3, ST_CONC, 0);
      else addBox(lx0, lx0 + 1.5, yb, yb + k * rise, ze - k * 0.3, ze - (k - 1) * 0.3, ST_CONC, 0);
      k++;
    }
    hx0 = lx0 - 0.1; hx1 = lx0 + 1.6;
    yb = 3.6 * (n + 1);
    addBox(fx0 - 0.25, hx0, yb - 0.3, yb, fz0 - 0.25, fz1 + 0.25, ST_CONC, 0);
    addBox(hx1, fx1 + 0.25, yb - 0.3, yb, fz0 - 0.25, fz1 + 0.25, ST_CONC, 0);
    addBox(hx0, hx1, yb - 0.3, yb, fz0 - 0.25, zs, ST_CONC, 0);
    addBox(hx0, hx1, yb - 0.3, yb, ze, fz1 + 0.25, ST_CONC, 0);
    // what the builders have left on it
    addBox(fx0 + 19 + n, fx0 + 20.2 + n, yb, yb + 1, fz0 + 3, fz0 + 4.2, ST_BRICKS, 0);
    addBox(fx0 + 8, fx0 + 12, yb, yb + 0.3, fz0 + 17 - n, fz0 + 17.6 - n, ST_RUST, 0);
    // the scaffold's planks and rail on the south side
    addBox(fx0 - 0.25, fx1 + 0.25, yb - 0.06, yb, fz1 + 0.25, fz1 + 1.65, ST_WOOD, 0);
    addBox(fx0 - 0.25, fx1 + 0.25, yb + 1, yb + 1.06, fz1 + 1.58, fz1 + 1.64, ST_LIFTW, 0);
    n++;
  }
  i = 0;
  while (i <= 10) {
    addCyl(fx0 + i * 3, fz1 + 0.42, 0.05, 0, 19.8, ST_LIFTW, 0);
    addCyl(fx0 + i * 3, fz1 + 1.6, 0.05, 0, 19.8, ST_LIFTW, 0);
    i++;
  }
  // the hoist on the east side: a mast, and a plate below and on the top floor
  addBox(fx1 + 0.4, fx1 + 1.1, 0, 21, fz0 + 14, fz0 + 14.7, ST_SCAF, 0);
  liftPair(fx1 + 2.2, 0, fz0 + 14.35, fx1 - 1.4, 18, fz0 + 14.35);
  addGem(fx0 + 27, 18, fz0 + 21);
  addGem(fx0 + 15, 7.2, fz0 + 3);
  // ---- the crane: a mast of 40 m, its jib out over the frame, the weights behind ----
  addBox(cx - 2.2, cx + 2.2, 0, 0.8, cz - 2.2, cz + 2.2, ST_CONC, 0);
  addBox(cx - 0.9, cx + 0.9, 0.8, 40, cz - 0.9, cz + 0.9, ST_CRANE, 0);
  addBox(cx - 1.4, cx + 1.4, 40, 40.5, cz - 1.4, cz + 1.4, ST_PAINT + 1, 0);
  addBox(cx - 0.7, cx + 0.7, 40.5, 42, cz + 1.4, cz + 45, ST_CRANE, 0);
  addBox(cx - 0.7, cx + 0.7, 40.5, 41.7, cz - 13, cz - 1.4, ST_CRANE, 0);
  addBox(cx - 0.9, cx + 0.9, 39.4, 41.9, cz - 12.6, cz - 9.4, ST_CONC, 0);
  addBox(cx - 0.5, cx + 0.5, 40.5, 47.5, cz - 0.5, cz + 0.5, ST_CRANE, 0);
  addBox(cx + 0.95, cx + 2.5, 38.1, 40.4, cz - 0.3, cz + 1.5, ST_STEEL, 0);
  // the trolley, the rope, the hook and what hangs on it
  addBox(cx - 0.5, cx + 0.5, 40.1, 40.5, cz + 26.5, cz + 27.5, ST_RUST, 0);
  addCyl(cx, cz + 27, 0.04, 25.6, 40.1, ST_POLE, 0);
  addBox(cx - 0.3, cx + 0.3, 25, 25.6, cz + 26.7, cz + 27.3, ST_WARN, 0);
  addBox(cx - 3.2, cx + 3.2, 24.3, 24.8, cz + 26.6, cz + 27.4, ST_RUST, 0);
  addCyl(cx - 2.4, cz + 27, 0.02, 24.8, 25.1, ST_POLE, 0);
  addCyl(cx + 2.4, cz + 27, 0.02, 24.8, 25.1, ST_POLE, 0);
  // a lift up to the jib (one can walk out along it)
  liftPair(cx + 3.2, 0, cz, cx, 42, cz + 3);
  addGem(cx, 42, cz + 44);
  // ---- the yard: the office of two containers, a store, the men's huts ----
  addBox(bx + 62, bx + 74, 0, 2.6, bz + 68, bz + 70.6, ST_CONT, 0);
  addBox(bx + 62, bx + 74, 2.6, 5.2, bz + 68, bz + 70.6, ST_CONT2, 0);
  addBox(bx + 62, bx + 68, 0, 2.6, bz + 74, bz + 76.5, ST_CONT2, 0);
  addBox(bx + 77, bx + 78.2, 0, 2.3, bz + 68, bz + 69.2, ST_CONT2, 0);
  addBox(bx + 78.6, bx + 79.8, 0, 2.3, bz + 68, bz + 69.2, ST_CONT2, 0);
  // steel, bricks, pipes, a drum of cable, timber
  addBox(bx + 18, bx + 27, 0, 0.35, bz + 68, bz + 69, ST_RUST, 0);
  addBox(bx + 18, bx + 27, 0, 0.5, bz + 70, bz + 71.2, ST_RUST, 0);
  addBox(bx + 19, bx + 26, 0.5, 0.8, bz + 70.2, bz + 71, ST_RUST, 0);
  i = 0;
  while (i < 4) {
    addBox(bx + 30 + i * 1.8, bx + 31.3 + i * 1.8, 0, 1.1, bz + 68, bz + 69.3, ST_BRICKS, 0);
    addCyl(bx + 52 + i * 1.5, bz + 77, 0.62, 0, 1.3, ST_CONC, 0);
    i++;
  }
  addBox(bx + 30, bx + 31.3, 1.1, 2.2, bz + 68, bz + 69.3, ST_BRICKS, 0);
  addCyl(bx + 44, bz + 74, 0.9, 0, 0.8, ST_WOOD, 0);
  addCyl(bx + 46.4, bz + 74.6, 0.9, 0, 0.8, ST_WOOD, 0);
  addBox(bx + 30, bx + 36, 0, 0.6, bz + 76, bz + 78, ST_WOOD, 0);
  addBox(bx + 30.4, bx + 35.6, 0.6, 1, bz + 76.2, bz + 77.8, ST_WOOD, 0);
  // heaps of sand and of gravel, a skip
  addSphere(bx + 23, -1.7, bz + 25, 4.3, ST_SAND, 0);
  addSphere(bx + 70, -2.3, bz + 44, 4.7, ST_STONE, 0);
  addSphere(bx + 72.5, -1.9, bz + 49, 3.4, ST_STONE, 0);
  addBox(bx + 74, bx + 78, 0, 1.4, bz + 28, bz + 30.2, ST_CONT2, 0);
  // the digger (a block inside it is what one cannot walk through)
  addInst(MESH_DIGGER, bx + 62, 0, bz + 56, 180, 1, ST_PAINT + 1);
  addBox(bx + 60.8, bx + 63.8, 0.75, 1.45, bz + 54.9, bz + 57.1, ST_PAINT + 1, 0);
  // lamps on masts
  addCyl(bx + 16, bz + 16, 0.1, 0, 9, ST_POLE, 0);
  addBox(bx + 15.6, bx + 16.8, 9, 9.4, bz + 15.6, bz + 16.8, ST_LAMP, 0);
  addCyl(bx + 80, bz + 80, 0.1, 0, 9, ST_POLE, 0);
  addBox(bx + 79.2, bx + 80.4, 9, 9.4, bz + 79.2, bz + 80.4, ST_LAMP, 0);
  // cones and boards at the gates
  i = 0;
  while (i < 4) {
    addCyl(bx + 41.5 + i * 4.2, bz + 16.5, 0.14, 0, 0.5, ST_CONE, 0);
    addCyl(bx + 80, bz + 56.5 + i * 3.6, 0.14, 0, 0.5, ST_CONE, 0);
    i++;
  }
  addBox(bx + 55, bx + 57.2, 0.25, 1, bz + 18, bz + 18.08, ST_BARR, 0);
  addBox(bx + 37, bx + 39.2, 0.25, 1, bz + 19, bz + 19.08, ST_BARR, 0);
  addBox(bx + 76, bx + 76.08, 0.25, 1, bz + 52, bz + 54.2, ST_BARR, 0);
  BKX.push(bx + 58); BKZ.push(bz + 20); BKT.push(1); BKW.push(0);
  gSeed = keep;
}

// ---------------- the block of the shops ----------------
function genShops(bx, bz) {
  let keep = gSeed, x0 = bx * 1, z0 = bz * 1, i = 0, x = 0, H = 96;
  // ---- the corner shop: windows to the street, shelves, a fridge wall, the counter ----
  room(x0 + 14, x0 + 30, z0 + 14, z0 + 26, 3.2, ST_WALL, ST_TILE, 3);
  front(x0 + 14, x0 + 30, z0 + 14, 3.2, x0 + 22, 1.8, 1, ST_WALL);
  addBox(x0 + 14, x0 + 30, 3.55, 17, z0 + 14, z0 + 26, ST_MASON + 1, 4411);
  addBox(x0 + 16, x0 + 28, 3, 3.8, z0 + 13.7, z0 + 14, ST_NEON + 4, 5);
  addBox(x0 + 14.25, x0 + 14.8, 0.08, 2.1, z0 + 16, z0 + 24.5, ST_SHELF, 11);
  addBox(x0 + 17.6, x0 + 18.5, 0.08, 1.6, z0 + 17.5, z0 + 23.5, ST_SHELF, 23);
  addBox(x0 + 20.4, x0 + 21.3, 0.08, 1.6, z0 + 17.5, z0 + 23.5, ST_SHELF, 37);
  addBox(x0 + 24, x0 + 24.9, 0.08, 1.6, z0 + 19.5, z0 + 23.5, ST_SHELF, 41);
  addBox(x0 + 15, x0 + 29, 0.08, 2.3, z0 + 25.2, z0 + 25.75, ST_SHELF, 53);
  addBox(x0 + 26.4, x0 + 29.75, 0.08, 1, z0 + 17.2, z0 + 18, ST_COUNTER, 0);
  addBox(x0 + 28.9, x0 + 29.4, 1, 1.4, z0 + 17.3, z0 + 17.8, ST_CONT2, 0);
  addInst(MESH_MAN_S, x0 + 28, 0.08, z0 + 19, -90, 1, ST_CLOTH + 4);
  addUse(x0 + 27.6, 0.08, z0 + 16.4, U_STORE, 0, 0, 0);
  addBox(x0 + 21.2, x0 + 22.8, 0.08, 0.1, z0 + 14.4, z0 + 15.4, ST_MAT, 0);
  // an ice chest by the window, a stand of papers, a pile of baskets, the price board over the counter
  addBox(x0 + 15.2, x0 + 17.4, 0.08, 0.95, z0 + 14.5, z0 + 15.3, ST_LIFTW, 0);
  addBox(x0 + 15.3, x0 + 17.3, 0.95, 1, z0 + 14.55, z0 + 15.25, ST_PANE, 0);
  addBox(x0 + 24.2, x0 + 24.7, 0.08, 1.3, z0 + 14.5, z0 + 16, ST_SHELF, 71);
  addBox(x0 + 25.6, x0 + 26.1, 0.08, 0.7, z0 + 14.6, z0 + 15.1, ST_CONT2, 0);
  addBox(x0 + 26.5, x0 + 29.6, 2.3, 2.9, z0 + 25.05, z0 + 25.2, ST_NEON + 3, 17);
  // ---- the gun shop: the counter in front, the range behind a wall, five targets at its end ----
  room(x0 + 34, x0 + 50, z0 + 14, z0 + 42, 3.2, ST_DARKW, ST_PLANK, 3);
  front(x0 + 34, x0 + 50, z0 + 14, 3.2, x0 + 42, 1.6, 0, ST_DARKW);
  addBox(x0 + 34, x0 + 50, 3.55, 14, z0 + 14, z0 + 42, ST_MASON, 2207);
  addBox(x0 + 38, x0 + 46, 3, 3.8, z0 + 13.7, z0 + 14, ST_NEON, 9);
  addBox(x0 + 34.25, x0 + 37, 0.08, 3.2, z0 + 24, z0 + 24.25, ST_DARKW, 0);
  addBox(x0 + 39, x0 + 49.75, 0.08, 3.2, z0 + 24, z0 + 24.25, ST_DARKW, 0);
  addBox(x0 + 37, x0 + 39, 2.4, 3.2, z0 + 24, z0 + 24.25, ST_DARKW, 0);
  addBox(x0 + 45.6, x0 + 46.4, 0.08, 1, z0 + 16, z0 + 22.5, ST_COUNTER, 0);
  addBox(x0 + 49.2, x0 + 49.75, 0.08, 2.4, z0 + 15, z0 + 23.5, ST_SHELF, 61);
  addBox(x0 + 34.25, x0 + 34.8, 0.6, 2.2, z0 + 15.5, z0 + 22, ST_SHELF, 67);
  addInst(MESH_MAN_S, x0 + 47.8, 0.08, z0 + 19, 180, 1, ST_CLOTH + 3);
  addUse(x0 + 44.7, 0.08, z0 + 19, U_GUNS, 0, 0, 0);
  // the bench one shoots from, the lanes' partitions
  addBox(x0 + 34.25, x0 + 49.75, 0.08, 1, z0 + 28, z0 + 28.5, ST_COUNTER, 0);
  addUse(x0 + 42, 0.08, z0 + 27.2, U_RANGE, 0, 0, 0);
  i = 0;
  while (i < 5) {
    x = x0 + 36.4 + i * 2.8;
    addCyl(x, z0 + 40.9, 0.04, 0.08, 1.1, ST_POLE, 0);
    addBox(x - 0.4, x + 0.4, 1.1, 1.9, z0 + 40.86, z0 + 40.92, ST_TARGET, 0);
    TGP.push(np); nTg++;
    i++;
  }
  addBox(x0 + 34.25, x0 + 49.75, 0.08, 2.6, z0 + 41.2, z0 + 41.75, ST_SAND, 0);
  // the lanes: a low screen between two shooters, a rail under the ceiling that the target runs on, a number
  i = 0;
  while (i < 5) {
    x = x0 + 36.4 + i * 2.8;
    // (low, on the bench: nothing stands in the way of a shot across the lanes)
    if (i < 4) addBox(x + 1.37, x + 1.43, 1, 1.42, z0 + 28, z0 + 28.5, ST_DARKW, 0);
    addBox(x - 0.03, x + 0.03, 3, 3.06, z0 + 28.6, z0 + 40.9, ST_POLE, 0);
    addBox(x - 0.25, x + 0.25, 2.5, 2.8, z0 + 41.1, z0 + 41.2, ST_NEON + i, 3 + i);
    i++;
  }
  // racks on the wall behind the counter, a cabinet of glass, a mat at the door
  addBox(x0 + 47, x0 + 49.2, 1.3, 2.5, z0 + 14.25, z0 + 14.4, ST_SHELF, 83);
  addBox(x0 + 39.5, x0 + 43.5, 0.08, 0.9, z0 + 21.2, z0 + 22, ST_COUNTER, 0);
  addBox(x0 + 39.5, x0 + 43.5, 0.9, 1.25, z0 + 21.2, z0 + 22, ST_PANE, 0);
  addBox(x0 + 41.2, x0 + 42.8, 0.08, 0.1, z0 + 14.4, z0 + 15.4, ST_MAT, 0);
  addBox(x0 + 36.6, x0 + 39.4, 2.5, 2.9, z0 + 23.88, z0 + 24, ST_NEON + 1, 29);
  // ---- the glass tower: a lobby, a lift to the roof, the landing place up there ----
  room(x0 + 54, x0 + 82, z0 + 14, z0 + 42, 4.5, ST_WALL, ST_TILE, 4);
  front(x0 + 54, x0 + 82, z0 + 14, 4.5, x0 + 62, 2.4, 1, ST_WALL);
  addBox(x0 + 54, x0 + 82, 4.85, H, z0 + 14, z0 + 42, ST_GLASS, 3119);
  addBox(x0 + 58, x0 + 66, 3.4, 4.3, z0 + 13.7, z0 + 14, ST_NEON + 5, 13);
  addBox(x0 + 70, x0 + 77, 0.08, 1.1, z0 + 30, z0 + 31, ST_COUNTER, 0);
  addInst(MESH_MAN_S, x0 + 73.5, 0.08, z0 + 32, -90, 1, ST_CLOTH + 1);
  addBox(x0 + 58.5, x0 + 61, 0.08, 2.4, z0 + 41.5, z0 + 41.75, ST_LIFTW, 0);
  addBox(x0 + 62, x0 + 64.5, 0.08, 2.4, z0 + 41.5, z0 + 41.75, ST_LIFTW, 0);
  addBox(x0 + 56, x0 + 57.2, 0.08, 0.6, z0 + 18, z0 + 24, ST_BED, 0);
  addSphere(x0 + 79.5, 1.5, z0 + 17, 0.7, ST_LEAF, 77);
  addCyl(x0 + 79.5, z0 + 17, 0.35, 0.08, 0.8, ST_STONE, 0);
  liftPair(x0 + 61.5, 0.08, z0 + 40.2, x0 + 61.5, H, z0 + 38);
  // seats round a low table on a rug, pillars, shrubs in tubs, the board behind the desk, lamps over the lift's doors
  addBox(x0 + 55.75, x0 + 56, 0.08, 1.05, z0 + 18, z0 + 24, ST_BED, 0);
  addBox(x0 + 58.9, x0 + 60.1, 0.08, 0.6, z0 + 18.5, z0 + 23.5, ST_BED, 0);
  addBox(x0 + 60.1, x0 + 60.35, 0.08, 1.05, z0 + 18.5, z0 + 23.5, ST_BED, 0);
  addBox(x0 + 57.6, x0 + 58.5, 0.08, 0.42, z0 + 19.5, z0 + 22.5, ST_WOOD, 0);
  addBox(x0 + 55.6, x0 + 60.6, 0.08, 0.095, z0 + 17.4, z0 + 24.6, ST_MAT, 0);
  addBox(x0 + 61, x0 + 63, 0.08, 0.1, z0 + 14.4, z0 + 15.6, ST_MAT, 0);
  addBox(x0 + 66.5, x0 + 67.3, 0.08, 4.5, z0 + 20, z0 + 20.8, ST_STONE, 0);
  addBox(x0 + 76, x0 + 76.8, 0.08, 4.5, z0 + 20, z0 + 20.8, ST_STONE, 0);
  addBox(x0 + 66.5, x0 + 67.3, 0.08, 4.5, z0 + 35.5, z0 + 36.3, ST_STONE, 0);
  addBox(x0 + 78.5, x0 + 79.3, 0.08, 4.5, z0 + 35.5, z0 + 36.3, ST_STONE, 0);
  addSphere(x0 + 56, 1.5, z0 + 39.8, 0.7, ST_LEAF, 81);
  addCyl(x0 + 56, z0 + 39.8, 0.35, 0.08, 0.8, ST_STONE, 0);
  addSphere(x0 + 80, 1.5, z0 + 39.8, 0.7, ST_LEAF, 85);
  addCyl(x0 + 80, z0 + 39.8, 0.35, 0.08, 0.8, ST_STONE, 0);
  addSphere(x0 + 56, 1.5, z0 + 16, 0.7, ST_LEAF, 89);
  addCyl(x0 + 56, z0 + 16, 0.35, 0.08, 0.8, ST_STONE, 0);
  addBox(x0 + 70, x0 + 77, 1.7, 3.2, z0 + 41.6, z0 + 41.75, ST_NEON + 1, 7);
  addBox(x0 + 59.4, x0 + 60.1, 2.55, 2.75, z0 + 41.42, z0 + 41.5, ST_NEON + 2, 5);
  addBox(x0 + 62.9, x0 + 63.6, 2.55, 2.75, z0 + 41.42, z0 + 41.5, ST_NEON + 2, 9);
  // (seats for those who wait, along the east wall)
  addBox(x0 + 80.3, x0 + 81.5, 0.08, 0.55, z0 + 22, z0 + 30, ST_BED, 0);
  addBox(x0 + 81.5, x0 + 81.75, 0.08, 1, z0 + 22, z0 + 30, ST_BED, 0);
  // the roof: a wall round it, the lift's house, machines, the pad
  addBox(x0 + 54, x0 + 82, H, H + 0.9, z0 + 14, z0 + 14.3, ST_CONC, 0);
  addBox(x0 + 54, x0 + 82, H, H + 0.9, z0 + 41.7, z0 + 42, ST_CONC, 0);
  addBox(x0 + 54, x0 + 54.3, H, H + 0.9, z0 + 14.3, z0 + 41.7, ST_CONC, 0);
  addBox(x0 + 81.7, x0 + 82, H, H + 0.9, z0 + 14.3, z0 + 41.7, ST_CONC, 0);
  addBox(x0 + 59.5, x0 + 63.5, H, H + 3, z0 + 39, z0 + 41.7, ST_MECH, 0);
  addBox(x0 + 74, x0 + 80, H, H + 2.2, z0 + 34, z0 + 40, ST_MECH, 0);
  addBox(x0 + 64, x0 + 78, H, H + 0.3, z0 + 17, z0 + 31, ST_HELI, 0);
  HPX.push(x0 + 71); HPY.push(H + 0.3); HPZ.push(z0 + 24);
  // (where the helicopter's fares are booked)
  addBox(x0 + 65.7, x0 + 66.3, H, H + 1.3, z0 + 34.2, z0 + 34.5, ST_NEON + 6, 3);
  addUse(x0 + 66, H, z0 + 33.3, 8, 0, 0, 0);
  addGem(x0 + 56, H, z0 + 16);
  // (where the jobs for a rifle are given out: a lit board on the machines' wall)
  addBox(x0 + 76, x0 + 77.2, H + 0.3, H + 1.8, z0 + 33.75, z0 + 34, ST_NEON + 2, 3);
  addUse(x0 + 76.6, H, z0 + 32.7, U_SNIPE, 0, 0, 0);
  // ---- home: behind the corner shop, its door to the yard ----
  room(x0 + 14, x0 + 28, z0 + 46, z0 + 58, 3, ST_WALL, ST_PLANK, 2);
  front(x0 + 14, x0 + 28, z0 + 46, 3, x0 + 24, 1.3, 0, ST_WALL);
  addBox(x0 + 14, x0 + 28, 3.35, 15, z0 + 46, z0 + 58, ST_MASON + 3, 1873);
  addBox(x0 + 23, x0 + 25, 2.5, 2.9, z0 + 45.75, z0 + 46, ST_NEON + 5, 3);
  addBox(x0 + 23.4, x0 + 24.6, 0.08, 0.1, z0 + 46.4, z0 + 47.2, ST_MAT, 0);
  // the bed, a wardrobe, a table and two stools, the screen on the wall
  addBox(x0 + 14.4, x0 + 16.6, 0.08, 0.45, z0 + 54.5, z0 + 57.6, ST_WOOD, 0);
  addBox(x0 + 14.45, x0 + 16.55, 0.45, 0.62, z0 + 54.6, z0 + 57.55, ST_BED, 0);
  addBox(x0 + 14.6, x0 + 16.4, 0.62, 0.74, z0 + 56.8, z0 + 57.4, ST_WALL, 0);
  addUse(x0 + 17.4, 0.08, z0 + 56, U_BED, 0, 0, 0);
  addBox(x0 + 26.9, x0 + 27.7, 0.08, 2.2, z0 + 54, z0 + 57, ST_WOOD, 0);
  addUse(x0 + 26.1, 0.08, z0 + 55.5, U_WARD, 0, 0, 0);
  addBox(x0 + 19.5, x0 + 21.5, 0.7, 0.78, z0 + 50, z0 + 51.2, ST_WOOD, 0);
  addCyl(x0 + 20.5, z0 + 50.6, 0.06, 0.08, 0.7, ST_POLE, 0);
  addCyl(x0 + 19.9, z0 + 49.4, 0.2, 0.08, 0.5, ST_BED, 0);
  addCyl(x0 + 21.1, z0 + 52, 0.2, 0.08, 0.5, ST_BED, 0);
  addBox(x0 + 17, x0 + 20, 1.2, 2.3, z0 + 57.65, z0 + 57.75, ST_NEON + 2, 21);
  addGem(x0 + 15.5, 0.08, z0 + 48);
  // a sofa before the screen on a rug, the board under the screen, the kitchen along the west wall, books, a shrub
  addBox(x0 + 17, x0 + 20, 0.08, 0.5, z0 + 52.9, z0 + 53.8, ST_BED, 0);
  addBox(x0 + 17, x0 + 20, 0.08, 0.98, z0 + 52.65, z0 + 52.9, ST_BED, 0);
  addBox(x0 + 16.9, x0 + 20.4, 0.08, 0.095, z0 + 53.8, z0 + 57.2, ST_MAT, 0);
  addBox(x0 + 17.2, x0 + 19.8, 0.08, 0.5, z0 + 57.25, z0 + 57.65, ST_WOOD, 0);
  addBox(x0 + 14.25, x0 + 14.9, 0.08, 0.95, z0 + 46.6, z0 + 51.4, ST_COUNTER, 0);
  addBox(x0 + 14.25, x0 + 14.6, 1.5, 2.2, z0 + 46.6, z0 + 51.4, ST_WOOD, 0);
  addBox(x0 + 14.25, x0 + 15.05, 0.08, 1.9, z0 + 51.6, z0 + 52.4, ST_LIFTW, 0);
  addBox(x0 + 14.4, x0 + 14.8, 0.95, 1.2, z0 + 48.6, z0 + 49, ST_CONT2, 0);
  addBox(x0 + 27.2, x0 + 27.75, 0.08, 2, z0 + 48, z0 + 52, ST_SHELF, 97);
  addSphere(x0 + 26.9, 1.3, z0 + 47, 0.5, ST_LEAF, 93);
  addCyl(x0 + 26.9, z0 + 47, 0.25, 0.08, 0.7, ST_STONE, 0);
  addBox(x0 + 16.75, x0 + 17.25, 0.08, 0.5, z0 + 57.1, z0 + 57.6, ST_WOOD, 0);
  addSphere(x0 + 17, 0.72, z0 + 57.35, 0.16, ST_LAMP, 0);
  // ---- the yard between them: bins, a bench, where the two-wheelers stand ----
  addCyl(x0 + 31, z0 + 44.5, 0.3, 0, 0.95, ST_BIN, 0);
  addCyl(x0 + 31.8, z0 + 44.6, 0.3, 0, 0.95, ST_BIN, 0);
  addBox(x0 + 16, x0 + 17.8, 0.36, 0.44, z0 + 44.6, z0 + 45.1, ST_WOOD, 0);
  addBox(x0 + 16.7, x0 + 17.1, 0, 0.36, z0 + 44.7, z0 + 45, ST_POLE, 0);
  BKX.push(x0 + 20); BKZ.push(z0 + 43.5); BKT.push(0); BKW.push(90);
  BKX.push(x0 + 18.4); BKZ.push(z0 + 30); BKT.push(1); BKW.push(0);
  // ---- the rest of the block: two houses like any others ----
  gSeed = 4242 + keep;
  tower(x0 + 14, z0 + 62, 30, 20, 34);
  tower(x0 + 50, z0 + 48, 32, 34, 66);
  gSeed = keep;
}

// ---------------- along the streets ----------------
// one thing on a pavement at (x, z): al 1 when the pavement runs along z; inw: the way to the houses (+1 or -1)
function furn(akind, ax, az, aal, ainw) {
  let kind = akind * 1, x = ax * 1, z = az * 1, al = aal * 1, inw = ainw * 1, a = 0.8, b = 0.22, c = 0, p0 = np * 1, ty = 0, st = ST_WOOD, yw = 0;
  // (which way it looks: its front away from the houses)
  yw = 270; if (inw < 0) yw = 90;
  if (al == 1) { yw = 180; if (inw < 0) yw = 0; }
  if (kind == 1) {
    // a bench, its back to the houses
    if (al == 0) {
      addBox(x - a, x + a, 0.38, 0.46, z - b, z + b, ST_WOOD, 0);
      addBox(x - a, x + a, 0.46, 0.9, z + inw * 0.2 - 0.03, z + inw * 0.2 + 0.03, ST_WOOD, 0);
      addBox(x - 0.6, x + 0.6, 0, 0.38, z - 0.05, z + 0.05, ST_POLE, 0);
    } else {
      addBox(x - b, x + b, 0.38, 0.46, z - a, z + a, ST_WOOD, 0);
      addBox(x + inw * 0.2 - 0.03, x + inw * 0.2 + 0.03, 0.46, 0.9, z - a, z + a, ST_WOOD, 0);
      addBox(x - 0.05, x + 0.05, 0, 0.38, z - 0.6, z + 0.6, ST_POLE, 0);
    }
  } else if (kind == 2) addCyl(x, z, 0.28, 0, 0.9, ST_BIN, 0);
  else if (kind == 3) {
    addCyl(x, z, 0.13, 0, 0.68, ST_HYDR, 0);
    addSphere(x, 0.7, z, 0.15, ST_HYDR, 0);
  } else if (kind == 4) {
    // a tub with a shrub in it
    addBox(x - 0.55, x + 0.55, 0, 0.5, z - 0.55, z + 0.55, ST_STONE, 0);
    addSphere(x, 0.95, z, 0.62, ST_LEAF, Math.floor(frnd() * 9000) + 1);
  } else if (kind == 5) {
    // a machine that sells drinks
    if (al == 0) addBox(x - 0.5, x + 0.5, 0, 1.9, z - 0.35, z + 0.35, ST_NEON + 5, Math.floor(frnd() * 90) + 1);
    else addBox(x - 0.35, x + 0.35, 0, 1.9, z - 0.5, z + 0.5, ST_NEON + 5, Math.floor(frnd() * 90) + 1);
    addUse(x + inw * 0.9 * al, 0, z + inw * 0.9 * (1 - al), U_VEND, 0, 0, 0);
  } else if (kind == 6) addBox(x - 0.22, x + 0.22, 0, 1.15, z - 0.22, z + 0.22, ST_HYDR, 0);
  else if (kind == 7) {
    // a bus stop: a roof on two posts, glass behind, a bench, a lit board
    c = inw * 0.55;
    if (al == 0) {
      addBox(x - 1.7, x + 1.7, 2.4, 2.48, z - 0.75, z + 0.75, ST_LIFTW, 0);
      addBox(x - 1.7, x + 1.7, 0.25, 2.3, z + c - 0.03, z + c + 0.03, ST_PANE, 0);
      addCyl(x - 1.62, z - c, 0.05, 0, 2.4, ST_POLE, 0);
      addCyl(x + 1.62, z - c, 0.05, 0, 2.4, ST_POLE, 0);
      addBox(x - 1.1, x + 1.1, 0.4, 0.47, z + c * 0.3, z + c * 0.8, ST_WOOD, 0);
      addBox(x + 1.75, x + 1.85, 0.6, 2.2, z - 0.5, z + 0.5, ST_NEON + 7, 31);
    } else {
      addBox(x - 0.75, x + 0.75, 2.4, 2.48, z - 1.7, z + 1.7, ST_LIFTW, 0);
      addBox(x + c - 0.03, x + c + 0.03, 0.25, 2.3, z - 1.7, z + 1.7, ST_PANE, 0);
      addCyl(x - c, z - 1.62, 0.05, 0, 2.4, ST_POLE, 0);
      addCyl(x - c, z + 1.62, 0.05, 0, 2.4, ST_POLE, 0);
      addBox(x + c * 0.3, x + c * 0.8, 0.4, 0.47, z - 1.1, z + 1.1, ST_WOOD, 0);
      addBox(x - 0.5, x + 0.5, 0.6, 2.2, z + 1.75, z + 1.85, ST_NEON + 7, 31);
    }
  }
  // (v0.4: all but the bus stop give way when a car hits them)
  if (kind == 1) ty = LK_BENCH;
  else if (kind == 2) { ty = LK_BIN; st = ST_BIN; }
  else if (kind == 3) { ty = LK_HYDR; st = ST_HYDR; }
  else if (kind == 4) { ty = LK_TUB; st = ST_STONE; }
  else if (kind == 5) { ty = LK_VEND; st = ST_PAINT + 4; }
  else if (kind == 6) { ty = LK_EXCH; st = ST_HYDR; }
  if (ty > 0) loosen(ty, x, 0, z, yw, st, p0);
}

function genStreet() {
  let bi = 0, bj = 0, s = 0, k = 0, t = 0, r = 0, kind = 0, bx = 0, bz = 0, stop = 0;
  while (bj < NBLK) {
    bi = 0;
    while (bi < NBLK) {
      bx = bi * PITCH; bz = bj * PITCH;
      stop = mod(bi * 3 + bj * 5, 7);
      s = 0;
      while (s < 4) {
        k = 0;
        while (k < 4) {
          t = 18 + k * 20;
          r = frnd();
          kind = 0;
          if (r < 0.1) kind = 1;
          else if (r < 0.22) kind = 2;
          else if (r < 0.28) kind = 3;
          else if (r < 0.35) kind = 4;
          else if (r < 0.385) kind = 5;
          else if (r < 0.42) kind = 6;
          if (stop == s && k == 2) kind = 7;
          // (nothing on the bridges over the canal, nor where the beach is)
          if (bj == 3 && s >= 2) kind = 0;
          if (bj == 9 && s >= 1 && bi >= 2 && bi <= 7) kind = 0;
          if (kind > 0) {
            if (s == 0) furn(kind, bx + t, bz + HWZ[bj + 1] + 1.2, 0, 1);
            else if (s == 1) furn(kind, bx + t, bz + PITCH - HWZ[bj + 2] - 1.2, 0, -1);
            else if (s == 2) furn(kind, bx + HWX[bi + 1] + 1.2, bz + t, 1, 1);
            else furn(kind, bx + PITCH - HWX[bi + 2] - 1.2, bz + t, 1, -1);
          }
          k++;
        }
        s++;
      }
      bi++;
    }
    bj++;
  }
  // shards farther off: in the pond and in a canal (to swim to), in the park, at the corners of the sea wall, behind the shop's shelves
  addGem(240, -0.6, 624); addGem(624, -0.6, 336); addGem(336, 0, 721); addGem(954, 0, 954); addGem(6, 0, 954);
  addGem(399.2, 0.08, 497);
  // a second place to land: on the square of the mirror ball
  addBox(425, 439, 0, 0.3, 399, 413, ST_HELI, 0);
  HPX.push(432); HPY.push(0.3); HPZ.push(406);
}
