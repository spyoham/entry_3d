// What the compiler finds out about types (numbers, texts ...) must change nothing a work can see.
// Every work runs twice: as ever, and translated as if nothing were known of any variable, list,
// parameter or result (everything may be anything). After each frame all variables and lists are compared.
//   node test/types.mjs [--random 400] [--seed 1] [--frames 6] [--dump file.json] [works.ent ...]
// The random works are made of functions that call each other, in an order that has nothing to do with who
// calls whom: a function translated before its callers knows nothing of its parameters yet. Numbers go in, and now
// and then a text; functions call themselves and may be left in the middle.
import fs from 'node:fs';
import path from 'node:path';
import { loadProject, seeded } from './harness.mjs';
import { Vm } from '../src/runtime.js';
import { Compiler, TY } from '../src/compiler.js';
import * as b from './real/build.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const VALUED = ['--frames', '--random', '--seed', '--dump'];
const frames = Number(opt('frames', 6));
const files = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && VALUED.includes(args[i - 1])));

/* --- the same translation, knowing nothing --- */
const known = Compiler.prototype.compile;
let blind = false;
let passes = 0;
Compiler.prototype.compile = function () {
    if (blind) {
        for (const key of this.vt.keys()) this.vt.set(key, TY.ANY);
        for (const fn of this.fns) { this.pt.set(fn.id, fn.params.map(() => TY.ANY)); this.rt.set(fn.id, TY.ANY); }
    }
    const all = this.emitAll;
    let n = 0;
    this.emitAll = function () { n++; return all.call(this); };
    const out = known.call(this);
    passes = Math.max(passes, n);
    return out;
};
function make(project, mode, asBlind, options) {
    blind = asBlind;
    try { return new Vm(structuredClone(project), { mode, clock: 'frame', random: seeded(7), spinLimit: 0, ...(asBlind ? { wasm: false } : {}), ...options }); } finally { blind = false; }
}
const state = (vm) => [
    ...vm.model.globals.map((v, i) => [v.name, vm.globalGet[i]()]),
    ...vm.model.lists.map((v, i) => [v.name, vm.listItems(i)]),
    ['errors', vm.errors.map((e) => e.message).join()], ['running', vm.running], ['threads', vm.liveThreads()],
];
function difference(a, c) {
    for (let i = 0; i < a.length; i++) {
        const [name, x] = a[i];
        const y = c[i][1];
        if (typeof x !== 'object' || x === null) { if (!Object.is(x, y)) return `${name}: ${typeof x} ${JSON.stringify(x)}, knowing nothing ${typeof y} ${JSON.stringify(y)}`; continue; }
        if (x.length !== y.length) return `${name}: ${x.length} items, knowing nothing ${y.length}`;
        for (let k = 0; k < x.length; k++) if (!Object.is(x[k], y[k])) return `${name}[${k + 1}]: ${typeof x[k]} ${JSON.stringify(x[k])}, knowing nothing ${typeof y[k]} ${JSON.stringify(y[k])}`;
    }
    return null;
}
let errors = 0;
function compare(project, mode, count, options = {}) {
    const on = make(project, mode, false, options);
    const off = make(project, mode, true, options);
    on.start();
    off.start();
    for (let f = 1; f <= count; f++) {
        on.tick();
        off.tick();
        const diff = difference(state(on), state(off));
        if (diff) return `frame ${f}: ${diff}`;
        if (!on.running && !off.running) break;
    }
    if (on.errors.length) errors++;
    return null;
}

