// ============================================================
// The game's data, from the texts into the lists (as ../circuit/src/load.js, without what only a circuit has). Lists whose names begin with $GPU are only sent to the graphics card once
// (the accelerator's v1.13): the maps and meshes are millions of numbers.
// ============================================================
// the ground: 1024 x 1024 heights every 2 m; then, for the ray's march, how high it is at most within 1, 2, 4 ... squares of them; the same for the land beyond, 512 x 512 every 32 m
let $GPU_H = [];
// which way it faces there: (nx, nz) in 12 bits each
let $GPU_N = [];
// for every 2 m: 4096 (64 how much of the ground is bare earth + how much is road, 0 .. 63) + how high what grows there stands (0 .. 255, half centimetres)
let $GPU_I = [];
// the pictures' colours (the roots of the light, 8 bits each), every picture followed by its halves; the same of the things on the maps, the ground and the land beyond
let $GPU_C = [], $GPU_M = [];
// the bumps of the four kinds of ground and of the tanks, 512 x 512 each with their halves: (nx, nz) in 8 bits each
let $GPU_D = [];
// trees: how full (8 bits), which way it faces (5, 5), the sky's light (6)
let $GPU_F = [];
// boxes: two in one record of 14 (min x y z, max x y z of the one, of the other, then where each leads: a record of this list, or -(8 first + count))
let $GPU_B = [];
// triangles: a corner, the two sides from there, the material + 1000 what the ray does with it; and trees: 100000 + x, y, z, half its width, height, kind, side
let $GPU_T = [];
// their corners' directions with the sky's light (3), places in the picture (6); a tank's: how much armour it is (mm), the part's number
let $GPU_A = [];
let IMB = [];
let ldJ = 1, ldS = 0, ldR = 0, ldDone = 0, ldA = 0, ldC = 0, ldF = 0, ldW = 0, ldH = 0;
let VX = [], VY = [], VG = [], LS = [];

function clip8(av) {
  let v = Math.floor(av + 0.5);
  if (v < 0) v = 0;
  if (v > 255) v = 255;
  return v;
}
// ---- the text ap (1 what all share; then one for the tanks of every era; two for every map: its ground, what stands on it) from its beginning: its jobs, its letters, odds that know nothing yet
function ldBegin(ap) {
  let n = NODDS, p = ap * 1;
  PKO = []; while (n > 0) { PKO.push(2048); n--; }
  pkC = 0; pkR = TOP; pkT = PKP[p]; pkQ = 2; ldP = p; ldJ = JBS[p]; ldS = 0; ldR = 0; ldDone = 0; pkOpen();
}
let ldP = 1;
// ---- one step of the job ldJ (JB: 9 numbers each)
function loadStep() {
  let b = 9 * ldJ - 9, k = JB[b + 1];
  if (k == 2) ldOne(JB[b + 2], JB[b + 3], JB[b + 4], JB[b + 5], JB[b + 7], JB[b + 8]);
  if (k == 3) ldImage(b);
  if (k == 4) ldBump(b);
  if (k == 5) ldTree(b);
  if (k == 6) ldMesh(b);
  if (k == 7) ldBlocks(JB[b + 2], JB[b + 8]);
  if (k == 8) ldGround();
  if (k == 9) ldParts(JB[b + 2], JB[b + 8]);
  if (k == 10) ldTrees(JB[b + 2], JB[b + 8]);
  if (k == 11) ldTree2();
  if (k == 12) ldClear(JB[b + 2]);
  if (k == 13) ldWay(JB[b + 2], JB[b + 8]);
  if (k == 0) ldDone = 1;
}
function ldNext() { ldJ++; ldS = 0; ldR = 0; }

