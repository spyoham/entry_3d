// Run macbench.ent in tessvm (headless Chrome, the extension's runtime via harness/) and print MAC/s.
// usage: node tsrv.mjs 3100 (once)   then   node macrun.mjs macbench.ent [--throttle 4]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const require = createRequire(new URL('../../entry-vibe-coding/package.json', import.meta.url));
const { chromium } = require('@playwright/test');
const args = process.argv.slice(2);
const file = path.resolve(args[0] || 'macbench.ent');
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const { N, names } = JSON.parse(fs.readFileSync(file.replace(/\.ent$/, '.json'), 'utf8'));
const PORT = Number(opt('port', 3100));      // --port 3101: a tsrv started on another build
await fetch(`http://localhost:${PORT}/load?file=${encodeURIComponent(file)}`).then(r => r.text()).then(t => { if (t !== 'ok') throw new Error(t); });
const browser = await chromium.launch({ args: ['--use-gl=swiftshader'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://localhost:${PORT}/harness/index.html`);
if (opt('throttle')) { const c = await page.context().newCDPSession(page); await c.send('Emulation.setCPUThrottlingRate', { rate: Number(opt('throttle')) }); }
await page.waitForFunction(() => window.__ready, null, { timeout: 120000 });
await page.evaluate(() => {
    const vm = window.__vm;
    const ph = vm.variables.find(v => v.name === 'phase');
    window.__t = {};   // phase -> longest tick ms in which phase became that value
    const t0 = vm.tick.bind(vm);
    vm.tick = (d) => { const before = ph.value; const a = performance.now(); t0(d); const ms = performance.now() - a;
        if (ph.value !== before) window.__t[ph.value] = Math.max(window.__t[ph.value] || 0, ms); };
    window.__handle.start();
});
await page.waitForFunction(() => window.__vm.variables.find(v => v.name === 'phase').value == 999, null, { timeout: 300000 });
const r = await page.evaluate(() => ({ t: window.__t, errs: window.__vm.errors, res: (v => JSON.stringify(v.array ?? v.value).slice(0, 300))(window.__vm.variables.find(v => v.name === 'res')),
    ua: navigator.userAgent, cores: navigator.hardwareConcurrency }));
await browser.close();
console.log(r.ua.match(/Chrome\/[\d.]+/)?.[0], 'cores', r.cores, opt('throttle') ? 'throttle x' + opt('throttle') : '', 'MACs per run', N);
if (errors.length || (r.errs && r.errs.length)) console.log('errors', errors, r.errs);
for (let i = 0; i < names.length; i++) {
    const ms = [1, 2, 3].map(round => r.t[round * 100 + i + 1]);
    const best = Math.min(...ms);
    console.log(names[i].padEnd(12), 'ms', ms.map(x => x?.toFixed(1)).join(' / ').padEnd(22), 'best', (N / best / 1000).toFixed(1), 'M MAC/s', ' (ns/MAC', (best * 1e6 / N).toFixed(2) + ')');
}
console.log('acc', r.res);
