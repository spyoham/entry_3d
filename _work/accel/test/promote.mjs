// Global variables kept in locals for the time of a loop (the compiler's `promote` option) must
// change nothing a work can see. Every work runs twice, with the option on and off, and after
// each frame all variables, lists and objects are compared, exactly (types and -0 included).
//   node test/promote.mjs [--frames 60] [--random 400] [--seed 1] [--dump file.json] [works.ent ...]
// --dump: writes the random work of --seed as project JSON and stops.
// Without work files only the random works run: made of loops over global variables with every
// way out of a loop there is (stop repeating, stop this script inside a function and outside
// one, an error), waits, the no-wait trick, functions that touch the same variables, and
// variables that are left alone because something outside the work uses them.
import fs from 'node:fs';
import path from 'node:path';
import { loadProject, seeded } from './harness.mjs';
import { Vm } from '../src/runtime.js';
import * as b from './real/build.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const VALUED = ['--frames', '--random', '--seed', '--dump'];
const frames = Number(opt('frames', 60));
const randomCount = Number(opt('random', 400));
const files = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && VALUED.includes(args[i - 1])));

function state(vm) {
    const out = [];
    vm.model.globals.forEach((v, i) => out.push([`var ${v.name}`, vm.globalGet[i]()]));
    vm.model.lists.forEach((v, i) => out.push([`list ${v.name}`, vm.lists[i]]));
    vm.targets.forEach((t) => {
        const all = [t.entity, ...(t.clones ?? [])];
        out.push([`${t.name} clones`, all.length - 1]);
        all.forEach((e, n) => {
            t.model.locals.forEach((v, k) => out.push([`${t.name}#${n}.${v.name}`, e.v[k]]));
            for (const key of ['x', 'y', 'rotation', 'direction', 'scaleX', 'scaleY', 'visible', 'text']) out.push([`${t.name}#${n}.${key}`, e[key]]);
        });
    });
    out.push(['threads', vm.liveThreads()], ['running', vm.running], ['errors', vm.errors.length], ['shown', vm.displayList.length]);
    return out;
}
function firstDifference(a, b2) {
    if (a.length !== b2.length) return `the state has ${a.length} entries with the option and ${b2.length} without`;
    for (let i = 0; i < a.length; i++) {
        const [name, x] = a[i];
        const y = b2[i][1];
        if (Array.isArray(x)) {
            if (x.length !== y.length) return `${name}: length ${x.length} vs ${y.length}`;
            for (let k = 0; k < x.length; k++) if (!Object.is(x[k], y[k])) return `${name}[${k + 1}]: ${JSON.stringify(x[k])} vs ${JSON.stringify(y[k])}`;
        } else if (!Object.is(x, y)) return `${name}: ${JSON.stringify(x)} vs ${JSON.stringify(y)}`;
    }
    return null;
}
/** Runs the work both ways; returns { diff, promoted (loops rewritten), errors }. */
function compare(project, mode, count, vmOptions = {}) {
    const make = (promote) => new Vm(project, { mode, clock: 'frame', random: seeded(7), spinLimit: 0, promote, ...vmOptions });
    const on = make(true);
    const off = make(false);
    const promoted = (on.source.match(/\{ let G\d+ = g\d+/g) ?? []).length;
    if (/\{ let G\d+ = g\d+/.test(off.source)) return { diff: 'the option does not turn it off', promoted };
    if (/[\x01\x02\x03]/.test(on.source) || /[\x01\x02\x03]/.test(off.source)) return { diff: 'marks were left in the code', promoted };
    on.start();
    off.start();
    for (let f = 1; f <= count; f++) {
        on.tick();
        off.tick();
        const diff = firstDifference(state(on), state(off));
        if (diff) return { diff: `frame ${f}: ${diff}`, promoted, errors: on.errors.length };
        if (!on.running && !off.running) break;
    }
    return { diff: null, promoted, errors: on.errors.length, message: on.errors[0]?.message };
}

let bad = 0;
/* ------------------------------------------------------------------ the works given --- */
for (const file of files) {
    const project = await loadProject(file);
    for (const mode of ['entry', 'js']) {
        const began = performance.now();
        const r = compare(project, mode, frames);
        if (r.diff) bad++;
        console.log(`${r.diff ? 'DIFF' : 'same'} ${path.basename(file)} [${mode}] ${r.promoted} loops rewritten, ${(performance.now() - began).toFixed(0)} ms${r.diff ? ': ' + r.diff : ''}`);
    }
}

/* -------------------------------------------------------------------- random works --- */
function randomWork(seed) {
    const rnd = seeded(seed);
    const pick = (list) => list[Math.floor(rnd() * list.length)];
    const chance = (p) => rnd() < p;
    const int = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
    const p = new b.Project('random ' + seed);
    // plain variables, variables something outside may use, counters (one per loop, made on demand)
    const plain = ['a', 'b', 'c', 'd', 'e'].map((name, i) => p.variable(name, [0, 1, 2.5, -3, 0.1][i]));
    const word = p.variable('word', 'x');
    const outside = [p.variable('$OUT', 0), p.variable('??kept', 1), p.variable('?!live', 2)];
    const cloud = p.variable('cloud', 3);
    p.variables.find((v) => v.id === cloud).isCloud = true;
    const list = p.list('list', [1, 2, 3]);
    const log = p.list('log', []);
    const own = p.variable('own', 4, 'OBJ'); // a variable of the object
    const numbers = [...plain, ...plain, ...outside, cloud, own];
    let counters = 0;
    const counter = () => p.variable('n' + counters++, 0);
    const fns = [];
    // How much a frame can cost: loops in loops that call functions with loops multiply, so every
    // statement is counted with the rounds of the loops around it, and a function is only called
    // where that stays small.
    let rounds = 1; // of the loops around what is being made
    let cost = 0; // of the function or script being made
    const callable = () => fns.filter((fn) => fn.cost * rounds <= 3000);

    const value = (depth) => {
        const kind = int(0, depth > 2 ? 3 : 9);
        if (kind <= 1) return b.n(pick([0, 1, 2, 3, -1, 7, 0.5, 0.1, 10, 100, 2147483647, 1e15]));
        if (kind <= 3) return b.getv(pick(numbers));
        if (kind === 4) return b.item(list, pick([1, 2, 3, b.getv(pick(plain))]));
        if (kind === 5) return b.len(list);
        if (kind === 6) return b.math(value(depth + 1), pick(['abs', 'floor', 'round', 'square']));
        if (kind === 7 && depth < 2) {
            const fn = pick(callable().filter((x) => x.asValue));
            if (fn) { cost += rounds * fn.cost; return fn.asValue(); }
            return b.n(1);
        }
        return b.calc(value(depth + 1), pick(['PLUS', 'MINUS', 'MULTI', 'PLUS', 'MINUS', 'DIVIDE']), value(depth + 1));
    };
    const cond = () => b.cmp(value(1), pick(['GREATER', 'LESS', 'EQUAL', 'GREATER_OR_EQUAL', 'NOT_EQUAL']), value(1));
    const noWait = () => b.waitUntil(b.not(b.continueRepeat()));
    // what may stand in a function (no waiting unless `waits`), `inLoop`: a way out of the loop may come
    const statement = (depth, ctx) => {
        const kind = int(0, 23);
        cost += rounds;
        if (kind <= 4) return [b.setv(pick(numbers), value(0))];
        if (kind <= 7) return [b.chgv(pick(numbers), value(1))];
        if (kind === 8) return [b.setv(word, b.join(b.getv(word), pick(['a', b.getv(pick(plain)), '1'])))];
        if (kind === 9) return [chance(0.5) ? b.push(log, value(0)) : b.put(list, int(1, 3), value(0))];
        if (kind === 10 && ctx.inLoop) return [b.iff(cond(), [...(chance(0.6) ? [b.push(log, b.getv(pick(plain)))] : []), b.stopRepeat()])];
        if (kind === 11 && chance(0.5)) return [b.iff(cond(), [b.stopObject(pick(['thisThread', 'thisThread', 'otherThread']))])];
        if (kind === 12 && ctx.waits) return [chance(0.5) ? b.waitSec(0) : b.waitUntil(cond())];
        if (kind === 13 && callable().length) {
            const fn = pick(callable());
            cost += rounds * fn.cost;
            return [fn.call()];
        }
        if (kind === 14) return [b.B('locate_xy', [value(1), value(1), null])];
        if (kind === 15) return [b.B('move_x', [value(1), null])];
        // only the scripts of the green flag make clones: a clone that makes a clone as it starts never ends the frame
        if (kind === 16 && ctx.clones && chance(0.3)) return [b.createClone('self')];
        if (depth >= 3) return [b.chgv(pick(plain), 1)];
        if (kind <= 18) {
            const body = block(depth + 1, ctx);
            return [chance(0.5) ? b.iff(cond(), body) : b.ifelse(cond(), body, block(depth + 1, ctx))];
        }
        // loops: a counted one, or one on a counter of its own
        const inner = { ...ctx, inLoop: true };
        const quiet = !ctx.waits || chance(0.75); // most loops do not give up the frame
        const tail = quiet ? [noWait()] : [];
        const outerRounds = rounds;
        const body = (most) => {
            rounds = outerRounds * Math.max(1, most);
            const made = block(depth + 1, inner);
            rounds = outerRounds;
            return made;
        };
        if (chance(0.5)) {
            // the count is small whatever the variables hold (a remainder of a huge number is not)
            const literal = int(0, 6);
            const count = chance(0.7) ? b.n(literal) : b.len(list);
            return [b.repeat(count, [...body(Math.max(literal, 3)), ...tail])];
        }
        const c = counter();
        const limit = int(1, 7);
        const made = body(limit);
        return [b.setv(c, 0), (chance(0.5) ? b.until(b.cmp(b.getv(c), 'GREATER_OR_EQUAL', limit), [...made, b.chgv(c, 1), ...tail])
            : b.whileTrue(b.cmp(b.getv(c), 'LESS', limit), [b.chgv(c, 1), ...made, ...tail]))];
    };
    function block(depth, ctx) {
        const out = [];
        for (let i = int(1, depth === 0 ? 7 : 4); i > 0; i--) out.push(...statement(depth, ctx));
        return out;
    }
    // functions: some only compute, some wait
    for (let i = int(1, 4); i > 0; i--) {
        const waits = chance(0.3);
        const isValue = chance(0.4);
        const made = { cost: 0 };
        const call = p.func('f' + fns.length, [], [], () => {
            rounds = 1;
            cost = 1;
            const body = block(1, { waits, inLoop: false });
            const result = isValue ? value(1) : undefined;
            made.cost = cost;
            return isValue ? { body, result } : { body };
        });
        if (isValue) made.asValue = () => call();
        made.call = () => (isValue ? b.setv(pick(plain), call()) : call());
        fns.push(made);
    }
    const stacks = [];
    rounds = 1;
    for (let i = int(1, 3); i > 0; i--) stacks.push(b.onStart(...block(0, { waits: true, inLoop: false, clones: true }), ...(chance(0.5) ? [b.forever([...block(1, { waits: true, inLoop: true, clones: true })])] : [])));
    if (chance(0.5)) stacks.push(b.onClone(...block(1, { waits: true, inLoop: false }), b.deleteClone()));
    const oid = p.object('main', stacks);
    for (const v of p.variables) if (v.object === 'OBJ') v.object = oid;
    return p.json();
}

if (opt('dump')) {
    fs.writeFileSync(opt('dump'), JSON.stringify(randomWork(Number(opt('seed', 1)))));
    process.exit(0);
}
let rewritten = 0;
let withErrors = 0;
let ran = 0;
const first = Number(opt('seed', 1));
for (let seed = first; seed < first + randomCount; seed++) {
    let project;
    try { project = randomWork(seed); } catch (err) { console.log(`seed ${seed}: could not make the work: ${err.message}`); bad++; continue; }
    for (const mode of ['entry', 'js']) {
        for (const tessvm of [false, true]) {
            let r;
            try { r = compare(project, mode, 40, { tessvm }); } catch (err) { r = { diff: 'threw ' + (err?.stack ?? err).toString().slice(0, 400), promoted: 0 }; }
            ran++;
            rewritten += r.promoted;
            if (r.errors) withErrors++;
            if (r.diff) {
                bad++;
                console.log(`DIFF random work ${seed} [${mode}${tessvm ? ', tessvm' : ''}]: ${r.diff}`);
            }
        }
    }
}
if (randomCount > 0) console.log(`${randomCount} random works, ${ran} runs: ${rewritten} loops rewritten, ${withErrors} runs ended with an error of the work`);
console.log(bad ? `${bad} different` : 'all the same');
process.exit(bad ? 1 : 0);
