// What becomes WebAssembly (src/wasm.js, mode 'js') must do exactly what the JavaScript did. Every
// work runs twice, with the compiler's `wasm` option on and off, and after each frame all variables,
// lists and objects are compared, exactly (types, NaN and -0 included).
//   node test/wasm.mjs [--frames 60] [--random 600] [--seed 1] [--dump file.json] [--tessvm] [--all] [works.ent ...]
// --dump: writes the random work of --seed as project JSON and stops.
// --threads n: the first of the two runs on n more threads as well (src/threads.js), and hands every loop to them that
//   can be, whether it is worth it or not; --worth: only the loops the accelerator would.
// --all: everything that can go into the module goes there, also where it is not worth it (the random works run both ways).
// Without work files only the random works run: functions with parameters (numbers and truth values),
// local variables and return values, loops of every kind inside each other with every way out,
// lists of numbers read, written, made longer and shorter at any index there is (fractions, negative
// ones, 0, NaN, infinity, huge ones), all the arithmetic blocks, texts and stage blocks in the middle of
// it (what stays JavaScript), errors, and variables that something outside the work writes to.
import fs from 'node:fs';
import path from 'node:path';
import { loadProject, seeded, pool } from './harness.mjs';
import { Vm } from '../src/runtime.js';
import { Bridge } from '../src/bridge.js';
import * as b from './real/build.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const VALUED = ['--frames', '--random', '--seed', '--dump', '--threads'];
const files = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && VALUED.includes(args[i - 1])));
const frames = Number(opt('frames', 60));
const randomCount = Number(opt('random', files.length ? 0 : 600));
const threads = Number(opt('threads', 0)) ? pool(Number(opt('threads', 0))) : undefined;
if (threads) threads.eager = !args.includes('--worth');
const shared = { works: 0, loops: 0 }; // what the threads did, over all works
let last = null;
const note = (vm) => {
    if (!vm.threads) return;
    shared.works++;
    shared.loops += vm.threads.loops.filter((L) => L.code).length;
    for (const [k, v] of Object.entries(vm.threads.stats)) shared[k] = (shared[k] ?? 0) + v;
};

function state(vm) {
    const out = [];
    if (vm.threads?.error) throw vm.threads.error;
    vm.model.globals.forEach((v, i) => out.push([`var ${v.name}`, vm.globalGet[i]()]));
    vm.model.lists.forEach((v, i) => out.push([`list ${v.name}`, vm.listItems(i)]));
    vm.targets.forEach((t) => {
        const all = [t.entity, ...(t.clones ?? [])];
        out.push([`${t.name} clones`, all.length - 1]);
        all.forEach((e, n) => {
            t.model.locals.forEach((v, k) => out.push([`${t.name}#${n}.${v.name}`, e.v[k]]));
            for (const key of ['x', 'y', 'rotation', 'direction', 'scaleX', 'scaleY', 'visible', 'text']) out.push([`${t.name}#${n}.${key}`, e[key]]);
        });
    });
    out.push(['threads', vm.liveThreads()], ['running', vm.running], ['errors', vm.errors.map((e) => e.message).join(' | ')], ['shown', vm.displayList.length]);
    return out;
}
const isList = (x) => Array.isArray(x) || x instanceof Float64Array;
const show = (x) => (Object.is(x, -0) ? '-0' : typeof x === 'number' ? String(x) : JSON.stringify(x));
function firstDifference(a, b2) {
    if (a.length !== b2.length) return `the state has ${a.length} entries with the option and ${b2.length} without`;
    for (let i = 0; i < a.length; i++) {
        const [name, x] = a[i];
        const y = b2[i][1];
        if (isList(x)) {
            if (x.length !== y.length) return `${name}: length ${x.length} vs ${y.length}`;
            for (let k = 0; k < x.length; k++) if (!Object.is(x[k], y[k])) return `${name}[${k + 1}]: ${show(x[k])} vs ${show(y[k])}`;
        } else if (!Object.is(x, y)) return `${name}: ${show(x)} vs ${show(y)}`;
    }
    return null;
}
const total = { functions: 0, loops: 0, bridges: 0, works: 0, none: 0 };
/** Runs the work both ways; poke(vm, frame) writes from outside before a frame. */
function compare(project, count, vmOptions = {}, poke = null, all = false, handles = null) {
    const make = (wasm) => new Vm(project, { mode: 'js', clock: 'frame', random: seeded(7), spinLimit: 0, wasm, threads: wasm ? threads : undefined, ...vmOptions });
    if (last) note(last);
    const on = last = make(all ? 'all' : true);
    const off = make(false);
    if (on.threadsError) return { diff: 'the threads failed: ' + on.threadsError.stack?.split('\n').slice(0, 3).join(' ') };
    if (on.wasmError) return { diff: 'the module was refused: ' + on.wasmError.stack?.split('\n').slice(0, 3).join(' ') };
    if (off.module) return { diff: 'the option does not turn it off' };
    if (on.module) { total.works++; for (const k of ['functions', 'loops', 'bridges']) total[k] += on.module.counts[k]; } else total.none++;
    const times = [0, 0];
    const held = handles && [on, off].map((vm) => new Bridge(vm, { start() {}, stop() {} }));
    for (let run = 0; run < 2; run++) { // the second time after a stop: everything is put back
        on.start();
        off.start();
        for (let f = 1; f <= (run ? Math.ceil(count / 4) : count); f++) {
            if (poke) { poke(on, f); poke(off, f); }
            if (handles) {
                const [seen, other] = held.map((h) => JSON.stringify(handles(h, f)));
                if (seen !== other) return { diff: `${run ? 'second start, ' : ''}frame ${f}: through window.tessvm ${seen.slice(0, 200)} vs ${other.slice(0, 200)}`, times, counts: on.module?.counts, errors: on.errors.length };
            }
            const t0 = performance.now();
            on.tick();
            const t1 = performance.now();
            off.tick();
            times[0] += t1 - t0;
            times[1] += performance.now() - t1;
            const diff = firstDifference(state(on), state(off));
            if (diff) return { diff: `${run ? 'second start, ' : ''}frame ${f}: ${diff}`, times, counts: on.module?.counts, errors: on.errors.length };
            if (!on.running && !off.running) break;
        }
        on.stop();
        off.stop();
    }
    return { diff: null, times, counts: on.module?.counts, errors: on.errors.length };
}

