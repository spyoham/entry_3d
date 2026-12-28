// 번개 실행기 (0.25.0, 0.38.0) against the accelerator: the same works, the same Chromium, the same input.
//   node bungae/compare.mjs --part step [--frames 120] work.ent ...     scripts only, frame by frame on a made-up clock
//   node bungae/compare.mjs --part live [--seconds 6] [--keys w] work.ent ...   as a viewer has it: real clock, drawing, threads, graphics card
//   [--sides bungae,js,entry] [--rounds 1] [--shots dir] [--out file.jsonl] [--bungae folder]
//   [--linger 20]   so many seconds pass between the opening of the page and the click on start (at once, when it is not given)
//   [--wide 900]    for a work that draws with the processor until its shaders are ready: after the keys, wait for pictures at least so wide
// In `live` the clock starts when the work is opened: Bungae makes its shaders before the click since 0.38, the accelerator after it.
// Bungae's files are served as they are but for hooks that count and time its ticks and let its variables be read
// (hook() below: every replacement must hit exactly once). In `live` its own content.js picks the engine and starts
// the work, over a stand-in for the site's Entry object. The page is cross-origin isolated, as the accelerator's
// site page is (threads, a fine clock); both sides get the same page headers.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { loadProjectWithPictures } from '../test/harness.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const VALUED = ['part', 'frames', 'seconds', 'keys', 'sides', 'rounds', 'shots', 'out', 'bungae', 'warm', 'list', 'limit', 'show', 'hooked', 'linger', 'wide'];
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const files = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--') && VALUED.includes(args[i - 1].slice(2))));
if (opt('list', null)) files.push(...fs.readFileSync(opt('list'), 'utf8').split(/\r?\n/).filter(Boolean)); // (a list of works, one a line)
const BUNGAE = path.resolve(opt('bungae', path.join(here, '../../../bungae-extension-0.25.0')));
const ACCEL = path.resolve(here, '..');
const part = opt('part', 'live');
const sides = opt('sides', 'bungae,js,entry').split(',');
const rounds = Number(opt('rounds', 1));
const seconds = Number(opt('seconds', 6));
const warm = Number(opt('warm', 3));
const linger = Number(opt('linger', 0));
const wide = Number(opt('wide', 0));
const limit = Number(opt('limit', 45)); // seconds for one side of one work
const frames = Number(opt('frames', 120));
const shots = opt('shots', null);
const out = opt('out', null);
if (shots) fs.mkdirSync(shots, { recursive: true });

