// Real-time variables: the real Entry engine (the one playentry.org serves, with its own client
// for the real-time server) and the accelerator, both in Chromium, both connected to the stand-in
// server of test/cvserver.mjs (their WebSockets are answered here, nothing goes to Entry's server).
//
//   solo   the same work run by each alone in a room of its own: what each sends must be the same
//          text, what each ends with the same values
//   duo    the two in one room, with a second accelerator that writes the tessvm way: each sees
//          what the other wrote, and all end with what the server has
//   save   the shared variables as each writes them out for storing when the work stops
//
//   node test/cloudsync.mjs [--headed]
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as b from './real/build.mjs';
import { pagePrepare, pageStart, pageTickAndTurn, pageCollect, pageStop } from './real/entry.mjs';
import { serveSources } from './real/mine.mjs';
import { CvServer } from './cvserver.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const require = createRequire(path.join(here, '../../../entry-vibe-coding/package.json'));
const { chromium } = require('playwright');

let failed = 0;
let checks = 0;
function eq(name, got, want) {
    checks++;
    const g = JSON.stringify(got);
    const w = JSON.stringify(want);
    if (g === w) { console.log(`ok   ${name}`); return; }
    failed++;
    console.log(`FAIL ${name}\n   got  ${g}\n   want ${w}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------------------------------------------------------------------------- works --- */

const mark = (p, id, what) => { p.variables.find((v) => v.id === id)[what] = true; return id; };
/** The variables of the works below; two works made from one of these share their real-time variables. */
function base() {
    const p = new b.Project('cloudsync');
    const rt = (id) => mark(p, id, 'isRealTime');
    const ids = {
        tick: p.variable('tick'),
        x: rt(p.variable('x', 1)),
        s: rt(p.variable('s', 2)),
        L: rt(p.list('L', ['a', 'b', 'c'])),
        log: p.list('log'),
    };
    Object.assign(p.variables.find((v) => v.id === ids.s), { variableType: 'slide', minValue: 0, maxValue: 10 });
    return { p, ids };
}
function work(from, stacks, funcs = () => ({})) {
    const p = new b.Project('cloudsync');
    p.variables = JSON.parse(JSON.stringify(from.p.variables));
    const made = funcs(p);
    p.object('clock', [b.onStart(b.forever([b.chgv(from.ids.tick, 1)]))]);
    p.object('main', stacks(made));
    return p.json();
}
const liveOf = (project) => project.variables.filter((v) => v.isRealTime)
    .map((v) => ({ id: v.id, variableType: v.variableType, value: v.value, array: (v.array ?? []).map((x) => x.data) }));

/* -------------------------------------------------------------------------- browser --- */

const browser = await chromium.launch({ headless: !args.includes('--headed') });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const problems = [];
const rooms = new Map();
const addresses = [];
await context.routeWebSocket(/\/cv\//, (ws) => {
    const address = ws.url();
    addresses.push(address);
    const [roomName, who] = String(new URL(address).searchParams.get('q')).split(':');
    const server = rooms.get(roomName);
    const conn = {
        send: (text) => { try { ws.send(text); } catch { /* closed */ } },
        close: () => { try { ws.close(); } catch { /* closed */ } },
        receive: null,
        closed: null,
    };
    ws.onMessage((message) => conn.receive?.(typeof message === 'string' ? message : message.toString()));
    ws.onClose(() => conn.closed?.());
    if (!server) { conn.close(); return; }
    server.accept(conn, who);
});

/** A page with the real engine in a frame; its real-time client connects once, to the room given. */
async function stock(project, room) {
    const page = await context.newPage();
    page.on('pageerror', (e) => problems.push('stock pageerror: ' + e.message));
    await page.goto(pathToFileURL(path.join(here, '../../entperf/entperf.html')).href);
    await page.waitForFunction(() => window.entperf && window.entperf.ready, null, { timeout: 240000 });
    const frame = page.frames().find((f) => f !== page.mainFrame());
    await frame.evaluate(pagePrepare, { project, seed: 1 });
    await frame.evaluate(async (q) => {
        const E = window.Entry;
        E.cloudVariable.setServerInfo({ url: 'https://cv.test', query: q });
        E.cloudVariable.setDefaultData([]);
        await E.cloudVariable.connect();
    }, room + ':stock');
    return {
        page,
        frame,
        start: () => frame.evaluate(pageStart),
        tick: () => frame.evaluate(pageTickAndTurn, { keys: null, raf: true }),
        stop: () => frame.evaluate(pageStop),
        async values() {
            const out = await frame.evaluate(pageCollect);
            const str = (v) => ('n' in v ? v.n : 's' in v ? v.s : v.o);
            const vars = {};
            const lists = {};
            for (const [name, v] of Object.entries(out.vars)) vars[name] = str(v);
            for (const [name, l] of Object.entries(out.lists)) lists[name] = l.map(str);
            return { vars, lists, errors: out.errors, state: out.state };
        },
        load: (next) => frame.evaluate(pagePrepare, { project: next, seed: 1 }),
        shared: () => frame.evaluate(() => window.Entry.exportProject().variables.filter((v) => v.isCloud)),
    };
}

const served = await serveSources();
const minePage = await context.newPage();
minePage.on('pageerror', (e) => problems.push('accelerator pageerror: ' + e.message));
await minePage.goto(served.base + '/test/real/mine.html');
await minePage.waitForFunction(() => window.accelReady === true, null, { timeout: 30000 });
/** A runtime of the accelerator's in the page, connected to the room given (name: who it is there). */
async function mine(project, room, name, opts = {}) {
    const key = room + ':' + name;
    await minePage.evaluate(async ({ project, key, opts }) => {
        const { Vm } = await import('/src/runtime.js');
        const { CloudLink } = await import('/src/cloud.js');
        const link = new CloudLink();
        const vm = new Vm(project, { clock: 'frame', tessvm: false, ...opts });
        vm.cloud.attach(link);
        await link.connect({ url: 'https://cv.test', query: key });
        (window.players ??= {})[key] = { vm, link };
    }, { project, key, opts });
    return {
        start: () => minePage.evaluate((key) => { window.players[key].vm.start(); }, key),
        tick: () => minePage.evaluate((key) => { window.players[key].vm.tick(); return new Promise((r) => setTimeout(r, 0)); }, key),
        stop: () => minePage.evaluate((key) => { window.players[key].vm.stop(); }, key),
        values: () => minePage.evaluate((key) => {
            const { vm, link } = window.players[key];
            const vars = {};
            const lists = {};
            vm.model.globals.forEach((v, i) => { vars[v.name] = String(vm.globalGet[i]()); });
            vm.model.lists.forEach((v, i) => { lists[v.name] = vm.lists[i].map(String); });
            return { vars, lists, errors: vm.errors ?? [], state: link.state };
        }, key),
    };
}

/** Frames for all, with time in between for what was sent to arrive. */
async function frames(players, n) {
    for (let i = 0; i < n; i++) {
        for (const p of players) await p.tick();
        await sleep(25);
    }
}

try {
    /* ----------------------------------------------------------------------- solo --- */
    const soloBase = base();
    const { x, s, L, log } = soloBase.ids;
    const soloWork = work(soloBase, ({ f }) => [b.onStart(
        b.setv(x, 7), b.push(log, b.getv(x)), b.chgv(x, 2), b.push(log, b.getv(x)), b.setv(x, b.s('12')), b.push(log, b.getv(x)),
        b.setv(x, b.s('007')), b.push(log, b.getv(x)), b.setv(x, b.join('a', 1)), b.push(log, b.getv(x)), b.setv(x, b.add(0.1, 0.2)), b.push(log, b.getv(x)),
        b.setv(x, b.div(1, 3)), b.setv(x, b.cmp(1, 'EQUAL', 1)), b.push(log, b.getv(x)), b.setv(x, b.s('')), b.push(log, b.getv(x)),
        b.push(L, 'd'), b.push(L, 4), b.push(L, b.s('5')), b.remove(L, 1), b.push(log, b.len(L)), b.insert(L, 2, 'x'), b.push(log, b.item(L, 2)),
        b.put(L, 1, 'y'), b.push(log, b.item(L, 1)), b.insert(L, b.add(b.len(L), 1), 'end'), b.push(log, b.len(L)), b.put(L, 3, b.mul(2, 21)),
        b.setv(s, 50), b.push(log, b.getv(s)), b.chgv(s, -4), b.push(log, b.getv(s)),
        f(), b.push(log, 'done'),
    )], (p) => ({ f: p.func('f', [], [], () => ({ body: [b.setv(x, 1), b.push(log, b.getv(x)), b.push(L, 'in-f'), b.remove(L, 1), b.push(log, b.len(L))] })) }));
    rooms.set('solo1', new CvServer(liveOf(soloWork), { seq: 100 }));
    rooms.set('solo2', new CvServer(liveOf(soloWork), { seq: 100 }));
    // what the server holds differs from what the work was saved with: the server counts
    for (const room of ['solo1', 'solo2']) rooms.get(room).vars.get(x).value = '5';

    const soloStock = await stock(soloWork, 'solo1');
    const soloMine = await mine(soloWork, 'solo2', 'mine');
    eq('the address the accelerator connects to is the one Entry\'s client makes',
        addresses.find((a) => a.includes('solo2')).replace('solo2%3Amine', 'Q'), addresses.find((a) => a.includes('solo1')).replace('solo1%3Astock', 'Q'));
    const first = [await soloStock.values(), await soloMine.values()];
    eq('after connecting, both have the server\'s values', [first[1].vars.x, first[1].lists.L], [first[0].vars.x, first[0].lists.L]);
    eq('  which are', [first[1].vars.x, first[1].lists.L], ['5', ['a', 'b', 'c']]);
    await soloStock.start();
    await soloMine.start();
    await frames([soloStock, soloMine], 60);
    const [vs, vm] = [await soloStock.values(), await soloMine.values()];
    eq('solo: no errors', [vs.errors, vm.errors, problems], [[], [], []]);
    eq('solo: the work ran to its end in both', [vs.lists.log.at(-1), vm.lists.log.at(-1)], ['done', 'done']);
    eq('solo: what the threads saw', vm.lists.log, vs.lists.log);
    eq('solo: the values at the end', [vm.vars.x, vm.vars.s, vm.lists.L], [vs.vars.x, vs.vars.s, vs.lists.L]);
    const sentStock = rooms.get('solo1').log.map((e) => e.op);
    const sentMine = rooms.get('solo2').log.map((e) => e.op);
    eq('solo: how many operations were sent', sentMine.length, sentStock.length);
    let same = 0;
    for (let i = 0; i < Math.max(sentStock.length, sentMine.length); i++) {
        if (sentStock[i] === sentMine[i]) { same++; continue; }
        // a number Entry's block hands on as the text it was typed as is a number here: the same value to any reader
        const loose = (text) => JSON.stringify(JSON.parse(text ?? 'null'), (k, v) => ((k === 'value' || k === 'data') && typeof v === 'string' && v !== '' && String(Number(v)) === v ? Number(v) : v));
        if (loose(sentStock[i]) === loose(sentMine[i])) { same++; console.log(`     (typed number) entry ${sentStock[i]}\n                    mine  ${sentMine[i]}`); continue; }
        console.log(`   operation ${i + 1}:\n     entry ${sentStock[i]}\n     mine  ${sentMine[i]}`);
    }
    eq('solo: every operation sent is the same text', same, sentStock.length);
    const texts = (v) => JSON.parse(JSON.stringify(v, (k, x) => (typeof x === 'number' ? String(x) : x)));
    eq('solo: the two servers ended the same', texts(rooms.get('solo2').values()), texts(rooms.get('solo1').values()));
    eq('solo: and each player has what its server has', [vs.lists.L, vm.lists.L], [rooms.get('solo1').values().lists[L].map(String), rooms.get('solo2').values().lists[L].map(String)]);
    // "are you there"
    rooms.get('solo1').check('probe');
    rooms.get('solo2').check('probe');
    await sleep(200);
    eq('both answer the server\'s check', [rooms.get('solo1').alive, rooms.get('solo2').alive], [[{ from: 'stock', id: 'probe' }], [{ from: 'mine', id: 'probe' }]]);
    await soloStock.stop();
    await soloMine.stop();
    const stopped = [await soloStock.values(), await soloMine.values()];
    eq('after stopping, both keep the values', [stopped[1].vars.x, stopped[1].lists.L], [stopped[0].vars.x, stopped[0].lists.L]);

    /* ------------------------------------------------------------------------ duo --- */
    const duoBase = base();
    const d = duoBase.ids;
    const until = (cond) => b.waitUntil(cond);
    const is = (a, v) => b.cmp(a, 'EQUAL', v);
    const stockWork = work(duoBase, () => [b.onStart(
        b.setv(d.x, 10), b.push(d.L, 's1'),
        until(b.and(is(b.getv(d.x), 20), is(b.len(d.L), 5))), b.push(d.log, b.item(d.L, 1)), b.remove(d.L, 2), b.put(d.L, 1, 'S'), b.setv(d.x, 30),
        until(is(b.getv(d.x), 35)), b.push(d.log, b.len(d.L)), b.push(d.log, 'burst'),
        b.repeat(6, [b.push(d.L, 'e')]), b.setv(d.x, 40),
        until(is(b.getv(d.x), 99)), b.push(d.log, 'end'),
    )]);
    const mineWork = work(duoBase, () => [b.onStart(
        until(b.and(is(b.getv(d.x), 10), is(b.len(d.L), 4))), b.push(d.log, b.item(d.L, 4)), b.setv(d.x, 20), b.insert(d.L, 1, 'm1'),
        until(is(b.getv(d.x), 30)), b.push(d.log, b.item(d.L, 1)), b.push(d.log, b.len(d.L)), b.remove(d.L, 4), b.chgv(d.x, 5), b.push(d.log, 'burst'),
        b.repeat(6, [b.push(d.L, 'm')]),
        until(is(b.getv(d.x), 99)), b.push(d.log, 'end'),
    )]);
    // a third player that writes the tessvm way, all at once and without waiting
    const tessWork = work(duoBase, () => [b.onStart(
        until(is(b.getv(d.x), 40)), b.push(d.L, 't1'), b.push(d.L, 't2'), b.insert(d.L, 1, 't0'), b.put(d.L, 2, 'T'), b.remove(d.L, 3),
        b.push(d.log, b.item(d.L, 1)), b.push(d.log, b.item(d.L, 2)),
        until(is(b.len(d.log), 2)), b.waitSec(0), b.waitSec(0), b.waitSec(0), b.waitSec(0), b.waitSec(0), b.waitSec(0), b.waitSec(0), b.waitSec(0),
        b.setv(d.x, 98), b.setv(d.x, 99), b.push(d.log, 'end'),
    )]);
    rooms.set('duo', new CvServer(liveOf(stockWork), { seq: 500 }));
    const duoStock = await stock(stockWork, 'duo');
    const duoMine = await mine(mineWork, 'duo', 'mine');
    const duoTess = await mine(tessWork, 'duo', 'tess', { tessvm: true });
    await duoStock.start();
    await duoMine.start();
    await duoTess.start();
    await frames([duoStock, duoMine, duoTess], 90);
    const [ds, dm, dt] = [await duoStock.values(), await duoMine.values(), await duoTess.values()];
    const truth = rooms.get('duo').values();
    eq('duo: no errors', [ds.errors, dm.errors, dt.errors, problems], [[], [], [], []]);
    eq('duo: Entry saw what the accelerator wrote', ds.lists.log, ['m1', '3', 'burst', 'end']);
    eq('duo: the accelerator saw what Entry wrote', dm.lists.log, ['s1', 'S', '4', 'burst', 'end']);
    eq('duo: the tessvm-way player saw its own writes at once', dt.lists.log, ['t0', 'T', 'end']);
    eq('duo: the list on the server has everything', [truth.lists[d.L].length, truth.lists[d.L].filter((v) => v === 'e').length, truth.lists[d.L].filter((v) => v === 'm').length, truth.lists[d.L].slice(0, 2)],
        [3 + 12 + 3 - 1, 6, 6, ['t0', 'T']]);
    eq('duo: Entry has the server\'s list', ds.lists.L, truth.lists[d.L].map(String));
    eq('duo: the accelerator has the server\'s list', dm.lists.L, truth.lists[d.L].map(String));
    eq('duo: the tessvm-way player has the server\'s list', dt.lists.L, truth.lists[d.L].map(String));
    eq('duo: the variable everywhere', [ds.vars.x, dm.vars.x, dt.vars.x, String(truth.vars[d.x])], ['99', '99', '99', '99']);
    eq('duo: one write of the variable from the tessvm-way player for its frame', rooms.get('duo').log.filter((e) => e.from === 'tess' && e.op.includes('"set"')).length, 1);
    await duoStock.stop();
    await duoMine.stop();
    await duoTess.stop();

    /* ----------------------------------------------------------------------- save --- */
    const sp = new b.Project('shared');
    const best = mark(sp, sp.variable('best', '0'), 'isCloud');
    const plain = sp.variable('plain', 1);
    const names = mark(sp, sp.list('names', ['a']), 'isCloud');
    const slide = mark(sp, sp.variable('volume', 3), 'isCloud');
    // (a variable without a place gets one from Entry when it is loaded; these have theirs, as saved works do)
    Object.assign(sp.variables.find((v) => v.id === best), { x: 130.5, y: -49 });
    Object.assign(sp.variables.find((v) => v.id === names), { x: -20, y: 30.25 });
    Object.assign(sp.variables.find((v) => v.id === slide), { variableType: 'slide', minValue: 0, maxValue: 10, visible: true, x: 12.5, y: -40 });
    sp.object('main', [b.onStart(b.setv(best, 120), b.setv(plain, 2), b.push(names, 'b'), b.push(names, 7), b.setv(slide, 8), b.chgv(best, 0.5))]);
    const sharedWork = sp.json();
    await soloStock.load(sharedWork);
    await soloStock.start();
    for (let i = 0; i < 8; i++) await soloStock.tick();
    await soloStock.stop();
    const storedStock = await soloStock.shared();
    const storedMine = await minePage.evaluate(async (project) => {
        const { Vm } = await import('/src/runtime.js');
        const { sharedVariables } = await import('/src/player.js');
        const vm = new Vm(project, { clock: 'frame', tessvm: false });
        vm.start();
        for (let i = 0; i < 8; i++) vm.tick();
        vm.stop();
        return sharedVariables(project, vm);
    }, sharedWork);
    // (a number Entry holds as the text its block made, "120.5", is a number here: the same value to any reader)
    const sorted = (list) => list.map((v) => Object.fromEntries(Object.entries(v).sort(([a], [c]) => (a < c ? -1 : 1))
        .map(([k, x]) => [k, k === 'value' && typeof x === 'string' && String(Number(x)) === x ? Number(x) : x])));
    eq('save: the shared variables as written out for storing', sorted(storedMine), sorted(storedStock));
    eq('save: which are', storedMine.map((v) => [v.name, v.variableType, v.value, v.array?.map((i) => i.data) ?? null]),
        [['best', 'variable', 120.5, null], ['volume', 'slide', 8, null], ['names', 'list', 0, ['a', 'b', 7]]]);
    eq('save: the text Entry holds for the number', storedStock[0].value, '120.5');
} catch (err) {
    failed++;
    console.log('ERROR', err);
} finally {
    await browser.close();
    served.close();
}
if (problems.length) console.log('problems:', problems);
console.log(failed ? `${failed} of ${checks} checks FAILED` : `ok: ${checks} checks`);
process.exit(failed ? 1 : 0);
