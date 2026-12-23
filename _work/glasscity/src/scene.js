// ============================================================
// The city: what it is made of, how it is laid out, and the grid the rays walk through.
//
// Lengths are metres, y is up. The city is NBLK x NBLK blocks, PITCH apart; the roads run along
// the lines x = k * PITCH and z = k * PITCH (16 wide, with a pavement of 4 on each side), so a
// block's own ground is 72 x 72. Everything is made here, when the work starts, from one seed.
//
// A primitive (PT: 1 box, 2 sphere, 3 upright cylinder, 4 to 7 a slope) is six numbers PA..PF, a
// style PM and a seed PSD (what makes two buildings of one style differ):
//   slope     a box PA..PF whose top rises from the height PSD to y1 - towards +x (PT 4), -x (5),
//             +z (6) or -z (7): a ramp, a flight of stairs
//   box       PA..PF = x0 x1 y0 y1 z0 z1
//   sphere    PA PB PC = centre, PD = radius, PE = radius squared
//   cylinder  PA PB = centre (x, z), PC = radius, PD PE = y0 y1, PF = radius squared
// A mesh (a car, a person, a statue, a beacon) is not a primitive: it is placed as an instance (I..).
// The first instances are the game's own and are moved about by it (game.js): NCAR cars, NPED people,
// the player and NBK beacons. An instance whose mesh is 0 is not there.
// ============================================================
const NCAR = 133, NPED = 24, NBK = 12, NXT = 22, NPR = 40;
const I_PLAYER = NCAR + NPED + 1, I_BK0 = NCAR + NPED + 1, I_XT0 = NCAR + NPED + 1 + NBK;
// (v0.4) then NPR loose things that something has run into (phys.js), and the limbs of 4 people who fall (things.js)
const I_PR0 = I_XT0 + NXT, I_LB0 = I_PR0 + NPR, NOWN = I_LB0 + 40;
// (v0.4) The old town is the north-west corner of a larger world, WORLD metres each way. The lattice of
// streets covers x from 0 to TOE and z from 0 to 960 (and, east of x = TOC, to TOS): NIX is the last
// crossing with traffic along x, 9 along z. All the rest is the sea (the plane y = 0 is water there)
// and land that stands out of it: a height for every corner of the grid's cells (HTV), two triangles
// a cell, each cell with land in it a primitive of type 8.
const WORLD = 2304, PITCH = 96, NBLK = 10, NBX = 17, NIX = 15, TOE = 1552, TOS = 976, TOC = 952;
// the grid's cells (CS wide, GW x GW of them) and the large cells (MS x MS small ones each)
const CS = 8, MS = 4;
const GV = 289;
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
let DH0 = [];
// nOwn: the instances that move are the first nOwn (gen/all.js sorts them so); nLink0: the links of the others
let nTouch = 0, nLink = 0, nLink0 = 0, nOwn = 0;
// ITL 1: an instance that is turned about more than the upright axis: its own three axes, forward (IFX IFY IFZ),
// up (IUX ..) and right (IRX ..), stand in these lists, one item for each of the first nOwn
let ITL = [], IFX = [], IFY = [], IFZ = [], IUX = [], IUY = [], IUZ = [], IRX = [], IRY = [], IRZ = [];
// styles
let SK = [], SAR = [], SAG = [], SAB = [], SF0 = [], STR = [], STG = [], STB = [], SMW = [], SFH = [], SFU = [], SFV = [];
// what a block is: 0 buildings, 1 the square with the mirror ball, 2 park, 3 canal, 4 the square with the pool,
// 5 park with a pond, 6 the building site, 7 the block of the shops one can go into (both made in site.js)
// (v0.4, the eastern district: gen/east.js) 9 houses with gardens, 10 a playing field, 11 a yard of works
// and stores, 12 a car park with a supermarket. NBX a row: the last column and the last row are the
// strips beyond the outermost streets.
let BTY = [
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0,   0, 9, 9, 9, 9, 11, 9,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0,   0, 9, 9, 10, 9, 11, 9,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0,   12, 9, 9, 9, 9, 11, 9,
  3, 3, 3, 3, 3, 3, 3, 3, 3, 3,   0, 2, 9, 9, 9, 9, 9,
  0, 0, 0, 0, 1, 4, 0, 0, 0, 0,   0, 0, 12, 9, 9, 9, 9,
  0, 0, 0, 6, 7, 0, 0, 0, 0, 0,   0, 0, 10, 9, 9, 9, 9,
  0, 0, 5, 2, 0, 0, 0, 0, 0, 0,   0, 0, 9, 9, 9, 9, 9,
  0, 0, 2, 2, 0, 0, 0, 0, 0, 0,   0, 11, 9, 9, 9, 9, 9,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0,   11, 11, 11, 9, 9, 9, 9,
  0, 0, 8, 8, 8, 8, 8, 8, 0, 0,   11, 11, 11, 9, 9, 9, 9,
  9, 9, 9, 9, 9, 9, 9, 9, 9, 9,   9, 9, 9, 9, 9, 9, 9];
