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
let SF = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
let OUT = [0, 0, 0];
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
let CSN = [], SNN = [];
const SUNR = 0.02;

// a number from 0 to 1 that looks random, for two whole numbers and a seed
function M_HASH(h, a, b, s) {
  hn = a * 127 + b * 311 + s * 17 + 1013;
  hn = mod(hn * hn, 65521);
  h = mod(hn * 75 + 74, 65537) / 65537;
}

// smooth random numbers (0 to 1) over a plane: the tile of random numbers, blended
function M_NOISE(o, x, y) {
  nqx = x; nqy = y;
  nqi = Math.floor(nqx); nqu = nqx - nqi; nqj = Math.floor(nqy); nqv = nqy - nqj;
  nqu = nqu * nqu * (3 - 2 * nqu); nqv = nqv * nqv * (3 - 2 * nqv);
  nqe = mod(nqi, 256); nqf = mod(nqi + 1, 256);
  nqi = mod(nqj, 256) * 256 + 1; nqj = mod(nqj + 1, 256) * 256 + 1;
  nqa = RBT[nqi + nqe]; nqb = RBT[nqi + nqf]; nqc = RBT[nqj + nqe]; nqd = RBT[nqj + nqf];
  o = nqa + (nqb - nqa) * nqu + (nqc - nqa) * nqv + (nqa - nqb - nqc + nqd) * nqu * nqv;
}

