// The watch against a loop that never ends. A loop that gives up no frame (the "no delay" trick)
// counts its rounds, and every million rounds the clock is looked at: a work whose frame lasts
// longer than the limit is stopped there. Checked here: works that never end (or as good as never)
// are stopped soon after the limit, however the rounds are spread (one loop, loops in loops, a
// loop in a function that is called from a loop), and loops that do end give the right answer
// past a million rounds.
//   node test/spin.mjs
import * as b from './real/build.mjs';
import { seeded } from './harness.mjs';
import { Vm } from '../src/runtime.js';

const trick = () => b.waitUntil(b.not(b.continueRepeat())); // the round goes on at once, without a frame
const LIMIT = 300; // ms

/** [name, (project, x, i, j) => blocks of the script] */
const endless = [
    ['repeat forever', (p, x) => [b.forever([b.chgv(x, 1), trick()])]],
    ['repeat until, never true', (p, x) => [b.until(b.cmp(b.getv(x), 'LESS', 0), [b.chgv(x, 1), trick()])]],
    ['repeat 1e12', (p, x) => [b.repeat(1e12, [b.chgv(x, 1), trick()])]],
    ['100000 x 100000', (p, x) => [b.repeat(100000, [b.repeat(100000, [b.chgv(x, 1), trick()]), trick()])]],
    ['300 x 300 x 300 x 300', (p, x) => [b.repeat(300, [b.repeat(300, [b.repeat(300, [b.repeat(300, [b.chgv(x, 1), trick()]), trick()]), trick()]), trick()])]],
    ['forever around a loop to 1000', (p, x, i) => [b.forever([b.setv(i, 0), b.until(b.cmp(b.getv(i), 'GREATER_OR_EQUAL', 1000), [b.chgv(i, 1), b.chgv(x, 1), trick()]), trick()])]],
    ['forever calling a function that loops 1000 times', (p, x) => {
        const inner = p.func('inner', [], [], () => ({ body: [b.repeat(1000, [b.chgv(x, 1), trick()])] }));
        return [b.forever([inner(), trick()])];
    }],
    ['a function that loops forever', (p, x) => {
        const stuck = p.func('stuck', [], [], () => ({ body: [b.forever([b.chgv(x, 1), trick()])] }));
        return [stuck()];
    }],
    ['forever calling a value function that loops 700 times', (p, x, i) => {
        const f = p.func('count', ['n'], ['k'], ([n], [k]) => ({ body: [k.set(0), b.repeat(n(), [k.set(b.add(k.get(), 1)), trick()])], result: k.get() }));
        return [b.forever([b.setv(i, f(700)), b.chgv(x, 1), trick()])];
    }],
];
const ending = [
    ['sum of 1..3000000', 4500001500000, (p, x, i) => [b.until(b.cmp(b.getv(i), 'GREATER_OR_EQUAL', 3000000), [b.chgv(i, 1), b.chgv(x, b.getv(i)), trick()])]],
    ['2500000 rounds counted', 2500000, (p, x) => [b.repeat(2500000, [b.chgv(x, 1), trick()])]],
    ['left in round 1500000', 1500000, (p, x) => [b.forever([b.chgv(x, 1), b.iff(b.cmp(b.getv(x), 'GREATER_OR_EQUAL', 1500000), [b.stopRepeat()]), trick()])]],
    ['3000 x (left in round 500)', 1497000, (p, x, i, j) => [b.repeat(3000, [b.setv(j, 0),
        b.repeat(3000, [b.chgv(j, 1), b.iff(b.cmp(b.getv(j), 'GREATER_OR_EQUAL', 500), [b.stopRepeat()]), b.chgv(x, 1), trick()]), trick()])]],
    ['1500 x 1500 x 2', 4500000, (p, x) => [b.repeat(1500, [b.repeat(1500, [b.repeat(2, [b.chgv(x, 1), trick()]), trick()]), trick()])]],
    ['a function looping 1200 times, called 2500 times', 3000000, (p, x) => {
        const inner = p.func('inner', [], [], () => ({ body: [b.repeat(1200, [b.chgv(x, 1), trick()])] }));
        return [b.repeat(2500, [inner(), trick()])];
    }],
];

function build(make) {
    const p = new b.Project('spin');
    const x = p.variable('x', 0);
    const i = p.variable('i', 0);
    const j = p.variable('j', 0);
    const done = p.variable('done', 0);
    p.object('main', [b.onStart(...make(p, x, i, j), b.setv(done, 1))]);
    return p.json();
}
function run(project, opts) {
    const vm = new Vm(JSON.parse(JSON.stringify(project)), { clock: 'frame', random: seeded(3), ...opts });
    const at = (name) => vm.model.globals.findIndex((v) => v.name === name);
    vm.start();
    const t0 = performance.now();
    for (let f = 0; f < 50 && vm.globalGet[at('done')]() !== 1 && !vm.errors.length; f++) vm.tick();
    return { ms: performance.now() - t0, done: vm.globalGet[at('done')]() === 1, x: vm.globalGet[at('x')](), error: vm.errors[0]?.message ?? '' };
}

let bad = 0;
const fail = (text) => { bad++; console.log('FAIL', text); };
const settings = [];
for (const mode of ['entry', 'js']) for (const promote of [true, false]) for (const tessvm of [false, true]) settings.push({ mode, promote, tessvm });
for (const s of settings) {
    const tag = `[${s.mode}${s.promote ? '' : ', no promote'}${s.tessvm ? ', tessvm' : ''}]`;
    let slowest = 0;
    for (const [name, make] of endless) {
        const r = run(build(make), { ...s, spinLimit: LIMIT });
        slowest = Math.max(slowest, r.ms);
        if (!r.error.includes('끝나지 않습니다')) fail(`${tag} ${name}: not stopped (${r.ms.toFixed(0)} ms, done ${r.done}, error ${JSON.stringify(r.error)})`);
        else if (r.ms < LIMIT || r.ms > LIMIT + 1500) fail(`${tag} ${name}: stopped after ${r.ms.toFixed(0)} ms (limit ${LIMIT})`);
    }
    for (const [name, want, make] of ending) {
        const r = run(build(make), s);
        if (r.error || !r.done || r.x !== want) fail(`${tag} ${name}: ${r.x} (expected ${want}), done ${r.done}, error ${JSON.stringify(r.error)}`);
    }
    console.log(`${tag} ${endless.length} endless works stopped (the slowest after ${slowest.toFixed(0)} ms, limit ${LIMIT}), ${ending.length} ending works right`);
}
console.log(bad ? `${bad} failed` : 'all ok');
process.exit(bad ? 1 : 0);
