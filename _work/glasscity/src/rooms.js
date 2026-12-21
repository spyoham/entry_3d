// ============================================================
// Rooms in the town's ordinary houses. genBlock asks for one (planIn) before it calls for a
// building; the building's foot is then made with a room cut into it on a side to the street
// (hollow), and the room is fitted out (shopRoom): a shop, a place to eat, a café, a clothes
// shop, a chemist's, a gun shop, an arcade, or a lobby with a lift to the roof.
//
// A room is built in a frame of its own - u along the street side from its left end, v inwards
// from the front - and turned to the side it looks to (oS: 1 to -z, 2 to +z, 3 to -x, 4 to +x).
// Which houses get one is a matter of the block's and the house's numbers alone (qh): the town's
// own random numbers are drawn as they were without the rooms.
// ============================================================
let oS = 1, oX = 0, oZ = 0, oF = 5, oWX = 0, oWZ = 0;
// what the next building gets: the side (0: nothing), the kind, where along the side its door is,
// how wide and deep the room is; inY0: the height at which the next building's walls begin (a
// tower on a base that has a room in it: above the room)
let inS = 0, inK = 0, inC = 0, inW = 13, inD = 10, inY0 = 0, inDone = 0, inLift = 0, inLX = 0, inLZ = 0, inN = 0;
// the doors of all these rooms, for the maps: where, and what kind
let RMX = [], RMZ = [], RMK = [];
let nRm = 0;
const U_DINER = 9, U_CAFE = 10, U_CLOTH = 11, U_PHARM = 12, U_ARCADE = 13;
// the kinds (1 shop, 2 diner, 3 café, 4 clothes, 5 chemist, 6 guns, 7 arcade; 8 the lobby), as often as each comes
let RKT = [1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 5, 5, 6, 7, 7];
// the colour of the sign over the door of each kind (as the signs' styles are numbered)
let RSG = [4, 6, 3, 1, 7, 0, 2, 5];

// a number from 0 to 10006 for three whole numbers
function qh(a, b, c) {
  let q = mod(a * 7919 + b * 104729 + c * 1543 + 977, 10007);
  q = mod(q * q + 12345, 10007);
  q = mod(q * 31 + a * 7 + c * 3, 10007);
  return q;
}

// the next building gets a room: on which side, where its door is, its size; lift 1: its roof can be reached
function planIn(aq, aside, ac, aw, ad, alift) {
  let q = aq * 1, k = mod(q, 16) + 1;
  inS = aside * 1; inC = ac * 1; inW = aw * 1; inD = ad * 1;
  inK = RKT[k];
  if (alift * 1 == 1 && mod(Math.floor(q / 16), 100) < 32) inK = 8;
}

// (u, v) of the room's frame -> oWX, oWZ
function opt(au, av) {
  let u = au * 1, v = av * 1;
  if (oS == 1) { oWX = oX + u; oWZ = oZ + v; }
  else if (oS == 2) { oWX = oX + u; oWZ = oZ - v; }
  else if (oS == 3) { oWX = oX + v; oWZ = oZ + u; }
  else { oWX = oX - v; oWZ = oZ + u; }
}
function obox(au0, au1, y0, y1, av0, av1, st, seed) {
  let a = au0 * 1, b = au1 * 1, c = av0 * 1, d = av1 * 1;
  if (oS == 1) addBox(oX + a, oX + b, y0, y1, oZ + c, oZ + d, st, seed);
  else if (oS == 2) addBox(oX + a, oX + b, y0, y1, oZ - d, oZ - c, st, seed);
  else if (oS == 3) addBox(oX + c, oX + d, y0, y1, oZ + a, oZ + b, st, seed);
  else addBox(oX - d, oX - c, y0, y1, oZ + a, oZ + b, st, seed);
}
function ocyl(au, av, r, y0, y1, st, seed) {
  opt(au, av);
  addCyl(oWX, oWZ, r, y0, y1, st, seed);
}
function osph(au, y, av, r, st, seed) {
  opt(au, av);
  addSphere(oWX, y, oWZ, r, st, seed);
}
function ouse(au, av, kind) {
  opt(au, av);
  addUse(oWX, 0.08, oWZ, kind, 0, 0, 0);
}
// somebody standing at (u, v), looking the way `ayaw` of the room's frame (-90: to the street)
function oman(au, av, ayaw, ast) {
  let a = ayaw * 1;
  opt(au, av);
  if (oS == 2) a = 0 - a;
  else if (oS == 3) a = 90 - a;
  else if (oS == 4) a = 90 + a;
  addInst(MESH_MAN_S, oWX, 0.08, oWZ, a, 1, ast);
}

