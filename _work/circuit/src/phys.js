// ============================================================
// Driving. Every wheel by itself: how much weight is on it, how fast it turns, how it slides; the body on its four springs over the surveyed
// ground; the engine's measured torque through the car's own gears. 240 steps a second.
// ============================================================
// the cars as they are: 1 McLaren P1 GTR, 2 Porsche 911 Turbo 3.0 (930), 3 BMW M3 (E30), 4 Nissan Skyline GT-R (R32), 5 Chevrolet Corvette C8
// kg with the driver; the share of it on the front wheels; how high its middle is; torque (Nm) at 1000, 2000 ... 9000 a minute; the limit
let sMA = [1515, 1270, 1275, 1505, 1730], sFR = [0.42, 0.38, 0.52, 0.59, 0.4], sHG = [0.42, 0.48, 0.49, 0.5, 0.45], sRD = [8250, 6800, 7250, 7800, 6600];
let sTQ = [500, 750, 900, 980, 1000, 990, 960, 880, 0, 150, 200, 300, 343, 336, 305, 230, 60, 0, 140, 175, 205, 230, 239, 226, 200, 130, 0, 170, 230, 320, 350, 345, 320, 283, 200, 0, 420, 500, 560, 600, 636, 580, 430, 200, 0];
// gears (8 a car), the last drive, how many; how much of the drive goes to the front; seconds without drive while it shifts
let sGR = [3.98, 2.61, 1.91, 1.48, 1.16, 0.91, 0.69, 0.69, 2.25, 1.304, 0.893, 0.656, 0.656, 0.656, 0.656, 0.656, 3.72, 2.4, 1.77, 1.26, 1, 1, 1, 1, 3.214, 1.925, 1.302, 1, 0.752, 0.752, 0.752, 0.752, 2.905, 1.759, 1.22, 0.878, 0.653, 0.508, 0.397, 0.329];
let sFD = [3.31, 4.222, 3.25, 4.111, 4.89], sNG = [7, 4, 5, 5, 8], s4W = [0, 0, 0, 0.35, 0], sSH = [0.05, 0.28, 0.22, 0.24, 0.06];
// grip; air: resistance and what presses it down (N at 1 m/s); the brakes (g); how often a second it bobs on its springs
let sMU = [1.64, 1.04, 1.1, 1.12, 1.26], sCD = [0.62, 0.435, 0.37, 0.46, 0.42], sCL = [1.44, 0.02, 0.06, 0.1, 0.28], sBK = [1.9, 1.05, 1.1, 1.15, 1.35], sHZ = [3.1, 1.9, 1.8, 1.9, 2];
// the player's car: which kind; its middle (x, z), turned (degrees), how fast forward, to the left, turning (radians); its height and that's speed; nose up, left side up and their speeds
let vK = 1, vX = 0, vZ = 0, vYaw = 0, vU = 0, vV = 0, vR = 0, vH = 0, vHv = 0, vTh = 0, vThv = 0, vPh = 0, vPhv = 0;
// its wheels: turning speed, the ground under them last time, weight on them, how much they slide (1: the most that grips), what they stand on
let wW = [0, 0, 0, 0], wG = [0, 0, 0, 0], wF = [0, 0, 0, 0], wS = [0, 0, 0, 0], wK = [0, 0, 0, 0], wT = [0, 0, 0, 0];
// the engine: turns a minute, gear (0: back), time left of a shift; the controls: throttle, brake, steering (degrees at the wheel), handbrake; helpers
let eN = 900, eG = 1, eS = 0, inT = 0, inB = 0, inS = 0, inH = 0, aidOn = 1, autoG = 1, vAx = 0, vAy = 0, hitV = 0;
// where on the circuit: the nearest point of the line, how far to its right, how far outside the edge (below 0: on it), the kind of ground (0 asphalt, 1 kerb, 2 sand, 3 grass, 4 other asphalt), a kerb's height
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
    if (t > 0 && e >= 0.1 && e < r) { rdT = 1; u = (k * LSTEP + rdA) * 2; u = Math.abs(u - Math.floor(u) - 0.5); rdH = 0.012 + 0.028 * u + (e - 0.1) * 0.03; if (t == 3 && e > 0.8) rdH += 0.05; }
  }
}
// a car of kind ak on the line's point, turned along it: the start, and back on the road
function carReset(ak, apoint, alat) {
  let k = mod(apoint + 2 * NLINE, NLINE), c = k * TKN, i = 1;
  vK = ak * 1; vX = $GPU_K[c + 1] - $GPU_K[c + 4] * alat; vZ = $GPU_K[c + 2] + $GPU_K[c + 3] * alat; vYaw = atand($GPU_K[c + 3] / ($GPU_K[c + 4] + 0.0000001)); if ($GPU_K[c + 4] < 0) vYaw += 180;
  vU = 0; vV = 0; vR = 0; vH = groundAt(vX, vZ); vHv = 0; vThv = 0; vPhv = 0; eN = 900; eG = 1; eS = 0; vAx = 0; vAy = 0; inS = 0;
  vTh = gsX * sind(vYaw) + gsZ * cosd(vYaw); vPh = gsX * cosd(vYaw) - gsZ * sind(vYaw);
  while (i <= 4) { wW[i] = 0; wG[i] = -1000; wS[i] = 0; i++; }
}
function torqueAt(ak, arpm) {
  let n = arpm / 1000, i = 0, b = ak * 9 - 9, t = 0;
  if (n < 1) n = 1; if (n > 8.99) n = 8.99;
  i = Math.floor(n); t = sTQ[b + i] + (sTQ[b + i + 1] - sTQ[b + i]) * (n - i);
  return t;
}
function M_SIGN(o, a) { o = 0; if (a > 0) o = 1; if (a < 0) o = -1; }

