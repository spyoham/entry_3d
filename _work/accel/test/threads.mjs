// Several threads (src/threads.js) must leave exactly what one thread leaves: random works made to be hard for them.
// Every loop is handed to the threads whether it is worth it or not, in chunks of random size that are held
// up at random, and after each frame all variables and lists are compared with the same work as plain JavaScript.
//   node test/threads.mjs [--random 200] [--seed 1] [--threads 3] [--frames 6] [--dump file.json]
// What the loops do: items written that the rounds before or after read (their neighbours, or anywhere), sums that
// are asked for now and then, numbers that wrap around, values that depend on all rounds before, lists
// used as scratch paper, written before they are read or not, marks ("the 512th ray") used rightly and wrongly, ways out in the
// middle, lists that become longer, texts and objects in some rounds, loops inside loops and functions.
import fs from 'node:fs';
import { seeded, pool } from './harness.mjs';
import { Vm } from '../src/runtime.js';
import * as b from './real/build.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const count = Number(opt('random', 200));
const first = Number(opt('seed', 1));
const frames = Number(opt('frames', 6));
const threads = pool(Number(opt('threads', 3)));
threads.eager = true;
const SIZES = [threads.sizes, { most: 40, page: 3, frames: 6, wide: 6 }, { most: 7, page: 1, frames: 9, wide: 4 }]; // (long lists are kept by pages: with these, short ones are)

