// Saving in the extension itself (엔트리 가속기/): the page for .ent files, the popup's list, and a
// work page of playentry.org, each with the worker put to sleep in between.
//   node test/saveext.mjs [--part file|site] [--ext <folder>] [--id <work id>]
// On the site (no login) a public work is opened, and a made-up work is loaded in its place in the
// player, so what is saved is the test's own and stays in the test's own browser profile. The request
// that stores a work's shared variables is never let through.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { Project, onStart, onMessage, cast, setv, chgv, push, getv, len, n, s, repeat, forever, iff, cmp, item, join, add, B } from './real/build.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const EXT = opt('ext', null) ? path.resolve(opt('ext')) : path.resolve(here, '../../../엔트리 가속기');
const part = opt('part', 'all');
const { chromium } = createRequire(path.join(here, '../../../entry-vibe-coding/package.json'))('playwright');
const shots = path.join(here, 'shots');
fs.mkdirSync(shots, { recursive: true });

let failed = 0;
const ok = (cond, name, extra) => { if (!cond) failed++; console.log(cond ? '  ok  ' : '  FAIL', name, cond && !args.includes('-v') ? '' : extra !== undefined ? JSON.stringify(extra).slice(0, 600) : ''); };

/** Counts its runs, adds a piece to its map at every start, saves, and tells what it found. `cells`: how large the map is to begin with. */
function work(name, cells = 3) {
    const p = new Project(name);
    const runs = p.variable('@횟수', 0);
    const map = p.list('@맵', Array.from({ length: cells }, (_, i) => i % 97));
    p.variable('@말', '처음');
    const word = p.variables.at(-1).id;
    const flag = p.variable('@확장프로그램', 0);
    const state = p.variable('상태', '');
    const found = p.variable('찾은 것', '');
    const save = p.func('@저장', [], [], () => ({ body: [] }));
    const quick = p.func('@비동기저장', [], [], () => ({ body: [] }));
    p.object('글', [onStart(setv(found, join(join(getv(runs), s('/')), join(len(map), join(s('/'), getv(word))))),
        chgv(runs, n(1)), push(map, getv(runs)), setv(word, join(s('판'), getv(runs))),
        setv(state, s('쓰는 중')), iff(cmp(getv(flag), 'EQUAL', n(1)), [save(), setv(state, s('저장함'))]),
        iff(cmp(getv(flag), 'EQUAL', n(0)), [setv(state, s('저장 못 함'))]))]);
    return p.json();
}
/** Runs in the page or frame of the player: opens the work (or takes the open one), starts it, waits for its save. */
const play = async ({ project, open }) => {
    const player = () => window.player ?? window.entryAccel.player;
    if (project) await (open === 'site' ? player().load(project, async () => null) : window.openProject(project));
    const p = player();
    const value = (name) => p.vm.globalGet[p.vm.model.globals.findIndex((v) => v.name === name)]();
    const before = { runs: value('@횟수'), map: p.vm.listItems(0).length };
    const t0 = performance.now();
    p.start();
    while (!/저장/.test(value('상태')) && performance.now() - t0 < 40000) await new Promise((r) => setTimeout(r, 10));
    const out = { before, found: value('찾은 것'), state: value('상태'), flag: value('@확장프로그램'), ms: Math.round(performance.now() - t0), frames: p.vm.frame, message: document.querySelector('.ea-msg')?.textContent ?? '', errors: p.vm.errors.map((e) => e.message) };
    p.stop();
    out.after = { runs: value('@횟수'), map: p.vm.listItems(0).length };
    return out;
};
async function withExtension(job) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'accel-save-'));
    const ctx = await chromium.launchPersistentContext(dir, { channel: 'chromium', headless: true, viewport: { width: 1200, height: 860 }, acceptDownloads: true,
        args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--enable-unsafe-swiftshader'] });
    try {
        await ctx.route('**/graphql/UPDATE_VARIABLE', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"data":{"updateVariable":{"status":"ok","result":true}}}' }));
        const worker = ctx.serviceWorkers()[0] ?? await ctx.waitForEvent('serviceworker', { timeout: 20000 });
        const id = new URL(worker.url()).host;
        const problems = [];
        ctx.on('page', (page) => {
            page.on('pageerror', (e) => problems.push(e.message));
            page.on('console', (m) => { if (/엔트리 가속기/.test(m.text())) problems.push(m.text().slice(0, 300)); });
        });
        const popup = async () => { const page = await ctx.newPage(); await page.setViewportSize({ width: 330, height: 760 }); await page.goto(`chrome-extension://${id}/popup.html`); await page.waitForFunction(() => document.querySelector('#saves-none').hidden === false || document.querySelector('#saves li')); return page; };
        const list = (page) => page.evaluate(() => [...document.querySelectorAll('#saves li')].map((li) => [li.querySelector('span').firstChild.data, li.querySelector('small').textContent]));
        /** The browser puts the worker to sleep, as it does after 30 seconds without work. */
        const sleep = async () => {
            const page = await ctx.newPage();
            await page.goto(`chrome-extension://${id}/popup.html`);
            const cdp = await ctx.newCDPSession(page);
            await cdp.send('ServiceWorker.enable');
            await cdp.send('ServiceWorker.stopAllWorkers');
            await page.waitForTimeout(300);
            await page.close();
        };
        await job({ ctx, id, problems, popup, list, sleep });
        ok(problems.length === 0, 'no errors in the pages', problems);
    } finally {
        await ctx.close();
        fs.rmSync(dir, { recursive: true, force: true });
    }
}

async function filePart() {
    console.log('the page for .ent files');
    await withExtension(async ({ ctx, id, popup, list, sleep, problems }) => {
        const page = await ctx.newPage();
        const openPage = async () => {
            await page.goto(`chrome-extension://${id}/file.html?mode=js`);
            const frame = await (await page.waitForSelector('iframe')).contentFrame();
            await frame.waitForFunction(() => window.openProject, null, { timeout: 20000 });
            return frame;
        };
        let frame = await openPage();
        const project = work('저장 시험 작품');
        const first = await frame.evaluate(play, { project });
        ok(first.state === '저장함' && first.found === '0/3/처음' && first.flag === 1, 'a new work saves', first);
        ok(first.after.runs === 1 && first.after.map === 4, 'after the stop the saved values stand there', first.after);
        const again = await frame.evaluate(play, {});
        ok(again.found === '1/4/판1', 'started again it goes on from there', again.found);
        await frame.evaluate(() => window.player.setMode('entry'));
        const mode = await frame.evaluate(play, {});
        ok(mode.found === '2/5/판2' && mode.state === '저장함', 'in the other mode as well', mode.found);
        const allowed = await frame.evaluate(() => { const p = document.permissionsPolicy ?? document.featurePolicy; return ['fullscreen', 'display-capture', 'autoplay', 'clipboard-read', 'clipboard-write', 'gamepad'].filter((f) => !p.allowsFeature(f)); });
        ok(allowed.length === 0, 'the frame may do what the page could', allowed);
        await sleep();
        frame = await openPage();
        const fresh = await frame.evaluate(play, { project });
        ok(fresh.before.runs === 3 && fresh.found === '3/6/판3', 'after a reload the opened work has the values before it starts', fresh);
        const other = await frame.evaluate(play, { project: work('다른 작품', 1000) });
        ok(other.found === '0/1000/처음', 'another work has its own', other.found);
        await page.screenshot({ path: path.join(shots, 'save-file.png') });
        // a store that does not answer, and one that refuses to write
        await frame.evaluate(() => { window.realSaves = window.player.opts.saves; window.player.opts.saves = () => ({ read: async () => { throw new Error('시험'); }, write: async () => { window.wrote = true; } }); });
        const blind = await frame.evaluate(play, { project });
        ok(blind.state === '저장 못 함' && blind.flag === 0 && blind.found === '0/3/처음' && /읽지 못해/.test(blind.message) && !(await frame.evaluate(() => window.wrote)), 'what cannot be read is not written over, and the bar says so', blind);
        await frame.evaluate(() => { window.player.opts.saves = () => ({ read: async () => ({ stamp: null, values: new Map() }), write: async () => { throw new Error('자리가 없음'); } }); });
        const full = await frame.evaluate(play, { project });
        ok(full.state === '저장함' && /저장하지 못했습니다: 자리가 없음/.test(full.message), 'a save that fails is told, the work goes on', full);
        await frame.evaluate(() => { window.player.opts.saves = window.realSaves; });
        ok(problems.splice(0).length === 2, 'both are in the console');

        const pop = await popup();
        const rows = await list(pop);
        ok(rows.length === 2 && rows[0][0] === '다른 작품' && rows[1][0] === '저장 시험 작품' && /^3개 · /.test(rows[1][1]), 'the popup lists both', rows);
        await pop.screenshot({ path: path.join(shots, 'save-popup.png') });
        const [download] = await Promise.all([pop.waitForEvent('download'), pop.click('#saves-all')]);
        const file = path.join(os.tmpdir(), `accel-save-${process.pid}.json`);
        await download.saveAs(file);
        ok(/^entry-save-\d{4}-\d\d-\d\d\.json$/.test(download.suggestedFilename()) && JSON.parse(fs.readFileSync(file, 'utf8')).data.data[0].rows.length === 2, 'written to a file', download.suggestedFilename());
        const remove = pop.locator('#saves li', { hasText: '저장 시험 작품' }).locator('button', { hasText: '삭제' });
        await remove.click();
        ok((await list(pop)).length === 2 && (await pop.locator('#saves .bad').count()) === 1, 'one press only asks');
        await pop.locator('#saves .bad').click();
        await pop.waitForFunction(() => document.querySelectorAll('#saves li').length === 1);
        ok((await list(pop))[0][0] === '다른 작품', 'the second deletes that one');
        frame = await openPage();
        const empty = await frame.evaluate(play, { project });
        ok(empty.found === '0/3/처음', 'the work starts as new', empty.found);
        await pop.setInputFiles('#saves-file', file);
        await pop.waitForFunction(() => /작품 2개/.test(document.querySelector('#saves-note').textContent));
        frame = await openPage();
        const back = await frame.evaluate(play, { project });
        ok(back.found === '4/7/판4', 'read back from the file', back.found);
        fs.writeFileSync(file, '{"no": 1}');
        await pop.setInputFiles('#saves-file', file);
        await pop.waitForFunction(() => /파일이 아닙니다/.test(document.querySelector('#saves-note').textContent));
        ok((await list(pop)).length === 2, 'a wrong file changes nothing');
        await pop.click('#saves-clear');
        await pop.click('#saves-clear');
        await pop.waitForFunction(() => !document.querySelector('#saves-none').hidden);
        ok(await pop.evaluate(() => document.querySelector('#saves-all').disabled), 'all deleted');
        fs.rmSync(file, { force: true });
    });
}

async function sitePart() {
    console.log('on playentry.org');
    await withExtension(async ({ ctx, popup, list, sleep }) => {
        const page = await ctx.newPage();
        let id = opt('id', null);
        if (!id) {
            await page.goto('https://playentry.org/project/list/popular', { waitUntil: 'domcontentloaded' });
            await page.waitForSelector('a[href^="/project/"]', { timeout: 60000 });
            await page.waitForTimeout(1500);
            id = (await page.evaluate(() => [...document.querySelectorAll('a[href]')].map((a) => (a.getAttribute('href').match(/^\/project\/([0-9a-f]{24})/) ?? [])[1]).filter(Boolean)))[0];
        }
        const openPage = async (tab) => {
            await tab.goto('https://playentry.org/project/' + id, { waitUntil: 'domcontentloaded' });
            await tab.waitForFunction(() => window.entryAccel?.player?.vm && !document.querySelector('.ea-cover button').hidden, null, { timeout: 90000 });
        };
        await openPage(page);
        const project = { ...work('사이트 저장 시험'), id };
        const first = await page.evaluate(play, { project, open: 'site' });
        ok(first.state === '저장함' && first.found === '0/3/처음', 'a work saves through the extension\'s worker', first);
        const again = await page.evaluate(play, {});
        ok(again.found === '1/4/판1', 'and goes on from there', again);
        await sleep();
        const woken = await page.evaluate(play, {});
        ok(woken.found === '2/5/판2' && woken.state === '저장함', 'after the worker slept', woken);
        // the same work in a second tab: it starts with what is kept; the later save stands as a whole
        const tab = await ctx.newPage();
        await openPage(tab);
        const second = await tab.evaluate(play, { project, open: 'site' });
        ok(second.found === '3/6/판3', 'a second tab begins with it', second.found);
        const behind = await page.evaluate(play, {});
        ok(behind.found === '3/6/판3' && behind.state === '저장함', 'the first tab goes on from its own', behind.found);
        await openPage(tab);
        const third = await tab.evaluate(play, { project, open: 'site' });
        ok(third.found === '4/7/판4', 'and its save is what stands', third.found);
        await tab.close();
        // a large map (what was kept under this work's number goes first: it would take its place)
        const pop = await popup();
        await pop.click('#saves-clear');
        await pop.click('#saves-clear');
        await pop.waitForFunction(() => !document.querySelector('#saves-none').hidden);
        const big = { ...work('큰 맵', 1500000), id };
        big.variables.find((v) => v.name === '@맵').array.forEach((x, i) => { x.data = 1000000 + i; });
        const project2 = JSON.stringify(big);
        await page.evaluate((text) => { window.__big = JSON.parse(text); }, project2);
        const large = await page.evaluate(`(${play})({ project: { ...window.__big, id: ${JSON.stringify(id)} }, open: 'site' })`);
        ok(large.found === '0/1500000/처음' && large.after.map === 1500001 && large.state === '저장함' && large.errors.length === 0, 'a map of 1.5 million numbers (12 MB of text)', large);
        const next = await page.evaluate(play, {});
        ok(next.state === '저장함' && next.after.map === 1500002, 'and again', next);
        console.log(`        written in ${large.ms} ms, the next time in ${next.ms} ms`);
        await openPage(page);
        const read = await page.evaluate(async ({ project }) => {
            const { player } = window.entryAccel;
            const t0 = performance.now();
            await player.load(project, async () => null);
            const ms = Math.round(performance.now() - t0);
            const map = player.vm.listItems(0);
            let wrong = 0;
            for (let i = 0; i < 1500000; i++) if (map[i] !== 1000000 + i) wrong++;
            return { ms, length: map.length, wrong, tail: [map[1500000], map[1500001]] };
        }, { project });
        ok(read.length === 1500002 && read.wrong === 0 && read.tail.join() === '1,2', 'read back after a reload, every number', read);
        console.log(`        opened with it in ${read.ms} ms`);
        await pop.reload();
        await pop.waitForSelector('#saves li');
        const rows = await list(pop);
        ok(rows.length === 1 && rows[0][0] === '큰 맵' && /MB/.test(rows[0][1]), 'the popup shows it', rows);
        await pop.close();
    });
}

const parts = { file: filePart, site: sitePart };
for (const [name, job] of Object.entries(parts)) if (part === 'all' || part === name) await job();
console.log(failed ? `${failed} FAILED` : 'all passed');
process.exit(failed ? 1 : 0);