// one step of ah seconds
// what the drive control lets through of the throttle; how much the wheels may slide before it steps in
let tcT = 1, tcQ = 0.95;
function phStep(ah) {
  let h = ah * 1, m = sMA[vK], cb = vK * 10 - 10, wb = CWH[cb + 3] - CWH[cb + 8], a = wb * (1 - sFR[vK]), b = wb - a, sy = sind(vYaw), cy = cosd(vYaw), hg = sHG[vK], i = 0, x = 0, z = 0, wx = 0, wz = 0, g = 0, gx = 0, gz = 0, c = 0, d = 0, k = 0, W = 0, f = 0, fz = 0, sF = 0, sL = 0, sM = 0, sV = 0, sP = 0, sR = 0, vf = 0, vs = 0, sd = 0, cd = 1, vl = 0, vt = 0, r = 0, mu = 0, q = 0, sa = 0, sk = 0, s = 0, fl = 0, ft = 0, T = 0, B = 0, tq = 0, rat = 0, J = 0, wd = 0, Iz = 0, dv = 0, st = inS * 1, abs = 0, drag = 0, e = 0, lim = 0, D1 = 0, D2 = 0, thr = inT * 1;
  W = m * 9.81; dv = sCL[vK] * vU * vU; Iz = m * a * b * 1.02;
  // ---- the engine: its speed is the driven wheels' through the gears, a slipping clutch below that
  rat = sGR[vK * 8 - 8 + eG] * sFD[vK]; if (eG == 0) rat = 0 - 3.2 * sFD[vK];
  wd = (wW[3] + wW[4]) / 2; if (s4W[vK] > 0) wd = wd * 0.65 + (wW[1] + wW[2]) * 0.175;
  q = wd * rat * 9.5493; if (q < 900) q = 900;
  if (q < 3200 && thr > 0.05 && (eG < 2)) { e = 900 + 2600 * thr; if (e > q) q = e; }
  if (eS > 0) { eS = eS - h; if (eS < 0) eS = 0; q = eN + (q - eN) * 0.1; }
  eN += (q - eN) * 0.25;
  if (aidOn == 1 && thr > 0) {
    // (the wheels may slide a little more than they grip best, no more)
    s = wS[3]; if (wS[4] > s) s = wS[4]; if (s > tcQ) { tcT -= (s - 0.95) * h * 14; } else tcT += h * 2.2; if (tcT < 0.06) tcT = 0.06; if (tcT > 1) tcT = 1; thr = thr * tcT;
  }
  tq = 0;
  if (eS == 0) { tq = torqueAt(vK, eN) * thr; if (eN > sRD[vK]) tq = 0; if (thr < 0.05 && eN > 1000) tq = 0 - (18 + eN * 0.011) * m / 1500; tq = tq * rat * 0.9; }
  B = inB * sBK[vK] * W;
  i = 1;
  while (i <= 4) {
    // left front, right front, left rear, right rear
    if (i < 3) { z = a; x = CWH[cb + 1]; r = CWH[cb + 4]; sd = sind(st); cd = cosd(st); k = 0.5 * m * sFR[vK]; } else { z = 0 - b; x = CWH[cb + 6]; r = CWH[cb + 9]; sd = 0; cd = 1; k = 0.5 * m * (1 - sFR[vK]); }
    if (i == 2 || i == 4) x = 0 - x;
    wx = vX + sy * z + cy * x; wz = vZ + cy * z - sy * x;
    g = groundAt(wx, wz); gx = gsX; gz = gsZ; roadAt(wx, wz); g += rdH; wK[i] = rdT;
    if (wG[i] < -900) wG[i] = g;
    // ---- the spring and what it carries
    d = sHZ[vK] * 6.2832; f = k * 9.81; c = g - (vH + z * vTh + x * vPh); e = (g - wG[i]) / h - (vHv + z * vThv + x * vPhv); wG[i] = g;
    if (e > 3) e = 3; if (e < -3) e = -3;
    fz = f + k * d * d * c + 2 * 0.42 * k * d * e; if (c > 0.09) fz += (c - 0.09) * k * 4000;
      if (fz < 0) fz = 0; if (fz > f * 6) fz = f * 6;
    wF[i] = fz;
    // ---- the tyre
    vf = vU - vR * x; vs = vV + vR * z; vl = vf * cd + vs * sd; vt = vs * cd - vf * sd;
    mu = sMU[vK]; drag = 0.012; if (rdT == 1) mu = mu * 0.93; if (rdT == 2) { mu = mu * 0.56; drag = 0.13; } if (rdT == 3) { mu = mu * 0.52; drag = 0.06; } if (rdT == 4) mu = mu * 0.97;
    mu = mu * (1.06 - 0.06 * fz / f); if (mu < 0.3) mu = 0.3;
    if (i > 2) mu = mu * 1.03;
    q = Math.abs(vl); if (q < 2.5) q = 2.5;
    sk = (wW[i] * r - vl) / q / 0.095; sa = 0 - vt / q / 0.125;
    s = Math.sqrt(sk * sk + sa * sa); wS[i] = s; if (s < 0.0001) s = 0.0001;
    // (up to the most it grips at 1, a little less the more it slides)
    if (s < 1) d = s * (1.92 - s * (0.84 + 0.08 * s)); else { d = 1 - 0.22 * (1 - 1 / (1 + (s - 1) * 0.55)); }
    d = d * mu * fz; fl = d * sk / s; ft = d * sa / s;
    // ---- the wheel: drive, brake, the road
    T = 0; if (i > 2) T = tq * 0.5 * (1 - s4W[vK]); else T = tq * 0.5 * s4W[vK];
    if (i > 2) { T -= (wW[i] - wW[7 - i]) * 45; } else if (s4W[vK] > 0) T -= (wW[i] - wW[3 - i]) * 25;
    lim = B * 0.5 * r; if (i < 3) lim = lim * 0.62; else lim = lim * 0.38;
    if (aidOn == 1 && inB > 0 && vl > 3) { if (sk < -0.95) { q = 1 + (sk + 0.95) * 1.6; if (q < 0.05) q = 0.05; lim = lim * q; } }
    if (i > 2 && inH > 0) lim += W * 0.5 * r * inH;
    J = 1.1; if (i > 2) J += 0.09 * rat * rat * (1 - s4W[vK]) * 0.5; else if (s4W[vK] > 0) J += 0.09 * rat * rat * s4W[vK] * 0.5;
    // (how fast the road's hold grows as the wheel turns faster: taken into the step, or it would shake)
    q = Math.abs(vl); if (q < 2.5) q = 2.5; e = 1.9 * mu * fz * r * r / q / 0.095 * h; if (s > 1) e = e * 0.25;
    wW[i] += (T - fl * r) * h / (J + e);
    // (a brake stops a wheel, it does not turn it back)
    q = lim * h / (J + e); if (wW[i] > q) wW[i] -= q; else if (wW[i] < 0 - q) wW[i] += q; else wW[i] = 0;
    if (rdT > 0) wT[i] += 1;
    sF += fl * cd - ft * sd - fz * (gx * sy + gz * cy) - fz * drag * clampS(vf); sL += fl * sd + ft * cd - fz * (gx * cy - gz * sy);
    sM += z * (fl * sd + ft * cd) - x * (fl * cd - ft * sd);
    sV += fz; sP += fz * z; sR += fz * x;
    if (i < 3) D1 += fl * cd - ft * sd; else D2 += fl;
    i++;
  }
  // ---- the car's own hold on itself: a single wheel's brake against a turn that is more than the steering asks for
  if (aidOn == 1 && vU > 5) {
    q = vU * st / 57.3 / (wb * (1 + vU * vU * 0.0009)); e = sMU[vK] * 9.81 * 1.05 / vU; if (q > e) q = e; if (q < 0 - e) q = 0 - e; q = vR - q; e = atand((vV - vR * b) / vU);
    if (Math.abs(q) > 0.04 && (q * vR > 0 || Math.abs(e) > 4)) { d = 0 - q * Iz * 5; lim = 0.32 * W * sMU[vK]; if (d > lim) d = lim; if (d < 0 - lim) d = 0 - lim; sM += d; sF -= Math.abs(d) * 0.5; }
  }
  // ---- the body
  sF -= sCD[vK] * vU * Math.abs(vU);
  vAx += (sF / m - vAx) * 0.06; vAy += (sL / m - vAy) * 0.06;
  q = vU + (sF / m + vR * vV) * h; vV += (sL / m - vR * vU) * h; vU = q; vR += sM / Iz * h;
  // (standing still is standing still)
  if (inB > 0.1 && Math.abs(vU) < 0.35 && inT == 0) { vU = vU * 0.8; vV = vV * 0.8; vR = vR * 0.8; }
  if (Math.abs(vU) < 1) { vV = vV * 0.98; vR = vR * 0.97; }
  vX += (vU * sy + vV * cy) * h; vZ += (vU * cy - vV * sy) * h; vYaw += vR * 57.29578 * h;
  vHv += (sV / m - 9.81) * h;
  // (what the air presses down is the road's to carry as well)
  vHv -= dv / m * h;
  vThv += (sP + (D1 + D2) * hg) / (m * a * b * 1.05) * h; vPhv += (sR + (sL) * hg) / (m * 0.42) * h;
  vThv = vThv * (1 - 0.6 * h); vPhv = vPhv * (1 - 2.5 * h);
  vH += vHv * h; vTh += vThv * h; vPh += vPhv * h;
}
function clampS(av) { let v = av * 1; if (v > 1) v = 1; if (v < -1) v = -1; return v; }

