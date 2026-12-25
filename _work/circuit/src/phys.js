// ============================================================
// Driving. Every car, the rivals' too, is a body that moves and turns freely in space, on four wheels that hang on it by themselves: each has its own
// weight, spring, dampers (softer in than out), a bar to the wheel on the other side, stops at both ends; a tyre that is a spring on the surveyed ground
// and holds by how far it slides both ways, by its load, its warmth, its wear and what sticks to it; the engine with its flywheel, its turbo's lag, a
// clutch that slips, the car's own gears, the differentials; brakes that get hot; air that holds it back and presses it down.
// 480 steps a second; what touches walls and other cars gives way and stays bent: 240 times a second.
// ============================================================
// of every car, PSN numbers: 1-3 where its middle is, 4-6 its speed, 7-9 how it turns (nose down, to the left, left side up), 10-18 its own directions in the
// world (left, up, forward), 19 the engine's turns a minute, 20 gear (0: back), 21 seconds left of a shift, 22 the turbo, 23 time until the next shift, 24
// throttle, 25 brake, 26 steering (degrees at the wheels, to the left), 27 handbrake, 28 what the drive control lets through, 29 30 how it is
// speeded up forward and to the left (m/s2, evened), 31 the kind whose engine, weight and grip it has, 32 slipstream; hurt: 33 engine, 34 air, 35 how far its wheel stands askew; 36 how far its middle is ahead of its axles'
const PSN = 36;
let PS = [];
// of every wheel, PWN numbers: 1 how fast it turns, 2 how far it is up, 3 how fast up, 4 5 how far the tyre is bent (along, to the left), 6 its load, 7 how much it
// slides (1: the most that grips), 8 what it stands on, 9 10 how warm its skin and its inside are, 11 how worn, 12 how hot its brake is, 13 how dirty, 14 the kerb under it, 15 how far it is bent
const PWN = 16;
let PW = [];
// the player's car as the others want to know it: which kind; its middle (x, z), turned (degrees), how fast forward, to the left, turning (radians); its height; nose up, left side up
let vK = 1, vX = 0, vZ = 0, vYaw = 0, vU = 0, vV = 0, vR = 0, vH = 0, vTh = 0, vPh = 0, vAx = 0, vAy = 0, vUp = 1;
let wS = [0, 0, 0, 0], wK = [0, 0, 0, 0], wF = [0, 0, 0, 0];
// the engine: turns a minute, gear (0: back), time left of a shift; the controls: throttle, brake, steering, handbrake; helpers; what it has hit, and how hard (m/s)
let eN = 900, eG = 1, eS = 0, inT = 0, inB = 0, inS = 0, inH = 0, aidOn = 1, autoG = 1, hitV = 0, hitX = 0, hitZ = 0, hitC = 0, phHold = 0, rubV = 0, rubX = 0, rubY = 0, rubZ = 0;
// where on the circuit: the nearest point of the line, how far to its right, how far outside the edge (below 0: on it), the kind of ground (0 asphalt, 1 kerb, 2 sand, 3 grass, 4 other asphalt), how high a kerb or a bump is
let rdK = 0, rdL = 0, rdE = 0, rdT = 0, rdH = 0, rdA = 0;
function roadAt(ax, az) {
  let x = ax * 1, z = az * 1, i = Math.floor(x / 2 + 0.5), j = Math.floor(z / 2 + 0.5), q = 0, k = 0, c = 0, p = 0, s = 0, u = 0, v = 0, e = 0, t = 0, r = 0;
  if (i < 0) i = 0; if (j < 0) j = 0; if (i > 1023) i = 1023; if (j > 1023) j = 1023;
  q = $GPU_I[j * 1024 + i + 1]; k = q - Math.floor(q / 4096) * 4096; q = Math.floor(q / 4096); s = Math.floor(q / 64); p = q - s * 64;
  rdT = 3; if (s > 20) rdT = 2; if (p > 28) rdT = 4; rdH = 0; rdE = 50;
  if (k < NOLINE) {
    c = k * TKN; u = x - $GPU_K[c + 1]; v = z - $GPU_K[c + 2]; rdA = u * $GPU_K[c + 3] + v * $GPU_K[c + 4]; rdL = v * $GPU_K[c + 3] - u * $GPU_K[c + 4]; rdL -= 0.5 * $GPU_K[c + 7] * rdA * rdA; rdK = k;
    if (rdL > 0) { e = rdL - LER[k + 1]; t = LKR[k + 1]; } else { e = 0 - rdL - LEL[k + 1]; t = LKL[k + 1]; }
    rdE = e; if (e < 0.1) rdT = 0;
    r = 1; if (t == 3) r = 1.7;
    // (a kerb: up a slope, then ribs across, round as the paint and the wear have made them)
    if (t > 0 && e >= 0.1 && e < r) { rdT = 1; u = (e - 0.1) / 0.35; if (u > 1) u = 1; v = (r - e) / 0.25; if (v < u) u = v; rdH = u * u * (3 - 2 * u) * (0.026 + 0.006 * sind((k * LSTEP + rdA) * 720)); if (t == 3 && e > 0.8) rdH += 0.03 * u; }
  }
  // (grass and sand are not even)
  if (rdT > 1 && rdT < 4) { rdH = 0.009 * sind(x * 97 + z * 31) * sind(z * 113 - x * 23); if (rdT == 2) rdH = rdH * 1.6; }
}
// the ground there as a tyre feels it: smooth from one measured height to the next, no edges between the squares; its slopes -> gsX, gsZ
function gUp(ax, az) {
  let x = ax / 2, z = az / 2, i = 0, j = 0, u = 0, v = 0, q = 0, a = 0, b = 0, c = 0, p = 0, r = 0, s = 0, d1 = 0, d2 = 0, d3 = 0, n = 0, w = 0, y = 0;
  if (x < 1) x = 1; if (z < 1) z = 1; if (x > 1022) x = 1022; if (z > 1022) z = 1022;
  i = Math.floor(x + 0.5); j = Math.floor(z + 0.5); u = x - i; v = z - j; q = j * 1024 - 1024 + i; gsX = 0; gsZ = 0;
  a = (0.5 - u) * (0.5 - u) / 2; b = 0.75 - u * u; c = (0.5 + u) * (0.5 + u) / 2;
  while (n < 3) {
    d1 = $GPU_H[q]; d2 = $GPU_H[q + 1]; d3 = $GPU_H[q + 2]; r = 0.75 - v * v; s = 0 - 2 * v; if (n == 0) { r = (0.5 - v) * (0.5 - v) / 2; s = v - 0.5; } if (n == 2) { r = (0.5 + v) * (0.5 + v) / 2; s = v + 0.5; }
    w = d1 * a + d2 * b + d3 * c; y += w * r; gsZ += w * s / 2; gsX += (d1 * (u - 0.5) - d2 * 2 * u + d3 * (u + 0.5)) * r / 2; q += 1024; n++;
  }
  return y;
}
// car ac on the line's point, turned along it: the start, and back on the road; it stands still and whole
function carReset(ac, apoint, alat) {
  let k = mod(apoint + 2 * NLINE, NLINE), c = k * TKN, b = ac * PSN - PSN, i = 1, o = 0, x = $GPU_K[c + 1] - $GPU_K[c + 4] * alat, z = $GPU_K[c + 2] + $GPU_K[c + 3] * alat, s = 0, u = $GPU_K[c + 3], v = $GPU_K[c + 4], p = PS[b + 31], y = 0;
  while (i <= 30) { PS[b + i] = 0; i++; }
  y = gUp(x, z); s = 1 / Math.sqrt(gsX * gsX + 1 + gsZ * gsZ);
  PS[b + 13] = 0 - gsX * s; PS[b + 14] = s; PS[b + 15] = 0 - gsZ * s; PS[b + 16] = u; PS[b + 17] = u * gsX + v * gsZ; PS[b + 18] = v; phEven(b);
  s = (CWH[CKN[ac] * 10 - 7] - CWH[CKN[ac] * 10 - 2]) * (sFR[p] - 0.5);
  PS[b + 36] = s; PS[b + 1] = x + PS[b + 13] * sHG[p] + PS[b + 16] * s; PS[b + 2] = y + PS[b + 14] * sHG[p] + PS[b + 17] * s; PS[b + 3] = z + PS[b + 15] * sHG[p] + PS[b + 18] * s; PS[b + 19] = 950; PS[b + 20] = 1; PS[b + 28] = 1;
  i = 0; while (i < 4) { o = (ac * 4 - 4 + i) * PWN; k = 1; while (k <= 8) { PW[o + k] = 0; k++; } PW[o + 9] = 78; PW[o + 10] = 74; if (PW[o + 12] < 120) PW[o + 12] = 120; PW[o + 13] = 0; PW[o + 14] = 0; i++; }
}
// its own directions made square to one another again
function phEven(ab) {
  let b = ab * 1, x = PS[b + 16], y = PS[b + 17], z = PS[b + 18], l = 1 / Math.sqrt(x * x + y * y + z * z), u = 0, v = 0, w = 0;
  x = x * l; y = y * l; z = z * l; u = PS[b + 13]; v = PS[b + 14]; w = PS[b + 15]; l = u * x + v * y + w * z; u -= x * l; v -= y * l; w -= z * l; l = 1 / Math.sqrt(u * u + v * v + w * w); u = u * l; v = v * l; w = w * l;
  PS[b + 10] = v * z - w * y; PS[b + 11] = w * x - u * z; PS[b + 12] = u * y - v * x; PS[b + 13] = u; PS[b + 14] = v; PS[b + 15] = w; PS[b + 16] = x; PS[b + 17] = y; PS[b + 18] = z;
}
function torqueAt(ak, arpm) {
  let n = arpm / 1000, i = 0, b = ak * 9 - 9, t = 0;
  if (n < 1) n = 1; if (n > 8.99) n = 8.99;
  i = Math.floor(n); t = sTQ[b + i] + (sTQ[b + i + 1] - sTQ[b + i]) * (n - i);
  return t;
}
function lim1(av, am) { let v = av * 1; if (v > am) v = am; if (v < 0 - am) v = 0 - am; return v; }
function clampS(av) { let v = av * 1; if (v > 1) v = 1; if (v < -1) v = -1; return v; }

