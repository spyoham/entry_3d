// A tank as parts instead of triangles: plates, boxes, turned things, tubes, castings. The work makes the triangles (rounded edges, how worn each edge is)
// and the trees of boxes over them as it loads (src/tank.js). A plate is as thick as its armour: what is seen is what a shell has to go through.
// Lengths in mm; a tank's own space: x to its left, y up, z ahead; 0 is on the ground under the middle of the turret ring.
// A part has a frame: U, V in its face, W out of it. angles [a, p, c] in degrees: [0, 0] faces ahead, [90, 0] to the left, [180, 0] back, [0, 90] up, [0, -90] down; c turns it in its face.
//   0 box     hu, hv (half sizes), h            6 the frame's place is the middle of its foot; W goes up from there by h
//   1 prism   h, n, (u, v) x n
//   2 turned  segments, n, (w, r) x n           round W, from low to high
//   3 tube    r, sides, n, (x, y, z) x n
//   4 cast    rings, points, sr, sk, (x, y, z)  half outlines (x >= 0, from the middle ahead to the middle behind), made smooth: sr, sk pieces between two of them
//   5 ring    teeth, points a tooth, r inside, r foot, r tip, h
// all: material, flags (1 mirrored too, 2 its foot is seen as well, 4 only its face, 8 no worn edges), place 3, angles 3 (1/4 degree), taper, copies (n; how: 0 along, 1 round the x axis, 2 round
// an upright axis; three numbers)
// arm: how many mm of armour a shell meets that hits this part. Plates and boxes: as thick as they are (h); turned things 10, tubes a third of r, unless told. A casting is always told:
// [ahead, to the sides, behind, above and below]. What is hollow or thin (a stowage box, a lamp, a drum) is told too: { arm: 3 }.
// heat: how many mm it is against the jet of a hollow charge, where that is another number (layers of ceramics, glass, rubber between steel): { arm: 350, heat: 700 }, up to 1023 each.
// once: 1: a brick of explosive that goes off when it is hit and is gone afterwards: { arm: 5, heat: 350, once: 1 }.
import { CTX } from '../../circuit/tools/codec.mjs';
/** what a part may be made of, in the order of bake/data.mjs (TM) and src/tank.js (TSO); new ones only at the end */
export const MATS = ['paint', 'cast', 'weld', 'steel', 'track', 'rubber', 'wood', 'rust', 'cable', 'glass', 'black', 'white', 'dark', 'cloth', 'red', 'amber'];
const R = Math.round, rad = Math.PI / 180;
export const frame = ([a, p = 0, c = 0]) => {
    const sa = Math.sin(a * rad), ca = Math.cos(a * rad), sp = Math.sin(p * rad), cp = Math.cos(p * rad), sc = Math.sin(c * rad), cc = Math.cos(c * rad), U = [ca, 0, -sa], V = [-sa * sp, cp, -ca * sp], W = [sa * cp, sp, ca * cp];
    return { U: U.map((v, i) => v * cc + V[i] * sc), V: V.map((v, i) => v * cc - U[i] * sc), W };
};
/** armour as one number (the triangle's: src/shell.js plateAt) */
export const pack = (arm, heat = 0, once = 0) => { if (arm > 1023 || heat > 1023) throw new Error(`armour ${arm} / ${heat}: 1023 mm at most`); return R(arm) + 1024 * R(heat / 4) + (once ? 262144 : 0); };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export class Body {
    /** o: the point of the tank the body turns round (its own 0); everything is told in the tank's space */
    constructor(name, mats, o = [0, 0, 0]) { this.name = name; this.mats = mats; this.ops = []; this.o = o; }
    add(kind, mat, at, ang, geo, { mir = 0, foot = 0, flat = 0, clean = 0, taper = 0, n = 1, how = 0, step = [0, 0, 0], arm = 0, heat = 0, once = 0 } = {}) {
        const m = this.mats.indexOf(mat); if (m < 0) throw new Error('no material ' + mat);
        const st = how === 0 ? step.map(R) : [R(step[0] * 4), R((step[1] ?? 0) - this.o[how === 1 ? 1 : 0]), R((step[2] ?? 0) - this.o[2])];
        this.ops.push({ kind, m, flags: (mir ? 1 : 0) + (foot ? 2 : 0) + (flat ? 4 : 0) + (clean ? 8 : 0), at: at.map((v, i) => R(v - this.o[i])), ang: [0, 1, 2].map((i) => R((ang[i] ?? 0) * 4)), taper: R(taper), n, how, st, geo: geo.map(R), arm: Array.isArray(arm) ? arm.map((v, i) => pack(v, Array.isArray(heat) ? heat[i] : heat)) : pack(arm, heat, once) }); if ((heat || once) && (!arm || /wood|rubber|cable|glass|cloth|black|white|dark|red/.test(mat))) throw new Error(`${mat} with heat: it needs arm too, and has to be of steel`); if (kind === 4 && !Array.isArray(arm)) this.untold = (this.untold ?? 0) + 1; return this;
    }
    /** at: the middle of its foot; size: [along U, along V, along W] (whole sizes) */
    box(mat, at, ang, [u, v, h], o) { return this.add(0, mat, at, ang, [u / 2, v / 2, h], o); }
    /** the same, by its middle */
    block(mat, mid, size, o) { return this.box(mat, [mid[0], mid[1] - size[1] / 2, mid[2]], [0, 90], [size[0], size[2], size[1]], { foot: 1, ...o }); }
    prism(mat, at, ang, h, pts, o) { return this.add(1, mat, at, ang, [h, pts.length, ...pts.flat()], o); }
    /** a plate by the corners of its outer face, t thick; it faces away from the middle of the body (or towards out) */
    plate(mat, pts, t, { out, ...o } = {}) {
        { const m = [0, 1, 2].map((k) => pts.reduce((a, p) => a + p[k], 0) / pts.length), w = out ?? m.map((v, k) => v - this.o[k]), n = [0, 0, 0]; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; n[0] += (p[1] - q[1]) * (p[2] + q[2]); n[1] += (p[2] - q[2]) * (p[0] + q[0]); n[2] += (p[0] - q[0]) * (p[1] + q[1]); }); if (dot(n, w) < 0) pts = [...pts].reverse(); }
        const N = [0, 0, 0], C = [0, 0, 0]; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; N[0] += (p[1] - q[1]) * (p[2] + q[2]); N[1] += (p[2] - q[2]) * (p[0] + q[0]); N[2] += (p[0] - q[0]) * (p[1] + q[1]); p.forEach((v, k) => { C[k] += v / pts.length; }); });
        const l = Math.hypot(...N), n = N.map((v) => v / l), p = R(Math.asin(Math.max(-1, Math.min(1, n[1]))) / rad * 4) / 4, a = Math.abs(p) > 89.8 ? 0 : R(Math.atan2(n[0], n[2]) / rad * 4) / 4, f = frame([a, p]);
        return this.prism(mat, C.map((v, k) => v - f.W[k] * t), [a, p], t, pts.map((q) => { const d = q.map((v, k) => v - C[k]); return [dot(d, f.U), dot(d, f.V)]; }), o);
    }
    turned(mat, at, ang, seg, prof, o) { return this.add(2, mat, at, ang, [seg, prof.length, ...prof.flat()], o); }
    tube(mat, r, sides, pts, o) { return this.add(3, mat, pts[0], [0, 0], [r, sides, pts.length, ...pts.slice(1).flatMap((p, i) => p.map((v, k) => R(v) - R(pts[i][k])))], o); }
    cast(mat, rings, [sr, sk], o) { return this.add(4, mat, this.o, [0, 0], [rings.length, rings[0].length, sr, sk, ...rings.flatMap((r) => r.flatMap((p) => p.map((v, k) => v - this.o[k])))], o); }
    ring(mat, at, ang, { teeth = 24, per = 2, inside, foot, tip = foot, h }, o) { return this.add(5, mat, at, ang, [teeth, per, inside, foot, tip, h], o); }
    /** bolts: small six-cornered heads */
    bolts(mat, at, ang, r, h, n, how, step, o) { return this.turned(mat, at, ang, 6, [[0, r], [h * 0.75, r], [h, r * 0.8], [h, 0]], { n, how, step, clean: 1, ...o }); }
    /** a line of strokes w wide on a face: marks and numbers (paths of [u, v]) */
    strokes(mat, at, ang, w, paths, o) {
        for (const path of paths) for (let i = 0; i + 1 < path.length; i++) {
            const [a, b] = [path[i], path[i + 1]], d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d), e = [d[0] / l * w / 2, d[1] / l * w / 2], s = [-e[1], e[0]];
            const q = [[a[0] - e[0] - s[0], a[1] - e[1] - s[1]], [b[0] + e[0] - s[0], b[1] + e[1] - s[1]], [b[0] + e[0] + s[0], b[1] + e[1] + s[1]], [a[0] - e[0] + s[0], a[1] - e[1] + s[1]]];
            this.prism(mat, at, ang, 1 + (i % 2) * 0.5, q, { flat: 1, ...o });
        }
        return this;
    }
    /** all of it (what has been added so far) so much to the left, up, ahead; the numbers that are told beside it (turret, gun, inside, sight, ...) are the designer's to change */
    move(d) { this.o = this.o.map((v, i) => v + d[i]); return this; }
    /** a number on a wall that may be round: text's middle at the height y, z along it, on the left side (side 1) or the right one (-1); at: wallOf(...) */
    number(text, at, { y, z, side = 1, size = 180, gap = 0.72, layers = [['white', 24]] }) {
        const W = (u, v) => at(y + v, z - side * u, side); let lift = 2;
        // (where the wall is flat a stroke needs no pieces)
        const even = (a, b) => { const p = W(...a), q = W(...b), m = W((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); return dot(p.n, m.n) > 0.9998 && dot(q.n, m.n) > 0.9998 && Math.hypot(...m.p.map((v, i) => v - (p.p[i] + q.p[i]) / 2)) < 0.8; };
        for (const [mat, w] of layers) {
            [...text].forEach((c, i) => { for (const path of DIGITS[c]) {
                // (the line in short pieces, their ends cut so that they meet)
                const big = path.map(([u, v]) => [(u + (i - (text.length - 1) / 2) * gap) * size, v * size]), P = [big[0]]; for (let j = 0; j + 1 < big.length; j++) { const [a, b] = [big[j], big[j + 1]], n = even(a, b) ? 1 : Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 95); for (let k = 1; k <= n; k++) P.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
                const dir = P.slice(1).map((p, j) => { const x = p[0] - P[j][0], y = p[1] - P[j][1], l = Math.hypot(x, y); return [x / l, y / l]; }), E = P.map((p, j) => { const d = dir[j - 1] ?? dir[j], e = dir[j] ?? dir[j - 1], n = [-d[1] - e[1], d[0] + e[0]], q = Math.max(0.55, (n[0] * -d[1] + n[1] * d[0])), k = w / 2 / q; return [n[0] * k, n[1] * k]; });
                for (let j = 0; j + 1 < P.length; j++) {
                    const q = [[P[j], E[j], -1], [P[j + 1], E[j + 1], -1], [P[j + 1], E[j + 1], 1], [P[j], E[j], 1]].map(([p, e, k]) => W(p[0] + e[0] * k, p[1] + e[1] * k).p), m = W((P[j][0] + P[j + 1][0]) / 2, (P[j][1] + P[j + 1][1]) / 2), g = [Math.atan2(m.n[0], m.n[2]) / rad, Math.asin(m.n[1]) / rad], f = frame(g);
                    this.prism(mat, m.p, g, lift, q.map((p) => { const d = p.map((v, x) => v - m.p[x]); return [dot(d, f.U), dot(d, f.V)]; }), { flat: 1 });
                }
            } }); lift += 2;
        }
        return this;
    }
}
// digits, 1 high
const DIGITS = { 0: [[[-0.13, -0.5], [-0.25, -0.36], [-0.25, 0.36], [-0.13, 0.5], [0.13, 0.5], [0.25, 0.36], [0.25, -0.36], [0.13, -0.5], [-0.13, -0.5]]], 1: [[[-0.12, 0.3], [0.05, 0.5], [0.05, -0.5]]], 2: [[[-0.25, 0.3], [-0.13, 0.5], [0.13, 0.5], [0.25, 0.32], [0.25, 0.1], [-0.25, -0.5], [0.27, -0.5]]],
    3: [[[-0.25, 0.5], [0.25, 0.5], [0, 0.1], [0.17, 0.04], [0.25, -0.22], [0.14, -0.5], [-0.13, -0.5], [-0.26, -0.32]]], 4: [[[0.1, -0.5], [0.1, 0.5], [-0.28, -0.18], [0.28, -0.18]]], 5: [[[0.24, 0.5], [-0.2, 0.5], [-0.24, 0.05], [0.12, 0.1], [0.25, -0.12], [0.22, -0.36], [0.08, -0.5], [-0.26, -0.42]]],
    6: [[[0.2, 0.5], [-0.1, 0.36], [-0.25, 0], [-0.25, -0.36], [-0.13, -0.5], [0.13, -0.5], [0.25, -0.36], [0.25, -0.1], [0.13, 0.04], [-0.24, -0.02]]], 7: [[[-0.25, 0.5], [0.25, 0.5], [-0.05, -0.5]]], 8: [[[-0.12, 0.04], [-0.24, 0.18], [-0.24, 0.38], [-0.13, 0.5], [0.13, 0.5], [0.24, 0.38], [0.24, 0.18], [0.12, 0.04], [-0.12, 0.04], [-0.26, -0.12], [-0.26, -0.38], [-0.13, -0.5], [0.13, -0.5], [0.26, -0.38], [0.26, -0.12], [0.12, 0.04]]],
    9: [[[-0.2, -0.5], [0.1, -0.36], [0.25, 0], [0.25, 0.36], [0.13, 0.5], [-0.13, 0.5], [-0.25, 0.36], [-0.25, 0.1], [-0.13, -0.04], [0.24, 0.02]]] };
