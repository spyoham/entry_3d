// ============================================================
// What the tanks know of the land: its trees (they fall when they are driven over), how high the leaves stand (who sees whom), the ways to the places that matter.
// ============================================================
// for every record of the map's things: more than 0 if it is a tree that lies on the ground (which way + 1, degrees; src/trace.js) or a triangle that is gone (1), and a 0 at the end, there or not: see src/main.js, picture(); the next tree in the same square of 8 m; the first tree of every square (256 x 256)
let $GPU_L = [], NVN = [], NVH = [];
// (how many; 1: some have changed)
let lyN = 0, lyQ = 0;
// which of them have fallen or been broken in this battle
let FEL = [];
// (how much of a kind's picture is wide enough with leaves to hide something: bake/trees.mjs)
let TRL2 = [0.5884, 0.65, 0.65, 0.65, 0.528, 0.65];
// how high the leaves stand (m, squares of 4 m, 512 x 512); what it takes to cross a square of 8 m (0: nobody can); how far it is from every square to where each crew wants to go, one after the other (65536 each)
let CVR = [], NVC = [], FLD = [];
// the houses and walls near a square of 32 m (64 x 64): the first place in the list, for each place which one (its first number in BLK) and the next place; for the little map: one dot (x z) for every square that has a house
let BKH = [], BKI = [], BKN = [], HSE = [];
let nvS = 0, nvD = 0, nvX = 0, nvZ = 0, nvL = 0;
// ---- all of it, a step at a time; nvS 9: done
function navMake() {
  let i = 0, n = 0, a = 0, x = 0, z = 0, c = 0, d = 0;
  if (nvS == 0) {
    $GPU_L = []; FEL = []; NVN = []; NVH = []; CVR = []; NVC = []; FLD = []; while (i < 65536) { NVH.push(0); NVC.push(18); i++; } i = 0; while (i < 262144) { CVR.push(0); i++; }
    n = $GPU_T.length / 10 - trA; i = 0;
    while (i < n) {
      // (what is left of a house is there from the beginning, but gone as long as the house stands)
      i++; c = 0; a = (trA + i) * 10 - 10; x = $GPU_T[a + 1] - 100000; z = $GPU_T[a + 3]; if ($GPU_T[a + 10] >= 10000) { c = 1; x += 100000 + ($GPU_T[a + 4] + $GPU_T[a + 7]) / 3; z += ($GPU_T[a + 6] + $GPU_T[a + 9]) / 3; } $GPU_L.push(c); NVN.push(0);
      if (x > 8 && z > 8 && x < 2040 && z < 2040) { d = c * 1; c = Math.floor(z / 8) * 256 + Math.floor(x / 8) + 1; NVN[i] = NVH[c]; NVH[c] = i; if (d == 0) leaves(x, z, $GPU_T[a + 4] * TRL2[$GPU_T[a + 6] + 1], $GPU_T[a + 5] * 0.85, 0); }
    }
    $GPU_L.push(0); lyN = n * 1; lyQ = 1; nvS = 1;
  } else { navCost(); near(); while (FLD.length < 655360) FLD.push(0); nvS = 9; }
}
// (from the last to the first, so that they are gone through in the order of the list; a tank reaches 8 m)
function near() {
  let b = BLK.length - 6, i = 0, i0 = 0, i1 = 0, j = 0, j1 = 0, e = 0, c = 0;
  BKH = []; BKI = []; BKN = []; HSE = []; while (i < 4096) { BKH.push(0); i++; }
  while (b >= 0) {
    if (BLK[b + 4] > 1.5) { c = Math.floor(BLK[b + 2] / 32) * 64 + Math.floor(BLK[b + 1] / 32) + 1; if (c > 0 && c < 4097) { if (BKH[c] < 65536) BKH[c] += 65536; } }
    e = BLK[b + 3] + BLK[b + 4] + 8; i0 = Math.floor((BLK[b + 1] - e) / 32); i1 = Math.floor((BLK[b + 1] + e) / 32); j = Math.floor((BLK[b + 2] - e) / 32); j1 = Math.floor((BLK[b + 2] + e) / 32); if (i0 < 0) i0 = 0; if (j < 0) j = 0; if (i1 > 63) i1 = 63; if (j1 > 63) j1 = 63;
    while (j <= j1) { i = i0 * 1; while (i <= i1) { c = j * 64 + i + 1; BKI.push(b); e = mod(BKH[c], 65536); BKN.push(e); BKH[c] += BKI.length - e; i++; } j++; }
    b -= 6;
  }
  c = 0; while (c < 4096) { c++; if (BKH[c] > 65535) { BKH[c] -= 65536; HSE.push(mod(c - 1, 64) * 32 + 16); HSE.push(Math.floor((c - 1) / 64) * 32 + 16); } }
}
// leaves ah high within ar of ax az (agone 1: there are none any more)
function leaves(ax, az, ar, ah, agone) {
  let u = Math.floor((ax - ar) / 4), u1 = Math.floor((ax + ar) / 4), v = Math.floor((az - ar) / 4), v1 = Math.floor((az + ar) / 4), c = 0;
  while (v <= v1) { u = Math.floor((ax - ar) / 4); while (u <= u1) { if (u >= 0 && v >= 0 && u < 512 && v < 512) { c = v * 512 + u + 1; if (agone == 1) CVR[c] = 0; else if (CVR[c] < ah) CVR[c] = ah * 1; } u++; } v++; }
}
function navCost() {
  let i = 0, j = 0, c = 0, q = 0, k = 0, r = 0, n = 0, h = 0, b = 0, x = 0, z = 0, e = 0, co = 0, si = 0, u = 0, v = 0, i0 = 0, i1 = 0, j1 = 0;
  // roads are quick, slopes and hedges slow
  while (j < 256) {
    i = 0;
    while (i < 256) {
      c = j * 256 + i + 1; q = (j * 4 + 1) * 1024 + i * 4 + 2; n = 0; r = 0; while (n < 4) { k = $GPU_I[q + mod(n, 2) * 2 + Math.floor(n / 2) * 2048]; k = Math.floor(k / 4096); k = k - Math.floor(k / 64) * 64; if (k > r) r = k; n++; }
      if (r > 30) NVC[c] = 10; if (NVH[c] > 0) NVC[c] += 9; q = q - 1025; h = Math.abs($GPU_H[q + 4] - $GPU_H[q]); k = 0; if (j < 255) k = Math.abs($GPU_H[q + 4096] - $GPU_H[q]); if (k > h) h = k; if (h > 1.8) NVC[c] += h * 8; if (h > 3.8) NVC[c] = 0; if (i < 2 || j < 2 || i > 253 || j > 253) NVC[c] = 0; i++;
    }
    j++;
  }
  // houses and walls
  while (b < BLK.length) {
    // (poles and posts are in nobody's way)
    x = BLK[b + 1]; z = BLK[b + 2]; e = BLK[b + 3] + BLK[b + 4] + 8; if (BLK[b + 4] < 0.15) e = -99; co = cosd(BLK[b + 5]); si = sind(BLK[b + 5]); i0 = Math.floor((x - e) / 8); i1 = Math.floor((x + e) / 8); j = Math.floor((z - e) / 8); j1 = Math.floor((z + e) / 8); if (i0 < 0) i0 = 0; if (j < 0) j = 0; if (i1 > 255) i1 = 255; if (j1 > 255) j1 = 255;
    while (j <= j1) {
      i = i0; while (i <= i1) { u = i * 8 + 4 - x; v = j * 8 + 4 - z; q = Math.abs(u * co + v * si) - BLK[b + 3]; v = Math.abs(v * co - u * si) - BLK[b + 4]; if (q < 0) q = 0; if (v < 0) v = 0; q = Math.sqrt(q * q + v * v); c = j * 256 + i + 1; r = 3; if (NVC[c] < 11) r = 2; if (q < r) NVC[c] = 0; else if (q < 7 && NVC[c] > 0) NVC[c] += 12; i++; }
      j++;
    }
    b += 6;
  }
}
// (nobody knows the way yet)
function navFill(ak) { let i = ak * 65536, n = ak * 65536 + 65536; while (i < n) { i++; FLD[i] = 1000000; } }
function navSweep(ak, ad) {
  let b = ak * 65536, d = ad * 1, j = 0, i = 0, c = 0, w = 0, f = 0, g = 0, h = 0, n = 0, e = 65279;
  c = b + 258; if (d < 0) c = b + e; e = d * 256;
  while (n < 65021) {
    w = NVC[c - b];
    if (w > 0) {
      f = FLD[c]; g = FLD[c - d]; h = FLD[c - e]; if (h < g) g = h; h = FLD[c + d]; if (h < g) g = h; h = FLD[c + e]; if (h < g) g = h; g += w; if (g < f - 0.01) { f = g; nvD++; FLD[c] = f; }
      g = FLD[c - e - d]; h = FLD[c - e + d]; if (h < g) g = h; h = FLD[c + e - d]; if (h < g) g = h; h = FLD[c + e + d]; if (h < g) g = h; g += w * 1.414; if (g < f - 0.01) { nvD++; FLD[c] = g; }
    }
    c += d; n++;
  }
}
// ---- from ax az on the way to goal ak (0 ..): the place an squares on -> nvX nvZ, how far it still is -> nvL
function navNext(ak, ax, az, an) {
  let b = ak * 65536, i = Math.floor(ax / 8), j = Math.floor(az / 8), n = 0, k = 0, c = 0, g = 0, q = 0, p = 0;
  nvL = FLD[b + j * 256 + i + 1];
  while (n < an) {
    c = b + j * 256 + i + 1; g = FLD[c]; q = 4; k = 0;
    while (k < 9) { p = Math.floor(k / 3); p = FLD[c + (p - 1) * 256 + k - p * 3 - 1]; if (p < g) { g = p; q = k; } k++; }
    k = Math.floor(q / 3); i += q - k * 3 - 1; j += k - 1; n++; if (q == 4) n = an * 1;
  }
  nvX = i * 8 + 4; nvZ = j * 8 + 4;
}
// ---- the trees under tank ac fall; a large one costs it some of its speed
function crush(ac) {
  let c = ac * 1, k = TNK[c] * SPN - SPN, x = TPX[c], z = TPZ[c], i0 = Math.floor((x - 5) / 8), i = 0, i1 = Math.floor((x + 5) / 8), j = Math.floor((z - 5) / 8), j1 = Math.floor((z + 5) / 8), n = 0, a = 0, u = 0, v = 0, s = sind(UHD[c]), d = cosd(UHD[c]), w = 0;
  while (j <= j1) {
    i = i0;
    while (i <= i1) {
      n = 0; if (i >= 0 && j >= 0 && i < 256 && j < 256) n = NVH[j * 256 + i + 1];
      while (n > 0) {
        a = (trA + n) * 10 - 10; if ($GPU_L[n] == 0 && $GPU_T[a + 1] < 90000) piece(c, n, s, d); else if ($GPU_L[n] == 0) {
          u = $GPU_T[a + 1] - 100000 - x; v = $GPU_T[a + 3] - z; w = u * s + v * d; u = Math.abs(u * d - v * s);
          if (u < TKS[k + 32] + 0.35 && w < TKS[k + 30] + 0.6 && w > TKS[k + 31] - 0.3) {
            $GPU_L[n] = Math.floor(UHD[c] + 361); lyQ = 1; FEL.push(n); w = $GPU_T[a + 5]; x += 0; leaves($GPU_T[a + 1] - 100000, $GPU_T[a + 3], 1.5, 0, 1); if (w > 6) { UVL[c] = UVL[c] * 0.6; UPV[c] += 0.12; } else UVL[c] = UVL[c] * 0.96;
            // (leaves fly)
            if (Math.abs($GPU_T[a + 1] - 100000 - cX) + Math.abs($GPU_T[a + 3] - cZ) < 160) { puffs(c, 9, 3, $GPU_T[a + 1] - 100000, $GPU_T[a + 2] + 0.4 + w * 0.2, $GPU_T[a + 3], 0.4 + w * 0.12, 0, 0.8, 0, 1.2, 0.5 + w * 0.06, 1.3); sndTree(c, w); }
          }
        }
        n = NVN[n];
      }
      i++;
    }
    j++;
  }
}
// a wall of a fallen house under tank ac (its bow: as, ad): that piece is ground down if it is higher than 0.75 m; the stones on the floor stay, the tank sinks into them
function piece(ac, an, as, ad) {
  let c = ac * 1, a = (trA + an) * 10 - 10, k = TNK[c] * SPN - SPN, x = $GPU_T[a + 1] + ($GPU_T[a + 4] + $GPU_T[a + 7]) / 3, z = $GPU_T[a + 3] + ($GPU_T[a + 6] + $GPU_T[a + 9]) / 3, u = x - TPX[c], v = z - TPZ[c], w = u * as + v * ad, y = 0, h = 0, p = 0, q = 0; u = Math.abs(u * ad - v * as);
  if (u < TKS[k + 32] + 0.2 && w < TKS[k + 30] + 0.3 && w > TKS[k + 31] - 0.2) {
    // (how high it reaches; what lies flat and is large is the floor)
    h = $GPU_T[a + 5]; if ($GPU_T[a + 8] > h) h = $GPU_T[a + 8]; if (h < 0) h = 0; y = gUp(x, z); h += $GPU_T[a + 2] - y; y += 0.6;
    u = Math.abs($GPU_T[a + 6] * $GPU_T[a + 7] - $GPU_T[a + 4] * $GPU_T[a + 9]); p = $GPU_T[a + 5] * $GPU_T[a + 9] - $GPU_T[a + 6] * $GPU_T[a + 8]; q = $GPU_T[a + 4] * $GPU_T[a + 8] - $GPU_T[a + 5] * $GPU_T[a + 7]; if (u > 2 && u * u > p * p + q * q) h -= 0.65;
  }
  if (h > 0.75) {
    $GPU_L[an] = 1; lyQ = 1; UVL[c] = UVL[c] * 0.965; UPV[c] += 0.02;
    if (rand(0, 3) == 0 && Math.abs(TPX[c] - cX) + Math.abs(TPZ[c] - cZ) < 200) { puffs(c, 11, 2, $GPU_T[a + 1], y, $GPU_T[a + 3], 0.6, 0, 0.5, 0, 1.2, 0.7, 2.6); puffs(c, 7, 2, $GPU_T[a + 1], y, $GPU_T[a + 3], 0.5, 0, 1.5, 0, 1.6, 0.14, 1); if (sdK <= 0) { sdK = 0.9; sndBreak(TPX[c], TPZ[c], 0.3); } }
  }
}
// ---- house ag goes: what reaches higher than ah of it (0: all), then it is in nobody's way any more
function houseGone(ag, ah) {
  let i = 0, b = 0, y = 0;
  while (i < BLG.length) { i++; if (BLG[i] == ag) { b = i * 6 - 6; y = -9999; if (ah > 0) y = gUp(BLK[b + 1], BLK[b + 2]) + BLK[b + 6] * ah; gone(BLK[b + 1], y, BLK[b + 2], BLK[b + 3] + 0.6, BLK[b + 4] + 0.6, cosd(BLK[b + 5]), sind(BLK[b + 5])); if (ah == 0) BLK[b + 3] -= 1000; } }
}
// what is left of it is there from now on
function ruins(ag) { let i = 0, n = lyN * 1, a = 0, m = (10 + ag) * 1000; while (i < n) { i++; a = (trA + i) * 10; if ($GPU_T[a] >= m && $GPU_T[a] < m + 1000) { $GPU_L[i] = 0; lyQ = 1; FEL.push(0 - i); } } }
// ---- a charge at ax az: the trees within ar of it lie down, away from it
function blown(ax, az, ar) {
  let x = ax * 1, z = az * 1, r = ar * 1, i0 = Math.floor((x - r) / 8), i = 0, i1 = Math.floor((x + r) / 8), j = Math.floor((z - r) / 8), j1 = Math.floor((z + r) / 8), n = 0, a = 0, u = 0, v = 0, m = 0;
  while (j <= j1) {
    i = i0 * 1;
    while (i <= i1) {
      n = 0; if (i >= 0 && j >= 0 && i < 256 && j < 256) n = NVH[j * 256 + i + 1];
      while (n > 0) {
        a = (trA + n) * 10 - 10;
        if ($GPU_L[n] == 0 && $GPU_T[a + 1] > 90000) { u = $GPU_T[a + 1] - 100000 - x; v = $GPU_T[a + 3] - z; if (u * u + v * v < r * r) { $GPU_L[n] = Math.floor(wrap(ang(u, v)) + 361); lyQ = 1; FEL.push(n); leaves($GPU_T[a + 1] - 100000, $GPU_T[a + 3], 1.5, 0, 1); m++; if (m < 7) puffs(fxG, 9, 3, x + u, $GPU_T[a + 2] + $GPU_T[a + 5] * 0.4, z + v, $GPU_T[a + 4], 0, 1.5, 0, 2.5, 0.8, 1.6); } }
        n = NVN[n];
      }
      i++;
    }
    j++;
  }
}
// ---- the triangles in the upright box round ax az (half sizes ahx ahz, turned) that reach higher than ay are gone: nobody sees or meets them any more (src/trace.js; src/shell.js breaks())
function gone(ax, ay, az, ahx, ahz, aco, asi) {
  let i = 0, n = lyN * 1, a = 0, p = 0, q = 0, h = 0, e = ahx + ahz;
  while (i < n) {
    i++; a = (trA + i) * 10 - 10; p = $GPU_T[a + 1] + ($GPU_T[a + 4] + $GPU_T[a + 7]) / 3 - ax;
    if (Math.abs(p) < e && $GPU_L[i] == 0) { q = $GPU_T[a + 3] + ($GPU_T[a + 6] + $GPU_T[a + 9]) / 3 - az; if (Math.abs(p * aco + q * asi) < ahx && Math.abs(q * aco - p * asi) < ahz) { h = $GPU_T[a + 5]; if ($GPU_T[a + 8] > h) h = $GPU_T[a + 8]; if (h < 0) h = 0; if ($GPU_T[a + 2] + h > ay) { $GPU_L[i] = 1; lyQ = 1; if ($GPU_T[a + 10] < 10000) FEL.push(i); } } }
  }
}
// ---- does a at (ax ay az) see b at (bx by bz)? Leaves (more than aq m of them on the way), houses, tanks and the ground hide it -> 1 or 0
// (svF: how much the fog hinders who looks: 1 eyes, a fifth for a thermal sight)
let svR = 0, svF = 1;
function sees(ax, ay, az, bx, by, bz, aq) {
  let u = bx - ax, v = by - ay, w = bz - az, l = Math.sqrt(u * u + v * v + w * w), t = 8, h = 0, x = 0, z = 0, y = 0, i = 0;
  u = u / l; v = v / l; w = w / l; svR = 1;
  h = l * hzK; if (fgK > 0) { x = l * v / fgH; if (Math.abs(x) < 0.001) x = 0.001; y = (ay - fgY) / fgH; if (y < -1) y = -1; if (y > 12) y = 12; h += fgK * ex(0 - y) * l * (1 - ex(0 - x)) / x; } if (h * svF > 3.1) svR = 0; h = 0;
  while (t < l - 5 && svR == 1) {
    x = ax + u * t; z = az + w * t; y = CVR[Math.floor(z / 4) * 512 + Math.floor(x / 4) + 1]; if (y > 0) { i = Math.floor(z / 2 + 0.5) * 1024 + Math.floor(x / 2 + 0.5) + 1; if (ay + v * t - $GPU_H[i] < y) h += 4; if (h > aq) svR = 0; } t += 4;
  }
  if (svR == 1 && l > 12) { ox = ax + u * 5; oy = ay + v * 5; oz = az + w * 5; dx = u; dy = v; dz = w; noTr = 1; anyH = 1; trace(l - 10); noTr = 0; anyH = 0; if (hK > 0) svR = 0; }
}
