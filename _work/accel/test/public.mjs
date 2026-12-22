// Popular works of the site in the extension (built with build.mjs), mode 'js': does each load, run without
// an error, and does its WebAssembly module (src/wasm.js) start in the site's page?
//   node test/public.mjs [--count 16] [--from 0] [--seconds 4] [--save <folder>] [--ext <folder>]
// --save: writes the works as project JSON there, for `node test/wasm.mjs <folder>/*.json` (other people's
// works: keep them out of the repository). Nothing is stored on the site: the request that would write a
// work's shared variables is answered here.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const EXT = path.resolve(opt('ext', path.join(here, '../../../엔트리 가속기')));
const save = opt('save', null);
if (save) fs.mkdirSync(save, { recursive: true });
const { chromium } = createRequire(path.join(here, '../../../entry-vibe-coding/package.json'))('playwright');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'accel-public-'));
const ctx = await chromium.launchPersistentContext(dir, { channel: 'chromium', headless: true, viewport: { width: 1400, height: 900 },
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
let bad = 0;
try {
    await ctx.route('**/graphql/UPDATE_VARIABLE', (route) => route.fulfill({ status: 200, contentType: 'application/json',
        body: JSON.stringify({ data: { updateVariable: { status: 'ok', result: true } } }) }));
    const list = await ctx.newPage();
    await list.goto('https://playentry.org/project/list/popular', { waitUntil: 'domcontentloaded' });
    await list.waitForSelector('a[href^="/project/"]', { timeout: 60000 });
    await list.waitForTimeout(1500);
    const found = await list.evaluate(() => [...new Set([...document.querySelectorAll('a[href]')].map((a) => (a.getAttribute('href').match(/^\/project\/([0-9a-f]{24})/) ?? [])[1]).filter(Boolean))]);
    await list.close();
    const from = Number(opt('from', 0));
    const ids = found.slice(from, from + Number(opt('count', 16)));
    console.log(`${found.length} works on the page, ${ids.length} of them tried`);
    const one = async (id) => {
        const page = await ctx.newPage();
        const problems = [];
        page.on('pageerror', (e) => problems.push(e.message.slice(0, 120)));
        try {
            const ready = () => page.waitForFunction(() => { const b = document.querySelector('.ea-cover button'); return b && !b.hidden; }, null, { timeout: 60000 });
            await page.goto('https://playentry.org/project/' + id, { waitUntil: 'domcontentloaded' });
            await page.waitForSelector('.ea-player', { timeout: 60000 });
            await ready();
            if (await page.evaluate(() => document.querySelector('.ea-bar select').value) !== 'js') { await page.selectOption('.ea-bar select', 'js'); await ready(); }
            await page.click('.ea-cover button');
            await page.waitForTimeout(Number(opt('seconds', 4)) * 1000);
            const r = await page.evaluate((whole) => {
                const { player } = window.entryAccel;
                const { vm } = player;
                return { mode: vm.mode, frames: vm.frame, errors: vm.errors.map((e) => e.message).slice(0, 2), counts: vm.module?.counts ?? null, refused: vm.wasmError ? String(vm.wasmError) : null,
                    message: document.querySelector('.ea-msg')?.textContent ?? '', project: whole ? JSON.stringify(player.project) : null };
            }, Boolean(save));
            if (r.project) fs.writeFileSync(path.join(save, id + '.json'), r.project);
            const fine = r.mode === 'js' && r.frames > 20 && !r.refused && !r.errors.length;
            if (!fine) bad++;
            console.log(fine ? '  ok  ' : '  LOOK', id, `${r.frames} frames,`, r.counts ? `${r.counts.functions} functions and ${r.counts.loops} loops in the module` : 'nothing for a module',
                r.refused ?? '', r.errors.length ? 'errors: ' + r.errors.join(' | ') : '', r.message ? 'bar: ' + r.message : '', problems.length ? 'page: ' + problems[0] : '');
        } catch (err) { bad++; console.log('  LOOK', id, String(err.message).split('\n')[0]); } finally { await page.close(); }
    };
    const todo = [...ids];
    await Promise.all(Array.from({ length: 4 }, async () => { while (todo.length) await one(todo.shift()); }));
} finally { await ctx.close(); fs.rmSync(dir, { recursive: true, force: true }); }
console.log(bad ? `${bad} to look at` : 'all ok');
process.exit(bad ? 1 : 0);
