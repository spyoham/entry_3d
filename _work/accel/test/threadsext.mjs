// Several threads (src/threads.js) in the extension itself, on playentry.org: the header that lets a page
// share its memory with them comes and goes with the settings, the site's pages are the same with it, and
// works made here are put in the place of a public work and run with and without the threads.
//   node test/threadsext.mjs [--part pages|works] [--work <file.ent>]... [--seconds 5] [--show name,name] [--ext <folder>] [--id <work id>]
// --show: variables of the work to be printed at the end (one that fits its picture to the time there is shows there what it gained).
// No login; the request that stores a work's shared variables is never let through.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { loadProjectWithPictures } from './harness.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const EXT = opt('ext', null) ? path.resolve(opt('ext')) : path.resolve(here, '../../../엔트리 가속기');
const part = opt('part', 'all');
const seconds = Number(opt('seconds', 5));
const works = args.flatMap((a, i) => (args[i - 1] === '--work' ? [a] : []));
const { chromium } = createRequire(path.join(here, '../../../entry-vibe-coding/package.json'))('playwright');
let failed = 0;
const ok = (cond, name, extra) => { if (!cond) failed++; console.log(cond ? '  ok  ' : '  FAIL', name, extra !== undefined ? JSON.stringify(extra).slice(0, 700) : ''); };

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'accel-threads-'));
const ctx = await chromium.launchPersistentContext(dir, { channel: 'chromium', headless: true, viewport: { width: 1300, height: 900 },
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
await ctx.route('**/graphql/UPDATE_VARIABLE', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"data":{"updateVariable":{"status":"ok","result":true}}}' }));
const own = new Map(); // address -> the project behind it
await ctx.route('https://playentry.org/__accel_test/**', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: own.get(new URL(route.request().url()).pathname) }));
const worker = ctx.serviceWorkers()[0] ?? await ctx.waitForEvent('serviceworker', { timeout: 20000 });
const set = async (values) => {
    await worker.evaluate((v) => chrome.storage.local.set(v), values);
    await new Promise((r) => setTimeout(r, 400));
    return worker.evaluate(() => chrome.declarativeNetRequest.getEnabledRulesets());
};
const ID = opt('id', '6a487dcf5a9c302cae6cc555');
const PROJECT = 'https://playentry.org/project/' + ID;
/** Opens a page of the site and says what became of it. */
async function visit(url, wait = 3500) {
    const page = await ctx.newPage();
    const bad = [];
    page.on('pageerror', (e) => bad.push('error ' + e.message.slice(0, 160)));
    page.on('requestfailed', (r) => { const why = r.failure()?.errorText ?? ''; if (!/ABORTED/.test(why)) bad.push(`${why} ${r.url().slice(0, 120)}`); });
    page.on('console', (m) => { if (m.type() === 'error') bad.push('console ' + m.text().slice(0, 160)); });
    const response = await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(wait);
    const seen = await page.evaluate(() => ({ isolated: self.crossOriginIsolated, pictures: [...document.images].filter((x) => x.complete && x.naturalWidth > 0).length, broken: [...document.images].filter((x) => x.complete && !x.naturalWidth && x.currentSrc).length,
        frames: [...document.querySelectorAll('iframe')].map((f) => { let reach = 'other'; try { reach = f.contentDocument ? 'same' : 'none'; } catch { /* another origin */ } return `${(f.getAttribute('src') ?? '').slice(0, 60)} ${reach}`; }) }));
    return { page, header: response.headers()['document-isolation-policy'] ?? null, bad: [...new Set(bad)], ...seen };
}
const told = ({ page: _, ...rest }) => rest;
try {
    if (part !== 'works') {
        ok((await set({ mode: 'entry' })).length === 0, 'the header is not asked for in the Entry mode');
        const before = {};
        const pages = { main: 'https://playentry.org/', works: 'https://playentry.org/project/list/popular', work: PROJECT, community: 'https://playentry.org/community/qna/list', editor: 'https://playentry.org/ws/new' };
        for (const [name, url] of Object.entries(pages)) { before[name] = await visit(url, name === 'editor' ? 8000 : 3500); await before[name].page.close(); }
        ok(Object.values(before).every((x) => !x.isolated), 'no page is isolated then');
        ok((await set({ mode: 'js' })).join() === 'isolation', 'it is in the JS mode');
        for (const [name, url] of Object.entries(pages)) {
            const now = await visit(url, name === 'editor' ? 8000 : 3500);
            const was = before[name];
            ok(now.isolated === (name !== 'editor'), `${name}: ${name === 'editor' ? 'left alone' : 'isolated'}`, now.isolated);
            const fresh = now.bad.filter((x) => !was.bad.includes(x));
            ok(fresh.length === 0 && now.broken <= was.broken && now.pictures >= was.pictures * 0.8, `${name}: as it was without the header`, { before: told(was), now: told(now) });
            await now.page.close();
        }
        ok((await set({ threads: false })).length === 0, 'and not with the switch off');
        ok((await set({ threads: true, enabled: false })).length === 0, 'nor with the accelerator off');
        await set({ enabled: true });
    }
    if (part !== 'pages') {
        await set({ mode: 'js', threads: true });
        for (const file of works) {
            own.set('/__accel_test/work.json', JSON.stringify(await loadProjectWithPictures(file)));
            const { page, isolated, bad } = await visit(PROJECT, 0);
            await page.waitForFunction(() => window.entryAccel?.player?.vm, null, { timeout: 60000 });
            const run = (threads) => page.evaluate(async ({ threads, seconds, show }) => {
                const p = window.entryAccel.player;
                if (!p.testWork) { p.testWork = await (await fetch('/__accel_test/work.json')).json(); }
                p.threads = threads;
                await p.load(p.testWork, async () => null);
                p.start();
                const times = [];
                const tick = p.vm.tick;
                p.vm.tick = function (...a) { const t = performance.now(); const r = tick.apply(this, a); times.push(performance.now() - t); return r; };
                await new Promise((r) => setTimeout(r, seconds * 1000));
                const vm = p.vm;
                const T = vm.threads;
                const late = times.slice(times.length >> 1).sort((a, b) => a - b); // (after it has settled)
                const out = { isolated: self.crossOriginIsolated, frames: times.length, half: +(late[late.length >> 1] ?? 0).toFixed(2), mean: +(late.reduce((a, b) => a + b, 0) / late.length).toFixed(2), worst: +(late.at(-1) ?? 0).toFixed(1),
                    info: document.querySelector('.ea-info')?.textContent, message: document.querySelector('.ea-msg')?.textContent ?? '', errors: vm.errors.map((e) => e.message), wasm: Boolean(vm.module), why: String(vm.threadsError ?? vm.wasmError ?? ''), shown: Object.fromEntries(show.map((name) => [name, vm.globalGet[vm.model.globals.findIndex((v) => v.name === name)]?.()])), threads: T ? T.active : 0, stats: T ? T.stats : null };
                p.stop();
                return out;
            }, { threads, seconds, show: opt('show', '').split(',').filter(Boolean) });
            const one = await run(false);
            const many = await run(true);
            const again = await run(true);
            console.log(`  ${path.basename(file)}: one thread ${one.half} ms a frame (mean ${one.mean}, ${one.frames} frames) -> ${many.half} / ${again.half} (mean ${many.mean} / ${again.mean}, ${many.frames} / ${again.frames} frames): ×${(one.mean / again.mean).toFixed(2)}${opt('show', '') ? ` ${JSON.stringify(one.shown)} -> ${JSON.stringify(many.shown)} / ${JSON.stringify(again.shown)}` : ''}`);
            ok(isolated && one.errors.length + many.errors.length + again.errors.length === 0, 'no errors', { one, many, again });
            await page.evaluate(() => window.entryAccel.player.start());
            await page.waitForTimeout(2500);
            await page.locator('.ea-player').screenshot({ path: path.join(here, 'shots', `threads-${works.indexOf(file)}.png`) });
            const mine = bad.filter((x) => /가속기|Worker|Shared|isolat/i.test(x));
            ok(mine.length === 0, 'and none on the page', mine);
            await page.close();
        }
    }
} finally {
    await ctx.close();
    fs.rmSync(dir, { recursive: true, force: true });
}
console.log(failed ? `${failed} failed` : 'all well');
process.exit(failed ? 1 : 0);
