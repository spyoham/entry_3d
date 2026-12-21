// ============================================================
// The beach: the town's south shore between the streets x = 192 and x = 768. From the coast
// road's pavement (z = BCHZ) a walk of planks, then sand down to the water's edge, which comes
// and goes; the sea gets deeper slowly (one wades, then swims). On it: palms, huts that sell
// ices, sun shades with beds, the towers of the life guards, a net to play over, boats, a pier
// with a light at its head, rafts to swim to, a line of buoys where the bathing place ends, and a
// mole of stones at either end.
// (How the sand and the water look: M_BEACH in shade.js.)
// ============================================================
const BCHX0 = 204, BCHX1 = 756, BCHZ = 876, BCHW = 884, PIERX = 480, PIERH = 2.4, U_ICE = 16;
// the places of the huts, of the towers, of the rafts, along the beach
let KIX = [300, 400, 560, 680], TWX = [348, 628], RFX = [352, 612];
let stIce = 0;

// where the water's edge is at x, when the sea is still -> o
function M_SHORE(o, x) {
  o = 934 + 4 * sind(x * 0.8) + 2 * sind(x * 2.3 + 40);
}
function shoreZ(ax) {
  let o = 0;
  M_SHORE(o, ax);
  return o;
}

// a palm: a trunk that is thicker at its foot, and a crown of fronds (a mesh), turned and sized
// a little differently for each
function palm(ax, az, ah, ak) {
  let x = ax * 1, z = az * 1, h = ah * 1, k = ak * 1;
  addCyl(x, z, 0.26, 0, 0.9, ST_TRUNK, 0);
  addCyl(x, z, 0.19, 0.9, h, ST_TRUNK, 0);
  addInst(MESH_PALM, x, h, z, mod(k * 47, 360), 0.9 + mod(k * 3, 4) * 0.07, ST_LEAF);
}

// a hut on the planks, open to the sand: somebody behind its counter sells ices
function kiosk(ax, ak) {
  let x = ax * 1, z = BCHZ + 3.4, k = ak * 1, st = ST_CONT;
  if (mod(k, 2) == 0) st = ST_CONT2;
  addBox(x - 2.2, x + 2.2, 0, 2.5, z - 1.5, z - 1.35, st, 0);
  addBox(x - 2.2, x - 2.05, 0, 2.5, z - 1.35, z + 1.5, st, 0);
  addBox(x + 2.05, x + 2.2, 0, 2.5, z - 1.35, z + 1.5, st, 0);
  addBox(x - 2.05, x + 2.05, 0, 1.05, z + 1.2, z + 1.5, ST_COUNTER, 0);
  addBox(x - 2.2, x + 2.2, 2.1, 2.5, z + 1.38, z + 1.5, ST_NEON + mod(k * 3, N_NEON), 50 + k);
  addBox(x - 1.6, x - 0.2, 0, 1.9, z - 1.3, z - 0.7, ST_WHITE, 0);
  addWedge(x - 2.7, x + 2.7, 2.5, 2.5, 3.35, z - 2, z, 6, ST_HYDR);
  addWedge(x - 2.7, x + 2.7, 2.5, 2.5, 3.35, z, z + 2, 7, ST_HYDR);
  addInst(MESH_MAN_S, x + 0.5, 0, z + 0.4, 90, 1, ST_CLOTH + mod(k, N_CLOTH));
  addUse(x + 0.5, 0, z + 2.4, U_ICE, 0, 0, 0);
}

