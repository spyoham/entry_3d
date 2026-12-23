// ============================================================
// Guns. A shot is a ray from the eye through the middle of the picture (trace, as for a pixel):
// what it meets first is hit - a person falls and the rest run, a car is damaged, a target of the
// range goes dark. Shots are heard: the police come for whoever fires in the street.
// On the screen: cross hairs, and for a picture or two the line of the shot and its flash.
// ============================================================
// the gun in hand (0 none, 1 pistol, 2 machine pistol, 3 shotgun); 1 for each he owns; the rounds left
let wpn = 0, aimOn = 0, aimT = 0, fireT = 0, armor = 0;
let WOWN = [0, 0, 0, 0], WAMMO = [0, 0, 0, 0];
let WNM = ['권총', '기관단총', '산탄총', '저격총'];
// seconds between shots, what one does to a car, how many pellets, how far they scatter, the price, rounds in a box
let WRATE = [0.3, 0.085, 0.9, 1.5], WDMG = [30, 16, 13, 190], WPEL = [1, 1, 7, 1], WSPR = [0.003, 0.02, 0.05, 0], WCOST = [300, 900, 700, 2400], WBOX = [24, 60, 14, 10];
// ---- the rifle with the glass (4): its bullets take their time and fall on the way ----
// scOn: he looks through the glass; scZ: which enlargement (ZMK); swY swP: how far the hairs have
// wandered (degrees); brT: breath left to hold; snLend 1: the rifle is lent for a job; inRun: Shift
let scOn = 0, scZ = 1, swY = 0, swP = 0, brT = 4, brOn = 0, snLend = 0, inRun = 0, stSnipe = 0;
let ZMK = [4, 10];
const BULV = 820, BULG = 9.8;
// bullets on their way: where, how fast, how many seconds yet (0: none)
let BLX = [0, 0, 0], BLY = [0, 0, 0], BLZ = [0, 0, 0], BVX = [0, 0, 0], BVY = [0, 0, 0], BVZ = [0, 0, 0], BLT = [0, 0, 0];
// where a bullet fired now would come down (the mark in the glass) and how far that is; where the last one struck
let ipX = 0, ipY = 0, ipZ = 0, ipOk = 0, ipD = 100, hfX = 0, hfY = 0, hfZ = 0, hfT = 0;
// the last shots' lines (from the muzzle to where each ended): how many, for how many pictures yet; 1: fired at the player
let SHX = [0, 0, 0, 0, 0, 0, 0, 0], SHY = [0, 0, 0, 0, 0, 0, 0, 0], SHZ = [0, 0, 0, 0, 0, 0, 0, 0];
let shN = 0, shPic = 0, mzX = 0, mzY = 0, mzZ = 0, shFoe = 0;
// what the shots of this step did: fired, people hit, cars hit, targets hit; the range lends a pistol (rgOn 1)
let evShot = 0, evShotPed = 0, evShotCar = 0, evShotTg = 0, rgOn = 0, polFT = 0;
let stShots = 0, evPunch = 0;

// everybody near (x, z) runs from it
function pedsScare(ax, az, ar) {
  let x = ax * 1, z = az * 1, r2 = ar * ar, k = 1, i = 0, dx = 0, dz = 0, d = 0;
  while (k < NPED) {
    i = NCAR + k;
    if (QST[k] == 1 || QST[k] == 2) {
      dx = IX[i] - x; dz = IZ[i] - z; d = dx * dx + dz * dz;
      if (d < r2) {
        d = Math.sqrt(d) + 0.001;
        QST[k] = 3; QT[k] = 4 + rnd() * 3; QFX[k] = dx / d; QFZ[k] = dz / d;
      }
    }
    k++;
  }
}

// one pellet along (dx, dy, dz) from the eye: what it meets; its end goes into the lines
function M_PELLET() {
  tG = 160;
  if (dy < -0.000001) { tG = (0 - eyeY) / dy; if (tG > 160) tG = 160; }
  MBI[I_PLAYER] = rayN + 1;
  t = cast(eyeX, eyeY, eyeZ, dx, dy, dz, tG, 0);
  shotHit(dmg);
  if (shN < 8) { shN++; SHX[shN] = eyeX + dx * t; SHY[shN] = eyeY + dy * t; SHZ[shN] = eyeZ + dz * t; }
}

