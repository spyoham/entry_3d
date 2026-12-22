// What a work keeps between runs (src/save.js), without a browser: compared with tessvm's own code
// (its engine, its rules for names) on made-up works that save while they run, over several runs that
// take turns between the two on the same store.
//   node test/save.mjs [--rounds 40] [--seed 1] [--ref ../tessvm/rel/0.4.39]
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Vm } from '../src/runtime.js';
import { Saves, isSavedName, isSaveFlag, saveCall, usesSaves } from '../src/save.js';
import { decode, encode } from '../src/savedb.js';
import { Project, onStart, setv, chgv, push, put, remove, insert, getv, item, len, n, s, repeat, forever, waitSec, iff, ifelse, cmp, or, join, add, mul, B } from './real/build.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const ref = path.resolve(here, '..', opt('ref', '../tessvm/rel/0.4.39'));
const from = (file) => import(pathToFileURL(path.join(ref, file)).href);
const theirs = await from('vendor/tessvm/runtime/save.js');
const { Vm: TessVm } = await from('vendor/tessvm/runtime/engine.js');
const { toTessProject } = await from('page/tess-project.js');

let failed = 0;
let passed = 0;
const ok = (cond, name, extra) => { if (cond) { passed++; return; } failed++; console.log('  FAIL', name, extra !== undefined ? JSON.stringify(extra).slice(0, 700) : ''); };
const said = (name) => { console.log(`  ${name}: ${passed} checks${failed ? `, ${failed} FAILED so far` : ''}`); };
const later = () => new Promise((r) => { setImmediate(r); });

/* ---- names ---- */
for (const name of ['@a', ' @a ', '@', '@ a', 'a@', '@확장프로그램', ' @확장 프로그램 ', '@확장프로그램2', '@저장', '확장프로그램', '', null, undefined, 3, '\t@맵']) {
    ok(isSavedName(name) === theirs.isStoreName(name), 'a kept name', name);
    ok(isSaveFlag(name) === theirs.isStoreFlag(name), 'the flag', name);
}
for (const name of ['@저장', ' @저장 ', '@ 저장', '@저장()', '@저장 ( )', '@저장(값)', '저장', '@저장하기', '@비동기저장', '@ 비동기저장 ()', '@비동기 저장', '@@저장', '', null, 'constructor', '@저장(a)(b)', '@저장\n']) {
    ok(saveCall(name) === (theirs.saveFunctionKind(name) ?? null), 'a saving function', [name, saveCall(name), theirs.saveFunctionKind(name)]);
}
for (const value of [0, -0, 1.5, NaN, Infinity, -Infinity, 1e300, 5e-324, '', '0', 'NaN', '{"n":"5"}', '한글 "\\\n\u2028', '\ud800', true, false, [], [1, -0, NaN, '{"n":1}', 'a', true, '0', 0.1 + 0.2], new Float64Array([1, NaN, -0, 2.5])]) {
    const back = decode(encode(value));
    const list = typeof value === 'object';
    ok(list ? back.length === value.length && back.every((x, i) => Object.is(x, value[i])) : Object.is(back, value), 'a value as text and back', [encode(value)]);
}
ok(!usesSaves({ variables: [{ name: '@a', object: 'o1' }, { name: '@b', isRealTime: true }, { name: '@c', isCloud: true }, { name: 'd' }] }), 'only variables of the whole work that are not kept on the server');
ok(usesSaves({ variables: [{ name: ' @확장 프로그램' }] }) && usesSaves({ variables: [{ name: '@a', variableType: 'list' }] }), 'what a work with something to keep looks like');
said('names and values');

