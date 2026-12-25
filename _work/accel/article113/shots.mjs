// The two pictures the 1.13 write-up needs besides Glass City's own: the example of a $GPU function running in the
// player page (real graphics card), and the extension's settings window as it is now.
// Writes shots/gpu.png, shots/popup.png and shots/shots.json (what the page said while the first was taken).
//   node article113/shots.mjs
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serveSources } from '../test/real/mine.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..', '..', '..');
const out = path.join(here, 'shots');
fs.mkdirSync(out, { recursive: true });
const { chromium } = createRequire(path.join(root, 'entry-vibe-coding/package.json'))('playwright');
const stats = {};
const browser = await chromium.launch({ headless: true, channel: 'chromium', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });

// ---- the example ----
const served = await serveSources();
{
    const page = await browser.newPage({ viewport: { width: 1000, height: 720 }, deviceScaleFactor: 1.5 });
    page.on('pageerror', (e) => console.log('   error', e.message));
    await page.goto(`${served.base}/player.html?mode=js`);
    await page.setInputFiles('#file', path.join(here, '..', 'gpu', 'GPU 예제.ent'));
    await page.waitForFunction(() => window.player?.vm && !document.querySelector('.ea-cover button').hidden, null, { timeout: 60000 });
    await page.click('.ea-cover button');
    await page.waitForFunction(() => player.vm.gpu?.report()?.state === 2, null, { timeout: 60000 });
    await page.waitForTimeout(6000);
    stats.gpu = await page.evaluate(() => {
        const i = document.querySelector('.ea-info'), text = i.textContent;
        Object.defineProperty(i, 'textContent', { get: () => text, set() {} });
        return { info: text, title: i.title, errors: player.vm.errors.map((e) => e.message) };
    });
    await page.locator('.ea-player').screenshot({ path: path.join(out, 'gpu.png') });
    await page.close();
}
served.close?.();

// ---- the settings window: the extension's own files, with a stand-in for the extension's storage ----
const ext = path.join(root, '엔트리 가속기');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.json': 'application/json' };
const server = http.createServer((q, r) => {
    const f = path.join(ext, decodeURIComponent(new URL(q.url, 'http://x').pathname));
    if (!f.startsWith(ext) || !fs.existsSync(f)) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' }); r.end(fs.readFileSync(f));
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
{
    const page = await browser.newPage({ viewport: { width: 330, height: 900 }, deviceScaleFactor: 2 });
    page.on('pageerror', (e) => console.log('   popup error', e.message));
    await page.addInitScript(() => { globalThis.chrome = { storage: { local: { get: async (d) => ({ ...d, mode: 'js' }), set: async () => {} }, onChanged: { addListener() {} } }, tabs: { create() {}, query: async () => [] }, runtime: { getURL: (u) => u, sendMessage: async () => {}, onMessage: { addListener() {} } } }; });
    await page.goto(`http://127.0.0.1:${server.address().port}/popup.html`);
    await page.waitForFunction(() => document.querySelector('input[name=mode]:checked'));
    await page.waitForTimeout(500);
    await page.locator('body').screenshot({ path: path.join(out, 'popup.png') });
    stats.popup = await page.evaluate(() => {
        const b = document.body.getBoundingClientRect();
        const at = (el) => { const r = el.closest('label, fieldset').getBoundingClientRect(); return { x: r.x - b.x, y: r.y - b.y, w: r.width, h: r.height }; };
        return { w: b.width, h: b.height, mode: at(document.querySelector('input[name=mode][value=js]')), threads: at(document.getElementById('threads')), webgl: at(document.getElementById('webgl')), saves: at(document.getElementById('saves')) };
    });
    await page.close();
}
server.close();
await browser.close();
fs.writeFileSync(path.join(out, 'shots.json'), JSON.stringify(stats, null, 1) + '\n');
console.log(JSON.stringify(stats, null, 1));
process.exit(0);