function randomWork(seed) {
    const rnd = seeded(seed);
    const pick = (list) => list[Math.floor(rnd() * list.length)];
    const chance = (p) => rnd() < p;
    const int = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
    const p = new b.Project('types ' + seed);
    const vars = ['a', 'b', 'c', 'd'].map((name, i) => p.variable(name, [0, 1, 2.5, -3][i]));
    const list = p.list('list', [1, 2, 3]);
    const late = p.list('late', []); // nothing is known of it before something goes in
    const log = p.list('log', []);
    const texts = pick([0, 0.04, 0.12, 0.25]); // how often a text turns up where numbers are usual
    const fns = [];
    const value = (ctx, depth = 0) => {
        if (chance(texts)) return pick([b.s('x'), b.s('07'), b.s(''), b.join('1', '2'), b.join(b.getv(pick(vars)), ''), b.T()]);
        const kind = int(0, depth > 2 ? 4 : 10);
        if (kind === 0) return b.n(pick([0, 1, 2, 3, -1, 0.5, 0.1, 10]));
        if (kind === 1 || (kind <= 3 && !ctx.args.length)) return b.getv(pick(vars));
        if (kind <= 3) return pick(ctx.args)();
        if (kind === 4) return ctx.locals.length ? pick(ctx.locals).get() : b.item(pick([list, late]), int(1, 3));
        if (kind === 5) return b.item(pick([list, late]), chance(0.7) ? int(1, 3) : value(ctx, depth + 1));
        if (kind === 6) return b.math(value(ctx, depth + 1), pick(['abs', 'floor', 'round']));
        if (kind === 7 && ctx.calls > 0) { const fn = pick(fns.filter((x) => x.isValue)); if (fn) { ctx.calls--; return fn.use(ctx, depth); } }
        return b.calc(value(ctx, depth + 1), pick(['PLUS', 'PLUS', 'PLUS', 'MINUS', 'MULTI']), value(ctx, depth + 1));
    };
    const cond = (ctx) => b.cmp(value(ctx, 2), pick(['GREATER', 'LESS', 'EQUAL', 'NOT_EQUAL']), value(ctx, 2));
    const statement = (ctx, depth = 0) => {
        const kind = int(0, 10);
        if (kind <= 2) return b.setv(pick(vars), value(ctx));
        if (kind === 3) return b.chgv(pick(vars), value(ctx, 1));
        if (kind === 4) return ctx.locals.length ? pick(ctx.locals).set(value(ctx)) : b.push(late, value(ctx, 1));
        if (kind === 5) return b.push(pick([log, late]), value(ctx));
        if (kind === 6) return b.put(list, int(1, 3), value(ctx, 1));
        if (kind === 7 && depth < 2) return b.ifelse(cond(ctx), block(ctx, depth + 1), block(ctx, depth + 1));
        if (kind === 8 && depth < 2) { const inner = { ...ctx, calls: 0 }; return b.repeat(int(1, 3), block(inner, depth + 1)); }
        if (kind === 9 && ctx.calls > 0) { const fn = pick(fns.filter((x) => !x.isValue)); if (fn) { ctx.calls--; return fn.use(ctx, 1); } }
        if (kind === 10 && ctx.inFunction && chance(0.3)) return b.iff(cond(ctx), [b.stopObject('thisThread')]);
        return b.push(log, value(ctx, 1));
    };
    const block = (ctx, depth = 0) => Array.from({ length: int(1, depth ? 2 : 4) }, () => statement(ctx, depth));
    for (let i = int(3, 12); i > 0; i--) {
        const isValue = chance(0.6);
        const again = chance(0.35); // calls itself; its first parameter counts down
        const names = Array.from({ length: int(again ? 1 : 0, 3) }, (_, k) => 'p' + k);
        const made = { isValue };
        const call = p.func('f' + fns.length, names, ['x', 'y'].slice(0, int(0, 2)), (params, locals, self) => {
            const ctx = { args: again ? params.slice(1) : params, locals, calls: 2, inFunction: true };
            const body = block(ctx);
            const stop = [b.iff(b.cmp(params[0]?.(), 'LESS_OR_EQUAL', 0), [...(chance(0.5) ? block({ ...ctx, calls: 0 }, 1) : []), b.stopObject('thisThread')])];
            const next = again && (() => self(b.sub(params[0](), 1), ...names.slice(1).map(() => value({ ...ctx, calls: 0 }, 1))));
            if (!isValue) return { body: again ? [...stop, ...body, next()] : body };
            if (!again) return { body, result: value(ctx) };
            // left in the middle, or an end of its own; the result hangs on the next call either way
            if (chance(0.5)) return { body: [...stop, ...body], result: chance(0.3) ? next() : b.calc(next(), pick(['PLUS', 'PLUS', 'MULTI']), value({ ...ctx, calls: 0 }, 1)) };
            const r = locals[0] ?? null;
            if (!r) return { body: [...stop, ...body], result: b.add(next(), 1) };
            return { body: [r.set(value({ ...ctx, calls: 0 }, 1)), b.iff(b.cmp(params[0](), 'GREATER', 0), [r.set(b.add(next(), value({ ...ctx, calls: 0 }, 1)))])], result: r.get() };
        });
        made.use = (ctx, depth) => call(...names.map((_, k) => (again && k === 0 ? b.n(int(0, 4)) : value({ ...ctx, calls: 0 }, depth + 1))));
        fns.push(made);
    }
    const ctx = () => ({ args: [], locals: [], calls: 4, inFunction: false });
    p.object('main', Array.from({ length: int(1, 2) }, () => b.onStart(...block(ctx()), b.forever([...block(ctx()), ...block(ctx()), b.waitSec(0)]))));
    const out = p.json();
    for (let i = out.functions.length - 1; i > 0; i--) { const k = int(0, i); [out.functions[i], out.functions[k]] = [out.functions[k], out.functions[i]]; }
    return out;
}

if (opt('dump')) { fs.writeFileSync(opt('dump'), JSON.stringify(randomWork(Number(opt('seed', 1))))); process.exit(0); }
let bad = 0;
for (const file of files) {
    const project = await loadProject(file);
    for (const mode of ['entry', 'js']) {
        const diff = compare(project, mode, frames);
        if (diff) bad++;
        console.log(`${diff ? 'DIFF' : 'same'} ${path.basename(file)} [${mode}]${diff ? ' ' + diff : ''}`);
    }
}
if (!files.length || opt('random')) {
    const first = Number(opt('seed', 1));
    const count = Number(opt('random', 400));
    let ran = 0;
    for (let seed = first; seed < first + count; seed++) {
        const project = randomWork(seed);
        for (const [mode, options] of [['entry', {}], ['js', {}], ['js', { tessvm: true }], ['js', { wasm: 'all' }]]) {
            ran++;
            let diff;
            try { diff = compare(project, mode, frames, options); } catch (err) { diff = `does not run: ${err.message}`; }
            if (diff) { bad++; if (bad <= 12) console.log(`DIFF random ${seed} [${mode} ${JSON.stringify(options)}] ${diff}`); }
        }
    }
    console.log(`${count} random works, ${ran} runs, ${errors} ended with an error; at most ${passes} passes: ${bad ? bad + ' differ' : 'all the same'}`);
}
process.exitCode = bad ? 1 : 0;
