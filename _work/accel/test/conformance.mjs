// Conformance with the real Entry engine: test works are run on Entry itself (headless Chromium)
// and on the accelerator in mode 'entry', and every variable and list is compared.
//   node test/conformance.mjs [--types] [--only name,group,...] [--from name] [--part 1/4] [--show] [--values] [--headed] [--node]
// --part 1/4: every fourth work (four of these side by side take a quarter of the time).
// The accelerator runs in a page of the same browser as Entry (--node: here in Node, where sin and
// cos of some angles differ from Chromium's in the last digit).
import { openRealEntry } from './real/entry.mjs';
import * as b from './real/build.mjs';
import { openMine, runInNode } from './real/mine.mjs';

const args = process.argv.slice(2);
const only = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : null; // names or groups, comma separated
const from = args.includes('--from') ? args[args.indexOf('--from') + 1] : null;
const [part, parts] = args.includes('--part') ? args[args.indexOf('--part') + 1].split('/').map(Number) : [1, 1];
const show = args.includes('--show');
const times = args.includes('--times'); // how long every case took
const values = args.includes('--values'); // print every value of the lists compared
const { Project, n, s } = b;

/* ----------------------------------------------------------------------------- cases --- */

const NUMS = [0, 1, -1, 2, 3, 7, 10, 100, 0.1, 0.2, 0.3, 0.5, 1.5, 2.5, -0.5, 0.01, 1e21, 123456789, 0.000001, 1e-7, 33.333,
    2147483648, 4294967296, 9007199254740992, 1.7976931348623157e308, 12345.678, 0.007, -7.25];
const TEXTS = ['', 'abc', '10', '010', '1.50', ' 5', '5 ', '1e3', '-0', '0x10', 'Infinity', 'NaN', 'true', '3.0', '.5', '5.', '-', 'A1'];
const LONG = () => [b.div(1, 3), b.math(2, 'root'), b.math(10, 'sin'), b.div(22, 7), b.mul(0.1, 0.1), b.add(0.1, 0.2)];
const literals = () => [...NUMS.map((v) => [String(v), () => n(v)]), ...TEXTS.map((v) => [JSON.stringify(v), () => s(v)]),
    ...LONG().map((blk, i) => [`long${i}`, () => LONG()[i]])];

const cases = [];
// Entry warns (slowly) about long lists, so a sweep is cut into works of CHUNK values each.
const CHUNK = 1500;
function sweep(name, build) {
    const items = [];
    build(null, (label, value) => items.push([label, value]));
    for (let at = 0, part = 1; at < items.length; at += CHUNK, part++) {
        const slice = items.slice(at, at + CHUNK);
        cases.push({ name: items.length > CHUNK ? `${name}-${part}` : name, group: name, ticks: 3, make() {
            const p = new Project(name);
            const out = p.list('out');
            p.object('main', [b.onStart(...slice.map(([, value]) => b.push(out, value)))]);
            return { project: p.json(), labels: { out: slice.map(([label]) => label) } };
        } });
    }
}

sweep('arith', (p, put) => {
    for (const [la, a] of literals()) for (const [lb, bb] of literals()) {
        for (const op of ['PLUS', 'MINUS', 'MULTI', 'DIVIDE']) put(`${la} ${op} ${lb}`, b.calc(a(), op, bb()));
    }
});
sweep('compare', (p, put) => {
    for (const [la, a] of literals()) for (const [lb, bb] of literals()) {
        for (const op of ['EQUAL', 'NOT_EQUAL', 'GREATER', 'LESS', 'GREATER_OR_EQUAL', 'LESS_OR_EQUAL']) put(`${la} ${op} ${lb}`, b.cmp(a(), op, bb()));
    }
});
sweep('quotient-mod-join', (p, put) => {
    for (const [la, a] of literals()) for (const [lb, bb] of literals()) {
        put(`${la} QUOTIENT ${lb}`, b.qm(a(), bb(), 'QUOTIENT'));
        put(`${la} MOD ${lb}`, b.qm(a(), bb(), 'MOD'));
        put(`${la} join ${lb}`, b.join(a(), bb()));
    }
});
sweep('unary', (p, put) => {
    for (const [la, a] of literals()) {
        for (const op of ['square', 'root', 'sin', 'cos', 'tan', 'atan_radian', 'log', 'ln', 'unnatural', 'floor', 'ceil', 'round', 'abs', 'sign', 'asin']) {
            put(`${op} ${la}`, b.math(a(), op));
        }
        put(`len ${la}`, b.strlen(a()));
        put(`reverse ${la}`, b.reverse(a()));
        put(`upper ${la}`, b.changeCase(a(), 'toUpperCase'));
        for (const t of ['number', 'en', 'ko']) put(`is ${t} ${la}`, b.isType(a(), t));
        put(`not ${la}`, b.not(a()));
        put(`and ${la}`, b.and(a(), b.T()));
        put(`or ${la}`, b.or(a(), b.F()));
        put(`count 1 in ${la}`, b.count(a(), '1'));
        put(`indexOf 5 in ${la}`, b.indexOf(a(), '5'));
        put(`replace 0 in ${la}`, b.replace(a(), '0', 'zz'));
    }
    for (const v of [0, 30, 45, 60, 90, 120, 180, 270, 360, 390, 720, -30, -90, 450, 89.99999, 1e10, 90.5]) {
        for (const op of ['sin', 'cos', 'tan']) put(`${op} ${v}`, b.math(v, op));
    }
    for (const v of [-1, -0.5, 0, 0.5, 1, 0.3]) for (const op of ['asin_radian', 'acos_radian']) put(`${op} ${v}`, b.math(v, op));
    for (const v of [0, 1, 2, 5, 10, 20, 25, 170]) put(`factorial ${v}`, b.math(v, 'factorial'));
    for (const v of [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5, 2.4999, -2.5001, 1e15 + 0.5]) for (const op of ['round', 'floor', 'ceil', 'unnatural']) put(`${op} ${v}`, b.math(v, op));
    const text = 'Hello, 엔트리 World 12345';
    for (let i = 1; i <= text.length; i += 3) put(`charAt ${i}`, b.charAt(text, i));
    for (const [i, j] of [[1, 1], [1, 5], [5, 1], [3, 9], [9, 3], [20, 21]]) put(`substr ${i} ${j}`, b.substr(text, i, j));
    put('substr text index', b.substr(text, '2', '4'));
});
/* The same with operands the compiler cannot see: they sit in a list and are fetched while the
   work runs. `values`: the list as the project file holds it; two booleans are added at run time. */
function dynamic(name, values, exprs, opts = {}) {
    const all = opts.booleans ? [...values, true, false] : values;
    const n = all.length;
    const m = opts.single ? 1 : n; // single: the expressions only use the first operand
    const per = opts.per ?? Math.max(1, Math.floor(2600 / (n * m)));
    for (let at = 0, part = 1; at < exprs.length; at += per, part++) {
        const slice = exprs.slice(at, at + per);
        cases.push({ name: `${name}-${slice.map((e) => e[0]).join('+')}`, group: name, ticks: 3, make() {
            const p = new Project(name);
            const out = p.list('out');
            const vals = p.list('vals', values);
            const i = p.variable('i', 1);
            const j = p.variable('j', 1);
            const x = () => b.item(vals, b.getv(i));
            const y = () => b.item(vals, b.getv(j));
            const body = [];
            if (opts.booleans) body.push(b.push(vals, b.cmp(1, 'LESS', 2)), b.push(vals, b.cmp(2, 'LESS', 1)));
            const inner = [];
            for (const [, make] of slice) inner.push(...make(x, y, (v) => b.push(out, v), p));
            body.push(b.repeat(n, [b.setv(j, 1), b.repeat(m, [...inner, b.chgv(j, 1), trick()]), b.chgv(i, 1), trick()]));
            p.object('main', [b.onStart(...body)]);
            const labels = [];
            for (const va of all) for (const vb of opts.single ? [all[0]] : all) for (const [label, , count = 1] of slice) {
                for (let k = 0; k < count; k++) labels.push(`${JSON.stringify(va)} ${label} ${JSON.stringify(vb)}`);
            }
            return { project: p.json(), labels: { out: labels } };
        } });
    }
}
const MIXED = [0, 1, -1, 2, 3, 10, 0.1, 0.2, 0.3, 1.5, -0.5, 1e21, 0.000001, 1e-7, 33.333, 4294967296, 1 / 3, Math.SQRT2, 0.1 * 0.1, 0.1 + 0.2,
    '', 'abc', '10', '010', '1.50', ' 5', '1e3', '-0', '0x10', 'Infinity', 'NaN', 'true', '3.0', '.5', '5.', '0', '0.0', ' '];
const FLOATS = [0, 1, -1, 2, 3, 7, 10, 100, 0.1, 0.2, 0.3, 0.5, 1.5, 2.5, -0.5, 0.01, 1e21, 123456789, 0.000001, 1e-7, 33.333, 2147483648,
    4294967296, 9007199254740992, 1.7976931348623157e308, 12345.678, 0.007, -7.25, 1 / 3, Math.SQRT2, Math.sin(1), 22 / 7, 0.1 * 0.1, 0.1 + 0.2, 5e-324, 1e-300, 1e15 + 0.5];
const INTS = [0, 1, -1, 2, 3, 7, 10, 100, -100, 255, 256, 1000, 46340, 46341, 65535, 65536, 1000000, 123456789, 2147483647, -2147483648, -2147483647, 1073741824, 99999, -99999];
const ARITH = [
    ['PLUS', (x, y, put) => [put(b.add(x(), y()))]],
    ['MINUS', (x, y, put) => [put(b.sub(x(), y()))]],
    ['MULTI', (x, y, put) => [put(b.mul(x(), y()))]],
    ['DIVIDE', (x, y, put) => [put(b.div(x(), y()))]],
    ['QUOTIENT', (x, y, put) => [put(b.qm(x(), y(), 'QUOTIENT'))]],
    ['MOD', (x, y, put) => [put(b.qm(x(), y(), 'MOD'))]],
    ['join', (x, y, put) => [put(b.join(x(), y()))]],
    ['chain', (x, y, put) => [put(b.add(b.mul(x(), y()), b.sub(x(), y())))]],
    ['change', (x, y, put, p) => { const v = p.variable('v'); return [b.setv(v, x()), b.chgv(v, y()), put(b.getv(v)), put(b.mul(b.getv(v), 2))]; }, 2],
    ['legacy plus', (x, y, put) => [put(b.B('calc_plus', [x(), null, y()]))]],
    ['legacy minus', (x, y, put) => [put(b.B('calc_minus', [x(), null, y()]))]],
    ['legacy times', (x, y, put) => [put(b.B('calc_times', [x(), null, y()]))]],
    ['legacy divide', (x, y, put) => [put(b.B('calc_divide', [x(), null, y()]))]],
    ['legacy mod', (x, y, put) => [put(b.B('calc_mod', [x(), null, y()]))]],
    ['legacy share', (x, y, put) => [put(b.B('calc_share', [x(), null, y()]))]],
];
const LOGIC = [
    ['EQUAL', (x, y, put) => [put(b.cmp(x(), 'EQUAL', y()))]],
    ['NOT_EQUAL', (x, y, put) => [put(b.cmp(x(), 'NOT_EQUAL', y()))]],
    ['GREATER', (x, y, put) => [put(b.cmp(x(), 'GREATER', y()))]],
    ['LESS', (x, y, put) => [put(b.cmp(x(), 'LESS', y()))]],
    ['GREATER_OR_EQUAL', (x, y, put) => [put(b.cmp(x(), 'GREATER_OR_EQUAL', y()))]],
    ['LESS_OR_EQUAL', (x, y, put) => [put(b.cmp(x(), 'LESS_OR_EQUAL', y()))]],
    ['and', (x, y, put) => [put(b.and(x(), y()))]],
    ['or', (x, y, put) => [put(b.or(x(), y()))]],
    ['if-and', (x, y, put) => [b.ifelse(b.and(x(), y()), [put(1)], [put(0)])]],
    ['if-or-not', (x, y, put) => [b.ifelse(b.or(b.not(x()), y()), [put(1)], [put(0)])]],
    ['legacy equal', (x, y, put) => [put(b.B('boolean_equal', [x(), null, y()]))]],
    ['legacy bigger', (x, y, put) => [put(b.B('boolean_bigger', [x(), null, y()]))]],
    ['legacy smaller', (x, y, put) => [put(b.B('boolean_smaller', [x(), null, y()]))]],
    ['legacy and', (x, y, put) => [put(b.B('boolean_and', [x(), null, y()]))]],
    ['legacy or', (x, y, put) => [put(b.B('boolean_or', [x(), null, y()]))]],
    ['has', (x, y, put, p) => { const l = p.list('pair', [0]); return [b.put(l, 1, x()), put(b.has(l, y()))]; }],
];
const within = (x) => b.add(b.qm(b.math(b.math(x(), 'abs'), 'floor'), 5, 'MOD'), 1); // 1..5 whatever x is
const UNARY = ['square', 'root', 'sin', 'cos', 'tan', 'asin_radian', 'acos_radian', 'atan_radian', 'log', 'ln', 'unnatural', 'floor', 'ceil', 'round', 'abs', 'sign']
    .map((op) => [op, (x, y, put) => (/^a(sin|cos)_/.test(op)
        // outside -1..1 these are an error in Entry (the work stops); the accelerator gives NaN and goes on
        ? [b.ifelse(b.and(b.cmp(x(), 'LESS_OR_EQUAL', 1), b.cmp(x(), 'GREATER_OR_EQUAL', -1)), [put(b.math(x(), op))], [put(b.math(b.math(x(), 'sin'), op))])]
        : [put(b.math(x(), op))])])
    .concat([
        ['len', (x, y, put) => [put(b.strlen(x()))]],
        ['is-number', (x, y, put) => [put(b.isType(x(), 'number'))]],
        ['not', (x, y, put) => [put(b.not(x()))]],
        ['to-text', (x, y, put) => [put(b.B('get_boolean_value', [x()]))]],
        ['if', (x, y, put) => [b.ifelse(x(), [put(1)], [put(0)])]],
        // (an index outside the text or the list is an error in Entry, which stops the work; the accelerator goes on)
        ['charAt', (x, y, put) => [put(b.charAt('abcdefgh', within(x)))]],
        ['substr', (x, y, put) => [put(b.substr('abcdefgh', within(x), 7))]],
        ['item', (x, y, put, p) => [put(b.item(p.variables.find((v) => v.name === 'vals').id, within(x)))]],
    ]);
dynamic('dyn-mixed', MIXED, ARITH, { booleans: true });
dynamic('dyn-mixed-logic', MIXED, LOGIC, { booleans: true });
dynamic('dyn-float', FLOATS, ARITH);
dynamic('dyn-float-logic', FLOATS, LOGIC);
dynamic('dyn-int', INTS, ARITH);
dynamic('dyn-int-logic', INTS, LOGIC);
dynamic('dyn-mixed-unary', MIXED, UNARY, { booleans: true, single: true, per: 3 });
dynamic('dyn-float-unary', FLOATS, UNARY, { single: true, per: 3 });
dynamic('dyn-int-unary', INTS, UNARY, { single: true, per: 3 });
// One operand a constant: the compiled code settles some of these itself, without the arithmetic
// kernels (times 0, 1 or a power of two, 0 - x, an integer divided by an integer).
const CONSTS = [0, 1, -1, 2, -2, 4, 1024, 65536, 0.5, -0.25, 1099511627776, 1152921504606846976, 8.673617379884035e-19, 3, 7, 49, 50, 51, 300, 7919, 2147483647];
dynamic('dyn-const', [...FLOATS, ...INTS, 2.2250738585072014e-308, 1e-310, 3e-308, -0.1, 400, 859000, 1000003, -1e-7, 6.02e23],
    CONSTS.map((k) => [`with ${k}:`, (x, y, put) => [put(b.mul(x(), k)), put(b.mul(k, x())), put(b.div(x(), k)), put(b.div(k, x())), put(b.sub(k, x())),
        put(b.sub(x(), k)), put(b.add(x(), k))], 7]), { single: true, per: 3 });