let bad = 0;
/* ------------------------------------------------------------------ the works given --- */
for (const file of files) {
    const project = await loadProject(file);
    const r = compare(project, frames, { tessvm: args.includes('--tessvm') ? true : 'auto' }, null, args.includes('--all'));
    if (r.diff) bad++;
    const c = r.counts;
    console.log(`${r.diff ? 'DIFF' : 'same'} ${path.basename(file)}: ${c ? `${c.functions} functions, ${c.loops} loops, ${c.bridges} bridges` : 'nothing for a module'}` +
        `${r.times ? `, ${r.times[0].toFixed(0)} ms with and ${r.times[1].toFixed(0)} ms without` : ''}${r.diff ? ': ' + r.diff : ''}`);
}

/* -------------------------------------------------------------------- random works --- */
function randomWork(seed) {
    const rnd = seeded(seed * 7919 + 13);
    const pick = (list) => list[Math.floor(rnd() * list.length)];
    const chance = (p) => rnd() < p;
    const int = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
    const p = new b.Project('random ' + seed);
    const plain = ['a', 'b', 'c', 'd', 'e'].map((name, i) => p.variable(name, [0, 1, 2.5, -3, 0.1][i]));
    const whole = ['i', 'j'].map((name) => p.variable(name, 1)); // only ever given whole numbers
    const word = p.variable('word', 'x');
    const outside = [p.variable('$OUT', 0), p.variable('??kept', 1), p.variable('$SCREEN_W', 3), p.variable('$M_BUTTONS', 0)];
    const cloud = p.variable('cloud', 3);
    p.variables.find((v) => v.id === cloud).isCloud = true;
    const slide = p.variable('slide', 5);
    Object.assign(p.variables.find((v) => v.id === slide), { variableType: 'slide', minValue: '-10', maxValue: '10' });
    const lists = [p.list('ints', [1, 2, 3, 4, 5]), p.list('reals', [0.5, -1.25, 3, 1e9]), p.list('empty', []), p.list('$SCREEN', [0, 0, 0])];
    const mixed = p.list('mixed', [1, 'two', 3]);
    const own = p.variable('own', 4, 'OBJ');
    const ownList = p.list('ownList', [7, 8], 'OBJ');
    const variables = [...plain, ...plain, ...whole, ...(chance(0.3) ? [...outside, cloud, slide, own] : [slide])];
    let counters = 0;
    const counter = () => p.variable('n' + counters++, 0);
    const fns = [];
    let rounds = 1; // of the loops around what is being made
    let cost = 0; // of the function or script being made
    const callable = () => fns.filter((fn) => fn.cost * rounds <= 3000);
    const NUMBERS = [0, 1, 2, 3, 4, -1, 7, 0.5, 0.1, 10, 100, -2.5, 90, 45, 30, 360, -720, 2147483647, 2147483648, 4294967297, 1e15, 4503599627370497, 1e300];

    const value = (depth, ctx) => {
        const kind = int(0, depth > 2 ? 4 : 17);
        const v = () => value(depth + 1, ctx);
        if (kind <= 1) return b.n(chance(0.6) ? int(-3, 9) : pick(NUMBERS));
        if (kind <= 3) return ctx.args.length && chance(0.4) ? pick(ctx.args)() : ctx.locals.length && chance(0.5) ? pick(ctx.locals).get() : b.getv(pick(variables));
        if (kind === 4) return b.getv(pick(whole));
        if (kind <= 7) return b.item(chance(0.92) ? pick(lists) : pick([mixed, ownList]), index(depth, ctx));
        if (kind === 8) return b.len(pick(lists));
        if (kind === 9) return b.math(v(), pick(['abs', 'floor', 'ceil', 'round', 'square', 'floor']));
        if (kind === 10) return b.math(v(), pick(['root', 'sin', 'cos', 'tan', 'asin_radian', 'acos_radian', 'atan_radian', 'log', 'ln', 'unnatural']));
        if (kind === 11) return b.qm(v(), chance(0.5) ? b.n(pick([2, 3, 7, 256, 0, -4, 0.25])) : v(), pick(['QUOTIENT', 'MOD']));
        if (kind === 12) {
            const fn = pick(callable().filter((x) => x.asValue));
            if (fn) { cost += rounds * fn.cost; return fn.asValue(ctx); }
            return b.n(1);
        }
        if (kind === 13 && chance(0.4)) return pick([() => b.B('get_project_timer_value', [null, null]), () => b.B('coordinate_mouse', [null, 'x', null]), () => b.B('calc_rand', [null, b.n(1), null, b.n(6), null]), () => b.strlen(b.getv(word)), () => b.getv(word)])();
        return b.calc(v(), pick(['PLUS', 'MINUS', 'MULTI', 'PLUS', 'MINUS', 'DIVIDE']), v());
    };
    // an index: mostly one that is there, now and then anything
    const index = (depth, ctx) => {
        const k = int(0, 9);
        if (k <= 4) return b.n(int(1, 5));
        if (k === 5) return b.getv(pick(whole));
        if (k === 6) return b.add(b.getv(pick(whole)), int(0, 3));
        if (k === 7) return b.n(pick([0, -1, 1.5, 6, 100, 4294967297, 1e300, 0.999999]));
        if (k === 8) return b.div(b.n(int(-1, 1)), b.n(0));
        return value(depth + 1, ctx);
    };
    const cond = (depth, ctx) => {
        const k = int(0, depth > 1 ? 4 : 9);
        if (k <= 5) return b.cmp(value(depth + 1, ctx), pick(['GREATER', 'LESS', 'EQUAL', 'GREATER_OR_EQUAL', 'LESS_OR_EQUAL', 'NOT_EQUAL']), value(depth + 1, ctx));
        if (k === 6) return chance(0.5) ? b.and(cond(depth + 1, ctx), cond(depth + 1, ctx)) : b.or(cond(depth + 1, ctx), cond(depth + 1, ctx));
        if (k === 7) return b.not(cond(depth + 1, ctx));
        if (k === 8 && ctx.truths.length) return pick(ctx.truths)();
        return chance(0.3) ? b.has(pick(lists), value(depth + 1, ctx)) : chance(0.5) ? b.T() : b.F();
    };
    // (a whole number that stays small)
    const wholeValue = (ctx) => pick([() => b.n(int(-2, 6)), () => b.len(pick(lists)), () => b.qm(b.math(value(2, ctx), 'floor'), b.n(7), 'MOD'),
        () => b.add(b.getv(pick(whole)), b.n(int(-1, 1)))])();
    const noWait = () => b.waitUntil(b.not(b.continueRepeat()));
    const statement = (depth, ctx) => {
        const kind = int(0, 27);
        cost += rounds;
        if (kind <= 3) return [b.setv(pick(variables), value(0, ctx))];
        if (kind <= 5) return [b.chgv(pick(variables), value(1, ctx))];
        if (kind === 6) return [b.setv(pick(whole), wholeValue(ctx))];
        if (kind <= 8 && ctx.locals.length) return [pick(ctx.locals).set(value(0, ctx))];
        if (kind <= 11) return [b.put(chance(0.93) ? pick(lists) : mixed, index(1, ctx), value(0, ctx))];
        if (kind === 12) return [b.push(chance(0.93) ? pick(lists) : ownList, value(1, ctx))];
        if (kind === 13) return [chance(0.6) ? b.remove(pick(lists), index(1, ctx)) : b.insert(pick(lists), index(1, ctx), value(1, ctx))];
        if (kind === 14) {
            return pick([() => [b.setv(word, b.join(b.charAt(b.getv(word), 1), value(1, ctx)))], () => [b.push(mixed, b.join('t', b.getv(pick(plain)))), b.remove(mixed, 1)],
                () => [b.B('locate_xy', [value(1, ctx), value(1, ctx), null])], () => [b.B('move_x', [value(1, ctx), null])]])();
        }
        if (kind === 15 && ctx.inLoop) return [b.iff(cond(0, ctx), [...(chance(0.6) ? [b.chgv(pick(plain), 1)] : []), b.stopRepeat()])];
        if (kind === 16 && ctx.inLoop && chance(0.4)) return [b.iff(cond(0, ctx), [b.continueRepeat()])];
        if (kind === 17 && chance(0.4)) return [b.iff(cond(0, ctx), [b.stopObject(pick(['thisThread', 'thisThread', 'otherThread']))])];
        if (kind === 18 && ctx.waits) return [chance(0.5) ? b.waitSec(0) : b.waitUntil(cond(0, ctx))];
        if (kind === 19 && callable().length) { const fn = pick(callable()); cost += rounds * fn.cost; return [fn.call(ctx)]; }
        if (depth >= 3) return [b.chgv(pick(plain), 1)];
        if (kind <= 22) {
            const body = block(depth + 1, ctx);
            return [chance(0.5) ? b.iff(cond(0, ctx), body) : b.ifelse(cond(0, ctx), body, block(depth + 1, ctx))];
        }
        const inner = { ...ctx, inLoop: true };
        const tail = !ctx.waits || chance(0.85) ? [noWait()] : []; // most loops do not give up the frame
        const outerRounds = rounds;
        const body = (most) => {
            rounds = outerRounds * Math.max(1, most);
            const made = block(depth + 1, inner);
            rounds = outerRounds;
            return made;
        };
        const how = int(0, 9);
        if (how <= 4) {
            const literal = int(0, 6);
            const count = chance(0.6) ? b.n(literal) : chance(0.9) ? b.qm(b.math(b.getv(pick(whole)), 'abs'), b.n(5), 'MOD') : b.n(pick([2.7, -1, 0.5]));
            return [b.repeat(count, [...body(Math.max(literal, 4)), ...tail])];
        }
        const c = counter();
        const limit = int(1, 7);
        const made = body(limit);
        // (the counter goes on first: a "go on with the next round" in the body skips what follows it)
        if (how === 5) return [b.setv(c, 0), b.forever([b.chgv(c, 1), b.iff(b.cmp(b.getv(c), 'GREATER', limit), [b.stopRepeat()]), ...made, ...tail])];
        return [b.setv(c, 0), (chance(0.5) ? b.until(b.cmp(b.getv(c), 'GREATER_OR_EQUAL', limit), [b.chgv(c, 1), ...made, ...tail])
            : b.whileTrue(b.cmp(b.getv(c), 'LESS', limit), [b.chgv(c, 1), ...made, ...tail]))];
    };
    function block(depth, ctx) {
        const out = [];
        for (let i = int(1, depth === 0 ? 7 : 4); i > 0; i--) out.push(...statement(depth, ctx));
        return out;
    }
    for (let i = int(2, 6); i > 0; i--) {
        const waits = chance(0.12);
        const isValue = chance(0.5);
        const made = { cost: 0 };
        const names = [];
        for (let k = int(0, 3); k > 0; k--) names.push(chance(0.25) ? '?t' + k : 'p' + k);
        const given = chance(0.9) ? null : b.join('1', '2'); // a text for a parameter, now and then
        const call = p.func('f' + fns.length, names, ['x', 'y', 'z'].slice(0, int(0, 3)), (params, locals) => {
            rounds = 1;
            cost = 1;
            const ctx = { waits, inLoop: false, args: params.filter((_, k) => names[k][0] !== '?'), truths: params.filter((_, k) => names[k][0] === '?'), locals };
            const body = block(0, ctx);
            const result = isValue ? (chance(0.85) ? value(1, ctx) : cond(0, ctx)) : undefined;
            made.cost = cost;
            return isValue ? { body, result } : { body };
        });
        const values = (ctx) => names.map((name) => (name[0] === '?' ? cond(1, ctx) : given && chance(0.3) ? given : value(2, ctx)));
        if (isValue) made.asValue = (ctx) => call(...values(ctx));
        made.call = (ctx) => (isValue ? b.setv(pick(plain), call(...values(ctx))) : call(...values(ctx)));
        fns.push(made);
    }
    const ctx = { waits: true, inLoop: false, args: [], truths: [], locals: [] };
    const stacks = [];
    rounds = 1;
    for (let i = int(1, 3); i > 0; i--) stacks.push(b.onStart(...block(0, ctx), ...(chance(0.6) ? [b.forever([...block(0, { ...ctx, inLoop: true }), b.waitSec(0)])] : [])));
    const oid = p.object('main', stacks);
    for (const v of p.variables) if (v.object === 'OBJ') v.object = oid;
    return p.json();
}

