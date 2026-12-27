// The loops of $GPU functions on the graphics card (src/glsl.js, src/gpu.js) must leave what the processor leaves.
//   node test/gpu.mjs [--random 150] [--seed 1] [--frames 5] [--software] [--dump 17] [--tell] [--parts random|rest]
// Needs a browser. --software: a card calculated by the processor (SwiftShader), for a computer without one.
//   1. works made one by one: every shape of loop that can go there, with what it must look like, and every
//      shape that cannot, with the reason the author is told
//   2. random works of whole numbers below 2^24 (where 32-bit floats are exact): every variable and list the same
//      after every frame; and random works with fractions, the same but for the last digits
//   3. the option off, or the mode of Entry: the compiled code has nothing of all this in it
//   4. the card lost while the work runs: the work goes on, with the right values
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { serveSources } from './real/mine.mjs';
import { seeded, makeVm } from './harness.mjs';
import * as b from './real/build.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const software = args.includes('--software');
const { chromium } = createRequire(new URL('../../../entry-vibe-coding/package.json', import.meta.url))('playwright');
const v = b.getv;
const tail = () => b.waitUntil(b.not(b.continueRepeat()));
const rand = (lo, hi) => b.B('calc_rand', [null, typeof lo === 'object' ? lo : b.s(lo), null, typeof hi === 'object' ? hi : b.s(hi), null]);

/* ------------------------------------------------------------------ in the page --- */