// The streets. Line k (0 to 10) of each direction is a street of one class: 0 an ordinary street
// (16 m from kerb to kerb), 1 a boulevard (20.8 m: two lanes each way, a lane to park in, a
// median), 2 a lane (10.4 m; nobody parks in it). LCX[k + 1]: the class of the street
// x = k * PITCH, HWX: half the width of its roadway, LPX: how far from its middle its lamps
// stand; LCZ, HWZ, LPZ: the same of the street z = k * PITCH.
let LCX = [0, 0, 0, 2, 0, 1, 0, 0, 0, 2, 0, 2, 1, 2, 0, 2, 0], LCZ = [0, 2, 1, 0, 0, 0, 2, 0, 0, 1, 0];
let HWX = [8, 8, 8, 5.2, 8, 10.4, 8, 8, 8, 5.2, 8, 5.2, 10.4, 5.2, 8, 5.2, 8], HWZ = [8, 5.2, 10.4, 8, 8, 8, 5.2, 8, 8, 10.4, 8];
let LPX = [9.6, 9.6, 9.6, 9.6, 9.6, 11.2, 9.6, 9.6, 9.6, 9.6, 9.6, 9.6, 11.2, 9.6, 9.6, 9.6, 9.6], LPZ = [9.6, 9.6, 11.2, 9.6, 9.6, 9.6, 9.6, 9.6, 9.6, 11.2, 9.6];
// The road that is carried over the canal: along x = FLYX it rises from z = FLY0 to FLY1, runs
// FLYH high over the street z = 288, the canal and the street z = 384, and comes down again
// from FLY2 to FLY3. The other streets cross the canal on bridges with a hump BRH high.
const FLYX = 672, FLY0 = 210, FLY1 = 268, FLY2 = 404, FLY3 = 462, FLYH = 6.2, BRH = 1.8;
let gSeed = 20261220;
// The land. HTV: how high it is at the corner (i, j) of the cells, item j * GV + i + 1, in steps of
// 1 / 32 m from 8 m below the sea; HGX, HGZ: how steep it is there. GKD: what grows or lies in a cell
// (0 by height and slope, 1 fields, 2 paving, 3 sand, 4 a lawn, 5 a wood's floor, 6 gravel).
let HTV = [], HGX = [], HGZ = [], GKD = [];
// The roads out there: segments from (RSX, RSZ) to (RTX, RTZ), RSW half as wide as the road is, RSK of
// what kind (1 a road, 2 a dirt track, 3 the runway, 4 a taxiway, 5 paving, 6 the race track), RSL how
// far along its road it begins. A cell's segments: RGI[RGS[c]] and the RGN[c] - 1 after it.
let RSX = [], RSZ = [], RTX = [], RTZ = [], RSW = [], RSK = [], RSL = [];
let nRs = 0;
let RGS = [], RGN = [], RGI = [];
// trees that are put up when the work starts: where, how large, 1 a broad one, 2 a pine
let TRX = [], TRZ = [], TRS = [], TRK = [];
// what gives way when it is hit (phys.js): its first primitive and how many, its kind, its foot and turn;
// POB: a primitive's thing (0: none)
// (LOI: the instance it is, when it is a mesh from the start; LOC: the style of its paint)
let LOP = [], LON = [], LOI = [], LOK = [], LOX = [], LOY = [], LOZ = [], LOW = [], LOC = [], POB = [], POI = [];
let nLo = 0;
const LK_BENCH = 1, LK_BIN = 2, LK_HYDR = 3, LK_TUB = 4, LK_VEND = 5, LK_EXCH = 6, LK_LAMP = 7, LK_CONE = 8, LK_CRATE = 9, LK_BARREL = 10;
const LK_BALL = 11, LK_BIG = 12, LK_TYRE = 13, LK_PIN = 14, LK_BALE = 15, LK_SIGN = 16, LK_FENCE = 17, LK_BOWL = 18, NLK = 18;
// a kind's mesh and size
let LKM = [MESH_BENCH, MESH_BIN, MESH_HYDR, MESH_TUB, MESH_VEND, MESH_EXCH, MESH_LAMPP, MESH_CONE, MESH_CRATE, MESH_BARREL, MESH_BALL, MESH_BALL, MESH_TYRE, MESH_PIN, MESH_BALE, MESH_SIGN, MESH_FENCE, MESH_BALL];
let LKS = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.16, 1.3, 1, 1, 1, 1, 1, 1.1];

