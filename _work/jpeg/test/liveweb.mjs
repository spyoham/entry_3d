// Live pictures without a relay, in the browser: two pages with the accelerator's player and the
// whole work, their real-time sockets carried to a stand-in for Entry's server (nothing goes to
// Entry). The sender presses Y and nothing else; the viewer does nothing. What the sender
// "shows" is a drawing that moves, handed to the runner in place of the screen.
//   node test/liveweb.mjs [work.ent] [--mode js|entry] [--headed]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { HERE } from './lib.mjs';
import { serveSources } from '../../accel/test/real/mine.mjs';
import { CvServer } from '../../accel/test/cvserver.mjs';
import { readEnt } from '../../accel/src/ent.js';

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); return i < 0 ? def : args.splice(i, 2)[1]; };
const flag = (name) => { const i = args.indexOf('--' + name); if (i < 0) return false; args.splice(i, 1); return true; };
const mode = opt('mode', 'js');
const headed = flag('headed');
const work = args[0] ?? path.join(HERE, '..', 'jpeg.ent');
const shots = path.join(HERE, 'shots');
fs.mkdirSync(shots, { recursive: true });
let bad = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) bad++; };

const { project } = await readEnt(new Uint8Array(fs.readFileSync(work)));
const shared = project.variables.filter((v) => v.isRealTime);
const server = new CvServer(shared.map((v) => (v.variableType === 'list' ? { id: v.id, variableType: 'list', array: [] } : { id: v.id, variableType: v.variableType, value: v.value })));
const require = createRequire(path.join(HERE, '../../../entry-vibe-coding/package.json'));
const { chromium } = require('playwright');
const served = await serveSources();
const browser = await chromium.launch({ headless: !headed, args: ['--enable-unsafe-swiftshader'] });
const context = await browser.newContext({ viewport: { width: 1100, height: 760 } });
let wire = 0; // characters the pages sent to the server
await context.routeWebSocket(/\/cv\//, (ws) => {
    const conn = { send: (text) => { try { ws.send(text); } catch { /* closed */ } }, close: () => { try { ws.close(); } catch { /* closed */ } }, receive: null, closed: null };
    ws.onMessage((message) => { const text = typeof message === 'string' ? message : message.toString(); wire += text.length; conn.receive?.(text); });
    ws.onClose(() => conn.closed?.());
    server.accept(conn);
});
const problems = [];
const b64 = fs.readFileSync(work).toString('base64');

