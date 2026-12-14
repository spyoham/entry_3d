// Would another language be faster? The bench's loop (acc += a[i] * b[i] over 1024 numbers) as JavaScript,
// as WebAssembly and with SIMD, and what the accelerator's guard against endless loops costs.
//   node test/langbench.mjs [--browser]        (C for the same loop: test/langbench.c)
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

// The module of test/langbench.wat (mac: the same order of additions; macSimd: 8 partial sums), assembled with wabt.
const WASM = 'AGFzbQEAAAABCQFgBH9/f38BfAMDAgAABQMBAAEHFwMDbWVtAgADbWFjAAAHbWFjU2ltZAABCpsCAlUCAXwDfyACQQN0IQcCQANAIAYgA08NAUEAIQUCQANAIAUgB08NASAEIAAgBWorAwAgASAFaisDAKKgIQQgBUEIaiEFDAALCyAGQQFqIQYMAAsLIAQLwgECBHsFfyACQQN0IQoCQANAIAkgA08NAUEAIQgCQANAIAggCk8NASAAIAhqIQsgASAIaiEMIAQgC/0ABAAgDP0ABAD98gH98AEhBCAFIAv9AAQQIAz9AAQQ/fIB/fABIQUgBiAL/QAEICAM/QAEIP3yAf3wASEGIAcgC/0ABDAgDP0ABDD98gH98AEhByAIQcAAaiEIDAALCyAJQQFqIQkMAAsLIAQgBf3wASAGIAf98AH98AEhBCAE/SEAIAT9IQGgCw==';

/** Self-contained, so that it can be sent to a page. */
async function bench(WASM) {
    const N = 1024, ROUNDS = 100000;
    const out = [];
    const frac = (x) => x - Math.floor(x);
    const bytes = Uint8Array.from(atob(WASM), (c) => c.charCodeAt(0));
    const w = (await WebAssembly.instantiate(bytes)).instance.exports;
    const A = new Float64Array(w.mem.buffer, 1024, N), B = new Float64Array(w.mem.buffer, 1024 + 8 * N, N);
    for (let i = 1; i <= N; i++) { A[i - 1] = frac(i * 0.6180339887498949) * 1.37 - 0.68; B[i - 1] = frac(i * 0.4142135623730951) * 0.93 - 0.47; }
    const L2 = Array.from(A), L3 = Array.from(B);
    const time = (name, f) => {
        f(300); f(300); f(3000);
        let best = Infinity, value;
        for (let k = 0; k < 5; k++) { const t0 = performance.now(); value = f(ROUNDS); best = Math.min(best, performance.now() - t0); }
        out.push(name.padEnd(48) + (N * ROUNDS / best / 1000).toFixed(0).padStart(6) + ' M/s   sum ' + value);
    };
    // the loops as the accelerator's JS mode writes them
    const mac = 'G0 = (G0 + (((t0 = L2[i - 1]) !== undefined ? t0 : 0) * ((t1 = L3[i - 1]) !== undefined ? t1 : 0)));';
    const tail = 'if ((!true)) { break; } else { continue; }';
    const head = 'let spin = 0; const o_spin = () => {}; return function (rounds) { let t0, t1, i = 0, r = 0, G0 = 0, G3 = 3, G4 = 7, v = 0; const n = rounds * ' + N + ';';
    const guard = 'if ((++spin & 1048575) === 0) o_spin();';
    const list = (outer, inner) => head + ' r = 0; while (r < rounds) { ' + outer + ' i = 1; while (i <= ' + N + ') { ' + inner + ' ' + mac + ' i = (i + 1); ' + tail + ' } r = (r + 1); ' + tail + ' } return G0; };';
    const one = (loop) => head + ' ' + loop + ' return G0; };';
    const step = 'G0 = (G0 + (G3 * G4)); v = (v + 1); ' + tail;
    const cases = [
        ['list: JS, no guard', list('', '')],
        ['list: JS, guard in every round (as now)', list(guard, guard)],
        ['list: JS, guard in the outer loop only', list(guard, '')],
        ['list: JS, outer guard counts the inner rounds', list('if ((spin += ' + N + ') >= 1048576) { spin = 0; o_spin(); }', '')],
        ['list: JS, budget counted down in the condition', head + ' let SPIN = 1048576; r = 0; for (;;) { while (--SPIN !== 0 && r < rounds) { i = 1; for (;;) { while (--SPIN !== 0 && i <= ' + N + ') { ' + mac + ' i = (i + 1); ' + tail + ' } if (SPIN !== 0) break; SPIN = 1048576; o_spin(); } r = (r + 1); ' + tail + ' } if (SPIN !== 0) break; SPIN = 1048576; o_spin(); } return G0; };'],
        ['var: JS, no guard', one('while (v < n) { ' + step + ' }')],
        ['var: JS, guard in every round (as now)', one('while (v < n) { ' + guard + ' ' + step + ' }')],
        ['var: JS, cut into pieces by its index', one('while (v < n) { const end = n - v > 1048576 ? v + 1048576 : n; while (v < end) { ' + step + ' } o_spin(); }')],
    ];
    // eslint-disable-next-line no-new-func
    for (const [name, src] of cases.slice(0, 1)) time(name, new Function('L2', 'L3', src)(L2, L3));
    time('list: WebAssembly, same order of additions', (r) => w.mac(1024, 1024 + 8 * N, N, r));
    time('list: WebAssembly SIMD, 8 partial sums', (r) => w.macSimd(1024, 1024 + 8 * N, N, r));
    // eslint-disable-next-line no-new-func
    for (const [name, src] of cases.slice(1)) time(name, new Function('L2', 'L3', src)(L2, L3));
    return out;
}

if (process.argv.includes('--browser')) {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const require = createRequire(path.join(here, '../../../entry-vibe-coding/package.json'));
    const { chromium } = require('playwright');
    const browser = await chromium.launch();
    try {
        const page = await browser.newPage();
        await page.goto('about:blank');
        console.log('in', await page.evaluate(() => navigator.userAgent.match(/Chrome\/[\d.]+/)?.[0] ?? navigator.userAgent));
        // eslint-disable-next-line no-new-func
        console.log((await page.evaluate(({ src, WASM }) => new Function('return ' + src)()(WASM), { src: bench.toString(), WASM })).join('\n'));
    } finally {
        await browser.close();
    }
} else {
    console.log('in Node', process.version);
    console.log((await bench(WASM)).join('\n'));
}