const K_PLAIN = 1, K_FACADE = 2, K_MIRROR = 3, K_SIGN = 4, K_LEAF = 5, K_LAMP = 6, K_SIGNAL = 7;
const K_ROOM = 8, K_GLASS = 9, K_TRUSS = 10, K_PANEL = 11, K_STRIPE = 12, K_MARK = 13, K_DECK = 14, K_LAND = 15;
// what is in rooms; glass; lattices; sheet metal; stripes; what lies about a building site and along the streets
const ST_WALL = 49, ST_TILE = 50, ST_PLANK = 51, ST_SHELF = 52, ST_CEIL = 53, ST_TARGET = 54, ST_DARKW = 55, ST_COUNTER = 56, ST_BED = 57;
const ST_PANE = 58, ST_CRANE = 59, ST_SCAF = 60, ST_HOARD = 61, ST_CONT = 62, ST_CONT2 = 63, ST_BARR = 64, ST_WARN = 65;
const ST_RUST = 66, ST_BRICKS = 67, ST_SAND = 68, ST_CONE = 69, ST_WOOD = 70, ST_BIN = 71, ST_HYDR = 72, ST_PAD = 73, ST_GEM = 74, ST_HELI = 75;
const ST_TDOWN = 76, ST_MAT = 77, ST_LIFTW = 78;
// stairs; a road carried over the town (along x, along z); a desk, a lit screen, white goods, bare concrete in a room
const ST_STAIR = 79, ST_DECKX = 80, ST_DECKZ = 81, ST_DESK = 82, ST_SCREEN = 83, ST_WHITE = 84, ST_BARE = 85;
// a bridge with its pavements
const ST_BRIDGE = 86;
// the land; roofs; houses' walls; hedges, a pool's water, rock, ships, containers, stores
const ST_LAND = 87, ST_RTILE = 88, N_RTILE = 3, ST_HOUSE = 91, N_HOUSE = 4, ST_HEDGE = 95, ST_POOL = 96, ST_ROCK = 97, ST_HULL = 98, ST_CONT3 = 100, ST_CONT4 = 101, ST_STORE = 102, ST_PINE = 103, ST_RED = 104, ST_TYRE = 105;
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
  // rooms
  addStyle(K_ROOM, 0.66, 0.64, 0.58, 0, 1, 1, 1, 0, 0, 0, 0);           // 49 a wall
  addStyle(K_ROOM, 0.5, 0.5, 0.48, 0.04, 1, 1, 1, 1, 0, 0, 0);          // 50 floor tiles
  addStyle(K_ROOM, 0.5, 0.33, 0.18, 0.03, 1, 1, 1, 2, 0, 0, 0);         // 51 planks
  addStyle(K_ROOM, 0.75, 0.75, 0.72, 0, 1, 1, 1, 3, 0, 0, 0);           // 52 shelves of goods
  addStyle(K_ROOM, 1, 0.97, 0.9, 0, 1, 1, 1, 4, 0, 0, 0);               // 53 a lamp in the ceiling
  addStyle(K_ROOM, 0.88, 0.86, 0.8, 0, 1, 1, 1, 5, 0, 0, 0);            // 54 a target
  addStyle(K_ROOM, 0.2, 0.24, 0.22, 0, 1, 1, 1, 0, 0, 0, 0);            // 55 a dark wall
  addStyle(K_ROOM, 0.3, 0.2, 0.12, 0.03, 1, 1, 1, 0, 0, 0, 0);          // 56 a counter
  addStyle(K_ROOM, 0.2, 0.3, 0.55, 0, 1, 1, 1, 0, 0, 0, 0);             // 57 a bed's cover
  addStyle(K_GLASS, 0.86, 0.93, 0.95, 0, 1, 1, 1, 2.2, 0, 0, 0);        // 58 a pane of clear glass
  addStyle(K_TRUSS, 0.82, 0.6, 0.04, 0, 1, 1, 1, 1.7, 0, 0.13, 0);      // 59 a crane's lattice
  addStyle(K_TRUSS, 0.42, 0.44, 0.46, 0, 1, 1, 1, 1.2, 0, 0.07, 0);     // 60 a scaffold's
  addStyle(K_PANEL, 0.1, 0.25, 0.55, 0.03, 1, 1, 1, 1500, 0, 0.5, 0);   // 61 a site's fence
  addStyle(K_PANEL, 0.5, 0.16, 0.1, 0.03, 1, 1, 1, 1100, 0, 0, 0);      // 62 a container, red
  addStyle(K_PANEL, 0.12, 0.36, 0.3, 0.03, 1, 1, 1, 1100, 0, 0, 0);     // 63 a container, green
  addStyle(K_STRIPE, 0.8, 0.07, 0.05, 0, 0.88, 0.88, 0.85, 0.3, 0, 0, 0);   // 64 a barrier: red and white
  addStyle(K_STRIPE, 0.85, 0.65, 0.03, 0, 0.05, 0.05, 0.05, 0.3, 0, 0, 0);  // 65 yellow and black
  addStyle(K_PLAIN, 0.36, 0.17, 0.09, 0, 1, 1, 1, 0, 0, 0, 0);          // 66 rusty steel
  addStyle(K_PLAIN, 0.5, 0.2, 0.13, 0, 1, 1, 1, 0, 0, 0, 0);            // 67 bricks
  addStyle(K_PLAIN, 0.66, 0.56, 0.36, 0, 1, 1, 1, 0, 0, 0, 0);          // 68 sand
  addStyle(K_PLAIN, 0.95, 0.3, 0.03, 0, 1, 1, 1, 0, 0, 0, 0);           // 69 a cone
  addStyle(K_PLAIN, 0.42, 0.27, 0.13, 0, 1, 1, 1, 0, 0, 0, 0);          // 70 wood
  addStyle(K_PLAIN, 0.07, 0.2, 0.12, 0.04, 1, 1, 1, 0, 0, 0, 0);        // 71 a bin
  addStyle(K_PLAIN, 0.7, 0.06, 0.04, 0.05, 1, 1, 1, 0, 0, 0, 0);        // 72 a hydrant
  addStyle(K_ROOM, 0.15, 0.9, 1, 0, 1, 1, 1, 4, 0, 0, 0);               // 73 the plate of a lift
  addStyle(K_ROOM, 1, 0.12, 0.75, 0.3, 1, 1, 1, 7, 0, 0, 0);            // 74 a shard of glass to find
  addStyle(K_MARK, 0.3, 0.31, 0.33, 0, 1, 1, 1, 5.2, 0, 0, 0);          // 75 a landing place
  addStyle(K_ROOM, 0.1, 0.1, 0.1, 0, 1, 1, 1, 0, 0, 0, 0);              // 76 a target that has been hit
  addStyle(K_ROOM, 0.5, 0.12, 0.1, 0, 1, 1, 1, 6, 0, 0, 0);             // 77 a mat
  addStyle(K_PLAIN, 0.55, 0.57, 0.6, 0.25, 1, 1, 1, 0, 0, 0, 0);        // 78 a lift's steel doors
  addStyle(K_ROOM, 0.56, 0.55, 0.52, 0, 1, 1, 1, 8, 0, 0, 0);           // 79 stairs
  addStyle(K_DECK, 0.6, 0.59, 0.56, 0, 1, 1, 1, 1, 0, 0, 0);            // 80 a road on a bridge, along x
  addStyle(K_DECK, 0.6, 0.59, 0.56, 0, 1, 1, 1, 2, 0, 0, 0);            // 81 the same along z
  addStyle(K_ROOM, 0.64, 0.5, 0.32, 0.03, 1, 1, 1, 0, 0, 0, 0);         // 82 a desk
  addStyle(K_ROOM, 0.25, 0.45, 0.8, 0, 1, 1, 1, 7, 0, 0, 0);            // 83 a lit screen
  addStyle(K_ROOM, 0.86, 0.87, 0.88, 0.04, 1, 1, 1, 0, 0, 0, 0);        // 84 white goods
  addStyle(K_ROOM, 0.46, 0.46, 0.45, 0, 1, 1, 1, 6, 0, 0, 0);           // 85 bare concrete
  addStyle(K_DECK, 0.52, 0.5, 0.46, 0, 1, 1, 1, 3, 0, 0, 0);            // 86 a bridge: roadway and pavements
  addStyle(K_LAND, 0.1, 0.2, 0.05, 0, 1, 1, 1, 0, 0, 0, 0);             // 87 the land
  addStyle(K_PANEL, 0.52, 0.2, 0.12, 0, 1, 1, 1, 1100, 0, 0, 0);        // 88 roof tiles, red
  addStyle(K_PANEL, 0.2, 0.21, 0.24, 0, 1, 1, 1, 1100, 0, 0, 0);        // 89 slate
  addStyle(K_PANEL, 0.3, 0.2, 0.13, 0, 1, 1, 1, 900, 0, 0, 0);          // 90 brown tiles
  addStyle(K_FACADE, 0.8, 0.79, 0.75, 0.1, 0.8, 0.85, 0.9, 3.4, 3, 0.3, 0.55);     // 91 a house: white plaster
  addStyle(K_FACADE, 0.74, 0.62, 0.38, 0.1, 0.8, 0.85, 0.9, 3.1, 3, 0.29, 0.52);   // 92 yellow
  addStyle(K_FACADE, 0.42, 0.55, 0.62, 0.1, 0.8, 0.85, 0.9, 3.6, 3, 0.32, 0.55);   // 93 blue
  addStyle(K_FACADE, 0.42, 0.27, 0.16, 0.1, 0.8, 0.85, 0.9, 3, 3, 0.31, 0.55);     // 94 wood
  addStyle(K_LEAF, 0.07, 0.2, 0.06, 0, 1, 1, 1, 0, 0, 0, 0);            // 95 a hedge
  addStyle(K_PLAIN, 0.04, 0.25, 0.32, 0.12, 1, 1, 1, 0, 0, 0, 0);       // 96 a pool's water
  addStyle(K_PLAIN, 0.36, 0.34, 0.31, 0, 1, 1, 1, 0, 0, 0, 0);          // 97 rock
  addStyle(K_PANEL, 0.08, 0.13, 0.24, 0.04, 1, 1, 1, 60, 0, 0.8, 0);    // 98 a ship's side, blue
  addStyle(K_PANEL, 0.42, 0.06, 0.05, 0.04, 1, 1, 1, 60, 0, 0.8, 0);    // 99 red
  addStyle(K_PANEL, 0.06, 0.2, 0.5, 0.03, 1, 1, 1, 1100, 0, 0, 0);      // 100 a container, blue
  addStyle(K_PANEL, 0.72, 0.46, 0.05, 0.03, 1, 1, 1, 1100, 0, 0, 0);    // 101 yellow
  addStyle(K_PANEL, 0.56, 0.58, 0.6, 0.03, 1, 1, 1, 700, 0, 0.6, 0);    // 102 a store's sheet metal
  addStyle(K_LEAF, 0.05, 0.16, 0.06, 0, 1, 1, 1, 0, 0, 0, 0);           // 103 a pine
  addStyle(K_PLAIN, 0.46, 0.06, 0.045, 0, 1, 1, 1, 0, 0, 0, 0);         // 104 red
  addStyle(K_PLAIN, 0.03, 0.03, 0.032, 0, 1, 1, 1, 0, 0, 0, 0);         // 105 tyres
}