dynamic('dyn-factorial',[0, 1, 2, 3, 5, 10, 12, 13, 20, 21, 22, 25, 100, 170, 171, '3', '10'], [['factorial', (x, y, put) => [put(b.math(x(), 'factorial'))]]], { single: true });

/* Random numbers of every size, the way a simulation makes them. */
function randomValues(count, seed) {
    let state = seed >>> 0;
    const next = () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const out = [];
    for (let i = 0; i < count; i++) {
        const kind = i % 6;
        const sign = next() < 0.4 ? -1 : 1;
        let v;
        if (kind === 0) v = next() * 2 - 1;                                   // -1..1, full mantissa
        else if (kind === 1) v = Math.round(next() * 2000 - 1000) / 100;      // two decimals
        else if (kind === 2) v = next() * 720 - 360;                          // an angle
        else if (kind === 3) v = Math.floor(next() * 100000);                 // an integer
        else if (kind === 4) v = next() * Math.pow(10, Math.floor(next() * 30) - 15); // any magnitude
        else v = Math.round(next() * 1e6) / 1e3;                              // three decimals
        out.push(kind === 3 || kind === 4 ? sign * v : v);
    }
    return out;
}
const RAND_UNARY = ['square', 'root', 'sin', 'cos', 'tan', 'atan_radian', 'log', 'ln', 'unnatural', 'floor', 'ceil', 'round', 'abs']
    .map((op) => [op, (x, y, put) => [put(b.math(x(), op))]]);
dynamic('rand-unary', randomValues(180, 11), RAND_UNARY, { single: true, per: 13 });
dynamic('rand-arith', randomValues(50, 23), ARITH.filter(([name]) => name !== 'join'), { per: 1 });
dynamic('rand-compare', randomValues(50, 37), LOGIC.slice(0, 6), { per: 1 });

/* What a variable starts with (Entry reads the file's value its own way), and what a clone's copy holds. */
cases.push({ name: 'start-values', ticks: 6, make() {
    const p = new Project('start-values');
    const out = p.list('out');
    const STARTS = ['', '0', '0.5', '007', '12', '1.50', '-0', '-0.5', '1e3', '0x10', ' ', 'abc', '5.', '.5', 0, 7, 1.5, '00', '0.0', '-', 'true'];
    const globals = STARTS.map((v, i) => p.variable('g' + i, v));
    const body = [];
    for (const g of globals) body.push(b.push(out, b.getv(g)), b.push(out, b.join(b.getv(g), '|')), b.push(out, b.strlen(b.getv(g))), b.push(out, b.add(b.getv(g), 1)), b.push(out, b.and(b.getv(g), b.cmp(1, 'LESS', 2))));
    p.object('main', [b.onStart(...body)]);
    // an object whose variables are copied into a clone after being given other values
    const cloneOut = p.list('cloneOut');
    const WRITES = [['', () => b.s('')], ['12', () => b.join('1', '2')], ['-0', () => b.join('-', '0')], ['007', () => b.join('00', '7')], ['0', () => b.join('', '0')],
        ['0.5', () => b.join('0.', '5')], ['1.50', () => b.join('1.5', '0')], ['abc', () => b.s('abc')], ['false', () => b.cmp(2, 'LESS', 1)], ['true', () => b.cmp(1, 'LESS', 2)],
        ['1e3', () => b.join('1e', '3')], [' ', () => b.s(' ')], ['3', () => b.add(1, 2)]];
    const oid = 'obj_cl';
    const locals = WRITES.map((w, i) => p.variable('c' + i, 'start', oid));
    const report = (l) => locals.flatMap((v) => [b.push(l, b.getv(v)), b.push(l, b.join(b.getv(v), '|')), b.push(l, b.strlen(b.getv(v))), b.push(l, b.and(b.getv(v), b.cmp(1, 'LESS', 2)))]);
    const mainOut = p.list('mainOut');
    p.object('cloner', [
        b.onStart(...locals.map((v, i) => b.setv(v, WRITES[i][1]())), ...report(mainOut), b.createClone()),
        b.onClone(...report(cloneOut)),
    ], undefined, oid);
    return { project: p.json(), labels: {} };
} });

/* The text "0" against the number 0 in the slots that read with Boolean(). */
cases.push({ name: 'text-zero', ticks: 3, make() {
    const p = new Project('text-zero');
    const out = p.list('out');
    const T = () => b.cmp(1, 'LESS', 2);
    const zeroText = p.variable('zeroText', '0');
    const zeroNum = p.variable('zeroNum', 0);
    const copy = p.variable('copy', 5);
    const calc = p.variable('calc', '0');
    const zeros = p.list('zeros', ['0', 0, '0', '', 'x']);
    const filled = p.list('filled', [1]);
    const pass = p.func('pass', ['v'], ['loc'], (args, locals) => ({ body: [locals[0].set(args[0]())], result: locals[0].get() }));
    const fromLiteral = p.func('lit', [], ['loc'], (args, locals) => ({ body: [locals[0].set(b.s('0'))], result: locals[0].get() }));
    const and = (x) => b.and(x, T());
    const body = [
        b.push(out, and(b.s('0'))), b.push(out, and(b.n(0))), b.push(out, and(b.s(''))), b.push(out, and(b.s('abc'))), b.push(out, and(b.s('0.0'))),
        b.push(out, and(b.getv(zeroText))), b.push(out, and(b.getv(zeroNum))),
        b.setv(copy, b.getv(zeroText)), b.push(out, and(b.getv(copy))),
        b.setv(copy, b.s('0')), b.push(out, and(b.getv(copy))),
        b.setv(copy, b.add(0, 0)), b.push(out, and(b.getv(copy))),
        b.setv(calc, b.mul(b.getv(calc), 1)), b.push(out, and(b.getv(calc))),
        ...[1, 2, 3, 4, 5].map((i) => b.push(out, and(b.item(zeros, i)))),
        b.push(filled, b.s('0')), b.push(filled, b.getv(zeroText)), b.push(filled, b.sub(3, 3)), b.put(filled, 1, b.s('0')),
        ...[1, 2, 3, 4].map((i) => b.push(out, b.or(b.item(filled, i), b.item(filled, i)))),
        b.push(out, and(pass(b.s('0')))), b.push(out, and(pass(b.n(0)))), b.push(out, and(pass(b.getv(zeroText)))), b.push(out, and(pass(b.sub(1, 1)))),
        b.push(out, and(fromLiteral())),
        b.push(out, b.B('get_boolean_value', [b.getv(zeroText)])), b.push(out, b.B('get_boolean_value', [b.s('0')])), b.push(out, b.B('get_boolean_value', [b.getv(zeroNum)])),
        // the same values where it makes no difference
        b.push(out, b.add(b.getv(zeroText), 1)), b.push(out, b.join(b.getv(zeroText), 'x')), b.push(out, b.cmp(b.getv(zeroText), 'EQUAL', 0)),
        b.push(out, b.strlen(b.getv(copy))), b.ifelse(b.getv(zeroText), [b.push(out, 'yes')], [b.push(out, 'no')]), b.push(out, b.not(b.getv(zeroText))),
        b.chgv(zeroText, 1), b.push(out, b.getv(zeroText)),
    ];
    p.object('main', [b.onStart(...body)]);
    return { project: p.json(), labels: {} };
} });

cases.push({ name: 'if-values', ticks: 3, make() {
    const p = new Project('if-values');
    const out = p.list('out');
    const labels = [];
    const body = [];
    for (const [la, a] of literals()) {
        labels.push(`if ${la}`);
        body.push(b.ifelse(a(), [b.push(out, 1)], [b.push(out, 0)]));
    }
    for (const [la, a] of literals()) {
        labels.push(`repeat ${la}`);
        const c = p.variable(`c${labels.length}`);
        if (/^-|Infinity|e\+?\d\d|^\d{7,}/.test(la) || Number(JSON.parse(la.startsWith('"') ? la : '0')) < 0) { body.push(b.push(out, 'skip')); continue; }
        body.push(b.setv(c, 0), b.repeat(a(), [b.chgv(c, 1), b.waitUntil(b.not(b.continueRepeat()))]), b.push(out, b.getv(c)));
    }
    p.object('main', [b.onStart(...body)]);
    return { project: p.json(), labels: { out: labels } };
} });
// Minus zero (the result of -3 x 0) is a number of its own: 1 / -0 is -Infinity. Variables hold
// the operands, so that nothing is worked out while compiling.
cases.push({ name: 'neg-zero', ticks: 3, make() {
    const p = new Project('neg-zero');
    const out = p.list('out');
    const keep = p.list('keep');
    const zero = p.variable('zero', 0);
    const m3 = p.variable('m3', -3);
    const m2 = p.variable('m2', -2);
    const five = p.variable('five', 5);
    const half = p.variable('half', 0.5);
    const z = p.variable('z', 0);
    const w = p.variable('w', 0);
    const g = (v) => b.getv(v);
    const labels = [];
    const body = [b.setv(z, b.mul(g(m3), g(zero)))];
    const probe = (label, value) => {
        labels.push(label, '1 / (' + label + ')');
        body.push(b.setv(w, value), b.push(out, g(w)), b.push(out, b.div(1, g(w))));
    };
    probe('z = -3 x 0', g(z));
    probe('0 x -3', b.mul(g(zero), g(m3)));
    probe('z x 5', b.mul(g(z), g(five)));
    probe('5 x z', b.mul(g(five), g(z)));
    probe('z x -2', b.mul(g(z), g(m2)));
    probe('z x z', b.mul(g(z), g(z)));
    probe('z x 0.5', b.mul(g(z), g(half)));
    probe('z + z', b.add(g(z), g(z)));
    probe('z + 0', b.add(g(z), g(zero)));
    probe('0 + z', b.add(g(zero), g(z)));
    probe('z - 0', b.sub(g(z), g(zero)));
    probe('0 - z', b.sub(g(zero), g(z)));
    probe('z - z', b.sub(g(z), g(z)));
    probe('0 - 0', b.sub(g(zero), g(zero)));
    probe('z / 5', b.div(g(z), g(five)));
    probe('z / -2', b.div(g(z), g(m2)));
    probe('0 / -3', b.div(g(zero), g(m3)));
    probe('5 / z', b.div(g(five), g(z)));
    probe('-3 / 0', b.div(g(m3), g(zero)));
    probe('z + 0.5', b.add(g(z), g(half)));
    probe('0.5 x z', b.mul(g(half), g(z)));
    probe('0.5 x 0 x -3', b.mul(b.mul(g(half), g(zero)), g(m3)));
    probe('z mod 5', b.qm(g(z), g(five), 'MOD'));
    probe('z quotient 5', b.qm(g(z), g(five), 'QUOTIENT'));
    probe('abs z', b.math(g(z), 'abs'));
    probe('round z', b.math(g(z), 'round'));
    probe('floor z', b.math(g(z), 'floor'));
    probe('root z', b.math(g(z), 'root'));
    probe('square z', b.math(g(z), 'square'));
    probe('join z', b.join(g(z), ''));
    // changed by, and kept in a list
    labels.push('w = z, += z', '1 / that');
    body.push(b.setv(w, g(z)), b.chgv(w, g(z)), b.push(out, g(w)), b.push(out, b.div(1, g(w))));
    labels.push('w = z, += 0', '1 / that');
    body.push(b.setv(w, g(z)), b.chgv(w, g(zero)), b.push(out, g(w)), b.push(out, b.div(1, g(w))));
    labels.push('w = 0, += z', '1 / that');
    body.push(b.setv(w, g(zero)), b.chgv(w, g(z)), b.push(out, g(w)), b.push(out, b.div(1, g(w))));
    labels.push('z from a list', '1 / that', 'x 5 from a list, 1 / that');
    body.push(b.push(keep, g(z)), b.push(out, b.item(keep, 1)), b.push(out, b.div(1, b.item(keep, 1))), b.push(out, b.div(1, b.mul(b.item(keep, 1), g(five)))));
    labels.push('z = 0 ?', 'z < 0 ?', '1 / z < 0 ?');
    body.push(b.push(out, b.cmp(g(z), 'EQUAL', g(zero))), b.push(out, b.cmp(g(z), 'LESS', g(zero))), b.push(out, b.cmp(b.div(1, g(z)), 'LESS', g(zero))));
    p.object('main', [b.onStart(...body)]);
    return { project: p.json(), labels: { out: labels } };
} });

cases.push({ name: 'change-variable', ticks: 3, make() {
    const p = new Project('change-variable');
    const out = p.list('out');
    const v = p.variable('v');
    const labels = [];
    const body = [];
    const values = [0, 1, -1, 10, 0.1, 0.2, 0.5, 1.5, 0.01, 2.75, 1e21, 0.000001, 1e-7, 33.333, '', 'abc', '10', '010', '1.50', ' 5', '1e3', '3.0', '5.', '0.10', '-0.5', '007'];
    for (const cur of values) for (const d of values) {
        labels.push(`${JSON.stringify(cur)} += ${JSON.stringify(d)}`);
        body.push(b.setv(v, cur), b.chgv(v, d), b.push(out, b.getv(v)));
        labels.push(`${JSON.stringify(cur)} += ${JSON.stringify(d)} twice`);
        body.push(b.chgv(v, d), b.push(out, b.getv(v)));
        labels.push(`${JSON.stringify(cur)} += ${JSON.stringify(d)} then *2`);
        body.push(b.push(out, b.mul(b.getv(v), 2)));
    }
    for (const step of [0.1, 0.01, 0.25, 1.1, 0.3, 1e-7]) {
        labels.push(`accumulate ${step}`);
        body.push(b.setv(v, 0), b.repeat(25, [b.chgv(v, step), b.waitUntil(b.not(b.continueRepeat()))]), b.push(out, b.getv(v)));
        labels.push(`accumulate ${step} sum`);
        body.push(b.push(out, b.add(b.getv(v), 1)));
    }
    p.object('main', [b.onStart(...body)]);
    return { project: p.json(), labels: { out: labels } };
} });
cases.push({ name: 'lists', ticks: 3, make() {
    const p = new Project('lists');
    const out = p.list('out');
    const L = p.list('L', [5, '7', 'abc', 1.5, '010', 0]);
    const labels = [];
    const body = [];
    const put = (label, v) => { labels.push(label); body.push(b.push(out, v)); };
    const dump = (label) => { put(`${label}: len`, b.len(L)); for (let i = 1; i <= 9; i++) put(`${label}: [${i}]`, b.ifelse ? b.join('', b.join('', '')) : 0); };
    void dump;
    const all = (label) => { put(`${label} len`, b.len(L)); };
    for (const i of [1, 2, 6, '3', '1']) put(`item ${JSON.stringify(i)}`, b.item(L, i));
    for (const x of [5, '5', 7, '7', 'abc', 1.5, '1.5', '1.50', 10, '010', 0, '0', '', 'ABC']) put(`has ${JSON.stringify(x)}`, b.has(L, x));
    body.push(b.insert(L, 1, 'first')); all('insert 1');
    body.push(b.insert(L, 8, 'last')); all('insert len+1');
    body.push(b.insert(L, '3', 'third')); all('insert "3"');
    body.push(b.remove(L, 2)); all('remove 2');
    body.push(b.remove(L, '1')); all('remove "1"');
    body.push(b.put(L, 2, 'changed')); all('put 2');
    body.push(b.put(L, '3', 99)); all('put "3"');
    body.push(b.push(L, b.add(1, 2)));
    for (let i = 1; i <= 8; i++) put(`final [${i}]`, b.item(L, i));
    put('item of sum', b.item(L, b.add(1, 1)));
    put('item x 2', b.mul(b.item(L, 3), 2));
    p.object('main', [b.onStart(...body)]);
    return { project: p.json(), labels: { out: labels } };
} });

