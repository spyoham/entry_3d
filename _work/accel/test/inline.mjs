// The arithmetic the compiled code does itself in mode 'entry' (32-bit integers, quotients of
// integers, times a power of two, 0 - x, ...) against bignumber.js: one work is run as the
// accelerator runs it and once more with every operation done by bignumber.js (kernelsOnly), and
// every result has to be the same number, the sign of a zero included.
//   node test/inline.mjs [--seed 1] [--n 3000]
import * as b from './real/build.mjs';
import { seeded } from './harness.mjs';
import { makeOracle } from './oracle.mjs';
import { Vm } from '../src/runtime.js';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? Number(args[i + 1]) : d; };
const rnd = seeded(opt('seed', 1));
const N = opt('n', 3000);
const ri = (n) => Math.floor(rnd() * n);
const sign = () => (rnd() < 0.5 ? -1 : 1);

/* ---------------------------------------------------------------------------- operands --- */

const xs = [0, 1, -1, 2, -2, 3, 49, 50, 51, 100, 0.5, -0.5, 0.1, 0.25, 1e-7, 123.456, 2147483647, -2147483648, 2147483648, 4294967296,
    9007199254740991, 9007199254740992, -9007199254740993, 1e21, 1.5e300, 1.7976931348623157e308, 8.98846567431158e307,
    5e-324, -5e-324, 1e-310, 2.2250738585072014e-308, 2.225073858507201e-308, 4.4501477170144023e-308, 3e-308, 1e-300, 1e-290,
    0.30000000000000004, 1 / 3, Math.PI, Math.SQRT2, 2 ** -20, 2 ** -60, 2 ** 40, 2 ** 60];
while (xs.length < N) {
    const kind = ri(9);
    if (kind === 0) xs.push(sign() * ri(200));
    else if (kind === 1) xs.push(sign() * ri(2 ** 31));
    else if (kind === 2) xs.push(sign() * Math.floor(rnd() * 2 ** (32 + ri(30))));
    else if (kind === 3) xs.push(sign() * Math.round(rnd() * 1e6) / 10 ** ri(7));
    else if (kind === 4) xs.push(sign() * rnd() * 10 ** (ri(40) - 20));
    else if (kind === 5) xs.push(sign() * rnd() * 10 ** (ri(600) - 300));
    else if (kind === 6) xs.push(sign() * rnd() * 2 ** -(1010 + ri(64))); // around the smallest normal numbers
    else if (kind === 7) xs.push(sign() * 2 ** (ri(120) - 60));
    else xs.push(Math.sin(ri(100000)) * (1 + ri(1000)));
}
// pairs of integers: any, and with the quotient around the limit of the shortcut (4e-4 * |b|)
const as = [];
const bs = [];
for (let i = 0; i < N; i++) {
    const kind = ri(6);
    let p;
    let q;
    if (kind === 0) { p = sign() * ri(2 ** 31); q = sign() * (1 + ri(2 ** 31 - 1)); }
    else if (kind === 1) { p = sign() * ri(100000); q = sign() * (1 + ri(1000)); }
    else if (kind === 2) { q = sign() * (50 + ri(2300000)); p = sign() * Math.round(4e-4 * q * q * (0.5 + rnd() * 1.5)); }
    else if (kind === 3) { q = sign() * (50 + ri(5000)); p = sign() * Math.round(4e-4 * q * q + ri(5) - 2); }
    else if (kind === 4) { q = sign() * (1 + ri(60)); p = sign() * ri(1000); }
    else { q = sign() * (1 + ri(2 ** 20)); p = q * (ri(2001) - 1000) + (rnd() < 0.5 ? 0 : ri(3)); }
    if ((p | 0) !== p) p = 2147483647;
    as.push(p);
    bs.push(q);
}

/* -------------------------------------------------------------------------------- work --- */

const MULS = [0, 1, -1, 2, -2, 4, 16, 1024, -65536, 2 ** 31, 2 ** 40, 2 ** 53, 2 ** 54, 2 ** 60, 0.5, -0.25, 2 ** -10, 2 ** -20, 2 ** -22, 2 ** -24, -(2 ** -60), 3, 0.1, 300];
const DIVS = [1, 2, 3, 7, 16, 49, 50, 51, -3, -51, 300, 1000, 7919, 65537, 2147483647, -1638400, 0.5, 4294967296];
const ADDS = [0, 1, -1, 0.5, 2147483647];
const forms = [];
for (const k of MULS) forms.push([`x * ${k}`, (x) => b.mul(x(), k)], [`${k} * x`, (x) => b.mul(k, x())]);
for (const k of DIVS) forms.push([`x / ${k}`, (x) => b.div(x(), k)], [`${k} / x`, (x) => b.div(k, x())]);
for (const k of ADDS) forms.push([`x + ${k}`, (x) => b.add(x(), k)], [`x - ${k}`, (x) => b.sub(x(), k)], [`${k} - x`, (x) => b.sub(k, x())], [`${k} + x`, (x) => b.add(k, x())]);
forms.push(['x * x', (x) => b.mul(x(), x())], ['x / x', (x) => b.div(x(), x())], ['x - x', (x) => b.sub(x(), x())], ['x', (x) => b.sub(b.sub(0, x()), 0)]);
const pairForms = [['a + b', b.add], ['a - b', b.sub], ['a * b', b.mul], ['a / b', b.div], ['b / a', (p, q) => b.div(q, p)]];

