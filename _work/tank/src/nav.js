// ============================================================
// What the tanks know of the land: its trees (they fall when they are driven over), how high the leaves stand (who sees whom), the ways to the places that matter.
// ============================================================
// for every record of the map's things: 1 if it is a tree that lies on the ground (src/trace.js), the next tree in the same square of 8 m; the first tree of every square (256 x 256)
let TRF = [], NVN = [], NVH = [];
// how high the leaves stand (m, squares of 4 m, 512 x 512); what it takes to cross a square of 8 m (0: nobody can); how far it is from every square to where each crew wants to go, one after the other (65536 each)
let CVR = [], NVC = [], FLD = [];
let nvS = 0, nvD = 0, nvX = 0, nvZ = 0, nvL = 0;
// ---- all of it, a step at a time; nvS 9: done
function navMake() {
  let i = 0, n = 0, a = 0, x = 0, z = 0, c = 0;
  if (nvS == 0) {
    TRF = []; NVN = []; NVH = []; CVR = []; NVC = []; FLD = []; while (i < 65536) { NVH.push(0); NVC.push(18); i++; } i = 0; while (i < 262144) { CVR.push(0); i++; }
    n = $GPU_T.length / 10 - trA; i = 0;
    while (i < n) {
      i++; TRF.push(0); NVN.push(0); a = (trA + i) * 10 - 10; x = $GPU_T[a + 1] - 100000; z = $GPU_T[a + 3];
      if (x > 8 && z > 8 && x < 2040 && z < 2040) { c = Math.floor(z / 8) * 256 + Math.floor(x / 8) + 1; NVN[i] = NVH[c]; NVH[c] = i; leaves(x, z, $GPU_T[a + 4] * 0.65, $GPU_T[a + 5] * 0.85, 0); }
    }
    nvS = 1;
  } else { navCost(); nvS = 9; }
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
    x = BLK[b + 1]; z = BLK[b + 2]; e = BLK[b + 3] + BLK[b + 4] + 8; co = cosd(BLK[b + 5]); si = sind(BLK[b + 5]); i0 = Math.floor((x - e) / 8); i1 = Math.floor((x + e) / 8); j = Math.floor((z - e) / 8); j1 = Math.floor((z + e) / 8); if (i0 < 0) i0 = 0; if (j < 0) j = 0; if (i1 > 255) i1 = 255; if (j1 > 255) j1 = 255;
    while (j <= j1) {
      i = i0; while (i <= i1) { u = i * 8 + 4 - x; v = j * 8 + 4 - z; q = Math.abs(u * co + v * si) - BLK[b + 3]; v = Math.abs(v * co - u * si) - BLK[b + 4]; if (q < 0) q = 0; if (v < 0) v = 0; q = Math.sqrt(q * q + v * v); c = j * 256 + i + 1; r = 3; if (NVC[c] < 11) r = 2; if (q < r) NVC[c] = 0; else if (q < 7 && NVC[c] > 0) NVC[c] += 12; i++; }
      j++;
    }
    b += 6;
  }
}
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
        if (TRF[n] == 0) {
          a = (trA + n) * 10 - 10; u = $GPU_T[a + 1] - 100000 - x; v = $GPU_T[a + 3] - z; w = u * s + v * d; u = Math.abs(u * d - v * s);
          if (u < TKS[k + 32] + 0.35 && w < TKS[k + 30] + 0.6 && w > TKS[k + 31] - 0.3) {
            TRF[n] = 1; w = $GPU_T[a + 5]; x += 0; leaves($GPU_T[a + 1] - 100000, $GPU_T[a + 3], 1.5, 0, 1); if (w > 6) { UVL[c] = UVL[c] * 0.6; UPV[c] += 0.12; } else UVL[c] = UVL[c] * 0.96;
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
// ---- does a at (ax ay az) see b at (bx by bz)? Leaves (more than aq m of them on the way), houses, tanks and the ground hide it -> 1 or 0
let svR = 0;
function sees(ax, ay, az, bx, by, bz, aq) {
  let u = bx - ax, v = by - ay, w = bz - az, l = Math.sqrt(u * u + v * v + w * w), t = 8, h = 0, x = 0, z = 0, y = 0, i = 0;
  u = u / l; v = v / l; w = w / l; svR = 1;
  while (t < l - 5 && svR == 1) {
    x = ax + u * t; z = az + w * t; y = CVR[Math.floor(z / 4) * 512 + Math.floor(x / 4) + 1]; if (y > 0) { i = Math.floor(z / 2 + 0.5) * 1024 + Math.floor(x / 2 + 0.5) + 1; if (ay + v * t - $GPU_H[i] < y) h += 4; if (h > aq) svR = 0; } t += 4;
  }
  if (svR == 1 && l > 12) { ox = ax + u * 5; oy = ay + v * 5; oz = az + w * 5; dx = u; dy = v; dz = w; noTr = 1; anyH = 1; trace(l - 10); noTr = 0; anyH = 0; if (hK > 0) svR = 0; }
}
