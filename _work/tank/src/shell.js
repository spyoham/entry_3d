// ============================================================
// Shells: how they fly, what they go through, what is behind it. Nothing has hit points: a shell meets the plates that are to be seen (every triangle of a tank knows how thick its part is,
// $GPU_A), loses force in each by its thickness and slant; behind a plate fly splinters; the crew, the ammunition and the machines sit there as boxes (INS).
//   SHL, SHN numbers a shell: 1 kind (1 solid, 2 with a charge, 3 with a hard core, 4 in a sabot, 5 high explosive, 6 hollow charge), 2 calibre (mm), 3 kg, 4 m/s, 5 charge (g of TNT), 6 .. 10 what it goes through at 100, 500, 1000, 1500, 2000 m (mm, straight), 11 the air
//   INS, INN numbers a thing: 1 what (1 commander, 2 gunner, 3 loader, 4 driver, 5 radio operator, 6 ammunition, 7 engine, 8 gearbox, 9 fuel, 10 breech, 11 traverse gear), 2 in what (0 hull, 1 turret, 2 gun), 3 .. 5 middle, 6 .. 8 half its size, 9 rounds
// ============================================================
const SMAX = 16, MMX = 30;
// on their way: 1 flies (2: it has come off a plate already), whose, which, where, how fast, how far already, where it was in the last picture
let SHA = [], SHO = [], SHI = [], SHX = [], SHY = [], SHZ = [], SHU = [], SHV = [], SHW = [], SHD = [], SHP = [], SHQ = [], SHR = [];
// how whole each thing inside each tank is (100 .. 0)
let MDS = [];
// what the last hit did (for the words and the picture of it): number of the hit, by whom, whom, how it went (1 through, 2 off, 3 stuck, 4 burst outside, 5 a track), the armour it met (mm, counted straight), the angle, crew out, 1 ammunition, fire, dead
let htN = 0, htO = 0, htC = 0, htR = 0, htA = 0, htG = 0, htM = 0, htB = 0, htF = 0, htD = 0, htS = '';
// its ways, as the hull sees them: 8 numbers each: from, to, 1 the shell 2 a splinter, 1 it met something
let HCS = [], hcN = 0, hcR = 0;
function shellsClear() { let i = 0; SHA = []; SHO = []; SHI = []; SHX = []; SHY = []; SHZ = []; SHU = []; SHV = []; SHW = []; SHD = []; SHP = []; SHQ = []; SHR = []; while (i < SMAX) { SHA.push(0); SHO.push(0); SHI.push(0); SHX.push(0); SHY.push(0); SHZ.push(0); SHU.push(0); SHV.push(0); SHW.push(0); SHD.push(0); SHP.push(0); SHQ.push(0); SHR.push(0); i++; } MDS = []; i = 0; while (i < 16 * MMX) { MDS.push(100); i++; } while (HCS.length < 400) HCS.push(0); htN = 0; hcN = 0; }
// ---- what a shell goes through at a distance (mm, straight)
function pierce(ai, ad) {
  let b = ai * SHN, d = ad * 1, i = 6, x = 100, y = 500, p = 0;
  if (d > 500) { i = 7; x = 500; y = 1000; } if (d > 1000) { i = 8; x = 1000; y = 1500; } if (d > 1500) { i = 9; x = 1500; y = 2000; }
  p = SHL[b + i] + (SHL[b + i + 1] - SHL[b + i]) * (d - x) / (y - x); if (p < SHL[b + 10] * 0.6) p = SHL[b + 10] * 0.6;
  return p;
}
// ---- the gun of tank ac fires
function fire(ac) {
  let c = ac * 1, k = TNK[c] * SPN - SPN, i = 1, j = 0, s = TKS[k + 26] + UCH[c] - 1, v = SHL[s * SHN + 4], a = 0, b = 0, cal = SHL[s * SHN + 2] / 88;
  while (i <= SMAX) { if (SHA[i] == 0) { j = i; i = SMAX; } i++; }
  if (j > 0) {
    gunAt(c, TKS[k + 15] + 0.35); a = rand(-100, 100) * 0.0000035; b = rand(-100, 100) * 0.0000035;
    SHA[j] = 1; SHO[j] = c; SHI[j] = s; SHX[j] = gnX; SHY[j] = gnY; SHZ[j] = gnZ; SHU[j] = (gnU + gnL * a + gnA * b) * v; SHV[j] = (gnV + gnM * a + gnB * b) * v; SHW[j] = (gnW + gnN * a + gnC * b) * v; SHD[j] = 0; SHP[j] = gnX; SHQ[j] = gnY; SHR[j] = gnZ;
    fxShot(gnX, gnY, gnZ, gnU, gnV, gnW, gnY - gUp(gnX, gnZ), 0.55 + 0.45 * cal); a = 5.2 / Math.sqrt(TKS[k + 1]) * cal * 0.55; UPV[c] += a * cosd(TTU[c]); URV[c] += a * sind(TTU[c]) * 1.3;
    URL[c] = loading(c); UCH[c] = USH[c]; sndShot(c, cal);
  }
}
// how long tank ac needs to load: without its loader somebody else does it
function loading(ac) { let k = TNK[ac] * SPN - SPN, t = TKS[k + 12] * (0.96 + rand(0, 8) / 100), n = crewOf(ac, 3); if (n == 0) t = t * 1.9; return t; }
// how many of kind aw in tank ac are left (crew: alive; things: whole enough)
function crewOf(ac, aw) { let k = TNK[ac] * SPN - SPN, b = TKS[k + 28] * INN, i = 1, n = 0, m = ac * MMX - MMX; while (i <= TKS[k + 29]) { if (INS[b + i * INN - 8] == aw && MDS[m + i] > 0) n++; i++; } return n; }
function crewAll(ac) { let k = TNK[ac] * SPN - SPN, b = TKS[k + 28] * INN, i = 1, n = 0, m = ac * MMX - MMX; while (i <= TKS[k + 29]) { if (INS[b + i * INN - 8] < 6 && MDS[m + i] > 0) n++; i++; } return n; }
// ---- all shells for adt seconds
function shellsStep(adt) {
  let i = 1, n = 0, j = 0, h = 0, v = 0, l = 0, s = 0, x = 0, y = 0, z = 0;
  while (i <= SMAX) {
    if (SHA[i] > 0) {
      SHP[i] = SHX[i]; SHQ[i] = SHY[i]; SHR[i] = SHZ[i]; s = SHI[i] * SHN; v = Math.sqrt(SHU[i] * SHU[i] + SHV[i] * SHV[i] + SHW[i] * SHW[i]); n = Math.ceil(v * adt / 16); h = adt / n; j = 0;
      while (j < n && SHA[i] > 0) {
        j++; SHV[i] -= 9.81 * h; v = Math.sqrt(SHU[i] * SHU[i] + SHV[i] * SHV[i] + SHW[i] * SHW[i]); l = 1 - SHL[s + 11] * v * h; SHU[i] = SHU[i] * l; SHV[i] = SHV[i] * l; SHW[i] = SHW[i] * l; v = v * l; l = v * h;
        ox = SHX[i]; oy = SHY[i]; oz = SHZ[i]; dx = SHU[i] / v; dy = SHV[i] / v; dz = SHW[i] / v; anyH = 0; noTr = 1; trace(l); noTr = 0;
        if (hK == 0) { SHX[i] += dx * l; SHY[i] += dy * l; SHZ[i] += dz * l; SHD[i] += l; if (SHD[i] > 4500 || SHY[i] < -60) SHA[i] = 0; }
        else {
          x = ox + dx * hT; y = oy + dy * hT; z = oz + dz * hT; SHX[i] = x; SHY[i] = y; SHZ[i] = z; SHD[i] += hT; l = SHL[s + 2] / 88;
          if (hK == 3 && hO > 0) strike(i);
          else {
            SHA[i] = 0; sndHit(x, y, z, 1);
            if (SHL[s + 1] >= 5) { fxEarth(x, y, z, l * 0.95); blast(i, x, y, z); }
            else if (hK == 3) { fxNew(); puffs(fxG, 4, 8, x - dx * 0.3, y, z - dz * 0.3, 0.3, 0 - dx * 3, 1.5, 0 - dz * 3, 2.5, 0.5, 1.6); }
            else { fxNew(); puffs(fxG, 7, 9, x, y + 0.2, z, 0.2, dx * 3, 5, dz * 3, 1.6, 0.28, 1.1); puffs(fxG, 4, 6, x, y + 0.3, z, 0.4, dx * 2, 1.2, dz * 2, 1.5, 0.5, 1.8); }
          }
        }
      }
    }
    i++;
  }
}
// (hrN: how many things inside have been hurt)
// ---- how the triangle hP of the thing hO faces the ray: -> skC the cosine (above 0: the ray goes in), skA its thickness (mm), skX skY skZ its direction
let hrN = 0, skC = 0, skA = 0, skX = 0, skY = 0, skZ = 0;
function plateAt() {
  let a = hP * 10, b = hO * 16 - 16, x = 0, y = 0, z = 0, l = 0;
  x = $GPU_T[a + 5] * $GPU_T[a + 9] - $GPU_T[a + 6] * $GPU_T[a + 8]; y = $GPU_T[a + 6] * $GPU_T[a + 7] - $GPU_T[a + 4] * $GPU_T[a + 9]; z = $GPU_T[a + 4] * $GPU_T[a + 8] - $GPU_T[a + 5] * $GPU_T[a + 7]; l = 1 / Math.sqrt(x * x + y * y + z * z); x = x * l * OBJ[b + 14]; y = y * l; z = z * l;
  skX = obC(b + 1, x, y, z); skY = obC(b + 2, x, y, z); skZ = obC(b + 3, x, y, z); skC = 0 - skX * dx - skY * dy - skZ * dz; skA = $GPU_A[hP * 9 + 4];
}
// a point of the world -> how the hull of tank ac sees it (from its 0): lcX lcY lcZ
let lcX = 0, lcY = 0, lcZ = 0;
function local(ac, ax, ay, az) { let b = ac * 9 - 9, x = ax - TPX[ac], y = ay - TPY[ac], z = az - TPZ[ac]; lcX = trR3(b + 1, x, y, z); lcY = trR3(b + 4, x, y, z); lcZ = trR3(b + 7, x, y, z); }
// a way for the picture of the hit: al m from ox oy oz along dx dy dz
function way(ac, al, ak, am) {
  let n = hcN * 8; if (hcR == 1 && hcN < 48) { local(ac, ox, oy, oz); HCS[n + 1] = lcX; HCS[n + 2] = lcY; HCS[n + 3] = lcZ; local(ac, ox + dx * al, oy + dy * al, oz + dz * al); HCS[n + 4] = lcX; HCS[n + 5] = lcY; HCS[n + 6] = lcZ; HCS[n + 7] = ak * 1; HCS[n + 8] = am * 1; hcN++; }
}
// ---- shell ai has met a tank (hP, hO, hT say where): through its plates one after the other as long as it has force left
function strike(ai) {
  let i = ai * 1, s = SHI[i] * SHN, kd = SHL[s + 1], cal = SHL[s + 2], c = 1, w = SHO[i], p = 0, p0 = 0, n = 0, run = 1, a = 0, k = 0, r = 0, f = 0, fz = -1, got = 0, x = 0, y = 0, z = 0, ob = 0, l = 0, q = 0, sx = dx, sy = dy, sz = dz, first = 1, side = 0, bx = 0, gone = 0, gw = 0, sa = SHA[i]; hrN = 0;
  while (c < NT && TFE[c] < hO) c++;
  p0 = pierce(SHI[i], SHD[i]) * (0.95 + rand(0, 100) / 1000); p = p0; SHA[i] = 0; hcR = 0; /* (one that has come off a plate goes on in the same picture) */ if (w == PL || c == PL) { hcR = 1; if (sa == 1 || hxC != c) hitOpen(c); } htN++; htO = w; htC = c; htR = 3; htA = 0; htG = 0; htM = crewAll(c); htB = 0; htF = 0; htD = 0; htS = SHM[SHI[i] + 1];
  // (the way to it: the last three metres)
  ox = SHX[i] - dx * 3; oy = SHY[i] - dy * 3; oz = SHZ[i] - dz * 3; way(c, 3, 1, 0); ox = SHX[i]; oy = SHY[i]; oz = SHZ[i];
  while (run == 1 && n < 48) {
    n++; plateAt(); ob = hO - TFO[c]; a = skA;
    if (skC > 0.01 && a > 0.4) {
      // the track, its wheels: it breaks
      if (ob > 3) { r = 0; q = $GPU_T[hP * 10 + 10]; q = q - Math.floor(q / 1000) * 1000; if (q == ITRK) r = 100; else r = 30; if (kd == 5) r = 100; if (rand(1, 100) <= r && cal > 30) { side = 1; if (hO >= TFS[c]) side = 2; torn(c, side); if (htR == 3) htR = 5; } if (a > 25) a = 25; }
      // the barrel, ahead of its shield
      if (ob == 3 && got == 0 && cal > 30) { gunAt(c, 0); if ((ox - gnX) * gnU + (oy - gnY) * gnV + (oz - gnZ) * gnW > 1.5) { htR = 6; got = 1; hurt(c, breechOf(c), 200, w); } }
      r = acosd(skC); if (first == 1 && a > 12) { htG = r; first = 0; }
      // the slant: worth more than its way through it is longer, less so for a shell much thicker than the plate
      k = 1.42; if (kd == 3) k = 1.75; if (kd == 4) k = 1.6; if (kd == 5) k = 1; if (kd == 6) k = 1; if (cal > a * 2.5 && k > 1.15) k = 1.15; q = skC; if (q < 0.12) q = 0.12; a = a / ex(k * Math.log(q));
      // off it goes
      f = (r - 63) / 13; if (kd == 3) f = (r - 58) / 12; if (kd == 6) f = (r - 72) / 8; if (kd == 5) f = (r - 80) / 8; if (cal > skA * 2.8) f = f - 0.8; if (skA > 11 && f > 0 && rand(0, 1000) < f * 1000 && kd != 5) {
        run = 0; htR = 2; htA += a; q = 2 * skC; sx = dx + skX * q; sy = dy + skY * q; sz = dz + skZ * q; x = dx; y = dy; z = dz; dx = sx; dy = sy; dz = sz; way(c, 2, 1, 0); fxNew(); puffs(fxG, 8, 5, ox, oy, oz, 0.1, sx * 22, sy * 22, sz * 22, 6, 0.12, 0.16); puffs(fxG, 4, 3, ox, oy, oz, 0.1, sx * 3, sy * 3, sz * 3, 1, 0.25, 0.8); sndHit(ox, oy, oz, 2);
        SHA[i] = 2; SHX[i] = ox + sx * 0.05; SHY[i] = oy + sy * 0.05; SHZ[i] = oz + sz * 0.05; q = SHL[s + 4] * 0.45; SHU[i] = sx * q; SHV[i] = sy * q; SHW[i] = sz * q; SHD[i] = SHD[i] + 1700;
      } else {
        htA += a; if (kd >= 5 && fz < 0 && skA > 1) fz = 0;
        if (a > p || kd == 5 && (skA < 12 || ob > 3)) { run = 0; if (kd == 5) { if (htR == 3) htR = 4; } /* (only a skirt or something hung on it was pierced) */ if (got == 1 && htR == 1 && gw < 1.1 && hrN == 0) { got = 0; htR = 3; } fxNew(); puffs(fxG, 8, 4, ox, oy, oz, 0.1, skX * 9, skY * 9, skZ * 9, 5, 0.2 + cal * 0.002, 0.14); puffs(fxG, 3, 4, ox + skX * 0.2, oy + skY * 0.2, oz + skZ * 0.2, 0.15, skX * 3, skY * 3, skZ * 3, 1.5, 0.3, 1.1); if (kd >= 5) { fxEarth(ox + skX * 0.4, oy + skY * 0.4, oz + skZ * 0.4, cal / 100); blast(i, ox, oy, oz); } sndHit(ox, oy, oz, 3); }
        else {
          p -= a;
          // it is through a real plate: what breaks out of its back flies on, the shell's own fuse is lit
          if (skA > 11 && ob <= 3) {
            if (got == 0) { htR = 1; got = 1; fxNew(); puffs(fxG, 8, 4, ox, oy, oz, 0.1, skX * 12, skY * 12, skZ * 12, 5, 0.3, 0.15); puffs(fxG, 3, 5, ox + skX * 0.2, oy + skY * 0.2, oz + skZ * 0.2, 0.15, skX * 4, skY * 4, skZ * 4, 1.5, 0.35, 1.3); sndHit(ox, oy, oz, 4); }
            l = skA / 1000 / q + 0.012; x = ox; y = oy; z = oz; ox += dx * l; oy += dy * l; oz += dz * l; r = 15 + cal / 5 + skA / 9; if (kd == 3 || kd == 4) r = r * 0.75; if (kd == 6) r = 16; if (r > 46) r = 46; q = 44; if (kd == 6) q = 18; splinters(c, w, r, q, 46 + cal * 0.34); ox = x; oy = y; oz = z; dx = sx; dy = sy; dz = sz;
            if ((kd == 2 || kd == 5) && fz < 0) fz = 0; if (kd == 5 && fz == 0) fz = 0.01;
          }
        }
      }
    }
    if (run == 1) {
      // on to the next plate, and what sits between here and there
      ox += dx * 0.003; oy += dy * 0.003; oz += dz * 0.003; noTr = 1; anyH = 0; trace(9); noTr = 0; l = hT; if (hK != 3 || hO <= TFO[c] || hO > TFE[c]) { run = 0; gone = 1; l = 5; }
      r = 1.1; if (kd == 5) r = 0.25;
      if (got == 1 && (kd == 2 || kd == 5) && fz >= 0 && fz + l > r * 0.75) {
        // the charge goes off: splinters all round
        q = r * 0.75 - fz; if (q < 0.05) q = 0.05; if (q > l) q = l; bx = core(c, w, q, p); way(c, q, 1, 1); x = hP; y = hO; ox += dx * q; oy += dy * q; oz += dz * q; wave(c, w, SHL[s + 5]); r = 58 + SHL[s + 5] / 2; if (r > 110) r = 110; q = 64 + SHL[s + 5] / 5; if (q > 120) q = 120; splinters(c, w, r, 180, q); run = 0;
      } else {
        if (got == 1) gw += l; q = core(c, w, l, p); p -= q; way(c, l, 1, got); if (got == 1 && fz >= 0) fz += l; if (kd == 6) p -= l * 60;
        if (run == 1) { ox += dx * l; oy += dy * l; oz += dz * l; hP = crP; hO = crO; hT = 0; if (p <= 0) run = 0; }
      }
    }
  }
  dx = sx; dy = sy; dz = sz;
  // (only something thin was in its way: it flies on, and nobody has noticed)
  if (gone == 1 && got == 0 && htR == 3) { htN = htN - 1; hcR = 0; SHA[i] = sa; SHX[i] = ox + dx * 0.02; SHY[i] = oy + dy * 0.02; SHZ[i] = oz + dz * 0.02; }
  else { if (got == 1) { htM = htM - crewAll(c); after(c, w); } else htM = 0; if (hcR == 1) hitDone(c); told(c, w); }
}
// a track of tank ac is torn: 1 the left one, 2 the right one
function torn(ac, as) { if (as == 1) { if (UKL[ac] <= 0) sndLink(ac); UKL[ac] = 15; } else { if (UKR[ac] <= 0) sndLink(ac); UKR[ac] = 15; } }
// which of the things inside is the breech
function breechOf(ac) { let k = TNK[ac] * SPN - SPN, b = TKS[k + 28] * INN, i = 1, n = 1; while (i <= TKS[k + 29]) { if (INS[b + i * INN - 8] == 10) n = i; i++; } return n; }
// the blow of af g going off at ox oy oz inside tank ac: who sits near it
function wave(ac, aw, af) {
  let k = TNK[ac] * SPN - SPN, b = TKS[k + 28] * INN, i = 1, j = 0, x = 0, y = 0, z = 0, r = 0.75 + Math.sqrt(af) * 0.08;
  if (r > 2.8) r = 2.8;
  while (i <= TKS[k + 29]) { if (INS[b + 1] < 6) { j = (TFO[ac] + INS[b + 2] + 1) * 16 - 16; x = INS[b + 3]; y = INS[b + 4]; z = INS[b + 5]; x = OBJ[j + 10] + obC(j + 1, x, y, z) - ox; y = OBJ[j + 11] + obC(j + 2, INS[b + 3], y, z) - oy; z = OBJ[j + 12] + obC(j + 3, INS[b + 3], INS[b + 4], z) - oz; x = Math.sqrt(x * x + y * y + z * z) / r; if (x < 1) hurt(ac, i, 110 * (1 - x) + 20, aw); } b += INN; i++; }
}
// (what core() must not forget: which triangle comes next)
let crP = 0, crO = 0;
// ---- the shell itself through what is inside tank ac: al m on, force ap left -> what that takes off it (mm)
function core(ac, aw, al, ap) {
  let t = 0, n = 0, sum = 0; crP = hP; crO = hO; mdT = 0;
  while (n < 6 && t < al) { n++; inside(ac, t, al); if (mdI > 0) { hurt(ac, mdI, 250, aw); sum += 14 + 25 * mdH; t = mdT + 0.01 + mdL; } else t = al + 1; }
  return sum;
}
// which thing inside tank ac the way from ox oy oz along dx dy dz meets first, at to al m -> mdI (0 none), mdT where, mdL how long it is in it, mdH 1 a machine 0 a person
let mdI = 0, mdT = 0, mdL = 0, mdH = 0;
function inside(ac, at, al) {
  let k = TNK[ac] * SPN - SPN, b = TKS[k + 28] * INN, i = 1, n = TKS[k + 29], j = 0, body = -1, x = 0, y = 0, z = 0, u = 0, v = 0, w = 0, lx = 0, ly = 0, lz = 0, ex = 0, ey = 0, ez = 0, t0 = 0, t1 = 0, a = 0, c = 0, best = al * 1, m = ac * MMX - MMX;
  mdI = 0;
  while (i <= n) {
    if (INS[b + 2] != body) {
      body = INS[b + 2]; j = (TFO[ac] + body + 1) * 16 - 16; x = ox - OBJ[j + 10]; y = oy - OBJ[j + 11]; z = oz - OBJ[j + 12]; lx = obR(j + 1, x, y, z); ly = obR(j + 4, x, y, z); lz = obR(j + 7, x, y, z);
      M_INV(ex, obR(j + 1, dx, dy, dz)); M_INV(ey, obR(j + 4, dx, dy, dz)); M_INV(ez, obR(j + 7, dx, dy, dz));
    }
    u = (INS[b + 3] - lx) * ex; v = Math.abs(INS[b + 6] * ex); t0 = u - v; t1 = u + v; u = (INS[b + 4] - ly) * ey; v = Math.abs(INS[b + 7] * ey); if (u - v > t0) t0 = u - v; if (u + v < t1) t1 = u + v; u = (INS[b + 5] - lz) * ez; v = Math.abs(INS[b + 8] * ez); if (u - v > t0) t0 = u - v; if (u + v < t1) t1 = u + v;
    if (t0 < at) t0 = at * 1;
    if (t0 < t1 && t0 < best) { best = t0; mdI = i; mdT = t0; mdL = t1 - t0; mdH = 1; if (INS[b + 1] < 6) mdH = 0; }
    i++; b += INN;
  }
}
// ---- an splinters from ox oy oz round dx dy dz, at most aq degrees from it, each as strong as ae: every one flies until it meets a thing inside or a plate
function splinters(ac, aw, an, aq, ae) {
  let n = 0, u = 0, v = 0, w = 0, a = 0, r = 0, x = dx, y = dy, z = dz, ax = 0, ay = 0, az = 0, bx = 0, by = 0, bz = 0, l = 0, pp = hP, po = hO, pt = hT;
  // (two directions across it)
  if (Math.abs(y) < 0.9) { ax = z; az = 0 - x; } else { ay = 0 - z; az = y; } l = 1 / Math.sqrt(ax * ax + ay * ay + az * az); ax = ax * l; ay = ay * l; az = az * l; bx = y * az - z * ay; by = z * ax - x * az; bz = x * ay - y * ax;
  while (n < an) {
    n++; r = rand(0, 1000) / 1000; if (aq > 100) { u = 1 - 2 * r; } else u = 1 - (1 - cosd(aq)) * r * r; v = Math.sqrt(1 - u * u); a = rand(0, 360); w = v * sind(a); v = v * cosd(a);
    dx = x * u + ax * v + bx * w; dy = y * u + ay * v + by * w; dz = z * u + az * v + bz * w; noTr = 1; anyH = 0; trace(4.5); noTr = 0; l = hT; if (hK != 3) l = 0.7; inside(ac, 0, l);
    if (mdI > 0) { way(ac, mdT + 0.05, 2, 1); hurt(ac, mdI, ae * (0.55 + rand(0, 90) / 100), aw); } else if (mod(n, 2) == 0) way(ac, l, 2, 0);
  }
  dx = x; dy = y; dz = z; hP = pp; hO = po; hT = pt;
}
// ---- the thing am inside tank ac takes ae
function hurt(ac, am, ae, aw) {
  let j = ac * MMX - MMX + am, k = TNK[ac] * SPN - SPN, w = INS[(TKS[k + 28] + am - 1) * INN + 1], e = ae * 1, was = MDS[j];
  hrN++;
  if (UAL[ac] > 0) {
    if (w < 6) e = e * 1.5; if (w == 7) e = e * 0.42; if (w == 8) e = e * 0.45; if (w == 9) e = e * 0.7; if (w == 10) e = e * 0.8; if (w == 6) e = e * 0.55;
    MDS[j] = was - e; if (MDS[j] < 0) MDS[j] = 0;
    // ammunition: it may go off at once, or begin to burn; petrol burns, an engine now and then
    if (w == 6 && INS[(TKS[k + 28] + am - 1) * INN + 9] > 0) { if (MDS[j] <= 0 && was > 0) { if (rand(1, 100) <= 55) htB = 1; else { ablaze(ac, aw); UFP[ac] = 65; } } }
    if (w == 9 && rand(1, 100) < e * 0.55) ablaze(ac, aw); if (w == 7 && rand(1, 100) < e * 0.22) ablaze(ac, aw);
  }
}
// it begins to burn: whose doing, how long they will need to put it out
function ablaze(ac, aw) { if (UFI[ac] == 0) { UFI[ac] = 0.1; UFP[ac] = 18; UFB[ac] = aw * 1; UFX[ac] = 7 + rand(0, 60) / 10; } }
// ---- what it means for the tank (with less than half of them left they leave it)
function after(ac, aw) {
  let c = ac * 1, k = TNK[c] * SPN - SPN, b = TKS[k + 28] * INN, m = c * MMX - MMX, i = 1, w = 0, g = 1, e = 1;
  if (UAL[c] > 0) {
    UEN[c] = 1; UGB[c] = 1; UBR[c] = 1; UTG[c] = 1;
    while (i <= TKS[k + 29]) { w = INS[b + 1]; e = MDS[m + i]; if (w == 7) { if (e < 60) UEN[c] = 0.5; if (e <= 0) UEN[c] = 0; } if (w == 8 && e <= 0) UGB[c] = 0; if (w == 10 && e < 35) UBR[c] = 0; if (w == 11 && e < 50) UTG[c] = 0.22; b += INN; i++; }
    if (UFI[c] > 0) htF = 1; if (htB == 1) lost(c, aw, 1); else if (crewAll(c) * 2 < TKS[k + 14]) lost(c, aw, 2);
  }
}
// ---- a charge that goes off outside at ax ay az: tracks near it break, thin roofs do not hold large ones
function blast(ai, ax, ay, az) {
  let c = 1, s = SHI[ai] * SHN, r = Math.sqrt(SHL[s + 5]) / 26, k = 0, d = 0;
  while (c <= NT) { if (UAL[c] > 0) { local(c, ax, ay, az); k = TNK[c] * SPN - SPN; if (Math.abs(lcZ) < TKS[k + 30] + r * 0.6 && lcY < 1.3) { d = Math.abs(lcX) - TKS[k + 32]; if (d < r * 0.7 && Math.abs(lcX) > TKS[k + 32] * 0.4) { if (lcX > 0) torn(c, 1); else torn(c, 2); } } } c++; }
}
// ---- tank ac is lost: by tank aw, 1 its ammunition went off, 2 nobody is left, 3 burnt out
function lost(ac, aw, ah) {
  let c = ac * 1, b = c * 9 - 9, i = 0;
  if (UAL[c] > 0) {
    UAL[c] = 0; UTH[c] = 0; UST[c] = 0; htD = ah * 1; UBN[c] = 0;
    if (ah == 1) { fxBoom(TPX[c], TPY[c] + 1.6, TPZ[c], 1); THW[c] = 0.01; THX[c] = 0; THY[c] = 0; THZ[c] = 0; THP[c] = 0; THQ[c] = 0; THU[c] = 7 + rand(0, 50) / 10; THV[c] = rand(-100, 100) / 100; UBN[c] = 45; TBR[c] = 1; sndBoom(c); }
    if (ah == 3) { UBN[c] = 40; } if (ah == 2 && UFI[c] > 0) UBN[c] = 30;
    fell(c, aw, ah);
  }
}
// how long a wreck still burns
let UBN = [];
// ---- fire, repairs, a turret that flies: every tank, adt seconds
function harm(adt) {
  let c = 1, b = 0, i = 0, k = 0, m = 0, q = 0, dt = adt * 1;
  while (c <= NT) {
    b = c * 9 - 9; k = TNK[c] * SPN - SPN;
    if (URL[c] > 0 && crewAll(c) > 1) URL[c] -= dt;
    if (UAL[c] > 0 && UFI[c] > 0) {
      // (they fight it; if they cannot, it takes them)
      UFI[c] += dt; m = c * MMX - MMX; i = 1; while (i <= TKS[k + 29]) { q = INS[(TKS[k + 28] + i - 1) * INN + 1]; if (q < 6) MDS[m + i] -= dt * rand(0, 90) / 10; if (MDS[m + i] < 0) MDS[m + i] = 0; i++; }
      fxBurn(c, TPX[c] - TRO[b + 7] * 1.8 + TRO[b + 4] * 1.5, TPY[c] + 1.5, TPZ[c] - TRO[b + 9] * 1.8, dt);
      if (crewAll(c) * 2 < TKS[k + 14]) lost(c, UFB[c], 3); else if (UFI[c] > UFX[c]) { if (rand(1, 100) < UFP[c]) lost(c, UFB[c], 1); else UFI[c] = 0; }
    }
    if (UAL[c] == 0 && UBN[c] > 0) { UBN[c] -= dt; if (TBR[c] < 1) TBR[c] += dt * 0.12; fxBurn(c, TPX[c], TPY[c] + 1.7, TPZ[c], dt); }
    if (UAL[c] > 0 && Math.abs(UVL[c]) < 0.3) {
      // standing still they mend the tracks, then what else is broken
      if (UKL[c] > 0) { UKL[c] -= dt; if (UKL[c] < 0) UKL[c] = 0; } else if (UKR[c] > 0) { UKR[c] -= dt; if (UKR[c] < 0) UKR[c] = 0; }
      else if (UEN[c] < 1 || UGB[c] < 1 || UBR[c] < 1 || UTG[c] < 1) { UMN[c] += dt; if (UMN[c] > 18) { UMN[c] = 0; mended(c); } }
    } else UMN[c] = 0;
    if (THW[c] > 0 && THW[c] < 90) {
      THW[c] += dt; THU[c] -= 9.81 * dt; q = 0 - TKI[TNK[c] * TKN2 - TKN2 + 13] + 0.75; if (Math.abs(THX[c]) < 1.5 && Math.abs(THZ[c]) < 2.6) q = 0.12; THY[c] += THU[c] * dt; THX[c] += THV[c] * dt * 1.6; THZ[c] -= dt * 1.1; THP[c] += dt * 105; THQ[c] += THV[c] * dt * 85;
      if (THY[c] < q && THU[c] < 0) { THY[c] = q; THW[c] = 90; i = wrap(THQ[c]); if (Math.abs(i) > 90) THQ[c] = 176; else THQ[c] = i * 0.12 + 6; THP[c] = wrap(THP[c]) * 0.1; fxDust(c, TPX[c], TPY[c], TPZ[c], 60, 0.05); }
    }
    c++;
  }
}
// standing still to mend (s); on fire: whose doing, how long it will burn, how likely it ends in the ammunition (%)
let UMN = [], UFB = [], UFX = [], UFP = [];
// after a while of standing still: everything broken works again, not as new
function mended(ac) { let k = TNK[ac] * SPN - SPN, b = TKS[k + 28] * INN, m = ac * MMX - MMX, i = 1, w = 0; while (i <= TKS[k + 29]) { w = INS[b + 1]; if (w == 7 || w == 8 || w == 10 || w == 11) { if (MDS[m + i] < 62) MDS[m + i] = 62; } b += INN; i++; } UEN[ac] = 1; UGB[ac] = 1; UBR[ac] = 1; UTG[ac] = 1; }
