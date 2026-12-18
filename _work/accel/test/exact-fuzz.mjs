// Compares src/exact.js with the real bignumber.js 4.0.4 (the copy Entry ships) on random operands.
//   node test/exact-fuzz.mjs [--n 2000000] [--seed 1] [--bn path/to/bignumber.min.js]
import { createRequire } from 'node:module';
import path from 'node:path';
import url from 'node:url';
import { add, sub, mul, div, frac, chg, stats, isNumber } from '../src/exact.js';
const HERE = path.dirname(url.fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const require = createRequire(import.meta.url);
const BigNumber = require(path.resolve(opt('bn', path.join(HERE, '../../../entryjs/extern/util/bignumber.min.js'))));
BigNumber.config({ ERRORS: false });
const N = Number(opt('n', 2000000));
let seed = Number(opt('seed', 1)) >>> 0;
const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const ri = (n) => Math.floor(rnd() * n);
const sign = () => (rnd() < 0.35 ? -1 : 1);
const F = new Float64Array(1), U = new Uint32Array(F.buffer);
const gens = [
    () => sign() * ri(100),
    () => sign() * ri(100000),
    () => sign() * ri(2 ** 31),
    () => sign() * Math.floor(rnd() * 2 ** 53),
    () => sign() * Math.floor(rnd() * 2 ** 53) * 2 ** ri(12),
    () => sign() * ri(10000) / 10 ** ri(5),                    // short decimals
    () => sign() * ri(1e9) / 10 ** ri(10),
    () => sign() * Math.floor(rnd() * 1e15) / 10 ** ri(16),
    () => sign() * rnd(),                                       // long tails
    () => sign() * rnd() * 10 ** (ri(30) - 15),
    () => sign() * rnd() * 10 ** (ri(80) - 40),
    () => Math.sin(rnd() * 100) * 10 ** ri(4),
    () => sign() * 2 ** (ri(120) - 60),                         // powers of two
    () => sign() * (2 ** (ri(60) - 30)) * (1 + ri(4) * 2 ** -52),
    () => sign() * (1 + ri(1000)) / (1 + ri(1000)),             // quotients
    () => sign() * 10 ** (ri(40) - 20),
    () => sign() * (ri(1000) + 0.5) / 10 ** ri(22),             // ties at the 20th decimal
    () => { U[0] = ri(2 ** 32); U[1] = ri(2 ** 32); const x = F[0]; return x - x === 0 ? x : 1.5; }, // any bits
    () => [0, 0, 1, -1, 0.1, 0.2, 0.3, 0.5, 1e21, 1e-7, 123456789.123456789, Infinity, -Infinity, NaN, 5e-324, 1.7976931348623157e308][ri(16)],
    () => sign() * Math.floor(rnd() * 2 ** 53) * 2 ** ri(60),   // integers far past 2^53
    () => sign() * (1 + ri(99999)) * 10 ** ri(30),              // 1e18, 16384e18: the "endless" values of fixed-point works
    () => sign() * rnd() * 10 ** (ri(560) - 280),               // every size the fast path takes
    () => sign() * rnd() * 10 ** -(20 + ri(60)),                // tiny: squares of rounding noise
    () => sign() * (ri(2 ** 31) + ri(2) * ri(2 ** 22) * 2 ** 31), // integers for the quotient shortcut
];
const pick = () => gens[ri(gens.length)]();
const ref = {
    add: (a, b) => new BigNumber(a).plus(b).toNumber(),
    sub: (a, b) => new BigNumber(a).minus(b).toNumber(),
    mul: (a, b) => new BigNumber(a).times(b).toNumber(),
    div: (a, b) => new BigNumber(a).dividedBy(b).toNumber(),
};
const mine = { add, sub, mul, div };
const norm = (x) => parseFloat(x) || 0; // getNumberValue
let bad = 0; const counts = {};
const t0 = performance.now();
let prev = 1;
for (let i = 0; i < N; i++) {
    let a = pick(), b = pick();
    if (i % 5 === 0) a = prev;                                  // chains of results
    if (i % 7 === 0) b = a * (1 + (ri(5) - 2) * 2 ** -52);      // near cancellation
    else if (i % 11 === 0) b = a * (1 + (ri(4001) - 2000) * 2 ** -52); // a few more digits left over
    else if (i % 13 === 0) b = a + sign() * ri(1000) / 10 ** ri(18);   // a short decimal apart
    else if (i % 17 === 0) { b = sign() * (1 + ri(2 ** 26)); a = sign() * Math.floor(b * b * (1e-4 + rnd() * 6e-4)); } // quotients around the shortcut's limit
    if (i % 19 === 0) a = -a;
    for (const op of ['add', 'sub', 'mul', 'div']) {
        const na = norm(a), nb = norm(b);
        const want = ref[op](na, nb);
        const got = mine[op](a, b);
        counts[op] = (counts[op] || 0) + 1;
        if (!Object.is(got, want) && !(got === 0 && want === 0)) {
            if (bad++ < 20) console.log('MISMATCH', op, a, b, 'got', got, 'want', want);
        }
        if (op === 'mul' && want - want === 0) prev = want;
    }
}
const slowArith = stats.slow;
console.log(`arith: ${N * 4} cases, mismatches ${bad}, slow path ${slowArith} (${(slowArith / (N * 4) * 100).toFixed(4)}%), ${((performance.now() - t0) / 1000).toFixed(1)} s`);

// change_variable, as Entry does it
const parseNumber = (value) => {
    if (typeof value === 'string') {
        if ((isNumber(value) && value[0] === '0') || (value[0] === '0' && value[1].toLowerCase() === 'x')) return value;
        else if (isNumber(value)) return Number(value);
    } else if (typeof value === 'number' && isNumber(value)) return value;
    return false;
};
const maxFloatPoint = (numbers) => { let max = 0; for (const x of numbers) { const n = String(x); const idx = n.indexOf('.'); if (idx !== -1) { const tmp = n.length - (idx + 1); if (tmp > max) max = tmp; } } return Math.min(max, 20); };
const refChg = (cur, value) => {
    if (value == false && typeof value === 'boolean') throw new Error('Type is not correct');
    if (isNumber(value) && isNumber(cur)) {
        value = parseNumber(value);
        const variableValue = parseNumber(cur);
        const fixed = maxFloatPoint([value, cur]);
        return new BigNumber(value).plus(variableValue).toNumber().toFixed(fixed);
    }
    return `${cur}${value}`;
};
const texts = ['abc', '', '0', '007', '0.50', '1.50', '-0.5', '5.', '1e3', '0.1e2', '0E5', '12abc', ' 5', '0.1234567890123456789012', '3.14', 'true', '-', '1.0'];
const pickAny = () => { const r = ri(10); if (r < 6) return pick(); if (r < 8) return texts[ri(texts.length)]; if (r < 9) return String(pick()); return true; };
let badC = 0; const M = Math.floor(N / 2);
for (let i = 0; i < M; i++) {
    let cur = pickAny(), v = pickAny();
    if (i % 3 === 0) { cur = ri(10000) / 10 ** ri(4); v = sign() * ri(1000) / 10 ** ri(4); }
    // a few steps in a row, feeding the result back the way a variable does
    for (let step = 0; step < 3; step++) {
        let want, got, we = null, ge = null;
        try { want = refChg(cur, v); } catch (e) { we = e.message; }
        try { got = chg(cur, v); } catch (e) { ge = e.message; }
        if (we !== ge || (we === null && String(got) !== want) || (typeof got === 'number' && !(got - got === 0))) {
            if (badC++ < 20) console.log('MISMATCH chg', JSON.stringify(cur), JSON.stringify(v), 'got', JSON.stringify(got), 'want', JSON.stringify(want), we, ge);
            break;
        }
        if (we !== null) break;
        cur = want;
    }
}
console.log(`chg: ${M} chains, mismatches ${badC}`);
let badF = 0;
for (let i = 0; i < M; i++) {
    const v = norm(pick());
    let want = new BigNumber(v).minus(Math.floor(v)).toNumber();
    if (v < 0 && want !== 0) want = 1 - want;
    const got = frac(v);
    if (!Object.is(got, want) && !(got === 0 && want === 0)) { if (badF++ < 10) console.log('MISMATCH frac', v, got, want); }
}
console.log(`frac: ${M} cases, mismatches ${badF}`);
process.exit(bad + badC + badF ? 1 : 0);