// The room of kind k, W wide and D deep, in the frame that hollow has set.
function shopRoom(ak, aw, ad, aseed) {
  let k = ak * 1, W = aw * 1, D = ad * 1, s = mod(aseed * 1, 50) + 3, c = aw / 2, h = 3.2, wall = ST_WALL, fl = ST_TILE, glass = 1, i = 0, v = 0;
  let cl = ST_CLOTH + mod(s, N_CLOTH);
  if (k == 2 || k == 4) fl = ST_PLANK;
  if (k == 3 || k == 6 || k == 7) { wall = ST_DARKW; fl = ST_PLANK; }
  if (k == 6) glass = 0;
  // the floor; the ceiling, thick (its face to the street is the wall over the shop front), two lamps in it; the walls
  obox(0, W, 0, 0.08, 0, D, fl, 0);
  obox(0, W, h, 4.6, 0, D, ST_WALL, oF);
  obox(W * 0.25 - 0.6, W * 0.25 + 0.6, h - 0.05, h, D / 2 - 1.6, D / 2 + 1.6, ST_CEIL, 0);
  obox(W * 0.75 - 0.6, W * 0.75 + 0.6, h - 0.05, h, D / 2 - 1.6, D / 2 + 1.6, ST_CEIL, 0);
  obox(0, 0.25, 0.08, h, 0.25, D, wall, 0);
  obox(W - 0.25, W, 0.08, h, 0.25, D, wall, 0);
  obox(0.25, W - 0.25, 0.08, h, D - 0.25, D, wall, 0);
  // the front: the door in the middle, glass on both sides of it
  obox(c - 0.75, c + 0.75, 2.4, h, 0, 0.25, wall, oF);
  if (glass == 1) {
    obox(0, c - 0.75, 0.08, 0.5, 0, 0.25, wall, oF);
    obox(0, c - 0.75, 0.5, h, 0.09, 0.15, ST_PANE, 0);
    obox(c + 0.75, W, 0.08, 0.5, 0, 0.25, wall, oF);
    obox(c + 0.75, W, 0.5, h, 0.09, 0.15, ST_PANE, 0);
  } else {
    obox(0, c - 0.75, 0.08, h, 0, 0.25, wall, oF);
    obox(c + 0.75, W, 0.08, h, 0, 0.25, wall, oF);
  }
  obox(c - 0.8, c + 0.8, 0.08, 0.1, 0.4, 1.4, ST_MAT, 0);
  // the sign over the door, in the kind's colour
  obox(c - 2.4, c + 2.4, 3.55, 4.4, -0.2, 0, ST_NEON + RSG[k], s);
  opt(c, -1.5);
  RMX.push(oWX); RMZ.push(oWZ); RMK.push(k); nRm++;
  if (k == 1) {
    // a shop: shelves along the walls and in rows, the counter to the right of the door
    obox(0.25, 0.8, 0.08, 2.1, 1.4, D - 1, ST_SHELF, s + 1);
    obox(1.2, W - 1.2, 0.08, 2.3, D - 0.8, D - 0.25, ST_SHELF, s + 2);
    obox(c - 4.2, c - 3.3, 0.08, 1.6, 2.4, D - 2.4, ST_SHELF, s + 3);
    obox(c - 2.4, c - 1.5, 0.08, 1.6, 2.4, D - 2.4, ST_SHELF, s + 4);
    obox(c + 1.6, c + 2.5, 0.08, 1.6, 5.4, D - 2.4, ST_SHELF, s + 5);
    obox(c + 1.4, W - 0.25, 0.08, 1, 2.6, 3.3, ST_COUNTER, 0);
    obox(W - 1.3, W - 0.8, 1, 1.4, 2.7, 3.2, ST_CONT2, 0);
    oman(W - 2, 4.2, -90, cl);
    ouse(c + 2.6, 1.8, U_STORE);
  } else if (k == 2) {
    // a place to eat: the counter along the back with stools before it, tables by the windows
    obox(1.5, W - 1.5, 0.08, 1, D - 2.5, D - 1.9, ST_COUNTER, 0);
    obox(2, W - 2, 2, 2.9, D - 0.33, D - 0.25, ST_NEON + 3, s);
    oman(c + 1.5, D - 1.1, -90, cl);
    while (i < 4) { ocyl(c - 3 + i * 2, D - 3.1, 0.2, 0.08, 0.6, ST_BED, 0); i++; }
    ouse(c, D - 3.6, U_DINER);
    obox(1, 2.6, 0.7, 0.78, 1.5, 2.9, ST_WOOD, 0);
    ocyl(1.8, 2.2, 0.07, 0.08, 0.7, ST_POLE, 0);
    ocyl(1.8, 3.5, 0.2, 0.08, 0.5, ST_BED, 0);
    ocyl(3.2, 2.2, 0.2, 0.08, 0.5, ST_BED, 0);
    obox(W - 2.6, W - 1, 0.7, 0.78, 1.5, 2.9, ST_WOOD, 0);
    ocyl(W - 1.8, 2.2, 0.07, 0.08, 0.7, ST_POLE, 0);
    ocyl(W - 1.8, 3.5, 0.2, 0.08, 0.5, ST_BED, 0);
    ocyl(W - 3.2, 2.2, 0.2, 0.08, 0.5, ST_BED, 0);
  } else if (k == 3) {
    // a café: the counter and its machine at the back, a bench along the wall, three small round tables
    obox(c + 0.6, W - 0.25, 0.08, 1.05, D - 2.7, D - 2.1, ST_COUNTER, 0);
    obox(W - 1.7, W - 0.9, 1.05, 1.65, D - 2.6, D - 2.2, ST_LIFTW, 0);
    obox(c + 0.8, W - 0.6, 2, 2.8, D - 0.33, D - 0.25, ST_NEON + 6, s);
    oman(c + 2, D - 1.2, -90, cl);
    ouse(c + 2, D - 3.5, U_CAFE);
    obox(0.25, 1.2, 0.08, 0.5, 1.6, D - 1.6, ST_BED, 0);
    obox(0.25, 0.5, 0.5, 1, 1.6, D - 1.6, ST_BED, 0);
    while (i < 3) {
      v = 2.4 + i * (D - 4.8) / 2;
      ocyl(2.1, v, 0.42, 0.66, 0.72, ST_WOOD, 0);
      ocyl(2.1, v, 0.06, 0.08, 0.66, ST_POLE, 0);
      ocyl(3.1, v, 0.2, 0.08, 0.48, ST_BED, 0);
      i++;
    }
    osph(c - 1.6, 1.25, D - 1, 0.55, ST_LEAF, s);
    ocyl(c - 1.6, D - 1, 0.28, 0.08, 0.7, ST_STONE, 0);
  } else if (k == 4) {
    // clothes: rails along the walls and one in the room, a table of folded things, a mirror at the back
    obox(0.25, 0.7, 0.9, 1.9, 1.4, D - 1.2, ST_SHELF, s + 1);
    obox(W - 0.7, W - 0.25, 0.9, 1.9, 4.6, D - 1.2, ST_SHELF, s + 2);
    obox(c - 4, c - 1.8, 0.9, 1.6, 3.6, 4, ST_SHELF, s + 3);
    ocyl(c - 3.9, 3.8, 0.04, 0.08, 0.9, ST_POLE, 0);
    ocyl(c - 1.9, 3.8, 0.04, 0.08, 0.9, ST_POLE, 0);
    obox(c - 3.8, c - 2, 0.08, 0.8, 6, 7.2, ST_WOOD, 0);
    obox(c - 3.6, c - 2.2, 0.8, 0.95, 6.2, 7, ST_SHELF, s + 4);
    obox(c - 0.9, c + 0.9, 0.3, 2.4, D - 0.31, D - 0.25, ST_CHROME, 0);
    ouse(c, D - 1.6, U_CLOTH);
    obox(c + 1.6, W - 0.25, 0.08, 1, 2.4, 3.1, ST_COUNTER, 0);
    oman(W - 1.8, 4, -90, cl);
  } else if (k == 5) {
    // a chemist's: the shelves behind the counter, seats for those who wait, a green board
    obox(0.6, W - 0.6, 0.08, 2.4, D - 0.75, D - 0.25, ST_SHELF, s + 1);
    obox(1.2, W - 1.2, 0.08, 1, D - 2.7, D - 2.1, ST_COUNTER, 0);
    obox(1.4, c - 1, 1, 1.3, D - 2.6, D - 2.2, ST_PANE, 0);
    oman(c + 0.3, D - 1.5, -90, ST_CLOTH + 5);
    ouse(c, D - 3.5, U_PHARM);
    obox(0.25, 0.9, 0.08, 0.5, 1.4, 5, ST_BED, 0);
    obox(W - 0.33, W - 0.25, 1.3, 2.5, 2.4, 3.6, ST_NEON + 4, s);
    obox(W - 1.1, W - 0.25, 0.08, 1.9, 4.4, 5.4, ST_SHELF, s + 2);
  } else if (k == 6) {
    // guns: the counter runs inwards, racks behind it and on the back wall, a case of glass
    obox(c + 1.4, c + 2.2, 0.08, 1, 1.4, D - 2, ST_COUNTER, 0);
    obox(W - 0.8, W - 0.25, 0.6, 2.4, 1.2, D - 1, ST_SHELF, s + 1);
    obox(1, c + 0.8, 1.1, 2.4, D - 0.4, D - 0.25, ST_SHELF, s + 2);
    obox(1.4, c - 1.6, 0.08, 0.9, 4.2, 5, ST_COUNTER, 0);
    obox(1.4, c - 1.6, 0.9, 1.22, 4.2, 5, ST_PANE, 0);
    oman(c + 3.4, D / 2, 180, cl);
    ouse(c + 0.6, D / 2, U_GUNS);
  } else if (k == 7) {
    // an arcade: machines along both walls, their screens lit, the desk at the back
    while (i < 4) {
      v = 1.3 + i * (D - 3.6) / 3;
      obox(0.25, 1.15, 0.08, 1.85, v, v + 1, ST_POLE, 0);
      obox(1.15, 1.2, 1, 1.6, v + 0.1, v + 0.9, ST_NEON + mod(s + i, N_NEON), s + i);
      obox(W - 1.15, W - 0.25, 0.08, 1.85, v, v + 1, ST_POLE, 0);
      obox(W - 1.2, W - 1.15, 1, 1.6, v + 0.1, v + 0.9, ST_NEON + mod(s + i + 3, N_NEON), s + i + 9);
      i++;
    }
    obox(c - 2, c + 2, 0.08, 1, D - 1.8, D - 1.2, ST_COUNTER, 0);
    oman(c, D - 0.75, -90, cl);
    ouse(2, 1.8 + (D - 3.6) / 3, U_ARCADE);
    ouse(W - 2, 1.8 + 2 * (D - 3.6) / 3, U_ARCADE);
  } else {
    // a lobby: the desk, a bench, a shrub, the lift's doors and its plate (the building's roof is the other end)
    obox(c + 1.6, c + 4.6, 0.08, 1.05, D - 3.3, D - 2.6, ST_COUNTER, 0);
    oman(c + 3.1, D - 1.7, -90, cl);
    obox(c + 1.6, c + 4.6, 1.8, 2.8, D - 0.33, D - 0.25, ST_NEON + 5, s);
    obox(c - 4.2, c - 2.4, 0.08, 2.4, D - 0.42, D - 0.25, ST_LIFTW, 0);
    obox(c - 3.7, c - 2.9, 2.5, 2.7, D - 0.5, D - 0.42, ST_NEON + 2, 5);
    obox(0.25, 1.3, 0.08, 0.5, 1.6, 5.2, ST_BED, 0);
    obox(0.25, 0.5, 0.5, 1, 1.6, 5.2, ST_BED, 0);
    osph(W - 1, 1.3, 1.2, 0.55, ST_LEAF, s);
    ocyl(W - 1, 1.2, 0.28, 0.08, 0.7, ST_STONE, 0);
    opt(c - 3.3, D - 1.5);
    inLX = oWX; inLZ = oWZ; inLift = 1;
  }
}

