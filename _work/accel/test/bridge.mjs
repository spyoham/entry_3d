// The page handle (window.tessvm) as an extension written for tessvm uses it. The steps are the
// ones Entry Sync takes: find window.tessvm.vm, pick the variables by name, put its own functions
// around tick / start / stop / reset, push room values in, and after every frame send what the
// work changed (found by comparing `revision`).
//   node test/bridge.mjs
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serveSources } from './real/mine.mjs';
import { Project, B, n, add, getv, setv, chgv, push, put, item, len, onStart, forever, iff, cmp, waitSec, repeat } from './real/build.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.join(here, '../../../entry-vibe-coding/package.json'));
const { chromium } = require('playwright');

const p = new Project('bridge');
const score = p.variable('?!score', 0);
const save = p.variable('??save', 'none');
const status = p.variable('?!', 0);
const plain = p.variable('count', 0);
const tess = p.variable('$TESSVM', 0);
const rank = p.list('?!rank', [3, 2, 1]);
const seenRank = p.list('seen', []);
p.object('o', [onStart(
    forever([
        chgv(plain, 1),
        iff(cmp(getv(plain), 'EQUAL', 5), [setv(score, 50), push(rank, 'me')]),
        iff(cmp(getv(plain), 'EQUAL', 9), [put(rank, 1, 99)]),
        iff(cmp(getv(plain), 'EQUAL', 12), [push(seenRank, item(rank, 1)), push(seenRank, len(rank)), push(seenRank, getv(score)), push(seenRank, getv(save)), push(seenRank, getv(status)), push(seenRank, getv(tess))]),
    ]),
)]);
const project = p.json();

