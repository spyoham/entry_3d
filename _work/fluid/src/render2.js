// ============================================================
// render2.js - the colours, and the 2D picture
//
// Every cell is one filled rectangle; cells of a row that have the same colour are one
// rectangle. tessvm draws thousands of opaque fills as a single mesh, so nothing here is
// see-through. A colour is one of 32 x 32 x 32 (PAL): item 1 + r + 32 g + 1024 b.
// ============================================================
let PAL = [], LV = [], QR = [], QG = [], QB = [], CMS = [], CMD = [], CKH = [];
let CX = [], CY = [], QC = [];
let QBG = 0, vScale = 4096, pScale = 4096, wScale = 1024;
let OBF = '#8b94a8', OBL = '#c9d2e4', SELC = '#ffd84a';

// a colour's item in PAL from three levels 0..31
function M_PIX(r, g, b, out) { out = 1 + r + g * 32 + b * 1024; }

function palInit() {
  let r = 0, g = 0, b = 0, k = 0, x = 0, f = 0, q = 0;
  while (k < 32) { LV.push(Math.round(k * 255 / 31)); k = k + 1; }
  b = 1;
  while (b <= 32) {
    g = 1;
    while (g <= 32) {
      r = 1;
      while (r <= 32) { PAL.push(rgb(LV[r], LV[g], LV[b])); r = r + 1; }
      g = g + 1;
    }
    b = b + 1;
  }
  // 2D smoke: a colour's strength (0..128) to its level over the dark background;
  // thin smoke is lifted so that it shows
  k = 0;
  while (k <= 128) {
    x = k / 128; f = x * (1.75 - 0.75 * x);
    QR.push(1 + Math.round(30 * f));
    QG.push((2 + Math.round(29 * f)) * 32);
    QB.push((4 + Math.round(27 * f)) * 1024);
    k = k + 1;
  }
  QBG = 1 + QR[1] + QG[1] + QB[1];
  // a scale from nothing to much: dark, blue, cyan, green, yellow, red, white
  k = 0;
  while (k < 256) {
    x = k / 255 * 6;
    r = 1; g = 2; b = 4;
    if (x < 1) { b = 4 + 27 * x; g = 2 + 4 * x; }
    else {
      if (x < 2) { b = 31; g = 6 + 25 * (x - 1); }
      else {
        if (x < 3) { g = 31; b = 31 - 27 * (x - 2); r = 1 + 5 * (x - 2); }
        else {
          if (x < 4) { g = 31; r = 6 + 25 * (x - 3); b = 4; }
          else {
            if (x < 5) { r = 31; g = 31 - 25 * (x - 4); b = 4; }
            else { r = 31; g = 6 + 25 * (x - 5); b = 4 + 27 * (x - 5); }
          }
        }
      }
    }
    r = Math.round(r); g = Math.round(g); b = Math.round(b);
    M_PIX(r, g, b, q);
    CMS.push(q);
    k = k + 1;
  }
  // a scale with a middle: blue below, dark at nothing, red above
  k = 0;
  while (k < 256) {
    x = (k - 127.5) / 127.5;
    if (x < 0) { f = 0 - x; f = f * (1.6 - 0.6 * f); r = 1 + 4 * f * f; g = 2 + 24 * f * f; b = 4 + 27 * f; }
    else { f = x * (1.6 - 0.6 * x); r = 1 + 30 * f; g = 2 + 22 * f * f; b = 4 + 4 * f * f; }
    r = Math.round(r); g = Math.round(g); b = Math.round(b);
    M_PIX(r, g, b, q);
    CMD.push(q);
    k = k + 1;
  }
  // the smoke colours as text, for the nozzles' marks
  k = 1;
  while (k <= CKR.length) { CKH.push(rgb(Math.round(CKR[k] * 255 / 4096), Math.round(CKG[k] * 255 / 4096), Math.round(CKB[k] * 255 / 4096))); k = k + 1; }
  k = 0;
  while (k < NMAX) { QC.push(QBG); k = k + 1; }
}