function hook(name, text) {
    const swap = (from, to) => {
        const n = text.split(from).length - 1;
        if (n !== 1) throw new Error(`${name}: "${from.slice(0, 60)}" is there ${n} times`);
        text = text.replace(from, () => to);
    };
    if (name === 'bungae.js') {
        swap('tick();for(const k of release)', '__h.tick(tick);for(const k of release)');
        swap('if(up){mouse.down=false;up=false}draw()}', 'if(up){mouse.down=false;up=false}__h.draw(draw)}');
        swap('return{stop:stopAll,', "return{engine:'general',skipped,stat:STAT,threads:()=>threads.length,ents:()=>ents.length,read:()=>V,scene:()=>scene,stop:stopAll,");
    } else if (name === 'accel.js') {
        swap('if (!paused) api.tick(); draw();', 'if (!paused) __h.tick(api.tick); __h.draw(draw);');
        swap('return {start,tick,key,KEYS,M,', 'return {dump:()=>({${P.variables.map(v => JSON.stringify(v.id) + ":" + names[v.id]).join()}}),start,tick,key,KEYS,M,');
        swap('return { stop() { cancelAnimationFrame(raf)', "return { engine: 'accel', read: () => api.dump(), stop() { cancelAnimationFrame(raf)");
    } else if (name === 'gpu.js') {
        swap('    const a = performance.now();\n    for (let i = 0; i < threads.length; i++) {', '    __h.ticks++;\n    const a = performance.now();\n    for (let i = 0; i < threads.length; i++) {');
        swap('return { stop() { dead = true;', "return { engine: 'gpu', get inner() { return api; }, read: () => ({ ...Object.fromEntries(Object.entries(api.game.get).map(([k, f]) => [k, f()])), ...api.game.lists }), stop() { dead = true;");
    } else if (name === 'content.js') {
        if (text.includes('ctl = run_(P, IMG, SND, false);')) { // (0.38: what is seen before the start is no engine at work, and the shaders are made meanwhile)
            swap('ctl = run_(P, IMG, SND, false);', 'ctl = window.__ctl = run_(P, IMG, SND, false);');
            swap("finally { converting = false; loading.style.display = 'none'; }", "finally { converting = false; loading.style.display = 'none'; window.__converted = true; }");
        } else swap('ctl = run_(P, IMG, SND, preview);', 'ctl = window.__ctl = run_(P, IMG, SND, preview); window.__converted = true;');
    }
    return text;
}
if (opt('hooked', null)) { // --hooked <folder>: only write the hooked extension there (for bungae/site.mjs) and end
    const to = path.resolve(opt('hooked'));
    fs.mkdirSync(to, { recursive: true });
    fs.copyFileSync(path.join(BUNGAE, 'manifest.json'), path.join(to, 'manifest.json'));
    const H = 'window.__h=window.__h||{ticks:0,tickMs:0,drawMs:0,tick(f){const a=performance.now();f();this.tickMs+=performance.now()-a;this.ticks++},draw(f){const a=performance.now();f();this.drawMs+=performance.now()-a}};\n';
    for (const n of ['bungae.js', 'accel.js', 'gpu.js', 'content.js']) fs.writeFileSync(path.join(to, n), (n === 'bungae.js' ? H : '') + hook(n, fs.readFileSync(path.join(BUNGAE, n), 'utf8').replace(/\r\n/g, '\n')));
    process.exit(0);
}
const TYPES = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.json': 'application/json' };
const HEAD = { 'cache-control': 'no-store', 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'credentialless' };
const PAGE = `<!doctype html><meta charset="utf-8"><title>compare</title><style>body{margin:0;background:#fff}</style>
<div id="entryCanvas" style="position:absolute;left:0;top:0;width:960px;height:540px"></div>
<script>window.__h={ticks:0,tickMs:0,drawMs:0,max:0,
tick(f){const a=performance.now();f();const d=performance.now()-a;this.ticks++;this.tickMs+=d;if(d>this.max)this.max=d},
draw(f){const a=performance.now();f();this.drawMs+=performance.now()-a}};</script>`;
const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (rel === '/bungae.html') { res.writeHead(200, { ...HEAD, 'content-type': 'text/html' }); res.end(PAGE); return; }
    if (rel.startsWith('/bungae/')) {
        const name = path.basename(rel);
        res.writeHead(200, { ...HEAD, 'content-type': 'text/javascript' });
        res.end(hook(name, fs.readFileSync(path.join(BUNGAE, name), 'utf8').replace(/\r\n/g, '\n')));
        return;
    }
    const file = path.join(ACCEL, rel);
    if (!file.startsWith(ACCEL) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404, HEAD); res.end(); return; }
    res.writeHead(200, { ...HEAD, 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
});
const base = await new Promise((r) => server.listen(0, '127.0.0.1', () => r(`http://127.0.0.1:${server.address().port}`)));
const { chromium } = createRequire(path.join(here, '../../../entry-vibe-coding/package.json'))('playwright');
const launch = () => chromium.launch({ headless: true, channel: 'chromium', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });

/** In the page: what a state looks like for the comparison (names -> values, long lists cut to a digest). */
const PAGE_TOOLS = () => {
    window.__seeded = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
    window.__special = (name) => /^\$/.test(name);
    /** From now on: every time the browser gives no frame for 0.3 s or longer: [seconds since, how long]. (The script of the page may go on meanwhile: a driver at work stops the picture of the whole browser.) */
    window.__watch = () => { const from = performance.now(); let last = from; window.__stops = []; const f = () => { const now = performance.now(); if (now - last > 300) window.__stops.push([+((last - from) / 1000).toFixed(1), +((now - last) / 1000).toFixed(1)]); last = now; requestAnimationFrame(f); }; requestAnimationFrame(f); };
    /** Four times a second: [seconds since __watch, pictures so far, their width]. look() gives the last two, or null while nothing runs. */
    window.__log = (look) => { const from = performance.now(); window.__seen = []; setInterval(() => { let x = null; try { x = look(); } catch { /* not yet */ } if (x) window.__seen.push([+((performance.now() - from) / 1000).toFixed(2), ...x]); }, 250); };
};
/** When the pictures have their last size and come at 30 a second or more, and go on so: seconds, or null. */
function runsFrom(seen, least = 0) {
    if (seen.length < 8) return null;
    const last = seen.at(-1)[2]; let from = null;
    for (let i = 4; i < seen.length; i++) { const [t, n, w] = seen[i], [t0, n0] = seen[i - 4]; if ((least ? w >= least : w === last) && (n - n0) / (t - t0) >= 30) from ??= t0; else from = null; }
    return from;
}

async function bungaePage(browser, project) {
    const page = await browser.newPage({ viewport: { width: 1000, height: 720 } });
    page.problems = [];
    page.on('pageerror', (e) => page.problems.push('page: ' + e.message.slice(0, 200)));
    page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /번개/.test(m.text()))) { const t = m.text().slice(0, 200); if (!/404|Failed to load resource/.test(t)) page.problems.push(t); } });
    await page.goto(base + '/bungae.html');
    await page.evaluate(PAGE_TOOLS);
    await page.evaluate((P) => {
        window.__P = P;
        window.Entry = { exportProject: () => P, engine: { isState: () => false, toggleStop() {} }, container: { objects_: [1] }, options: {} };
    }, project);
    for (const f of ['bungae.js', 'accel.js', 'gpu.js']) await page.addScriptTag({ url: `/bungae/${f}` });
    return page;
}
const byName = (project) => project.variables.filter((v) => !v.object && ['variable', 'slide', 'list'].includes(v.variableType ?? 'variable')).map((v) => [v.id, v.name, v.variableType === 'list']);
const metrics = async (cdp) => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));

