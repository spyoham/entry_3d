// The eastern district of the town: houses with gardens, playing fields, works and stores, a
// supermarket - the blocks of the types 9 to 12 (scene.js, BTY). Plain JavaScript, run at build time.
const eR = (() => { let s = 424243; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
const pick = (a) => a[Math.floor(eR() * a.length)];
const seed9 = () => Math.floor(eR() * 9000) + 1;

// a place to build at with its own directions: u along the front (to the right when one stands
// before it), v from the front inwards; dir: where the front looks (0 -z, 1 +z, 2 -x, 3 +x)
function spot(cx, cz, dir, y0) {
  const at = (u, v) => (dir === 0 ? [cx + u, cz + v] : dir === 1 ? [cx - u, cz - v] : dir === 2 ? [cx + v, cz - u] : [cx - v, cz + u]);
  const box = (u0, u1, a, b, v0, v1, st, seed = 0) => {
    const [xa, za] = at(u0, v0), [xb, zb] = at(u1, v1);
    addBox(Math.min(xa, xb), Math.max(xa, xb), y0 + a, y0 + b, Math.min(za, zb), Math.max(za, zb), st, seed);
  };
  // a slope that rises inwards (in = 1) or towards the front (-1)
  const slope = (u0, u1, a, lo, hi, v0, v1, inw, st) => {
    const [xa, za] = at(u0, v0), [xb, zb] = at(u1, v1);
    const d = dir === 0 ? (inw > 0 ? 6 : 7) : dir === 1 ? (inw > 0 ? 7 : 6) : dir === 2 ? (inw > 0 ? 4 : 5) : (inw > 0 ? 5 : 4);
    addWedge(Math.min(xa, xb), Math.max(xa, xb), y0 + a, y0 + lo, y0 + hi, Math.min(za, zb), Math.max(za, zb), d, st);
  };
  const cyl = (u, v, r, a, b, st, seed = 0) => { const [x, z] = at(u, v); addCyl(x, z, r, y0 + a, y0 + b, st, seed); };
  const ball = (u, v, y, r, st, seed = 0) => { const [x, z] = at(u, v); addSphere(x, y0 + y, z, r, st, seed); };
  const loose = (kind, u, v, yaw, st, y = 0) => { const [x, z] = at(u, v); loosen(kind, x, y0 + y, z, yaw, st, np); };
  return { at, box, slope, cyl, ball, loose, y0 };
}
// a house about 10 by 9 on a lot 24 wide and 30 deep: front garden, drive, walls, a gabled roof, and
// behind it a lawn with a pool, a tree, a table or nothing
function house(cx, cz, dir, y0 = 0, { yard = true, big = null } = {}) {
  const s = spot(cx, cz, dir, y0), two = big ?? eR() < 0.4, w = 4.6 + 1.4 * eR(), d = 8.4 + 2 * eR(), h = two ? 6 : 3, st = ST_HOUSE + Math.floor(eR() * N_HOUSE), rf = ST_RTILE + Math.floor(eR() * N_RTILE);
  const f = 7, g = eR() < 0.65, sd = eR() < 0.5 ? 1 : -1, e = 0.45;
  s.box(-w, w, 0, h, f, f + d, st, seed9());
  // the roof: two slopes that meet over the middle, its ridge along the front
  const rise = d * 0.27;
  s.slope(-w - e, w + e, h, h + 0.12, h + rise, f - e, f + d / 2, 1, rf);
  s.slope(-w - e, w + e, h, h + 0.12, h + rise, f + d / 2, f + d + e, -1, rf);
  s.box(w * 0.45, w * 0.45 + 0.7, h, h + rise + 0.9, f + d * 0.62, f + d * 0.62 + 0.7, ST_BRICKS);
  // the door under a small roof, a step, a lamp beside it
  s.box(-0.55 - w * 0.2, 0.55 - w * 0.2, 0, 2.15, f - 0.06, f, ST_WOOD);
  s.box(-1.1 - w * 0.2, 1.1 - w * 0.2, 2.35, 2.47, f - 1.3, f, rf);
  s.box(-0.9 - w * 0.2, 0.9 - w * 0.2, 0, 0.14, f - 1.1, f, ST_STONE);
  s.ball(1.05 - w * 0.2, f - 0.15, 1.95, 0.11, ST_LAMP);
  // a garage and the drive to it, or a path
  if (g) {
    const u = sd * (w + 1.9);
    s.box(Math.min(u - 1.9, u + 1.9), Math.max(u - 1.9, u + 1.9), 0, 2.7, f + 1, f + 7, st, seed9());
    s.box(u - 2.1, u + 2.1, 2.7, 2.9, f + 0.7, f + 7.2, ST_ROOF);
    s.box(u - 1.4, u + 1.4, 0, 2.2, f + 0.94, f + 1, ST_STORE);
    s.box(u - 1.6, u + 1.6, 0, 0.03, 0, f + 0.94, ST_CONC);
  }
  s.box(-0.6 - w * 0.2, 0.6 - w * 0.2, 0, 0.03, 0, f - 1.1, ST_STONE);
  // the hedge or fence along the street
  const gaps = [[-1.3 - w * 0.2, 1.3 - w * 0.2]];
  if (g) gaps.push([sd * (w + 1.9) - 2, sd * (w + 1.9) + 2]);
  gaps.sort((a, b) => a[0] - b[0]);
  let u0 = -11.4;
  const hs = eR() < 0.6 ? [ST_HEDGE, 0.95, 0.6] : [ST_WHITE, 0.8, 0.12];
  for (const [a, b] of [...gaps, [11.4, 11.4]]) { if (a - u0 > 0.6) s.box(u0, a, 0, hs[1], 0.5, 0.5 + hs[2], hs[0], seed9()); u0 = Math.max(u0, b); }
  { const [x, z] = s.at(-1.7 - w * 0.2, 0.3); loosen(LK_BIN, x, y0, z, 0, ST_BIN, np); }
  if (!yard) return;
  const r = eR(), by = f + d + 2;
  if (r < 0.34) {
    // a pool
    s.box(-3.8, 3.8, 0, 0.16, by + 1.6, by + 6.4, ST_STONE); s.box(-3.3, 3.3, 0.1, 0.17, by + 2.1, by + 5.9, ST_POOL);
  } else if (r < 0.62) {
    const [x, z] = s.at(-4 + 8 * eR(), by + 4.5); treeAt(x, y0, z, 0.3 + 0.6 * eR(), seed9());
  } else if (r < 0.8) {
    // a table and two benches; a ball in the grass
    s.box(-1, 1, 0.68, 0.76, by + 3, by + 3.9, ST_WOOD); s.box(-0.1, 0.1, 0, 0.68, by + 3.3, by + 3.6, ST_POLE);
    s.loose(LK_BENCH, 0, by + 2.3, dir < 2 ? 90 : 0, ST_WOOD); s.loose(LK_BALL, 4 * eR() - 2, by + 6, 0, ST_PAINT + Math.floor(eR() * 6), 0.16);
  }
  // between the gardens
  s.box(11.6, 12, 0, 1.2, f, f + d + 9, eR() < 0.5 ? ST_HEDGE : ST_WOOD, seed9());
}
function housesBlock(bx, bz) {
  // three on the north side and three on the south, their gardens back to back
  for (let k = 0; k < 3; k++) { house(bx + 24 + k * 24, bz + 12.6, 0); house(bx + 24 + k * 24, bz + 83.4, 1); }
  addBox(bx + 12.4, bx + 83.6, 0, 1.3, bz + 47.8, bz + 48.2, ST_HEDGE, seed9());
}
// a goal: two posts, a bar, the net
function goal(x, z, d, y = 0) {
  for (const s of [-1, 1]) addCyl(x + s * 3.66, z, 0.07, y, y + 2.44, ST_WHITE, 0);
  addBox(x - 3.7, x + 3.7, y + 2.37, y + 2.5, z - 0.06, z + 0.06, ST_WHITE, 0);
  addBox(x - 3.66, x + 3.66, y, y + 2.4, z + d * 1.5 - 0.02, z + d * 1.5 + 0.02, ST_SCAF, 0);
}
function fieldBlock(bx, bz) {
  const x = bx + 48, z = bz + 48;
  goal(x, z - 32, -1); goal(x, z + 32, 1);
  loosen(LK_BALL, x, 0.16, z, 0, ST_WHITE, np); loosen(LK_BALL, x + 6, 0.16, z - 20, 0, ST_WHITE, np); loosen(LK_BALL, x - 9, 0.16, z + 13, 0, ST_PAINT + 1, np);
  for (const s of [-1, 1]) {
    // steps to sit on, lights on masts, benches
    for (let k = 0; k < 4; k++) addBox(x + s * (26.5 + k * 1.1), x + s * (26.5 + k * 1.1) + 1.1, 0, 0.45 * (k + 1), z - 22, z + 22, k % 2 ? ST_PAINT + 4 : ST_CONC, 0);
    for (const t of [-1, 1]) {
      addCyl(x + s * 33, z + t * 27, 0.2, 0, 14, ST_POLE, 0);
      addBox(x + s * 33 - 0.4, x + s * 33 + 0.4, 13.2, 14.6, z + t * 27 - 1.6, z + t * 27 + 1.6, ST_NEON + 7, 77);
    }
    loosen(LK_BENCH, x + s * 24.6, 0, z + 5, s > 0 ? 180 : 0, ST_WOOD, np); loosen(LK_BENCH, x + s * 24.6, 0, z - 5, s > 0 ? 180 : 0, ST_WOOD, np);
  }
  for (const [u, v] of [[-31, -33], [31, -33], [-31, 33], [31, 33], [-12, 34.4], [12, -34.4]]) treeAt(x + u, 0, z + v, 0.3 + 0.6 * eR(), seed9());
}
const CONTS = () => pick([ST_CONT, ST_CONT2, ST_CONT3, ST_CONT4]);
// containers in stacks: along x (or z), n across, m high at most
function stack(x, z, alongX, y0, hmax) {
  const h = 1 + Math.floor(eR() * hmax);
  for (let k = 0; k < h; k++) {
    const l = 6.05, w = 1.22, o = eR() * 0.16 - 0.08;
    if (alongX) addBox(x - l + o, x + l + o, y0 + k * 2.6, y0 + k * 2.6 + 2.59, z - w, z + w, CONTS(), 0);
    else addBox(x - w, x + w, y0 + k * 2.6, y0 + k * 2.6 + 2.59, z - l + o, z + l + o, CONTS(), 0);
  }
  return h;
}
// a shed: walls of sheet metal, a low roof of two slopes, gates, a lit sign
function shed(x0, x1, z0, z1, h, y0 = 0, st = ST_STORE) {
  const zm = (z0 + z1) / 2, r = (z1 - z0) * 0.1;
  addBox(x0, x1, y0, y0 + h, z0, z1, st, 0);
  addWedge(x0 - 0.3, x1 + 0.3, y0 + h, y0 + h + 0.15, y0 + h + r, z0 - 0.3, zm, 6, ST_STORE);
  addWedge(x0 - 0.3, x1 + 0.3, y0 + h, y0 + h + 0.15, y0 + h + r, zm, z1 + 0.3, 7, ST_STORE);
  const n = Math.max(1, Math.floor((x1 - x0) / 11));
  for (let k = 0; k < n; k++) { const c = x0 + (x1 - x0) * (k + 0.5) / n; addBox(c - 2, c + 2, y0, y0 + 4.2, z0 - 0.06, z0, ST_WARN, 0); addBox(c - 1.7, c + 1.7, y0, y0 + 3.9, z0 - 0.09, z0, ST_CONC, 0); addBox(c - 2, c + 2, y0, y0 + 4.2, z1, z1 + 0.06, ST_ROOF, 0); }
  addBox((x0 + x1) / 2 - 3, (x0 + x1) / 2 + 3, y0 + h - 1.6, y0 + h - 0.5, z0 - 0.25, z0 - 0.02, ST_NEON + Math.floor(eR() * N_NEON), seed9());
}
function crates(x, z, y0, n) { for (let k = 0; k < n; k++) loosen(LK_CRATE, x + (k % 3) * 1.12, y0 + Math.floor(k / 3) * 1.01, z, 0, ST_WOOD, np); }
function worksBlock(bx, bz, k) {
  const v = k % 4;
  if (v === 0) {
    // a works: a hall, two chimneys, tanks
    shed(bx + 16, bx + 58, bz + 18, bz + 46, 9);
    for (let i = 0; i < 2; i++) { addCyl(bx + 66 + i * 9, bz + 26, 1.7, 0, 34 + i * 7, i ? ST_BARR : ST_BRICKS, 0); addCyl(bx + 66 + i * 9, bz + 26, 2.3, 0, 3, ST_CONC, 0); }
    for (let i = 0; i < 3; i++) { addCyl(bx + 24 + i * 15, bz + 66, 5.6, 0, 8 + (i % 2) * 2, ST_WHITE, 0); addCyl(bx + 24 + i * 15, bz + 66, 5.8, 7.4 + (i % 2) * 2, 7.7 + (i % 2) * 2, ST_POLE, 0); addBox(bx + 29 + i * 15, bx + 30.2 + i * 15, 0, 8.6, bz + 59.4, bz + 60, ST_SCAF, 0); }
    addBox(bx + 58, bx + 75, 5, 5.7, bz + 25.6, bz + 26.4, ST_RUST, 0); addBox(bx + 24, bx + 54, 6, 6.5, bz + 65.7, bz + 66.3, ST_RUST, 0);
    for (let i = 0; i < 6; i++) loosen(LK_BARREL, bx + 70 + (i % 3) * 0.8, 0, bz + 58 + Math.floor(i / 3) * 0.8, 0, ST_HYDR, np);
  } else if (v === 1) {
    // a yard of containers
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) if (eR() < 0.86) stack(bx + 24 + i * 15.5 + (i > 1 ? 3 : 0), bz + 21 + j * 5.4 + (j > 1 ? 9 : 0), true, 0, 4);
    shed(bx + 18, bx + 44, bz + 62, bz + 80, 6.5);
    crates(bx + 54, bz + 64, 0, 9); crates(bx + 62, bz + 68, 0, 6);
    for (let i = 0; i < 4; i++) loosen(LK_BARREL, bx + 72 + (i % 2) * 0.8, 0, bz + 74 + Math.floor(i / 2) * 0.8, 0, ST_HYDR, np);
  } else if (v === 2) {
    // two long stores with loading ramps between them
    shed(bx + 15, bx + 81, bz + 15, bz + 34, 7.5); shed(bx + 15, bx + 81, bz + 62, bz + 81, 7.5, 0, ST_CONT3);
    addBox(bx + 30, bx + 50, 0, 1.2, bz + 45, bz + 51, ST_CONC, 0); addWedge(bx + 50, bx + 60, 0, 0, 1.2, bz + 45, bz + 51, 5, ST_CONC); addWedge(bx + 20, bx + 30, 0, 0, 1.2, bz + 45, bz + 51, 4, ST_CONC);
    crates(bx + 34, bz + 48, 1.2, 6); crates(bx + 68, bz + 40, 0, 6); crates(bx + 70, bz + 55, 0, 3);
  } else {
    // a breaker's yard: tyres, wrecks' walls, a pile of earth to climb
    for (let i = 0; i < 5; i++) stack(bx + 20 + i * 13.5, bz + 16.5, true, 0, 2);
    for (let i = 0; i < 4; i++) stack(bx + 81.5, bz + 28 + i * 13.5, false, 0, 2);
    addWedge(bx + 34, bx + 48, 0, 0, 4.4, bz + 40, bz + 52, 4, ST_SAND); addBox(bx + 48, bx + 56, 0, 4.4, bz + 40, bz + 52, ST_SAND, 0); addWedge(bx + 56, bx + 64, 0, 0, 4.4, bz + 40, bz + 52, 5, ST_SAND);
    for (let i = 0; i < 12; i++) loosen(LK_TYRE, bx + 20 + (i % 4) * 0.75, Math.floor(i / 4) * 0.245, bz + 70, 0, ST_TYRE, np);
    for (let i = 0; i < 5; i++) loosen(LK_BARREL, bx + 66 + (i % 3) * 0.8, 0, bz + 72 + Math.floor(i / 3) * 0.8, 0, ST_HYDR, np);
    shed(bx + 15, bx + 30, bz + 34, bz + 56, 5);
  }
  // the fence round it, a gate in each long side
  for (const z of [bz + 12.5, bz + 83.3]) for (const [a, b] of [[12.5, 40], [56, 83.5]]) addBox(bx + a, bx + b, 0, 2.1, z, z + 0.2, ST_SCAF, 0);
  for (const x of [bx + 12.5, bx + 83.3]) addBox(x, x + 0.2, 0, 2.1, bz + 12.7, bz + 83.3, ST_SCAF, 0);
}
function marketBlock(bx, bz) {
  // the store along the north side, glass towards the cars; its sign; shelters for the trolleys
  addBox(bx + 14, bx + 82, 0, 8, bz + 13, bz + 27, ST_STORE, 0);
  addBox(bx + 14, bx + 82, 4.6, 5, bz + 27, bz + 30, ST_WHITE, 0);
  for (let k = 0; k < 7; k++) { addBox(bx + 18 + k * 9, bx + 26 + k * 9, 0.4, 4.4, bz + 27, bz + 27.08, ST_GLASS + 3, k + 3); addCyl(bx + 17 + k * 10.3, bz + 29.6, 0.16, 0, 4.6, ST_WHITE, 0); }
  addBox(bx + 32, bx + 64, 5.4, 7.6, bz + 27, bz + 27.35, ST_NEON + 3, 501);
  addUse(bx + 22, 0, bz + 28.6, U_VEND, 0, 0, 0);
  addBox(bx + 21.5, bx + 22.5, 0, 1.9, bz + 27.1, bz + 27.7, ST_NEON + 5, 44);
  for (let k = 0; k < 3; k++) loosen(LK_TUB, bx + 40 + k * 8, 0, bz + 31, 0, ST_STONE, np);
  for (let k = 0; k < 4; k++) {
    const x = bx + 14 + k * 16 + 8;
    treeAt(x, 0, bz + 34.5, 0.2 + 0.3 * eR(), seed9());
    const p0 = np; lamp(x, bz + 58); loosen(LK_LAMP, x, 0, bz + 58, 0, ST_POLE, p0);
    loosen(LK_CONE, x + 1.5, 0, bz + 36, 0, ST_CONE, np);
  }
}
function genEast() {
  let n = 0;
  for (let bj = 0; bj < NBLK; bj++) for (let bi = NBLK; bi < NBX - 1; bi++) {
    const bx = bi * PITCH, bz = bj * PITCH, ty = BTY[bj * NBX + bi + 1];
    genBlock(bi, bj);
    if (ty === 9) housesBlock(bx, bz);
    else if (ty === 10) fieldBlock(bx, bz);
    else if (ty === 11) worksBlock(bx, bz, n++);
    else if (ty === 12) marketBlock(bx, bz);
  }
  genSignals(NBLK, NIX + 1);
  // the boulevard's median
  medianRow(12 * PITCH, 192, 0); medianRow(12 * PITCH, 480, 0); medianRow(12 * PITCH, 672, 0); medianRow(12 * PITCH, 864, 0);
  // what stands along the pavements
  for (let bj = 0; bj < NBLK; bj++) for (let bi = NBLK; bi < NBX - 1; bi++) for (let s = 0; s < 4; s++) for (let k = 0; k < 3; k++) {
    const r = eR(), t = 24 + k * 22, bx = bi * PITCH, bz = bj * PITCH, kind = r < 0.07 ? 1 : r < 0.16 ? 2 : r < 0.22 ? 3 : r < 0.27 ? 4 : r < 0.29 ? 5 : r < 0.33 ? 6 : k === 1 && (bi * 3 + bj * 5) % 9 === s ? 7 : 0;
    if (!kind) continue;
    if (s === 0) furn(kind, bx + t, bz + HWZ[bj + 1] + 1.2, 0, 1);
    else if (s === 1) furn(kind, bx + t, bz + PITCH - HWZ[bj + 2] - 1.2, 0, -1);
    else if (s === 2) furn(kind, bx + HWX[bi + 1] + 1.2, bz + t, 1, 1);
    else furn(kind, bx + PITCH - HWX[bi + 2] - 1.2, bz + t, 1, -1);
  }
  addGem(1104, 0, 624); addGem(1343, 0, 336); addGem(1008, 1.2, 912);
}