if (opt('dump')) {
    fs.writeFileSync(opt('dump'), JSON.stringify(randomWork(Number(opt('seed', 1)))));
    process.exit(0);
}
let withErrors = 0;
let ran = 0;
const first = Number(opt('seed', 1));
/**
 * What another extension does with window.tessvm between two frames (Entry Sync: it looks for what has
 * changed, reads it, and puts in what came from the others). Whole numbers only: a list that never gets
 * anything else in the work may be taken for one of whole numbers.
 */
function handles(seed) {
    return (bridge, frame) => {
        const rnd = seeded(seed * 104729 + frame);
        const out = [];
        for (const v of bridge.vm.variables) {
            const r = rnd();
            const count = Math.floor(rnd() * 9);
            const items = Array.from({ length: count }, () => Math.floor(rnd() * 50) - 10);
            if (r < 0.5) out.push([v.name, v.revision]);
            if (!v.isList) { if (r > 0.9 && v.name !== 'word') out.push([v.name, v.value]); continue; }
            if (r < 0.2) out.push(v.array.map((x) => x.data));
            else if (r < 0.3) out.push(v.values.length, v.values.slice(1, 4), v.values[0] ?? null, Array.from(v.values));
            else if (r < 0.34) { v.array = items.map((data) => ({ data })); out.push(v.revision); }
            else if (r < 0.37) { v.values.push(count); v.touch(); }
            else if (r < 0.39) { v.values.length = 0; for (const x of items) v.values.push(x); v.touch(); }
            else if (r < 0.4 && v.values.length) { v.values[0] = count; v.touch(); out.push(v.values.indexOf(count)); }
        }
        return out;
    };
}
/** What something outside does between two frames: numbers of any kind into the variables that allow it. */
const poke = (seed) => (vm, f) => {
    const rnd = seeded(seed * 31 + f);
    vm.model.globals.forEach((v, i) => {
        const r = rnd();
        if (r > 0.3) return;
        if (v.name === '$OUT' || v.name === '??kept') vm.globalSet[i](r < 0.1 ? 'text' : r < 0.2 ? 2.5 : -7);
        else if (v.name === 'slide') vm.globalSet[i](r * 30 - 4);
        else if (v.name === '$M_BUTTONS') vm.globalSet[i](Math.floor(r * 20));
    });
};
for (let seed = first; seed < first + randomCount; seed++) {
    let project;
    try { project = randomWork(seed); } catch (err) { console.log(`seed ${seed}: could not make the work: ${err.stack}`); bad++; continue; }
    for (const [tessvm, all] of [[false, false], [true, true], [false, true]]) {
        let r;
        try { r = compare(project, 24, { tessvm }, poke(seed), all, seed % 2 ? handles(seed) : null); } catch (err) { r = { diff: 'threw ' + (err?.stack ?? err).toString().slice(0, 600) }; }
        ran++;
        if (r.errors) withErrors++;
        if (r.diff) {
            bad++;
            if (bad <= 12) console.log(`DIFF random work ${seed}${all ? ' [all]' : ''}${tessvm ? ' [tessvm]' : ''}: ${r.diff}`);
        }
    }
}
if (randomCount > 0) {
    console.log(`${randomCount} random works, ${ran} runs: ${total.works} with a module (${total.functions} functions, ${total.loops} loops, ${total.bridges} bridges), ` +
        `${total.none} without, ${withErrors} runs ended with an error of the work`);
}
if (threads) { note(last); console.log('on threads:', JSON.stringify(shared)); }
console.log(bad ? `${bad} different` : 'all the same');
process.exit(bad ? 1 : 0);