// where the cell edges are on the stage
function viewInit2() {
  let i = 0;
  CX = []; CY = [];
  while (i <= gW) { CX.push(PX0 + i * PW / gW); i = i + 1; }
  i = 0;
  while (i <= gH) { CY.push(PY0 + i * PH / gH); i = i + 1; }
}

// ---- the colour of every cell, by what is looked at ---------
function colSmoke2() {
  let s = gS, w = gW, h = gH, j = 1, c = 0, e = 0, bg = QBG;
  while (j <= h) {
    c = j * s + 2; e = c + w - 1;
    while (c <= e) {
      if (DS[c] == 0) { QC[c] = bg; }
      else { QC[c] = 1 + QR[idiv(DR[c], 32) + 1] + QG[idiv(DG[c], 32) + 1] + QB[idiv(DB[c], 32) + 1]; }
      c = c + 1;
    }
    j = j + 1;
  }
}
// how fast: the scale follows the fastest there is
function colSpeed2() {
  let s = gS, w = gW, h = gH, j = 1, c = 0, e = 0, uu = 0, vv = 0, sp = 0, k = 0, m = 0, sc = vScale;
  while (j <= h) {
    c = j * s + 2; e = c + w - 1;
    while (c <= e) {
      uu = U[c] + U[c + 1]; vv = V[c] + V[c + s];
      sp = Math.abs(uu) + Math.abs(vv);
      if (sp == 0) { k = 1; }
      else {
        sp = Math.round(Math.sqrt(uu * uu + vv * vv));
        if (sp > m) { m = sp; }
        k = idiv(sp * 255, sc) + 1;
        if (k > 256) { k = 256; }
      }
      QC[c] = CMS[k];
      c = c + 1;
    }
    j = j + 1;
  }
  if (m < 1024) { m = 1024; }
  vScale = Math.round(vScale + (m * 1.05 - vScale) * 0.08);
}
// the pressure, about its mean
function colPress2() {
  let s = gS, w = gW, h = gH, j = 1, c = 0, e = 0, k = 1, n = nAll, sum = 0, pm = 0, d = 0, m = 0, sc = pScale;
  while (k <= n) { sum = sum + P[CF[k]]; k = k + 1; }
  if (n > 0) { pm = Math.round(sum / n); }
  while (j <= h) {
    c = j * s + 2; e = c + w - 1;
    while (c <= e) {
      d = P[c] - pm;
      if (T[c] != 0) { d = 0; }
      if (d > m) { m = d; }
      if (0 - d > m) { m = 0 - d; }
      k = 129 + idiv(d * 127, sc);
      if (k < 1) { k = 1; }
      if (k > 256) { k = 256; }
      QC[c] = CMD[k];
      c = c + 1;
    }
    j = j + 1;
  }
  if (m < 256) { m = 256; }
  pScale = Math.round(pScale + (m * 1.05 - pScale) * 0.08);
}
// the spin (how much the flow turns round the cell's corner)
function colCurl2() {
  let s = gS, w = gW, h = gH, j = 1, c = 0, e = 0, k = 0, d = 0, m = 0, sc = wScale;
  while (j <= h) {
    c = j * s + 2; e = c + w - 1;
    while (c <= e) {
      d = V[c] - V[c - 1] - U[c] + U[c - s];
      if (d > m) { m = d; }
      if (0 - d > m) { m = 0 - d; }
      k = 129 + idiv(d * 127, sc);
      if (k < 1) { k = 1; }
      if (k > 256) { k = 256; }
      QC[c] = CMD[k];
      c = c + 1;
    }
    j = j + 1;
  }
  if (m < 512) { m = 512; }
  m = m * 0.6;
  wScale = Math.round(wScale + (m - wScale) * 0.08);
}