// ---------------------------------------------------------------- live
async function live(browser, file, side) {
    const project = await loadProjectWithPictures(file);
    project.id = 'local';
    const keys = String(opt('keys', '')).split(',').filter(Boolean);
    const r = { part, file: path.basename(file), side };
    let page; let read;
    const t0 = Date.now();
    if (side === 'bungae') {
        page = await bungaePage(browser, project);
        await page.evaluate((ids) => { // (the clock starts with its page script, which sets to work by itself)
            const [n, w] = ['$SCREEN_FRAME', '$SCREEN_W'].map((x) => ids.find((i) => i[1] === x)?.[0]);
            window.__watch(); window.__log(() => { const V = window.__ctl.read(); return [V[n], V[w]]; }); window.__opened = performance.now();
        }, byName(project));
        await page.addScriptTag({ url: '/bungae/content.js' });
        await page.waitForFunction(() => window.__converted, null, { timeout: 90000 });
        r.converted = await page.evaluate(() => performance.now() - window.__opened);
        await page.waitForTimeout(linger * 1000);
        const t = await page.evaluate(() => new Promise((res) => {
            const a = performance.now(); window.__clicked = a - window.__opened;
            let done = window.__bungaeStarted;
            Object.defineProperty(window, '__bungaeStarted', { configurable: true, get: () => () => { done?.(); res(performance.now() - a); }, set: (f) => { done = f; } });
            [...document.querySelectorAll('button')].find((b) => b.textContent === '시작하기').click();
        }));
        r.ready = t;
        read = () => page.evaluate(([ids, show]) => {
            const c = window.__ctl; const V = c.read(); const h = window.__h;
            const val = (n) => { const x = ids.find((i) => i[1] === n); return x ? V[x[0]] : undefined; };
            return { shown: show.map((n) => `${n}=${val(n)}`).join(' '), engine: c.engine, ticks: h.ticks, tickMs: h.tickMs, drawMs: h.drawMs, pictures: Number(val('$SCREEN_FRAME') ?? NaN), w: val('$SCREEN_W'), h: val('$SCREEN_H'),
                skipped: [...(c.skipped ?? [])], errors: c.inner?.stats.error ? [String(c.inner.stats.error).slice(0, 200)] : [], threads: c.threads?.(), gpu: c.inner ? !!c.inner.gpu : undefined };
        }, [byName(project), String(opt('show', '')).split(',').filter(Boolean)]);
    } else {
        page = await browser.newPage({ viewport: { width: 1000, height: 720 } });
        page.problems = [];
        page.on('pageerror', (e) => page.problems.push('page: ' + e.message.slice(0, 200)));
        await page.goto(`${base}/player.html?mode=${side.startsWith('js') ? 'js' : 'entry'}${side === 'js1' ? '&threads=0' : ''}`);
        await page.waitForFunction(() => window.openProject);
        const t = Date.now();
        await page.evaluate(PAGE_TOOLS);
        await page.evaluate(() => {
            window.__watch(); window.__opened = performance.now();
            window.__log(() => { const vm = window.player.vm, at = (n) => vm.globalGet[vm.model.globals.findIndex((v) => v.name === n)](); return [at('$SCREEN_FRAME'), at('$SCREEN_W')]; });
        });
        await page.setInputFiles('#file', file).catch(async () => { /* over 50 MB */ await page.evaluate((p) => window.openProject(p), project); });
        await page.waitForFunction(() => window.player?.vm && !document.querySelector('.ea-cover button').hidden, null, { timeout: 180000 });
        r.ready = Date.now() - t;
        r.compile = await page.evaluate(() => window.player.compileMs);
        await page.waitForTimeout(linger * 1000);
        await page.evaluate(() => { window.__clicked = performance.now() - window.__opened; });
        await page.click('.ea-cover button');
        read = () => page.evaluate((show) => {
            const p = window.player; const vm = p.vm;
            const val = (n) => { const i = vm.model.globals.findIndex((v) => v.name === n); return i < 0 ? undefined : vm.globalGet[i](); };
            return { shown: show.map((n) => `${n}=${val(n)}`).join(' '), ticks: vm.frame, pictures: Number(val('$SCREEN_FRAME') ?? NaN), w: val('$SCREEN_W'), h: val('$SCREEN_H'), errors: vm.errors.map((e) => e.message.slice(0, 200)), unknown: vm.unknown.map(([x]) => x),
                pool: vm.threads?.active ?? 1, left: val('$GPU_LEFT'), info: document.querySelector('.ea-info')?.textContent, ms: p.stat.ms };
        }, String(opt('show', '')).split(',').filter(Boolean));
    }
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Performance.enable');
    const box = await page.locator(side === 'bungae' ? '#cv, #entryCanvas' : '.ea-player canvas').first().boundingBox();
    await page.waitForTimeout(700);
    // a work that draws $SCREEN is measured from when it has run as it should for 3 s: maps are loaded and shaders made until then
    const steady = async (since, least = 0) => {
        const end = t0 + 1000 * (limit - warm - seconds - 4);
        while (Date.now() < end) { const seen = (await page.evaluate(() => window.__seen)).filter(([t]) => t >= since), from = runsFrom(seen, least); if (from !== null && seen.at(-1)[0] - from > 3) return from; await page.waitForTimeout(500); }
        return null;
    };
    if (project.variables.some((v) => v.name === '$SCREEN_FRAME')) {
        if (wide && keys.length) await page.waitForFunction(() => window.__seen.some(([, n]) => n > 20), null, { timeout: 60000 }); // (the keys as soon as it draws at all)
        else r.runs = await steady(0, wide);
    }
    if (keys.length) { await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await page.waitForTimeout(400); }
    for (const k of keys) { if (k.startsWith('+')) await page.keyboard.down(k.slice(1)); else { await page.keyboard.down(k); await page.waitForTimeout(80); await page.keyboard.up(k); await page.waitForTimeout(400); } }
    if (keys.length && (wide || r.runs !== undefined)) r.again = await steady(await page.evaluate(() => (performance.now() - window.__opened) / 1000), wide); // (what the keys have led to, a race or another way to draw, is made ready first)
    r.untilWarm = Date.now() - t0;
    await page.waitForTimeout(warm * 1000);
    const [m0, a] = [await metrics(cdp), await read()];
    const s0 = Date.now();
    await page.waitForTimeout(seconds * 1000);
    const [m1, b] = [await metrics(cdp), await read()];
    const took = (m1.Timestamp - m0.Timestamp);
    const ticks = b.ticks - a.ticks;
    r.before = a.shown; Object.assign(r, { took, ticks, tps: ticks / took, busy: (m1.TaskDuration - m0.TaskDuration) / took, msPerTick: (m1.TaskDuration - m0.TaskDuration) * 1000 / ticks,
        scriptPerTick: (m1.ScriptDuration - m0.ScriptDuration) * 1000 / ticks, heapMB: m1.JSHeapUsedSize / 1e6, state: b, problems: [...new Set(page.problems)].slice(0, 5) });
    const seen = await page.evaluate(() => ({ stops: window.__stops, seen: window.__seen, clicked: window.__clicked }));
    r.stops = seen.stops; r.clicked = seen.clicked / 1000; r.seen = seen.seen.filter((_, i) => i % 4 === 0);
    console.log(`  ${side}: start pressed ${r.clicked.toFixed(1)} s after the work was opened${r.runs ? `, runs as it should from ${r.runs.toFixed(1)} s` : ''}${r.again ? `, after the keys from ${r.again.toFixed(1)} s` : ''}; the picture stood still at (s, for how long) ${r.stops.map((x) => x.join(' s: ')).join(', ') || 'no time'}`);
    if (Number.isFinite(b.pictures)) r.pps = (b.pictures - a.pictures) / took;
    if (side === 'bungae') { r.tickMs = (b.tickMs - a.tickMs) / ticks; r.drawMs = (b.drawMs - a.drawMs) / ticks; }
    void s0;
    if (shots) await page.screenshot({ path: path.join(shots, `${path.basename(file).replace(/\.\w+$/, '')}.${side}.png`), clip: box }).catch(() => {});
    return { r, page };
}