/* ---- the two engines on one store ---- */
function seeded(seed) {
    let x = seed >>> 0;
    return () => { x = (x + 0x6d2b79f5) >>> 0; let t = x; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** The store both read and write, in tessvm's form ({ name: value or [{ data }] }); it answers `delay` ticks later. */
class Store {
    constructor() { this.values = {}; this.writes = 0; this.due = []; this.delay = 0; this.fail = 0; this.kept = null; }
    tick() { for (const d of this.due) d.left--; for (const d of this.due.filter((x) => x.left <= 0)) d.go(); this.due = this.due.filter((x) => x.left > 0); }
    answer(value) { return this.delay ? new Promise((go) => { this.due.push({ left: this.delay, go: () => go(value) }); }) : Promise.resolve(value); }
    tess() {
        return { read: async () => structuredClone(this.values), write: (values) => { this.values = structuredClone(values); this.writes++; return this.answer(); } };
    }
    /** For save.js: a store of its own form over the same values. `stamp` is made up of what is there, so that a write of the other engine shows. */
    mine() {
        const plain = (v) => (Array.isArray(v) ? v.map((x) => x.data) : v);
        const stamp = () => JSON.stringify(this.values).length + ':' + this.writes;
        return {
            read: async () => ({ stamp: stamp(), values: new Map(Object.entries(this.values).map(([k, v]) => [k, plain(v)])) }),
            write: async ({ base, names, values, whole }) => {
                if (this.fail > 0) { this.fail--; throw new Error('no room'); }
                if (!whole && base !== stamp()) return this.answer({ again: true });
                const next = {};
                for (const name of names) next[name] = values.has(name) ? decode(encode(values.get(name))) : plain(this.values[name]);
                for (const name of names) if (Array.isArray(next[name])) next[name] = next[name].map((data) => ({ data }));
                this.values = next;
                this.writes++;
                return this.answer({ stamp: stamp() });
            },
        };
    }
}
const textOf = (values) => JSON.stringify(Object.entries(values).map(([k, v]) => [k, Array.isArray(v) ? v.map((x) => String(x.data)) : String(v)]).sort((a, b) => (a[0] < b[0] ? -1 : 1)));

/** alone: never a save while another is under way (ours puts such a one behind it, tessvm runs them side by side: another moment). */
function madeUp(rnd, alone) {
    const p = new Project('저장 시험');
    const pick = (a) => a[Math.floor(rnd() * a.length)];
    const num = () => Math.floor(rnd() * 20) - 5;
    const vars = ['@기록', ' @이름 ', '@단계', '보통'].map((name) => p.variable(name, pick([0, 3, '글', '7'])));
    const lists = ['@맵', '@이름표', '목록'].map((name) => p.list(name, pick([[], [1, 2, 3], ['가', 0, '5'], ['0', '']])));
    const flag = p.variable('@확장프로그램', 0);
    const clock = p.variable('째깍', 0);
    const log = p.list('일지', []);
    const seen = p.list('@처음', []);
    p.variable('$TESSVM', 0);
    // the bodies people give these functions: nothing, a comment-like block, something of their own
    const bodies = () => pick([[], [iff(B('False', []), [])], [chgv(vars[3], n(1))], [setv(vars[2], n(num()))]]);
    const save = p.func(pick(['@저장', '@ 저장', '@저장()']), [], [], () => ({ body: bodies() }));
    const quick = p.func('@비동기저장', [], [], () => ({ body: [chgv(vars[3], n(1)), ...bodies()] }));
    const outer = p.func('안에서', [], [], () => ({ body: [push(log, n(1)), pick(alone ? [save] : [save, quick])(), push(log, getv(clock))] }));
    const value = () => pick([() => n(num()), () => s(pick(['가', '0', '12', '', 'x"y', '3.5'])), () => getv(pick(vars)), () => item(pick(lists), n(1 + Math.floor(rnd() * 3))), () => add(getv(clock), n(num())), () => join(getv(pick(vars)), s('!'))])();
    const step = (depth) => pick([
        () => setv(pick(vars), value()), () => chgv(pick(vars), n(num())), () => push(pick(lists), value()), () => push(pick(lists), value()),
        () => iff(cmp(len(lists[0]), 'GREATER', n(2)), [put(lists[0], n(2), value())]),
        () => iff(cmp(len(lists[1]), 'GREATER', n(1)), [remove(lists[1], n(1))]),
        () => iff(cmp(len(lists[0]), 'GREATER', n(0)), [insert(lists[0], n(1), value())]),
        () => save(), () => save(), () => (alone ? save() : quick()), () => outer(), () => waitSec(n(0.05)), () => push(log, getv(clock)),
        ...(depth ? [() => repeat(n(1 + Math.floor(rnd() * 3)), Array.from({ length: 2 }, () => step(depth - 1)))] : []),
        () => ifelse(cmp(getv(flag), 'EQUAL', n(1)), [save(), push(log, s('저장함'))], [push(log, s('저장 못 함'))]),
    ])();
    const script = () => Array.from({ length: 4 + Math.floor(rnd() * 6) }, () => step(1));
    p.object('째깍이', [onStart(forever([chgv(clock, n(1))]))]);
    p.object('글', [onStart(push(seen, join(getv(vars[0]), getv(vars[1]))), push(log, getv(flag)), ...script()), ...(alone ? [] : [onStart(waitSec(n(0.1)), ...script())])]);
    return p.json();
}
const stateOfMine = (vm) => ({ ...Object.fromEntries(vm.model.globals.map((v, i) => [v.name.trim(), String(vm.globalGet[i]())])), ...Object.fromEntries(vm.model.lists.map((v, i) => [v.name + '[]', Array.from(vm.lists[i], String)])) });
const stateOfTess = (vm) => ({ ...Object.fromEntries(vm.variables.filter((v) => !v.isList && (v.kind === 'variable' || v.kind === 'slide')).map((v) => [v.name, String(v.getValue())])),
    ...Object.fromEntries(vm.variables.filter((v) => v.isList).map((v) => [v.name + '[]', v.getArray().map((x) => String(x.data))])) });
const same = (a, b) => { const wrong = Object.keys(b).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k])); return wrong.length ? wrong.slice(0, 3).map((k) => [k, a[k], b[k]]) : null; };

