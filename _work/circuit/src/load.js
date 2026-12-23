// ============================================================
// The game's data, from the texts into the lists. Lists whose names begin with $GPU are only sent to the graphics card once
// (the accelerator's v1.13): the maps and meshes are millions of numbers.
// ============================================================
// the ground: 1024 x 1024 heights every 2 m; then, for the ray's march, how high it is at most within 1, 2, 4 ... squares of them; the same for
// the land beyond, 512 x 512 every 32 m
let $GPU_H = [];
// which way it faces there: (nx, nz) in 12 bits each
let $GPU_N = [];
// for every 2 m: the nearest point of the circuit's middle line (NOLINE: none within 26 m) + 4096 (64 how much of the ground is sand + how much is paved, 0 .. 63)
let $GPU_I = [];
// the pictures' colours (the roots of the light, 8 bits each), every picture followed by its halves
let $GPU_C = [];
// (the same of the things on the circuits, the ground and the land beyond)
let $GPU_M = [];
// the bumps of the three kinds of ground, 512 x 512 each with their halves: (nx, nz) in 8 bits each
let $GPU_D = [];
// trees: how full (8 bits), which way it faces (5, 5), the sky's light (6)
let $GPU_F = [];
// boxes: two in one record of 14 (min x y z, max x y z of the one, of the other, then where each leads: a record of this list, or -(8 first + count))
let $GPU_B = [];
// triangles: a corner, the two sides from there, the material + 1000 what the ray does with it; and trees: 100000 + x, y, z, half its width, height, kind, side
let $GPU_T = [];
// their corners' directions with the sky's light (3), places in the picture (6)
let $GPU_A = [];
// the circuit's middle line, TKN numbers a point: x, z, tx, tz, y, bank, bend, then packed: the edges, what lies along them, the strips outside; the groove
let $GPU_K = [];
// (what the processor needs of it, unpacked)
let LEL = [], LER = [], LKL = [], LKR = [], LTL = [], LTR = [], LGR = [];
// the walls: x0, z0, x1, z1
let WLL = [];
let IMB = [], MRT = [];
let ldJ = 1, ldS = 0, ldR = 0, ldDone = 0, ldA = 0, ldB = 0, ldC = 0, ldD = 0, ldE = 0, ldF = 0, ldW = 0, ldH = 0, ldG = 0;
let LL = [], VX = [], VY = [], VZ = [], VN = [], VU = [], VV = [], LS = [], SHP = [], STB = [], PFI = [], TMP = [];

function clip8(av) {
  let v = Math.floor(av + 0.5);
  if (v < 0) v = 0;
  if (v > 255) v = 255;
  return v;
}
// ---- the text ap (1 what all circuits share, then one for each) from its beginning: its jobs, its letters, odds that know nothing yet
function ldBegin(ap) {
  let n = NODDS, p = ap * 1;
  PKO = []; while (n > 0) { PKO.push(2048); n--; }
  pkC = 0; pkR = TOP; pkT = PKP[p]; pkQ = 2; ldP = p; ldJ = JBS[p]; ldS = 0; ldR = 0; ldDone = 0; pkOpen();
}
let ldP = 1;
// ---- one step of the job ldJ (JB: 9 numbers each)
function loadStep() {
  let b = 9 * ldJ - 9, k = JB[b + 1];
  if (k == 1) ldLine(JB[b + 3], JB[b + 8]);
  if (k == 2) ldOne(JB[b + 2], JB[b + 3], JB[b + 4], JB[b + 5], JB[b + 7], JB[b + 8]);
  if (k == 3) ldImage(b);
  if (k == 4) ldBump(b);
  if (k == 5) ldTree(b);
  if (k == 6) ldMesh(b);
  if (k == 7) ldWalls(JB[b + 3], JB[b + 8]);
  if (k == 8) ldGround();
  if (k == 9) ldParts(JB[b + 2], JB[b + 4], JB[b + 8]);
  if (k == 10) ldTrees(JB[b + 2], JB[b + 8]);
  if (k == 11) ldTree2();
  if (k == 12) ldClear();
  if (k == 0) ldDone = 1;
}
function ldNext() { ldJ++; ldS = 0; ldR = 0; }

