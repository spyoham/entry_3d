// One whole picture of the image generator (512x512, the same words and seed), on the accelerator as a viewer has it:
// how long it takes from the answer to the finished picture, and whether the picture is the right one, number for number.
//   node article112/picture.mjs [js|entry] [--threads 0]
// Kept in out/picture-<tessvm|entry|js>.<run>.txt, which the write-up reads. Pinned like the runs of tessvm.mjs.
// tessvm's side: picture-tessvm.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serveSources } from '../test/real/mine.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..', '..', '..');
const args = process.argv.slice(2);
const mode = args.includes('entry') ? 'entry' : 'js';
const one = args.includes('--threads') && args[args.indexOf('--threads') + 1] === '0';
const { chromium } = createRequire(path.join(root, 'entry-vibe-coding/package.json'))('@playwright/test');
const served = await serveSources(undefined, { isolated: true });
const browser = await chromium.launch({ headless: true, args: ['--enable-gpu', '--use-angle=d3d11'] });
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
page.on('pageerror', (e) => console.log('page error', e.message));
await page.goto(`${served.base}/player.html?mode=${mode}${one ? '&threads=0' : ''}`);
await page.setInputFiles('#file', path.join(root, '이미지 생성 AI v1.0.ent'));
await page.waitForFunction(() => window.player?.vm && !document.querySelector('.ea-cover button').hidden, null, { timeout: 120000 });
await page.evaluate(() => {
    const vm = player.vm;
    window.V = (n) => vm.globalGet[vm.model.globals.findIndex((v) => v.name === n)]();
    window.L = (n) => vm.listItems(vm.model.lists.findIndex((v) => v.name === n));
    const m = window.m = { at: {}, script: 0, ticks: 0, longest: 0, active: 1 };
    const tick = vm.tick.bind(vm);
    vm.tick = (...a) => {
        const before = Number(V('state'));
        const t = performance.now();
        const r = tick(...a);
        const now = performance.now();
        if (before === 2) { m.script += now - t; m.ticks++; m.longest = Math.max(m.longest, now - t); m.active = Math.max(m.active, vm.threads?.active ?? 1); }
        if (Number(V('state')) !== before) m.at[V('state')] = now;
        return r;
    };
});
await page.click('.ea-cover button');
const until = (state, ms) => page.waitForFunction((s) => Number(V('state')) === s || player.vm.errors.length > 0, state, { timeout: ms, polling: 250 });
await until(1, 120000);
await page.waitForTimeout(700);
await page.evaluate(() => player.vm.submitAnswer('#385 씨앗 1039940888'));
await until(3, 420000);
const r = await page.evaluate(() => ({ m, errors: player.vm.errors.map((e) => e.message), failed: player.vm.threads?.error?.message, im: Array.from(L('IM')).map(Number) }));
const want = fs.readFileSync(path.join(root, '_work/imggen/build/golden0.bin'));
let bad = 0;
for (let i = 0; i < 512 * 512; i++) if (r.im[i] !== want[i * 3] * 65536 + want[i * 3 + 1] * 256 + want[i * 3 + 2]) bad++;
console.log(`accelerator, ${mode}, ${r.m.active} threads: picture ${((r.m.at[3] - r.m.at[2]) / 1000).toFixed(1)} s, script ${(r.m.script / 1000).toFixed(1)} s in ${r.m.ticks} frames (longest ${r.m.longest.toFixed(0)} ms); ${bad ? `DIFFERS in ${bad} pixels` : 'equal to the right picture, number for number'}${r.errors.length ? ' errors ' + r.errors : ''}${r.failed ? ' threads: ' + r.failed : ''}`);
await browser.close();
served.close();
process.exit(0);