const rounds = Number(opt('rounds', 40));
const first = Number(opt('seed', 1));
for (let round = 0; round < rounds; round++) {
    const rnd = seeded(first * 1000 + round);
    const slow = round % 4 === 3; // a store that takes its time
    const project = madeUp(rnd, slow);
    const mode = ['entry', 'js'][round % 2];
    const wasm = [undefined, 'all', false][round % 3];
    const a = new Store(); // tessvm all the time
    const b = new Store(); // ours all the time
    const c = new Store(); // the two in turns
    const tessProject = toTessProject({ ...structuredClone(project), id: 'x' }).project;
    const openTess = async (store) => { const vm = new TessVm({ kernel: null, store: null }); vm.load(structuredClone(tessProject)); vm.save.host = store.tess(); await vm.save.load(); return vm; };
    const openMine = async (store) => new Vm(project, { mode, tessvm: true, wasm, saves: await Saves.open(store.mine()) });
    for (let run = 0; run < 4; run++) {
        const delay = slow ? 1 + Math.floor(rnd() * 4) : 0;
        for (const store of [a, b, c]) store.delay = delay;
        const sides = [{ store: a, vm: await openTess(a), state: stateOfTess }, { store: b, vm: await openMine(b), state: stateOfMine },
            run % 2 ? { store: c, vm: await openTess(c), state: stateOfTess } : { store: c, vm: await openMine(c), state: stateOfMine }];
        const where = () => ({ seed: first, round, run, mode, wasm });
        for (let again = 0; again < 2; again++) { // started twice in the same opened work: the second start begins with what the first kept
            for (const side of sides) side.vm.start();
            for (let tick = 0; tick < 60; tick++) {
                for (const side of sides) { side.vm.tick(); side.store.tick(); }
                await later();
                if (tick % 10 && tick > 5) continue;
                const [want, ...others] = sides.map((side) => side.state(side.vm));
                others.forEach((state, k) => ok(!same(want, state), `${k ? 'in turns' : 'ours'}: the variables at tick ${tick}`, [where(), same(want, state)]));
            }
            for (const side of sides) { side.vm.stop(); for (let i = 0; i < 6; i++) { side.store.tick(); await later(); } }
            ok(textOf(a.values) === textOf(b.values), 'ours: what is kept', [where(), textOf(a.values), textOf(b.values)]);
            ok(textOf(a.values) === textOf(c.values), 'in turns: what is kept', [where(), textOf(a.values), textOf(c.values)]);
            // ours goes back to the start at a stop, as Entry does: to what is kept, not to the file
            const mine = stateOfMine(sides[1].vm);
            for (const [name, value] of Object.entries(b.values)) {
                const now = mine[Array.isArray(value) ? name + '[]' : name];
                ok(JSON.stringify(now) === JSON.stringify(Array.isArray(value) ? value.map((x) => String(x.data)) : String(value)), 'after a stop the kept values stand there', [where(), name, now, value]);
            }
        }
    }
}
said(`the same as tessvm on ${rounds} works`);

