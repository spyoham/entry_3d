// ============================================================
// The face of a plate whose outline is not simply round (src/tank.js gMid): for a few parts of every tank, while it is loaded.
// ============================================================
// one corner after the other moves on to the next one, where nothing lies between; GE: where each of them is now, GF: after every step (at most 28 corners: build.mjs, rooms)
let gS = 1, GE = [], GF = [];
function gTurn(a, b, c) { let x = PU[a], y = PV[a]; return ((PU[b] - x) * (PV[c] - y) - (PV[b] - y) * (PU[c] - x)) * gS; }
function gEars(aw, ad) {
  let n = PU.length, m = PU.length, i = 0, j = 0, k = 0, a = 0, b = 0, c = 0, s = 0, w = aw * 1, d = ad * 1;
  GE = []; GF = []; while (i < n) { i++; GE.push(i); }
  while (m > 2) {
    b = 0; i = 0;
    while (i < n && b == 0) {
      i++;
      if (GE[i] == i) {
        a = i - 1; if (a < 1) a = n; while (GE[a] != a) { a += -1; if (a < 1) a = n; } c = i + 1; if (c > n) c = 1; while (GE[c] != c) { c += 1; if (c > n) c = 1; }
        k = 0; if (gTurn(a, i, c) <= 0) k = 1; j = 0; while (j < n && k == 0) { j++; if (GE[j] == j && j != a && j != i && j != c) { if (gTurn(a, i, j) >= 0 && gTurn(i, c, j) >= 0 && gTurn(c, a, j) >= 0) k = 1; } }
        if (k == 0) b = i;
      }
    }
    if (b == 0) m = 0; else { m += -1; s++; i = 0; while (i < n) { i++; if (GE[i] == b) GE[i] = c; GF.push(GE[i]); } }
  }
  // (the underside: from the last step to the first)
  i = 0; while (i < s) { k = i * n; if (w == 0) k = (s - 1 - i) * n; j = 0; while (j < n) { j++; a = GF[k + j]; GX.push(PU[a] + PX[a] * d); GY.push(PV[a] + PY[a] * d); GZ.push(w); } GW.push(0); gN++; i++; }
}