// what a shot that has met hitP does there (dmg: what it does to a car)
function shotHit(admg) {
  let dmg = admg * 1, i = 0, pk = 0, k = 0, q = 0;
  if (hitP > 0) k = POB[hitP]; else if (hitP < 0 - NOWN) k = POI[0 - hitP];
  if (k > 0) {
    // (a thing that stood fast until now: it comes loose)
    free(k);
    if (LOB[k] > 0) hitP = 0 - I_PR0 - LOB[k];
  }
  if (hitP < 0) {
    i = 0 - hitP;
    if (i <= NCAR || (i > I_PR0 && i <= I_PR0 + NPR)) {
      // the shot pushes it
      if (BON[i] > 0 && BON[i] < 3) { wake(i); q = dmg * 0.012 / (PKM[BKI[i]] + 0.03); if (q > 7) q = 7; VVX[i] += fX * q; VVY[i] += fY * q + q * 0.25; VVZ[i] += fZ * q; WX[i] += (rnd() - 0.5) * q; WY[i] += (rnd() - 0.5) * q; WZ[i] += (rnd() - 0.5) * q; }
      if (i > I_PR0) { PAG[i - I_PR0] = 0; if (BKI[i] == NTY + LK_BARREL && PFU[i - I_PR0] == 0) PFU[i - I_PR0] = 0.05; }
    }
    if (i <= NCAR) {
      // a car: its engine suffers; whoever drives it steps on it
      VHP[i] -= dmg * 0.4;
      if (VHP[i] < 0) VHP[i] = 0;
      IDM[i] = 0.3 + 0.7 * VHP[i] / 100;
      evShotCar = 1;
      if (VKD[i] == CK_POL) crime(1.4);
      else if (VKD[i] == CK_TRAF) crime(0.4);
    } else if (i <= NCAR + NPED) {
      // somebody: down he goes, and stays down
      pk = i - NCAR;
      if (QST[pk] >= 1 && QST[pk] <= 3) {
        q = dmg * 0.09;
        if (q > 6) q = 6;
        pedDown(pk, fX * q, 0.6, fZ * q); QT[pk] = 25;
        evShotPed = 1;
      }
    } else if (i > I_XT0 + 8 && i <= I_XT0 + 14) droneHit(i - I_XT0 - 8);
  } else if (hitP > 0) {
    if (PM[hitP] == ST_TARGET) { PM[hitP] = ST_TDOWN; evShotTg++; }
  }
}

// the rifle is fired: a bullet leaves the eye along the hairs (from the hip: somewhere near them)
function bulFire() {
  let b = 1, k = 0, dx = fX, dy = fY, dz = fZ, u = 0, v = 0, t = 0;
  if (scOn == 0) {
    u = (rnd() + rnd() - 1) * 0.02; v = (rnd() + rnd() - 1) * 0.02;
    dx = fX + rX * u + uX * v; dy = fY + uY * v; dz = fZ + rZ * u + uZ * v;
    t = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);
    dx = dx * t; dy = dy * t; dz = dz * t;
  }
  while (b <= 3) { if (BLT[b] <= 0 && k == 0) k = b; b++; }
  if (k == 0) k = 1;
  BLX[k] = eyeX; BLY[k] = eyeY; BLZ[k] = eyeZ; BVX[k] = dx * BULV; BVY[k] = dy * BULV; BVZ[k] = dz * BULV; BLT[k] = 2.4;
  stSnipe++;
}

// the bullets on their way, one step: each flies on, falls a little, and strikes what it meets
// (a pane of glass does not stop it)
function bulStep(adt) {
  let dt = adt * 1, b = 1, x = 0, y = 0, z = 0, vx = 0, vy = 0, vz = 0, sp = 0, len = 0, t = 0, tG = 0, dx = 0, dy = 0, dz = 0, n = 0, go = 0, pane = 0, ped0 = evShotPed;
  while (b <= 3) {
    if (BLT[b] > 0) {
      BLT[b] -= dt;
      x = BLX[b]; y = BLY[b]; z = BLZ[b];
      vx = BVX[b]; vy = BVY[b] - BULG * dt; vz = BVZ[b];
      sp = Math.sqrt(vx * vx + vy * vy + vz * vz);
      dx = vx / sp; dy = vy / sp; dz = vz / sp;
      len = sp * dt; go = 1; n = 0;
      while (go == 1) {
        tG = len;
        if (dy < -0.000001) { t = (0 - y) / dy; if (t < tG) tG = t; }
        MBI[I_PLAYER] = rayN + 1;
        t = cast(x, y, z, dx, dy, dz, tG, 0);
        go = 0; pane = 0;
        if (hitP > 0) { if (PM[hitP] == ST_PANE && n < 4) pane = 1; }
        if (pane == 1) {
          x += dx * (t + 0.08); y += dy * (t + 0.08); z += dz * (t + 0.08); len -= t + 0.08; n++;
          if (len > 0) go = 1;
        } else if (hitP != 0 || tG < len) {
          x += dx * t; y += dy * t; z += dz * t;
          shotHit(WDMG[4]);
          BLT[b] = 0;
          hfX = x; hfY = y; hfZ = z; hfT = 0.3;
          pedsScare(x, z, 12);
        } else { x += dx * len; y += dy * len; z += dz * len; }
      }
      BLX[b] = x; BLY[b] = y; BLZ[b] = z; BVX[b] = vx; BVY[b] = vy; BVZ[b] = vz;
      if (x < -300 || x > WORLD + 300 || z < -300 || z > WORLD + 300) BLT[b] = 0;
    }
    b++;
  }
  if (evShotPed == 1 && ped0 == 0) crime(3);
  if (hfT > 0) hfT -= dt;
}

