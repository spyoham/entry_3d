// Differential test: runs a work on two tessvm runtimes tick by tick, with the same clock, the same
// random numbers and the same input, and compares everything a work or the page can observe -
// variables (values with their js type, revisions), lists, entities, clones, pens, threads, errors,
// and every call made to the renderer and the audio.
//
// node difftest.mjs file.ent [more.ent ...] [--base dir] [--opt dir] [--ticks 600] [--seed 1]
//                   [--inputs] [--kernel] [--trial keep|drop|real] [--full 25] [--restart 0] [--quiet]
// exit code 1 when a difference is found.
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { readEnt } from '../nrun.mjs';

const HERE = path.dirname(url.fileURLToPath(import.meta.url));

// ---------------------------------------------------------------------------------------------
//  One clock and one dice for both sides
// ---------------------------------------------------------------------------------------------
let seedState = 1;
export function reseed(seed) { seedState = seed | 0; }
function mulberry() {
    seedState = (seedState + 0x6D2B79F5) | 0;
    let t = Math.imul(seedState ^ (seedState >>> 15), 1 | seedState);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const RealDate = Date;
let fakeNow = 1765000000000;
export function setNow(ms) { fakeNow = ms; }
class FakeDate extends RealDate {
    constructor(...a) { if (a.length) super(...a); else super(fakeNow); }
    static now() { return fakeNow; }
}
// The kernel times the first calls of each function it took over, and hands the function back to the
// blocks when getting in and out cost more than the run (kernel/bridge.js, TRIAL_CALLS). The clock
// decides that, so the original run twice does not always do the same: which side of the line a
// function falls on changes how often its variables are written. Here the clock is ours, and both
// outcomes can be run: 'keep' (the clock stands still, nothing is handed back), 'drop' (every reading
// is one later than the last, so the way in and out always costs more), 'real' (the machine's clock).
const realNow = performance.now.bind(performance);
let trialClock = 'real', trialReadings = 0;
export function setTrialClock(mode) {
    if (!['keep', 'drop', 'real'].includes(mode)) throw new Error('--trial is keep, drop or real');
    trialClock = mode;
}
export function installDeterminism() {
    Math.random = mulberry;
    globalThis.Date = FakeDate;
    performance.now = () => (trialClock === 'real' ? realNow() : trialClock === 'drop' ? ++trialReadings : 0);
}

// ---------------------------------------------------------------------------------------------
//  Loading a runtime
// ---------------------------------------------------------------------------------------------
export async function loadSide(ext) {
    const imp = (p) => import(url.pathToFileURL(path.join(ext, p)).href);
    const { toTessProject } = await imp('page/tess-project.js');
    const engine = await imp('vendor/tessvm/runtime/engine.js');
    const model = await imp('vendor/tessvm/runtime/model.js');
    return { ext, toTessProject, Vm: engine.Vm, stage: model.stage };
}

function brief(x, depth = 0) {
    if (x === null) return 'null';
    const t = typeof x;
    if (t === 'number') return Object.is(x, -0) ? '-0' : String(x);
    if (t === 'string') return JSON.stringify(x.length > 200 ? x.slice(0, 200) + '…' + x.length : x);
    if (t !== 'object') return t === 'function' ? 'fn' : String(x);
    const c = x.constructor?.name;
    if (c === 'Entity') return `E(${x.id})`;
    if (c === 'Target' || c === 'Variable' || c === 'Table') return `${c}(${x.id})`;
    if (depth > 2) return '…';
    if (Array.isArray(x)) return '[' + (x.length > 40 ? x.slice(0, 40).map(v => brief(v, depth + 1)).join(',') + ',…' + x.length : x.map(v => brief(v, depth + 1)).join(',')) + ']';
    return '{' + Object.keys(x).slice(0, 30).map(k => k + ':' + brief(x[k], depth + 1)).join(',') + '}';
}

/** Records every call: a count, a running hash, and the first few in clear for the report. */
class CallLog {
    count = 0; hash = 2166136261; head = [];
    add(text) {
        this.count += 1;
        let h = this.hash;
        for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
        this.hash = h ^ 10;
        if (this.head.length < 400) this.head.push(text);
    }
    take() { const r = { count: this.count, hash: this.hash, head: this.head }; this.count = 0; this.hash = 2166136261; this.head = []; return r; }
}

function mockRenderer(log) {
    const answers = { measureTextBox: null, maskFor: null, textInkAt: null };
    return new Proxy({}, {
        get(_, prop) {
            if (typeof prop !== 'string' || prop === 'then') return undefined;
            return (...args) => { log.add('r.' + prop + '(' + args.map(a => brief(a)).join(',') + ')'); return answers[prop]; };
        },
    });
}
function mockAudio(log) {
    let volume = 1, speed = 1;
    const say = (name, args) => log.add('a.' + name + '(' + args.map(a => brief(a)).join(',') + ')');
    return {
        play(...a) { say('play', a); }, playBgm(...a) { say('playBgm', a); }, stopBgm(...a) { say('stopBgm', a); },
        stopAll(...a) { say('stopAll', a); }, stopEntity(...a) { say('stopEntity', a); }, stopExcept(...a) { say('stopExcept', a); },
        pause(...a) { say('pause', a); }, resume(...a) { say('resume', a); },
        setVolume(v) { say('setVolume', [v]); volume = v; }, getVolume() { return volume; },
        setSpeed(v) { say('setSpeed', [v]); speed = v; }, getSpeed() { return speed; },
    };
}

/** A store that holds nothing and writes down what it is told (shared and real-time variables). */
function mockStore(log) {
    const say = (name, args) => log.add('s.' + name + '(' + args.map(a => brief(a)).join(',') + ')');
    return {
        read(id) { say('read', [id]); return undefined; },
        write(id, value) { say('write', [id, JSON.stringify(value)]); },
        change(id, change) { say('change', [id, JSON.stringify(change)]); },
    };
}

export function makeVm(side, project, { kernel = false, user = null } = {}) {
    const log = new CallLog();
    const vm = new side.Vm({
        renderer: mockRenderer(log), audio: mockAudio(log), store: mockStore(log), user,
        // a supply that answers null gets the javascript kernel, which is what the extension runs
        kernel: kernel ? () => null : null,
    });
    vm.load(project);
    return { vm, log, side };
}

// ---------------------------------------------------------------------------------------------
//  Comparing
// ---------------------------------------------------------------------------------------------
const show = (x) => `${typeof x}:${brief(x)}`;
const REFS = new Set(['Target', 'Vm', 'Table']);
const SKIP = new Set(['target', 'project', 'iterator', 'frames', 'script', 'onWrite', 'onStoreChange', 'snapshotValue', 'snapshotArray', 'snapshotVisible']);

function deepEq(a, b, at, depth = 0) {
    if (Object.is(a, b)) return null;
    const ta = typeof a;
    if (ta !== typeof b) return `${at}: ${show(a)} vs ${show(b)}`;
    if (ta === 'function') return null;
    if (a === null || b === null || ta !== 'object') return `${at}: ${show(a)} vs ${show(b)}`;
    const ca = a.constructor?.name, cb = b.constructor?.name;
    if (ca !== cb) return `${at}: class ${ca} vs ${cb}`;
    if (REFS.has(ca) || (ca === 'Entity' && depth > 0)) return a.id === b.id ? null : `${at}: ref ${a.id} vs ${b.id}`;
    if (depth > 12) return null;
    if (Array.isArray(a)) {
        if (!Array.isArray(b) || a.length !== b.length) return `${at}: length ${a.length} vs ${b.length}`;
        for (let i = 0; i < a.length; i++) {
            const x = a[i], y = b[i];
            if (Object.is(x, y)) continue;
            const d = deepEq(x, y, `${at}[${i}]`, depth + 1);
            if (d) return d;
        }
        return null;
    }
    if (a instanceof Map || a instanceof Set) return deepEq([...a], [...b], at, depth);
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const k of keys) {
        if (SKIP.has(k)) continue;
        const d = deepEq(a[k], b[k], `${at}.${k}`, depth + 1);
        if (d) return d;
    }
    return null;
}

