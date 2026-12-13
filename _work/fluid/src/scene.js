// ============================================================
// scene.js - the objects the user puts in the tank, and the ready-made scenes
//
// World units: the tank is 960 wide; 600 high in 2D, 640 high and 640 deep in 3D (the
// wind tunnel of the test build is lower and narrower: 960 * gH / gW, 960 * gD / gW).
// An object: OT 1 round (circle, ellipse, ball), 2 box, 3 nozzle. OA OB OC are half sizes
// (a nozzle: OA its radius), ORO the turn about the z axis (a nozzle: the angle its jet
// rises by), OQ the nozzle's heading round the y axis (3D), OP its strength, OK its colour.
// ============================================================
let scene = 1, stepN = 0, running = 1, oneStep = 0;
let SCN2 = ['카르만 소용돌이', '날개', '장애물 숲', '연기 기둥', '두 분사 충돌', '빈 수조'];
let SCN3 = ['공 주위 바람', '연기 기둥', '두 분사 충돌', '빈 수조'];

function addObj(t, x, y, z, a, b, c, ro, q, p, k) {
  OT.push(t); OX.push(x); OY.push(y); OZ.push(z); OA.push(a); OB.push(b); OC.push(c);
  ORO.push(ro); OQ.push(q); OP.push(p); OK.push(k); OVX.push(0); OVY.push(0); OVZ.push(0);
}
function delObj(o) {
  OT.removeAt(o); OX.removeAt(o); OY.removeAt(o); OZ.removeAt(o); OA.removeAt(o); OB.removeAt(o); OC.removeAt(o);
  ORO.removeAt(o); OQ.removeAt(o); OP.removeAt(o); OK.removeAt(o); OVX.removeAt(o); OVY.removeAt(o); OVZ.removeAt(o);
}
function clearObjs() {
  OT = []; OX = []; OY = []; OZ = []; OA = []; OB = []; OC = []; ORO = []; OQ = []; OP = []; OK = []; OVX = []; OVY = []; OVZ = [];
  sel = 0;
}

// the fluid from the start, on the grid of the resolution chosen
function resetSim() {
  setGrid();
  clearFluid();
  rebuild();
  buildLines();
  viewInit();
  stepN = 0;
}
// the smoke away, the motion kept
function clearSmoke() {
  let c = 1;
  while (c <= gN) {
    DR[c] = 0; DG[c] = 0; DB[c] = 0; DS[c] = 0;
    if (M[c] > 0) { M[c] = 0; }
    c = c + 1;
  }
}

function loadScene(n) {
  scene = n;
  clearObjs();
  wind = 0; buoy = 0; visc = 0; fade = 1; bnd = 0; lines = 1; carOn = 0;
  if (dim == 2) {
    if (n == 1) { wind = 5; addObj(1, 250, 306, 0, 50, 50, 50, 0, 0, 0, 1); }
    if (n == 2) { wind = 5; addObj(1, 330, 300, 0, 150, 24, 24, -14, 0, 0, 1); }
    if (n == 3) {
      wind = 4;
      addObj(1, 230, 150, 0, 30, 30, 30, 0, 0, 0, 1); addObj(1, 230, 300, 0, 30, 30, 30, 0, 0, 0, 1); addObj(1, 230, 450, 0, 30, 30, 30, 0, 0, 0, 1);
      addObj(2, 400, 225, 0, 26, 26, 26, 45, 0, 0, 1); addObj(2, 400, 375, 0, 26, 26, 26, 45, 0, 0, 1);
      addObj(1, 570, 150, 0, 30, 30, 30, 0, 0, 0, 1); addObj(1, 570, 300, 0, 30, 30, 30, 0, 0, 0, 1); addObj(1, 570, 450, 0, 30, 30, 30, 0, 0, 0, 1);
    }
    if (n == 4) {
      buoy = 3; bnd = 1; fade = 2;
      addObj(3, 480, 50, 0, 34, 34, 34, 90, 0, 1, 3);
      addObj(2, 480, 330, 0, 110, 14, 14, 0, 0, 0, 1);
    }
    if (n == 5) {
      fade = 3;
      addObj(3, 140, 300, 0, 30, 30, 30, 0, 0, 5, 2);
      addObj(3, 820, 312, 0, 30, 30, 30, 180, 0, 5, 7);
    }
    if (n == 6) { fade = 2; }
  } else { if (CAR == 1) {
    // the test build's tunnel: the car facing the wind, the car turned in it, the tunnel alone
    wind = 5;
    if (n < 3) { carOn = n; }
  } else {
    if (n == 1) { wind = 5; addObj(1, 300, 320, 330, 120, 120, 120, 0, 0, 0, 1); }
    if (n == 2) {
      buoy = 1; bnd = 1; fade = 4;
      addObj(3, 480, 70, 320, 80, 80, 80, 90, 0, 7, 3);
      addObj(1, 480, 400, 320, 90, 90, 90, 0, 0, 0, 1);
    }
    if (n == 3) {
      fade = 4; bnd = 1;
      addObj(3, 150, 320, 320, 70, 70, 70, 0, 0, 5, 2);
      addObj(3, 810, 340, 320, 70, 70, 70, 0, 180, 5, 7);
    }
    if (n == 4) { fade = 3; }
  } }
  resetSim();
}

