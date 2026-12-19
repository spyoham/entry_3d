// The window of the "open table" and "open chart" blocks.
//   1. What a chart shows (src/tablewin.js chartData) against the helpers of Entry's own chart
//      tool, cut out of its public script (entry-tool.js, fetched once and kept in the temp folder):
//      which charts are drawn at all, the order of rows, the series of a bar or line chart, the
//      slices of a pie, the bins of a histogram, the groups of a scatter chart, the r of a matrix.
//   2. The window in the player page: a work opens a table, charts of every kind, a table for half
//      a second, and closes it again; what is on the screen is read back after every step.
//   node test/tablewin.mjs [--tool <entry-tool.js>] [--no-page] [--shots]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { chartData, correlation } from '../src/tablewin.js';
import * as b from './real/build.mjs';
import { serveSources } from './real/mine.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : undefined; };
let failed = 0;
const fail = (text) => { failed++; console.log('DIFFERENT ' + text); };

/* ------------------------------------------------- 1. the data, against entry-tool --- */

async function toolScript() {
    const given = opt('tool');
    if (given) return fs.readFileSync(given, 'utf8');
    const kept = path.join(os.tmpdir(), 'entry-accel-test', 'entry-tool.js');
    if (fs.existsSync(kept) && Date.now() - fs.statSync(kept).mtimeMs < 7 * 864e5) return fs.readFileSync(kept, 'utf8');
    const res = await fetch('https://playentry.org/lib/entry-tool/dist/entry-tool.js', { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (!res.ok) throw new Error(`entry-tool.js: ${res.status}`);
    const text = await res.text();
    fs.mkdirSync(path.dirname(kept), { recursive: true });
    fs.writeFileSync(kept, text);
    return text;
}

/** The chart helpers of the script, run with stand-ins for the lodash functions they call. */
function toolHelpers(script) {
    const at = script.indexOf('t.getPieChart=');
    if (at < 0) throw new Error('the chart helpers are not where they were in entry-tool.js');
    let util = script.slice(script.lastIndexOf('"use strict"', at), script.indexOf('"use strict"', at));
    util = util.slice(0, util.lastIndexOf('},'));
    const L = {
        some: (c, f = (v) => v) => Array.prototype.some.call(c ?? [], (v, i) => f(v, i)),
        every: (c, f = (v) => v) => Array.prototype.every.call(c ?? [], (v, i) => f(v, i)),
        uniq: (a) => [...new Set(a)],
        uniqBy: (a, f) => { const seen = new Set(); return a.filter((v) => { const k = f(v); if (seen.has(k)) return false; seen.add(k); return true; }); },
        slice: (a, s, e) => Array.prototype.slice.call(a, s, e),
        floor: (v, p = 0) => { const k = 10 ** p; return Math.floor(v * k) / k; },
        ceil: (v, p = 0) => { const k = 10 ** p; return Math.ceil(v * k) / k; },
        round: (v, p = 0) => { const k = 10 ** p; return Math.round(v * k) / k; },
        reduce: (c, f, init) => { let acc = init; (c ?? []).forEach((v, i) => { acc = f(acc, v, i); }); return acc; },
        forEach: (c, f) => { (c ?? []).forEach((v, i) => f(v, i)); return c; },
        map: (c, f) => (c ?? []).map((v, i) => f(v, i)),
        unzip: (a) => (a.length ? a[0].map((_, i) => a.map((row) => row[i])) : []),
    };
    // the helpers name what they need by number; which is which shows in how each is called
    const used = [...util.matchAll(/(\w)=n\(r\((\d+)\)\)/g)].map((m) => [m[1], Number(m[2])]);
    const byLetter = { i: (a) => Array.from(a), a: (a, n) => Array.from(a).slice(0, n), o: (a) => Array.from(a), s: {}, l: L.ceil, c: L.some, u: (a) => a[0], f: L.uniq, d: L.slice,
        h: L.floor, p: L.every, m: null, g: L.reduce, v: L.uniqBy, y: L.forEach, _: (o) => Object.entries(o), b: null, x: null, w: null, T: () => () => null, k: () => null, M: L.unzip };
    const ids = new Map(used.map(([letter, id]) => [id, byLetter[letter]]));
    const consts = { NONE: 'none', HISTOGRAM: 'histogram', SCATTER: 'scatter', SCATTERGRID: 'scatter_matrix', GRAPH_COLOR: {} };
    const U = {};
    let n = 0;
    const req = (id) => {
        if (n++ === 0) return (x) => (x && x.__esModule ? x : { default: x }); // the first: "as a module"
        if (ids.has(id)) return ids.get(id);
        return n === used.length + 2 ? { CommonUtils: { getLang: (k) => k } } : consts; // the last two: the words, the names of the chart kinds
    };
    new Function('e', 't', 'r', util)({}, U, req);
    const from = script.indexOf('function(e,t,r,n){var a=(0,u.getBinWidth)(e,t,n,r)');
    const tail = 'return[p].concat((0,i.default)(g))}';
    if (from < 0) throw new Error('the histogram is not where it was in entry-tool.js');
    const histogram = new Function('u', 'i', 'f', 'm', 'd', 'h', 'return ' + script.slice(from, script.indexOf(tail, from) + tail.length))(
        U, { default: (a) => Array.from(a) }, { default: L.map }, { default: L.forEach }, { default: L.floor }, { default: L.round });
    return { U, histogram, unzip: L.unzip };
}

function compareData({ U, histogram, unzip }) {
    let seed = 12345;
    const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    const pick = (list) => list[Math.floor(rnd() * list.length)];
    const cell = (kind) => (kind === 'n' ? pick([1, 2, 3, 4.5, -2, 0, 10, 7, '3', '8.25', 12, 100]) : kind === 's' ? pick(['가', '나', '다', 'a', 'b', '', '10', 3]) : pick([1, 2, 'x', '', 0, 5.5, '7', 'y', null]));
    let checked = 0;
    let bad = 0;
    const kinds = {};
    const same = (a, c, what) => { checked++; const x = JSON.stringify(a); const y = JSON.stringify(c); if (x !== y && bad++ < 8) fail(`${what}\n  tool ${x.slice(0, 400)}\n  mine ${y.slice(0, 400)}`); };
    for (let round = 0; round < 6000; round++) {
        const width = 1 + Math.floor(rnd() * 5);
        const columns = Array.from({ length: width }, () => pick(['n', 'n', 's', 'm']));
        const fields = Array.from({ length: width }, (_, i) => pick(['이름', '값', '키', 'A', `열${i}`]));
        const rows = Array.from({ length: Math.floor(rnd() * 9) }, () => columns.map(cell));
        if (rnd() < 0.3) rows.push(new Array(width).fill(''));
        const t = U.getTrimedTable([fields, ...rows]);
        const anyCol = () => Math.floor(rnd() * (t[0].length + 1)) - (rnd() < 0.1 ? 1 : 0);
        const type = pick(['bar', 'line', 'pie', 'scatter', 'histogram', 'scatter_matrix', 'none']);
        const chart = { type, xIndex: anyCol(), yIndex: anyCol(), order: pick(['ascending', 'origin', undefined]), bin: pick([undefined, 3, 5, 8]), boundary: pick(['left', 'right']), coefficient: rnd() < 0.5,
            categoryIndexes: Array.from({ length: Math.floor(rnd() * 4) }, () => Math.floor(rnd() * (t[0].length + (type === 'pie' || type === 'scatter' ? 1 : 0)))) };
        const about = `${JSON.stringify(chart)} of ${JSON.stringify(t)}`;
        let mine;
        try { mine = chartData({ fields, rows }, chart); } catch (err) { mine = { kind: 'threw ' + err.message }; }
        const drawable = !!U.isDrawable(chart);
        same(drawable, mine.kind !== 'none', `whether it is drawn: ${about}`);
        if (!drawable || mine.kind === 'none') continue;
        kinds[type] = (kinds[type] ?? 0) + 1;
        if (type === 'bar' || type === 'line') {
            const counted = chart.xIndex === t[0].length;
            const o = U.getOrderedTable({ table: t, xIndex: chart.xIndex, isAddedOption: counted, order: chart.order });
            const cols = U.deduplicationColumn([...chart.categoryIndexes].map((i) => unzip(o)[i]).filter(Array.isArray));
            same({ names: o.slice(1).map((row, i) => (counted ? i + 1 : row[chart.xIndex])), cols: cols.map((c) => [String(c[0]), ...c.slice(1).map(Number)]) },
                { names: mine.categories, cols: mine.series.map((s) => [s.name, ...s.values]) }, `${type}: ${about}`);
        } else if (type === 'pie') {
            same(U.getPieChart(t, chart.xIndex, chart.categoryIndexes[0]).slice(1), mine.slices.map((s) => [s.name, s.value]), `pie: ${about}`);
        } else if (type === 'histogram') {
            const bins = Number(chart.bin ?? 5);
            const h = histogram(t, chart.categoryIndexes, bins, chart.boundary);
            same({ x: h[0].slice(1), cols: h.slice(1).map((c) => [String(c[0]), ...c.slice(1, bins + 1)]) }, { x: mine.edges, cols: mine.series.map((s) => [s.name, ...s.counts]) }, `histogram: ${about}`);
        } else if (type === 'scatter') {
            // as the chart's own code gathers them (it is not one of the helpers)
            const x = chart.categoryIndexes;
            const got = {};
            for (const row of t.slice(1)) { (got[`${row[x]}_`] ??= []).push([Number(`${row[chart.xIndex]}`), Number(`${row[chart.yIndex]}`)]); }
            same(Object.values(got), mine.groups.map((g) => g.points), `scatter: ${about}`);
        } else if (type === 'scatter_matrix' && chart.categoryIndexes.length > 1) {
            const cols = chart.categoryIndexes.slice(0, 2).map((i) => t.slice(1).map((row) => row[i]));
            same(String(U.corr(...cols)), String(correlation(mine.columns[0], mine.columns[1])), `r of ${JSON.stringify(cols)}`);
        }
    }
    console.log(`${bad ? 'DIFFERENT' : 'same'} chart data as entry-tool: ${checked} checks (${Object.entries(kinds).map(([k, v]) => `${k} ${v}`).join(', ')})`);
}

/* ------------------------------------------------------------- 2. the window itself --- */

const TABLES = [
    { id: 'tbl1', name: '과일', fields: ['이름', '개수', '값', '무게'],
        data: [['사과', 3, 1200, 0.3], ['배', 5, 2500, 0.6], ['감', 2, 800, 0.2], ['사과', 4, 1300, 0.35], ['귤', 9, 300, 0.1], ['배', 1, 2600, 0.55]],
        chart: [
            { title: '막대', type: 'bar', xIndex: 0, yIndex: -1, categoryIndexes: [1, 3], order: 'origin' },
            { title: '선', type: 'line', xIndex: 0, yIndex: -1, categoryIndexes: [2], order: 'ascending' },
            { title: '원', type: 'pie', xIndex: 0, yIndex: -1, categoryIndexes: [1] },
            { title: '점', type: 'scatter', xIndex: 1, yIndex: 2, categoryIndexes: [0] },
            { title: '히스토그램', type: 'histogram', xIndex: -1, yIndex: -1, categoryIndexes: [1, 3], bin: 4, boundary: 'right' },
            { title: '점 행렬', type: 'scatter_matrix', xIndex: -1, yIndex: -1, categoryIndexes: [1, 2, 3], coefficient: true },
            { title: '빈 차트', type: 'bar', xIndex: -1, yIndex: -1, categoryIndexes: [] },
        ] },
    { id: 'tbl2', name: '빈 표', fields: ['A'], data: [], chart: [] },
];

function windowWork() {
    const p = new b.Project('table windows');
    const B = b.B;
    const stacks = [
        b.onKey(49, B('open_table', ['tbl1', null])),                                   // 1
        b.onKey(50, B('open_table_wait', ['tbl1', b.n(0.5), null])),                     // 2
        b.onKey(48, B('close_table_chart', [null])),                                     // 0
        b.onKey(51, B('set_value_from_table', ['tbl1', b.n(2), b.s('B'), b.n(77), null])), // 3: row 2 (the first row of values), column B
        b.onKey(52, B('open_table', ['tbl2', null])),                                   // 4
        ...TABLES[0].chart.map((c, i) => b.onKey(65 + i, B('open_table_chart', ['tbl1', i, null]))), // a, b, c, ...
    ];
    p.object('main', stacks);
    return { ...p.json(), tables: TABLES };
}

async function windowInPage() {
    const require = createRequire(path.join(here, '../../../entry-vibe-coding/package.json'));
    const { chromium } = require('playwright');
    const served = await serveSources();
    const browser = await chromium.launch({ headless: true, args: ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
    try {
        for (const mode of ['entry', 'js']) {
            const page = await browser.newPage({ viewport: { width: 1000, height: 720 } });
            const problems = [];
            page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
            page.on('console', (m) => { if (m.type() === 'error') problems.push('console: ' + m.text().slice(0, 300)); });
            await page.goto(`${served.base}/player.html?mode=${mode}`);
            await page.evaluate(async (project) => { await window.openProject(project); }, windowWork());
            await page.waitForFunction(() => window.player && window.player.vm && !document.querySelector('.ea-cover button').hidden, null, { timeout: 60000 });
            const unknown = await page.evaluate(() => window.player.vm.unknown.map(([t]) => t));
            if (unknown.length) fail(`[${mode}] blocks not known: ${unknown.join(', ')}`);
            await page.click('.ea-cover button');
            await page.waitForFunction(() => window.player.running);
            const seen = () => page.evaluate(() => {
                const node = document.querySelector('.ea-table');
                if (!node) return null;
                const canvas = node.querySelector('canvas');
                let inked = 0;
                let colours = 0;
                if (canvas) {
                    const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
                    const set = new Set();
                    for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 200) { inked++; set.add((data[i] >> 4) << 8 | (data[i + 1] >> 4) << 4 | (data[i + 2] >> 4)); }
                    colours = set.size;
                }
                return { title: node.querySelector('.ea-table-head span').textContent, cells: [...node.querySelectorAll('td, th')].map((c) => c.textContent),
                    inked, colours, none: node.querySelector('.ea-table-none')?.textContent ?? null };
            });
            const press = async (key) => { await page.keyboard.press(key); await page.waitForTimeout(120); };
            const expect = (ok, what, got) => { if (!ok) fail(`[${mode}] ${what}: ${JSON.stringify(got)?.slice(0, 300)}`); };
            let got = await seen();
            expect(got === null, 'no window before any block', got);

            await press('1');
            got = await seen();
            expect(got && got.title === '과일' && got.cells.join('|').startsWith('|이름|개수|값|무게|1|사과|3|1200|0.3|2|배|5|2500|0.6') && got.cells.length === 5 * 7, 'the table as a grid', got);
            if (args.includes('--shots')) await page.locator('.ea-player').screenshot({ path: path.join(here, 'shots', `tablewin.${mode}.table.png`) });
            await press('3');
            got = await seen();
            expect(got && got.cells.slice(5, 10).join('|') === '1|사과|77|1200|0.3', 'a value written while the window is open', got && got.cells.slice(5, 10));

            const charts = TABLES[0].chart;
            for (let i = 0; i < charts.length; i++) {
                await press(String.fromCharCode(97 + i));
                got = await seen();
                if (i === charts.length - 1) expect(got && got.none === '가로축을 선택해 주세요' && got.inked === 0, 'a chart with nothing chosen says so', got);
                else expect(got && got.title === `과일 · ${charts[i].title}` && got.cells.length === 0 && got.inked > 400 && got.colours >= 3, `the ${charts[i].type} chart is drawn`, got && { ...got, cells: got.cells.length });
                if (args.includes('--shots')) await page.locator('.ea-player').screenshot({ path: path.join(here, 'shots', `tablewin.${mode}.${charts[i].type}${i}.png`) });
            }
            await press('0');
            expect((await seen()) === null, 'the close block closes it', await seen());

            await press('2');
            expect((await seen())?.title === '과일', 'the window for half a second opens', await seen());
            await page.waitForTimeout(250);
            expect((await seen()) !== null, 'and is still open after a quarter of a second', null);
            await page.waitForTimeout(500);
            expect((await seen()) === null, 'and is closed after it', await seen());

            await press('4');
            got = await seen();
            expect(got && got.title === '빈 표' && got.cells.join('|') === '|A', 'a table with no rows', got);
            await page.click('.ea-table-head button');
            expect((await seen()) === null, "the window's own button closes it", await seen());

            // a click in the window is not a click on the work; stopping the work closes the window
            await press('1');
            await page.evaluate(() => window.player.stop?.());
            await page.waitForTimeout(100);
            const after = await page.evaluate(() => ({ running: window.player.running, open: !!document.querySelector('.ea-table'), errors: window.player.vm.errors.map((e) => e.message) }));
            expect(after.running === false && after.open === false, 'stopping the work closes the window', after);
            if (after.errors.length || problems.length) fail(`[${mode}] errors: ${[...after.errors, ...problems].join(' | ')}`);
            console.log(`${failed ? 'checked' : 'same'} the window in the player [${mode}]: a table, ${charts.length - 1} charts, a chart with nothing chosen, timed and closed`);
            await page.close();
        }
    } finally {
        await browser.close();
        served.close?.();
    }
}

compareData(toolHelpers(await toolScript()));
if (!args.includes('--no-page')) await windowInPage();
console.log(failed ? `${failed} thing(s) differ` : 'all the same');
process.exit(failed ? 1 : 0);
