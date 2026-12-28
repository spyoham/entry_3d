// What the British tanks share: tidy() writes the same parts in fewer letters. The order of the parts of a body means nothing to the game, but every part is written as its difference from the one before it.
import { frame, write } from './parts.mjs'; import { Writer } from '../../circuit/tools/codec.mjs';
const bits = (v) => (v ? 1.6 * Math.floor(Math.log2(Math.abs(v) + 1)) + 2.5 : 0.7);
/** the letters a body takes */
const letters = (b, ops) => { const W = new Writer(); write(W, 1, { ops }, (m) => m + 1); return W.bits; };
/** a plate with four square corners as a box: the same shape, a third of the numbers */
function boxed(o) {
    if (o.kind !== 1 || o.geo[1] !== 4) return; const [H, , ...q] = o.geo, P = [0, 2, 4, 6].map((i) => [q[i], q[i + 1]]), e = [0, 1].map((i) => [P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]]), [u, v] = e.map((w) => Math.hypot(...w)), n = Math.round(Math.atan2(e[0][1], e[0][0]) / Math.PI * 2);
    if (Math.hypot(P[0][0] + P[2][0] - P[1][0] - P[3][0], P[0][1] + P[2][1] - P[1][1] - P[3][1]) > 3 || Math.abs(e[0][0] * e[1][0] + e[0][1] * e[1][1]) > 1.6 * Math.max(u, v)) return;
    const f = frame(o.ang.map((w) => w / 4)), [a, c] = [0, 1].map((i) => P.reduce((w, p) => w + p[i] / 4, 0)); o.kind = 0; o.geo = [...(n % 2 ? [v, u] : [u, v]).map((w) => Math.round(w / 2)), H]; o.at = o.at.map((w, i) => Math.round(w + f.U[i] * a + f.V[i] * c)); o.ang[2] += Math.round((Math.atan2(e[0][1], e[0][0]) / Math.PI * 180 - n * 90) * 4);
}
/** cast, prism: the corners of castings and of prisms to so many mm (whole steps of 4 mm: a third fewer letters, and nobody sees 2 mm on a casting) */
export function tidy(bodies, cast = 1, prism = 1) {
    for (const b of bodies) {
        b.ops.forEach(boxed); for (const o of b.ops) if (o.kind === 4 || o.kind === 1) { const s = o.kind === 4 ? cast : prism; for (let i = o.kind === 4 ? 4 : 2; i < o.geo.length; i++) o.geo[i] = Math.round(o.geo[i] / s) * s; } const O = b.ops, N = O.length; if (N < 4) continue;
        const cost = (p, q) => { let c = 0; if (p.kind !== q.kind) c += 9 + (q.kind === 0 ? 12 : 0); else if (q.kind === 0) for (let i = 0; i < 3; i++) c += bits(q.geo[i] - p.geo[i]); else c += bits(q.geo[0] - p.geo[0]); c += bits(q.m - p.m) + (p.flags === q.flags ? 0 : 3) + (p.n === q.n ? 0 : 1); for (let i = 0; i < 3; i++) c += bits(q.at[i] - p.at[i]) + (q.kind < 3 || q.kind > 4 ? bits(q.ang[i] - p.ang[i]) : 0); return c; };
        const C = O.map((p) => O.map((q) => cost(p, q))); let best = O, least = letters(b, O);
        for (const start of [0, N >> 2, N >> 1, N - 1]) {
            // from the nearest to the nearest, then runs of up to four parts moved (or turned round) to where they are cheaper
            const L = [start], left = new Set(O.keys()); left.delete(start); while (left.size) { const p = L.at(-1); let k = -1, d = 1e9; for (const q of left) if (C[p][q] < d) { d = C[p][q]; k = q; } L.push(k); left.delete(k); }
            const c = (p, q) => (p === undefined || q === undefined ? 8 : C[p][q]);
            for (let go = true, t = 0; go && t < 40; t++) { go = false; for (let n = 1; n < 5; n++) for (let i = 0; i + n <= N; i++) { const run = L.slice(i, i + n), gain = c(L[i - 1], run[0]) + c(run[n - 1], L[i + n]) - c(L[i - 1], L[i + n]); let w = null, g = gain - 0.01; for (let j = 0; j <= N; j++) if (j < i || j > i + n) { const u = L[j - 1], v = L[j], old = c(u, v), a = c(u, run[0]) + c(run[n - 1], v) - old, z = c(u, run[n - 1]) + c(run[0], v) - old; if (a < g) { g = a; w = [j, 0]; } if (z < g) { g = z; w = [j, 1]; } } if (w) { L.splice(i, n); L.splice(w[0] > i ? w[0] - n : w[0], 0, ...(w[1] ? run.reverse() : run)); go = true; } } }
            const ops = L.map((i) => O[i]), l = letters(b, ops); if (l < least) { least = l; best = ops; }
        }
        b.ops = best;
    }
    return bodies;
}
