// ============================================================
// The floors of the houses. A house with a lobby (rooms.js) has floors all the way up: its lift
// stops at every one, and from the second floor up a stair goes from floor to floor. Only one
// floor is there at a time - the one the player is on. It is made when he gets there (floorMake)
// out of a pool of primitives kept for it, and while it is there the house's own box is put away,
// so that the floor's windows look out on the town. From outside a house is a box, as ever.
//
// What a floor is - offices, a flat, a place to eat high up, a floor being done up - is a matter
// of the house's and the floor's numbers alone, so it is the same floor every time.
//
// A floor is built in the frame of the house's lobby (rooms.js: u along the street side, v
// inwards); F is the height one walks at. The stair well is the corner at the far right.
// ============================================================
const U_LIFT2 = 15, NDYN = 120, NDU = 6, FLH = 3.4, NGD = 3900;
// the houses with floors: their box over the lobby, the lobby's frame (side, corner, width, depth),
// the box's top, the house's seed, where the lift stands in the lobby and on the roof (FBRY 0: it
// does not go up there)
// FBN0: its lowest floor over the lobby (2, as a rule; a tower on a base has its floors in the
// tower, from the base's roof up)
let FBP = [], FBS = [], FBOX = [], FBOZ = [], FBW = [], FBD = [], FBH = [], FBSD = [], FBLX = [], FBLZ = [], FBRX = [], FBRY = [], FBRZ = [], FBN0 = [];
let nFB = 0;
// the pool: the primitives after dyn0 and the places to use after dynU0; how many of each are in
// use; giDyn: after it the cells' lists of a floor are written
let dyn0 = 0, dynN = 0, dynU0 = 0, dynUN = 0, giDyn = 0;
// the floor that is there: the house (0: none), the floor's number, the height one walks at, its
// kind, where its lift's plate is; how many floors the house has
let flB = 0, flN = 0, flF = 0, flKind = 0, flLX = 0, flLZ = 0, flNF = 0, flN0 = 2;
// its stair well on the map; when the till of a place to eat up there was last emptied
let flSX0 = 0, flSX1 = 0, flSZ0 = 0, flSZ1 = 0, flRob = 0;
// the cells it lies in with what they held before; the boxes put away with their heights
let FCC = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], FCS = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], FCN = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
let FHP = [0, 0, 0, 0, 0, 0, 0, 0], FHC = [0, 0, 0, 0, 0, 0, 0, 0], FHD = [0, 0, 0, 0, 0, 0, 0, 0];
let nFC = 0, nFH = 0;
// the lift's menu: open (1), of which house, the stop chosen, the stop he is at
let lfOn = 0, lfB = 0, lfSel = 1, lfCur = 1;
let stFloors = 0;

// a house has got a lobby (hollow): its box over the lobby is primitive ap. The lift's plate in the lobby.
function fbAdd(ap, aseed) {
  let p = ap * 1;
  FBP.push(p); FBS.push(oS); FBOX.push(oX); FBOZ.push(oZ); FBW.push(inW); FBD.push(inD); FBH.push(PD[p]); FBSD.push(aseed * 1); FBLX.push(inLX); FBLZ.push(inLZ);
  FBRX.push(0); FBRY.push(0); FBRZ.push(0); FBN0.push(2);
  nFB++;
  addBox(inLX - 0.8, inLX + 0.8, 0.08, 0.13, inLZ - 0.8, inLZ + 0.8, ST_PAD, 0);
  addUse(inLX, 0.08, inLZ, U_LIFT2, nFB, 1, 0);
}
// A tower (the box just added, as wide and deep as given) stands on the base that has the lobby:
// the floors are in the tower, behind the middle of its wall on the lobby's side, from the base's
// roof up.
function fbUpper(ax0, ax1, ay1, az0, az1) {
  let x0 = ax0 * 1, x1 = ax1 * 1, z0 = az0 * 1, z1 = az1 * 1, b = nFB, s = 0, w = 0, n = 0;
  if (inLift == 1 && inY0 > 0 && dry == 0) {
    s = FBS[b]; w = FBW[b];
    n = 2 + Math.ceil((FBH[b] - 4.6) / FLH);
    if (s <= 2 && x1 - x0 > w + 2 && z1 - z0 > FBD[b] + 2) {
      FBOX[b] = x0 + (x1 - x0 - w) / 2;
      if (s == 1) FBOZ[b] = z0; else FBOZ[b] = z1;
      FBP[b] = np; FBH[b] = ay1 * 1; FBN0[b] = n;
    } else if (s >= 3 && z1 - z0 > w + 2 && x1 - x0 > FBD[b] + 2) {
      FBOZ[b] = z0 + (z1 - z0 - w) / 2;
      if (s == 3) FBOX[b] = x0; else FBOX[b] = x1;
      FBP[b] = np; FBH[b] = ay1 * 1; FBN0[b] = n;
    }
  }
}
// the lift's plate on the roof of the house last added
function fbLift(arx, ary, arz) {
  let rx = arx * 1, ry = ary * 1, rz = arz * 1, b = nFB;
  addBox(rx - 0.8, rx + 0.8, ry, ry + 0.05, rz - 0.8, rz + 0.8, ST_PAD, 0);
  addUse(rx, ry, rz, U_LIFT2, b, 999, 0);
  FBRX[b] = rx; FBRY[b] = ry + 0.05; FBRZ[b] = rz;
}

