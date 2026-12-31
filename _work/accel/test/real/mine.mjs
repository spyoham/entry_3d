// Runs the accelerator for the comparisons with real Entry: either here in Node, or in a page of
// the same Chromium that runs Entry. The page is the fair one: Math.sin and Math.cos of Chromium and
// of Node differ in the last digit for some angles, and the accelerator is made for the browser.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Vm } from '../../src/runtime.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');

/** Every value as text, the way the comparison reads it. Self-contained: it is also sent to the page. */
function stateOf(vm) {
    const text = (v) => String(v);
    const vars = {};
    const lists = {};
    vm.model.globals.forEach((v, i) => { vars[v.name] = text(vm.globalGet[i]()); });
    vm.model.lists.forEach((v, i) => { lists[v.name] = vm.lists[i].map(text); });
    vm.model.targets.forEach((t, ti) => t.locals.forEach((v, k) => {
        const x = vm.mains[ti].v[k];
        if (v.isList) lists[`${t.name}.${v.name}`] = x.map(text);
        else vars[`${t.name}.${v.name}`] = text(x);
    }));
    const pen = (p, thick) => (p ? [p[thick] ?? 0, p.opacity, p.r, p.g, p.b, !!p.stop].join(' ') : '');
    const one = (e) => ({ x: text(e.x), y: text(e.y), rotation: text(e.rotation), direction: text(e.direction),
        scaleX: text(e.scaleX), scaleY: text(e.scaleY), visible: text(e.visible), brush: pen(e.brush, 'thickness'), paint: pen(e.paint, ''), dialog: e.dialog ? `${e.dialog.mode}: ${e.dialog.text}` : '',
        look: e.type === 'textBox' ? [e.fontFamily, e.fontSize, e.colour, e.bgColor, !!e.fontBold, !!e.fontItalic, !!e.underLine, !!e.strike].join(' ') : '', effects: [e.alpha, e.brightness, e.hue, e.hsv].join(' ') });
    const label = (e) => e.target.id + (e.isClone ? '#' + e.target.clones.indexOf(e) : '');
    const order = (vm.display.get(vm.sceneId) ?? []).map((c) => (c.kind && c.kind !== 'entity' ? `${label(c.owner)} ${c.kind}` : label(c))).join(', ');
    const objects = vm.targets.map((t) => ({ id: t.id, name: t.name, ...one(t.entity), clones: text(t.clones.length),
        each: t.clones.map((c) => ({ ...one(c), regX: text(c.regX), regY: text(c.regY), width: text(c.width), height: text(c.height),
            text: text(c.text ?? ''), alpha: text(c.alpha), brightness: text(c.brightness) })) }));
    const shown = vm.monitors.filter((m) => m.visible && m.kind !== 'answer').map((m) => (m.kind === 'timer' ? 'timer' : m.id)).sort().join(', ');
    return { vars, lists, objects, order, shown, errors: vm.errors.map((e) => String(e.message)), unknown: vm.unknown.map(([type]) => type) };
}

/** Makes the machine, runs `ticks` frames and gives the state (and `ms`, the time the frames took). Self-contained as well. */
function runIn(Machine, project, ticks, opts, state) {
    // tessvm: false — these runs are compared with Entry itself, also for a work that carries $TESSVM
    const options = { mode: opts.mode ?? 'entry', clock: 'frame', tessvm: opts.tessvm ?? false };
    if (opts.epoch !== undefined && opts.epoch !== null) options.epoch = opts.epoch;
    if (opts.seed !== undefined && opts.seed !== null) {
        let s = opts.seed >>> 0;
        options.random = () => {
            s = (s + 0x6d2b79f5) >>> 0;
            let t = s;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
    if (globalThis.AccelText) options.host = { ...globalThis.AccelText }; // (in a page: as wide as the letters are, as in the player)
    const vm = new Machine(project, options);
    vm.start();
    // (the page keeps the real clock aside: Playwright's clock, once Entry's page has it, is the whole browser context's)
    const now = globalThis.__realNow ?? (() => performance.now());
    const t0 = now();
    for (let i = 0; i < ticks; i++) vm.tick();
    const ms = now() - t0;
    const out = state(vm);
    out.ms = ms;
    return out;
}

export function runInNode(project, ticks, opts = {}) {
    return runIn(Vm, project, ticks, opts, stateOf);
}

const TYPES = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.css': 'text/css' };

/** Serves the accelerator's folder (or another one) to the browser: modules do not load from file:. isolated: with the headers that threads need (window.crossOriginIsolated). */
export function serveSources(from = root, { isolated = false } = {}) {
    const more = isolated ? { 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp' } : {};
    const server = http.createServer((req, res) => {
        const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
        const file = path.join(from, rel);
        if (!file.startsWith(path.resolve(from)) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
        res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store', ...more });
        fs.createReadStream(file).pipe(res);
    });
    return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ base: `http://127.0.0.1:${server.address().port}`, close: () => server.close() })));
}

/** context: a Playwright browser context. Returns { run(project, ticks, opts), page, close }. */
export async function openMine(context) {
    const served = await serveSources();
    const page = await context.newPage();
    const problems = [];
    page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
    await page.goto(served.base + '/test/real/mine.html');
    await page.waitForFunction(() => window.accelReady === true, null, { timeout: 30000 });
    await page.evaluate(() => { window.__realNow = performance.now.bind(performance); });
    return {
        problems,
        page,
        run: (project, ticks, opts = {}) => page.evaluate(({ project, ticks, opts, runSrc, stateSrc }) => {
            // eslint-disable-next-line no-new-func
            const run = new Function('return ' + runSrc)();
            // eslint-disable-next-line no-new-func
            const state = new Function('return ' + stateSrc)();
            return run(window.AccelVm, project, ticks, opts, state);
        }, { project, ticks, opts, runSrc: runIn.toString(), stateSrc: stateOf.toString() }),
        close: async () => { await page.close(); served.close(); },
    };
}
