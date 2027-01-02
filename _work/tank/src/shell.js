// ============================================================
// Shells: how they fly, what they go through, what is behind it. Nothing has hit points: a shell meets the plates that are to be seen (every triangle of a tank knows how thick its part is,
// $GPU_A), loses force in each by its thickness and slant; behind a plate fly splinters; the crew, the ammunition and the machines sit there as boxes (INS).
//   SHL, SHN numbers a shell: 1 kind (1 solid, 2 with a charge, 3 with a hard core, 4 in a sabot, 5 high explosive, 6 hollow charge, 7 a long rod with fins, 8 soft explosive that knocks pieces off the back of a plate), 2 calibre (mm), 3 kg, 4 m/s, 5 charge (g of TNT), 6 .. 10 what it goes through at 100, 500, 1000, 1500, 2000 m (mm, straight), 11 the air
//   INS, INN numbers a thing: 1 what (1 commander, 2 gunner, 3 loader, 4 driver, 5 radio operator, 6 ammunition, 7 engine, 8 gearbox, 9 fuel, 10 breech, 11 traverse gear, 12 ammunition behind a door of its own, under a roof that lets the blast out), 2 in what (0 hull, 1 turret, 2 gun), 3 .. 5 middle, 6 .. 8 half its size, 9 rounds
// ============================================================
const SMAX = 16, MMX = 30;
// on their way: 1 flies (2: it has come off a plate already), whose, which, where, how fast, how far already, where it was in the last picture
let SHA = [], SHO = [], SHI = [], SHX = [], SHY = [], SHZ = [], SHU = [], SHV = [], SHW = [], SHD = [], SHP = [], SHQ = [], SHR = [];
// how whole each thing inside each tank is (100 .. 0)
let MDS = [];
// what the last hit did (for the words and the picture of it): number of the hit, by whom, whom, how it went (1 through, 2 off, 3 stuck, 4 burst outside, 5 a track), the armour it met (mm, counted straight), the angle, crew out, 1 ammunition, fire, dead, 1 ammunition that burnt out through the roof
let htN = 0, htO = 0, htC = 0, htR = 0, htA = 0, htG = 0, htM = 0, htB = 0, htF = 0, htD = 0, htV = 0, htS = '';
// its ways, as the hull sees them: 8 numbers each: from, to, 1 the shell 2 a splinter, 1 it met something
let HCS = [], hcN = 0, hcR = 0;
function shellsClear() { let i = 0; SHA = []; SHO = []; SHI = []; SHX = []; SHY = []; SHZ = []; SHU = []; SHV = []; SHW = []; SHD = []; SHP = []; SHQ = []; SHR = []; while (i < SMAX) { SHA.push(0); SHO.push(0); SHI.push(0); SHX.push(0); SHY.push(0); SHZ.push(0); SHU.push(0); SHV.push(0); SHW.push(0); SHD.push(0); SHP.push(0); SHQ.push(0); SHR.push(0); i++; } MDS = []; i = 0; while (i < 16 * MMX) { MDS.push(100); i++; } while (HCS.length < 400) HCS.push(0); htN = 0; hcN = 0; ERU = []; SKX = []; SKZ = []; SKT = []; bulletsClear(); }
// ---- smoke thrown: its clouds (where, when they are gone)
let SKX = [], SKZ = [], SKT = [];
// six pots in a half circle before the turret of tank ac
function smokeOut(ac) {
  let i = 0, a = 0, x = 0, z = 0;
  if (USM[ac] > 0 && UAL[ac] > 0) {
    USM[ac] -= 1; sndPots(ac); evSmoke(ac);
    while (i < 6) { if (mod(i, 3) == 0) fxNew(); a = UHD[ac] + TTU[ac] + (i - 2.5) * 19; x = TPX[ac] + sind(a) * 27; z = TPZ[ac] + cosd(a) * 27; i++; SKX.push(x); SKZ.push(z); SKT.push(btT + 19); puffs(fxG, 5, 13, x, gUp(x, z) + 1.4, z, 1.6, 0, 1.6, 0, 4, 1.5, 20); }
  }
}
// does smoke hide b from a?
function hidden(ax, az, bx, bz) {
  let i = 1, r = 0, dx1 = bx - ax, dz1 = bz - az, l = dx1 * dx1 + dz1 * dz1 + 0.01, t = 0, x = 0, z = 0;
  while (i <= SKT.length) { if (SKT[i] < btT) { SKT.removeAt(i); SKX.removeAt(i); SKZ.removeAt(i); } else { if (SKT[i] < btT + 18) { t = ((SKX[i] - ax) * dx1 + (SKZ[i] - az) * dz1) / l; if (t < 0) t = 0; if (t > 1) t = 1; x = ax + dx1 * t - SKX[i]; z = az + dz1 * t - SKZ[i]; if (x * x + z * z < 30) r = 1; } i++; } }
  return r;
}
// ---- what a shell goes through at a distance (mm, straight)
function pierce(ai, ad) {
  let b = ai * SHN, d = ad * 1, i = 6, x = 100, y = 500, p = 0;
  if (d > 500) { i = 7; x = 500; y = 1000; } if (d > 1000) { i = 8; x = 1000; y = 1500; } if (d > 1500) { i = 9; x = 1500; y = 2000; }
  p = SHL[b + i] + (SHL[b + i + 1] - SHL[b + i]) * (d - x) / (y - x); if (p < SHL[b + 10] * 0.6) p = SHL[b + 10] * 0.6;
  return p;
}
// ---- the gun of tank ac fires
function fire(ac) {
  let c = ac * 1, a = rand(-100, 100) * 0.0000035, b = rand(-100, 100) * 0.0000035, x = 0, y = 0, z = 0;
  if (c == PL) scS += 1;
  gunAt(c, 0); x = gnU + gnL * a + gnA * b; y = gnV + gnM * a + gnB * b; z = gnW + gnN * a + gnC * b; if (nwB == 1) evShot(c, x, y, z); shoot(c, x, y, z);
}
// (and the shell in it flies along ax ay az)
function shoot(ac, ax, ay, az) {
  let c = ac * 1, k = TNK[c] * SPN - SPN, i = 1, j = 0, s = TKS[k + 26] + UCH[c] - 1, v = SHL[s * SHN + 4], a = 0, cal = SHL[s * SHN + 2] / 88;
  while (i <= SMAX) { if (SHA[i] == 0) { j = i; i = SMAX; } i++; }
  if (j > 0) {
    gunAt(c, TKS[k + 15] + 0.35);
    SHA[j] = 1; SHO[j] = c; SHI[j] = s; SHX[j] = gnX; SHY[j] = gnY; SHZ[j] = gnZ; SHU[j] = ax * v; SHV[j] = ay * v; SHW[j] = az * v; SHD[j] = 0; SHP[j] = gnX; SHQ[j] = gnY; SHR[j] = gnZ;
    fxShot(gnX, gnY, gnZ, gnU, gnV, gnW, gnY - gUp(gnX, gnZ), 0.55 + 0.45 * cal); a = 5.2 / Math.sqrt(TKS[k + 1]) * cal * 0.55; UPV[c] += a * cosd(TTU[c]); URV[c] += a * sind(TTU[c]) * 1.3;
    THG[c] += (1 - THG[c]) * 0.3; URL[c] = loading(c); UCH[c] = USH[c]; sndShot(c, cal);
  }
}
// how long tank ac needs to load: without the man who does it somebody else does (a machine goes on); longer when nothing lies ready any more
let rlW = 1;
function loading(ac) { let k = TNK[ac] * SPN - SPN, t = TKS[k + 12] * (0.96 + rand(0, 8) / 100), n = 1; if (TKS[k + 47] > 0) { if (URD[ac] > 0) URD[ac] -= 1; else t = TKS[k + 48] * 1; } if (ac == PL) rlW = t * 1; if (TKS[k + 39] > 0) n = crewOf(ac, TKS[k + 39]); if (n == 0) t = t * 1.9; if (crewOf(ac, 12) < boxesOf(ac, 12)) t = t * 1.7; return t; }
// how many things of kind aw it had
function boxesOf(ac, aw) { let k = TNK[ac] * SPN - SPN, b = TKS[k + 28] * INN, i = 1, n = 0; while (i <= TKS[k + 29]) { if (INS[b + i * INN - 8] == aw) n++; i++; } return n; }
// how many of kind aw in tank ac are left (crew: alive; things: whole enough)
function crewOf(ac, aw) { let k = TNK[ac] * SPN - SPN, b = TKS[k + 28] * INN, i = 1, n = 0, m = ac * MMX - MMX; while (i <= TKS[k + 29]) { if (INS[b + i * INN - 8] == aw && MDS[m + i] > 0) n++; i++; } return n; }
function crewAll(ac) { let k = TNK[ac] * SPN - SPN, b = TKS[k + 28] * INN, i = 1, n = 0, m = ac * MMX - MMX; while (i <= TKS[k + 29]) { if (INS[b + i * INN - 8] < 6 && MDS[m + i] > 0) n++; i++; } return n; }
// ---- all shells for adt seconds
function shellsStep(adt) {
  let i = 1, n = 0, j = 0, h = 0, v = 0, l = 0, s = 0, x = 0, y = 0, z = 0, k = 0, g = 0, q = 0, u = 0;
  while (i <= SMAX) {
    if (SHA[i] > 0) {
      SHP[i] = SHX[i]; SHQ[i] = SHY[i]; SHR[i] = SHZ[i]; s = SHI[i] * SHN; v = Math.sqrt(SHU[i] * SHU[i] + SHV[i] * SHV[i] + SHW[i] * SHW[i]); n = Math.ceil(v * adt / 16); h = adt / n; j = 0;
      while (j < n && SHA[i] > 0) {
        j++; SHV[i] -= 9.81 * h; v = Math.sqrt(SHU[i] * SHU[i] + SHV[i] * SHV[i] + SHW[i] * SHW[i]); l = 1 - SHL[s + 11] * v * h; SHU[i] = SHU[i] * l; SHV[i] = SHV[i] * l; SHW[i] = SHW[i] * l; v = v * l; l = v * h;
        ox = SHX[i]; oy = SHY[i]; oz = SHZ[i]; dx = SHU[i] / v; dy = SHV[i] / v; dz = SHW[i] / v; anyH = 0; noTr = 1; trace(l); noTr = 0;
        if (hK == 0) { x = (cX - ox) * dx + (cY - oy) * dy + (cZ - oz) * dz; if (x > 0 && x <= l && SHO[i] != PL) { y = (cX - ox) * (cX - ox) + (cY - oy) * (cY - oy) + (cZ - oz) * (cZ - oz) - x * x; if (y < 500) sndCrack(); } SHX[i] += dx * l; SHY[i] += dy * l; SHZ[i] += dz * l; SHD[i] += l; if (SHD[i] > 4500 || SHY[i] < -60) SHA[i] = 0; }
        else {
          x = ox + dx * hT; y = oy + dy * hT; z = oz + dz * hT; SHX[i] = x; SHY[i] = y; SHZ[i] = z; SHD[i] += hT; l = SHL[s + 2] / 88;
          k = 0; if (hK == 3 && hO == 0) k = standsAt(x, z, 0.4, 1);
          if (hK == 3 && hO > 0) { if (UOW[SHO[i]] == 1) strike(i); else { /* (whoever fired it says what it has done: src/net.js) */ SHA[i] = 0; fxNew(); puffs(fxG, 8, 3, x, y, z, 0.1, 0 - dx * 6, 2, 0 - dz * 6, 5, 0.2, 0.13); } }
          else if (k > 0 && (SHL[s + 1] < 5 || SHL[s + 1] == 7)) { breaks(k - 1); SHD[i] += 250; }
          else {
            // (houses and the ground take their part: src/field.js, src/pits.js)
            g = 0; if (hK == 3) g = houseAt(x + dx * 0.4, z + dz * 0.4, 0.5); if (SHL[s + 1] >= 5 && SHL[s + 1] != 7) { q = SHL[s + 5] / 1000; if (g > 0) hurtHouse(g, q * 1.25); if (hK == 1 && q > 0.1) { u = cubeRoot(q); pitNew(x, z, 0.95 * u, 0.33 * u); } } else if (g > 0) hurtHouse(g, 0.2 * l * l);
            SHA[i] = 0; if (SHL[s + 1] >= 5 && SHL[s + 1] != 7) sndHit(x, y, z, 5); else sndHit(x, y, z, 1);
            if (SHL[s + 1] >= 5 && SHL[s + 1] != 7) { fxEarth(x, y, z, l * 0.95); blast(i, x, y + 0.2, z); }
            else if (hK == 3) { fxNew(); puffs(fxG, 4, 8, x - dx * 0.3, y, z - dz * 0.3, 0.3, 0 - dx * 3, 1.5, 0 - dz * 3, 2.5, 0.5, 1.6); }
            else { fxNew(); puffs(fxG, 7, 9, x, y + 0.2, z, 0.2, dx * 3, 5, dz * 3, 1.6, 0.28, 1.1); puffs(fxG, 4, 6, x, y + 0.3, z, 0.4, dx * 2, 1.2, dz * 2, 1.5, 0.5, 1.8); }
          }
        }
      }
    }
    i++;
  }
}
// ---- what glows in the air: NGL streaks of 9 numbers for the card (src/render.js $GPU_tone): where it begins on the screen, how far it goes, 1 / its length squared, how far off it begins, how much farther it ends, 1 / its half width squared, how bright
let GLO = [], NGL = 0;
// from a to b, ar metres thick, as bright as al
function glow(ax, ay, az, bx, by, bz, ar, al) {
  let x = ax - cX, y = ay - cY, z = az - cZ, u = x * rX + y * rY + z * rZ, v = x * uX + y * uY + z * uZ, w = x * fX + y * fY + z * fZ, u1 = 0, v1 = 0, w1 = 0, q = 0, k = NGL * 9, m = 0.5 * sW / tanH, l = 0, d = 0, b = al * 1, h = 0;
  x = bx - cX; y = by - cY; z = bz - cZ; u1 = x * rX + y * rY + z * rZ; v1 = x * uX + y * uY + z * uZ; w1 = x * fX + y * fY + z * fZ;
  if (w > 0.4 || w1 > 0.4) {
    // (what is behind the eye is cut off)
    if (w < 0.4) { q = (0.4 - w) / (w1 - w); u += (u1 - u) * q; v += (v1 - v) * q; w = 0.4; } if (w1 < 0.4) { q = (0.4 - w1) / (w - w1); u1 += (u - u1) * q; v1 += (v - v1) * q; w1 = 0.4; }
    l = Math.sqrt(u * u + v * v + w * w); d = Math.sqrt(u1 * u1 + v1 * v1 + w1 * w1); q = ar * m / (w + w1) * 2; h = sW / 1300; if (q < h) { b = b * (0.35 + 0.65 * q / h); q = h; } if (q > 40 * ar * h) q = 40 * ar * h;
    // (haze and fog dim it)
    h = (l + d) / 2 * hzK + fgE * (l + d) / 2;
    x = u / w * m; y = v / w * m; u = u1 / w1 * m - x; v = v1 / w1 * m - y; GLO[k + 1] = sW / 2 + x; GLO[k + 2] = sH / 2 - y; GLO[k + 3] = u; GLO[k + 4] = 0 - v; GLO[k + 5] = 1 / (u * u + v * v + 0.01); GLO[k + 6] = l; GLO[k + 7] = d - l; GLO[k + 8] = 1 / (q * q); GLO[k + 9] = b * ex(0 - h); NGL++;
  }
}
// the shells (their tracers are lit 40 m out; those that burst have hardly any), the machine gun's bullets
function glows() {
  let i = 1, k = 0, a = 0;
  while (GLO.length < 450) GLO.push(0); NGL = 0;
  while (i <= SMAX) { if (SHA[i] > 0 && SHD[i] > 40) { k = SHL[SHI[i] * SHN + 1]; a = 30; if (k == 5 || k == 8) a = 6; if (SHA[i] == 2) a = a * 0.6; glow(SHP[i], SHQ[i], SHR[i], SHX[i], SHY[i], SHZ[i], 0.09, a); } i++; }
  i = 1; while (i <= BUT.length) { if (BUT[i] > 0.06) glow(BUP[i], BUQ[i], BUR[i], BUX[i], BUY[i], BUZ[i], 0.04, 12); i++; }
}
// ---- the machine gun beside the gun: every second bullet is a tracer, only those are reckoned: where, how fast, where in the last picture, for how long; until the next one, until the next piece of its sound, the puffs where they strike, how long ago the last one
let BUX = [], BUY = [], BUZ = [], BUU = [], BUV = [], BUW = [], BUP = [], BUQ = [], BUR = [], BUT = [], BUO = [], mgT = 0, mgS = 0, mgG = 17, mgL = 9;
function bulletsClear() { BUX = []; BUY = []; BUZ = []; BUU = []; BUV = []; BUW = []; BUP = []; BUQ = []; BUR = []; BUT = []; BUO = []; mgT = 0; mgS = 0; mgL = 9; rkC = 0; rkS = 0; }
// where the machine gun's muzzle is (gnX, gnY, gnZ; as gunAt)
function mgAt(ac) { let k = TNK[ac] * SPN - SPN, x = TKS[k + 52], y = TKS[k + 53], z = TKS[k + 54] + 0.15; gunAt(ac, z); gnX += gnL * x + gnA * y; gnY += gnM * x + gnB * y; gnZ += gnN * x + gnC * y; }
// tank ac's trigger is held
function rattle(ac, adt) {
  let a = 0, b = 0;
  if (mgS <= 0) mgS += sndRattle();
  if (mgT <= 0 && BUT.length < 24) {
    mgT = 0.15; mgAt(ac); a = rand(-100, 100) * 0.000012; b = rand(-100, 100) * 0.000012;
    if (mgL > 1.5) { fxNew(); mgG = fxG * 1; } mgL = 0;
    BUX.push(gnX * 1); BUY.push(gnY * 1); BUZ.push(gnZ * 1); BUU.push((gnU + gnL * a + gnA * b) * 800); BUV.push((gnV + gnM * a + gnB * b) * 800); BUW.push((gnW + gnN * a + gnC * b) * 800); BUP.push(gnX * 1); BUQ.push(gnY * 1); BUR.push(gnZ * 1); BUT.push(0); BUO.push(ac * 1);
    // (its flash is not seen through the sight: that looks out right beside it in some tanks)
    if (ac != PL || viM != 1) puffs(ac, 8, 1, gnX + gnU * 0.25, gnY + gnV * 0.25, gnZ + gnW * 0.25, 0, 0, 0, 0, 0, 0.16, 0.06);
  }
}
function bulletsStep(adt) {
  let i = 1, v = 0, l = 0, q = 0, x = 0, y = 0, z = 0;
  mgT -= adt; if (mgS > 0) mgS -= adt * enR; if (mgS < -0.1) mgS = 0; mgL += adt;
  while (i <= BUT.length) {
    BUP[i] = BUX[i]; BUQ[i] = BUY[i]; BUR[i] = BUZ[i]; BUT[i] += adt; BUV[i] -= 9.81 * adt; v = Math.sqrt(BUU[i] * BUU[i] + BUV[i] * BUV[i] + BUW[i] * BUW[i]); q = 1 - 0.0009 * v * adt; BUU[i] = BUU[i] * q; BUV[i] = BUV[i] * q; BUW[i] = BUW[i] * q; l = v * q * adt;
    ox = BUX[i]; oy = BUY[i]; oz = BUZ[i]; q = q * v; dx = BUU[i] / q; dy = BUV[i] / q; dz = BUW[i] / q; anyH = 0; noTr = 1; trace(l); noTr = 0; q = 0;
    if (hK == 0) { BUX[i] += dx * l; BUY[i] += dy * l; BUZ[i] += dz * l; if (BUT[i] > 1.9) q = 1; }
    else {
      q = 1; x = ox + dx * hT; y = oy + dy * hT; z = oz + dz * hT;
      // (sparks on steel, dust on the ground; the bullet that is not reckoned strikes beside it)
      if (hK == 3 && hO > 0) { puffs(mgG, 8, 2, x - dx * 0.1, y, z - dz * 0.1, 0.12, 0, 0, 0, 0, 0.13, 0.07); sndTick(x, z); } else if (BUO[i] == 0) { puffs(mgG, 4, 2, x, y + 0.3, z, 0.3, 0, 4, 0, 1.2, 0.6, 2); puffs(mgG, 7, 2, x, y + 0.2, z, 0.1, 0, 6, 0, 1, 0.24, 1.1); } else { puffs(mgG, 4, 2, x, y + 0.12, z, 0.1, 0, 1.4, 0, 0.7, 0.22, 0.9); v = rand(-150, 150) / 100; puffs(mgG, 4, 2, x + dz * v * 0.4 + dx * v * 2, y + 0.12, z - dx * v * 0.4 + dz * v * 2, 0.1, 0, 1.4, 0, 0.7, 0.2, 0.8); }
      if (hK == 3 && hO > 0 && BUO[i] > 0) bullet(BUO[i]);
    }
    if (q == 1) { BUX.removeAt(i); BUY.removeAt(i); BUZ.removeAt(i); BUU.removeAt(i); BUV.removeAt(i); BUW.removeAt(i); BUP.removeAt(i); BUQ.removeAt(i); BUR.removeAt(i); BUT.removeAt(i); BUO.removeAt(i); } else i++;
  }
}
// a bullet of tank aw has met a tank (hP, hO, hT say where): 8 mm of steel stop it, but whoever sits under the open sky has only his helmet
function bullet(aw) {
  let c = 1, w = aw * 1, n = 0, p = 8, q = 0, l = 0;
  while (c < NT && TFE[c] < hO) c++; nhB = w;
  if (UOW[w] == 1 && UAL[c] > 0 && UTM[c] != UTM[w] && TKS[TNK[c] * SPN - SPN + 51] == 1) while (n < 6 && p > 0) {
    n++; plateAt(); if (skC > 0.01 && skA > 0.4) { q = skC * 1; if (q < 0.25) q = 0.25; p -= skA / q; }
    if (p > 0) {
      l = hT + 0.003; ox += dx * l; oy += dy * l; oz += dz * l; noTr = 1; anyH = 0; trace(4); noTr = 0; l = hT; if (hK != 3 || hO <= TFO[c] || hO > TFE[c]) { l = 2; n = 9; }
      inside(c, 0, l); if (mdI > 0) { n = 9; if (mdH == 0) shot(c, w, 42 + rand(0, 40), 1); }
    }
  }
}
// ---- the man mdI in tank ac is hit by something small of tank aw's (ak 1 a bullet, 2 a splinter), as strong as ae: what that means for the tank, who is told
function shot(ac, aw, ae, ak) {
  let c = ac * 1, w = aw * 1, k = TNK[c] * SPN - SPN, n = crewAll(c), g = crewOf(c, TKS[k + 40]), d = crewOf(c, 4), r = '';
  htB = 0; htF = 0; htD = 0; hurt(c, mdI, ae, w); n = n - crewAll(c); if (w > 0) { if (SEE[c * 16 - 16 + w] < 1.3) SEE[c * 16 - 16 + w] = 1.3; WHT[c] = w; }
  if (n > 0) {
    if (g > 0 && crewOf(c, TKS[k + 40]) == 0) USG[c] = 6; if (d > 0 && crewOf(c, 4) == 0) USD[c] = 6; after(c, w);
    if (htD == 0) { r = '기관총'; if (ak == 2) r = '파편'; if (w == PL) big('승무원을 맞힘', str(TNM[TNK[c]], '   ', r), GOLD); if (c == PL) { viS = 1; big('승무원이 맞았습니다', r, REDD); } }
  }
}
// ---- the machine gun of crew ac at the men in the open turret of tank ae, ad m off: bursts of a second and pauses, one crew at a time
let rkC = 0, rkN = 0, rkT = 0, rkS = 0;
function rake(ac, ae, ad, adt) {
  let c = ac * 1, e = ae * 1, x = 0, y = 0, z = 0, l = 0;
  if (btT > rkS) { rkC = c; rkN = 8; rkT = 0; rkS = btT + 2.6 + rand(0, 20) / 10; x = sFar(TPX[c], TPZ[c]); if (x < 900) later(x, Q_MGFA, TPX[c], TPZ[c], -1); }
  if (rkC == c && rkN > 0) {
    rkT -= adt;
    if (rkT <= 0 && BUT.length < 24) {
      rkT = 0.15; rkN -= 1; mgAt(c); if (Math.abs(wrap(ang(gnU, gnW) - ang(TPX[e] - gnX, TPZ[e] - gnZ))) > 3) rkN = 0;
      else {
        // (at their heads, more or less)
        x = TPX[e] - gnX + rand(-70, 70) / 100; y = TPY[e] + TKI[TNK[e] * TKN2 - TKN2 + 13] + TKS[TNK[e] * SPN - SPN + 24] - gnY + rand(-110, 45) / 100 + ad * ad * 0.0000085; z = TPZ[e] - gnZ + rand(-70, 70) / 100; l = 800 / Math.sqrt(x * x + y * y + z * z);
        BUX.push(gnX * 1); BUY.push(gnY * 1); BUZ.push(gnZ * 1); BUU.push(x * l); BUV.push(y * l); BUW.push(z * l); BUP.push(gnX * 1); BUQ.push(gnY * 1); BUR.push(gnZ * 1); BUT.push(0); BUO.push(c); puffs(c, 8, 1, gnX + gnU * 0.25, gnY + gnV * 0.25, gnZ + gnW * 0.25, 0, 0, 0, 0, 0, 0.16, 0.06);
      }
    }
  }
}
// is there nothing but thin sheets from ox oy oz along dx dy dz for al m?
function clear(al) {
  let l = al * 1, r = 1, n = 0;
  while (n < 7) { n++; noTr = 1; anyH = 0; trace(l); noTr = 0; if (hK == 0) n = 9; else { if (hK == 3) { plateAt(); if (skC > 0.01 && skA > 4) r = 0; } else r = 0; if (r == 0) n = 9; hT += 0.003; ox += dx * hT; oy += dy * hT; oz += dz * hT; l = l - hT; if (l < 0.05) n = 9; } }
  if (n == 7) r = 0; return r;
}
// ---- a charge of af g has gone off at ax ay az outside tank ac, whose turret is open: whom its splinters find
function rained(ac, aw, af, ax, ay, az) {
  let c = ac * 1, w = aw * 1, k = TNK[c] * SPN - SPN, b = TKS[k + 28] * INN, i = 1, n = TKS[k + 29], j = (TFO[c] + 2) * 16 - 16, r = Math.sqrt(af) * 0.17, x = 0, y = 0, z = 0, l = 0, q = 0, px = ax * 1, py = ay * 1, pz = az * 1, sx = ox, sy = oy, sz = oz, ex = dx, ey = dy, ez = dz;
  if (r > 6) r = 6;
  while (i <= n) {
    if (INS[b + 1] < 6 && INS[b + 2] == 1 && MDS[c * MMX - MMX + i] > 0) {
      x = INS[b + 3]; y = INS[b + 4] + INS[b + 7] - 0.15; z = INS[b + 5]; dx = OBJ[j + 10] + obC(j + 1, x, y, z) - px; dy = OBJ[j + 11] + obC(j + 2, x, y, z) - py; dz = OBJ[j + 12] + obC(j + 3, x, y, z) - pz; l = Math.sqrt(dx * dx + dy * dy + dz * dz) + 0.01;
      if (l < r && UAL[c] > 0) { dx = dx / l; dy = dy / l; dz = dz / l; ox = px; oy = py; oz = pz; q = clear(l - 0.1); if (q == 1) { mdI = i * 1; shot(c, w, 45 + 70 * (1 - l / r), 2); } }
    }
    b += INN; i++;
  }
  ox = sx; oy = sy; oz = sz; dx = ex; dy = ey; dz = ez;
}
// ---- what gives way: walls of a man's height, bales, poles and posts (the thin ones of BLK) under a tank that comes fast enough and before shells
// what stands at ax az, am metres round it (ak 1: what gives way, 0: what does not, or walls) -> its first number in BLK + 1, 0: nothing
function standsAt(ax, az, am, ak) {
  let x = ax * 1, z = az * 1, m = am * 1, n = 0, i = 0, r = 0, co = 0, si = 0, u = 0, w = 0, p = 0; if (x > 0 && z > 0 && x < 2048 && z < 2048) n = BKH[Math.floor(z / 32) * 64 + Math.floor(x / 32) + 1];
  while (n > 0) {
    i = BKI[n]; n = BKN[n];
    p = 0; if (BLK[i + 3] > 0) { if (ak == 0) { if (BLK[i + 4] > 0.15) p = 1; } else if (BLK[i + 4] < 0.7 && (BLK[i + 4] < 0.15 || BLK[i + 6] < 2)) p = 1; }
    if (p == 1) { co = cosd(BLK[i + 5]); si = sind(BLK[i + 5]); u = x - BLK[i + 1]; w = z - BLK[i + 2]; if (Math.abs(u * co + w * si) < BLK[i + 3] + m && Math.abs(w * co - u * si) < BLK[i + 4] + m) { r = i + 1; n = 0; } }
  }
  return r;
}
// that one is gone
function breaks(ab) {
  let b = ab * 1, x = BLK[b + 1], z = BLK[b + 2], hx = BLK[b + 3], hz = BLK[b + 4], co = cosd(BLK[b + 5]), si = sind(BLK[b + 5]), m = 0.15, i = 0, u = 0, y = gUp(x, z), h = 0.62;
  // (a pole's arm is wider than it. What is low stays: stones, straw, the stump)
  if (hz < 0.15) m = 0.85; if (hz > 0.4) h = 0.27; BLK[b + 3] = hx - 1000; gone(x, y + h, z, hx + m, hz + m, co, si);
  if (Math.abs(x - cX) + Math.abs(z - cZ) < 500) {
    fxNew();
    if (hz > 0.15) { while (i < 5) { u = (i - 2) * hx * 0.4; i++; if (hz < 0.4) puffs(fxG, 7, 4, x + co * u, y + 1, z + si * u, 0.5, 0, 2.4, 0, 2.4, 0.18, 1.3); puffs(fxG, 4, 4, x + co * u, y + 0.9, z + si * u, 0.7, 0, 0.9, 0, 1.4, 0.9, 3.6); } }
    else puffs(fxG, 7, 7, x, y + BLK[b + 6] * 0.4, z, 0.3 + BLK[b + 6] * 0.12, 0, 1, 0, 1.8, 0.1, 1.2);
    sndBreak(x, z, hz);
  }
}
// a new battle: what had fallen or been broken stands again
function regrow() {
  let i = 0, n = 0, a = 0;
  while (i < FEL.length) { i++; n = FEL[i]; if (n < 0) { n = 0 - n; $GPU_L[n] = 1; } else $GPU_L[n] = 0; lyQ = 1; a = (trA + n) * 10 - 10; if ($GPU_T[a + 1] > 90000) leaves($GPU_T[a + 1] - 100000, $GPU_T[a + 3], $GPU_T[a + 4] * TRL2[$GPU_T[a + 6] + 1], $GPU_T[a + 5] * 0.85, 0); }
  FEL = []; i = 3; while (i <= BLK.length) { if (BLK[i] < -500) BLK[i] += 1000; i += 6; }
}
// (hrN: how many things inside have been hurt)
// ---- how the triangle hP of the thing hO faces the ray: -> skC the cosine (above 0: the ray goes in), skA its thickness (mm), skX skY skZ its direction
let hrN = 0, skC = 0, skA = 0, skE = 0, skO = 0, skX = 0, skY = 0, skZ = 0;
function plateAt() {
  let a = hP * 10, b = hO * 16 - 16, x = 0, y = 0, z = 0, l = 0;
  x = $GPU_T[a + 5] * $GPU_T[a + 9] - $GPU_T[a + 6] * $GPU_T[a + 8]; y = $GPU_T[a + 6] * $GPU_T[a + 7] - $GPU_T[a + 4] * $GPU_T[a + 9]; z = $GPU_T[a + 4] * $GPU_T[a + 8] - $GPU_T[a + 5] * $GPU_T[a + 7]; l = 1 / Math.sqrt(x * x + y * y + z * z); x = x * l * OBJ[b + 14]; y = y * l; z = z * l;
  skX = obC(b + 1, x, y, z); skY = obC(b + 2, x, y, z); skZ = obC(b + 3, x, y, z); skC = 0 - skX * dx - skY * dy - skZ * dz;
  // (bake/parts.mjs pack: against shells, against a jet, 1 a brick that goes off once)
  skA = $GPU_A[hP * 9 + 4]; skE = skA * 1; skO = 0; if (skA > 1023) { if (skA >= 262144) { skO = 1; skA -= 262144; } skE = Math.floor(skA / 1024); skA -= skE * 1024; skE = skE * 4; if (skE == 0) skE = skA * 1; }
}
// ---- the bricks that have gone off: a number for each, by its tank, its body and where on it (30 cm)
let ERU = [];
// has the brick at ox oy oz on body ab of tank ac gone already? it has now
function spent(ac, ab) {
  let j = (TFO[ac] + ab) * 16 - 16, x = ox - OBJ[j + 10], y = oy - OBJ[j + 11], z = oz - OBJ[j + 12], k = 0, r = 0;
  k = ((Math.floor(obR(j + 1, x, y, z) * 3.3) + 32) * 64 + Math.floor(obR(j + 4, x, y, z) * 3.3) + 32) * 64 + Math.floor(obR(j + 7, x, y, z) * 3.3) + 32; k += (ac * 4 + ab) * 262144; if (ERU.includes(k)) r = 1; else { ERU.push(k); if (ERU.length > 200) ERU.removeAt(1); }
  return r;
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
  let i = ai * 1, s = SHI[i] * SHN, kd = SHL[s + 1], cal = SHL[s + 2], c = 1, w = SHO[i], p = 0, p0 = 0, n = 0, run = 1, a = 0, k = 0, r = 0, f = 0, fz = -1, got = 0, x = 0, y = 0, z = 0, ob = 0, l = 0, q = 0, sx = dx, sy = dy, sz = dz, first = 1, side = 0, bx = 0, gone = 0, gw = 0, sa = SHA[i], g0 = 0, d0 = 0, rod = 0, hs = 0; hrN = 0; if (kd == 7) { kd = 4; rod = 1; } if (kd == 8) { kd = 5; hs = 1; }
  while (c < NT && TFE[c] < hO) c++;
  nhB = w; p0 = pierce(SHI[i], SHD[i]) * (0.95 + rand(0, 100) / 1000); p = p0; SHA[i] = 0; hcR = 0; /* (one that has come off a plate goes on in the same picture) */ if (w == PL || c == PL) { hcR = 1; if (sa == 1 || hxC != c) hitOpen(c); } htN++; htO = w; htC = c; htR = 3; htA = 0; htG = 0; htM = crewAll(c); g0 = crewOf(c, TKS[TNK[c] * SPN - SPN + 40]); d0 = crewOf(c, 4); htB = 0; htF = 0; htD = 0; htV = 0; htS = SHM[SHI[i] + 1];
  // (the way to it: the last three metres)
  ox = SHX[i] - dx * 3; oy = SHY[i] - dy * 3; oz = SHZ[i] - dz * 3; way(c, 3, 1, 0); ox = SHX[i]; oy = SHY[i]; oz = SHZ[i];
  while (run == 1 && n < 48) {
    n++; plateAt(); ob = hO - TFO[c]; a = skA; if (kd == 6) a = skE;
    if (skC > 0.01 && a > 0.4) {
      // the track, its wheels: it breaks
      if (ob > 3) { r = 0; q = $GPU_T[hP * 10 + 10]; q = q - Math.floor(q / 1000) * 1000; if (q == ITRK) r = 100; else r = 30; if (kd == 5) r = 100; if (rand(1, 100) <= r && cal > 30) { side = 1; if (hO >= TFS[c]) side = 2; torn(c, side); if (htR == 3) htR = 5; } if (a > 25) a = 25; }
      // the barrel, ahead of its shield
      if (ob == 3 && got == 0 && cal > 30) { gunAt(c, 0); if ((ox - gnX) * gnU + (oy - gnY) * gnV + (oz - gnZ) * gnW > TKS[TNK[c] * SPN - SPN + 41]) { htR = 6; got = 1; hurt(c, breechOf(c), 200, w); } }
      r = acosd(skC); if (first == 1 && a > 12) { htG = r; first = 0; }
      // the slant: worth more than its way through it is longer, less so for a shell much thicker than the plate
      k = 1.42; if (kd == 3) k = 1.75; if (kd == 4) k = 1.6; if (kd == 5) k = 1; if (kd == 6) k = 1; if (cal > a * 2.5 && k > 1.15) k = 1.15; if (rod == 1) k = 1; if (hs == 1) k = 0; q = skC; if (q < 0.12) q = 0.12; a = a / ex(k * Math.log(q));
      // (layers: nothing is knocked off their back; a brick: it goes off, once)
      if (hs == 1 && skE > skA) p = 0; if (skO == 1 && cal > 18) { a = 4; if (spent(c, ob) == 0) { if (kd == 6) a = skE; if (rod == 1) a = skA; sndBrick(ox, oz); fxNew(); puffs(fxG, 8, 5, ox + skX * 0.2, oy + skY * 0.2, oz + skZ * 0.2, 0.2, skX * 9, skY * 9, skZ * 9, 4, 0.5, 0.12); puffs(fxG, 3, 7, ox + skX * 0.3, oy + skY * 0.3, oz + skZ * 0.3, 0.3, skX * 4, skY * 4, skZ * 4, 2, 0.5, 1.2); } }
      // off it goes
      f = (r - 63) / 13; if (kd == 3) f = (r - 58) / 12; if (kd == 6) f = (r - 72) / 8; if (kd == 5) f = (r - 80) / 8; if (cal > skA * 2.8) f = f - 0.8; if (rod == 1) f = (r - 80) / 7; if (skA > 11 && f > 0 && rand(0, 1000) < f * 1000 && kd != 5) {
        run = 0; htR = 2; if (got == 0 || gw < 1.1) htA += a; q = 2 * skC; sx = dx + skX * q; sy = dy + skY * q; sz = dz + skZ * q; x = dx; y = dy; z = dz; dx = sx; dy = sy; dz = sz; way(c, 2, 1, 0); fxNew(); puffs(fxG, 8, 5, ox, oy, oz, 0.1, sx * 22, sy * 22, sz * 22, 6, 0.12, 0.16); puffs(fxG, 4, 3, ox, oy, oz, 0.1, sx * 3, sy * 3, sz * 3, 1, 0.25, 0.8); sndHit(ox, oy, oz, 2);
        SHA[i] = 2; SHX[i] = ox + sx * 0.05; SHY[i] = oy + sy * 0.05; SHZ[i] = oz + sz * 0.05; q = SHL[s + 4] * 0.45; SHU[i] = sx * q; SHV[i] = sy * q; SHW[i] = sz * q; SHD[i] = SHD[i] + 1700;
      } else {
        // (what is told is what it had to come through to get in, not the far side too)
        if (got == 0 || gw < 1.1) htA += a; if (kd >= 5 && fz < 0 && skA > 1) fz = 0;
        if (a > p || kd == 5 && (skA < 12 || ob > 3)) { run = 0; if (kd == 5) { if (htR == 3) htR = 4; } /* (only a skirt or something hung on it was pierced) */ if (got == 1 && htR == 1 && gw < 1.1 && hrN == 0) { got = 0; htR = 3; } fxNew(); puffs(fxG, 8, 4, ox, oy, oz, 0.1, skX * 9, skY * 9, skZ * 9, 5, 0.2 + cal * 0.002, 0.14); puffs(fxG, 3, 4, ox + skX * 0.2, oy + skY * 0.2, oz + skZ * 0.2, 0.15, skX * 3, skY * 3, skZ * 3, 1.5, 0.3, 1.1); if (kd >= 5) { fxEarth(ox + skX * 0.4, oy + skY * 0.4, oz + skZ * 0.4, cal / 100); blast(i, ox + skX * 0.15, oy + skY * 0.15, oz + skZ * 0.15); } sndHit(ox, oy, oz, 3); }
        else {
          p -= a;
          // it is through a real plate: what breaks out of its back flies on, the shell's own fuse is lit
          if (skA > 11 && ob <= 3) {
            if (got == 0) { htR = 1; got = 1; fxNew(); puffs(fxG, 8, 4, ox, oy, oz, 0.1, skX * 12, skY * 12, skZ * 12, 5, 0.3, 0.15); puffs(fxG, 3, 5, ox + skX * 0.2, oy + skY * 0.2, oz + skZ * 0.2, 0.15, skX * 4, skY * 4, skZ * 4, 1.5, 0.35, 1.3); sndHit(ox, oy, oz, 4); }
            l = skA / 1000 / q + 0.012; x = ox; y = oy; z = oz; ox += dx * l; oy += dy * l; oz += dz * l; r = 15 + cal / 5 + skA / 9; if (kd == 3 || kd == 4) r = r * 0.75; if (kd == 6) r = 16; if (r > 46) r = 46; q = 44; if (kd == 6) q = 18; if (rod == 1) q = 26; splinters(c, w, r, q, 46 + cal * 0.34); ox = x; oy = y; oz = z; dx = sx; dy = sy; dz = sz;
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
        q = core(c, w, l, p); if (q > 0 && got == 0) { got = 1; htR = 1; } /* (only thin sheets lay before it, a grille, a cover: it is inside all the same) */ if (got == 1) gw += l; p -= q; way(c, l, 1, got); if (got == 1 && fz >= 0) fz += l; if (kd == 6) p -= l * 60;
        if (run == 1) { ox += dx * l; oy += dy * l; oz += dz * l; hP = crP; hO = crO; hT = 0; if (p <= 0) run = 0; }
      }
    }
  }
  dx = sx; dy = sy; dz = sz;
  // (only something thin was in its way: it flies on, and nobody has noticed)
  if (gone == 1 && got == 0 && htR == 3) { htN = htN - 1; hcR = 0; SHA[i] = sa; SHX[i] = ox + dx * 0.02; SHY[i] = oy + dy * 0.02; SHZ[i] = oz + dz * 0.02; }
  else { if (got == 1) { htM = htM - crewAll(c); /* (the gunner, the driver is hit: somebody has to climb over) */ if (g0 > 0 && crewOf(c, TKS[TNK[c] * SPN - SPN + 40]) == 0) USG[c] = 6; if (d0 > 0 && crewOf(c, 4) == 0) USD[c] = 6; after(c, w); } else htM = htM - crewAll(c); /* (its splinters may have found men in an open turret) */ if (hcR == 1) hitDone(c); told(c, w); if (UOW[c] == 0) evHit(c, w, 1); }
}
// a track of tank ac is torn: 1 the left one, 2 the right one
function torn(ac, as) { noted(ac, as); if (as == 1) { if (UKL[ac] <= 0) sndLink(ac); UKL[ac] = 15; } else { if (UKR[ac] <= 0) sndLink(ac); UKR[ac] = 15; } }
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
    // (every splinter asks for every thing: most of them are out after the first look)
    u = (INS[b + 3] - lx) * ex; v = Math.abs(INS[b + 6] * ex); t0 = u - v; t1 = u + v; if (t0 < at) t0 = at * 1;
    if (t0 < t1 && t0 < best) {
      u = (INS[b + 5] - lz) * ez; v = Math.abs(INS[b + 8] * ez); if (u - v > t0) t0 = u - v; if (u + v < t1) t1 = u + v;
      if (t0 < t1 && t0 < best) {
        u = (INS[b + 4] - ly) * ey; v = Math.abs(INS[b + 7] * ey); if (u - v > t0) t0 = u - v; if (u + v < t1) t1 = u + v;
        if (t0 < t1 && t0 < best) { best = t0; mdI = i; mdT = t0; mdL = t1 - t0; mdH = 1; if (INS[b + 1] < 6) mdH = 0; }
      }
    }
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
    if (w < 6) e = e * 1.5; if (w == 7) e = e * 0.42; if (w == 8) e = e * 0.45; if (w == 9) e = e * 0.7; if (w == 10) e = e * 0.8; if (w == 6 || w == 12) e = e * 0.55;
    MDS[j] = was - e; if (MDS[j] < 0) MDS[j] = 0; harmed(ac, am);
    // ammunition: it may go off at once, or begin to burn; petrol burns, an engine now and then
    if (w == 6 && INS[(TKS[k + 28] + am - 1) * INN + 9] > 0) { if (MDS[j] <= 0 && was > 0) { if (rand(1, 100) <= 55) htB = 1; else { ablaze(ac, aw); UFP[ac] = 65; } } }
    if (w == 12 && MDS[j] <= 0 && was > 0) vented(ac, am);
    if (w == 9 && rand(1, 100) < e * 0.55) ablaze(ac, aw); if (w == 7 && rand(1, 100) < e * 0.22) ablaze(ac, aw);
  }
}
// the ammunition behind its door burns out through the roof: the crew lives, what is left has to be fetched from the hull
function vented(ac, am) {
  let b = (TKS[TNK[ac] * SPN - SPN + 28] + am - 1) * INN, j = (TFO[ac] + INS[b + 2] + 1) * 16 - 16, x = INS[b + 3], y = INS[b + 4] + INS[b + 7], z = INS[b + 5], u = OBJ[j + 10] + obC(j + 1, x, y, z), v = OBJ[j + 11] + obC(j + 2, x, y, z), w = OBJ[j + 12] + obC(j + 3, x, y, z), q = 1;
  htV = 1; fxNew(); puffs(fxG, 8, 14, u, v + 1.5, w, 0.5, 0, 14, 0, 4, 1.1, 0.5); puffs(fxG, 3, 14, u, v + 2, w, 0.6, 0, 7, 0, 2, 1.2, 3.5); fxFlash(u, v + 2, w, 420); if (ac == PL) { while (q < 5) { AMO[q] = Math.floor(AMO[q] * 0.4); q++; } }
}
// it begins to burn: whose doing, how long they will need to put it out
function ablaze(ac, aw) { if (UFI[ac] == 0) { noted(ac, 4); UFI[ac] = 0.1; UFP[ac] = 18; UFB[ac] = aw * 1; UFX[ac] = 7 + rand(0, 60) / 10; } }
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
  let c = 1, s = SHI[ai] * SHN, r = Math.sqrt(SHL[s + 5]) / 26, k = 1, d = 0;
  while (c < 5 && k > 0) { k = standsAt(ax, az, r + 0.3, 1); if (k > 0) breaks(k - 1); c++; } c = 1; nhB = SHO[ai] * 1; if (UOW[SHO[ai]] == 0) c = NT + 1;
  while (c <= NT) { if (UAL[c] > 0) { local(c, ax, ay, az); k = TNK[c] * SPN - SPN; if (Math.abs(lcZ) < TKS[k + 30] + r * 0.6 && lcY < 1.3) { d = Math.abs(lcX) - TKS[k + 32]; if (d < r * 0.7 && Math.abs(lcX) > TKS[k + 32] * 0.4) { if (lcX > 0) torn(c, 1); else torn(c, 2); } } if (TKS[k + 51] == 1 && Math.abs(lcX) < 7 && Math.abs(lcZ) < 9) rained(c, SHO[ai], SHL[s + 5], ax, ay, az); } c++; }
}
// ---- tank ac is lost: by tank aw (0: nobody's), 1 its ammunition went off, 2 nobody is left, 3 burnt out, 4 they have left it, 5 a shell from beyond the horizon, 6 a bomb
function lost(ac, aw, ah) {
  let c = ac * 1, b = c * 9 - 9, i = 0;
  if (UAL[c] > 0) {
    UAL[c] = 0; UTH[c] = 0; UST[c] = 0; htD = ah * 1; UBN[c] = 0; UBY[c] = aw * 1; UHW[c] = ah * 1; noted(c, 8);
    if (ah == 5) UBN[c] = 35;
    if (ah == 1 || ah == 6) { pitNew(TPX[c], TPZ[c], 4.4, 0.06); fxBoom(TPX[c], TPY[c] + 1.6, TPZ[c], 1); THW[c] = 0.01; THX[c] = 0; THY[c] = 0; THZ[c] = 0; THP[c] = 0; THQ[c] = 0; THU[c] = 7 + rand(0, 50) / 10; THV[c] = rand(-100, 100) / 100; UBN[c] = 45; TBR[c] = 1; sndBoom(c); }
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
    if (URL[c] > 0 && crewAll(c) > 1) URL[c] -= dt; if (USD[c] > 0) USD[c] -= dt; if (USG[c] > 0) USG[c] -= dt;
    if (URL[c] <= 0 && URD[c] < TKS[k + 47] && Math.abs(UVL[c]) < 0.5) { URN[c] += dt; if (URN[c] > TKS[k + 48]) { URN[c] = 0; URD[c] += 1; if (c == PL && URD[c] > AMO[1] + AMO[2] + AMO[3] + AMO[4]) URD[c] -= 1; } }
    if (UAL[c] > 0 && UFI[c] > 0) {
      // (they fight it; if they cannot, it takes them)
      UFI[c] += dt; if (UBO[c] == 1 && UEX[c] > 0 && UFI[c] > 2.6 + mod(c, 4) * 0.5) { UEX[c] -= 1; UFI[c] = 0; } m = c * MMX - MMX; i = 1; if (UOW[c] == 1) while (i <= TKS[k + 29]) { q = INS[(TKS[k + 28] + i - 1) * INN + 1]; if (q < 6) MDS[m + i] -= dt * rand(0, 90) / 10; if (MDS[m + i] < 0) MDS[m + i] = 0; i++; }
      fxBurn(c, TPX[c] - TRO[b + 7] * 1.8 + TRO[b + 4] * 1.5, TPY[c] + 1.5, TPZ[c] - TRO[b + 9] * 1.8, dt);
      if (UOW[c] == 0) { if (UFI[c] > 5) UFI[c] = 5; } else if (crewAll(c) * 2 < TKS[k + 14]) lost(c, UFB[c], 3); else if (UFI[c] > UFX[c]) { if (rand(1, 100) < UFP[c]) lost(c, UFB[c], 1); else UFI[c] = 0; }
    }
    if (UAL[c] == 0 && UBN[c] > 0) { UBN[c] -= dt; if (TBR[c] < 1) TBR[c] += dt * 0.12; fxBurn(c, TPX[c], TPY[c] + 1.7, TPZ[c], dt); }
    if (UAL[c] > 0 && Math.abs(UVL[c]) < 0.3 && UOW[c] == 1) {
      // standing still they mend the tracks, then what else is broken (the player's crew when it is told to: F)
      if (c == PL && auP == 0 && rpO == 0) UMN[c] = 0; else if (UKL[c] > 0) { UKL[c] -= dt; if (UKL[c] < 0) UKL[c] = 0; } else if (UKR[c] > 0) { UKR[c] -= dt; if (UKR[c] < 0) UKR[c] = 0; }
      else if (UEN[c] < 1 || UGB[c] < 1 || UBR[c] < 1 || UTG[c] < 1) { UMN[c] += dt; if (UMN[c] > 18) { UMN[c] = 0; mended(c); if (c == PL && auP == 0) big('수리를 마쳤습니다', '~', PALE); } }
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