/* ------------------------------------------------------------------- data tables --- */
const FIELDS = ['이름', 'n', 'mix', '4'];
const ROWS = [
    ['kim', 1, '10', 3], ['lee', 2.5, '010', 1], ['', '3', '1.50', -4], ['kim', 0, ' 5', 2.25], ['!0', '', 'abc', 7],
    [0, -1, '1e3', 0.1], ['null', '0x10', '.5', 5], [null, 1e21, '5.', 6], ['last', 4, '-0', 2],
];
/** One work with a table; build(api): put(label, block) keeps a value (and, as a text, that value after "!"). */
function tableCase(name, build, { ticks = 4, fields = FIELDS, rows = ROWS, plain = false } = {}) {
    cases.push({ name: 'table-' + name, group: 'table', ticks, make() {
        const p = new Project(name);
        const out = p.list('out');
        const t = p.table('표', fields, rows, { plain });
        const labels = [];
        const body = [];
        const api = {
            p, t, out, body,
            put: (label, make) => {
                labels.push(label, label + ' joined');
                body.push(b.push(out, make()), b.push(out, b.join('!', make())));
            },
            run: (...blocks) => body.push(...blocks),
            dump: (label, height = rows.length + 3, width = fields.length + 2) => {
                api.put(label + ' rows', () => b.tcount(t, 'ROW'));
                api.put(label + ' cols', () => b.tcount(t, 'COL'));
                for (let r = 1; r <= height; r++) for (let c = 1; c <= width; c++) { labels.push(`${label} [${r},${c}]`); body.push(b.push(out, b.join('!', b.tget(t, r, c)))); }
            },
        };
        build(api);
        p.object('main', [b.onStart(...body)]);
        return { project: p.json(), labels: { out: labels } };
    } });
}
const COLS = [0, 1, 2, 3, 4, 5, -1, 1.5, '1', '2.0', 'A', 'b', 'C', 'AA', 'A1', '', 'n', ' A'];
tableCase('read', ({ t, put }) => {
    for (const r of [-1, 0, 1, 2, 4, 6, 8, 10, 11, 12, 2.5, '3', 'x', '']) for (const c of COLS) put(`[${JSON.stringify(r)},${JSON.stringify(c)}]`, () => b.tget(t, r, c));
    for (const c of COLS) put(`last ${JSON.stringify(c)}`, () => b.tlast(t, c));
    for (const cell of ['A1', 'B1', 'a2', 'C3', 'D10', 'D11', 'E1', 'A0', 'A', '1', '', 'AB1', 'A2B', 'A 2', '$A$1', 'B2.7', 'A-1', '가1']) put(`cell ${JSON.stringify(cell)}`, () => b.tcell(t, cell));
});
tableCase('read-plain', ({ dump, put, t }) => { dump('plain'); for (const how of ['SUM', 'MAX', 'AVG']) for (const c of [1, 2, 3, 4]) put(how + c, () => b.tcalc(t, c, how)); },
    { plain: true, rows: [['a', 1], ['b', '2', '3', 4, 5], [], ['', '', '', '']] });
tableCase('short-rows', ({ dump, put, t }) => { dump('short'); for (const how of ['SUM', 'MAX', 'AVG']) for (const c of [1, 2, 3, 4]) put(how + c, () => b.tcalc(t, c, how)); },
    { rows: [['a', 1], ['b', '2', '3', 4, 5], [], ['', '', '', '']] });
tableCase('no-rows', ({ dump, put, t }) => {
    dump('none');
    put('last', () => b.tlast(t, 2));
    put('find', () => b.tfind(t, 1, 'kim', 2));
    put('find head', () => b.tfind(t, 1, '이름', 2));
    for (const how of ['SUM', 'MAX', 'MIN', 'AVG', 'STDEV', 'MEDIAN']) put(how, () => b.tcalc(t, 2, how));
    put('corr', () => b.tcorr(t, 1, 2));
}, { rows: [] });
tableCase('find', ({ t, put }) => {
    const WANTED = ['kim', 'lee', '', '!0', 0, '0', 'null', 'last', 'nobody', 1, '1', '01', 2.5, 3, '3', 10, '10', '010', 5, 1000, '1e3', 0.5, '.5', '0x10', 16, 'n', '이름', 'NULL', 1.5, -0, 4];
    for (const c of [1, 2, 3, 4, 'A', 'C', 0, 9]) for (const x of WANTED) put(`find ${JSON.stringify(x)} in ${c}`, () => b.tfind(t, c, x, 2));
    for (const r of COLS) for (const x of ['lee', '', 'nobody', '이름']) put(`find ${JSON.stringify(x)}, column ${JSON.stringify(r)}`, () => b.tfind(t, 1, x, r));
    put('find nothing', () => b.tfind(t, 1, b.tget(t, 99, 1), 2));
    put('find nothing in a column that is not there', () => b.tfind(t, 9, b.tget(t, 99, 1), 2));
    put('find truth', () => b.tfind(t, 2, b.cmp(1, 'EQUAL', 1), 1));
});
tableCase('calc', ({ t, put }) => {
    for (const how of ['SUM', 'MAX', 'MIN', 'AVG', 'STDEV', 'MEDIAN']) for (const c of [...COLS]) put(`${how} ${JSON.stringify(c)}`, () => b.tcalc(t, c, how));
    for (const x of [0, 1, 2, 3, 4, 5, 'D', 'n']) for (const y of [1, 2, 4, 'D']) put(`corr ${x} ${y}`, () => b.tcorr(t, x, y));
});
const NUMBERS = [[1, 2, 9.5, '4'], [2, 4.5, 8, '1'], [3, 5, 7.25, '7'], [4, 9, 1, '2'], [5, 10, 0.1, '3'], [6, 12.75, 3, '3']];
tableCase('calc-numbers', ({ t, put }) => {
    for (const how of ['SUM', 'MAX', 'MIN', 'AVG', 'STDEV', 'MEDIAN']) for (const c of [1, 2, 3, 4]) { put(`${how} ${c}`, () => b.tcalc(t, c, how)); put(`${how} ${c} + 1`, () => b.add(b.tcalc(t, c, how), 1)); }
    for (const x of [1, 2, 3, 4]) for (const y of [1, 2, 3, 4]) { put(`corr ${x} ${y}`, () => b.tcorr(t, x, y)); put(`corr ${x} ${y} * 2`, () => b.mul(b.tcorr(t, x, y), 2)); }
}, { rows: NUMBERS });
tableCase('calc-one-row', ({ t, put }) => {
    for (const how of ['SUM', 'MAX', 'MIN', 'AVG', 'STDEV', 'MEDIAN']) for (const c of [1, 2, 3, 4]) { put(`${how} ${c}`, () => b.tcalc(t, c, how)); put(`${how} ${c} + 1`, () => b.add(b.tcalc(t, c, how), 1)); }
    for (const x of [1, 2, 3, 4]) for (const y of [1, 4]) put(`corr ${x} ${y}`, () => b.tcorr(t, x, y));
}, { rows: [[3, '4', 'abc', 0]] });
tableCase('set', ({ t, run, dump, put }) => {
    let k = 0;
    for (const x of [5, '6', '007', 'text', '', '1e2', ' 8', '.5', '0x1F', '-', 'Infinity', '9.', b.cmp(1, 'EQUAL', 1), b.cmp(1, 'EQUAL', 2), b.div(1, 3), b.tget(t, 99, 1)]) {
        const r = 2 + (k % 9);
        const c = 1 + (k >> 3);
        run(b.tset(t, r, c, x)); put(`set #${k} [${r},${c}]`, () => b.tget(t, r, c)); run(b.tset(t, r, c, 'again')); put(`again #${k}`, () => b.tget(t, r, c)); k++;
    }
    dump('after');
    for (const [r, c] of [[1, 1], [1, 'B'], [1, 5], [0, 1], [11, 1], [10, 4], [10, 5], [2.5, 1], ['3', '2'], [-1, 1], [2, 0], [2, 'A1']]) run(b.tset(t, r, c, `${r}/${c}`));
    dump('places');
    for (const cell of ['A1', 'b3', 'D10', 'E3', 'A0', '', 'A', 'C2x', '4']) run(b.tsetcell(t, cell, `@${cell}`));
    dump('cells');
});
for (const what of ['ROW', 'COL']) {
    tableCase('append-' + what, ({ t, run, dump }) => { run(b.tappend(t, what)); dump('one'); run(b.tappend(t, what), b.tset(t, 11, 1, 'new'), b.tset(t, 1, 5, 'head')); dump('two', 13, 7); }, { ticks: 8 });
    for (const at of [1, 2, 3, 4, 5, 10, 11, 12, 40, 0, -1, -3, 2.5, '3', 'x']) {
        // (a column Entry has no place for stops the work there: see 'table-errors')
        if (what === 'ROW' || (at >= 1 && at <= 5)) tableCase(`insert-${what}-${at}`, ({ t, run, dump }) => { run(b.tinsert(t, at, what)); dump('after', 12, 6); }, { ticks: 5, rows: ROWS.slice(0, 5) });
        tableCase(`delete-${what}-${at}`, ({ t, run, dump }) => { run(b.tdelete(t, at, what)); dump('after', 8, 6); run(b.tdelete(t, at, what)); dump('twice', 8, 6); }, { ticks: 5, rows: ROWS.slice(0, 5) });
    }
}
tableCase('delete-head-only', ({ t, run, dump }) => { run(b.tdelete(t, 1, 'ROW')); dump('one'); run(b.tdelete(t, 1, 'ROW')); dump('none', 3, 5); run(b.tdelete(t, 1, 'ROW')); dump('still', 3, 5); }, { rows: ROWS.slice(0, 2) });
tableCase('save', ({ t, run, dump }) => { run(b.tset(t, 2, 1, 'kept'), b.tsave(t)); dump('saved'); run(b.tset(t, 3, 1, 'later')); dump('later'); }, { rows: [['a', 1], ['b', '2', '3', 4, 5], ['c', '', '010']] });
/* What comes back when there is nothing: null, which the blocks around it see as such. */
for (const kind of ['find', 'cell', 'variable', 'item']) tableCase('nothing-' + kind, ({ p, t, put, run }) => {
    const v = p.variable('v', 5);
    const w = p.variable('w', 5);
    const L = p.list('L', [1]);
    const plain = p.list('plain', [1, 'null']);
    const nothing = { find: () => b.tfind(t, 1, 'nobody', 2), cell: () => b.tget(t, 99, 1), variable: () => b.getv(v), item: () => b.item(L, 2) };
    run(b.setv(v, nothing.find()), b.push(L, nothing.find()));
    for (const [name, x] of [[kind, nothing[kind]]]) {
        for (const op of ['PLUS', 'MINUS', 'MULTI', 'DIVIDE']) { put(`${name} ${op} 2`, () => b.calc(x(), op, 2)); put(`3 ${op} ${name}`, () => b.calc(3, op, x())); put(`${name} ${op} abc`, () => b.calc(x(), op, 'abc')); }
        for (const op of ['EQUAL', 'NOT_EQUAL', 'GREATER', 'LESS', 'GREATER_OR_EQUAL', 'LESS_OR_EQUAL']) for (const y of [0, 1, -1, '0', '', 'null', 'abc', nothing.find, nothing.variable]) {
            const other = () => (typeof y === 'function' ? y() : y);
            put(`${name} ${op} ${typeof y === 'function' ? 'nothing' : JSON.stringify(y)}`, () => b.cmp(x(), op, other()));
            put(`${typeof y === 'function' ? 'nothing' : JSON.stringify(y)} ${op} ${name}`, () => b.cmp(other(), op, x()));
        }
        for (const op of ['square', 'root', 'floor', 'round', 'abs', 'sin']) put(`${op} ${name}`, () => b.math(x(), op));
        put(`${name} quotient`, () => b.qm(x(), 2, 'QUOTIENT'));
        put(`${name} length`, () => b.strlen(x()));
        put(`${name} charAt`, () => b.charAt(x(), 2));
        put(`${name} substr`, () => b.substr(x(), 1, 3));
        put(`${name} indexOf`, () => b.indexOf(x(), 'l'));
        put(`${name} replace`, () => b.replace(x(), 'l', 'x'));
        put(`${name} reverse`, () => b.reverse(x()));
        put(`${name} upper`, () => b.changeCase(x(), 'toUpperCase'));
        for (const type of ['number', 'en', 'ko']) put(`${name} is ${type}`, () => b.isType(x(), type));
        put(`not ${name}`, () => b.not(x()));
        put(`${name} and`, () => b.and(x(), b.T()));
        put(`${name} or`, () => b.or(x(), b.F()));
        put(`${name} in list`, () => b.has(plain, x())); // (a list that holds null itself makes Entry's block fail)
        put(name, x);
        run(b.setv(w, 5), b.chgv(w, x())); put(`change by ${name}`, () => b.getv(w));
        run(b.setv(w, x()), b.chgv(w, 3)); put(`change ${name}`, () => b.getv(w));
        run(b.setv(w, x())); put(`set ${name}`, () => b.getv(w));
        run(b.setv(w, 1), b.iff(x(), [b.setv(w, 2)])); put(`if ${name}`, () => b.getv(w));
    }
}, { ticks: 6 });
// "0" and 0 are the same to every other block, but not to an empty cell
tableCase('find-zero', ({ p, t, put, run }) => {
    const start = p.variable('start', '0');
    const set = p.variable('set', 5);
    const num = p.variable('num', 0);
    const sum = p.variable('sum', 5);
    const L = p.list('L', ['0', 0]);
    const f = p.func('f', ['x'], ['y'], ([x], [y]) => ({ body: [y.set(x())], result: b.tfind(t, 1, y.get(), 2) }));
    run(b.setv(set, '0'), b.push(L, '0'), b.push(L, b.sub(2, 2)), b.setv(sum, b.sub(1, 1)));
    for (const [name, v] of Object.entries({ start, set, num, sum })) put(name, () => b.tfind(t, 1, b.getv(v), 2));
    for (const i of [1, 2, 3, 4]) put('item ' + i, () => b.tfind(t, 1, b.item(L, i), 2));
    put('text', () => b.tfind(t, 1, '0', 2));
    put('number', () => b.tfind(t, 1, 0, 2));
    put('number block', () => b.tfind(t, 1, b.n('0'), 2));
    put('joined', () => b.tfind(t, 1, b.join('', '0'), 2));
    put('function text', () => f('0'));
    put('function number', () => f(b.sub(3, 3)));
});
/* Rows and columns come and go at random, cells are written, and all of it is read every time. */
for (let seed = 1; seed <= 12; seed++) tableCase('random-' + seed, ({ t, run, dump, put }) => {
    let state = seed * 7919;
    const rnd = (m) => { state = (Math.imul(state, 1103515245) + 12345) >>> 0; return Math.floor((state / 4294967296) * m); };
    const pick = (list) => list[rnd(list.length)];
    const VALUES = [0, 1, -2.5, 'kim', 'lee', '', '12', '012', 'x!', 0.1, '3.50'];
    for (let k = 0; k < 14; k++) {
        const r = rnd(9);
        const c = 1 + rnd(4);
        const what = pick(['ROW', 'ROW', 'COL']);
        const op = pick(['set', 'set', 'set', 'cell', 'append', 'insert', 'delete', 'delete']);
        const label = `${k} ${op} ${r} ${c} ${what}`;
        if (op === 'set') run(b.tset(t, r, c, pick(VALUES)));
        else if (op === 'cell') run(b.tsetcell(t, 'ABCDE'[c] + r, pick(VALUES)));
        else if (op === 'append') run(b.tappend(t, what));
        else if (op === 'insert') run(b.tinsert(t, what === 'COL' ? 1 : r, what));
        else run(b.tdelete(t, what === 'COL' ? c : r, what));
        dump(label, 9, 6);
        const x = pick(VALUES);
        put(label + ' find', () => b.tfind(t, c, x, 1 + (c % 3)));
        put(label + ' sum', () => b.tcalc(t, c, pick(['SUM', 'MAX', 'MIN', 'MEDIAN'])));
    }
}, { ticks: 18, rows: ROWS.slice(0, 4) });

/* scheduler: object "clock" counts frames; the tests record the frame number at their milestones */
function timing(name, ticks, build, clock = false) {
    cases.push({ name, ticks, clock, make() {
        const p = new Project(name);
        const tick = p.variable('tick');
        p.object('clock', [b.onStart(b.forever([b.chgv(tick, 1)]))]);
        const stacks = [];
        const api = {
            p, tick,
            list: (nm) => p.list(nm),
            mark: (l) => b.push(l, b.getv(tick)),
            script: (...body) => stacks.push(b.onStart(...body)),
            stack: (st) => stacks.push(st),
        };
        const extra = build(api) ?? {};
        p[extra.sprite ? 'sprite' : 'object']('main', stacks, extra.entity, extra.oid);
        for (const o of extra.objects ?? []) p.object(o.name, o.stacks);
        const project = p.json();
        extra.change?.(project);
        return { project, labels: extra.labels ?? {} };
    } });
}
const trick = () => b.waitUntil(b.not(b.continueRepeat()));

