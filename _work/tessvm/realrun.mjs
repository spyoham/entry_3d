// Run a work in the harness page (headless Chrome) and print the time its ticks take.
// usage: node tsrv.mjs 3100 (once; for another build: node tsrv.mjs 3101 opt/ext-0.3.64)
//        node realrun.mjs work.ent [--port 3100] [--seconds 6]
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(new URL('../../entry-vibe-coding/package.json', import.meta.url));
const { chromium } = require('@playwright/test');
const args = process.argv.slice(2);
const file = path.resolve(args[0]);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const PORT = Number(opt('port', 3100)), seconds = Number(opt('seconds', 6));
await fetch(`http://localhost:${PORT}/load?file=${encodeURIComponent(file)}`).then(r => r.text()).then(t => { if (t !== 'ok') throw new Error(t); });
const browser = await chromium.launch({ args: ['--use-gl=swiftshader'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${PORT}/harness/index.html`);
await page.waitForFunction(() => window.__ready, null, { timeout: 120000 });
await page.evaluate(() => {
    const vm = window.__vm;
    window.__m = { ms: 0, ticks: 0, worst: 0 };
    const t0 = vm.tick.bind(vm);
    vm.tick = (d) => { const a = performance.now(); t0(d); const ms = performance.now() - a; window.__m.ms += ms; window.__m.ticks += 1; if (ms > window.__m.worst) window.__m.worst = ms; };
    window.__handle.start();
});
await page.waitForTimeout(seconds * 1000);
const r = await page.evaluate(() => ({ ...window.__m, errs: (window.__vm.errors || []).length, fast: window.__vm.fastPaths }));
await browser.close();
console.log(`${path.basename(file)} port ${PORT}: ${r.ticks} ticks, ${(r.ms / Math.max(1, r.ticks)).toFixed(3)} ms/tick, worst ${r.worst.toFixed(1)} ms, script errors ${r.errs}${errors.length ? ', page errors ' + errors.length : ''}, fast paths ${r.fast}`);
