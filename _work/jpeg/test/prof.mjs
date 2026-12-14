// Where a picture's time goes in the page: the frame (decoding), the copy to the screen, drawing.
//   node test/prof.mjs [--mode js] [--headed]
import path from 'node:path';
import { createRequire } from 'node:module';
import { HERE } from './lib.mjs';
import { serveSources } from '../../accel/test/real/mine.mjs';
const args = process.argv.slice(2);
const mode = args.includes('--mode') ? args[args.indexOf('--mode') + 1] : 'js';
const require = createRequire(path.join(HERE, '../../../entry-vibe-coding/package.json'));
const { chromium } = require('playwright');
const served = await serveSources();
const browser = await chromium.launch({ headless: !args.includes('--headed'), args: ['--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await page.goto(`${served.base}/player.html?mode=${mode}`);
await page.setInputFiles('#file', path.join(HERE, '..', 'jpeg.ent'));
await page.waitForFunction(() => window.player && window.player.vm && !document.querySelector('.ea-cover button').hidden, null, { timeout: 120000 });
await page.click('.ea-cover button');
await page.waitForFunction(() => { const vm = window.player.vm; return vm.globalGet[vm.model.globals.findIndex((v) => v.name === 'uIdx')]() > 0; });
for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowUp');
await page.evaluate(() => {
    const p = window.player;
    const T = (window.T = { tick: 0, ticks: 0, show: 0, shows: 0, draw: 0, draws: 0, since: performance.now() });
    const wrap = (obj, name, key, count) => {
        const fn = obj[name].bind(obj);
        obj[name] = (...a) => { const t = performance.now(); const r = fn(...a); T[key] += performance.now() - t; T[count]++; return r; };
    };
    wrap(p.bridge, 'tick', 'tick', 'ticks');
    wrap(p.extras, 'showScreen', 'show', 'shows');
    wrap(p.renderer, 'draw', 'draw', 'draws');
});
await page.waitForTimeout(5000);
const T = await page.evaluate(() => ({ ...window.T, now: performance.now() }));
const sec = (T.now - T.since) / 1000;
console.log(`[${mode}] ${(T.shows / sec).toFixed(1)} pictures/s | frame ${(T.tick / T.ticks).toFixed(1)} ms x ${(T.ticks / sec).toFixed(1)}/s | copy ${(T.show / T.shows).toFixed(1)} ms | draw ${(T.draw / T.draws).toFixed(1)} ms x ${(T.draws / sec).toFixed(1)}/s | busy ${(((T.tick + T.show + T.draw) / (T.now - T.since)) * 100).toFixed(0)}%`);
await browser.close();
served.close();
