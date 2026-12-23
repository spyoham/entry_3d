// ============================================================
// What is at the place a ray met, and how much light comes back along the ray.
//
//   surf(o, d, t, fp)        the place: where, which way it faces, its colour, its own glow, how
//                            much it mirrors head-on and in what tint -> SF
//   radiance(o, d, mode, rb, sn)   the light along a ray -> OUT (red, green, blue; 1 is about
//                            the brightness of a white wall in the sun's shade)
//
// A ray is followed from mirror to mirror (maxD bounces at most, and until what is left of it
// would no longer show). At each place the part that is not mirrored is lit:
//   mode 0   by the sun (one ray towards it: is anything in the way?) and by an even glow of the
//            sky and the ground. Nothing random: the same ray always gives the same colour.
//   mode 1   by the sun from a random point of its disc (soft shadow edges) and by one random ray
//            into the world, which brings back the sky's light, the light other things throw
//            back and the glow of windows and signs. Many such samples of a pixel are averaged.
// ============================================================
let SF = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
// OUT: red, green, blue; then for the pixel's own place: is it in the sun (as MSV), has it a mirror's
// picture (as MRW), and that picture's light
let OUT = [0, 0, 0, 0, 0, 0, 0, 0];

function M_HSUN(A) {
  if (A > 0 && k > -2) {
    if (MVI[A] == hitId) {
      k2 = MSV[A];
      if (k2 == 2) k = -2;
      else if (k == -1) k = k2;
      else if (k != k2) k = -2;
    }
  }
}
function M_HMIR(A, W) {
  if (A > 0 && W > 0) {
    if (MVI[A] == hitId && MRW[A] == 1) {
      // (u1, u2: the darkest and the brightest of these pictures)
      k2 = MRR[A] + MRG[A] + MRB[A];
      if (k == 0) { u1 = k2; u2 = k2; }
      else { if (k2 < u1) u1 = k2; if (k2 > u2) u2 = k2; }
      l2r += MRR[A] * W; l2g += MRG[A] * W; l2b += MRB[A] * W; k += W;
    }
  }
}
let maxD = 4, tMin = 0.02, gDepth = 2;
// what the ray last asked about met first: a primitive (> 0), an instance (< 0), the ground (0) or the sky
let hitId = 0;
const SKY_ID = -1000000;
// the light of the hour (see setTime in main.js)
let sunX = 0, sunY = 1, sunZ = 0, sunR = 3, sunG = 3, sunB = 3;
let sUX = 1, sUY = 0, sUZ = 0, sVX = 0, sVY = 0, sVZ = 1;
let skZR = 0, skZG = 0, skZB = 0, skHR = 0, skHG = 0, skHB = 0;
let aSR = 0, aSG = 0, aSB = 0, aGR = 0, aGG = 0, aGB = 0;
let fogD = 3000, expo = 1, litP = 0, litI = 0, neonI = 1, lampI = 0, shopI = 0;
let clR = 1, clG = 1, clB = 1, cloudT = 0.5, starI = 0, lampSh = 0;
let wt = 0, pixA = 0.003;
// the game's switches: skyQ 1 draws the clouds with two layers of detail instead of four; cheapR 1 does
// not ask for the sun's shadow where a faint mirror shows a place; rFar: no mirror is followed for a
// place farther from the eye than this (it shows the sky's colour)
let skyQ = 0, cheapR = 0, rFar = 100000;
// the weather: how wet the ground is (0 dry, up to a half puddles, 1 wet all over), how hard it rains (0 to 1)
let wet = 0.22, rain = 0;
// the light of a room on what is in it, and of the lamps in its ceiling (so that a room is as
// bright on the screen at any hour)
let roomI = 1, roomL = 4;
// the traffic lights' clock; the police bars (1: flashing); the cars' lamps (0 to 1); the player's head lamps
let sgT = 0, barOn = 0, lightsI = 0, hlOn = 0, hlX = 0, hlY = 0, hlZ = 0, hlDX = 1, hlDZ = 0;
// Light handed on from pixel to pixel (the game's pictures: render.js). hA .. hD: pixels near the
// one in the making whose light is known (0: none). Where they show the same thing, the ray takes
// from them whether the sun reaches the place, and what its mirror shows, instead of asking with
// rays of its own. MSV: 0 in the sun's shadow, 1 in the sun, 2 not known; MRW: 1 when the pixel
// has a mirror's picture, MRR MRG MRB: the light that came back along the mirrored ray.
let hA = 0, hB = 0, hC = 0, hD = 0, hP = 0, hQ = 0, hR = 0, hS = 0, hTol = 0.1;
// of the place the last picture's ray met first: how far it is, and for how many pictures it may be kept as it was seen
let hitT = 0, lifeT = 0;
let MSV = [], MRW = [], MRR = [], MRG = [], MRB = [];
// thinSh 0: posts and trunks throw no shadow (shadows thinner than the pixels are apart only flicker)
let thinSh = 1;
// what a mesh's triangle is made of, by its class (see mesh.mjs): colour, how much it mirrors
let KAR = [0.02, 0.025, 0.5, 0.78, 0.12, 0.05, 0, 0.8, 0.35, 0.3, 0.05, 0.9, 0.08, 0.82, 0.03, 0.45, 0.08, 0.26];
let KAG = [0.02, 0.025, 0.5, 0.56, 0.14, 0.04, 0, 0.8, 0.02, 0.03, 0.08, 0.75, 0.08, 0.82, 0.03, 0.45, 0.22, 0.17];
let KAB = [0.025, 0.025, 0.5, 0.44, 0.22, 0.035, 0, 0.75, 0.02, 0.03, 0.3, 0.1, 0.085, 0.8, 0.035, 0.47, 0.06, 0.09];
let KF0 = [0.35, 0, 0, 0, 0, 0, 0, 0.1, 0.1, 0.1, 0.1, 0.05, 0, 0.05, 0.07, 0.2, 0, 0];
// how bright an instance's paint is (a wrecked car is dark)
let IDM = [];

// What a traffic light shows: 0 green, 1 amber, 2 red. ax: 0 for the cars that drive along x, 1 along z;
// ph: the crossing's place in the round (0 to 3)
function M_SIG(o, ax, ph) {
  sq = mod(sgT + ph * 6 + ax * 12, 24);
  o = 2;
  if (sq < 9) o = 0;
  else if (sq < 11.5) o = 1;
}
let CSN = [], SNN = [];
const SUNR = 0.02;

// a number from 0 to 1 that looks random, for two whole numbers and a seed
// (v0.3: a function and not pasted text. It stands in 35 places, the noise below in 46: pasted, the two
// were 6,500 of the work's blocks, and the site takes a work of a limited size only - build.mjs JSON_MAX.
// The accelerator makes a plain JavaScript function of each; the speed is as it was, see the README.)
// (Every step stays below 2^24: so far the graphics card's 32-bit numbers are exact, and it finds the same.
// a and b have to be below some 20,000: larger ones with mod(.., 4096))
function hash(a, b, s) {
  let n = a * 127 + b * 311 + s * 17;
  n = n + 1013;
  return mod(mod(n, 4093) * mod(n, 3571), 4079) / 4079;
}
function M_HASH(h, a, b, s) { h = hash(a, b, s); }

