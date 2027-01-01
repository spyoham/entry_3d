// ============================================================
// Smoke, dust, fire, earth thrown up: puffs. Each is a ball in which a picture of a cloud's clump (one of four, bake/puff.py) stands, turned towards the eye; its light is reckoned for every pixel.
// ============================================================
// for the card: the groups, the nearest first (6 numbers: a ball round it, its puffs in SMP: from, to), and the puffs, in each group the nearest first
// (13 numbers: place, radius, how it is turned (cos, sin), which picture, how thick, colour, how much sun reaches it, heat); where the picture is
let NSG = 0, SMG = [], SMP = [], smI = 0, smN = 0;
// what the ray gets from the puffs, how much of what is behind them still comes through; the sun along the picture's axes; the light from above, from below
let smR = 0, smG = 0, smB = 0, smT = 1, smS = 0, smU = 0, sa1 = 0, sa2 = 0, sa3 = 0, sb1 = 0, sb2 = 0, sb3 = 0;
// a light for a moment (a gun's flash, an explosion, a fire): where, how bright
let flX = 0, flY = 0, flZ = 0, flP = 0;
// along the ray ox.. dx.. as far as hT
function smoke() {
  let g = 0, i = 0, e = 0, b = 0, x = 0, y = 0, z = 0, t = 0, q = 0, r = 0, u = 0, v = 0, a = 0, c = 0, s = 0, l = 0, k = 0, w = 0, m = 0, n = 0, h = 0, f = 0;
  smT = 1; smR = 0; smG = 0; smB = 0;
  while (g < NSG && smT > 0.015) {
    b = g * 6; x = SMG[b + 1] - ox; y = SMG[b + 2] - oy; z = SMG[b + 3] - oz; r = SMG[b + 4]; t = x * dx + y * dy + z * dz; i = 0; e = 0; g++;
    if (x * x + y * y + z * z - t * t < r * r && t + r > 0 && t - r < hT) { i = SMG[b + 5]; e = SMG[b + 6]; }
    while (i < e) {
      b = i * 13; i++; x = SMP[b + 1] - ox; y = SMP[b + 2] - oy; z = SMP[b + 3] - oz; r = SMP[b + 4]; t = x * dx + y * dy + z * dz; x = dx * t - x; y = dy * t - y; z = dz * t - z; q = (x * x + y * y + z * z) / (r * r);
      if (q < 1 && t > 0 && t - r * 0.6 < hT) {
        // (soft where it meets something, and just before the eye)
        a = SMP[b + 8]; k = (hT - t) / r * 0.8 + 0.5; if (k < 1) a = a * k; k = t / r - 0.2; if (k < 0) k = 0; if (k < 1) a = a * k;
        c = SMP[b + 5]; s = SMP[b + 6]; f = 62 / r; u = (x * rX + y * rY + z * rZ) * f; v = (x * uX + y * uY + z * uZ) * f; k = u * c + v * s; v = v * c - u * s;
        // (the smaller pictures for what is small on the screen; between two pixels by chance)
        w = t * pixA * f * (0.7 + nz0 * 0.6); l = 1; if (w > 1) l = 0.5; if (w > 2) l = 0.25; if (w > 4) l = 0.125;
        x = Math.floor((SMP[b + 7] + k) * l + nz0 - 0.5); y = Math.floor((64 - v) * l + nz1 - 0.5); if (x < 0) x = 0; if (y < 0) y = 0;
        w = $GPU_C[smI + Math.floor(87381.34 * (1 - l * l)) + y * 512 * l + x + 1]; m = Math.floor(w / 65536); w = w - m * 65536; n = Math.floor(w / 256); w = w - n * 256;
        m = m / 255; a = a * m; n = n / 120 - 1.0625; w = w / 120 - 1.0625; x = n * c - w * s; y = n * s + w * c; q = 1 - x * x - y * y; z = 0; if (q > 0) z = Math.sqrt(q);
        // the sun on it (it goes round a little), the sky, what glows
        k = (x * smS + y * smU - z * (dx * suX + dy * suY + dz * suZ)) * 0.5 + 0.5; k = k * k * SMP[b + 12] * 0.31831; w = (x * rY + y * uY - z * dy) * 0.5 + 0.5; h = SMP[b + 13] * m; h = h * h; q = SMP[b + 13] * m * 0.55; if (q > 1) q = 1;
        n = t * hzK; M_FOG(n, t, x, y); n = n / (1 + n); l = 1 - n; f = smT * a; smT = smT * (1 - a);
        smR += f * ((SMP[b + 9] * (suR * k + sb1 + (sa1 - sb1) * w) + h * 9) * l + hzR * n); smG += f * ((SMP[b + 10] * (suG * k + sb2 + (sa2 - sb2) * w) + h * (0.8 + 4 * q)) * l + hzG * n); smB += f * ((SMP[b + 11] * (suB * k + sb3 + (sa3 - sb3) * w) + h * q * q * 1.6) * l + hzB * n);
      }
    }
  }
}
// how much of the sun comes through it on the way ox.. dx.. -> smT
function dim() {
  let g = 0, i = 0, e = 0, b = 0, x = 0, y = 0, z = 0, t = 0, q = 0, r = 0;
  smT = 1;
  while (g < NSG && smT > 0.02) {
    b = g * 6; x = SMG[b + 1] - ox; y = SMG[b + 2] - oy; z = SMG[b + 3] - oz; r = SMG[b + 4]; t = x * dx + y * dy + z * dz; i = 0; e = 0; g++; if (x * x + y * y + z * z - t * t < r * r && t + r > 0) { i = SMG[b + 5]; e = SMG[b + 6]; }
    while (i < e) { b = i * 13; i++; x = SMP[b + 1] - ox; y = SMP[b + 2] - oy; z = SMP[b + 3] - oz; r = SMP[b + 4]; t = x * dx + y * dy + z * dz; q = (x * x + y * y + z * z - t * t) / (r * r); if (q < 1 && t > 0) smT = smT * (1 - SMP[b + 8] * (1 - q)); }
  }
}

