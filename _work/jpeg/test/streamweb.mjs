// Live pictures through the relay, in the browser: two pages with the accelerator's player and
// the whole work, and relay.mjs between them. What the sender "shows" is a drawing that moves
// (the browser's own window for choosing a screen cannot be worked from a test), handed to the
// runner in place of the screen.
//   node test/streamweb.mjs [work.ent] [--mode js|entry] [--headed] [--width 3] [--sio] [--auto]
// --auto: the work is built with the relay's address in it (build.mjs --server), and nobody types one
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { HERE } from './lib.mjs';
import { serveSources } from '../../accel/test/real/mine.mjs';
import { startRelay } from '../relay.mjs';
import { startServer } from '../server/server.mjs';
import { buildWork } from '../build.mjs';

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); return i < 0 ? def : args.splice(i, 2)[1]; };
const flag = (name) => { const i = args.indexOf('--' + name); if (i < 0) return false; args.splice(i, 1); return true; };
const mode = opt('mode', 'js');
const widthKey = opt('width', '3');
const headed = flag('headed');
const auto = flag('auto');
let work = args.find((a) => !a.startsWith('--')) ?? path.join(HERE, '..', 'jpeg.ent');
const shots = path.join(HERE, 'shots');
fs.mkdirSync(shots, { recursive: true });
let bad = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) bad++; };

// --sio: the socket.io server (server/) in place of the plain WebSocket relay
const sio = args.includes('--sio');
if (sio) args.splice(args.indexOf('--sio'), 1);
const relay = sio ? await startServer({ port: 0, host: '127.0.0.1' }) : await startRelay({ port: 0 });
const address = `${sio ? 'http' : 'ws'}://127.0.0.1:${relay.port}/test`;
if (auto) { work = path.join(HERE, '..', '.auto.ent'); buildWork(work, { server: address }); }
const room = () => relay.rooms.get(sio ? 'test' : '/test');
const people = () => (sio ? room()?.count : room()?.clients.size) ?? 0;
const require = createRequire(path.join(HERE, '../../../entry-vibe-coding/package.json'));
const { chromium } = require('playwright');
const served = await serveSources();
const browser = await chromium.launch({ headless: !headed, args: ['--enable-unsafe-swiftshader'] });
const context = await browser.newContext({ viewport: { width: 1100, height: 760 } });
const problems = [];

