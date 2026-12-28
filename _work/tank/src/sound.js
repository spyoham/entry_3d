// ============================================================
// Sounds (sounds.mjs). Entry's volume and speed act on all of them at once, so each is made as loud as it is to be: the player's engine is a row of half seconds, one of six speeds each;
// what happens far off is quieter, duller and later (sound needs a second for 340 m).
// ============================================================
let sdT = 0, sdK = 0, sdG = 0, sdW = 0, sdR = 0;
// what is still on its way: when (s), what
let SDQ = [], SDN = [];
function later(at, aname) { SDQ.push(btT + at); SDN.push(aname); }
function M_FAR(o, x, z) { o = Math.sqrt((x - cX) * (x - cX) + (z - cZ) * (z - cZ)); }
function sndShot(ac, as) { let d = 0, c = ac * 1; M_FAR(d, TPX[c], TPZ[c]); if (c == PL) { if (as < 0.6) { sound('gun0'); } else if (as > 1.15) { sound('gun3'); } else if (as > 0.93) { sound('gun2'); } else { sound('gun1'); } } else if (d < 220) later(d / 340, 'gunN'); else if (d < 1700) later(d / 340, 'gunF'); }
// 1 earth, 2 it flies off, 3 it stops, 4 it goes through; ac: whose tank (0 none)
function sndHit(ax, ay, az, ak) {
  let d = 0, k = ak * 1; M_FAR(d, ax, az);
  if (k == 1) { if (d < 110) later(d / 340, 'ere'); else if (d < 700) later(d / 340, 'erF'); }
  else if (d < 90) { if (k == 2) later(d / 340, 'rico'); if (k == 3) later(d / 340, 'stop'); if (k == 4) later(d / 340, 'pen'); } else if (d < 1200) later(d / 340, 'hitF');
}
function sndBoom(ac) { let d = 0; M_FAR(d, TPX[ac], TPZ[ac]); if (d < 260) later(d / 340, 'boom'); else later(d / 340, 'booF'); }
// (a brick of explosive goes off; smoke pots)
function sndBrick(ax, az) { let d = 0; M_FAR(d, ax, az); if (d < 200) later(d / 340, 'era'); else if (d < 1500) later(d / 340, 'hitF'); }
function sndPots(ac) { let d = 0; M_FAR(d, TPX[ac], TPZ[ac]); if (d < 150) later(d / 340, 'pots'); }
function sndTree(ac, ah) { if (ac == PL && ah > 2.2 && sdK <= 0) { sound('wood'); sdK = 0.5; } }
// (a wall or a pole goes to pieces; a shell goes by close; bullets on steel)
function sndBreak(ax, az, ah) { let d = 0; M_FAR(d, ax, az); if (d < 120) { if (ah > 0.4) d = 0; else if (ah > 0.15) later(d / 340, 'wall'); else if (d < 50 && ah > 0.08) later(d / 340, 'wood'); } }
function sndCrack() { sound('crack'); }
function sndTick(ax, az) { let d = 0; M_FAR(d, ax, az); if (sdK <= 0) { sdK = 0.3; later(d / 340, 'tick'); } }
function sndLink(ac) { if (ac == PL) sound('link'); }
function sndBell(ak) { if (ak == 1) { sound('bell1'); } else sound('bell2'); }
function sndStep(adt) {
  let i = 1, k = 0, v = Math.abs(UVL[PL]), r = 0, n = 0;
  while (i <= SDQ.length) { if (SDQ[i] <= btT) { sound(SDN[i]); SDQ.removeAt(i); SDN.removeAt(i); } else i++; }
  // the engine: as fast as it has to pull; it follows slowly
  sdT -= adt; sdK -= adt; if (hitV > 1 && sdK <= 0) { M_FAR(r, TPX[hitC], TPZ[hitC]); if (r < 70) { sdK = 0.8; later(r / 340, 'ram'); } } hitV = 0; r = Math.abs(UTH[PL]) * 0.35 + v / TKS[TNK[PL] * SPN - SPN + 3] * 0.65 + Math.abs(UTN[PL]) * 0.02; if (r > 1) r = 1; sdG += (r - sdG) * (1 - 1 / (1 + adt * 3));
  if (sdT <= 0) { sdT += 0.5; if (sdT < 0.3) sdT = 0.5; if (UAL[PL] > 0 && UEN[PL] > 0) { n = Math.floor(sdG * 5.99) + 1; k = ENG[TNK[PL]]; sound(str('eng', k, n)); if (v + Math.abs(UTN[PL]) * 0.06 > 0.6) { n = 1; if (v > 3.5) n = 2; if (v > 7.5) n = 3; sound(str('trk', n)); } } }
  if (rnK > 0) { sdR -= adt; if (sdR <= 0) { sdR = 3.5; sound('rain'); } }
  // the loader; or the machine that loads
  r = 1.25; if (TKS[TNK[PL] * SPN - SPN + 39] == 0) r = 2.15; if (URL[PL] > 0 && URL[PL] < r && sdW == 0) { sdW = 1; if (r > 2) { sound('auto'); } else sound('load'); } if (URL[PL] <= 0 || URL[PL] > r + 0.15) sdW = 0;
}
