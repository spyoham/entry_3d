// ============================================================
// Sounds: recordings, made ready by snd/make.py. Entry's volume and speed act on all of them at once and nothing can be louder on one side, so how loud something is, where it comes from and how far off it is are parts of a file:
// a cue (CUN .. CUV, numbers Q_...) is a file with places (left, in the middle, right; slow, fast ..) and in each of them a few versions of the same, one of which is picked.
// What happens far off comes later: sound needs a second for 340 m.
// ============================================================
// what is still on its way: when (s), which cue, where from (1000000: no place), which version (-1: any)
let SDQ = [], SDN = [], SDX = [], SDZ = [], SDV = [];
let sdK = 0, sdR = 0, sdW = 0, sdA = 0, sdF = 0, sdO = 0, sdM = 0, sdT = 0, sdU = 0, sdC = 20, sdH = 0;
function cue(aq, ap, av) { let q = aq * 1, v = av * 1, a = 0; if (v < 0) v = rand(0, CUV[q] - 1); a = CUF[q] + (ap * CUV[q] + v) * CUS[q]; soundRange(CUN[q], a, a + CUL[q]); }
function sFar(ax, az) { let x = ax - cX, z = az - cZ, d = Math.sqrt(x * x + z * z); return d; }
// 0 from the left, 1 from ahead or behind, 2 from the right
function sSide(ax, az) { let x = ax - cX, z = az - cZ, s = (x * rX + z * rZ) / (Math.sqrt(x * x + z * z) + 0.01), r = 1; if (s < -0.4) r = 0; if (s > 0.4) r = 2; return r; }
// cue aq from ax az, ad metres off (it has places: left, middle, right); there is only so much room in an ear
function later(ad, aq, ax, az, av) { if (SDQ.length < 14) { SDQ.push(btT + ad / 340); SDN.push(aq * 1); SDX.push(ax * 1); SDZ.push(az * 1); SDV.push(av * 1); } }
function sNear(ad, aq) { later(ad, aq, 1000000, 0, -1); }
// tank ac fires, a shell as calibres of 88 mm
function sndShot(ac, as) {
  let c = ac * 1, d = sFar(TPX[c], TPZ[c]), n = 1; if (as < 0.68) n = 0; if (as > 1.08) n = 2; if (as > 1.25) n = 3;
  if (c == PL) { if (viM == 1) { cue(Q_INN0 + n, 0, -1); } else cue(Q_OWN0 + n, 0, -1); }
  else { if (viM == 1) d = d * 3.2; /* (behind steel what is near sounds like something far) */ if (d < 240) { if (n > 1) n = 1; later(d, Q_NEAR, TPX[c], TPZ[c], n); } else { n = Q_FAR; if (d < 800) n = Q_MID; if (viM == 1) d = d / 3.2; if (d < 2600) later(d, n, TPX[c], TPZ[c], -1); } }
}
// 1 earth, 5 earth, and it bursts; 2 it flies off, 3 it stops, 4 it goes through
function sndHit(ax, ay, az, ak) {
  let d = sFar(ax, az), k = ak * 1;
  if (k == 1 || k == 5) { if (d < 160 && viM != 1 || d < 25) { if (k == 5) later(d, Q_EART, ax, az, -1); else later(d, Q_SOIL, ax, az, -1); } else if (d < 900) later(d, Q_EARF, ax, az, -1); }
  else if (d < 90) { if (k == 2) sNear(d, Q_RICO); if (k == 3) sNear(d, Q_STOP); if (k == 4) sNear(d, Q_PEN); } else if (d < 1300) later(d, Q_HITF, ax, az, -1);
}
function sndBoom(ac) { let d = sFar(TPX[ac], TPZ[ac]); if (d < 260 && viM != 1 || d < 60) sNear(d, Q_BOOM); else later(d, Q_BOOF, TPX[ac], TPZ[ac], -1); }
// (a brick of explosive goes off; smoke pots)
function sndBrick(ax, az) { let d = sFar(ax, az); if (d < 200) sNear(d, Q_BRIC); else if (d < 1500) later(d, Q_HITF, ax, az, -1); }
function sndPots(ac) { let d = sFar(TPX[ac], TPZ[ac]); if (d < 150) sNear(d, Q_POTS); }
function sndTree(ac, ah) { if (ac == PL && ah > 2.2 && sdK <= 0) { cue(Q_WOOD, 0, -1); sdK = 0.5; } }
// (a wall or a pole goes to pieces; a shell goes by close; bullets on steel)
function sndBreak(ax, az, ah) { let d = sFar(ax, az); if (d < 120) { if (ah > 0.4) d = 0; else if (ah > 0.15) sNear(d, Q_WALL); else if (d < 50 && ah > 0.08) sNear(d, Q_WOOD); } }
function sndCrack() { cue(Q_WHIZ, 0, -1); }
function sndTick(ax, az) { let d = sFar(ax, az); if (sdK <= 0) { sdK = 0.24; sNear(d, Q_TICK); } }
function sndLink(ac) { if (ac == PL) cue(Q_LINK, 0, -1); }
function sndBell(ak) { cue(Q_BELL, ak - 1, 0); }
// (the machine gun beside the gun: as long as this until its next piece)
function sndRattle() { let n = 0; if (TKS[TNK[PL] * SPN - SPN + 37] > 1958) n = 1; if (viM == 1) n += 2; cue(Q_MGUN, n, -1); return MGL; }
function sndStart() { let n = 0; if (EGA[ENG[TNK[PL]]] < 720) n = 1; if (ENG[TNK[PL]] == 15 || ENG[TNK[PL]] == 19) n = 2; cue(Q_STAR, n, 0); enP = 9; enL = 1; rvN = 0; }

