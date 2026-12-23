// ============================================================
// The game's loop: the keys, the eye, the hour of the day, and what is made in each frame.
//
// The work's speed is 30 frames a second, and no frame takes much more than FRAME seconds of it:
// the accelerator's timer calls for a frame every thirtieth of a second whether or not the last
// one is done, and frames that take longer than that leave the page no time to answer.
// A frame: the keys; then, when the last picture has been shown, the world's steps (for the time
// that has passed since, a thirtieth of a second each) and the start of a new picture; then rays
// until the frame's time is up. The picture has as many pixels as can be done in a frame - or,
// when the player asks for finer pictures (qual), in two, four or eight frames: the world keeps
// its pace, the pictures come less often, each larger and (from qual 2 on) made with all that
// the photo mode's first picture has.
//
//   gMode   0 the title (the eye circles, the town lives)   1 the game   2 the map (the game waits)
//           3 the photo mode (the game waits, the eye flies free, the picture is refined)
// ============================================================
// the keys that do something once when pressed: KP 1 while held, KQ 1 when pressed since the last frame
let jmpL = 0;
let KP = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], KQ = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
let gMode = 0, gT = 0, frameN = 0, todH = 10, exact = 0;
// mirror bounces in the game and in the photo mode; the photo's size; the view (0 behind, 1 far behind, 2 on the roof)
let userD = 1, photoD = 8, resI = 2, viewM = 0;
// how fine the game's pictures are: 0 one a frame, 1 one in two frames, 2 in four, 3 in eight
let qual = 0;
let QFR = [1, 2, 4, 8];
// (and from the card: as large as that leaves time for, up to 1920 x 1080, with so many rays a pixel)
// QGF: in how many sixtieths of a second a picture may be done (the last one thirty a second, the others fifty and more)
let QGN = [1, 2, 4, 8], QGF = [1, 1.25, 1.25, 2];
let QGM = ['빠름 · 1초에 60장', '화소마다 광선 2개', '화소마다 광선 4개', '최고 · 화소마다 광선 8개, 거울 속 거울까지'];
let QNM = ['빠름 · 1초에 60장', '선명 · 1초에 30장쯤', '고화질 · 1초에 15장쯤', '최고 · 1초에 8장쯤'];
// the eye behind the player: how far it is now, how long the player has left it alone, the car it
// follows and that car's heading at the last step, how much a knock still shakes it
let camD = 5, camIdle = 9, camC = 0, camCY = 0, shake = 0;
let pA = 0.1, pB = 0.2;
// handles for the tests: redo 1 starts the photo anew; lvFix > 0 fixes the game picture's size;
// tFix 1 stops the clock of the day; lvNow, rateNow, stepMs: the picture's size, pictures a second
// and the milliseconds a step of the world took
let redo = 0, lvFix = 0, tFix = 0, lvNow = 0, rateNow = 0, stepMs = 0;
// the game's pictures: a mirror that would add less than gTMin of a pixel's light is not followed,
// and none for a place farther from the eye than gFar metres
let gTMin = 0.06, gFar = 260;

// The light of three hours - day, the sun low, night - as rows of NTP numbers: the sun's colour,
// the sky's at the top and at the horizon, the light from the sky and from the ground, how many
// windows are lit and how brightly, signs, street lamps, shops, how bright the picture is made,
// how far one sees, the clouds' colour and how much of them there is, the stars
const NTP = 27;
let TP = [
  3.1, 2.9, 2.6, 0.16, 0.34, 0.8, 0.72, 0.83, 1, 0.4, 0.5, 0.7, 0.22, 0.2, 0.18, 0.05, 0.35, 1.2, 0, 0.35, 0.5, 3200, 1.75, 1.75, 1.8, 0.5, 0,
  3.4, 1.5, 0.5, 0.1, 0.15, 0.38, 1.1, 0.52, 0.22, 0.26, 0.27, 0.42, 0.17, 0.11, 0.08, 0.17, 0.9, 2.2, 4, 0.8, 0.8, 4200, 1.5, 0.72, 0.5, 0.47, 0,
  0.13, 0.16, 0.27, 0.004, 0.006, 0.02, 0.035, 0.032, 0.055, 0.03, 0.035, 0.06, 0.035, 0.028, 0.022, 0.2, 1, 3.2, 11, 0.7, 1.5, 2600, 0.035, 0.034, 0.05, 0.5, 2.5];
let TQ = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];

// The weather. cloud: 0 a clear sky .. 1 overcast; rain: 0 .. 1; wet (shade.js): how wet the ground
// is. wxS: 0 fine, 1 clouding over, 2 raining, 3 clearing up; wxT: seconds until the next of these.
// wxFix 1: the weather is left as it has been set (for tests). dayK: how much daylight there is.
let wxS = 0, wxT = 240, cloud = 0, wxFix = 0, dayK = 1, gripK = 1;
function weatherStep(adt) {
  let dt = adt * 1, k = 0;
  if (wxFix == 0) {
    wxT -= dt;
    if (wxT <= 0) {
      wxS = mod(wxS + 1, 4);
      if (wxS == 0) wxT = 200 + rnd() * 220;
      else if (wxS == 1) wxT = 26;
      else if (wxS == 2) wxT = 70 + rnd() * 80;
      else wxT = 40;
    }
    if (wxS == 1 || wxS == 2) { cloud += dt / 24; if (cloud > 1) cloud = 1; }
    else { cloud -= dt / 40; if (cloud < 0) cloud = 0; }
    if (wxS == 2) { rain += dt / 8; if (rain > 1) rain = 1; }
    else { rain -= dt / 10; if (rain < 0) rain = 0; }
    // the ground gets wet in a minute and dries in five
    if (rain > 0.05) { wet += rain * dt * 0.016; if (wet > 1) wet = 1; }
    else if (wet > 0.18) wet -= dt * 0.003;
  }
  // tyres hold less on a wet road
  k = (wet - 0.35) / 0.65;
  if (k < 0) k = 0;
  gripK = 1 - 0.3 * k;
}

