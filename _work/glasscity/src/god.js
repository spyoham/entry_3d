// ============================================================
// The god mode (O): nothing hurts him, nobody looks for him, no bullet is ever the last one. He flies
// where the eye looks (Space, and Space again in the air, takes off; Shift: four times as fast), the left button calls down a column of
// light that bursts where it strikes, with the right one he lifts what he looks at - a crate, a car, a bus -
// and throws it. I: a shock wave; J: the world goes on at a quarter of its speed, he does not;
// N: he is where he looks. At the wheel the left button is a rocket under whatever he drives.
// ============================================================
// god 1: it is on; gFly 1: he flies; gSlow 1: slow time; gHold: the body he holds, gHd: how far before the eye;
// gBolt: how long the light still stands; gAim: whether the right button was down in the step before
let god = 0, gFly = 0, gSlow = 0, gHold = 0, gHd = 0, gBolt = 0, gAim = 0;
// what the eye looks at: how far, where (godLook)
let gPT = 0, gPX = 0, gPY = 0, gPZ = 0;
const XT_BOLT = 22;

function godLook(afar) {
  let far = afar * 1;
  if (fY < 0 && eyeY < 0 - far * fY) far = 0 - eyeY / fY;
  MBI[I_PLAYER] = rayN + 1;
  gPT = cast(eyeX, eyeY, eyeZ, fX, fY, fZ, far, 0);
  gPX = eyeX + fX * gPT; gPY = eyeY + fY * gPT; gPZ = eyeZ + fZ * gPT;
}

// on his own feet again
function godLand() { gFly = 0; ITL[I_PLAYER] = 0; }

function godKey() {
  let k = 1;
  god = 1 - god;
  if (god == 1) {
    armor = 100;
    while (k <= 4) { WOWN[k] = 1; if (WAMMO[k] < 999) WAMMO[k] = 999; k++; }
    say2('신 모드  —  다치지 않고, 쫓기지 않고, 탄약과 부르기가 공짜입니다', 'Space 두 번 날기(Shift 네 배 · C 아래) · 왼쪽 버튼 벼락 · 오른쪽 버튼 들어서 던지기 · I 충격파 · J 느린 시간 · N 순간 이동', 9);
  } else {
    godDrop(0); godLand(); gSlow = 0; xtOff(XT_BOLT);
    say('신 모드를 껐습니다', 1.8);
  }
}

// the body that lies nearest to the middle of the picture (nearer than 150 m)
function godTake() {
  let i = 1, k = 1, best = 0, bs = 0.035, dx = 0, dy = 0, dz = 0, l = 0, s = 0, r = 2.2;
  while (i <= I_PR0 + NPR + nLo) {
    if (i <= I_PR0 + NPR) {
      s = 0; if (i != plCar && (BON[i] == 1 || BON[i] == 2)) s = 1;
      dx = IX[i]; dy = IY[i] + 0.6; dz = IZ[i];
      if (i > NCAR) r = 0.4;
    } else { k = i - I_PR0 - NPR; s = 0; if (LOB[k] == 0) s = 1; dx = LOX[k]; dy = LOY[k] + 0.4; dz = LOZ[k]; }
    if (s == 1) {
      dx -= eyeX; dy -= eyeY; dz -= eyeZ; l = dx * fX + dy * fY + dz * fZ;
      if (l > 3 && l < 150) {
        s = dx * dx + dy * dy + dz * dz - l * l;
        if (s < 0) s = 0;
        s = (Math.sqrt(s) - r) / l;
        if (s < bs) { bs = s; best = i; gHd = l; }
      }
    }
    i++;
  }
  if (best > I_PR0 + NPR) { k = best - I_PR0 - NPR; free(k); best = 0; if (LOB[k] > 0) best = I_PR0 + LOB[k]; }
  gHold = best;
}
// lets go of it, with a throw
function godDrop(ahard) {
  let v = ahard * 38;
  if (gHold > 0) { VVX[gHold] += fX * v; VVY[gHold] += (fY + 0.12) * v; VVZ[gHold] += fZ * v; }
  gHold = 0;
}