// ---- walls: the car's four corners must not be beyond any of them
function wallsHit() {
  let i = 0, n = WLL.length / 4, x0 = 0, z0 = 0, dx1 = 0, dz1 = 0, l = 0, u = 0, v = 0, j = 0, cx = 0, cz = 0, sy = sind(vYaw), cy = cosd(vYaw), hx = 0, hz = 0, nx = 0, nz = 0, p = 0, w = 0, best = 0, vx = 0, vz = 0, rx = 0, rz = 0, vn = 0, t = 0, k = 0, m = sMA[vK], Iz = m * 1.75, J = 0, f = 0;
  while (i < n) {
    x0 = WLL[i * 4 + 1]; z0 = WLL[i * 4 + 2];
    if (Math.abs(x0 - vX) < 30 && Math.abs(z0 - vZ) < 30) {
      dx1 = WLL[i * 4 + 3] - x0; dz1 = WLL[i * 4 + 4] - z0; l = Math.sqrt(dx1 * dx1 + dz1 * dz1);
      if (l > 0.01) {
        dx1 = dx1 / l; dz1 = dz1 / l; u = (vX - x0) * dx1 + (vZ - z0) * dz1; nx = 0 - dz1; nz = dx1; v = (vX - x0) * nx + (vZ - z0) * nz; if (v < 0) { nx = 0 - nx; nz = 0 - nz; v = 0 - v; }
        if (u > -2.6 && u < l + 2.6 && v < 2.6) {
          j = 0; best = 0;
          while (j < 4) {
            hx = 0.93; if (j > 1) hx = -0.93; hz = 2.15; if (mod(j, 2) == 1) hz = -2.15;
            cx = sy * hz + cy * hx; cz = cy * hz - sy * hx; w = (vX + cx - x0) * dx1 + (vZ + cz - z0) * dz1; p = 0.05 - v - cx * nx - cz * nz;
            if (p > best && w > -0.2 && w < l + 0.2) { best = p; rx = cx; rz = cz; }
            j++;
          }
          if (best > 0) {
            vX += nx * best; vZ += nz * best; vx = vU * sy + vV * cy; vz = vU * cy - vV * sy;
            // (turning to the left moves a place r by (r.z, -r.x))
            vn = (vx + vR * rz) * nx + (vz - vR * rx) * nz;
            if (vn < 0) {
              k = rz * nx - rx * nz; J = 0 - 1.25 * vn / (1 / m + k * k / Iz); f = (vx + vR * rz) * dx1 + (vz - vR * rx) * dz1; t = J * 0.25; if (t > Math.abs(f) * m * 0.4) t = Math.abs(f) * m * 0.4; if (f > 0) t = 0 - t;
              vx += (J * nx + t * dx1) / m; vz += (J * nz + t * dz1) / m; vR += (k * J + (rz * dx1 - rx * dz1) * t) / Iz; vU = vx * sy + vz * cy; vV = vx * cy - vz * sy; if (0 - vn > hitV) hitV = 0 - vn;
            }
          }
        }
      }
    }
    i++;
  }
}

