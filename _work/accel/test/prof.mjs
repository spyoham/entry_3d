// Where the arithmetic of the Entry-exact mode goes: runs works for some frames and counts, for
// every call of a kernel of exact.js, what kind of operands it got.
//   node test/prof.mjs [--frames 150] [--tessvm | --entry] 작품.ent …   (tessvm setting: auto, as in the player)
// Per work: script time in both modes, kernel calls per operation, and the share of each class:
//   int    both operands are integers (the compiled code's own integer path did not take them:
//          past 32 bits, or a quotient that is no integer)
//   unit   one operand is 0, 1 or -1 (an operation that changes nothing, or a negation)
//   short  both have at most six decimals (worked out as integers)
//   long   anything else (the distance to the shortest decimal has to be worked out)
import path from 'node:path';
import { loadProject, seeded } from './harness.mjs';
import { Vm } from '../src/runtime.js';
import * as X from '../src/exact.js';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const frames = Number(opt('frames', 150));
const tess = args.includes('--tessvm') ? true : args.includes('--entry') ? false : 'auto'; // as the player has it: on for a work that carries $TESSVM
const files = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1] === '--frames'));

const isShort = (x) => { const t = x * 1e6; return Math.round(t) / 1e6 === x && Math.abs(t) < 2e15; };
function classOf(a, b) {
    const ai = Number.isInteger(a);
    const bi = Number.isInteger(b);
    if (a === 0 || b === 0 || a === 1 || b === 1 || a === -1 || b === -1) return 'unit';
    if (ai && bi) return 'int';
    if (isShort(a) && isShort(b)) return 'short';
    return 'long';
}
function counting() {
    const count = {};
    const wrap = (name, fn) => () => {
        const key = name + ' ' + classOf(X.S[0] || 0, X.S[1] || 0);
        count[key] = (count[key] ?? 0) + 1;
        fn();
    };
    return { count, X: { ...X, addS: wrap('add', X.addS), subS: wrap('sub', X.subS), mulS: wrap('mul', X.mulS), divS: wrap('div', X.divS) } };
}
function run(project, opts) {
    const vm = new Vm(JSON.parse(JSON.stringify(project)), { clock: 'frame', random: seeded(7), tessvm: tess, ...opts });
    vm.start();
    let ms = 0;
    for (let f = 0; f < frames && vm.running && !vm.errors.length; f++) {
        const t0 = performance.now();
        vm.tick();
        ms += performance.now() - t0;
    }
    return { ms, vm };
}
for (const file of files) {
    const project = await loadProject(file);
    const best = (opts) => Math.min(run(project, opts).ms, run(project, opts).ms, run(project, opts).ms);
    const entry = best({ mode: 'entry' });
    const js = best({ mode: 'js' });
    const c = counting();
    const slowBefore = X.stats.slow;
    const { vm } = run(project, { mode: 'entry', X: c.X });
    const total = Object.values(c.count).reduce((a, b) => a + b, 0);
    console.log(`${path.basename(file)}: entry ${entry.toFixed(0)} ms, js ${js.toFixed(0)} ms, ${total} kernel calls (${(total / frames / 1000).toFixed(1)}k a frame), BigInt ${X.stats.slow - slowBefore}${vm.errors.length ? ' ERROR ' + vm.errors[0].message : ''}`);
    const rows = Object.entries(c.count).sort((a, b) => b[1] - a[1]);
    console.log('   ' + rows.map(([k, n]) => `${k} ${(100 * n / total).toFixed(1)}%`).join(', '));
}