// adding and inserting are promises in Entry (kept at once): the script goes on in the next frame
timing('table-timing', 30, ({ p, list, mark, script }) => {
    const t = p.table('표', ['a', 'b'], [[1, 2], [3, 4]]);
    for (const [name, block] of [['append row', () => b.tappend(t, 'ROW')], ['append col', () => b.tappend(t, 'COL')], ['insert row', () => b.tinsert(t, 2, 'ROW')],
        ['insert col', () => b.tinsert(t, 1, 'COL')], ['delete row', () => b.tdelete(t, 2, 'ROW')], ['delete col', () => b.tdelete(t, 1, 'COL')], ['set', () => b.tset(t, 2, 1, 5)]]) {
        const m = list(name);
        script(mark(m), block(), mark(m), block(), mark(m), b.repeat(3, [block(), mark(m)]), mark(m), b.iff(b.T(), [block()]), mark(m));
    }
});
timing('table-timing-functions', 40, ({ p, list, mark, script }) => {
    const t = p.table('표', ['a', 'b'], [[1, 2], [3, 4]]);
    const m1 = list('in function');
    const m2 = list('in value function');
    const f = p.func('f', ['n'], [], ([a]) => ({ body: [mark(m1), b.tappend(t, 'ROW'), mark(m1), b.tset(t, 2, 1, a()), mark(m1)] }));
    const g = p.func('g', ['n'], [], ([a]) => ({ body: [mark(m2), b.tinsert(t, 2, 'ROW'), mark(m2)], result: b.add(a(), b.tcount(t, 'ROW')) }));
    script(mark(m1), f(1), mark(m1), b.repeat(2, [f(2), mark(m1)]), mark(m1));
    script(mark(m2), b.push(m2, g(100)), mark(m2), b.push(m2, g(200)), mark(m2));
});

timing('loops', 40, ({ list, mark, script, p }) => {
    let r = list('repeat3');
    script(mark(r), b.repeat(3, [mark(r)]), mark(r));
    r = list('nested');
    script(b.repeat(2, [b.repeat(2, [mark(r)]), mark(r)]), mark(r));
    r = list('empty-if');
    script(mark(r), b.iff(b.T(), []), mark(r), b.iff(b.F(), []), mark(r), b.ifelse(b.T(), [], [mark(r)]), mark(r),
        b.ifelse(b.F(), [mark(r)], []), mark(r), b.ifelse(b.F(), [], [mark(r)]), mark(r));
    r = list('waits');
    script(mark(r), b.waitUntil(b.T()), mark(r), b.waitSec(0), mark(r), b.waitUntil(b.cmp(1, 'EQUAL', 1)), mark(r));
    r = list('empty-loops');
    script(mark(r), b.repeat(3, []), mark(r), b.repeat(0, [mark(r)]), mark(r), b.until(b.T(), [mark(r)]), mark(r), b.whileTrue(b.F(), []), mark(r));
    r = list('while');
    const c = p.variable('c');
    script(b.until(b.cmp(b.getv(c), 'GREATER_OR_EQUAL', 3), [b.chgv(c, 1), mark(r)]), mark(r),
        b.whileTrue(b.cmp(b.getv(c), 'LESS', 5), [b.chgv(c, 1), mark(r)]), mark(r));
    r = list('fraction-count');
    script(b.repeat(2.7, [mark(r)]), mark(r), b.repeat('2', [mark(r)]), mark(r), b.repeat(0.9, [mark(r)]), mark(r));
    r = list('stop-continue');
    script(b.repeat(3, [mark(r), b.continueRepeat(), mark(r)]), mark(r), b.repeat(3, [mark(r), b.stopRepeat(), mark(r)]), mark(r),
        b.forever([mark(r), b.iff(b.cmp(b.len(r), 'GREATER', 8), [b.stopRepeat()])]), mark(r));
    r = list('if-in-loop');
    script(b.repeat(3, [b.iff(b.T(), [mark(r)])]), mark(r), b.repeat(2, [b.iff(b.F(), [mark(r)])]), mark(r),
        b.repeat(2, [b.ifelse(b.T(), [mark(r)], [])]), mark(r), b.repeat(2, [b.ifelse(b.T(), [], [mark(r)])]), mark(r));
});

timing('tricks', 60, ({ list, mark, script, p }) => {
    let r = list('not-continue');
    script(b.repeat(3, [mark(r), trick()]), mark(r));
    r = list('not-stop');
    script(b.repeat(3, [mark(r), b.waitUntil(b.not(b.stopRepeat()))]), mark(r));
    r = list('bare-continue');
    script(b.repeat(3, [mark(r), b.waitUntil(b.continueRepeat())]), mark(r));
    r = list('bare-stop');
    script(b.repeat(3, [mark(r), b.waitUntil(b.stopRepeat())]), mark(r));
    r = list('trick-then-more');
    script(b.repeat(3, [mark(r), trick(), mark(r)]), mark(r));
    r = list('trick-in-if');
    script(b.repeat(3, [mark(r), b.iff(b.T(), [trick()]), mark(r)]), mark(r));
    r = list('if-condition-continue');
    script(b.repeat(3, [mark(r), b.iff(b.continueRepeat(), [mark(r)]), mark(r)]), mark(r));
    r = list('if-condition-stop');
    script(b.repeat(3, [mark(r), b.iff(b.stopRepeat(), [mark(r)]), mark(r)]), mark(r));
    r = list('set-continue');
    const x = p.variable('x', 'unset');
    script(b.repeat(3, [mark(r), b.setv(x, b.continueRepeat()), mark(r)]), mark(r), b.push(r, b.getv(x)));
    r = list('set-stop');
    const y = p.variable('y', 'unset');
    script(b.repeat(3, [mark(r), b.setv(y, b.stopRepeat()), mark(r)]), mark(r), b.push(r, b.getv(y)));
    r = list('nested-trick');
    script(b.repeat(2, [b.repeat(3, [mark(r), trick()]), mark(r)]), mark(r));
    r = list('forever-trick');
    const k = p.variable('k');
    script(b.forever([b.chgv(k, 1), b.iff(b.cmp(b.getv(k), 'GREATER', 5), [b.stopRepeat()]), trick()]), mark(r), b.push(r, b.getv(k)));
    r = list('trick-outside-loop');
    script(mark(r), trick(), mark(r));
    r = list('stop-trick-outside-loop');
    script(mark(r), b.waitUntil(b.not(b.stopRepeat())), mark(r));
    r = list('while-trick');
    const w = p.variable('w');
    script(b.whileTrue(b.cmp(b.getv(w), 'LESS', 4), [b.chgv(w, 1), trick()]), mark(r), b.until(b.cmp(b.getv(w), 'GREATER', 7), [b.chgv(w, 1), trick()]), mark(r));
    r = list('wait-sec-trick');
    script(b.repeat(3, [mark(r), b.waitSec(b.continueRepeat())]), mark(r));
    r = list('math-trick');
    const z = p.variable('z', 'unset');
    script(b.repeat(3, [mark(r), b.setv(z, b.add(b.continueRepeat(), 10)), mark(r)]), mark(r), b.push(r, b.getv(z)));
});

timing('functions', 60, ({ list, mark, script, p, tick }) => {
    let r = list('empty-fn');
    const empty = p.func('empty', [], [], () => ({ body: [] }));
    script(mark(r), empty(), mark(r), empty(), mark(r));
    r = list('plain-fn');
    const r1 = r;
    const plain = p.func('plain', ['a'], [], (a) => ({ body: [b.push(r1, a[0]()), b.push(r1, b.getv(tick))] }));
    script(mark(r), plain(7), mark(r), plain('x'), mark(r));
    r = list('loop-fn');
    const r2 = r;
    const loop = p.func('loop', ['a'], [], (a) => ({ body: [b.repeat(a[0](), [b.push(r2, b.getv(tick))])] }));
    script(mark(r), loop(2), mark(r), loop(0), mark(r));
    r = list('fast-loop-fn');
    const r3 = r;
    const fast = p.func('fast', ['a'], ['i'], (a, l) => ({ body: [l[0].set(0), b.repeat(a[0](), [l[0].set(b.add(l[0].get(), 2)), trick()]), b.push(r3, l[0].get())] }));
    script(mark(r), fast(5), mark(r), fast(100), mark(r));
    r = list('value-fn');
    const twice = p.func('twice', ['a'], [], (a) => ({ body: [], result: b.mul(a[0](), 2) }));
    script(mark(r), b.push(r, twice(21)), b.push(r, twice(twice(1.5))), b.push(r, b.add(twice(1), twice('3'))));
    r = list('value-fn-loop');
    const r4 = r;
    const slow = p.func('slow', ['a'], ['s'], (a, l) => ({ body: [l[0].set(0), b.repeat(a[0](), [l[0].set(b.add(l[0].get(), 1)), b.push(r4, 'round')])], result: l[0].get() }));
    script(mark(r), b.push(r, slow(2)));
    r = list('recursion');
    const r5 = r;
    const fact = p.func('fact', ['a'], [], (a, l, self) => ({ body: [], result: 0 }));
    void fact;
    const down = p.func('down', ['a'], [], (a, l, self) => ({ body: [b.push(r5, a[0]()), b.iff(b.cmp(a[0](), 'GREATER', 0), [self(b.sub(a[0](), 1))]), b.push(r5, b.getv(tick))] }));
    script(mark(r), down(3), mark(r));
    r = list('stop-in-fn');
    const r6 = r;
    const stopper = p.func('stopper', [], [], () => ({ body: [b.push(r6, 'in'), b.stopObject('thisThread'), b.push(r6, 'after stop')] }));
    script(mark(r), stopper(), b.push(r, 'caller goes on'), mark(r));
    r = list('stop-in-value-fn');
    const r7 = r;
    const vstop = p.func('vstop', [], [], () => ({ body: [b.push(r7, 'in'), b.stopObject('thisThread'), b.push(r7, 'after stop')], result: 'returned' }));
    script(mark(r), b.push(r, vstop()), mark(r));
    r = list('count-reread');
    const r8 = r;
    const three = p.func('three', [], [], () => ({ body: [b.push(r8, 'called')], result: 3 }));
    script(b.repeat(three(), [mark(r)]), mark(r));
    r = list('fn-trick');
    const r9 = r;
    const tr = p.func('tr', [], [], () => ({ body: [b.push(r9, 'f'), trick(), b.push(r9, 'after trick')] }));
    script(b.repeat(3, [mark(r), tr(), mark(r)]), mark(r));
    r = list('local-reset');
    const r10 = r;
    const loc = p.func('loc', [], ['q'], (a, l) => ({ body: [b.push(r10, l[0].get()), l[0].set(b.add(l[0].get(), 5)), b.push(r10, l[0].get())] }));
    script(loc(), loc());
});

timing('tricks-outside-loops', 30, ({ list, mark, script, p }) => {
    let r = list('trick-in-if');
    script(mark(r), b.iff(b.T(), [mark(r), trick(), mark(r)]), mark(r), b.waitSec(0), mark(r));
    r = list('stop-in-if');
    script(mark(r), b.iff(b.T(), [mark(r), b.stopRepeat(), mark(r)]), mark(r), b.waitSec(0), mark(r));
    r = list('continue-in-if');
    script(mark(r), b.iff(b.T(), [mark(r), b.continueRepeat(), mark(r)]), mark(r), b.waitSec(0), mark(r));
    r = list('trick-in-two-ifs');
    script(mark(r), b.iff(b.T(), [b.iff(b.T(), [mark(r), trick(), mark(r)]), b.push(r, 'inner done')]), mark(r));
    r = list('stop-in-two-ifs');
    script(mark(r), b.iff(b.T(), [b.ifelse(b.F(), [], [mark(r), b.stopRepeat(), mark(r)]), b.push(r, 'inner done')]), mark(r));
    r = list('stop-top-level');
    script(mark(r), b.stopRepeat(), mark(r), b.waitSec(0), mark(r));
    r = list('continue-top-level');
    script(mark(r), b.continueRepeat(), mark(r), b.waitSec(0), mark(r));
    r = list('set-top-level');
    const x = p.variable('x1', 'unset');
    script(mark(r), b.setv(x, b.continueRepeat()), mark(r), b.push(r, b.getv(x)));
    r = list('set-in-if');
    const y = p.variable('y1', 'unset');
    script(mark(r), b.iff(b.T(), [mark(r), b.setv(y, b.continueRepeat()), mark(r)]), mark(r), b.push(r, b.getv(y)));
    r = list('if-condition-top-level');
    script(mark(r), b.iff(b.continueRepeat(), [mark(r)]), mark(r), b.iff(b.not(b.stopRepeat()), [mark(r)]), mark(r));
    r = list('if-condition-in-if');
    script(mark(r), b.iff(b.T(), [mark(r), b.iff(b.continueRepeat(), [mark(r), b.push(r, 'body')]), b.push(r, 'rest')]), mark(r), b.waitSec(0), mark(r));
    r = list('wait-sec-in-if');
    script(mark(r), b.iff(b.T(), [mark(r), b.waitSec(b.stopRepeat()), mark(r)]), mark(r));
});

timing('tricks-in-loops', 60, ({ list, mark, script, p }) => {
    let r = list('ifelse-condition');
    script(b.repeat(3, [mark(r), b.ifelse(b.continueRepeat(), [b.push(r, 'yes')], [b.push(r, 'no')]), mark(r)]), mark(r));
    r = list('ifelse-condition-not');
    script(b.repeat(3, [mark(r), b.ifelse(b.not(b.continueRepeat()), [b.push(r, 'yes')], [b.push(r, 'no')]), mark(r)]), mark(r));
    r = list('if-condition-not');
    script(b.repeat(3, [mark(r), b.iff(b.not(b.continueRepeat()), [b.push(r, 'yes')]), mark(r)]), mark(r));
    r = list('if-condition-empty');
    script(b.repeat(3, [mark(r), b.iff(b.continueRepeat(), []), mark(r)]), mark(r));
    r = list('repeat-count');
    script(b.repeat(3, [mark(r), b.repeat(b.continueRepeat(), [b.push(r, 'in')]), mark(r)]), mark(r));
    r = list('while-condition');
    script(b.repeat(3, [mark(r), b.whileTrue(b.stopRepeat(), [b.push(r, 'in')]), mark(r)]), mark(r));
    r = list('until-condition');
    script(b.repeat(3, [mark(r), b.until(b.stopRepeat(), [b.push(r, 'in')]), mark(r)]), mark(r));
    r = list('trick-in-if-in-loop');
    script(b.repeat(3, [mark(r), b.iff(b.T(), [b.iff(b.T(), [trick()]), b.push(r, 'x')]), mark(r)]), mark(r));
    r = list('stop-in-if-in-loop');
    script(b.repeat(3, [mark(r), b.iff(b.T(), [b.stopRepeat()]), mark(r)]), mark(r));
    r = list('continue-in-if-in-loop');
    script(b.repeat(3, [mark(r), b.iff(b.T(), [b.continueRepeat()]), mark(r)]), mark(r));
    r = list('trick-in-child-of-loop');
    script(b.repeat(3, [mark(r), b.iff(b.continueRepeat(), [b.push(r, 'a'), trick(), b.push(r, 'b')]), mark(r)]), mark(r));
    r = list('stop-in-child-of-loop');
    script(b.repeat(3, [mark(r), b.iff(b.continueRepeat(), [b.push(r, 'a'), b.stopRepeat(), b.push(r, 'b')]), mark(r)]), mark(r));
    r = list('inner-loop-in-child');
    script(b.repeat(2, [mark(r), b.iff(b.continueRepeat(), [b.repeat(2, [mark(r)]), b.push(r, 'after inner')]), mark(r)]), mark(r));
    r = list('two-loops');
    script(b.repeat(2, [b.repeat(2, [mark(r), b.iff(b.stopRepeat(), [b.push(r, 'in')]), mark(r)]), b.push(r, 'outer')]), mark(r));
    r = list('count-reread-trick');
    const c = p.variable('c1', 0);
    const three = p.func('three2', [], [], () => ({ body: [b.chgv(c, 1)], result: 3 }));
    script(b.repeat(three(), [mark(r), trick()]), mark(r), b.push(r, b.getv(c)));
    r = list('math-in-loop');
    const z = p.variable('z1', 'unset');
    script(b.repeat(3, [mark(r), b.setv(z, b.join(b.stopRepeat(), b.continueRepeat())), mark(r)]), mark(r), b.push(r, b.getv(z)));
});

