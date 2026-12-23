// ============================================================
// Reading the game's data (tools/codec.mjs has written it): the texts PKS, 8000 letters each after a P.
// Everything comes in the order in which load.js asks for it.
// ============================================================
let PKO = [], pkC = 0, pkR = TOP, pkT = 1, pkQ = 2, pkI = 0;
function pkNext() {
  pkC = pkC * RADIX + indexOf(PKA, charAt(PKS[pkT], pkQ)) - 1; pkQ++;
  if (pkQ > LETTERS + 1) { pkQ = 2; pkT++; }
}
function pkOpen() {
  let i = 0;
  while (i < 6) { pkNext(); i++; }
}
// room for n more odds; -> the place of the first
function odds(an) {
  let n = an * 1, p = PKO.length + 1;
  while (n > 0) { PKO.push(2048); n--; }
  return p;
}
// one choice: 0 or 1
function M_BIT(o, C) {
  pC = C; pP = PKO[pC]; pB = Math.floor(pkR / 4096) * pP;
  if (pkC < pB) { pkR = pB; PKO[pC] = pP + Math.floor((4096 - pP) / 24); o = 0; }
  else { pkC = pkC - pB; pkR = pkR - pB; PKO[pC] = pP - Math.floor(pP / 24); o = 1; }
  while (pkR < LOWEST) { pkR = pkR * RADIX; pkNext(); }
}
function pkBit(ac) {
  let c = ac * 1, r = 0;
  M_BIT(r, c);
  return r;
}
// a whole number >= 0
function rdN(ac) {
  let c = ac * 1, e = 0, b = 1, k = 0, v = 1;
  while (b == 1) { M_BIT(b, c + e); e += b; }
  k = e - 1;
  if (k >= 0) { M_BIT(b, c + 21 + e); v = 2 + b; k--; }
  while (k >= 4) { M_BIT(b, c + 46); v = v * 2 + b; k--; }
  while (k >= 0) { M_BIT(b, c + 42 + k); v = v * 2 + b; k--; }
  return v - 1;
}
// a signed one
function rdS(ac) {
  let c = ac * 1, v = rdN(c), b = 0;
  if (v > 0) { M_BIT(b, c + 47); if (b == 1) v = 0 - v; }
  return v;
}
// ---- a picture of one channel -> PLN[aoff + 1 ..] (w x h)
let PLN = [], PQ = [], PDC = [], PRS = [], PT = [], PS2 = [], plC = 0, plW = 0, plH = 0, plY = 0, plO = 0;
let ZIG = [], COS = [], BND = [];
function planeStart(ac, aw, ah, aq, aslope, aoff) {
  let i = 1, z = 0, u = 0, n = aw * ah;
  plO = aoff * 1;
  plC = ac * 1; plW = aw * 1; plH = ah * 1; plY = 0;
  if (ZIG.length == 0) {
    let s = 0, x = 0;
    while (s < 15) { i = 0; while (i <= s) { if (mod(s, 2) == 1) { u = s - i; z = i; } else { u = i; z = s - i; } if (u < 8 && z < 8) ZIG.push(z * 8 + u); i++; } s++; }
    u = 0;
    while (u < 8) { x = 0; while (x < 8) { if (u == 0) COS.push(Math.sqrt(0.125)); else COS.push(0.5 * cosd((2 * x + 1) * u * 11.25)); x++; } u++; }
    i = 0;
    while (i < 64) { z = 5; if (i < 36) z = 4; if (i < 21) z = 3; if (i < 10) z = 2; if (i < 6) z = 1; if (i < 3) z = 0; BND.push(z); PQ.push(0); PT.push(0); PS2.push(0); i++; }
  }
  i = 1;
  while (i <= 64) { z = ZIG[i]; u = mod(z, 8); PQ[i] = aq * (1 + aslope * (u + (z - u) / 8)); i++; }
  while (PLN.length < plO + n) PLN.push(0);
  i = 1; n = n / 64;
  while (PDC.length < n) { PDC.push(0); PRS.push(0); }
}
// the next row of squares
function planeRow() {
  let bw = plW / 8, bx = 0, b = plY * bw + 1, L = 0, U = 0, C = 0, p = 0, near = 0, r = 0, i = 0, more = 0, run = 0, big = 0, bit = 0, v = 0, S = plC + 1008, E = plC + 1200, z = 0, top = 0, y = 0, x = 0, u = 0, m = 0, pa = 0, o = 0, wide = 0, m2 = 0, m3 = 0, m4 = 0, a = 0;
  while (bx < bw) {
    L = 0;
    if (bx > 0) L = PDC[b - 1]; else if (plY > 0) L = PDC[b - bw];
    p = L; near = 0;
    if (bx > 0) near = Math.abs(PRS[b - 1]);
    if (plY > 0) { r = Math.abs(PRS[b - bw]); if (r > near) near = r; }
    if (bx > 0 && plY > 0) {
      U = PDC[b - bw]; C = PDC[b - bw - 1]; p = L + U - C;
      if (L > U) { if (p < U) p = U; if (p > L) p = L; } else { if (p < L) p = L; if (p > U) p = U; }
    }
    i = plC; if (near > 0) i = plC + 48; if (near > 3) i = plC + 96;
    r = rdS(i); PRS[b] = r; p = p + r * PQ[1]; PDC[b] = p;
    M_BIT(more, E);
    if (more == 0) {
      // a square of one shade
      m = p * COS[1] * COS[1]; pa = plO + plY * 8 * plW + bx * 8 + 1; y = 0;
      while (y < 8) { x = 0; while (x < 8) { PLN[pa + x] = m; x++; } pa += plW; y++; }
    } else {
      i = 1; while (i <= 64) { PT[i] = 0; i++; }
      PT[1] = p; i = 1; run = 0; big = 0; top = 0; wide = 0;
      while (more == 1) {
        M_BIT(bit, S + 3 * i + run);
        if (bit == 1) {
          v = rdN(plC + 48 * (3 + 3 * BND[i + 1] + big)) + 1;
          M_BIT(bit, plC + 191);
          big = 0; if (v > 1) big = 1; if (v > 2) big = 2;
          run = 2; z = ZIG[i + 1]; if (bit == 1) v = 0 - v;
          PT[z + 1] = v * PQ[i + 1];
          u = mod(z, 8); if (u > wide) wide = u;
          u = (z - u) / 8; if (u > top) top = u;
          if (i < 63) M_BIT(more, E + i); else more = 0;
        } else if (run > 0) run--;
        i++;
      }
      // the columns, then the rows (only as far as there is something)
      u = 1;
      while (u <= wide + 1) {
        y = 0;
        while (y < 4) {
          // (the even and the odd ones: row y and row 7 - y at once)
          m = 0; m2 = 0; v = 0;
          while (v <= top) { m += PT[v * 8 + u] * COS[v * 8 + y + 1]; v += 2; }
          v = 1;
          while (v <= top) { m2 += PT[v * 8 + u] * COS[v * 8 + y + 1]; v += 2; }
          PS2[y * 8 + u] = m + m2; PS2[(7 - y) * 8 + u] = m - m2;
          y++;
        }
        u++;
      }
      y = 0; pa = plO + plY * 8 * plW + bx * 8 + 1;
      while (y < 8) {
        x = 0; o = y * 8 + 1;
        while (x < 4) {
          m = 0; m2 = 0; u = 0;
          while (u <= wide) { m += PS2[o + u] * COS[u * 8 + x + 1]; u += 2; }
          u = 1;
          while (u <= wide) { m2 += PS2[o + u] * COS[u * 8 + x + 1]; u += 2; }
          PLN[pa + x] = m + m2; PLN[pa + 7 - x] = m - m2;
          x++;
        }
        pa += plW; y++;
      }
    }
    b++; bx++;
  }
  plY++;
}
