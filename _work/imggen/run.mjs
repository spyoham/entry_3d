// Run the work in tessvm (headless Chrome, the extension's runtime through the harness page):
// loading time, one picture (time, the picture against fixed.py's when a golden file is given), errors.
//   node ../tessvm/tsrv.mjs 3111 ../tessvm/opt/ext-0.4.19    (once; 3112: ../tessvm/rel/0.4.19, the stock one)
//   node run.mjs work.ent --say "#207 씨앗 7" [--port 3111] [--golden build/golden0.bin | --tiny build_tiny/golden.json:0] [--shot out.png] [--gpu]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const require = createRequire(new URL('../../entry-vibe-coding/package.json', import.meta.url));
const { chromium } = require('@playwright/test');
const args = process.argv.slice(2);
const file = path.resolve(args[0]);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const PORT = Number(opt('port', 3111));
const say = opt('say', '#1 씨앗 7');
await fetch(`http://localhost:${PORT}/load?file=${encodeURIComponent(file)}`).then(r => r.text()).then(t => { if (t !== 'ok') throw new Error(t); });
const browser = await chromium.launch({ args: args.includes('--gpu') ? ['--enable-gpu', '--use-angle=d3d11'] : ['--use-gl=swiftshader'], headless: !args.includes('--headed') });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 200)); });
const t0 = Date.now();
await page.goto(`http://localhost:${PORT}/harness/index.html`);
await page.waitForFunction(() => window.__ready, null, { timeout: 600000 });
const bootMs = Date.now() - t0;
await page.evaluate(() => {
    const vm = window.__vm;
    const V = (n) => vm.variables.find(v => v.name === n);
    window.__V = V;
    window.__m = { ticks: 0, tickMs: 0, maxTick: 0, at: {}, genTicks: 0, genMs: 0, genMax: 0 };
    const st = V('state'), Kl = V('K'), SBv = V('SB'), DONEv = V('DONE');
    window.__m.ph = {}; window.__m.lastDone = 0;
    window.__total = Number(Kl.values ? Kl.values.length : 0) && 0;
    const t0 = vm.tick.bind(vm);
    vm.tick = (d) => {
        const before = Number(st.value); const a = performance.now(); t0(d); const ms = performance.now() - a; const m = window.__m;
        m.ticks++; m.tickMs += ms; if (ms > m.maxTick) m.maxTick = ms;
        if (before === 2) {
            m.genTicks++; m.genMs += ms; if (ms > m.genMax) m.genMax = ms;
            // script time and work done, by stage
            const ph = Number(Kl.values ? Kl.values[Number(SBv.value) + 2] : Kl.array[Number(SBv.value) + 2].data), done = Number(DONEv.value);
            const r = m.ph[ph] || (m.ph[ph] = { ms: 0, kmac: 0, ticks: 0, wall0: a, wall1: a });
            r.ms += ms; r.kmac += done - m.lastDone; r.ticks++; r.wall1 = performance.now(); m.lastDone = done;
        } else { m.lastDone = 0; }
        if (Number(st.value) !== before) m.at[st.value] = performance.now();
    };
    // where a frame's time goes besides the scripts: the renderer's flush, and the rest (the browser's own drawing, GC)
    const f0 = vm.renderer.flush.bind(vm.renderer);
    window.__m.flushMs = 0; window.__m.flushMax = 0; window.__m.genFlush = 0;
    vm.renderer.flush = () => { const a = performance.now(); f0(); const ms = performance.now() - a; const m = window.__m; m.flushMs += ms; if (ms > m.flushMax) m.flushMax = ms; if (Number(st.value) === 2) m.genFlush += ms; };
    window.__m.start = performance.now();
    window.__handle.start();
});
const wait = async (state, ms) => page.waitForFunction((s) => Number(window.__V('state').value) === s || (window.__vm.errors && window.__vm.errors.length > 0), state, { timeout: ms, polling: 250 });
await wait(1, Number(opt('loadtimeout', 600)) * 1000);
let info = await page.evaluate(() => ({ m: window.__m, errs: window.__vm.errors, heap: performance.memory ? performance.memory.usedJSHeapSize : 0, text: String(window.__V('uiText').value) }));
console.log(`boot ${(bootMs / 1000).toFixed(1)} s, loading ${((info.m.at[1] - info.m.start) / 1000).toFixed(1)} s (${info.m.ticks} ticks, longest ${info.m.maxTick.toFixed(0)} ms), heap ${(info.heap / 1e6).toFixed(0)} MB`);
if (info.errs && info.errs.length) { console.log('errors', JSON.stringify(info.errs).slice(0, 1500)); await browser.close(); process.exit(1); }
if (opt('shot')) await page.screenshot({ path: opt('shot').replace(/\.png$/, '_ask.png') });
// answer the question
await page.waitForFunction(() => window.__vm.question !== null && window.__vm.question !== undefined, null, { timeout: 20000 }).catch(() => console.log('no question shown'));
await page.evaluate((s) => { window.__vm.pendingAnswer = s; }, say);
await page.evaluate((t) => { window.__total = t; }, Number(opt('total', 0)));
if (opt('midshot')) { await page.waitForTimeout(Number(opt('midwait', 4000))); await page.screenshot({ path: opt('midshot') }); console.log('mid text:', JSON.stringify(await page.evaluate(() => String(window.__V('uiText').value)))); }
if (opt('until')) {
    // stop when this many percent are done: the speed by stage, without waiting for the picture
    await page.waitForFunction((pc) => Number(window.__V('DONE').value) >= pc / 100 * window.__total || Number(window.__V('state').value) === 3 || (window.__vm.errors && window.__vm.errors.length > 0), Number(opt('until')), { timeout: Number(opt('timeout', 3600)) * 1000, polling: 500 });
    const r = await page.evaluate(() => ({ m: window.__m, errs: window.__vm.errors, text: String(window.__V('uiText').value), bud: window.__V('BUD').value, names: (() => { const v = window.__V('PN'); return v.values ? Array.from(v.values) : v.array.map(x => x.data); })() }));
    for (const [ph, q] of Object.entries(r.m.ph)) console.log(`  ${String(r.names[ph - 1]).padEnd(22)} ${(q.kmac / 1e6).toFixed(2).padStart(6)} G  script ${(q.ms / 1000).toFixed(1).padStart(5)} s  ${(q.kmac / q.ms).toFixed(0).padStart(4)} M/s  ${q.ticks} ticks, wall ${((q.wall1 - q.wall0) / 1000).toFixed(1)} s`);
    console.log('stopped at', JSON.stringify(r.text), 'budget', r.bud, 'errors', JSON.stringify(r.errs || []).slice(0, 600));
    if (opt('shot')) await page.screenshot({ path: opt('shot') });
    await browser.close();
    process.exit(0);
}
await wait(3, Number(opt('timeout', 3600)) * 1000);
await page.waitForTimeout(600);
info = await page.evaluate(() => {
    const V = window.__V, L = (n) => { const v = V(n); return v.values ? Array.from(v.values) : v.array.map(x => x.data); };
    return { m: window.__m, errs: window.__vm.errors, heap: performance.memory ? performance.memory.usedJSHeapSize : 0, text: String(V('uiText').value),
        IM: L('IM'), bud: V('BUD').value, q: [V('gCA').value, V('gCB').value, V('gMIX').value, V('gSEED').value, V('gDV').value], genSecs: V('genSecs').value };
});
const gen = (info.m.at[3] - (info.m.at[2] ?? info.m.at[3])) / 1000;       // (a small model is done within the tick it starts in)
console.log(`picture: ${gen.toFixed(1)} s wall, script ${(info.m.genMs / 1000).toFixed(1)} s in ${info.m.genTicks} ticks (longest ${info.m.genMax.toFixed(0)} ms), budget at the end ${info.bud} kMAC, heap ${(info.heap / 1e6).toFixed(0)} MB`);
console.log(`renderer flush while drawing: ${(info.m.genFlush / 1000).toFixed(1)} s (longest ${info.m.flushMax.toFixed(0)} ms); neither script nor flush: ${(gen - info.m.genMs / 1000 - info.m.genFlush / 1000).toFixed(1)} s`);
{
    const names = await page.evaluate(() => { const v = window.__V('PN'); return v.values ? Array.from(v.values) : v.array.map(x => x.data); });
    for (const [ph, r] of Object.entries(info.m.ph)) console.log(`  ${String(names[ph - 1]).padEnd(22)} ${(r.kmac / 1e6).toFixed(2).padStart(6)} G  script ${(r.ms / 1000).toFixed(1).padStart(5)} s  ${(r.kmac / r.ms).toFixed(0).padStart(4)} M/s  ${r.ticks} ticks, wall ${((r.wall1 - r.wall0) / 1000).toFixed(1)} s`);
}
console.log('read as: class', info.q[0], '+', info.q[1], 'mix', info.q[2], 'seed', info.q[3], 'diversity', info.q[4], '| text:', JSON.stringify(info.text));
if (errors.length || (info.errs && info.errs.length)) console.log('errors', errors.slice(0, 5), JSON.stringify(info.errs || []).slice(0, 1500));
if (opt('shot')) { await page.screenshot({ path: opt('shot') }); console.log('shot', opt('shot')); }
let want = null, res = Math.round(Math.sqrt(info.IM.length));
if (opt('tiny')) { const [f, k] = opt('tiny').split(/:(?=\d+$)/); const cs = JSON.parse(fs.readFileSync(f, 'utf8'))[Number(k)]; res = Math.round(Math.sqrt(cs.img.length / 3)); want = cs.img; }
if (opt('golden')) { want = fs.readFileSync(opt('golden')); res = Math.round(Math.sqrt(want.length / 3)); }
if (want) {
    let bad = 0, first = -1;
    for (let i = 0; i < res * res; i++) { const w = want[i * 3] * 65536 + want[i * 3 + 1] * 256 + want[i * 3 + 2]; if (Number(info.IM[i]) !== w) { bad++; if (first < 0) first = i; } }
    console.log(bad ? `PICTURE DIFFERS: ${bad} of ${res * res} pixels (first at ${first}: ${info.IM[first]})` : `picture equal to fixed.py's (${res}x${res}), number for number`);
}
if (opt('dump')) fs.writeFileSync(opt('dump'), Buffer.from(info.IM.slice(0, res * res).flatMap(c => [(c >> 16) & 255, (c >> 8) & 255, c & 255])));
await browser.close();
