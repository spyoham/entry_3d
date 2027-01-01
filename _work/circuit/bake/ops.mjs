// A world as parts instead of triangles: boxes, four-cornered faces, triangles, wheels, and trees. The work itself makes the triangles and the
// tree of boxes over them as it loads (src/world.js): a person is three boxes, not twenty-two triangles.
//   B  [0, shape, x, y, z, turn]                    shape: a number of `shapes`: [mat, hx, hy, hz (half cm), su, sv (1/8 m), faces, ao, low (0..15), top's mat]
//   Q  [1, mat, a 3, b - a 3, c - b 3, d - (a + c - b) 3, u0, v0, u1, v1 (1/256), low, ao]
//   T  [2, mat, a 3, b - a 3, c - a 3, ua, va, ub, vb, uc, vc, ao]
//   W  [3, x, y, z, r, turn, which: 0 both sides and the tread, 1 or 2 one side's disc]
//   G  [4]                                          the next ones belong to another group (../../tank: what is left of a house)
// places in cm; turn: 4096 to the full circle, of the part's x side
// faces: 1 Z+, 2 z-, 4 X+, 8 x-, 16 Y+ (top), 32 y- (below)
import { Writer, CTX } from '../tools/codec.mjs';
const cm = (v) => Math.round(v * 100), a15 = (v) => Math.max(0, Math.min(15, Math.round(v * 15)));
export const TURN = 4096;
export class Parts {
    constructor() { this.ops = []; this.shapes = []; this.key = new Map(); this.trees = []; }
    turn(dx, dz) { return ((Math.round(Math.atan2(dz, dx) / 2 / Math.PI * TURN) % TURN) + TURN) % TURN; }
    box(m, x, y, z, hx, hy, hz, dx = 1, dz = 0, { s = [1, 1], faces = 'xXYzZ', ao = 1, low = 0.6, top = m } = {}) {
        const f = [...'ZzXxYy'].reduce((a, c, i) => a + (faces.includes(c) ? 1 << i : 0), 0), S = [m, Math.max(1, Math.round(hx * 200)), Math.max(1, Math.round(hy * 200)), Math.max(1, Math.round(hz * 200)), Math.round(s[0] * 8), Math.round(s[1] * 8), f, a15(ao), a15(low), top], k = S.join();
        let i = this.key.get(k); if (i === undefined) { i = this.shapes.length; this.key.set(k, i); this.shapes.push(S); }
        this.ops.push([0, i, cm(x), cm(y), cm(z), this.turn(dx, dz)]);
    }
    quad(m, a, b, c, d, uv = [0, 0, 1, 1], ao = [1, 1, 1, 1]) { const [A, B, C, D] = [a, b, c, d].map((q) => q.map(cm)); this.ops.push([1, m, ...A, ...B.map((v, i) => v - A[i]), ...C.map((v, i) => v - B[i]), ...D.map((v, i) => v - A[i] - C[i] + B[i]), ...uv.map((v) => Math.round(v * 256)), a15(ao[0]), a15(ao[2])]); }
    tri(m, a, b, c, ao = 1) { const [A, B, C] = [a, b, c].map((q) => q.slice(0, 3).map(cm)); this.ops.push([2, m, ...A, ...B.map((v, i) => v - A[i]), ...C.map((v, i) => v - A[i]), ...[a, b, c].flatMap((q) => [Math.round((q[3] ?? 0) * 256), Math.round((q[4] ?? 0) * 256)]), a15(ao)]); }
    wheel(x, y, z, r, dx, dz, which = 0) { this.ops.push([3, cm(x), cm(y), cm(z), cm(r), this.turn(dx, dz), which]); }
    /** kind 0..: which tree; w: half its width, h: its height (m) */
    tree(x, z, kind, w, h) { this.trees.push([Math.round(x * 10), Math.round(z * 10), kind, Math.max(1, Math.round(w * 10)), Math.max(1, Math.round(h * 10))]); }
}
/** The same triangles as src/world.js makes: { T: [mat, 9 corner numbers, 6 u v, 3 ao], R: trees } (to count them, to look at them, to test) */
export function expand(w, rubber = 0) {
    const T = [], tri = (m, a, b, c, uv, ao) => { const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; if (Math.hypot(e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]) < 1e-6) return; T.push([m, ...a, ...b, ...c, ...uv, ...ao]); };
    const quad = (m, A, B, C, D, [u0, v0, u1, v1], l, h) => { tri(m, A, B, C, [u0, v0, u1, v0, u1, v1], [l, l, h]); tri(m, A, C, D, [u0, v0, u1, v1, u0, v1], [l, h, h]); };
    for (const o of w.ops) {
        if (o[0] === 0) {
            const [m, hx, hy, hz, su, sv, f, ao, low, top] = w.shapes[o[1]], [x, y, z] = [o[2] / 100, o[3] / 100, o[4] / 100], t = o[5] / TURN * 2 * Math.PI, dx = Math.cos(t), dz = Math.sin(t), X = hx / 200, Y = hy / 200, Z = hz / 200, P = (a, b, c) => [x + a * X * dx - c * Z * dz, y + b * Y, z + a * X * dz + c * Z * dx], U = 16 * X / su, V = 16 * Z / su, H = 16 * Y / sv;
            if (f & 1) quad(m, P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1), [0, 0, U, H], low, ao);
            if (f & 2) quad(m, P(1, -1, -1), P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1), [0, 0, U, H], low, ao);
            if (f & 4) quad(m, P(1, -1, 1), P(1, -1, -1), P(1, 1, -1), P(1, 1, 1), [0, 0, V, H], low, ao);
            if (f & 8) quad(m, P(-1, -1, -1), P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1), [0, 0, V, H], low, ao);
            if (f & 16) quad(top, P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1), [0, 0, U, 16 * Z / sv], ao, ao);
            if (f & 32) quad(m, P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1), [0, 0, U, 16 * Z / sv], low, low);
        } else if (o[0] === 1) {
            const A = o.slice(2, 5), B = A.map((v, i) => v + o[5 + i]), C = B.map((v, i) => v + o[8 + i]), D = A.map((v, i) => v + o[8 + i] + o[11 + i]), q = (v) => v.map((x) => x / 100); quad(o[1], q(A), q(B), q(C), q(D), o.slice(14, 18).map((v) => v / 256), o[18], o[19]);
        } else if (o[0] === 2) { const A = o.slice(2, 5), q = (v) => v.map((x) => x / 100); tri(o[1], q(A), q(A.map((v, i) => v + o[5 + i])), q(A.map((v, i) => v + o[8 + i])), o.slice(11, 17).map((v) => v / 256), [o[17], o[17], o[17]]); }
        else if (o[0] === 3) {
            const [, x, y, z, r, tu, wh] = o, t = tu / TURN * 2 * Math.PI, dx = Math.cos(t), dz = Math.sin(t), g = 0.14, P = (k, s) => { const a = k * 45 * Math.PI / 180, c = Math.cos(a) * r / 100, y1 = Math.sin(a) * r / 100; return [x / 100 + dx * c - dz * g * s, y / 100 + y1, z / 100 + dz * c + dx * g * s]; }, O = [0, 0, 0, 0, 0, 0], F = [15, 15, 15];
            for (let k = 0; k < 8; k++) { if (wh === 0) quad(rubber, P(k, -1), P(k, 1), P(k + 1, 1), P(k + 1, -1), [0, 0, 0, 0], 15, 15); if (wh !== 2) tri(rubber, P(k, 1), [x / 100 - dz * g, y / 100, z / 100 + dx * g], P(k + 1, 1), O, F); if (wh !== 1) tri(rubber, P(k, -1), [x / 100 + dz * g, y / 100, z / 100 - dx * g], P(k + 1, -1), O, F); }
        }
    }
    return T;
}
/** How they are written: c0 .. the first of PARTODDS odds; mat(i): the number of a material in the work */
export const PARTODDS = CTX * 72;
export function write(W, c0, w, mat) {
    const at = (k) => c0 + CTX * k; let was = 0, L = [0, 0, 0, 0, 0, 0], S = new Array(10).fill(0), q = new Array(20).fill(0), t = new Array(18).fill(0), wh = new Array(7).fill(0), seen = 0; const now = [0, 0, 0];
    for (const o of w.ops) {
        W.num(at(was), o[0]); was = o[0];
        if (o[0] === 0) {
            if (o[1] === seen) { W.num(at(4), 0); const s = w.shapes[seen].map((v, i) => (i === 0 || i === 9 ? mat(v) : v)); s.forEach((v, i) => W.sig(at(5 + i), i === 9 ? v - s[0] : v - S[i])); S = s; seen++; } else W.num(at(4), seen - o[1]);
            for (let i = 2; i < 6; i++) { let d = o[i] - (i < 5 ? now[i - 2] : L[5]); if (i === 5) d = ((d + 6144) % 4096) - 2048; W.sig(at(13 + i), d); L[i] = o[i]; if (i < 5) now[i - 2] = o[i]; }
        } else if (o[0] === 1) {
            const s = [...o]; s[1] = mat(o[1]); W.sig(at(20), s[1] - q[1]); for (let i = 2; i < 5; i++) { W.sig(at(19 + i), s[i] - now[i - 2]); now[i - 2] = s[i] + s[i + 3]; }
            for (let i = 5; i < 11; i++) W.sig(at(19 + i), s[i] - q[i]); for (let i = 11; i < 14; i++) W.sig(at(19 + i), s[i]); for (let i = 14; i < 20; i++) W.sig(at(19 + i), s[i] - q[i]); q = s;
        } else if (o[0] === 2) { const s = [...o]; s[1] = mat(o[1]); W.sig(at(40), s[1] - t[1]); for (let i = 2; i < 5; i++) { W.sig(at(39 + i), s[i] - now[i - 2]); now[i - 2] = s[i]; } for (let i = 5; i < 11; i++) W.sig(at(39 + i), s[i]); for (let i = 11; i < 18; i++) W.sig(at(39 + i), s[i] - t[i]); t = s; }
        else if (o[0] === 3) { for (let i = 1; i < 4; i++) { W.sig(at(57 + i), o[i] - now[i - 1]); now[i - 1] = o[i]; } W.sig(at(61), o[4] - wh[4]); W.sig(at(62), ((o[5] - wh[5] + 6144) % 4096) - 2048); W.num(at(63), o[6]); wh = o; }
    }
    // trees along a curve that fills the place, so that the next one is near
    const hil = (x, y) => { let d = 0; for (let s = 16384; s > 0; s >>= 1) { const rx = x & s ? 1 : 0, ry = y & s ? 1 : 0; d = d * 4 + ((3 * rx) ^ ry); if (!ry) { if (rx) { x = 32767 - x; y = 32767 - y; } [x, y] = [y, x]; } } return d; };
    const R = w.trees.map((r) => [hil(r[0], r[1]), r]).sort((a, b) => a[0] - b[0]).map((r) => r[1]); let l = [0, 0, 0, 0, 0];
    for (const r of R) { W.num(at(66 + Math.min(1, l[2] === 3 ? 1 : 0)), r[2]); W.sig(at(64), r[0] - l[0]); W.sig(at(65), r[1] - l[1]); if (r[2] === 3) W.num(at(68), r[3]); else { W.num(at(69), r[3]); W.sig(at(70), Math.round(r[4] / r[3] * 8) - 24); } l = r; }
    return R;
}