// after the grid is built: the pool
function dynInit() {
  let k = 0;
  dyn0 = np;
  while (k < NDYN) {
    PT.push(1); PA.push(0); PB.push(0); PC.push(-60); PD.push(-60); PE.push(0); PF.push(0); PM.push(ST_WALL); PSD.push(0); MB.push(0);
    k++;
  }
  np += NDYN;
  dynU0 = nUse;
  k = 0;
  while (k < NDU) { addUse(0, -100, 0, 0, 0, 0, 0); k++; }
  giDyn = GI.length;
  k = 0;
  while (k < NGD) { GI.push(0); k++; }
}

// the number of house b's highest floor (the lobby is the first)
function fbFloors(ab) {
  let n = 1 + Math.floor((FBH[ab] - 4.6) / FLH);
  if (n < 1) n = 1;
  return n;
}
// how many floors over the lobby its lift stops at
function fbUp(ab) {
  let n = fbFloors(ab) - FBN0[ab] + 1;
  if (n < 0) n = 0;
  return n;
}

// ---- building in the frame ----
// a slope in the frame: its top rises from yl to y1 towards +v (up 1) or -v (up -1)
function owedge(au0, au1, y0, yl, y1, av0, av1, aup, st) {
  let a = au0 * 1, b = au1 * 1, c = av0 * 1, d = av1 * 1, up = aup * 1;
  if (oS == 1) addWedge(oX + a, oX + b, y0, yl, y1, oZ + c, oZ + d, 6.5 - up * 0.5, st);
  else if (oS == 2) addWedge(oX + a, oX + b, y0, yl, y1, oZ - d, oZ - c, 6.5 + up * 0.5, st);
  else if (oS == 3) addWedge(oX + c, oX + d, y0, yl, y1, oZ + a, oZ + b, 4.5 - up * 0.5, st);
  else addWedge(oX - d, oX - c, y0, yl, y1, oZ + a, oZ + b, 4.5 + up * 0.5, st);
}
// a place to use on the floor
function duse(au, av, akind, aa, ab) {
  let i = 0;
  if (dynUN < NDU) {
    dynUN++; i = dynU0 + dynUN;
    opt(au, av);
    UX[i] = oWX; UY[i] = flF; UZ[i] = oWZ; UK[i] = akind * 1; UA[i] = aa * 1; UB[i] = ab * 1; UC[i] = 0;
    if (UK[i] == U_DINER) UC[i] = flRob;
  }
}
// somebody on the floor (the spare instance ak), looking the way ayaw of the frame (-90: to the windows)
function dman(ak, au, av, ayaw, ast) {
  let a = ayaw * 1;
  opt(au, av);
  if (oS == 2) a = 0 - a;
  else if (oS == 3) a = 90 - a;
  else if (oS == 4) a = 90 + a;
  xtSet(ak, MESH_MAN_S, oWX, flF, oWZ, a, ast);
  ISC[I_XT0 + ak * 1] = 1; IIS[I_XT0 + ak * 1] = 1;
}

