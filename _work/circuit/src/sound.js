// ============================================================
// Sounds: the engine is a row of short pieces (sounds.mjs) played one into the other, as fast as it turns.
// ============================================================
let sdOn = 1, sdT = 0, sdR = 1, sdV = 1, sqT = 0, ruT = 0, hiT = 0;
function sndStep(adt) {
  let r = eN / sRF[vK], t = 34 + 42 * inT, n = 0, k = vK, b = inT, c = 1, i = 0;
  sdT -= adt * sdR; sqT -= adt; ruT -= adt; hiT -= adt;
  // (made at half the engine's limit, so that half to twice as fast is all it can turn)
  // (from the air it is the nearest car, the quieter the farther off, higher as it comes and lower as it goes)
  if (camMode == 2) t += 10; if (flOn == 1) { c = flS; i = c * PSN - PSN; k = CKN[c]; b = PS[i + 24]; r = PS[i + 19] / sRF[vK] * 340 / (340 + lim1(flN, 120)); t = (34 + 42 * b) * 1.4 / (1.2 + flE / 25); if (t > 80) t = 80; }
  if (r < 0.5) r = 0.5; if (r > 2) r = 2;
  sdR = r; soundSpeed(r);
  // (volume is all sounds' at once)
  sdV += (t - sdV) * adt * 9; volume(sdV);
  if (sdT <= 0) { if (b > 0.15) { sound(str('eng', k, 'a')); } else { sound(str('eng', k, 'b')); } sdT += 0.5; if (sdT < 0.3) sdT = 0.5; }
  // tyres: as far as they slide
  if (sqT <= 0) {
    t = 0; i = 0; while (i < 4) { b = PW[(c * 4 - 4 + i) * PWN + 7]; if (b > t) t = b; i++; } n = 2; if (r < 0.8) n = 1; if (r > 1.3) n = 3;
    if (flOn == 0 && wK[3] > 1 && vU > 4) { sound(str('dirt', n)); sqT = 0.25; }
    else if (t > 1.25 && aiV[c] > 5) { sound(str('skid', n)); sqT = 0.2; }
  }
  // (what happens far away is not heard: the loudness is all sounds' at once)
  if (rubV > 3 && ruT <= 0) { if (Math.abs(rubX - cX) + Math.abs(rubZ - cZ) < 30) { n = 2; if (r < 0.8) n = 1; if (r > 1.3) n = 3; sound(str('rub', n)); ruT = 0.24; } }
  if (hitV > 1 && hiT <= 0) { hiT = 0.22; if (Math.abs(hitX - cX) + Math.abs(hitZ - cZ) < 45) { if (hitV > 8) sound('crash'); else { n = 1; if (hitV > 3.5) n = 2; sound(str('hit', n)); } } }
}