// through the glass: where would a bullet fired now come down? (twice round: the fall depends on
// how far it is, and how far it is on where it falls)
function scAim() {
  let d = ipD, k = 0, dx = 0, dy = 0, dz = 0, l = 0, t = 0, tG = 0;
  if (d > 900) d = 900;
  if (d < 5) d = 5;
  while (k < 2) {
    dx = fX * d; dy = fY * d - BULG * d * d / (2 * BULV * BULV); dz = fZ * d;
    l = Math.sqrt(dx * dx + dy * dy + dz * dz);
    dx = dx / l; dy = dy / l; dz = dz / l;
    tG = 1500;
    if (dy < -0.000001) { tG = (0 - eyeY) / dy; if (tG > 1500) tG = 1500; }
    MBI[I_PLAYER] = rayN + 1;
    t = cast(eyeX, eyeY, eyeZ, dx, dy, dz, tG, 0);
    d = t;
    if (d > 900) d = 900;
    k++;
  }
  ipOk = 1;
  if (t >= 1500) ipOk = 0;
  ipD = d; ipX = eyeX + dx * t; ipY = eyeY + dy * t; ipZ = eyeZ + dz * t;
}

// The gun, one step: fire 1 while the trigger is held, aim 1 while he aims.
function gunStep(afire, aaim, adt) {
  let fire = afire * 1, aim = aaim * 1, dt = adt * 1, w = wpn, n = 0, sp = 0, dx = 0, dy = 0, dz = 0, u = 0, v = 0, k = 0, i = 0, t = 0, tG = 0, dmg = 0, in1 = 0, pk = 0;
  evShot = 0; evShotPed = 0; evShotCar = 0; evShotTg = 0; evPunch = 0;
  if (fireT > 0) fireT -= dt;
  if (aimT > 0) aimT -= dt;
  // (at the range it is the range's pistol)
  if (rgOn == 1) w = 1;
  aimOn = 0; scOn = 0;
  if (w > 0 && plCar == 0 && plSw == 0 && plChute == 0) {
    if (aim == 1 || aimT > 0) aimOn = 1;
    if (w == 4 && aim == 1) scOn = 1;
    if (fire == 1 && fireT <= 0) {
      if (WAMMO[w] > 0 || rgOn == 1) {
        fireT = WRATE[w]; aimT = 0.7; aimOn = 1;
        if (rgOn == 0 && god == 0) WAMMO[w]--;
        stShots++;
        n = WPEL[w]; sp = WSPR[w]; dmg = WDMG[w];
        // (the rifle: a bullet that flies)
        if (w == 4) { n = 0; bulFire(); if (scOn == 1) pitch += 0.45; }
        if (aim == 0) sp = sp * 1.6 + 0.006;
        shN = 0; shPic = 2; shFoe = 0;
        mzX = plX + cosd(yaw) * 0.85; mzY = plY + 1.42; mzZ = plZ + sind(yaw) * 0.85;
        while (k < n) {
          u = (rnd() + rnd() - 1) * sp; v = (rnd() + rnd() - 1) * sp;
          dx = fX + rX * u + uX * v; dy = fY + uY * v; dz = fZ + rZ * u + uZ * v;
          t = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);
          dx = dx * t; dy = dy * t; dz = dz * t;
          M_PELLET();
          k++;
        }
        evShot = 1;
        shake = 0.12 + 0.1 * w;
        // heard and seen: not in the range of the gun shop, though
        in1 = 0;
        if (plX > 418 && plX < 434 && plZ > 494 && plZ < 522) in1 = 1;
        if (in1 == 0) {
          crime(0.3);
          pedsScare(plX, plZ, 38);
        }
        if (evShotPed == 1) crime(3);
      } else if (fireT <= -0.4) { say(str(WNM[w], ': 탄약이 없습니다'), 1.2); fireT = 0.6; }
    }
  }
  // through the glass the hairs wander with his breath; Shift holds it for a few seconds
  if (scOn == 1) {
    u = 0.15;
    if (plVX * plVX + plVZ * plVZ > 0.3) u = 0.55;
    brOn = 0;
    if (inRun == 1 && brT > 0) { brT -= dt; u = u * 0.12; brOn = 1; }
    else if (inRun == 0 && brT < 4) brT += dt * 0.7;
    swY = u * (sind(gT * 53) + 0.6 * sind(gT * 131 + 40));
    swP = u * (0.8 * sind(gT * 67 + 20) + 0.5 * sind(gT * 149));
  } else {
    swY = 0; swP = 0; brOn = 0;
    if (brT < 4) brT += dt * 0.7;
  }
  // bare hands: a blow at whoever stands right before him (he gets up again in a while)
  if (w == 0 && god == 0 && fire == 1 && fireT <= 0 && plCar == 0 && plSw == 0 && plChute == 0 && plGnd == 1) {
    fireT = 0.55;
    plYaw = yaw;
    k = 1;
    while (k < NPED) {
      i = NCAR + k;
      if (QST[k] >= 1 && QST[k] <= 3) {
        dx = IX[i] - plX; dz = IZ[i] - plZ;
        if (dx * dx + dz * dz < 2.9 && dx * cosd(yaw) + dz * sind(yaw) > 0.2) {
          pedDown(k, cosd(yaw) * 4.2, 1.6, sind(yaw) * 4.2);
          crime(1.1); shake = 0.2; evPunch = 1;
          k = NPED;
        }
      }
      k++;
    }
    if (evPunch == 1) pedsScare(plX, plZ, 12);
  }
}