/* ---- what tessvm has no word on ---- */
{
    const p = new Project('저장');
    const score = p.variable('@점수', 5);
    const map = p.list('@맵', Array.from({ length: 50 }, (_, i) => i));
    const flag = p.variable('@확장프로그램', 0);
    const out = p.list('결과', []);
    const save = p.func('@저장', [], [], () => ({ body: [] }));
    const quick = p.func('@비동기저장', [], [], () => ({ body: [chgv(score, n(0))] }));
    p.object('글', [onStart(push(out, getv(flag)), save(), push(out, s('뒤')), repeat(n(20), [chgv(score, n(1)), quick()]), setv(score, n(7.25)), save(), push(out, s('끝')))]);
    const project = p.json();
    const run = async (vm, ticks, store) => { vm.start(); for (let i = 0; i < ticks; i++) { vm.tick(); store?.tick(); await later(); } };
    const value = (vm, name) => { const i = vm.model.globals.findIndex((v) => v.name === name); return i >= 0 ? vm.globalGet[i]() : Array.from(vm.lists[vm.model.lists.findIndex((v) => v.name === name)]); };

    for (const mode of ['entry', 'js']) {
        // without a store the functions are functions like any other, and the flag says so
        const plain = new Vm(project, { mode, tessvm: false });
        ok(!/saveWait|o_save/.test(plain.source), 'nothing of it in the code of a work that cannot save');
        await run(plain, 40);
        ok(String(value(plain, '결과')) === '0,뒤,끝', 'no store: the work runs, the flag is 0', value(plain, '결과'));

        // only what changed is sent
        const store = new Store();
        const host = store.mine();
        const sent = [];
        const saves = await Saves.open({ read: host.read, write: (w) => { sent.push([[...w.values.keys()].sort().join(), w.whole]); return host.write(w); } });
        const vm = new Vm(project, { mode, saves });
        await run(vm, 60, store);
        ok(sent[0]?.[0] === '@맵,@점수' && sent[0][1] === true, 'the first save carries everything', sent[0]);
        ok(sent.slice(1).every(([names]) => names === '@점수'), 'the later ones only what changed', sent);
        ok(store.values['@점수'] === 7.25 && store.values['@맵'].length === 50, 'and all of it is there', store.values['@점수']);

        // saves asked for while one is under way become one, and the last state wins
        store.delay = 3;
        sent.length = 0;
        await run(vm, 90, store);
        ok(sent.length < 20 && store.values['@점수'] === 7.25, 'saves asked for in a row are gathered', [sent.length, store.values['@점수']]);
        store.delay = 0;

        // written in a second tab in between: the whole of the later one stands
        const other = new Vm(project, { mode, saves: await Saves.open(store.mine()) });
        await run(other, 5, store);
        store.values['@남의 것'] = 1;
        store.writes++;
        await run(vm, 60, store);
        ok(Object.keys(store.values).sort().join() === '@맵,@점수', 'after another tab wrote, everything is sent and what the work does not have goes', Object.keys(store.values));

        // a write that fails twice: the work goes on, the error is told, the next save carries everything
        const told = [];
        vm.saves.onWrite = (x) => { told.push(x.error?.message ?? null); };
        store.fail = 2;
        vm.stop();
        sent.length = 0;
        vm.start();
        for (let i = 0; i < 3; i++) { vm.tick(); await later(); }
        ok(told[0] === 'no room' && value(vm, '결과').includes('뒤'), 'a store that refuses: told, and the work goes on', [told, value(vm, '결과')]);
        for (let i = 0; i < 60; i++) { vm.tick(); await later(); }
        ok(told.at(-1) === null && sent.slice(2).some(([names, whole]) => whole && names === '@맵,@점수') && store.values['@점수'] === 7.25, 'the next save makes up for it', sent.slice(0, 5));

        // another mode of calculating in the middle of it all takes the same values
        const next = new Vm(project, { mode: mode === 'js' ? 'entry' : 'js', saves: vm.saves });
        ok(value(next, '@점수') === 7.25 && value(next, '@맵').length === 50, 'a runtime made anew has them', value(next, '@점수'));

        // shared and real-time variables stay with the server
        const shared = structuredClone(project);
        shared.variables.find((v) => v.name === '@점수').isCloud = true;
        const withServer = new Vm(shared, { mode, saves: await Saves.open(store.mine()) });
        ok(value(withServer, '@점수') === 5, 'a shared variable does not take a value kept here', value(withServer, '@점수'));

        // a variable without a value (what a function that is gone answers) does not keep the rest from being saved
        const u = new Project('없음');
        const none = u.variable('@없음', 3);
        const holes = u.list('@빈칸', []);
        const uSave = u.func('@저장', [], [], () => ({ body: [] }));
        u.object('글', [onStart(setv(none, B('func_gone', [])), push(holes, B('func_gone', [])), push(holes, n(4)), uSave())]);
        const uStore = new Store();
        const uVm = new Vm(u.json(), { mode, saves: await Saves.open(uStore.mine()) });
        await run(uVm, 5, uStore);
        uVm.stop();
        const uNext = new Vm(u.json(), { mode, saves: await Saves.open(uStore.mine()) });
        ok(uVm.saves.error === null && uStore.writes > 0 && value(uNext, '@없음') === 0 && String(value(uNext, '@빈칸')) === '0,4', 'a variable without a value', [String(uVm.saves.error), uStore.values]);

        // text "0" where the difference shows, and values of another kind than the file's
        const q = new Project('0');
        const zero = q.variable('@영', 1);
        const list = q.list('@표', [1, 2]);
        const yes = q.variable('참', 0);
        q.object('글', [onStart(iff(or(getv(zero), item(list, n(1))), [setv(yes, n(1))]))]);
        const kept = { stamp: 'x', values: new Map([['@영', '0'], ['@표', [0, '글', 2.5]]]) };
        const zeroVm = new Vm(q.json(), { mode, saves: await Saves.open({ read: async () => structuredClone(kept), write: async () => ({ stamp: 'x' }) }) });
        await run(zeroVm, 2);
        ok(value(zeroVm, '참') === 1 && value(zeroVm, '@영') === '0' && String(value(zeroVm, '@표')) === '0,글,2.5', 'the text "0" stays a text where "or" can tell', [value(zeroVm, '참'), value(zeroVm, '@표')]);
        const odd = { stamp: 'x', values: new Map([['@영', [1]], ['@표', 5]]) };
        const oddVm = new Vm(q.json(), { mode, saves: await Saves.open({ read: async () => odd, write: async () => ({ stamp: 'x' }) }) });
        ok(value(oddVm, '@영') === 1 && String(value(oddVm, '@표')) === '1,2', 'a list for a variable and the other way round is left', value(oddVm, '@표'));
    }

    // a store that cannot be read: once more, then the work has to do without
    let tries = 0;
    const late = await Saves.open({ read: async () => { if (++tries < 2) throw new Error('asleep'); return { stamp: null, values: new Map() }; } });
    ok(late instanceof Saves && tries === 2, 'reading is tried twice');
    ok(await Saves.open({ read: async () => { throw new Error('gone'); } }).then(() => false, () => true), 'a store that cannot be read is an error, not an empty one');

    // a large map of whole numbers: the module of the JS mode keeps it in its memory, saved and put back
    const big = new Project('큰 맵');
    const cells = big.list('@칸', []);
    const sum = big.variable('합', 0);
    const i = big.variable('i', 0);
    const bigSave = big.func('@저장', [], [], () => ({ body: [] }));
    big.object('글', [onStart(iff(cmp(len(cells), 'EQUAL', n(0)), [setv(i, n(0)), repeat(n(200000), [B('repeat_basic', [n(0), null], [[]]), push(cells, mul(getv(i), n(3))), chgv(i, n(1))])].slice(0, 2)),
        B('repeat_basic', [n(1), null], [[push(cells, n(1))]]), bigSave(), setv(sum, len(cells)))]);
    const store = new Store();
    store.values = { '@칸': Array.from({ length: 200000 }, (_, k) => ({ data: k % 251 })) };
    const bigVm = new Vm(big.json(), { mode: 'js', saves: await Saves.open(store.mine()) });
    await run(bigVm, 5, store);
    ok(value(bigVm, '합') === 200001 && store.values['@칸'].length === 200001 && store.values['@칸'][250].data === 250, 'a map of 200,000 numbers', [value(bigVm, '합'), store.values['@칸'].length]);
}
said('the rest');
console.log(failed ? `${failed} FAILED, ${passed} passed` : `all ${passed} checks passed`);
process.exit(failed ? 1 : 0);