timing('tricks-in-functions', 60, ({ list, mark, script, p, tick }) => {
    let r = list('fn-stop');
    const r1 = r;
    const f1 = p.func('f1', [], [], () => ({ body: [b.push(r1, 'f'), b.stopRepeat(), b.push(r1, 'after')] }));
    script(b.repeat(2, [mark(r), f1(), mark(r)]), mark(r));
    r = list('fn-continue');
    const r2 = r;
    const f2 = p.func('f2', [], [], () => ({ body: [b.push(r2, 'f'), b.continueRepeat(), b.push(r2, 'after')] }));
    script(b.repeat(2, [mark(r), f2(), mark(r)]), mark(r));
    r = list('fn-if-trick');
    const r3 = r;
    const f3 = p.func('f3', [], [], () => ({ body: [b.iff(b.T(), [b.push(r3, 'f'), trick(), b.push(r3, 'in if')]), b.push(r3, 'after')] }));
    script(b.repeat(2, [mark(r), f3(), mark(r)]), mark(r));
    r = list('fn-if-condition');
    const r4 = r;
    const f4 = p.func('f4', [], [], () => ({ body: [b.iff(b.continueRepeat(), [b.push(r4, 'body')]), b.push(r4, 'after')] }));
    script(b.repeat(2, [mark(r), f4(), mark(r)]), mark(r));
    r = list('fn-loop-trick-then-more');
    const r5 = r;
    const f5 = p.func('f5', [], [], () => ({ body: [b.repeat(3, [b.push(r5, 'i'), trick()]), b.push(r5, 'after'), trick(), b.push(r5, 'never')] }));
    script(mark(r), f5(), mark(r));
    r = list('call-with-flow-argument');
    const r6 = r;
    const f6 = p.func('f6', ['a'], [], (a) => ({ body: [b.push(r6, a[0]())] }));
    script(b.repeat(3, [mark(r), f6(b.continueRepeat()), mark(r)]), mark(r));
    r = list('waiting-call-with-flow-argument');
    const r7 = r;
    const f7 = p.func('f7', ['a'], [], (a) => ({ body: [b.push(r7, a[0]()), b.repeat(2, [b.push(r7, b.getv(tick))]), b.push(r7, 'end')] }));
    script(b.repeat(3, [mark(r), f7(b.stopRepeat()), mark(r)]), mark(r));
    r = list('fn-set-flow');
    const r8 = r;
    const q = p.variable('q1', 'unset');
    const f8 = p.func('f8', [], [], () => ({ body: [b.push(r8, 'f'), b.setv(q, b.continueRepeat()), b.push(r8, 'after')] }));
    script(mark(r), f8(), mark(r), b.push(r, b.getv(q)));
    r = list('value-fn-trick');
    const r9 = r;
    const f9 = p.func('f9', [], ['i'], (a, l) => ({ body: [l[0].set(0), b.repeat(5, [l[0].set(b.add(l[0].get(), 1)), trick()]), b.push(r9, 'counted')], result: l[0].get() }));
    script(mark(r), b.push(r, f9()), mark(r));
});

timing('other-threads', 30, ({ list, mark, script, p, tick }) => {
    // "stop the other scripts of this object" takes them out of the list Entry is walking
    const q = list('q');
    const r = list('r');
    const say = (name) => b.push(q, b.join(name, b.getv(tick)));
    script(b.repeat(6, [say('a')]));
    script(b.repeat(1, [say('b')]));
    script(b.repeat(2, []), mark(r), b.stopObject('otherThread'), mark(r), b.repeat(3, [mark(r)]));
    script(b.repeat(6, [say('c')]));
    script(b.repeat(6, [say('d')]));
    return { objects: [{ name: 'other', stacks: [
        b.onStart(b.repeat(6, [say('o1-')])),
        b.onStart(b.repeat(1, [])),
        b.onStart(b.repeat(1, [])),
        b.onStart(b.repeat(3, []), b.stopObject('otherThread'), b.repeat(2, [say('o-stopper')])),
        b.onStart(b.repeat(6, [say('o2-')])),
    ] }] };
});

timing('messages-clones', 60, ({ list, mark, script, stack, p, tick }) => {
    const m1 = p.message('m1');
    const m2 = p.message('m2');
    const m3 = p.message('m3');
    let r = list('cast');
    const got = list('got');
    script(mark(r), b.cast(m1), mark(r), b.waitSec(0), mark(r), b.cast(m1), b.cast(m1), mark(r));
    stack(b.onMessage(m1, b.push(got, b.getv(tick)), b.repeat(2, [b.push(got, b.getv(tick))])));
    r = list('cast-wait');
    const got2 = list('got2');
    script(mark(r), b.castWait(m2), mark(r), b.castWait(m3), mark(r));
    stack(b.onMessage(m2, b.push(got2, b.getv(tick)), b.repeat(3, [b.push(got2, b.getv(tick))])));
    stack(b.onMessage(m2, b.push(got2, 'second')));
    stack(b.onMessage(m3, b.push(got2, 'instant')));
    r = list('clone');
    const born = list('born');
    const cv = p.variable('cv');
    script(b.waitSec(0), mark(r), b.createClone('self'), mark(r), b.createClone('self'), mark(r), b.repeat(4, []), mark(r));
    stack(b.onClone(b.chgv(cv, 1), b.push(born, b.getv(tick)), b.repeat(2, [b.push(born, b.getv(cv))]), b.deleteClone(), b.push(born, 'after delete')));
    r = list('other-thread');
    const ot = list('ot');
    script(b.repeat(6, [b.push(ot, 'a')]));
    script(b.repeat(2, []), b.stopObject('otherThread'), mark(r), b.repeat(2, [mark(r)]));
});

timing('stop-this-object', 20, ({ list, mark, script }) => {
    const r = list('r');
    const q = list('q');
    script(b.repeat(10, [b.push(q, 'a')]));
    script(b.repeat(2, []), mark(r), b.stopObject('thisObject'), mark(r));
    script(b.repeat(10, [b.push(q, 'b')]));
    return { objects: [{ name: 'other', stacks: [b.onStart(b.repeat(5, [b.push(q, 'other')]))] }] };
});
timing('stop-all', 20, ({ list, mark, script }) => {
    const r = list('r');
    const q = list('q');
    script(b.repeat(10, [b.push(q, 'a')]));
    script(b.repeat(2, []), mark(r), b.stopObject('all'), mark(r));
    return { objects: [{ name: 'other', stacks: [b.onStart(b.repeat(5, [b.push(q, 'other')]))] }] };
});
timing('stop-this-only', 20, ({ list, mark, script }) => {
    const r = list('r');
    const q = list('q');
    script(b.repeat(10, [b.push(q, 'a')]));
    script(b.repeat(2, []), mark(r), b.stopObject('thisOnly'), mark(r));
    script(b.repeat(10, [b.push(q, 'b')]));
});

timing('motion', 30, ({ list, script, p }) => {
    const r = list('pos');
    const B = b.B;
    const where = () => [b.push(r, B('coordinate_object', [null, 'self', null, 'x'])), b.push(r, B('coordinate_object', [null, 'self', null, 'y'])),
        b.push(r, B('coordinate_object', [null, 'self', null, 'rotation'])), b.push(r, B('coordinate_object', [null, 'self', null, 'direction']))];
    script(
        B('locate_xy', [n(10), n(20), null]), ...where(),
        B('move_x', [n(0.1), null]), B('move_x', [n(0.2), null]), B('move_y', [n(-33.3), null]), ...where(),
        B('rotate_relative', [n(30), null]), B('move_direction', [n(10), null]), ...where(),
        B('direction_relative', [n(45), null]), B('move_direction', [n(7.5), null]), ...where(),
        B('rotate_absolute', [n(-90), null]), B('direction_absolute', [n(400), null]), ...where(),
        B('locate_x', [n(-240), null]), B('locate_y', [n(135), null]), B('move_direction', [n(3), null]), ...where(),
        B('move_xy_time', [n(0.05), n(30), n(-30), null]), ...where(),
        B('locate_xy_time', [n(0.05), n(1), n(2), null]), ...where(),
        B('rotate_by_time', [n(0.05), n(90), null]), ...where(),
        B('direction_relative_duration', [n(0.05), n(90), null]), ...where(),
        B('move_xy_time', [n(0), n(5), n(5), null]), ...where(),
    );
    void p;
});

/* Real-time and shared variables and lists, with no server (as in a work file, or for a viewer who
   is not signed in): a write to a real-time variable is a promise in Entry, so the thread goes on
   a frame later and the value lands after the frame. */
const markAs = (p, id, what) => { p.variables.find((v) => v.id === id)[what] = true; return id; };
timing('realtime', 60, ({ list, mark, script, p, tick }) => {
    const rt = (id) => markAs(p, id, 'isRealTime');
    const at = (n) => b.waitUntil(b.cmp(b.getv(tick), 'GREATER', n - 1));
    let r = list('rt-set');
    const a = rt(p.variable('rta', 1));
    script(mark(r), b.setv(a, 5), mark(r), b.push(r, b.getv(a)), b.chgv(a, 2), mark(r), b.push(r, b.getv(a)),
        b.setv(a, 'x'), b.chgv(a, 1), b.push(r, b.getv(a)), mark(r), b.setv(a, b.add(b.getv(a), 'y')), b.push(r, b.getv(a)), mark(r));
    // what threads before and after the writer read in the frame of the write and in the next ones
    const c = rt(p.variable('rtc', 0));
    const before = list('rt-seen-before');
    const after = list('rt-seen-after');
    script(at(5), b.repeat(6, [b.push(before, b.getv(c))]));
    script(at(6), b.setv(c, 7), b.setv(c, 8), b.chgv(c, 1));
    script(at(5), b.repeat(6, [b.push(after, b.getv(c))]));
    // two threads change the same variable in one frame
    const d = rt(p.variable('rtd', 10));
    r = list('rt-race');
    script(at(12), b.chgv(d, 1), mark(r));
    script(at(12), b.chgv(d, 1), mark(r), b.push(r, b.getv(d)));
    // loops: the write as the last block of the round, not the last, inside an if
    const e = rt(p.variable('rte', 0));
    r = list('rt-loop-last');
    script(at(15), mark(r), b.repeat(3, [b.chgv(e, 1)]), mark(r), b.push(r, b.getv(e)));
    r = list('rt-loop-first');
    const r1 = r;
    script(at(15), mark(r), b.repeat(3, [b.chgv(e, 1), b.push(r1, b.getv(tick))]), mark(r));
    r = list('rt-loop-if');
    script(at(15), mark(r), b.repeat(3, [b.iff(b.T(), [b.chgv(e, 1)])]), mark(r));
    r = list('rt-loop-ifelse');
    script(at(15), mark(r), b.repeat(2, [b.ifelse(b.F(), [], [b.chgv(e, 1)])]), mark(r), b.forever([b.setv(e, 0), b.stopRepeat()]), mark(r));
    r = list('rt-loop-nested');
    script(at(15), mark(r), b.repeat(2, [b.repeat(2, [b.setv(e, 1)])]), mark(r));
});
timing('realtime-lists', 60, ({ list, mark, script, p, tick }) => {
    const rt = (id) => markAs(p, id, 'isRealTime');
    const shared = (id) => markAs(p, id, 'isCloud');
    const at = (n) => b.waitUntil(b.cmp(b.getv(tick), 'GREATER', n - 1));
    const L = rt(p.list('rtl', ['a', 'b']));
    let r = list('rt-append');
    script(mark(r), b.push(L, 'c'), mark(r), b.push(r, b.len(L)), b.push(L, 'd'), b.push(r, b.len(L)), at(4), mark(r), b.push(r, b.len(L)), b.push(r, b.item(L, 4)));
    const M = rt(p.list('rtm', [1, 2, 3, 4]));
    r = list('rt-list-ops');
    script(mark(r), b.remove(M, 1), mark(r), b.push(r, b.len(M)), b.push(r, b.item(M, 1)), b.insert(M, 1, 'x'), mark(r), b.push(r, b.item(M, 1)),
        b.put(M, 2, 'y'), mark(r), b.push(r, b.item(M, 2)), b.push(r, b.len(M)), b.insert(M, 5, 'end'), mark(r), b.push(r, b.item(M, 5)));
    const seen = list('rt-list-seen');
    const N = rt(p.list('rtn', [1]));
    script(at(8), b.repeat(4, [b.push(seen, b.len(N))]));
    script(at(9), b.push(N, 2), b.remove(N, 1), b.push(N, 3));
    script(at(8), b.repeat(4, [b.push(seen, b.len(N)), b.push(seen, b.item(N, 1))]));
    r = list('rt-list-loop');
    const O = rt(p.list('rto', []));
    script(at(14), mark(r), b.repeat(3, [b.push(O, 1)]), mark(r), b.repeat(3, [b.remove(O, 1)]), mark(r), b.push(r, b.len(O)));
    // a shared (not real-time) list: adding to it takes a frame, nothing else does
    const S = shared(p.list('shared', ['a']));
    const sv = shared(p.variable('sharedv', 1));
    r = list('shared');
    script(mark(r), b.push(S, 'b'), mark(r), b.push(r, b.len(S)), b.remove(S, 1), b.insert(S, 1, 'c'), b.put(S, 1, 'd'), mark(r), b.setv(sv, 2), b.chgv(sv, 3), mark(r), b.push(r, b.getv(sv)),
        b.repeat(2, [b.push(S, 'e')]), mark(r), b.repeat(2, [b.push(S, 'f'), b.push(r, b.len(S))]), mark(r));
    // shared and real-time at once: adding to such a list is waited for
    const both = shared(rt(p.list('both', ['a'])));
    const bv = shared(rt(p.variable('bothv', 1)));
    r = list('both-flags');
    script(at(30), mark(r), b.push(both, 'b'), mark(r), b.push(r, b.len(both)), b.setv(bv, 2), mark(r), b.push(r, b.getv(bv)), b.repeat(2, [b.push(both, 'c')]), mark(r), b.push(r, b.len(both)));
});
timing('realtime-functions', 80, ({ list, mark, script, p, tick }) => {
    const rt = (id) => markAs(p, id, 'isRealTime');
    const at = (n) => b.waitUntil(b.cmp(b.getv(tick), 'GREATER', n - 1));
    const a = rt(p.variable('rta', 0));
    const L = rt(p.list('rtl', []));
    const T = () => b.getv(tick);
    let r = list('fn-write-last');
    const r1 = r;
    const last = p.func('last', [], [], () => ({ body: [b.push(r1, T()), b.setv(a, 1)] }));
    script(mark(r), last(), mark(r), last(), mark(r));
    r = list('fn-write-first');
    const r2 = r;
    const first = p.func('first', [], [], () => ({ body: [b.setv(a, 2), b.push(r2, T()), b.push(r2, b.getv(a))] }));
    script(at(8), mark(r), first(), mark(r));
    r = list('fn-two-writes');
    const r3 = r;
    const two = p.func('two', [], [], () => ({ body: [b.setv(a, 3), b.push(r3, T()), b.chgv(a, 1), b.push(r3, T()), b.push(r3, b.getv(a))] }));
    script(at(14), mark(r), two(), mark(r));
    // what the other threads see of the blocks after a write inside a function
    const seenB = list('fn-seen-before');
    const seenA = list('fn-seen-after');
    const flag = p.variable('flag', 0);
    const setter = p.func('setter', [], [], () => ({ body: [b.setv(a, 9), b.setv(flag, 1), b.setv(a, 10), b.setv(flag, 2)] }));
    script(at(20), b.repeat(6, [b.push(seenB, b.getv(flag))]));
    script(at(21), setter(), b.setv(flag, 3));
    script(at(20), b.repeat(6, [b.push(seenA, b.getv(flag))]));
    r = list('fn-nested');
    const r4 = r;
    const inner = p.func('inner', [], [], () => ({ body: [b.setv(a, 4), b.push(r4, T())] }));
    const outer = p.func('outer', [], [], () => ({ body: [b.push(r4, T()), inner(), b.push(r4, T()), inner(), b.push(r4, T())] }));
    script(at(30), mark(r), outer(), mark(r));
    r = list('fn-loop');
    const r5 = r;
    const looped = p.func('looped', [], [], () => ({ body: [b.repeat(3, [b.chgv(a, 1)]), b.push(r5, T()), b.repeat(2, [b.chgv(a, 1), b.push(r5, T())]), b.push(r5, T())] }));
    script(at(40), mark(r), looped(), mark(r));
    r = list('fn-then-wait');
    const r6 = r;
    const waits = p.func('waits', [], [], () => ({ body: [b.setv(a, 5), b.push(r6, T()), b.waitUntil(b.cmp(T(), 'GREATER', 0)), b.push(r6, T()), b.repeat(2, [b.push(r6, T())]), b.push(r6, T())] }));
    script(at(52), mark(r), waits(), mark(r));
    r = list('fn-call-last-in-loop');
    const r7 = r;
    script(at(60), mark(r), b.repeat(2, [last()]), mark(r), b.repeat(2, [first()]), mark(r));
    r = list('fn-append');
    const r8 = r;
    const adds = p.func('adds', [], [], () => ({ body: [b.push(L, 1), b.push(r8, b.len(L)), b.remove(L, 1), b.push(r8, T()), b.push(r8, b.len(L))] }));
    script(at(70), b.push(L, 0), at(72), mark(r), adds(), mark(r));
});
timing('realtime-functions-2', 110, ({ list, mark, script, stack, p, tick }) => {
    const rt = (id) => markAs(p, id, 'isRealTime');
    const shared = (id) => markAs(p, id, 'isCloud');
    const at = (n) => b.waitUntil(b.cmp(b.getv(tick), 'GREATER', n - 1));
    const T = () => b.getv(tick);
    const a = rt(p.variable('rta', 0));
    // a slide variable: Entry puts the value into it before it asks the server
    const s = rt(p.variable('rts', 1));
    Object.assign(p.variables.find((v) => v.id === s), { variableType: 'slide', minValue: 0, maxValue: 10 });
    const sb = list('slide-before');
    const sa = list('slide-after');
    let r = list('slide');
    script(at(4), b.repeat(5, [b.push(sb, b.getv(s))]));
    script(at(5), mark(r), b.setv(s, 3), mark(r), b.push(r, b.getv(s)), b.chgv(s, 20), mark(r), b.push(r, b.getv(s)));
    script(at(4), b.repeat(5, [b.push(sa, b.getv(s))]));
    // functions that give a value (one call in a block: Entry runs two calls of one block side by side, which is not done here)
    r = list('fn-value');
    const r1 = r;
    const q = p.variable('q', 0);
    const vf = p.func('vf', [], [], () => ({ body: [b.push(r1, T()), b.setv(a, 6), b.push(r1, T())], result: 7 }));
    script(at(12), mark(r), b.setv(q, vf()), mark(r), b.push(r, b.getv(q)), b.setv(q, b.add(vf(), 1)), mark(r), b.push(r, b.getv(q)));
    // a write inside an if, in a function
    r = list('fn-if');
    const r2 = r;
    const fi = p.func('fi', [], [], () => ({ body: [b.iff(b.T(), [b.setv(a, 1)]), b.push(r2, T()), b.iff(b.T(), [b.setv(a, 2), b.push(r2, T())]), b.push(r2, T())] }));
    script(at(24), mark(r), fi(), mark(r));
    // a handler with writes, waited for
    const m = p.message('rtmsg');
    r = list('cast-wait');
    const r3 = r;
    script(at(34), mark(r), b.castWait(m), mark(r));
    stack(b.onMessage(m, b.setv(a, 3), b.push(r3, T()), b.chgv(a, 1), b.push(r3, T())));
    // adding to a shared list inside a function
    const S = shared(p.list('sharedl', []));
    r = list('fn-shared');
    const r4 = r;
    const fsh = p.func('fsh', [], [], () => ({ body: [b.push(S, 1), b.push(r4, T()), b.push(S, 2), b.push(r4, T())] }));
    script(at(44), mark(r), fsh(), mark(r));
    // places Entry takes although they are none (it hands them to Array.splice as they are);
    // the others stop the work with an error in Entry, for an ordinary list as well
    const W = rt(p.list('rtw', [1, 2, 3]));
    r = list('odd-places');
    script(at(52), mark(r), b.insert(W, 4, 'end'), mark(r), b.remove(W, 0), mark(r), b.push(r, b.len(W)), b.remove(W, 1.5), mark(r), b.push(r, b.len(W)),
        b.insert(W, 1.5, 'half'), mark(r), b.push(r, b.len(W)), b.remove(W, -1), mark(r), b.push(r, b.len(W)));
    // a function that stops its thread after a write
    r = list('fn-stop');
    const r5 = r;
    const st = p.func('st', [], [], () => ({ body: [b.setv(a, 8), b.push(r5, T()), b.stopObject('thisThread'), b.push(r5, 'no')] }));
    script(at(76), mark(r), st(), mark(r));
    // a function that gives a value, in a loop's condition and in an if
    r = list('fn-cond');
    const r6 = r;
    const cnt = p.variable('cnt', 0);
    const vc = p.func('vc', [], [], () => ({ body: [b.chgv(cnt, 1), b.setv(a, b.getv(cnt))], result: b.getv(cnt) }));
    script(at(80), mark(r), b.until(b.cmp(vc(), 'GREATER', 2), [b.push(r6, T())]), mark(r), b.iff(b.cmp(vc(), 'GREATER', 0), [mark(r)]), mark(r));
    // a write, then a loop without one, in a function; and a function that calls one as its last block
    r = list('fn-tail');
    const r7 = r;
    const lp = p.func('lp', [], [], () => ({ body: [b.setv(a, 1), b.repeat(2, [b.push(r7, T())]), b.push(r7, T())] }));
    const callsLast = p.func('callsLast', [], [], () => ({ body: [b.push(r7, T()), lp()] }));
    script(at(92), mark(r), lp(), mark(r), callsLast(), mark(r));
    // a function with a write that is not reached
    r = list('fn-unreached');
    const un = p.func('un', ['x'], [], (x) => ({ body: [b.iff(b.cmp(x[0](), 'GREATER', 0), [b.setv(a, 1)])] }));
    script(at(102), mark(r), un(0), mark(r), b.repeat(2, [un(0)]), mark(r), un(1), mark(r), b.repeat(2, [un(1)]), mark(r));
});