// The light at the hour h (0 to 24). The sun rises in the east at six, stands high in the south
// at noon and sets in the west at six. While it is low the light turns from the day's to the
// sunset's; after it has set its light fades, and the moon's comes.
function setLight(ah) {
  let h = ah * 1, a = (h - 6) * 15, sx = cosd(a), sy = sind(a) * 0.9, sz = 0.42;
  let pa = NTP, pb = 0, w = 0, k = 1, si = 1, tw = 0;
  if (sy > 0.035) w = (sy - 0.1) / 0.32;
  else {
    if (h >= 12) tw = h - 17.85; else tw = 6.15 - h;
    w = tw / 1.1;
    pb = NTP * 2;
    a = 2.2;
    if (h >= 12) a = 177.8;
    sx = cosd(a); sy = 0.035;
  }
  if (w < 0) w = 0;
  if (w > 1) w = 1;
  while (k <= NTP) { TQ[k] = TP[pa + k] + (TP[pb + k] - TP[pa + k]) * w; k++; }
  k = 0;
  if (pb != 0) {
    if (w < 0.5) { si = 1 - 2 * w; k = NTP; }
    else { si = 2 * w - 1; k = NTP * 2; sx = -0.42; sy = 0.62; sz = 0.5; }
    TQ[1] = TP[k + 1] * si; TQ[2] = TP[k + 2] * si; TQ[3] = TP[k + 3] * si;
  }
  sunR = TQ[1]; sunG = TQ[2]; sunB = TQ[3];
  skZR = TQ[4]; skZG = TQ[5]; skZB = TQ[6]; skHR = TQ[7]; skHG = TQ[8]; skHB = TQ[9];
  aSR = TQ[10]; aSG = TQ[11]; aSB = TQ[12]; aGR = TQ[13]; aGG = TQ[14]; aGB = TQ[15];
  litP = TQ[16]; litI = TQ[17]; neonI = TQ[18]; lampI = TQ[19]; shopI = TQ[20]; expo = TQ[21]; fogD = TQ[22];
  clR = TQ[23]; clG = TQ[24]; clB = TQ[25]; cloudT = TQ[26]; starI = TQ[27];
  dayK = (sunR + sunG + sunB) / 6;
  if (dayK > 1) dayK = 1;
  if (pb != 0 && w >= 0.5) dayK = 0;
  if (cloud > 0) {
    // an overcast sky: little of the sun's own light, the sky grey and its light even, and (as
    // the eye gets used to it) all of it taken for brighter; in the rain one does not see far
    k = 1 - 0.9 * cloud;
    sunR = sunR * k; sunG = sunG * k; sunB = sunB * k;
    k = ((skZR + skZG + skZB) * 0.4 + (skHR + skHG + skHB) * 0.6) / 3 * 0.8;
    si = cloud * 0.92;
    skZR += (k * 0.86 - skZR) * si; skZG += (k * 0.9 - skZG) * si; skZB += (k * 0.97 - skZB) * si;
    skHR += (k * 1.12 - skHR) * si; skHG += (k * 1.15 - skHG) * si; skHB += (k * 1.2 - skHB) * si;
    k = (aSR + aSG + aSB) / 3 * (1 + 0.55 * dayK);
    aSR += (k * 0.97 - aSR) * si; aSG += (k - aSG) * si; aSB += (k * 1.05 - aSB) * si;
    k = 1 - 0.4 * cloud;
    clR = clR * k; clG = clG * k; clB = clB * k * 1.04;
    cloudT = cloudT - 0.34 * cloud;
    starI = starI * (1 - cloud);
    expo = expo * (1 + 0.75 * cloud * dayK);
    fogD = fogD * (1 - cloud * (0.35 + 0.42 * rain));
    // (the lamps come on in a dark rain)
    if (lampI < 2.5 * cloud * rain) lampI = 2.5 * cloud * rain;
  }
  // (a room's own light: as bright on the screen at any hour)
  roomI = 0.4 / expo; roomL = 2.6 / expo;
  // (the street lamps come on when it gets dim, and the cars' lamps with them)
  if (lampI < 1.2) lampI = 0;
  lightsI = lampI / 4;
  if (lightsI > 1) lightsI = 1;
  k = 1 / Math.sqrt(sx * sx + sy * sy + sz * sz);
  sunX = sx * k; sunY = sy * k; sunZ = sz * k;
  // two directions across the sun's
  k = 1 / Math.sqrt(sunZ * sunZ + sunX * sunX);
  sUX = 0 - sunZ * k; sUY = 0; sUZ = sunX * k;
  sVX = sunY * sUZ - sunZ * sUY; sVY = sunZ * sUX - sunX * sUZ; sVZ = sunX * sUY - sunY * sUX;
}

// 1 when a key has been pressed since the last frame: it is seen held down now and was not before,
// or its own script (keyHit, below) has taken the press - a key tapped and let go between two
// frames is never seen held down.
function M_EDGE(o, code, slot) { if (key(code)) kDn = 1; o = keyNew(slot); }
let kDn = 0;
function keyNew(slot) {
  let o = KQ[slot];
  if (kDn == 1 && KP[slot] == 0) o = 1;
  KQ[slot] = 0; KP[slot] = kDn; kDn = 0;
  return o;
}

// (a key held down keeps "pressing" by itself, and a press that the frame has seen is not counted again)
function keyHit(slot) {
  if (KP[slot] == 0) KQ[slot] = 1;
}

