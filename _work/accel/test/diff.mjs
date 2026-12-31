// Differential run: the accelerator against a reference runtime (tessvm 0.4.19), frame by frame.
//   node test/diff.mjs [files.ent ...] [--frames 300] [--every 1] [--mode entry] [--ref <extension dir>] [--tol 1e-9] [--entry] [--src <dir>] [--ref-kernel] [--browser [--threads 12]]
// The accelerator runs with its tessvm setting on (--entry: off, to see what the setting is for).
// --src: another copy of src/ to run in its place (an older one, to time it the same way).
// --ref-kernel: the reference gets the kernel supply its extension gives it on playentry (one that answers null,
//   which makes tessvm use its JavaScript kernel). Without it the reference runs with no kernel at all, as
//   _work/tessvm/nrun.mjs starts it. Use it when the reference's time is what is being measured.
// --browser: both run in one page of headless Chromium, where the two extensions really run (Node's V8 is another
//   build; on 2026-12-19 it ran the accelerator's code at half the speed Chromium did). A page of its own for
//   every work, cross-origin isolated so that its clock is fine enough to time single frames.
// --threads (with --browser): the accelerator may share heavy loops among so many threads (JS mode), as it does on the site.
// Both run headless with the same seeded Math.random and a clock that counts frames. After every
// frame the variables, the lists and the state of each object are compared; the first frame that
// differs is reported with what differs.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import url from 'node:url';
import { createRequire } from 'node:module';
import { loadProject } from './harness.mjs';