// Police who are after an armed man shoot: from three wanted levels on, when one is near and sees him.
function polFire(adt) {
  let dt = adt * 1, c = C_POL0 + 1, dx = 0, dz = 0, d = 0, hit = 0, ty = plY + 1.2, t = 0;
  polFT -= dt;
  if (heat >= 3 && polFT <= 0 && stShots > 0) {
    polFT = 0.9 - 0.1 * heat;
    while (c <= C_POL0 + NPOL) {
      if (VKD[c] == CK_POL && VPU[c] == 1 && hit == 0) {
        dx = tgX - IX[c]; dz = tgZ - IZ[c]; d = Math.sqrt(dx * dx + dz * dz);
        if (d < 34 && d > 3 && Math.abs(VSP[c]) < 9) {
          if (plCar > 0) ty = VY[plCar] + 1;
          // (does it see him? its own car and his are not in the way)
          MBI[c] = rayN + 1; MBI[I_PLAYER] = rayN + 1;
          if (plCar > 0) MBI[plCar] = rayN + 1;
          t = cast(IX[c], VY[c] + 1.5, IZ[c], dx / d, (ty - VY[c] - 1.5) / d, dz / d, d, 0);
          if (hitP == 0) {
            hit = 1;
            shN = 1; shPic = 2; shFoe = 1;
            mzX = IX[c]; mzY = VY[c] + 1.5; mzZ = IZ[c];
            SHX[1] = tgX + (rnd() - 0.5) * 1.2; SHY[1] = ty + (rnd() - 0.5) * 0.8; SHZ[1] = tgZ + (rnd() - 0.5) * 1.2;
            if (rnd() < 0.3 + 0.05 * heat) {
              if (plCar > 0) { VHP[plCar] -= 3; if (VHP[plCar] < 0) VHP[plCar] = 0; IDM[plCar] = 0.3 + 0.7 * VHP[plCar] / 100; }
              else if (armor > 0) { armor -= 9; if (armor < 0) armor = 0; }
              else { plHP -= 7; plHurt = 0; }
              shake = 0.25;
            }
          }
        }
      }
      c++;
    }
  }
}