// dry 1: nothing is added (the town's random numbers are drawn as ever)
let dry = 0;
// dynP > 0: what is added does not lengthen the lists but goes into the pool of primitives that
// are made anew while the game runs (floors.js): at dynP, as long as that is no more than dynE
let dynP = 0, dynE = 0;
function pset(t, a, b, c, d, e, f, m, s) {
  let p = dynP;
  if (p <= dynE) {
    PT[p] = t * 1; PA[p] = a * 1; PB[p] = b * 1; PC[p] = c * 1; PD[p] = d * 1; PE[p] = e * 1; PF[p] = f * 1; PM[p] = m * 1; PSD[p] = s * 1;
    dynP = p + 1;
  }
}
// a slope: a box whose top rises from yl to y1 towards one side (dir 4: +x, 5: -x, 6: +z, 7: -z)
function addWedge(x0, x1, y0, yl, y1, z0, z1, dir, style) {
  if (dynP > 0) pset(dir, x0, x1, y0, y1, z0, z1, style, yl);
  else if (dry == 0) {
    PT.push(dir * 1); PA.push(x0 * 1); PB.push(x1 * 1); PC.push(y0 * 1); PD.push(y1 * 1); PE.push(z0 * 1); PF.push(z1 * 1); PM.push(style * 1); PSD.push(yl * 1);
    np++;
  }
}
function addBox(x0, x1, y0, y1, z0, z1, style, seed) {
  if (dynP > 0) pset(1, x0, x1, y0, y1, z0, z1, style, seed);
  else if (dry == 0) {
    PT.push(1); PA.push(x0 * 1); PB.push(x1 * 1); PC.push(y0 * 1); PD.push(y1 * 1); PE.push(z0 * 1); PF.push(z1 * 1); PM.push(style * 1); PSD.push(seed * 1);
    np++;
  }
}
function addSphere(cx, cy, cz, r, style, seed) {
  if (dynP > 0) pset(2, cx, cy, cz, r, r * r, 0, style, seed);
  else if (dry == 0) {
    PT.push(2); PA.push(cx * 1); PB.push(cy * 1); PC.push(cz * 1); PD.push(r * 1); PE.push(r * r); PF.push(0); PM.push(style * 1); PSD.push(seed * 1);
    np++;
  }
}
function addCyl(cx, cz, r, y0, y1, style, seed) {
  if (dynP > 0) pset(3, cx, cz, r, y0, y1, r * r, style, seed);
  else if (dry == 0) {
    PT.push(3); PA.push(cx * 1); PB.push(cz * 1); PC.push(r * 1); PD.push(y0 * 1); PE.push(y1 * 1); PF.push(r * r); PM.push(style * 1); PSD.push(seed * 1);
    np++;
  }
}
function addInst(mesh, x, y, z, yaw, scale, style) {
  IX.push(x * 1); IY.push(y * 1); IZ.push(z * 1); ICS.push(cosd(yaw)); ISN.push(sind(yaw)); ISC.push(scale * 1); IIS.push(1 / scale);
  IMS.push(mesh * 1); IST.push(style * 1); IDM.push(1);
  ni++;
}