// the floor's shell: slabs under and over, the walls, the wall of windows to the street
function flShell(aw, ad, afl, awall) {
  let W = aw * 1, D = ad * 1, F = flF, fl = afl * 1, wall = awall * 1, wx = W - 3.15, wv = D - 5.45;
  obox(0, wx, F - 0.2, F, 0, D, fl, 0);
  obox(wx, W, F - 0.2, F, 0, wv, fl, 0);
  obox(0, wx, F + 2.9, F + 3.2, 0, D, ST_WALL, 0);
  obox(wx, W, F + 2.9, F + 3.2, 0, wv, ST_WALL, 0);
  obox(0, 0.25, F, F + 2.9, 0.25, D, wall, 0);
  obox(W - 0.25, W, F, F + 2.9, 0.25, wv, wall, 0);
  obox(0.25, wx, F, F + 2.9, D - 0.25, D, wall, 0);
  // to the street: a low wall, glass from end to end, the wall over it
  obox(0, W, F, F + 0.8, 0, 0.25, wall, 0);
  obox(0, W, F + 2.5, F + 2.9, 0, 0.25, wall, 0);
  obox(0, 0.5, F + 0.8, F + 2.5, 0, 0.25, wall, 0);
  obox(W - 0.5, W, F + 0.8, F + 2.5, 0, 0.25, wall, 0);
  obox(0.5, W - 0.5, F + 0.8, F + 2.5, 0.09, 0.15, ST_PANE, 0);
  // lamps in the ceiling
  obox(W * 0.25 - 0.6, W * 0.25 + 0.6, F + 2.86, F + 2.9, 1.2, 3.6, ST_CEIL, 0);
  obox(W * 0.6 - 0.6, W * 0.6 + 0.6, F + 2.86, F + 2.9, 1.2, 3.6, ST_CEIL, 0);
  obox(1.4, 2.6, F + 2.86, F + 2.9, D - 4, D - 1.4, ST_CEIL, 0);
}