// car ac moves on by ah seconds (two steps)
function phCar(ac, ah) {
  let c = ac * 1, b = c * PSN - PSN, k = PS[b + 31], cb = CKN[c] * 10 - 10, h = ah / 2, n = 0, i = 0, o = 0, oo = 0, X = PS[b + 1], Y = PS[b + 2], Z = PS[b + 3], vx = PS[b + 4], vy = PS[b + 5], vz = PS[b + 6], wx = PS[b + 7], wy = PS[b + 8], wz = PS[b + 9], lx = PS[b + 10], ly = PS[b + 11], lz = PS[b + 12], ux = PS[b + 13], uy = PS[b + 14], uz = PS[b + 15], fx = PS[b + 16], fy = PS[b + 17], fz = PS[b + 18];
  let m = sMA[k], mw = m * 0.025, wb = CWH[cb + 3] - CWH[cb + 8], zc = wb * (sFR[k] - 0.5), hg = sHG[k], Ix = m * wb * wb * 0.25, Iz = m * 0.42, rpm = PS[b + 19], gr = PS[b + 20], sh = PS[b + 21], bst = PS[b + 22], thr = PS[b + 24], brk = PS[b + 25], tc = PS[b + 28], hz = sHZ[k] * 6.2832, s4 = s4W[k], red = sRD[k], aid = 1, dr = 1 - 0.3 * PS[b + 32];
  let rat = 0, vl = 0, vu = 0, vf = 0, q = 0, d = 0, e = 0, s = 0, T = 0, Tf = 0, Tr = 0, Jd = 0, fsx = 0, fsy = 0, fsz = 0, tx = 0, ty = 0, tz = 0, sd = 1, rx = 0, ry = 0, rz = 0, r = 0, f0 = 0, gx = 0, gy = 0, gz = 0, l = 0, na = 0, nb = 0, nc = 0, hv = 0, px = 0, py = 0, pz = 0, w = 0, vn = 0, N = 0, S = 0, ks = 0, sv = 0, sn = 0, cs = 1, hx = 0, hy = 0, hzz = 0, ax = 0, ay = 0, az = 0, vo = 0, va = 0, av = 0, ka = 0, al = 0, sk = 0, sa = 0, mu = 0, drag = 0, F = 0, Fl = 0, Ft = 0, J = 0, lim = 0, tm = 0, Lf = 0, Lr = 0, Gf = 0, Gr = 0, kf = 0.09, af = 0.125, st = PS[b + 26] + PS[b + 35], sm = 0, wF1 = 0, wR1 = 0, s0 = 0;
  if (c == 1) aid = aidOn; if (sMU[k] > 1.5) af = 0.105;
  rat = 0 - 3.2; if (gr > 0) rat = sGR[k * 8 - 8 + gr]; rat = rat * sFD[k] * CWH[cb + 9] / CWH[k * 10 - 1];
  while (n < 2) {
    vl = vx * lx + vy * ly + vz * lz; vu = vx * ux + vy * uy + vz * uz; vf = vx * fx + vy * fy + vz * fz;
    // ---- the engine: the turbo comes after the throttle; the clutch slips when the car stands, and evens out what a shift leaves
    o = (c * 4 - 4) * PWN; wF1 = (PW[o + 1] + PW[o + PWN + 1]) / 2; wR1 = (PW[o + 2 * PWN + 1] + PW[o + 3 * PWN + 1]) / 2; q = (wF1 * s4 + wR1 * (1 - s4)) * rat * 9.5493;
    d = rpm / red * 2; if (d > 1) d = 1; d = d * thr - bst; e = h / sTL[k]; if (d < 0) e = e * 3; bst += d * e;
    T = torqueAt(k, rpm) * thr * tc * (1 - sTB[k] * (1 - bst)) * (1 - 0.6 * PS[b + 33]); d = (red + 60 - rpm) / 120; if (d < 1) { if (d < 0) d = 0; T = T * d; }
    if (thr < 0.05 && rpm > 1000) { T = 0 - (18 + rpm * 0.011) * m / 1500; if (sNG[k] == 1) T = T * 2.4; }
    Jd = 0;
    if (phHold == 1) { rpm += (950 + thr * red * 0.55 - rpm) * h * 5; T = 0; }
    else if (sh > 0) { sh -= h; if (sh < 0) sh = 0; d = q; if (d < 950) d = 950; rpm += (d - rpm) * h * 16; T = 0; }
    else {
      d = 950; if (gr < 3) d += thr * red * 0.33;
      if (q < d && sNG[k] > 1) rpm += (d - rpm) * h * 10;
      else { d = rpm - q; if (Math.abs(d) < 40) rpm = q; else { rpm -= d * h * 22; T += lim1(sJE[k] * d * 2.3, 0.5 * torqueAt(k, 4000)); } Jd = sJE[k] * rat * rat; }
      T = T * rat * 0.9;
    }
    // ---- the drive control: the wheels may slide a little more than they grip best, no more
    if (aid == 1) { if (sm > 1.05 && thr > 0) tc -= (sm - 1) * h * 12; else tc += h * 2.5; if (tc < 0.05) tc = 0.05; if (tc > 1) tc = 1; } else tc = 1;
    // (front and rear: a clutch between them takes what one axle cannot use to the other)
    Tf = T * s4; Tr = T - Tf; if (s4 > 0 && s4 < 1) { d = lim1((wR1 - wF1) * 160, Math.abs(T) * 0.5 + 150); Tf += d; Tr -= d; }
    // (no more than the wheels can hold with what lies on them: the first gear alone would have them spin at once, and the engine's own mass keeps them at it)
    if (aid == 1) { d = sMU[k] * 1.02; if (PW[o + 3 * PWN + 8] > 1) d = d * 0.56; Tr = lim1(Tr, d * CWH[cb + 9] * (PW[o + 2 * PWN + 6] + PW[o + 3 * PWN + 6])); Tf = lim1(Tf, d * CWH[cb + 4] * (PW[o + 6] + PW[o + PWN + 6])); }
    fsx = 0; fsy = 0; fsz = 0; tx = 0; ty = 0; tz = 0; sm = 0; Gf = 0; Gr = 0; i = 0;
    while (i < 4) {
      // ---- left front, right front, left rear, right rear: where its hub is
      sd = 1; oo = o + PWN; if (i == 1 || i == 3) { sd = -1; oo = o - PWN; }
      if (i < 2) { rx = CWH[cb + 1] * sd; rz = CWH[cb + 3] - zc; r = CWH[cb + 4]; f0 = m * 4.905 * sFR[k]; T = Tf; e = Lf; s = s4; d = st + PW[o + 15]; if (d * sd > 0) d = d * 1.05; else d = d * 0.95; }
      else { rx = CWH[cb + 6] * sd; rz = CWH[cb + 8] - zc; r = CWH[cb + 9]; f0 = m * 4.905 * (1 - sFR[k]); T = Tr; e = Lr; s = 1 - s4; d = PW[o + 15]; }
      sn = sind(d); cs = cosd(d); q = PW[o + 2]; w = PW[o + 3]; ry = r - hg + q; gx = X + lx * rx + ux * ry + fx * rz; gy = Y + ly * rx + uy * ry + fy * rz; gz = Z + lz * rx + uz * ry + fz * rz;
      gy -= gUp(gx, gz); l = 1 / Math.sqrt(gsX * gsX + 1 + gsZ * gsZ); na = (0 - gsX * lx + ly - gsZ * lz) * l; nb = (0 - gsX * ux + uy - gsZ * uz) * l; nc = (0 - gsX * fx + fy - gsZ * fz) * l;
      // (a tyre takes in what is shorter than itself)
      roadAt(gx, gz); d = Math.abs(vf) * h * 5; if (d > 1) d = 1; hv = (rdH - PW[o + 14]) * d; PW[o + 14] += hv; hv = hv / h; gy = (gy - PW[o + 14]) * l; PW[o + 8] = rdT;
      px = vl + wy * rz - wz * ry; py = vu + wz * rx - wx * rz; pz = vf + wx * ry - wy * rx;
      // ---- the tyre as a spring: its load; the car's spring, dampers, bar and stops; what the arms carry of it when it brakes and turns
      vn = px * na + w * nb + pz * nc - hv * l; d = r + f0 / 230000 - gy; N = 0; if (d > 0) { N = 230000 * d - 1600 * vn; if (N < 0) N = 0; if (N > f0 * 8) N = f0 * 8; }
      ks = f0 / 9.81 * hz * hz; sv = w - py; J = 2 * f0 / 9.81 * hz; if (sv > 0) J = J * 0.36; else J = J * 0.62; S = f0 - mw * 9.81 + ks * q + J * lim1(sv, 1.5) + ks * 0.45 * (q - PW[oo + 2]) - sd * e;
      if (q > 0.065) S += (q - 0.065) * 240000; if (q < -0.085) S += (q + 0.085) * 240000;
      // ---- how the tyre goes over the ground: along itself, to its left
      d = sn * na + cs * nc; hx = sn - na * d; hy = 0 - nb * d; hzz = cs - nc * d; d = 1 / Math.sqrt(hx * hx + hy * hy + hzz * hzz); hx = hx * d; hy = hy * d; hzz = hzz * d; ax = nb * hzz - nc * hy; ay = nc * hx - na * hzz; az = na * hy - nb * hx;
      ry = ry - gy; px = vl + wy * rz - wz * ry; pz = vf + wx * ry - wy * rx; vo = px * hx + w * hy + pz * hzz; va = px * ax + w * ay + pz * az; av = Math.abs(vo);
      // (it bends before it holds: over some of its own length)
      ka = PW[o + 4]; al = PW[o + 5]; e = PW[o + 1] * r - vo; ka = lim1((ka + e * h * 5) / (1 + av * h * 5), 1.2); al = lim1((al - va * h * 2.6) / (1 + av * h * 2.6), 1); PW[o + 4] = ka; PW[o + 5] = al;
      d = 0.02 - av * 0.007; if (d < 0) d = 0; sk = (ka + e * d * 5) / kf; sa = (al - va * d * 2.6) / af - na * 0.4; s0 = Math.sqrt(sk * sk + sa * sa); PW[o + 7] = s0; if (s0 < 0.0001) s0 = 0.0001; if (s * s0 > sm) sm = s0;
      // ---- how much it holds: the ground, its load, its warmth, wear, dirt
      mu = sMU[k]; drag = 0.012; if (rdT == 1) mu = mu * 0.95; if (rdT == 2) { mu = mu * 0.56; drag = 0.15; } if (rdT == 3) { mu = mu * 0.54; drag = 0.06; } if (rdT == 4) mu = mu * 0.97; if (i > 1) mu = mu * 1.035;
      tm = PW[o + 9] * 0.6 + PW[o + 10] * 0.4 - 92; d = tm * tm * 0.00003; if (d > 0.14) d = 0.14; e = N / f0; if (e > 3) e = 3; mu = mu * (1.065 - 0.065 * e) * (1 - d) * (1 - 0.12 * PW[o + 11]) * (1 - 0.2 * PW[o + 13]);
      if (s0 < 1) F = s0 * (1.92 - s0 * (0.84 + 0.08 * s0)); else F = 1 - 0.2 * (1 - 1 / (1 + (s0 - 1) * 0.5));
      F = F * mu * N; Fl = F * sk / s0; Ft = F * sa / s0;
      // ---- warm by sliding and rolling, cool by the air and the road; worn; dirty until it has rolled clean
      if (n == 1) {
        e = PW[o + 1] * r - vo; d = Math.abs(Fl * e) + Math.abs(Ft * va); tm = PW[o + 9]; l = PW[o + 10]; tm += (d / 5200 + av * N * 0.0000028 - (tm - 28) * (0.012 + av * 0.0016) - (tm - l) * 0.16) * ah; l += ((tm - l) * 0.022 - (l - 28) * 0.0022) * ah; if (tm > 190) tm = 190; PW[o + 9] = tm; PW[o + 10] = l; PW[o + 11] += d * ah * 0.000000009; if (PW[o + 11] > 1) PW[o + 11] = 1;
        if (rdT == 2 || rdT == 3) { PW[o + 13] += (1 - PW[o + 13]) * ah * 3; } else PW[o + 13] -= PW[o + 13] * av * ah * 0.012;
      }
      // ---- the wheel: drive, the lock across its axle, the brake (hot ones are weaker), the road
      T = T * 0.5; if (s > 0) T -= lim1((PW[o + 1] - PW[oo + 1]) * 60, 30 + Math.abs(T) * sLS[k]); J = 1.15 + Jd * s * 0.5;
      d = PW[o + 12]; e = (d - 520) / 900; if (e < 0) e = 0; if (e > 0.45) e = 0.45; lim = brk * sBK[k] * m * 4.905 * r * 1.06 * (1 - e); if (i < 2) lim = lim * 0.63; else lim = lim * 0.37;
      if (aid == 1 && brk > 0 && vo > 3) { if (sk < -0.95) { e = 1 + (sk + 0.95) * 1.5; if (e < 0.05) e = 0.05; lim = lim * e; } }
      if (i > 1 && PS[b + 27] > 0) lim += m * 4.905 * r * PS[b + 27];
      PW[o + 12] = d + (lim * Math.abs(PW[o + 1]) / 5200 - (d - 25) * (0.03 + av * 0.0022)) * h;
      e = PW[o + 1] + (T - Fl * r) * h / J; d = lim * h / J; if (e > d) e -= d; else if (e < 0 - d) e += d; else e = 0; PW[o + 1] = e; PW[o + 6] = N;
      // ---- all of it: on the hub, on the car
      Fl -= clampS(vo) * drag * N; px = hx * Fl + ax * Ft + na * N; py = hy * Fl + ay * Ft + nb * N; pz = hzz * Fl + az * Ft + nc * N;
      // (braking lifts neither end as much as it would, nor does the drive press the tail)
      if (i < 2) { S -= 0.22 * Fl; Gf += px; } else { S += 0.22 * Fl; Gr += px; }
      w += ((py - S) / mw - 9.81 * uy) * h; PW[o + 3] = w; PW[o + 2] = q + (w - vu - wz * rx + wx * rz) * h;
      fsx += px; fsy += S; fsz += pz; tx += ry * pz - rz * S; ty += rz * px - rx * pz - 0.03 * Ft * clampS(vo); tz += rx * S - ry * px;
      o += PWN; i++;
    }
    // (the arms take a part of the turning force straight to the wheels, before the body leans)
    Lf = Gf * 0.03 / CWH[cb + 1]; Lr = Gr * 0.05 / CWH[cb + 6];
    // ---- the car's own hold on itself: a single wheel's brake against a turn that is more than the steering asks for
    if (aid == 1 && vf > 5) {
      q = vf * PS[b + 26] / 57.3 / (wb * (1 + vf * vf * 0.0009)); e = sMU[k] * 10.3 / vf; q = wy - lim1(q, e); e = atand((vl - wy * wb * 0.5) / vf);
      if (Math.abs(q) > 0.04 && (q * wy > 0 || Math.abs(e) > 4)) { d = lim1(0 - q * Ix * 5, 3.1 * m * sMU[k]); ty += d; fsz -= Math.abs(d) * 0.45; }
    }
    // ---- the air
    d = sCD[k] * (1 + PS[b + 34]) * dr; fsz -= d * vf * Math.abs(vf); fsx -= 2.6 * d * vl * Math.abs(vl); d = sCL[k] * vf * vf * (1 - 0.7 * PS[b + 34]) * (0.4 + 0.6 * dr); if (vf < 0) d = 0; fsy -= d; tx += d * (wb * (1 - sFR[k]) * sAF[k] - wb * sFR[k] * (1 - sAF[k]));
    // ---- the body
    ax = fsx / m; ay = fsy / (m - 4 * mw); az = fsz / m; PS[b + 29] += (az - PS[b + 29]) * h * 12; PS[b + 30] += (ax - PS[b + 30]) * h * 12;
    vx += (lx * ax + ux * ay + fx * az) * h; vy += (ly * ax + uy * ay + fy * az - 9.81) * h; vz += (lz * ax + uz * ay + fz * az) * h;
    ax = (tx + (Ix - Iz) * wy * wz) / Ix; ay = (ty + (Iz - Ix) * wx * wz) / Ix; az = tz / Iz; wx += ax * h; wy += ay * h; wz += az * h;
    // (standing still is standing still)
    if (Math.abs(vf) < 0.4 && Math.abs(vl) < 0.4 && brk > 0.1) { vx = vx * 0.97; vz = vz * 0.97; wy = wy * 0.95; }
    X += vx * h; Y += vy * h; Z += vz * h;
    px = lx + (wz * ux - wy * fx) * h; py = ly + (wz * uy - wy * fy) * h; pz = lz + (wz * uz - wy * fz) * h; ax = ux + (wx * fx - wz * lx) * h; ay = uy + (wx * fy - wz * ly) * h; az = uz + (wx * fz - wz * lz) * h; fx += (wy * lx - wx * ux) * h; fy += (wy * ly - wx * uy) * h; fz += (wy * lz - wx * uz) * h; lx = px; ly = py; lz = pz; ux = ax; uy = ay; uz = az;
    n++;
  }
  PS[b + 1] = X; PS[b + 2] = Y; PS[b + 3] = Z; PS[b + 4] = vx; PS[b + 5] = vy; PS[b + 6] = vz; PS[b + 7] = wx; PS[b + 8] = wy; PS[b + 9] = wz; PS[b + 13] = ux; PS[b + 14] = uy; PS[b + 15] = uz; PS[b + 16] = fx; PS[b + 17] = fy; PS[b + 18] = fz; phEven(b);
  PS[b + 19] = rpm; PS[b + 21] = sh; PS[b + 22] = bst; PS[b + 28] = tc;
}

