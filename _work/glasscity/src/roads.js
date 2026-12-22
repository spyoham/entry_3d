// ============================================================
// What the streets have besides their paint: the medians of the boulevards, the bridges over the
// canal, the road that is carried over it. (The classes of the streets: scene.js; their paint:
// shade.js; how the traffic drives on them: cars.js.)
// ============================================================
// where the pillars of the road over the canal stand, along it
let PLZ = [274, 298, 336, 374, 398];

// How high the road is at (x, z) for what is at the height y there - on a bridge's hump, on the
// road over the canal (for what is as high as that road: under it one is on the ground) -> o
// (working variables: ryh, rxl)
function roadY(ax, az, ay) {
  let x = ax * 1, z = az * 1, y = ay * 1, o = 0, ryh = 0, rxl = 0;
  M_TOWN(rxl, x, z);
  if (rxl == 0) o = landY(x, z);
  else   if (z > FLY0 && z < FLY3) {
    if (x > FLYX - 8.7 && x < FLYX + 8.7) {
      ryh = FLYH;
      if (z < FLY1) ryh = (z - FLY0) * FLYH / (FLY1 - FLY0);
      else if (z > FLY2) ryh = (FLY3 - z) * FLYH / (FLY3 - FLY2);
      if (y > ryh - 2.4) o = ryh;
    } else if (z > 300 && z < 372 && x > 84 && x < 876) {
      rxl = x - Math.round(x / PITCH) * PITCH;
      if (rxl < 12 && rxl > -12) {
        o = BRH;
        if (z < 318) o = (z - 300) * 0.1;
        else if (z > 354) o = (372 - z) * 0.1;
      }
    }
  }
  return o;
}
// (v0.3: it was pasted where it is used; now the four places call the one function)
function M_ROADY(o, x, z, y) { o = roadY(x, z, y); }

// tubs of shrubs on a boulevard's median, every twelve metres between two crossings
function medianRow(ax, az, aalong) {
  let t = 24, x = ax * 1, z = az * 1, along = aalong * 1;
  while (t <= 72) {
    if (along == 0) {
      addBox(x + t - 1.3, x + t + 1.3, 0, 0.42, z - 0.36, z + 0.36, ST_STONE, 0);
      addSphere(x + t - 0.6, 0.62, z, 0.42, ST_LEAF, Math.floor(frnd() * 9000) + 1);
      addSphere(x + t + 0.6, 0.66, z, 0.46, ST_LEAF, Math.floor(frnd() * 9000) + 1);
    } else {
      addBox(x - 0.36, x + 0.36, 0, 0.42, z + t - 1.3, z + t + 1.3, ST_STONE, 0);
      addSphere(x, 0.62, z + t - 0.6, 0.42, ST_LEAF, Math.floor(frnd() * 9000) + 1);
      addSphere(x, 0.66, z + t + 0.6, 0.46, ST_LEAF, Math.floor(frnd() * 9000) + 1);
    }
    t += 12;
  }
}

// a bridge over the canal on the street x = xc: up, level, down; under the level part the water runs on
function bridge(axc) {
  let xc = axc * 1, s = -1, x = 0;
  addWedge(xc - 12, xc + 12, -0.9, 0, BRH, 300, 318, 6, ST_BRIDGE);
  addBox(xc - 12, xc + 12, BRH - 0.5, BRH, 318, 354, ST_BRIDGE, 0);
  addWedge(xc - 12, xc + 12, -0.9, 0, BRH, 354, 372, 7, ST_BRIDGE);
  while (s <= 1) {
    // its walls, a lamp on each
    x = xc + s * 11.85;
    addWedge(x - 0.15, x + 0.15, 0, 1.1, BRH + 1.1, 300, 318, 6, ST_STONE);
    addBox(x - 0.15, x + 0.15, BRH - 0.5, BRH + 1.1, 318, 354, ST_STONE, 0);
    addWedge(x - 0.15, x + 0.15, 0, 1.1, BRH + 1.1, 354, 372, 7, ST_STONE);
    addCyl(x, 336, 0.1, BRH + 1.1, BRH + 5.4, ST_POLE, 0);
    addSphere(x, BRH + 5.6, 336, 0.36, ST_LAMP, 0);
    // (the piers in the water)
    addBox(xc + s * 6 - 0.6, xc + s * 6 + 0.6, -1, BRH - 0.5, 335.2, 336.8, ST_STONE, 0);
    s += 2;
  }
}

