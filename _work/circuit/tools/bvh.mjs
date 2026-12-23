// The boxes' tree over triangles (or anything with a box), made here; the work only gets the order of the leaves and the shape of the tree
// and measures the boxes itself. Binned surface-area heuristic.
//   build(boxes Float64Array n x 6, most) -> { order, shape }: shape, top down and left first: 0 an inner node, n > 0 a leaf of n
export function build(B, most = 4, { cost = 1.6 } = {}) {
    const n = B.length / 6, ord = Int32Array.from({ length: n }, (_, i) => i), cen = new Float64Array(n * 3), shape = [], order = [];
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) cen[i * 3 + k] = (B[i * 6 + k] + B[i * 6 + 3 + k]) / 2;
    const NB = 24, area = (b) => { const x = b[3] - b[0], y = b[4] - b[1], z = b[5] - b[2]; return x < 0 ? 0 : x * y + y * z + z * x; };
    const grow = (b, i) => { for (let k = 0; k < 3; k++) { if (B[i * 6 + k] < b[k]) b[k] = B[i * 6 + k]; if (B[i * 6 + 3 + k] > b[k + 3]) b[k + 3] = B[i * 6 + 3 + k]; } };
    const none = () => [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    const st = [[0, n]]; let deep = 0;
    const go = (a, e, d) => {
        deep = Math.max(deep, d); const m = e - a;
        const box = none(), c0 = [1e9, 1e9, 1e9], c1 = [-1e9, -1e9, -1e9];
        for (let q = a; q < e; q++) { const i = ord[q]; grow(box, i); for (let k = 0; k < 3; k++) { c0[k] = Math.min(c0[k], cen[i * 3 + k]); c1[k] = Math.max(c1[k], cen[i * 3 + k]); } }
        let best = Infinity, bk = -1, bs = 0;
        if (m > 1) for (let k = 0; k < 3; k++) {
            const w = c1[k] - c0[k]; if (w <= 1e-9) continue;
            const N = new Int32Array(NB), X = Array.from({ length: NB }, none);
            for (let q = a; q < e; q++) { const i = ord[q], s = Math.min(NB - 1, Math.floor((cen[i * 3 + k] - c0[k]) / w * NB)); N[s]++; grow(X[s], i); }
            const R = new Float64Array(NB), RN = new Int32Array(NB); let b = none(), c = 0;
            const mg = (b, x) => { for (let j = 0; j < 3; j++) { if (x[j] < b[j]) b[j] = x[j]; if (x[j + 3] > b[j + 3]) b[j + 3] = x[j + 3]; } };
            for (let s = NB - 1; s > 0; s--) { mg(b, X[s]); c += N[s]; R[s] = area(b) * c; RN[s] = c; }
            b = none(); c = 0;
            for (let s = 0; s < NB - 1; s++) { mg(b, X[s]); c += N[s]; if (!c || !RN[s + 1]) continue; const v = area(b) * c + R[s + 1]; if (v < best) { best = v; bk = k; bs = s; } }
        }
        const A = area(box);
        if (m <= most && (bk < 0 || best + cost * A >= A * m)) { shape.push(m); for (let q = a; q < e; q++) order.push(ord[q]); return; }
        let mid;
        if (bk < 0) mid = a + (m >> 1);
        else {
            const w = c1[bk] - c0[bk]; let i = a, j = e - 1;
            while (i <= j) { const s = Math.min(NB - 1, Math.floor((cen[ord[i] * 3 + bk] - c0[bk]) / w * NB)); if (s <= bs) i++; else { const t = ord[i]; ord[i] = ord[j]; ord[j] = t; j--; } }
            mid = i; if (mid === a || mid === e) mid = a + (m >> 1);
        }
        shape.push(0); go(a, mid, d + 1); go(mid, e, d + 1);
    };
    go(0, n, 1);
    return { order: Int32Array.from(order), shape, deep };
}
