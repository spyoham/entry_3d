// Runs a work twice in mode 'entry': as the accelerator runs it (the shortcuts of the compiled code
// and the fast kernels), and with every sum, product and quotient done by bignumber.js itself, and
// compares every variable, list and object after each frame.
//   node test/selfcheck.mjs files... [--frames 120] [--tessvm | --entry]
// --tessvm, --entry: with tessvm's ways for every work, or for none (otherwise as the player decides).
import path from 'node:path';
import { loadProject, seeded, snapshot } from './harness.mjs';
import { makeOracle } from './oracle.mjs';
import { Vm } from '../src/runtime.js';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const frames = Number(opt('frames', 120));
const files = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1] === '--frames'));
const tessvm = args.includes('--tessvm') ? true : args.includes('--entry') ? false : 'auto';
const oracle = makeOracle();
let bad = 0;
for (const file of files) {
    const project = await loadProject(file);
    const fast = new Vm(project, { clock: 'frame', random: seeded(3), tessvm });
    const slow = new Vm(project, { clock: 'frame', random: seeded(3), tessvm, X: oracle, kernelsOnly: true });
    fast.start();
    slow.start();
    let report = null;
    let tf = 0;
    let ts = 0;
    for (let f = 1; f <= frames && !report; f++) {
        let t0 = performance.now();
        fast.tick();
        tf += performance.now() - t0;
        t0 = performance.now();
        slow.tick();
        ts += performance.now() - t0;
        const a = snapshot(fast);
        const b = snapshot(slow);
        for (const k of Object.keys(a)) {
            const x = a[k];
            const y = b[k];
            if (Array.isArray(x)) {
                if (x.length !== y.length) { report = `frame ${f}: ${k} length ${x.length} vs ${y.length}`; break; }
                for (let i = 0; i < x.length; i++) if (!Object.is(x[i], y[i]) && String(x[i]) !== String(y[i])) { report = `frame ${f}: ${k}[${i + 1}] ${x[i]} vs ${y[i]}`; break; }
                if (report) break;
            } else if (!Object.is(x, y) && String(x) !== String(y)) { report = `frame ${f}: ${k} ${x} vs ${y}`; break; }
        }
        for (let i = 0; i < fast.targets.length && !report; i++) {
            const p = fast.targets[i].entity;
            const q = slow.targets[i].entity;
            for (const key of ['x', 'y', 'rotation', 'direction', 'scaleX', 'scaleY', 'text']) {
                if (!Object.is(p[key], q[key]) && String(p[key]) !== String(q[key])) { report = `frame ${f}: ${fast.targets[i].name}.${key} ${p[key]} vs ${q[key]}`; break; }
            }
        }
        if (fast.errors.length || slow.errors.length) { if (fast.errors.length !== slow.errors.length) report = `errors ${JSON.stringify(fast.errors[0] ?? slow.errors[0]).slice(0, 200)}`; break; }
    }
    if (report) bad++;
    console.log(`${report ? 'DIFF' : 'same'} ${path.basename(file)}${report ? ': ' + report : ''} [${tf.toFixed(0)} ms vs bignumber ${ts.toFixed(0)} ms]`);
}
console.log(bad ? `${bad} different` : 'all the same');
process.exit(bad ? 1 : 0);