// The stair well: from this floor half a storey up and down to the landings where the next floor
// takes over, and the flights beyond them as far as one can see. A flight is two slopes, each no
// thicker than it must be, so that there is head room over the flight below.
function flStairs(aw, ad, an, anf) {
  let W = aw * 1, D = ad * 1, n = an * 1, nf = anf * 1, F = flF, h = 0.85;
  let u0 = W - 3.15, u1 = W - 2.9, um = W - 1.65, un = W - 1.5, u2 = W - 0.25;
  let v0 = D - 5.45, v1 = D - 5.2, va = D - 4, vm = D - 2.725, vb = D - 1.45, v2 = D - 0.25;
  let wl = F - 3.6, wh = F + 6.6;
  if (n <= flN0) wl = F - 0.2;
  if (n >= nf) wh = F + 3.2;
  // its walls, with the way in from the floor
  obox(u0, W, wl, wh, v0, v1, ST_WALL, 0);
  obox(u2, W, wl, wh, v1, D, ST_WALL, 0);
  obox(u0, u2, wl, wh, v2, D, ST_WALL, 0);
  obox(u0, u1, wl, wh, D - 4.1, v2, ST_WALL, 0);
  obox(u0, u1, wl, F, v1, D - 4.1, ST_WALL, 0);
  obox(u0, u1, F + 2.1, wh, v1, D - 4.1, ST_WALL, 0);
  // closed above and below
  obox(u1, u2, wh - 0.2, wh, v1, v2, ST_WALL, 0);
  obox(u1, u2, wl, wl + 0.2, v1, v2, ST_BARE, 0);
  // the landing of this floor, the wall between the two flights, a lamp
  obox(u1, u2, F - 0.2, F, v1, va, ST_BARE, 0);
  obox(um, un, wl, wh - 0.2, va, vb, ST_WALL, 0);
  obox(u2 - 0.06, u2, F + 2.2, F + 2.5, D - 4.9, D - 4.3, ST_CEIL, 0);
  // the floor's number by the door
  obox(u1, u1 + 0.04, F + 1.5, F + 1.9, D - 3.9, D - 3.3, ST_NEON + mod(n, N_NEON), n);
  if (n < nf) {
    // up: on the left to the landing, back on the right to the floor above
    owedge(u1, um, F - 0.2, F, F + h, va, vm, 1, ST_STAIR);
    owedge(u1, um, F + h - 0.2, F + h, F + 2 * h, vm, vb, 1, ST_STAIR);
    obox(u1, u2, F + 2 * h - 0.2, F + 2 * h, vb, v2, ST_BARE, 0);
    owedge(un, u2, F + 2 * h - 0.2, F + 2 * h, F + 3 * h, vm, vb, -1, ST_STAIR);
    owedge(un, u2, F + 3 * h - 0.2, F + 3 * h, F + 4 * h, va, vm, -1, ST_STAIR);
    obox(u1, u2, F + 4 * h - 0.2, F + 4 * h, v1, va, ST_BARE, 0);
  } else {
    // the top floor: a rail where the stair up would be
    obox(u1, um, F, F + 1, va, va + 0.1, ST_POLE, 0);
  }
  if (n > flN0) {
    // down: on the right to the landing, back on the left to the floor below
    owedge(un, u2, F - h - 0.2, F - h, F, va, vm, -1, ST_STAIR);
    owedge(un, u2, F - 2 * h - 0.2, F - 2 * h, F - h, vm, vb, -1, ST_STAIR);
    obox(u1, u2, F - 2 * h - 0.2, F - 2 * h, vb, v2, ST_BARE, 0);
    owedge(u1, um, F - 3 * h - 0.2, F - 3 * h, F - 2 * h, vm, vb, 1, ST_STAIR);
    owedge(u1, um, F - 4 * h - 0.2, F - 4 * h, F - 3 * h, va, vm, 1, ST_STAIR);
    obox(u1, u2, F - 4 * h - 0.2, F - 4 * h, v1, va, ST_BARE, 0);
  } else {
    // the lowest: a rail where the stair down would be
    obox(un, u2, F, F + 1, va, va + 0.1, ST_POLE, 0);
  }
}

// the lift's doors in the back wall and its plate
function flLift(aw, ad, ab, an) {
  let W = aw * 1, D = ad * 1, c = aw / 2, F = flF;
  obox(c - 4.2, c - 2.4, F, F + 2.3, D - 0.42, D - 0.25, ST_LIFTW, 0);
  obox(c - 3.7, c - 2.9, F + 2.4, F + 2.6, D - 0.5, D - 0.42, ST_NEON + 2, 5);
  obox(c - 4.1, c - 2.5, F, F + 0.05, D - 2.3, D - 0.7, ST_PAD, 0);
  duse(c - 3.3, D - 1.5, U_LIFT2, ab, an);
  opt(c - 3.3, D - 1.5);
  flLX = oWX; flLZ = oWZ;
}

