// Entry Sync's own page script (the extension's inject.js, which knows tessvm's window.tessvm)
// against this runner: this test plays the extension's content script and the room server, as
// _work/racing/t9/synctess.mjs does for the tessvm runner. Nothing leaves the machine.
//   node test/entrysync.mjs [--inject <path to inject.js>]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serveSources } from './real/mine.mjs';
import { Project, getv, setv, chgv, push, put, item, len, onStart, forever, iff, cmp } from './real/build.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const injectFile = path.resolve(opt('inject', path.join(here, '../../entrysync/inject-latest.js')));
if (!fs.existsSync(injectFile)) { console.log(`skip: ${injectFile} is not there`); process.exit(0); }
const inject = fs.readFileSync(injectFile, 'utf8');
const require = createRequire(path.join(here, '../../../entry-vibe-coding/package.json'));
const { chromium } = require('playwright');

const p = new Project('entry sync');
const cnt = p.variable('?!cnt', 0);
const best = p.variable('??best', 0);
const flag = p.variable('?!', 0);
const frames = p.variable('frames', 0);
p.variable('$TESSVM', 0);
const rank = p.list('?!rank', ['a', 'b']);
const log = p.list('log', []);
p.object('o', [onStart(forever([
    chgv(frames, 1),
    // once the room's data is in (the connection flag is 1): change a live variable, a saved one and a list
    iff(cmp(getv(frames), 'EQUAL', 90), [
        push(log, getv(flag)), push(log, getv(cnt)), push(log, getv(best)), push(log, len(rank)), push(log, item(rank, 1)),
        chgv(cnt, 1), setv(best, 123), push(rank, 'mine'),
    ]),
    iff(cmp(getv(frames), 'EQUAL', 150), [push(log, getv(cnt)), push(log, item(rank, 1))]),
]))]);
const project = p.json();

let failed = 0;
const ok = (cond, name, extra) => { if (!cond) failed++; console.log(cond ? '  ok  ' : '  FAIL', name, cond || extra === undefined ? '' : JSON.stringify(extra).slice(0, 600)); };
const served = await serveSources();
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
try {
    const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
    const problems = [];
    page.on('pageerror', (e) => problems.push(e.message));
    await page.goto(`${served.base}/player.html?tessvm=on`);
    await page.waitForFunction(() => window.openProject);
    await page.evaluate(async (project) => {
        window.sent = { lists: [], vars: [], run: 0, stops: [] };
        window.addEventListener('message', (e) => {
            const d = e.data;
            if (!d) return;
            if (d.type === 'ENTRY_SYNC_LIST_CHANGED') window.sent.lists.push({ name: d.name, array: d.array });
            if (d.type === 'ENTRY_SYNC_VAR_CHANGED') window.sent.vars.push({ name: d.name, value: d.value });
            if (d.type === 'ENTRY_SYNC_ENGINE_RUN') window.sent.run++;
            if (d.type === 'ENTRY_SYNC_ENGINE_STOP') window.sent.stops.push(d);
            if (d.type === 'RESP_ENTRY_VARS_INSPECTION') window.sent.inspection = d.inspection;
        });
        await window.openProject(project);
    }, project);
    await page.addScriptTag({ content: inject });
    await page.waitForTimeout(1200);
    ok(await page.evaluate(() => Boolean(window.tessvm?.vm?.__entrySyncHooked)), 'Entry Sync found the runner through window.tessvm');

    await page.click('.ea-run');
    await page.waitForTimeout(250);
    await page.evaluate(() => window.postMessage({ type: 'ENTRY_SYNC_STATUS_UPDATE', connected: true }, '*'));
    await page.waitForTimeout(250);
    const room = { syncData: { lists: { '?!rank': ['zed', 'alice', 'bob'] }, variables: { '?!cnt': 41 } }, dataOnly: { variables: { '??best': 7 } } };
    await page.evaluate((room) => window.postMessage({ type: 'ENTRY_SYNC_APPLY_INITIAL_DATA', connected: true, payload: room }, '*'), room);
    await page.waitForTimeout(1500); // frame 90 has passed
    // somebody else changes the list and the counter
    await page.evaluate(() => {
        window.sent.before = window.sent.lists.length + window.sent.vars.length;
        window.postMessage({ type: 'ENTRY_SYNC_REMOTE_LIST_UPDATE', name: '?!rank', array: ['remote', 'list'] }, '*');
        window.postMessage({ type: 'ENTRY_SYNC_REMOTE_VAR_UPDATE', name: '?!cnt', value: 500 }, '*');
    });
    await page.waitForTimeout(1500); // frame 150 has passed
    const mid = await page.evaluate(() => {
        const vm = window.player.vm;
        const L = (n) => vm.lists[vm.model.lists.findIndex((l) => l.name === n)].slice();
        return { log: L('log'), sent: window.sent, echoed: window.sent.lists.length + window.sent.vars.length - window.sent.before, bar: document.querySelector('.ea-bar .entry-sync-badge') !== null };
    });
    ok(mid.sent.run === 1, 'ENTRY_SYNC_ENGINE_RUN was sent once', mid.sent.run);
    ok(JSON.stringify(mid.log.slice(0, 5)) === JSON.stringify([1, 41, 7, 3, 'zed']), "the work saw the room's data and the connection flag", mid.log);
    ok(mid.sent.vars.some((v) => v.name === '?!cnt' && v.value === 42), 'the live variable the work changed was sent', mid.sent.vars);
    ok(!mid.sent.vars.some((v) => v.name === '??best'), 'the saved-only variable was not sent live', mid.sent.vars);
    ok(mid.sent.lists.some((l) => l.name === '?!rank' && JSON.stringify(l.array) === JSON.stringify(['zed', 'alice', 'bob', 'mine'])), 'the list the work added to was sent whole', mid.sent.lists);
    ok(JSON.stringify(mid.log.slice(5)) === JSON.stringify([500, 'remote']), "somebody else's changes reached the work", mid.log);
    ok(mid.echoed === 0, 'what came from the room was not sent back', mid.echoed);

    await page.click('.ea-run');
    await page.waitForTimeout(400);
    const end = await page.evaluate(() => ({ stops: window.sent.stops, state: window.tessvm.state,
        cnt: window.tessvm.vm.variables.find((v) => v.name === '?!cnt').value, best: window.tessvm.vm.variables.find((v) => v.name === '??best').value }));
    ok(end.stops.length === 1 && end.state === 'stop', 'ENTRY_SYNC_ENGINE_STOP was sent once', end.stops.length);
    const stop = end.stops[0] ?? {};
    ok(stop.dataOnlySnapshot?.variables?.['??best'] === 123, 'the stop carries the saved-only values', stop.dataOnlySnapshot);
    ok(stop.syncDataSnapshot?.variables?.['?!cnt'] === 500 && JSON.stringify(stop.syncDataSnapshot?.lists?.['?!rank']) === JSON.stringify(['remote', 'list']), 'and the live ones', stop.syncDataSnapshot);
    ok(end.cnt === 500 && end.best === 123, 'after the stop the latest values are still in the work (for the next run)', end);
    await page.screenshot({ path: path.join(here, 'shots', 'entrysync.png') });
    ok(problems.length === 0, 'no page errors', problems);
} finally {
    await browser.close();
    served.close();
}
console.log(failed ? `${failed} failed` : 'all ok');
process.exit(failed ? 1 : 0);