// the road over the canal
function flyover() {
  let s = -1, x = 0, z = 0, k = 0;
  addWedge(FLYX - 8, FLYX + 8, 0, 0, FLYH, FLY0, FLY1, 6, ST_DECKZ);
  addBox(FLYX - 8, FLYX + 8, FLYH - 0.7, FLYH, FLY1, FLY2, ST_DECKZ, 0);
  addWedge(FLYX - 8, FLYX + 8, 0, 0, FLYH, FLY2, FLY3, 7, ST_DECKZ);
  while (s <= 1) {
    x = FLYX + s * 8.25;
    // its walls
    addWedge(x - 0.25, x + 0.25, 0, 1.1, FLYH + 1.1, FLY0, FLY1, 6, ST_STONE);
    addBox(x - 0.25, x + 0.25, FLYH - 0.7, FLYH + 1.1, FLY1, FLY2, ST_STONE, 0);
    addWedge(x - 0.25, x + 0.25, 0, 1.1, FLYH + 1.1, FLY2, FLY3, 7, ST_STONE);
    // what it stands on: pairs of pillars beside the streets it passes over, and on the old bridge
    k = 1;
    while (k <= 5) {
      z = PLZ[k];
      addBox(FLYX + s * 6.7 - 0.6, FLYX + s * 6.7 + 0.6, 0, FLYH - 0.7, z - 0.7, z + 0.7, ST_STONE, 0);
      k++;
    }
    // lamps along it
    z = FLY1 + 14;
    while (z < FLY2) {
      addCyl(x, z, 0.09, FLYH + 1.1, FLYH + 6, ST_POLE, 0);
      addSphere(x - s * 0.5, FLYH + 6.1, z, 0.36, ST_LAMP, 0);
      z += 36;
    }
    s += 2;
  }
  // a lit board over each way up
  addBox(FLYX - 8.5, FLYX - 8, 0, 6.6, FLY0 - 0.25, FLY0 + 0.25, ST_POLE, 0);
  addBox(FLYX + 8, FLYX + 8.5, 0, 6.6, FLY0 - 0.25, FLY0 + 0.25, ST_POLE, 0);
  addBox(FLYX - 8.5, FLYX + 8.5, 5.4, 6.6, FLY0 - 0.12, FLY0 + 0.12, ST_NEON + 2, 41);
  addBox(FLYX - 8.5, FLYX - 8, 0, 6.6, FLY3 - 0.25, FLY3 + 0.25, ST_POLE, 0);
  addBox(FLYX + 8, FLYX + 8.5, 0, 6.6, FLY3 - 0.25, FLY3 + 0.25, ST_POLE, 0);
  addBox(FLYX - 8.5, FLYX + 8.5, 5.4, 6.6, FLY3 - 0.12, FLY3 + 0.12, ST_NEON + 2, 43);
}

function genRoads() {
  let k = 0;
  // the medians of the boulevards (none on a bridge)
  while (k < NBLK) {
    // (nor where the beach is)
    if (k != 3 && k != 9) medianRow(480, k * PITCH, 1);
    medianRow(k * PITCH, 192, 0);
    medianRow(k * PITCH, 864, 0);
    k++;
  }
  k = 1;
  while (k <= 9) {
    if (k != 7) bridge(k * PITCH);
    k++;
  }
  flyover();
}
