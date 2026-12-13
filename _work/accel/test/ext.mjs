// The extension on the real site: loads 엔트리 가속기/ into Chromium, opens a public work of
// playentry.org (no login, nothing is saved or sent besides what the site's own page asks for) and
// checks that the work's player was replaced and runs.
//   node test/ext.mjs [--id <work id>] [--seconds 4] [--mode js]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const EXT = path.resolve(here, '../../../엔트리 가속기');
const require = createRequire(path.join(here, '../../../entry-vibe-coding/package.json'));
const { chromium } = require('playwright');
const shots = path.join(here, 'shots');
fs.mkdirSync(shots, { recursive: true });

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'accel-ext-'));
const ctx = await chromium.launchPersistentContext(dir, { channel: 'chromium', headless: true, viewport: { width: 1400, height: 900 },
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
let failed = 0;
const ok = (cond, name, extra) => { if (!cond) failed++; console.log(cond ? '  ok  ' : '  FAIL', name, extra !== undefined ? JSON.stringify(extra).slice(0, 400) : ''); };
try {
    const page = await ctx.newPage();
    const problems = [];
    page.on('pageerror', (e) => problems.push(e.message));
    page.on('console', (m) => { if (/엔트리 가속기/.test(m.text())) problems.push(m.text().slice(0, 300)); });
    let id = opt('id', null);
    if (!id) {
        await page.goto('https://playentry.org/project/list/popular', { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('a[href^="/project/"]', { timeout: 60000 });
        await page.waitForTimeout(1500);
        const ids = await page.evaluate(() => [...new Set([...document.querySelectorAll('a[href]')].map((a) => (a.getAttribute('href').match(/^\/project\/([0-9a-f]{24})/) ?? [])[1]).filter(Boolean))]);
        id = ids[Number(opt('nth', 0))];
    }
    console.log('work', id);
    const mode = opt('mode', null);
    if (mode) {
        // the settings are the extension's own storage: set them from its service-worker-less popup page
        const [worker] = ctx.serviceWorkers();
        void worker;
    }
    await page.goto('https://playentry.org/project/' + id, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.ea-player', { timeout: 60000 });
    ok(true, 'the player frame was replaced');
    await page.waitForFunction(() => { const b = document.querySelector('.ea-cover button'); return b && !b.hidden; }, null, { timeout: 120000 }).catch(() => {});
    const ready = await page.evaluate(() => ({
        button: document.querySelector('.ea-cover button') ? !document.querySelector('.ea-cover button').hidden : false,
        cover: document.querySelector('.ea-cover > div')?.textContent,
        message: document.querySelector('.ea-msg')?.textContent,
        frame: [...document.querySelectorAll('iframe')].map((f) => `${f.getAttribute('src')} ${getComputedStyle(f).display}`),
        box: (() => { const r = document.querySelector('.ea-player').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; })(),
    }));
    ok(ready.button, 'the work loaded and is ready to start', ready);
    await page.screenshot({ path: path.join(shots, 'ext-ready.png') });
    await page.click('.ea-cover button');
    await page.waitForTimeout(Number(opt('seconds', 4)) * 1000);
    const state = await page.evaluate(() => ({
        run: document.querySelector('.ea-run')?.textContent,
        info: document.querySelector('.ea-info')?.textContent,
        message: document.querySelector('.ea-msg')?.textContent,
        mode: document.querySelector('.ea-bar select')?.value,
    }));
    ok(/정지/.test(state.run ?? ''), 'it runs', state);
    const ticker = await page.evaluate(() => window.entryAccel?.player?.ticker);
    ok(ticker === 'worker', 'the frames are driven from a worker (they go on in a hidden tab)', ticker);
    ok(!/오류/.test(state.message ?? ''), 'no error', state.message);
    await page.locator('.ea-player').screenshot({ path: path.join(shots, 'ext-running.png') });
    // the other mode, from the bar under the stage
    await page.selectOption('.ea-bar select', state.mode === 'js' ? 'entry' : 'js');
    await page.waitForFunction(() => { const b = document.querySelector('.ea-cover button'); return b && !b.hidden; }, null, { timeout: 120000 }).catch(() => {});
    await page.click('.ea-cover button');
    await page.waitForTimeout(2500);
    const other = await page.evaluate(() => ({ run: document.querySelector('.ea-run')?.textContent, info: document.querySelector('.ea-info')?.textContent,
        message: document.querySelector('.ea-msg')?.textContent, mode: document.querySelector('.ea-bar select')?.value }));
    ok(/정지/.test(other.run ?? '') && other.mode !== state.mode, 'the other mode runs too', other);
    await page.locator('.ea-player').screenshot({ path: path.join(shots, 'ext-other-mode.png') });
    // the choice is remembered: a second work opens in it
    const page2 = await ctx.newPage();
    await page2.goto('https://playentry.org/project/' + id, { waitUntil: 'domcontentloaded' });
    await page2.waitForSelector('.ea-bar select', { timeout: 60000 });
    ok((await page2.evaluate(() => document.querySelector('.ea-bar select').value)) === other.mode, 'the chosen mode is kept for the next work');
    await page2.close();

    // the popup, and the page for .ent files it opens (a page of the extension itself)
    const extId = new URL(await page.evaluate(() => document.querySelector('script[src*="embed.js"]').src)).host;
    const popup = await ctx.newPage();
    await popup.goto(`chrome-extension://${extId}/popup.html`);
    await popup.waitForFunction(() => document.querySelector('input[name=mode]:checked'));
    ok((await popup.evaluate(() => document.querySelector('input[name=mode]:checked').value)) === other.mode, 'the popup shows the mode chosen in the player');
    const [filePage] = await Promise.all([ctx.waitForEvent('page'), popup.click('#open')]);
    const fileProblems = [];
    filePage.on('pageerror', (e) => fileProblems.push(e.message));
    filePage.on('console', (m) => { if (m.type() === 'error') fileProblems.push(m.text().slice(0, 300)); });
    await filePage.waitForFunction(() => window.openProject, null, { timeout: 20000 });
    ok(filePage.url().includes('/player.html?') && filePage.url().includes('mode=' + other.mode), 'the popup opens the page for .ent files with the chosen settings', filePage.url().replace(extId, '<id>'));
    await filePage.setInputFiles('#file', path.resolve(here, '../../../3D v5.ent'));
    await filePage.waitForFunction(() => window.player && window.player.vm && !document.querySelector('.ea-cover button').hidden, null, { timeout: 60000 });
    await filePage.click('.ea-cover button');
    await filePage.waitForTimeout(2000);
    const local = await filePage.evaluate(() => ({ frames: window.player.vm.frame, ticker: window.player.ticker, errors: window.player.vm.errors.length,
        mode: document.querySelector('.ea-bar select').value, name: document.querySelector('#name').textContent }));
    ok(local.frames > 60 && local.errors === 0 && local.ticker === 'worker' && local.mode === other.mode, 'a work file runs in it', local);
    ok(fileProblems.length === 0, 'no errors on that page', fileProblems.slice(0, 3));
    await filePage.screenshot({ path: path.join(shots, 'ext-file-page.png') });
    if (problems.length) console.log('page problems:', problems.slice(0, 5));
} finally {
    await ctx.close();
    fs.rmSync(dir, { recursive: true, force: true });
}
console.log(failed ? `${failed} failed` : 'all ok');
process.exit(failed ? 1 : 0);