let failed = 0;
const ok = (cond, name, extra) => { if (!cond) failed++; console.log(cond ? '  ok  ' : '  FAIL', name, cond || extra === undefined ? '' : JSON.stringify(extra).slice(0, 500)); };
const served = await serveSources();
const base = served.base;
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
try {
    const page = await browser.newPage();
    const problems = [];
    page.on('pageerror', (e) => problems.push(e.message));
    await page.goto(`${base}/player.html`);
    await page.waitForFunction(() => window.openProject);
    const result = await page.evaluate(async (project) => {
        await window.openProject(project);
        const out = { sent: [], calls: [] };
        const handle = window.tessvm;
        out.handle = Boolean(handle && handle.vm && Array.isArray(handle.vm.variables) && typeof handle.vm.tick === 'function');
        const vm = handle.vm;
        const managed = vm.variables.filter((v) => /^(\?\?|\?!|!!)./.test(v.name));
        out.managed = managed.map((v) => v.name).sort();
        const seen = new Map(managed.map((v) => [v, v.revision]));
        const valueOf = (v) => (v.isList ? v.array.map((x) => x.data) : v.value);
        const flush = () => { for (const v of managed) { if (seen.get(v) === v.revision) continue; seen.set(v, v.revision); out.sent.push([v.name, valueOf(v)]); } };
        const known = { '?!rank': [7, 8, 9, 10], '??save': 'room save' };
        const applyKnown = () => {
            for (const v of managed) {
                if (!(v.name in known)) continue;
                if (v.isList) { v.array = known[v.name].map((data) => ({ data })); v.touch(); } else v.setValue(known[v.name]);
                seen.set(v, v.revision);
            }
            const st = vm.variables.find((v) => v.name === '?!');
            if (st.value !== 1) st.setValue(1);
        };
        const tick0 = vm.tick; vm.tick = function () { const r = tick0.apply(this, arguments); flush(); return r; };
        const reset0 = vm.reset; vm.reset = function () { const r = reset0.apply(this, arguments); out.calls.push('reset'); applyKnown(); return r; };
        const start0 = vm.start; vm.start = function () { const fresh = this.state === 'stop'; const r = start0.apply(this, arguments); out.calls.push('start ' + fresh + ' ' + this.state); return r; };
        const stop0 = vm.stop; vm.stop = function () { flush(); out.calls.push('stop ' + JSON.stringify(valueOf(managed.find((v) => v.name === '?!score')))); return stop0.apply(this, arguments); };
        applyKnown();
        out.stateBefore = vm.state;
        // the start button of the player
        document.querySelector('.ea-run').click();
        await new Promise((r) => setTimeout(r, 600));
        out.stateRunning = vm.state;
        out.seenByWork = window.player.vm.lists[window.player.vm.model.lists.findIndex((l) => l.name === 'seen')].slice();
        out.sentWhileRunning = out.sent.slice();
        // a value from another player arrives while the work runs: it must not be sent back
        const scoreVar = managed.find((v) => v.name === '?!score');
        scoreVar.setValue(777); seen.set(scoreVar, scoreVar.revision);
        const before = out.sent.length;
        await new Promise((r) => setTimeout(r, 200));
        out.echo = out.sent.slice(before);
        out.scoreInWork = window.player.vm.globalGet[window.player.vm.model.globals.findIndex((g) => g.name === '?!score')]();
        // the stop button
        document.querySelector('.ea-run').click();
        await new Promise((r) => setTimeout(r, 100));
        out.stateStopped = vm.state;
        out.afterStop = { rank: valueOf(managed.find((v) => v.name === '?!rank')), save: valueOf(managed.find((v) => v.name === '??save')), score: scoreVar.value };
        out.badge = Boolean(document.querySelector('.tessvm-bar-right'));
        out.windowState = window.tessvm.state;
        return out;
    }, project);
    ok(result.handle, 'window.tessvm.vm is there with variables and tick', result);
    ok(JSON.stringify(result.managed) === JSON.stringify(['?!rank', '?!score', '??save']), 'the variables are found by name', result.managed);
    ok(result.stateBefore === 'stop' && result.stateRunning === 'run' && result.stateStopped === 'stop', 'state follows the buttons', [result.stateBefore, result.stateRunning, result.stateStopped]);
    ok(result.calls.some((c) => c === 'start true run'), 'the start button goes through what was put around start', result.calls);
    ok(JSON.stringify(result.seenByWork) === JSON.stringify([99, 5, 50, 'room save', 1, 1]), 'the work sees the room values and $TESSVM = 1', result.seenByWork);
    const sent = result.sentWhileRunning;
    ok(sent.some(([name, v]) => name === '?!score' && v === 50), 'a variable the work changed is sent', sent);
    ok(sent.some(([name, v]) => name === '?!rank' && JSON.stringify(v) === JSON.stringify([7, 8, 9, 10, 'me'])), 'a list the work added to is sent whole', sent);
    ok(sent.some(([name, v]) => name === '?!rank' && JSON.stringify(v) === JSON.stringify([99, 8, 9, 10, 'me'])), 'a list item the work replaced is noticed', sent);
    ok(sent.length === 3, 'nothing is sent twice', sent);
    ok(result.echo.length === 0 && result.scoreInWork === 777, 'a value put in from outside reaches the work and is not sent back', [result.echo, result.scoreInWork]);
    ok(result.calls.some((c) => c === 'stop 777'), 'the stop button goes through what was put around stop, before the variables are put back', result.calls);
    ok(result.calls.indexOf('reset') > result.calls.findIndex((c) => c.startsWith('stop')), 'reset is told after the stop', result.calls);
    ok(JSON.stringify(result.afterStop) === JSON.stringify({ rank: [7, 8, 9, 10], save: 'room save', score: 0 }), 'after the stop the room values are back in', result.afterStop);
    ok(result.badge, 'there is a place for a badge (.tessvm-bar-right)');
    ok(problems.length === 0, 'no page errors', problems);
} finally {
    await browser.close();
    served.close();
}
console.log(failed ? `${failed} failed` : 'all ok');
process.exit(failed ? 1 : 0);
