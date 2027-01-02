// ============================================================
// What is written over the picture (each line a clone of the work's one object, a text box), and what is drawn over it with the brush by one clone more.
// ============================================================
// the lines: text, x, y, size, -1 begins at x, 0 is in the middle of it, 1 ends there, colour; TV goes up with every change
// (TXW: how wide it came out)
let TX = [], TXX = [], TXY = [], TXS = [], TXA = [], TXC = [], TV = [], TXW = [];
// (1 .. 26 what each picture needs; 27 .. 43 the menu's lines; 44 .. 48 the countries beside the tanks, 49 .. 52 what the other lines of the menu are)
// (53 .. 57 what brought points, SP, the aeroplane; 58 .. 64 the player's card, in the title and in the result)
const NTX = 64;
let main$me = 0, main$seen = -1, main$sz = 13;
function txInit() { let i = 0; while (i < NTX) { TX.push('~'); TXX.push(0); TXY.push(0); TXS.push(9); TXA.push(0); TXC.push('#ffffff'); TV.push(0); TXW.push(0); i++; } }
function tx(ai, atext, ax, ay, asize, aalign, acol) {
  let i = ai * 1;
  if (TX[i] != atext || TXS[i] != asize || TXC[i] != acol || TXX[i] != ax || TXY[i] != ay) { TX[i] = atext; TXX[i] = ax * 1; TXY[i] = ay * 1; TXS[i] = asize * 1; TXA[i] = aalign * 1; TXC[i] = acol; TV[i] += 1; }
}
function txOff(afrom, ato) { let i = afrom * 1; while (i <= ato) { if (TX[i] != '~') { TX[i] = '~'; TV[i] += 1; } i++; } }
on('clone', 'main', function () {
  let s = 0;
  if (main$me > NTX) { hide(); fillStart(); fillStop(); for (;;) hudDraw(); }
  for (;;) {
    if (TV[main$me] != main$seen) {
      main$seen = TV[main$me];
      if (TX[main$me] == '~' || TX[main$me] == '') hide();
      else {
        write(TX[main$me]); textColorHex(TXC[main$me]); s = TXS[main$me]; setSize(selfSize() * s / main$sz); main$sz = s;
        s = selfSize() - s * 0.577; TXW[main$me] = s * 2; goto(TXX[main$me] - TXA[main$me] * s, TXY[main$me]); show();
      }
    }
  }
});
// ---- the brush: its colour, how thick, how transparent (0 .. 100)
function pen(acol, aw, aalpha) { penUp(); penColorHex(acol); penSize(aw); penAlpha(aalpha); fillStop(); }
function ln(ax, ay, bx, by) { goto(ax, ay); penDown(); goto(bx, by); penUp(); }
// part of a circle, degrees from the top to the right
function arc(ax, ay, ar, a0, a1) {
  let n = Math.ceil(Math.abs(a1 - a0) / 9), i = 0, a = 0;
  if (n < 1) n = 1; while (i <= n) { a = a0 + (a1 - a0) * i / n; goto(ax + sind(a) * ar, ay + cosd(a) * ar); if (i == 0) penDown(); i++; } penUp();
}
function disc(ax, ay, ar, acol, aalpha) { pen(acol, ar, aalpha); arc(ax, ay, ar / 2, 0, 360); }
// a face from (ax, ay) to (bx, by), its corners cut by ac
function box(ax, ay, bx, by, ac, acol, aalpha) {
  penUp(); fillColorHex(acol); penAlpha(aalpha); goto(ax + ac, by); fillStart(); goto(bx - ac, by); goto(bx, by - ac); goto(bx, ay + ac); goto(bx - ac, ay); goto(ax + ac, ay); goto(ax, ay + ac); goto(ax, by - ac); fillStop();
}
const BLUE = '#7cc0ff', REDD = '#ff6f5e', PALE = '#eef0ea', GOLD = '#ffc864', INK = '#0c0f0d';
function teamCol(ac) { let s = REDD; if (UTM[ac] == UTM[PL]) s = BLUE; if (ac == PL) s = PALE; return s; }
// (the large map: every house. Stays as blocks, build.mjs)
function houses(ax, ay, ak) { let i = 0, x = 0, y = 0; while (i < BLK.length) { if (BLK[i + 4] > 1.5 && BLK[i + 3] > 0) { x = ax + (BLK[i + 1] - 1024) * ak; y = ay + (1024 - BLK[i + 2]) * ak; ln(x, y, x + 0.4, y); } i += 6; } }
// ---- the land from above: its roads, houses, the point, the tanks; as: half as wide
function mapDraw(ax, ay, as) {
  let i = 1, n = 1, j = 0, k = as / 1024, x = 0, y = 0, s = PALE, a = 0, d = 0;
  box(ax - as, ay - as, ax + as, ay + as, 3, INK, 45); pen('#c9c2a4', 0.6 + as / 90, 35);
  // (its roads: after those of the maps before it, each map's end with a 0)
  while (n < mapN) { if (RDS[i] == 0) { n++; i++; } else i += RDS[i] * 2 + 1; }
  while (RDS[i] > 0) { n = RDS[i]; j = 0; i++; while (j < n) { x = (RDS[i] - 1024) * k; y = (1024 - RDS[i + 1]) * k; if (x < 0 - as) x = 0 - as; if (x > as) x = as; if (y < 0 - as) y = 0 - as; if (y > as) y = as; goto(ax + x, ay + y); if (j == 0) penDown(); i += 2; j++; } penUp(); }
  pen('#d8d2bd', 0.9 + as / 110, 20); i = 0; if (as < 60) { while (i < HSE.length) { x = ax + (HSE[i + 1] - 1024) * k; y = ay + (1024 - HSE[i + 2]) * k; ln(x, y, x + 0.4, y); i += 2; } } else houses(ax, ay, k);
  // the point
  i = mapN * FGN - FGN; x = ax + (FGT[i + 1] - 1024) * k; y = ay + (1024 - FGT[i + 2]) * k; if (cpO == 1) s = BLUE; if (cpO == 2) s = REDD; pen(s, 1.2, 0); arc(x, y, FGT[i + 3] * k + 1.2, 0, 360);
  // where the player's guns fire
  if (myS > 0) { x = ax + (myX - 1024) * k; y = ay + (1024 - myZ) * k; pen(GOLD, 1.4, 50 - 50 * sind(myS * 360)); arc(x, y, 34 * k + 1, 0, 360); ln(x - 2, y, x + 2, y); ln(x, y - 2, x, y + 2); }
  i = 1;
  while (i <= NU) {
    if (UAL[i] > 0 && (UTM[i] == UTM[PL] || SPT[i] < 4)) { x = ax + (TPX[i] - 1024) * k; y = ay + (1024 - TPZ[i]) * k; a = UHD[i]; s = sind(a); d = 0 - cosd(a); j = 1.6 + as / 60; pen(teamCol(i), 1.1 + as / 120, 0); goto(x + s * j * 1.5, y + d * j * 1.5); penDown(); goto(x - s * j - d * j * 0.8, y - d * j + s * j * 0.8); goto(x - s * j + d * j * 0.8, y - d * j - s * j * 0.8); goto(x + s * j * 1.5, y + d * j * 1.5); penUp(); if (i == PL) { a = viA; pen(PALE, 0.7, 45); ln(x, y, x + sind(a + 14) * 13, y - cosd(a + 14) * 13); ln(x, y, x + sind(a - 14) * 13, y - cosd(a - 14) * 13); } }
    i++;
  }
}
// ---- the player's tank from above: its hull, turret, what is broken; its crew
function M_AT(u, v) { goto(ax + (v) * s * -1 - (u) * d, ay + (v) * d - (u) * s); }
function tankDraw(ax, ay) {
  let c = PL, k = TNK[c] * SPN - SPN, a = wrap(UHD[c] - viA), s = sind(a), d = cosd(a), g = 4.6, w = TKS[k + 32] * g, f = TKS[k + 30] * g, r = TKS[k + 31] * g, i = 1, b = TKS[k + 28] * INN, m = c * MMX - MMX, q = 0, x = 0, l = PALE;
  if (UKL[c] > 0) l = REDD; pen(l, 3, 10); M_AT(w * 0.86, r); penDown(); M_AT(w * 0.86, f); l = PALE; if (UKR[c] > 0) l = REDD; pen(l, 3, 10); M_AT(w * -0.86, r); penDown(); M_AT(w * -0.86, f);
  pen(PALE, 1, 15); M_AT(w * 0.6, r); penDown(); M_AT(w * 0.6, f * 0.97); M_AT(w * -0.6, f * 0.97); M_AT(w * -0.6, r); M_AT(w * 0.6, r); penUp();
  if (UEN[c] < 1 || UGB[c] < 1) { l = GOLD; if (UEN[c] <= 0 || UGB[c] <= 0) l = REDD; pen(l, 4, 0); M_AT(w * 0.3, r * 0.75); penDown(); M_AT(w * -0.3, r * 0.75); penUp(); }
  a += TTU[c]; s = sind(a); d = cosd(a); l = PALE; if (UTG[c] < 1) l = GOLD; pen(l, 1.2, 0); arc(ax, ay, w * 0.6, 0, 360); l = PALE; if (UBR[c] < 1) l = REDD; pen(l, 1.8, 0); M_AT(0, w * 0.6); penDown(); M_AT(0, TKS[k + 15] * g * 1.1); penUp();
  // the crew: a head and shoulders each
  g = 0;
  while (i <= TKS[k + 29]) { if (INS[b + 1] < 6) { q = MDS[m + i]; l = PALE; if (q < 75) l = GOLD; if (q <= 0) l = '#a02c22'; x = ax - 17 + g; g += 8.6; disc(x, ay - 27.5, 3, l, 0); pen(l, 3.4, 0); ln(x - 1.4, ay - 32.5, x + 1.4, ay - 32.5); } i++; b += INN; }
}
// ---- the sight: every country's own marks (a mark: a thousandth of the distance)
function sightDraw() {
  let m = 0.057296 * 0.01745 / tanH * 240, n = TKS[TNK[PL] * SPN - SPN + 36], i = 1, y = 0, l = '#0a0c0a', q = 0;
  if (thM == 1) l = '#e8f0e8'; pen(l, 1.1, 0);
  if (n == 1) {
    // Germany: a triangle, smaller ones beside it
    goto(-2 * m, -4 * m); penDown(); goto(0, 0); goto(2 * m, -4 * m); goto(-2 * m, -4 * m); penUp(); while (i < 4) { q = i * 4 * m; ln(q - m, -4 * m, q, -2 * m); ln(q, -2 * m, q + m, -4 * m); ln(0 - q - m, -4 * m, 0 - q, -2 * m); ln(0 - q, -2 * m, m - q, -4 * m); i++; }
    // (the ring of ranges, turned as far as it is set)
    i = 0; while (i < 21) { q = (i * 100 - rgS) * 0.04; y = 194; if (mod(i, 5) == 0) y = 190; if (Math.abs(q) < 21) ln(sind(q) * 199, cosd(q) * 199 - 100, sind(q) * y, cosd(q) * y - 100); i++; } pen(l, 1.6, 0); ln(0, 88, 0, 82);
  } else if (n == 2) { ln(-3 * m, -4 * m, 0, 0); ln(0, 0, 3 * m, -4 * m); ln(-32 * m, 0, -6 * m, 0); ln(6 * m, 0, 32 * m, 0); while (i < 9) { q = i * 4 * m; y = 1.6 * m; if (mod(i, 2) == 0) y = 3 * m; ln(q, 0, q, 0 - y); ln(0 - q, 0, 0 - q, 0 - y); i++; } ln(0, -8 * m, 0, -92); }
  else if (n == 3) { ln(-1.6 * m, 0, 1.6 * m, 0); ln(0, -1.6 * m, 0, 1.6 * m); ln(-90, 0, -8 * m, 0); ln(8 * m, 0, 90, 0); ln(0, -8 * m, 0, -90); while (i < 5) { q = i * 5 * m; ln(q, -1.4 * m, q, 1.4 * m); ln(0 - q, -1.4 * m, 0 - q, 1.4 * m); i++; } }
  else if (n == 4) { ln(-2.5 * m, 0, -0.7 * m, 0); ln(0.7 * m, 0, 2.5 * m, 0); ln(0, -0.7 * m, 0, -5 * m); while (i < 6) { q = i * 5 * m; ln(q - m, 0, q + m, 0); ln(0 - q - m, 0, m - q, 0); i++; } }
  else { ln(-40 * m, 0, -1.5 * m, 0); ln(1.5 * m, 0, 40 * m, 0); ln(0, -1.5 * m, 0, -26 * m); while (i < 8) { q = i * 5 * m; ln(q, -1.2 * m, q, 1.2 * m); ln(0 - q, -1.2 * m, 0 - q, 1.2 * m); ln(-1.6 * m, 0 - q * 0.7, 1.6 * m, 0 - q * 0.7); i++; } }
  // where the mouse has gone ahead of the gun
  project(cX + sind(viA) * cosd(viP) * 100, cY + sind(viP) * 100, cZ + cosd(viA) * cosd(viP) * 100); if (Math.abs(prU) + Math.abs(prV) > 2.5) { pen(PALE, 1, 20); arc(prU, prV, 4, 0, 360); }
}
// ---- the binoculars: a scale of thousandths
function glassDraw() { let m = 0.057296 * 0.01745 / tanH * 240, i = -6, q = 0; pen('#0a0c0a', 1, 15); ln(-30 * m, 0, 30 * m, 0); while (i < 7) { q = 2; if (mod(i, 2) == 0) q = 4.5; ln(i * 5 * m, 0, i * 5 * m, q); i++; } }
// ---- loading: a ring round the mark that shows where the gun points
function markDraw() {
  let s = PALE, q = 0;
  if (gmC == 1) s = '#7be495'; if (gmC == 2) s = GOLD; if (gmC == 3) s = REDD; if (lvK > 3) s = PALE;
  if (viM == 0) { pen(INK, 2.6, 55); arc(0, 0, 2.2, 0, 360); pen(PALE, 1, 0); ln(-9, 0, -4, 0); ln(4, 0, 9, 0); ln(0, -9, 0, -4); ln(0, 4, 0, 9); if (gmO == 1 && Math.abs(gmU) < 236 && Math.abs(gmV) < 130 && (hxS == 0 || gmU < 480 * hxX / sW - 249 || gmV < 123 - 270 * (hxY + hxH) / sH)) { pen(INK, 3, 60); arc(gmU, gmV, 6.5, 0, 360); pen(s, 1.4, 0); arc(gmU, gmV, 6.5, 0, 360); disc(gmU, gmV, 1.2, s, 0); } }
  else if (viM == 1 && gmC > 0 && lvK < 4) { disc(0, 14, 2.2, s, 0); }
  if (URL[PL] > 0) { q = 360 - 360 * URL[PL] / rlW; if (q < 0) q = 0; if (viM == 0) { pen(INK, 3, 65); arc(0, 0, 13, 0, 360); pen(GOLD, 1.8, 0); arc(0, 0, 13, 0, q); } else { pen(INK, 3.4, 45); ln(-45, -112, 45, -112); pen(GOLD, 2, 0); ln(-45, -112, q / 4 - 45, -112); } }
}
// ---- who has been seen: the player's friends (not with the best crews), the others with crews that are no better than usual; the one nearest to the middle is named, of the others only with the weakest crews
function whoDraw() {
  let i = 0, d = 0, e = 46, n = 0, x = 0, y = 0, a = 0, u = 999, v = 0;
  // (not over the picture of the hit)
  if (hxS == 1) { u = 480 * hxX / sW - 243; v = 129 - 270 * (hxY + hxH) / sH; }
  while (i < NU) {
    i++; a = 0; if (UTM[i] == UTM[PL] && lvK < 4) a = 2; if (UTM[i] != UTM[PL]) { if (lvK < 3 && SPT[i] < 2) a = 1; if (a == 1 && lvK < 2) a = 2; if (lvK == 0) a = 2; } if (i == PL || UAL[i] == 0) a = 0;
    if (a > 0) {
      project(TPX[i], TPY[i] + 3.9, TPZ[i]);
      if (prW > 0 && Math.abs(prU) < 236 && prV < 104 && prV > -130 && (prU < u || prV < v)) { pen(teamCol(i), 1.5, 12); ln(prU - 2.6, prV + 3.4, prU, prV); ln(prU, prV, prU + 2.6, prV + 3.4); d = Math.abs(prU) + Math.abs(prV); if (a == 2 && d < e) { e = d * 1; n = i * 1; x = prU * 1; y = prV * 1; } }
    }
  }
  if (n > 0) { a = TPX[n] - TPX[PL]; d = TPZ[n] - TPZ[PL]; tx(21, str(nameOf(n, 0), '  ', Math.floor(Math.sqrt(a * a + d * d) / 10 + 0.5) * 10, ' m'), Math.floor(x * 4) / 4, Math.floor(y * 4) / 4 + 10, 6.5, 0, PALE); d = TXW[21] / 2 + 3; box(TXX[21] - d, TXY[21] - 5, TXX[21] + d, TXY[21] + 5, 2, INK, 42); } else if (TX[21] != '~') txOff(21, 21);
}
// ---- the ways through the tank over its picture
function hitDraw() {
  let i = 0, b = hxC * 9 - 9, n = 0, x0 = 240 * (2 * hxX + hxW) / sW - 240, y0 = 135 - 135 * (2 * hxY + hxH) / sH, w = 240 * hxW / sW, x = 0, y = 0, z = 0, d = 0, u = 0, v = 0, u0 = 0, v0 = 0, t = 5.5 - hxT, k = 0, q = 0, e = 0;
  // (first the shell, then what flies about)
  while (i < hcN) {
    n = i * 8; i++; k = HCS[n + 7]; e = 0; q = 1; if (k == 1) { q = t * 26 - i * 1.5; } else q = (t - 0.75) * 7; if (q > 1) q = 1;
    if (q > 0) {
      while (e < 2) {
        x = HCS[n + 1] + (HCS[n + 4] - HCS[n + 1]) * q * e; y = HCS[n + 2] + (HCS[n + 5] - HCS[n + 2]) * q * e; z = HCS[n + 3] + (HCS[n + 6] - HCS[n + 3]) * q * e;
        u = trC3(b + 1, x, y, z) + TPX[hxC] - xE1; v = trC3(b + 2, x, y, z) + TPY[hxC] - xE2; d = trC3(b + 3, x, y, z) + TPZ[hxC] - xE3;
        x = u * xR1 + v * xR2 + d * xR3; y = u * xU1 + v * xU2 + d * xU3; z = u * xF1 + v * xF2 + d * xF3; u = x0 + x / z / xT * w; v = y0 + y / z / xT * w; if (e == 0) { u0 = u; v0 = v; } e++;
      }
      if (Math.abs(u0 - x0) < w && Math.abs(u - x0) < w && Math.abs(v - y0) < w * 0.62 && Math.abs(v0 - y0) < w * 0.62) { if (k == 1) pen('#ffe9a8', 1.8, 0); else if (HCS[n + 8] == 1) pen('#ff7a3c', 0.8, 10); else pen('#ffc27a', 0.5, 55); ln(u0, v0, u, v); }
    }
  }
  pen('#c8d2cc', 0.8, 45); u = 240 * hxH / sW; goto(x0 - w, y0 - u); penDown(); goto(x0 + w, y0 - u); goto(x0 + w, y0 + u); goto(x0 - w, y0 + u); goto(x0 - w, y0 - u); penUp();
}
// ---- how it stands: two bars, the point between them
function barDraw() {
  let a = 0, s = PALE;
  box(-104, 119, 104, 134, 3, INK, 42); box(-15, 105.5, 15, 117.5, 2, INK, 52); pen('#ffffff', 3.4, 85); ln(-74, 126.5, -14, 126.5); ln(14, 126.5, 74, 126.5); a = TKT[1] * 0.6; if (a > 0.5) { pen(BLUE, 3.4, 5); ln(-14, 126.5, -14 - a, 126.5); } a = TKT[2] * 0.6; if (a > 0.5) { pen(REDD, 3.4, 5); ln(14, 126.5, 14 + a, 126.5); }
  if (cpO == 1) s = BLUE; if (cpO == 2) s = REDD; pen(s, 1.4, 0); arc(0, 126.5, 8, 0, 360); if (cpV != 0) { s = BLUE; if (cpV < 0) s = REDD; pen(s, 2.2, 0); arc(0, 126.5, 5.6, 0, 360 * Math.abs(cpV)); }
}
function menuBox(ai) { let h = TXS[ai] * 0.61, y = TXY[ai]; if (TX[ai] != '~') box(-207, y - h, -82, y + h, 2, GOLD, 22); }
function hudDraw() {
  let i = 0, x = 0, y = 0;
  eraseAll();
  if (state == 0) { box(-240, -135, 240, 135, 0, INK, 0); pen('#ffffff', 1.4, 80); ln(-120, -30, 120, -30); pen(GOLD, 2.6, 0); ln(-120, -30, 2.4 * ldPc - 120, -30); }
  if (state == 1) {
    if (hpO == 1) box(-240, -135, 240, 135, 0, INK, 26); else box(-240, -135, -76, 135, 0, INK, 34); if (hpO == 0) { box(-68, -128, 236, -76, 3, INK, 40); menuBox(27 + meR);
      cardDraw(); box(104, 51, 236, 69, 3, INK, 38); box(104, 30, 236, 48, 3, INK, 38); i = 0; while (i < 4) { x = 54 + Math.floor(i / 2) * 94; y = -92.5 - mod(i, 2) * 21; pen('#ffffff', 2.2, 82); ln(x, y, x + 80, y); pen(GOLD, 2.2, 0); if (SPB[i + 1] > 0.01) ln(x, y, x + 80 * SPB[i + 1], y); i++; } }
  }
  if (state == 2) {
    // (behind the great words and the line of keys: a soft band, for bright skies)
    if (TX[11] != '~') { x = TXW[11]; y = 57; if (TX[12] != '~' && TX[12] != '') { y = 46; if (TXW[12] > x) x = TXW[12]; } x = x / 2 + 9; box(0 - x, y, x, 80, 3, INK, 62); }
    if (TX[26] != '~') { x = TXW[26] / 2 + 6; y = TXY[26]; box(0 - x, y - 6.5, x, y + 6.5, 2, INK, 62); } if (viM == 0 && TX[19] != '~') box(13.5, -17, 18.5 + TXW[19], -7, 2, INK, 66); if (viM > 0 && TX[20] != '~') { box(TXW[19] * -0.5 - 6, -110, TXW[19] / 2 + 6, -96, 2, INK, 62); box(48, -117.5, 56 + TXW[20], -106.5, 2, INK, 62); }
    if (plD == 0 && mpO == 0 && paU == 0 && tbH == 0) { if (viM == 1) sightDraw(); if (viM == 2) glassDraw(); markDraw(); whoDraw(); } else if (TX[21] != '~') txOff(21, 21);
    if (mpO == 1) { mapDraw(0, -15, 118); if (plD == 0 && paU == 0) { box(-238, -72, -122, 3, 3, INK, 45); box(122, -72, 238, 3, 3, INK, 45); } } else { mapDraw(200, -95, 36); if (TX[22] != '~') { y = -46.5; if (lvK > 0) y = -22.5; box(164, -57.5, 236, y, 2, INK, 45); } if (plD == 0) { box(-238, -134, lbR, -64, 3, INK, 46); tankDraw(-206, -88); } }
    barDraw(); if (hxS == 1) { hitDraw(); if (TX[17] != '~') { x = 240 * hxW / sW; y = TXY[17] + 8; box(TXX[17] - x, y - 31, TXX[17] + x, y, 0, INK, 46); } } i = 0; while (i < 4 && paU == 0) { i++; if (TX[12 + i] != '~') box(-240, TXY[12 + i] - 5.4, TXW[12 + i] - 226, TXY[12 + i] + 5.4, 0, INK, 55); }
    if (plD > 0 && TX[27] != '~') { box(-240, -135, -76, 135, 0, INK, 34); menuBox(27 + meR); }
    if (TX[25] != '~') { x = TXW[25] / 2 + 6; box(0 - x, TXY[25] - 6.5, x, TXY[25] + 6.5, 2, INK, 50); } if (tbH == 1) box(-160, -22, 160, 66, 3, INK, 34);
    if (paU == 1) box(-240, -135, 240, 135, 0, INK, 38);
  }
  if (state == 3) { box(-240, -135, 240, 135, 0, INK, 34); if (lvK > 0) resultDraw(); }
  if (state == 4) garageDraw();
  if (state == 5) hallDraw();
  if (state == 6) keepDraw();
  if (tsQ == 1) { box(-240, -135, 240, 135, 0, INK, 10); i = 0; while (i < 11) { x = 400 * i - 300; if (i == 0) y = 1; else y = 9; emblemOf(mod(i, 6) * 76 - 190, 60 - Math.floor(i / 6) * 120, 30, x, y); i++; } } // (tests)
}