// a wave from where he is: all that is loose, the cars and the people round him
function godWave() {
  let y = plY;
  if (plCar > 0) y = VY[plCar];
  blR = 5; blast(tgX, y, tgZ, plCar); blR = 1; boomT = 0;
  say('충격파', 0.8);
}

// where he looks
function godJump() {
  let d = 0;
  godLook(600);
  d = gPT - 1.4;
  // (a car comes down from a little above)
  if (plCar > 0) d -= 3;
  if (d > 2) godPut(eyeX + fX * d, Math.max(eyeY + fY * d, 0), eyeZ + fZ * d);
}

// once a step, after the gun
function godStep(afire, aaim, adt) {
  let fire = afire * 1, aim = aaim * 1, dt = adt * 1, c = plCar, i = gHold, k = 0, dx = 0, dy = 0, dz = 0;
  plHP = 100; plHurt = 9; offence = 0; heat = 0; bustT = 0;
  if (gBolt > 0) { gBolt -= dt; if (gBolt <= 0) xtOff(XT_BOLT); }
  if (c > 0) {
    VHP[c] = 100; VBT[c] = 0;
    if (fire == 1) { wake(c); k = 42 * dt; VVX[c] += fX * k; VVY[c] += (fY + 0.36) * k; VVZ[c] += fZ * k; }
  } else if (wpn == 0 && rgOn == 0) {
    if (aim == 1 && gAim == 0 && i == 0) { godTake(); if (gHold == 0) say('들어 올릴 것이 없습니다', 1); }
    if (i > 0) {
      if (aim == 0 || BON[i] == 0) godDrop(1);
      else {
        // it is drawn to a place before him, and follows the eye
        gHd += (camD + 13 - gHd) * 2.5 * dt;
        dx = (eyeX + fX * gHd - IX[i]) * 7; dy = (eyeY + fY * gHd - IY[i]) * 7; dz = (eyeZ + fZ * gHd - IZ[i]) * 7;
        k = Math.sqrt(dx * dx + dy * dy + dz * dz) / 70;
        if (k < 1) k = 1;
        wake(i); BSL[i] = 0; VVX[i] = dx / k; VVY[i] = dy / k; VVZ[i] = dz / k; WX[i] = WX[i] * 0.95; WZ[i] = WZ[i] * 0.95;
        if (i <= NCAR) VKO[i] = 1; else PAG[i - I_PR0] = 0;
      }
    } else if (fire == 1 && fireT <= 0) {
      fireT = 0.3;
      godLook(900);
      if (gPT < 899) {
        blast(gPX, gPY + 0.3, gPZ, 0);
        xtSet(XT_BOLT, MESH_BEACON, gPX, gPY, gPZ, 0, 30); ISC[I_XT0 + XT_BOLT] = 0.6; IIS[I_XT0 + XT_BOLT] = 1 / 0.6;
        gBolt = 0.13;
      }
    }
  } else if (i > 0) godDrop(0);
  gAim = aim;
}

// he is set down at (x, y, z), with what he drives
function godPut(ax, ay, az) {
  let c = plCar, x = ax * 1, y = ay * 1, z = az * 1;
  floorClear(); godDrop(0); hdDrop(0);
  if (c > 0) {
    IX[c] = x; IZ[c] = z; VY[c] = y + 0.6; IY[c] = VY[c]; bodyUp(c); LYW[c] = 9999;
    VVX[c] = 0; VVY[c] = 0; VVZ[c] = 0; VSP[c] = 0; VSTE[c] = 0;
  }
  plX = x; plY = y; plZ = z; plVX = 0; plVY = 0; plVZ = 0; plGnd = 0; plAir = y; plSw = 0;
  IX[I_PLAYER] = x; IY[I_PLAYER] = y; IZ[I_PLAYER] = z;
  tgX = x; tgZ = z; tgVX = 0; tgVZ = 0; tgSp = 0; camD = 3; camIdle = 9; picOk = 0;
  nearCars(x, z);
}

