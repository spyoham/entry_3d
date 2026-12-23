// The WebGL option in the extension itself: a work with a $GPU function is put in the place of a public work on
// playentry.org and run with the switch of the popup on and off, and opened as a file.
//   node test/gpuext.mjs [--part site|file] [--work <file.ent>] [--seconds 4] [--software]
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
const EXT = path.resolve(here, '../../../엔트리 가속기');
const part = opt('part', 'all');
const seconds = Number(opt('seconds', 4));
const software = args.includes('--software');
const file = path.resolve(opt('work', path.join(here, '../gpu/GPU 예제.ent')));
const { chromium } = createRequire(path.join(here, '../../../entry-vibe-coding/package.json'))('playwright');
let failed = 0;
const ok = (cond, name, extra) => { if (!cond) failed++; console.log(cond ? '  ok  ' : '  FAIL', name, extra !== undefined ? JSON.stringify(extra).slice(0, 700) : ''); };

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'accel-gpu-'));
const ctx = await chromium.launchPersistentContext(dir, { channel: 'chromium', headless: true, viewport: { width: 1300, height: 900 },
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--autoplay-policy=no-user-gesture-required', ...(software ? ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] : ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'])] });
await ctx.route('**/graphql/UPDATE_VARIABLE', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"data":{"updateVariable":{"status":"ok","result":true}}}' }));
await ctx.route('https://playentry.org/__accel_test/**', async (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(await loadProjectWithPictures(file)) }));
const worker = ctx.serviceWorkers()[0] ?? await ctx.waitForEvent('serviceworker', { timeout: 20000 });
const id = new URL(worker.url()).host;
const set = async (values) => { await worker.evaluate((v) => chrome.storage.local.set(v), values); await new Promise((r) => setTimeout(r, 400)); };
const watch = (page) => { const said = []; page.on('pageerror', (e) => said.push('error ' + e.message.slice(0, 160))); page.on('console', (m) => { if (/가속기|WebGL|GL_/.test(m.text())) said.push(m.text().slice(0, 200)); }); return said; };
const good = (r, on) => r.errors.length === 0 && r.frames > 20 && (on ? (software ? r.state === 0 && /흉내/.test(r.why) : r.state === 2) : r.state === null);
const seen = `(p) => ({ frames: p.vm.frame, state: p.vm.gpu?.state ?? null, why: p.vm.gpu?.loops.map((s) => s.why).join() ?? '', info: p.info.textContent, detail: p.info.title.split('\\n').slice(1).join(' '), threads: p.vm.threads?.active ?? 0, errors: p.vm.errors.map((e) => e.message) })`;
try {
    if (part !== 'site') {
        const popup = await ctx.newPage();
        await popup.goto(`chrome-extension://${id}/popup.html`);
        ok(await popup.isChecked('#webgl'), 'the switch is on at first');
        await popup.check('input[name=mode][value=js]');
        for (const on of [true, false]) {
            await popup.setChecked('#webgl', on);
            await popup.waitForTimeout(200);
            const [page] = await Promise.all([ctx.waitForEvent('page'), popup.click('#open')]);
            const said = watch(page);
            await page.waitForLoadState();
            const inner = await (await page.waitForSelector('iframe', { timeout: 20000 })).contentFrame();
            await inner.waitForFunction(() => window.openEnt, null, { timeout: 20000 });
            await inner.setInputFiles('#file', file);
            await inner.waitForFunction(() => window.player?.vm && !document.querySelector('.ea-cover button').hidden, null, { timeout: 30000 });
            await inner.click('.ea-cover button');
            await page.waitForTimeout(seconds * 1000);
            const r = await inner.evaluate(`(${seen})(window.player)`);
            ok(good(r, on), `a file, the switch ${on ? 'on' : 'off'}`, r);
            ok(said.filter((x) => /^error/.test(x)).length === 0, 'nothing wrong on the page', said);
            if (on) await inner.locator('.ea-player').screenshot({ path: path.join(here, 'shots', 'gpu-file.png') });
            await page.close();
        }
        await popup.check('#webgl');
        await popup.close();
    }
    if (part !== 'file') {
        await set({ mode: 'js', threads: true, webgl: true });
        const page = await ctx.newPage();
        const said = watch(page);
        await page.goto('https://playentry.org/project/' + opt('id', '6a487dcf5a9c302cae6cc555'), { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => window.entryAccel?.player?.vm, null, { timeout: 60000 });
        ok(await page.evaluate(() => window.entryAccel.player.vm.gpu === null), 'a public work has nothing to do with the card');
        await page.evaluate(async () => { const p = window.entryAccel.player; await p.load(await (await fetch('/__accel_test/work.json')).json(), async () => null); p.start(); });
        await page.waitForTimeout(seconds * 1000);
        const look = () => page.evaluate(`(${seen})(window.entryAccel.player)`);
        const on = await look();
        ok(good(on, true), 'on the site', on);
        await page.locator('.ea-player').screenshot({ path: path.join(here, 'shots', 'gpu-site.png') });
        const again = async (values, wanted, name) => {
            await set(values);
            await page.waitForFunction(() => window.entryAccel.player.vm && !window.entryAccel.player.vm.running, null, { timeout: 20000 });
            await page.evaluate(() => window.entryAccel.player.start());
            await page.waitForTimeout(seconds * 1000);
            const r = await look();
            ok(good(r, wanted), name, r);
        };
        await again({ webgl: false }, false, 'the switch off while the page is open');
        await again({ webgl: true }, true, 'and on again');
        // (not started: with the exact numbers the picture takes longer than a frame has)
        await set({ mode: 'entry' });
        await page.waitForFunction(() => window.entryAccel.player.vm?.mode === 'entry', null, { timeout: 20000 });
        ok(await page.evaluate(() => window.entryAccel.player.vm.gpu === null), 'nothing of it in the mode of Entry');
        ok(said.filter((x) => /^error|GL_/.test(x)).length === 0, 'nothing wrong on the page', said);
        await page.close();
    }
} finally {
    await ctx.close();
    fs.rmSync(dir, { recursive: true, force: true });
}
console.log(failed ? `${failed} failed` : 'all well');
process.exit(failed ? 1 : 0);