// A thing that gives way: the primitives after the first ap0, or (when there are none) a mesh. y: its
// foot, or a ball's middle.
function loosen(ak, ax, ay, az, ayaw, ast, ap0) {
  let k = ak * 1, p0 = ap0 * 1;
  LOK.push(k); LOX.push(ax * 1); LOY.push(ay * 1); LOZ.push(az * 1); LOW.push(ayaw * 1); LOC.push(ast * 1);
  if (np > p0) { LOP.push(p0 + 1); LON.push(np - p0); LOI.push(0); }
  else { LOP.push(0); LON.push(0); addInst(LKM[k], ax, ay, az, ayaw, LKS[k], ast); LOI.push(ni * 1); }
  nLo++;
}
// a lamp that breaks off when a car hits it
function lampL(x, z) {
  let p0 = np * 1;
  lamp(x, z);
  loosen(LK_LAMP, x, 0, z, 0, ST_POLE, p0);
}
function lamp(x, z) {
  addCyl(x, z, 0.14, 0, 7.2, ST_POLE, 0);
  addSphere(x, 7.5, z, 0.45, ST_LAMP, 0);
}
function tree(x, z, size) {
  let seed = Math.floor(rnd() * 9000) + 1;
  treeAt(x, 0, z, size, seed);
}
function treeAt(ax, ay, az, asize, aseed) {
  let x = ax * 1, y = ay * 1, z = az * 1, size = asize * 1, seed = aseed * 1, th = y + 2.2 + 1.6 * size, cr = 1.8 + 1.5 * size;
  addCyl(x, z, 0.22 + 0.08 * size, y, th + 0.6, ST_TRUNK, 0);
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
    addCyl(cx, cz, rad, inY0, h, st, seed);
    addCyl(cx, cz, rad * 0.55, h, h + 4, ST_MECH, seed);
    top = h + 4; tw = rad; td = rad;
  } else if (h > 60 && rr < 0.66) {
    // set-backs
    h1 = h * (0.5 + 0.25 * rnd());
    ins = Math.min(w, d) * (0.09 + 0.07 * rnd());
    hollow(x0, x1, h1, z0, z1, st, seed);
    fbUpper(x0, x1, h1, z0, z1);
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
    hollow(x0, x1, h, z0, z1, st, seed);
    fbUpper(x0, x1, h, z0, z1);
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
  // the lift of a lobby in its foot (or in the base it stands on) comes up on the roof; a shard on every other
  if (inLift == 1 && dry == 0) {
    if (tw > 5 && td > 5) {
      fbLift(cx - tw * 0.3, top, cz + td * 0.34);
      if (mod(inN, 2) == 0) addGem(cx + tw * 0.3, top, cz + td * 0.34);
    }
  }
  inLift = 0; inS = 0;
}