// the town as the game begins
function worldInit() {
  let c = C_TRAF0 + 1, k = 1, ty = 0, i = I_PLAYER;
  carsInit();
  pedsInit();
  // the player's own car at the kerb, and he beside it
  carPlace(1, 398, 486.5, 0, T_SPORT, CK_FREE, ST_PAINT);
  parkInit();
  specInit();
  plX = 404; plZ = 490.5; plYaw = -90; plCar = 0; plHP = 100; plY = 0; plVY = 0; plGnd = 1;
  IX[i] = plX; IY[i] = 0; IZ[i] = plZ; ICS[i] = cosd(plYaw); ISN[i] = sind(plYaw); ISC[i] = 1; IIS[i] = 1;
  IST[i] = ST_CLOTH + 7; IMS[i] = MESH_MAN_S; IDM[i] = 1;
  tgX = plX; tgZ = plZ;
  yaw = -70; pitch = -11;
  markers();
  while (c <= C_TRAF0 + NTRAF) {
    ty = rndType();
    trafSpawn(c, plX, plZ, 30, 300, ty, CK_TRAF);
    c++;
  }
  while (k < NPED) { pedSpawn(k, 8); k++; }
}

// the player's vehicle set on its wheels again: in the town in the nearest street's lane, elsewhere where it is
function carReset() {
  let c = plCar, x = IX[c], z = IZ[c], gx = Math.round(x / PITCH), gz = Math.round(z / PITCH), d = 0, tn = 0, y = VY[c];
  M_TOWN(tn, x, z);
  if (tn == 1 && VTY[c] != T_BOAT && VTY[c] != T_PLANE && z < 950) {
    if (gx < 1) gx = 1;
    if (gx > NIX) gx = NIX;
    if (gz < 1) gz = 1;
    if (gz > 9) gz = 9;
    if (Math.abs(x - gx * PITCH) < Math.abs(z - gz * PITCH)) {
      d = 3;
      if (ISN[c] > 0) d = 1;
      x = gx * PITCH - DZV[d + 1] * LANE;
    } else {
      d = 2;
      if (ICS[c] > 0) d = 0;
      z = gz * PITCH + DXV[d + 1] * LANE;
    }
    IX[c] = clampW(x); IZ[c] = clampW(z); VYAW[c] = d * 90; y = roadY(x, z, 0);
  } else if (VTY[c] == T_BOAT) y = 0;
  else {
    // (not into what is over it: up to the floor there, no farther)
    floorAt(x, z, y + 0.6); y = flY;
  }
  VY[c] = y + 0.25; IY[c] = VY[c]; bodyUp(c); LYW[c] = 9999;
  VVX[c] = 0; VVY[c] = 0; VVZ[c] = 0; VSP[c] = 0; VSTE[c] = 0;
  camIdle = 9;
}

// F: into the car at hand, or out of the one he drives
function useCar() {
  let c = 0, k = 0;
  if (plCar > 0) {
    c = plCar; k = tgSp;
    carLeave(); camIdle = 0;
    // (out of a car that is going he tumbles over the road)
    if (k > 5 && VTY[c] != T_HELI && VTY[c] != T_PLANE && VTY[c] != T_BOAT) { plFall(tgVX, 1.5, tgVZ, 1 + k * 0.05); if (k > 8) { plHP -= (k - 8) * 1.5; plHurt = 0; } }
  } else {
    c = carAtHand();
    // (a counter, a lift, a bed at hand comes before a car)
    if (useI > 0 && useT <= 0) { useDo(); c = 0; }
    if (c > 0) {
      k = VKD[c];
      // (somebody else's car with its driver in it: that is seen)
      if (k == CK_TRAF) crime(1.1);
      if (k == CK_POL) crime(3.2);
      carEnter(c);
      camIdle = 9;
    }
  }
}

// One step of the world: dt seconds; thr ste hb for the car, mx mz run for the feet.
function gameStep(adt, athr, aste, ahb, amx, amz, arun, ajump, afire, aaim) {
  let dt = adt * 1, k = 0.02, c = 0;
  evCrash = 0; evPolHit = 0; evCarHit = 0; evPed = 0; evHurt = 0; evHeli = 0; evFall = 0;
  gT += dt; wt += dt; sgT += dt; frameN++;
  nearCars(tgX, tgZ);
  gunStep(afire, aaim, dt);
  bulStep(dt);
  if (god == 1) {
    if (plCar == 0 && plRag == 0 && plGnd == 0 && ajump == 2 && gFly == 0) { gFly = 1; plSw = 0; plChute = 0; xtOff(1); }
    if (gFly == 1 && plCar > 0) godLand();
    godStep(afire, aaim, dt);
  }
  if (plRag > 0) plLies(dt);
  else if (plCar > 0) driveStep(athr, aste, ahb, arun);
  else if (gFly == 1) flyStep(amx, amz, arun, ajump, dt);
  else footStep(amx, amz, arun, ajump, dt * (1 + 3 * gSlow));
  useStep(dt);
  floorStep();
  carsStep(dt, frameN);
  physStep(dt);
  if (plCar > 0) driveEnd();
  if (evHeli > 3) { shake = evHeli * 0.05; if (shake > 0.6) shake = 0.6; }
  helisStep(dt);
  thingsStep(dt);
  ragStep(dt);
  leapStep(dt);
  burnStep(dt);
  phStep(dt);
  pedsStep(dt, frameN);
  if (gMode == 1) {
    heatStep(dt); polFire(dt); msStep(dt); garageStep(dt); fateStep(dt);
    if (evCrash > 4) { shake = evCrash * 0.035; if (shake > 0.6) shake = 0.6; }
  }
  weatherStep(dt);
  // the hour (the night passes more quickly)
  if (tFix == 0) {
    if (todH > 19.5 || todH < 4.5) k = 0.045;
    todH += dt * k;
    if (todH >= 24) todH -= 24;
  }
  setLight(todH);
  // the head lamps of the car the player drives
  c = plCar;
  hlOn = 0;
  if (c > 0 && lightsI > 0.3) {
    hlOn = 1;
    hlX = IX[c] + ICS[c] * (TYL[VTY[c]] - 0.2); hlY = VY[c] + 0.7; hlZ = IZ[c] + ISN[c] * (TYL[VTY[c]] - 0.2);
    hlDX = ICS[c]; hlDZ = ISN[c];
  }
  tgtStep(dt);
  hudStep(dt * (1 + 3 * gSlow));
}

