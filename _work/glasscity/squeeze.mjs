// The long lists of numbers as a text that is as short as it can be made: what repeats is a copy of what came
// before (LZ77), and every choice is written with an arithmetic coder whose odds learn as they go - as in 7-Zip's
// LZMA, only simpler, for the work has to undo it with few blocks (build.mjs, unpk). Whole numbers only:
// the odds come out the same on every computer.
//
// The numbers of a list go in as bytes, WD of them each, the highest first. A choice is one bit with the
// odds PR[c] (of 4096, that it is a 0):
//   MT + (the last one was a copy)            0: a byte, 1: a copy
//   byte: 8 bits, the tree LT + 256 * (3 * (the byte before / 64) + the place in its number) + 1 ...
//   copy: RP: 1: from as far back as the last copy;   else the distance: its length in bits - 1 (the tree DN,
//         5 bits), then the bits below the first (DB + 32 * length + place)
//         how many bytes, less 1: the same with LN (4 bits) and LB
export const ALPHA = "!#$()*+,-./0123456789:;=?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[]^_abcdefghijklmnopqrstuvwxyz{|}";
export const RADIX = ALPHA.length;
export const TOP = RADIX ** 6, LOWEST = RADIX ** 5;
export const AT = { MT: 1, RP: 3, DN: 4, LN: 36, DB: 52, LB: 820, LT: 1076 };
export const MODELS = AT.LT + 12 * 256;

/** Bits with odds -> digits of RADIX. */
class Coder {
    constructor() { this.p = new Int32Array(MODELS + 1).fill(2048); this.low = 0; this.range = TOP; this.d = []; this.cost = 0; }
    bit(c, b) {
        const p = this.p[c], bound = Math.floor(this.range / 4096) * p;
        if (b) { this.low += bound; this.range -= bound; this.p[c] = p - (p >> 4); } else { this.range = bound; this.p[c] = p + ((4096 - p) >> 4); }
        while (this.range < LOWEST) { this.shift(); this.range *= RADIX; }
    }
    shift() {
        if (this.low >= TOP) { this.low -= TOP; let k = this.d.length - 1; while (this.d[k] === RADIX - 1) this.d[k--] = 0; this.d[k]++; }
        const h = Math.floor(this.low / LOWEST);
        this.d.push(h); this.low = (this.low - h * LOWEST) * RADIX;
    }
    end() { for (let i = 0; i < 7; i++) this.shift(); return this.d; }
}
const log2 = (n) => 31 - Math.clz32(n);
const tree = (bit, at, n, v) => { let m = 1; for (let k = n - 1; k >= 0; k--) { const b = (v >> k) & 1; bit(at + m - 1, b); m = m * 2 + b; } };
const number = (bit, at, bits, below, v) => { const n = log2(v); tree(bit, at, bits, n); for (let k = n - 1; k >= 0; k--) bit(below + 32 * n + k, (v >> k) & 1); };
const MOSTN = 65535;