// ---- the engine. Its revs (rvN: 0 idling .. 1 full speed) follow from the speed and the gear; a piece of the recording at the nearest of seven speeds is played, the speed of all sounds does the rest, and the next piece begins where this one fades.
// enS its step, enI 0 pulling 1 running along 2 from inside, enP how far it has come (s of the recording), enL where the next one begins, enV which version, enR how fast it is played
let rvN = 0, geN = 1, geT = 0, enS = 0, enI = 1, enP = 9, enL = 1, enV = 0, enR = 1;
function engStep(adt) {
  let c = PL * 1, k = TNK[c] * SPN - SPN, e = ENG[TNK[c]], v = Math.abs(UVL[c]), t = TKS[k + 3] * 1, th = Math.abs(UTH[c]), tn = Math.abs(UTN[c]), n = 5, r = 0, lo = 0, w = 0, i = 1, s = 0, j = 0, m = 0, a = 0, b = 0, cy = 0;
  // (five gears; four since 1958; one back)
  if (TKS[k + 37] > 1958) n = 4; if (UVL[c] < -0.2) { t = TKS[k + 4] * 1; n = 1; } if (geN > n) geN = n * 1;
  r = geN / n; r = t * r * Math.sqrt(r); lo = (geN - 1) / n; lo = t * lo * Math.sqrt(lo);
  if (geT > 0) geT -= adt; else { if (v > r * 0.93 && geN < n && th > 0) { geN += 1; geT = 0.42; if (n == 4) geT = 0.24; } else if (geN > 1 && v < lo * 0.74) { geN -= 1; geT = 0.25; } }
  w = v / r * 0.97; if (th > 0) { i = 0; if (w < 0.36) w = 0.36; } if (tn > 5) { i = 0; if (w < 0.3 + tn * 0.012) w = 0.3 + tn * 0.012; if (v < 0.8 && w < 0.6) w = 0.6; } if (geT > 0) { i = 1; w = v / r * 0.9 - 0.05; } if (w < 0) w = 0; if (w > 1) w = 1;
  a = 5; if (w < rvN) a = 4; if (e == 15 || e == 19) a = 1.6; rvN += (w - rvN) * (1 - 1 / (1 + adt * a));
  a = 1 + rvN * (EGB[e] / EGA[e] - 1); b = Math.log(a) / Math.log(EGQ[e]); s = enS * 1; if (Math.abs(b - s) > 0.62) { s = Math.floor(b + 0.5); if (s > 6) s = 6; }
  if (viM == 1) i = 2; j = 0; if (enP >= enL) j = 1; if (i == 0 && enI == 1 && enP > 0.22) j = 1; if (s != enS && enP > 0.3) j = 1; if (i == 2 && enI < 2 && enP > 0.08) j = 1; if (i < 2 && enI == 2 && enP > 0.08) j = 1;
  if (j == 1) {
    w = enP - enL; if (w < 0 || w > 0.1) w = 0; enS = s * 1; enI = i * 1; m = i * 7 + s + 1; j = rand(0, EGV[m] - 1); if (j == enV) j = mod(j + 1, EGV[m]); enV = j * 1;
    // (whole turns of the crankshaft)
    b = EGA[e]; while (s > 0) { b = b * EGQ[e]; s--; } cy = 120 / b; enL = Math.floor(EGL / cy + 0.5); if (enL < 1) enL = 1; enL = enL * cy;
    b = EGG[e] + (EGI[m] + j) * EGS[e]; soundRange(EGN[e], b + w, b + enL + EGH); enP = w * 1;
  }
  b = 1; s = enS * 1; while (s > 0) { b = b * EGQ[e]; s--; } enR = a / b; if (enR < 0.82) enR = 0.82; if (enR > 1.22) enR = 1.22;
}
// ---- the land: wind, birds; guns beyond the horizon (behind the menus too)
function sndAir(adt) {
  sdA -= adt * enR; if (sdA <= 0) { sdA = QAL * 1; if (state != 2 || viM != 1) cue(Q_AIRS, mod(mapN - 1, 3), -1); }
  sdC -= adt; if (sdC <= 0) { sdC = 14 + rand(0, 260) / 10; cue(Q_WARR, 0, -1); }
}
// ---- everything that goes on by itself
function sndStep(adt) {
  let i = 1, c = 0, k = TNK[PL] * SPN - SPN, v = Math.abs(UVL[PL]), r = 0, n = 0, d = 0, b = 0, h = 0; if (viM == 1) h = 1;
  while (i <= SDQ.length) { if (SDQ[i] <= btT) { n = 0; if (SDX[i] < 1000000) n = sSide(SDX[i], SDZ[i]); cue(SDN[i], n, SDV[i]); SDQ.removeAt(i); SDN.removeAt(i); SDX.removeAt(i); SDZ.removeAt(i); SDV.removeAt(i); } else i++; }
  sdK -= adt; if (hitV > 1 && sdK <= 0) { r = sFar(TPX[hitC], TPZ[hitC]); if (r < 70) { sdK = 0.8; sNear(r, Q_RAM); } } hitV = 0;
  // the engine
  enP += adt * enR; if (UAL[PL] > 0 && UEN[PL] > 0 && egO == 0 && egT < 0.3) engStep(adt); else { enR += (1 - enR) * 0.1; rvN = 0; geN = 1; enP = 9; } soundSpeed(enR);
  // the tracks: four speeds, from outside or inside; they squeal when it turns
  sdT -= adt * enR; if (sdT <= 0 && UAL[PL] > 0 && v + Math.abs(UTN[PL]) * 0.05 > 0.5) { sdT += TRP; if (sdT < 0) sdT = TRP * 1; n = 0; if (v > 3) n = 1; if (v > 6.5) n = 2; if (v > 11) n = 3; cue(Q_TRAK, n + h * 4, -1); }
  sdU -= adt; if (sdU <= 0 && UAL[PL] > 0 && Math.abs(UTN[PL]) > 9 && v > 0.8) { sdU = 0.7 + rand(0, 16) / 10; cue(Q_SQUE, h, -1); }
  // the turret's motor
  sdM -= adt * enR; if (sdM <= 0 && Math.abs(UTV[PL]) > 2.5 && UAL[PL] > 0) { sdM = TUP * 1; cue(Q_TURR, h, -1); }
  // the nearest of the others: one hears it come
  sdO -= adt * enR; if (sdO <= 0) { sdO = OTP * 1; c = 1; d = 130; if (egO == 1) d = 230; n = 0; while (c <= NT) { if (c != PL && UAL[c] > 0) { r = sFar(TPX[c], TPZ[c]); if (r < d) { d = r * 1; n = c * 1; } } c++; } if (n > 0) { i = sSide(TPX[n], TPZ[n]); if (d > 45) i += 3; if (h == 0 || d < 45) cue(Q_OTHE, i, -1); } }
  // what burns near: 0 this very tank, 1 not far off
  sdF -= adt * enR; if (sdF <= 0) { sdF = FIP * 1; n = -1; c = 1; while (c <= NT) { if (UBN[c] > 0 || UFI[c] > 0) { r = sFar(TPX[c], TPZ[c]); if (r < 60 && n < 0) n = 1; if (r < 22) n = 0; } c++; } if (n >= 0) cue(Q_FIRE, n, -1); }
  // rain
  if (rnK > 0) { sdR -= adt * enR; if (sdR <= 0) { sdR = RAP * 1; cue(Q_RAIN, h, -1); } }
  // the loader; or the machine that loads
  r = 1.25; if (TKS[k + 39] == 0) r = 2.15; if (URL[PL] > 0 && URL[PL] < r && sdW == 0) { sdW = 1; if (r > 2) cue(Q_AUTO, 0, -1); else cue(Q_LOAD, 0, -1); } if (URL[PL] <= 0 || URL[PL] > r + 0.15) sdW = 0;
}