// ---------------------------------------------------------------- step
/** Ticks both by hand: the time of each tick, and every variable at the end. */
async function step(browser, file, side) {
    const project = await loadProjectWithPictures(file);
    project.id = 'local';
    const r = { part, file: path.basename(file), side };
    let page; let got;
    if (side === 'bungae') {
        page = await bungaePage(browser, project);
        // the choice of engine is content.js's own: run it over the stand-in, but with the page's frames and clock in our hands
        await page.evaluate(() => {
            const real = performance.now.bind(performance); window.__real = real;
            const RealDate = Date; const v = window.__v = { at: 1e9, began: null, queue: [] };
            // its repeats look at the clock inside a tick (they give up after 12 or 100 ms), so real time has to pass there; but the
            // first 4 ms of a tick do not count, so that a work that reads the timer sees whole frames, as on the other side
            const now = () => { const d = v.began === null ? 0 : real() - v.began; return v.at + (d > 4 ? d : 0); };
            const origin = v.at;
            window.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(now()); } static now() { return now(); } };
            v.now = () => now() - origin;
            window.requestAnimationFrame = (f) => { v.queue.push(f); return v.queue.length; };
            v.flush = () => { const q = v.queue; v.queue = []; if (window.__h.ticks) v.at += 1000 / 60; v.began = real(); for (const f of q) f(v.at - origin); v.began = null; };
            window.__h = { ticks: 0, times: [], drawMs: 0,
                tick(f) { performance.now = v.now; const a = real(); f(); this.times.push(real() - a); performance.now = real; this.ticks++; },
                draw(f) { const a = real(); f(); this.drawMs += real() - a; } };
            window.__seed = window.__seeded(7); Math.random = window.__seed;
        });
        await page.addScriptTag({ url: '/bungae/content.js' });
        await page.waitForFunction(() => window.__converted, null, { timeout: 90000 });
        r.engine = await page.evaluate(() => { [...document.querySelectorAll('button')].find((b) => b.textContent === '시작하기').click(); return new Promise((res) => setTimeout(() => res(window.__ctl.engine), 400)); });
        if (r.engine === 'gpu') return { r: { ...r, note: 'a work for its graphics card engine: only live' }, page };
        got = await page.evaluate(async ({ frames, ids }) => {
            const h = window.__h; const v = window.__v;
            const until = window.__real() + 120000;
            while (h.ticks < frames && window.__real() < until) { v.flush(); await new Promise((res) => setTimeout(res, h.ticks ? 0 : 20)); }
            const c = window.__ctl; const V = c.read();
            const state = {}; const seen = {};
            for (const [id, name, isList] of ids) { const k = (isList ? 'list ' : 'var ') + name; const n = seen[k] = (seen[k] ?? 0) + 1; state[n > 1 ? `${k} #${n}` : k] = isList ? Array.from(V[id] ?? []) : V[id]; }
            window.__state = state;
            return { times: h.times, drawMs: h.drawMs / h.ticks, skipped: [...(c.skipped ?? [])], stat: c.stat, threads: c.threads?.() };
        }, { frames, ids: byName(project) });
    } else {
        page = await browser.newPage();
        page.problems = [];
        page.on('pageerror', (e) => page.problems.push('page: ' + e.message.slice(0, 200)));
        await page.goto(base + '/test/real/mine.html');
        await page.waitForFunction(() => window.accelReady === true);
        await page.evaluate(PAGE_TOOLS);
        got = await page.evaluate(async ({ project, frames, mode }) => {
            const vm = new window.AccelVm(project, { mode, clock: 'frame', tessvm: 'auto', random: window.__seeded(7) });
            vm.start();
            const times = [];
            for (let i = 0; i < frames; i++) { const a = performance.now(); vm.tick(); times.push(performance.now() - a); if (i % 10 === 9) await new Promise((res) => setTimeout(res, 0)); }
            const state = {}; const seen = {};
            const put = (k, x) => { const n = seen[k] = (seen[k] ?? 0) + 1; state[n > 1 ? `${k} #${n}` : k] = x; };
            vm.model.globals.forEach((v, i) => put('var ' + v.name, vm.globalGet[i]()));
            vm.model.lists.forEach((v, i) => put('list ' + v.name, Array.from(vm.listItems ? vm.listItems(i) : vm.lists[i])));
            window.__state = state;
            return { times, errors: vm.errors.map((e) => e.message.slice(0, 160)), unknown: vm.unknown.map((u) => u[0]) };
        }, { project, frames, mode: side });
    }
    const state = JSON.parse(await page.evaluate(() => JSON.stringify(window.__state, (k, x) => (typeof x === 'number' && !Number.isFinite(x) ? String(x) : x))));
    const { times, ...rest } = got;
    const s = [...times].sort((a, b) => a - b);
    const sum = times.reduce((a, b) => a + b, 0);
    Object.assign(r, rest, { times: times.map((x) => +x.toFixed(2)), frames: times.length, total: sum, first: times[0], median: s[s.length >> 1], tail: times.slice(times.length >> 1).reduce((a, b) => a + b, 0) / (times.length - (times.length >> 1)), problems: [...new Set(page.problems)].slice(0, 4) });
    return { r, page, state };
}
function agree(a, b) {
    const same = (x, y) => { if (x === y || String(x) === String(y)) return true; const p = Number(x), q = Number(y); return x !== '' && y !== '' && Number.isFinite(p) && Number.isFinite(q) && Math.abs(p - q) <= 1e-6 * Math.max(1, Math.abs(p), Math.abs(q)); };
    let n = 0; const bad = [];
    for (const [k, x] of Object.entries(a)) {
        if (!(k in b) || /^\w+ \$/.test(k)) continue;
        n++; const y = b[k];
        if (Array.isArray(x)) { if (x.length !== y.length) bad.push(`${k}: ${x.length} items vs ${y.length}`); else { const i = x.findIndex((v, j) => !same(v, y[j])); if (i >= 0) bad.push(`${k}[${i + 1}]: ${String(x[i]).slice(0, 24)} vs ${String(y[i]).slice(0, 24)}`); } } else if (!same(x, y)) bad.push(`${k}: ${String(x).slice(0, 24)} vs ${String(y).slice(0, 24)}`);
    }
    return { compared: n, differ: bad.length, what: bad.slice(0, 5) };
}

