// The real thing, in a browser window that is seen (it cannot be done headless): the sender's
// work captures another tab with the browser's own screen capture (the tab is chosen by its
// title, by a switch of Chromium's, in place of the viewer's click), that tab comes to the front,
// so the sender's page is hidden, and a viewer in a second window watches.
//   node test/capture.mjs [work.ent] [--mode js|entry] [--width 3] [--seconds 6] [--sio]
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { HERE } from './lib.mjs';
import { serveSources } from '../../accel/test/real/mine.mjs';
import { startRelay } from '../relay.mjs';
import { startServer } from '../server/server.mjs';

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); return i < 0 ? def : args.splice(i, 2)[1]; };
const mode = opt('mode', 'js');
const widthKey = opt('width', '3');
const seconds = Number(opt('seconds', 6));
const work = args.find((a) => !a.startsWith('--')) ?? path.join(HERE, '..', 'jpeg.ent');
const shots = path.join(HERE, 'shots');
fs.mkdirSync(shots, { recursive: true });
let bad = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) bad++; };

// what is shown: a page that moves (in place of a video site)
const SOURCE = `<!doctype html><meta charset="utf-8"><title>JPEGLOADER-SOURCE</title><style>html,body{margin:0;height:100%;overflow:hidden;background:#102040}canvas{width:100%;height:100%;display:block}</style>
<canvas id="c" width="1920" height="1080"></canvas><script>
const g = document.getElementById('c').getContext('2d'); let n = 0;
function draw(t) { n++;
  const grad = g.createLinearGradient(0, 0, 1920, 1080); grad.addColorStop(0, 'hsl(' + (n % 360) + ',70%,45%)'); grad.addColorStop(1, 'hsl(' + ((n + 120) % 360) + ',70%,25%)');
  g.fillStyle = grad; g.fillRect(0, 0, 1920, 1080);
  for (let i = 0; i < 40; i++) { g.fillStyle = 'hsla(' + (i * 9) + ',90%,60%,0.8)'; g.beginPath(); g.arc(960 + Math.cos(n / 40 + i) * (200 + i * 15), 540 + Math.sin(n / 31 + i * 1.3) * (120 + i * 9), 30 + i, 0, 7); g.fill(); }
  g.fillStyle = '#fff'; g.font = 'bold 160px sans-serif'; g.fillText('frame ' + n, 120, 220);
  requestAnimationFrame(draw); }
requestAnimationFrame(draw);
</script>`;
const source = http.createServer((req, res) => { res.writeHead(200, { 'content-type': 'text/html' }); res.end(SOURCE); });
await new Promise((r) => source.listen(0, '127.0.0.1', r));

// --sio: the socket.io server (server/) in place of the plain WebSocket relay
const sio = args.includes('--sio');
if (sio) args.splice(args.indexOf('--sio'), 1);
const relay = sio ? await startServer({ port: 0, host: '127.0.0.1' }) : await startRelay({ port: 0 });
const address = `${sio ? 'http' : 'ws'}://127.0.0.1:${relay.port}/test`;
const room = () => relay.rooms.get(sio ? 'test' : '/test');
const people = () => (sio ? room()?.count : room()?.clients.size) ?? 0;
const require = createRequire(path.join(HERE, '../../../entry-vibe-coding/package.json'));
const { chromium } = require('playwright');
const served = await serveSources();
// (playwright's own switches keep pages that are not seen running as if they were: here they must not)
const browser = await chromium.launch({ headless: false, args: ['--auto-select-tab-capture-source-by-title=JPEGLOADER-SOURCE', '--window-size=1300,900'],
    ignoreDefaultArgs: ['--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling'] });
const problems = [];