// a sun shade with two beds under it; on a bed, now and then, somebody
function parasol(ax, az, ak) {
  let x = ax * 1, z = az * 1, k = ak * 1, st = ST_CLOTH + mod(k, N_CLOTH);
  if (mod(k, 5) == 0) st = ST_BARR;
  addCyl(x, z, 0.04, 0, 2.15, ST_POLE, 0);
  addCyl(x, z, 1.5, 2.1, 2.2, st, 0);
  addCyl(x, z, 1.02, 2.2, 2.32, st, 0);
  addCyl(x, z, 0.5, 2.32, 2.43, st, 0);
  addCyl(x, z, 0.05, 2.43, 2.55, ST_POLE, 0);
  addBox(x - 1.3, x - 0.62, 0.08, 0.3, z - 0.3, z + 1.6, ST_WHITE, 0);
  addBox(x + 0.62, x + 1.3, 0.08, 0.3, z - 0.3, z + 1.6, ST_WHITE, 0);
  addWedge(x - 1.3, x - 0.62, 0.3, 0.3, 0.62, z - 0.3, z + 0.25, 7, ST_WHITE);
  addWedge(x + 0.62, x + 1.3, 0.3, 0.3, 0.62, z - 0.3, z + 0.25, 7, ST_WHITE);
  if (mod(k * 7, 3) == 0) addInst(MESH_MAN_D, x - 0.96, 0.3, z + 0.75, 90, 1, ST_CLOTH + mod(k * 5, N_CLOTH));
  if (mod(k * 5, 4) == 1) addInst(MESH_MAN_D, x + 0.96, 0.3, z + 0.75, 90, 1, ST_CLOTH + mod(k * 3 + 2, N_CLOTH));
  if (mod(k, 3) == 1) addBox(x - 0.45, x + 0.45, 0, 0.025, z + 2.2, z + 4, ST_CLOTH + mod(k * 3 + 1, N_CLOTH), 0);
}

// a life guard's tower: a platform on four posts, a cabin, a slope up to it
function guardTower(ax, az) {
  let x = ax * 1, z = az * 1, i = 0, j = 0;
  while (j < 2) {
    i = 0;
    while (i < 2) { addCyl(x - 1.4 + i * 2.8, z - 1.4 + j * 2.8, 0.1, 0, 2.4, ST_WOOD, 0); i++; }
    j++;
  }
  addBox(x - 1.7, x + 1.7, 2.4, 2.56, z - 1.7, z + 1.7, ST_WOOD, 0);
  addBox(x - 1.1, x + 1.1, 2.56, 4.5, z - 1.5, z + 0.3, ST_BARR, 0);
  addWedge(x - 1.5, x + 1.5, 4.5, 4.5, 5.1, z - 1.9, z + 0.7, 7, ST_HYDR);
  // rails on three sides, and the slope up on the town's side
  addBox(x - 1.7, x - 1.62, 3.4, 3.5, z - 1.7, z + 1.7, ST_WOOD, 0);
  addBox(x + 1.62, x + 1.7, 3.4, 3.5, z - 1.7, z + 1.7, ST_WOOD, 0);
  addBox(x - 1.7, x + 1.7, 3.4, 3.5, z + 1.62, z + 1.7, ST_WOOD, 0);
  addWedge(x - 0.6, x + 0.6, 0, 0, 2.56, z - 6.8, z - 1.7, 6, ST_WOOD);
  addInst(MESH_MAN_S, x + 0.3, 2.56, z + 1, 90, 1, ST_CLOTH + 1);
}

// a boat drawn up on the sand, its bow to the sea
function boat(ax, az, ast) {
  let x = ax * 1, z = az * 1;
  addBox(x - 0.8, x + 0.8, 0, 0.55, z - 1.6, z + 1.2, ast, 0);
  addWedge(x - 0.8, x + 0.8, 0, 0, 0.55, z + 1.2, z + 2.3, 7, ast);
  addBox(x - 0.7, x + 0.7, 0.55, 0.6, z - 0.5, z - 0.2, ST_WOOD, 0);
}