const p = new b.Project('inline');
const out = p.list('out');
const out2 = p.list('out2');
const lx = p.list('xs', xs);
const la = p.list('as', as);
const lb = p.list('bs', bs);
const i = p.variable('i', 0);
const done = p.variable('done', 0);
const one = p.func('one', ['x'], [], ([x]) => ({ body: forms.map(([, make]) => b.push(out, make(x))) }));
const two = p.func('two', ['a', 'b'], [], ([pa, pb]) => ({ body: pairForms.map(([, make]) => b.push(out2, make(pa(), pb()))) }));
// values that only arithmetic makes: -0, the infinities, NaN
const SPECIAL = [['-0', () => b.mul(0, -1)], ['Infinity', () => b.div(1, 0)], ['-Infinity', () => b.div(-1, 0)], ['NaN', () => b.math(-1, 'root')]];
const all = p.func('all', [], [], () => ({ body: [
    ...SPECIAL.map(([, make]) => one(make())),
    b.setv(i, 0),
    b.repeat(b.len(lx), [b.chgv(i, 1), one(b.sub(b.item(lx, b.getv(i)), 0))]),
    b.setv(i, 0),
    b.repeat(b.len(la), [b.chgv(i, 1), two(b.sub(b.item(la, b.getv(i)), 0), b.sub(b.item(lb, b.getv(i)), 0))]),
] }));
p.object('main', [b.onStart(all(), b.setv(done, 1))]);
const project = p.json();

/* --------------------------------------------------------------------------------- run --- */

function run(opts) {
    const vm = new Vm(JSON.parse(JSON.stringify(project)), { clock: 'frame', random: seeded(3), ...opts });
    vm.start();
    const at = (name) => vm.model.globals.findIndex((v) => v.name === name);
    const list = (name) => vm.lists[vm.model.lists.findIndex((v) => v.name === name)];
    for (let f = 0; f < 20000 && vm.globalGet[at('done')]() !== 1 && !vm.errors.length; f++) vm.tick();
    if (vm.errors.length) throw new Error('script error: ' + JSON.stringify(vm.errors[0]).slice(0, 300));
    if (vm.globalGet[at('done')]() !== 1) throw new Error('the work did not finish');
    return { out: list('out').slice(), out2: list('out2').slice() };
}
const show = (v) => (Object.is(v, -0) ? '-0' : String(v));
const fast = run({});
const slow = run({ X: makeOracle(), kernelsOnly: true });
let bad = 0;
const operands = [...SPECIAL.map(([name]) => name), ...xs.map(show)];
if (fast.out.length !== operands.length * forms.length || slow.out.length !== fast.out.length) throw new Error(`lengths ${fast.out.length}, ${slow.out.length}, expected ${operands.length * forms.length}`);
for (let k = 0; k < fast.out.length; k++) {
    if (Object.is(fast.out[k], slow.out[k])) continue;
    if (bad++ < 30) console.log(`x = ${operands[Math.floor(k / forms.length)]}: ${forms[k % forms.length][0]} = ${show(fast.out[k])}, bignumber ${show(slow.out[k])}`);
}
if (fast.out2.length !== as.length * pairForms.length || slow.out2.length !== fast.out2.length) throw new Error(`lengths ${fast.out2.length}, ${slow.out2.length}`);
for (let k = 0; k < fast.out2.length; k++) {
    if (Object.is(fast.out2[k], slow.out2[k])) continue;
    const at = Math.floor(k / pairForms.length);
    if (bad++ < 30) console.log(`a = ${as[at]}, b = ${bs[at]}: ${pairForms[k % pairForms.length][0]} = ${show(fast.out2[k])}, bignumber ${show(slow.out2[k])}`);
}
console.log(`inline: ${fast.out.length + fast.out2.length} results (${operands.length} operands in ${forms.length} forms, ${as.length} pairs in ${pairForms.length}), different ${bad}`);
process.exit(bad ? 1 : 0);
