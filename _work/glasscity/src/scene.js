// ============================================================
// The city: what it is made of, how it is laid out, and the grid the rays walk through.
//
// Lengths are metres, y is up. The city is NBLK x NBLK blocks, PITCH apart; the roads run along
// the lines x = k * PITCH and z = k * PITCH (16 wide, with a pavement of 4 on each side), so a
// block's own ground is 72 x 72. Everything is made here, when the work starts, from one seed.
//
// A primitive (PT: 1 box, 2 sphere, 3 upright cylinder) is six numbers PA..PF, a style PM and a
// seed PSD (what makes two buildings of one style differ):
//   box       PA..PF = x0 x1 y0 y1 z0 z1
//   sphere    PA PB PC = centre, PD = radius, PE = radius squared
//   cylinder  PA PB = centre (x, z), PC = radius, PD PE = y0 y1, PF = radius squared
// A mesh (a car, a person, a statue, a beacon) is not a primitive: it is placed as an instance (I..).
// The first instances are the game's own and are moved about by it (game.js): NCAR cars, NPED people,
// the player and NBK beacons. An instance whose mesh is 0 is not there.
// ============================================================
const NCAR = 112, NPED = 24, NBK = 8;
const I_PLAYER = NCAR + NPED + 1, I_BK0 = NCAR + NPED + 1, NOWN = NCAR + NPED + 1 + NBK;
const WORLD = 960, PITCH = 96, NBLK = 10;
// the grid's cells (CS wide, GW x GW of them) and the large cells (MS x MS small ones each)
const CS = 8, MS = 4;
const GW = WORLD / CS, NCELL = GW * GW, MSZ = CS * MS, GWM = GW / MS, NMAC = GWM * GWM;
const EPS = 0.0001;
const BIG = 1000000000;