// what stands on the floor, by its kind: 1 offices, 2 a flat, 3 a place to eat, 4 a floor being done up
function flFit(aw, ad, ak, as) {
  let W = aw * 1, D = ad * 1, k = ak * 1, s = as * 1, c = aw / 2, F = flF, i = 0, u = 0, n = 0;
  let cl = ST_CLOTH + mod(s, N_CLOTH);
  if (k == 1) {
    // desks along the windows: a screen and a chair to each
    n = Math.floor((W - 1.4) / 2.4);
    while (i < n) {
      u = 0.7 + i * 2.4;
      obox(u, u + 1.6, F, F + 0.74, 0.9, 1.6, ST_DESK, 0);
      obox(u + 0.5, u + 1.1, F + 0.8, F + 1.16, 1.02, 1.07, ST_SCREEN, 0);
      obox(u + 0.55, u + 1.05, F, F + 0.46, 1.95, 2.45, ST_BED, 0);
      obox(u + 0.55, u + 1.05, F + 0.46, F + 0.95, 2.4, 2.47, ST_BED, 0);
      i++;
    }
    // a table to meet at behind a wall of glass, files on the wall, a drinks machine, a shrub
    if (W - 4.4 > c - 0.2) {
      obox(c - 1.2, W - 4.4, F, F + 0.74, D - 3.2, D - 2.1, ST_DESK, 0);
      obox(c - 1.6, W - 3.6, F, F + 2.3, D - 4.35, D - 4.29, ST_PANE, 0);
      obox(c - 1, c - 0.5, F, F + 0.46, D - 1.7, D - 1.2, ST_BED, 0);
      obox(W - 5.2, W - 4.7, F, F + 0.46, D - 1.7, D - 1.2, ST_BED, 0);
    }
    obox(0.25, 0.7, F, F + 2, D - 5, D - 2.6, ST_SHELF, s + 1);
    obox(0.25, 0.95, F, F + 1.9, D - 1.4, D - 0.4, ST_NEON + 5, s + 7);
    duse(1.6, D - 0.9, U_VEND, 0, 0);
    osph(W - 0.9, F + 1.25, 0.9, 0.5, ST_LEAF, s);
    ocyl(W - 0.9, 0.9, 0.26, F, F + 0.65, ST_STONE, 0);
    dman(15, 1.5 + 2.4, 2.9, -90, cl);
  } else if (k == 2) {
    // a flat: a sofa before a screen on the wall, a table, the kitchen, a bed, a wardrobe
    obox(0.25, 0.7, F, F + 0.5, 1.2, 2.8, ST_WOOD, 0);
    obox(0.3, 0.36, F + 0.7, F + 1.5, 1.3, 2.7, ST_SCREEN, 0);
    obox(2.6, 3.4, F, F + 0.45, 1.1, 2.9, ST_BED, 0);
    obox(3.4, 3.62, F, F + 0.9, 1.1, 2.9, ST_BED, 0);
    obox(0.9, 3.5, F, F + 0.015, 0.9, 3.1, ST_MAT, 0);
    obox(c - 0.2, c + 1.4, F, F + 0.74, 1.2, 2.2, ST_DESK, 0);
    ocyl(c + 0.6, 0.75, 0.2, F, F + 0.45, ST_WOOD, 0);
    ocyl(c + 0.6, 2.65, 0.2, F, F + 0.45, ST_WOOD, 0);
    obox(W - 0.9, W - 0.25, F, F + 0.9, 0.5, D - 6.5, ST_COUNTER, 0);
    obox(W - 0.6, W - 0.25, F + 1.5, F + 2.2, 0.5, D - 6.5, ST_DARKW, 0);
    obox(W - 1, W - 0.25, F, F + 1.8, D - 6.4, D - 5.6, ST_WHITE, 0);
    obox(0.25, 1.25, F, F + 0.5, D - 4.6, D - 2.6, ST_BED, 0);
    obox(0.3, 1.2, F + 0.5, F + 0.62, D - 4.5, D - 4, ST_WHITE, 0);
    duse(1.9, D - 3.6, U_BED, 0, 0);
    obox(c - 1, c + 0.6, F, F + 2, D - 0.85, D - 0.25, ST_DARKW, 0);
    duse(c - 0.2, D - 1.5, U_WARD, 0, 0);
    osph(W - 0.9, F + 1.2, D - 6.9, 0.42, ST_LEAF, s);
    ocyl(W - 0.9, D - 6.9, 0.22, F, F + 0.6, ST_STONE, 0);
    dman(15, c + 2.2, 1.7, 180, cl);
  } else if (k == 3) {
    // a place to eat over the town: tables at the windows, the bar at the back
    n = Math.floor((W - 1.6) / 2.6);
    while (i < n) {
      u = 1.6 + i * 2.6;
      ocyl(u, 1.5, 0.45, F + 0.66, F + 0.72, ST_DESK, 0);
      ocyl(u, 1.5, 0.07, F, F + 0.66, ST_POLE, 0);
      ocyl(u - 0.85, 1.5, 0.2, F, F + 0.45, ST_BED, 0);
      ocyl(u + 0.85, 1.5, 0.2, F, F + 0.45, ST_BED, 0);
      i++;
    }
    obox(c - 1.6, W - 3.7, F, F + 1.05, D - 2.3, D - 1.7, ST_COUNTER, 0);
    obox(c - 1.6, W - 3.5, F + 1.1, F + 2.3, D - 0.55, D - 0.25, ST_SHELF, s + 3);
    obox(0.25, 0.33, F + 1.5, F + 2.3, 1.4, 4.4, ST_NEON + mod(s, N_NEON), s);
    i = 0;
    while (i < 3) { ocyl(c - 1 + i * 1.1, D - 2.9, 0.18, F, F + 0.7, ST_POLE, 0); i++; }
    dman(15, c + 0.3, D - 1.15, -90, cl);
    duse(c + 0.3, D - 3.3, U_DINER, 0, 0);
  } else {
    // being done up: boards, sacks, buckets, a trestle, a frame of poles, a lamp on a stand
    obox(1.6, 4.2, F, F + 0.3, 1.8, 2.5, ST_WOOD, 0);
    obox(1.8, 4, F + 0.3, F + 0.5, 1.9, 2.4, ST_WOOD, 0);
    obox(c + 0.5, c + 1.4, F, F + 0.28, 1, 1.6, ST_SAND, 0);
    obox(c + 0.6, c + 1.3, F + 0.28, F + 0.52, 1.05, 1.55, ST_SAND, 0);
    ocyl(c - 0.6, 3, 0.17, F, F + 0.32, ST_BIN, 0);
    ocyl(c - 0.1, 3.3, 0.17, F, F + 0.32, ST_HYDR, 0);
    ocyl(c - 0.9, 3.6, 0.17, F, F + 0.32, ST_WHITE, 0);
    obox(W - 3, W - 1, F, F + 1.9, 0.7, 1.5, ST_SCAF, 0);
    obox(0.5, 2.9, F + 0.8, F + 0.86, D - 3.4, D - 3, ST_WOOD, 0);
    obox(0.6, 0.7, F, F + 0.8, D - 3.4, D - 3, ST_POLE, 0);
    obox(2.7, 2.8, F, F + 0.8, D - 3.4, D - 3, ST_POLE, 0);
    ocyl(c + 1.5, D - 2, 0.04, F, F + 1.5, ST_POLE, 0);
    osph(c + 1.5, F + 1.6, D - 2, 0.18, ST_LAMP, 0);
    obox(0.25, c + 2, F + 0.9, F + 1, 4.6, 4.63, ST_WARN, 0);
  }
}

