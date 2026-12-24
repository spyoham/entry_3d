// The game's data as one long text: every choice a bit with odds that learn (a range coder, as in glasscity/squeeze.mjs).
// Three kinds of things are written with it, and src/codec.js reads them back in the same order:
//   num(c, v)      a whole number >= 0, small ones cheap; c: its place among the odds (CTX of them each)
//   sig(c, v)      a signed one
//   plane(...)     a picture of one channel in squares of 8 x 8 (a cosine transform, as JPEG has it)
// The odds are 12-bit numbers, all sums are whole numbers: the same on every computer. (The transform's sums are not written, only rounded results.)
export const ALPHA = "!#$()*+,-./0123456789:;=?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[]^_abcdefghijklmnopqrstuvwxyz{|}";
export const RADIX = ALPHA.length;
export const TOP = RADIX ** 6, LOWEST = RADIX ** 5;
export const CTX = 48;          // odds a number has: 0..20 how many bits, 21..41 the first bit below, 42..46 the others, 47 the sign
export const LETTERS = 8000;

export class Writer {
    constructor() { this.p = []; this.low = 0; this.range = TOP; this.d = []; this.n = 0; }
    bit(c, b) {
        const p = this.p[c] ?? 2048, bound = Math.floor(this.range / 4096) * p; this.n++;
        if (b) { this.low += bound; this.range -= bound; this.p[c] = p - Math.floor(p / 24); } else { this.range = bound; this.p[c] = p + Math.floor((4096 - p) / 24); }
        while (this.range < LOWEST) { this.shift(); this.range *= RADIX; }
    }
    shift() {
        if (this.low >= TOP) { this.low -= TOP; let k = this.d.length - 1; while (this.d[k] === RADIX - 1) this.d[k--] = 0; this.d[k]++; }
        const h = Math.floor(this.low / LOWEST);
        this.d.push(h); this.low = (this.low - h * LOWEST) * RADIX;
    }
    num(c, v) {
        if (!(v >= 0) || v !== Math.floor(v) || v > 1048574) throw new Error('num ' + v);
        const e = 31 - Math.clz32(v + 1); let k = 0;
        while (k < e) { this.bit(c + k, 1); k++; }
        this.bit(c + k, 0);
        const m = v + 1;
        for (k = e - 1; k >= 0; k--) this.bit(k === e - 1 ? c + 21 + e : c + 42 + Math.min(4, k), (m >> k) & 1);
    }
    sig(c, v) { this.num(c, Math.abs(v)); if (v) this.bit(c + 47, v < 0 ? 1 : 0); }
    text() { for (let i = 0; i < 7; i++) this.shift(); const s = this.d.map((x) => ALPHA[x]).join(''); return s; }
    get size() { return this.d.length; }
    get bits() { return this.d.length * Math.log2(RADIX) + Math.log2(TOP / this.range); }
}

// ---- pictures
export const ZIG = (() => { const o = []; for (let s = 0; s < 15; s++) for (let i = 0; i <= s; i++) { const [u, v] = s % 2 ? [s - i, i] : [i, s - i]; if (u < 8 && v < 8) o.push(v * 8 + u); } return o; })();
const COS = (() => { const c = new Float64Array(64); for (let u = 0; u < 8; u++) for (let x = 0; x < 8; x++) c[u * 8 + x] = (u ? 0.5 : Math.SQRT1_2 / 2) * Math.cos((2 * x + 1) * u * Math.PI / 16) ; for (let x = 0; x < 8; x++) c[x] = Math.SQRT1_2 / 2; return c; })();
/** The step of the coefficient at the zigzag place i: q for the mean, wider the finer the detail. */
export const step = (q, slope, i) => { const z = ZIG[i], u = z % 8, v = (z - u) / 8; return q * (1 + slope * (u + v)); };
// a plane's odds: DC 3 numbers, the coefficients' sizes 6 bands x 3, then 64 x 3 for "is there something" and 64 for "was it the last"
export const PLANE = CTX * 21 + 64 * 4;
const band = (i) => (i < 3 ? 0 : i < 6 ? 1 : i < 10 ? 2 : i < 21 ? 3 : i < 36 ? 4 : 5);
/** a: w x h numbers (both whole eights); -> what comes back out of it (Float64Array) */
export function plane(W, c, a, w, h, q, slope) {
    const bw = w / 8, bh = h / 8, out = new Float64Array(w * h), dcs = new Float64Array(bw * bh), res = new Int32Array(bw * bh);
    if (bw % 1 || bh % 1) throw new Error('plane size');
    const s = new Float64Array(64), t = new Float64Array(64), f = new Float64Array(64), Q = ZIG.map((_, i) => step(q, slope, i)), k = new Int32Array(64);
    for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) {
        for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) s[y * 8 + x] = a[(by * 8 + y) * w + bx * 8 + x];
        for (let y = 0; y < 8; y++) for (let u = 0; u < 8; u++) { let m = 0; for (let x = 0; x < 8; x++) m += s[y * 8 + x] * COS[u * 8 + x]; t[y * 8 + u] = m; }
        for (let u = 0; u < 8; u++) for (let v = 0; v < 8; v++) { let m = 0; for (let y = 0; y < 8; y++) m += t[y * 8 + u] * COS[v * 8 + y]; f[v * 8 + u] = m; }
        const b = by * bw + bx, L = bx ? dcs[b - 1] : by ? dcs[b - bw] : 0, U = by ? dcs[b - bw] : L, C = bx && by ? dcs[b - bw - 1] : L;
        let pred = L + U - C; const lo = Math.min(L, U), hi = Math.max(L, U); if (pred < lo) pred = lo; if (pred > hi) pred = hi; if (!bx || !by) pred = L;
        const near = Math.max(bx ? Math.abs(res[b - 1]) : 0, by ? Math.abs(res[b - bw]) : 0);
        const r = Math.round((f[0] - pred) / Q[0]); res[b] = r; W.sig(c + CTX * (near === 0 ? 0 : near < 4 ? 1 : 2), r); dcs[b] = pred + r * Q[0];
        let last = 0; for (let i = 1; i < 64; i++) { const x = f[ZIG[i]] / Q[i]; k[i] = Math.sign(x) * Math.floor(Math.abs(x) + 0.42); if (k[i]) last = i; }
        // (a lone 1 far out is left away)
        const S = c + CTX * 21, E = S + 192; let run = 0, big = 0;
        t.fill(0); t[0] = dcs[b];
        W.bit(E, last ? 1 : 0);
        for (let i = 1; i <= last; i++) {
            const on = k[i] ? 1 : 0; W.bit(S + 3 * i + run, on);
            if (on) { W.num(c + CTX * (3 + 3 * band(i) + big), Math.abs(k[i]) - 1); W.bit(c + CTX * 3 + 47, k[i] < 0 ? 1 : 0); big = Math.abs(k[i]) > 2 ? 2 : Math.abs(k[i]) > 1 ? 1 : 0; run = 2; if (i < 63) W.bit(E + i, i < last ? 1 : 0); t[ZIG[i]] = k[i] * Q[i]; } else run = run ? run - 1 : 0;
        }
        for (let u = 0; u < 8; u++) for (let y = 0; y < 8; y++) { let m = 0; for (let v = 0; v < 8; v++) m += t[v * 8 + u] * COS[v * 8 + y]; s[y * 8 + u] = m; }
        for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { let m = 0; for (let u = 0; u < 8; u++) m += s[y * 8 + u] * COS[u * 8 + x]; out[(by * 8 + y) * w + bx * 8 + x] = m; }
    }
    return out;
}
export const COSINES = Array.from(COS);
