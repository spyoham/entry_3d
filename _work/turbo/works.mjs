// Real works on the current and the new engine, frame by frame on a clock that only moves with the frames
// (the method of _work/accel/test/real/entry.mjs runVirtual): the same frames run on both, so the values
// they end with can be compared and the time spent in the blocks (Entry.engine.update) compared too.
//   node works.mjs [--frames 150] [--configs release,dev-turbo] [--out name] work.ent ...
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { openEditor, loadEnt, HERE } from './lib.mjs';
import { CONFIGS } from './configs.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const frames = Number(opt('frames', 150));
const configs = opt('configs', 'release,dev-turbo').split(',');
const outName = opt('out', 'works');
const limit = Number(opt('timeout', 600)) * 1000;
const files = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && ['--frames', '--configs', '--out', '--timeout'].includes(args[i - 1])));

async function pagePrepare({ seed, flags }) {
    const E = window.Entry;
    window.__realNow = performance.now.bind(performance);
    for (const [k, v] of Object.entries(flags)) E[k] = v;
    window.__turboMiss = [];
    E.turboDebug = (e) => { window.__turboMiss.push(String(e && e.message || e)); };
    // the random block draws from a seeded stream, so that a work that rolls dice can be compared
    let state = seed >>> 0;
    const next = () => { state = (state + 0x6d2b79f5) >>> 0; let t = state; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const original = E.block.calc_rand.func;
    E.block.calc_rand.func = function (sprite, script) { const saved = Math.random; Math.random = next; try { return original.call(this, sprite, script); } finally { Math.random = saved; } };
    // the engine's own timer calls update(); let it through only when a frame is asked for
    const real = E.engine.update;
    window.__gate = { open: false, real };
    E.engine.update = function () { if (window.__gate.open) return real.call(E.engine); };
    clearInterval(E.engine.ticker);
    window.__errors = [];
    const alert = E.toast.alert;
    E.toast.alert = (title, message) => { window.__errors.push(`${title}: ${message}`); };
    E.toast.warning = E.toast.warning && ((t, m) => { window.__errors.push(`warn ${t}: ${m}`); });
    void alert;
    // which scripts the new engine can compile: ask the compiler for every script that starts with an event block
    const cover = { scripts: 0, compiled: 0, reasons: {}, ms: 0, chars: 0 };
    if (E.TurboCompiler && E.TurboCompiler._generate) {
        const tryOne = (block) => { cover.scripts++; const t0 = performance.now(); try { const g = E.TurboCompiler._generate(block); cover.compiled++; cover.chars += g && g.source ? g.source.length : 0; cover.ms += performance.now() - t0; } catch (e) { const r = String(e && e.message || e).replace(/func_\w+|stringParam_\w+|booleanParam_\w+/g, (m) => m.split('_')[0] + '_…'); cover.reasons[r] = (cover.reasons[r] || 0) + 1; } };
        for (const o of E.container.getAllObjects()) for (const th of o.script.getThreads()) {
            const b = th.getFirstBlock(); if (!b) continue;
            const sk = E.skeleton[(b.getSchema() || {}).skeleton];
            if (sk === E.skeleton.basic_event) tryOne(b);
        }
        const fs_ = E.variableContainer.functions_ || {};
        for (const id of Object.keys(fs_)) { const th = fs_[id].content && fs_[id].content.getThreads()[0]; const b = th && th.getFirstBlock(); if (b) tryOne(b); }
    }
    let blocks = 0;
    for (const o of E.container.getAllObjects()) blocks += o.script.getBlockList(false).length;
    return { cover, objects: E.container.getAllObjects().length, blocks, functions: Object.keys(E.variableContainer.functions_ || {}).length };
}
function pageTick() {
    const E = window.Entry;
    if (!E.engine.isState('run')) return -1;
    if (E.engine.projectTimer && E.engine.projectTimer.isInit) E.engine.updateProjectTimer();
    window.__gate.open = true;
    const t0 = window.__realNow();
    try { E.engine.update(); } finally { window.__gate.open = false; }
    return window.__realNow() - t0;
}
function pageCollect() {
    const E = window.Entry;
    const enc = (v) => (typeof v === 'number' ? 'n' + String(v) + (Object.is(v, -0) ? '-0' : '') : typeof v === 'string' ? 's' + v : 'o' + String(v));
    const objectName = (id) => { const o = id && E.container.getObject(id); return o ? o.name + '.' : ''; };
    const out = { vars: {}, lists: {}, objects: [], errors: window.__errors, state: E.engine.state, miss: window.__turboMiss, stats: E.TurboCompiler ? { ...E.TurboCompiler._stats } : null };
    for (const v of E.variableContainer.variables_) out.vars[objectName(v.object_) + v.getName()] = enc(v.getValue());
    for (const l of E.variableContainer.lists_) out.lists[objectName(l.object_) + l.getName()] = l.getArray().map((x) => enc(x.data));
    for (const o of E.container.getAllObjects()) {
        const e = o.entity;
        out.objects.push([o.name, e.getX(), e.getY(), e.getRotation(), e.getDirection(), e.getScaleX(), e.getScaleY(), e.getVisible(), o.clonedEntities.length, e.getText ? String(e.getText()) : ''].join('|'));
    }
    return out;
}
const within = (promise, ms, what) => { let timer; return Promise.race([promise, new Promise((_, no) => { timer = setTimeout(() => no(new Error(what + ': no answer in ' + ms / 1000 + ' s')), ms); })]).finally(() => clearTimeout(timer)); };

async function runOne(file, config) {
    const { engine, flags } = CONFIGS[config];
    const { browser, page, errors } = await openEditor({ engine });
    try {
        return await within((async () => {
            await loadEnt(page, file);
            const info = await page.evaluate(pagePrepare, { seed: 3, flags });
            await page.clock.install({ time: new Date('2026-12-20T03:00:00Z') });
            await page.clock.pauseAt(new Date('2026-12-20T03:01:00Z'));
            const pumped = async (promise) => { let settled = false, failure = null; promise.then(() => { settled = true; }, (err) => { settled = true; failure = err; }); while (!settled) await page.clock.runFor(5); if (failure) throw failure; return promise; };
            await pumped(page.evaluate(() => window.Entry.engine.toggleRun()));
            const dts = [];
            for (let i = 0; i < frames; i++) {
                await page.clock.runFor(1000 / 60);
                const dt = await page.evaluate(pageTick);
                if (dt < 0) break;
                dts.push(dt);
            }
            const state = await page.evaluate(pageCollect);
            return { info, dts, state, pageErrors: errors.slice(0, 5) };
        })(), limit, path.basename(file) + ' on ' + config);
    } finally { await browser.close().catch(() => {}); }
}
const digest = (state) => crypto.createHash('sha1').update(JSON.stringify([state.vars, state.lists, state.objects])).digest('hex').slice(0, 12);
const diffOf = (a, b) => {
    const out = [];
    for (const k of Object.keys(a.vars)) if (a.vars[k] !== b.vars[k]) out.push(`var ${k}: ${String(a.vars[k]).slice(0, 40)} / ${String(b.vars[k]).slice(0, 40)}`);
    for (const k of Object.keys(a.lists)) { const x = a.lists[k], y = b.lists[k] || []; if (x.length !== y.length) out.push(`list ${k}: length ${x.length} / ${y.length}`); else { let n = 0, f = -1; for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) { n++; if (f < 0) f = i; } if (n) out.push(`list ${k}: ${n} of ${x.length} differ, first [${f + 1}] ${x[f]} / ${y[f]}`); } }
    a.objects.forEach((o, i) => { if (o !== b.objects[i]) out.push(`object ${o} / ${b.objects[i]}`); });
    return out;
};
const sum = (a) => a.reduce((s, v) => s + v, 0);
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : 0; };