// The eye for the next picture: behind the player (or the car), nearer when a wall is in between.
function camSet(adt) {
  let dt = adt * 1, c = plCar, tx = plX, ty = plY + 1.62, tz = plZ, dist = 5.8, t2 = 0, k = 0, t = 0, v = 0, i = 1, m = 0, lim = 0, roof = 0, w = 0.72, sx = 0;
  if (ty < 0.95) ty = 0.95;
  camIdle += dt;
  if (gMode == 0) { yaw += 5 * dt; pitch = -15; dist = 26; ty = 4; }
  else if (c > 0) {
    t2 = VTY[c]; v = VSP[c];
    tx = IX[c]; tz = IZ[c]; ty = VY[c] + TYK[t2]; dist = TYC[t2];
    if (camC != c) { camC = c; camCY = VYAW[c]; }
    // the eye turns with the car, and swings back behind it when the mouse has been left alone
    k = 0.6;
    if (viewM == 2) { k = 1; roof = 1; }
    yaw += angDiff(VYAW[c], camCY) * k;
    camCY = VYAW[c];
    if (camIdle > 1.2 && v > 1.5) {
      k = 2.4 * dt;
      if (k > 1) k = 1;
      yaw += angDiff(VYAW[c], yaw) * k;
      // (uphill it looks up, downhill down)
      pitch += (IFY[c] * ITL[c] * 34 - 8 - pitch) * k;
    }
    k = Math.abs(v) / 45;
    if (k > 1) k = 1;
    w = 0.72 + 0.14 * k;
  } else {
    camC = 0;
    // a gun in hand: the eye looks over his right shoulder, nearer still when he aims
    if (wpn > 0 || rgOn == 1) {
      dist = 3.4; ty += 0.12; sx = 0.62;
      if (aimOn == 1) { dist = 2.3; w = 0.5; }
      if (scOn == 1) w = 0.72 / ZMK[scZ];
    }
  }
  if (gFly == 1) { dist = 6.5; w = 0.74 + 0.001 * Math.min(Math.abs(plVX) + Math.abs(plVZ), 160); }
  if (viewM == 1) { dist = dist * 1.8 + 2; ty += 0.8; }
  k = 3 * dt;
  if (scOn == 1) k = 14 * dt;
  if (k > 1) k = 1;
  tanH += (w - tanH) * k;
  if (pitch > 40) pitch = 40;
  if (pitch < -70) pitch = -70;
  // (through the rifle's glass the hairs wander)
  yaw += swY; pitch += swP;
  camBasis();
  yaw -= swY; pitch -= swP;
  tx += rX * sx; tz += rZ * sx;
  if (roof == 1) {
    m = TYM[t2];
    eyeX = tx + ICS[c] * MLX[m] * 0.15; eyeZ = tz + ISN[c] * MLX[m] * 0.15; eyeY = VY[c] + MHT[m] + 0.22;
  } else {
    // (the game's own cars and people are never "in between": the next walk passes them by)
    while (i <= NOWN) { MBI[i] = rayN + 1; i++; }
    lim = dist + 0.5;
    if (fY > 0.001) { k = ty / fY; if (k < lim) lim = k; }
    t = cast(tx, ty, tz, 0 - fX, 0 - fY, 0 - fZ, lim, 0) - 0.5;
    if (t < 0.6) t = 0.6;
    if (t < camD) camD = t;
    else {
      k = 5 * dt;
      if (k > 1) k = 1;
      camD += (t - camD) * k;
    }
    eyeX = tx - fX * camD; eyeY = ty - fY * camD; eyeZ = tz - fZ * camD;
    // (with a wall right behind him the eye is his own, and he is not in the picture)
    if (c == 0 && gMode == 1 && t < 1.5) {
      eyeX = plX + fX * 0.15; eyeY = ty; eyeZ = plZ + fZ * 0.15;
      IMS[I_PLAYER] = 0;
    }
    // (and through the rifle's glass)
    if (c == 0 && scOn == 1) {
      eyeX = plX + fX * 0.2; eyeY = plY + 1.62; eyeZ = plZ + fZ * 0.2;
      IMS[I_PLAYER] = 0;
    }
  }
  if (shake > 0) {
    eyeY += shake * sind(gT * 2100) * 0.22;
    eyeX += rX * shake * sind(gT * 1570) * 0.22; eyeZ += rZ * shake * sind(gT * 1570) * 0.22;
    shake -= dt * 1.6;
  }
  if (eyeY < 0.3) eyeY = 0.3;
  if (scOn == 1) scAim();
}