const served = await serveSources();
const browser = await chromium.launch(software
    ? { headless: true, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }
    : { headless: true, channel: 'chromium', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('   [page]', e.message));
await page.goto(`${served.base}/player.html`);
await page.evaluate(async (software) => {
    const { Vm } = await import('/src/runtime.js');
    const { Card } = await import('/src/gpu.js');
    console.warn = () => {};
    window.card = new Card({ software, eager: true });
    const values = (vm) => ({ globals: vm.model.globals.map((_, i) => vm.globalGet[i]()), lists: vm.model.lists.map((_, i) => Array.from(vm.listItems(i))) });
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    /** Runs a work with the card and without, frame by frame. */
    window.both = async (...a) => { try { return await run(...a); } catch (err) { throw err instanceof Error ? err : new Error(err.message + err.stack); } };
    const run = async (project, { frames = 4, wasm, card = window.card, lose = -1 } = {}) => {
        const make = (gpu) => new Vm(project, { mode: 'js', clock: 'frame', tessvm: false, wasm, gpu, random: () => 0.5 });
        const a = make(null);
        const g = make(card);
        a.start(); g.start();
        const out = { frames: [], errors: [] };
        for (let f = 0; f < frames; f++) {
            a.tick(); g.tick();
            out.frames.push([values(a), values(g)]);
            for (let i = 0; i < 6000 && g.gpu?.loops.some((s) => s.state === 'making' && s.program.look() === 'making'); i++) await sleep(10);
            if (f === lose) { card.gl.getExtension('WEBGL_lose_context').loseContext(); await sleep(50); }
        }
        out.names = { globals: a.model.globals.map((x) => x.name), lists: a.model.lists.map((x) => x.name) };
        out.errors = [...a.errors, ...g.errors].map((e) => e.message);
        out.refused = g.gpu?.refused ?? [];
        out.loops = (g.gpu?.loops ?? []).map((s) => ({ name: s.loop.name, state: s.state, why: s.why, notes: s.notes, runs: s.runs, levels: s.loop.levels.length }));
        out.report = g.gpu?.report() ?? null;
        out.sources = (g.gpu?.loops ?? []).map((s) => (s.state === 'off' ? s.loop.source(new Map(s.loop.scratch.map((x) => [x.l, 8]))) : ''));
        a.stop(); g.stop();
        g.gpu?.dispose();
        return out;
    };
    card.open();
}, software);
console.log(await page.evaluate(() => card.name || card.why));

let failed = 0;
let passed = 0;
const fail = (name, text) => { failed++; console.log(`FAIL ${name}: ${text}`); };
/** The first difference of a run; exact: to the last bit. */
function difference(out, exact, share = 0) {
    let bad = 0;
    let all = 0;
    let first = '';
    const near = (x, y) => x === y || (x !== x && y !== y) || (!exact && Math.abs(x - y) <= 2e-3 + 2e-3 * Math.max(Math.abs(x), Math.abs(y)));
    out.frames.forEach(([a, g], f) => {
        const see = (x, y, where) => { all++; if (!near(x, y)) { bad++; first ||= `frame ${f}: ${where()}: ${y} on the card, ${x} without`; } };
        a.globals.forEach((x, i) => { if (!/^\$/.test(out.names.globals[i])) see(x, g.globals[i], () => out.names.globals[i]); });
        a.lists.forEach((x, i) => { see(x.length, g.lists[i].length, () => `length of ${out.names.lists[i]}`); x.forEach((y, k) => see(y, g.lists[i][k], () => `${out.names.lists[i]}[${k + 1}]`)); });
    });
    return bad > share * all ? `${first} (${bad} of ${all})` : '';
}

/* ------------------------------------------------------------------ 1. one by one --- */

/** make(p, t) gives the blocks of the function; t has some variables and lists. t.first: blocks that run before it, outside. */
function work(make, { frames } = {}) {
    const p = new b.Project('gpu');
    const t = { p };
    for (const [name, value] of Object.entries({ W: 40, H: 12, x: 0, y: 0, i: 0, c: 0, d: 0, sum: 0, n: 0, flag: 0, frame: 0 })) t[name] = p.variable(name, value);
    t.$GPU_STATE = p.variable('$GPU_STATE', 0);
    t.OUT = p.list('OUT', Array(480).fill(0));
    t.OUT2 = p.list('OUT2', Array(480).fill(7));
    t.IN = p.list('IN', Array.from({ length: 480 }, (_, i) => (i * 37) % 101));
    t.S = p.list('S', [5, 6, 7, 8]);
    t.G = p.list('G', []);
    const body = make(p, t);
    const f = p.func('$GPU 계산', [], body.locals ?? [], (_, locals) => ({ body: typeof body.make === 'function' ? body.make(locals) : body }));
    p.object('o', [b.onStart(b.forever([b.chgv(t.frame, 1), ...(t.first ?? []), f()]))]);
    return JSON.parse(JSON.stringify(p.json()).replaceAll('func_itself', t.itself ?? ''));
}
/** for y, for x: with a running number i */
const picture = (t, inside, { before = [], after = [] } = {}) => [b.setv(t.i, 0), b.setv(t.y, 0), b.repeat(v(t.H), [b.setv(t.x, 0), ...before,
    b.repeat(v(t.W), [b.chgv(t.i, 1), ...inside, b.chgv(t.x, 1), tail()]), ...after, b.chgv(t.y, 1), tail()])];
const rounds = (t, inside) => [b.setv(t.i, 0), b.repeat(480, [b.chgv(t.i, 1), ...inside, tail()])];

const CAN = {
    'a picture': (p, t) => picture(t, [b.put(t.OUT, v(t.i), b.add(b.mul(v(t.y), 100), b.add(v(t.x), v(t.frame))))]),
    'one loop': (p, t) => rounds(t, [b.put(t.OUT, v(t.i), b.qm(b.mul(v(t.i), v(t.frame)), 17, 'MOD'))]),
    'until, counting up': (p, t) => [b.setv(t.i, 1), b.until(b.cmp(v(t.i), 'GREATER', b.len(t.OUT)), [b.put(t.OUT, v(t.i), b.mul(v(t.i), 2)), b.chgv(t.i, 1), tail()])],
    'while, by threes': (p, t) => [b.setv(t.i, 2), b.whileTrue(b.cmp(v(t.i), 'LESS', 400), [b.put(t.OUT, v(t.i), b.mul(v(t.i), v(t.frame))), b.chgv(t.i, 3), tail()])],
    'while, downwards': (p, t) => [b.setv(t.i, 480), b.whileTrue(b.cmp(v(t.i), 'GREATER_OR_EQUAL', 1), [b.put(t.OUT, v(t.i), v(t.i)), b.chgv(t.i, -2), tail()])],
    'a loop in a loop, both until': (p, t) => [b.setv(t.y, 0), b.until(b.cmp(v(t.y), 'EQUAL', v(t.H)), [b.setv(t.x, 0), b.until(b.cmp(v(t.x), 'EQUAL', v(t.W)),
        [b.chgv(t.x, 1), b.put(t.OUT, b.add(b.mul(v(t.y), v(t.W)), v(t.x)), b.add(v(t.x), v(t.y))), tail()]), b.chgv(t.y, 1), tail()])],
    'three loops': (p, t) => [b.setv(t.i, 0), b.repeat(4, [b.setv(t.y, 0), b.repeat(6, [b.setv(t.x, 0), b.repeat(20, [b.chgv(t.i, 1), b.put(t.OUT, v(t.i), b.add(v(t.x), b.mul(v(t.y), 50))), b.chgv(t.x, 1), tail()]), b.chgv(t.y, 1), tail()]), tail()])],
    'reading a list': (p, t) => rounds(t, [b.put(t.OUT, v(t.i), b.add(b.item(t.IN, b.add(b.qm(b.mul(v(t.i), 7), 480, 'MOD'), 1)), b.item(t.IN, b.sub(v(t.i), 5))))]),
    'adding to a picture': (p, t) => rounds(t, [b.put(t.OUT, v(t.i), b.add(b.item(t.OUT, v(t.i)), b.qm(v(t.i), 5, 'MOD')))]),
    'two lists, some rounds only': (p, t) => rounds(t, [b.iff(b.cmp(b.qm(v(t.i), 3, 'MOD'), 'EQUAL', 1), [b.put(t.OUT, v(t.i), v(t.frame))]), b.put(t.OUT2, v(t.i), b.mul(v(t.i), 3))]),
    'three items a round': (p, t) => [b.setv(t.i, 0), b.repeat(160, [b.put(t.OUT, b.add(b.mul(v(t.i), 3), 1), v(t.i)), b.put(t.OUT, b.add(b.mul(v(t.i), 3), 2), b.mul(v(t.i), 2)), b.put(t.OUT, b.add(b.mul(v(t.i), 3), 3), 9), b.chgv(t.i, 1), tail()])],
    'an item worked out in the round': (p, t) => rounds(t, [b.put(t.OUT, b.add(b.qm(b.mul(v(t.i), 7), 480, 'MOD'), 1), v(t.i))]),
    'a sum': (p, t) => [b.setv(t.sum, 5), ...rounds(t, [b.chgv(t.sum, b.qm(v(t.i), 7, 'MOD')), b.iff(b.cmp(v(t.i), 'GREATER', 300), [b.setv(t.sum, b.sub(v(t.sum), 2))])])],
    'appending': (p, t) => [...rounds(t, [b.push(t.G, b.mul(v(t.i), 2)), b.push(t.G, v(t.frame))])],
    'scratch paper': (p, t) => rounds(t, [b.setv(t.c, 1), b.repeat(4, [b.put(t.S, v(t.c), b.add(v(t.c), v(t.i))), b.chgv(t.c, 1), tail()]), b.put(t.OUT, v(t.i), b.item(t.S, b.add(b.qm(v(t.i), 4, 'MOD'), 1)))]),
    'scratch paper, single items': (p, t) => rounds(t, [b.put(t.S, 2, v(t.i)), b.put(t.S, 3, b.mul(b.item(t.S, 2), 2)), b.put(t.OUT, v(t.i), b.item(t.S, 3))]),
    'loops inside a round': (p, t) => rounds(t, [b.setv(t.c, 0), b.setv(t.d, v(t.i)), b.until(b.or(b.cmp(v(t.d), 'LESS_OR_EQUAL', 1), b.cmp(v(t.c), 'GREATER', 200)), [b.chgv(t.c, 1),
        b.ifelse(b.cmp(b.qm(v(t.d), 2, 'MOD'), 'EQUAL', 0), [b.setv(t.d, b.div(v(t.d), 2))], [b.setv(t.d, b.add(b.mul(v(t.d), 3), 1))]), tail()]), b.put(t.OUT, v(t.i), v(t.c))]),
    'a way out of a loop inside': (p, t) => rounds(t, [b.setv(t.c, 0), b.repeat(20, [b.chgv(t.c, 1), b.iff(b.cmp(v(t.c), 'GREATER', b.qm(v(t.i), 13, 'MOD')), [b.stopRepeat()]), tail()]), b.put(t.OUT, v(t.i), v(t.c))]),
    'places that are no whole numbers': (p, t) => rounds(t, [b.put(t.OUT, v(t.i), b.add(b.item(t.IN, b.div(v(t.i), 2)), b.mul(b.item(t.IN, b.sub(b.div(v(t.i), 4), 3)), 1000)))]),
    'its own counter, a number that is known to end it': (p, t) => ({ locals: ['k', 'm'], make: ([k, m]) => rounds(t, [k.set(0), m.set(0), b.until(b.or(b.cmp(k.get(), 'GREATER_OR_EQUAL', 9), b.cmp(m.get(), 'GREATER', v(t.i))),
        [k.set(b.add(k.get(), 1)), m.set(b.add(m.get(), b.mul(k.get(), k.get()))), tail()]), b.put(t.OUT, v(t.i), b.add(b.mul(k.get(), 1000), m.get()))]) }),
    'five items a round, a loop that may not end': (p, t) => [b.setv(t.i, 0), b.repeat(96, [b.setv(t.c, 0), b.setv(t.d, b.add(v(t.i), v(t.frame))), b.whileTrue(b.cmp(v(t.d), 'GREATER', 0), [b.setv(t.d, b.qm(v(t.d), 2, 'QUOTIENT')), b.chgv(t.c, 1), tail()]),
        ...[1, 2, 3, 4, 5].map((k) => b.put(t.OUT, b.add(b.mul(v(t.i), 5), k), b.add(b.mul(v(t.c), k), v(t.i)))), b.chgv(t.i, 1), tail()])],
    'functions': (p, t) => {
        const half = p.func('half', ['a'], ['r'], ([a], [r]) => ({ body: [r.set(b.qm(a(), 2, 'QUOTIENT')), b.iff(b.cmp(r.get(), 'GREATER', 100), [r.set(b.sub(r.get(), 100))])], result: r.get() }));
        const both = p.func('both', ['a', '?q'], [], ([a, q]) => ({ body: [b.setv(t.d, half(b.add(a(), 1))), b.iff(q(), [b.setv(t.d, b.add(v(t.d), half(v(t.d))))])] }));
        return rounds(t, [both(v(t.i), b.cmp(v(t.i), 'GREATER', 50)), b.put(t.OUT, v(t.i), v(t.d))]);
    },
    'its own variables': (p, t) => ({ locals: ['k', 'm'], make: ([k, m]) => [k.set(0), m.set(b.mul(v(t.frame), 3)), b.repeat(480, [k.set(b.add(k.get(), 1)), b.put(t.OUT, k.get(), b.add(m.get(), k.get())), tail()]), b.setv(t.n, k.get())] }),
    'a step that is no constant': (p, t) => [b.setv(t.i, 0), b.setv(t.y, 0), b.repeat(v(t.H), [b.setv(t.x, 0), b.repeat(v(t.W), [b.chgv(t.x, 1), b.put(t.OUT, b.add(v(t.i), v(t.x)), v(t.x)), tail()]), b.chgv(t.i, v(t.W)), b.chgv(t.y, 1), tail()])],
    'one round of the outer loop': (p, t) => [b.setv(t.i, 0), b.repeat(1, [b.repeat(480, [b.chgv(t.i, 1), b.put(t.OUT, v(t.i), v(t.i)), tail()]), tail()])],
    'what a row needs is worked out before': (p, t) => picture(t, [b.put(t.OUT, v(t.i), b.add(v(t.c), v(t.x)))], { before: [b.setv(t.c, b.qm(b.mul(v(t.y), 7), 5, 'MOD'))] }),
    'a counter that is not used': (p, t) => rounds(t, [b.chgv(t.n, 3), b.put(t.OUT, v(t.i), 1)]),
    'a part that is shut off': (p, t) => [b.setv(t.flag, 1), ...rounds(t, [b.iff(b.cmp(v(t.flag), 'EQUAL', 0), [b.chgv(t.c, 1), b.put(t.OUT, b.sub(v(t.i), 1), v(t.c)), b.setv(t.flag, 2)]),
        b.iff(b.or(b.cmp(v(t.flag), 'EQUAL', 1), b.cmp(b.item(t.OUT, 5), 'EQUAL', v(t.c))), [b.put(t.OUT, v(t.i), b.add(v(t.i), v(t.frame)))])]), b.setv(t.flag, 0)],
    'a function for certain arguments': (p, t) => {
        const f = p.func('find', ['a', 'b', 'how'], [], ([a, c, how]) => ({ body: [b.setv(t.sum, b.add(a(), c())), b.iff(b.cmp(how(), 'EQUAL', 0), [b.setv(t.d, b.mul(v(t.sum), 2))]), b.iff(b.cmp(how(), 'EQUAL', 5), [b.setv(t.n, b.add(v(t.n), v(t.sum)))])], result: v(t.sum) }));
        return rounds(t, [b.setv(t.c, f(v(t.i), 3, 0)), b.setv(t.c, b.add(v(t.c), f(v(t.i), v(t.d), 1))), b.put(t.OUT, v(t.i), b.add(v(t.d), v(t.c)))]);
    },
    'more versions of a function than are made': (p, t) => {
        const g = p.func('plain', ['a', 'b'], ['r'], ([a, c], [r]) => ({ body: [r.set(b.mul(a(), c())), b.iff(b.cmp(c(), 'GREATER', 6), [r.set(b.add(r.get(), 1))])], result: r.get() }));
        return rounds(t, [b.setv(t.c, 0), ...Array.from({ length: 11 }, (_, k) => b.setv(t.c, b.add(v(t.c), g(v(t.i), k)))), b.put(t.OUT, v(t.i), v(t.c))]);
    },
    // (the lists lie in rows of 4096, each with a 0 behind its last item)
    'behind the end of a list that grows and shrinks': (p, t) => {
        const big = p.list('ROW', Array.from({ length: 4094 }, (_, i) => (i % 7) + 1));
        const when = (n, ...what) => b.iff(b.cmp(v(t.frame), 'EQUAL', n), what);
        t.first = [when(1, b.push(big, 9), b.push(big, 8)), when(2, b.push(big, 7)), when(3, b.remove(big, 4097), b.remove(big, 4096), b.remove(big, 4000)), when(4, b.push(big, 5))];
        return rounds(t, [b.put(t.OUT, v(t.i), b.add(b.mul(b.item(big, b.add(v(t.i), 3620)), 2), b.item(big, b.add(v(t.i), 3619.5))))]);
    },
    'variables given a value in a block, before and in a loop left early': (p, t) => {
        const f = p.func('walk', ['a'], ['r', 'q', 'w'], ([a], [r, q, w]) => ({ body: [q.set(a()), b.whileTrue(b.cmp(q.get(), 'GREATER', 1), [
            b.ifelse(b.cmp(b.qm(q.get(), 2, 'MOD'), 'EQUAL', 0), [w.set(b.div(q.get(), 2)), q.set(w.get())], [w.set(b.add(b.mul(q.get(), 3), 1)), q.set(w.get())]),
            r.set(b.add(r.get(), 1)), b.iff(b.cmp(r.get(), 'GREATER', 40), [b.stopRepeat()]), tail()]), w.set(b.add(w.get(), r.get()))], result: b.add(r.get(), b.mul(w.get(), 100)) }));
        return rounds(t, [b.iff(b.cmp(b.qm(v(t.i), 3, 'MOD'), 'EQUAL', 0), [b.setv(t.c, v(t.i)), b.setv(t.d, b.add(v(t.c), 1)), b.setv(t.c, b.add(v(t.d), v(t.c)))]),
            b.setv(t.c, 2), b.put(t.OUT, v(t.i), b.add(f(v(t.i)), v(t.c)))]);
    },
    // (the processor's sum has the last round in it, the card's has not)
    'a sum that is nearly all in a few rounds and the last one': (p, t) => rounds(t, [b.setv(t.c, 0), b.iff(b.cmp(b.qm(v(t.i), 160, 'MOD'), 'EQUAL', 0), [b.setv(t.c, 49)]), b.chgv(t.sum, v(t.c)), b.put(t.OUT, v(t.i), v(t.i))]),
    'given another value after the loop': (p, t) => [...rounds(t, [b.iff(b.cmp(v(t.i), 'LESS', 100), [b.setv(t.c, v(t.i))]), b.put(t.OUT, v(t.i), v(t.i))]), b.setv(t.c, 0)],
};
const CANNOT = {
    '앞 바퀴에서 이어집니다': (p, t) => rounds(t, [b.setv(t.c, b.add(b.mul(v(t.c), 2), 1)), b.setv(t.c, b.qm(v(t.c), 97, 'MOD')), b.put(t.OUT, v(t.i), v(t.c))]),
    '다른 바퀴가 바꾸는 항목을 읽습니다': (p, t) => rounds(t, [b.put(t.OUT, v(t.i), b.add(b.item(t.OUT, b.sub(v(t.i), 1)), 1))]),
    '계속 반복': (p, t) => [b.setv(t.i, 0), b.repeat(5, [b.chgv(t.i, 1), b.put(t.OUT, v(t.i), 1)])],
    '초시계': (p, t) => rounds(t, [b.put(t.OUT, v(t.i), b.B('get_project_timer_value', [null, null]))]),
    '중간에 끝내는': (p, t) => rounds(t, [b.put(t.OUT, v(t.i), 1), b.iff(b.cmp(v(t.i), 'GREATER', 100), [b.stopRepeat()])]),
    '글자': (p, t) => { const w = p.variable('word', 'a'); return rounds(t, [b.setv(w, b.join('a', v(t.i))), b.put(t.OUT, v(t.i), b.strlen(v(w)))]); },
    '변수 ‘flag’의 값이 앞 바퀴에서 이어집니다': (p, t) => [b.setv(t.flag, 1), ...rounds(t, [b.iff(b.cmp(v(t.flag), 'EQUAL', 0), [b.setv(t.c, b.add(b.mul(v(t.c), 2), 1)), b.setv(t.c, b.qm(v(t.c), 97, 'MOD'))]), b.setv(t.flag, 0), b.put(t.OUT, v(t.i), v(t.c))])],
    // (it ends with 64-bit numbers only: 16777216 + 1 is no 32-bit number; and what stands around it must not go on for ever either)
    '안쪽 반복이 끝나지 않는 바퀴가': (p, t) => rounds(t, [b.setv(t.c, 0), b.whileTrue(b.cmp(v(t.c), 'LESS', b.add(b.qm(v(t.i), 5, 'MOD'), 2)), [b.setv(t.d, b.add(16777200, b.qm(v(t.i), 9, 'MOD'))),
        b.whileTrue(b.cmp(v(t.d), 'LESS', 16777220), [b.chgv(t.d, 1), tail()]), b.chgv(t.c, 1), tail()]), b.put(t.OUT, v(t.i), v(t.c))]),
    '아무것도 쓰지': (p, t) => rounds(t, [b.setv(t.c, v(t.i))]),
    '끼워 넣거나 지웁니다': (p, t) => rounds(t, [b.push(t.G, 1), b.remove(t.G, 1)]),
    '바퀴마다 같은 수의 항목을': (p, t) => rounds(t, [b.iff(b.cmp(b.qm(v(t.i), 2, 'MOD'), 'EQUAL', 0), [b.push(t.G, v(t.i))])]),
    '바퀴를 도는지 미리 알 수 없습니다': (p, t) => [b.setv(t.i, 1), b.until(b.cmp(b.item(t.IN, v(t.i)), 'GREATER', 99), [b.put(t.OUT, v(t.i), 1), b.chgv(t.i, 1), tail()])],
    '기다리거나 프레임을 넘깁니다': (p, t) => { const f = p.func('empty', ['a'], [], ([a]) => ({ body: [], result: a() })); return rounds(t, [b.put(t.OUT, v(t.i), f(1))]); },
    '자기를 다시 부릅니다': (p, t) => {
        const f = p.func('fall', ['a'], ['r'], ([a], [r]) => ({ body: [r.set(a()), b.iff(b.cmp(a(), 'GREATER', 1), [r.set(b.add(a(), { ...b.B('func_itself', [b.sub(a(), 1)]) }))])], result: r.get() }));
        t.itself = f(1).type;
        return rounds(t, [b.put(t.OUT, v(t.i), f(b.qm(v(t.i), 5, 'MOD')))]);
    },
    '횟수가 바퀴마다 다릅니다': (p, t) => [b.setv(t.y, 0), b.repeat(20, [b.setv(t.x, 0), b.repeat(v(t.y), [b.chgv(t.x, 1), b.put(t.OUT, b.add(b.mul(v(t.y), 20), v(t.x)), v(t.y)), tail()]), b.chgv(t.y, 1), tail()])],
};
const only = opt('dump');
const parts = opt('parts', only ? 'random' : 'all');
if (parts === 'all') {
    for (const wasm of [undefined, false]) for (const [name, make] of Object.entries(CAN)) {
        const label = `${name}${wasm === false ? ' (JavaScript)' : ''}`;
        const out = await page.evaluate(([p, o]) => both(p, o), [work(make), { frames: 8, wasm }]);
        const bad = difference(out, true);
        if (out.errors.length) fail(label, out.errors[0]);
        else if (!out.loops.length) fail(label, `stays with the processor: ${out.refused.map((r) => r.why).join('; ')}`);
        else if (out.loops.some((l) => l.state !== 'on')) fail(label, `${out.loops.map((l) => `${l.state} ${l.why}`).join('; ')}`);
        else if (bad) fail(label, bad);
        else if (out.frames[7][1].globals[out.names.globals.indexOf('$GPU_STATE')] !== 2) fail(label, '$GPU_STATE is not 2');
        else passed++;
    }
    for (const [why, make] of Object.entries(CANNOT)) {
        const out = await page.evaluate(([p, o]) => both(p, o), [work(make), { frames: 3 }]);
        const said = [...out.refused.map((r) => r.why), ...out.loops.map((l) => l.why)].join('; ');
        const bad = difference(out, true);
        if (bad) fail(why, bad);
        else if (!said.includes(why)) fail(`the reason “${why}”`, said || 'the card ran it');
        else passed++;
    }
    console.log(`one by one: ${passed} right, ${failed} wrong`);
}

/* ------------------------------------------------------------------ 2. random works --- */

function randomWork(seed, whole) {
    const rnd = seeded(seed * 7919 + (whole ? 1 : 2));
    const pick = (list) => list[Math.floor(rnd() * list.length)];
    const chance = (q) => rnd() < q;
    const int = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
    const p = new b.Project('gpu ' + seed);
    const W = int(3, 30);
    const H = int(2, 14);
    const N = W * H;
    const some = (n, f) => Array.from({ length: n }, (_, i) => f(i));
    const num = () => (whole ? int(-40, 90) : int(-400, 900) / 8);
    const width = p.variable('W', W);
    const height = p.variable('H', H);
    const x = p.variable('x', 0);
    const y = p.variable('y', 0);
    const i = p.variable('i', 0);
    const frame = p.variable('frame', 0);
    const temps = some(4, (k) => p.variable('t' + k, 0));
    const sums = some(2, (k) => p.variable('sum' + k, int(0, 9)));
    const count = p.variable('count', 0);
    const lost = p.variable('lost', 3);
    const mode = p.variable('mode', 0);
    const modeIs = int(0, 3);
    const IN = p.list('IN', some(N, num));
    const SMALL = p.list('SMALL', some(int(3, 9), num));
    const OUT = p.list('OUT', some(N, () => 0));
    const MIX = p.list('MIX', some(N, () => 0));
    const S = p.list('S', some(6, () => int(0, 5)));
    const G = p.list('G', []);
    let loops = 0;
    /** keeps whole numbers small, so that nothing leaves what 32-bit floats can count */
    const tame = (e) => (whole ? b.qm(e, pick([97, 251, 1009]), 'MOD') : e);
    const functions = [];
    const value = (ctx, depth = 0) => {
        const more = () => value(ctx, depth + 1);
        const k = int(0, depth > 2 ? 5 : 15);
        if (k === 0) return b.n(int(-3, 12));
        if (k === 1) return v(x);
        if (k === 2) return pick([() => v(y), () => v(i), () => v(frame)])();
        if (k === 3 || k === 4) return ctx.known.size ? pick([...ctx.known])() : v(x);
        if (k === 5) return b.item(IN, pick([() => v(i), () => b.sub(N + 1, v(i)), () => b.add(v(i), int(-3, 3)), () => b.add(b.qm(b.mul(v(i), int(2, 9)), N, 'MOD'), 1)])());
        if (k === 6) return b.item(SMALL, tame(more()));
        if (k === 7) return b.math(more(), whole ? pick(['abs', 'floor', 'round']) : pick(['abs', 'floor', 'sin', 'cos', 'round', 'ceil', 'atan_radian']));
        if (k === 8) return b.qm(more(), int(2, 9), pick(['MOD', 'QUOTIENT']));
        if (k === 9) return tame(b.mul(more(), more()));
        if (k === 10 && functions.length) return pick(functions)(ctx, more);
        if (k === 11 && !whole) return b.div(more(), pick([3, 7, 0.5]));
        if (k === 12 && ctx.scratch) return b.item(S, int(1, 6));
        return b.calc(more(), pick(['PLUS', 'MINUS', 'PLUS']), more());
    };
    const cond = (ctx) => chance(0.15) ? b.cmp(ctx.how && chance(0.6) ? ctx.how() : v(mode), pick(['EQUAL', 'EQUAL', 'NOT_EQUAL', 'GREATER']), int(0, 3)) : pick([() => b.cmp(value(ctx, 1), pick(['GREATER', 'LESS', 'GREATER_OR_EQUAL', 'LESS_OR_EQUAL', ...(whole ? ['EQUAL', 'NOT_EQUAL'] : [])]), value(ctx, 2)),
        () => b.and(b.cmp(v(x), 'GREATER', int(0, 9)), b.cmp(value(ctx, 2), 'LESS', int(0, 60))), () => b.not(b.cmp(value(ctx, 2), 'LESS', 5)), () => b.or(b.cmp(v(y), 'LESS', int(0, 9)), b.cmp(v(x), 'EQUAL', 3))])();
    const inner = (ctx, more) => {
        const c = p.variable('c' + loops++, 0);
        const own = { ...ctx, known: new Set([...ctx.known, () => v(c)]) };
        const body = [b.chgv(c, 1), ...more(own), ...(chance(0.4) ? [b.iff(cond(own), [b.stopRepeat()])] : []), tail()];
        return [b.setv(c, 0), pick([() => b.repeat(chance(0.5) ? int(1, 7) : b.qm(b.math(v(i), 'abs'), 5, 'MOD'), body), () => b.until(b.cmp(v(c), 'GREATER', int(1, 6)), body)])()];
    };
    const steps = (ctx, n, depth = 0) => {
        const out = [];
        for (let k = 0; k < n; k++) {
            const kind = int(0, 11);
            const t = int(0, 3);
            if (kind < 4) { out.push(b.setv(temps[t], tame(value(ctx)))); ctx.known.add(() => v(temps[t])); }
            else if (kind === 4) {
                const one = steps({ ...ctx, known: new Set(ctx.known) }, int(1, 2), depth + 1);
                out.push(chance(0.5) ? b.iff(cond(ctx), one) : b.ifelse(cond(ctx), one, steps({ ...ctx, known: new Set(ctx.known) }, int(1, 2), depth + 1)));
            } else if (kind === 5 && depth < 2) out.push(...inner(ctx, (own) => steps({ ...own, known: new Set(own.known) }, int(1, 2), depth + 1)));
            else if (kind === 6) out.push(b.chgv(pick(sums), tame(value(ctx))));
            else if (kind === 7 && ctx.known.size) { const at = int(0, 3); out.push(b.setv(temps[at], tame(value(ctx, 1))), b.chgv(temps[at], int(1, 4))); ctx.known.add(() => v(temps[at])); }
            else if (kind === 8 && ctx.scratch) out.push(b.put(S, chance(0.6) ? int(1, 6) : b.add(b.qm(b.math(value(ctx, 2), 'floor'), 6, 'MOD'), 1), tame(value(ctx))));
            else if (kind === 9) out.push(b.put(OUT, v(i), tame(value(ctx))));
            else if (kind === 10 && chance(0.12)) out.push(b.setv(lost, tame(b.add(v(lost), value(ctx, 1))))); // depends on the round before
            else if (kind === 10 && chance(0.2)) out.push(b.iff(b.cmp(v(mode), 'EQUAL', int(0, 3)), [b.setv(lost, tame(b.add(v(lost), value(ctx, 1))))])); // where it is never got to, that does not matter
            else if (kind === 11 && chance(0.06)) out.push(b.setv(mode, chance(0.5) ? modeIs : int(0, 3)));
            else if (kind === 11 && chance(0.08)) out.push(b.put(OUT, v(i), tame(b.item(OUT, b.sub(v(i), 1))))); // so does this
            else out.push(b.chgv(count, 1));
        }
        return out;
    };
    for (let k = int(0, 3); k > 0; k--) {
        const f = p.func('f' + k, ['a', 'b', 'how'], ['r', 's'], ([a, c, how], [r, s]) => {
            const ctx = { known: new Set([a, c]), scratch: false, how };
            const body = [r.set(tame(value(ctx, 1))), s.set(b.add(r.get(), int(0, 5)))];
            ctx.known.add(r.get).add(s.get);
            if (chance(0.5)) body.push(b.iff(cond(ctx), [r.set(tame(value(ctx, 1)))]));
            if (chance(0.3)) body.push(...inner(ctx, (own) => [s.set(tame(value(own, 1)))]));
            return { body, result: tame(value(ctx, 1)) };
        });
        functions.push((ctx, more) => f(more(), chance(0.3) ? int(0, 9) : more(), chance(0.8) ? int(0, 3) : v(mode)));
    }
    const scratch = chance(0.5);
    const ctx = { known: new Set(), scratch };
    const start = scratch ? some(6, (k) => b.put(S, k + 1, tame(value({ known: new Set(), scratch: false }, 2)))) : [];
    const last = [...(chance(0.8) ? [b.put(OUT, v(i), tame(value(ctx)))] : []), ...(chance(0.3) ? [b.put(MIX, b.add(b.qm(b.mul(v(i), 7), N, 'MOD'), 1), tame(value(ctx)))] : []),
        ...(chance(0.3) ? [b.put(MIX, v(i), tame(b.add(b.item(MIX, v(i)), value(ctx, 1))))] : []), ...(chance(0.2) ? [b.push(G, tame(value(ctx, 1)))] : [])];
    const leaf = [...start, ...steps(ctx, int(1, 5)), ...last];
    const shape = int(0, 3);
    const body = shape === 0 ? [b.setv(i, 1), b.setv(x, 0), b.setv(y, 2), b.until(b.cmp(v(i), 'GREATER', N), [...leaf, b.chgv(i, 1), b.chgv(x, 2), tail()])]
        : shape === 1 ? [b.setv(i, 0), b.setv(y, 0), b.until(b.cmp(v(y), 'GREATER_OR_EQUAL', v(height)), [b.setv(x, 0), b.whileTrue(b.cmp(v(x), 'LESS', v(width)), [b.chgv(i, 1), ...leaf, b.chgv(x, 1), tail()]), b.chgv(y, 1), tail()])]
        : [b.setv(i, 0), b.setv(y, 0), b.repeat(v(height), [b.setv(x, 0), b.repeat(v(width), [b.chgv(i, 1), ...leaf, b.chgv(x, 1), tail()]), b.chgv(y, 1), tail()])];
    const main = p.func('$GPU 계산', [], [], () => ({ body: [b.setv(mode, modeIs), ...body] }));
    p.object('o', [b.onStart(b.forever([b.chgv(frame, 1), main()]))]);
    const project = p.json();
    for (const one of project.variables) one.visible = true; // (what every variable holds after the loop counts)
    return project;
}
const tally = { ran: 0, stayed: 0, off: 0 };
const reasons = new Map();
const random = parts === 'rest' || parts === 'stay' ? 0 : Number(opt('random', 150));
const first = Number(opt('seed', 1));
for (let k = 0; k < random; k++) {
    const seed = only ? Number(only) : first + k;
    const whole = args.includes('--fractions') ? false : seed % 4 !== 0;
    const project = randomWork(seed, whole);
    if (only) fs.writeFileSync(new URL('../gpu/out/dump.json', import.meta.url), JSON.stringify(project));
    const out = await page.evaluate(([p, o]) => both(p, o), [project, { frames: Number(opt('frames', 5)), wasm: seed % 3 === 0 ? false : undefined }]);
    const bad = difference(out, whole, whole ? 0 : 0.03);
    const label = `random ${seed}${whole ? '' : ' (fractions)'}`;
    if (out.errors.length) fail(label, out.errors[0]);
    else if (bad) fail(label, bad);
    else if (out.loops.some((l) => l.state === 'off' && !(/답이 다릅니다/.test(l.why) && (!whole || l.notes.length)))) fail(label, out.loops.map((l) => l.why).join('; '));
    if (out.loops.some((l) => l.state === "on")) tally.ran++; else if (out.loops.length) { tally.off++; if (args.includes("--tell")) console.log(`${label}: ${out.loops.map((l) => `${l.state} ${l.why} ${l.notes}`)}`); } else tally.stayed++;
    if (args.includes('--tell') && (out.loops.some((l) => l.state === 'off') || out.refused.some((r) => /글자/.test(r.why)))) console.log(`${label}: ${[...out.loops.map((l) => `${l.why} [${l.notes.join('; ')}]`), ...out.refused.map((r) => r.why)].join(' / ')}`);
    for (const r of out.refused) reasons.set(r.why.replace(/‘[^’]*’/g, '…'), (reasons.get(r.why.replace(/‘[^’]*’/g, '…')) ?? 0) + 1);
    if (only) { console.log(JSON.stringify({ loops: out.loops, refused: out.refused }, null, 1)); fs.writeFileSync(new URL('../gpu/out/dump.glsl', import.meta.url), out.sources.join('\n//-----\n')); break; }
}
console.log(`random works: ${tally.ran} on the card, ${tally.off} not past the comparison (they give 0 everywhere, or the numbers are too fine), ${tally.stayed} left to the processor`);
for (const [why, n] of reasons) console.log(`   ${n} × ${why}`);

/* ------------------------------------------------------------------ 3. and 4. --- */

/** A function of so many calculations that the browser's compiler needs a while. */
function slowToMake(many = 24) {
    return work((p, t) => {
        const some = Array.from({ length: many }, (_, k) => p.variable('q' + k, 0));
        const f = p.func('mix', ['a'], [], ([a]) => ({ body: some.map((q, k) => b.setv(q, b.math(b.add(b.mul(k ? v(some[k - 1]) : a(), 1.01 + k / 100), b.item(t.IN, b.add(b.qm(a(), 400 + k, 'MOD'), 1))), 'sin'))), result: b.add(v(some[many - 1]), a()) }));
        const inside = [b.setv(t.c, 0), b.repeat(3, [b.chgv(t.c, 1), ...Array.from({ length: 10 }, (_, k) => b.iff(b.cmp(b.qm(v(t.i), k + 2, 'MOD'), 'EQUAL', v(t.c)), [b.setv(t.d, f(b.add(v(t.d), k)))])), tail()])];
        return rounds(t, [b.setv(t.d, v(t.x)), ...inside, b.put(t.OUT, v(t.i), v(t.d))]);
    });
}
/** A long program that is soon made: 900 steps one after the other. many: with six results in a round, two pictures of them. */
function wordyOne(many = 0) {
    return work((p, t) => rounds(t, [...Array.from({ length: many }, (_, k) => b.put(p.list('MORE' + k, Array(480).fill(0)), v(t.i), b.add(v(t.i), k + 0.3))), b.setv(t.d, b.add(v(t.x), b.item(t.IN, v(t.i)))), ...Array.from({ length: 900 }, (_, k) => b.setv(t.d, b.mul(b.add(v(t.d), (k % 7) + k / 1024), 0.5))), b.put(t.OUT, v(t.i), v(t.d))]));
}
/** A picture of 512 x 256 whose pixels take more and more rounds once the card draws it, up to 640,000 each: far longer than one strip may take. */
function smallThenLarge() {
    return work((p, t) => {
        const big = p.list('BIG', Array(60000).fill(0));
        return [b.iff(b.cmp(v(t.n), 'LESS', 10), [b.setv(t.n, 70)]), b.setv(t.i, 0), b.repeat(v(t.n), [b.chgv(t.i, 1), b.setv(t.c, 0), b.setv(t.d, v(t.i)),
            b.repeat(60, [b.chgv(t.c, 1), b.setv(t.d, b.qm(b.add(b.mul(v(t.d), 5), v(t.c)), 1009, 'MOD')), tail()]), b.put(big, v(t.i), v(t.d)), tail()])];
    });
}
function longToRun() {
    return work((p, t) => {
        const big = p.list('BIG', Array(512 * 256).fill(0));
        const inner = [b.chgv(t.i, 1), b.setv(t.c, 0), b.setv(t.d, v(t.x)), b.repeat(v(t.n), [b.chgv(t.c, 1), b.setv(t.d, b.qm(b.add(b.mul(v(t.d), 5), v(t.c)), 1009, 'MOD')), tail()]), b.put(big, v(t.i), v(t.d)), b.chgv(t.x, 1), tail()];
        return [b.iff(b.cmp(v(t.n), 'LESS', 10), [b.setv(t.n, 10)]), b.iff(b.and(b.cmp(v(t.$GPU_STATE), 'EQUAL', 2), b.cmp(v(t.n), 'LESS', 640000)), [b.setv(t.n, b.mul(v(t.n), 4))]),
            b.setv(t.i, 0), b.setv(t.y, 0), b.repeat(256, [b.setv(t.x, 0), b.repeat(512, inner), b.chgv(t.y, 1), tail()])];
    });
}

/**
 * Lists that stay on the card ($GPU …): a map sent once, a picture handed on from frame to frame and never read back.
 * n: how long the pictures are; the map changes in frame 6 (with $GPU_SEND); an ordinary list outgrows its place in frame 9, so that all is laid anew.
 */
function staying(n, wide) {
    const p = new b.Project('staying');
    const t = {};
    for (const [name, value] of Object.entries({ W: wide, H: n / wide, x: 0, y: 0, i: 0, frame: 0, k: 0, $GPU_SEND: 0, $GPU_LISTS: 0, $GPU_STATE: 0 })) t[name] = p.variable(name, value);
    const map = p.list('$GPU 지도', Array.from({ length: 5000 }, (_, i) => (i * 37) % 101)), now = p.list('$GPU 지금', Array(n).fill(3)), old = p.list('$GPU 앞', Array(n).fill(5));
    const plain = p.list('IN', Array.from({ length: 480 }, (_, i) => i)), out = p.list('OUT', Array(n).fill(0)), sum = p.list('OUT2', Array(n).fill(0));
    const pic = (inside) => [b.setv(t.i, 0), b.setv(t.y, 0), b.repeat(v(t.H), [b.setv(t.x, 0), b.repeat(v(t.W), [b.chgv(t.i, 1), ...inside, b.chgv(t.x, 1), tail()]), b.chgv(t.y, 1), tail()])];
    const from = b.item(old, b.add(b.qm(b.add(v(t.i), 6), n, 'MOD'), 1)); // (the pixel seven further on, as it was)
    const f1 = p.func('$GPU 하나', [], [], () => ({ body: pic([b.put(now, v(t.i), b.qm(b.add(b.add(b.mul(from, 3), b.mul(b.item(map, b.add(b.qm(b.mul(v(t.i), 7), 5000, 'MOD'), 1)), 1)), b.add(v(t.frame), b.mul(b.item(plain, b.add(b.qm(v(t.i), 480, 'MOD'), 1)), 1))), 65521, 'MOD'))]) }));
    const f2 = p.func('$GPU 둘', [], [], () => ({ body: pic([b.put(old, v(t.i), b.mul(b.item(now, v(t.i)), 1)), b.put(out, v(t.i), b.sub(b.item(now, v(t.i)), -1))]) }));
    const f3 = p.func('$GPU 셋', [], [], () => ({ body: pic([b.put(sum, v(t.i), b.add(b.mul(b.item(old, b.sub(n + 1, v(t.i))), 1), b.len(plain)))]) }));
    p.object('o', [b.onStart(b.forever([b.chgv(t.frame, 1),
        b.iff(b.cmp(v(t.frame), 'EQUAL', 6), [b.setv(t.k, 0), b.repeat(5000, [b.chgv(t.k, 1), b.put(map, v(t.k), b.qm(v(t.k), 89, 'MOD')), tail()]), b.chgv(t.$GPU_SEND, 1)]),
        b.iff(b.cmp(v(t.frame), 'EQUAL', 9), [b.setv(t.k, 0), b.repeat(9000, [b.chgv(t.k, 1), b.push(plain, v(t.k)), tail()])]),
        f1(), f2(), f3()]))]);
    return JSON.parse(JSON.stringify(p.json()));
}
if (['all', 'rest', 'stay'].includes(parts)) {
    for (const [n, wide] of [[480, 40], [9600, 120], [20480, 5120]]) {
        const out = await page.evaluate(([p]) => both(p, { frames: 14 }), [staying(n, wide)]);
        const mine = out.names.lists.map((x) => /^\$GPU/.test(x));
        for (const [a, g] of out.frames) { a.lists = a.lists.filter((_, i) => !mine[i]); g.lists = g.lists.filter((_, i) => !mine[i]); }
        out.names.lists = out.names.lists.filter((_, i) => !mine[i]);
        const bad = difference(out, true), at = (name) => out.frames.at(-1)[1].globals[out.names.globals.indexOf(name)];
        if (out.errors.length || bad) fail(`lists that stay on the card, ${n}`, out.errors[0] ?? bad);
        else if (out.loops.length !== 3 || out.loops.some((l) => l.state !== 'on' || l.runs < 10) || at('$GPU_LISTS') !== 1) fail(`lists that stay on the card, ${n}`, JSON.stringify([out.loops, at('$GPU_LISTS'), out.refused]));
        else passed++;
    }
    const wrong = await page.evaluate(([p]) => both(p, { frames: 4 }), [work((p, t) => { const stay = p.list('$GPU 자리', Array(2000).fill(0)); return rounds(t, [b.put(stay, b.add(b.mul(v(t.i), 2), 1), v(t.i))]); })]);
    if (!/차례로/.test(wrong.loops[0]?.why ?? '') || difference(wrong, true)) fail('a list on the card written by twos', JSON.stringify([wrong.loops, wrong.refused, difference(wrong, true)])); else passed++;
}
if (parts === 'all' || parts === 'rest') {
    const project = work(CAN['a picture']);
    const plain = makeVm(project, { mode: 'js' }).source;
    const entry = makeVm(project, { mode: 'entry', gpu: {} }).source;
    if (/gpu/i.test(plain.replace(/\$GPU_STATE/g, ''))) fail('option off', 'the code speaks of the card'); else passed++;
    if (/gpu/i.test(entry.replace(/\$GPU_STATE/g, ''))) fail('Entry mode', 'the code speaks of the card'); else passed++;
    const without = new b.Project('plain');
    const q = without.variable('q', 0);
    const L = without.list('L', [1, 2, 3]);
    const f = without.func('그리기', ['a'], [], ([a]) => ({ body: [b.repeat(100, [b.chgv(q, a()), b.put(L, 1, b.add(v(q), a())), tail()])] }));
    without.object('o', [b.onStart(b.forever([f(3)]))]);
    if (makeVm(without.json(), { mode: 'js', gpu: {} }).source !== makeVm(without.json(), { mode: 'js' }).source) fail('no $GPU function', 'the option changes the code'); else passed++;
    const out = await page.evaluate(async ([p, software]) => { const { Card } = await import('/src/gpu.js'); return both(p, { frames: 8, card: new Card({ software, eager: true }), lose: 4 }); }, [project, software]);
    const bad = difference(out, true);
    const late = await page.evaluate(async ([p, slow, long, growing, software, wordy, wordyMany]) => {
        const { Vm } = await import('/src/runtime.js');
        const { Card } = await import('/src/gpu.js');
        const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
        const run = async (project, card, ms, each = () => {}) => {
            const vm = new Vm(project, { mode: 'js', clock: 'frame', tessvm: false, gpu: card });
            vm.start();
            let worst = 0;
            for (const end = performance.now() + ms; performance.now() < end;) { const t = performance.now(); vm.tick(); worst = Math.max(worst, performance.now() - t); if (each(vm, t)) break; await sleep(4); }
            const s = vm.gpu.loops[0];
            const seen = { state: s.state, why: s.why, runs: s.runs, worst, took: s.program?.took, errors: vm.errors.map((e) => e.message), rate: s.rate, report: vm.gpu.report() };
            vm.stop();
            return seen;
        };
        const small = await run(p, new Card({ software }), 1500);
        // (small at first, and the card rests; then a large one: it is not to wait until the rest is over)
        let grown = 0;
        const grow = await run(growing, new Card({ software }), 6000, (vm) => {
            const s = vm.gpu.loops[0];
            if (!grown && s.state === 'resting') { grown = s.runs; vm.globalSet[vm.model.globals.findIndex((g) => g.name === 'n')](60000); }
            return grown && s.runs > grown + 3;
        });
        if (software) return { small, grow: { ...grow, grown } };
        let frames = 0;
        const making = await run(slow, new Card({ software, eager: true }), 25000, (vm) => { if (vm.gpu.loops[0].state === 'making') frames++; return vm.gpu.loops[0].runs > 2; });
        // (a driver whose compiler gets long programs wrong: only in the form they are first made in, or whatever is done. That form is the plain one, with several pictures of results the hidden one)
        // (and one that is wrong in some places in the form it is first made in, and everywhere in the other: the first one is taken again)
        const misled = await Promise.all([[wordy, false], [wordy, true], [wordy, 'some'], [wordyMany, false]].map(async ([wordy, always]) => {
            const card = new Card({ software, eager: true }), gl = card.open(), give = gl.shaderSource;
            let long = 0, first = null;
            gl.shaderSource = function (h, t) {
                if (t.length < 24000) return give.call(this, h, t);
                const hid = /\bnil\b/.test(t);
                long++;
                first ??= hid;
                return give.call(this, h, always || hid === first ? t.replace(/(\n(?:none_ = [^;]*; )?o0 = )/, always === 'some' && hid === first ? '$1(mod(gl_FragCoord.x, 20.0) < 1.0 ? 1.0 : 0.0) + ' : '$1 1.0 + ') : t);
            };
            const r = await run(wordy, card, 60000, (vm) => vm.gpu.loops[0].runs > 2 || vm.gpu.loops[0].state === 'off');
            return { long, hidden: first, state: r.state, errors: r.errors.length, misread: card.misread.size };
        }));
        const card = new Card({ software, eager: true });
        let drawn = 0;
        let most = 0;
        let last = null;
        const strips = await run(long, card, 25000, (vm, t) => {
            if (card.gl && !card.gl.counted) { const draw = card.gl.drawArrays; card.gl.drawArrays = function (...a) { drawn++; return draw.apply(this, a); }; card.gl.counted = true; }
            const n = vm.globalGet[vm.model.globals.findIndex((g) => g.name === 'n')]();
            last = { n, drawn, ms: Math.round(performance.now() - t) };
            most = Math.max(most, drawn);
            drawn = 0;
            return (n >= 640000 && vm.gpu.loops[0].runs > 12) || vm.gpu.loops[0].state === 'off';
        });
        return { small, grow: { ...grow, grown }, misled, making: { ...making, frames }, strips: { ...strips, lost: card.gl === null, most, last } };
    }, [work((p, t) => [b.setv(t.i, 0), b.repeat(70, [b.chgv(t.i, 1), b.put(t.OUT, v(t.i), v(t.i)), tail()])]), slowToMake(), longToRun(), smallThenLarge(), software, wordyOne(), wordyOne(5)]);
    if (late.small.state !== 'resting' || late.small.errors.length) fail('a loop too small for the card', JSON.stringify(late.small)); else passed++;
    if (!late.grow.grown || late.grow.state !== 'on' || late.grow.runs <= late.grow.grown || late.grow.errors.length) fail('small at first, then large', JSON.stringify(late.grow)); else passed++;
    if (!software) {
        const want = JSON.stringify([['on', false], ['off', false], ['on', false], ['on', true]].map(([state, hidden]) => ({ long: 2, hidden, state, errors: 0, misread: 1 })));
        if (JSON.stringify(late.misled) !== want) fail('a compiler that gets a long program wrong', JSON.stringify(late.misled)); else passed++;
        if (late.making.state !== 'on' || late.making.worst > 700) fail('the work goes on while a shader is made', JSON.stringify(late.making)); else passed++;
        if (late.strips.state !== 'on' || late.strips.lost || late.strips.last.n < 640000 || late.strips.last.drawn < Math.max(2, Math.floor(late.strips.last.ms / 60))) fail('a picture that takes long', JSON.stringify(late.strips)); else passed++;
        console.log(`a large shader took ${(late.making.took / 1000).toFixed(1)} s, with ${late.making.frames} frames meanwhile (the longest ${late.making.worst.toFixed(0)} ms); a picture of ${late.strips.last.ms} ms was drawn in ${late.strips.last.drawn} strips`);
    }
    if (bad || out.errors.length) fail('card lost', bad || out.errors[0]); else if (out.loops[0].state !== 'off') fail('card lost', out.loops[0].state); else passed++;
}
console.log(failed ? `${failed} FAILED` : `all right (${passed} one by one, ${tally.ran + tally.off + tally.stayed} random)`);
await browser.close();
served.close?.();
process.exit(failed ? 1 : 0);