// a new object in the middle of the tank
function newObj(t) {
  let z = 0, hy = 480 * gH / gW;
  if (OT.length < OBJMAX) {
    if (dim == 3) { z = 480 * gD / gW; }
    if (dim == 2) {
      if (t == 1) { addObj(1, 480, 300, 0, 45, 45, 45, 0, 0, 0, 1); }
      if (t == 2) { addObj(2, 480, 300, 0, 60, 30, 30, 0, 0, 0, 1); }
      if (t == 3) { addObj(3, 480, 300, 0, 30, 30, 30, 90, 0, 4, 2 + mod(OT.length, 7)); }
    } else { if (CAR == 1) {
      // (in the tunnel: small things behind the car, and a nozzle that only gives smoke
      // ahead of it, to be moved about as a smoke wand)
      if (t == 1) { addObj(1, 800, hy, z, 40, 40, 40, 0, 0, 0, 1); }
      if (t == 2) { addObj(2, 800, hy, z, 40, 40, 60, 0, 0, 0, 1); }
      if (t == 3) { addObj(3, 110, 70, z, 14, 14, 14, 0, 0, 0, 2 + mod(OT.length, 7)); }
    } else {
      if (t == 1) { addObj(1, 480, hy, z, 100, 100, 100, 0, 0, 0, 1); }
      if (t == 2) { addObj(2, 480, hy, z, 110, 70, 110, 0, 0, 0, 1); }
      if (t == 3) { addObj(3, 480, hy, z, 70, 70, 70, 90, 0, 4, 2 + mod(OT.length, 7)); }
    } }
    sel = OT.length;
    dirty = 1;
  }
}

// an object kept inside the tank
function clampObj(o) {
  let hy = 960 * gH / gW, hz = 960 * gD / gW;
  if (OX[o] < 10) { OX[o] = 10; }
  if (OX[o] > 950) { OX[o] = 950; }
  if (OY[o] < 10) { OY[o] = 10; }
  if (OY[o] > hy - 10) { OY[o] = hy - 10; }
  if (dim == 3) {
    if (OZ[o] < 10) { OZ[o] = 10; }
    if (OZ[o] > hz - 10) { OZ[o] = hz - 10; }
  }
}

// the object under a point of the 2D tank (the one drawn last is on top), or 0
function pick2(x, y) {
  let o = OT.length, hit = 0, dx = 0, dy = 0, lx = 0, ly = 0, a = 0, b = 0, cr = 0, sr = 0;
  while (o >= 1 && hit == 0) {
    dx = x - OX[o]; dy = y - OY[o];
    a = OA[o]; b = OB[o];
    if (OT[o] == 3) { if (a < 14) { a = 14; } if (dx * dx + dy * dy <= a * a) { hit = o; } }
    else {
      if (a < 12) { a = 12; }
      if (b < 12) { b = 12; }
      cr = cosd(ORO[o]); sr = sind(ORO[o]);
      lx = (dx * cr + dy * sr) / a; ly = (dy * cr - dx * sr) / b;
      if (OT[o] == 1) { if (lx * lx + ly * ly <= 1) { hit = o; } }
      else { if (Math.abs(lx) <= 1 && Math.abs(ly) <= 1) { hit = o; } }
    }
    o = o - 1;
  }
  return hit;
}