// ---- the middle line
function ldLine(an, ac) {
  let n = an * 1, c = ac * 1, i = 0, j = 0, v = 0, x = 0, z = 0, l = 0, k = 0;
  if (ldS == 0) {
    while (i < 24) { LL.push(0); i++; }
    i = 0;
    while (i < n) {
      j = 1;
      while (j <= 12) {
        v = rdS(c + 48 * (j - 1)); x = LL[j];
        if (j <= 5) v = v + 2 * x - LL[12 + j]; else v = v + x;
        // (the first two points: there is nothing before them)
        if (i == 0) LL[12 + j] = v; else LL[12 + j] = x;
        if (i == 0 && j <= 5) LL[12 + j] = v;
        LL[j] = v; TMP.push(v);
        j++;
      }
      i++;
    }
    ldS = 1;
  } else {
    // (which way it goes: from the point before to the next)
    while (i < n) {
      j = 12 * mod(i + 1, n); k = 12 * mod(i + n - 1, n);
      x = TMP[j + 1] - TMP[k + 1]; z = TMP[j + 2] - TMP[k + 2]; l = Math.sqrt(x * x + z * z); j = 12 * i;
      $GPU_K.push(TMP[j + 1] / 100); $GPU_K.push(TMP[j + 2] / 100); $GPU_K.push(x / l); $GPU_K.push(z / l); $GPU_K.push(TMP[j + 3] / 1000); $GPU_K.push(TMP[j + 4] / 10000); $GPU_K.push(TMP[j + 5] / 100000);
      LEL.push(TMP[j + 6] / 100); LER.push(TMP[j + 7] / 100); LGR.push(TMP[j + 8] / 100); LKL.push(TMP[j + 9]); LKR.push(TMP[j + 10]); LTL.push(TMP[j + 11] / 100); LTR.push(TMP[j + 12] / 100);
      $GPU_K.push(TMP[j + 6] * 4096 + TMP[j + 7]); $GPU_K.push(TMP[j + 11] * 4096 + TMP[j + 12]); $GPU_K.push(TMP[j + 9] * 4 + TMP[j + 10]); $GPU_K.push(TMP[j + 8] / 100);
      i++;
    }
    TMP = []; ldNext();
  }
}
// ---- pictures of one number: 0 the heights, 1 the heights beyond, 2 paved, 3 sand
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
    ldR += 8;
    if (ldR >= h) ldNext();
  }
}
// ---- a picture in colour, then its halves
function ldImage(ab) {
  let b = ab * 1, w = JB[b + 3], h = JB[b + 4], i = 0, j = 0, x = 0, l = 0, p = 0, q = 0, o = 0, e = 0, r2 = 0, b2 = 0, g2 = 0, v1 = 0, v2 = 0;
  if (ldS == 0) { ldF = $GPU_C.length; if (JB[b + 2] == 1) IMB.push(0 - 1 - $GPU_M.length); else IMB.push(ldF); planeStart(JB[b + 8], w, h, JB[b + 5], JB[b + 7], 0); ldS = 1; }
  else if (ldS == 1) { planeRow(); if (plY >= h / 8) { ldS = 2; planeStart(JB[b + 9], w / 2, h / 2, JB[b + 6], JB[b + 7] / (1 + JB[b + 2]), w * h); } }
  else if (ldS == 2) { planeRow(); if (plY >= h / 16) { ldS = 3; planeStart(JB[b + 9], w / 2, h / 2, JB[b + 6], JB[b + 7] / (1 + JB[b + 2]), w * h * 1.25); } }
  else if (ldS == 3) { planeRow(); if (plY >= h / 16) { ldS = 4; ldR = 0; } }
  else if (ldS == 4) {
    e = 0;
    while (e < 8) {
      i = ldR * w + 1; j = w * h + Math.floor(ldR / 2) * w / 2 + 1; o = w * h / 4; x = 0;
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
    if (ldW < 2 || ldH < 2) { if (JB[b + 2] == 1) { ldS = 6; ldR = 0; } else ldNext(); }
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
// ---- a mesh: the tree's shape, then its triangles in the tree's order with their corners as they come; then the boxes, from the leaves up
function ldMesh(ab) {
  let b = ab * 1, ns = JB[b + 3], np = JB[b + 4], sc = 1 / JB[b + 6], n = 0, i = 0, k = 0, m = 0, j = 0, c = 0, x0 = 0, y0 = 0, z0 = 0, t = 0, a = 0, l = 0;
  if (ldS == 0) {
    SHP = []; VX = []; VY = []; VZ = []; VN = []; VU = []; VV = []; LS = []; STB = []; PFI = [];
    while (i < 16) { LS.push(0); i++; }
    ldA = $GPU_T.length / 10; ldB = $GPU_B.length / 14; ldM = 0; ldS = 1; ldR = 0; ldE = 0;
    MRT.push(ldB + 1);
  } else if (ldS == 1) {
    n = 0;
    while (n < 4000 && ldR < ns) {
      k = rdN(cS); SHP.push(k); n++; ldR++;
      if (k == 0) { i = 0; while (i < 14) { $GPU_B.push(0); i++; } PFI.push(ldE); }
      else { PFI.push(ldE); ldE += k; }
    }
    if (ldR >= ns) { ldS = 2; ldR = 0; }
  } else if (ldS == 2) {
    n = 0;
    while (n < 600 && ldR < np) {
      ldM += rdS(cM);
      k = 0;
      while (k < 3) {
        j = rdN(cI + 48 * k);
        if (j == 0) {
          c = cV; if (k > 0) c = cV + 384;
          i = 1; while (i <= 8) { LS[i] = LS[i] + rdS(c + 48 * (i - 1)); i++; }
          VX.push(LS[1] * sc); VY.push(LS[2] * sc); VZ.push(LS[3] * sc); VN.push((LS[8] * 256 + LS[4]) * 256 + LS[5]); VU.push(LS[6]); VV.push(LS[7]); j = VX.length;
        } else j = VX.length + 1 - j;
        if (k == 0) t = j; if (k == 1) a = j;
        k++;
      }
      x0 = VX[t]; y0 = VY[t]; z0 = VZ[t]; m = 256; if (sc < 0.005) m = 1024;
      $GPU_T.push(x0); $GPU_T.push(y0); $GPU_T.push(z0); $GPU_T.push(VX[a] - x0); $GPU_T.push(VY[a] - y0); $GPU_T.push(VZ[a] - z0); $GPU_T.push(VX[j] - x0); $GPU_T.push(VY[j] - y0); $GPU_T.push(VZ[j] - z0);
      k = MT[16 * ldM - 15]; if (k != 2 && k != 4) k = 0;
      $GPU_T.push(ldM + 1000 * k);
      $GPU_A.push(VN[t]); $GPU_A.push(VN[a]); $GPU_A.push(VN[j]); $GPU_A.push(VU[t] / m); $GPU_A.push(VV[t] / m); $GPU_A.push(VU[a] / m); $GPU_A.push(VV[a] / m); $GPU_A.push(VU[j] / m); $GPU_A.push(VV[j] / m);
      ldR++; n++;
    }
    if (ldR >= np) { ldS = 3; ldR = ns; ldE = $GPU_B.length / 14; }
  } else {
    n = 0;
    while (n < 2000 && ldR > 0) {
      k = SHP[ldR];
      if (k > 0) {
        // a leaf: the box round its triangles goes onto the pile, with where it leads
        i = 0; j = STB.length;
        while (i < 3) { STB.push(1000000); i++; } i = 0;
        while (i < 3) { STB.push(-1000000); i++; }
        m = 0;
        while (m < k) {
          a = (ldA + PFI[ldR] + m) * 10; i = 1;
          while (i <= 3) {
            c = $GPU_T[a + i]; x0 = c; y0 = c; t = c + $GPU_T[a + 3 + i]; if (t < x0) x0 = t; if (t > y0) y0 = t; t = c + $GPU_T[a + 6 + i]; if (t < x0) x0 = t; if (t > y0) y0 = t;
            if (x0 < STB[j + i]) STB[j + i] = x0; if (y0 > STB[j + 3 + i]) STB[j + 3 + i] = y0;
            i++;
          }
          m++;
        }
        STB.push(0 - ((ldA + PFI[ldR]) * 8 + k));
      } else {
        // an inner one: the left one lies on top, the right one below it
        ldE = ldE - 1; j = STB.length - 14; a = ldE * 14; i = 1;
        while (i <= 6) { x0 = STB[j + 7 + i]; y0 = STB[j + i]; $GPU_B[a + i] = x0; $GPU_B[a + 6 + i] = y0; if (i <= 3) { if (x0 < y0) STB[j + i] = x0; } else if (x0 > y0) STB[j + i] = x0; i++; }
        $GPU_B[a + 13] = STB[j + 14]; $GPU_B[a + 14] = STB[j + 7];
        STB[j + 7] = ldE + 1; i = 0;
        while (i < 7) { STB.removeAt(STB.length); i++; }
      }
      ldR = ldR - 1; n++;
    }
    if (ldR <= 0) ldNext();
  }
}
let ldM = 0;
function ldWalls(an, ac) {
  let n = an * 1, c = ac * 1, i = 0, x = 0, z = 0, a = 0, b = 0;
  while (i < n) { x = a + rdS(c); z = b + rdS(c + 48); WLL.push(x / 100); WLL.push(z / 100); a = x + rdS(c + 96); b = z + rdS(c + 144); WLL.push(a / 100); WLL.push(b / 100); i++; }
  ldNext();
}

// ---- the ground: its asphalt laid as the middle line says (even across, smooth along), the nearest point of the line for every place,
// the highest places for the ray's march, the directions
function ldGround() {
  let n = 0, i = 0, j = 0, k = 0, x = 0, z = 0, i0 = 0, i1 = 0, j0 = 0, j1 = 0, d = 0, q = 0, a = 0, b = 0, c = 0, la = 0, al = 0, y = 0, f = 0, e = 0, w = 0, h = 0, m = 0, l = 0, u = 0;
  if (ldS == 0) {
    n = 0;
    while (n < 40000 && TMP.length < 1048576) { TMP.push(676); $GPU_I.push(NOLINE); n++; }
    if (TMP.length >= 1048576) { ldS = 1; ldR = 0; }
  } else if (ldS == 1) {
    n = 0;
    while (n < 60 && ldR < NLINE) {
      x = $GPU_K[ldR * TKN + 1] / 2; z = $GPU_K[ldR * TKN + 2] / 2; i0 = Math.ceil(x - 13); i1 = Math.floor(x + 13); j = Math.ceil(z - 13); j1 = Math.floor(z + 13);
      while (j <= j1) {
        i = i0; q = j * 1024 + i + 1;
        while (i <= i1) { d = 4 * ((i - x) * (i - x) + (j - z) * (j - z)); if (d < TMP[q]) { TMP[q] = d; $GPU_I[q] = ldR; } i++; q++; }
        j++;
      }
      ldR++; n++;
    }
    if (ldR >= NLINE) { ldS = 2; ldR = 0; TMP = []; }
  } else if (ldS == 2) {
    n = 0;
    while (n < 16) {
      j = ldR; i = 0; q = j * 1024 + 1; w = Math.floor(j / 2) * 512 + 1;
      while (i < 1024) {
        k = $GPU_I[q];
        if (k < NOLINE) {
          c = k * TKN; x = 2 * i - $GPU_K[c + 1]; z = 2 * j - $GPU_K[c + 2]; al = x * $GPU_K[c + 3] + z * $GPU_K[c + 4]; la = z * $GPU_K[c + 3] - x * $GPU_K[c + 4];
          m = k + 1; if (al < 0) m = k - 1; if (m < 0) m = NLINE - 1; if (m >= NLINE) m = 0;
          f = Math.abs(al) / LSTEP; if (f > 1) f = 1; a = m * TKN;
          d = la - LER[k + 1] - (LER[m + 1] - LER[k + 1]) * f; e = 0 - la - LEL[k + 1] - (LEL[m + 1] - LEL[k + 1]) * f; if (e > d) d = e;
          y = $GPU_K[c + 5] + ($GPU_K[a + 5] - $GPU_K[c + 5]) * f + ($GPU_K[c + 6] + ($GPU_K[a + 6] - $GPU_K[c + 6]) * f) * la;
          d = (d - 2) / 6; if (d < 0) d = 0; if (d > 1) d = 1; d = d * d * (3 - 2 * d);
          $GPU_H[q] = $GPU_H[q] * d + y * (1 - d);
        }
        a = VX[w + Math.floor(i / 2)] / 4; b = VY[w + Math.floor(i / 2)] / 4; if (a < 0) a = 0; if (a > 63) a = 63; if (b < 0) b = 0; if (b > 63) b = 63;
        $GPU_I[q] = (Math.floor(b) * 64 + Math.floor(a)) * 4096 + k;
        i++; q++;
      }
      ldR++; n++;
    }
    if (ldR >= 1024) { ldS = 3; ldR = 0; ldW = 1024; ldA = 0; VX = []; VY = []; }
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
