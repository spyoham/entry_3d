// Faces of a mesh that lie in one plane, look the same way, overlap and have another colour: which of the two is seen is a
// matter of rounding, and on the graphics card (32-bit numbers) it changes from pixel to pixel.
//   node test/flush.mjs
import { meshData, MESH_NAMES } from '../mesh.mjs';
const { L } = meshData();
const tri = (i) => { const a = [L.TAX[i], L.TAY[i], L.TAZ[i]], u = [L.TUX[i], L.TUY[i], L.TUZ[i]], v = [L.TVX[i], L.TVY[i], L.TVZ[i]]; return { p: [a, a.map((x, k) => x + u[k]), a.map((x, k) => x + v[k])], n: [L.TNX[i], L.TNY[i], L.TNZ[i]], c: L.TCL[i] }; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** The area two triangles of one plane have in common (clipped one by the other, in the two axes the plane faces least). */
function common(A, B) {
    const k = A.n.map(Math.abs).indexOf(Math.max(...A.n.map(Math.abs))), ax = [0, 1, 2].filter((x) => x !== k);
    let P = A.p.map((q) => ax.map((x) => q[x])); const Q = B.p.map((q) => ax.map((x) => q[x]));
    const turn = Math.sign((Q[1][0] - Q[0][0]) * (Q[2][1] - Q[0][1]) - (Q[1][1] - Q[0][1]) * (Q[2][0] - Q[0][0]));
    for (let e = 0; e < 3 && P.length; e++) {
        const a = Q[e], b = Q[(e + 1) % 3], side = (q) => turn * ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0])), out = [];
        P.forEach((q, i) => { const r = P[(i + 1) % P.length], s = side(q), t = side(r); if (s >= 0) out.push(q); if ((s > 0 && t < 0) || (s < 0 && t > 0)) out.push(q.map((x, m) => x + (r[m] - x) * s / (s - t))); });
        P = out;
    }
    let area = 0; P.forEach((q, i) => { const r = P[(i + 1) % P.length]; area += q[0] * r[1] - q[1] * r[0]; });
    return Math.abs(area) / 2 / Math.abs(A.n[k]);
}
let bad = 0;
// (which triangles belong to which mesh: the nodes of a mesh name them, one after the other)
const of = []; { const firsts = L.MRT.map((r) => { let lo = Infinity; for (let i = r - 1; i < L.NFI.length; i++) { if (L.NCN[i] > 0) { lo = L.NFI[i] - 1; break; } } return lo; }); for (let m = 0; m < firsts.length; m++) for (let i = firsts[m]; i < (firsts[m + 1] ?? L.TAX.length); i++) of[i] = m; }
const seen = new Map();
for (let i = 0; i < L.TAX.length; i++) { const A = tri(i); for (let j = i + 1; j < L.TAX.length && of[j] === of[i]; j++) {
    if (L.TCL[j] === A.c) continue; const B = tri(j);
    if (dot(A.n, B.n) < 0.9999 || Math.abs(dot(A.n, A.p[0]) - dot(A.n, B.p[0])) > 0.0004) continue;
    const s = common(A, B); if (s < 1e-5) continue;
    const key = `${MESH_NAMES[of[i]]}: colours ${A.c}/${B.c}, facing ${A.n.map((x) => x.toFixed(1))} at ${dot(A.n, A.p[0]).toFixed(3)}`;
    seen.set(key, (seen.get(key) ?? 0) + s);
} }
for (const [k, s] of seen) { bad++; console.log(k, `${(s * 1e4).toFixed(0)} cm2`); }
console.log(bad ? `${bad} places` : 'ok   no two colours in one plane');
process.exit(bad ? 1 : 0);