// How large the next picture is to be: lv * 16 by lv * 9. ema: what a pixel has cost of late (ms), mvT: what this picture
// has taken (s), lvH: pictures since it was changed, counted down. In a picture of another size what was found for
// the last one fits badly and more has to be done anew: so it changes only when it is worth it, and not soon again.
let lv = 10, ema = 0.003, mvT = 0, lvH = 0;
// The card's pictures (sizeCard). Their time does not go with the pixels: a card with little to do slows down, and a good
// deal of it is waiting for the screen. So: larger as long as there is time left, smaller when there is not, and back
// again when smaller was not faster (lvP, tP: what it was before). gpMs: ms a picture, smoothed; one slow picture
// between others counts half as much again as they do at most (emL: the last one's time).
let gpMs = 8, emL = 0, lvP = 0, tP = 0;
function sizeCard(ak) {
  let b = FRAME * 860 * ak, t = mvT * 1000, k = lv;
  if (t > gpMs * 1.5 && emL <= gpMs * 1.5) { emL = t; t = gpMs * 1.5; } else emL = t;
  gpMs = gpMs * 0.8 + t * 0.2;
  lvH--;
  if (lvH < 0 || gpMs > b * 1.7) {
    lvH = 10;
    if (gpMs < b * 0.9) { k = lv * Math.min(1.3, 0.5 + b / gpMs * 0.5) + 0.6; lvP = 0; }
    else if (gpMs > b * 1.04) {
      if (lvP > lv && gpMs > tP * 0.96) { k = lvP; lvP = 0; lvH = 120; }
      else { lvP = lv; tP = gpMs; k = lv * Math.max(0.6, Math.sqrt(b / gpMs)); }
    }
    k = Math.floor(Math.min(k, 120));
    gpMs = gpMs * k * k / (lv * lv);
    lv = k;
  }
}
function sizeNext(ak) {
  let ideal = 0;
  if (gpS == 2) sizeCard(ak);
  else if (mvT > 0) {
    ema = ema * 0.7 + mvT * 1000 / (lv * lv * 144) * 0.3;
    // (one that is done in a frame, or in as many as were asked for)
    ideal = Math.sqrt(FRAME * 860 * ak / (ema * 144));
    lvH--;
    if (ideal < lv * 0.8 || (lvH < 14 && ideal < lv * 0.965) || ideal > lv * 1.25 || (lvH < 0 && ideal > lv * 1.03 + 0.6)) { lv = Math.floor(ideal - 0.2); lvH = 24; }
  }
  if (lv < 6) lv = 6;
  if (lv > 120) lv = 120;
}

function qualSay() {
  let s = QNM[qual + 1];
  let t = 'K 낮춤 · L 높임 (높일수록 그림이 크고 세밀해지고, 덜 자주 바뀝니다)';
  if (gpS == 2) { s = QGM[qual + 1]; t = 'K 낮춤 · L 높임 (광선이 많을수록 가장자리와 먼 곳이 매끈합니다)'; }
  say2(str('화질: ', s), t, 3);
}
function titleText() {
  tipOff();
  tipAdd('유 리   도 시   v0.6');
  tipAdd('광선으로 그린 도시와 산과 바다에서 걷고, 몰고, 날고, 부딪치고, 일을 맡는 게임'); tipAdd(' ');
  tipAdd('W A S D 걷기·운전   ·   F 타기·내리기·쓰기   ·   Space 뛰기·사이드 브레이크');
  tipAdd('마우스나 방향키 둘러보기   ·   B 탈것 부르기   ·   M 지도(목표 찍기)   ·   O 신 모드   ·   P 사진 모드   ·   H 도움말');
  tipAdd('K L 화질   ·   U 그래픽 카드로 그리기 (그림이 훨씬 크고 세밀해집니다)'); tipAdd(' ');
  if (exact == 1) tipAdd('※ 지금은 "엔트리 연산"이라 매우 느립니다. 가속기 막대에서 "JS 연산"을 골라 주세요.');
  tipAdd('Enter 키를 누르거나 화면을 누르면 시작합니다');
  tipShow();
}

// what the bottom lines say while the game waits
function photoHud() {
  let s = str('사진 모드  ', stW, '×', stH, '  ·  ');
  if (mvRound != 0 || stW == 0) s = '사진 모드  ·  움직이는 중';
  else if (stPhase < 3) s = str(s, '그리는 중 ', stPhase + 1, '/3');
  else if (stPhase == 3) s = str(s, '다듬는 중: 화소마다 광선 ', stN, '개');
  else s = str(s, '다 됨: 화소마다 광선 ', stN, '개');
  s = str(s, '  ·  반사 ', photoD, '번');
  { tB1 = s; tB2 = 'WASD·Q E 이동 · 마우스·방향키 둘러보기 · 1 2 3 4 크기 · Z X 반사 횟수 · P 돌아가기'; }
}

