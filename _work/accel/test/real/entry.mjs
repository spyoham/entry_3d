// Drives the real Entry engine (the one playentry.org serves) in headless Chromium, one frame at a
// time, so that a work can be run on it and on the accelerator and the two compared.
// Uses the page of _work/entperf (it loads the engine into a frame) and the playwright of
// entry-vibe-coding. Needs the internet for the engine files.
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

/* What runs inside the engine's frame. Each function is self-contained (it is sent as text). */

/** Seeds the random block, stops what runs, loads the project and closes the gate on the engine's own frames. */
export async function pagePrepare({ project, seed }) {
    const E = window.Entry;
    // The random number block draws from a stream of its own (the generator of test/harness.mjs),
    // so that a work that rolls dice can be compared too.
    if (!window.__rand) {
        window.__rand = { next: Math.random };
        const original = E.block.calc_rand.func;
        E.block.calc_rand.func = function (sprite, script) {
            const saved = Math.random;
            Math.random = window.__rand.next;
            try { return original.call(this, sprite, script); } finally { Math.random = saved; }
        };
    }
    if (seed !== null) {
        let state = seed >>> 0;
        window.__rand.next = () => {
            state = (state + 0x6d2b79f5) >>> 0;
            let t = state;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
    if (!E.engine.isState('stop')) await E.engine.toggleStop();
    if (window.__loaded && E.clearProject) E.clearProject();
    await E.loadProject(project);
    window.__loaded = true;
    if (!window.__gate) {
        // The engine's own timer calls update(); let it through only when a test asks for a frame.
        const real = E.engine.update;
        window.__gate = { open: false, real };
        E.engine.update = function () { if (window.__gate.open) return real.call(E.engine); };
        // the interval the engine started at boot still holds the old function
        clearInterval(E.engine.ticker);
        E.engine.ticker = setInterval(() => {}, 1e6);
    }
    window.__errors = [];
    if (!window.__alert) {
        window.__alert = E.toast.alert;
        E.toast.alert = (title, message) => { window.__errors.push(`${title}: ${message}`); };
    }
}

export async function pageStart() {
    await window.Entry.engine.toggleRun();
}

/** One frame (or none when the work has stopped). `sync`: bring the timer's value up to the clock first. */
function pageTick({ keys, sync }) {
    const E = window.Entry;
    if (!E.engine.isState('run')) return false;
    for (const code of keys || []) E.container.mapEntityIncludeCloneOnScene(E.engine.raiseKeyEvent, ['keyPress', code]);
    if (sync && E.engine.projectTimer && E.engine.projectTimer.isInit) E.engine.updateProjectTimer();
    window.__gate.open = true;
    try { E.engine.update(); } finally { window.__gate.open = false; }
    return true;
}

/**
 * The same followed by a turn of the event loop (broadcasts are sent from a timer). `raf`: an
 * animation frame is waited for as well (a value function that waits goes on from there in Entry).
 */
export async function pageTickAndTurn({ keys, raf }) {
    const E = window.Entry;
    if (!E.engine.isState('run')) return false;
    for (const code of keys || []) E.container.mapEntityIncludeCloneOnScene(E.engine.raiseKeyEvent, ['keyPress', code]);
    window.__gate.open = true;
    try { E.engine.update(); } finally { window.__gate.open = false; }
    await new Promise((r) => setTimeout(r, 0));
    if (raf) await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
    return true;
}

export function pageCollect() {
    const E = window.Entry;
    const enc = (v) => (typeof v === 'number' ? { n: String(v), z: Object.is(v, -0) } : typeof v === 'string' ? { s: v } : { o: String(v), t: typeof v });
    const objectName = (id) => { const o = id && E.container.getObject(id); return o ? o.name + '.' : ''; };
    const out = { vars: {}, lists: {}, objects: [], errors: window.__errors, state: E.engine.state };
    for (const v of E.variableContainer.variables_) out.vars[objectName(v.object_) + v.getName()] = enc(v.getValue());
    for (const l of E.variableContainer.lists_) out.lists[objectName(l.object_) + l.getName()] = l.getArray().map((x) => enc(x.data));
    for (const o of E.container.getAllObjects()) {
        const e = o.entity;
        out.objects.push({ name: o.name, x: e.getX(), y: e.getY(), rotation: e.getRotation(), direction: e.getDirection(),
            scaleX: e.getScaleX(), scaleY: e.getScaleY(), visible: e.getVisible(), clones: o.clonedEntities.length,
            text: e.getText ? String(e.getText()) : '' });
    }
    return out;
}

export async function pageStop() {
    const E = window.Entry;
    if (!E.engine.isState('stop')) await E.engine.toggleStop();
}

export async function openRealEntry({ headed = false } = {}) {
    const require = createRequire(path.join(here, '../../../../entry-vibe-coding/package.json'));
    const { chromium } = require('playwright');
    const browser = await chromium.launch({ headless: !headed });
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const problems = [];

    async function enginePage() {
        const page = await context.newPage();
        page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
        await page.goto(pathToFileURL(path.join(here, '../../../entperf/entperf.html')).href);
        await page.waitForFunction(() => window.entperf && window.entperf.ready, null, { timeout: 240000 });
        const frame = page.frames().find((f) => f !== page.mainFrame());
        if (!frame) throw new Error('engine frame not found');
        return { page, frame };
    }
    let shared = null;

    /**
     * Loads a project, runs `ticks` frames by hand and returns the values it ends with. Time is the
     * real one: waits and the timer follow the wall clock, frames come as fast as they can be asked for.
     * opts: { keys: { [frame]: [keyCode, ...] }, seed, raf }
     */
    async function run(project, ticks, opts = {}) {
        shared ??= await enginePage();
        const { frame } = shared;
        await frame.evaluate(pagePrepare, { project, seed: opts.seed ?? null });
        await frame.evaluate(pageStart);
        let done = 0;
        for (let i = 0; i < ticks; i++) {
            const alive = await frame.evaluate(pageTickAndTurn, { keys: opts.keys?.[i + 1] ?? null, raf: opts.raf === true });
            if (!alive) break;
            done++;
        }
        const out = await frame.evaluate(pageCollect);
        out.ticks = done;
        await frame.evaluate(pageStop);
        return out;
    }

    /**
     * The same on a clock that only moves when told to: `stepMs` of it pass before every frame,
     * the way the accelerator's frame clock does. Waits, the timer and the calendar all follow it,
     * so a work that reads the clock gives the same values every time. Uses a page of its own.
     */
    async function runVirtual(project, ticks, opts = {}) {
        const stepMs = opts.stepMs ?? 20;
        const { page, frame } = await enginePage();
        try {
            await frame.evaluate(pagePrepare, { project, seed: opts.seed ?? null });
            await page.clock.install();
            await page.clock.pauseAt(new Date(Date.now() + 60000));
            // what waits on a timer inside the page only goes on while the clock is pushed
            const pumped = async (promise) => {
                let settled = false;
                let failure = null;
                promise.then(() => { settled = true; }, (err) => { settled = true; failure = err; });
                while (!settled) await page.clock.runFor(5);
                if (failure) throw failure;
                return promise;
            };
            await pumped(frame.evaluate(pageStart));
            const clockBase = await frame.evaluate(() => Date.now()); // the calendar the work sees is this plus stepMs a frame
            let done = 0;
            for (let i = 0; i < ticks; i++) {
                await page.clock.runFor(stepMs);
                const alive = await frame.evaluate(pageTick, { keys: opts.keys?.[i + 1] ?? null, sync: true });
                if (!alive) break;
                done++;
            }
            const out = await frame.evaluate(pageCollect);
            out.ticks = done;
            out.clockBase = clockBase;
            return out;
        } finally {
            await page.close();
        }
    }

    return { run, runVirtual, problems, context, close: () => browser.close() };
}