// ---- the cells and the boxes in the way ----
// The cells under the floor get lists of their own: what they held, and the floor's primitives.
function flGrid(ax0, ax1, az0, az1) {
  let fx0 = Math.floor(ax0 / CS), fx1 = Math.floor(ax1 / CS), fz0 = Math.floor(az0 / CS), fz1 = Math.floor(az1 / CS);
  let cx = 0, cz = fz0, c = 0, k = giDyn + 1, j = 0, je = 0, p = 0, pe = dyn0 + dynN, st = 0;
  let x0 = 0, x1 = 0, z0 = 0, z1 = 0, top = 0, cx0 = 0, cx1 = 0, cz0 = 0, cz1 = 0;
  nFC = 0;
  while (cz <= fz1) {
    cx = fx0;
    while (cx <= fx1) {
      c = cz * GW + cx + 1;
      if (nFC < 12 && k + GN[c] + dynN < giDyn + NGD) {
        nFC++; FCC[nFC] = c; FCS[nFC] = GS[c]; FCN[nFC] = GN[c];
        st = k;
        j = GS[c]; je = j + GN[c];
        while (j < je) { GI[k] = GI[j]; k++; j++; }
        p = dyn0 + 1;
        while (p <= pe) {
          M_PBOX(p);
          if (cx >= cx0 && cx <= cx1 && cz >= cz0 && cz <= cz1) { GI[k] = p; k++; }
          p++;
        }
        GS[c] = st; GN[c] = k - st;
      }
      cx++;
    }
    cz++;
  }
}
// The boxes of the town that stand in the floor's space (the house's own, as a rule nothing
// else) are put where no ray finds them.
function flHide(ax0, ax1, ay0, ay1, az0, az1) {
  let x0 = ax0 * 1 + 0.05, x1 = ax1 - 0.05, y0 = ay0 * 1 + 0.05, y1 = ay1 - 0.05, z0 = az0 * 1 + 0.05, z1 = az1 - 0.05;
  let i = 1, j = 0, je = 0, p = 0, hit = 0;
  nFH = 0;
  while (i <= nFC) {
    j = FCS[i]; je = j + FCN[i];
    while (j < je) {
      p = GI[j];
      if (PT[p] == 1 && nFH < 8) {
        hit = 0;
        if (PA[p] < x1 && PB[p] > x0 && PE[p] < z1 && PF[p] > z0) { if (PC[p] < y1 && PD[p] > y0) hit = 1; }
        if (hit == 1) {
          nFH++; FHP[nFH] = p; FHC[nFH] = PC[p]; FHD[nFH] = PD[p];
          PC[p] = -50; PD[p] = -50;
        }
      }
      j++;
    }
    i++;
  }
}

