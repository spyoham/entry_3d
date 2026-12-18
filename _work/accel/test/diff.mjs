// Differential run: the accelerator against a reference runtime (tessvm 0.4.19), frame by frame.
//   node test/diff.mjs [files.ent ...] [--frames 300] [--every 1] [--mode entry] [--ref <extension dir>] [--tol 1e-9] [--entry] [--src <dir>]
// The accelerator runs with its tessvm setting on (--entry: off, to see what the setting is for).
// --src: another copy of src/ to run in its place (an older one, to time it the same way).
// Both run headless with the same seeded Math.random and a clock that counts frames. After every
// frame the variables, the lists and the state of each object are compared; the first frame that
// differs is reported with what differs.
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { loadProject, seeded } from './harness.mjs';

const HERE = path.dirname(url.fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const { Vm } = await import(url.pathToFileURL(path.join(path.resolve(opt('src', path.join(HERE, '../src'))), 'runtime.js')).href);
const flag = (k) => args.includes('--' + k);
const frames = Number(opt('frames', 300));
const every = Number(opt('every', 1));
const mode = opt('mode', 'entry');
const refDir = path.resolve(opt('ref', path.join(HERE, '../../tessvm/rel/0.4.19')));
const valueOpts = new Set(['frames', 'every', 'mode', 'ref', 'tol', 'src']);
const files = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--') && valueOpts.has(args[i - 1].slice(2))));
const tol = Number(opt('tol', 0));
const { load } = await import(url.pathToFileURL(path.join(HERE, '../../tessvm/nrun.mjs')).href);

const show = (v) => (typeof v === 'string' ? JSON.stringify(v) : String(v));
function same(a, b) {
    if (a === b) return true;
    if (String(a) === String(b)) return true;
    if (tol > 0 && typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
    return false;
}

// The reference does not run the work as it is: it writes it out as Tess text and compiles that,
// which gives every variable a new id. So the two sides are paired by what a variable is (list or
// not), whose it is and its name; variables that share all three pair in the order they are declared.
function keyer() {
    const seen = new Map();
    return (isList, owner, name) => {
        const base = `${isList ? 'list' : 'var'} ${owner ? owner + '.' : ''}${name}`;
        const n = seen.get(base) ?? 0;
        seen.set(base, n + 1);
        return n ? `${base} #${n + 1}` : base;
    };
}
function stateOfRef(vm) {
    const out = new Map();
    const key = keyer();
    const owner = (v) => (v.objectId ? vm.targets.find((t) => t.id === v.objectId)?.name ?? '?' : '');
    const put = (v) => {
        if (v.isList) out.set(key(true, owner(v), v.name), { name: v.name, list: v.values ? v.values : v.array.map((x) => x.data) });
        else if (v.kind === 'variable' || v.kind === 'slide') out.set(key(false, owner(v), v.name), { name: v.name, value: v.value });
    };
    // in the order the accelerator's side goes: the work's variables, its lists, then each object's own
    for (const v of vm.variables) if (!v.objectId && !v.isList) put(v);
    for (const v of vm.variables) if (!v.objectId && v.isList) put(v);
    for (const t of vm.targets) for (const v of vm.variables) if (v.objectId === t.id) put(v);
    const ents = vm.targets.map((t) => entityState(t.entity, t.pictures.indexOf(t.entity.picture), t.clones.length, t.name));
    return { vars: out, ents };
}
function stateOfMine(vm) {
    const out = new Map();
    const key = keyer();
    vm.model.globals.forEach((v, i) => out.set(key(false, '', v.name), { name: v.name, value: vm.globalGet[i]() }));
    vm.model.lists.forEach((v, i) => out.set(key(true, '', v.name), { name: v.name, list: vm.lists[i] }));
    vm.targets.forEach((t) => t.model.locals.forEach((v, k) => {
        const x = t.entity.v[k];
        out.set(key(v.isList, t.name, v.name), v.isList ? { name: `${t.name}.${v.name}`, list: x } : { name: `${t.name}.${v.name}`, value: x });
    }));
    const ents = vm.targets.map((t) => entityState(t.entity, t.pictures.indexOf(t.entity.picture), t.clones.length, t.name));
    return { vars: out, ents };
}
function entityState(e, picture, clones, name) {
    return { name, x: e.x, y: e.y, rotation: e.rotation, direction: e.direction, scaleX: e.scaleX, scaleY: e.scaleY,
        visible: e.visible, picture, clones, text: e.text };
}
let compared = 0;
function compare(a, b) {
    const diffs = [];
    compared = 0;
    for (const [key, x] of a.vars) {
        const y = b.vars.get(key);
        if (!y) { diffs.push(`${key}: the reference has no such variable`); continue; }
        compared++;
        if (x.list) {
            if (x.list.length !== y.list.length) { diffs.push(`list ${x.name}: length ${x.list.length} vs ${y.list.length}`); continue; }
            for (let i = 0; i < x.list.length; i++) {
                if (!same(x.list[i], y.list[i])) { diffs.push(`list ${x.name}[${i + 1}]: ${show(x.list[i])} vs ${show(y.list[i])}`); break; }
            }
        } else if (!same(x.value, y.value)) diffs.push(`var ${x.name}: ${show(x.value)} vs ${show(y.value)}`);
    }
    a.ents.forEach((x, i) => {
        const y = b.ents[i];
        for (const k of Object.keys(x)) if (k !== 'name' && !same(x[k], y[k])) diffs.push(`object ${x.name}.${k}: ${show(x[k])} vs ${show(y[k])}`);
    });
    return diffs;
}

// Both read the calendar (the date and time blocks) from Date: one made-up moment for the two,
// moving on with the frames, so that a work that counts frames a second sees the same on each side.
const RealDate = Date;
let fakeNow = RealDate.UTC(2026, 0, 1, 12, 0, 0);
class FrameDate extends RealDate {
    constructor(...a) { if (a.length) super(...a); else super(fakeNow); }
    static now() { return fakeNow; }
}
const realRandom = Math.random;
let pass = 0;
let fail = 0;
for (const file of files) {
    const label = path.basename(file);
    let project;
    try { project = await loadProject(file); } catch (err) { console.log(`SKIP ${label}: ${err.message}`); continue; }
    project.id = 'local';
    let mine;
    let ref;
    try {
        Math.random = seeded(7);
        ref = (await load(JSON.parse(JSON.stringify(project)), { ext: refDir })).vm;
        const rndMine = seeded(7);
        mine = new Vm(project, flag('entry') ? { mode, clock: 'frame', random: rndMine, tessvm: false } : { mode, random: rndMine, tessvm: true });
    } catch (err) {
        Math.random = realRandom;
        console.log(`ERROR ${label}: ${String(err.stack ?? err).split('\n').slice(0, 4).join(' | ')}`);
        fail++;
        continue;
    }
    // The reference draws from Math.random; give each side its own copy of the same sequence.
    const rndRef = seeded(7);
    const rndMine = seeded(7);
    mine.random = rndMine;
    Math.random = rndRef;
    let report = null;
    let tMine = 0;
    let tRef = 0;
    fakeNow = RealDate.UTC(2026, 0, 1, 12, 0, 0);
    globalThis.Date = FrameDate;
    try {
        ref.start();
        mine.start();
        for (let f = 1; f <= frames && !report; f++) {
            fakeNow += 1000 / 60;
            let t0 = performance.now();
            Math.random = rndRef;
            ref.tick();
            tRef += performance.now() - t0;
            t0 = performance.now();
            Math.random = rndMine;
            mine.tick();
            tMine += performance.now() - t0;
            if (f % every === 0 || f === frames) {
                const diffs = compare(stateOfMine(mine), stateOfRef(ref));
                if (diffs.length) report = `frame ${f}: ${diffs.slice(0, 4).join('; ')}${diffs.length > 4 ? ` (+${diffs.length - 4})` : ''}`;
            }
            if (mine.errors.length || (ref.errors?.length ?? 0)) break;
        }
    } catch (err) {
        report = `threw: ${String(err.stack ?? err).split('\n').slice(0, 3).join(' | ')}`;
    }
    Math.random = realRandom;
    globalThis.Date = RealDate;
    const errs = [];
    if (mine.errors.length) errs.push(`mine: ${mine.errors[0].message}`);
    if (ref.errors?.length) errs.push(`ref: ${JSON.stringify(ref.errors[0]).slice(0, 120)}`);
    const unknown = mine.unknown.length ? ` unknown ${mine.unknown.map((u) => u[0]).join(',').slice(0, 120)}` : '';
    const speed = ` [${tMine.toFixed(0)} ms vs ${tRef.toFixed(0)} ms]`;
    if (report) { fail++; console.log(`DIFF ${label}: ${report}${errs.length ? ' | ' + errs.join(' | ') : ''}${unknown}${speed}`); }
    else { pass++; console.log(`same ${label} (${compared} variables and lists)${errs.length ? ' | ' + errs.join(' | ') : ''}${unknown}${speed}`); }
}
console.log(`${pass} same, ${fail} different`);
process.exit(0);