// ============================================================
// What a car touches. Sixteen places round it (and eight below and on the roof) are asked: a place that is pushed in further than its metal springs back
// stays pushed in, and takes the energy with it. Nothing is thrown back.
// ============================================================
// the sixteen: how far to the left and ahead (1: its half width, its front, its tail), which way is out; how far each of each car is pushed in (m), how much of that its shape shows
const PPN = 16;
let PPX = [0, 0.55, -0.55, 0.9, -0.9, 1, -1, 1, -1, 1, -1, 0.9, -0.9, 0.5, -0.5, 0], PPZ = [1, 0.985, 0.985, 0.89, 0.89, 0.5, 0.5, 0, 0, -0.5, -0.5, -0.91, -0.91, -0.99, -0.99, -1], PNX = [0, 0.1, -0.1, 0.7, -0.7, 1, -1, 1, -1, 1, -1, 0.7, -0.7, 0.05, -0.05, 0], PNZ = [1, 1, 1, 0.7, 0.7, 0, 0, 0, 0, 0, 0, -0.7, -0.7, -1, -1, -1];
let PCR = [], PCM = [];
// what gets broken: 1 as in life, 2 only to look at, 3 nothing
let dmM = 1;
// place (x, y, z) of car ac in its own directions, from its middle: where it is from there in the world, how fast it goes
let tpX = 0, tpY = 0, tpZ = 0, tpU = 0, tpV = 0, tpW = 0;
function phAt(ac, ax, ay, az) {
  let b = ac * PSN - PSN, x = ax * 1, y = ay * 1, z = az * 1, wx = PS[b + 7], wy = PS[b + 8], wz = PS[b + 9], u = wy * z - wz * y, v = wz * x - wx * z, w = wx * y - wy * x;
  tpX = PS[b + 10] * x + PS[b + 13] * y + PS[b + 16] * z; tpY = PS[b + 11] * x + PS[b + 14] * y + PS[b + 17] * z; tpZ = PS[b + 12] * x + PS[b + 15] * y + PS[b + 18] * z;
  tpU = PS[b + 4] + PS[b + 10] * u + PS[b + 13] * v + PS[b + 16] * w; tpV = PS[b + 5] + PS[b + 11] * u + PS[b + 14] * v + PS[b + 17] * w; tpW = PS[b + 6] + PS[b + 12] * u + PS[b + 15] * v + PS[b + 18] * w;
}
// a push of (ajx, ajy, ajz) (N s) at (arx, ary, arz) from its middle (world)
function phPush(ac, arx, ary, arz, ajx, ajy, ajz) {
  let b = ac * PSN - PSN, m = sMA[PS[b + 31]], jx = ajx * 1, jy = ajy * 1, jz = ajz * 1, x = ary * jz - arz * jy, y = arz * jx - arx * jz, z = arx * jy - ary * jx;
  PS[b + 4] += jx / m; PS[b + 5] += jy / m; PS[b + 6] += jz / m; m = m * 1.75;
  PS[b + 7] += (x * PS[b + 10] + y * PS[b + 11] + z * PS[b + 12]) / m; PS[b + 8] += (x * PS[b + 13] + y * PS[b + 14] + z * PS[b + 15]) / m; PS[b + 9] += (x * PS[b + 16] + y * PS[b + 17] + z * PS[b + 18]) / m * 2;
}
// place ai of car ac is pushed in by apen more than it is bent already, going on with avn (> 0: away) -> the push it answers with in ah seconds, no more than
// what stops it (aq: phLev)
function phBend(ac, ai, apen, avn, ah, aq) {
  let i = ac * PPN - PPN + ai, cr = PCR[i], f = apen * 2600000, y = 60000 + cr * 600000;
  if (cr > 0.45) y += (cr - 0.45) * 9000000;
  if (f > y) { PCR[i] = cr + (f - y) / 2600000; f = y; }
  // (what is bent does not spring back: it is let go of as slowly as this)
  f = f * ah; y = (0.35 - avn) / aq; if (y < 0) y = 0; if (f > y) f = y;
  return f;
}
// how easily that place (tpX, tpZ) of it gives way to a push towards (anx, anz): m/s for 1 N s
function phLev(ac, anx, anz) { let q = tpZ * anx - tpX * anz; return (1 + q * q / 1.75) / sMA[PS[ac * PSN - PSN + 31]]; }
// it is pushed there towards (anx, anz) by aj (N s), sliding along; the other one moves with (au, aw)
function phRub(ac, anx, anz, aj, au, aw) {
  let x = tpU - au, z = tpW - aw, n = x * anx + z * anz, l = 0, j = aj * 1;
  x -= n * anx; z -= n * anz; l = Math.sqrt(x * x + tpV * tpV + z * z); if (l > rubV) { rubV = l; rubX = PS[ac * PSN - PSN + 1] + tpX; rubY = PS[ac * PSN - PSN + 2] + tpY; rubZ = PS[ac * PSN - PSN + 3] + tpZ; } n = j * 0.32; if (l > 0.4) n = n / l; else n = n * 2.5; if (n > 300) n = 300;
  phPush(ac, tpX, tpY, tpZ, anx * j - x * n, 0 - tpV * n, anz * j - z * n);
}
// the walls near the cars, looked for once a picture: car, a place on it, which way it runs, how long it is, which way it faces (to the car)
let NWL = [];
function wallsNear() {
  let c = 1, i = 0, n = WLL.length / 4, x = 0, z = 0, u = 0, v = 0, l = 0, X = 0, Z = 0, s = 0, d = 0;
  NWL = [];
  while (c <= NC) {
    X = PS[c * PSN - PSN + 1]; Z = PS[c * PSN - PSN + 3]; i = 0;
    while (i < n) {
      x = WLL[i * 4 + 1]; z = WLL[i * 4 + 2];
      if (Math.abs(x - X) < 40 && Math.abs(z - Z) < 40) {
        u = WLL[i * 4 + 3] - x; v = WLL[i * 4 + 4] - z; l = Math.sqrt(u * u + v * v);
        if (l > 0.01) { u = u / l; v = v / l; s = (Z - z) * u - (X - x) * v; d = (X - x) * u + (Z - z) * v; if (Math.abs(s) < 5 && d > -4 && d < l + 4) { NWL.push(c); NWL.push(x); NWL.push(z); NWL.push(u); NWL.push(v); NWL.push(l); if (s < 0) s = -1; else s = 1; NWL.push(0 - v * s); NWL.push(u * s); } }
      }
      i++;
    }
    c++;
  }
}
function phHurt(ac, av) { if (av > hitV) { hitV = av * 1; hitC = ac * 1; hitX = PS[ac * PSN - PSN + 1] + tpX; hitZ = PS[ac * PSN - PSN + 3] + tpZ; } }
function phWalls(ah) {
  let e = 0, n = NWL.length / 8, o = 0, c = 0, b = 0, k = 0, i = 0, x = 0, z = 0, u = 0, v = 0, l = 0, nx = 0, nz = 0, d = 0, w = 0, p = 0, vn = 0, g = 0;
  while (e < n) {
    o = e * 8; c = NWL[o + 1]; b = c * PSN - PSN; k = CKN[c] * 4 - 4; x = PS[b + 1] - NWL[o + 2]; z = PS[b + 3] - NWL[o + 3]; nx = NWL[o + 7]; nz = NWL[o + 8]; d = x * nx + z * nz;
    if (d > 0 && d < 3) {
      i = 1; u = NWL[o + 4]; v = NWL[o + 5]; l = NWL[o + 6];
      while (i <= PPN) {
        g = PCR[c * PPN - PPN + i]; w = CBX[k + 2]; if (PPZ[i] < 0) w = CBX[k + 3]; phAt(c, PPX[i] * CBX[k + 1] - PNX[i] * g, 0, PPZ[i] * w - PNZ[i] * g - PS[b + 36]);
        p = 0 - d - tpX * nx - tpZ * nz; w = x * u + z * v;
        // (the way from the car's middle to that place goes through this very piece of the wall)
        if (p > 0) w += (tpX * u + tpZ * v) * d / (d + p);
        if (p > 0 && p < 1.5 && w > -0.01 && w < l + 0.01) { vn = tpU * nx + tpW * nz; if (vn < -0.6) phHurt(c, 0 - vn); phRub(c, nx, nz, phBend(c, i, p, vn, ah, phLev(c, nx, nz)), 0, 0); }
        i++;
      }
    }
    e++;
  }
}
// cars against cars: the places of the one inside the other's outline (a box with its corners cut)
function phCars(ah) {
  let a = 1, c = 1, ba = 0, bc = 0, i = 0, x = 0, z = 0, w = 0, p = 0, u = 0, v = 0, s = 0, t = 0, d = 0, nx = 0, nz = 0, f = 0, j = 0, q = 0, best = 0, ox1 = 0, oz1 = 0, oy1 = 0, ou = 0, ow = 0, vn = 0, X = 0, Z = 0, ka = 0, kc = 0, r1 = 0, r2 = 0;
  while (a <= NC) {
    c = 1; ba = a * PSN - PSN; ka = CKN[a] * 4 - 4;
    while (c <= NC) {
      bc = c * PSN - PSN; X = PS[ba + 1] - PS[bc + 1]; Z = PS[ba + 3] - PS[bc + 3];
      if (a != c && X * X + Z * Z < 30 && Math.abs(PS[ba + 2] - PS[bc + 2]) < 1.1) {
        i = 1; kc = CKN[c] * 4 - 4;
        while (i <= PPN) {
          q = PCR[a * PPN - PPN + i]; w = CBX[ka + 2]; if (PPZ[i] < 0) w = CBX[ka + 3]; phAt(a, PPX[i] * CBX[ka + 1] - PNX[i] * q, 0, PPZ[i] * w - PNZ[i] * q - PS[ba + 36]);
          x = X + tpX; z = Z + tpZ; u = x * PS[bc + 10] + z * PS[bc + 12]; v = x * PS[bc + 16] + z * PS[bc + 18] + PS[bc + 36];
          s = CBX[kc + 1] - Math.abs(u); t = CBX[kc + 2] - v; if (v < 0) t = CBX[kc + 3] + v;
          if (s > 0 && t > 0) {
            // (which place of the other one is nearest: it may be pushed in there already)
            best = 100; q = 1; while (q <= PPN) { w = CBX[kc + 2]; if (PPZ[q] < 0) w = CBX[kc + 3]; r1 = PPX[q] * CBX[kc + 1] - u; r2 = PPZ[q] * w - v; d = r1 * r1 + r2 * r2; if (d < best) { best = d; j = q; } q++; }
            d = (s + t - 0.3) * 0.7071; p = s; nx = 1; nz = 0; if (u < 0) nx = -1; if (t < p) { p = t; nx = 0; nz = 1; if (v < 0) nz = -1; } if (d < p) { p = d; nx = 0.7071; nz = 0.7071; if (u < 0) nx = 0 - nx; if (v < 0) nz = 0 - nz; }
            p = (p - PCR[c * PPN - PPN + j]) / 2;
            if (p > 0 && p < 0.7) {
              d = nx; nx = PS[bc + 10] * d + PS[bc + 16] * nz; nz = PS[bc + 12] * d + PS[bc + 18] * nz; ox1 = tpX; oy1 = tpY; oz1 = tpZ; ou = tpU; ow = tpW; d = phLev(a, nx, nz);
              phAt(c, u, 0, v - PS[bc + 36]); vn = (ou - tpU) * nx + (ow - tpW) * nz; if (vn < -0.6) phHurt(c, 0 - vn); d += phLev(c, nx, nz); f = (phBend(a, i, p, vn, ah, d) + phBend(c, j, p, vn, ah, d)) / 2;
              phRub(c, 0 - nx, 0 - nz, f, ou, ow); d = tpU; q = tpW; tpX = ox1; tpY = oy1; tpZ = oz1; tpU = ou; tpW = ow; phRub(a, nx, nz, f, d, q);
            }
          }
          i++;
        }
      }
      c++;
    }
    a++;
  }
}
// on its belly, its side, its roof: eight places of it against the ground below its middle
function phLand(ac, ah) {
  let b = ac * PSN - PSN, k = CKN[ac] * 4 - 4, i = 0, x = 0, y = 0, z = 0, g = gUp(PS[b + 1], PS[b + 3]), sx = gsX, sz = gsZ, p = 0, f = 0, l = 0;
  while (i < 8) {
    x = CBX[k + 1] * 0.92; y = 0.13; z = CBX[k + 2] * 0.85; if (i > 3) { x = x * 0.62; y = CBX[k + 4]; z = 0.35; } if (mod(i, 2) == 1) x = 0 - x; if (mod(i, 4) > 1) { z = 0 - CBX[k + 3] * 0.85; if (i > 3) z = -0.95; }
    phAt(ac, x, y - sHG[PS[b + 31]], z - PS[b + 36]); p = g + sx * tpX + sz * tpZ - PS[b + 2] - tpY;
    if (p > 0) { if (p > 0.25) p = 0.25; f = p * 420000 - tpV * 9000; if (f < 0) f = 0; if (tpV < -1.5) phHurt(ac, 0 - tpV); l = 0.4 * f / (Math.sqrt(tpU * tpU + tpW * tpW) + 0.5); phPush(ac, tpX, tpY, tpZ, 0 - tpU * l * ah, f * ah, 0 - tpW * l * ah); }
    i++;
  }
}