// ---- gears by themselves
let gT0 = 0;
function gearbox(adt) {
  let q = 0, up = 0;
  gT0 -= adt;
  if (autoG == 1 && eS == 0 && eG > 0 && gT0 <= 0) {
    up = sRD[vK] * 0.965; q = vU / CWH[vK * 10 - 1] * sFD[vK] * 9.5493;
    if (eN > up && eG < sNG[vK] && q * sGR[vK * 8 - 8 + eG] > up * 0.8) shift(1);
    else if (eG > 1) { if (q * sGR[vK * 8 - 9 + eG] < sRD[vK] * (0.62 + 0.24 * inT + 0.2 * inB) && (inT > 0.3 || inB > 0 || q * sGR[vK * 8 - 8 + eG] < 2200)) if (q * sGR[vK * 8 - 9 + eG] < sRD[vK] * 0.92) shift(-1); }
  }
}
function shift(ad) {
  let g = eG + ad;
  if (g >= 0 && g <= sNG[vK]) if (g > 0 || vU < 2) { eG = g; eS = sSH[vK]; gT0 = 0.35; }
}
// the steering: ast -1 (right) .. 1 (left) -> the wheels' angle; as far as the tyres can use it at this speed
function steer(ast, adt) {
  let v = Math.abs(vU), m = 0, t = 0, b = 0, q = 0;
  m = CWH[vK * 10 - 7] - CWH[vK * 10 - 2]; m = atand(m * sMU[vK] * 9 / (v * v + 12)) + 7.5; if (m > 32) m = 32;
  // (the wheels turn into a slide by themselves, as the hands of a driver would)
  if (v > 6 && vU > 0) { b = atand(vV / v); if (Math.abs(b) > 1.5 && aidOn == 1) b = b * 0.75; else b = b * 0.3; } 
  t = ast * m + b; q = 95 * adt; if (ast == 0) q = 130 * adt; if (Math.abs(t - inS) < q) inS = t; else if (t > inS) inS += q; else inS -= q;
  if (inS > 36) inS = 36; if (inS < -36) inS = -36;
}
// the player's car as it is now -> the picture's car 1
function carShow(adt) {
  let cb = vK * 10 - 10, wb = CWH[cb + 3] - CWH[cb + 8], a = wb * (1 - sFR[vK]), b = wb - a, sy = sind(vYaw), cy = cosd(vYaw), q = (a - b) / 2, i = 1, z = 0, x = 0, t = 0;
  // (the middle of its axles is a little ahead of or behind its weight's)
  CPX[1] = vX + sy * q; CPZ[1] = vZ + cy * q; CPY[1] = vH + vTh * q;
  carTurn(1, vYaw, vTh * sy + vPh * cy, vTh * cy - vPh * sy);
  while (i <= 4) {
    if (i < 3) { z = a; x = CWH[cb + 1]; WST[i] = inS; } else { z = 0 - b; x = CWH[cb + 6]; WST[i] = 0; } if (i == 2 || i == 4) x = 0 - x;
    t = wG[i] - (vH + z * vTh + x * vPh); if (t > 0.07) t = 0.07; if (t < -0.09) t = -0.09; if (wG[i] < -900) t = 0; WUP[i] = t; WRO[i] = mod(WRO[i] + wW[i] * 57.29578 * adt + 360, 360); i++;
  }
  CBL[1] = 0; if (inB > 0.02) CBL[1] = 9;
}