// ---- the cells as fills --------------------------------------
// A new fill colour ends the shape before and begins one where the pen is, so a row is
// drawn in one go: up, along, down for each run of one colour.
function draw2() {
  let s = gS, w = gW, h = gH, j = 1, c = 0, i = 0, q = 0, pq = 0, x0 = 0, y0 = 0, y1 = 0, xl = CX[1], xr = CX[gW + 1];
  while (j <= h) {
    y0 = CY[j]; y1 = CY[j + 1];
    fillStop(); goto(xl, y0); fillStart();
    c = j * s + 2; pq = QC[c]; x0 = xl;
    fillColorHex(PAL[pq]);
    c = c + 1; i = 2;
    while (i <= w) {
      q = QC[c];
      if (q != pq) {
        goto(x0, y1); x0 = CX[i]; goto(x0, y1); goto(x0, y0);
        fillColorHex(PAL[q]); pq = q;
      }
      c = c + 1; i = i + 1;
    }
    goto(x0, y1); goto(xr, y1); goto(xr, y0);
    j = j + 1;
  }
  fillStop();
}

// ---- the objects on top ----------------------------------------
// a point of an object (local lx ly, turned and moved) on the stage
function M_OBJPT(lx, ly) {
  px = PX0 + (ox + lx * cr - ly * sr) * 0.4; py = PY0 + (oy + lx * sr + ly * cr) * 0.4;
}
function drawObjs2() {
  let o = 1, n = OT.length, ty = 0, ox = 0, oy = 0, a = 0, b = 0, cr = 0, sr = 0, k = 0, px = 0, py = 0, len = 0, ang = 0;
  penUp();
  while (o <= n) {
    ty = OT[o]; ox = OX[o]; oy = OY[o]; a = OA[o]; b = OB[o];
    if (ty == 3) {
      // a nozzle: a ring of its colour and an arrow along its jet
      cr = 1; sr = 0;
      penSize(1.5);
      if (sel == o) { penColorHex(SELC); } else { penColorHex(CKH[OK[o]]); }
      M_OBJPT(a, 0); goto(px, py); penDown();
      k = 1;
      while (k <= 16) { ang = k * 22.5; M_OBJPT(a * cosd(ang), a * sind(ang)); goto(px, py); k = k + 1; }
      penUp();
      cr = cosd(ORO[o]); sr = sind(ORO[o]);
      len = a + 14 + OP[o] * 6;
      penColorHex(CKH[OK[o]]);
      M_OBJPT(0, 0); goto(px, py); penDown();
      M_OBJPT(len, 0); goto(px, py);
      M_OBJPT(len - 12, 7); goto(px, py);
      M_OBJPT(len, 0); goto(px, py);
      M_OBJPT(len - 12, -7); goto(px, py);
      penUp();
    } else {
      cr = cosd(ORO[o]); sr = sind(ORO[o]);
      if (sel == o) { penColorHex(SELC); penSize(1.5); } else { penColorHex(OBL); penSize(1); }
      fillStop();
      if (ty == 1) {
        M_OBJPT(a, 0); goto(px, py);
        fillColorHex(OBF); fillStart(); penDown();
        k = 1;
        while (k <= 24) { ang = k * 15; M_OBJPT(a * cosd(ang), b * sind(ang)); goto(px, py); k = k + 1; }
      } else {
        M_OBJPT(a, b); goto(px, py);
        fillColorHex(OBF); fillStart(); penDown();
        M_OBJPT(0 - a, b); goto(px, py);
        M_OBJPT(0 - a, 0 - b); goto(px, py);
        M_OBJPT(a, 0 - b); goto(px, py);
        M_OBJPT(a, b); goto(px, py);
      }
      penUp(); fillStop();
    }
    o = o + 1;
  }
}

function render2() {
  eraseAll();
  fillStop(); goto(-240, -135);
  fillColorHex(PAL[QBG]); fillStart();
  goto(240, -135); goto(240, 135); goto(-240, 135);
  if (view == 1) { colSmoke2(); }
  if (view == 2) { colSpeed2(); }
  if (view == 3) { colPress2(); }
  if (view == 4) { colCurl2(); }
  draw2();
  drawObjs2();
}
