// ============================================================
// What is written over the picture (each line a clone of the work's one object, a text box), and drawn into it: the dial, the map.
// ============================================================
// the lines: text, x, y, size, -1 begins at x, 0 is in the middle of it, 1 ends there, colour; TV goes up with every change
let TX = [], TXX = [], TXY = [], TXS = [], TXA = [], TXC = [], TV = [];
const NTX = 26;
let main$me = 0, main$seen = -1, main$sz = 13;
function txInit() { let i = 0; while (i < NTX) { TX.push('~'); TXX.push(0); TXY.push(0); TXS.push(9); TXA.push(0); TXC.push('#ffffff'); TV.push(0); i++; } }
function tx(ai, atext, ax, ay, asize, aalign, acol) {
  let i = ai * 1;
  if (TX[i] != atext || TXS[i] != asize || TXC[i] != acol || TXX[i] != ax || TXY[i] != ay) { TX[i] = atext; TXX[i] = ax * 1; TXY[i] = ay * 1; TXS[i] = asize * 1; TXA[i] = aalign * 1; TXC[i] = acol; TV[i] += 1; }
}
function txOff(afrom, ato) { let i = afrom * 1; while (i <= ato) { if (TX[i] != '~') { TX[i] = '~'; TV[i] += 1; } i++; } }
on('clone', 'main', function () {
  let s = 0;
  for (;;) {
    if (TV[main$me] != main$seen) {
      main$seen = TV[main$me];
      if (TX[main$me] == '~') hide();
      else {
        write(TX[main$me]); textColorHex(TXC[main$me]); s = TXS[main$me]; setSize(selfSize() * s / main$sz); main$sz = s;
        goto(TXX[main$me] - TXA[main$me] * (selfSize() - s * 0.577), TXY[main$me]); show();
      }
    }
  }
});
// 83.4567 -> 1:23.456
function timeText(at) {
  let t = Math.floor(at * 1000 + 0.5), m = Math.floor(t / 60000), s = 0, r = '~';
  t = t - m * 60000; s = Math.floor(t / 1000); t = t - s * 1000; r = str(m, ':'); if (s < 10) r = str(r, '0'); r = str(r, s, '.'); if (t < 100) r = str(r, '0'); if (t < 10) r = str(r, '0');
  return str(r, t);
}
// ---- drawing into the picture
function M_MIX(I, a, r, g, b) {
  q = $SCREEN[I]; c1 = Math.floor(q / 65536); c2 = Math.floor(q / 256) - c1 * 256; c3 = q - c1 * 65536 - c2 * 256;
  $SCREEN[I] = (Math.floor(c1 + (r - c1) * a) * 256 + Math.floor(c2 + (g - c2) * a)) * 256 + Math.floor(c3 + (b - c3) * a);
}
function rect(ax, ay, aw, ah, aa, ar, ag, ab) {
  let x0 = Math.floor(ax), y = Math.floor(ay), x1 = Math.floor(ax + aw), y1 = Math.floor(ay + ah), x = 0, i = 0, a = aa * 1, r = ar * 1, g = ag * 1, b = ab * 1, q = 0, c1 = 0, c2 = 0, c3 = 0;
  if (x0 < 0) x0 = 0; if (y < 0) y = 0; if (x1 > sW) x1 = sW; if (y1 > sH) y1 = sH;
  while (y < y1) { x = x0; i = y * sW + x + 1; while (x < x1) { M_MIX(i, a, r, g, b); i++; x++; } y++; }
}
// the dial's pixels: how far from its middle, the angle there (0 .. 1 round the scale, -1: below it), made once for a size
let DLR = 0, DLI = [], DLA = [], DLK = [], MPX = [], MPY = [], mpS = 0;
function dialMake() {
  let r = Math.floor(sH * 0.135), x = 0, y = 0, d = 0, a = 0;
  if (DLR != r) {
    DLR = r; DLI = []; DLA = []; DLK = []; y = 0 - r;
    while (y <= r) {
      x = 0 - r;
      while (x <= r) {
        d = Math.sqrt(x * x + y * y) / r;
        if (d <= 1) {
          // (from the lower left over the top to the right: 240 degrees)
          a = atand(x / (Math.abs(y) + 0.0001)); if (y > 0) a = 180 - Math.abs(a); else a = Math.abs(a); if (x < 0) a = 0 - a; a = (a + 120) / 240; if (a > 1.0) a = -1; if (a < 0) a = -1;
          DLI.push(y * 65536 + x + 32768); DLA.push(a); DLK.push(d);
        }
        x++;
      }
      y++;
    }
  }
}
function dial(acx, acy, arpm, ared, amax) {
  let i = 1, n = DLI.length, y = 0, x = 0, q = 0, k = 0, d = 0, a = 0, c1 = 0, c2 = 0, c3 = 0, v = arpm / amax, rd = ared / amax, t = 0, e = 0, w = 0;
  while (i <= n) {
    q = DLI[i]; y = Math.floor(q / 65536); x = q - y * 65536 - 32768; k = (acy + y) * sW + acx + x + 1; d = DLK[i]; a = DLA[i];
    if (d > 0.8 && a >= 0 && d < 0.95) {
      t = a * amax / 1000; e = Math.abs(t - Math.floor(t + 0.5)); w = 0.35; if (a > rd) { if (a <= v) { M_MIX(k, 0.95, 255, 40, 30); } else { M_MIX(k, 0.6, 120, 16, 16); } } else if (a <= v) { M_MIX(k, 0.92, 240, 244, 250); } else { M_MIX(k, 0.62, 52, 58, 68); }
      if (e < 0.05) { M_MIX(k, 0.8, 8, 10, 14); }
    } else if (d < 0.985) { M_MIX(k, 0.55, 8, 11, 16); }
    i++;
  }
}
// the map: the middle line's places in it, for its height in pixels
function mapMake() {
  let i = 0, h = Math.floor(sH * 0.27), x0 = 1000000, x1 = 0, z0 = 1000000, z1 = 0, x = 0, z = 0, s = 0;
  if (mpS != h) {
    mpS = h; MPX = []; MPY = []; while (i < NLINE) { x = $GPU_K[i * TKN + 1]; z = $GPU_K[i * TKN + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; i++; }
    mpX = (x0 + x1) / 2; mpZ = (z0 + z1) / 2; s = z1 - z0; if (x1 - x0 > s) s = x1 - x0; mpK = h / s;
  }
}
let mpX = 0, mpZ = 0, mpK = 1;
function dot(acx, acy, ar, r1, g1, b1) {
  let y = Math.floor(acy - ar), x = 0, i = 0, r = r1 * 1, g = g1 * 1, b = b1 * 1, q = 0, c1 = 0, c2 = 0, c3 = 0, d = 0, x0 = Math.floor(acx - ar), a = 0;
  while (y <= acy + ar) { x = x0; while (x <= acx + ar) { d = ar - Math.sqrt((x - acx) * (x - acx) + (y - acy) * (y - acy)) + 0.5; if (d > 0 && x >= 0 && y >= 0 && x < sW && y < sH) { a = d; if (a > 1) a = 1; i = y * sW + x + 1; M_MIX(i, a, r, g, b); } x++; } y++; }
}
function mapDraw(acx, acy) {
  let i = 0, x = 0, z = 0, c = NC, w = sH / 540;
  while (i < NLINE) { x = acx + ($GPU_K[i * TKN + 1] - mpX) * mpK; z = acy + ($GPU_K[i * TKN + 2] - mpZ) * mpK; dot(x, z, 1.7 * w, 14, 18, 26); i += 3; }
  i = 0; while (i < NLINE) { x = acx + ($GPU_K[i * TKN + 1] - mpX) * mpK; z = acy + ($GPU_K[i * TKN + 2] - mpZ) * mpK; dot(x, z, 0.8 * w, 236, 240, 246); i += 2; }
  while (c >= 1) { x = acx + (CPX[c] - mpX) * mpK; z = acy + (CPZ[c] - mpZ) * mpK; if (c == 1) dot(x, z, 3.6 * w, 255, 70, 40); else dot(x, z, 2.8 * w, 90, 180, 255); c = c - 1; }
}