/* The size blocks, one after the other: on the object, on a clone of it (made when it had been given another size) and on a
   clone of that clone. "to the first size" is the size a clone had when it was made; "to n percent" (an old block) goes by
   the size the object had at the start, also in clones. */
const SIZES = {
    none: () => [], 'set 50': () => [b.B('set_scale_size', [n(50), null])], 'grow 13': () => [b.B('change_scale_size', [n(13), null])],
    'shrink 200': () => [b.B('change_scale_size', [n(-200), null])], 'wide +20': () => [b.B('stretch_scale_size', ['WIDTH', n(20), null])],
    'high -8': () => [b.B('stretch_scale_size', ['HEIGHT', n(-8), null])], 'flip x': () => [b.B('flip_x', [null])], 'flip y': () => [b.B('flip_y', [null])],
    first: () => [b.B('reset_scale_size', [null])], '150%': () => [b.B('set_scale_percent', [n(150), null])],
    '-40%': () => [b.B('set_scale_percent', [n(-40), null])], '+10%': () => [b.B('change_scale_percent', [n(10), null])],
    '-130%': () => [b.B('change_scale_percent', [n(-130), null])],
};
for (const [part, before] of [['none', 'set 50', 'wide +20'], ['flip y', '150%', 'high -8'], ['+10%', 'flip x', '-40%']].entries()) {
    const names = Object.keys(SIZES);
    cases.push({ name: `sizes-${part + 1}`, group: 'sizes', ticks: names.length ** 2 + 6,
        // every clone writes down what was done to it: its number, and an x behind it for a clone of a clone
        about: (object, clone) => { const k = parseInt(clone.text, 10); return `${object}; clone: ${names[Math.floor(k / names.length)]}${clone.text.endsWith('x') ? `; its clone: ${names[k % names.length]}` : ''}`; },
        make() {
            const p = new Project(`sizes-${part + 1}`);
            for (const first of before) {
                const oid = `obj${part}${before.indexOf(first)}`;
                const k = p.variable('k', -1, oid);
                const child = p.variable('child', 0, oid);
                const each = (value) => names.map((name, i) => b.iff(b.cmp(value(), 'EQUAL', i), SIZES[name]()));
                p.object(first, [
                    b.onStart(...SIZES[first](), b.repeat(names.length ** 2, [b.chgv(k, 1), b.createClone('self')])),
                    b.onClone(b.ifelse(b.cmp(b.getv(child), 'EQUAL', 0),
                        [b.B('text_write', [b.getv(k), null]), ...each(() => b.qm(b.getv(k), names.length, 'QUOTIENT')), b.setv(child, 1), b.createClone('self')],
                        [b.B('text_append', [b.s('x'), null]), ...each(() => b.qm(b.getv(k), names.length, 'MOD'))])),
                ], { scaleX: 0.7, scaleY: -1.3, lineBreak: true, width: 60, height: 24 }, oid);
            }
            return { project: p.json(), labels: {} };
        } });
}
/* What a clone takes over: its place, angles and picture's middle are rounded to 2 places, the scale is not. */
for (const rotateMethod of ['free', 'vertical', 'none']) timing(`clone-state-${rotateMethod}`, 12, ({ p, list, script, stack }) => {
    const B = b.B;
    const r = list('of clones');
    const gen = p.variable('gen', 0, 'main1');
    const go = [B('locate_xy', [b.div(100, 7), b.div(-500, 9), null]), B('rotate_absolute', [b.div(100, 3), null]), B('direction_absolute', [b.div(700, 3), null]),
        B('stretch_scale_size', ['WIDTH', b.div(10, 3), null]), B('change_effect_amount', ['transparency', b.div(100, 7), null]), B('add_effect_amount', ['brightness', b.div(100, 6), null])];
    script(...go, b.createClone('self'), B('hide', [null]), b.createClone('self'), B('move_x', [b.div(1, 700), null]), b.createClone('self'));
    stack(b.onClone(...['x', 'y', 'rotation', 'direction', 'size'].map((k) => b.push(r, B('coordinate_object', [null, 'self', null, k]))),
        b.chgv(gen, 1), b.iff(b.cmp(b.getv(gen), 'LESS', 4), [
            B('move_direction', [b.div(20, 3), null]), B('direction_relative', [b.div(500, 7), null]), B('rotate_relative', [b.div(50, 7), null]), b.createClone('self')])));
    return { sprite: true, entity: { rotateMethod, scaleX: 1.234567 }, oid: 'main1' };
});
/* Angles: every one is kept between 0 and 360, by the decimal digits. */
timing('angles', 4, ({ list, script }) => {
    const B = b.B;
    const r = list('angles');
    const read = () => ['rotation', 'direction'].map((k) => b.push(r, B('coordinate_object', [null, 'self', null, k])));
    for (const v of [0, 360, -360, 0.1, 359.9, 360.1, 719.9999999999999, 720.0000000000001, 1080.0000000000002, -0.1, -1e-20, 1e-20, -360.5, 142857.14285714287, -142857.14285714287,
        1e-7, 123456.789, 33.333, -33.333, 142857142857142.86, 376.1904761904762, 9007199254740991, 'abc', '-725.55']) {
        script(B('rotate_absolute', [b.lit(v), null]), B('direction_absolute', [b.lit(v), null]), ...read(), B('rotate_relative', [b.lit(v), null]), B('direction_relative', [b.lit(v), null]), ...read(),
            ...[1, 2, 3].flatMap(() => [B('rotate_relative', [n(107.77), null]), B('direction_relative', [n(-107.77), null]), ...read()]));
    }
});
/* The blocks that move: to another object, along an angle, back from the wall. */
for (const rotateMethod of ['free', 'vertical', 'none']) timing(`moves-${rotateMethod}`, 40, ({ p, list, script }) => {
    const B = b.B;
    const at = p.object('목표', [], { x: 33.3, y: -41.7, text: 'x' });
    const r = list('places');
    const read = () => ['x', 'y', 'rotation', 'direction'].map((k) => b.push(r, B('coordinate_object', [null, 'self', null, k])));
    const go = (x, y, turn, dir) => [B('locate_xy', [b.lit(x), b.lit(y), null]), B('rotate_absolute', [b.lit(turn), null]), B('direction_absolute', [b.lit(dir), null])];
    const steps = [];
    for (const [x, y, turn, dir] of [[0, 0, 0, 90], [-100.5, 77.25, 30, 0], [33.3, -41.7, 200, 45], [33.3, 100, 359, 270], [150, -41.7, -10.5, 720.25], [-7, -130, 100, 133.3]]) {
        steps.push(...go(x, y, turn, dir), B('see_angle_object', [at, null]), ...read(), B('move_direction', [b.lit(12.5), null]), ...read(), B('move_to_angle', [b.lit(10), b.lit(33.3), null]), ...read(),
            B('move_to_angle', [b.lit(-7.7), B('angle', ['-210']), null]), ...read(), b.push(r, B('distance_something', [null, at, null])), B('see_angle_object', ['mouse', null]), ...read(), b.push(r, B('distance_something', [null, 'mouse', null])),
            B('see_angle_object', ['main1', null]), ...read(), B('locate', [at, null]), ...read(), B('see_angle_object', [at, null]), ...read(), B('locate', ['mouse', null]), ...read());
        for (const wall of [[0, 134], [0, -134], [239, 0], [-239, 0], [239, 134]]) for (const d of [0, 45, 90, 180, 200, 300]) steps.push(...go(wall[0], wall[1], 0, d), B('bounce_wall', [null]), ...read(), B('move_direction', [b.lit(3), null]), B('bounce_wall', [null]), ...read());
    }
    script(...steps, B('locate_object_time', [b.lit(0.1), at, null]), ...read(), ...go(5, 6, 7, 8), B('locate_object_time', [b.lit(0), at, null]), ...read(), ...go(5, 6, 7, 8), B('locate_object_time', [b.lit(0.2), 'mouse', null]), ...read(),
        B('locate_xy_time', [b.lit(0.05), b.lit(10), b.lit(20), null]), ...read(), B('move_xy_time', [b.lit(0.05), b.lit(10.5), b.lit(20), null]), ...read());
    return { sprite: true, entity: { rotateMethod }, oid: 'main1' };
});
/* Touching: the walls, the mouse, another object, a clone; small, turned, hidden, clear. */
timing('touching', 6, ({ p, list, script }) => {
    const B = b.B;
    const other = p.sprite('벽돌', [b.onStart(b.createClone('self'), B('locate_xy', [b.lit(-120), b.lit(60), null]))], { x: 50, y: 20, scaleX: 2 });
    const r = list('touching');
    const labels = [];
    let how = '';
    const read = (what) => ['wall', 'wall_up', 'wall_down', 'wall_left', 'wall_right', 'mouse', other].map((k) => { labels.push(`${k === other ? 'the other' : k} at ${how}, ${what}`); return b.push(r, B('reach_something', [null, k, null])); });
    const steps = [b.waitSec(0), b.waitSec(0)];
    for (const [x, y] of [[0, 0], [50, 20], [109, 20], [111, 20], [-120, 60], [221, 0], [219.4, 0], [-221, 0], [0, 126], [0, 124.4], [0, -126], [300, 0], [50, 45]]) {
        how = `${x},${y}`;
        steps.push(B('locate_xy', [b.lit(x), b.lit(y), null]), B('rotate_absolute', [b.lit(0), null]), B('set_scale_size', [b.lit(30), null]), ...read('size 30'), B('rotate_absolute', [b.lit(90), null]), ...read('turned 90'), B('rotate_absolute', [b.lit(33), null]), ...read('turned 33'), B('set_scale_size', [b.lit(5), null]), ...read('size 5'),
            B('change_effect_amount', ['transparency', b.lit(100), null]), ...read('clear'), B('erase_all_effects', [null]), B('hide', [null]), ...read('hidden'), B('show', [null]));
    }
    script(...steps);
    return { sprite: true, labels: { touching: labels } };
});
/* Pictures one after the other, effects beyond their limits, colours as numbers. */
timing('looks', 4, ({ p, list, script }) => {
    const B = b.B;
    const r = list('looks');
    const index = () => b.push(r, B('coordinate_object', [null, 'self', null, 'picture_index']));
    script(...['next', 'next', 'next', 'prev', 'prev', 'prev', 'prev'].flatMap((w) => [B('change_to_next_shape', [w, null]), index()]));
    for (const c of ['#ff0000', 'FF8000', '#abc', '#12345', 'red', '', '#ABCDEF', '#1234567', 255]) for (const k of ['r', 'g', 'b']) script(b.push(r, B('change_hex_to_rgb', [b.lit(c), k])));
    for (const [x, y, z] of [[1, 2, 3], [255, 255, 255], [256, 0, 0], [-1, 0, 0], [0, 300, 0], [0, -5, 9], [1.7, 2.2, 3.9], [12.5, 0, 0.4], [1000, 1000, 1000], [0, 0, 255.9]]) script(b.push(r, B('change_rgb_to_hex', [b.lit(x), b.lit(y), b.lit(z)])));
    return { sprite: true, entity: { names: ['가', '나', '다'] } };
});
for (const [name, steps] of Object.entries({
    'over and under': [['color', 150], ['brightness', 150], ['transparency', 150], ['color', -400], ['brightness', -300], ['transparency', -20]], small: [['color', 33.3], ['brightness', -33.3], ['transparency', 33.3], ['brightness', 0.1]],
})) for (const how of ['add_effect_amount', 'change_effect_amount']) timing(`effects-${how}-${name.replace(/ /g, '-')}`, 3, ({ script, stack }) => {
    script(...steps.map(([k, v]) => b.B(how, [k, b.lit(v), null])), b.createClone('self'), ...steps.slice(0, 2).map(([k, v]) => b.B(how, [k, b.lit(v), null])));
    stack(b.onClone(b.B('add_effect_amount', ['color', b.lit(7), null]), b.B('add_effect_amount', ['transparency', b.lit(5), null])));
    return { sprite: true };
});
/* The pen and the fill: what they are set to, with and without a stroke, before and after erasing, and in a clone. */
for (const first of ['none', 'pen', 'fill']) for (const [at, last] of [[], [['brush_erase_all', null]], [['brush_stamp', null]], [['stop_drawing', null], ['stop_fill', null]], [['start_drawing', null], ['locate_xy', 10, 20, null], ['brush_erase_all', null], ['locate_xy', 30, 20, null]]].entries()) timing(`pen-${first}-${at}`, 3, ({ script, stack }) => {
    const B = b.B;
    const steps = [['set_color', '#12ab9f'], ['set_fill_color', 'abc'], ['set_thickness', 5.5], ['change_thickness', -10], ['change_thickness', 2.25], ['set_brush_tranparency', 130], ['change_brush_transparency', -33.3], ['set_color', 'nothing']];
    const make = ([type, ...values]) => B(type, values.length ? [...values.map((v) => (v === null ? null : b.lit(v))), ...(values.at(-1) === null ? [] : [null])] : [null]);
    const begin = first === 'none' ? [] : [B(first === 'pen' ? 'start_drawing' : 'start_fill', [null]), B('locate_xy', [b.lit(50), b.lit(50), null])];
    script(...begin, ...steps.map(make), ...last.map(make), b.createClone('self'), B('change_thickness', [b.lit(-0.5), null]));
    stack(b.onClone(B('move_x', [b.lit(5), null]), B('change_thickness', [b.lit(3), null]), ...(at % 2 ? [B('brush_erase_all', [null])] : [])));
    return { sprite: true };
});
/* What lies over what: objects, clones, pens and stamps, one step or all the way. */
for (const [k, where] of ['FRONT', 'FORWARD', 'BACKWARD', 'BACK'].entries()) for (const with_ of ['alone', 'pens']) timing(`order-${where}-${with_}`, 6, ({ p, script, stack }) => {
    const B = b.B;
    const ink = with_ === 'pens' ? [B('start_drawing', [null]), B('move_x', [b.lit(5), null]), B('brush_stamp', [null]), B('start_fill', [null])] : [];
    for (const name of ['a', 'b', 'c']) p.sprite(name, [b.onStart(...(name === 'b' ? ink : []), b.createClone('self')), b.onClone(...(name === 'c' ? ink : []), b.waitSec(0), B('change_object_index', [['BACK', 'BACKWARD', 'FORWARD', 'FRONT'][k], null]))], {}, `o_${name}`);
    script(b.waitSec(0), ...ink, B('change_object_index', [where, null]), b.createClone('self'), b.waitSec(0), B('change_object_index', [where, null]));
    stack(b.onClone(B('change_object_index', [where, null])));
    return { sprite: true };
});
/* Bubbles: what is said, for how long, taken away by another script or by the next bubble. */
for (const ticks of [2, 6, 11, 30]) timing(`bubbles-${ticks}`, ticks, ({ p, list, script, stack, tick }) => {
    const B = b.B;
    const r = list('when');
    const say = (t) => b.push(r, b.join(t, b.join(' ', b.getv(tick))));
    const says = (name, ...body) => p.sprite(name, body);
    script(B('dialog_time', [b.lit(1 / 3), b.lit(0.2), 'speak', null]), say('two tenths'), B('dialog', [B('True', []), 'think', null]), b.waitSec(0.06), B('remove_dialog', [null]), say('gone'));
    says('taken away', b.onStart(B('dialog_time', [b.lit('for long'), b.lit(9), 'think', null]), say('ended')), b.onStart(b.waitSec(0.05), B('remove_dialog', [null]), say('took it away'), B('dialog', [b.lit(''), 'speak', null])));
    says('two', b.onStart(B('dialog_time', [b.lit('one'), b.lit(0.1), 'speak', null]), say('first ended')), b.onStart(b.waitSec(0.04), B('dialog_time', [b.lit('the other, which goes on for more than fifteen letters'), b.lit(0.2), 'think', null]), say('second ended')), b.onStart(b.waitSec(0.15), B('remove_dialog', [null]), say('taken away at last')));
    says('none', b.onStart(B('dialog_time', [b.lit(12.34567), b.lit(0), 'speak', null]), say('no time'), B('dialog_time', [b.lit('x'), b.lit(-1), 'speak', null]), say('less than none'), B('dialog', [b.lit(-0.00049), 'speak', null])));
    says('hidden', b.onStart(B('hide', [null]), B('dialog', [b.lit('unseen'), 'speak', null]), b.createClone('self'), b.waitSec(0), B('show', [null])));
    return { sprite: true };
}, true);
/* Playing a sound and waiting for its end, for some seconds, for a part of it; the older blocks too. */
timing('sound-waits', 60, ({ list, script, tick }) => {
    const B = b.B;
    const r = list('when');
    const say = (t) => b.push(r, b.join(t, b.join(' ', b.getv(tick))));
    const snd = () => B('get_sounds', ['snd1']);
    script(say('start'), B('sound_something_wait_with_block', [snd(), null]), say('whole'), B('sound_something_second_wait_with_block', [snd(), b.lit(0.06), null]), say('seconds'), B('sound_something_second_wait_with_block', [snd(), b.lit(0), null]), say('no seconds'),
        B('sound_from_to_and_wait', [snd(), b.lit(0.02), b.lit(0.07), null]), say('part'), B('sound_speed_set', [b.lit(2), null]), B('sound_something_wait_with_block', [snd(), null]), say('whole, twice as fast'), B('sound_from_to_and_wait', [snd(), b.lit(0.1), b.lit(0), null]), say('part, twice as fast'));
    script(B('sound_something_wait', ['snd1', null]), say('old: whole'), B('sound_something_second_wait', ['snd1', b.lit(0.05), null]), say('old: seconds'));
    return { sprite: true, change(project) { for (const o of project.objects) if (o.sprite) o.sprite.sounds = [{ id: 'snd1', name: '소리', duration: 0.1, ext: '.mp3', filename: 'none', fileurl: 'none.mp3' }]; } };
}, true);
/* Entry works the values of a block out anew every time it comes back to the block: every frame of a wait, every round of
   a loop. A function that gives the value and does something besides shows it. */
