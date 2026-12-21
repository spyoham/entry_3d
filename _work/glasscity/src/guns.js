// ============================================================
// Guns. A shot is a ray from the eye through the middle of the picture (trace, as for a pixel):
// what it meets first is hit - a person falls and the rest run, a car is damaged, a target of the
// range goes dark. Shots are heard: the police come for whoever fires in the street.
// On the screen: cross hairs, and for a picture or two the line of the shot and its flash.
// ============================================================
// the gun in hand (0 none, 1 pistol, 2 machine pistol, 3 shotgun); 1 for each he owns; the rounds left
let wpn = 0, aimOn = 0, aimT = 0, fireT = 0, armor = 0;
let WOWN = [0, 0, 0], WAMMO = [0, 0, 0];
let WNM = ['권총', '기관단총', '산탄총'];
// seconds between shots, what one does to a car, how many pellets, how far they scatter, the price, rounds in a box
let WRATE = [0.3, 0.085, 0.9], WDMG = [30, 16, 13], WPEL = [1, 1, 7], WSPR = [0.003, 0.02, 0.05], WCOST = [300, 900, 700], WBOX = [24, 60, 14];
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
  t = trace(eyeX, eyeY, eyeZ, dx, dy, dz, tG);
  if (hitP < 0) {
    i = 0 - hitP;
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
        QST[pk] = 4; QT[pk] = 25; IMS[i] = MESH_MAN_D;
        evShotPed = 1;
      }
    }
  } else if (hitP > 0) {
    if (PM[hitP] == ST_TARGET) { PM[hitP] = ST_TDOWN; evShotTg++; }
  }
  if (shN < 8) { shN++; SHX[shN] = eyeX + dx * t; SHY[shN] = eyeY + dy * t; SHZ[shN] = eyeZ + dz * t; }
}