// the sky in a direction; FULL: 1 with the sun's disc, the clouds and the stars (0: for the light
// the sky throws on things, where such detail does not show)
function M_SKY(dx, dy, dz, r, g, b, FULL) {
  k = 1 - dy;
  if (k > 1) k = 1;
  k = k * k; k = k * k;
  r = skZR + (skHR - skZR) * k; g = skZG + (skHG - skZG) * k; b = skZB + (skHB - skZB) * k;
  sd = dx * sunX + dy * sunY + dz * sunZ;
  if (sd > 0) {
    k = sd * sd; k = k * k; k = k * k;
    k2 = k * k; k2 = k2 * k2; k2 = k2 * k2;
    k = 0.05 * k + 0.2 * k2;
    if (FULL == 1) { if (sd > 0.99975) k += 30; }
    r += sunR * k; g += sunG * k; b += sunB * k;
  }
  if (FULL == 1) {
    if (dy > 0.015) {
      cd = 0;
      // clouds: a flat layer high up, thinning out towards the horizon
      cs = 1.3 / (dy + 0.1);
      cu = dx * cs + wt * 0.004 + 40; cv = dz * cs + 70;
      M_NOISE(c1, cu, cv);
      M_NOISE(c2, cu * 2.13 + 9.2, cv * 2.13 + 3.7);
      M_NOISE(c3, cu * 4.37 + 1.3, cv * 4.37 + 8.1);
      M_NOISE(c4, cu * 8.9 + 4.4, cv * 8.9 + 2.6);
      cd = (c1 * 0.5 + c2 * 0.26 + c3 * 0.14 + c4 * 0.1 - cloudT) * 3.2;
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
}

// The nearest street lamp's light on the place (px py pz, facing nx ny nz). The lamps stand in the
// same eight places of every block. SHADOW: 1 looks whether something is in the way.
function M_LAMP() {
  if (px > 0 && px < WORLD && pz > 0 && pz < WORLD) {
    bu = mod(px, PITCH); bv = mod(pz, PITCH);
    pu = 48;
    if (bu < 28.8) pu = 9.6;
    else if (bu > 67.2) pu = 86.4;
    pv = 48;
    if (bv < 28.8) pv = 9.6;
    else if (bv > 67.2) pv = 86.4;
    if (pu == 48 && pv == 48) {
      // (no lamp in the middle of a block: the nearest on its edge)
      if (Math.abs(bu - 48) > Math.abs(bv - 48)) { pu = 9.6; if (bu > 48) pu = 86.4; }
      else { pv = 9.6; if (bv > 48) pv = 86.4; }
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
          if (lampSh == 1) { if (occl(qx, qy, qz, vx, vy, vz, 1 / k - 0.6) == 1) k2 = 0; }
          lr += k2; lg += k2 * 0.8; lb += k2 * 0.5;
        }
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
  ar = 0.012; ag = 0.03; ab = 0.035; f0 = 0.025;
}

function M_CHECKER() {
  k = mod(Math.floor(px / 4) + Math.floor(pz / 4), 2);
  w1 = fp / 3;
  if (w1 > 1) w1 = 1;
  k = k + (0.5 - k) * w1;
  ar = 0.2 + 0.52 * k; ag = 0.21 + 0.5 * k; ab = 0.23 + 0.44 * k; f0 = 0.06;
}

// the ground at (px, pz)
function M_GROUND() {
  if (px < -12 || px > WORLD + 12 || pz < -12 || pz > WORLD + 12) { M_WATER(0.07); }
  else {
    lx = mod(px, PITCH); lz = mod(pz, PITCH);
    ax = lx; if (ax > 48) ax = PITCH - ax;
    az = lz; if (az > 48) az = PITCH - az;
    if (ax < 8 || az < 8) {
      // a road, wet
      ar = 0.05; ag = 0.05; ab = 0.055; f0 = 0.045;
      if (fp < 0.5) {
        // what is painted on it (not where two roads cross)
        acr = -1;
        if (az >= 8) { acr = ax; alg = lz; far = az; }
        else if (ax >= 8) { acr = az; alg = lx; far = ax; }
        if (acr >= 0) {
          mk = 0;
          if (far < 12.4) { if (far > 9.2) { if (mod(acr, 1.3) < 0.65) mk = 1; } }
          else if (acr < 0.42) { if (acr > 0.14) mk = 2; }
          else if (Math.abs(acr - 4) < 0.08) { if (mod(alg, 9) < 3.5) mk = 1; }
          else if (Math.abs(acr - 7.55) < 0.07) mk = 1;
          if (mk > 0) {
            k = 1 - fp * 2;
            if (mk == 1) { ar += 0.6 * k; ag += 0.6 * k; ab += 0.58 * k; }
            else { ar += 0.6 * k; ag += 0.44 * k; ab += 0.02 * k; }
          }
        }
      }
    } else if (ax < 12 || az < 12) {
      // pavement, a kerb along the road
      ar = 0.4; ag = 0.39; ab = 0.37; f0 = 0.025;
      if (ax < 8.3 || az < 8.3) { ar = 0.52; ag = 0.52; ab = 0.5; }
      else if (fp < 0.2) { if (mod(px, 2) < 0.05 || mod(pz, 2) < 0.05) { ar = 0.3; ag = 0.29; ab = 0.28; } }
    } else {
      bt = BTY[Math.floor(pz / PITCH) * NBLK + Math.floor(px / PITCH) + 1];
      if (bt == 1) { M_CHECKER(); }
      else if (bt == 4) {
        k = Math.abs(lx - 48);
        if (Math.abs(lz - 48) > k) k = Math.abs(lz - 48);
        if (k < 20) { M_WATER(0.025); }
        else if (k < 21.2) { ar = 0.8; ag = 0.78; ab = 0.74; f0 = 0.05; }
        else { M_CHECKER(); }
      } else if (bt == 2 || bt == 5) {
        k = (lx - 48) * (lx - 48) + (lz - 48) * (lz - 48);
        if (bt == 5 && k < 380) { M_WATER(0.03); }
        else if (bt == 5 && k < 440) { ar = 0.5; ag = 0.48; ab = 0.45; f0 = 0; }
        else if (Math.abs(lx - 48) < 1.8 || Math.abs(lz - 48) < 1.8) { ar = 0.52; ag = 0.47; ab = 0.38; f0 = 0; }
        else {
          k = 0.5;
          if (fp < 1) { M_HASH(k, Math.floor(px * 0.8), Math.floor(pz * 0.8), 3); }
          ar = 0.09 + 0.05 * k; ag = 0.24 + 0.1 * k; ab = 0.05 + 0.03 * k; f0 = 0;
        }
      } else if (bt == 3) { M_WATER(0.035); }
      else {
        ar = 0.34; ag = 0.34; ab = 0.35; f0 = 0.02;
        if (fp < 0.3) { if (mod(px, 6) < 0.08 || mod(pz, 6) < 0.08) { ar = 0.25; ag = 0.25; ab = 0.26; } }
      }
    }
  }
}

// a wall with windows: u along it, wd its width, v above its foot, ht its height, base the height of its foot
function M_FACADE() {
  mw = SMW[st]; fh = SFH[st];
  nu = Math.floor(wd / mw + 0.5);
  if (nu < 1) nu = 1;
  fu = u / wd * nu; iu = Math.floor(fu); fu = fu - iu;
  fv = v / fh; iv = Math.floor(fv); fv = fv - iv;
  hu = SFU[st]; hv = SFV[st];
  win = 0;
  if (fu > hu && fu < 1 - hu && fv > hv * 0.6 && fv < 1 - hv * 0.4) win = 1;
  if (v > ht - 0.8) win = 0;
  shop = 0;
  if (base == 0 && v < 4.6) {
    // at the street: shop windows under a band of signs
    win = 0; shop = 1;
    su = u / 6; iu = Math.floor(su); su = su - iu;
    if (v > 3.5 && v < 4.4) shop = 2;
    else if (v > 0.45 && v < 3.3 && su > 0.07 && su < 0.93) shop = 3;
  }
  M_HASH(hh, iu, iv, sd);
  if (win == 1) {
    f0 = SF0[st]; sr = STR[st]; sg = STG[st]; sb = STB[st];
    // behind the glass: dark, a blind here and there, a lamp on in some
    k = 0.03 + 0.07 * hh;
    if (hh > 0.86) k = 0.38;
    ar = k; ag = k; ab = k * 0.95;
    M_HASH(h2, iv, iu + 57, sd);
    if (h2 < litP) {
      k = litI * (0.4 + 0.6 * hh);
      if (hh < 0.22) { er = k * 0.75; eg = k * 0.88; eb = k; }
      else { er = k; eg = k * 0.74; eb = k * 0.4; }
    }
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
    if (mod(su * 3, 1) < 0.045) { k = 0; ar = 0.05; ag = 0.05; ab = 0.055; f0 = 0; }
    er = k; eg = k * (0.7 + 0.25 * hh); eb = k * (0.35 + 0.5 * hh);
  } else {
    M_HASH(h2, iv, 5, sd);
    k = 0.9 + 0.2 * h2;
    ar = SAR[st] * k; ag = SAG[st] * k; ab = SAB[st] * k;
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
  }
}

function surf(aox, aoy, aoz, adx, ady, adz, at, afp) {
  let dx = adx * 1, dy = ady * 1, dz = adz * 1, t = at * 1, fp = afp * 1, zi = 0;
  let px = aox * 1 + dx * t, py = aoy * 1 + dy * t, pz = aoz * 1 + dz * t;
  let nx = 0, ny = 1, nz = 0;
  let ar = 0.5, ag = 0.5, ab = 0.5, er = 0, eg = 0, eb = 0, f0 = 0, sr = 1, sg = 1, sb = 1;
  let p = hitP, st = 0, kind = 0, ty = 0, u = 0, v = 0, wd = 1, ht = 1, side = 0, base = 1, sd = 0, face = 0;
  let x0 = 0, x1 = 0, y0 = 0, y1 = 0, z0 = 0, z1 = 0, m = 0, d2 = 0, inv = 0, k = 0, hh = 0, h2 = 0, i = 0, f = 0, cl = 0;
  if (p > 0) {
    ty = PT[p]; st = PM[p]; kind = SK[st]; sd = PSD[p];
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
    } else if (ty == 2) {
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
      if (side == 1) { M_FACADE(); }
      else {
        M_HASH(hh, sd, 3, 7);
        k = 0.75 + 0.5 * hh;
        ar = 0.3 * k; ag = 0.3 * k; ab = 0.32 * k;
      }
    } else if (kind == K_PLAIN) { ar = SAR[st]; ag = SAG[st]; ab = SAB[st]; f0 = SF0[st]; }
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
      k = 0.45 + 0.55 * (hh + h2) + 0.15 * ny;
      ar = SAR[st] * k; ag = SAG[st] * k; ab = SAB[st] * k;
    } else {
      ar = SAR[st]; ag = SAG[st]; ab = SAB[st];
      er = STR[st] * lampI; eg = STG[st] * lampI; eb = STB[st] * lampI;
    }
  } else if (p < 0) {
    // a triangle of a mesh: its normal, turned as the instance is
    i = 0 - p; f = hitK;
    nx = ICS[i] * TNX[f] - ISN[i] * TNZ[f]; ny = TNY[f]; nz = ISN[i] * TNX[f] + ICS[i] * TNZ[f];
    cl = TCL[f]; st = IST[i];
    if (cl == 1) { ar = 0.02; ag = 0.02; ab = 0.025; f0 = 0.35; sr = 0.85; sg = 0.9; sb = 0.95; }
    else if (cl == 2) { ar = 0.025; ag = 0.025; ab = 0.025; }
    else {
      ar = SAR[st]; ag = SAG[st]; ab = SAB[st]; f0 = SF0[st];
      if (SK[st] == K_MIRROR) { sr = STR[st]; sg = STG[st]; sb = STB[st]; }
    }
  } else {
    M_GROUND();
  }
  if (nx * dx + ny * dy + nz * dz > 0) { nx = 0 - nx; ny = 0 - ny; nz = 0 - nz; }
  SF[zi + 1] = px; SF[zi + 2] = py; SF[zi + 3] = pz; SF[zi + 4] = nx; SF[zi + 5] = ny; SF[zi + 6] = nz;
  SF[zi + 7] = ar; SF[zi + 8] = ag; SF[zi + 9] = ab; SF[zi + 10] = er; SF[zi + 11] = eg; SF[zi + 12] = eb;
  SF[zi + 13] = f0; SF[zi + 14] = sr; SF[zi + 15] = sg; SF[zi + 16] = sb;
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
  let hx = 0, hy = 0, hz = 0, ux = 0, uy = 0, uz = 0, bx = 0, by = 0, bz = 0, gx = 0, gy = 0, gz = 0, l2r = 0, l2g = 0, l2b = 0;
  let rs = mod(Math.floor(rb * 2147480000) + sn * 7919, 2147483646) + 1;
  while (run == 1) {
    tG = BIG;
    if (dy < -0.000001) tG = (0 - oy) / dy;
    t = trace(ox, oy, oz, dx, dy, dz, tG);
    if (depth == 0) {
      hitId = hitP;
      if (hitP == 0 && tG >= BIG) hitId = SKY_ID;
    }
    if (hitP == 0 && tG >= BIG) {
      M_SKY(dx, dy, dz, kr, kg, kb, 1);
      cr += tr * kr; cg += tg * kg; cb += tb * kb;
      run = 0;
    } else {
      gnd = 0;
      if (hitP == 0) gnd = 1;
      surf(ox, oy, oz, dx, dy, dz, t, (dist + t) * pixA);
      px = SF[1]; py = SF[2]; pz = SF[3]; nx = SF[4]; ny = SF[5]; nz = SF[6];
      ar = SF[7]; ag = SF[8]; ab = SF[9]; er = SF[10]; eg = SF[11]; eb = SF[12];
      f0 = SF[13]; spr = SF[14]; spg = SF[15]; spb = SF[16];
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
      lr = 0; lg = 0; lb = 0;
      if (kd * (ar + ag + ab) > 0.004) {
        if (mode == 0) {
          ndl = nx * sunX + ny * sunY + nz * sunZ;
          if (ndl > 0) { if (occl(qx, qy, qz, sunX, sunY, sunZ, BIG) == 0) { lr = sunR * ndl; lg = sunG * ndl; lb = sunB * ndl; } }
          k = 0.5 + 0.5 * ny;
          lr += aGR + (aSR - aGR) * k; lg += aGG + (aSG - aGG) * k; lb += aGB + (aSB - aGB) * k;
        } else {
          // the sun, from somewhere on its disc
          if (depth == 0) { M_QR(u1, 37, 0.7548776662); M_QR(u2, 113, 0.569840291); } else { M_LCG(u1); M_LCG(u2); }
          a = Math.sqrt(u1) * SUNR; j = Math.floor(u2 * 1024) + 1;
          lx = sunX + (sUX * CSN[j] + sVX * SNN[j]) * a; ly = sunY + (sUY * CSN[j] + sVY * SNN[j]) * a; lz = sunZ + (sUZ * CSN[j] + sVZ * SNN[j]) * a;
          ndl = nx * lx + ny * ly + nz * lz;
          if (ndl > 0) { if (occl(qx, qy, qz, lx, ly, lz, BIG) == 0) { lr = sunR * ndl; lg = sunG * ndl; lb = sunB * ndl; } }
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
            t2 = trace(qx, qy, qz, gx, gy, gz, tG);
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
          } else {
            k = 0.5 + 0.5 * ny;
            lr += aGR + (aSR - aGR) * k; lg += aGG + (aSG - aGG) * k; lb += aGB + (aSB - aGB) * k;
          }
        }
      }
      if (lampI > 0) { M_LAMP(); }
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
        dx = dx - 2 * dn * nx; dy = dy - 2 * dn * ny; dz = dz - 2 * dn * nz;
        if (gnd == 1 && dy < 0.02) {
          dy = 0.02;
          k = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);
          dx = dx * k; dy = dy * k; dz = dz * k;
        }
        if (depth >= maxD) {
          // no bounce left: what the sky alone would show there
          M_SKY(dx, dy, dz, kr, kg, kb, 0);
          k = 0.8;
          if (dy < 0) k = 0.25;
          cr += tr * kr * k; cg += tg * kg * k; cb += tb * kb * k;
          run = 0;
        } else { ox = qx; oy = qy; oz = qz; dist += t; depth++; }
      }
    }
  }
  OUT[ob + 1] = cr; OUT[ob + 2] = cg; OUT[ob + 3] = cb;
}
