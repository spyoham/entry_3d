// ============================================================
// Things that give way, people who fall, blasts, what one can pick up and throw, vehicles one can call.
//
// A loose thing (scene.js, LO..) stands in the town as a few primitives or a mesh that costs nothing.
// When something runs into it, free() takes it out of the picture and puts a body of the physics in
// its place, one of the NPR slots (phys.js): slot s is the instance I_PR0 + s. When slots run out, the
// one that has lain untouched longest gives its own back, and its thing stands where it stood.
//
// A person who is knocked down is 13 points held together by sticks (Verlet: a point's speed is the
// way it came in the last step); the ten limbs one sees lie between them.
// ============================================================
// how fast a car has to be to break a kind loose; which slot a thing is in (0: in its place, -1: blown up)
let LKT = [1, 0.3, 2.5, 2, 2, 1, 4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
let LOB = [], FQ = [];
// the water from a broken hydrant; what the player carries (an instance; 0: nothing)
let spT = 0, spX = 0, spY = 0, spZ = 0, hdI = 0, loN = 0;
// (how many things have been knocked loose)
let stProp = 0;
// where wind turbines turn (gen/places.js), how far
let TBX = [], TBY = [], TBZ = [];
let tbA = 0;

// ---- people who fall ----
const NRD = 4, NPT = 13;
// the points: a head, shoulders, hips, elbows, hands, knees, feet (left, right) - where they are on somebody who stands
let RBX = [0, 0, 0, 0, 0, 0.02, 0.02, 0.06, 0.06, 0.03, 0.03, 0, 0], RBY = [1.6, 1.38, 1.38, 0.86, 0.86, 1.08, 1.08, 0.78, 0.78, 0.45, 0.45, 0.07, 0.07], RBZ = [0, -0.2, 0.2, -0.1, 0.1, -0.26, 0.26, -0.26, 0.26, -0.11, 0.11, -0.11, 0.11];
// the sticks
let RSA = [2, 4, 2, 3, 2, 3, 1, 1, 1, 1, 2, 3, 6, 7, 4, 5, 10, 11, 4, 5], RSB = [3, 5, 4, 5, 5, 4, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 11, 10], RSD = [];
// the limbs: the points (two each) at their upper and lower ends, their meshes
let RLA = [2, 1, 2, 3, 6, 7, 4, 5, 10, 11], RLB = [3, 1, 2, 3, 6, 7, 4, 5, 10, 11], RLC = [4, 2, 6, 7, 8, 9, 10, 11, 12, 13], RLD = [5, 3, 6, 7, 8, 9, 10, 11, 12, 13];
let RLM = [MESH_L_TORSO, MESH_L_HEAD, MESH_L_ARMU, MESH_L_ARMU, MESH_L_ARML, MESH_L_ARML, MESH_L_LEGU, MESH_L_LEGU, MESH_L_LEGL, MESH_L_LEGL];
let RPX = [], RPY = [], RPZ = [], ROX = [], ROY = [], ROZ = [], RON = [];
// whose each is: a pedestrian's number, NPED the player; the ragdoll of each (QRG); how long the player lies yet
let QRG = [], plRag = 0, plRgT = 0, stFall = 0;

function thingsInit() {
  let k = 1, x = 0, y = 0, z = 0;
  while (k <= nLo) { LOB.push(0); FQ.push(0); k++; }
  k = 0;
  while (k < NRD * NPT) { RPX.push(0); RPY.push(0); RPZ.push(0); ROX.push(0); ROY.push(0); ROZ.push(0); k++; }
  k = 1;
  while (k <= NRD) { RON.push(0); k++; }
  k = 1;
  while (k <= NPED) { QRG.push(0); k++; }
  k = 1;
  while (k <= RSA.length) {
    x = RBX[RSA[k]] - RBX[RSB[k]]; y = RBY[RSA[k]] - RBY[RSB[k]]; z = RBZ[RSA[k]] - RBZ[RSB[k]];
    RSD.push(Math.sqrt(x * x + y * y + z * z)); k++;
  }
  physInit();
}

// a loose thing out of the picture (dy -300) or back into it (300)
function loShift(ak, ady) {
  let k = ak * 1, dy = ady * 1, n = 0, p = 0;
  if (LOI[k] > 0) IY[LOI[k]] += dy;
  while (n < LON[k]) {
    p = LOP[k] + n;
    if (PT[p] == 2) PB[p] += dy;
    else if (PT[p] == 3) { PD[p] += dy; PE[p] += dy; }
    else { PC[p] += dy; PD[p] += dy; }
    n++;
  }
}
// slot s is empty again (away 1: what was in it is gone for now)
function slotOff(as, aaway) {
  let s = as * 1, k = PLO[s];
  if (k > 0) {
    if (aaway == 1) LOB[k] = -1; else { LOB[k] = 0; loShift(k, 300); }
    PLO[s] = 0; IMS[I_PR0 + s] = 0; BON[I_PR0 + s] = 0; PFU[s] = 0;
    if (hdI == I_PR0 + s) hdI = 0;
  }
}
// the thing k comes loose, and with it all light ones that stand against it or on it
function free(ak) {
  let q = 1, n = 1, k = ak * 1, s = 0, best = 0, bd = 0, i = 0, j = 0, kd = 0;
  FQ[1] = k;
  while (q <= n) {
    k = FQ[q]; kd = LOK[k];
    if (LOB[k] == 0) {
      s = 1; best = 0; bd = 1.5;
      while (s <= NPR) {
        if (PLO[s] == 0) { if (bd < 100000) { bd = 100000; best = s; } }
        else if (BON[I_PR0 + s] == 2 && PFU[s] == 0) { if (PAG[s] > bd) { bd = PAG[s]; best = s; } }
        s++;
      }
      if (best > 0) {
        s = best; i = I_PR0 + s;
        slotOff(s, 0);
        PLO[s] = k; LOB[k] = s; PAG[s] = 0; stProp++;
        loShift(k, -300);
        IMS[i] = LKM[kd]; IST[i] = LOC[k]; ISC[i] = LKS[kd]; IIS[i] = 1 / LKS[kd]; IDM[i] = 1;
        IX[i] = LOX[k]; IY[i] = LOY[k]; IZ[i] = LOZ[k]; VYAW[i] = LOW[k]; VVX[i] = 0; VVY[i] = 0; VVZ[i] = 0;
        bodyUp(i); BON[i] = 1;
        bodyIn(i, NTY + kd);
        if (kd == LK_HYDR) { spT = 22; spX = LOX[k]; spY = LOY[k]; spZ = LOZ[k]; }
        if (kd >= LK_CONE) {
          j = 1;
          while (j <= nLo) {
            if (LOB[j] == 0 && LOK[j] >= LK_CONE && n < 30) {
              if (Math.abs(LOX[j] - LOX[k]) < 1.2 && Math.abs(LOZ[j] - LOZ[k]) < 1.2 && Math.abs(LOY[j] - LOY[k]) < 1.2) { if (j != k) { n++; FQ[n] = j; } }
            }
            j++;
          }
        }
      }
    }
    q++;
  }
}

// ---- ragdolls ----
// somebody falls: who (a pedestrian's number, NPED the player), where he stands, his turn, his speed, his clothes
function ragNew(aw, ax, ay, az, ayaw, avx, avy, avz, ast) {
  let w = aw * 1, r = 1, best = 0, k = 1, c = cosd(ayaw), s = sind(ayaw), o = 0, i = 0, q = 0;
  while (r <= NRD) { if (RON[r] == 0) best = r; r++; }
  // (the player always gets one)
  if (best == 0 && w == NPED) { best = 1; QRG[RON[1]] = 0; }
  if (best > 0) {
    RON[best] = w; QRG[w] = best; o = (best - 1) * NPT;
    while (k <= NPT) {
      i = o + k;
      RPX[i] = ax + RBX[k] * c - RBZ[k] * s; RPY[i] = ay + RBY[k]; RPZ[i] = az + RBX[k] * s + RBZ[k] * c;
      // (hit low: the legs go first, so that he turns over; each part a little differently)
      q = 1.25 - RBY[k] * 0.35 + 0.16 * rnd();
      ROX[i] = RPX[i] - avx * q / 60; ROY[i] = RPY[i] - avy * q / 60; ROZ[i] = RPZ[i] - avz * q / 60;
      k++;
    }
    k = 1; o = I_LB0 + (best - 1) * 10;
    while (k <= 10) { i = o + k; IMS[i] = RLM[k]; IST[i] = ast * 1; ISC[i] = 1; IIS[i] = 1; IDM[i] = 1; ITL[i] = 1; k++; }
    ragShow(best);
    stFall++;
  }
}
function ragOff(ar) {
  let r = ar * 1, k = 1;
  if (r > 0) { QRG[RON[r]] = 0; RON[r] = 0; while (k <= 10) { IMS[I_LB0 + (r - 1) * 10 + k] = 0; k++; } }
}
// the middle between two of the points -> pvX pvY pvZ
function midOf(aa, ab) {
  let a = aa * 1, b = ab * 1;
  pvX = (RPX[a] + RPX[b]) * 0.5; pvY = (RPY[a] + RPY[b]) * 0.5; pvZ = (RPZ[a] + RPZ[b]) * 0.5;
}
// the limbs between the points
function ragShow(ar) {
  let r = ar * 1, k = 1, o = (r - 1) * NPT, i = 0, ax = 0, ay = 0, az = 0, ux = 0, uy = 0, uz = 0, rx = RPX[o + 3] - RPX[o + 2], ry = RPY[o + 3] - RPY[o + 2], rz = RPZ[o + 3] - RPZ[o + 2], x = 0, y = 0, z = 0, l = 0;
  while (k <= 10) {
    i = I_LB0 + (r - 1) * 10 + k;
    midOf(o + RLA[k], o + RLB[k]); ax = pvX; ay = pvY; az = pvZ;
    midOf(o + RLC[k], o + RLD[k]);
    ux = ax - pvX; uy = ay - pvY; uz = az - pvZ; l = 1 / Math.sqrt(ux * ux + uy * uy + uz * uz + 0.000001); ux = ux * l; uy = uy * l; uz = uz * l;
    l = ux * rx + uy * ry + uz * rz; x = rx - ux * l; y = ry - uy * l; z = rz - uz * l;
    l = x * x + y * y + z * z;
    if (l < 0.0001) { x = 0 - uz; y = 0; z = ux; l = x * x + z * z + 0.0001; }
    l = 1 / Math.sqrt(l); x = x * l; y = y * l; z = z * l;
    IUX[i] = ux; IUY[i] = uy; IUZ[i] = uz; IRX[i] = x; IRY[i] = y; IRZ[i] = z;
    IFX[i] = uy * z - uz * y; IFY[i] = uz * x - ux * z; IFZ[i] = ux * y - uy * x;
    if (k != 2) { ax = (ax + pvX) * 0.5; ay = (ay + pvY) * 0.5; az = (az + pvZ) * 0.5; }
    IX[i] = ax; IY[i] = ay; IZ[i] = az;
    k++;
  }
}
function ragStep(adt) {
  let r = 1, o = 0, k = 0, i = 0, j = 0, it = 0, h = adt * 0.5, n = 0, x = 0, y = 0, z = 0, l = 0, g = 16 * h * h, c = 0, b = 0;
  while (r <= NRD) {
    if (RON[r] > 0) {
      o = (r - 1) * NPT; n = 0;
      while (n < 2) {
        k = 1;
        while (k <= NPT) {
          i = o + k;
          x = (RPX[i] - ROX[i]) * 0.996; y = (RPY[i] - ROY[i]) * 0.996; z = (RPZ[i] - ROZ[i]) * 0.996;
          ROX[i] = RPX[i]; ROY[i] = RPY[i]; ROZ[i] = RPZ[i];
          RPX[i] += x; RPY[i] += y - g; RPZ[i] += z;
          k++;
        }
        it = 0;
        while (it < 6) {
          k = 1;
          while (k <= 20) {
            i = o + RSA[k]; j = o + RSB[k];
            x = RPX[i] - RPX[j]; y = RPY[i] - RPY[j]; z = RPZ[i] - RPZ[j];
            l = Math.sqrt(x * x + y * y + z * z) + 0.0001;
            // (the last two only keep the knees from going through each other)
            if (k < 19 || l < 0.2) { l = (l - RSD[k]) / l * 0.5; x = x * l; y = y * l; z = z * l; RPX[i] -= x; RPY[i] -= y; RPZ[i] -= z; RPX[j] += x; RPY[j] += y; RPZ[j] += z; }
            k++;
          }
          it++;
        }
        k = 1;
        while (k <= NPT) {
          i = o + k; x = RPX[i]; y = RPY[i]; z = RPZ[i];
          hitWorld(x, z, 0.09, y + 0.1, y - 0.1);
          if (hwHit == 1) { RPX[i] = hwX; RPZ[i] = hwZ; ROX[i] += (hwX - ROX[i]) * 0.4; ROZ[i] += (hwZ - ROZ[i]) * 0.4; x = hwX; z = hwZ; }
          floorAt(x, z, y - 0.3);
          if (flW == 1) {
            // (in the water: he floats)
            if (y < 0) { ROX[i] += (RPX[i] - ROX[i]) * 0.06; ROZ[i] += (RPZ[i] - ROZ[i]) * 0.06; ROY[i] += (RPY[i] - ROY[i]) * 0.12; RPY[i] += g * 1.5; }
          } else if (y < flY + 0.08) { RPY[i] = flY + 0.08; ROX[i] += (x - ROX[i]) * 0.35; ROZ[i] += (z - ROZ[i]) * 0.35; if (ROY[i] < RPY[i] - 0.02) ROY[i] = RPY[i] - 0.02; }
          k++;
        }
        n++;
      }
      // out of the cars, and carried along by them
      c = 1;
      while (c <= nNear) {
        b = NRC[c];
        if (BON[b] > 0 && Math.abs(IX[b] - RPX[o + 4]) < 6.5 && Math.abs(IZ[b] - RPZ[o + 4]) < 6.5) {
          k = 1;
          while (k <= NPT) {
            i = o + k;
            l = outOf(b, RPX[i], RPY[i], RPZ[i], 0.08);
            if (l > 0) {
              RPX[i] += otX * l; RPY[i] += otY * l; RPZ[i] += otZ * l;
              ROX[i] = RPX[i] - VVX[b] * h * 0.9; ROZ[i] = RPZ[i] - VVZ[b] * h * 0.9;
            }
            k++;
          }
        }
        c++;
      }
      ragShow(r);
    }
    r++;
  }
}
// a pedestrian is knocked down
function pedDown(ak, avx, avy, avz) {
  let k = ak * 1, i = NCAR + k;
  if (QST[k] >= 1 && QST[k] <= 3) {
    QST[k] = 4; QT[k] = 5 + rnd() * 3;
    ragNew(k, IX[i], IY[i], IZ[i], QYW[k], avx, avy, avz, IST[i]);
  }
}
// the player is thrown to the ground for t seconds
function plFall(avx, avy, avz, at) {
  if (plRag == 0 && gMode == 1 && god == 0) {
    ragNew(NPED, plX, plY, plZ, plYaw, avx, avy, avz, IST[I_PLAYER]);
    plRag = QRG[NPED]; plRgT = at * 1; IMS[I_PLAYER] = 0; hdDrop(0);
  }
}
function plLies(adt) {
  let o = (plRag - 1) * NPT;
  plRgT -= adt;
  tgVX = (RPX[o + 4] - plX) / adt; tgVZ = (RPZ[o + 4] - plZ) / adt; tgSp = Math.sqrt(tgVX * tgVX + tgVZ * tgVZ);
  plX = RPX[o + 4]; plZ = RPZ[o + 4]; plY = RPY[o + 4] - 0.75;
  tgX = plX; tgZ = plZ; IX[I_PLAYER] = plX; IZ[I_PLAYER] = plZ;
  if (plRgT <= 0 && (tgSp < 1.5 || plRgT < -4)) {
    ragOff(plRag); plRag = 0; plVX = 0; plVZ = 0; plVY = 0; plGnd = 1; plSw = 0;
    floorAt(plX, plZ, plY + 0.4); plY = flY; plAir = flY; IMS[I_PLAYER] = MESH_MAN_S; IY[I_PLAYER] = plY;
  }
}

// ---- a blast at (x, y, z): all that is loose flies, cars are hurt, people fall ----
// (blR: how many times as wide as a barrel's: god.js)
let blR = 1;
function blast(ax, ay, az, ano) {
  let x = ax * 1, y = ay * 1, z = az * 1, no = ano * 1, k = 1, i = 0, dx = 0, dy = 0, dz = 0, d = 0, q = 0, R = 6 * blR;
  stBoom++; evBoom = 1; boomT = 0.4; boomX = x; boomY = y; boomZ = z;
  while (k <= nLo) {
    if (LOB[k] == 0 && Math.abs(LOX[k] - x) < R && Math.abs(LOZ[k] - z) < R && Math.abs(LOY[k] - y) < R) free(k);
    k++;
  }
  i = 1; R = 11 * blR;
  while (i <= I_PR0 + NPR) {
    if (i != no && (BON[i] == 1 || BON[i] == 2)) {
      dx = IX[i] - x; dy = IY[i] + 1 - y; dz = IZ[i] - z; d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 0.3;
      if (d < R) {
        wake(i);
        q = (1 - d / R) * 13;
        if (i <= NCAR) { q = q * 0.65 / (0.4 + 0.6 * PKM[BKI[i]]); if (d < 9) carHurt(i, 13 * (1 - d / 9.5) + 1.5); VAW[i] = 1; }
        VVX[i] += dx / d * q; VVY[i] += (dy / d * 0.5 + 0.5) * q; VVZ[i] += dz / d * q;
        WX[i] += (rnd() - 0.5) * q * 0.7; WY[i] += (rnd() - 0.5) * q * 0.5; WZ[i] += (rnd() - 0.5) * q * 0.7;
        if (i > I_PR0) { PAG[i - I_PR0] = 0; if (BKI[i] == NTY + LK_BARREL && d < 5 && PFU[i - I_PR0] == 0) PFU[i - I_PR0] = 0.12 + rnd() * 0.3; }
      }
    }
    i++;
  }
  k = 1;
  while (k < NPED) {
    i = NCAR + k; dx = IX[i] - x; dz = IZ[i] - z; d = Math.sqrt(dx * dx + dz * dz) + 0.3;
    if (d < R * 0.82 && Math.abs(IY[i] - y) < 5) { q = 11 * (1 - d / R); pedDown(k, dx / d * q, q * 0.7, dz / d * q); }
    k++;
  }
  dx = tgX - x; dz = tgZ - z; d = Math.sqrt(dx * dx + dz * dz) + 0.1;
  if (d < 10 && plCar == 0 && Math.abs(plY - y) < 4) {
    plHP -= 62 * (1 - d / 10); plHurt = 0;
    q = 10 * (1 - d / 12);
    if (d < 7.5) plFall(dx / d * q, q * 0.6, dz / d * q, 2); else { plVX += dx / d * 5; plVZ += dz / d * 5; }
  }
  if (d < 45) shake = 0.9 * (1 - d / 45);
  pedsScare(x, z, 45);
}

// ---- in the player's hands ----
// he pushes what is light, and what is heavy stands in his way (i: the thing's instance; kd its kind)
function shove(ai, akd) {
  let i = ai * 1, k = NTY + akd * 1, dx = plX - IX[i], dz = plZ - IZ[i], y = IY[i] + PKC[k], r = 0.3 + (PKX[k] + PKZ[k]) * 0.5, d = 0, v = 0, o = 0;
  if (ITL[i] == 1 && PKH[k] == 1) y = BY[i];
  if (dx * dx + dz * dz < r * r && plY < y + PKY[k] - 0.1 && plY + 1.7 > y - PKY[k]) {
    d = Math.sqrt(dx * dx + dz * dz) + 0.0001; dx = dx / d; dz = dz / d; v = 0 - plVX * dx - plVZ * dz;
    o = 1;
    if (PKM[k] < 0.13 && v > 0.3) o = 2;
    else { plX += dx * (r - d); plZ += dz * (r - d); }
  }
  // (2: it is to be pushed)
  if (o == 2 && i > I_PR0 && i <= I_PR0 + NPR) {
    wake(i); PAG[i - I_PR0] = 0;
    v = v * 1.15 + 0.4;
    d = v + (VVX[i] * dx + VVZ[i] * dz);
    if (d > 0) { VVX[i] -= dx * d; VVZ[i] -= dz * d; if (PKH[k] == 2 && v > 4) VVY[i] += 0.32 * v; }
    plX += dx * 0.02; plZ += dz * 0.02;
  }
  return o;
}
function footThings() {
  let s = 1, k = 0, i = 0, c = Math.floor(plZ / CS) * GW + Math.floor(plX / CS) + 1;
  while (s <= NPR) {
    if (PLO[s] > 0) { if (BON[I_PR0 + s] == 1 || BON[I_PR0 + s] == 2) k = shove(I_PR0 + s, LOK[PLO[s]]); }
    s++;
  }
  k = DH0[c];
  while (k > 0) {
    i = DP[k]; s = POI[i];
    if (s > 0) { if (LOB[s] == 0) { if (shove(i, LOK[s]) == 2) free(s); } }
    k = DN[k];
  }
}
// R: pick up the nearest thing that is not too heavy; again: throw it where one looks
function grab() {
  let k = 1, best = 0, bd = 3.2, dx = 0, dz = 0, d = 0, kd = 0, i = 0;
  if (hdI > 0) hdDrop(1);
  else {
    while (k <= nLo) {
      kd = NTY + LOK[k]; i = 0;
      if (PKM[kd] < 0.13 && LOB[k] >= 0 && LOK[k] != LK_BIG) {
        dx = LOX[k]; dz = LOZ[k]; d = LOY[k];
        if (LOB[k] > 0) { i = I_PR0 + LOB[k]; dx = IX[i]; dz = IZ[i]; d = IY[i]; }
        if (Math.abs(d - plY) < 1.8) {
          dx -= plX; dz -= plZ; d = dx * dx + dz * dz;
          if (d < bd) { bd = d; best = k; }
        }
      }
      k++;
    }
    if (best > 0) {
      if (LOB[best] == 0) free(best);
      if (LOB[best] > 0) { hdI = I_PR0 + LOB[best]; BON[hdI] = 3; say('R: 던지기', 1.6); }
    } else say('집을 것이 없습니다', 1);
  }
}
function hdDrop(ahard) {
  let i = hdI, v = 0, k = 0;
  if (i > 0) {
    BON[i] = 1; BSL[i] = 0; PAG[i - I_PR0] = 0; k = BKI[i];
    v = ahard * 15 / (0.8 + PKM[k] * 7);
    VVX[i] = plVX + fX * v; VVY[i] = (fY + 0.22) * v; VVZ[i] = plVZ + fZ * v;
    WX[i] = 0 - rX * -3 * ahard; WY[i] = 0; WZ[i] = 0 - rZ * -3 * ahard;
    hdI = 0;
  }
}

// once a step: what is loose, the fuses, the water, all that turns
function thingsStep(adt) {
  let dt = adt * 1, s = 1, i = 0, k = 0, n = 0, dx = 0, dy = 0, dz = 0, v = 0, a = 0, c = 0, sn = 0;
  while (s <= NPR) {
    if (PLO[s] > 0) {
      i = I_PR0 + s; PAG[s] += dt;
      if (PFU[s] > 0) {
        PFU[s] -= dt;
        if (PFU[s] <= 0) { dx = IX[i]; dy = IY[i]; dz = IZ[i]; slotOff(s, 1); blast(dx, dy + 0.4, dz, i); }
      } else if (BON[i] == 1) {
        // what flies knocks people down
        v = VVX[i] * VVX[i] + VVZ[i] * VVZ[i];
        if (v > 25 && PKM[BKI[i]] > 0.004) {
          k = 1;
          while (k < NPED) {
            n = NCAR + k;
            if (Math.abs(IX[n] - IX[i]) < 0.7 && Math.abs(IZ[n] - IZ[i]) < 0.7 && Math.abs(IY[n] + 0.9 - BY[i]) < 1.4) pedDown(k, VVX[i] * 0.6, 1.5, VVZ[i] * 0.6);
            k++;
          }
        }
        if (IY[i] < -30) slotOff(s, 0);
      }
    }
    s++;
  }
  // what has been blown up stands there again once nobody can see it
  loN = mod(loN, nLo) + 1;
  if (LOB[loN] < 0) { dx = LOX[loN] - tgX; dz = LOZ[loN] - tgZ; if (dx * dx + dz * dz > 40000) { LOB[loN] = 0; loShift(loN, 300); } }
  if (hdI > 0) {
    // carried before the chest
    i = hdI; k = BKI[i]; v = 0.42 + PKX[k];
    IX[i] = plX + cosd(plYaw) * v; IZ[i] = plZ + sind(plYaw) * v; IY[i] = plY + 1.12 - PKC[k]; VYAW[i] = plYaw; bodyUp(i); BKI[i] = k;
    BX[i] = IX[i]; BY[i] = IY[i]; BZ[i] = IZ[i]; PAG[i - I_PR0] = 0;
    if (plCar > 0 || plSw == 1) hdDrop(0);
  }
  if (spT > 0) {
    spT -= dt;
    xtSet(15, MESH_SPRAY, spX, spY, spZ, gT * 400, ST_WHITE); ISC[I_XT0 + 15] = 0.9 + 0.12 * sind(gT * 900); IIS[I_XT0 + 15] = 1 / ISC[I_XT0 + 15];
    // it lifts what stands over it
    i = 1;
    while (i <= nB) { k = BL[i]; if (Math.abs(IX[k] - spX) < 1.6 && Math.abs(IZ[k] - spZ) < 1.6 && IY[k] < spY + 3) { wake(k); VVY[k] += 7 * dt / (0.3 + PKM[BKI[k]]); } i++; }
    if (spT <= 0) xtOff(15);
  }
  // the turbines' blades, the aeroplanes' propellers
  tbA = mod(tbA + dt * 75, 360);
  k = 1;
  while (k <= 6) {
    i = I_XT0 + 15 + k;
    if (k < 3) {
      c = C_PL0 + k; a = 0;
      if (c == plCar && VHP[c] > 0) a = gT * 1700;
      IMS[i] = 0;
      if (IMS[c] > 0) IMS[i] = MESH_PROP;
      IX[i] = IX[c] + IFX[c] * 2.52 + IUX[c] * 1.32; IY[i] = IY[c] + IFY[c] * 2.52 + IUY[c] * 1.32; IZ[i] = IZ[c] + IFZ[c] * 2.52 + IUZ[c] * 1.32;
    } else {
      s = k - 2; c = WB; a = tbA + s * 41;
      IFX[WB] = 1; IFZ[WB] = 0; IRX[WB] = 0; IRZ[WB] = 1;
      IMS[i] = MESH_BLADES; IX[i] = TBX[s]; IY[i] = TBY[s]; IZ[i] = TBZ[s];
    }
    IST[i] = ST_WHITE; ISC[i] = 1; IIS[i] = 1; IDM[i] = 1; ITL[i] = 1;
    sn = sind(a); a = cosd(a);
    IFX[i] = IFX[c]; IFY[i] = IFY[c]; IFZ[i] = IFZ[c];
    IUX[i] = IUX[c] * a + IRX[c] * sn; IUY[i] = IUY[c] * a + IRY[c] * sn; IUZ[i] = IUZ[c] * a + IRZ[c] * sn;
    IRX[i] = IRX[c] * a - IUX[c] * sn; IRY[i] = IRY[c] * a - IUY[c] * sn; IRZ[i] = IRZ[c] * a - IUZ[c] * sn;
    k++;
  }
}

// ---- vehicles one can call: B goes through them, Enter has the one shown brought ----
let CLT = [T_JEEP, T_SPORT, T_RACER, T_BIKE, T_HELI, T_PLANE, T_BOAT, T_LORRY, T_BUS, T_CYCLE], CLP = [40, 60, 80, 30, 150, 150, 60, 40, 40, 5];
let clI = 0, clT = 0, clN = 0;
function callNext() {
  clI = mod(clI, CLT.length) + 1; clT = 5;
  say2(str('부르기: ', TYNM[CLT[clI]], '  ₩', CLP[clI]), 'B: 다음 탈것  ·  Enter: 여기로 부르기', 5);
}
function callVeh() {
  let ty = CLT[clI], c = C_CL0 + 1 + mod(clN, 2), a = yaw, n = 0, x = 0, z = 0, y = 0, ok = 0, r = 6, y1 = 0;
  if (plCar > 0) say('탈것에서 내린 뒤에 부르세요', 1.6);
  else if (money < CLP[clI] && god == 0) say('돈이 모자랍니다', 1.6);
  else {
    if (ty == T_HELI || ty == T_PLANE || ty == T_BUS) r = 9;
    // a level place near by with nothing on it (a boat: water)
    while (n < 60 && ok == 0) {
      a = yaw + mod(n, 12) * 30; y = r + Math.floor(n / 12) * 5;
      if (ty == T_BOAT) y = 6 + Math.floor(n / 12) * 13;
      x = plX + cosd(a) * y; z = plZ + sind(a) * y;
      floorAt(x, z, plY + 1); y = flY; ok = 1;
      if (ty == T_BOAT) { ok = 0; if (flW == 1) { y1 = gndY(x, z); if (gnW == 1) ok = 1; } y = -0.4; }
      else {
        if (flW == 1 || Math.abs(y - plY) > 3 || y < 0 || flC < y + 5) ok = 0;
        hitWorld(x, z, TYL[ty] + 0.6, y + 2.6, y + 0.5);
        if (hwHit == 1) ok = 0;
        floorAt(x + 2, z + 1, y); y1 = flY; floorAt(x - 2, z - 1, y);
        if (Math.abs(y1 - flY) > 1.4) ok = 0;
      }
      n++;
    }
    if (ok == 0) { if (ty == T_BOAT) say('물가에서 부르세요', 1.8); else say('여기에는 세울 자리가 없습니다', 1.8); }
    else {
      clN++; if (god == 0) money -= CLP[clI];
      carPlace(c, x, z, yaw + 90, ty, CK_FREE, ST_PAINT + mod(clN * 3, N_PAINT));
      VY[c] = y + 0.3; IY[c] = VY[c]; VAW[c] = 1;
      nearCars(tgX, tgZ);
      say(str(TYNM[ty], '이(가) 왔습니다  ·  F: 타기'), 2);
    }
  }
}

// ---- leaps with a car: how far and how long, turns over; a bonus when it comes down on its wheels ----
let ljT = 0, ljX = 0, ljZ = 0, ljR = 0, ljY = 0, ljBest = 0, stLeap = 0;
function leapStep(adt) {
  let dt = adt * 1, c = plCar, d = 0, n = 0, ty = 0, dx = 0, dz = 0;
  if (c > 0) ty = VTY[c];
  if (c > 0 && ty != T_HELI && ty != T_PLANE && ty != T_BOAT) {
    if (VWN[c] == 0 && IUY[c] < 2) {
      if (ljT == 0) { ljX = IX[c]; ljZ = IZ[c]; ljR = 0; ljY = IY[c]; }
      ljT += dt;
      ljR += (Math.abs(WX[c]) + Math.abs(WZ[c])) * dt;
    } else if (ljT > 0) {
      dx = IX[c] - ljX; dz = IZ[c] - ljZ; d = Math.sqrt(dx * dx + dz * dz);
      if (ljT > 0.9 && d > 9 && IUY[c] > 0.7 && VWN[c] > 1) {
        n = Math.floor(ljR / 5.4);
        stLeap++; if (d > ljBest) ljBest = d;
        d = Math.floor(d); dx = d * 2 + n * 60;
        wcPts += d + n * 30;
        money += dx; stEarn += dx;
        if (n > 0) say2(str('묘기! ', d, 'm 점프 · ', n, '바퀴'), str('+₩', dx), 2.6); else say2(str('점프 ', d, 'm'), str('+₩', dx), 2);
      }
      if (VWN[c] > 1 || BSL[c] > 0.2) ljT = 0;
    }
  } else ljT = 0;
}