async function viewer(nickname) {
    const page = await context.newPage();
    page.on('pageerror', (e) => problems.push(`${nickname} pageerror: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error' && !/status of 404/.test(m.text())) problems.push(`${nickname} console: ${m.text().slice(0, 200)}`); });
    await page.addInitScript(() => {
        navigator.mediaDevices.getDisplayMedia = async () => {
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
            setInterval(draw, 33);
            return canvas.captureStream(30);
        };
    });
    await page.goto(`${served.base}/player.html`);
    await page.evaluate(async ({ b64, mode, nickname }) => {
        const { Player } = await import(location.origin + '/src/player.js');
        const { readEnt, findAsset } = await import(location.origin + '/src/ent.js');
        const { project, files } = await readEnt(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)));
        const holder = document.getElementById('player');
        holder.hidden = false;
        document.getElementById('drop').hidden = true;
        const player = new Player(holder, { mode, user: { id: nickname, nickname }, cloud: { serverInfo: async () => ({ url: 'https://cv.test', query: 'room' }) } });
        window.player = player;
        await player.load(project, (asset, kind) => { const hit = findAsset(files, asset, kind); return hit ? new Blob([hit.bytes], { type: 'image/png' }) : null; });
    }, { b64, mode, nickname });
    await page.waitForFunction(() => !document.querySelector('.ea-cover button').hidden, null, { timeout: 60000 });
    await page.click('.ea-cover button');
    const v = {
        page, nickname,
        get: (names) => page.evaluate((names) => { const vm = window.player.vm; const o = {}; for (const n of names) o[n] = vm.globalGet[vm.model.globals.findIndex((x) => x.name === n)](); o.errors = vm.errors.map((e) => e.message); return o; }, names),
        until: (cond, timeout = 60000) => page.waitForFunction(`(() => { const vm = window.player.vm; const g = (n) => vm.globalGet[vm.model.globals.findIndex((x) => x.name === n)](); return ${cond}; })()`, null, { timeout }),
        key: async (k) => { await page.bringToFront(); await page.keyboard.press(k); },
        pixel: (x, y) => page.evaluate(({ x, y }) => { const s = window.player.vm.screen; const p = s.pixels[Math.floor(y * s.h) * s.w + Math.floor(x * s.w)]; return [(p >> 16) & 255, (p >> 8) & 255, p & 255, s.w, s.h]; }, { x, y }),
    };
    await v.until(`g('uPhase') === 1 && g('uIdx') > 0`);
    return v;
}

try {
    const A = await viewer('코딩재미있어');
    const B = await viewer('viewer');

    // ---- Y, and nothing else
    await A.key('KeyY');
    await A.until(`g('$CAPTURE_STATE') === 2`);
    await B.until(`g('uLive') === 1 && g('uIdx') > 5`);
    const w0 = wire, i0 = (await B.get(['uIdx'])).uIdx, t0 = Date.now();
    await B.page.waitForTimeout(6000);
    let b = await B.get(['uFps', 'uMs', 'uIdx', 'uName', 'uWarn', 'lFrom']);
    const seconds = (Date.now() - t0) / 1000;
    let a = await A.get(['uLive', 'lQ', '$CAPTURE_W', 'sVia', '$SOCKET_STATE']);
    const quarters = await Promise.all([[0.25, 0.25], [0.75, 0.25], [0.25, 0.85], [0.75, 0.85]].map(([x, y]) => B.pixel(x, y)));
    const near = (p, r, g2, b2) => Math.abs(p[0] - r) < 50 && Math.abs(p[1] - g2) < 50 && Math.abs(p[2] - b2) < 50;
    check(a.sVia === 2 && a.$SOCKET_STATE === 0 && near(quarters[0], 0xc0, 0x20, 0x20) && near(quarters[1], 0x20, 0xa0, 0x40) && near(quarters[2], 0x20, 0x40, 0xc0) && near(quarters[3], 0xe0, 0xe0, 0x20) && b.uWarn === 0 && b.errors.length === 0,
        `without a relay the viewer sees the sender's pictures: ${quarters[0][3]}x${quarters[0][4]}, ${((b.uIdx - i0) / seconds).toFixed(1)} a second, ${b.uMs} ms a picture, "${b.uName}"`);
    console.log(`     ${((wire - w0) / seconds / 1024).toFixed(0)} KB of text a second to the server, quality ${a.lQ}`);
    check(a.uLive === 1 && a.errors.length === 0, 'the sender sees them too');
    await B.page.bringToFront();
    await B.page.waitForTimeout(600);
    await B.page.locator('.ea-player').screenshot({ path: path.join(shots, `live.${mode}.png`) });

    // ---- a size
    await A.key('Digit4');
    await B.until(`(() => { const s = window.player.vm.screen; return s.w === 960; })()`);
    check(true, 'the key 4 makes them 960 wide');
    await A.key('Digit2');

    // ---- somebody the viewer does not follow
    await B.page.evaluate(() => { const vm = window.player.vm; vm.globalSet[vm.model.globals.findIndex((x) => x.name === 'SENDER')]('somebody else'); });
    await B.page.waitForTimeout(500);
    const i1 = (await B.get(['uIdx'])).uIdx;
    await B.page.waitForTimeout(1500);
    check((await B.get(['uIdx'])).uIdx === i1, 'pictures of a sender the viewer does not follow are not shown');
    await B.page.evaluate(() => { const vm = window.player.vm; vm.globalSet[vm.model.globals.findIndex((x) => x.name === 'SENDER')]('코딩재미있어'); });
    await B.until(`g('uIdx') > ${i1 + 3}`);

    // ---- who comes later sees it as well
    const C = await viewer('late');
    await C.until(`g('uLive') === 1 && g('uIdx') > 3`);
    check(true, 'a viewer who comes later sees them too');

    // ---- the end
    await A.key('KeyY');
    await A.until(`g('$CAPTURE_STATE') === 0 && g('sCast') === 0`);
    await B.until(`g('lFrom') === ' '`);
    b = await B.get(['nNote']);
    check(String(b.nNote).includes('끝'), `the viewer is told that it ended: "${b.nNote}"`);
    check(problems.length === 0, `no errors on the pages${problems.length ? ': ' + problems.slice(0, 3).join(' | ') : ''}`);
} catch (err) {
    console.log('FAIL', err.message.split('\n')[0], problems.slice(0, 3).join(' | '));
    for (const p of context.pages()) await p.locator('body').screenshot({ path: path.join(shots, `live-failed-${context.pages().indexOf(p)}.png`) }).catch(() => {});
    bad++;
}
await browser.close();
served.close();
process.exit(bad ? 1 : 0);
