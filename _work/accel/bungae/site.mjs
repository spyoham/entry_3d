// The two extensions on the real site, with the site's popular works: does each start, how much of the main thread
// does a tick take, does it say something went wrong. No login; what would store a work's shared variables is answered here.
//   node bungae/compare.mjs --hooked <folder>            (bungae with counters, see compare.mjs)
//   node bungae/site.mjs --side bungae|js|entry --ext <folder> --ids id,id,... [--seconds 4] [--shots dir] [--out file.jsonl]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const side = opt('side', 'bungae');
const EXT = path.resolve(opt('ext', path.join(here, '../../../엔트리 가속기')));
const seconds = Number(opt('seconds', 4));
const shots = opt('shots', null);
if (shots) fs.mkdirSync(shots, { recursive: true });
const { chromium } = createRequire(path.join(here, '../../../entry-vibe-coding/package.json'))('playwright');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bungae-site-'));
const ctx = await chromium.launchPersistentContext(dir, { channel: 'chromium', headless: true, viewport: { width: 1400, height: 900 },
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
await ctx.route('**/graphql/UPDATE_VARIABLE', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: { updateVariable: { status: 'ok', result: true } } }) }));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function one(id) {
    const page = await ctx.newPage();
    const r = { side, id, problems: [] };
    page.on('console', (m) => { if (/번개.*(오류|실패)|엔트리 가속기/.test(m.text())) r.problems.push(m.text().slice(0, 160)); });
    try {
        await page.goto('https://playentry.org/project/' + id, { waitUntil: 'domcontentloaded' });
        let frame = page.mainFrame(); let read; let box;
        if (side === 'bungae') {
            for (let i = 0; ; i++) {
                frame = null;
                for (const f of page.frames()) if (await f.evaluate(() => !!window.__ctl && !!document.querySelector('#cv')).catch(() => false)) frame = f;
                if (frame) break;
                if (i > 100) throw new Error('bungae did not appear');
                await wait(200);
            }
            await wait(800);
            await frame.evaluate(() => document.querySelector('button[aria-label="시작하기"]').click());
            await frame.waitForFunction(() => window.__h.ticks > 0, null, { timeout: 20000 });
            box = await frame.locator('#cv').boundingBox();
            read = () => frame.evaluate(() => { const c = window.__ctl; return { ticks: window.__h.ticks, tickMs: window.__h.tickMs, drawMs: window.__h.drawMs, engine: c.engine, note: (c.skipped?.size ? 'skipped ' + [...c.skipped].join(',') : ''), threads: c.threads?.(), clones: c.ents?.() }; });
        } else {
            const ready = () => page.waitForFunction(() => { const b = document.querySelector('.ea-cover button'); return b && !b.hidden; }, null, { timeout: 30000 });
            await page.waitForSelector('.ea-player', { timeout: 30000 });
            await ready();
            if (await page.evaluate(() => document.querySelector('.ea-bar select').value) !== side) { await page.selectOption('.ea-bar select', side); await ready(); }
            await page.click('.ea-cover button');
            box = await page.locator('.ea-player canvas').first().boundingBox();
            read = () => page.evaluate(() => { const p = window.entryAccel.player; const { vm } = p; return { ticks: vm.frame, tickMs: 0, drawMs: 0, engine: vm.mode, note: [document.querySelector('.ea-msg')?.textContent, vm.unknown.length ? 'unknown ' + vm.unknown.map((u) => u[0]) : '', vm.errors[0]?.message].filter(Boolean).join(' | '), threads: vm.liveThreads(), clones: vm.displayList.length }; });
        }
        const cdp = await ctx.newCDPSession(page);
        await cdp.send('Performance.enable');
        const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
        await wait(1500);
        await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
        await wait(300);
        await page.keyboard.press('Space', { delay: 80 });
        await page.keyboard.down('ArrowRight');
        await wait(1200);
        const [m0, a] = [await metrics(), await read()];
        await wait(seconds * 1000);
        const [m1, b] = [await metrics(), await read()];
        await page.keyboard.up('ArrowRight');
        const took = m1.Timestamp - m0.Timestamp; const ticks = b.ticks - a.ticks;
        Object.assign(r, { tps: ticks / took, busy: (m1.TaskDuration - m0.TaskDuration) / took, script: (m1.ScriptDuration - m0.ScriptDuration) * 1000 / ticks, ms: (m1.TaskDuration - m0.TaskDuration) * 1000 / ticks, ...b, tickMs: (b.tickMs - a.tickMs) / ticks, drawMs: (b.drawMs - a.drawMs) / ticks });
        if (shots) await page.screenshot({ path: path.join(shots, `${id}.${side}.png`), clip: box }).catch(() => {});
    } catch (err) { r.error = String(err.message).split('\n')[0].slice(0, 200); } finally { await page.close().catch(() => {}); }
    r.problems = [...new Set(r.problems)].slice(0, 3);
    return r;
}
for (const id of opt('ids', '').split(',').filter(Boolean)) {
    const r = await one(id);
    console.log(side.padEnd(6), id, r.error ? 'ERROR ' + r.error : `${r.tps.toFixed(0)} ticks/s, main thread ${(r.busy * 100).toFixed(0)}% = ${r.ms.toFixed(2)} ms/tick (script ${r.script.toFixed(2)})${side === 'bungae' ? ` tick ${r.tickMs.toFixed(2)} draw ${r.drawMs.toFixed(2)}` : ''} threads ${r.threads} drawn ${r.clones} ${r.note}`, r.problems.join(' / '));
    if (opt('out', null)) fs.appendFileSync(opt('out'), JSON.stringify(r) + '\n');
}
await Promise.race([ctx.close(), wait(8000)]);
try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* still held */ }
process.exit(0);