// a number key: at the gun shop's counter it buys, anywhere else it takes that gun in hand
function wpnKey(an) {
  let n = an * 1, w = n - 1, cost = 0, b = 0;
  if (useI > 0 && UK[useI] == U_GUNS) {
    // (at the counter: 1 2 3 the guns, 4 the vest, 5 the rifle)
    if (n >= 1 && n <= 3) b = n;
    if (n == 5) b = 4;
    if (b > 0) {
      cost = WCOST[b];
      if (WOWN[b] == 1) cost = Math.round(WCOST[b] * 0.2);
      if (money < cost) say(str('돈이 모자랍니다 (₩', cost, ')'), 2);
      else {
        money -= cost; WAMMO[b] += WBOX[b];
        if (WOWN[b] == 1) say(str(WNM[b], ' 탄약 ', WBOX[b], '발  −₩', cost), 2);
        else {
          WOWN[b] = 1; wpn = b;
          if (b == 4) say2(str(WNM[b], '을 샀습니다  −₩', cost), '오른쪽 버튼(Q)을 누르고 있으면 조준경 · C 배율 · Shift 숨 참기 · 초록 표시가 탄착점', 6);
          else say2(str(WNM[b], '을 샀습니다  −₩', cost), '왼쪽 버튼(또는 E) 쏘기 · 오른쪽 버튼(또는 Q) 조준 · 1~5 무기 바꾸기', 4);
        }
      }
    } else if (n == 4) {
      if (armor >= 100) say('방탄복은 이미 새것입니다', 2);
      else if (money < 400) say('돈이 모자랍니다 (₩400)', 2);
      else { money -= 400; armor = 100; say('방탄복을 입었습니다  −₩400', 2); }
    }
  } else if (plCar == 0) {
    if (w == 0) { wpn = 0; say('맨손', 1); }
    else if (w >= 1 && w <= 4) {
      if (WOWN[w] == 1) { wpn = w; say(str(WNM[w], '  ·  ', WAMMO[w], '발'), 1.2); }
      else say(str(WNM[w], ': 아직 없습니다 (총포사에서 삽니다)'), 1.8);
    }
  }
}

// ---- on the picture ----
// a world place -> where it is on the picture (sx, sy; ok 0 when it is behind the eye)
let pjO = 0, pjX = 0, pjY = 0;
function proj(ax, ay, az) {
  let qx = ax - eyeX, qy = ay - eyeY, qz = az - eyeZ, zc = qx * fX + qy * fY + qz * fZ, pp = 2 * tanH / mvW;
  pjO = 0;
  if (zc > 0.2) {
    pjO = 1;
    pjX = Math.floor(((qx * rX + qz * rZ) / zc + tanH) / pp);
    pjY = Math.floor((tanH * mvH / mvW - (qx * uX + qy * uY + qz * uZ) / zc) / pp);
  }
}
function M_PROJ(X, Y, Z) { proj(X, Y, Z); ok = pjO; sx = pjX; sy = pjY; }
// a line on the picture from (x0, y0) to (x1, y1), its colour, n steps
// (v0.3: a function and not pasted text - 27 lines are drawn, and pasted they were 2,800 blocks)
function lineDraw(ax0, ay0, ax1, ay1, acol) {
  let x0 = ax0 * 1, y0 = ay0 * 1, x1 = ax1 * 1, y1 = ay1 * 1, col = acol * 1, n = 0, j = 0, lx = 0, ly = 0;
  n = Math.abs(x1 - x0);
  if (Math.abs(y1 - y0) > n) n = Math.abs(y1 - y0);
  if (n > 700) n = 700;
  while (j <= n) {
    lx = Math.floor(x0 + (x1 - x0) * j / (n + 0.001) + 0.5); ly = Math.floor(y0 + (y1 - y0) * j / (n + 0.001) + 0.5);
    if (lx >= 0 && lx < mvW && ly >= 0 && ly < mvH) { if (lx >= mmW || ly < mmY) $SCREEN[ly * mvW + lx + 1] = col; }
    j++;
  }
}
function M_LINE(X0, Y0, X1, Y1, COL) { lineDraw(X0, Y0, X1, Y1, COL); }

