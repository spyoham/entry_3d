// The extension on the real site: loads 엔트리 가속기/ into Chromium, opens a public work of
// playentry.org (no login, nothing is saved or sent besides what the site's own page asks for) and
// checks that the work's player was replaced and runs.
//   node test/ext.mjs [--id <work id>] [--seconds 4] [--mode js] [--cloud] [--ext <folder>]
// --ext: another folder with the extension (the store's zip, unpacked) in place of 엔트리 가속기/.
// --cloud: the work has real-time variables; checks what the accelerator does about them for a
// viewer who is not signed in (Entry's server turns such a viewer away, so the work runs alone).
// The request that stores a work's shared variables when it stops is never let through: it is
// answered here, so that the test writes nothing into anybody's work.
// --played: the same work once more with its connection to the real-time server answered by the
// stand-in of test/cvserver.mjs instead (nothing of it reaches Entry's server): the extension on
// the real page while it is connected.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const EXT = process.argv.includes('--ext') ? path.resolve(process.argv[process.argv.indexOf('--ext') + 1]) : path.resolve(here, '../../../엔트리 가속기');
const require = createRequire(path.join(here, '../../../entry-vibe-coding/package.json'));
const { chromium } = require('playwright');
const shots = path.join(here, 'shots');
fs.mkdirSync(shots, { recursive: true });

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'accel-ext-'));
const ctx = await chromium.launchPersistentContext(dir, { channel: 'chromium', headless: true, viewport: { width: 1400, height: 900 },
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
let failed = 0;
const ok = (cond, name, extra) => { if (!cond) failed++; console.log(cond ? '  ok  ' : '  FAIL', name, extra !== undefined ? JSON.stringify(extra).slice(0, 400) : ''); };
try {
    const page = await ctx.newPage();
    const problems = [];
    page.on('pageerror', (e) => problems.push(e.message));
    page.on('console', (m) => { if (/엔트리 가속기/.test(m.text())) problems.push(m.text().slice(0, 300)); });
    let id = opt('id', null);
    if (!id) {
        await page.goto('https://playentry.org/project/list/popular', { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('a[href^="/project/"]', { timeout: 60000 });
        await page.waitForTimeout(1500);
        const ids = await page.evaluate(() => [...new Set([...document.querySelectorAll('a[href]')].map((a) => (a.getAttribute('href').match(/^\/project\/([0-9a-f]{24})/) ?? [])[1]).filter(Boolean))]);
        id = ids[Number(opt('nth', 0))];
    }
    console.log('work', id);
    const cloud = { asked: 0, sockets: [], saves: [] };
    await ctx.route('**/graphql/UPDATE_VARIABLE', async (route) => {
        cloud.saves.push(route.request().postData());
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: { updateVariable: { status: 'ok', result: true } } }) });
    });
    // (the site's own player may have asked as well before it was replaced: only the page's requests are the accelerator's)
    page.on('request', (r) => { if (r.url().includes('/graphql/GET_CLOUD_SERVER_INFO') && r.frame() === page.mainFrame()) cloud.asked++; });
    page.on('websocket', (ws) => {
        if (!ws.url().includes('/cv/')) return;
        const s = { url: ws.url().replace(/q=[^&]*/, 'q=<token>'), received: [], sent: 0, closed: false };
        cloud.sockets.push(s);
        ws.on('framereceived', (f) => s.received.push(String(f.payload).slice(0, 2)));
        ws.on('framesent', () => { s.sent++; });
        ws.on('close', () => { s.closed = true; });
    });
    const mode = opt('mode', null);
    if (mode) {
        // the settings are the extension's own storage: set them from its service-worker-less popup page
        const [worker] = ctx.serviceWorkers();
        void worker;
    }
    await page.goto('https://playentry.org/project/' + id, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.ea-player', { timeout: 60000 });
    ok(true, 'the player frame was replaced');
    await page.waitForFunction(() => { const b = document.querySelector('.ea-cover button'); return b && !b.hidden; }, null, { timeout: 120000 }).catch(() => {});
    const ready = await page.evaluate(() => ({
        button: document.querySelector('.ea-cover button') ? !document.querySelector('.ea-cover button').hidden : false,
        cover: document.querySelector('.ea-cover > div')?.textContent,
        message: document.querySelector('.ea-msg')?.textContent,
        frame: [...document.querySelectorAll('iframe')].map((f) => `${f.getAttribute('src')} ${getComputedStyle(f).display}`),
        box: (() => { const r = document.querySelector('.ea-player').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; })(),
    }));
    ok(ready.button, 'the work loaded and is ready to start', ready);
    await page.screenshot({ path: path.join(shots, 'ext-ready.png') });
    await page.click('.ea-cover button');
    await page.waitForTimeout(Number(opt('seconds', 4)) * 1000);
    const state = await page.evaluate(() => ({
        run: document.querySelector('.ea-run')?.textContent,
        info: document.querySelector('.ea-info')?.textContent,
        message: document.querySelector('.ea-msg')?.textContent,
        mode: document.querySelector('.ea-bar select')?.value,
    }));
    ok(/정지/.test(state.run ?? ''), 'it runs', state);
    const ticker = await page.evaluate(() => window.entryAccel?.player?.ticker);
    ok(ticker === 'worker', 'the frames are driven from a worker (they go on in a hidden tab)', ticker);
    ok(!/오류/.test(state.message ?? ''), 'no error', state.message);
    await page.locator('.ea-player').screenshot({ path: path.join(shots, 'ext-running.png') });
    if (args.includes('--cloud')) {
        const seen = await page.evaluate(() => {
            const node = document.querySelector('.ea-cloud');
            const player = window.entryAccel?.player;
            const vm = player?.vm;
            return { shown: node ? !node.hidden : false, text: node?.textContent, title: node?.title, state: player?.link?.state ?? null,
                realTime: vm ? vm.cloud.vars.size + vm.cloud.lists.size : 0, shared: vm ? vm.model.globals.concat(vm.model.lists).filter((v) => v.isCloud).length : 0,
                frames: vm?.frame, errors: vm?.errors.length };
        });
        ok(seen.realTime > 0, 'the work has real-time variables', seen.realTime);
        ok(cloud.asked === 1, 'the site was asked once where the real-time server is', cloud.asked);
        ok(cloud.sockets.length === 1 && cloud.sockets[0].closed && cloud.sockets[0].sent === 0,
            'one connection, closed by the server (the viewer is not signed in), nothing was sent on it', cloud.sockets);
        ok(seen.state === 'offline' && seen.shown && /실시간/.test(seen.text ?? ''), 'the bar says the work runs on its own', seen);
        ok(seen.frames > 60 && seen.errors === 0, 'the work runs', seen);
        await page.click('.ea-run'); // stop: a second later the shared variables are stored (answered above, not sent)
        await page.waitForTimeout(2000);
        ok(cloud.saves.length === (seen.shared ? 1 : 0), 'the shared variables are written out once when the work stops', cloud.saves.length);
        for (const body of cloud.saves) {
            const sent = JSON.parse(body);
            console.log('      stored:', JSON.stringify({ id: sent.variables.id === id, query: sent.query.replace(/\s+/g, ' ').trim(), variables: sent.variables.variables }).slice(0, 900));
        }
        await page.click('.ea-run');
        await page.waitForTimeout(1500);
        ok(cloud.saves.length === (seen.shared ? 1 : 0) && cloud.sockets.length === 1 && cloud.asked === 1, 'starting again asks for nothing more', [cloud.saves.length, cloud.sockets.length, cloud.asked]);
    }
    // the other mode, from the bar under the stage
    await page.selectOption('.ea-bar select', state.mode === 'js' ? 'entry' : 'js');
    await page.waitForFunction(() => { const b = document.querySelector('.ea-cover button'); return b && !b.hidden; }, null, { timeout: 120000 }).catch(() => {});
    await page.click('.ea-cover button');
    await page.waitForTimeout(2500);
    const other = await page.evaluate(() => ({ run: document.querySelector('.ea-run')?.textContent, info: document.querySelector('.ea-info')?.textContent,
        message: document.querySelector('.ea-msg')?.textContent, mode: document.querySelector('.ea-bar select')?.value }));
    ok(/정지/.test(other.run ?? '') && other.mode !== state.mode, 'the other mode runs too', other);
    await page.locator('.ea-player').screenshot({ path: path.join(shots, 'ext-other-mode.png') });
    if (args.includes('--played')) {
        const { CvServer } = await import('./cvserver.mjs');
        const live = await ctx.newPage();
        // the work's real-time variables, read the way the site's page reads a work
        const variables = await page.evaluate(async (id) => {
            const token = document.querySelector('meta[name="csrf-token"]')?.content ?? '';
            const response = await fetch('/graphql/SELECT_PROJECT', { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'csrf-token': token },
                body: JSON.stringify({ query: 'query SELECT_PROJECT($id: ID!) { project(id: $id) { id variables } }', variables: { id } }) });
            return (await response.json()).data.project.variables.filter((v) => v.isRealTime)
                .map((v) => ({ id: v.id, variableType: v.variableType, value: v.value, array: (v.array ?? []).map((x) => x.data) }));
        }, id);
        const server = new CvServer(variables, { seq: 1000 });
        const listId = variables.find((v) => v.variableType === 'list')?.id ?? null;
        // what the server holds is not what the work was saved with
        if (listId) server.lists.get(listId).array.push({ key: 'played', data: 'from the server' });
        const lines = [];
        let gone = false; // the server went away: it takes nobody back (the accelerator tries twice, as Entry does)
        await live.routeWebSocket(/\/cv\//, (ws) => {
            if (gone) { ws.close(); return; }
            lines.push(ws.url().replace(/q=[^&]*/, 'q=<token>'));
            const conn = { send: (t) => { try { ws.send(t); } catch { /* closed */ } }, close: () => { try { ws.close(); } catch { /* closed */ } }, receive: null, closed: null };
            ws.onMessage((m) => conn.receive?.(typeof m === 'string' ? m : m.toString()));
            ws.onClose(() => conn.closed?.());
            server.accept(conn, 'accelerator');
        });
        const ready = () => live.waitForFunction(() => { const b = document.querySelector('.ea-cover button'); return b && !b.hidden; }, null, { timeout: 120000 });
        const look = () => live.evaluate((listId) => {
            const player = window.entryAccel.player;
            const vm = player.vm;
            const node = document.querySelector('.ea-cloud');
            const i = vm.model.lists.findIndex((v) => v.id === listId);
            return { state: player.link?.state, text: node.textContent, green: node.classList.contains('ea-live'), mode: player.mode, list: i >= 0 ? vm.lists[i].map(String).slice(-3) : null, errors: vm.errors.length, frames: vm.frame };
        }, listId);
        await live.goto('https://playentry.org/project/' + id, { waitUntil: 'domcontentloaded' });
        await live.waitForSelector('.ea-player', { timeout: 60000 });
        await ready();
        let seen = await look();
        ok(seen.state === 'online' && seen.green && seen.text === '● 실시간', 'connected: the bar shows it', seen);
        ok(seen.list?.includes('from the server'), 'the work starts with what the server has', seen.list);
        await live.click('.ea-cover button');
        await live.waitForTimeout(2500);
        server.write({ _id: 'db-' + listId, id: listId, variableType: 'list', type: 'append', data: 'while running' });
        await live.waitForTimeout(500);
        seen = await look();
        ok(seen.list?.at(-1) === 'while running' && seen.errors === 0 && seen.frames > 60, 'what somebody else writes arrives while the work runs', seen);
        console.log('      operations the work sent meanwhile:', server.log.length, server.log.slice(0, 2).map((e) => e.op.slice(0, 160)));
        // another way of calculating: the runtime is made anew, the connection stays
        await live.selectOption('.ea-bar select', seen.mode === 'js' ? 'entry' : 'js');
        await ready();
        const after = await look();
        ok(after.mode !== seen.mode && after.state === 'online' && lines.length === 1 && after.list?.at(-1) === 'while running', 'changing the mode keeps the connection and the values', [after, lines.length]);
        await live.click('.ea-cover button');
        await live.waitForTimeout(1000);
        server.write({ _id: 'db-' + listId, id: listId, variableType: 'list', type: 'append', data: 'after the change' });
        await live.waitForTimeout(500);
        ok((await look()).list?.at(-1) === 'after the change', 'and the new runtime follows the server', (await look()).list);
        gone = true;
        server.dropAll();
        await live.waitForTimeout(700);
        seen = await look();
        ok(seen.state === 'offline' && !seen.green, 'when the line drops the bar says so, and the work goes on', seen);
        // the mode chosen here is remembered by the extension: put back the one the checks below expect
        await live.selectOption('.ea-bar select', other.mode);
        await ready();
        await live.close();
    }
    // the choice is remembered: a second work opens in it
    const page2 = await ctx.newPage();
    await page2.goto('https://playentry.org/project/' + id, { waitUntil: 'domcontentloaded' });
    await page2.waitForSelector('.ea-bar select', { timeout: 60000 });
    ok((await page2.evaluate(() => document.querySelector('.ea-bar select').value)) === other.mode, 'the chosen mode is kept for the next work');
    await page2.close();

    // the popup, and the page for .ent files it opens (a page of the extension itself)
    const extId = new URL(await page.evaluate(() => document.querySelector('script[src*="embed.js"]').src)).host;
    const popup = await ctx.newPage();
    await popup.goto(`chrome-extension://${extId}/popup.html`);
    await popup.waitForFunction(() => document.querySelector('input[name=mode]:checked'));
    ok((await popup.evaluate(() => document.querySelector('input[name=mode]:checked').value)) === other.mode, 'the popup shows the mode chosen in the player');
    const [filePage] = await Promise.all([ctx.waitForEvent('page'), popup.click('#open')]);
    const fileProblems = [];
    filePage.on('pageerror', (e) => fileProblems.push(e.message));
    filePage.on('console', (m) => { if (m.type() === 'error') fileProblems.push(m.text().slice(0, 300)); });
    // the player is a frame in it (sandboxed), which gets Entry's default files from the page around it
    const playerFrame = async () => {
        const frame = await (await filePage.waitForSelector('iframe', { timeout: 20000 })).contentFrame();
        await frame.waitForFunction(() => window.openProject, null, { timeout: 20000 });
        return frame;
    };
    let inner = await playerFrame();
    ok(inner.url().includes('/player.html?') && inner.url().includes('mode=' + other.mode), 'the popup opens the page for .ent files with the chosen settings', inner.url().replace(extId, '<id>'));
    await inner.setInputFiles('#file', path.resolve(here, '../../../3D v5.ent'));
    await inner.waitForFunction(() => window.player && window.player.vm && !document.querySelector('.ea-cover button').hidden, null, { timeout: 60000 });
    await inner.click('.ea-cover button');
    await filePage.waitForTimeout(2000);
    const local = await inner.evaluate(() => ({ frames: window.player.vm.frame, ticker: window.player.ticker, errors: window.player.vm.errors.length,
        mode: document.querySelector('.ea-bar select').value, name: document.querySelector('#name').textContent }));
    ok(local.frames > 60 && local.errors === 0 && local.ticker === 'worker' && local.mode === other.mode, 'a work file runs in it', local);
    ok(/^3D .+ · 엔트리 가속기$/.test(await filePage.title()), 'the tab has the name of the work', await filePage.title());
    await inner.click('.ea-bar button:last-child');
    await inner.waitForFunction(() => document.fullscreenElement !== null, null, { timeout: 5000 }).catch(() => {});
    ok(await inner.evaluate(() => document.fullscreenElement?.classList.contains('ea-player') === true), 'full screen');
    await inner.evaluate(() => document.exitFullscreen().catch(() => {}));
    ok(await inner.evaluate(async () => { const s = document.querySelector('.ea-stage'); try { await s.requestPointerLock(); } catch (e) { return e.name; } const held = document.pointerLockElement === s; document.exitPointerLock(); return held; }) === true, 'the pointer can be locked');
    ok(fileProblems.length === 0, 'no errors on that page', fileProblems.slice(0, 3));
    await filePage.screenshot({ path: path.join(shots, 'ext-file-page.png') });
    // a work file that names Entry's default pictures and sound without carrying them (as the offline Entry writes it):
    // file.html has fetched the three from the site (these three reads of public files are all the test asks of it)
    const loaded = () => inner.evaluate(() => {
        const all = window.player.vm.model.targets.flatMap((t) => [...t.pictures.map((p) => [p.name, !!p.source]), ...t.sounds.map((s) => [s.name, !!s.buffer])]);
        return { message: document.querySelector('.ea-bar [title]')?.textContent ?? '', notice: [...document.querySelectorAll('.ea-bad')].map((e) => e.textContent).join(' '),
            total: all.length, missing: all.filter(([, has]) => !has).map(([name]) => name) };
    });
    const openDefaults = async () => {
        const before = await inner.evaluate(() => document.querySelector('#name').textContent);
        await inner.setInputFiles('#file', path.resolve(here, '../../../3D 포탈 퍼즐 v2.ent'));
        // the name of the work stands there once it is loaded ("… 여는 중…" until then)
        await inner.waitForFunction((before) => { const t = document.querySelector('#name').textContent; return t !== before && !/여는 중/.test(t) && !!window.player?.vm; }, before, { timeout: 60000 });
        return loaded();
    };
    const withDefaults = await openDefaults();
    ok(withDefaults.total >= 4 && withDefaults.missing.length === 0 && !/못 불러온/.test(withDefaults.notice), "Entry's default pictures and sound that a work file does not carry are there", withDefaults);
    await filePage.reload();
    inner = await playerFrame();
    const afterReload = await openDefaults();
    ok(afterReload.missing.length === 0 && !/못 불러온/.test(afterReload.notice), 'and after the page is loaded again', afterReload);
    ok(fileProblems.length === 0, 'still no errors on that page', fileProblems.slice(0, 3));
    if (problems.length) console.log('page problems:', problems.slice(0, 5));
} finally {
    await ctx.close();
    fs.rmSync(dir, { recursive: true, force: true });
}
console.log(failed ? `${failed} failed` : 'all ok');
process.exit(failed ? 1 : 0);