on('start', 'main', function () {
  let last = 0, now = 0, dt = 0, gdt = 0, e = 0, i = 0, rs = 12345, c = 0, k = 0;
  let t0 = 0, shownAt = 0, rateA = 30;
  let thr = 0, ste = 0, hb = 0, mx = 0, mz = 0, my = 0, run = 0, moved = 0, idle = 0, stillOk = 0, sp = 0, cin = 0, jmp = 0, fire = 0, aim = 0;
  let mDown = 0, mX = 0, mY = 0, sYaw = 0, sPitch = 0, sTan = 0.72, hudAt = 0;
  if ($ACCEL != 1) {
    tipAdd('이 작품은 크롬 확장 프로그램 "엔트리 가속기"에서만 움직입니다.');
    tipAdd('화소마다 광선을 쏘아 그리는 게임이라, 엔트리만으로는 너무 느립니다.');
    tipShow();
  } else {
    if (pA + pB == 0.3) exact = 1;
    timerStart();
    // (the town, the meshes and the tone table are kept as texts in the file: build.mjs packLists, bake.mjs)
    unpackLists();
    i = 0;
    while (i < 65536) {
      rs = mod(rs * 16807, 2147483647);
      RBT.push(rs / 2147483647);
      i++;
    }
    i = 0;
    while (i < 1024) { CSN.push(cosd(i * 0.3515625)); SNN.push(sind(i * 0.3515625)); i++; }
    i = 0;
    while (i < MPN * MPN) { MPC.push(0); i++; }
    i = 0;
    while (i < MQMAX) { MPQ.push(0); i++; }
    squareUp();
    landInit();
    gridBuild();
    dynInit();
    thingsInit();
    worldInit();
    setLight(todH);
    titleText();
    k = 1;
    while (k <= 7) { main$me = k; cloneSelf(); k++; }
    last = timer();
    for (;;) {
      now = timer();
      rayReset();
      dt = now - last; last = now;
      if (dt > 0.1) dt = 0.1;
      // ---- the eye: the mouse (held by the page, or dragged) and the arrows ----
      cin = 0;
      if ($DELTA_X != 0 || $DELTA_Y != 0) {
        // (through the rifle's glass the hand moves the picture as far as ever: fewer degrees)
        k = 1;
        if (scOn == 1) k = tanH / 0.72;
        yaw += $DELTA_X * 0.4 * k; pitch += $DELTA_Y * 0.3 * k; cin = 1;
      }
      if (mouseDown() && gMode != 2) {
        if (mDown == 1) {
          if (mouseX() != mX || mouseY() != mY) { yaw += (mouseX() - mX) * 0.3; pitch += (mouseY() - mY) * 0.3; cin = 1; }
        } else if (gMode == 0) { gMode = 1; e = 2; }
        // (a press on the stage gives the page the mouse)
        if (gMode == 1 && $M_LOCK == 0) $M_LOCK = 1;
        mDown = 1; mX = mouseX(); mY = mouseY();
      } else mDown = 0;
      if (gMode == 1 || gMode == 3) {
        if (key(37)) { yaw -= 80 * dt; cin = 1; }
        if (key(39)) { yaw += 80 * dt; cin = 1; }
        if (key(38)) { pitch += 50 * dt; cin = 1; }
        if (key(40)) { pitch -= 50 * dt; cin = 1; }
      }
      if (cin == 1) camIdle = 0;
      if (yaw > 720) yaw -= 720;
      if (yaw < -720) yaw += 720;
      // ---- the keys that switch something ----
      if (e != 2) { M_EDGE(e, 13, 11); if (e == 1) { if (gMode == 0) { gMode = 1; e = 2; } else if (gMode == 1 && clT > 0) { clT = 0; callVeh(); } } }
      if (clT > 0) clT -= dt;
      if (e == 2) {
        // the game begins
        tipOff(); helpOn = 0;
        if ($M_LOCK == 0) $M_LOCK = 1;
        yaw = -70; pitch = -11; camIdle = 0; camD = 4;
        say2('유리 도시에 오신 것을 환영합니다', '빛기둥에 들어가면 일을 맡습니다  ·  H: 조작법', 6);
        hudT = 0;
      }
      M_EDGE(e, 72, 5);
      if (e == 1 && gMode != 0) {
        helpOn = 1 - helpOn;
        if (helpOn == 1) helpText(); else tipOff();
      }
      M_EDGE(e, 77, 3);
      if (e == 1) {
        if (gMode == 1) {
          mapOpen();
        } else if (gMode == 2) mapClose();
      }
      M_EDGE(e, 80, 4);
      if (e == 1) {
        if (gMode == 1) {
          gMode = 3; mvRound = 0; idle = 0; stillOk = 0; stW = 0;
          sYaw = yaw; sPitch = pitch; sTan = tanH;
          camX = eyeX; camY = eyeY; camZ = eyeZ;
          tA1 = ''; tA2 = ''; tD = ''; tC1 = ''; tC2 = '';
        } else if (gMode == 3) {
          gMode = 1; mvRound = 0; yaw = sYaw; pitch = sPitch; tanH = sTan; hudT = 0; camIdle = 0;
        }
      }
      M_EDGE(e, 90, 8);
      if (e == 1) {
        if (gMode == 3) { if (photoD > 0) photoD--; idle = 0; }
        else if (userD > 0 && gMode == 1) { userD--; say(str('반사 ', userD, '번'), 1.2); }
      }
      M_EDGE(e, 88, 9);
      if (e == 1) {
        if (gMode == 3) { if (photoD < 32) photoD++; idle = 0; }
        else if (userD < 3 && gMode == 1) { userD++; say(str('반사 ', userD, '번'), 1.2); }
      }
      M_EDGE(e, 49, 12); if (e == 1) { if (gMode == 3) { resI = 1; idle = 0; } else if (gMode == 1) wpnKey(1); }
      M_EDGE(e, 50, 13); if (e == 1) { if (gMode == 3) { resI = 2; idle = 0; } else if (gMode == 1) wpnKey(2); }
      M_EDGE(e, 51, 14); if (e == 1) { if (gMode == 3) { resI = 3; idle = 0; } else if (gMode == 1) wpnKey(3); }
      M_EDGE(e, 52, 15); if (e == 1) { if (gMode == 3) { resI = 4; idle = 0; } else if (gMode == 1) wpnKey(4); }
      M_EDGE(e, 53, 20); if (e == 1 && gMode == 1) wpnKey(5);
      M_EDGE(e, 67, 21);
      if (e == 1 && gMode == 1 && wpn == 4) { scZ = 3 - scZ; say(str('조준경 ', ZMK[scZ], '배'), 1); }
      M_EDGE(e, 32, 17); if (e == 1) { jmpL = 1; if (lfOn == 1) { lfOn = 0; hudT = 0; } }
      // (the lift's menu: W S a floor, A D five)
      M_EDGE(e, 87, 22); if (e == 1 && lfOn == 1) liftMove(1);
      M_EDGE(e, 83, 23); if (e == 1 && lfOn == 1) liftMove(-1);
      M_EDGE(e, 68, 24); if (e == 1 && lfOn == 1) liftMove(5);
      M_EDGE(e, 65, 25); if (e == 1 && lfOn == 1) liftMove(-5);
      M_EDGE(e, 70, 1); if (e == 1 && gMode == 1) useCar();
      M_EDGE(e, 86, 2);
      if (e == 1 && gMode == 1) {
        viewM++;
        if (viewM > 2) viewM = 0;
        if (viewM == 0) say('시점: 뒤에서', 1.2);
        if (viewM == 1) say('시점: 멀리서', 1.2);
        if (viewM == 2) say('시점: 지붕 위 (차를 탔을 때)', 1.2);
      }
      M_EDGE(e, 84, 6);
      if (e == 1 && gMode == 1) {
        todH += 3;
        if (todH >= 24) todH -= 24;
        say(str('시간을 넘겼습니다: ', Math.floor(todH), '시'), 1.5);
      }
      if (e == 1 && gMode == 2 && god == 1) mapJump();
      M_EDGE(e, 71, 16);
      if (e == 1 && gMode == 1 && wxFix == 0) {
        if (wxS == 0 || wxS == 3) { wxS = 1; wxT = 7; say('날씨: 구름이 몰려옵니다', 1.8); }
        else { wxS = 3; wxT = 40; say('날씨: 비가 그칩니다', 1.8); }
      }
      M_EDGE(e, 82, 7);
      if (e == 1 && gMode == 1 && plRag == 0) {
        if (plCar == 0) grab();
        else if (tgSp < 6 && (VTY[plCar] != T_HELI || IUY[plCar] < 0.6)) carReset();
      }
      // B: a vehicle brought here
      M_EDGE(e, 66, 26); if (e == 1 && gMode == 1) callNext();
      // the god's keys: O, I, J, N
      M_EDGE(e, 79, 27); if (e == 1 && gMode == 1) godKey();
      M_EDGE(e, 73, 28); if (e == 1 && gMode == 1 && god == 1) godWave();
      M_EDGE(e, 74, 29); if (e == 1 && gMode == 1 && god == 1) { gSlow = 1 - gSlow; if (gSlow == 1) say('느린 시간', 1); else say('제 시간', 1); }
      M_EDGE(e, 78, 30); if (e == 1 && gMode == 1 && god == 1 && plRag == 0) godJump();
      M_EDGE(e, 8, 10);
      if (e == 1 && gMode == 1) msFail('그만두었습니다');
      // K L: coarser and finer pictures
      M_EDGE(e, 75, 18);
      if (e == 1 && gMode == 1 && qual > 0) { qual--; qualSay(); }
      M_EDGE(e, 76, 19);
      if (e == 1 && gMode == 1 && qual < 3) { qual++; qualSay(); }
      // U: the pictures from the graphics card, or from the processor
      M_EDGE(e, 85, 31);
      if (e == 1 && gMode != 2) {
        gpuSet(1 - gpOn);
        if (gpOn == 1) say2('그래픽 카드로 그리기: 켬', '준비가 끝나면 바뀝니다 (크롬을 켠 뒤 처음에는 1분쯤 걸리고, 그동안은 지금처럼 그립니다)', 5);
        else say2('그래픽 카드로 그리기: 끔', 'U 켜기', 3);
      }
      e = 0;
      if (redo == 1) { redo = 0; stillOk = 0; }
      if (gMode < 2) {
        // ---- the game (and the title): a picture for this frame ----
        gdt += dt;
        if (mvRound == 0) {
          t0 = timer();
          thr = 0; ste = 0; hb = 0; mx = 0; mz = 0; run = 0; jmp = 0; fire = 0; aim = 0;
          if (gMode == 1) {
            // the trigger: the left button while the page holds the mouse, or E; aiming: the right button, or Q
            if (key(69)) fire = 1;
            if ($M_LOCK == 1 && mod($M_BUTTONS, 2) == 1) fire = 1;
            if (key(81)) aim = 1;
            if (mod(Math.floor($M_BUTTONS / 2), 2) == 1) aim = 1;
            if (key(87)) { thr += 1; mz += 1; }
            if (key(83)) { thr -= 1; mz -= 1; }
            if (key(68)) { ste += 1; mx += 1; }
            if (key(65)) { ste -= 1; mx -= 1; }
            if (key(32)) hb = 1;
            if (key(16)) run = 1;
            // (Space: a jump while it is held; pressed anew in the air, the parachute)
            jmp = hb;
            if (jmpL == 1) jmp = 2;
          }
          jmpL = 0;
          // (he stands still while he chooses a floor)
          if (lfOn == 1) { mx = 0; mz = 0; jmp = 0; fire = 0; aim = 0; }
          inRun = run;
          // (a picture that took several frames: as many steps of the world, none longer than a frame)
          if (gdt > 0.4) gdt = 0.4;
          k = Math.ceil(gdt / 0.035);
          if (k < 1) k = 1;
          i = 0;
          while (i < k) {
            gameStep(gdt / k * (1 - 0.75 * gSlow), thr, ste, hb, mx, mz, run, jmp, fire, aim);
            if (jmp == 2) jmp = hb;
            i++;
          }
          camSet(gdt);
          gdt = 0;
          instBucket();
          maxD = userD; tMin = gTMin; lampSh = 0; skyQ = 1; cheapR = 1; rFar = gFar; thinSh = 0; nearC = 40;
          if (qual >= 2 && gMode == 1) { tMin = 0.02; skyQ = 0; cheapR = 0; rFar = 100000; thinSh = 1; nearC = 26; }
          if (qual >= 3 && gMode == 1) lampSh = 1;
          // (through the rifle's glass what is far is near)
          if (scOn == 1) rFar = rFar * 0.72 / tanH;
          if (lvFix > 0) lv = lvFix;
          stepMs = (timer() - t0) * 1000;
          mvT = stepMs / 1000;
          t0 = timer();
          if (gpuReady() == 1) {
            // (the card has time for all the detail)
            tMin = 0.02; skyQ = 0; cheapR = 0; rFar = 100000; thinSh = 1; nearC = 26; lampSh = 1; gpN = 1;
            if (gMode == 1) { gpN = QGN[qual + 1]; if (qual == 3) maxD = userD + 1; }
            gpuPic(gMode);
          } else moveStart(lv * 16, lv * 9, gMode);
        } else t0 = timer();
        if (mvRound != 0) moveWork(now + FRAME);
        mvT += timer() - t0;
        if (mvRound == 0) {
          k = 1;
          if (gMode == 1) { k = QFR[qual + 1]; if (gpS == 2) k = QGF[qual + 1]; }
          sizeNext(k);
          if (now > shownAt) rateA = rateA * 0.8 + 0.2 / (now - shownAt);
          shownAt = now;
          lvNow = lv; rateNow = rateA;
        }
      } else if (gMode == 2) {
        // ---- the map (map.js) ----
        mapStep(dt);
      } else if (gMode == 3) {
        // ---- the photo mode: the eye flies; a moving picture while it does, the refined one when it rests ----
        sp = 28;
        if (key(16)) sp = 170;
        mx = 0; mz = 0; my = 0;
        if (key(87)) mz += 1;
        if (key(83)) mz -= 1;
        if (key(68)) mx += 1;
        if (key(65)) mx -= 1;
        if (key(69)) my += 1;
        if (key(81)) my -= 1;
        moved = cin;
        if (mx != 0 || mz != 0 || my != 0) {
          camX += (fX * mz + rX * mx) * sp * dt;
          camY += (fY * mz + my) * sp * dt;
          camZ += (fZ * mz + rZ * mx) * sp * dt;
          moved = 1;
        }
        if (pitch > 88) pitch = 88;
        if (pitch < -88) pitch = -88;
        if (camY < 0.4) camY = 0.4;
        if (camY > 900) camY = 900;
        if (moved == 1) idle = 0; else idle += dt;
        if (idle < 0.15) {
          if (mvRound == 0) {
            tanH = 0.72;
            camBasis();
            eyeX = camX; eyeY = camY; eyeZ = camZ;
            maxD = photoD;
            if (maxD > 3) maxD = 3;
            tMin = 0.05; lampSh = 0; skyQ = 1; cheapR = 1; rFar = 100000; hlOn = 0; thinSh = 0;
            mvT = 0; t0 = timer();
            if (gpuReady() == 1) { skyQ = 0; cheapR = 0; thinSh = 1; lampSh = 1; tMin = 0.02; gpuPic(0); }
            else moveStart(lv * 16, lv * 9, 0);
          } else t0 = timer();
          if (mvRound != 0) moveWork(now + FRAME);
          mvT += timer() - t0;
          if (mvRound == 0) sizeNext(1);
          stillOk = 0;
        } else {
          if (stillOk == 0) {
            mvRound = 0;
            tanH = 0.72;
            camBasis();
            eyeX = camX; eyeY = camY; eyeZ = camZ;
            maxD = photoD; tMin = 0.012; lampSh = 1; skyQ = 0; cheapR = 0; rFar = 100000; hlOn = 0; thinSh = 1;
            stillStart(RW[resI], RH[resI]);
            stillOk = 1;
          }
          // (a showing now and then while it is being made: the larger the picture, the less often)
          if (stPhase >= 1 && stPhase <= 3 && prY < 0 && stShow == 0) { if (now - stShown > 0.12 + stW * stH / 2600000) stShow = 1; }
          stillWork(now + FRAME);
        }
        if (now - hudAt > 0.3) { photoHud(); hudAt = now; }
      }
    }
  }
});