// the rifle's glass over the picture: all dark outside its round, the hairs, and a green mark
// where a bullet fired now would come down
function scopeDraw() {
  let w = mvW, h = mvH, pp = 2 * tanH / mvW, cx = Math.floor(mvW / 2), cy = Math.floor(mvH / 2), mmLim = mvH;
  let R = Math.floor(mvH * 0.47), y = 0, x = 0, hw = 0, o = 0, dy = 0, g = 0, a = 0, n = 0, j = 0, lx = 0, ly = 0;
  let ok = 0, sx = 0, sy = 0, col = 0x0c0c0c;
  while (y < h) {
    dy = y - cy; hw = 0;
    if (dy * dy < R * R) hw = Math.floor(Math.sqrt(R * R - dy * dy));
    o = y * w + 1;
    x = 0;
    while (x < cx - hw) { $SCREEN[o + x] = 0; x++; }
    x = cx + hw;
    while (x < w) { $SCREEN[o + x] = 0; x++; }
    y++;
  }
  // the hairs: thick outside, thin towards the middle, open at the very middle
  g = Math.floor(R * 0.04) + 1; a = Math.floor(R * 0.45);
  M_LINE(cx - R, cy, cx - g, cy, col);
  M_LINE(cx + g, cy, cx + R, cy, col);
  M_LINE(cx, cy - R, cx, cy - g, col);
  M_LINE(cx, cy + g, cx, cy + R, col);
  M_LINE(cx - R, cy - 1, cx - a, cy - 1, col);
  M_LINE(cx - R, cy + 1, cx - a, cy + 1, col);
  M_LINE(cx + a, cy - 1, cx + R, cy - 1, col);
  M_LINE(cx + a, cy + 1, cx + R, cy + 1, col);
  M_LINE(cx - 1, cy + a, cx - 1, cy + R, col);
  M_LINE(cx + 1, cy + a, cx + 1, cy + R, col);
  if (ipOk == 1) {
    M_PROJ(ipX, ipY, ipZ);
    if (ok == 1) {
      M_LINE(sx - g - 2, sy, sx - 2, sy, 0x40ff70);
      M_LINE(sx + 2, sy, sx + g + 2, sy, 0x40ff70);
      M_LINE(sx, sy + 2, sx, sy + g + 2, 0x40ff70);
    }
  }
}

// the cross hairs and the shots, over a picture that has just been made
function gunDraw() {
  let w = mvW, h = mvH, pp = 2 * tanH / mvW, cx = Math.floor(mvW / 2), cy = Math.floor(mvH / 2), g = 2, a = 2, mmLim = mvH;
  let k = 1, n = 0, j = 0, lx = 0, ly = 0, ok = 0, sx = 0, sy = 0, x0 = 0, y0 = 0, col = 0xfff2b0;
  if (h > 150) { g = 3; a = 4; }
  if (h > 300) { g = 5; a = 7; }
  if (h > 500) { g = 8; a = 11; }
  if (scOn == 1) scopeDraw();
  else if ((wpn > 0 || rgOn == 1) && plCar == 0) {
    col = 0xffffff;
    if (aimOn == 1) col = 0x7dff8a;
    M_LINE(cx - g - a, cy, cx - g, cy, col);
    M_LINE(cx + g, cy, cx + g + a, cy, col);
    M_LINE(cx, cy - g - a, cx, cy - g, col);
    M_LINE(cx, cy + g, cx, cy + g + a, col);
  }
  // where a bullet has just struck
  if (hfT > 0) {
    M_PROJ(hfX, hfY, hfZ);
    if (ok == 1) {
      M_LINE(sx - g, sy, sx + g, sy, 0xffffff);
      M_LINE(sx, sy - g, sx, sy + g, 0xffffff);
      M_LINE(sx - 1, sy - 1, sx + 1, sy + 1, 0xffe070);
    }
  }
  if (shPic > 0) {
    shPic--;
    M_PROJ(mzX, mzY, mzZ);
    if (ok == 1 && scOn == 0) {
      x0 = sx; y0 = sy;
      col = 0xfff2b0;
      if (shFoe == 1) col = 0xffb070;
      while (k <= shN) {
        M_PROJ(SHX[k], SHY[k], SHZ[k]);
        if (ok == 1) {
          M_LINE(x0, y0, sx, sy, col);
          // where it struck
          M_LINE(sx - 1, sy, sx + 1, sy, 0xffffff);
          M_LINE(sx, sy - 1, sx, sy + 1, 0xffffff);
        }
        k++;
      }
      // the flash at the muzzle
      M_LINE(x0 - a, y0, x0 + a, y0, 0xffffff);
      M_LINE(x0, y0 - a, x0, y0 + a, 0xffffff);
      M_LINE(x0 - g, y0 - g, x0 + g, y0 + g, 0xffe070);
      M_LINE(x0 - g, y0 + g, x0 + g, y0 - g, 0xffe070);
    }
  }
}
