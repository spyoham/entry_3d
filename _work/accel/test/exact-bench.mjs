// Speed and slow-path share of src/exact.js by kind of operand.   node test/exact-bench.mjs
import { add, sub, mul, div, stats } from '../src/exact.js';
let seed = 7;
const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const ri = (n) => Math.floor(rnd() * n);
const kinds = {
    'int32': () => ri(200000) - 100000,
    'big int (<2^53)': () => Math.floor(rnd() * 2 ** 50),
    '1-2 decimals': () => (ri(20000) - 10000) / (ri(2) ? 10 : 100),
    '3-6 decimals': () => (ri(2000000) - 1000000) / 10 ** (3 + ri(4)),
    'long tail 0..1': () => rnd(),
    'long tail +-1000': () => (rnd() - 0.5) * 2000,
    'sin/cos': () => Math.sin(rnd() * 7),
    'x/3': () => (ri(2000) - 1000) / 3,
};
const N = 1 << 16;
const A = new Float64Array(N), B = new Float64Array(N);
for (const [name, gen] of Object.entries(kinds)) {
    for (let i = 0; i < N; i++) { A[i] = gen(); B[i] = gen() || 1; }
    const out = [];
    for (const [op, fn] of [['add', add], ['sub', sub], ['mul', mul], ['div', div]]) {
        let best = Infinity, acc = 0; const s0 = stats.slow;
        for (let rep = 0; rep < 6; rep++) {
            const t0 = performance.now();
            for (let i = 0; i < N; i++) acc += fn(A[i], B[i]);
            best = Math.min(best, performance.now() - t0);
        }
        out.push(`${op} ${(best * 1e6 / N).toFixed(1).padStart(6)} ns  slow ${(((stats.slow - s0) / 6 / N) * 100).toFixed(3).padStart(7)}%`);
        if (acc !== acc) out.push('nan');
    }
    console.log(name.padEnd(18), out.join(' | '));
}