async function viewer(name) {
    const page = await context.newPage();
    page.on('pageerror', (e) => problems.push(`${name} pageerror: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error' && !/status of 404/.test(m.text())) problems.push(`${name} console: ${m.text().slice(0, 200)}`); });
    // the "screen": a 1920x1080 drawing with four coloured quarters and a bar that moves
    await page.addInitScript(() => {
        navigator.mediaDevices.getDisplayMedia = async (options) => {
            window.askedFor = options;
            const canvas = document.createElement('canvas');
            canvas.width = 1920;
            canvas.height = 1080;
            const g = canvas.getContext('2d');
            let n = 0;
            const draw = () => {
                g.fillStyle = '#c02020'; g.fillRect(0, 0, 960, 540);
                g.fillStyle = '#20a040'; g.fillRect(960, 0, 960, 540);
                g.fillStyle = '#2040c0'; g.fillRect(0, 540, 960, 540);
                g.fillStyle = '#e0e020'; g.fillRect(960, 540, 960, 540);
                g.fillStyle = '#ffffff'; g.fillRect((n * 16) % 1920, 500, 60, 80);
                g.font = '120px sans-serif'; g.fillText(String(n), 200, 300);
                n++;
            };
            draw();
            window.drawTimer = setInterval(draw, 33);
            return canvas.captureStream(30);
        };
    });
    await page.goto(`${served.base}/player.html?mode=${mode}`);
    await page.setInputFiles('#file', work);
    await page.waitForFunction(() => window.player && window.player.vm && !document.querySelector('.ea-cover button').hidden, null, { timeout: 120000 });
    await page.click('.ea-cover button');
    const v = {
        page, name,
        get: (names) => page.evaluate((names) => { const vm = window.player.vm; const o = {}; for (const n of names) o[n] = vm.globalGet[vm.model.globals.findIndex((x) => x.name === n)](); o.errors = vm.errors.map((e) => e.message); return o; }, names),
        until: (cond, timeout = 60000) => page.waitForFunction(`(() => { const vm = window.player.vm; const g = (n) => vm.globalGet[vm.model.globals.findIndex((x) => x.name === n)](); return ${cond}; })()`, null, { timeout }),
        key: async (k) => { await page.bringToFront(); await page.keyboard.press(k); },
        pixel: (x, y) => page.evaluate(({ x, y }) => { const s = window.player.vm.screen; const p = s.pixels[Math.floor(y * s.h) * s.w + Math.floor(x * s.w)]; return [(p >> 16) & 255, (p >> 8) & 255, p & 255, s.w, s.h]; }, { x, y }),
        // C, the address, and the runner's question whether to connect
        async connect(answer) {
            if (auto) {
                // (both pages asked when they started, before either was answered)
                await page.bringToFront();
                await page.locator('.ea-socket-yes').click({ timeout: 10000 });
                return address;
            }
            await v.key('KeyC');
            const box = page.locator('.ea-ask-box input');
            await box.waitFor({ timeout: 10000 });
            await box.click();
            await page.keyboard.type(address);
            await page.keyboard.press('Enter');
            if (answer === 'known') return '';
            const ask = page.locator('.ea-socket-ask');
            await ask.waitFor({ timeout: 10000 });
            const text = await ask.textContent();
            await page.locator(answer ? '.ea-socket-yes' : '.ea-socket-no').click();
            return text;
        },
    };
    await v.until(`g('uPhase') === 1 && g('uIdx') > 0`);
    return v;
}

try {
    const A = await viewer('sender');
    const B = await viewer('viewer');

    // ---- connecting: the viewer is asked, and "no" means no
    let asked = auto ? address : await B.connect(false);
    await B.page.waitForTimeout(400);
    let b = await B.get(['$SOCKET_STATE']);
    if (!auto) {
        check(asked.includes(address) && b.$SOCKET_STATE === 0 && relay.rooms.size === 0, 'the runner asks before it connects, and does not connect when the answer is no');
        await B.page.locator('.ea-stage').click({ position: { x: 20, y: 20 } });
    }
    await B.connect(true);
    await B.until(`g('$SOCKET_STATE') === 2`);
    // (the answer is kept for the address: the second page of the same site is not asked)
    await A.connect('known');
    await A.until(`g('$SOCKET_STATE') === 2`);
    if (!auto) check(await A.page.locator('.ea-socket-ask').count() === 0, 'an address that was allowed is not asked about again');
    else check(true, 'the work connects by itself once the viewer allows it: no address is typed');
    check(people() === 2, 'both are connected to the relay');
    await A.page.locator('.ea-stage').click({ position: { x: 20, y: 20 } });

    // ---- sending a tab
    if (widthKey !== '3') await A.key('Digit' + widthKey);
    await A.key('KeyY');
    await A.until(`g('$CAPTURE_STATE') === 2`);
    const hint = await A.page.evaluate(() => window.askedFor?.video?.displaySurface);
    await B.until(`g('uLive') === 1 && g('uIdx') > 8`);
    await B.page.waitForTimeout(4000);
    b = await B.get(['uFps', 'uMs', 'uIdx', 'uName', 'uWarn', 'sFrom']);
    const a = await A.get(['uFps', 'uMs', 'uLive', 'uName', '$CAPTURE_N']);
    const quarters = await Promise.all([[0.25, 0.25], [0.75, 0.25], [0.25, 0.85], [0.75, 0.85]].map(([x, y]) => B.pixel(x, y)));
    const near = (p, r, g2, b2) => Math.abs(p[0] - r) < 40 && Math.abs(p[1] - g2) < 40 && Math.abs(p[2] - b2) < 40;
    check(hint === 'browser' && near(quarters[0], 0xc0, 0x20, 0x20) && near(quarters[1], 0x20, 0xa0, 0x40) && near(quarters[2], 0x20, 0x40, 0xc0) && near(quarters[3], 0xe0, 0xe0, 0x20) && b.uWarn === 0 && b.errors.length === 0,
        `the viewer sees the sender's pictures: ${quarters[0][3]}x${quarters[0][4]}, ${Number(b.uFps).toFixed(1)} a second, ${b.uMs} ms a picture, "${b.uName}"`);
    check(a.uLive === 1 && a.errors.length === 0, `the sender sees them too: ${Number(a.uFps).toFixed(1)} a second, ${a.uMs} ms a picture`);
    const size = room().bytes.length;
    console.log(`     a picture is ${(size / 1024).toFixed(0)} KB`);
    await B.page.bringToFront();
    await B.page.waitForTimeout(600);
    await B.page.locator('.ea-player').screenshot({ path: path.join(shots, `stream.${mode}.png`) });

    // (that the pictures go on while the sender's page is not seen: test/capture.mjs, with the real screen capture)

    // ---- somebody the viewer does not follow
    await B.page.evaluate(() => { const vm = window.player.vm; vm.globalSet[vm.model.globals.findIndex((x) => x.name === 'SENDER')]('somebody else'); });
    await B.page.waitForTimeout(500);
    const i0 = (await B.get(['uIdx'])).uIdx;
    await B.page.waitForTimeout(1500);
    const i1 = (await B.get(['uIdx'])).uIdx;
    check(i1 === i0, 'pictures of a sender the viewer does not follow are not shown');
    await B.page.evaluate(() => { const vm = window.player.vm; vm.globalSet[vm.model.globals.findIndex((x) => x.name === 'SENDER')]('코딩재미있어'); });
    await B.until(`g('uIdx') > ${i1 + 3}`);

    // ---- R: back to the sample, and the live pictures stay away until V
    await B.key('KeyR');
    await B.until(`g('uLive') === 0 && g('uName') === '예제' && g('uPhase') === 1 && g('uCount') === 30`);
    await B.page.waitForTimeout(1500);
    b = await B.get(['uLive', 'sWatch', 'uName']);
    check(b.uLive === 0 && b.sWatch === 0, 'R goes back to the sample and the live pictures stay away');
    await B.key('KeyV');
    await B.until(`g('uLive') === 1`);

    // ---- the end
    await A.key('KeyY');
    await A.until(`g('$CAPTURE_STATE') === 0 && g('sCast') === 0`);
    await B.until(`g('sFrom') === ' '`);
    b = await B.get(['nNote']);
    check(String(b.nNote).includes('끝'), `the viewer is told that it ended: "${b.nNote}"`);
    await A.key('KeyC');
    await A.until(`g('$SOCKET_STATE') === 0`);
    await A.page.waitForTimeout(300);
    check(people() === 1, 'C again disconnects');
    check(problems.length === 0, `no errors on the pages${problems.length ? ': ' + problems.slice(0, 3).join(' | ') : ''}`);
} catch (err) {
    console.log('FAIL', err.message.split('\n')[0], problems.slice(0, 3).join(' | '));
    for (const p of context.pages()) await p.locator('body').screenshot({ path: path.join(shots, `stream-failed-${context.pages().indexOf(p)}.png`) }).catch(() => {});
    bad++;
}
await browser.close();
served.close();
relay.close();
if (auto) fs.rmSync(work, { force: true });
process.exit(bad ? 1 : 0);