/** a casting's surface: (ring, point), whole ones and between -> the place in the tank's space (the same way as src/tank.js: smooth through all points) */
export function castAt(body, o) {
    const [RN, KN, sr, sk, ...g] = o.geo, line = sr === 1 && sk === 1, P = (r, k, x) => g[(r * KN + k) * 3 + x];
    const cp = (r, k, x) => { let m = 1; if (k < 0) { k = -k; if (x === 0) m = -1; } if (k >= KN) { k = 2 * KN - 2 - k; if (x === 0) m = -1; } return m * (r < 0 ? 2 * P(0, k, x) - P(1, k, x) : r >= RN ? 2 * P(RN - 1, k, x) - P(RN - 2, k, x) : P(r, k, x)); };
    const w = (t) => (line ? [0, 1 - t, t, 0] : [t * (t * (1 - 0.5 * t) - 0.5), 1 + t * t * (1.5 * t - 2.5), t * (0.5 + t * (2 - 1.5 * t)), t * t * (0.5 * t - 0.5)]);
    return (r, k) => { const i = Math.min(RN - 2, Math.max(0, Math.floor(r))), j = Math.min(KN - 2, Math.max(0, Math.floor(k))), a = w(r - i), b = w(k - j); return [0, 1, 2].map((x) => { let v = 0; for (let p = 0; p < 4; p++) for (let q = 0; q < 4; q++) v += a[p] * b[q] * cp(i + p - 1, j + q - 1, x); return v + body.o[x]; }); };
}
/** the outside of a casting as a wall: at(height, z, side) -> { p, n }: the place there and which way it faces */
export function wallOf(body, o, from = 0) {
    const f = castAt(body, o), [RN, KN] = o.geo, S = 0.125; const pts = []; for (let r = from; r <= RN - 1; r += S) for (let k = 0; k <= KN - 1; k += S) pts.push([r, k, ...f(r, k)]);
    return (y, z, side = 1) => {
        const d = (p) => (p[1] - y) ** 2 + (p[2] - z) ** 2; let best = null, bd = 1e18; for (const p of pts) { const e = d(p.slice(2)) - p[2] * 0.5; if (e < bd) { bd = e; best = p; } }
        let [r, k] = best, st = S / 2, b = d(f(r, k)); for (let i = 0; i < 40; i++) { let go = false; for (const [a, c] of [[st, 0], [-st, 0], [0, st], [0, -st]]) { const e = d(f(r + a, k + c)); if (r + a >= 0 && r + a <= RN - 1 && k + c >= 0 && k + c <= KN - 1 && e < b) { b = e; r += a; k += c; go = true; } } if (!go) st /= 2; }
        const e = 0.02, p = f(r, k), u = f(Math.min(RN - 1, r + e), k).map((v, x) => v - f(Math.max(0, r - e), k)[x]), v = f(r, Math.min(KN - 1, k + e)).map((q, x) => q - f(r, Math.max(0, k - e))[x]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) * (n[0] < 0 ? -1 : 1);
        return { p: [p[0] * side, p[1], p[2]], n: [n[0] / l * side, n[1] / l, n[2] / l] };
    };
}
/** the top of a casting: at(x, z) -> { p, n }: how high it is there and which way it faces (for hatches, periscopes, hooks) */
export function roofOf(body, o, from = 0) {
    const f = castAt(body, o), [RN, KN] = o.geo, S = 0.125, pts = []; for (let r = from; r <= RN - 1; r += S) for (let k = 0; k <= KN - 1; k += S) pts.push([r, k, ...f(r, k)]);
    return (x, z) => {
        const X = Math.abs(x), d = (p) => (p[0] - X) ** 2 + (p[2] - z) ** 2; let best = null, bd = 1e18; for (const p of pts) { const e = d(p.slice(2)) - p[3] * 0.5; if (e < bd) { bd = e; best = p; } }
        let [r, k] = best, st = S / 2, b = d(f(r, k)); for (let i = 0; i < 40; i++) { let go = false; for (const [a, c] of [[st, 0], [-st, 0], [0, st], [0, -st]]) { if (r + a < 0 || r + a > RN - 1 || k + c < 0 || k + c > KN - 1) continue; const e = d(f(r + a, k + c)); if (e < b) { b = e; r += a; k += c; go = true; } } if (!go) st /= 2; }
        const e = 0.02, p = f(r, k), u = f(Math.min(RN - 1, r + e), k).map((v, i) => v - f(Math.max(0, r - e), k)[i]), v = f(r, Math.min(KN - 1, k + e)).map((q, i) => q - f(r, Math.max(0, k - e))[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) * (n[1] < 0 ? -1 : 1), s = x < 0 ? -1 : 1;
        return { p: [p[0] * s, p[1], p[2]], n: [n[0] / l * s, n[1] / l, n[2] / l] };
    };
}
/** how much armour a part is, where its face looks along n (the tank's space): as src/tank.js reckons it */
export const armOf = (o, n = [0, 0, 1], jet = 0) => { const v = (a) => (jet && 4 * Math.floor(a % 262144 / 1024)) || a % 1024; return thick(Array.isArray(o.arm) ? o.arm.map(v) : v(o.arm), o, n); };
const thick = (arm, o, n) => (Array.isArray(arm) ? (n[2] > 0 ? arm[0] : arm[2]) * n[2] ** 2 + arm[1] * n[0] ** 2 + arm[3] * n[1] ** 2 : arm || (o.kind === 0 ? o.geo[2] : o.kind === 1 || o.kind === 5 ? o.geo[o.kind === 5 ? 5 : 0] : o.kind === 3 ? o.geo[0] / 3 : 10));
/** How many triangles a part becomes (as src/tank.js makes them, those without an area not counted) */
export function triangles(o) {
    const c = o.n * (o.flags & 1 ? 2 : 1), g = o.geo;
    if (o.kind === 2) return c * g[0] * 2 * (g[1] - 1); if (o.kind === 3) return c * g[1] * 2 * (g[2] - 1); if (o.kind === 4) return c * (g[0] - 1) * g[2] * (g[1] - 1) * 2 * g[3] * 2; if (o.kind === 5) return c * g[0] * g[1] * 12;
    const n = o.kind === 0 ? 4 : g[1]; return c * (o.flags & 4 ? n : n * (o.flags & 2 ? 8 : 7));
}
// ---- how they are written: c0 .. the first of TANKODDS odds
export const TANKODDS = CTX * 72;
export function write(W, c0, body, mat) {
    const at = (k) => c0 + CTX * k; let kind = 0, m = 0, fl = 0; const now = [0, 0, 0], ang = [0, 0, 0], last = new Array(6).fill(0).map(() => [0, 0, 0, 0, 0, 0]);
    for (const o of body.ops) {
        W.num(at(kind), o.kind); kind = o.kind; const mm = mat(o.m); W.sig(at(6), mm - m); m = mm; W.num(at(7 + Math.min(1, fl & 1)), o.flags); fl = o.flags;
        for (let i = 0; i < 3; i++) { W.sig(at(9 + i), o.at[i] - now[i]); now[i] = o.at[i]; }
        if (kind !== 3 && kind !== 4) for (let i = 0; i < 3; i++) { W.sig(at(12 + i), o.ang[i] - ang[i]); ang[i] = o.ang[i]; }
        W.num(at(15), o.taper); W.num(at(16), o.n - 1); if (o.n > 1) { W.num(at(17), o.how); o.st.forEach((v, i) => W.sig(at(18 + i + 3 * o.how), v)); }
        if (kind === 4) (Array.isArray(o.arm) ? o.arm : [50, 50, 50, 20]).forEach((v, i) => W.num(at(64 + i), v)); else W.num(at(63), o.arm);
        const g = o.geo, L = last[kind], c = 27 + 6 * kind;
        if (kind === 0) g.forEach((v, i) => { W.sig(at(c + i), v - L[i]); L[i] = v; });
        else if (kind === 1) { W.sig(at(c), g[0] - L[0]); L[0] = g[0]; W.num(at(c + 1), g[1]); let u = 0, v = 0; for (let i = 2; i < g.length; i += 2) { W.sig(at(c + 2), g[i] - u); W.sig(at(c + 3), g[i + 1] - v); u = g[i]; v = g[i + 1]; } }
        else if (kind === 2) { W.sig(at(c), g[0] - L[0]); L[0] = g[0]; W.num(at(c + 1), g[1]); let u = 0, v = 0; for (let i = 2; i < g.length; i += 2) { W.sig(at(c + 2), g[i] - u); W.sig(at(c + 3 + (i > 2 ? 1 : 0)), g[i + 1] - v); u = g[i]; v = g[i + 1]; } }
        else if (kind === 3) { W.sig(at(c), g[0] - L[0]); L[0] = g[0]; W.num(at(c + 1), g[1]); W.num(at(c + 2), g[2]); for (let i = 3; i < g.length; i++) W.sig(at(c + 3 + (i % 3)), g[i]); }
        else if (kind === 4) { for (let i = 0; i < 4; i++) W.num(at(c), g[i]); const K = g[1]; for (let i = 4; i < g.length; i++) { const k = i - 4, up = k >= 3 * K ? g[i - 3 * K] : k >= 3 ? g[i - 3] : 0; W.sig(at(c + 1 + (k % 3)), g[i] - up); } }
        else g.forEach((v, i) => W.num(at(c + i), v));
    }
}