for (const [name, make] of Object.entries({
    wait_second: (B, f) => [B('wait_second', [f(0.1), null])],
    'wait-0': (B, f) => [B('wait_second', [f(0), null])],
    locate_xy_time: (B, f) => [B('locate_xy_time', [f(0.1), b.lit(50), f(20), null])],
    move_xy_time: (B, f) => [B('move_xy_time', [f(0.1), b.lit(50), f(20), null])],
    rotate_by_time: (B, f) => [B('rotate_by_time', [f(0.1), f(90), null])],
    direction_relative_duration: (B, f) => [B('direction_relative_duration', [f(0.1), f(90), null])],
    locate_object_time: (B, f, self) => [B('locate_object_time', [f(0.1), self, null])],
    dialog_time: (B, f) => [B('dialog_time', [f('hello'), f(0.1), 'speak', null])],
    repeat_basic: (B, f) => [b.repeat(f(4), [b.waitSec(0)])],
    'repeat_basic-empty': (B, f) => [b.repeat(f(3), [])],
    repeat_while_true: (B, f) => [B('repeat_while_true', [b.cmp(f(1), 'EQUAL', b.getv('NN')), 'until', null], [[b.chgv('NN', 0.25)]])],
    wait_until_true: (B, f) => [b.waitUntil(b.cmp(f(1), 'EQUAL', 1))],
    if_else: (B, f) => [b.ifelse(b.cmp(f(1), 'EQUAL', 1), [b.waitSec(0)], [])],
    'function-waits': (B, f, self, p) => [p.func('waits', ['x'], [], (args) => ({ body: [b.waitSec(0), b.waitSec(0), b.chgv('NN', args[0]()), b.waitSec(0)] }))(f(3))],
    'function-at-once': (B, f, self, p) => [p.func('at once', ['x', 'y'], [], (args) => ({ body: [b.chgv('NN', args[1]())] }))(f(3), f(4))],
    'function-value': (B, f, self, p) => [b.setv('NN', p.func('value', ['x'], [], (args) => ({ body: [], result: args[0]() }))(f(3)))],
    sound: (B, f) => [B('sound_something_second_wait_with_block', [B('get_sounds', ['snd1']), f(0.06), null])],
})) timing(`values-again-${name}`, 25, ({ p, list, script, tick }) => {
    const count = p.variable('count', 0), n = p.variable('n', 0), r = list('when');
    const calls = new Map();
    const f = (result) => { if (!calls.has(result)) calls.set(result, p.func(`gives ${result}`, [], [], () => ({ body: [b.chgv(count, 1)], result }))); return calls.get(result)(); };
    const swap = (x) => { for (const g of p.functions) g.content = g.content.replaceAll('"NN"', JSON.stringify(n)); return JSON.parse(JSON.stringify(x).replaceAll('"NN"', JSON.stringify(n))); };
    script(...swap(make(b.B, f, 'main1', p)), b.push(r, b.join(b.getv(tick), b.join(' ', b.getv(count)))));
    return { sprite: true, oid: 'main1', change(project) { for (const o of project.objects) if (o.sprite) o.sprite.sounds = [{ id: 'snd1', name: '소리', duration: 0.1, ext: '.mp3', filename: 'none', fileurl: 'none.mp3' }]; } };
}, true);
/* A text box with nothing in it: its clone starts with the text the box has in the editor. */
timing('text-empty', 3, ({ p, list, script }) => {
    const B = b.B;
    const r = list('read');
    for (const [name, entity] of [['named', { text: '' }], ['written', { text: '가나' }], ['long', { text: '두\n줄', lineBreak: true, width: 100, height: 50 }]]) p.object(name, [b.onStart(b.push(r, B('text_read', ['self', null])), b.createClone('self'), B('text_write', [b.lit(''), null]), b.push(r, B('text_read', ['self', null])), b.createClone('self'), B('text_write', [b.lit('new'), null]), b.createClone('self'))], entity);
    return {};
});
/* How large a text box is: its width follows the text, its height stays until the font changes. */
timing('text-sizes', 6, ({ p, list }) => {
    const B = b.B;
    const wild = { 'as saved': { text: '가나다', width: 70, height: 31 }, 'two lines': { text: '가\n나다', width: 70, height: 24 }, 'another size': { text: '가나다', width: 70, height: 31, font: '20px Nanum Gothic', fontSize: 33 }, breaking: { text: '가나다 라마바', width: 70, height: 60, lineBreak: true, scaleX: 1.5, scaleY: 1.5 } };
    for (const [name, entity] of Object.entries(wild)) {
        const r = list(name);
        const read = () => b.push(r, B('coordinate_object', [null, 'self', null, 'size']));
        const steps = [read(), B('text_write', [b.lit('xy'), null]), read(), B('text_write', [b.lit('one\ntwo\nthree'), null]), read(), B('set_scale_size', [b.lit(100), null]), read(), B('text_append', [b.lit(1 / 3), null]), read(), b.createClone('self'), B('change_scale_size', [b.lit(-20), null]), read()];
        p.object(name, [b.onStart(read(), ...steps, B('text_change_effect', ['strike', 'on', null]), read(), B('text_change_effect', ['fontBold', 'on', null]), read(), B('text_write', [b.lit('a'), null]), read(), B('text_change_font', ['Nanum Pen Script', null]), read(), b.createClone('self'), B('text_flush', [null]), read()), b.onClone(read(), ...steps.filter((x) => x.type !== 'create_clone'))], entity);
    }
    return {};
});
/* Blocks that do nothing, and blocks that do something in the slot of a value, as some tools write them: what stands in a slot is worked out. */
timing('idle-blocks', 6, ({ p, list, script }) => {
    const B = b.B;
    const r = list('what happened');
    const [v, w, z] = ['v', 'w', 'z'].map((name) => p.variable(name, 1));
    const count = p.variable('count', 0);
    const nothing = (x) => B('test_wrapper', [x, 1]);
    const f = p.func('adds', ['x'], [], ([x]) => ({ body: [b.chgv(count, x())] }));
    script(nothing(b.setv(v, 2)), b.push(r, b.getv(v)), nothing(f(5)), b.push(r, b.getv(count)), nothing(b.push(r, 'in a slot')), nothing(b.add(1, 2)), nothing(b.lit(3)),
        nothing(B('whalesbot_eagle_1001_rise', [b.setv(v, 9)])), b.push(r, b.getv(v)), B('whalesbot_eagle_1001_rise', [b.setv(v, 10)]), b.push(r, b.getv(v)), nothing(B('move_x', [b.lit(7), null])), nothing(nothing(b.chgv(w, 4))), b.push(r, b.getv(w)),
        b.push(r, b.join('<', b.join(b.setv(z, 8), '>'))), b.push(r, b.getv(z)), b.repeat(5, [nothing(b.chgv(count, 1)), b.iff(b.cmp(b.getv(count), 'EQUAL', 7), [nothing(b.setv(w, 70))]), trick()]), b.push(r, b.getv(count)), b.push(r, b.getv(w)),
        nothing(b.setv(z, B('robotis_kkokdu_lite_mic', [null]))), b.waitSec(0), b.push(r, b.getv(z)), nothing(f(B('whalesbot_eagle_1001_rise', [B('robotis_kkokdu_lite_mic', [null])]))), b.waitSec(0), b.push(r, b.getv(count)));
    return { sprite: true };
});
/* Where a text box begins and ends for another object that touches it. */
const TEXT_BOXES = {
    centred: { text: '가나다라' }, left: { text: '가나다라', textAlign: 1 }, right: { text: '가나다라', textAlign: 2 }, lines: { text: 'aa\nbbbbbb\nc' }, 'lines-left': { text: 'aa\nbbbbbb\nc', textAlign: 1 }, tall: { text: '가나', height: 60 },
    breaking: { text: '가나다 라마바 사아 자차카타파하', lineBreak: true, width: 90, height: 60 }, 'breaking-left': { text: '가나다 라마바 사아', lineBreak: true, width: 90, height: 60, textAlign: 1 }, 'breaking-right': { text: '가나다 라마바 사아', lineBreak: true, width: 90, height: 40, textAlign: 2 },
    empty: { text: ' ' }, turned: { text: '가나다라', textAlign: 1, rotation: 30, scaleX: 1.5, scaleY: 0.8 }, hidden: { text: '가나다라', visible: false },
};
for (const [name, entity] of Object.entries(TEXT_BOXES)) for (const probe of ['text', 'sprite']) timing(`touching-${probe}-${name}`, 4, ({ p, list }) => {
    const B = b.B;
    const box = p.object('box', [], { fontSize: 20, font: '20px Nanum Gothic', colour: '#000000', bgColor: 'transparent', textAlign: 0, lineBreak: false, width: 50, height: 22, ...entity });
    const r = list('touching');
    const labels = [];
    const look = (x, y) => { labels.push(`${x}, ${y}`); return [B('locate_xy', [b.lit(x), b.lit(y), null]), b.push(r, B('reach_something', [null, box, null]))]; };
    const steps = [];
    for (let x = -120; x <= 120; x += 3) steps.push(...look(x, 0));
    for (let y = -80; y <= 80; y += 2) steps.push(...look(0, y));
    if (probe === 'text') p.object('probe', [b.onStart(b.waitSec(0), ...steps)], { text: 'x', fontSize: 20, font: '20px Nanum Gothic', width: 10, height: 22 });
    else p.sprite('probe', [b.onStart(b.waitSec(0), B('set_scale_size', [b.lit(10), null]), ...steps)]);
    return { labels: { touching: labels } };
});
/* The looks of a text, and the windows of variables, lists and the stopwatch. */
timing('text-looks', 4, ({ p, list, script }) => {
    const B = b.B;
    const l = list('L');
    const v = p.variable('shown', 1), h = p.variable('hidden', 1);
    p.object('styles', [b.onStart(...['strike', 'underLine', 'fontItalic', 'fontBold'].map((k) => B('text_change_effect', [k, 'on', null])), B('text_change_effect', ['strike', 'off', null]), B('text_change_font', ['Nanum Pen Script', null]), B('text_change_font_color', [b.lit('ff8000'), null]), B('text_change_bg_color', [b.lit('#00ff00'), null]), b.createClone('self'), b.waitSec(0), B('text_change_font_color', [b.lit('red'), null]), B('text_change_bg_color', [b.lit(123), null]))], { text: '가' });
    script(B('show_variable', [v, null]), B('hide_variable', [v, null]), B('show_variable', [v, null]), B('hide_variable', [h, null]), B('show_list', [l, null]), B('set_visible_project_timer', [null, 'SHOW', null, null]));
    return { sprite: true };
});
/* The blocks of older Entry versions that no other test has. */
timing('old-looks', 4, ({ list, script }) => {
    const B = b.B;
    const r = list('read');
    const read = () => [B('get_x_coordinate', []), B('get_y_coordinate', []), B('get_angle', [null]), B('get_rotation_direction', ['ROTATION']), B('get_rotation_direction', ['DIRECTION'])].map((x) => b.push(r, x));
    script(B('locate_xy', [b.lit(12.345), b.lit(-6.789), null]), B('rotate_absolute', [b.lit(33.333), null]), B('direction_absolute', [b.lit(-12.25), null]), ...read(),
        ...['set_effect', 'set_effect_amount', 'set_entity_effect'].flatMap((t) => [['color', 40], ['brightness', 30], ['transparency', 20], ['opacity', 70]].map(([k, x]) => B(t, [k, b.lit(x), null]))), b.createClone('self'));
    return { sprite: true };
});
/* Scenes: what starts in which order, what ends, what stays; the neighbours of the first and the last; clones and messages over a change. */
for (const way of ['start_scene', 'neighbour']) timing(`scenes-${way}`, 40, ({ p, list, script, stack, tick }) => {
    const B = b.B;
    const r = list('what happened');
    const say = (t) => b.push(r, b.join(t, b.join(' ', b.getv(tick))));
    const rounds = p.variable('rounds', 0);
    const go = (id, side) => (way === 'start_scene' ? B('start_scene', [id, null]) : B('start_neighbor_scene', [side, null]));
    const m = p.message('여기');
    const heard = (name) => b.onMessage(m, say(`${name} heard`), b.waitSec(0), say(`${name} heard, later`));
    const scene = (...body) => [B('when_scene_start', [null]), ...body];
    script(say('first: run'), b.waitSec(0), say('first: later'), b.cast(m), go('sc02', 'next'), say('first: after the change'));
    stack(scene(say('first: scene'), b.chgv(rounds, 1), b.waitSec(0), say('first: scene later'), b.iff(b.cmp(b.getv(rounds), 'GREATER', 0), [go('sc02', 'next')]), say('first: end')));
    stack(heard('first'));
    p.object('second', [b.onStart(say('second: run')), scene(say('second: scene'), b.createClone('self'), b.cast(m), b.waitSec(0), B('move_x', [b.lit(10), null]), b.waitSec(0), say('second: goes on'), go('sc03', 'next'), say('second: after')), b.onClone(say('second: clone'), b.forever([B('move_y', [b.lit(1), null])])), heard('second')]);
    p.object('third', [scene(say('third: scene'), b.iff(b.cmp(b.getv(rounds), 'EQUAL', 0), [B('start_neighbor_scene', ['next', null]), say('third: no next')]), b.waitSec(0), say('third: later'), b.chgv(rounds, 1), b.iff(b.cmp(b.getv(rounds), 'GREATER', 5), [b.stopObject('thisThread')]), way === 'start_scene' ? B('start_scene', ['sc01', null]) : B('start_neighbor_scene', ['prev', null])), heard('third')]);
    return { sprite: true, change(project) {
        project.scenes = [{ id: 'sc01', name: '하나' }, { id: 'sc02', name: '둘' }, { id: 'sc03', name: '셋' }];
        for (const o of project.objects) if (o.name === 'second') o.scene = 'sc02'; else if (o.name === 'third') o.scene = 'sc03';
    } };
});
/* The clones of an object are taken away: by the object, by one of them, while they do something. */
timing('clones-gone', 12, ({ p, list, script, stack, tick }) => {
    const B = b.B;
    const r = list('what happened');
    const say = (t) => b.push(r, b.join(t, b.join(' ', b.getv(tick))));
    const n = p.variable('nth', 0);
    script(b.repeat(3, [b.createClone('self'), trick()]), b.waitSec(0), say('three'), B('remove_all_clones', [null]), say('gone'), b.waitSec(0), b.repeat(4, [b.createClone('self'), trick()]), say('four'), b.waitSec(0), say('later'), b.deleteClone(), say('not a clone'));
    stack(b.onClone(b.chgv(n, 1), say('clone'), b.iff(b.cmp(b.getv(n), 'EQUAL', 6), [B('remove_all_clones', [null]), say('by a clone')]), b.waitSec(0), say('clone later'), b.iff(b.cmp(b.getv(n), 'EQUAL', 7), [b.deleteClone(), say('deleted')]), b.forever([B('move_x', [b.lit(1), null])])));
    return { sprite: true };
});
/* The loudness and the speed of sounds are kept between their limits. */
timing('sound-settings', 3, ({ list, script }) => {
    const B = b.B;
    const r = list('settings');
    const read = () => [b.push(r, B('get_sound_volume', [null, null])), b.push(r, B('get_sound_speed', [null, null]))];
    for (const v of [50, -20, 33.3, 0.1, 250, -999, 'x', '7.7']) script(B('sound_volume_set', [b.lit(v), null]), ...read(), B('sound_volume_change', [b.lit(v), null]), ...read(), B('sound_volume_change', [b.lit(-0.7), null]), ...read());
    for (const v of [1, 0.1, 1.33, 3, -1, 'x', 0.7]) script(B('sound_speed_set', [b.lit(v), null]), ...read(), B('sound_speed_change', [b.lit(v), null]), ...read(), B('sound_speed_change', [b.lit(-0.25), null]), ...read());
});
/* What is written into a text box, and read from it: every decimal. */
timing('text-box', 4, ({ p, list, script }) => {
    const B = b.B;
    const r = list('texts');
    const v = p.variable('v', 0);
    const read = () => b.push(r, B('text_read', ['self', null]));
    const values = [b.div(1, 3), b.add(0.1, 0.2), b.lit(3.14159), b.lit('2.50000'), b.lit('1e-7'), b.lit(1e21), b.cmp(1, 'LESS', 2), b.lit(''), b.lit(5), b.div(-1, 7), b.lit('0.123456초'), b.lit(' a\nb '), b.lit('0.0005'), b.div(2, 0), b.lit('007')];
    for (const x of values) {
        script(b.setv(v, x), B('text_write', [b.getv(v), null]), read(), B('text_append', [x, null]), read(), B('text_prepend', [b.getv(v), null]), read(), B('text_write', [x, null]), read(),
            B('text_flush', [null]), read(), B('text_append', [b.getv(v), null]), read(), b.push(r, B('length_of_string', [null, B('text_read', ['self', null]), null])));
    }
});
/* A picture by a value: a name goes before the number of a place, whether the value is a number or a text. */
for (const [what, names] of [['digits', ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']], ['mixed', ['끝', '3', '2', '2.5', '08', ' 7', '1e0', '0x2', 'true', '-1', '']]]) timing(`picture-by-value-${what}`, 4, ({ p, list, script }) => {
    const B = b.B;
    const r = list('pictures');
    const v = p.variable('v', 0);
    const start = p.variable('last', names[4]);
    const values = [0, 1, 2, 3, 5, 9, 10, 11, 12, -1, 2.5, 3.5, 0.5, '0', '1', '03', '08', ' 2 ', '2.0', '1e0', '0x3', '1E1', '', ' ', '7', ' 7', '끝', '없음', 'true', 'NaN'];
    const read = () => ['picture_index', 'picture_name'].map((k) => b.push(r, B('coordinate_object', [null, 'self', null, k])));
    const from = () => B('change_to_some_shape', [b.getv(start), null]);
    for (const x of values) {
        script(from(), B('change_to_some_shape', [b.lit(x), null]), ...read(), b.setv(v, b.lit(x)), from(), B('change_to_some_shape', [b.getv(v), null]), ...read(),
            from(), B('change_to_some_shape', [b.add(b.getv(v), 1), null]), ...read(), from(), B('change_to_some_shape', [b.div(b.getv(v), 2), null]), ...read(),
            from(), B('change_to_some_shape', [b.cmp(b.getv(v), 'LESS', 3), null]), ...read());
    }
    return { sprite: true, entity: { names } };
});

/* ---------------------------------------------------------------------------- running --- */

const str = (v) => (v && typeof v === 'object' ? ('n' in v ? v.n : 's' in v ? v.s : v.o) : String(v));

if (args.includes('--types')) { // the blocks that are in the cases
    const types = new Set();
    for (const c of cases) for (const [, t] of JSON.stringify(c.make().project).matchAll(/\\*"type\\*":\\*"(\w+)/g)) types.add(t);
    console.log([...types].filter((t) => !/^(func|stringParam|booleanParam)_/.test(t)).sort().join(' '));
    process.exit(0);
}
const real = await openRealEntry({ headed: args.includes('--headed') });
let clocked = null; // a browser whose clock only goes on when told to (it cannot be taken back, so it is another one)
const mineBrowser = args.includes('--node') ? null : await openMine(real.context);
let failed = 0;
let total = 0;
for (const [at, c] of cases.entries()) {
    if (at % parts !== part - 1) continue;
    if (only && !only.includes(c.name) && !only.includes(c.group)) continue;
    if (from && cases.findIndex((x) => x.name === from) > cases.indexOf(c)) continue;
    const { project, labels } = c.make();
    const began = performance.now();
    let want;
    // (cases that wait for some seconds run on a clock that goes on by 20 ms a frame)
    if (c.clock) project.speed = 50;
    const copy = JSON.parse(JSON.stringify(project));
    try { want = c.clock ? await (clocked ??= await openRealEntry()).runVirtual(copy, c.ticks, { keep: true }) : await real.run(copy, c.ticks, { raf: /functions/.test(c.name) }); } catch (err) { console.log(`ERROR ${c.name} (entry): ${String(err).slice(0, 300)}`); failed++; continue; }
    const got = mineBrowser ? await mineBrowser.run(project, c.ticks) : runInNode(project, c.ticks);
    const diffs = [];
    let checked = 0;
    for (const [name, value] of Object.entries(want.vars)) {
        checked++;
        if (String(got.vars[name]) !== str(value)) diffs.push(`var ${name}: mine ${JSON.stringify(got.vars[name])}  entry ${JSON.stringify(str(value))}`);
    }
    for (const [name, items] of Object.entries(want.lists)) {
        const mine = got.lists[name] ?? [];
        const count = Math.max(items.length, mine.length);
        if (items.length < mine.length && labels[name]) {
            // Entry left some out (a block that failed is skipped): say which, lining the two up as far as they agree
            const skipped = [];
            let k = 0;
            for (let i = 0; i < mine.length; i++) {
                if (k < items.length && String(mine[i]) === str(items[k])) k++;
                else skipped.push(`${labels[name][i]} (mine ${JSON.stringify(mine[i])})`);
            }
            diffs.push(`list ${name}: entry has ${items.length} of ${mine.length}; not in entry: ${skipped.slice(0, 60).join(' ; ')}`);
        } else if (items.length !== mine.length) diffs.push(`list ${name}: length mine ${mine.length}  entry ${items.length}  | mine [${mine.slice(0, 40).join(',')}] entry [${items.slice(0, 40).map(str).join(',')}]`);
        else for (let i = 0; i < count; i++) {
            checked++;
            if (values) console.log(`   ${name} ${labels[name]?.[i] ?? '#' + (i + 1)}: ${JSON.stringify(mine[i])}  entry ${JSON.stringify(str(items[i]))}`);
            if (String(mine[i]) !== str(items[i])) {
                const label = labels[name]?.[i] ?? `#${i + 1}`;
                diffs.push(`${name} ${label}: mine ${JSON.stringify(mine[i])}  entry ${JSON.stringify(str(items[i]))}${labels[name] ? '' : ` | mine [${mine.join(',')}] entry [${items.map(str).join(',')}]`}`);
            }
        }
    }
    want.objects.forEach((o) => {
        const m = got.objects.find((x) => x.id === o.id);   // (Entry lists the objects by scenes)
        for (const k of ['x', 'y', 'rotation', 'direction', 'scaleX', 'scaleY', 'visible', 'clones', 'brush', 'paint', 'effects', 'dialog', 'look']) {
            checked++;
            if (String(m[k]) !== String(o[k])) diffs.push(`object ${o.name}.${k}: mine ${m[k]}  entry ${o[k]}`);
        }
        o.each.forEach((want, at) => {
            for (const k of Object.keys(want)) {
                checked++;
                if (String(m.each[at]?.[k]) !== String(want[k])) diffs.push(`object ${o.name}, clone ${at + 1}${c.about ? ` (${c.about(o.name, want)})` : ''}, ${k}: mine ${m.each[at]?.[k]}  entry ${want[k]}`);
            }
        });
    });
    checked += 2;
    if (want.shown !== got.shown) diffs.push(`windows shown: mine [${got.shown}]  entry [${want.shown}]`);
    if (want.order !== got.order) diffs.push(`what lies over what: mine [${got.order}]  entry [${want.order}]`);
    total += checked;
    const notes = [];
    if (want.errors.length) notes.push(`entry errors: ${want.errors.slice(0, 2).join(' / ')}`);
    if (got.errors.length) notes.push(`mine errors: ${got.errors[0]}`);
    if (want.state !== 'run') notes.push(`entry state ${want.state} after ${want.ticks} ticks`);
    if (diffs.length) failed++;
    console.log(`${diffs.length ? 'DIFF' : 'same'} ${c.name}: ${checked} values, ${diffs.length} differ${notes.length ? ' | ' + notes.join(' | ') : ''}${times ? ` | ${Math.round(performance.now() - began)} ms` : ''}`);
    for (const d of diffs.slice(0, show ? 400 : 12)) console.log('   ' + d.slice(0, show ? 3000 : 400));
}
await real.close();
await clocked?.close();
console.log(`${total} values compared, ${failed} case(s) differ`);
process.exit(failed ? 1 : 0);