const f2 = (x) => (x === undefined || x === null || !Number.isFinite(x) ? '-' : x < 10 ? x.toFixed(2) : x.toFixed(1));
for (let round = 0; round < rounds; round++) {
    for (const file of files) {
        console.log(`== ${path.basename(file)}`);
        const states = {};
        for (const side of sides) {
            const browser = await launch(); // (each its own: nothing warmed up or left over from the other)
            let r;
            try {
                const got = await Promise.race([(part === 'step' ? step : live)(browser, file, side), new Promise((_, no) => setTimeout(() => no(new Error(`no answer in ${limit} s`)), limit * 1000))]);
                r = got.r; if (got.state) states[side] = got.state;
            } catch (err) { r = { part, file: path.basename(file), side, error: String(err.message).split('\n')[0].slice(0, 300) }; }
            await Promise.race([browser.close().catch(() => {}), new Promise((res) => setTimeout(res, 8000))]);
            if (part === 'step' && states[side] && states.entry && side !== 'entry') r.agree = agree(states[side], states.entry);
            r.round = round; r.at = new Date().toISOString();
            if (r.error) console.log(`  ${side.padEnd(7)} ERROR ${r.error}`);
            else if (r.note) console.log(`  ${side.padEnd(7)} ${r.note}`);
            else if (part === 'step') console.log(`  ${side.padEnd(7)} ${r.engine ?? ''} ${r.frames} ticks, ${f2(r.total)} ms in all, first ${f2(r.first)}, median ${f2(r.median)}, second half ${f2(r.tail)} ms/tick${r.drawMs ? `, draw ${f2(r.drawMs)}` : ''}` +
                `${r.agree ? ` | against entry mode: ${r.agree.differ} of ${r.agree.compared} differ ${r.agree.what.join('; ')}` : ''}${r.skipped?.length ? ` | skipped ${r.skipped.join(',')}` : ''}${r.unknown?.length ? ` | unknown ${r.unknown}` : ''}${r.errors?.length ? ` | errors ${r.errors[0]}` : ''}${r.problems.length ? ` | ${r.problems.join(' / ')}` : ''}`);
            else console.log(`  ${side.padEnd(7)} ${r.state.engine ?? ''} ${f2(r.tps)} ticks/s, main thread ${(r.busy * 100).toFixed(0)}% = ${f2(r.msPerTick)} ms/tick (script ${f2(r.scriptPerTick)}${r.tickMs !== undefined ? `, tick ${f2(r.tickMs)} draw ${f2(r.drawMs)}` : ''}), ready ${f2(r.ready)} ms` +
                `${r.pps !== undefined ? ` | ${f2(r.pps)} pictures/s ${r.state.w}x${r.state.h}` : ''}${r.state.shown ? ` ${r.before} -> ${r.state.shown}` : ""}${r.state.pool > 1 ? ` threads ${r.state.pool}` : ''}${r.state.info ? ` "${r.state.info}"` : ''}${r.state.skipped?.length ? ` | skipped ${r.state.skipped.join(',')}` : ''}${r.state.unknown?.length ? ` | unknown ${r.state.unknown}` : ''}${r.state.errors.length ? ` | errors ${r.state.errors[0]}` : ''}${r.problems.length ? ` | ${r.problems.join(' / ')}` : ''}`);
            if (out) fs.appendFileSync(out, JSON.stringify(r) + '\n');
        }
    }
}
server.close();
process.exit(0);
