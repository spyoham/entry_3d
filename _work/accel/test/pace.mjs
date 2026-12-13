// Where the time goes while a work runs in the player page: frames, drawing, and the rest.
//   node test/pace.mjs [--mode js] [--turbo] [--seconds 3] [--headed] work.ent ...
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serveSources } from './real/mine.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const VALUED = ['--mode', '--seconds'];
const mode = opt('mode', 'entry');
const seconds = Number(opt('seconds', 3));
const files = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && VALUED.includes(args[i - 1])));
const require = createRequire(path.join(here, '../../../entry-vibe-coding/package.json'));
const { chromium } = require('playwright');
const served = await serveSources();
const browser = await chromium.launch({ headless: !args.includes('--headed'), args: args.includes('--headed') ? [] : ['--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1000, height: 720 } });
for (const file of files) {
    const query = new URLSearchParams({ mode, ...(args.includes('--turbo') ? { turbo: '1' } : {}) });
    await page.goto(`${served.base}/player.html?${query}`);
    await page.setInputFiles('#file', file);
    await page.waitForFunction(() => window.player && window.player.vm && !document.querySelector('.ea-cover button').hidden, null, { timeout: 120000 });
    await page.click('.ea-cover button');
    await page.waitForTimeout(1000);
    const r = await page.evaluate(async (ms) => {
        const p = window.player;
        const t = { pumps: 0, pumpMs: 0, draws: 0, drawMs: 0, rafs: 0, frames: p.vm.frame };
        const pump = p.pump.bind(p); const draw = p.draw.bind(p); const loop = p.loop?.bind(p);
        p.pump = () => { const a = performance.now(); pump(); t.pumps++; t.pumpMs += performance.now() - a; };
        p.draw = () => { const a = performance.now(); draw(); t.draws++; t.drawMs += performance.now() - a; };
        let rafs = 0; let on = true;
        const count = () => { rafs++; if (on) requestAnimationFrame(count); };
        requestAnimationFrame(count);
        const began = performance.now();
        await new Promise((res) => setTimeout(res, ms));
        on = false;
        const took = performance.now() - began;
        delete p.pump; delete p.draw;
        return { took, pumps: t.pumps, pumpMs: t.pumpMs, draws: t.draws, drawMs: t.drawMs, rafs, frames: p.vm.frame - t.frames, errors: p.vm.errors.length };
    }, seconds * 1000);
    const per = (x) => (x / r.took * 100).toFixed(0) + '%';
    console.log(`${path.basename(file)} [${mode}${args.includes('--turbo') ? ', turbo' : ''}] ${(r.frames / r.took * 1000).toFixed(0)} frames/s | timer calls ${(r.pumps / r.took * 1000).toFixed(0)}/s, in them ${per(r.pumpMs)} | ` +
        `draws ${(r.draws / r.took * 1000).toFixed(0)}/s, ${(r.drawMs / Math.max(1, r.draws)).toFixed(2)} ms each, ${per(r.drawMs)} | screen ${(r.rafs / r.took * 1000).toFixed(0)}/s | rest ${per(r.took - r.pumpMs - r.drawMs)} | errors ${r.errors}`);
}
await browser.close();
await served.close();