function listItems(v) { return v.values ?? null; }

/** One variable against its twin. A list is walked only when either side wrote to it, or on a full pass. */
function cmpVariable(va, vb, at, full, revs) {
    if (!Object.is(va.value, vb.value)) return `${at}.value: ${show(va.value)} vs ${show(vb.value)}`;
    if (va.revision !== vb.revision) return `${at}.revision: ${va.revision} vs ${vb.revision}`;
    if (va.visible !== vb.visible) return `${at}.visible`;
    if (!va.isList) return null;
    if (!full && revs.get(va) === va.revision) return null;
    revs.set(va, va.revision);
    const pa = listItems(va), pb = listItems(vb);
    if ((pa === null) !== (pb === null)) return `${at}: packed on one side only`;
    if (pa) {
        if (pa.length !== pb.length) return `${at}: length ${pa.length} vs ${pb.length}`;
        for (let i = 0; i < pa.length; i++) if (!Object.is(pa[i], pb[i])) return `${at}[${i + 1}]: ${show(pa[i])} vs ${show(pb[i])}`;
        return null;
    }
    const aa = va.array, ab = vb.array;
    if (aa.length !== ab.length) return `${at}: length ${aa.length} vs ${ab.length}`;
    for (let i = 0; i < aa.length; i++) {
        const x = aa[i], y = ab[i];
        if (x === null || y === null || typeof x !== 'object' || typeof y !== 'object') { if (!Object.is(x, y)) return `${at}[${i + 1}]: item ${show(x)} vs ${show(y)}`; continue; }
        if (!Object.is(x.data, y.data)) return `${at}[${i + 1}]: ${show(x.data)} vs ${show(y.data)}`;
    }
    return null;
}

