// ============================================================
// Craters: where a charge has gone off the ground lies lower and is bare. They come while a battle goes on, so they are not in the heights ($GPU_H is sent to the card once) but in two
// small lists that rays, tanks and the colours of the ground ask: which craters reach into a square of 16 m, and the craters themselves.
// ============================================================
// the squares (128 x 128): up to three craters, their numbers (1 .. 255) packed in one; the craters, 4 numbers each: where (2), how far to the rim, how deep (0: only burnt); how many there are; the last one's number
let $GPU_G = [], PTS = [], ptN = 0, ptL = 0, ptQ = 0;
// at a place: how deep, which way the ground slopes there, how bare it is (0 .. 1), how near the middle of a crater (1)
let ptD = 0, ptX = 0, ptZ = 0, ptB = 0, ptM = 0;
// ag: what the place's square has
function pit(ag, ax, az) {
  let q = ag * 1, n = nil, c = 0, b = 0, x = 0, z = 0, r = 0, f = 0, g = 0, d = nil, u = nil, v = nil, e = nil, m = nil;
  while (q > 0 && n < 3) {
    n++; c = Math.floor(q / 256); b = (q - c * 256) * 4 - 4; q = c; x = ax - PTS[b + 1]; z = az - PTS[b + 2]; r = PTS[b + 3]; f = (x * x + z * z) / (r * r);
    if (f < 1) { g = 1 - f; d += PTS[b + 4] * g * g; if (g > m) m = g; g = 4 * PTS[b + 4] * g / (r * r); u += g * x; v += g * z; }
    if (f < 3.2) { g = (3.2 - f) * 0.5; if (g > 1) g = 1; if (g > e) e = g; }
  }
  ptD = d; ptX = u; ptZ = v; ptB = e; ptM = m;
}
// (what the square round a place has: 0 nothing)
function M_PITS(o, X, Z) { o = nil; if (ptN > 0) { if (X > 0 && Z > 0 && X < 2048 && Z < 2048) o = $GPU_G[Math.floor(Z / 16) * 128 + Math.floor(X / 16) + 1]; } }
function pitsClear() { let i = 0; while ($GPU_G.length < 16384) $GPU_G.push(0); while (PTS.length < 1020) PTS.push(0); if (ptN > 0) { while (i < 16384) { i++; $GPU_G[i] = 0; } } ptQ = 1; ptN = 0; ptL = 0; }
// crater ac into the squares that it reaches with the earth it has thrown up (ao 0), or out of them (ao 1)
function pitMark(ac, ao) {
  let b = ac * 4 - 4, x = PTS[b + 1], z = PTS[b + 2], r = PTS[b + 3] * 1.79, i = 0, i0 = Math.floor((x - r) / 16), i1 = Math.floor((x + r) / 16), j = Math.floor((z - r) / 16), j1 = Math.floor((z + r) / 16), q = 0, n = 0, e = 0, c = 0, p = 0;
  if (i0 < 0) i0 = 0; if (j < 0) j = 0; if (i1 > 127) i1 = 127; if (j1 > 127) j1 = 127; ptQ = 1;
  while (j <= j1) {
    i = i0 * 1;
    while (i <= i1) {
      c = j * 128 + i + 1; q = $GPU_G[c];
      if (ao == 0) { if (q < 65536) $GPU_G[c] = q * 256 + ac; } else { e = 0; p = 1; while (q > 0) { n = mod(q, 256); q = Math.floor(q / 256); if (n != ac) { e += n * p; p = p * 256; } } $GPU_G[c] = e; }
      i++;
    }
    j++;
  }
}
// a new one at ax az, ar to its rim, ad deep (there is room for three in a square; where the ground itself is lower all of them must know) -> ptO 1: it is there
let ptO = 0;
function pitNew(ax, az, ar, ad) {
  let x = ax * 1, z = az * 1, r = ar * 1, i = 0, i0 = Math.floor((x - r) / 16), i1 = Math.floor((x + r) / 16), j = Math.floor((z - r) / 16), j1 = Math.floor((z + r) / 16), b = 0;
  ptO = 1; if (x < 40 || z < 40 || x > 2008 || z > 2008) ptO = 0;
  while (ptO == 1 && j <= j1) { i = i0 * 1; while (i <= i1) { if ($GPU_G[j * 128 + i + 1] > 65535) ptO = 0; i++; } j++; }
  if (ptO == 1) { ptL = mod(ptL, 255) + 1; if (ptN < 255) ptN++; else pitMark(ptL, 1); b = ptL * 4 - 4; PTS[b + 1] = x; PTS[b + 2] = z; PTS[b + 3] = r; PTS[b + 4] = ad * 1; pitMark(ptL, 0); bare(x, z, r); }
}
// nothing grows there any more (squares of 1 m among the tracks' marks, src/battle.js tread(): no width, the way 1), at its edge here and there
function bare(ax, az, ar) {
  let r = ar * 1.55, i = 0, i0 = Math.floor(ax - r), i1 = Math.floor(ax + r), j = Math.floor(az - r), j1 = Math.floor(az + r), d = 0;
  while (j <= j1) { i = i0 * 1; while (i <= i1) { d = Math.sqrt((i + 0.5 - ax) * (i + 0.5 - ax) + (j + 0.5 - az) * (j + 0.5 - az)) / ar; if (d < 1.55 && i > 0 && j > 0 && i < 2047 && j < 2047) { if (d < 1.1 || rand(0, 100) > (d - 1.1) * 200) TMK[mod(j, 512) * 512 + mod(i, 512) + 1] = 17 + Math.floor(j / 512) * 4 + Math.floor(i / 512); } i++; } j++; }
}