// he flies: mx mz as for the feet, but along the eye's way; jump: up
function flyStep(amx, amz, arun, ajump, adt) {
  let mx = amx * 1, mz = amz * 1, dt = adt * (1 + 3 * gSlow), i = I_PLAYER, sp = 42, k = 4 * dt, v = 0, y = 0, a = 0, s = 0, ux = 0, uy = 1, uz = 0, cs = 0, sn = 0;
  if (arun == 1) sp = 190;
  if (k > 1) k = 1;
  uy = 0;
  if (ajump >= 1) uy = 1;
  if (key(67)) uy = -1;
  plVX += ((fX * mz + rX * mx) * sp - plVX) * k; plVZ += ((fZ * mz + rZ * mx) * sp - plVZ) * k; plVY += ((fY * mz + uy * 0.6) * sp - plVY) * k;
  plX += plVX * dt; plZ += plVZ * dt; y = plY + plVY * dt;
  plX = clampW(plX); plZ = clampW(plZ);
  if (y > 900) y = 900;
  hwPond = 0; hitWorld(plX, plZ, 0.35, y + 1.7, y + STEP); hwPond = 1;
  plX = hwX; plZ = hwZ;
  // (from where he was: at this speed a floor lies between two steps)
  k = plY;
  if (y > k) k = y;
  floorAt(plX, plZ, k);
  if (plVY > 0 && y + 1.75 > flC) { y = flC - 1.75; plVY = 0; }
  plGnd = 0;
  if (flW == 1) flY += 0.6;
  if (y <= flY) {
    y = flY;
    // (down on something at an easy pace: he stands)
    if (flW == 0 && arun == 0 && ajump == 0) { plGnd = 1; godLand(); }
    plVY = 0;
  }
  plY = y; plAir = y;
  v = Math.sqrt(plVX * plVX + plVZ * plVZ);
  if (v > 1) plYaw += angDiff(ang(plVX, plVZ), plYaw) * 0.2; else plYaw += angDiff(yaw, plYaw) * 0.1;
  cs = cosd(plYaw); sn = sind(plYaw);
  IX[i] = plX; IY[i] = plY; IZ[i] = plZ; ICS[i] = cs; ISN[i] = sn; IMS[i] = MESH_MAN_S;
  if (gFly == 1) {
    // head first, the faster the flatter
    s = Math.sqrt(v * v + plVY * plVY) + 0.001; a = s / 45;
    if (a > 0.94) a = 0.94;
    ux = plVX / s * a; uy = plVY / s * a + 1 - a; uz = plVZ / s * a;
    k = 1 / Math.sqrt(ux * ux + uy * uy + uz * uz); ux = ux * k; uy = uy * k; uz = uz * k;
    // (forward: his way, less what is of it in `up`; to the right: across both)
    ITL[i] = 1; IUX[i] = ux; IUY[i] = uy; IUZ[i] = uz;
    a = cs * ux + sn * uz; k = cs - a * ux; s = sn - a * uz; a = 0 - a * uy;
    mx = Math.sqrt(k * k + a * a + s * s) + 0.0001; k = k / mx; a = a / mx; s = s / mx;
    IFX[i] = k; IFY[i] = a; IFZ[i] = s;
    IRX[i] = a * uz - s * uy; IRY[i] = s * ux - k * uz; IRZ[i] = k * uy - a * ux;
    IX[i] = plX - 0.9 * ux; IY[i] = plY + 0.9 - 0.9 * uy; IZ[i] = plZ - 0.9 * uz;
  }
  tgX = plX; tgZ = plZ; tgVX = plVX; tgVZ = plVZ; tgSp = v;
}