const VM_FIELDS = ['state', 'currentSceneId', 'clock', 'frame', 'answer', 'answerVisible', 'question', 'pendingAnswer', 'mouseX', 'mouseY',
    'mouseDown', 'clickedEntityId', 'timerInit', 'timerPaused', 'timerStart', 'timerBase', 'timerVisible', 'fastPaths', 'frameRate', 'boostOn'];

export function compareVms(A, B, { full = false, revs }) {
    const a = A.vm, b = B.vm;
    for (const k of VM_FIELDS) if (!Object.is(a[k], b[k])) return `vm.${k}: ${show(a[k])} vs ${show(b[k])}`;
    let d = deepEq(a.errors, b.errors, 'vm.errors') || deepEq(a.pendingMessages, b.pendingMessages, 'vm.pendingMessages') || deepEq([...a.pressedKeys], [...b.pressedKeys], 'vm.pressedKeys')
        || (full ? deepEq([...(a.unknownBlocks ?? [])], [...(b.unknownBlocks ?? [])], 'vm.unknownBlocks') : null);
    if (d) return d;
    if (a.variables.length !== b.variables.length) return 'variables.length';
    for (let i = 0; i < a.variables.length; i++) {
        d = cmpVariable(a.variables[i], b.variables[i], `var[${i}:${a.variables[i].name}]`, full, revs);
        if (d) return d;
    }
    if (a.targets.length !== b.targets.length) return 'targets.length';
    for (let i = 0; i < a.targets.length; i++) {
        const ta = a.targets[i], tb = b.targets[i], at = `target[${i}:${ta.name}]`;
        if (ta.threads.length !== tb.threads.length) return `${at}.threads.length: ${ta.threads.length} vs ${tb.threads.length}`;
        for (let j = 0; j < ta.threads.length; j++) {
            const x = ta.threads[j], y = tb.threads[j];
            if (x.done !== y.done || x.depth !== y.depth || x.frames.length !== y.frames.length || x.entity.id !== y.entity.id || x.script.blockId !== y.script.blockId || x.script.event !== y.script.event) {
                return `${at}.threads[${j}]: done ${x.done}/${y.done} depth ${x.depth}/${y.depth} frames ${x.frames.length}/${y.frames.length} entity ${x.entity.id}/${y.entity.id} block ${x.script.blockId}/${y.script.blockId}`;
            }
            d = deepEq(x.state, y.state, `${at}.threads[${j}].state`);
            if (d) return d;
        }
        if (ta.clones.length !== tb.clones.length) return `${at}.clones.length: ${ta.clones.length} vs ${tb.clones.length}`;
        d = deepEq(ta.entity, tb.entity, `${at}.entity`);
        if (d) return d;
        for (let j = 0; j < ta.clones.length; j++) {
            d = deepEq(ta.clones[j], tb.clones[j], `${at}.clone[${j}]`);
            if (d) return d;
        }
    }
    const la = A.log.take(), lb = B.log.take();
    if (la.count !== lb.count || la.hash !== lb.hash) {
        let i = 0; while (i < la.head.length && la.head[i] === lb.head[i]) i++;
        return `calls: ${la.count} vs ${lb.count}; first difference at call ${i}: ${la.head[i]} vs ${lb.head[i]}`;
    }
    return null;
}