function genBeach() {
  let x = 0, z = 0, k = 0, n = 0, i = 0, ok = 0, s = 0;
  // palms along the planks, between them benches that look out to sea
  x = BCHX0 + 10; k = 0;
  while (x < BCHX1 - 6) {
    if (Math.abs(x - PIERX) > 8) {
      palm(x, BCHZ + 6.6, 5.6 + mod(k * 7, 5) * 0.35, k);
      if (mod(k, 2) == 0) {
        addBox(x + 9.2, x + 10.8, 0.38, 0.46, BCHZ + 6.2, BCHZ + 6.64, ST_WOOD, 0);
        addBox(x + 9.2, x + 10.8, 0.46, 0.9, BCHZ + 6.2, BCHZ + 6.26, ST_WOOD, 0);
        addBox(x + 9.4, x + 10.6, 0, 0.38, BCHZ + 6.38, BCHZ + 6.48, ST_POLE, 0);
      }
    }
    x += 20; k++;
  }
  k = 1;
  while (k <= 4) { kiosk(KIX[k], k); k++; }
  // two rows of sun shades (room left for the pier, the towers, the net)
  n = 0; s = 0;
  while (s < 2) {
    x = BCHX0 + 16 + s * 6;
    while (x < BCHX1 - 12) {
      z = 898 + s * 11 + mod(n * 13, 5) * 0.5;
      ok = 1;
      if (Math.abs(x - PIERX) < 9) ok = 0;
      if (Math.abs(x - TWX[1]) < 7 || Math.abs(x - TWX[2]) < 7) ok = 0;
      if (x > 506 && x < 536) ok = 0;
      if (mod(n * 11, 7) == 3) ok = 0;
      if (ok == 1) parasol(x, z, n);
      x += 12.5; n++;
    }
    s++;
  }
  guardTower(TWX[1], 917); guardTower(TWX[2], 917);
  // the net: two posts, the net between them, the field's lines, a ball
  addCyl(512, 904, 0.07, 0, 2.5, ST_POLE, 0); addCyl(530, 904, 0.07, 0, 2.5, ST_POLE, 0);
  addBox(512, 530, 1.5, 2.4, 903.97, 904.03, ST_SCAF, 0);
  addBox(512, 530, 0, 0.02, 895.9, 896, ST_WHITE, 0); addBox(512, 530, 0, 0.02, 912, 912.1, ST_WHITE, 0);
  addBox(512, 512.1, 0, 0.02, 896, 912, ST_WHITE, 0); addBox(529.9, 530, 0, 0.02, 896, 912, ST_WHITE, 0);
  addSphere(524, 0.12, 908.5, 0.12, ST_WHITE, 0);
  addInst(MESH_MAN_S, 517, 0, 900, 80, 1, ST_CLOTH + 2); addInst(MESH_MAN_A, 525.5, 0, 908, -100, 1, ST_CLOTH + 5);
  // boats, balls, a few who stand and look at the sea
  boat(222, 921, ST_PAINT + 2); boat(226.5, 919.5, ST_PAINT + 6); boat(738, 920, ST_PAINT + 5);
  k = 0;
  while (k < 7) {
    x = BCHX0 + 40 + k * 71 + mod(k * 29, 17);
    addSphere(x, 0.24, 914 + mod(k * 5, 6), 0.24, ST_BARR, 0);
    z = shoreZ(x + 6) - 2.4;
    addInst(MESH_MAN_S, x + 6, 0, z, 90 + mod(k * 37, 50) - 25, 1, ST_CLOTH + mod(k + 3, N_CLOTH));
    k++;
  }
  // ---- the pier: a slope up from the planks, a deck on posts out over the water (one walks
  // under it), rails, lamps ----
  addWedge(PIERX - 2.5, PIERX + 2.5, 0, 0, PIERH, BCHW, BCHW + 12, 6, ST_PLANK);
  addBox(PIERX - 2.5, PIERX + 2.5, PIERH - 0.2, PIERH, BCHW + 12, 946, ST_PLANK, 0);
  addBox(PIERX - 7, PIERX + 7, PIERH - 0.2, PIERH, 946, 957, ST_PLANK, 0);
  z = BCHW + 14;
  while (z < 957) {
    addCyl(PIERX - 2.2, z, 0.16, -1.4, PIERH - 0.2, ST_WOOD, 0); addCyl(PIERX + 2.2, z, 0.16, -1.4, PIERH - 0.2, ST_WOOD, 0);
    z += 8;
  }
  addCyl(PIERX - 6.6, 947, 0.16, -1.4, PIERH - 0.2, ST_WOOD, 0); addCyl(PIERX + 6.6, 947, 0.16, -1.4, PIERH - 0.2, ST_WOOD, 0);
  addCyl(PIERX - 6.6, 956, 0.16, -1.4, PIERH - 0.2, ST_WOOD, 0); addCyl(PIERX + 6.6, 956, 0.16, -1.4, PIERH - 0.2, ST_WOOD, 0);
  s = -1;
  while (s <= 1) {
    addBox(PIERX + s * 2.45 - 0.05, PIERX + s * 2.45 + 0.05, PIERH + 0.9, PIERH + 1, BCHW + 12, 946, ST_WOOD, 0);
    addBox(PIERX + s * 6.95 - 0.05, PIERX + s * 6.95 + 0.05, PIERH + 0.9, PIERH + 1, 946, 957, ST_WOOD, 0);
    if (s < 0) addBox(PIERX - 7, PIERX - 2.5, PIERH + 0.9, PIERH + 1, 945.95, 946.05, ST_WOOD, 0);
    else addBox(PIERX + 2.5, PIERX + 7, PIERH + 0.9, PIERH + 1, 945.95, 946.05, ST_WOOD, 0);
    z = BCHW + 12;
    while (z < 946) { addCyl(PIERX + s * 2.45, z, 0.045, PIERH, PIERH + 0.9, ST_WOOD, 0); z += 5; }
    z = 946;
    while (z < 957.5) { addCyl(PIERX + s * 6.95, z, 0.045, PIERH, PIERH + 0.9, ST_WOOD, 0); z += 5.5; }
    // lamps
    addCyl(PIERX + s * 2.3, 908, 0.06, PIERH, PIERH + 3.6, ST_POLE, 0); addSphere(PIERX + s * 2.3, PIERH + 3.8, 908, 0.3, ST_LAMP, 0);
    addCyl(PIERX + s * 2.3, 932, 0.06, PIERH, PIERH + 3.6, ST_POLE, 0); addSphere(PIERX + s * 2.3, PIERH + 3.8, 932, 0.3, ST_LAMP, 0);
    s += 2;
  }
  addBox(PIERX - 7, PIERX + 7, PIERH + 0.9, PIERH + 1, 956.95, 957.05, ST_WOOD, 0);
  // the light at its head, a bench, somebody who fishes
  addCyl(PIERX, 952.5, 1.5, PIERH, PIERH + 7, ST_BARR, 0);
  addCyl(PIERX, 952.5, 2, PIERH + 7, PIERH + 7.2, ST_STONE, 0);
  addSphere(PIERX, PIERH + 8.1, 952.5, 0.85, ST_LAMP, 0);
  addCyl(PIERX, 952.5, 1.15, PIERH + 8.9, PIERH + 9.1, ST_HYDR, 0);
  addCyl(PIERX - 0.9, 951.9, 0.05, PIERH + 7.2, PIERH + 8.9, ST_POLE, 0); addCyl(PIERX + 0.9, 951.9, 0.05, PIERH + 7.2, PIERH + 8.9, ST_POLE, 0);
  addCyl(PIERX, 953.6, 0.05, PIERH + 7.2, PIERH + 8.9, ST_POLE, 0);
  addBox(PIERX - 5.6, PIERX - 4, PIERH + 0.38, PIERH + 0.46, 949, 949.44, ST_WOOD, 0);
  addBox(PIERX - 5.4, PIERX - 4.2, PIERH, PIERH + 0.38, 949.17, 949.27, ST_POLE, 0);
  addInst(MESH_MAN_S, PIERX + 5.6, PIERH, 955.6, 90, 1, ST_CLOTH + 4);
  addGem(PIERX - 5, PIERH, 955);
  // ---- on the water: two rafts to swim to, the buoys, the moles ----
  k = 1;
  while (k <= 2) {
    addBox(RFX[k] - 2, RFX[k] + 2, -0.25, 0.35, 949, 953, ST_WOOD, 0);
    addCyl(RFX[k] - 1.7, 949.3, 0.2, -0.3, 0.5, ST_HYDR, 0); addCyl(RFX[k] + 1.7, 952.7, 0.2, -0.3, 0.5, ST_HYDR, 0);
    k++;
  }
  addGem(RFX[2], 0.35, 951);
  x = BCHX0 + 12;
  while (x < BCHX1 - 8) {
    if (Math.abs(x - PIERX) > 9) addSphere(x, 0.08, 958, 0.3, ST_CONE, 0);
    x += 13;
  }
  s = 0;
  while (s < 2) {
    x = BCHX0 + 1.5 + s * (BCHX1 - BCHX0 - 3);
    addBox(x - 1.5, x + 1.5, -1, 0.7, 922, 959.4, ST_STONE, 0);
    k = 0;
    while (k < 9) {
      addSphere(x + (1 - 2 * s) * (1.9 + mod(k * 7, 3) * 0.4), 0.1 + mod(k * 3, 4) * 0.12, 925 + k * 4.1, 1.05 + mod(k * 5, 4) * 0.2, ST_STONE, k + 1);
      k++;
    }
    s++;
  }
  // the wall along the sea, on either side of the beach
  addBox(0.6, BCHX0, 0, 1.1, WORLD - 0.6, WORLD, ST_STONE, 0);
  addBox(BCHX1, WORLD - 0.6, 0, 1.1, WORLD - 0.6, WORLD, ST_STONE, 0);
}