// A building's foot, from the ground (or from inY0) up to y1, as addBox would make it - with the
// room in it that planIn has asked for, if it fits.
function hollow(ax0, ax1, ay1, az0, az1, ast, aseed) {
  let x0 = ax0 * 1, x1 = ax1 * 1, y1 = ay1 * 1, z0 = az0 * 1, z1 = az1 * 1, st = ast * 1, seed = aseed * 1;
  let a = inC - inW / 2, b = inC + inW / 2, d = inD, ok = 0, pu = 0;
  inDone = 0;
  if (inS > 0 && dry == 0 && y1 >= 6 && inY0 == 0) {
    if (inS <= 2) { if (a > x0 + 0.4 && b < x1 - 0.4 && z1 - z0 > d + 2) ok = 1; }
    else if (a > z0 + 0.4 && b < z1 - 0.4 && x1 - x0 > d + 2) ok = 1;
  }
  if (ok == 0) addBox(x0, x1, inY0, y1, z0, z1, st, seed);
  else {
    addBox(x0, x1, 4.6, y1, z0, z1, st, seed);
    pu = np;
    if (inS <= 2) {
      addBox(x0, a, 0, 4.6, z0, z1, st, seed);
      addBox(b, x1, 0, 4.6, z0, z1, st, seed);
      if (inS == 1) { addBox(a, b, 0, 4.6, z0 + d, z1, st, seed); oX = a; oZ = z0; oF = 5; }
      else { addBox(a, b, 0, 4.6, z0, z1 - d, st, seed); oX = a; oZ = z1; oF = 6; }
    } else {
      addBox(x0, x1, 0, 4.6, z0, a, st, seed);
      addBox(x0, x1, 0, 4.6, b, z1, st, seed);
      if (inS == 3) { addBox(x0 + d, x1, 0, 4.6, a, b, st, seed); oX = x0; oZ = a; oF = 1; }
      else { addBox(x0, x1 - d, 0, 4.6, a, b, st, seed); oX = x1; oZ = a; oF = 2; }
    }
    oS = inS;
    shopRoom(inK, inW, d, seed);
    // (a lobby: the house has floors, floors.js)
    if (inK == 8) fbAdd(pu, seed);
    inDone = 1; inN++;
  }
  inS = 0;
}