function randomWork(seed) {
    const rnd = seeded(seed * 104729 + 7);
    const pick = (list) => list[Math.floor(rnd() * list.length)];
    const chance = (p) => rnd() < p;
    const int = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
    const p = new b.Project('threads ' + seed);
    const N = int(20, 90);
    const some = (n, f) => Array.from({ length: n }, (_, i) => f(i));
    const A = p.list('A', some(N, () => int(-50, 50) / 4)); // written and read
    const R = p.list('R', some(N, () => int(0, 99) / 10)); // only read
    const W = p.list('W', some(N, () => 0)); // only written, mostly
    const S = p.list('S', some(8, (i) => i)); // scratch paper
    const M = p.list('M', some(12, () => (chance(0.2) ? int(1, 60) : 0))); // marks
    const M2 = p.list('M2', some(5, () => 0));
    const G = p.list('G', []); // grows
    const v = Object.fromEntries(['sum', 'sum2', 'mark', 'carry', 'wrap', 'last', 'best', 'x', 'y', 'spare'].map((name, i) => [name, p.variable(name, [0, 0.1, int(0, 3), 1, 0, 0, -1e9, 0, 0, 0][i])]));
    const word = p.variable('word', 'a');
    const get = (name) => b.getv(v[name]);
    let n = 0;
    const counter = () => p.variable('c' + n++, 0);
    const tail = () => b.waitUntil(b.not(b.continueRepeat()));
    const fns = [];

    /** ctx: { i: block of the counter, own: locals } */
    const near = (i) => pick([() => i(), () => b.add(i(), int(-2, 2)), () => b.sub(N, i()), () => b.add(b.qm(b.mul(i(), int(2, 7)), N, 'MOD'), 1), () => b.n(int(0, N + 1)), () => b.mul(i(), 0.5)])();
    const place = () => (chance(0.8) ? b.n(int(1, 8)) : b.add(b.qm(b.math(get('x'), 'abs'), 9, 'MOD'), chance(0.9) ? 0 : 0.5));
    const value = (ctx, depth = 0) => {
        const more = () => value(ctx, depth + 1);
        const k = int(0, depth > 2 ? 6 : 13);
        if (k === 0) return b.n(int(-3, 9));
        if (k === 1) return ctx.i();
        if (k === 2) return b.item(R, near(ctx.i));
        if (k === 3) return b.item(ctx.calm ? R : A, near(ctx.i));
        if (k === 4) return chance(0.5) ? get('x') : get('y');
        if (k === 5) return b.item(S, place());
        if (k === 6) return ctx.own.length ? (ctx.kept ? ctx.own[0] : pick(ctx.own)).get() : get('wrap');
        if (k === 7 && chance(0.2)) return get(pick(['carry', 'last', 'best', 'sum', 'mark', 'spare']));
        if (k === 8) return b.math(more(), pick(['abs', 'floor', 'sin', 'cos', 'round']));
        if (k === 9) return b.qm(more(), int(2, 9), pick(['MOD', 'QUOTIENT']));
        if (k === 10 && chance(0.3)) return b.B('get_project_timer_value', [null, null]);
        if (k === 11 && ctx.fns && fns.some((f) => f.asValue)) return pick(fns.filter((f) => f.asValue)).asValue(ctx, more);
        return b.calc(more(), pick(['PLUS', 'MINUS', 'MULTI', 'PLUS']), more());
    };
    const cond = (ctx) => b.cmp(value(ctx, 1), pick(['GREATER', 'LESS', 'EQUAL', 'NOT_EQUAL']), chance(0.5) ? b.n(int(-5, 20)) : value(ctx, 1));
    /** the next number, and what has not got it yet is given it (rightly most of the time) */
    const marking = (ctx) => {
        const list = chance(0.8) ? M : M2;
        const c = counter();
        const own = ctx.kept ? ctx.own[1] : ctx.own.length && chance(0.6) ? pick(ctx.own) : null;
        const id = () => (own ? own.get() : get('mark'));
        const wrongly = chance(0.12) ? int(1, 5) : 0;
        const at = () => b.add(b.qm(b.add(b.mul(b.getv(c), int(1, 5)), ctx.i()), list === M ? 12 : 5, 'MOD'), 1);
        const place = at();
        const again = () => structuredClone(place);
        return [...(chance(0.5) ? [b.chgv(v.mark, pick([1, 1, 1, 2])), ...(own ? [own.set(get('mark'))] : [])] : [...(own ? [own.set(get('mark'))] : []), b.chgv(v.mark, 1)]),
            b.setv(c, 0),
            b.repeat(int(1, 5), [
                b.chgv(c, 1),
                b.iff(wrongly === 1 ? b.cmp(b.item(list, place), 'LESS', id()) : wrongly === 2 ? b.cmp(b.item(list, place), 'NOT_EQUAL', ctx.i()) : b.cmp(b.item(list, place), 'NOT_EQUAL', id()),
                    [b.put(list, again(), wrongly === 3 ? b.add(id(), 1) : id()), b.chgv(pick([v.sum, v.x]), value(ctx, 2))]),
                ...(wrongly === 4 ? [b.setv(v.y, b.item(list, again()))] : []),
                tail(),
            ])];
    };
    const statement = (ctx, depth) => {
        const k = int(0, 24);
        if (chance(0.1)) { const at = place(); return [b.put(S, at, value(ctx, 1)), ...(chance(0.3) ? statement(ctx, 2) : []), b.setv(v.x, b.add(b.item(S, structuredClone(at)), value(ctx, 2)))]; }
        if (chance(0.06)) { const at = chance(0.6) ? ctx.i() : near(ctx.i); const list = chance(0.5) ? W : A; return [b.put(list, at, b.add(b.item(list, structuredClone(at)), value(ctx, 1)))]; }
        if (k <= 3) return [b.put(W, chance(0.7) ? ctx.i() : near(ctx.i), value(ctx))];
        if (k <= 5) return [b.put(ctx.calm ? W : A, near(ctx.i), value(ctx))];
        if (k <= 7) return [b.setv(chance(0.5) ? v.x : v.y, value(ctx))];
        if (k <= 9 && ctx.own.length > (ctx.kept ? 1 : 0)) return [(ctx.kept ? ctx.own[0] : pick(ctx.own)).set(value(ctx))];
        if (k === 10) return [b.chgv(chance(0.5) ? v.sum : v.sum2, value(ctx, 1))];
        if (k === 24 && chance(0.6)) return [b.setv(v.sum2, b.sub(get('sum2'), value(ctx, 1)))];
        if (k === 11) return [b.put(S, place(), value(ctx, 1))];
        if (k === 12) return [b.chgv(v.wrap, 1), b.iff(b.cmp(get('wrap'), 'EQUAL', int(3, 11)), [b.setv(v.wrap, 0)])];
        if (k === 13 && !ctx.calm) return [b.setv(v.carry, b.add(b.mul(get('carry'), 0.5), value(ctx, 1)))];
        if (k === 14) return [b.setv(v.last, value(ctx, 1))];
        if (k === 15 && !ctx.calm) return [b.iff(b.cmp(value(ctx, 1), 'GREATER', get('best')), [b.setv(v.best, value(ctx, 1))])];
        if (k === 16 || k === 17) return marking(ctx);
        if (k === 18 && chance(0.4)) return [b.iff(b.cmp(ctx.i(), 'EQUAL', int(1, N)), [pick([() => b.push(G, value(ctx, 1)), () => b.setv(word, b.join(b.getv(word), 'b')), () => b.B('move_x', [value(ctx, 1), null]), () => b.setv(v.spare, get('sum')), () => b.setv(v.sum, 0)])()])];
        if (k === 19 && ctx.inLoop && chance(0.5)) return [b.iff(b.cmp(value(ctx, 1), 'GREATER', int(5, 60)), [chance(0.6) ? b.stopRepeat() : b.continueRepeat()])];
        if (k === 20 && ctx.fns && fns.some((f) => !f.asValue)) return [pick(fns.filter((f) => !f.asValue)).call(ctx)];
        if (depth >= 2) return [b.setv(v.x, value(ctx, 1))];
        if (k <= 22) return [chance(0.5) ? b.iff(cond(ctx), block(ctx, depth + 1, 2)) : b.ifelse(cond(ctx), block(ctx, depth + 1, 2), block(ctx, depth + 1, 2))];
        return [loop({ ...ctx }, depth + 1, int(2, 6), 2)].flat();
    };
    function block(ctx, depth, most) {
        const out = [];
        for (let i = int(1, most); i > 0; i--) out.push(...statement(ctx, depth));
        return out;
    }
    function loop(ctx, depth, rounds, most) {
        const c = counter();
        const inner = { ...ctx, i: () => b.getv(c), inLoop: true };
        const step = pick([1, 1, 1, 2]);
        const body = [b.chgv(c, step), ...block(inner, depth, most), tail()];
        const how = int(0, 3);
        if (how === 0) return [b.setv(c, 0), b.repeat(rounds, body)];
        if (how === 1) return [b.setv(c, 0), b.until(b.cmp(b.getv(c), 'GREATER_OR_EQUAL', rounds), body)];
        if (how === 2) return [b.setv(c, 0), b.whileTrue(b.cmp(b.getv(c), 'LESS', rounds), body)];
        // (one that is left by a variable the loop sets)
        const go = counter();
        return [b.setv(c, 0), b.setv(go, 1), b.whileTrue(b.cmp(b.getv(go), 'EQUAL', 1), [...body.slice(0, -1), b.iff(b.or(b.cmp(b.getv(c), 'GREATER_OR_EQUAL', rounds), b.cmp(value(inner, 1), 'GREATER', int(20, 200))), [b.setv(go, 0)]), tail()])];
    }
    for (let i = int(1, 4); i > 0; i--) {
        const isValue = chance(0.5);
        const calm = chance(0.5);
        const call = p.func('f' + i, ['p', 'q'], ['l', 'm'], (params, locals) => {
            const kept = chance(0.5); // (the second local variable is for the mark alone)
            const ctx = { i: params[0], own: locals, fns: false, inLoop: false, calm, kept };
            const body = [locals[0].set(params[1]()), ...block(ctx, 1, 4), ...(kept ? marking(ctx) : [])];
            return isValue ? { body, result: value(ctx, 1) } : { body };
        });
        fns.push(isValue ? { asValue: (ctx, more) => call(ctx.i(), more()) } : { call: (ctx) => call(ctx.i(), value(ctx, 1)) });
    }
    const passes = [];
    for (let i = int(1, 3); i > 0; i--) {
        const calm = chance(0.6); // (most rounds have nothing to do with each other)
        const main = p.func('pass' + i, ['p'], ['l', 'm'], (params, locals) => ({ body: loop({ i: params[0], own: locals, fns: true, inLoop: false, calm }, 0, N, 5) }));
        passes.push(main(1), ...(chance(0.3) ? [b.setv(v.y, value({ i: () => b.n(3), own: [], fns: false }, 1))] : []), ...(chance(0.2) ? [b.put(M, int(1, 12), b.add(get('mark'), int(0, 2)))] : []));
    }
    p.object('o', [b.onStart(b.forever(passes))]);
    return p.json();
}