// the floor that is there goes: the town is as it was
function floorClear() {
  let k = 1, p = 0;
  if (flB > 0) {
    while (k <= nFC) { GS[FCC[k]] = FCS[k]; GN[FCC[k]] = FCN[k]; k++; }
    k = 1;
    while (k <= nFH) { PC[FHP[k]] = FHC[k]; PD[FHP[k]] = FHD[k]; k++; }
    k = 1;
    while (k <= dynN) { p = dyn0 + k; PT[p] = 1; PA[p] = 0; PB[p] = 0; PC[p] = -60; PD[p] = -60; PE[p] = 0; PF[p] = 0; k++; }
    k = 1;
    while (k <= NDU) {
      if (UK[dynU0 + k] == U_DINER) flRob = UC[dynU0 + k];
      UK[dynU0 + k] = 0; UY[dynU0 + k] = -100; k++;
    }
    xtOff(15); xtOff(16);
    nFC = 0; nFH = 0; dynN = 0; dynUN = 0; flB = 0; flN = 0;
  }
}

// Floor n of house b is made (n from 2 to the house's number of floors).
function floorMake(ab, an) {
  let b = ab * 1, n = an * 1, W = FBW[b], D = FBD[b], nf = fbFloors(b), q = qh(b * 3 + 1, n * 7, FBSD[b]), k = 1, fl = ST_TILE, wall = ST_WALL;
  let x0 = 0, x1 = 0, z0 = 0, z1 = 0, t = 0, lo = 0, hi = 0;
  floorClear();
  flB = b; flN = n; flNF = nf; flN0 = FBN0[b]; flF = 4.8 + (n - 2) * FLH;
  oS = FBS[b]; oX = FBOX[b]; oZ = FBOZ[b];
  // what kind of floor
  k = mod(q, 10);
  if (k <= 5) k = 1;
  else if (k <= 8) k = 2;
  else k = 4;
  if (n == nf && FBH[b] >= 36) k = 3;
  flKind = k;
  if (k == 2) fl = ST_PLANK;
  if (k == 4) { fl = ST_BARE; wall = ST_BARE; }
  dynP = dyn0 + 1; dynE = dyn0 + NDYN; dynUN = 0;
  flShell(W, D, fl, wall);
  flStairs(W, D, n, nf);
  flLift(W, D, b, n);
  flFit(W, D, k, FBSD[b] + n);
  dynN = dynP - dyn0 - 1; dynP = 0;
  // the space it takes: its footprint, and as high and low as the stair well reaches
  opt(0, 0); x0 = oWX; z0 = oWZ;
  opt(W, D); x1 = oWX; z1 = oWZ;
  if (x1 < x0) { t = x0; x0 = x1; x1 = t; }
  if (z1 < z0) { t = z0; z0 = z1; z1 = t; }
  lo = flF - 3.6; hi = flF + 6.6;
  if (n <= flN0) lo = flF - 0.2;
  if (n >= nf) hi = flF + 3.2;
  flGrid(x0, x1, z0, z1);
  flHide(x0, x1, lo, hi, z0, z1);
  // the stair well
  opt(W - 3.15, D - 5.45); flSX0 = oWX; flSZ0 = oWZ;
  opt(W, D); flSX1 = oWX; flSZ1 = oWZ;
  if (flSX1 < flSX0) { t = flSX0; flSX0 = flSX1; flSX1 = t; }
  if (flSZ1 < flSZ0) { t = flSZ0; flSZ0 = flSZ1; flSZ1 = t; }
  stFloors++;
}