// ---- where they come from and what becomes of them. PGN groups of PGS places; in each group pfO says which of its places are in use (the first pfN of them), in the order they are drawn
// (the last four: what burns on the field, src/field.js)
const PGN = 34, PGS = 40, FGL = 30;
let pfN = [], pfO = [], pfX = [], pfY = [], pfZ = [], pfU = [], pfV = [], pfW = [], pfR = [], pfA = [], pfL = [], pfK = [], pfS = [], pfC = [], pfD = [], pfE = [], pfI = [], pfG = [], pgO = [], pgD = [], pgT = 0, wiX = 1.2, wiZ = 0.5;
// the kinds: colour (3), how thick, how fast it grows (m/s), how soon the air stops it, how fast it rises (m/s), heat, how long the heat lasts (s), falls (m/s²)
let PFK = [
  0.085, 0.080, 0.075, 0.85, 1.0, 0.7, 2.6, 0, 1, 0,        // 1 burning oil: black smoke
  0.08, 0.07, 0.06, 0.9, 0.35, 1.5, 3.6, 1.5, 0.75, 0,   // 2 flames
  0.55, 0.54, 0.52, 0.55, 1.6, 3.0, 0.5, 0, 1, 0,           // 3 a gun's smoke
  0.34, 0.275, 0.19, 0.42, 1.1, 1.8, 0.2, 0, 1, 0,          // 4 dust
  0.78, 0.79, 0.80, 0.93, 0.8, 1.6, 0.25, 0, 1, 0,          // 5 a smoke screen
  0.10, 0.092, 0.085, 0.95, 2.4, 2.4, 3.4, 2.0, 0.8, 0,    // 6 an explosion: fire, then black smoke
  0.085, 0.064, 0.042, 0.95, 0.9, 0.5, 0, 0, 1, 9.8,        // 7 earth
  0.4, 0.35, 0.3, 1, 3, 4, 0, 3.2, 0.12, 0,                 // 8 a flash
  0.09, 0.12, 0.035, 0.5, 0.5, 1.2, 0, 0, 1, 2.2,           // 9 leaves
  0.76, 0.79, 0.84, 0.36, 1.2, 1.8, 0.1, 0, 1, 0,           // 10 snow that has been whirled up (instead of dust and leaves)
  0.40, 0.365, 0.315, 0.9, 1.5, 1.2, 0.45, 0, 1, 0,         // 11 the dust of walls
];
function puffsClear() { let i = 1; pfN = []; pfO = []; pgO = []; while (i <= PGN) { pfN.push(0); pgO.push(i); if (pgD.length < i) pgD.push(0); i++; } i = 0; while (i < PGN * PGS) { pfO.push(mod(i, PGS) + 1); i++; } while (pfX.length < i) { pfX.push(0); pfY.push(0); pfZ.push(0); pfU.push(0); pfV.push(0); pfW.push(0); pfR.push(0); pfA.push(0); pfL.push(1); pfK.push(1); pfS.push(0); pfC.push(0); pfD.push(0); pfE.push(0); pfI.push(1); pfG.push(1); } while (SMP.length < i * 13) SMP.push(0); while (SMG.length < PGN * 6) SMG.push(0); NSG = 0; }
// an puffs more in group ag, of kind ak, at ax ay az, as apart at most, moving with au av aw (some a third as fast, some faster) and aq any way, ar in radius, for al seconds
// (is there no room: the one that has lived longest goes)
function M_ANY(o) { o = rand(0, 2000) / 1000 - 1; }
function puffs(ag, ak, an, ax, ay, az, as, au, av, aw, aq, ar, al) {
  let g = ag * PGS - PGS, n = 0, p = 0, i = 1, w = 0, c = 1, a = 0, b = ak * 1;
  // (no dust in the rain)
  if (rnK > 0 && ak == 4) c = an + 1; if (snK > 0) { if (ak == 4 || ak == 9) b = 10; }
  while (c <= an) {
    n = pfN[ag]; i = 1; w = 0; c++;
    if (n >= PGS) { while (i <= n) { a = g + pfO[g + i]; if (pfA[a] / pfL[a] >= w) { p = a; w = pfA[a] / pfL[a]; } i++; } } else { n++; pfN[ag] = n; p = g + pfO[g + n]; }
    M_ANY(a); pfX[p] = ax + a * as; pfU[p] = a * aq; M_ANY(a); pfY[p] = ay + a * as; pfV[p] = a * aq; M_ANY(a); pfZ[p] = az + a * as; pfW[p] = a * aq; M_ANY(a); pfR[p] = ar * (1 + a * 0.35); pfG[p] = pfR[p]; pfL[p] = al * (1 + a * 0.25);
    w = 0.85 + rand(-500, 500) / 1000; pfU[p] += au * w; pfV[p] += av * w; pfW[p] += aw * w; pfA[p] = 0; pfK[p] = b * 10 - 10; pfS[p] = rand(0, 360); pfC[p] = rand(0, 3) * 128 + 64; pfI[p] = 0.7;
  }
}
function puffsStep(adt) {
  let dt = adt * 1, g = 1, b = 0, i = 0, n = 0, p = 0, o = 0, k = 0, f = 0;
  while (g <= PGN) {
    b = g * PGS - PGS; n = pfN[g]; i = 1;
    while (i <= n) {
      o = pfO[b + i]; p = b + o; pfA[p] += dt;
      if (pfA[p] >= pfL[p]) { pfO[b + i] = pfO[b + n]; pfO[b + n] = o; n = n - 1; }
      else {
        k = pfK[p]; f = PFK[k + 6] * dt; if (f > 1) f = 1; pfU[p] += (wiX - pfU[p]) * f; pfW[p] += (wiZ - pfW[p]) * f; if (PFK[k + 10] > 0) pfV[p] = pfV[p] - PFK[k + 10] * dt; else pfV[p] += (PFK[k + 7] - pfV[p]) * f;
        pfX[p] += pfU[p] * dt; pfY[p] += pfV[p] * dt; pfZ[p] += pfW[p] * dt; pfR[p] += PFK[k + 5] * dt; pfS[p] += dt * (mod(o, 5) - 2) * 7; i++;
      }
    }
    pfN[g] = n; g++;
  }
}
// into the card's lists: the groups and in each its puffs put in order, the nearest first
function puffsPlace() {
  let g = 0, j = 0, b = 0, i = 0, n = 0, p = 0, o = 0, q = 0, k = 0, x = 0, y = 0, z = 0, x1 = 0, y1 = 0, z1 = 0, x2 = 0, y2 = 0, z2 = 0, r = 0, w = 0, a = 0, s = 0, t = 0, h = 0;
  NSG = 0; smN = 0; pgT++;
  smS = rX * suX + rY * suY + rZ * suZ; smU = uX * suX + uY * suY + uZ * suZ; around(0, 1, 0); sa1 = tR; sa2 = tG; sa3 = tB; around(0, -1, 0); sb1 = tR; sb2 = tG; sb3 = tB;
  // (how far off each group is: its first puff)
  g = 1; while (g <= PGN) { pgD[g] = 1000000000; if (pfN[g] > 0) { p = g * PGS - PGS; p += pfO[p + 1]; x = pfX[p] - cX; y = pfY[p] - cY; z = pfZ[p] - cZ; pgD[g] = x * x + y * y + z * z; } g++; }
  i = 2; while (i <= PGN) { o = pgO[i]; j = i - 1; q = 1; while (q == 1) { q = 0; if (j > 0) { if (pgD[pgO[j]] > pgD[o]) { pgO[j + 1] = pgO[j]; j = j - 1; q = 1; } } } pgO[j + 1] = o; i++; }
  j = 1;
  while (j <= PGN) {
    g = pgO[j]; j++; n = pfN[g]; b = g * PGS - PGS;
    if (n > 0) {
      i = 1; x1 = 1000000; y1 = x1; z1 = x1; x2 = -1000000; y2 = x2; z2 = x2;
      while (i <= n) {
        o = pfO[b + i]; p = b + o; x = pfX[p] - cX; y = pfY[p] - cY; z = pfZ[p] - cZ; w = x * x + y * y + z * z; pfE[p] = w; r = pfR[p];
        x = pfX[p]; y = pfY[p]; z = pfZ[p]; if (x - r < x1) x1 = x - r; if (x + r > x2) x2 = x + r; if (y - r < y1) y1 = y - r; if (y + r > y2) y2 = y + r; if (z - r < z1) z1 = z - r; if (z + r > z2) z2 = z + r;
        // how thick now: it comes quickly, thins out while it grows, goes slowly
        k = pfK[p]; a = pfA[p]; s = 1 - a / pfL[p]; t = a * 9 + 0.35; if (t > 1) t = 1; w = pfG[p] / r; pfD[p] = PFK[k + 4] * t * (0.35 + 0.65 * Math.sqrt(w)) * Math.sqrt(s);
        q = i - 1; h = 1; w = pfE[p]; while (h == 1) { h = 0; if (q > 0) { if (pfE[b + pfO[b + q]] > w) { pfO[b + q + 1] = pfO[b + q]; q = q - 1; h = 1; } } } pfO[b + q + 1] = o; i++;
      }
      // how much sun reaches each through the others (a group at a time, in turns)
      if (mod(pgT + g, 6) == 0) {
        i = 1;
        while (i <= n) {
          p = b + pfO[b + i]; q = 1; s = 0;
          while (q <= n) {
            o = b + pfO[b + q]; x = pfX[o] - pfX[p]; y = pfY[o] - pfY[p]; z = pfZ[o] - pfZ[p]; t = x * suX + y * suY + z * suZ; r = pfR[o];
            if (t > 0) { w = (x * x + y * y + z * z - t * t) / (r * r); if (w < 1) s += (1 - w) * pfD[o]; } q++;
          }
          pfI[p] = 0.06 + 0.94 / (1 + s * s * 1.6 + s * 0.6); i++;
        }
      }
      x = x2 - x1; y = y2 - y1; z = z2 - z1; o = NSG * 6; SMG[o + 1] = (x1 + x2) / 2; SMG[o + 2] = (y1 + y2) / 2; SMG[o + 3] = (z1 + z2) / 2; SMG[o + 5] = smN; r = 0; i = 1;
      while (i <= n) {
        p = b + pfO[b + i]; k = pfK[p]; q = smN * 13; smN++; i++; a = pfA[p] / PFK[k + 9]; w = 0; if (a < 1) w = PFK[k + 8] * (1 - a);
        SMP[q + 1] = pfX[p]; SMP[q + 2] = pfY[p]; SMP[q + 3] = pfZ[p]; SMP[q + 4] = pfR[p]; SMP[q + 5] = cosd(pfS[p]); SMP[q + 6] = sind(pfS[p]); SMP[q + 7] = pfC[p]; SMP[q + 8] = pfD[p]; SMP[q + 9] = PFK[k + 1]; SMP[q + 10] = PFK[k + 2]; SMP[q + 11] = PFK[k + 3]; SMP[q + 12] = pfI[p]; SMP[q + 13] = w;
        x = pfX[p] - SMG[o + 1]; y = pfY[p] - SMG[o + 2]; z = pfZ[p] - SMG[o + 3]; w = Math.sqrt(x * x + y * y + z * z) + pfR[p]; if (w > r) r = w;
      }
      SMG[o + 4] = r; SMG[o + 6] = smN; NSG++;
    }
  }
}