const isList = (x) => Array.isArray(x) || x instanceof Float64Array;
const state = (vm) => [...vm.model.globals.map((x, i) => [`var ${x.name}`, vm.globalGet[i]()]), ...vm.model.lists.map((x, i) => [`list ${x.name}`, vm.listItems(i)]),
    ['x', vm.targets[0].entity.x], ['errors', vm.errors.map((e) => e.message).join(' | ')]];
function difference(a, c) {
    for (let i = 0; i < a.length; i++) {
        const [name, x] = a[i];
        const y = c[i][1];
        if (isList(x)) {
            if (x.length !== y.length) return `${name}: length ${x.length} vs ${y.length}`;
            for (let k = 0; k < x.length; k++) if (!Object.is(x[k], y[k])) return `${name}[${k + 1}]: ${x[k]} vs ${y[k]}`;
        } else if (!Object.is(x, y)) return `${name}: ${x} vs ${y}`;
    }
    return null;
}

if (opt('dump', '')) { fs.writeFileSync(opt('dump', ''), JSON.stringify(randomWork(first))); process.exit(0); }
let bad = 0;
const total = { works: 0, loops: 0, sums: 0, marks: 0, ahead: 0 };
for (let seed = first; seed < first + count; seed++) {
    const project = randomWork(seed);
    const make = (more) => new Vm(project, { mode: 'js', clock: 'frame', random: seeded(7), spinLimit: 20000, ...more });
    threads.sizes = SIZES[seed % 3];
    threads.patience = seed % 4 ? 60 : -1; // (with less patience than a chunk takes, the page often gives up on a thread)
    const on = make({ wasm: 'all', threads });
    if (on.threads && seed % 5) for (const L of on.threads.loops) L.coarse = seed % 5 > 2 || L.id % 2 === 1; // (of long lists only the pages are noted as read)
    const off = make({ wasm: false });
    if (!on.module && !on.wasmError) continue; // (nothing in it for a module)
    if (!on.threads) { console.log(`seed ${seed}: no threads: ${(on.threadsError?.stack ?? on.wasmError?.stack ?? 'nothing for a module').split('\n').slice(0, 3).join(' ')}`); bad++; continue; }
    on.start();
    off.start();
    let diff = null;
    for (let f = 1; f <= frames && !diff; f++) {
        if (f === 4 && seed % 3 === 1) for (const vm of [on, off]) { vm.stop(); vm.start(); } // (while the threads may still be at something nobody wants any more)
        on.tick();
        off.tick();
        diff = difference(state(on), state(off));
        if (diff) diff = `frame ${f}: ${diff}`;
    }
    total.works++;
    for (const L of on.threads.loops) if (L.code) { total.loops++; total.sums += L.code.sums.size; if (L.code.mark) total.marks++; if (L.ahead) total.ahead++; }
    for (const [k, x] of Object.entries(on.threads.stats)) total[k] = (total[k] ?? 0) + x;
    if (on.threads.error) diff ??= `the threads failed: ${on.threads.error.stack}`;
    if (diff) { bad++; if (bad <= 8) console.log(`DIFF seed ${seed}: ${diff}`); }
}
console.log(JSON.stringify(total));