// once a step: up or down the stairs the next floor takes over at the landing between; a floor
// he is no longer on goes; the lift's menu closes when he is not at the lift
function floorStep() {
  let dx = 0, dz = 0;
  if (flB > 0) {
    dx = plX - flLX; dz = plZ - flLZ;
    if (plCar > 0 || dx * dx + dz * dz > 900 || plY > flF + 6 || plY < flF - 6) floorClear();
    else if (plX > flSX0 && plX < flSX1 && plZ > flSZ0 && plZ < flSZ1) {
      if (plY > flF + 1.68 && flN < flNF) floorMake(flB, flN + 1);
      else if (plY < flF - 1.9 && flN > flN0) floorMake(flB, flN - 1);
    }
  }
  if (lfOn == 1) { if (useI == 0 || plCar > 0) lfOn = 0; }
}

// ---- the lift ----
// Its stops are numbered from 1: the lobby, the floors (the house's lowest first), the roof.
function liftMax(ab) {
  let n = 1 + fbUp(ab);
  if (FBRY[ab] > 0) n++;
  return n;
}
function liftName(ak) {
  let k = ak * 1, s = '';
  if (k == 1) s = '로비';
  else if (k > 1 + fbUp(lfB)) s = '옥상';
  else s = str(k - 2 + FBN0[lfB], '층');
  return s;
}
function floorName() {
  let s = '사무실';
  if (flKind == 2) s = '살림집';
  if (flKind == 3) s = '전망 식당';
  if (flKind == 4) s = '수리 중인 층';
  return s;
}
// F at a lift: the menu opens (the stop above is chosen, or the one below at the top)
function liftOpen() {
  let b = UA[useI], cur = UB[useI];
  if (cur == 999) cur = liftMax(b);
  else if (cur > 1) cur = cur - FBN0[b] + 2;
  lfB = b; lfCur = cur; lfOn = 1;
  lfSel = cur + 1;
  if (lfSel > liftMax(b)) lfSel = cur - 1;
  if (lfSel < 1) lfSel = 1;
  plVX = 0; plVZ = 0; hudT = 0;
}
function liftMove(ad) {
  let m = liftMax(lfB);
  lfSel += ad * 1;
  if (lfSel > m) lfSel = m;
  if (lfSel < 1) lfSel = 1;
  hudT = 0;
}
// F again: to the stop chosen
function liftGo() {
  let b = lfB, k = lfSel, s = liftName(lfSel);
  lfOn = 0; hudT = 0;
  if (k != lfCur) {
    if (k == 1) { floorClear(); plX = FBLX[b]; plY = 0.08; plZ = FBLZ[b]; }
    else if (k > 1 + fbUp(b)) { floorClear(); plX = FBRX[b]; plY = FBRY[b]; plZ = FBRZ[b]; s = str(s, ' (', Math.round(plY), ' m)'); }
    else { floorMake(b, k - 2 + FBN0[b]); plX = flLX; plY = flF; plZ = flLZ; s = str(s, ' · ', floorName()); }
    plVX = 0; plVZ = 0; plVY = 0; plGnd = 1;
    IX[I_PLAYER] = plX; IY[I_PLAYER] = plY; IZ[I_PLAYER] = plZ;
    tgX = plX; tgZ = plZ; camD = 1.2; useT = 0.5;
    say(str('승강기: ', s), 1.8);
  }
}