// ---- what the game lets happen
let fxG = 0;
// a group for something new: an empty one, else the next in turn
// (1 .. 16 are the tanks' and the wrecks' own: their dust, their fire)
function fxNew() { let i = 17; while (i <= FGL) { if (pfN[i] == 0) { fxG = i; i = FGL; } else if (i == FGL) { fxG = fxG + 1; if (fxG > FGL || fxG < 17) fxG = 17; } i++; } }
function fxFlash(ax, ay, az, ap) { flX = ax * 1; flY = ay * 1; flZ = az * 1; flP = ap * 1; }
// a tank burning at ax ay az (group ag, adt seconds of it)
function fxBurn(ag, ax, ay, az, adt) {
  if (rand(0, 1000) < adt * 6500) puffs(ag, 1, 1, ax, ay + 0.9, az, 0.5, 0, 2.2, 0, 0.6, 0.8, 7);
  if (rand(0, 1000) < adt * 14000) puffs(ag, 2, 1, ax, ay + 0.15, az, 0.55, 0, 1.8, 0, 0.5, 0.5, 0.8);
}
// an explosion, as large as as (1: a tank's ammunition)
function fxBoom(ax, ay, az, as) { fxNew(); puffs(fxG, 8, 1, ax, ay + as, az, 0, 0, 0, 0, 0, 4.5 * as, 0.09); puffs(fxG, 6, 22, ax, ay + 1.4 * as, az, 1.1 * as, 0, 8 * as, 0, 9 * as, 1.1 * as, 3.6); puffs(fxG, 7, 14, ax, ay + as, az, as, 0, 11 * as, 0, 8 * as, 0.3 * as, 1.8); fxFlash(ax, ay + 2 * as, az, 900 * as); }
// a gun fired: from ax ay az along au av aw (ground ah below), as large as as (1: 88 mm): fire, smoke ahead and to both sides (the brake at the muzzle), the dust under it
function fxShot(ax, ay, az, au, av, aw, ah, as) {
  let k = 9 * as; fxNew(); puffs(fxG, 8, 3, ax + au * 0.6 * as, ay + av * 0.6 * as, az + aw * 0.6 * as, 0.15, au * 9, av * 9, aw * 9, 0, 0.8 * as, 0.1); puffs(fxG, 8, 2, ax + au * 1.9 * as, ay + av * 1.9 * as, az + aw * 1.9 * as, 0.25, au * 9, av * 9, aw * 9, 0, 0.55 * as, 0.09);
  puffs(fxG, 3, 9, ax, ay, az, 0.2, au * 15 * as, av * 15 * as, aw * 15 * as, 1.5, 0.42 * as, 1.5); puffs(fxG, 3, 4, ax, ay, az, 0.1, aw * k, 0, 0 - au * k, 1.5, 0.4 * as, 1.2); puffs(fxG, 3, 4, ax, ay, az, 0.1, 0 - aw * k, 0, au * k, 1.5, 0.4 * as, 1.2);
  puffs(fxG, 4, 12, ax + au * 2, ay - ah + 0.4, az + aw * 2, 1.6, au * 3, 0.9, aw * 3, 4 * as, 0.6 * as, 2.4); fxFlash(ax + au, ay + av, az + aw, 260 * as);
}
// a shell into the ground
function fxEarth(ax, ay, az, as) { fxNew(); puffs(fxG, 8, 1, ax, ay + 0.3, az, 0, 0, 0, 0, 0, 1.5 * as, 0.08); puffs(fxG, 7, 24, ax, ay + 0.4, az, 0.4 * as, 0, 11 * as, 0, 2.2 * as, 0.5 * as, 2); puffs(fxG, 4, 14, ax, ay + 0.6 * as, az, as, 0, 2.6 * as, 0, 4 * as, 0.9 * as, 3.6); fxFlash(ax, ay + as, az, 160 * as); }
// a shell of guns that stand far off: a column of earth and black smoke, dust round its foot
function fxHeavy(ax, ay, az, as) {
  fxNew(); puffs(fxG, 8, 1, ax, ay + 0.5, az, 0, 0, 0, 0, 0, 3 * as, 0.09); puffs(fxG, 7, 20, ax, ay + 0.6, az, 0.9 * as, 0, 16 * as, 0, 4.4 * as, 0.8 * as, 2.8); puffs(fxG, 4, 9, ax, ay + 0.8, az, 1.6 * as, 0, 1.6, 0, 8 * as, 1.5 * as, 5.5); puffs(fxG, 1, 10, ax, ay + 1.6, az, 1.3 * as, 0, 7 * as, 0, 2.6 * as, 1.3 * as, 6.5); fxFlash(ax, ay + 1, az, 420 * as);
}
// a bomb: a flash, a little fire, black smoke; earth as high as a church, dust that rolls away over the ground
function fxBomb(ax, ay, az) {
  fxNew(); puffs(fxG, 8, 2, ax, ay + 1, az, 0.6, 0, 0, 0, 0, 6, 0.1); puffs(fxG, 6, 8, ax, ay + 2, az, 1.6, 0, 9, 0, 7, 1.7, 2.4); puffs(fxG, 7, 30, ax, ay + 0.8, az, 1.6, 0, 23, 0, 6.5, 0.8, 3.6);
  fxNew(); puffs(fxG, 4, 20, ax, ay + 1, az, 2.5, 0, 2.4, 0, 13, 2.2, 6.5); puffs(fxG, 1, 14, ax, ay + 3, az, 2.5, 0, 9, 0, 3, 2.2, 8); fxFlash(ax, ay + 3, az, 1500);
}
// behind a track that runs with av m/s: adt seconds of it
function fxDust(ag, ax, ay, az, av, adt) { let v = Math.abs(av); if (rand(0, 1000) < adt * v * (1100 - 550 * dsK)) puffs(ag, 4, 1, ax, ay + 0.3 + 0.3 * dsK, az, 0.3, 0, 0.8 + 0.5 * dsK, 0, 0.8, 0.5 + 0.5 * dsK, 1.7 + 0.12 * v + (0.5 + 0.12 * v) * dsK); }
// a smoke screen: one pot of it
function fxScreen(ax, ay, az) { fxNew(); puffs(fxG, 5, 30, ax, ay + 1, az, 0.8, 0, 1.5, 0, 6, 1.4, 17); }