// ---- pictures of one number: 0 the heights, 1 the heights beyond, 2 road, 3 bare earth, 4 what grows
function ldOne(aw, aW, aH, aq, aslope, ac) {
  let w = aW * 1, h = aH * 1, i = 0, n = 0;
  if (ldS == 0) { planeStart(ac * 1, w, h, aq * 1, aslope * 1, 0); ldS = 1; }
  else if (ldS == 1) { planeRow(); if (plY >= h / 8) { ldS = 2; ldR = 0; } }
  else {
    i = ldR * w + 1; n = i + w * 8;
    if (aw == 0) { while (i < n) { $GPU_H.push(PLN[i]); i++; } }
    if (aw == 1) { while (i < n) { LS.push(PLN[i]); i++; } }
    if (aw == 2) { while (i < n) { VX.push(PLN[i]); i++; } }
    if (aw == 3) { while (i < n) { VY.push(PLN[i]); i++; } }
    if (aw == 4) { while (i < n) { VG.push(PLN[i]); i++; } }
    ldR += 8;
    if (ldR >= h) ldNext();
  }
}
// ---- a picture in colour, then its halves (kind 0: its colours half as fine as its light, 1: for the other list, 2: three planes that have nothing to do with each other, all as fine as the picture)
function ldImage(ab) {
  let b = ab * 1, w = JB[b + 3], h = JB[b + 4], i = 0, j = 0, x = 0, l = 0, p = 0, q = 0, o = 0, e = 0, r2 = 0, b2 = 0, g2 = 0, v1 = 0, v2 = 0, t = JB[b + 2], d = 2, m = 1.25, s = JB[b + 7] / (1 + t);
  if (t == 2) { d = 1; m = 2; s = JB[b + 7]; }
  if (ldS == 0) { ldF = $GPU_C.length; if (JB[b + 2] == 1) IMB.push(0 - 1 - $GPU_M.length); else IMB.push(ldF); planeStart(JB[b + 8], w, h, JB[b + 5], JB[b + 7], 0); ldS = 1; }
  else if (ldS == 1) { planeRow(); if (plY >= h / 8) { ldS = 2; planeStart(JB[b + 9], w / d, h / d, JB[b + 6], s, w * h); } }
  else if (ldS == 2) { planeRow(); if (plY >= h / 8 / d) { ldS = 3; planeStart(JB[b + 9], w / d, h / d, JB[b + 6], s, w * h * m); } }
  else if (ldS == 3) { planeRow(); if (plY >= h / 8 / d) { ldS = 4; ldR = 0; } }
  else if (ldS == 4) {
    e = 0;
    while (e < 8) {
      i = ldR * w + 1; x = 0; o = w * h;
      while (x < w && t == 2) { $GPU_C.push((clip8(PLN[i]) * 256 + clip8(PLN[i + o])) * 256 + clip8(PLN[i + 2 * o])); i++; x++; }
      j = w * h + Math.floor(ldR / 2) * w / 2 + 1; o = w * h / 4;
      while (x < w) {
        // (two pixels share their Cb and Cr)
        b2 = PLN[j]; r2 = PLN[j + o]; g2 = 0 - 0.50937 * r2 - 0.194208 * b2;
        l = PLN[i]; $GPU_C.push((clip8(l + r2) * 256 + clip8(l + g2)) * 256 + clip8(l + b2));
        l = PLN[i + 1]; $GPU_C.push((clip8(l + r2) * 256 + clip8(l + g2)) * 256 + clip8(l + b2));
        i += 2; j++; x += 2;
      }
      ldR++; e++;
    }
    if (ldR >= h) { ldS = 5; ldR = 0; ldW = w / 2; ldH = h / 2; ldA = ldF; }
  } else if (ldS == 6) {
    // (one for the other list: it moves there)
    e = 0; while (e < 20000 && ldF + ldR < $GPU_C.length) { ldR++; $GPU_M.push($GPU_C[ldF + ldR]); e++; }
    if (ldF + ldR >= $GPU_C.length) { ldS = 7; }
  } else if (ldS == 7) {
    e = 0; while (e < 40000 && $GPU_C.length > ldF) { $GPU_C.removeAt($GPU_C.length); e++; }
    if ($GPU_C.length <= ldF) ldNext();
  } else {
    if (ldW < 2 || ldH < 2) { if (t == 1) { ldS = 6; ldR = 0; } else ldNext(); }
    else {
      // (the next half: from the list itself)
      e = 0;
      while (e < 8 && ldR < ldH) {
        i = ldA + ldR * 4 * ldW + 1; j = i + 2 * ldW; x = 0;
        while (x < ldW) {
          v1 = $GPU_C[i]; v2 = $GPU_C[i + 1]; p = $GPU_C[j]; q = $GPU_C[j + 1];
          r2 = Math.floor(v1 / 65536) + Math.floor(v2 / 65536) + Math.floor(p / 65536) + Math.floor(q / 65536);
          g2 = Math.floor(v1 / 256) + Math.floor(v2 / 256) + Math.floor(p / 256) + Math.floor(q / 256) - 256 * r2;
          b2 = v1 + v2 + p + q - 65536 * r2 - 256 * g2;
          $GPU_C.push((Math.floor(r2 / 4 + 0.5) * 256 + Math.floor(g2 / 4 + 0.5)) * 256 + Math.floor(b2 / 4 + 0.5));
          i += 2; j += 2; x++;
        }
        ldR++; e++;
      }
      if (ldR >= ldH) { ldA = ldA + 4 * ldW * ldH; ldW = ldW / 2; ldH = ldH / 2; ldR = 0; }
    }
  }
}
// ---- the bumps of a kind of ground
function ldBump(ab) {
  let b = ab * 1, i = 0, n = 0, x = 0, j = 0, a = 0, c = 0, s = 0;
  if (ldS == 0) { ldC = $GPU_D.length; planeStart(JB[b + 8], 512, 512, JB[b + 5], JB[b + 7], 0); ldS = 1; }
  else if (ldS == 1) { planeRow(); if (plY >= 64) { ldS = 2; planeStart(JB[b + 8], 512, 512, JB[b + 5], JB[b + 7], 262144); } }
  else if (ldS == 2) { planeRow(); if (plY >= 64) { ldS = 3; ldR = 0; } }
  else if (ldS == 3) {
    i = ldR + 1; n = i + 8192;
    while (i < n) { $GPU_D.push(clip8(PLN[i]) * 256 + clip8(PLN[i + 262144])); i++; }
    ldR += 8192;
    if (ldR >= 262144) { ldS = 4; ldW = 256; ldA = ldC; ldR = 0; }
  } else if (ldW < 2) ldNext();
  else {
    while (ldR < ldW) {
      i = ldA + ldR * 4 * ldW + 1; j = i + 2 * ldW; x = 0;
      while (x < ldW) {
        s = $GPU_D[i] + $GPU_D[i + 1] + $GPU_D[j] + $GPU_D[j + 1]; a = Math.floor($GPU_D[i] / 256) + Math.floor($GPU_D[i + 1] / 256) + Math.floor($GPU_D[j] / 256) + Math.floor($GPU_D[j + 1] / 256); c = s - a * 256;
        $GPU_D.push(Math.floor(a / 4 + 0.5) * 256 + Math.floor(c / 4 + 0.5));
        i += 2; j += 2; x++;
      }
      ldR++;
    }
    ldA = ldA + 4 * ldW * ldW; ldW = ldW / 2; ldR = 0;
  }
}
// ---- what the trees' pictures hold besides their colour: 2048 x 256, eight sides of 256
function ldTree(ab) {
  let b = ab * 1, i = 0, n = 0, j = 0, x = 0, a = 0, q = 0, s = 0, v = 0, k = 0, p = 0, a1 = 0, a2 = 0, a3 = 0, a4 = 0, w = 0;
  if (ldS < 8) {
    if (mod(ldS, 2) == 0) { q = JB[b + 6]; if (ldS == 0 || ldS == 6) q = JB[b + 5]; planeStart(JB[b + 8], 2048, 256, q, JB[b + 7], ldS / 2 * 524288); ldS++; }
    else { planeRow(); if (plY >= 32) ldS++; }
    if (ldS == 8) { ldR = 0; ldC = $GPU_F.length; }
  } else if (ldS == 8) {
    i = ldR + 1; n = i + 8192;
    while (i < n) {
      $GPU_F.push(((clip8(PLN[i]) * 32 + Math.floor(clip8(PLN[i + 524288]) / 8)) * 32 + Math.floor(clip8(PLN[i + 1048576]) / 8)) * 64 + Math.floor(clip8(PLN[i + 1572864]) / 4));
      i++;
    }
    ldR += 8192;
    if (ldR >= 524288) { ldS = 9; ldW = 1024; ldH = 128; ldA = ldC; ldR = 0; }
  } else if (ldH < 2) ldNext();
  else {
    // (the way it faces and its light: those of the fuller pixels count more)
    n = 0;
    while (n < 8 && ldR < ldH) {
      i = ldA + ldR * 4 * ldW + 1; j = i + 2 * ldW; x = 0;
      while (x < ldW) {
        k = 0; a = 0; a1 = 0; a2 = 0; a3 = 0;
        while (k < 4) {
          p = i + mod(k, 2); if (k > 1) p = p + 2 * ldW;
          v = $GPU_F[p]; w = Math.floor(v / 65536); s = v - w * 65536; a += w; w += 0.01;
          q = Math.floor(s / 2048); a1 += q * w; s = s - q * 2048; q = Math.floor(s / 64); a2 += q * w; a3 += (s - q * 64) * w; k++;
        }
        a4 = a + 0.04;
        $GPU_F.push(((Math.floor(a / 4 + 0.5) * 32 + Math.floor(a1 / a4 + 0.5)) * 32 + Math.floor(a2 / a4 + 0.5)) * 64 + Math.floor(a3 / a4 + 0.5));
        i += 2; x++;
      }
      ldR++; n++;
    }
    if (ldR >= ldH) { ldA = ldA + 4 * ldW * ldH; ldW = ldW / 2; ldH = ldH / 2; ldR = 0; }
  }
}
// ---- what stands in a tank's way, 6 numbers each: middle x z, half its length and width (m), which way it lies (degrees), how high (m)
// (and, one each: which of the houses that can fall it belongs to, 0 none)
let BLK = [], BLG = [];
function ldBlocks(an, ac) {
  let n = an * 1, c = ac * 1, i = 0, k = 0, x = 0, z = 0;
  while (i < n) { x += rdS(c); z += rdS(c + 48); BLK.push(x / 100); BLK.push(z / 100); BLK.push(rdN(c + 96) / 100); BLK.push(rdN(c + 144) / 100); BLK.push(rdS(c + 192) / 10); BLK.push(rdN(c + 240) / 10); BLG.push(rdN(c + 288)); i++; }
  ldNext();
}
// ---- the ground: the highest places for the ray's march, the directions
function ldGround() {
  let n = 0, i = 0, j = 0, k = 0, x = 0, z = 0, i0 = 0, i1 = 0, j0 = 0, j1 = 0, d = 0, q = 0, a = 0, b = 0, c = 0, la = 0, al = 0, y = 0, f = 0, e = 0, w = 0, h = 0, m = 0, l = 0, u = 0;
  if (ldS == 0) {
    // what the ground is and how high what grows there: a number for every 2 m
    n = 0;
    while (n < 40000 && ldR < 1048576) { ldR++; n++; a = VX[ldR] / 4; b = VY[ldR] / 4; c = VG[ldR]; if (a < 0) a = 0; if (a > 63) a = 63; if (b < 0) b = 0; if (b > 63) b = 63; if (c < 6) c = 0; if (c > 255) c = 255; $GPU_I.push((Math.floor(b) * 64 + Math.floor(a)) * 4096 + Math.floor(c)); }
    if (ldR >= 1048576) { ldS = 3; ldR = 0; ldW = 1024; ldA = 0; VX = []; VY = []; VG = []; }
  } else if (ldS == 3 || ldS == 6) {
    // how high at most: squares of 1, then 2, 4 ...: (ldG: how many heights a side) 
    n = 0; w = 1024; if (ldS == 6) w = 512;
    while (n < 24 && ldR < ldW) {
      if (ldW == w) {
        i = 0; q = ldA + ldR * w + 1; k = w; if (ldR == w - 1) k = 0;
        while (i < w) {
          y = $GPU_H[q]; if ($GPU_H[q + k] > y) y = $GPU_H[q + k];
          if (i < w - 1) { if ($GPU_H[q + 1] > y) y = $GPU_H[q + 1]; if ($GPU_H[q + k + 1] > y) y = $GPU_H[q + k + 1]; }
          $GPU_H.push(y); i++; q++;
        }
      } else {
        i = 0; q = ldC + ldR * 4 * ldW + 1; k = 2 * ldW;
        while (i < ldW) { y = $GPU_H[q]; if ($GPU_H[q + 1] > y) y = $GPU_H[q + 1]; if ($GPU_H[q + k] > y) y = $GPU_H[q + k]; if ($GPU_H[q + k + 1] > y) y = $GPU_H[q + k + 1]; $GPU_H.push(y); i++; q += 2; }
      }
      ldR++; n++;
    }
    if (ldR >= ldW) {
      ldR = 0;
      if (ldW == w) ldC = ldA + w * w; else ldC = ldC + 4 * ldW * ldW;
      ldW = ldW / 2;
      if (ldW < 1) ldS++;
    }
  } else if (ldS == 4) {
    n = 0;
    while (n < 65536) { n++; $GPU_H.push(LS[ldR + n]); }
    ldR += 65536;
    if (ldR >= 262144) { ldS = 5; LS = []; }
  } else if (ldS == 5) { ldS = 6; ldR = 0; ldW = 512; ldA = $GPU_H.length - 262144; }
  else {
    // the directions: inner, then beyond
    n = 0; w = 1024; h = 0; d = 4; if (ldS == 8) { w = 512; h = ldA; d = 64; }
    while (n < 16) {
      j = ldR; i = 0;
      while (i < w) {
        i0 = i - 1; i1 = i + 1; j0 = j - 1; j1 = j + 1; if (i0 < 0) i0 = 0; if (j0 < 0) j0 = 0; if (i1 >= w) i1 = w - 1; if (j1 >= w) j1 = w - 1;
        x = ($GPU_H[h + j * w + i0 + 1] - $GPU_H[h + j * w + i1 + 1]) / d; z = ($GPU_H[h + j0 * w + i + 1] - $GPU_H[h + j1 * w + i + 1]) / d; l = 1 / Math.sqrt(x * x + z * z + 1);
        $GPU_N.push(Math.floor((x * l + 1) * 2047.5 + 0.5) * 4096 + Math.floor((z * l + 1) * 2047.5 + 0.5));
        i++;
      }
      ldR++; n++;
    }
    if (ldR >= w) { ldR = 0; ldS++; if (ldS == 9) ldNext(); }
  }
}
