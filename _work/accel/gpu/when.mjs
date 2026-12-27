// What a work's $GPU loops go through from the start on, and when: every change of state, how long the browser took for
// each shader, and what a frame costs once all are there.
//   node gpu/when.mjs work.ent [--seconds 100] [--src <another copy of the accelerator's folder>] [--warm 6] [--idle 0] [--threads 1] [--keys Enter,u]
// --keys: pressed one after the other, a second between them, from two seconds after the start on. --idle: seconds between the work being there and the click on start. Run it by itself: shaders are made by the processor.
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serveSources } from '../test/real/mine.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const VALUED = ['seconds', 'src', 'warm', 'idle', 'threads', 'keys'];
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const file = args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--') && VALUED.includes(args[i - 1].slice(2))));
const { chromium } = createRequire(path.join(here, '../../../entry-vibe-coding/package.json'))('playwright');
const served = await serveSources(opt('src') ? path.resolve(opt('src')) : undefined, { isolated: true });
const browser = await chromium.launch({ headless: true, channel: 'chromium', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1000, height: 720 } });
page.on('pageerror', (e) => console.log('  page:', e.message));
page.on('console', (m) => { if (/가속기/.test(m.text())) console.log('  said:', m.text().slice(0, 240)); });
await page.goto(`${served.base}/player.html?mode=js${opt('threads') === '1' ? '&threads=0' : ''}`);
await page.waitForFunction(() => window.openProject);
await page.setInputFiles('#file', file);
await page.waitForFunction(() => window.player?.vm && !document.querySelector('.ea-cover button').hidden, null, { timeout: 60000 });
await page.waitForTimeout(1000 * Number(opt('idle', 0)));
if (opt('keys')) (async () => { await page.waitForTimeout(2000); for (const k of opt('keys').split(',')) { await page.keyboard.press(k, { delay: 120 }); await page.waitForTimeout(1000); } })().catch(() => {});
const r = await page.evaluate(async ({ most, warm }) => {
    const p = window.player; const { vm } = p; const g = vm.gpu;
    const val = (n) => { const i = vm.model.globals.findIndex((v) => v.name === n); return i < 0 ? undefined : vm.globalGet[i](); };
    const t0 = performance.now(); const at = () => +((performance.now() - t0) / 1000).toFixed(2);
    const log = []; const was = g.loops.map(() => 'new'); const programs = g.loops.map(() => null);
    const toast = p.toast.bind(p); p.toast = (text) => { log.push([at(), 'said on the stage:', text]); toast(text); };
    let last = performance.now(); const beat = () => { const now = performance.now(); if (now - last > 300) log.push([at(), 'the picture stood still for', +((now - last) / 1000).toFixed(1), 's']); last = now; requestAnimationFrame(beat); }; requestAnimationFrame(beat);
    document.querySelector('.ea-cover button').click();
    let quiet = null; const size = () => `${val('$SCREEN_W')}x${val('$SCREEN_H')}`;
    await new Promise((done) => {
        const timer = setInterval(() => {
            g.loops.forEach((s, i) => {
                if (s.program && s.program !== programs[i]) { log.push([at(), s.loop.name, i, programs[i] ? 'ANOTHER shader' : 'a shader is asked for', s.text.length]); programs[i] = s.program; }
                if (s.state !== was[i]) { log.push([at(), s.loop.name, i, `${was[i]} -> ${s.state}`, s.program?.took ? +(s.program.took / 1000).toFixed(1) : '', s.why, size()]); was[i] = s.state; }
            });
            const all = g.loops.every((s) => ['on', 'off', 'resting'].includes(s.state));
            if (all && quiet === null) quiet = performance.now(); if (!all) quiet = null;
            if ((quiet !== null && performance.now() - quiet > warm * 1000) || performance.now() - t0 > most * 1000) { clearInterval(timer); done(); }
        }, 50);
    });
    // the frames now
    const f0 = vm.frame, a = performance.now(); let ms = 0; const tick = vm.tick.bind(vm);
    vm.tick = () => { const b = performance.now(); tick(); ms += performance.now() - b; };
    let draw = 0; let draws = 0; const d = p.draw.bind(p); p.draw = () => { const b = performance.now(); d(); draw += performance.now() - b; draws++; };
    await new Promise((res) => setTimeout(res, 4000));
    const n = vm.frame - f0;
    return { log, frames: n / ((performance.now() - a) / 1000), ms: ms / n, draw: draw / Math.max(1, draws), size: size(), report: g.report().detail };
}, { most: Number(opt('seconds', 100)), warm: Number(opt('warm', 6)) });
for (const x of r.log) console.log(String(x[0]).padStart(7), 's ', x.slice(1).join('  '));
console.log(`then ${r.frames.toFixed(1)} frames/s, ${r.ms.toFixed(2)} ms a frame, ${r.draw.toFixed(2)} ms to draw the stage, ${r.size}`);
console.log(r.report);
await browser.close(); served.close();
process.exit(0);