// The gun, one step: fire 1 while the trigger is held, aim 1 while he aims.
function gunStep(afire, aaim, adt) {
  let fire = afire * 1, aim = aaim * 1, dt = adt * 1, w = wpn, n = 0, sp = 0, dx = 0, dy = 0, dz = 0, u = 0, v = 0, k = 0, i = 0, t = 0, tG = 0, dmg = 0, in1 = 0, pk = 0;
  evShot = 0; evShotPed = 0; evShotCar = 0; evShotTg = 0; evPunch = 0;
  if (fireT > 0) fireT -= dt;
  if (aimT > 0) aimT -= dt;
  // (at the range it is the range's pistol)
  if (rgOn == 1) w = 1;
  aimOn = 0;
  if (w > 0 && plCar == 0 && plSw == 0 && plChute == 0) {
    if (aim == 1 || aimT > 0) aimOn = 1;
    if (fire == 1 && fireT <= 0) {
      if (WAMMO[w] > 0 || rgOn == 1) {
        fireT = WRATE[w]; aimT = 0.7; aimOn = 1;
        if (rgOn == 0) WAMMO[w]--;
        stShots++;
        n = WPEL[w]; sp = WSPR[w]; dmg = WDMG[w];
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
  // bare hands: a blow at whoever stands right before him (he gets up again in a while)
  if (w == 0 && fire == 1 && fireT <= 0 && plCar == 0 && plSw == 0 && plChute == 0 && plGnd == 1) {
    fireT = 0.55;
    plYaw = yaw;
    k = 1;
    while (k < NPED) {
      i = NCAR + k;
      if (QST[k] >= 1 && QST[k] <= 3) {
        dx = IX[i] - plX; dz = IZ[i] - plZ;
        if (dx * dx + dz * dz < 2.9 && dx * cosd(yaw) + dz * sind(yaw) > 0.2) {
          QST[k] = 4; QT[k] = 5 + rnd() * 3; IMS[i] = MESH_MAN_D;
          IX[i] += cosd(yaw) * 0.7; IZ[i] += sind(yaw) * 0.7;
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
          t = trace(IX[c], 1.5, IZ[c], dx / d, (ty - 1.5) / d, dz / d, d);
          if (hitP == 0) {
            hit = 1;
            shN = 1; shPic = 2; shFoe = 1;
            mzX = IX[c]; mzY = 1.5; mzZ = IZ[c];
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
  let n = an * 1, w = n - 1, cost = 0;
  if (useI > 0 && UK[useI] == U_GUNS) {
    if (n >= 1 && n <= 3) {
      cost = WCOST[n];
      if (WOWN[n] == 1) cost = Math.round(WCOST[n] * 0.2);
      if (money < cost) say(str('돈이 모자랍니다 (₩', cost, ')'), 2);
      else {
        money -= cost; WAMMO[n] += WBOX[n];
        if (WOWN[n] == 1) say(str(WNM[n], ' 탄약 ', WBOX[n], '발  −₩', cost), 2);
        else { WOWN[n] = 1; wpn = n; say2(str(WNM[n], '을 샀습니다  −₩', cost), '왼쪽 버튼(또는 E) 쏘기 · 오른쪽 버튼(또는 Q) 조준 · 1~4 무기 바꾸기', 4); }
      }
    } else if (n == 4) {
      if (armor >= 100) say('방탄복은 이미 새것입니다', 2);
      else if (money < 400) say('돈이 모자랍니다 (₩400)', 2);
      else { money -= 400; armor = 100; say('방탄복을 입었습니다  −₩400', 2); }
    }
  } else if (plCar == 0) {
    if (w == 0) { wpn = 0; say('맨손', 1); }
    else if (w >= 1 && w <= 3) {
      if (WOWN[w] == 1) { wpn = w; say(str(WNM[w], '  ·  ', WAMMO[w], '발'), 1.2); }
      else say(str(WNM[w], ': 아직 없습니다 (총포사에서 삽니다)'), 1.8);
    }
  }
}

// ---- on the picture ----
// a world place -> where it is on the picture (sx, sy; ok 0 when it is behind the eye)
function M_PROJ(X, Y, Z) {
  qx = X - eyeX; qy = Y - eyeY; qz = Z - eyeZ;
  zc = qx * fX + qy * fY + qz * fZ;
  ok = 0;
  if (zc > 0.2) {
    ok = 1;
    sx = Math.floor(((qx * rX + qz * rZ) / zc + tanH) / pp);
    sy = Math.floor((tanH * mvH / mvW - (qx * uX + qy * uY + qz * uZ) / zc) / pp);
  }
}
// a line on the picture from (x0, y0) to (x1, y1), its colour, n steps
function M_LINE(X0, Y0, X1, Y1, COL) {
  n = Math.abs(X1 - X0);
  if (Math.abs(Y1 - Y0) > n) n = Math.abs(Y1 - Y0);
  if (n > 700) n = 700;
  j = 0;
  while (j <= n) {
    lx = Math.floor(X0 + (X1 - X0) * j / (n + 0.001) + 0.5); ly = Math.floor(Y0 + (Y1 - Y0) * j / (n + 0.001) + 0.5);
    if (lx >= 0 && lx < w && ly >= 0 && ly < mmLim) { if (lx >= mmW || ly < mmY) $SCREEN[ly * w + lx + 1] = COL; }
    j++;
  }
}

// the cross hairs and the shots, over a picture that has just been made
function gunDraw() {
  let w = mvW, h = mvH, pp = 2 * tanH / mvW, cx = Math.floor(mvW / 2), cy = Math.floor(mvH / 2), g = 2, a = 2, mmLim = mvH;
  let k = 1, n = 0, j = 0, lx = 0, ly = 0, qx = 0, qy = 0, qz = 0, zc = 0, ok = 0, sx = 0, sy = 0, x0 = 0, y0 = 0, col = 0xfff2b0;
  if (h > 150) { g = 3; a = 4; }
  if (h > 300) { g = 5; a = 7; }
  if (h > 500) { g = 8; a = 11; }
  if ((wpn > 0 || rgOn == 1) && plCar == 0) {
    col = 0xffffff;
    if (aimOn == 1) col = 0x7dff8a;
    M_LINE(cx - g - a, cy, cx - g, cy, col);
    M_LINE(cx + g, cy, cx + g + a, cy, col);
    M_LINE(cx, cy - g - a, cx, cy - g, col);
    M_LINE(cx, cy + g, cx, cy + g + a, col);
  }
  if (shPic > 0) {
    shPic--;
    M_PROJ(mzX, mzY, mzZ);
    if (ok == 1) {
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