// ---------------------------------------------------------------------------------------------
//  Input
// ---------------------------------------------------------------------------------------------
const KEYS = [37, 38, 39, 40, 32, 13, 87, 65, 83, 68, 49, 50, 51, 69, 81, 82, 70, 67, 16, 27, 90, 88];
function makeInputs(seed) {
    let s = seed | 0;
    const r = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const down = new Set(); let mouse = false;
    return function eventsFor() {
        const ev = [];
        if (r() < 0.15) { const k = KEYS[Math.floor(r() * KEYS.length)]; if (down.has(k)) { down.delete(k); ev.push(['up', k]); } else { down.add(k); ev.push(['down', k]); } }
        if (r() < 0.10) for (const k of down) ev.push(['down', k]);   // a held key repeats
        if (r() < 0.20) ev.push(['move', Math.round((r() - 0.5) * 480), Math.round((r() - 0.5) * 270)]);
        if (r() < 0.05) { mouse = !mouse; ev.push([mouse ? 'press' : 'release']); }
        if (r() < 0.25) ev.push(['answer', ['1', '7', 'hello', '', '3.5', 'a b', '100'][Math.floor(r() * 7)]]);
        return ev;
    };
}
function applyEvents(S, events) {
    const vm = S.vm, stage = S.side.stage;
    for (const e of events) {
        if (e[0] === 'down') { vm.pressedKeys.add(e[1]); vm.fireEvent('keyPress', String(e[1])); }
        else if (e[0] === 'up') vm.pressedKeys.delete(e[1]);
        else if (e[0] === 'move') { vm.mouseX = e[1]; vm.mouseY = e[2]; vm.pointerSeen = true; }
        else if (e[0] === 'press') {
            vm.mouseDown = true; vm.fireEvent('mouse_clicked');
            const hit = vm.entityAtPoint(vm.mouseX * stage.scale + stage.worldWidth / 2, -vm.mouseY * stage.scale + stage.worldHeight / 2);
            if (hit) { vm.clickedEntityId = hit.id; vm.fireEventOn('when_object_click', hit); }
        } else if (e[0] === 'release') {
            vm.mouseDown = false; vm.fireEvent('mouse_click_cancled');
            const clicked = vm.clickedEntityId; vm.clickedEntityId = null;
            if (clicked) { const entity = vm.targets.flatMap(t => [t.entity, ...t.clones]).find(c => c.id === clicked); if (entity) vm.fireEventOn('when_object_click_canceled', entity); }
        } else if (e[0] === 'answer') { if (vm.question !== null && vm.pendingAnswer === null) vm.pendingAnswer = e[1]; }
    }
}

