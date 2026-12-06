// Checks the patched runtime/cast.js against the untouched one, value for value:
// the same double (Object.is, so -0 and NaN count) from every operator on every pair of operands.
//
//   node casttest.mjs [--base ../ext] [--opt ext-0.3.64] [--n 20000000] [--seed 1]
import path from 'node:path';
import url from 'node:url';

const HERE = path.dirname(url.fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const load = (dir) => import(url.pathToFileURL(path.join(path.resolve(dir), 'vendor/tessvm/runtime/cast.js')).href);
const A = await load(opt('base', path.join(HERE, '../ext')));
const B = await load(opt('opt', path.join(HERE, 'ext-0.3.64')));
const N = Number(opt('n', 20000000));

let seed = Number(opt('seed', 1)) | 0;
const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const int = (n) => Math.floor(rnd() * n);
const pickOf = (list) => list[int(list.length)];
const f64 = new Float64Array(1), u32 = new Uint32Array(f64.buffer);

const SPECIAL = [0, -0, 1, -1, 0.5, 0.1, 0.2, 0.3, 0.7, 1.005, 2.675, 1.45, 8.345, 0.125, 0.375, 1e-7, 1e-20, 1e-21, 1e21, 1e22, 2 ** 53, 2 ** 53 - 1, 2 ** 52 + 0.5,
    9007199254740993, 4503599627370496.5, Number.MAX_VALUE, Number.MIN_VALUE, Number.EPSILON, Infinity, -Infinity, NaN, 123456789.123456789, 0.000001, 999999.9999995, 0.045, 1.0000000000000002];
const GEN = [
    () => int(2001) - 1000,                                               // small integers
    () => (int(2) ? 1 : -1) * Math.floor(rnd() * 2 ** (int(60))),         // integers of every size
    () => (int(200001) - 100000) / 10 ** (1 + int(6)),                    // short decimals, as a quotient
    () => parseFloat(`${int(2) ? '-' : ''}${int(10 ** int(8))}.${String(int(10 ** (1 + int(9)))).padStart(1 + int(9), '0')}`),   // decimals as written
    () => parseFloat(`${int(1000)}.${Array.from({ length: 1 + int(20) }, () => int(10)).join('')}`),       // long tails
    () => parseFloat(`${int(100)}.${Array.from({ length: int(8) }, () => int(10)).join('')}5`),             // ends on a five
    () => (int(2001) - 1000) * pickOf([0.1, 0.01, 0.25, 0.5, 0.2, 0.05, 0.125, 1.5, 0.3, 0.001]),            // what a loop adding a step holds
    () => Math.sin(int(100000)) * 10 ** (int(12) - 4),                    // trigonometry at every scale
    () => (rnd() - 0.5) * 10 ** (int(40) - 20),                           // any magnitude
    () => { u32[0] = int(2 ** 32); u32[1] = int(2 ** 32); return f64[0]; },                                 // any bit pattern
    () => 2 ** (int(140) - 80) * (int(2) ? 1 : 1 + 2 ** -int(53)),        // powers of two and their neighbours
    () => 10 ** (int(50) - 25),
    () => pickOf(SPECIAL),
    () => (int(2001) - 1000) / pickOf([3, 7, 9, 11, 13, 60, 360]),        // quotients
];
// Half of what an operator sees is what another operator gave: results go back into the pool.
const pool = [];
const operand = () => (pool.length && rnd() < 0.3 ? pool[int(pool.length)] : pickOf(GEN)());

const show = (x) => (Object.is(x, -0) ? '-0' : typeof x === 'string' ? JSON.stringify(x) : String(x));
let bad = 0;
const report = (name, argv, x, y) => { bad += 1; if (bad <= 30) console.log(`DIFF ${name}(${argv.map(show).join(', ')}): ${show(x)} vs ${show(y)}`); };
const same = (name, argv) => { const x = A[name](...argv), y = B[name](...argv); if (!Object.is(x, y)) report(name, argv, x, y); return x; };
// 0.4: the operators a fast-path work gets instead (`cast.gridArithmetic`); they share the patched tail counting.
const GA = A.gridArithmetic ?? null, GB = B.gridArithmetic ?? null;
if ((GA === null) !== (GB === null)) throw new Error('gridArithmetic on one side only');
const sameGrid = (name, argv) => { const x = GA[name](...argv), y = GB[name](...argv); if (!Object.is(x, y)) report('gridArithmetic.' + name, argv, x, y); };

const t0 = performance.now();
for (let k = 0; k < N; k++) {
    const a = operand(), b = operand();
    const r = [same('addNum', [a, b]), same('subNum', [a, b]), same('mulNum', [a, b])];
    if (GA) { sameGrid('addNum', [a, b]); sameGrid('subNum', [a, b]); sameGrid('mulNum', [a, b]); }
    if ((k & 3) === 0) {
        same('mod', [a, b]);
        same('divNum', [a, b]);
        // the tails a compiler counts once for a literal
        const ta = rnd() < 0.5 ? -1 : A.decimals(a), tb = rnd() < 0.5 ? -1 : A.decimals(b);
        same('addNumWith', [a, b, ta, tb]); same('subNumWith', [a, b, ta, tb]); same('mulNumWith', [a, b, ta, tb]);
        same('decimals', [a]);
        const limit = 1 + int(21), abs = a < 0 ? -a : a;
        same('decimalsBelow', [abs, limit]);
    }
    if ((k & 15) === 0) {
        const s = rnd() < 0.5 ? String(a) : a, u = rnd() < 0.3 ? String(b) : rnd() < 0.1 ? pickOf(['', 'abc', ' 1', '1e3', '0x10', '007', '-', '.5', '5.', true, null, undefined]) : b;
        same('calcPlus', [s, u]);
        if (GA) sameGrid('calcPlus', [s, u]);
        if (B.onGrid) { const p = int(21); const x = A.fixed ? Number(a.toFixed(p)) : 0; if (isFinite(a) && !Object.is(B.onGrid(a, p), x)) report('onGrid', [a, p], x, B.onGrid(a, p)); }
    }
    if (pool.length < 4096) pool.push(r[int(3)]); else pool[int(4096)] = r[int(3)];
}
console.log(`${N} operand pairs, ${bad} differences, ${((performance.now() - t0) / 1000).toFixed(1)} s`);
process.exit(bad ? 1 : 0);