function genBlock(bi, bj) {
  let lpa = 0, lpb = 0, lpc = 0, lpd = 0;
  let bx = bi * PITCH, bz = bj * PITCH;
  let ty = BTY[bj * NBX + bi + 1];
  let dxc = bi + 0.5 - 5.2, dzc = bj + 0.5 - 5.6;
  // how high the town is here: highest in the middle
  let hz = 24 + 235 / (1 + (dxc * dxc + dzc * dzc) / 4.5);
  let x0 = bx + 14, z0 = bz + 14;
  let r = rnd();
  let i = 0, j = 0, k = 0, h = 0, w = 0, tx = 0, tz = 0, ok = 0, a = 0, q = 0, q2 = 0, sd = 0, lf = 0;
  // (a block that is made by hand: the town's random numbers are drawn as if it were built on)
  if (ty >= 6) dry = 1;
  if (ty == 0 || ty >= 6) {
    if (r < 0.3) {
      // one tower on a base
      h = hz * (0.75 + 0.35 * rnd());
      a = 9 + 6 * rnd(); k = ST_MASON + Math.floor(rnd() * N_MASON); j = Math.floor(rnd() * 9000) + 1;
      // (a room in the base, on one of its four sides; a lobby's lift goes up to the tower's roof)
      q = qh(bi, bj, 0); q2 = qh(bj + 17, bi + 5, 31);
      if (mod(q, 100) < 85) {
        sd = mod(Math.floor(q / 100), 4) + 1;
        if (sd <= 2) planIn(q2, sd, bx + 28 + 20 * mod(Math.floor(q / 400), 3), 14, 10, 1);
        else planIn(q2, sd, bz + 28 + 20 * mod(Math.floor(q / 400), 3), 14, 10, 1);
      }
      hollow(x0, x0 + 68, a, z0, z0 + 68, k, j);
      if (inDone == 1) inY0 = 4.6;
      w = 38 + 14 * rnd();
      tower(x0 + (68 - w) * rnd(), z0 + (68 - w) * rnd(), w, w * (0.8 + 0.2 * rnd()), h);
      inY0 = 0;
      j = 0; k = 0;
    } else if (r < 0.68) {
      // four plots
      j = 0;
      while (j < 2) {
        i = 0;
        while (i < 2) {
          h = hz * (0.3 + 0.7 * rnd());
          a = 3 * rnd();
          // (a corner plot: the room looks to one of its two streets)
          q = qh(bi, bj, 1 + j * 2 + i); q2 = qh(bj + 17, bi + 5, 32 + j * 2 + i);
          if (mod(q, 100) < 45) {
            lf = 0;
            if (h >= 30) lf = 1;
            if (mod(Math.floor(q / 100), 2) == 0) planIn(q2, 1 + j, bx + 30 + i * 36, 13, 10, lf);
            else planIn(q2, 3 + i, bz + 30 + j * 36, 13, 10, lf);
          }
          tower(x0 + i * 36 + a, z0 + j * 36 + a, 32 - 2 * a, 32 - 2 * a, h);
          i++;
        }
        j++;
      }
    } else if (r < 0.86) {
      // two slabs
      q = qh(bi, bj, 20); q2 = qh(bj + 17, bi + 5, 51);
      if (rnd() < 0.5) {
        h = hz * (0.4 + 0.6 * rnd());
        lf = 0;
        if (h >= 30) lf = 1;
        if (mod(q, 100) < 78) planIn(q2, 1, bx + 28 + 20 * mod(Math.floor(q / 100), 3), 14, 10, lf);
        tower(x0, z0, 68, 30, h);
        h = hz * (0.4 + 0.6 * rnd());
        lf = 0;
        if (h >= 30) lf = 1;
        q = qh(bi, bj, 21); q2 = qh(bj + 17, bi + 5, 52);
        if (mod(q, 100) < 78) planIn(q2, 2, bx + 28 + 20 * mod(Math.floor(q / 100), 3), 14, 10, lf);
        tower(x0, z0 + 38, 68, 30, h);
      } else {
        h = hz * (0.4 + 0.6 * rnd());
        lf = 0;
        if (h >= 30) lf = 1;
        if (mod(q, 100) < 78) planIn(q2, 3, bz + 28 + 20 * mod(Math.floor(q / 100), 3), 14, 10, lf);
        tower(x0, z0, 30, 68, h);
        h = hz * (0.4 + 0.6 * rnd());
        lf = 0;
        if (h >= 30) lf = 1;
        q = qh(bi, bj, 21); q2 = qh(bj + 17, bi + 5, 52);
        if (mod(q, 100) < 78) planIn(q2, 4, bz + 28 + 20 * mod(Math.floor(q / 100), 3), 14, 10, lf);
        tower(x0 + 38, z0, 30, 68, h);
      }
    } else {
      // nine small ones
      j = 0;
      while (j < 3) {
        i = 0;
        while (i < 3) {
          h = 10 + (hz * 0.3) * rnd();
          // (the eight round the middle one: a small shop in some)
          q = qh(bi, bj, 5 + j * 3 + i); q2 = qh(bj + 17, bi + 5, 36 + j * 3 + i);
          if ((i != 1 || j != 1) && mod(q, 100) < 36) {
            sd = 0;
            if (j == 0) sd = 1;
            if (j == 2) sd = 2;
            if (i == 0 && (sd == 0 || mod(Math.floor(q / 100), 2) == 1)) sd = 3;
            if (i == 2 && (sd == 0 || mod(Math.floor(q / 100), 2) == 1)) sd = 4;
            lf = 0;
            if (h >= 30) lf = 1;
            if (sd <= 2) planIn(q2, sd, bx + 24 + i * 24, 11, 9, lf);
            else planIn(q2, sd, bz + 24 + j * 24, 11, 9, lf);
          }
          tower(x0 + i * 24, z0 + j * 24, 20, 20, h);
          i++;
        }
        j++;
      }
    }
  }
  dry = 0;
  if (ty == 6) genSite(bx, bz);
  if (ty == 7) genShops(bx, bz);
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
    // the canal's walls (open where the water runs on under a bridge)
    addBox(bx + 12, bx + 84, 0, 1, bz + 12, bz + 12.7, ST_STONE, 0);
    addBox(bx + 12, bx + 84, 0, 1, bz + 83.3, bz + 84, ST_STONE, 0);
    if (bi == 0 || bi == 7) addBox(bx + 12, bx + 12.7, 0, 1, bz + 12.7, bz + 83.3, ST_STONE, 0);
    else { addBox(bx + 12, bx + 12.7, 0, 1, bz + 12.7, bz + 30, ST_STONE, 0); addBox(bx + 12, bx + 12.7, 0, 1, bz + 66, bz + 83.3, ST_STONE, 0); }
    if (bi == 9 || bi == 6) addBox(bx + 83.3, bx + 84, 0, 1, bz + 12.7, bz + 83.3, ST_STONE, 0);
    else { addBox(bx + 83.3, bx + 84, 0, 1, bz + 12.7, bz + 30, ST_STONE, 0); addBox(bx + 83.3, bx + 84, 0, 1, bz + 66, bz + 83.3, ST_STONE, 0); }
  }
  // lamps along the kerb (on a bridge they are the bridge's own), trees along the avenues of the middle
  lpa = LPX[bi + 1]; lpb = PITCH - LPX[bi + 2]; lpc = LPZ[bj + 1]; lpd = PITCH - LPZ[bj + 2];
  lamp(bx + lpa, bz + lpc); lamp(bx + lpb, bz + lpc); lampL(bx + 48, bz + lpc);
  if (ty != 8) {
    lamp(bx + lpa, bz + lpd); lamp(bx + lpb, bz + lpd); lampL(bx + 48, bz + lpd);
    if (ty != 3) { lampL(bx + lpa, bz + 48); lampL(bx + lpb, bz + 48); }
  }
  if (bj >= 4 && bj <= 6 && ty != 3) {
    tree(bx + 28, bz + 10, 0.3 + 0.4 * rnd()); tree(bx + 68, bz + 10, 0.3 + 0.4 * rnd());
    tree(bx + 28, bz + 86, 0.3 + 0.4 * rnd()); tree(bx + 68, bz + 86, 0.3 + 0.4 * rnd());
  }
}