async function viewer(context, name) {
    const page = await context.newPage();
    page.on('pageerror', (e) => problems.push(`${name} pageerror: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error' && !/status of 404/.test(m.text())) problems.push(`${name} console: ${m.text().slice(0, 200)}`); });
    await page.goto(`${served.base}/player.html?mode=${mode}`);
    await page.setInputFiles('#file', work);
    await page.waitForFunction(() => window.player && window.player.vm && !document.querySelector('.ea-cover button').hidden, null, { timeout: 120000 });
    await page.click('.ea-cover button');
    const v = {
        page,
        get: (names) => page.evaluate((names) => { const vm = window.player.vm; const o = {}; for (const n of names) o[n] = vm.globalGet[vm.model.globals.findIndex((x) => x.name === n)](); o.errors = vm.errors.map((e) => e.message); o.frame = vm.frame; o.visible = document.visibilityState; return o; }, names),
        until: (cond, timeout = 60000) => page.waitForFunction(`(() => { const vm = window.player.vm; const g = (n) => vm.globalGet[vm.model.globals.findIndex((x) => x.name === n)](); return ${cond}; })()`, null, { timeout, polling: 200 }),
        async connect() {
            await page.bringToFront();
            await page.keyboard.press('KeyC');
            const box = page.locator('.ea-ask-box input');
            await box.waitFor({ timeout: 10000 });
            await box.click();
            await page.keyboard.type(address);
            await page.keyboard.press('Enter');
            await page.locator('.ea-socket-yes').click({ timeout: 10000 });
            await v.until(`g('$SOCKET_STATE') === 2`);
            await page.locator('.ea-stage').click({ position: { x: 20, y: 20 } });
        },
    };
    await v.until(`g('uPhase') === 1 && g('uIdx') > 0`);
    return v;
}

try {
    const first = await browser.newContext({ viewport: null });
    const second = await browser.newContext({ viewport: null });
    const B = await viewer(second, 'viewer');
    await B.connect();
    const shown = await first.newPage();
    await shown.goto(`http://127.0.0.1:${source.address().port}/`);
    const A = await viewer(first, 'sender');
    await A.connect();
    if (widthKey !== '3') await A.page.keyboard.press('Digit' + widthKey);
    await A.page.keyboard.press('KeyY');
    await A.until(`g('$CAPTURE_STATE') === 2`, 20000);
    check(true, 'the browser hands the chosen tab to the work');
    // the tab that is shown in front: the sender's page is behind it (playwright keeps telling a page that it is seen, so this does not show what a hidden page does)
    await shown.bringToFront();
    await B.page.bringToFront();
    await B.until(`g('uLive') === 1 && g('uIdx') > 5`, 20000);
    await B.page.waitForTimeout(1500);
    const a0 = await A.get(['$CAPTURE_N']);
    const b0 = await B.get(['uIdx']);
    const t0 = Date.now();
    await B.page.waitForTimeout(seconds * 1000);
    const a1 = await A.get(['$CAPTURE_N']);
    const b1 = await B.get(['uIdx', 'uFps', 'uMs', 'uWarn', 'uW0']);
    const s = (Date.now() - t0) / 1000;
    const size = await B.page.evaluate(() => [window.player.vm.screen.w, window.player.vm.screen.h]);
    const kb = room().bytes.length / 1024;
    console.log(`     the sender's page: ${a1.visible}, its work ran ${((a1.frame - a0.frame) / s).toFixed(0)} frames a second meanwhile`);
    check(b1.uIdx - b0.uIdx >= seconds * 5 && b1.errors.length === 0 && b1.uWarn === 0,
        `the viewer watches the tab: ${size.join('x')}, ${((b1.uIdx - b0.uIdx) / s).toFixed(1)} pictures a second, ${b1.uMs} ms to decode one, ${kb.toFixed(0)} KB a picture [${mode}]`);
    await B.page.locator('.ea-player').screenshot({ path: path.join(shots, `capture.${mode}.png`) });
    check(problems.length === 0, `no errors on the pages${problems.length ? ': ' + problems.slice(0, 3).join(' | ') : ''}`);
} catch (err) {
    console.log('FAIL', err.message.split('\n')[0], problems.slice(0, 3).join(' | '));
    bad++;
}
await browser.close();
served.close();
relay.close();
source.close();
process.exit(bad ? 1 : 0);
