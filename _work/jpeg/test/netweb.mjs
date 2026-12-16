// Sending and receiving in the browser: two pages with the accelerator's player and the whole
// work, their real-time sockets carried to a stand-in for Entry's server (nothing goes to Entry).
//   node test/netweb.mjs [work.ent] [--mode js|entry] [--headed]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { HERE, DATA } from './lib.mjs';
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
const server = new CvServer(project.variables.filter((v) => v.isRealTime).map((v) => (v.variableType === 'list' ? { id: v.id, variableType: 'list', array: [] } : { id: v.id, variableType: v.variableType, value: v.value })));
const require = createRequire(path.join(HERE, '../../../entry-vibe-coding/package.json'));
const { chromium } = require('playwright');
const served = await serveSources();
const browser = await chromium.launch({ headless: !headed, args: ['--enable-unsafe-swiftshader'] });
const context = await browser.newContext({ viewport: { width: 1100, height: 760 } });
await context.routeWebSocket(/\/cv\//, (ws) => {
    const conn = { send: (text) => { try { ws.send(text); } catch { /* closed */ } }, close: () => { try { ws.close(); } catch { /* closed */ } }, receive: null, closed: null };
    ws.onMessage((message) => conn.receive?.(typeof message === 'string' ? message : message.toString()));
    ws.onClose(() => conn.closed?.());
    server.accept(conn);
});
const problems = [];
const b64 = fs.readFileSync(work).toString('base64');

async function viewer(nickname) {
    const page = await context.newPage();
    page.on('pageerror', (e) => problems.push(`${nickname} pageerror: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error' && !/status of 404/.test(m.text())) problems.push(`${nickname} console: ${m.text().slice(0, 200)}`); });
    await page.goto(`${served.base}/player.html`);
    // what player.html does with a work file, with a viewer's name and a real-time server besides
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
        until: (cond, timeout = 120000) => page.waitForFunction(`(() => { const vm = window.player.vm; const g = (n) => vm.globalGet[vm.model.globals.findIndex((x) => x.name === n)](); return ${cond}; })()`, null, { timeout }),
        // the bytes the work holds, as a hash
        hash: async () => crypto.createHash('sha1').update(Buffer.from(await page.evaluate(() => { const vm = window.player.vm; const D = vm.lists[vm.model.lists.findIndex((x) => x.name === 'D')]; let s = ''; for (let i = 0; i < D.length; i += 8192) s += String.fromCharCode(...D.slice(i, i + 8192)); return btoa(s); }), 'base64')).digest('hex'),
        key: async (k) => { await page.bringToFront(); await page.keyboard.press(k); },
    };
    await v.until(`g('uPhase') === 1 && g('uIdx') > 0`);
    return v;
}
const sha = (file) => crypto.createHash('sha1').update(fs.readFileSync(file)).digest('hex');

try {
    const A = await viewer('코딩재미있어');
    const B = await viewer('viewer');
    const live = await Promise.all([A, B].map((v) => v.page.evaluate(() => window.player.link?.state)));
    check(live.every((s) => s === 'online'), `both viewers are joined to the server (${live.join(', ')})`);

    // ---- the sender sends the sample film
    const sample = path.join(DATA, 'sample.mjpeg');
    let t0 = Date.now();
    await A.key('KeyS');
    await B.until(`g('nRxDone') !== 0 && g('uPhase') === 1 && g('nRxReady') === 0 && g('uCount') === 30`, 300000);
    const seconds = (Date.now() - t0) / 1000;
    await A.until(`g('nTx') === 0 || g('nTx') === 5`);
    const b1 = await B.get(['uName', 'uCount', 'nNote', 'uW0', 'uH0']);
    const items = [...server.lists.values()][0].array.length;
    check(await B.hash() === await A.hash() && b1.uCount === 30 && b1.errors.length === 0,
        `the film reaches the other viewer whole: ${(fs.statSync(sample).size / 1048576).toFixed(2)} MB in ${items} items, ${seconds.toFixed(1)} s (${(fs.statSync(sample).size / 1024 / seconds).toFixed(0)} KB/s), "${b1.nNote}"`);
    await B.page.bringToFront();
    await B.page.waitForTimeout(700);
    await B.page.locator('.ea-player').screenshot({ path: path.join(shots, `net-received.${mode}.png`) });

    // ---- the other viewer cannot send; then makes itself the sender with N
    const still = path.join(DATA, 'a420_q2.jpg');
    await B.page.locator('.ea-stage input[type=file]').setInputFiles(still);
    await B.until(`g('uName') === 'a420_q2.jpg' && g('uPhase') === 1 && g('uIdx') > 0`);
    const before = server.log.length;
    await B.key('KeyS');
    await B.page.waitForTimeout(500);
    const b2 = await B.get(['nTx', 'nNote']);
    check(server.log.length === before && b2.nTx === 0, `a viewer who is not the sender sends nothing: "${b2.nNote}"`);
    await B.key('KeyN');
    const box = B.page.locator('.ea-ask-box input');
    await box.waitFor({ timeout: 10000 });
    await B.page.locator('.ea-player').screenshot({ path: path.join(shots, `net-ask.${mode}.png`) });
    await box.click();
    // (its letters are keys of the work as well: r is "the sample again", o opens a file)
    await B.page.keyboard.type('viewer');
    await B.page.keyboard.press('Enter');
    await B.until(`g('SENDER') === 'viewer' && g('nAsk') === 0`);
    const b3 = await B.get(['uName', 'uPhase']);
    check(b3.uName === 'a420_q2.jpg' && b3.uPhase === 1, 'the name typed for the sender does not work the keys');
    t0 = Date.now();
    await B.page.locator('.ea-stage').click({ position: { x: 20, y: 20 } });
    await B.key('KeyS');
    await B.until(`g('nTx') === 0 && g('nTxSent') > 0`, 120000);
    const sent = (Date.now() - t0) / 1000;
    const left = [...server.lists.values()][0].array.length;
    await A.page.waitForTimeout(1500);
    const a1 = await A.get(['uName', 'SENDER']);
    check(a1.uName === '예제', `what another name sends is not taken by a viewer who follows ${a1.SENDER} (${sent.toFixed(1)} s to send it and to take the film away; ${left} items are left)`);

    // ---- the first viewer follows the new sender: what is in the list is taken at once
    await A.key('KeyN');
    const boxA = A.page.locator('.ea-ask-box input');
    await boxA.waitFor({ timeout: 10000 });
    await boxA.click();
    await A.page.keyboard.type('viewer');
    await A.page.keyboard.press('Enter');
    await A.until(`g('uName') === 'a420_q2.jpg' && g('uPhase') === 1 && g('uIdx') > 0`, 60000);
    const a2 = await A.get(['uStill', 'uW0', 'uH0', 'nNote']);
    check(await A.hash() === sha(still) && a2.uStill === 1 && a2.uW0 === 1920, `after changing the sender with N the photograph is received: ${a2.uW0}x${a2.uH0}, "${a2.nNote}"`);
    await A.page.bringToFront();
    await A.page.waitForTimeout(500);
    await A.page.locator('.ea-player').screenshot({ path: path.join(shots, `net-still.${mode}.png`) });
    check(problems.length === 0, `no errors on the pages${problems.length ? ': ' + problems.slice(0, 3).join(' | ') : ''}`);
} catch (err) {
    console.log('FAIL', err.message.split('\n')[0], problems.slice(0, 3).join(' | '));
    bad++;
}
await browser.close();
served.close();
process.exit(bad ? 1 : 0);