// smooth random numbers (0 to 1) over a plane: the tile of random numbers, blended
function noise(ax, ay) {
  let x = ax * 1, y = ay * 1, i = 0, j = 0, u = 0, v = 0, e = 0, f = 0, a = 0, b = 0, c = 0, d = 0;
  i = Math.floor(x); j = Math.floor(y);
  u = x - i; v = y - j;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  e = mod(i, 256); f = mod(i + 1, 256);
  i = mod(j, 256) * 256 + 1; j = mod(j + 1, 256) * 256 + 1;
  a = RBT[i + e]; b = RBT[i + f]; c = RBT[j + e]; d = RBT[j + f];
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function M_NOISE(o, x, y) { o = noise(x, y); }

// the sky in a direction; FULL: 1 with the sun's disc, the clouds and the stars (0: for the light
// the sky throws on things, where such detail does not show)
// (v0.3: a function and not pasted text - it stood in three places of radiance, a thousand blocks each. Its
// three results are left in skOR skOG skOB.)
let skOR = 0, skOG = 0, skOB = 0;
function sky(adx, ady, adz, afull) {
  let dx = adx * 1, dy = ady * 1, dz = adz * 1, full = afull * 1, r = 0, g = 0, b = 0;
  k = 1 - dy;
  if (k > 1) k = 1;
  k = k * k; k = k * k;
  r = skZR + (skHR - skZR) * k; g = skZG + (skHG - skZG) * k; b = skZB + (skHB - skZB) * k;
  sd = dx * sunX + dy * sunY + dz * sunZ;
  if (sd > 0) {
    k = sd * sd; k = k * k; k = k * k;
    k2 = k * k; k2 = k2 * k2; k2 = k2 * k2;
    k = 0.05 * k + 0.2 * k2;
    if (full == 1) { if (sd > 0.99975) k += 30; }
    r += sunR * k; g += sunG * k; b += sunB * k;
  }
  if (full == 1) {
    if (dy > 0.015) {
      cd = 0;
      // clouds: a flat layer high up, thinning out towards the horizon
      cs = 1.3 / (dy + 0.1);
      cu = dx * cs + wt * 0.004 + 40; cv = dz * cs + 70;
      M_NOISE(c1, cu, cv);
      M_NOISE(c2, cu * 2.13 + 9.2, cv * 2.13 + 3.7);
      if (skyQ == 1) cd = (c1 * 0.62 + c2 * 0.38 - cloudT) * 3.2;
      else {
        M_NOISE(c3, cu * 4.37 + 1.3, cv * 4.37 + 8.1);
        M_NOISE(c4, cu * 8.9 + 4.4, cv * 8.9 + 2.6);
        cd = (c1 * 0.5 + c2 * 0.26 + c3 * 0.14 + c4 * 0.1 - cloudT) * 3.2;
      }
      if (cd > 0) {
        if (cd > 1) cd = 1;
        cd = cd * cd * (3 - 2 * cd);
        k = dy * 7;
        if (k > 1) k = 1;
        cd = cd * k;
        // (thick cloud is darker underneath; towards the sun it glows)
        k = 1 - 0.35 * cd;
        if (sd > 0) k += 0.5 * sd * sd * sd * sd;
        r += (clR * k - r) * cd; g += (clG * k - g) * cd; b += (clB * k - b) * cd;
      }
      if (starI > 0) {
        k = 300 / (1 + dy);
        fu = dx * k + 500; fv = dz * k + 500;
        su = Math.floor(fu); sv = Math.floor(fv);
        fu = fu - su - 0.5; fv = fv - sv - 0.5;
        if (fu * fu + fv * fv < 0.014) {
          M_HASH(sh, su, sv, 7);
          if (sh > 0.99) { k = starI * (sh - 0.99) * 100 * (1 - cd); r += k; g += k; b += k * 1.15; }
        }
      }
    }
  }
  skOR = r; skOG = g; skOB = b;
}
function M_SKY(dx, dy, dz, r, g, b, FULL) { sky(dx, dy, dz, FULL); r = skOR; g = skOG; b = skOB; }

// The nearest street lamp's light on the place (px py pz, facing nx ny nz). The lamps stand in the
// same eight places of every block. SHADOW: 1 looks whether something is in the way.
function M_LAMP() {
  if (px > 0 && px < TOE && pz > 0 && pz < 960 && (pz < BCHW + 8 || px < BCHX0 || px > BCHX1)) {
    bu = mod(px, PITCH); bv = mod(pz, PITCH);
    // (how far in from the streets on the block's four sides its lamps stand)
    k = Math.floor(px / PITCH); k2 = Math.floor(pz / PITCH);
    pu0 = LPX[k + 1]; pu1 = PITCH - LPX[k + 2]; pv0 = LPZ[k2 + 1]; pv1 = PITCH - LPZ[k2 + 2];
    pu = 48;
    if (bu < 28.8) pu = pu0;
    else if (bu > 67.2) pu = pu1;
    pv = 48;
    if (bv < 28.8) pv = pv0;
    else if (bv > 67.2) pv = pv1;
    if (pu == 48 && pv == 48) {
      // (no lamp in the middle of a block: the nearest on its edge)
      if (Math.abs(bu - 48) > Math.abs(bv - 48)) { pu = pu0; if (bu > 48) pu = pu1; }
      else { pv = pv0; if (bv > 48) pv = pv1; }
    }
    vx = pu - bu; vy = 7.5 - py; vz = pv - bv;
    d2 = vx * vx + vy * vy + vz * vz;
    if (d2 < 1600 && d2 > 0.3) {
      k = 1 / Math.sqrt(d2);
      vx = vx * k; vy = vy * k; vz = vz * k;
      ndl = nx * vx + ny * vy + nz * vz;
      if (ndl > 0) {
        k2 = 1 - d2 / 1600;
        k2 = lampI * 4 * ndl * k2 * k2 / (d2 + 2);
        if (k2 > 0.004) {
          if (lampSh == 1) { ph = 2; li = k2; tG = 1 / k - 0.6; }
          else { lr += k2; lg += k2 * 0.8; lb += k2 * 0.5; }
        }
      }
    }
  }
}

// The head lamps of the car the player drives: a level beam from (hlX hlY hlZ) along (hlDX, hlDZ).
function M_HEAD() {
  vx = px - hlX; vy = py - hlY; vz = pz - hlZ;
  k = vx * hlDX + vz * hlDZ;
  if (k > 0.4 && k < 80) {
    d2 = vx * vx + vy * vy + vz * vz;
    k2 = k * k / d2;
    if (k2 > 0.8) {
      k2 = (k2 - 0.8) * 5;
      ndl = 0 - (nx * vx + ny * vy + nz * vz) / Math.sqrt(d2);
      if (ndl > 0) {
        k2 = 1500 * k2 * k2 * ndl / (d2 + 6);
        if (k2 > 3) k2 = 3;
        if (depth == 0 && lifeT > 6 && k2 > 0.05) lifeT = 6;
        lr += k2; lg += k2 * 0.95; lb += k2 * 0.8;
      }
    }
  }
}

// water: small waves tilt it; out at sea they are larger
function M_WATER(amp) {
  k = amp / (1 + fp * 0.5);
  w1 = sind(px * 43 + pz * 19 + wt * 70); w2 = sind(pz * 61 - px * 27 + wt * 95); w3 = sind(px * 113 + pz * 149 + wt * 160);
  nx = k * (w1 * 0.6 - w2 * 0.35 + w3 * 0.4);
  nz = k * (w1 * 0.3 + w2 * 0.7 + w3 * 0.45);
  inv = 1 / Math.sqrt(nx * nx + 1 + nz * nz);
  nx = nx * inv; ny = inv; nz = nz * inv;
  ar = 0.012; ag = 0.03; ab = 0.035; f0 = 0.025; gl = 0;
}

// The two noises of a ground, n1 and n2: at what scale and from where each kind of ground has them (NQ, seven numbers
// a kind gk: n1 at px * 1st + 2nd, pz * 3rd + 4th; n2, if there is a 5th, at px * 5th + 6th, pz * 5th + 7th).
// (v0.6: one place for all grounds. The program for the graphics card has every call written out, and there were 38.)
let NQ = [0.5, 0, 1.7, 0, 0, 0, 0, 0.37, 0, 0.37, 3, 0, 0, 0, 0.19, 11, 0.19, 5, 1.7, 3, 8, 0.021, 5, 0.021, 1, 0.31, 8, 4,
  0.45, 4, 0.45, 6, 0, 0, 0, 0.3, 5, 0.3, 1, 2.3, 8, 4, 0.19, 11, 0.19, 5, 1.7, 3, 8, 3.1, 0, 3.1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  1.1, 2, 1.1, 7, 0, 0, 0, 0.33, 3, 0.33, 9, 2.2, 40, 11, 0.9, 0, 6, 0, 0, 0, 0, 0.23, 7, 0.23, 2, 2.9, 1, 5, 0.5, 3, 0.5, 9, 3.1, 4, 1];
function M_GNOISE() {
  k = gk;
  if (k == 7) { if (rk == 2) k = 14; }
  else if (k == 8) { if (ax >= hx + 0.32 && az >= hz + 0.32) { k = 2; gQ = 11; } }
  m = k * 7 - 6;
  // (what the wind moves on the water; a slab's own seed)
  k2 = 0;
  if (k == 1) k2 = wt * 0.4; else if (k == 2) k2 = gQ;
  M_NOISE(n1, px * NQ[m] + NQ[m + 1] + k2, pz * NQ[m + 2] + NQ[m + 3]);
  k = NQ[m + 4];
  if (k > 0) { M_NOISE(n2, px * k + NQ[m + 5], pz * k + NQ[m + 6]); }
}

// The beach at (px, pz): planks by the road; then sand - dry, then wet and shining where the sea
// has just been; then the water, clear over the sand where it is shallow, with lines of foam.
function M_BEACH() {
  if (pz < BCHW) gk = 12;
  else {
    M_SHORE(zs, px);
    // (the water's edge comes and goes)
    d2 = pz - zs - 1.3 * sind(wt * 50 + px * 2.2) - 0.6 * sind(wt * 83 + px * 5.1);
    gk = 13;
    if (d2 >= 0) {
      // water: the sand shows through where it is shallow; foam at the edge and where a wave breaks
      k3 = d2 / 16;
      if (k3 > 1) k3 = 1;
      gk = 1; wa = 0.012 + 0.058 * k3; sea = 2;
    }
  }
}
function M_PLANKS() {
  // planks across the walk, each a little different, a dark joint between two
  sv = px * 5; iv = Math.floor(sv);
  M_HASH(hh, iv, Math.floor(pz * 0.31), 7);
  k = (0.74 + 0.3 * hh + 0.12 * n1) * (1 - 0.25 * wet);
  M_NEAR(w1, 0.05);
  if (w1 > 0) { if (sv - iv < 0.07) k -= 0.3 * w1; }
  ar = 0.4 * k; ag = 0.29 * k; ab = 0.19 * k; f0 = 0; gl = 0.08 + 0.3 * wet;
}
function M_SAND() {
  // sand: its grains, the ripples the wind has left; darker and smooth where it is wet
  k = 0.86 + 0.16 * n1 + 0.1 * n2;
  k += grain(px, pz, fq / 0.06, 31, 9, 0.16);
  M_NEAR(w2, 0.25);
  if (w2 > 0) k += 0.035 * w2 * sind(pz * 420 + 60 * n1);
  ar = 0.63 * k; ag = 0.53 * k; ab = 0.35 * k; f0 = 0; gl = 0.04;
  if (d2 > -8) {
    k2 = 1 + d2 / 8;
    k = 1 - 0.52 * k2;
    ar = ar * k; ag = ag * k; ab = ab * (k + 0.04 * k2);
    f0 = 0.035 * k2 * k2; gl = 0.04 + 0.5 * k2;
    if (d2 > -0.45) { mw = (1 + d2 / 0.45) * 0.8; mr = 0.85; mg = 0.88; mb = 0.86; }
  }
  // (rain wets all of it)
  if (wet > 0.3) mu = 1 - 0.3 * wet;
}
function M_FOAM() { if (k > 0) { mw = k; mr = 0.86; mg = 0.9; mb = 0.9; f0 = f0 * (1 - k); } }
// (what comes after the water itself)
function M_SURGE() {
      k2 = (1 - k3) * (1 - k3);
      ar = 0.012 + 0.33 * k2; ag = 0.03 + 0.43 * k2; ab = 0.035 + 0.36 * k2;
      k = 0;
      if (d2 < 0.5) k = 1 - d2 / 0.5;
      pk = Math.abs(d2 - 5.5 - 1.8 * sind(wt * 36 + px * 1.3)) / (0.25 + 0.5 * n1);
      if (pk < 1 && d2 < 12) { if (1 - pk > k) k = 1 - pk; }
      M_FOAM();
}

// 1 where a pixel covers much less than `size` metres of the ground, 0 where it covers more: what
// is finer than a pixel is left out of the picture (it would only flicker in it)
// the grain of a ground: cells of 1 / an metres, each a little lighter or darker; none where it is finer
// than a pixel (aq: a pixel's width over there as a share of the width at which it is gone)
function grain(ax, az, aq, an, as, aa) {
  let w = 1 - aq, n = an * 1;
  if (w > 0) w = (hash(mod(Math.floor(ax * n), 4096), mod(Math.floor(az * n), 4096), as) - 0.5) * aa * w; else w = 0;
  return w;
}
// (below 0 where it would cover more still)
function M_NEAR(o, size) {
  o = 1 - fq / size;
}

// Paving slabs, S of them a metre, each a little lighter or darker than the next, dirt in the joints.
function M_SLABS(S, R, G, B, SEED) {
  su = px * S; sv = pz * S;
  iu = Math.floor(su); iv = Math.floor(sv);
  k = (0.84 + 0.22 * n1) * (1 - 0.22 * wet);
  M_NEAR(w1, 0.6 / S);
  if (w1 > 0) {
    M_HASH(hh, iu, iv, SEED);
    k += (hh - 0.5) * 0.13 * w1;
    M_NEAR(w2, 0.045);
    if (w2 > 0) { if (su - iu < 0.024 * S || sv - iv < 0.024 * S) k -= 0.2 * w2; }
  }
  ar = R * k; ag = G * k; ab = B * k; f0 = 0; gl = 0.06 + 0.3 * wet;
}

// The pavement: a granite kerb along the road, slabs, a band of red-brown blocks behind the kerb,
// and yellow studded slabs where a crossing begins.
function M_WALKWAY() {
  if (ax < hx + 0.32 || az < hz + 0.32) {
    k = 0.9 + 0.2 * n1;
    M_NEAR(w1, 0.08);
    if (w1 > 0) { if (mod(px + pz, 1) < 0.03) k -= 0.3 * w1; }
    ar = 0.55 * k; ag = 0.545 * k; ab = 0.53 * k; f0 = 0; gl = 0.1;
  } else {
    tact = 0;
    if (ax < hx + 1.1) { if (az > hz + 1.4 && az < hz + 4.2) tact = 1; }
    else if (az < hz + 1.1) { if (ax > hx + 1.4 && ax < hx + 4.2) tact = 1; }
    if (tact == 1) {
      k = 1 - 0.2 * wet;
      M_NEAR(w1, 0.03);
      if (w1 > 0) {
        fu = mod(px * 20, 1) - 0.5; fv = mod(pz * 20, 1) - 0.5;
        if (fu * fu + fv * fv < 0.09) k += 0.22 * w1; else k -= 0.1 * w1;
      }
      ar = 0.72 * k; ag = 0.55 * k; ab = 0.07 * k; f0 = 0; gl = 0.05;
    } else {
      gk = 2; gS = 2; gR = 0.44; gG = 0.43; gB = 0.405; gQ = 11;
      if (ax < hx + 1.1 || az < hz + 1.1) { gR = 0.475; gG = 0.335; gB = 0.275; }
    }
  }
}

// asphalt's shade -> k (n1, n2: its noises)
function M_ASPH() {
  k = 0.8 + 0.3 * n1 + 0.12 * n2;
  M_NEAR(w1, 0.07);
  if (w1 > 0) { M_HASH(hh, mod(Math.floor(px * 27), 4096), mod(Math.floor(pz * 27), 4096), 5); k += (hh - 0.5) * 0.28 * w1; }
}

// The sea: clear over the sand near a shore, foam where it meets the land, dark farther out.
function M_SEA() {
  k3 = 1; d2 = 9;
  if (px > 0 && px < WORLD && pz > 0 && pz < WORLD) { d2 = 0 - landY(px, pz); k3 = d2 / 3; if (k3 > 1) k3 = 1; }
  gk = 1; wa = 0.02 + 0.05 * k3; sea = 1;
}
function M_SHOAL() {
  if (k3 < 1) {
    k2 = (1 - k3) * (1 - k3);
    ar = 0.012 + 0.3 * k2; ag = 0.03 + 0.4 * k2; ab = 0.035 + 0.34 * k2;
    k = 1 - (d2 - 0.06 * sind(wt * 60 + px * 9 + pz * 7)) / (0.12 + 0.5 * n1 * n1);
    M_FOAM();
  }
}

// What is painted on a road outside the town: acr metres from its middle, alg along it, hw half its
// width, rk its kind (RSK), rl the length of the segment.
// (darker by D, paint and all)
function M_WETC(D) { mu = mu * (1 - D); mr = mr * (1 - D); mg = mg * (1 - D); mb = mb * (1 - D); }
function M_LINEC() { mw = pk; mr = 0.66; mg = 0.66; mb = 0.63; if (mk == 2) { mr = 0.62; mg = 0.45; mb = 0.03; } }
function M_LANE() {
  mk = 0; f0 = 0;
  if (rk == 2) {
    // a track of beaten earth: two ruts, stones between
    k = 0.75 + 0.3 * n1 + 0.2 * n2;
    if (Math.abs(acr - 0.85) < 0.3) k = k * 0.82;
    k += grain(px, pz, fq / 0.06, 35, 5, 0.3);
    k = k * (1 - 0.3 * wet);
    ar = 0.4 * k; ag = 0.31 * k; ab = 0.2 * k;
  } else if (rk == 5) { gk = 2; gS = 0.2; gR = 0.42; gG = 0.42; gB = 0.41; gQ = 37; }
  else {
    gl = 0.2;
    if (rk == 7) {
      // (a car park: its bays)
      u = mod(lx - 14, 16);
      if (lz > 32 && (u < 5 || u > 11)) { if (mod(lz, 2.7) < 0.11) mk = 1; }
    } else if (rk == 1) {
      if (acr < 0.24) { if (acr > 0.1) mk = 2; }
      else if (Math.abs(acr - hw + 0.4) < 0.075) mk = 1;
      else if (Math.abs(Math.abs(acr - hw * 0.5) - 0.8) < 0.3) { k -= 0.07; gl = 0.32; }
    } else if (rk == 3) {
      k = k * 0.8;
      far = alg;
      if (rl - alg < far) far = rl - alg;
      if (acr < 0.45 && far > 60) { if (mod(alg, 50) < 30) mk = 1; }
      else if (Math.abs(acr - hw + 1) < 0.45) mk = 1;
      else if (far > 6 && far < 36) { if (mod(acr, 3.6) > 1.6 && acr < hw - 3) mk = 1; }
      else if (far > 150 && far < 195) { if (acr > 6 && acr < 11) mk = 1; }
      // (black where the tyres come down)
      if (mk == 0 && far > 90 && far < 260 && acr < 8) k = k * (0.6 + 0.4 * n2);
    } else if (rk == 4) {
      if (acr < 0.12) mk = 2;
      else if (Math.abs(acr - hw + 0.6) < 0.1) mk = 2;
    } else {
      // the race track: kerbs in red and white, a line inside them, the line to start from
      k = k * 0.92;
      if (acr > hw - 0.9) {
        mk = 3; k = 0.85 + 0.2 * n1;
        if (mod(Math.floor(alg / 1.3), 2) == 0) { ar = 0.62 * k; ag = 0.06 * k; ab = 0.05 * k; } else { ar = 0.72 * k; ag = 0.72 * k; ab = 0.7 * k; }
      } else if (acr > hw - 1.1) mk = 1;
      else if (alg < 1.8) { mk = 3; k = 0.05; if (mod(Math.floor(acr / 0.6) + Math.floor(alg / 0.6), 2) == 0) k = 0.75; ar = k; ag = k; ab = k; }
      else if (Math.abs(acr - 1.6) < 1) k -= 0.08;
    }
    if (mk != 3) { ar = 0.118 * k; ag = 0.118 * k; ab = 0.126 * k; }
    if (mk > 0 && mk < 3) {
      pk = 1 - fq * 1.2;
      if (rk == 3) pk = 1 - fq * 0.3;
      if (pk < 0) pk = 0;
      pk = pk * (0.72 + 0.28 * n2);
      M_LINEC();
    }
    if (wet > 0.4) { k2 = (wet - 0.4) * 1.6; M_WETC(0.35 * k2); f0 = 0.02 * k2; gl += 0.4 * k2; }
  }
}

// The land at (px, pz): the road that runs there, or what covers it - grass, a wood's floor, fields
// in their rows, sand by the sea, rock where it is steep.
function M_LAND() {
  fq = fp / (0.1 + Math.abs(dy)); gl = 0;
  x0 = px / CS; z0 = pz / CS; i = Math.floor(x0); f = Math.floor(z0); x0 = x0 - i; z0 = z0 - f;
  cl = f * GV + i + 1; m = f * GW + i + 1;
  u = (1 - x0) * (1 - z0); v = x0 * (1 - z0); x1 = (1 - x0) * z0; z1 = x0 * z0;
  nx = 0 - (HGX[cl] * u + HGX[cl + 1] * v + HGX[cl + GV] * x1 + HGX[cl + GV + 1] * z1);
  nz = 0 - (HGZ[cl] * u + HGZ[cl + 1] * v + HGZ[cl + GV] * x1 + HGZ[cl + GV + 1] * z1);
  inv = 1 / Math.sqrt(1 + nx * nx + nz * nz);
  nx = nx * inv; ny = inv; nz = nz * inv;
  rk = 0; acr = 1000; far = 1000;
  i = RGS[m]; f = i + RGN[m];
  while (i < f) {
    side = RGI[i];
    y0 = RTX[side] - RSX[side]; y1 = RTZ[side] - RSZ[side]; wd = px - RSX[side]; ht = pz - RSZ[side];
    d2 = y0 * y0 + y1 * y1; k = (wd * y0 + ht * y1) / d2;
    base = k;
    if (k < 0) k = 0;
    if (k > 1) k = 1;
    wd -= y0 * k; ht -= y1 * k;
    k2 = Math.sqrt(wd * wd + ht * ht);
    // (a runway and paving end square)
    if (base != k && RSK[side] >= 3 && RSK[side] <= 5) k2 = 1000;
    if (k2 < RSW[side] && k2 - RSW[side] < far) { far = k2 - RSW[side]; acr = k2; rk = RSK[side]; hw = RSW[side]; rl = Math.sqrt(d2); alg = RSL[side] + k * rl; }
    i++;
  }
  side = 0;
  if (rk > 0) gk = 7;
}
// what covers the land where no road runs
function M_COVER() {
    M_NOISE(n3, px * 2.3 + 2, pz * 2.3 + 6);
    // (what covers a cell ends in a ragged line, not where the cell ends)
    i = Math.floor((px + (n2 - 0.5) * 9) / CS); f = Math.floor((pz + (n3 - 0.5) * 6) / CS);
    if (i < 0) i = 0;
    if (i > GW - 1) i = GW - 1;
    if (f < 0) f = 0;
    if (f > GW - 1) f = GW - 1;
    i = GKD[f * GW + i + 1];
    k = 0.62 + 0.4 * n2 + 0.34 * n3;
    k += grain(px, pz, fq / 0.08, 29, 3, 0.5);
    // grass: green in the low land, drier up the hills and in patches
    k2 = (n1 - 0.45) * 2.2 + py * 0.008;
    if (k2 < 0) k2 = 0;
    if (k2 > 1) k2 = 1;
    ar = (0.1 + 0.115 * k2) * k; ag = (0.165 + 0.02 * k2) * k; ab = (0.052 + 0.022 * k2) * k;
    if (i == 1) {
      // a field: its own crop, in rows
      u = Math.floor(px / 56); v = Math.floor(pz / 72);
      M_HASH(hh, u, v, 77);
      wd = mod(px, 56); if (hh > 0.5) wd = mod(pz, 72);
      M_NEAR(w2, 0.6);
      k2 = 0;
      if (w2 > 0 && mod(wd, 1.1) < 0.45) k2 = 0.35 * w2;
      k = k * (1 - k2);
      if (wd > 1.2) {
        if (hh < 0.3) { ar = 0.62 * k; ag = 0.47 * k; ab = 0.16 * k; }
        else if (hh < 0.55) { ar = 0.27 * k; ag = 0.17 * k; ab = 0.1 * k; }
        else if (hh < 0.8) { ar = 0.1 * k; ag = 0.26 * k; ab = 0.05 * k; }
        else { ar = 0.5 * k; ag = 0.48 * k; ab = 0.07 * k; }
      }
    } else if (i == 2) { gk = 2; gS = 0.25; gR = 0.4; gG = 0.395; gB = 0.385; gQ = 41; n1 = n2; }
    else if (i == 4) { k2 = 0.9 + 0.12 * mod(Math.floor((px + pz) / 3), 2); ar = 0.088 * k * k2; ag = 0.158 * k * k2; ab = 0.05 * k * k2; }
    else if (i == 5) { ar = 0.14 * k; ag = 0.12 * k; ab = 0.055 * k; }
    else if (i == 6) { ar = 0.44 * k; ag = 0.4 * k; ab = 0.33 * k; }
    // sand by the sea and where the ground is sand
    k2 = (1.35 + 0.8 * (n2 - 0.5) - py) * 3;
    if (i == 1 || i == 2 || i == 4 || i == 7) k2 = 0;
    if (i == 3) k2 = 1;
    if (k2 > 0) {
      if (k2 > 1) k2 = 1;
      k = 0.82 + 0.16 * n2 + 0.14 * n3;
      if (py < 0.35 && i != 3) k = k * 0.62;
      ar += (0.63 * k - ar) * k2; ag += (0.53 * k - ag) * k2; ab += (0.35 * k - ab) * k2;
    }
    // rock where it is steep
    k2 = (0.86 - ny + (n2 - 0.5) * 0.1) * 9;
    if (k2 > 0 && i != 3) {
      if (k2 > 1) k2 = 1;
      M_NOISE(n3, px * 0.7 + pz * 0.5, py * 1.9);
      k = 0.55 + 0.75 * n3;
      mw = k2; k = k * (1 - 0.25 * wet); mr = 0.36 * k; mg = 0.335 * k; mb = 0.3 * k;
    }
    mu = 1 - 0.25 * wet;
}

// A painted line: D from its middle, H half as wide as it is, FA what a pixel covers across it: how much of
// that is line (a line finer than a pixel gets fainter, it does not break up into dots)
function M_PLINE(D, H, MK) { k3 = D; h2 = H; hh = MK; }
function M_PLDRAW() {
  if (h2 > 0) {
    k2 = (h2 - Math.abs(k3)) / fa + 0.5;
    if (k2 > 0) { if (k2 > 1) k2 = 1; if (k2 * fa > 2 * h2) k2 = 2 * h2 / fa; lc = k2; mk = hh; }
  }
}
// A street: asphalt in older and newer stretches with the grain of its stones, worn dark where the
// tyres run; what is painted on it (worn too); manhole lids; and rain water, in the hollows first.
function M_ROAD() {
  // a patch of newer asphalt here and there
  iu = Math.floor(px / 5.3); iv = Math.floor(pz / 5.3);
  M_HASH(h2, iu, iv, 21);
  if (h2 > 0.84) {
    fu = px / 5.3 - iu; fv = pz / 5.3 - iv;
    if (fu > 0.2 && fu < 0.75 && fv > 0.25 && fv < 0.62) k -= 0.13;
  }
  gl = 0.22;
  // across the street from its middle line, along it, how far from the street that crosses it
  // (far: from the kerb of that street; hw: half the width of this one)
  acr = -1; zs = 0; mk = 0; hw = 8; lc = 1;
  k3 = fp / (0.05 + Math.abs(dy)); fa = fp + Math.abs(dz) * k3; fb = fp + Math.abs(dx) * k3; k3 = 1;
  if (az >= hz) { acr = ax; alg = lz; far = az - hz; zs = 1; hw = hx; k2 = fa; fa = fb; fb = k2; }
  else if (ax >= hx) { acr = az; alg = lx; far = ax - hx; hw = hz; }
  h2 = 0;
  if (acr >= 0) {
    if (far < 4.4) { if (far > 1.2 && acr < hw - 0.55) mk = 3; }
    else if (Math.abs(far - 4.925) < 0.225 + fb * 0.5) {
      // the line to stop at, on the side of those who come towards the crossing
      same = 0;
      if ((lx > 48 && lz > 48) || (lx < 48 && lz < 48)) same = 1;
      if (same == zs && acr > 0.6 && acr < hw - 0.5) { M_PLINE(far - 4.925, 0.225, 1); fa = fb; }
    }
    else if (hw == 8) {
      // a street: two yellow lines in the middle, a line of dashes beside the parked cars, a line along the kerb
      if (acr < 0.42 + fa * 0.5) M_PLINE(acr - 0.28, 0.14, 2);
      else if (Math.abs(acr - 4) < 0.075 + fa * 0.5) { if (mod(alg, 8) < 3) M_PLINE(acr - 4, 0.075, 1); }
      else if (Math.abs(acr - 7.6) < 0.075 + fa * 0.5) M_PLINE(acr - 7.6, 0.075, 1);
      else if (acr < 4) {
        k2 = Math.abs(acr - 2.2);
        if (k2 < 0.22) k -= 0.1 * n2;
        else if (Math.abs(k2 - 0.85) < 0.33) { k -= 0.07; gl = 0.34; }
      }
    } else if (hw > 8) {
      // a boulevard: a median hatched in yellow, two lanes with dashes between them, a line, the lane to park in
      if (acr < 0.55) { if (acr > 0.42 || mod(alg + acr * 1.6, 2.4) < 0.3) mk = 2; }
      else if (Math.abs(acr - 3.85) < 0.075 + fa * 0.5) { if (mod(alg, 8) < 3) M_PLINE(acr - 3.85, 0.075, 1); }
      else if (Math.abs(acr - 7.15) < 0.075 + fa * 0.5) M_PLINE(acr - 7.15, 0.075, 1);
      else if (acr < 7.15) {
        k2 = Math.abs(acr - 2.2);
        if (acr > 3.85) k2 = Math.abs(acr - 5.5);
        if (k2 < 0.22) k -= 0.1 * n2;
        else if (Math.abs(k2 - 0.85) < 0.33) { k -= 0.07; gl = 0.34; }
      } else if (acr > 7.9) { if (mod(alg, 6.4) < 0.1) mk = 1; }
    } else {
      // a lane: dashes in the middle, and half way along the block a hump painted in yellow arrow heads
      if (Math.abs(alg - 48) < 1.7) { if (mod(acr + Math.abs(alg - 48), 1.3) < 0.62) mk = 2; }
      else if (acr < 0.07 + fa * 0.5) { if (mod(alg, 6) < 2.4) M_PLINE(acr, 0.07, 1); }
      else if (acr < 4) {
        k2 = Math.abs(acr - 2.2);
        if (k2 < 0.22) k -= 0.1 * n2;
        else if (Math.abs(k2 - 0.85) < 0.33) { k -= 0.07; gl = 0.34; }
      }
    }
  }
  M_PLDRAW();
  ar = 0.118 * k; ag = 0.118 * k; ab = 0.126 * k; f0 = 0;
  if (mk > 0) {
    if (mk == 3) {
      // a zebra crossing
      pk = (0.285 - Math.abs(mod(acr + 0.565, 1.1) - 0.55)) / fa + 0.5;
      if (pk < 0) pk = 0;
      if (pk > 1) pk = 1;
    } else pk = lc;
    // (paint wears thin, and chips)
    pk = pk * (0.7 + 0.3 * n2);
    if (w1 > 0) {
      M_NOISE(n3, px * 7.3 + 1, pz * 7.3 + 2);
      if (n3 < 0.3) pk = pk * (1 - (0.3 - n3) * 2.4 * w1);
    }
    M_LINEC();
  } else if (acr >= 0) {
    k2 = mod(alg, 32) - 16; k3 = acr - 2.2;
    k2 = k2 * k2 + k3 * k3;
    if (k2 < 0.13) {
      ar = 0.07; ag = 0.065; ab = 0.06; gl = 0.5;
      if (k2 > 0.1) { ar = 0.1; ag = 0.1; ab = 0.1; }
    }
  }
  if (wet > 0.03) {
    M_NOISE(n3, px * 0.41 + 31, pz * 0.41 + 17);
    k2 = 4;
    if (acr >= 0) k2 = acr;
    pk = (n3 + n2 * 0.06 - 0.95 + wet * 0.36 + (k2 - 4) * 0.032) * 12;
    if (pk > 0) {
      if (pk > 1) pk = 1;
      M_WETC(0.6 * pk);
      f0 = 0.03 * pk; gl = gl * (1 - pk);
    }
    if (wet > 0.5) {
      // wet all over: darker, and it mirrors what is low over it
      k2 = (wet - 0.5) * 2;
      M_WETC(0.35 * k2);
      if (f0 < 0.02 * k2) f0 = 0.02 * k2;
      gl += 0.4 * k2;
      // (the film of water is not level: what it mirrors wavers)
      nx = (n2 - 0.5) * 0.07 * k2; nz = (n1 - 0.5) * 0.07 * k2;
    }
  }
}

// a square's paving: slabs of granite laid like bricks, in fields of lighter and darker stone
function M_GRANITE() {
  sv = pz / 0.8; iv = Math.floor(sv); su = px / 1.6 + 0.5 * mod(iv, 2); iu = Math.floor(su);
  k2 = mod(Math.floor(px / 9.6) + Math.floor(pz / 9.6), 2);
  k = (0.9 + 0.16 * n1) * (1 - 0.2 * wet);
  M_NEAR(w1, 0.5);
  if (w1 > 0) {
    M_HASH(hh, iu, iv, 13);
    k += (hh - 0.5) * 0.16 * w1;
    M_NEAR(w2, 0.04);
    if (w2 > 0) {
      if (su - iu < 0.012 || sv - iv < 0.024) k -= 0.35 * w2;
      M_HASH(h2, mod(Math.floor(px * 40), 4096), mod(Math.floor(pz * 40), 4096), 3);
      k += (h2 - 0.5) * 0.12 * w2;
    }
  }
  ar = (0.3 + 0.2 * k2) * k; ag = (0.29 + 0.2 * k2) * k; ab = (0.285 + 0.19 * k2) * k; f0 = 0.03; gl = 0.25;
}

function M_GRASS() {
  // (mown in stripes)
  k = 0.62 + 0.5 * n1 + 0.3 * n2 + 0.07 * mod(Math.floor((px + pz) / 2.6), 2);
  k += grain(px, pz, fq / 0.06, 37, 3, 0.5);
  ar = 0.075 * k; ag = 0.17 * k; ab = 0.04 * k; f0 = 0;
  if (n1 > 0.7) {
    // worn, dry patches
    k2 = (n1 - 0.7) * 5;
    if (k2 > 1) k2 = 1;
    mw = k2; mr = 0.2 * k; mg = 0.19 * k; mb = 0.09 * k;
  }
}

function M_GRAVEL() {
  k = 0.82 + 0.3 * n1;
  k += grain(px, pz, fq / 0.05, 45, 6, 0.4);
  ar = 0.46 * k; ag = 0.41 * k; ab = 0.33 * k; f0 = 0;
}

// the bare earth of a building site: lumps, the ruts of lorries, puddles in its hollows
function M_DIRT() {
  k = 0.72 + 0.34 * n1 + 0.22 * n2;
  k += grain(px, pz, fq / 0.05, 43, 5, 0.3);
  M_NEAR(w2, 0.5);
  if (w2 > 0) { if (mod(px + n1 * 2.6, 2.3) < 0.36) k -= 0.2 * w2; }
  ar = 0.34 * k * (1 - 0.3 * wet); ag = 0.255 * k * (1 - 0.3 * wet); ab = 0.165 * k * (1 - 0.32 * wet); f0 = 0;
  if (n1 < 0.26 + 0.2 * wet) {
    k2 = (0.26 + 0.2 * wet - n1) * 14;
    if (k2 > 1) k2 = 1;
    mw = k2; mr = 0.1; mg = 0.085; mb = 0.065; f0 = (0.05 + 0.45 * wet) * k2; gl = k2;
  }
}

// What is in a room. It is lit by the room's own lamps: the same at any hour.
//   SMW  0 plain  1 tiles  2 planks  3 shelves of goods  4 a lamp  5 a target  6 a mat of stripes
function M_ROOM() {
  f0 = SF0[st];
  m = SMW[st]; k = 1;
  if (m == 1) {
    if (mod(Math.floor(px / 0.6) + Math.floor(pz / 0.6), 2) == 0) k = 0.8;
    if (fp < 0.05) { if (mod(px, 0.6) < 0.02 || mod(pz, 0.6) < 0.02) k = 0.5; }
  } else if (m == 2) {
    i = Math.floor(pz / 0.14);
    M_HASH(hh, i, Math.floor((px + i * 0.37) / 1.9), 7);
    k = 0.78 + 0.4 * hh;
    if (fp < 0.03) { if (mod(pz, 0.14) < 0.008) k = 0.55; }
  } else if (m == 3) {
    if (side == 1) {
      h2 = mod(v, 0.42); i = Math.floor(u / 0.17); f = Math.floor(v / 0.42);
      if (h2 > 0.05) {
        if (h2 > 0.35) k = 0.12;
        else {
          M_HASH(hh, i, f, sd); ar = 0.05 + 0.85 * hh * hh;
          M_HASH(hh, i + 31, f, sd); ag = 0.05 + 0.8 * hh * hh;
          M_HASH(hh, i + 77, f, sd); ab = 0.04 + 0.75 * hh * hh;
          if (h2 > 0.15 && h2 < 0.22) { ar = ar * 0.4 + 0.42; ag = ag * 0.4 + 0.42; ab = ab * 0.4 + 0.4; }
          if (fp < 0.04) { if (mod(u, 0.17) < 0.014) k = 0.3; }
        }
      }
    }
  } else if (m == 5) {
    if (side == 1) {
      d2 = Math.sqrt((u - wd * 0.5) * (u - wd * 0.5) + (v - ht * 0.5) * (v - ht * 0.5)) / wd;
      if (d2 < 0.09) { ar = 0.85; ag = 0.08; ab = 0.06; }
      else if (d2 < 0.47) { if (mod(Math.floor(d2 / 0.095), 2) == 1) { ar = 0.06; ag = 0.06; ab = 0.065; } }
    }
  } else if (m == 6) {
    if (mod(Math.floor((px + pz) / 0.3), 2) == 0) k = 0.6;
  } else if (m == 8) {
    // stairs: on the slope the treads' edges, a tread lighter than the riser's shade
    if (ny < 0.99 && ny > 0.3) {
      k = 0.82 + 0.3 * mod(py, 0.17) / 0.17;
      if (fp < 0.06) { if (mod(py, 0.17) < 0.03) k = 0.5; }
    }
  }
  ar = ar * k; ag = ag * k; ab = ab * k;
  k = roomI;
  if (m == 4) k = roomL;
  else if (m == 7) k = roomI * 2.4;
  // (out of doors: a house's wall, lit as any other)
  if (sd == face && m == 0) { ar = 0.52; ag = 0.5; ab = 0.47; k = 0; }
  er = ar * k; eg = ag * k; eb = ab * k;
}

// A lattice of steel: the chords along its edges, a rung at every bay, a brace across each bay;
// between them the ray goes on. SMW: a bay's length, SFU: how thick the steel is.
function M_TRUSS() {
  f0 = 0;
  m = SMW[st]; k = SFU[st];
  if (fp * 0.8 > k) k = fp * 0.8;
  if (side == 0) { wd = x1 - x0; ht = z1 - z0; }
  // (the longer way of the face is the way the bays run)
  if (wd > ht) { h2 = u; u = v; v = h2; h2 = wd; wd = ht; ht = h2; }
  if (u > k && u < wd - k) {
    h2 = mod(v, m);
    if (h2 > k && h2 < m - k) {
      d2 = Math.abs(u / wd - h2 / m) * wd;
      if (mod(Math.floor(v / m), 2) == 1) d2 = Math.abs(u / wd + h2 / m - 1) * wd;
      if (d2 > k * 0.8) thru = 1;
    }
  }
}

// the ground at (px, pz)
function M_GROUND() {
  // how much ground a pixel covers there: more the flatter the ray comes in
  fq = fp / (0.1 + Math.abs(dy));
  gl = 0;
  M_TOWN(bt, px, pz);
  if (bt == 0) gk = 9;
  else if (pz > BCHZ && px > BCHX0 && px < BCHX1) { M_BEACH(); }
  else if (px > 1544 || pz > 968) gk = 4;
  else if (px < 8 || pz < 8 || (pz > 952 && px < TOC)) { gk = 2; gS = 0.8; gR = 0.47; gG = 0.45; gB = 0.41; gQ = 17; }
  else {
    lx = mod(px, PITCH); lz = mod(pz, PITCH);
    ax = lx; if (ax > 48) ax = PITCH - ax;
    az = lz; if (az > 48) az = PITCH - az;
    hx = HWX[Math.round(px / PITCH) + 1]; hz = HWZ[Math.round(pz / PITCH) + 1];
    // (under the bridges of the canal there is no street: the water runs on)
    if (pz > 318 && pz < 354 && px > 84 && px < 876) { if (px < FLYX - 12 || px > FLYX + 12) ax = 48; }
    // (the streets from the town end at the coast road: beyond it is the beach)
    if (pz > 864 && ax < hx && px > BCHX0 && px < BCHX1) ax = 48;
    if (ax < hx || az < hz) gk = 3;
    else if (ax < 12 || az < 12) gk = 8;
    else {
      bt = BTY[Math.floor(pz / PITCH) * NBX + Math.floor(px / PITCH) + 1];
      if (bt == 1) gk = 5;
      else if (bt == 4) {
        k = Math.abs(lx - 48);
        if (Math.abs(lz - 48) > k) k = Math.abs(lz - 48);
        gk = 5;
        if (k < 20) { gk = 1; wa = 0.025; }
      } else if (bt == 2 || bt == 5) {
        k = (lx - 48) * (lx - 48) + (lz - 48) * (lz - 48);
        if (bt == 5 && k < 380) { gk = 1; wa = 0.03; }
        else if (bt == 5 && k < 440) { gk = 2; gS = 1.6; gR = 0.5; gG = 0.48; gB = 0.45; gQ = 29; }
        else if (Math.abs(lx - 48) < 1.8 || Math.abs(lz - 48) < 1.8) gk = 10;
        else gk = 6;
      } else if (bt == 3) { gk = 1; wa = 0.035; }
      else if (bt == 6) gk = 11;
      else if (bt == 9 || bt == 10) gk = 6;
      else if (bt == 12) { gk = 7; rk = 7; }
      else { gk = 2; gS = 0.8; gR = 0.37; gG = 0.365; gB = 0.36; gQ = 23; }
    }
  }
}
// a playing field: its lines on the grass
function M_LINES() {
        u = Math.abs(lx - 48); v = Math.abs(lz - 48); k2 = 0;
        d2 = Math.sqrt(u * u + v * v);
        if (u < 22.06 && v < 32.06) {
          if (u > 21.94 || v > 31.94 || v < 0.06 || Math.abs(d2 - 7) < 0.06) k2 = 1;
          if (u < 12.06 && v > 21.94 && (u > 11.94 || v < 22.06)) k2 = 1;
        }
        if (k2 == 1) { k = 1 - fq * 2; if (k < 0.15) k = 0.15; mw = k; mr = 0.75; mg = 0.75; mb = 0.72; }
}
// What M_GROUND, the land and the bridges have chosen, painted: each of these stands here once (gk: 1
// water, 2 slabs, 3 a street, 4 the land, 5 granite, 6 grass, 7 a road outside the town, 8 a pavement, 9 the sea,
// 10 gravel, 11 a building site's earth, 12 the planks and 13 the sand of the beach)
function M_PAINT() {
  if (gk == 4) { M_LAND(); }
  else if (gk == 9) { M_SEA(); }
  M_GNOISE();
  if (gk == 3 || gk == 7) { M_ASPH(); }
  if (gk == 4) { M_COVER(); }
  else if (gk == 7) { M_LANE(); }
  else if (gk == 3) { M_ROAD(); }
  else if (gk == 8) { M_WALKWAY(); }
  else if (gk == 5) { M_GRANITE(); }
  else if (gk == 6) { M_GRASS(); if (bt == 10) { M_LINES(); } }
  else if (gk == 10) { M_GRAVEL(); }
  else if (gk == 11) { M_DIRT(); }
  else if (gk == 12) { M_PLANKS(); }
  else if (gk == 13) { M_SAND(); }
  if (gk == 2) { M_SLABS(gS, gR, gG, gB, gQ); }
  else if (gk == 1) {
    M_WATER(wa); life = 4;
    if (sea == 1) { M_SHOAL(); }
    else if (sea == 2) { M_SURGE(); }
  }
  if (dk == 1) { nx = gnx; nz = gnz; ny = gny; }
}

// A wall with windows: u along it, wd its width, v above its foot, ht its height, base the height
// of its foot. The wall between the windows is brick, concrete, panels or sandstone, weathered in
// streaks; a window has a frame, and behind its glass a blind or curtains, or nothing.
function M_FACADE() {
  mw = SMW[st]; fh = SFH[st];
  nu = Math.floor(wd / mw + 0.5);
  if (nu < 1) nu = 1;
  bw = wd / nu;
  fu = u / wd * nu; iu = Math.floor(fu); fu = fu - iu;
  fv = v / fh; iv = Math.floor(fv); fv = fv - iv;
  hu = SFU[st]; hv = SFV[st];
  // 0 a wall of glass; 1 brick, 2 concrete, 3 white panels, 4 sandstone
  mas = 0;
  if (st >= ST_MASON) mas = st - ST_MASON + 1;
  win = 0;
  if (fu > hu && fu < 1 - hu && fv > hv * 0.6 && fv < 1 - hv * 0.4) win = 1;
  if (v > ht - 0.8) win = 0;
  shop = 0;
  if (base == 0 && v < 4.6 && st < ST_HOUSE) {
    // at the street: shop windows under a band of signs
    win = 0; shop = 1;
    su = u / 6; iu = Math.floor(su); su = su - iu;
    if (v > 3.5 && v < 4.4) shop = 2;
    else if (v > 0.45 && v < 3.3 && su > 0.07 && su < 0.93) shop = 3;
  }
  M_HASH(hh, iu, iv, sd);
  if (win == 1) {
    f0 = SF0[st]; sr = STR[st]; sg = STG[st]; sb = STB[st];
    // behind the glass: dark; a blind let down part of the way in many, curtains in some
    k = 0.03 + 0.07 * hh;
    wu = (fu - hu) / (1 - 2 * hu); wv = (fv - hv * 0.6) / (1 - hv);
    M_HASH(h3, iu + 13, iv + 7, sd);
    bl = 0;
    if (h3 < 0.5) { if (wv > 0.8 - h3 * 1.5) bl = 1; }
    else if (h3 > 0.82) { if (wu < 0.16 || wu > 0.84) bl = 1; }
    if (bl == 1) k = 0.3 + 0.3 * hh;
    ar = k; ag = k * 0.97; ab = k * 0.9;
    // a lamp on in some
    M_HASH(h2, iv, iu + 57, sd);
    if (h2 < litP) {
      k = litI * (0.4 + 0.6 * hh);
      if (bl == 1) k = k * 1.3;
      if (hh < 0.22) { er = k * 0.75; eg = k * 0.88; eb = k; }
      else { er = k; eg = k * 0.74; eb = k * 0.4; }
    }
    // the frame round the glass (and a bar down its middle in a wall of stone): 6 cm wide; where
    // that is less than a pixel it is drawn a pixel wide and as much fainter
    k2 = 0.06; w1 = 1;
    if (fp > 0.06) { k2 = fp; w1 = 0.06 / fp; }
    if (w1 > 0.15) {
      fw = k2 / (bw * (1 - 2 * hu)); fg2 = k2 / (fh * (1 - hv));
      k = 0;
      if (wu < fw || wu > 1 - fw || wv < fg2 || wv > 1 - fg2) k = 1;
      if (mas > 0 && Math.abs(wu - 0.5) < fw * 0.5) k = 1;
      if (k == 1) {
        k = 0.07;
        if (mas > 0) k = 0.6;
        ar += (k - ar) * w1; ag += (k - ag) * w1; ab += (k * 1.02 - ab) * w1;
        k = 1 - w1;
        f0 = f0 * k; er = er * k; eg = eg * k; eb = eb * k;
      }
    }
    // one pane is never quite in line with the next: each mirrors a little differently
    tu = (hh - 0.5) * 0.024; tw = (h3 - 0.5) * 0.016;
  } else if (shop == 2) {
    M_HASH(h2, iu, 91, sd);
    ar = 0.75; ag = 0.75; ab = 0.7;
    if (h2 < 0.22) { ar = 0.8; ag = 0.1; ab = 0.08; }
    else if (h2 < 0.44) { ar = 0.08; ag = 0.25; ab = 0.75; }
    else if (h2 < 0.62) { ar = 0.1; ag = 0.6; ab = 0.25; }
    else if (h2 < 0.8) { ar = 0.9; ag = 0.7; ab = 0.1; }
    er = ar * shopI * 0.5; eg = ag * shopI * 0.5; eb = ab * shopI * 0.5;
  } else if (shop == 3) {
    f0 = 0.16; sr = 0.9; sg = 0.92; sb = 0.95;
    M_HASH(h2, iu, 13, sd);
    ar = 0.1 + 0.16 * h2; ag = 0.09 + 0.12 * h2; ab = 0.08 + 0.06 * hh;
    // (lit from its ceiling; posts between the panes)
    k = shopI * (0.35 + 0.65 * h2) * (0.35 + 0.2 * v);
    // (a post is 9 cm wide; narrower than a pixel it is drawn a pixel wide and fainter)
    k2 = 0.045; w1 = 1;
    if (fp > 0.09) { k2 = fp * 0.5; w1 = 0.09 / fp; }
    if (w1 > 0.15) {
      if (mod(su * 3, 1) < k2) {
        k = k * (1 - w1); f0 = f0 * (1 - w1);
        ar += (0.05 - ar) * w1; ag += (0.05 - ag) * w1; ab += (0.055 - ab) * w1;
      }
    }
    er = k; eg = k * (0.7 + 0.25 * hh); eb = k * (0.35 + 0.5 * hh);
  } else {
    // the wall: a little lighter or darker from storey to storey, streaked by the weather
    M_HASH(h2, iv, 5, sd);
    M_NOISE(n1, u * 0.9 + sd, v * 0.08 + sd * 0.37);
    M_NOISE(n2, u * 0.21 + sd * 0.7, v * 0.19);
    k = (0.94 + 0.12 * h2) * (0.76 + 0.22 * n1 + 0.16 * n2);
    if (mas == 1) {
      // brick: courses of 8 cm, every other one shifted by half a brick; mortar between
      w1 = 1 - fp / 0.09;
      if (w1 > 0) {
        bv = v * 12.5; ib = Math.floor(bv); bu = u * 4.35 + 0.5 * mod(ib, 2); jb = Math.floor(bu);
        M_HASH(h3, jb, ib, sd);
        k = k * (1 + (h3 - 0.5) * 0.5 * w1);
        if (fp < 0.012) { if (bv - ib < 0.13 || bu - jb < 0.045) { ar = 0.5; ag = 0.48; ab = 0.45; } }
      }
    } else if (mas == 4) {
      // sandstone in blocks
      w1 = 1 - fp / 0.3;
      if (w1 > 0) {
        bv = v * 2.5; ib = Math.floor(bv); bu = u * 1.25 + 0.5 * mod(ib, 2); jb = Math.floor(bu);
        M_HASH(h3, jb, ib, sd);
        k = k * (1 + (h3 - 0.5) * 0.22 * w1);
        if (fp < 0.03) { if (bv - ib < 0.04 || bu - jb < 0.02) k = k * 0.7; }
      }
    } else if (mas == 2) {
      // concrete: the lines of its pours, a joint at every bay
      if (fp < 0.04) { if (mod(v, 1.1) < 0.035 || fu < 0.012) k = k * 0.78; }
    } else if (mas == 3) {
      if (fp < 0.04) { if (mod(u, 1.5) < 0.03 || fv < 0.012) k = k * 0.8; }
    }
    if (mas > 0 && shop == 0 && fp < 0.12) {
      k2 = hv * 0.6;
      if (fu > hu - 0.03 && fu < 1 - hu + 0.03 && fv < k2 && fv > k2 - 0.1 / fh) {
        // the sill under a window
        ar = 0.6; ag = 0.59; ab = 0.56; k = 0.9 + 0.1 * n1;
      } else {
        // an air conditioner's box under some
        M_HASH(h3, iu + 31, iv, sd);
        if (h3 > 0.8 && fu > hu + 0.04 && fu < hu + 0.04 + 0.8 / bw && fv < k2 - 0.13 / fh && fv > k2 - 0.75 / fh) {
          ar = 0.63; ag = 0.63; ab = 0.61; k = 1;
          if (mod(v * 16, 1) < 0.35) k = 0.72;
        }
      }
    }
    ar = ar * k; ag = ag * k; ab = ab * k;
  }
  // far away a window is smaller than a pixel: there the wall has the average of frame and glass
  if (shop == 0 && fp > mw * 0.5) {
    w1 = (fp / mw - 0.5) * 2;
    if (w1 > 1) w1 = 1;
    gf = (1 - 2 * hu) * (1 - hv);
    k = litP * litI * 0.66 * gf;
    ar += (SAR[st] * (1 - gf) + 0.08 * gf - ar) * w1; ag += (SAG[st] * (1 - gf) + 0.08 * gf - ag) * w1; ab += (SAB[st] * (1 - gf) + 0.076 * gf - ab) * w1;
    er += (k - er) * w1; eg += (k * 0.8 - eg) * w1; eb += (k * 0.56 - eb) * w1;
    f0 += (SF0[st] * gf - f0) * w1;
    sr = STR[st]; sg = STG[st]; sb = STB[st];
    tu = tu * (1 - w1); tw = tw * (1 - w1);
  }
}

function surf(aox, aoy, aoz, adx, ady, adz, at, afp) {
  let dx = adx * 1, dy = ady * 1, dz = adz * 1, t = at * 1, fp = afp * 1;
  let px = aox * 1 + dx * t, py = aoy * 1 + dy * t, pz = aoz * 1 + dz * t;
  let nx = 0, ny = 1, nz = 0;
  let ar = 0.5, ag = 0.5, ab = 0.5, er = 0, eg = 0, eb = 0, f0 = 0, sr = 1, sg = 1, sb = 1;
  let p = hitP, st = 0, kind = 0, ty = 0, u = 0, v = 0, wd = 1, ht = 1, side = 0, base = 1, sd = 0, face = 0;
  let x0 = 0, x1 = 0, y0 = 0, y1 = 0, z0 = 0, z1 = 0, m = 0, d2 = 0, inv = 0, k = 0, hh = 0, h2 = 0, i = 0, f = 0, cl = 0;
  // gl: how strongly the sun glints on it; tu, tw: how far a pane of glass is out of line (along the wall, and up)
  // gk: what covers the ground (M_PAINT), gS .. gQ, wa, sea: its numbers; dk 1: on a bridge
  let gk = 0, gS = 1, gR = 0, gG = 0, gB = 0, gQ = 0, wa = 0, sea = 0, dk = 0, rk = 0, k3 = 1, bt = 0;
  let gl = 0, tu = 0, tw = 0, fq = fp, thru = 0, life = 31, hx = 8, hz = 8, hw = 8, fa = 0, fb = 0, lc = 1, gnx = 0, gny = 0, gnz = 0, bo = 0.85, bs = 0;
  // mu: what the colour is multiplied by in the end; then mw of it is replaced by the colour (mr mg mb)
  let mu = 1, mr = 0, mg = 0, mb = 0, mw = 0;
  if (p > 0) {
    ty = PT[p]; st = PM[p]; kind = SK[st]; sd = PSD[p];
    ar = SAR[st]; ag = SAG[st]; ab = SAB[st];
    if (ty >= 4 && ty < 8) {
      // a slope: on its slanting top, or on one of its upright sides (then it is a box)?
      x0 = PA[p]; x1 = PB[p]; y0 = PC[p]; y1 = PD[p]; z0 = PE[p]; z1 = PF[p];
      if (ty == 4) { k = (y1 - sd) / (x1 - x0); d2 = py - sd - k * (px - x0); nx = 0 - k; nz = 0; }
      else if (ty == 5) { k = (y1 - sd) / (x1 - x0); d2 = py - sd - k * (x1 - px); nx = k; nz = 0; }
      else if (ty == 6) { k = (y1 - sd) / (z1 - z0); d2 = py - sd - k * (pz - z0); nx = 0; nz = 0 - k; }
      else { k = (y1 - sd) / (z1 - z0); d2 = py - sd - k * (z1 - pz); nx = 0; nz = k; }
      sd = 0;
      if (d2 > -0.012 - t * 0.0003) {
        inv = 1 / Math.sqrt(1 + k * k);
        nx = nx * inv; ny = inv; nz = nz * inv;
        u = px - x0; v = pz - z0; face = 4;
      } else { nx = 0; nz = 0; ty = 1; }
    }
    if (ty == 1) {
      // which of the six sides: the one the place is nearest to
      x0 = PA[p]; x1 = PB[p]; y0 = PC[p]; y1 = PD[p]; z0 = PE[p]; z1 = PF[p];
      m = Math.abs(px - x0); face = 1;
      d2 = Math.abs(px - x1); if (d2 < m) { m = d2; face = 2; }
      d2 = Math.abs(py - y0); if (d2 < m) { m = d2; face = 3; }
      d2 = Math.abs(py - y1); if (d2 < m) { m = d2; face = 4; }
      d2 = Math.abs(pz - z0); if (d2 < m) { m = d2; face = 5; }
      d2 = Math.abs(pz - z1); if (d2 < m) { m = d2; face = 6; }
      ny = 0;
      if (face == 1) { nx = -1; u = pz - z0; wd = z1 - z0; side = 1; }
      else if (face == 2) { nx = 1; u = z1 - pz; wd = z1 - z0; side = 1; }
      else if (face == 3) { ny = -1; u = px - x0; v = pz - z0; }
      else if (face == 4) { ny = 1; u = px - x0; v = pz - z0; }
      else if (face == 5) { nz = -1; u = x1 - px; wd = x1 - x0; side = 1; }
      else { nz = 1; u = px - x0; wd = x1 - x0; side = 1; }
      if (side == 1) { v = py - y0; ht = y1 - y0; base = y0; }
    } else if (ty >= 4) { if (ty < 8) ty = 1; }
    else if (ty == 2) {
      inv = 1 / PD[p];
      nx = (px - PA[p]) * inv; ny = (py - PB[p]) * inv; nz = (pz - PC[p]) * inv;
    } else if (hitK == 1) {
      u = px - PA[p]; v = pz - PB[p];
    } else {
      inv = 1 / PC[p];
      nx = (px - PA[p]) * inv; ny = 0; nz = (pz - PB[p]) * inv;
      if (kind == K_FACADE) {
        // how far round the wall
        k = 90;
        if (nx > 0.000001 || nx < -0.000001) k = atand(nz / nx);
        if (nx < 0) k += 180;
        if (k < 0) k += 360;
        wd = 6.2831853 * PC[p]; u = k / 360 * wd; v = py - PD[p]; ht = PE[p] - PD[p]; base = PD[p]; side = 1;
      }
    }
    if (kind == K_FACADE) {
      if (side == 1) {
        M_FACADE();
        if (ty == 1) {
          if (face < 3) nz += tu; else nx += tu;
          ny += tw;
        }
      } else {
        // a roof: gravel in lighter and darker stretches, a coping round its edge
        u = px * 0.5 + sd; v = pz * 0.5; bo = 0.7; bs = 0.5;
        ar = 0.24; ag = 0.235; ab = 0.23;
        if (ty == 1) { if (px - x0 < 0.4 || x1 - px < 0.4 || pz - z0 < 0.4 || z1 - pz < 0.4) { ar = 0.5; ag = 0.49; ab = 0.47; bs = 0; } }
      }
    } else if (kind == K_PLAIN) {
      f0 = SF0[st];
      if (st <= ST_TRUNK) {
        // concrete, stone and marble are blotched, bark is streaked, a roof's machines have slats
        if (st == ST_TRUNK) { u = (px + pz) * 7; v = py * 0.9; bo = 0.65; bs = 0.7; }
        else if (st == ST_MECH) { if (fp < 0.06) { if (mod(py, 0.22) < 0.07) mu = 0.6; } }
        else if (st != ST_POLE) { u = px * 0.9 + py * 0.6; v = pz * 0.9 + py * 0.45; bs = 0.3; }
      }
    }
    else if (kind == K_MIRROR) { ar = 0; ag = 0; ab = 0; f0 = SF0[st]; sr = STR[st]; sg = STG[st]; sb = STB[st]; }
    else if (kind == K_SIGN) {
      // a board of lights, some of them out
      M_HASH(hh, Math.floor(u / 1.1), Math.floor(v / 1.3), sd);
      k = 0.16;
      if (hh > 0.3) k = 1;
      if (fp > 0.6) k = 0.75;
      k = k * neonI;
      er = STR[st] * k; eg = STG[st] * k; eb = STB[st] * k;
      ar = STR[st] * 0.25; ag = STG[st] * 0.25; ab = STB[st] * 0.25;
    } else if (kind == K_LEAF) {
      M_NOISE(hh, px * 1.9 + py * 1.3 + sd, pz * 1.9 - py * 1.1);
      M_NOISE(h2, pz * 2.3 + py * 1.7 + sd, px * 2.3 - py * 0.9);
      if (fp < 0.5) {
        x0 = nx + (hh - 0.5) * 1.1; y0 = ny + (hh + h2 - 1) * 0.6; z0 = nz + (h2 - 0.5) * 1.1;
        if (x0 * dx + y0 * dy + z0 * dz < 0) {
          k = 1 / Math.sqrt(x0 * x0 + y0 * y0 + z0 * z0);
          nx = x0 * k; ny = y0 * k; nz = z0 * k;
        }
      }
      k = 0.4 + 0.62 * (hh + h2) + 0.18 * ny;
      if (hh + h2 < 0.8) k = k * (0.45 + 0.68 * (hh + h2));
      ar = SAR[st] * k * 1.1; ag = SAG[st] * k; ab = SAB[st] * k * (0.6 + 0.5 * hh);
    } else if (kind == K_SIGNAL) {
      k = Math.floor(sd / 10);
      if (face == k) {
        // three lamps in a row: red, amber, green
        i = 0;
        if (k > 2) i = 1;
        h2 = sd - k * 10;
        M_SIG(f, i, h2);
        u = u / wd * 3; i = Math.floor(u); u = u - i - 0.5; v = v / ht - 0.5;
        if (fp > 0.2) { u = 0; v = 0; i = 2 - f; }
        if (u * u + v * v < 0.17) {
          if (i == 0) { ar = 0.12; ag = 0.01; ab = 0.01; if (f == 2) { er = 7; eg = 0.25; eb = 0.15; } }
          else if (i == 1) { ar = 0.12; ag = 0.08; ab = 0.01; if (f == 1) { er = 6; eg = 3.3; eb = 0.2; } }
          else { ar = 0.01; ag = 0.1; ab = 0.05; if (f == 0) { er = 0.2; eg = 6; eb = 2.2; } }
        }
      }
    } else if (kind == K_LAND) gk = 4;
    else if (kind == K_ROOM) { M_ROOM(); }
    else if (kind == K_GLASS) {
      // a pane in its frame, a bar across it every SMW metres; through the glass the ray goes on, a little dimmer
      ar = 0.07; ag = 0.075; ab = 0.08; f0 = 0.2;
      if (side == 1) {
        k = 0.05;
        if (fp * 0.7 > k) k = fp * 0.7;
        if (u > k && u < wd - k && v > k && v < ht - k) {
          if (mod(u, SMW[st]) > k) { thru = 2; sr = SAR[st]; sg = SAG[st]; sb = SAB[st]; er = skHR * 0.04; eg = skHG * 0.04; eb = skHB * 0.04; }
        }
      }
    } else if (kind == K_TRUSS) { M_TRUSS(); }
    else if (kind == K_DECK) {
      // a road carried over something, along z: on top the street as it is on the ground (SMW 3:
      // with its pavements); concrete on its sides and underneath
      if (face == 4) {
        fq = fp / (0.1 + Math.abs(dy));
        lx = mod(px, PITCH); lz = mod(pz, PITCH);
        ax = Math.abs(px - (x0 + x1) * 0.5); az = 48; hz = 8; hx = 8;
        if (SMW[st] == 3) hx = HWX[Math.round(px / PITCH) + 1];
        gnx = nx; gnz = nz; gny = ny;
        // (SMW 1: the bridge to the island, along x)
        if (SMW[st] == 1) { rk = 1; acr = Math.abs(pz - (z0 + z1) * 0.5); alg = px; hw = (z1 - z0) * 0.5; rl = 1; gk = 7; }
        else if (ax < hx) gk = 3;
        else gk = 8;
        dk = 1;
      } else {
        u = px * 0.9 + py * 0.6; v = pz * 0.9 + py * 0.45; bs = 0.3;
      }
    }
    else if (kind == K_PANEL) {
      // ribbed sheet, with a band of white along its top (SFU high) when it is a fence
      f0 = SF0[st];
      if (side == 1) {
        k = 0.9;
        if (fp < 0.1) k = 0.82 + 0.18 * sind(u * SMW[st]);
        if (v > ht - SFU[st]) { ar = 0.82; ag = 0.82; ab = 0.8; }
        mu = k;
      } else if (face == 4) {
        // (a roof: its ribs run down the slope)
        if (nx != 0) u = v;
        k = 0.86;
        if (fp < 0.12) k = 0.78 + 0.22 * sind(u * SMW[st]);
        mu = k;
      }
    } else if (kind == K_STRIPE) {
      // slanting stripes of two colours, SMW wide
      if (side == 0) v = 0;
      if (mod(Math.floor((u + v) / SMW[st]), 2) == 1) { ar = STR[st]; ag = STG[st]; ab = STB[st]; }
    } else if (kind == K_MARK) {
      // a landing place: a ring and an H painted on its top
      if (face == 4) {
        u = px - (x0 + x1) * 0.5; v = pz - (z0 + z1) * 0.5;
        d2 = Math.sqrt(u * u + v * v);
        if (Math.abs(d2 - SMW[st]) < 0.22) { ar = 0.8; ag = 0.62; ab = 0.05; }
        else {
          u = Math.abs(u); v = Math.abs(v);
          if ((u > 0.9 && u < 1.45 && v < 1.9) || (u < 1.2 && v < 0.28)) { ar = 0.85; ag = 0.85; ab = 0.82; }
        }
      }
    } else {
      er = STR[st] * lampI; eg = STG[st] * lampI; eb = STB[st] * lampI;
    }
  } else if (p < 0) {
    // a triangle of a mesh: its normal, turned as the instance is
    i = 0 - p; f = hitK;
    if (IMO[i] == 1 || IMS[i] == MESH_FLAME) life = 0;
    nx = ICS[i] * TNX[f] - ISN[i] * TNZ[f]; ny = TNY[f]; nz = ISN[i] * TNX[f] + ICS[i] * TNZ[f];
    if (ITL[i] == 1) {
      nx = IFX[i] * TNX[f] + IUX[i] * TNY[f] + IRX[i] * TNZ[f]; ny = IFY[i] * TNX[f] + IUY[i] * TNY[f] + IRY[i] * TNZ[f]; nz = IFZ[i] * TNX[f] + IUZ[i] * TNY[f] + IRZ[i] * TNZ[f];
    }
    cl = TCL[f]; st = IST[i];
    if (cl == 0 || cl == 3) {
      k = IDM[i];
      ar = SAR[st] * k; ag = SAG[st] * k; ab = SAB[st] * k; f0 = SF0[st];
      if (SK[st] == K_MIRROR) { sr = STR[st]; sg = STG[st]; sb = STB[st]; }
      else if (SK[st] == K_LEAF) { u = px * 2.6 + py * 1.9; v = pz * 2.6 - py * 1.3; bo = 0.35; bs = 1.1; }
      else if (f0 > 0) gl = 0.5;
    } else {
      ar = KAR[cl]; ag = KAG[cl]; ab = KAB[cl]; f0 = KF0[cl];
      if (cl == 1) { sr = 0.85; sg = 0.9; sb = 0.95; }
      else if (cl >= 7) {
        // what glows
        if (cl == 7) {
          // a beacon: light that hangs in the air, fainter the higher up; the ray goes on through it
          k = (0.5 + 0.16 * sind(wt * 300 + i * 47)) * (1 - 0.92 * (py - IY[i]) / (40 * ISC[i]));
          if (k < 0) k = 0;
          // (a flame: as bright on the screen at any hour)
          er = STR[st] * k; eg = STG[st] * k; eb = STB[st] * k; thru = 1;
          if (IMS[i] == MESH_FLAME) { k = k * 1.5 / expo; er = k * 1.3; eg = k * 0.42; eb = k * 0.04; }
        }
        else if (cl == 8) { er = lightsI * 6; eg = lightsI * 5.6; eb = lightsI * 4.6; }
        else if (cl == 9) { k = 0.2 + lightsI * 1.6; er = k; eg = k * 0.05; eb = k * 0.04; }
        else if (cl == 10 || cl == 11) { life = 0; if (barOn == 1) { k = mod(Math.floor(wt * 5), 2); if (cl == 10 && k == 0) { er = 9; eg = 0.3; eb = 0.2; } if (cl == 11 && k == 1) { er = 0.2; eg = 0.6; eb = 10; } } }
        else if (cl == 12) { k = 0.4 + lightsI * 2.2; er = k; eg = k * 0.8; eb = k * 0.15; }
      }
    }
  } else {
    M_GROUND();
  }
  if (bs > 0) {
    // (what is blotched: bo + bs times a noise at u, v)
    M_NOISE(hh, u, v);
    k = bo + bs * hh;
    if (st == ST_MARBLE) { if (Math.abs(hh - 0.5) < 0.025) k = 0.72; }
    mu = k;
  }
  if (gk > 0) { M_PAINT(); }
  ar = ar * mu; ag = ag * mu; ab = ab * mu;
  if (mw > 0) { if (mw > 1) mw = 1; ar += (mr - ar) * mw; ag += (mg - ag) * mw; ab += (mb - ab) * mw; }
  // (not the land's, whose normal is smoothed: at a hill's edge it may well look away a little)
  if (nx * dx + ny * dy + nz * dz > 0 && ty != 8) { nx = 0 - nx; ny = 0 - ny; nz = 0 - nz; }
  SF[1] = px; SF[2] = py; SF[3] = pz; SF[4] = nx; SF[5] = ny; SF[6] = nz;
  SF[7] = ar; SF[8] = ag; SF[9] = ab; SF[10] = er; SF[11] = eg; SF[12] = eb;
  SF[13] = f0; SF[14] = sr; SF[15] = sg; SF[16] = sb; SF[17] = gl; SF[18] = thru; SF[19] = life;
}

// numbers from 0 to 1 for a sample: spread evenly over the samples of a pixel (rb: the pixel's
// own number, sn: which sample), or simply random
function M_QR(u, P, A) {
  u = rb * P + sn * A;
  u = u - Math.floor(u);
}
function M_LCG(u) {
  rs = mod(rs * 16807, 2147483647);
  u = rs / 2147483647;
}

function radiance(aox, aoy, aoz, adx, ady, adz, amode, arb, asn) {
  let ox = aox * 1, oy = aoy * 1, oz = aoz * 1, dx = adx * 1, dy = ady * 1, dz = adz * 1, mode = amode * 1, rb = arb * 1, sn = asn * 1, ob = 0;
  let tr = 1, tg = 1, tb = 1, cr = 0, cg = 0, cb = 0;
  let depth = 0, run = 1, dist = 0, t = 0, t2 = 0, tG = 0, gnd = 0;
  let px = 0, py = 0, pz = 0, nx = 0, ny = 0, nz = 0, ar = 0, ag = 0, ab = 0, er = 0, eg = 0, eb = 0, f0 = 0, spr = 0, spg = 0, spb = 0;
  let dn = 0, fr = 0, kd = 0, qx = 0, qy = 0, qz = 0, lr = 0, lg = 0, lb = 0, ndl = 0, fg = 0, mx = 0, k = 0, k2 = 0, sd = 0;
  let kr = 0, kg = 0, kb = 0, u1 = 0, u2 = 0, a = 0, j = 0, lx = 0, ly = 0, lz = 0;
  let gl = 0, sv = 0, nthru = 0, svc = 2, rfw = 0, c1r = 0, c1g = 0, c1b = 0, w1r = 0, w1g = 0, w1b = 0;
  let hx = 0, hy = 0, hz = 0, ux = 0, uy = 0, uz = 0, bx = 0, by = 0, bz = 0, gx = 0, gy = 0, gz = 0, l2r = 0, l2g = 0, l2b = 0;
  let rs = mod(Math.floor(rb * 2147480000) + sn * 7919, 2147483646) + 1, glow = 0;
  // Every ray of a pixel is cast in one place, in turn (ph: 0 the picture's and a mirror's, 1 towards the sun, 2 towards
  // a lamp; then 3 with the sun's light known and 4 with the lamp's too). (v0.6: the graphics card's program has the
  // walk through the world once instead of three times, and pixels at different things walk together.)
  let ph = 0, sh = 0, wx = ox, wy = oy, wz = oz, ex = dx, ey = dy, ez = dz, li = 0, sky1 = 0;
  tG = BIG;
  if (dy < -0.000001) tG = (0 - oy) / dy;
  while (run == 1) {
    t2 = cast(wx, wy, wz, ex, ey, ez, tG, sh);
    if (ph == 0) {
    t = t2;
    M_DBG();
    if (depth == 0) {
      hitId = hitP;
      if (hitP == 0 && tG >= BIG) hitId = SKY_ID;
    }
    if (hitP == 0 && tG >= BIG) {
      M_SKY(dx, dy, dz, kr, kg, kb, 1);
      cr += tr * kr; cg += tg * kg; cb += tb * kb;
      run = 0;
      if (depth == 0) { hitT = 100000; lifeT = 31; }
    } else {
      gnd = 0;
      if (hitP == 0) gnd = 1;
      surf(ox, oy, oz, dx, dy, dz, t, (dist + t) * pixA);
      px = SF[1]; py = SF[2]; pz = SF[3]; nx = SF[4]; ny = SF[5]; nz = SF[6];
      ar = SF[7]; ag = SF[8]; ab = SF[9]; er = SF[10]; eg = SF[11]; eb = SF[12];
      f0 = SF[13]; spr = SF[14]; spg = SF[15]; spb = SF[16]; gl = SF[17];
      if (SF[18] >= 1 && nthru < 8) {
        cr += tr * er; cg += tg * eg; cb += tb * eb;
        tr = tr * spr; tg = tg * spg; tb = tb * spb;
        // (a pane of glass, 6 cm thick: the ray goes on from behind it)
        k = 0.02;
        if (SF[18] == 2) { k = 0.064 / (Math.abs(dx * nx + dy * ny + dz * nz) + 0.02); if (k > 0.5) k = 0.5; }
        ox = px + dx * k; oy = py + dy * k; oz = pz + dz * k; dist += t + k; nthru++; if (SF[18] == 1) glow = 1;
      } else {
      ph = 3;
      if (depth == 0) { hitT = dist + t; lifeT = SF[19]; }
      dn = dx * nx + dy * ny + dz * nz;
      // how much is mirrored: more the flatter the ray comes in
      fr = 0;
      if (f0 > 0) {
        k = 1 + dn;
        if (k < 0) k = 0;
        k2 = k * k;
        fr = f0 + (1 - f0) * k2 * k2 * k;
      }
      kd = 1 - fr;
      qx = px + nx * 0.002; qy = py + ny * 0.002; qz = pz + nz * 0.002;
      // (the land's normal is a smooth one, not its triangle's)
      if (hitP > 0) { if (PT[hitP] == 8) qy += 0.03; }
      lr = 0; lg = 0; lb = 0; sv = 0; li = 0; sky1 = 0;
      if (kd * (ar + ag + ab) > 0.004) {
        if (mode == 0) {
          ndl = nx * sunX + ny * sunY + nz * sunZ;
          if (ndl > 0) {
            // (what a faint mirror shows is taken to be half in the sun's shade)
            if (cheapR == 1 && depth > 0 && mx < 0.7) li = ndl * 0.45;
            else {
              k = -1;
              if (depth == 0) {
                // (what the pixels next to this one know of the sun here)
                M_HSUN(hA); M_HSUN(hB); M_HSUN(hC); M_HSUN(hD);
              }
              if (k < 0) ph = 1;
              if (k == 1) { li = ndl; sv = 1; }
              if (depth == 0) { if (k >= 0) svc = k; }
            }
          }
          sky1 = 1;
        } else {
          // the sun, from somewhere on its disc
          if (depth == 0) { M_QR(u1, 37, 0.7548776662); M_QR(u2, 113, 0.569840291); } else { M_LCG(u1); M_LCG(u2); }
          a = Math.sqrt(u1) * SUNR; j = Math.floor(u2 * 1024) + 1;
          lx = sunX + (sUX * CSN[j] + sVX * SNN[j]) * a; ly = sunY + (sUY * CSN[j] + sVY * SNN[j]) * a; lz = sunZ + (sUZ * CSN[j] + sVZ * SNN[j]) * a;
          ndl = nx * lx + ny * ly + nz * lz;
          if (ndl > 0) { if (occl(qx, qy, qz, lx, ly, lz, BIG) == 0) { li = ndl; sv = 1; } }
          if (depth < gDepth) {
            // the rest of the world: one ray, likelier the nearer it is to straight off the surface
            if (depth == 0) { M_QR(u1, 211, 0.4142135624); M_QR(u2, 331, 0.7320508076); } else { M_LCG(u1); M_LCG(u2); }
            a = Math.sqrt(u1); j = Math.floor(u2 * 1024) + 1;
            hx = a * CSN[j]; hy = a * SNN[j]; hz = Math.sqrt(1 - u1);
            if (nx > 0.7 || nx < -0.7) { ux = 0; uy = 1; uz = 0; } else { ux = 1; uy = 0; uz = 0; }
            bx = ny * uz - nz * uy; by = nz * ux - nx * uz; bz = nx * uy - ny * ux;
            k = 1 / Math.sqrt(bx * bx + by * by + bz * bz);
            bx = bx * k; by = by * k; bz = bz * k;
            ux = by * nz - bz * ny; uy = bz * nx - bx * nz; uz = bx * ny - by * nx;
            gx = hx * ux + hy * bx + hz * nx; gy = hx * uy + hy * by + hz * ny; gz = hx * uz + hy * bz + hz * nz;
            tG = BIG;
            if (gy < -0.000001) tG = (0 - qy) / gy;
            t2 = cast(qx, qy, qz, gx, gy, gz, tG, 0);
            if (hitP == 0 && tG >= BIG) {
              M_SKY(gx, gy, gz, kr, kg, kb, 0);
              lr += kr; lg += kg; lb += kb;
            } else {
              // that place's own light: its glow, and the sun and the sky on it
              surf(qx, qy, qz, gx, gy, gz, t2, 40);
              k = 0.5 + 0.5 * SF[5];
              l2r = (aGR + (aSR - aGR) * k) * 0.7; l2g = (aGG + (aSG - aGG) * k) * 0.7; l2b = (aGB + (aSB - aGB) * k) * 0.7;
              ndl = SF[4] * sunX + SF[5] * sunY + SF[6] * sunZ;
              if (ndl > 0) {
                if (occl(SF[1] + SF[4] * 0.002, SF[2] + SF[5] * 0.002, SF[3] + SF[6] * 0.002, sunX, sunY, sunZ, BIG) == 0) { l2r += sunR * ndl; l2g += sunG * ndl; l2b += sunB * ndl; }
              }
              lr += SF[10] + SF[7] * l2r; lg += SF[11] + SF[8] * l2g; lb += SF[12] + SF[9] * l2b;
            }
          } else sky1 = 1;
        }
      }
      }
    }
    } else if (ph == 1) {
      // (back from the sun)
      ph = 3; k = 0;
      if (t2 >= tG) { k = 1; li = ndl; sv = 1; }
      if (depth == 0) svc = k;
    } else {
      // (back from the lamp)
      ph = 4;
      if (t2 >= tG) { lr += li; lg += li * 0.8; lb += li * 0.5; }
    }
    if (ph == 3) {
      ph = 4;
      // the sun's light (li: how much of it), and what the sky and the ground give
      lr += sunR * li; lg += sunG * li; lb += sunB * li;
      if (sky1 == 1) { k = 0.5 + 0.5 * ny; lr += aGR + (aSR - aGR) * k; lg += aGG + (aSG - aGG) * k; lb += aGB + (aSB - aGB) * k; }
      if (gl > 0 && sv == 1) {
        // the sun's glint on what is smooth: brightest where the surface would mirror the sun to the eye
        hx = sunX - dx; hy = sunY - dy; hz = sunZ - dz;
        k = nx * hx + ny * hy + nz * hz;
        if (k > 0) {
          k = k * k / (hx * hx + hy * hy + hz * hz);
          k = k * k; k = k * k; k = k * k; k = k * k;
          k = k * gl;
          er += sunR * k; eg += sunG * k; eb += sunB * k;
        }
      }
      if (lampI > 0) { M_LAMP(); }
    }
    if (ph == 4) {
      ph = 0;
      if (hlOn == 1) { M_HEAD(); }
      // haze over the distance
      fg = t / (t + fogD);
      k = 1 - fg;
      cr += tr * ((kd * ar * lr + er) * k + skHR * fg); cg += tg * ((kd * ag * lg + eg) * k + skHG * fg); cb += tb * ((kd * ab * lb + eb) * k + skHB * fg);
      tr = tr * fr * spr * k; tg = tg * fr * spg * k; tb = tb * fr * spb * k;
      mx = tr;
      if (tg > mx) mx = tg;
      if (tb > mx) mx = tb;
      if (mx < tMin) run = 0;
      else {
        // on along the mirrored ray
        // (what a mirror shows does not stay with it when the eye moves: the farther, the sooner it is asked for anew)
        if (depth == 0) { k = Math.floor(1 / (0.032 + mirL * evM * mx / (hitT * pixA))); if (k < lifeT) lifeT = k; }
        dx = dx - 2 * dn * nx; dy = dy - 2 * dn * ny; dz = dz - 2 * dn * nz;
        if (gnd == 1 && dy < 0.02) dy = 0.02;
        // (a pane out of line, a wet road: their normals are not quite of length 1, and a ray
        // must be - far away a ball is found where it is not, otherwise)
        k = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);
        dx = dx * k; dy = dy * k; dz = dz * k;
        if (depth >= maxD || dist + t > rFar) {
          // no bounce left: what the sky alone would show there
          M_SKY(dx, dy, dz, kr, kg, kb, 0);
          k = 0.8;
          if (dy < 0) k = 0.25;
          cr += tr * kr * k; cg += tg * kg * k; cb += tb * kb * k;
          run = 0;
        } else {
          k = 0;
          if (depth == 0) {
            l2r = 0; l2g = 0; l2b = 0;
            M_HMIR(hA, hP); M_HMIR(hB, hQ); M_HMIR(hC, hR); M_HMIR(hD, hS);
            // (where the neighbours' mirrors show different things, this one looks for itself)
            if (k > 0 && (u2 - u1) * mx * expo > hTol) k = 0;
          }
          if (k > 0) {
            // the mirror's picture, from the pixels next to this one
            k = 1 / k;
            l2r = l2r * k; l2g = l2g * k; l2b = l2b * k;
            cr += tr * l2r; cg += tg * l2g; cb += tb * l2b;
            rfw = 1; run = 0;
          } else {
            if (depth == 0) { rfw = 2; c1r = cr; c1g = cg; c1b = cb; w1r = tr; w1g = tg; w1b = tb; }
            ox = qx; oy = qy; oz = qz; dist += t; depth++;
          }
        }
      }
    }
    if (ph == 0) {
      wx = ox; wy = oy; wz = oz; ex = dx; ey = dy; ez = dz; sh = 0; tG = BIG;
      if (dy < -0.000001) tG = (0 - oy) / dy;
    } else {
      wx = qx; wy = qy; wz = qz; sh = 1;
      if (ph == 1) { ex = sunX; ey = sunY; ez = sunZ; tG = BIG; } else { ex = vx; ey = vy; ez = vz; }
    }
  }
  if (rfw == 2) {
    // what came back along the first mirrored ray
    rfw = 1; l2r = 0; l2g = 0; l2b = 0;
    if (w1r > 0.0001) l2r = (cr - c1r) / w1r;
    if (w1g > 0.0001) l2g = (cg - c1g) / w1g;
    if (w1b > 0.0001) l2b = (cb - c1b) / w1b;
  }
  if (glow == 1) lifeT = 0;
  OUT[ob + 1] = cr; OUT[ob + 2] = cg; OUT[ob + 3] = cb;
  OUT[ob + 4] = svc; OUT[ob + 5] = rfw; OUT[ob + 6] = l2r; OUT[ob + 7] = l2g; OUT[ob + 8] = l2b;
}