on('key:70', 'main', function () { keyHit(1); });
on('key:86', 'main', function () { keyHit(2); });
on('key:77', 'main', function () { keyHit(3); });
on('key:80', 'main', function () { keyHit(4); });
on('key:72', 'main', function () { keyHit(5); });
on('key:84', 'main', function () { keyHit(6); });
on('key:82', 'main', function () { keyHit(7); });
on('key:66', 'main', function () { keyHit(26); });
on('key:32', 'main', function () { keyHit(17); });
on('key:79', 'main', function () { keyHit(27); });
on('key:73', 'main', function () { keyHit(28); });
on('key:74', 'main', function () { keyHit(29); });
on('key:78', 'main', function () { keyHit(30); });
on('key:71', 'main', function () { keyHit(16); });
on('key:90', 'main', function () { keyHit(8); });
on('key:88', 'main', function () { keyHit(9); });
on('key:8', 'main', function () { keyHit(10); });
on('key:13', 'main', function () { keyHit(11); });
on('key:49', 'main', function () { keyHit(12); });
on('key:50', 'main', function () { keyHit(13); });
on('key:51', 'main', function () { keyHit(14); });
on('key:52', 'main', function () { keyHit(15); });
on('key:53', 'main', function () { keyHit(20); });
on('key:87', 'main', function () { keyHit(22); });
on('key:83', 'main', function () { keyHit(23); });
on('key:68', 'main', function () { keyHit(24); });
on('key:65', 'main', function () { keyHit(25); });
on('key:67', 'main', function () { keyHit(21); });
on('key:75', 'main', function () { keyHit(18); });
on('key:76', 'main', function () { keyHit(19); });
on('key:85', 'main', function () { keyHit(31); });