// ============================================================
// All cars move on by adt seconds
// ============================================================
function phFrame(adt) {
  let n = Math.ceil(adt * 240), h = adt / n, i = 0, c = 1, b = 0, d = 0, x = 0, z = 0, u = 0, v = 0;
  PS[24] = inT; PS[25] = inB; PS[26] = inS; PS[27] = inH;
  wallsNear();
  while (c <= NC) {
    gearbox(c, adt); b = c * PSN - PSN;
    // (in another one's wake there is less air)
    d = 0; i = 1; while (i <= NC) { if (i != c) { x = PS[i * PSN - PSN + 1] - PS[b + 1]; z = PS[i * PSN - PSN + 3] - PS[b + 3]; u = x * PS[b + 16] + z * PS[b + 18]; v = Math.abs(x * PS[b + 10] + z * PS[b + 12]); if (u > 3 && u < 55 && v < 1.8) { v = (1 - (u - 3) / 52) * (1 - v / 1.8); if (v > d) d = v; } } i++; }
    PS[b + 32] += (d - PS[b + 32]) * adt * 4; c++;
  }
  i = 0;
  while (i < n) { c = 1; while (c <= NC) { phCar(c, h); phLand(c, h); c++; } phWalls(h); if (NC > 1) phCars(h); i++; }
  c = 1; while (c <= NC) { hurtOf(c, adt); c++; }
  phOut();
}
// what is bent, and what comes of it
function hurtOf(ac, adt) {
  let c = ac * 1, b = c * PSN - PSN, p = c * PPN - PPN, o = (c * 4 - 4) * PWN, i = 1, f = 0, a = 0, q = 0;
  if (dmM == 3) { while (i <= PPN) { q = PCR[p + i] - adt; if (q < 0) q = 0; PCR[p + i] = q; i++; } }
  else if (dmM == 1) {
    f = (PCR[p + 1] + (PCR[p + 2] + PCR[p + 3]) / 2 + (PCR[p + 4] + PCR[p + 5]) / 4) / 2.5; while (i <= PPN) { a += PCR[p + i]; i++; }
    q = (f - 0.1) * 2.4; if (sNG[PS[b + 31]] == 1) q = 0; if (q < 0) q = 0; if (q > 0.85) q = 0.85; PS[b + 33] = q; q = a * 0.22; if (q > 0.9) q = 0.9; PS[b + 34] = q;
    // (a bent arm: that wheel points somewhere else)
    i = 0; while (i < 4) { q = PCR[p + 4 + i] + PCR[p + 6 + i] * 0.6; if (i > 1) q = PCR[p + 10 + i - 2] * 0.6 + PCR[p + 12 + i - 2]; q = (q - 0.09) * 9; if (q < 0) q = 0; if (q > 4.5) q = 4.5; if (mod(i, 2) == 0) q = 0 - q; if (i > 1) q = q * 0.5; PW[o + i * PWN + 15] = q; i++; }
  }
}
// whole again
function carMend(ac) {
  let i = 1, b = ac * PPN - PPN, o = (ac * 4 - 4) * PWN;
  while (i <= PPN) { PCR[b + i] = 0; PCM[b + i] = 0; i++; }
  b = ac * PSN - PSN; PS[b + 33] = 0; PS[b + 34] = 0; PS[b + 35] = 0; i = 0; while (i < 4) { PW[o + i * PWN + 11] = 0; PW[o + i * PWN + 15] = 0; i++; }
  if (CSL.length >= ac) { i = CSL[ac]; if (i > 0) if (SLD[i] == 1) SLD[i] = 2; }
}
// what the player's car does -> the names the others know it by
function phOut() {
  let i = 1, p = 0;
  vX = PS[1]; vZ = PS[3]; vH = PS[2] - sHG[vK]; vU = PS[4] * PS[16] + PS[5] * PS[17] + PS[6] * PS[18]; vV = PS[4] * PS[10] + PS[5] * PS[11] + PS[6] * PS[12]; vR = PS[8]; vTh = PS[17]; vPh = PS[11]; vUp = PS[14]; vAx = PS[29]; vAy = PS[30];
  vYaw = atand(PS[16] / (Math.abs(PS[18]) + 0.0000001)); if (PS[18] < 0) vYaw = 180 - vYaw;
  eN = PS[19]; eG = PS[20]; eS = PS[21];
  while (i <= 4) { p = i * PWN - PWN; wF[i] = PW[p + 6]; wS[i] = PW[p + 7]; wK[i] = PW[p + 8]; i++; }
}
// ---- gears by themselves
function gearbox(ac, adt) {
  let b = ac * PSN - PSN, k = PS[b + 31], g = PS[b + 20], up = sRD[k] * 0.965, q = 0, t = PS[b + 24], a = autoG;
  PS[b + 23] -= adt; if (ac > 1 || tsAuto == 1 || flOn == 1 || state == 4) a = 1;
  if (a == 1 && PS[b + 21] == 0 && g > 0 && PS[b + 23] <= 0) {
    q = (PS[b + 4] * PS[b + 16] + PS[b + 6] * PS[b + 18]) / CWH[k * 10 - 1] * sFD[k] * 9.5493; k = k * 8 - 8 + g;
    if (PS[b + 19] > up && g < sNG[PS[b + 31]] && q * sGR[k] > up * 0.8) shift(ac, 1);
    else if (g > 1) { if (q * sGR[k - 1] < sRD[PS[b + 31]] * (0.62 + 0.24 * t + 0.2 * PS[b + 25]) && (t > 0.3 || PS[b + 25] > 0 || q * sGR[k] < 2200)) if (q * sGR[k - 1] < sRD[PS[b + 31]] * 0.92) shift(ac, -1); }
  }
}
function shift(ac, ad) {
  let b = ac * PSN - PSN, g = PS[b + 20] + ad, k = PS[b + 31];
  if (g >= 0 && g <= sNG[k]) if (g > 0 || vU < 2 || ac > 1) { PS[b + 20] = g; PS[b + 21] = sSH[k]; PS[b + 23] = 0.35; }
}
// the steering: ast -1 (right) .. 1 (left) -> the wheels' angle; as far as the tyres can use it at this speed. hnA: the hands, which do not jump
let hnA = 0, hnB = 0;
function steer(ast, adt) {
  let v = Math.abs(vU), m = 0, t = 0, b = 0, q = 0;
  // (a key is all or nothing, hands are not: they start slowly and arrive slowly)
  q = 9; if (ast == 0) q = 11; if (ast * hnA < 0) q = 14; hnB += (ast - hnB) * (1 - 1 / (1 + adt * q)); hnA += (hnB - hnA) * (1 - 1 / (1 + adt * 16));
  m = CWH[vK * 10 - 7] - CWH[vK * 10 - 2]; m = atand(m * sMU[vK] * 8.6 / (v * v + 12)) + 5.2; if (m > 32) m = 32;
  // (the wheels turn into a slide by themselves, as the hands of a driver would)
  if (v > 6 && vU > 0) { b = atand(vV / v); if (Math.abs(b) > 1.5 && aidOn == 1) b = b * 0.8; else b = b * 0.35; }
  t = hnA * m + b; q = 150 * adt; inS += lim1(t - inS, q); inS = lim1(inS, 36);
}
// a car more for the reckoning: kind ak with the engine, weight and grip of kind aq
function phNew(ak, aq) { let i = 0; while (i < PSN) { PS.push(0); i++; } PS[PS.length - PSN + 31] = aq * 1; i = 0; while (i < 4 * PWN) { PW.push(0); i++; } i = 0; while (i < PPN) { PCR.push(0); PCM.push(0); i++; } }
// all cars as they are now -> the picture's
function carsShow(adt) {
  let c = 1, b = 0, k = 0, i = 1, p = 0, q = 0, z = 0;
  while (c <= NC) {
    b = c * PSN - PSN; k = PS[b + 31]; p = CKN[c] * 10; z = (CWH[p - 7] - CWH[p - 2]) * (sFR[k] - 0.5);
    CPX[c] = PS[b + 1] - PS[b + 13] * sHG[k] - PS[b + 16] * z; CPY[c] = PS[b + 2] - PS[b + 14] * sHG[k] - PS[b + 17] * z; CPZ[c] = PS[b + 3] - PS[b + 15] * sHG[k] - PS[b + 18] * z; i = 1; while (i <= 9) { CRO[c * 9 - 9 + i] = PS[b + 9 + i]; i++; }
    i = 1; while (i <= 4) { q = c * 4 - 4 + i; p = q * PWN - PWN; z = PW[p + 2]; if (z > 0.07) z = 0.07; WUP[q] = z; WST[q] = PW[p + 15]; if (i < 3) WST[q] += PS[b + 26]; WRO[q] = mod(WRO[q] + PW[p + 1] * 57.29578 * adt + 720, 360); i++; }
    CBL[c] = 0; if (PS[b + 25] > 0.02) CBL[c] = 9; c++;
  }
}