// ---------------------------------------------------------------------------------------------
//  One work on both sides
// ---------------------------------------------------------------------------------------------
export async function runPair(base, opt, work, { ticks = 600, seed = 1, inputs = false, kernel = false, trial = 'keep', fullEvery = 25, restart = 0, onTick = null, projects = null } = {}) {
    setTrialClock(kernel ? trial : 'real');
    const pa = projects?.[0] ?? base.toTessProject(structuredClone(work)).project;
    const pb = projects?.[1] ?? (opt ? opt.toTessProject(structuredClone(work)).project : pa);
    if (!projects && JSON.stringify(pa) !== JSON.stringify(pb)) return { ok: false, tick: -1, why: 'the two sides compile the work to different projects' };
    const user = { id: 'tester01', username: 'tester01', nickname: '시험' };
    let A, B;
    try { A = makeVm(base, pa, { kernel, user }); } catch (e) {
        // A work the original cannot load: the other side refusing it with the same words is the same behaviour.
        if (opt) {
            try { makeVm(opt, pb, { kernel, user }); } catch (other) {
                if (String(other) === String(e)) return { ok: true, refused: String(e), ticks: 0, ms: { a: 0, b: 0 }, errors: 0, kernelA: 'off', kernelB: 'off', fast: false };
            }
        }
        return { ok: false, tick: -1, why: 'base load: ' + (e.stack || e) };
    }
    if (opt) { try { B = makeVm(opt, pb, { kernel, user }); } catch (e) { return { ok: false, tick: -1, why: 'opt load: ' + (e.stack || e) }; } }
    const sides = B ? [A, B] : [A];
    const revs = new Map();
    const eventsFor = inputs ? makeInputs(seed * 7919 + 13) : null;
    const t = { a: 0, b: 0 };
    setNow(1765000000000);
    reseed(seed); A.vm.start(); if (B) { reseed(seed); B.vm.start(); }
    let why = B ? compareVms(A, B, { full: true, revs }) : null;
    if (why) return { ok: false, tick: 0, why };
    for (let k = 1; k <= ticks; k++) {
        setNow(1765000000000 + Math.round(k * 1000 / 60));
        const events = eventsFor ? eventsFor() : [];
        if (restart && k % restart === 0) events.push(['restart']);
        for (const S of sides) {
            reseed(seed * 1000003 + k);
            if (events.length && events[events.length - 1][0] === 'restart') { applyEvents(S, events.slice(0, -1)); S.vm.stop(); S.vm.start(); }
            else applyEvents(S, events);
            const t0 = realNow();
            if (S.vm.state === 'run') S.vm.tick();
            t[S === A ? 'a' : 'b'] += realNow() - t0;
            if (k % 7 === 0) S.vm.flushStore();   // the page does this on a beat
        }
        await null;   // promises a tick left behind settle before the next one, on both sides alike
        why = B ? compareVms(A, B, { full: k % fullEvery === 0 || k === ticks, revs }) : null;
        if (why) return { ok: false, tick: k, why, ms: t };
        onTick?.(k, A, B);
    }
    return { ok: true, ticks, ms: t, errors: A.vm.errors.length, kernelA: A.vm.kernel ? 'on' : 'off', kernelB: B?.vm.kernel ? 'on' : 'off', fast: A.vm.fastPaths };
}

if (process.argv[1] && path.resolve(process.argv[1]) === url.fileURLToPath(import.meta.url)) {
    const args = process.argv.slice(2);
    const flags = new Set(['inputs', 'kernel', 'quiet']);
    const opts = {}; const files = [];
    for (let i = 0; i < args.length; i++) {
        if (args[i].startsWith('--')) { const k = args[i].slice(2); if (flags.has(k)) opts[k] = true; else opts[k] = args[++i]; }
        else files.push(args[i]);
    }
    installDeterminism();
    const base = await loadSide(path.resolve(opts.base ?? path.join(HERE, '../ext')));
    const opt = await loadSide(path.resolve(opts.opt ?? path.join(HERE, 'ext-0.3.64')));
    let failed = 0;
    for (const file of files) {
        let work;
        try { work = readEnt(path.resolve(file)); } catch (e) { console.log(`SKIP ${path.basename(file)}: ${e.message}`); continue; }
        let r;
        try { r = await runPair(base, opt, work, { ticks: Number(opts.ticks ?? 600), seed: Number(opts.seed ?? 1), inputs: !!opts.inputs, kernel: !!opts.kernel, trial: opts.trial ?? 'keep', fullEvery: Number(opts.full ?? 25), restart: Number(opts.restart ?? 0) }); }
        catch (e) { failed++; console.log(`FAIL ${path.basename(file)}: ${String(e?.stack || e).slice(0, 600)}`); continue; }
        if (r.ok && r.refused) console.log(`SKIP ${path.basename(file)}: neither side loads it (${r.refused.slice(0, 160)})`);
        else if (r.ok) console.log(`ok   ${path.basename(file)}: ${r.ticks} ticks, base ${r.ms.a.toFixed(0)} ms, opt ${r.ms.b.toFixed(0)} ms (x${(r.ms.a / r.ms.b).toFixed(2)}), script errors ${r.errors}, fast ${r.fast}, kernel ${r.kernelA}/${r.kernelB}`);
        else { failed++; console.log(`DIFF ${path.basename(file)} at tick ${r.tick}: ${r.why}`); }
    }
    process.exit(failed ? 1 : 0);
}
