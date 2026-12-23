// tessvm's side of picture.mjs: the same whole picture (512x512, the same words and seed), the same clock, the same check.
//   cmd //c "start /b /wait /affinity FFF node article112/picture-tessvm.mjs"       (from _work/accel, Git Bash)
// Starts its own server (../tessvm/tsrv.mjs, which unpacks the work into ../tessvm/ent). Says every 20 s how far it is, on
// stderr: a run that hangs must not be taken for a slow one. The words are in here and not on the command line, where
// their quotes got lost once and the work went on waiting for an answer.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { TESSVM } from './tessvm.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..', '..', '..');
const tess = path.join(root, '_work', 'tessvm');
const PORT = 3155;
const { chromium } = createRequire(path.join(root, 'entry-vibe-coding/package.json'))('@playwright/test');
const server = spawn(process.execPath, [path.join(tess, 'tsrv.mjs'), String(PORT), path.join(tess, 'rel', TESSVM)], { cwd: tess, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((resolve, reject) => { server.stdout.once('data', resolve); server.once('exit', () => reject(new Error('the server did not start'))); });
const loaded = await (await fetch(`http://localhost:${PORT}/load?file=${encodeURIComponent(path.join(root, '이미지 생성 AI v1.0.ent'))}`)).text();
if (loaded !== 'ok') throw new Error(loaded);
const browser = await chromium.launch({ headless: true, args: ['--enable-gpu', '--use-angle=d3d11'] });
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
page.on('pageerror', (e) => console.error('page error', e.message));
await page.goto(`http://localhost:${PORT}/harness/index.html`);
await page.waitForFunction(() => window.__ready, null, { timeout: 120000 });
await page.evaluate(() => {
    const vm = window.__vm;
    window.V = (n) => vm.variables.find((v) => v.name === n);
    const m = window.m = { at: {}, script: 0, ticks: 0, longest: 0 };
    const tick = vm.tick.bind(vm);
    vm.tick = (...a) => {
        const before = Number(V('state').value);
        const t = performance.now();
        const r = tick(...a);
        const now = performance.now();
        if (before === 2) { m.script += now - t; m.ticks++; m.longest = Math.max(m.longest, now - t); }
        if (Number(V('state').value) !== before) m.at[V('state').value] = now;
        return r;
    };
    window.__handle.start();
});
await page.waitForFunction(() => Number(V('state').value) === 1, null, { timeout: 120000, polling: 250 });
await page.waitForFunction(() => window.__vm.question !== null && window.__vm.question !== undefined, null, { timeout: 20000 });
await page.evaluate(() => { window.__vm.pendingAnswer = '#385 씨앗 1039940888'; });
await page.waitForFunction(() => Number(V('state').value) >= 2, null, { timeout: 20000 });
const t0 = Date.now();
let last = -1;
for (;;) {
    const s = await page.waitForFunction(() => Number(V('state').value) === 3 || (window.__vm.errors ?? []).length > 0, null, { timeout: 20000, polling: 250 }).then(() => null, () => page.evaluate(() => Number(V('DONE').value)));
    if (s === null) break;
    console.error(`${((Date.now() - t0) / 1000).toFixed(0)} s: ${(s / 1e6).toFixed(2)} G`);
    if (s === last) throw new Error('nothing done in 20 s');
    last = s;
}
const r = await page.evaluate(() => { const im = V('IM'); return { m, errors: (window.__vm.errors ?? []).map((e) => e.message ?? String(e)), im: (im.values ? Array.from(im.values) : im.array.map((x) => x.data)).map(Number) }; });
const want = fs.readFileSync(path.join(root, '_work/imggen/build/golden0.bin'));
let bad = 0;
for (let i = 0; i < 512 * 512; i++) if (r.im[i] !== want[i * 3] * 65536 + want[i * 3 + 1] * 256 + want[i * 3 + 2]) bad++;
console.log(`tessvm ${TESSVM}: picture ${((r.m.at[3] - r.m.at[2]) / 1000).toFixed(1)} s, script ${(r.m.script / 1000).toFixed(1)} s in ${r.m.ticks} frames (longest ${r.m.longest.toFixed(0)} ms); ${bad ? `DIFFERS in ${bad} pixels` : 'equal to the right picture, number for number'}${r.errors.length ? ' errors ' + r.errors : ''}`);
await browser.close();
server.kill();
process.exit(0);