let PT = [], PA = [], PB = [], PC = [], PD = [], PE = [], PF = [], PM = [], PSD = [];
let np = 0;
// the grid: cell c (1 + cz * GW + cx) holds GN[c] primitives, GI[GS[c]] onwards, none of them
// higher than GH[c]; GH0 is that height without the instances
let GS = [], GN = [], GH = [], GH0 = [], GI = [], GCUR = [];
// the highest thing in a large cell (with the instances: where one has been, it stays that high)
let GM = [], GM0 = [];
let hmax = 0;
// instances of meshes: where, turned how (cos and sin of the turn about y), how large (ISC, IIS = 1 / ISC),
// which mesh (0: none) and the style of its paint
let IX = [], IY = [], IZ = [], ICS = [], ISN = [], ISC = [], IIS = [], IMS = [], IST = [];
let ni = 0;
// the instances a cell holds: a chain from DH[c] through DN, the instance in DP; TCH: the cells that hold any
let DH = [], DP = [], DN = [], TCH = [];
let nTouch = 0, nLink = 0;
// styles
let SK = [], SAR = [], SAG = [], SAB = [], SF0 = [], STR = [], STG = [], STB = [], SMW = [], SFH = [], SFU = [], SFV = [];
// what a block is: 0 buildings, 1 the square with the mirror ball, 2 park, 3 canal, 4 the square with the pool,
// 5 park with a pond
let BTY = [
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  3, 3, 3, 3, 3, 3, 3, 3, 3, 3,
  0, 0, 0, 0, 1, 4, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 5, 2, 0, 0, 0, 0, 0, 0,
  0, 0, 2, 2, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
let gSeed = 20261220;

const K_PLAIN = 1, K_FACADE = 2, K_MIRROR = 3, K_SIGN = 4, K_LEAF = 5, K_LAMP = 6, K_SIGNAL = 7;
const ST_ROOF = 1, ST_MECH = 2, ST_CONC = 3, ST_STONE = 4, ST_MARBLE = 5, ST_POLE = 6, ST_TRUNK = 7, ST_LEAF = 8, ST_LAMP = 9;
const ST_CHROME = 10, ST_GOLD = 11, ST_COPPER = 12, ST_STEEL = 13;
const ST_GLASS = 14, N_GLASS = 5, ST_MASON = 19, N_MASON = 4, ST_NEON = 23, N_NEON = 8, ST_PAINT = 31, N_PAINT = 8, ST_IVORY = 39;
const ST_CLOTH = 40, N_CLOTH = 8, ST_SIGNAL = 48;
// (the meshes' numbers, MESH_..., come with their lists: mesh.mjs)

function rnd() {
  gSeed = mod(gSeed * 16807, 2147483647);
  return gSeed / 2147483647;
}

// kind; the wall's (or the whole thing's) colour; how much it mirrors head-on and in what tint (a sign: its
// light); a facade: the width of a window bay, the height of a storey, the share of a bay that is
// frame on each side and the share of a storey that is wall
function addStyle(kind, ar, ag, ab, f0, tr, tg, tb, mw, fh, fu, fv) {
  SK.push(kind * 1); SAR.push(ar * 1); SAG.push(ag * 1); SAB.push(ab * 1); SF0.push(f0 * 1); STR.push(tr * 1); STG.push(tg * 1); STB.push(tb * 1);
  SMW.push(mw * 1); SFH.push(fh * 1); SFU.push(fu * 1); SFV.push(fv * 1);
}

function styles() {
  addStyle(K_PLAIN, 0.3, 0.3, 0.32, 0, 1, 1, 1, 0, 0, 0, 0);            // 1 roof
  addStyle(K_PLAIN, 0.5, 0.5, 0.52, 0, 1, 1, 1, 0, 0, 0, 0);            // 2 machines on a roof
  addStyle(K_PLAIN, 0.62, 0.61, 0.58, 0, 1, 1, 1, 0, 0, 0, 0);          // 3 concrete
  addStyle(K_PLAIN, 0.5, 0.48, 0.45, 0, 1, 1, 1, 0, 0, 0, 0);           // 4 stone
  addStyle(K_PLAIN, 0.82, 0.8, 0.76, 0.05, 1, 1, 1, 0, 0, 0, 0);        // 5 marble
  addStyle(K_PLAIN, 0.07, 0.07, 0.08, 0, 1, 1, 1, 0, 0, 0, 0);          // 6 pole
  addStyle(K_PLAIN, 0.24, 0.16, 0.09, 0, 1, 1, 1, 0, 0, 0, 0);          // 7 trunk
  addStyle(K_LEAF, 0.11, 0.3, 0.07, 0, 1, 1, 1, 0, 0, 0, 0);            // 8 leaves
  addStyle(K_LAMP, 0.8, 0.8, 0.75, 0, 1, 0.82, 0.55, 0, 0, 0, 0);       // 9 lamp
  addStyle(K_MIRROR, 0, 0, 0, 0.93, 1, 1, 1, 0, 0, 0, 0);               // 10 chrome
  addStyle(K_MIRROR, 0, 0, 0, 0.9, 1, 0.78, 0.34, 0, 0, 0, 0);          // 11 gold
  addStyle(K_MIRROR, 0, 0, 0, 0.9, 0.97, 0.62, 0.46, 0, 0, 0, 0);       // 12 copper
  addStyle(K_MIRROR, 0, 0, 0, 0.86, 0.6, 0.76, 1, 0, 0, 0, 0);          // 13 blue steel
  // glass walls
  addStyle(K_FACADE, 0.12, 0.14, 0.18, 0.42, 0.72, 0.86, 1, 1.6, 3.6, 0.04, 0.22);     // 14 blue
  addStyle(K_FACADE, 0.1, 0.13, 0.12, 0.38, 0.7, 0.95, 0.85, 2, 3.8, 0.05, 0.2);       // 15 green
  addStyle(K_FACADE, 0.2, 0.15, 0.1, 0.5, 1, 0.8, 0.55, 1.8, 3.7, 0.04, 0.25);         // 16 bronze
  addStyle(K_FACADE, 0.05, 0.05, 0.06, 0.28, 0.8, 0.85, 0.9, 1.5, 3.5, 0.03, 0.18);    // 17 dark
  addStyle(K_FACADE, 0.6, 0.62, 0.65, 0.6, 0.95, 0.97, 1, 2.4, 3.9, 0.06, 0.2);        // 18 silver
  // walls with windows in them
  addStyle(K_FACADE, 0.5, 0.24, 0.17, 0.1, 0.8, 0.85, 0.9, 3.2, 3.3, 0.26, 0.5);       // 19 brick
  addStyle(K_FACADE, 0.6, 0.58, 0.54, 0.1, 0.8, 0.85, 0.9, 3.6, 3.4, 0.22, 0.45);      // 20 concrete
  addStyle(K_FACADE, 0.86, 0.86, 0.84, 0.2, 0.8, 0.88, 0.95, 6, 3.6, 0.02, 0.5);       // 21 white, bands of window
  addStyle(K_FACADE, 0.7, 0.6, 0.45, 0.12, 0.85, 0.85, 0.85, 2.8, 3.5, 0.3, 0.42);     // 22 sandstone
  // signs
  addStyle(K_SIGN, 0, 0, 0, 0, 1, 0.15, 0.1, 0, 0, 0, 0);       // 23 red
  addStyle(K_SIGN, 0, 0, 0, 0, 1, 0.2, 0.6, 0, 0, 0, 0);        // 24 pink
  addStyle(K_SIGN, 0, 0, 0, 0, 0.1, 0.9, 1, 0, 0, 0, 0);        // 25 cyan
  addStyle(K_SIGN, 0, 0, 0, 0, 1, 0.85, 0.15, 0, 0, 0, 0);      // 26 yellow
  addStyle(K_SIGN, 0, 0, 0, 0, 0.2, 1, 0.3, 0, 0, 0, 0);        // 27 green
  addStyle(K_SIGN, 0, 0, 0, 0, 0.25, 0.45, 1, 0, 0, 0, 0);      // 28 blue
  addStyle(K_SIGN, 0, 0, 0, 0, 1, 0.5, 0.1, 0, 0, 0, 0);        // 29 orange
  addStyle(K_SIGN, 0, 0, 0, 0, 1, 1, 0.95, 0, 0, 0, 0);         // 30 white
  // car paint
  addStyle(K_PLAIN, 0.7, 0.03, 0.03, 0.07, 1, 1, 1, 0, 0, 0, 0);        // 31 red
  addStyle(K_PLAIN, 0.85, 0.6, 0.02, 0.07, 1, 1, 1, 0, 0, 0, 0);        // 32 yellow
  addStyle(K_PLAIN, 0.85, 0.85, 0.85, 0.07, 1, 1, 1, 0, 0, 0, 0);       // 33 white
  addStyle(K_PLAIN, 0.03, 0.03, 0.035, 0.07, 1, 1, 1, 0, 0, 0, 0);      // 34 black
  addStyle(K_PLAIN, 0.05, 0.15, 0.6, 0.07, 1, 1, 1, 0, 0, 0, 0);        // 35 blue
  addStyle(K_PLAIN, 0.55, 0.57, 0.6, 0.07, 1, 1, 1, 0, 0, 0, 0);        // 36 silver
  addStyle(K_PLAIN, 0.9, 0.35, 0.03, 0.07, 1, 1, 1, 0, 0, 0, 0);        // 37 orange
  addStyle(K_PLAIN, 0.05, 0.4, 0.15, 0.07, 1, 1, 1, 0, 0, 0, 0);        // 38 green
  addStyle(K_PLAIN, 0.85, 0.82, 0.7, 0.08, 1, 1, 1, 0, 0, 0, 0);        // 39 ivory
  // clothes
  addStyle(K_PLAIN, 0.75, 0.2, 0.15, 0, 1, 1, 1, 0, 0, 0, 0);           // 40 red
  addStyle(K_PLAIN, 0.2, 0.3, 0.65, 0, 1, 1, 1, 0, 0, 0, 0);            // 41 blue
  addStyle(K_PLAIN, 0.85, 0.85, 0.82, 0, 1, 1, 1, 0, 0, 0, 0);          // 42 white
  addStyle(K_PLAIN, 0.12, 0.12, 0.13, 0, 1, 1, 1, 0, 0, 0, 0);          // 43 black
  addStyle(K_PLAIN, 0.25, 0.5, 0.25, 0, 1, 1, 1, 0, 0, 0, 0);           // 44 green
  addStyle(K_PLAIN, 0.85, 0.7, 0.2, 0, 1, 1, 1, 0, 0, 0, 0);            // 45 yellow
  addStyle(K_PLAIN, 0.55, 0.35, 0.6, 0, 1, 1, 1, 0, 0, 0, 0);           // 46 purple
  addStyle(K_PLAIN, 0.95, 0.42, 0.05, 0, 1, 1, 1, 0, 0, 0, 0);          // 47 orange (the player's jacket)
  addStyle(K_SIGNAL, 0.04, 0.04, 0.045, 0, 1, 1, 1, 0, 0, 0, 0);        // 48 a traffic light
}

function addBox(x0, x1, y0, y1, z0, z1, style, seed) {
  PT.push(1); PA.push(x0 * 1); PB.push(x1 * 1); PC.push(y0 * 1); PD.push(y1 * 1); PE.push(z0 * 1); PF.push(z1 * 1); PM.push(style * 1); PSD.push(seed * 1);
  np++;
}
function addSphere(cx, cy, cz, r, style, seed) {
  PT.push(2); PA.push(cx * 1); PB.push(cy * 1); PC.push(cz * 1); PD.push(r * 1); PE.push(r * r); PF.push(0); PM.push(style * 1); PSD.push(seed * 1);
  np++;
}
function addCyl(cx, cz, r, y0, y1, style, seed) {
  PT.push(3); PA.push(cx * 1); PB.push(cz * 1); PC.push(r * 1); PD.push(y0 * 1); PE.push(y1 * 1); PF.push(r * r); PM.push(style * 1); PSD.push(seed * 1);
  np++;
}
function addInst(mesh, x, y, z, yaw, scale, style) {
  IX.push(x * 1); IY.push(y * 1); IZ.push(z * 1); ICS.push(cosd(yaw)); ISN.push(sind(yaw)); ISC.push(scale * 1); IIS.push(1 / scale);
  IMS.push(mesh * 1); IST.push(style * 1); IDM.push(1);
  ni++;
}

function lamp(x, z) {
  addCyl(x, z, 0.14, 0, 7.2, ST_POLE, 0);
  addSphere(x, 7.5, z, 0.45, ST_LAMP, 0);
}
function tree(x, z, size) {
  let th = 2.2 + 1.6 * size, cr = 1.8 + 1.5 * size;
  let seed = Math.floor(rnd() * 9000) + 1;
  addCyl(x, z, 0.22 + 0.08 * size, 0, th + 0.6, ST_TRUNK, 0);
  // the crown: a few balls of leaves, pushed into each other
  let a = mod(seed * 37, 360);
  addSphere(x, th + cr * 0.7, z, cr, ST_LEAF, seed);
  addSphere(x + cosd(a) * cr * 0.55, th + cr * 1.08, z + sind(a) * cr * 0.55, cr * 0.72, ST_LEAF, seed + 7);
  addSphere(x - cosd(a) * cr * 0.52, th + cr * 0.5, z - sind(a) * cr * 0.52, cr * 0.66, ST_LEAF, seed + 13);
  if (size > 0.5) addSphere(x + cosd(a + 100) * cr * 0.42, th + cr * 1.4, z + sind(a + 100) * cr * 0.42, cr * 0.6, ST_LEAF, seed + 19);
}

// One building on the plot (x0, z0), w by d, about h high: its style, its shape (a slab, a tower
// with set-backs, a round tower), what stands on its roof and what hangs on it.
function tower(x0, z0, w, d, h) {
  let seed = Math.floor(rnd() * 9000) + 1;
  let st = ST_MASON + Math.floor(rnd() * N_MASON);
  let r = rnd();
  if (h > 55) { if (r < 0.82) st = ST_GLASS + Math.floor(rnd() * N_GLASS); }
  else if (r < 0.3) st = ST_GLASS + Math.floor(rnd() * N_GLASS);
  let x1 = x0 + w, z1 = z0 + d, cx = x0 + w / 2, cz = z0 + d / 2;
  let top = h, tw = w, td = d;
  let rr = rnd();
  let ins = 0, h1 = 0, h2 = 0, rad = 0;
  if (h > 70 && w > 26 && d > 26 && rr < 0.16) {
    // a round tower
    rad = Math.min(w, d) / 2 - 1;
    addCyl(cx, cz, rad, 0, h, st, seed);
    addCyl(cx, cz, rad * 0.55, h, h + 4, ST_MECH, seed);
    top = h + 4; tw = rad; td = rad;
  } else if (h > 60 && rr < 0.66) {
    // set-backs
    h1 = h * (0.5 + 0.25 * rnd());
    ins = Math.min(w, d) * (0.09 + 0.07 * rnd());
    addBox(x0, x1, 0, h1, z0, z1, st, seed);
    if (h > 130 && rnd() < 0.6) {
      h2 = h1 + (h - h1) * (0.5 + 0.2 * rnd());
      addBox(x0 + ins, x1 - ins, h1, h2, z0 + ins, z1 - ins, st, seed);
      addBox(x0 + 2 * ins, x1 - 2 * ins, h2, h, z0 + 2 * ins, z1 - 2 * ins, st, seed);
      tw = w - 4 * ins; td = d - 4 * ins;
    } else {
      addBox(x0 + ins, x1 - ins, h1, h, z0 + ins, z1 - ins, st, seed);
      tw = w - 2 * ins; td = d - 2 * ins;
    }
  } else {
    addBox(x0, x1, 0, h, z0, z1, st, seed);
  }
  // on the roof
  if (tw > 12 && td > 12) addBox(cx - tw * 0.2, cx + tw * 0.2, top, top + 3.2, cz - td * 0.16, cz + td * 0.16, ST_MECH, seed);
  if (tw > 16 && rnd() < 0.5) addBox(cx + tw * 0.26, cx + tw * 0.4, top, top + 1.8, cz - td * 0.3, cz - td * 0.05, ST_MECH, seed);
  if (h > 110 && rnd() < 0.55) addCyl(cx, cz, 0.45, top + 3.2, top + 24 + 30 * rnd(), ST_POLE, 0);
  // a sign on the roof, or one up the wall
  let sg = ST_NEON + Math.floor(rnd() * N_NEON);
  let sw = 0, sh = 0;
  r = rnd();
  if (h < 110 && top == h && r < 0.3) {
    sw = Math.min(tw * 0.7, 18); sh = 3 + 2.5 * rnd();
    if (rnd() < 0.5) addBox(cx - sw / 2, cx + sw / 2, top + 0.5, top + 0.5 + sh, cz - td / 2 + 0.3, cz - td / 2 + 0.9, sg, seed);
    else addBox(cx - tw / 2 + 0.3, cx - tw / 2 + 0.9, top + 0.5, top + 0.5 + sh, cz - sw / 2, cz + sw / 2, sg, seed);
  } else if (h > 24 && rad == 0 && r > 0.72) {
    sh = Math.min(h * 0.4, 22);
    if (rnd() < 0.5) addBox(x0 - 0.9, x0, h * 0.22, h * 0.22 + sh, z0 + 1.5, z0 + 3.1, sg, seed);
    else addBox(x1 - 3.1, x1 - 1.5, h * 0.22, h * 0.22 + sh, z1, z1 + 0.9, sg, seed);
  }
}

function genBlock(bi, bj) {
  let bx = bi * PITCH, bz = bj * PITCH;
  let ty = BTY[bj * NBLK + bi + 1];
  let dxc = bi + 0.5 - 5.2, dzc = bj + 0.5 - 5.6;
  // how high the town is here: highest in the middle
  let hz = 24 + 235 / (1 + (dxc * dxc + dzc * dzc) / 4.5);
  let x0 = bx + 14, z0 = bz + 14;
  let r = rnd();
  let i = 0, j = 0, k = 0, h = 0, w = 0, tx = 0, tz = 0, ok = 0, a = 0;
  if (ty == 0) {
    if (r < 0.3) {
      // one tower on a base
      h = hz * (0.75 + 0.35 * rnd());
      addBox(x0, x0 + 68, 0, 9 + 6 * rnd(), z0, z0 + 68, ST_MASON + Math.floor(rnd() * N_MASON), Math.floor(rnd() * 9000) + 1);
      w = 38 + 14 * rnd();
      tower(x0 + (68 - w) * rnd(), z0 + (68 - w) * rnd(), w, w * (0.8 + 0.2 * rnd()), h);
    } else if (r < 0.68) {
      // four plots
      j = 0;
      while (j < 2) {
        i = 0;
        while (i < 2) {
          h = hz * (0.3 + 0.7 * rnd());
          a = 3 * rnd();
          tower(x0 + i * 36 + a, z0 + j * 36 + a, 32 - 2 * a, 32 - 2 * a, h);
          i++;
        }
        j++;
      }
    } else if (r < 0.86) {
      // two slabs
      if (rnd() < 0.5) {
        tower(x0, z0, 68, 30, hz * (0.4 + 0.6 * rnd()));
        tower(x0, z0 + 38, 68, 30, hz * (0.4 + 0.6 * rnd()));
      } else {
        tower(x0, z0, 30, 68, hz * (0.4 + 0.6 * rnd()));
        tower(x0 + 38, z0, 30, 68, hz * (0.4 + 0.6 * rnd()));
      }
    } else {
      // nine small ones
      j = 0;
      while (j < 3) {
        i = 0;
        while (i < 3) {
          h = 10 + (hz * 0.3) * rnd();
          tower(x0 + i * 24, z0 + j * 24, 20, 20, h);
          i++;
        }
        j++;
      }
    }
  }
  if (ty == 1) {
    // the mirror ball and four smaller ones
    addSphere(bx + 48, 12, bz + 48, 12, ST_CHROME, 0);
    addSphere(bx + 22, 3.5, bz + 22, 3.5, ST_GOLD, 0);
    addSphere(bx + 74, 3.5, bz + 22, 3.5, ST_STEEL, 0);
    addSphere(bx + 22, 3.5, bz + 74, 3.5, ST_COPPER, 0);
    addSphere(bx + 74, 3.5, bz + 74, 3.5, ST_CHROME, 0);
    addCyl(bx + 22, bz + 48, 1.2, 0, 1, ST_MARBLE, 0);
    addInst(MESH_TOP, bx + 22, 1, bz + 48, 0, 7, ST_GOLD);
    addCyl(bx + 74, bz + 48, 1.2, 0, 1, ST_MARBLE, 0);
    addInst(MESH_TOP, bx + 74, 1, bz + 48, 0, 7, ST_STEEL);
  }
  if (ty == 4) {
    // the pool, the knight in its middle and a glass pyramid at each corner
    addBox(bx + 43, bx + 53, 0, 3, bz + 43, bz + 53, ST_MARBLE, 0);
    addInst(MESH_KNIGHT, bx + 48, 3, bz + 48, 200, 7, ST_IVORY);
    // (a rim round the water and a step under each pyramid: what a car cannot drive through)
    addBox(bx + 26.9, bx + 69.1, 0, 0.5, bz + 26.9, bz + 27.9, ST_MARBLE, 0);
    addBox(bx + 26.9, bx + 69.1, 0, 0.5, bz + 68.1, bz + 69.1, ST_MARBLE, 0);
    addBox(bx + 26.9, bx + 27.9, 0, 0.5, bz + 27.9, bz + 68.1, ST_MARBLE, 0);
    addBox(bx + 68.1, bx + 69.1, 0, 0.5, bz + 27.9, bz + 68.1, ST_MARBLE, 0);
    j = 0;
    while (j < 2) {
      i = 0;
      while (i < 2) {
        addBox(bx + 15.8 + i * 54, bx + 26.2 + i * 54, 0, 0.3, bz + 15.8 + j * 54, bz + 26.2 + j * 54, ST_MARBLE, 0);
        addInst(MESH_PYR, bx + 21 + i * 54, 0.3, bz + 21 + j * 54, 0, 5, 0);
        i++;
      }
      j++;
    }
  }
  if (ty == 2 || ty == 5) {
    k = 0;
    while (k < 34) {
      tx = 16 + 64 * rnd(); tz = 16 + 64 * rnd();
      ok = 1;
      // not on the paths, not in the pond
      if (Math.abs(tx - 48) < 4 || Math.abs(tz - 48) < 4) ok = 0;
      if (ty == 5 && (tx - 48) * (tx - 48) + (tz - 48) * (tz - 48) < 400) ok = 0;
      if (ok == 1) tree(bx + tx, bz + tz, rnd());
      k++;
    }
  }
  if (ty == 3) {
    // the canal's walls
    addBox(bx + 12, bx + 84, 0, 1, bz + 12, bz + 12.7, ST_STONE, 0);
    addBox(bx + 12, bx + 84, 0, 1, bz + 83.3, bz + 84, ST_STONE, 0);
    addBox(bx + 12, bx + 12.7, 0, 1, bz + 12.7, bz + 83.3, ST_STONE, 0);
    addBox(bx + 83.3, bx + 84, 0, 1, bz + 12.7, bz + 83.3, ST_STONE, 0);
  }
  // lamps along the kerb, trees along the avenues of the middle
  lamp(bx + 9.6, bz + 9.6); lamp(bx + 86.4, bz + 9.6); lamp(bx + 9.6, bz + 86.4); lamp(bx + 86.4, bz + 86.4);
  lamp(bx + 48, bz + 9.6); lamp(bx + 48, bz + 86.4); lamp(bx + 9.6, bz + 48); lamp(bx + 86.4, bz + 48);
  if (bj >= 4 && bj <= 6 && ty != 3) {
    tree(bx + 28, bz + 10, 0.3 + 0.4 * rnd()); tree(bx + 68, bz + 10, 0.3 + 0.4 * rnd());
    tree(bx + 28, bz + 86, 0.3 + 0.4 * rnd()); tree(bx + 68, bz + 86, 0.3 + 0.4 * rnd());
  }
}

// The traffic lights: at every crossing of two streets a head on each corner's lamp post, facing
// the cars that come towards it on their side of the street. Its seed: the side with the lamps
// (as surf numbers a box's sides) * 10 + the crossing's place in the lights' round (0 to 3).
function genSignals() {
  let i = 1, j = 1, xc = 0, zc = 0, ph = 0;
  while (j < NBLK) {
    i = 1;
    while (i < NBLK) {
      xc = i * PITCH; zc = j * PITCH;
      ph = mod(i * 7 + j * 11, 4);
      addBox(xc + 9.45, xc + 9.75, 5.2, 5.75, zc + 7.85, zc + 9.45, ST_SIGNAL, 10 + ph);
      addBox(xc - 9.75, xc - 9.45, 5.2, 5.75, zc - 9.45, zc - 7.85, ST_SIGNAL, 20 + ph);
      addBox(xc - 9.45, xc - 7.85, 5.2, 5.75, zc + 9.45, zc + 9.75, ST_SIGNAL, 50 + ph);
      addBox(xc + 7.85, xc + 9.45, 5.2, 5.75, zc - 9.75, zc - 9.45, ST_SIGNAL, 60 + ph);
      i++;
    }
    j++;
  }
}

// the wall along the sea, all round the town
function genSeaWall() {
  addBox(0, 0.6, 0, 1.1, 0, WORLD, ST_STONE, 0);
  addBox(WORLD - 0.6, WORLD, 0, 1.1, 0, WORLD, ST_STONE, 0);
  addBox(0.6, WORLD - 0.6, 0, 1.1, 0, 0.6, ST_STONE, 0);
  addBox(0.6, WORLD - 0.6, 0, 1.1, WORLD - 0.6, WORLD, ST_STONE, 0);
}

// room for the game's own instances: they come first, so a car's number is its instance's
function genOwn() {
  let k = 0;
  while (k < NOWN) { addInst(0, 0, 0, 0, 0, 1, ST_PAINT); k++; }
}

function genCity() {
  let bi = 0, bj = 0;
  styles();
  genOwn();
  while (bj < NBLK) {
    bi = 0;
    while (bi < NBLK) { genBlock(bi, bj); bi++; }
    bj++;
  }
  genSignals();
  genSeaWall();
}

// the box a primitive lies in, seen from above, and its top
function M_PBOX(p) {
  if (PT[p] == 1) { x0 = PA[p]; x1 = PB[p]; z0 = PE[p]; z1 = PF[p]; top = PD[p]; }
  else if (PT[p] == 2) { x0 = PA[p] - PD[p]; x1 = PA[p] + PD[p]; z0 = PC[p] - PD[p]; z1 = PC[p] + PD[p]; top = PB[p] + PD[p]; }
  else { x0 = PA[p] - PC[p]; x1 = PA[p] + PC[p]; z0 = PB[p] - PC[p]; z1 = PB[p] + PC[p]; top = PE[p]; }
  cx0 = Math.floor(x0 / CS); cx1 = Math.floor(x1 / CS); cz0 = Math.floor(z0 / CS); cz1 = Math.floor(z1 / CS);
  if (cx0 < 0) cx0 = 0;
  if (cz0 < 0) cz0 = 0;
  if (cx1 > GW - 1) cx1 = GW - 1;
  if (cz1 > GW - 1) cz1 = GW - 1;
}

function gridBuild() {
  let c = 1, p = 1, k = 1, cx = 0, cz = 0;
  while (c <= NCELL) { GS.push(0); GN.push(0); GH.push(0); GH0.push(0); GCUR.push(0); DH.push(0); c++; }
  while (p <= np) {
    M_PBOX(p);
    cz = cz0;
    while (cz <= cz1) {
      cx = cx0;
      while (cx <= cx1) {
        c = cz * GW + cx + 1;
        GN[c] += 1;
        if (top > GH0[c]) GH0[c] = top;
        cx++;
      }
      cz++;
    }
    if (top > hmax) hmax = top;
    p++;
  }
  c = 1; k = 1;
  while (c <= NCELL) { GS[c] = k; GCUR[c] = k; k += GN[c]; GH[c] = GH0[c]; c++; }
  while (GI.length < k) GI.push(0);
  p = 1;
  while (p <= np) {
    M_PBOX(p);
    cz = cz0;
    while (cz <= cz1) {
      cx = cx0;
      while (cx <= cx1) {
        c = cz * GW + cx + 1;
        GI[GCUR[c]] = p;
        GCUR[c] += 1;
        cx++;
      }
      cz++;
    }
    p++;
  }
  hmax = hmax + 1;
  c = 1;
  while (c <= NMAC) { GM.push(0); c++; }
  c = 1;
  while (c <= NCELL) {
    k = Math.floor(Math.floor((c - 1) / GW) / MS) * GWM + Math.floor(mod(c - 1, GW) / MS) + 1;
    if (GH0[c] > GM[k]) GM[k] = GH0[c];
    c++;
  }
  c = 1;
  while (c <= NMAC) { GM0.push(GM[c] * 1); c++; }
  p = 1;
  while (p <= np) { MB.push(0); p++; }
  p = 1;
  while (p <= ni) { MBI.push(0); p++; }
  // room for the instances' chains
  k = 0;
  while (k < ni * 16 + 16) { DP.push(0); DN.push(0); TCH.push(0); k++; }
}

// Which cells hold which instances (the cars move, so this is done for every picture)
function instBucket() {
  let k = 1, c = 0, i = 1, cx = 0, cz = 0, rad = 0, top = 0, cx0 = 0, cx1 = 0, cz0 = 0, cz1 = 0;
  while (k <= nTouch) {
    c = TCH[k]; DH[c] = 0; GH[c] = GH0[c];
    cx = Math.floor(Math.floor((c - 1) / GW) / MS) * GWM + Math.floor(mod(c - 1, GW) / MS) + 1;
    GM[cx] = GM0[cx];
    k++;
  }
  nTouch = 0; nLink = 0;
  while (i <= ni) {
    if (IMS[i] > 0) {
    rad = MRD[IMS[i]] * ISC[i];
    top = IY[i] + MHT[IMS[i]] * ISC[i];
    cx0 = Math.floor((IX[i] - rad) / CS); cx1 = Math.floor((IX[i] + rad) / CS);
    cz0 = Math.floor((IZ[i] - rad) / CS); cz1 = Math.floor((IZ[i] + rad) / CS);
    if (cx0 < 0) cx0 = 0;
    if (cz0 < 0) cz0 = 0;
    if (cx1 > GW - 1) cx1 = GW - 1;
    if (cz1 > GW - 1) cz1 = GW - 1;
    cz = cz0;
    while (cz <= cz1) {
      cx = cx0;
      while (cx <= cx1) {
        c = cz * GW + cx + 1;
        nLink++;
        DP[nLink] = i; DN[nLink] = DH[c];
        if (DH[c] == 0) { nTouch++; TCH[nTouch] = c; }
        DH[c] = nLink;
        if (top > GH[c]) GH[c] = top;
        k = Math.floor(cz / MS) * GWM + Math.floor(cx / MS) + 1;
        if (top > GM[k]) GM[k] = top;
        cx++;
      }
      cz++;
    }
    }
    i++;
  }
}

// The walks' numbers start again before they get large (a small whole number is quicker).
function rayReset() {
  let p = 1;
  if (rayN > 900000000) {
    rayN = 0;
    while (p <= np) { MB[p] = 0; p++; }
    p = 1;
    while (p <= ni) { MBI[p] = 0; p++; }
  }
}