// As the accelerator does it by itself: a heavy loop is found and handed out. Then a thread dies in the middle of
// it (the browser may take one away), all of them, or they cannot be made at all: the work goes on as if nothing had happened.
function heavyWork(cells) {
    const p = new b.Project('heavy');
    const W = p.list('W', Array.from({ length: 300 }, () => 0));
    const big = p.list('big', Array.from({ length: cells }, (_, i) => i % 13));
    const [i, k, sum, frame] = ['i', 'k', 'sum', 'frame'].map((name) => p.variable(name, 0));
    const tail = () => b.waitUntil(b.not(b.continueRepeat()));
    const main = p.func('all', [], ['s'], (_, [s]) => ({ body: [b.setv(i, 0), b.repeat(300, [b.chgv(i, 1), s.set(0), b.setv(k, 0),
        b.repeat(2000, [b.chgv(k, 1), s.set(b.add(s.get(), b.math(b.add(b.mul(b.getv(i), b.item(big, b.add(b.getv(k), b.mul(b.getv(i), 200)))), b.getv(frame)), 'sin'))), tail()]),
        b.put(W, b.getv(i), s.get()), b.put(big, b.mul(b.getv(i), 200), b.qm(b.add(b.getv(i), b.getv(frame)), 11, 'MOD')), b.chgv(sum, s.get()), tail()])] }));
    p.object('o', [b.onStart(b.forever([b.chgv(frame, 1), main()]))]);
    return p.json();
}
for (const [what, cells, hurt] of [['by itself', 60000, null], ['a long list', 200000, null], ['one thread dies', 60000, (P) => P.workers[1].terminate()], ['all die', 200000, (P) => P.workers.forEach((w) => w.terminate())], ['none can be made', 60000, 'none']]) {
    const P = pool(3);
    if (hurt === 'none') P.make = () => { throw new Error('no workers here'); };
    const make = (more) => new Vm(heavyWork(cells), { mode: 'js', clock: 'frame', random: seeded(7), ...more });
    const [on, off] = [make({ threads: P }), make({})];
    on.start();
    off.start();
    let diff = null;
    const times = [0, 0];
    for (let f = 1; f <= 80 && !diff; f++) {
        if (f === 60 && typeof hurt === 'function') hurt(P);
        [on, off].forEach((vm, i) => { const t = performance.now(); vm.tick(); if (f > 50 && f < 60) times[i] += (performance.now() - t) / 9; });
        diff = difference(state(on), state(off));
        await new Promise((r) => setTimeout(r, 1));
    }
    const { regions } = on.threads.stats;
    const good = !diff && !on.threads.error && (hurt === 'none' ? regions === 0 : regions > 0);
    if (!good) bad++;
    if (process.env.SAID) console.log(on.threads.loops.map((L) => JSON.stringify([L.hook.key, L.phase, L.said, L.gain, L.ratio, L.bad])).join(' '));
    console.log(`${good ? 'ok  ' : 'FAIL'} ${what}: ${diff ?? 'the same'}, ${regions} times on threads; ${times[1].toFixed(1)} ms a frame alone, ${times[0].toFixed(1)} on ${P.count + 1}`);
    P.close();
}
console.log(bad ? `${bad} different` : 'all the same');
process.exit(bad ? 1 : 0);