const HERE = path.dirname(url.fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const srcDir = path.resolve(opt('src', path.join(HERE, '../src')));
const flag = (k) => args.includes('--' + k);
const frames = Number(opt('frames', 300));
const every = Number(opt('every', 1));
const mode = opt('mode', 'entry');
const refDir = path.resolve(opt('ref', path.join(HERE, '../../tessvm/rel/0.4.19')));
const valueOpts = new Set(['frames', 'every', 'mode', 'ref', 'tol', 'src', 'threads']);
const files = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--') && valueOpts.has(args[i - 1].slice(2))));
const tol = Number(opt('tol', 0));

/**
 * The comparison itself. Self-contained (it reads nothing from outside), so that its text can be sent to a page.
 * Gives { runPair(Machine, makeRef, project, o) }: makeRef(work, vmOptions) makes the reference's machine with the
 * work loaded; o is { frames, every, mode, tol, entry, refKernel }.
 */
function core() {
    function seeded(seed = 1) {         // the generator of test/harness.mjs
        let s = seed >>> 0;
        return () => {
            s = (s + 0x6d2b79f5) >>> 0;
            let t = s;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
    const show = (v) => (typeof v === 'string' ? JSON.stringify(v) : String(v));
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
    // The reference lists the objects by scenes, as Entry does, and gives them new ids too: they are paired by their names, those of one name in that order.
    const byName = (targets, scenes) => [...targets].sort((a, b) => (scenes ? scenes.indexOf(a.sceneId) - scenes.indexOf(b.sceneId) : 0)).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    function entityState(e, picture, clones, name) {
        return { name, x: e.x, y: e.y, rotation: e.rotation, direction: e.direction, scaleX: e.scaleX, scaleY: e.scaleY,
            visible: e.visible, picture, clones, text: e.text };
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
        const ents = byName(vm.targets).map((t) => entityState(t.entity, t.pictures.indexOf(t.entity.picture), t.clones.length, t.name));
        return { vars: out, ents };
    }
    function stateOfMine(vm) {
        const out = new Map();
        const key = keyer();
        vm.model.globals.forEach((v, i) => out.set(key(false, '', v.name), { name: v.name, value: vm.globalGet[i]() }));
        vm.model.lists.forEach((v, i) => out.set(key(true, '', v.name), { name: v.name, list: vm.listItems ? vm.listItems(i) : vm.lists[i] })); // (vm.lists of a module are proxies: a second for the 11 million items of one work)
        vm.targets.forEach((t) => t.model.locals.forEach((v, k) => {
            const x = t.entity.v[k];
            out.set(key(v.isList, t.name, v.name), v.isList ? { name: `${t.name}.${v.name}`, list: x } : { name: `${t.name}.${v.name}`, value: x });
        }));
        const ents = byName(vm.targets, vm.scenes.map((s) => s.id)).map((t) => entityState(t.entity, t.pictures.indexOf(t.entity.picture), t.clones.length, t.name));
        return { vars: out, ents };
    }

    async function runPair(Machine, makeRef, project, o) {
        const { tol } = o;
        function same(a, b) {
            if (a === b) return true;
            if (String(a) === String(b)) return true;
            if (tol > 0 && typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
            return false;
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
        let mine;
        let ref;
        try {
            Math.random = seeded(7);
            ref = await makeRef(JSON.parse(JSON.stringify(project)), o.refKernel ? { kernel: () => null } : {});
            const rndMine = seeded(7);
            mine = new Machine(project, o.entry ? { mode: o.mode, clock: 'frame', random: rndMine, tessvm: false } : { mode: o.mode, random: rndMine, tessvm: true, ...(o.pool ? { threads: o.pool } : {}) });
        } catch (err) {
            Math.random = realRandom;
            return { error: String(err.stack ?? err).split('\n').slice(0, 4).join(' | ') };
        }
        // The reference draws from Math.random; give each side its own copy of the same sequence.
        const rndRef = seeded(7);
        const rndMine = seeded(7);
        mine.random = rndMine;
        Math.random = rndRef;
        let report = null;
        let tMine = 0;
        let tRef = 0;
        globalThis.Date = FrameDate;
        try {
            ref.start();
            mine.start();
            for (let f = 1; f <= o.frames && !report; f++) {
                fakeNow += 1000 / 60;
                let t0 = performance.now();
                Math.random = rndRef;
                ref.tick();
                tRef += performance.now() - t0;
                t0 = performance.now();
                Math.random = rndMine;
                mine.tick();
                tMine += performance.now() - t0;
                if (f % o.every === 0 || f === o.frames) {
                    const diffs = compare(stateOfMine(mine), stateOfRef(ref));
                    if (diffs.length) report = `frame ${f}: ${diffs.slice(0, 4).join('; ')}${diffs.length > 4 ? ` (+${diffs.length - 4})` : ''}`;
                }
                if (mine.errors.length || (ref.errors?.length ?? 0)) break;
                // (the browser starts the threads only when the page lets go for a moment, as a player does between frames)
                if (o.pool) await new Promise((r) => setTimeout(r, 1));
            }
        } catch (err) {
            report = `threw: ${String(err.stack ?? err).split('\n').slice(0, 3).join(' | ')}`;
        }
        Math.random = realRandom;
        globalThis.Date = RealDate;
        const errs = [];
        if (mine.errors.length) errs.push(`mine: ${mine.errors[0].message}`);
        if (ref.errors?.length) errs.push(`ref: ${JSON.stringify(ref.errors[0]).slice(0, 120)}`);
        if (mine.threads?.error || mine.threadsError) errs.push(`mine, threads: ${(mine.threads?.error ?? mine.threadsError).message}`);
        return { report, compared, tMine, tRef, errs, shared: mine.threads ? mine.threads.stats.regions : null, unknown: mine.unknown.map((u) => u[0]) };
    }
    return { runPair };
}

const o = { frames, every, mode, tol, entry: flag('entry'), refKernel: flag('ref-kernel'), threads: Number(opt('threads', 0)) };
let runWork;        // (project) => what runPair gives
let closeAll = async () => {};

if (flag('browser')) {
    // One server for both sides, so that the page is of one origin and can be cross-origin isolated:
    //   /mine/... the accelerator's src, /ref/... the reference's extension folder, /page.html the empty page
    const TYPES = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm' };
    const server = http.createServer((req, res) => {
        const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
        const head = { 'cache-control': 'no-store', 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp' };
        if (rel === '/page.html') { res.writeHead(200, { ...head, 'content-type': 'text/html' }); res.end('<!doctype html><meta charset="utf-8"><title>diff</title>'); return; }
        const root = rel.startsWith('/mine/') ? srcDir : rel.startsWith('/ref/') ? refDir : null;
        const file = root ? path.join(root, rel.replace(/^\/(mine|ref)\//, '')) : null;
        if (!file || !file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404, head); res.end('not found'); return; }
        res.writeHead(200, { ...head, 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
        fs.createReadStream(file).pipe(res);
    });
    const base = await new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${server.address().port}`)));
    const require = createRequire(path.join(HERE, '../../../entry-vibe-coding/package.json'));
    const { chromium } = require('playwright');
    const browser = await chromium.launch();
    let told = false;
    runWork = async (project) => {
        const page = await browser.newPage();
        const problems = [];
        page.on('pageerror', (e) => problems.push(e.message));
        try {
            await page.goto(base + '/page.html');
            const out = await page.evaluate(async ({ src, project, o }) => {
                const { Vm } = await import('/mine/runtime.js');
                // what _work/tessvm/nrun.mjs does in Node: the work written out as a Tess project, loaded into the engine
                const { toTessProject } = await import('/ref/page/tess-project.js');
                const engine = await import('/ref/vendor/tessvm/runtime/engine.js');
                const makeRef = (work, vmOptions) => {
                    const vm = new engine.Vm({ kernel: null, store: null, ...vmOptions });
                    vm.load(toTessProject(work).project);
                    return vm;
                };
                // eslint-disable-next-line no-new-func
                const { runPair } = new Function('return ' + src)()();
                const pool = o.threads > 1 ? new (await import('/mine/threads.js')).Pool(o.threads - 1) : null;
                const r = await runPair(Vm, makeRef, project, { ...o, pool });
                r.where = `${navigator.userAgent.match(/Chrome\/[\d.]+/)?.[0] ?? navigator.userAgent}${crossOriginIsolated ? '' : ', clock coarse (not isolated)'}`;
                return r;
            }, { src: core.toString(), project, o });
            if (!told && out.where) { told = true; console.log('in', out.where); }
            if (problems.length && !out.error) out.errs = [...(out.errs ?? []), `page: ${problems[0]}`];
            return out;
        } catch (err) {
            return { error: String(err.message ?? err).split('\n').slice(0, 3).join(' | ') };
        } finally {
            await page.close().catch(() => {});
        }
    };
    closeAll = async () => { await browser.close().catch(() => {}); server.close(); };
} else {
    const { Vm } = await import(url.pathToFileURL(path.join(srcDir, 'runtime.js')).href);
    const { load } = await import(url.pathToFileURL(path.join(HERE, '../../tessvm/nrun.mjs')).href);
    const { runPair } = core();
    const makeRef = async (work, vmOptions) => (await load(work, { ext: refDir, vmOptions })).vm;
    runWork = (project) => runPair(Vm, makeRef, project, o);
}

let pass = 0;
let fail = 0;
for (const file of files) {
    const label = path.basename(file);
    let project;
    try { project = await loadProject(file); } catch (err) { console.log(`SKIP ${label}: ${err.message}`); continue; }
    project.id = 'local';
    const r = await runWork(project);
    if (r.error) { console.log(`ERROR ${label}: ${r.error}`); fail++; continue; }
    const errs = r.errs ?? [];
    const unknown = r.unknown.length ? ` unknown ${r.unknown.join(',').slice(0, 120)}` : '';
    const speed = `${r.shared === null || r.shared === undefined ? '' : ` threads used ${r.shared} times`} [${r.tMine.toFixed(0)} ms vs ${r.tRef.toFixed(0)} ms]`;
    if (r.report) { fail++; console.log(`DIFF ${label}: ${r.report}${errs.length ? ' | ' + errs.join(' | ') : ''}${unknown}${speed}`); }
    else { pass++; console.log(`same ${label} (${r.compared} variables and lists)${errs.length ? ' | ' + errs.join(' | ') : ''}${unknown}${speed}`); }
}
console.log(`${pass} same, ${fail} different`);
await closeAll();
process.exit(0);
