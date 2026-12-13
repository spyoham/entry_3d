// Opens works in the player page (headless Chromium), runs them and saves a picture of the stage.
//   node test/browser.mjs [--mode js] [--seconds 3] [--out dir] [--turbo] [--keys 39,32] work.ent ...
// Prints what the page reports: frames per second, time per frame, errors, unknown blocks.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serveSources } from './real/mine.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const VALUED = ['--mode', '--seconds', '--out', '--keys', '--tessvm'];
const mode = opt('mode', 'entry');
const seconds = Number(opt('seconds', 3));
const out = opt('out', path.join(here, 'shots'));
const keys = String(opt('keys', '')).split(',').filter(Boolean);
const files = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && VALUED.includes(args[i - 1])));

const require = createRequire(path.join(here, '../../../entry-vibe-coding/package.json'));
const { chromium } = require('playwright');
const served = await serveSources();
const browser = await chromium.launch({ headless: !args.includes('--headed'), args: ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1000, height: 720 } });
const problems = [];
page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') problems.push('console: ' + m.text().slice(0, 300)); });
fs.mkdirSync(out, { recursive: true });
let bad = 0;
for (const file of files) {
    problems.length = 0;
    const query = new URLSearchParams({ mode, ...(args.includes('--turbo') ? { turbo: '1' } : {}), ...(opt('tessvm') ? { tessvm: opt('tessvm') } : {}) });
    await page.goto(`${served.base}/player.html?${query}`);
    await page.setInputFiles('#file', file);
    try {
        await page.waitForFunction(() => window.player && window.player.vm && !document.querySelector('.ea-cover button').hidden, null, { timeout: 120000 });
    } catch (err) {
        console.log(`ERROR ${path.basename(file)}: did not get ready: ${await page.textContent('#name')} ${problems.join(' | ')}`);
        bad++;
        continue;
    }
    const before = await page.evaluate(() => ({ unknown: window.player.vm.unknown.map(([t]) => t), compileMs: window.player.compileMs, message: document.querySelector('.ea-msg').textContent }));
    await page.click('.ea-cover button');
    for (const key of keys) await page.keyboard.down(/^\d+$/.test(key) ? ({ 37: 'ArrowLeft', 38: 'ArrowUp', 39: 'ArrowRight', 40: 'ArrowDown', 32: 'Space', 13: 'Enter' }[key] ?? key) : key);
    await page.waitForTimeout(seconds * 1000);
    const after = await page.evaluate(() => {
        const p = window.player;
        return { running: p.running, frames: p.vm.frame, tps: p.stat.tps, ms: p.stat.ms, errors: p.vm.errors.map((e) => e.message), threads: p.vm.liveThreads(),
            items: p.vm.displayList.length, draws: p.renderer.stats.draws, segments: p.renderer.stats.segments, triangles: p.renderer.stats.triangles,
            message: document.querySelector('.ea-msg').textContent };
    });
    for (const key of keys) await page.keyboard.up(/^\d+$/.test(key) ? ({ 37: 'ArrowLeft', 38: 'ArrowUp', 39: 'ArrowRight', 40: 'ArrowDown', 32: 'Space', 13: 'Enter' }[key] ?? key) : key);
    const shot = path.join(out, path.basename(file).replace(/\.ent$/, '') + `.${mode}.png`);
    await page.locator('.ea-player').screenshot({ path: shot });
    const failed = after.errors.length > 0 || problems.length > 0;
    if (failed) bad++;
    console.log(`${failed ? 'FAIL' : 'ok  '} ${path.basename(file)} [${mode}] compile ${before.compileMs.toFixed(0)} ms, ${after.frames} frames, ${after.tps.toFixed(0)}/s, ${after.ms.toFixed(2)} ms/frame, ` +
        `${after.threads} threads, ${after.items} items, ${after.draws} draws (${after.segments} strokes, ${after.triangles} fills)` +
        (before.unknown.length ? ` | unknown: ${before.unknown.join(',')}` : '') + (after.errors.length ? ` | errors: ${after.errors[0]}` : '') +
        (after.message ? ` | ${after.message}` : '') + (problems.length ? ` | ${problems.slice(0, 2).join(' | ')}` : ''));
}
await browser.close();
served.close();
process.exit(bad ? 1 : 0);