// The traffic lights: at every crossing of two streets a head on each corner's lamp post, facing
// the cars that come towards it on their side of the street. Its seed: the side with the lamps
// (as surf numbers a box's sides) * 10 + the crossing's place in the lights' round (0 to 3).
function genSignals(ai0, ai1) {
  let i = 1, j = 1, xc = 0, zc = 0, ph = 0, a = 0, b = 0, i0 = ai0 * 1, i1 = ai1 * 1;
  while (j < NBLK) {
    i = i0;
    while (i < i1) {
      xc = i * PITCH; zc = j * PITCH;
      ph = mod(i * 7 + j * 11, 4);
      a = LPX[i + 1]; b = LPZ[j + 1];
      // (none where the road over the canal passes over a street)
      if (i != 7 || (j != 3 && j != 4)) {
        addBox(xc + a - 0.15, xc + a + 0.15, 5.2, 5.75, zc + b - 1.75, zc + b - 0.15, ST_SIGNAL, 10 + ph);
        addBox(xc - a - 0.15, xc - a + 0.15, 5.2, 5.75, zc - b + 0.15, zc - b + 1.75, ST_SIGNAL, 20 + ph);
        addBox(xc - a + 0.15, xc - a + 1.75, 5.2, 5.75, zc + b - 0.15, zc + b + 0.15, ST_SIGNAL, 50 + ph);
        addBox(xc + a - 1.75, xc + a - 0.15, 5.2, 5.75, zc - b - 0.15, zc - b + 0.15, ST_SIGNAL, 60 + ph);
      }
      i++;
    }
    j++;
  }
}

// the wall along the sea, all round the town
function genSeaWall() {
  addBox(0, 0.6, 0, 1.1, 0, 960, ST_STONE, 0);
  addBox(0.6, TOE, 0, 1.1, 0, 0.6, ST_STONE, 0);
  // (along the south shore: on either side of the beach, beach.js)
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
  genSignals(1, NBLK);
  genSeaWall();
  genStreet();
  genRoads();
  genBeach();
}

// what bake.mjs has left out of the lists: the radii squared, and 1 / a mesh's scale
function squareUp() {
  let p = 1, i = 1;
  while (p <= np) {
    if (PT[p] == 2) PE[p] = PD[p] * PD[p];
    else if (PT[p] == 3) PF[p] = PC[p] * PC[p];
    p++;
  }
  while (i <= ni) { IIS[i] = 1 / ISC[i]; i++; }
}

// how high the land's corner k is
function M_HV(o, k) { o = HTV[k] / 32 - 8; }
// is (x, z) on the town's level ground? -> o
function M_TOWN(o, x, z) {
  o = 0;
  if (x > 0 && x < TOE && z > 0 && z < TOS) { if (z < 960 || x > TOC) o = 1; }
}

// The land and all that stands on it, from the lists the build has left (gen/land.js): the slopes at
// the corners, a primitive for every cell that is not all sea, each cell's roads, the trees.
function landInit() {
  let i = 0, j = 0, k = 1, c = 0, a = 0, b = 0, d = 0, e = 0, x = 0, z = 0, t = 0, n = 0, s = 1, h = 0, dx = 0, dz = 0, l2 = 0, cx = 0, cz = 0, cx0 = 0, cx1 = 0, cz0 = 0, cz1 = 0, w = 0, r = 0;
  while (j < GV) {
    i = 0;
    while (i < GV) {
      a = k; b = k; d = k; e = k;
      if (i > 0) a = k - 1;
      if (i < GV - 1) b = k + 1;
      if (j > 0) d = k - GV;
      if (j < GV - 1) e = k + GV;
      HGX.push((HTV[b] - HTV[a]) / 512); HGZ.push((HTV[e] - HTV[d]) / 512);
      i++; k++;
    }
    j++;
  }
  j = 0;
  while (j < GW) {
    i = 0;
    while (i < GW) {
      x = i * CS; z = j * CS;
      M_TOWN(t, x + 4, z + 4);
      k = j * GV + i + 1;
      M_HV(a, k); M_HV(b, k + 1); M_HV(d, k + GV); M_HV(e, k + GV + 1);
      if (t == 0 && (a > 0 || b > 0 || d > 0 || e > 0)) {
        PT.push(8); PA.push(x); PB.push(z); PC.push(a); PD.push(b); PE.push(d); PF.push(e); PM.push(ST_LAND); PSD.push(0);
        np++;
      }
      i++;
    }
    j++;
  }
  // (which roads touch a cell: found when the work was built, gen/all.js)
  c = 1; k = 1;
  while (c <= NCELL) { RGS.push(k); k += RGN[c]; c++; }
  k = 1;
  while (k <= TRX.length) {
    x = TRX[k]; z = TRZ[k]; s = TRS[k];
    h = landY(x, z) - 0.2;
    if (TRK[k] == 1) treeAt(x, h, z, s, mod(k * 7919, 8999) + 1);
    else {
      addCyl(x, z, 0.12 + 0.13 * s, h, h + 3.2 * s, ST_TRUNK, 0);
      addInst(MESH_PINE, x, h + 1.3 * s, z, mod(k * 97, 360), s, ST_PINE);
    }
    k++;
  }
  // which things give way when they are hit
  while (POB.length < np) POB.push(0);
  while (POI.length < ni) POI.push(0);
  k = 1;
  while (k <= nLo) {
    n = 0;
    if (LOI[k] > 0) POI[LOI[k]] = k;
    while (n < LON[k]) { POB[LOP[k] + n] = k; n++; }
    k++;
  }
}

// How high the land is at (x, z) (below 0: the sea's floor); how steep it is there -> lnX, lnZ (its
// rise per metre along x and z)
let lnX = 0, lnZ = 0;
function landY(ax, az) {
  let x = ax / CS, z = az / CS, i = 0, j = 0, k = 0, u = 0, v = 0, a = 0, b = 0, c = 0, d = 0, gx = 0, gz = 0;
  if (x < 0) x = 0;
  if (z < 0) z = 0;
  if (x > GW - 0.001) x = GW - 0.001;
  if (z > GW - 0.001) z = GW - 0.001;
  i = Math.floor(x); j = Math.floor(z);
  u = x - i; v = z - j;
  k = j * GV + i + 1;
  a = HTV[k]; b = HTV[k + 1]; c = HTV[k + GV]; d = HTV[k + GV + 1];
  // (the cell's two triangles meet along the line from (0, 0) to (1, 1))
  if (u >= v) { gx = b - a; gz = d - b; } else { gx = d - c; gz = c - a; }
  lnX = gx / 256; lnZ = gz / 256;
  return (a + gx * u + gz * v) / 32 - 8;
}

