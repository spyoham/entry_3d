// A work whose frames take far longer than its speed allows (60 a second wanted, 100 ms each) must not
// take the whole page: scripts, timers, messages and the stop button have to get their turn in between.
//   node test/busy.mjs [--src <folder with another src/>]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serveSources } from './real/mine.mjs';
import { Project, chgv, onStart, forever } from './real/build.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const src = process.argv.includes('--src') ? path.resolve(process.argv[process.argv.indexOf('--src') + 1]) : null;
const { chromium } = createRequire(path.join(here, '../../../entry-vibe-coding/package.json'))('playwright');
const p = new Project('busy');
const y = p.variable('y', 0);
p.object('o', [onStart(forever([chgv(y, 1)]))]);
const project = p.json();
let failed = 0;
const ok = (cond, name, extra) => { if (!cond) failed++; console.log(cond ? '  ok  ' : '  FAIL', name, extra === undefined ? '' : JSON.stringify(extra)); };
const served = await serveSources();
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
const late = setTimeout(async () => { console.log('  FAIL the page does not answer any more'); await browser.close(); process.exit(1); }, 30000);
const page = await browser.newPage();
if (src) await page.route('**/src/*.js', (route) => { const f = path.join(src, path.basename(new URL(route.request().url()).pathname)); return route.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(f) }); });
await page.goto(`${served.base}/player.html?mode=js`);
await page.waitForFunction(() => window.openProject);
for (const turbo of [false, true]) {
    // the work's own frame is replaced by one of 100 ms, so that the test does not depend on the computer
    const r = await page.evaluate(async ({ project, turbo }) => {
        const p = await window.openProject(project);
        p.turbo = turbo;
        p.start();
        const tick = p.vm.tick;
        let frames = 0;
        p.vm.tick = function (...a) { const r = tick.apply(this, a); frames++; for (const t = performance.now() + 100; performance.now() < t;); return r; };
        const began = performance.now();
        const worst = { timer: 0, message: 0 };
        const line = new MessageChannel();
        let answered;
        line.port1.onmessage = () => answered();
        while (performance.now() - began < 3000) {
            let t = performance.now();
            await new Promise((r) => setTimeout(r, 0));
            worst.timer = Math.max(worst.timer, performance.now() - t);
            t = performance.now();
            await new Promise((r) => { answered = r; line.port2.postMessage(0); });
            worst.message = Math.max(worst.message, performance.now() - t);
        }
        const seconds = (performance.now() - began) / 1000;
        return { frames, share: +(frames * 0.1 / seconds).toFixed(2), timer: Math.round(worst.timer), message: Math.round(worst.message) };
    }, { project, turbo });
    ok(r.timer < 500 && r.message < 500, `${turbo ? 'turbo: ' : ''}timers and messages are answered`, r);
    ok(r.share > 0.85, `${turbo ? 'turbo: ' : ''}and the frames get nearly all of the time`, r.share);
    const t = Date.now();
    await page.locator('.ea-bar button').first().click();
    ok(await page.evaluate(() => !window.player.vm.running) && Date.now() - t < 2500, `${turbo ? 'turbo: ' : ''}the stop button works`, Date.now() - t);
}
clearTimeout(late);
await browser.close();
served.close?.();
console.log(failed ? `${failed} failed` : 'all well');
process.exit(failed ? 1 : 0);