fs.mkdirSync(path.join(HERE, 'out'), { recursive: true });
const outFile = path.join(HERE, 'out', outName + '.json');
const all = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, 'utf8')) : {};
for (const file of files) {
    const name = path.basename(file).replace(/\.ent$/, '');
    const row = { frames, when: new Date().toISOString(), configs: {} };
    const states = {};
    for (const c of configs) {
        try {
            const r = await runOne(file, c);
            states[c] = r.state;
            row.info = row.info || { objects: r.info.objects, blocks: r.info.blocks, functions: r.info.functions };
            if (r.info.cover.scripts && CONFIGS[c].engine === 'develop') row.cover = r.info.cover;
            row.configs[c] = { ticks: r.dts.length, totalMs: +sum(r.dts).toFixed(2), medianMs: +pct(r.dts, 0.5).toFixed(3), p90Ms: +pct(r.dts, 0.9).toFixed(3), maxMs: +Math.max(0, ...r.dts).toFixed(2), over16: r.dts.filter(d => d > 16.7).length,
                digest: digest(r.state), state: r.state.state, errors: r.state.errors.slice(0, 3), pageErrors: r.pageErrors, stats: r.state.stats, miss: [...new Set(r.state.miss)].slice(0, 6), dts: r.dts.map(d => +d.toFixed(2)) };
        } catch (err) { row.configs[c] = { error: String(err).split('\n')[0].slice(0, 200) }; }
    }
    const [a, b] = configs;
    if (states[a] && states[b]) { const d = diffOf(states[a], states[b]); row.same = d.length === 0; row.diffs = d.slice(0, 8); row.values = Object.keys(states[a].vars).length + Object.values(states[a].lists).reduce((s, l) => s + l.length, 0) + states[a].objects.length; }
    all[name] = row;
    fs.writeFileSync(outFile, JSON.stringify(all, null, 1));
    const f = (c) => row.configs[c].error ? 'ERROR ' + row.configs[c].error : `${row.configs[c].totalMs} ms (median ${row.configs[c].medianMs}, max ${row.configs[c].maxMs}, ticks ${row.configs[c].ticks}${row.configs[c].errors.length ? ', toast: ' + row.configs[c].errors[0].slice(0, 60) : ''})`;
    console.log(`${name}: blocks ${row.info ? row.info.blocks : '?'}${row.cover ? `, scripts compiled ${row.cover.compiled}/${row.cover.scripts}` : ''} | ${row.same === undefined ? '' : row.same ? `same (${row.values} values)` : 'DIFF'}`);
    for (const c of configs) console.log(`   ${c.padEnd(12)} ${f(c)}`);
    if (row.cover && Object.keys(row.cover.reasons).length) console.log('   not compiled:', JSON.stringify(row.cover.reasons));
    if (row.diffs && row.diffs.length) for (const d of row.diffs.slice(0, 4)) console.log('   ' + d.slice(0, 200));
}
