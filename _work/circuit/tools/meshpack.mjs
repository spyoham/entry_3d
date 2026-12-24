// A mesh written small (src/mesh.js: ldMesh reads it back). The triangles are walked from edge to edge, so that a triangle costs one word ("a new
// corner", "the next one's", "nothing here"); a new corner is told from where the triangle next door says it would be, the directions from the
// faces round a corner. Order and turning of the triangles are not kept (nobody needs them).
//   pack(W, c, mesh, uvOf)   mesh: { V: [x, y, z, n1, n2, u, v, ao], T: [a, b, c, material] }, all whole numbers; uvOf(material): has it a picture?
//   -> what the reader gets: { nT, nP places, nC corners, out: [{ c: three corners, m }], cv: [[x, y, z, n1, n2, u, v, ao]] }
import { CTX } from './codec.mjs';
// where the odds are, from c on
export const O = { sym: 0, seed: 400, same: 408, idx: 448, mat: 448 + CTX, cor: 448 + 2 * CTX, pos: 448 + 3 * CTX, uv: 448 + 12 * CTX, nrm: 448 + 18 * CTX, ao: 448 + 26 * CTX, all: 448 + 29 * CTX };
const key = (v) => v[0] * 4e8 + v[1] * 2e4 + v[2], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (e, f) => [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const unoct = (a, b) => { let x = a / 127 - 1, y = b / 127 - 1, z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const t = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1); y = (1 - Math.abs(x)) * (y >= 0 ? 1 : -1); x = t; } const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
/** a direction (its length: some angles, in radians; one that is next to nothing has none) -> its two numbers 0 .. 254 */
export const oct = (n0) => { const n = n0.map((x) => (Math.abs(x) < 1e-4 ? 0 : x)), s = Math.abs(n[0]) + Math.abs(n[1]) + Math.abs(n[2]); if (s < 1e-4) return [127, 127]; let u = n[0], w = n[1]; if (n[2] < 0) { const t = u >= 0 ? s - Math.abs(w) : Math.abs(w) - s; w = w >= 0 ? s - Math.abs(u) : Math.abs(u) - s; u = t; } return [Math.floor((254 * u + 255 * s) / (2 * s)), Math.floor((254 * w + 255 * s) / (2 * s))]; };
export function pack(W, c, m0, uvOf = () => true) {
    const m = { V: [], T: [] };
    // (a corner of something without a picture has no place in one; triangles with two corners in one place are none)
    { const no = new Map(), k = m0.V.map(key); for (const t of m0.T) { if (k[t[0]] === k[t[1]] || k[t[1]] === k[t[2]] || k[t[0]] === k[t[2]]) continue; const uv = uvOf(t[3]); m.T.push([...t.slice(0, 3).map((i) => { const v = [...m0.V[i]]; if (!uv) v[5] = v[6] = 0; const q = v.join(); let j = no.get(q); if (j === undefined) { j = m.V.length; no.set(q, j); m.V.push(v); } return j; }), t[3]]); } }
    const nT = m.T.length, pk = new Map(), P = [], pid = m.V.map((v) => { const k = key(v); let i = pk.get(k); if (i === undefined) { i = P.length; pk.set(k, i); P.push(v.slice(0, 3)); } return i; });
    const E = new Map(), ek = (a, b) => (a < b ? a * 1048576 + b : b * 1048576 + a), T = m.T.map((t) => t.slice(0, 3)), done = new Uint8Array(nT);
    T.forEach((t, i) => { for (let k = 0; k < 3; k++) { const q = ek(pid[t[k]], pid[t[(k + 1) % 3]]); let l = E.get(q); if (!l) E.set(q, l = []); l.push(i); } });
    // what the reader has: places, corners, triangles, and the border as a ring of edges (a: where one begins, t: whose it is)
    const px = [], no = [], where = new Int32Array(P.length).fill(-1), corner = new Int32Array(m.V.length).fill(-1), cv = [], cPrev = [], cLast = [], out = [], gA = [], gT = [], gN = [], gP = [], gD = [];
    let g = 0, live = 0, last = 0, lm = 0, big = 2, lx = [0, 0, 0], luv = [0, 0], lao = 8, seed = 0, eq = 0;
    const place = (v, pr) => { const p = P[pid[v]], d = sub(p, pr), s = Math.abs(d[0]) + Math.abs(d[1]) + Math.abs(d[2]); for (let i = 0; i < 3; i++) W.sig(c + O.pos + CTX * (3 * big + i), d[i]); big = s < 8 ? 0 : s < 50 ? 1 : 2; where[pid[v]] = px.length; px.push(p); no.push(pid[v]); cLast.push(-1); lx = p; return px.length - 1; };
    const fresh = (v, p, pr, k) => { const i = cv.length, q = m.V[v]; corner[v] = i; cv.push(q); cPrev.push(cLast[p]); cLast[p] = i; if (pr) { W.sig(c + O.uv + CTX * k, q[5] - pr[0]); W.sig(c + O.uv + CTX * (k + 1), q[6] - pr[1]); luv = [q[5], q[6]]; } return i; };
    // a corner's look: the one next door's (guess), another of this place's (n back), or a new one
    const look = (v, p, guess, k, pr, ku) => {
        const id = corner[v]; if (guess >= 0) { const same = id === guess ? 1 : 0; W.bit(c + O.same + k * 2 + eq, same); eq = same; if (same) return id; }
        let n = 0; if (id >= 0) { n = 1; let q = cLast[p]; while (q !== id) { q = cPrev[q]; n++; } }
        W.num(c + O.cor, n); return id >= 0 ? id : fresh(v, p, pr, ku);
    };
    for (let n = 0; n < nT;) {
        if (live === 0) {
            while (done[seed]) seed++;
            let v = T[seed]; const o = { p: [], c: [], m: m.T[seed][3] }; done[seed] = 1; n++;
            // (turned so that it faces the way its corners do)
            { const q = v.map((i) => m.V[i]), f = cross(sub(q[1], q[0]), sub(q[2], q[0])); let s = 0; for (const i of q) s += dot(f, unoct(i[3], i[4])); if (s < 0) v = [v[0], v[2], v[1]]; }
            for (let k = 0; k < 3; k++) { const q = pid[v[k]], old = where[q] >= 0 ? 1 : 0; W.bit(c + O.seed + k, old); if (old) { W.num(c + O.idx, px.length - 1 - where[q]); o.p.push(where[q]); } else { big = 2; o.p.push(place(v[k], lx)); } }
            W.sig(c + O.mat, o.m - lm); lm = o.m; for (let k = 0; k < 3; k++) o.c.push(look(v[k], o.p[k], -1, 0, uvOf(o.m) ? luv : null, 0));
            const b = gA.length; for (let k = 0; k < 3; k++) { gA.push(o.p[k]); gT.push(out.length); gN.push(b + (k + 1) % 3); gP.push(b + (k + 2) % 3); gD.push(0); } out.push(o); g = b; live = 3; last = 0; continue;
        }
        while (gD[g]) g = gN[g];
        const nx = gN[g], pv = gP[g], a = gA[g], b = gA[nx], t0 = out[gT[g]], ia = t0.p.indexOf(a), ib = t0.p.indexOf(b), ic = 3 - ia - ib, pc = px[t0.p[ic]], na = no[a], nb = no[b];
        const L = E.get(ek(na, nb)).filter((t) => !done[t]), t = L.length ? L.find((q) => m.T[q][3] === t0.m) ?? L[0] : -1;
        // how sharp the border turns at both ends: 0 it cannot be closed there, 1 more than a right angle, 2, 3 less than 45 degrees
        const ang = (i, j, k) => { const u = sub(px[j], px[i]), v = sub(px[k], px[i]), d = dot(u, v); return d <= 0 ? 1 : d * d * 2 < dot(u, u) * dot(v, v) ? 2 : 3; };
        const ring = gN[nx] !== g, rA = ring && !gD[nx] ? ang(b, a, gA[gN[nx]]) : 0, lA = ring && !gD[pv] ? ang(a, b, gA[pv]) : 0, x = c + O.sym + ((rA * 4 + lA) * 5 + last) * 4; let s = 1, v = null;   // 0 new, 1 nothing, 2 the next edge's, 3 the last edge's, 4 any other
        if (t >= 0) { v = T[t]; const q = v.find((q) => pid[q] !== na && pid[q] !== nb), w = where[pid[q]]; s = w < 0 ? 0 : rA && w === gA[gN[nx]] ? 2 : lA && w === gA[pv] ? 3 : 4; v = [v.find((q) => pid[q] === nb), v.find((q) => pid[q] === na), q]; }
        W.bit(x, s ? 1 : 0); if (s) { W.bit(x + 1, s > 1 ? 1 : 0); if (s > 1) { if (rA) W.bit(x + 2, s === 2 ? 1 : 0); if (s > 2 && lA) W.bit(x + 3, s === 3 ? 1 : 0); } } last = s;
        if (s === 1) { gD[g] = 1; live--; g = nx; continue; }
        done[t] = 1; n++; const me = out.length, o = { p: [b, a, -1], c: [], m: m.T[t][3] }, new_ = s === 0; let gx = -1;
        if (new_) o.p[2] = place(v[2], [0, 1, 2].map((k) => px[a][k] + px[b][k] - pc[k]));
        else if (s === 4) { W.num(c + O.idx, px.length - 1 - where[pid[v[2]]]); o.p[2] = where[pid[v[2]]]; }
        else { const e = s === 2 ? nx : pv, q = out[gT[e]], w = s === 2 ? gA[gN[nx]] : gA[pv]; o.p[2] = w; gx = q.c[q.p.indexOf(w)]; }
        const dif = o.m === t0.m ? 0 : 1; W.bit(c + O.seed + 3, dif); if (dif) W.sig(c + O.mat, o.m - lm); lm = o.m;
        const U = uvOf(o.m), ca = t0.c[ia], cb = t0.c[ib], kk = 1 + dif * 3; eq = 1; if (dif === 0 && U) luv = [cv[cb][5], cv[cb][6]];
        o.c.push(look(v[0], b, cb, kk, U ? luv : null, 0)); if (dif === 0 && U && o.c[0] === cb) luv = [cv[ca][5], cv[ca][6]]; o.c.push(look(v[1], a, ca, kk + 1, U ? luv : null, 0));
        // (the place in the picture: as the triangle next door goes on, or beside the one before)
        let pr = null, ku = 2; if (U) { const A = cv[o.c[1]], B = cv[o.c[0]], C = cv[t0.c[ic]]; pr = [A[5] + B[5] - C[5], A[6] + B[6] - C[6]]; if (dif || o.c[0] !== cb || o.c[1] !== ca) { pr = [A[5], A[6]]; ku = 4; } }
        o.c.push(new_ ? fresh(v[2], o.p[2], pr, ku) : look(v[2], o.p[2], gx, kk + 2, pr, ku)); out.push(o);
        if (new_ || s === 4) { const e = gA.length; gA.push(o.p[2]); gT.push(me); gN.push(nx); gP.push(g); gD.push(0); gP[nx] = e; gN[g] = e; gT[g] = me; live++; g = e; }
        else if (s === 2) { gN[g] = gN[nx]; gP[gN[nx]] = g; gT[g] = me; live--; }
        else { gN[pv] = nx; gP[nx] = pv; gT[pv] = me; live--; g = pv; }
    }
    // ---- the directions and the sky's light, corner by corner in the order in which they came
    const nC = cv.length, AR = new Float64Array(nC), N = Array.from({ length: nC }, () => [0, 0, 0]), clip = (x) => Math.max(0, Math.min(254, x)); let bn = 1;
    for (const o of out) { const [p, q, r] = o.p.map((i) => px[i]), f = cross(sub(q, p), sub(r, p)), L = [sub(q, p), sub(r, q), sub(p, r)].map((e) => dot(e, e)), l = Math.sqrt(dot(f, f)) || 1; o.c.forEach((i, j) => { const e2 = L[j], g2 = L[(j + 2) % 3], h2 = L[(j + 1) % 3], w = Math.acos(Math.max(-1, Math.min(1, (e2 + g2 - h2) / 2 / Math.sqrt(e2 * g2)))) / l; for (let k = 0; k < 3; k++) N[i][k] += f[k] * w; AR[i] += l; }); }
    { const kn = new Uint8Array(nC); for (const o of out) for (const i of o.c) { if (kn[i]) continue; kn[i] = 1; const ar = AR[i], st = ar < 200 ? 8 : ar < 1200 ? 4 : ar < 8000 ? 2 : 1, p = oct(N[i]), v = cv[i] = [...cv[i]], d = [Math.round((v[3] - p[0]) / st), Math.round((v[4] - p[1]) / st)], s = Math.abs(d[0]) + Math.abs(d[1]); v[3] = clip(p[0] + d[0] * st); v[4] = clip(p[1] + d[1] * st);
        W.sig(c + O.nrm + CTX * 2 * bn, d[0]); W.sig(c + O.nrm + CTX * (2 * bn + 1), d[1]); bn = s < 2 ? 0 : s < 6 ? 1 : s < 16 ? 2 : 3; } }
    let ba = 0; const know = new Uint8Array(nC); for (const o of out) { let sum = 0, k0 = 0; for (const i of o.c) if (know[i]) { sum += cv[i][7]; k0++; } for (const i of o.c) if (!know[i]) { know[i] = 1; const p = k0 ? Math.floor((sum * 2 + k0) / (2 * k0)) : lao; let d = cv[i][7] - p; if (Math.abs(d) <= 1) d = 0; W.sig(c + O.ao + CTX * ba, d); ba = Math.min(2, Math.abs(d)); cv[i][7] = p + d; lao = p + d; sum += lao; k0++; } }
    return { nT, nP: px.length, nC, out, px, cv };
}