/** parts: [{ bytes, w }] -> { text } */
export function squeeze(parts, { passes = 2, chain = 200 } = {}) {
    const total = parts.reduce((a, p) => a + p.bytes.length, 0);
    const B = new Uint8Array(total), W = new Uint8Array(total), P = new Uint8Array(total);
    let at = 0;
    for (const { bytes, w } of parts) for (let i = 0; i < bytes.length; i++, at++) { B[at] = bytes[i]; W[at] = w; P[at] = i % w; }
    const ctx = (i) => 3 * ((i ? B[i - 1] : 0) >> 6) + P[i];
    // where the same three bytes stood before
    const head = new Int32Array(1 << 18).fill(-1), prev = new Int32Array(total);
    const h3 = (i) => ((B[i] << 10) ^ (B[i + 1] << 5) ^ B[i + 2] ^ (B[i] >> 3 << 15)) & 0x3ffff;
    for (let i = 0; i + 2 < total; i++) { const h = h3(i); prev[i] = head[h]; head[h] = i; }
    // the costs of the choices, from the odds as they were at the end of the pass before (in bits, kept every so often)
    let snaps = null; const STEP = 8192;
    let ops = null, coder = null;
    const LOG = new Float32Array(4097); for (let i = 1; i <= 4096; i++) LOG[i] = -Math.log2(i / 4096); LOG[0] = 12;
    for (let pass = 0; pass <= passes; pass++) {
        // the cheapest way through: cost[i] to have written i bytes, and the last step there
        const cost = new Float32Array(total + 1).fill(1e9), len = new Int32Array(total + 1), dist = new Int32Array(total + 1);
        cost[0] = 0; dist[0] = 1;
        let p = null, C = null, lenC = null;
        const price = (c, b) => LOG[b ? 4096 - p[c] : p[c]];
        const sum = (f) => { let s = 0; f((c, b) => { s += price(c, b); }); return s; };
        const from = new Int32Array(total + 1); // the last distance used on the way there
        from[0] = 1;
        let distC = null;
        for (let i = 0; i < total; i++) {
            if (i % STEP === 0) {
                p = snaps ? snaps[Math.min(snaps.length - 1, i / STEP + 1)] : new Int32Array(MODELS + 1).fill(2048);
                lenC = new Float32Array(1025); for (let n = 1; n <= 1024; n++) lenC[n] = sum((bit) => number(bit, AT.LN, 4, AT.LB, n));
                distC = new Map();
                C = { m1: [price(AT.MT, 1), price(AT.MT + 1, 1)], m0: [price(AT.MT, 0), price(AT.MT + 1, 0)], r1: price(AT.RP, 1), r0: price(AT.RP, 0) };
            }
            const c0 = cost[i], was = len[i] > 0 ? 1 : 0;
            // a byte
            const l = c0 + C.m0[was] + sum((bit) => tree(bit, AT.LT + 256 * ctx(i), 8, B[i]));
            if (l < cost[i + 1]) { cost[i + 1] = l; len[i + 1] = 0; from[i + 1] = from[i]; }
            const go = (d, base, least) => {
                let n = 0; while (n < 1024 && i + n < total && B[i + n] === B[i + n - d]) n++;
                for (let k = least; k <= n; k++) { const c = base + lenC[k]; if (c < cost[i + k]) { cost[i + k] = c; len[i + k] = k; from[i + k] = d; } }
                return n;
            };
            const m = c0 + C.m1[was];
            let best = 0;
            if (from[i] <= i) best = go(from[i], m + C.r1, 1);
            if (best < 1024 && i + 2 < total) {
                let longest = 2;
                for (let j = prev[i], tries = 0; j >= 0 && tries < chain; j = prev[j], tries++) {
                    if (i + longest < total && B[j + longest] !== B[i + longest]) continue;
                    const d = i - j; let n = 0; while (n < 1024 && i + n < total && B[i + n] === B[j + n]) n++;
                    if (n <= longest) continue;
                    // (the distance's price, by its length and its low bits)
                    let dc = distC.get(d); if (dc === undefined) { dc = sum((bit) => number(bit, AT.DN, 5, AT.DB, d)); distC.set(d, dc); }
                    const base = m + C.r0 + dc;
                    for (let k = longest + 1 > 3 ? 3 : longest + 1; k <= n; k++) { const c = base + lenC[k]; if (c < cost[i + k]) { cost[i + k] = c; len[i + k] = k; from[i + k] = d; } }
                    longest = n; if (n >= 256) break;
                }
            }
        }
        ops = []; for (let i = total; i > 0;) { const k = len[i] || 1; ops.push([len[i], from[i]]); i -= k; }
        ops.reverse();
        // written with the odds as they learn
        coder = new Coder(); snaps = [];
        const bit = (c, b) => coder.bit(c, b);
        let i = 0, last = 1, was = 0;
        for (const [n, d] of ops) {
            while (snaps.length * STEP <= i) snaps.push(coder.p.slice());
            if (n === 0) { bit(AT.MT + was, 0); tree(bit, AT.LT + 256 * ctx(i), 8, B[i]); was = 0; i++; continue; }
            bit(AT.MT + was, 1); was = 1;
            if (d === last) bit(AT.RP, 1); else { bit(AT.RP, 0); number(bit, AT.DN, 5, AT.DB, d); last = d; }
            number(bit, AT.LN, 4, AT.LB, n); i += n;
        }
        snaps.push(coder.p.slice());
    }
    const text = coder.end().map((x) => ALPHA[x]).join('');
    return { text, bytes: total, ops: ops.length };
}

/** What the work does with it (unpk in build.mjs), for the check. parts: [{ n, w }] -> the bytes of each */
export function expand(text, parts) {
    const pr = new Int32Array(MODELS + 1).fill(2048);
    let q = 0, code = 0, range = TOP;
    const next = () => (q < text.length ? ALPHA.indexOf(text[q++]) : 0);
    for (let i = 0; i < 6; i++) code = code * RADIX + next();
    const bit = (c) => {
        const p = pr[c], bound = Math.floor(range / 4096) * p; let b = 0;
        if (code < bound) { range = bound; pr[c] = p + Math.floor((4096 - p) / 16); } else { code -= bound; range -= bound; pr[c] = p - Math.floor(p / 16); b = 1; }
        while (range < LOWEST) { range *= RADIX; code = code * RADIX + next(); }
        return b;
    };
    const tr = (at, n) => { let m = 1; for (let k = 0; k < n; k++) m = m * 2 + bit(at + m - 1); return m - 2 ** n; };
    const num = (at, bits, below) => { const n = tr(at, bits); let v = 1; for (let k = n - 1; k >= 0; k--) v = v * 2 + bit(below + 32 * n + k); return v; };
    const U = []; let last = 1, was = 0; const out = [];
    let left = 0;
    for (const { n, w } of parts) {
        const at = U.length;
        while (U.length < at + n * w) {
            if (left > 0) { U.push(U[U.length - last]); left--; continue; }
            if (bit(AT.MT + was) === 0) { U.push(tr(AT.LT + 256 * (3 * Math.floor((U.length ? U[U.length - 1] : 0) / 64) + (U.length - at) % w), 8)); was = 0; }
            else { was = 1; if (bit(AT.RP) === 0) last = num(AT.DN, 5, AT.DB); left = num(AT.LN, 4, AT.LB); }
        }
        out.push(U.slice(at, at + n * w));
    }
    return out;
}