// the box a primitive lies in, seen from above, and its top
function M_PBOX(p) {
  if (PT[p] == 8) {
    // (a cell of land: it lies in no other)
    x0 = PA[p] + 0.01; x1 = x0 + CS - 0.02; z0 = PB[p] + 0.01; z1 = z0 + CS - 0.02; top = PC[p];
    if (PD[p] > top) top = PD[p];
    if (PE[p] > top) top = PE[p];
    if (PF[p] > top) top = PF[p];
  }
  else if (PT[p] == 1 || PT[p] >= 4) { x0 = PA[p]; x1 = PB[p]; z0 = PE[p]; z1 = PF[p]; top = PD[p]; }
  else if (PT[p] == 2) { x0 = PA[p] - PD[p]; x1 = PA[p] + PD[p]; z0 = PC[p] - PD[p]; z1 = PC[p] + PD[p]; top = PB[p] + PD[p]; }
  else { x0 = PA[p] - PC[p]; x1 = PA[p] + PC[p]; z0 = PB[p] - PC[p]; z1 = PB[p] + PC[p]; top = PE[p]; }
  cx0 = Math.floor(x0 / CS); cx1 = Math.floor(x1 / CS); cz0 = Math.floor(z0 / CS); cz1 = Math.floor(z1 / CS);
  if (cx0 < 0) cx0 = 0;
  if (cz0 < 0) cz0 = 0;
  if (cx1 > GW - 1) cx1 = GW - 1;
  if (cz1 > GW - 1) cz1 = GW - 1;
}

// the primitive p into the cells it lies in: 0 counted, 1 put down
function cellPut(ap, aput) {
  let p = ap * 1, cx = 0, cz = 0, c = 0, x0 = 0, x1 = 0, z0 = 0, z1 = 0, top = 0, cx0 = 0, cx1 = 0, cz0 = 0, cz1 = 0;
  M_PBOX(p);
  if (top > hmax) hmax = top;
  cz = cz0;
  while (cz <= cz1) {
    cx = cx0;
    while (cx <= cx1) {
      c = cz * GW + cx + 1;
      if (aput == 1) { GI[GCUR[c]] = p; GCUR[c] += 1; }
      else { GN[c] += 1; if (top > GH0[c]) GH0[c] = top; }
      cx++;
    }
    cz++;
  }
}
function gridBuild() {
  let c = 1, p = 1, k = 1;
  while (c <= NCELL) { GS.push(0); GN.push(0); GH.push(0); GH0.push(0); GCUR.push(0); DH.push(0); DH0.push(0); c++; }
  while (p <= np) { cellPut(p, 0); p++; }
  c = 1;
  while (c <= NCELL) { GS[c] = k; GCUR[c] = k; k += GN[c]; GH[c] = GH0[c]; c++; }
  while (GI.length < k) GI.push(0);
  p = 1;
  while (p <= np) { cellPut(p, 1); MB.push(0); p++; }
  hmax = hmax + 1;
  c = 1;
  while (c <= NMAC) { GM.push(0); GM0.push(0); c++; }
  p = 1;
  while (p <= ni) { MBI.push(0); ITL.push(0); p++; }
  p = 1;
  // (one more: the world, as a body - phys.js, WB)
  while (p <= nOwn + 1) { IFX.push(1); IFY.push(0); IFZ.push(0); IUX.push(0); IUY.push(1); IUZ.push(0); IRX.push(0); IRY.push(0); IRZ.push(1); p++; }
  // room for the instances' chains
  k = 0;
  while (k < ni * 16 + 16) { DP.push(0); DN.push(0); TCH.push(0); k++; }
  // (those that never move are put into their cells once: the first nOwn are the ones that may)
  linkInst(nOwn + 1, ni);
  c = 1;
  while (c <= NCELL) {
    GH0[c] = GH[c]; DH0[c] = DH[c];
    k = Math.floor(Math.floor((c - 1) / GW) / MS) * GWM + Math.floor(mod(c - 1, GW) / MS) + 1;
    if (GH0[c] > GM0[k]) { GM[k] = GH0[c]; GM0[k] = GH0[c]; }
    c++;
  }
  nTouch = 0; nLink0 = nLink;
}

// Which cells hold which of the instances that move (this is done for every picture)
function instBucket() {
  let k = 1, c = 0, cx = 0;
  while (k <= nTouch) {
    c = TCH[k]; DH[c] = DH0[c]; GH[c] = GH0[c];
    cx = Math.floor(Math.floor((c - 1) / GW) / MS) * GWM + Math.floor(mod(c - 1, GW) / MS) + 1;
    GM[cx] = GM0[cx];
    k++;
  }
  nTouch = 0; nLink = nLink0;
  // (only what never moves is in the grid now: the time to look down on it for the maps)
  if (mqN > 0) mapLook();
  linkInst(1, nOwn);
}
// the instances a .. b into the cells they reach into
function linkInst(aa, ab) {
  let i = aa * 1, b = ab * 1, k = 0, c = 0, cx = 0, cz = 0, rad = 0, top = 0, cx0 = 0, cx1 = 0, cz0 = 0, cz1 = 0;
  while (i <= b) {
    if (IMS[i] > 0) {
    rad = MRD[IMS[i]] * ISC[i];
    top = IY[i] + MHT[IMS[i]] * ISC[i];
    // (one that leans, or lies on its side)
    if (ITL[i] == 1) { rad = Math.sqrt(MRD[IMS[i]] * MRD[IMS[i]] + MHT[IMS[i]] * MHT[IMS[i]]) * ISC[i]; top = IY[i] + rad; }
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
        if (DH[c] <= nLink0) { nTouch++; TCH[nTouch] = c; }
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

