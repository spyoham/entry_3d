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
    E.Loader.loaded = false;
    await E.loadProject(project);
    // when the last picture is there Entry puts the objects in order once more, and drops the clones made by then: on the
    // site a work starts after that
    for (let i = 0; i < 300 && !(E.Loader.loaded && E.Loader.isLoaded()); i++) await new Promise((r) => setTimeout(r, 10));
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
        const stop = E.Utils.stopProjectWithToast; // (which block stopped the work, and why)
        E.Utils.stopProjectWithToast = function (scope, message, error) { window.__errors.push(`${scope?.block?.type ?? scope?.type}: ${error?.message ?? error ?? message}`); return stop.apply(this, arguments); };
    }
}

export async function pageStart() {
    await window.Entry.engine.toggleRun();
}

/**
 * One frame (or none when the work has stopped). `sync`: bring the timer's value up to the clock first.
 * Where the page kept the real clock (window.__realNow, see runVirtual's `timed`), the time the engine
 * took for the frame is added to window.__tickMs.
 */
function pageTick({ keys, sync }) {
    const E = window.Entry;
    if (!E.engine.isState('run')) return false;
    for (const code of keys || []) E.container.mapEntityIncludeCloneOnScene(E.engine.raiseKeyEvent, ['keyPress', code]);
    if (sync && E.engine.projectTimer && E.engine.projectTimer.isInit) E.engine.updateProjectTimer();
    const now = window.__realNow;
    const t0 = now ? now() : 0;
    window.__gate.open = true;
    try { E.engine.update(); } finally {
        window.__gate.open = false;
        if (now) window.__tickMs = (window.__tickMs || 0) + (now() - t0);
    }
    return true;
}

/**
 * Takes the page's animation frames in hand, or gives them back. In hand, a frame comes only when
 * the test says so (pageTickAndTurn with `raf`), once after every frame of the work. Left to the
 * browser, a frame now and then falls between the work's frame and the test's own request for one:
 * what the work asked for in that frame then runs, asks again, and that runs before the next frame
 * of the work too, a frame of the work earlier than every other time.
 */
export function pageHoldFrames(hold) {
    if (hold && !window.__frames) {
        const real = { request: window.requestAnimationFrame, cancel: window.cancelAnimationFrame };
        const held = { real, list: [], id: 1e9 };
        window.__frames = held;
        window.requestAnimationFrame = (cb) => { held.list.push([++held.id, cb]); return held.id; };
        window.cancelAnimationFrame = (id) => { if (id > 1e9) held.list = held.list.filter(([i]) => i !== id); else real.cancel.call(window, id); };
    } else if (!hold && window.__frames) {
        const held = window.__frames;
        window.requestAnimationFrame = held.real.request;
        window.cancelAnimationFrame = held.real.cancel;
        for (const [, cb] of held.list) window.requestAnimationFrame(cb);
        window.__frames = null;
    }
}

/**
 * The same followed by a turn of the event loop (broadcasts are sent from a timer). `raf`: an
 * animation frame comes as well (a value function that waits goes on from there in Entry).
 */
export async function pageTickAndTurn({ keys, raf }) {
    const E = window.Entry;
    if (!E.engine.isState('run')) return false;
    for (const code of keys || []) E.container.mapEntityIncludeCloneOnScene(E.engine.raiseKeyEvent, ['keyPress', code]);
    window.__gate.open = true;
    try { E.engine.update(); } finally { window.__gate.open = false; }
    await new Promise((r) => setTimeout(r, 0));
    const held = window.__frames;
    if (raf && held) {
        const due = held.list; // what is asked for from inside these waits for the next one, as in the browser
        held.list = [];
        const now = performance.now();
        for (const [, cb] of due) { try { cb(now); } catch (err) { setTimeout(() => { throw err; }, 0); } }
        await new Promise((r) => setTimeout(r, 0));
    } else if (raf) await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
    return true;
}

export function pageCollect() {
    const E = window.Entry;
    const enc = (v) => (typeof v === 'number' ? { n: String(v), z: Object.is(v, -0) } : typeof v === 'string' ? { s: v } : { o: String(v), t: typeof v });
    const objectName = (id) => { const o = id && E.container.getObject(id); return o ? o.name + '.' : ''; };
    const out = { vars: {}, lists: {}, objects: [], errors: window.__errors, state: E.engine.state };
    for (const v of E.variableContainer.variables_) out.vars[objectName(v.object_) + v.getName()] = enc(v.getValue());
    for (const l of E.variableContainer.lists_) out.lists[objectName(l.object_) + l.getName()] = l.getArray().map((x) => enc(x.data));
    const stateOf = (e) => ({ x: e.getX(), y: e.getY(), rotation: e.getRotation(), direction: e.getDirection(),
        scaleX: e.getScaleX(), scaleY: e.getScaleY(), visible: e.getVisible() });
    // (the clones' looks too. Not the width of a text box of one line: Entry measures the letters, the tests' works say anything)
    const lookOf = (e) => ({ ...(e.type === 'textBox' && !e.getLineBreak() ? {} : { regX: e.getRegX(), regY: e.getRegY(), width: e.getWidth(), height: e.getHeight() }),
        text: e.getText ? String(e.getText() ?? '') : '', alpha: e.effect?.alpha ?? 1, brightness: e.effect?.brightness ?? 0 });
    // the pen, the fill and the effects of an object, and what lies over what
    const penOf = (e) => {
        const say = (p) => [p.thickness ?? 0, p.opacity, p.rgb.r, p.rgb.g, p.rgb.b, !!p.stop].join(' ');
        return { brush: e.brush && e.shapes.length ? say(e.brush) : '', paint: e.paint && e.paintShapes.length ? say({ ...e.paint, rgb: e.paint.rgb, opacity: e.paint.opacity, stop: e.paint.stop, thickness: 0 }) : '',
            dialog: e.dialog ? `${e.dialog.mode_}: ${e.dialog.message_.replace(/\n/g, '')}` : '', look: e.type === 'textBox' ? [e.fontType, e.fontSize, e.colour, e.bgColor, !!e.fontBold, !!e.fontItalic, !!e.underLine, !!e.strike].join(' ') : '',
            effects: [e.effect?.alpha ?? 1, e.effect?.brightness ?? 0, e.effect?.hue ?? 0, e.effect?.hsv ?? 0].join(' ') };
    };
    const label = (e) => e.parent.id + (e.isClone ? '#' + e.parent.clonedEntities.indexOf(e) : '');
    out.order = [...(E.stage.selectedObjectContainer?.children ?? [])].filter((c) => c.entity?.parent).map((c) => label(c.entity) + (c === c.entity.object ? '' : c.entity.shapes.includes(c) ? ' brush' : c.entity.paintShapes.includes(c) ? ' paint' : ' stamp')).join(', ');
    out.shown = [...E.variableContainer.variables_, ...E.variableContainer.lists_, ...(E.engine.projectTimer ? [E.engine.projectTimer] : [])].filter((v) => v.isVisible()).map((v) => (v === E.engine.projectTimer ? 'timer' : v.getId())).sort().join(', ');
    for (const o of E.container.getAllObjects()) {
        const e = o.entity;
        out.objects.push({ id: o.id, name: o.name, ...stateOf(e), ...penOf(e), clones: o.clonedEntities.length,
            text: e.getText ? String(e.getText()) : '', each: o.clonedEntities.map((c) => ({ ...stateOf(c), ...lookOf(c), ...penOf(c) })) });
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
    // The page is not the site's own, so its pictures of the walls would spoil the canvas on which Entry looks whether two
    // things touch: they are asked for, and given, as pictures that may be read.
    await context.addInitScript(() => {
        const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
        Object.defineProperty(HTMLImageElement.prototype, 'src', { ...src, set(v) { if (/^https?:/.test(v) && !this.crossOrigin) this.crossOrigin = 'anonymous'; src.set.call(this, v); } });
        // The fonts of the site are not in both pages: every letter is as wide as its code says, so that the widths of the
        // text boxes (and with them their sizes) can be compared.
        const letters = function (text) {
            const size = parseFloat(/([\d.]+)px/.exec(this.font)?.[1] ?? 10);
            let width = 0;
            for (const c of String(text)) width += size * (0.3 + (c.codePointAt(0) % 7) / 10);
            return { width, actualBoundingBoxAscent: size * 0.8, actualBoundingBoxDescent: size * 0.2, actualBoundingBoxLeft: 0, actualBoundingBoxRight: width, fontBoundingBoxAscent: size * 0.9, fontBoundingBoxDescent: size * 0.2 };
        };
        CanvasRenderingContext2D.prototype.measureText = letters;
        OffscreenCanvasRenderingContext2D.prototype.measureText = letters;
    });
    await context.route(/^https:\/\/playentry\.org\/.*\.(png|jpe?g|svg)(\?.*)?$/, async (route) => {
        try {
            const response = await route.fetch();
            await route.fulfill({ response, headers: { ...response.headers(), 'access-control-allow-origin': '*' } });
        } catch { /* the browser was closed meanwhile */ }
    });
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
        return runOn(shared.frame, project, ticks, opts);
    }
    /** The same in the frame of a page from enginePage() (a test that changes the page takes one of its own). */
    async function runOn(frame, project, ticks, opts = {}) {
        await frame.evaluate(pagePrepare, { project, seed: opts.seed ?? null });
        if (opts.raf === true) await frame.evaluate(pageHoldFrames, true);
        try {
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
        } finally {
            if (opts.raf === true) await frame.evaluate(pageHoldFrames, false);
        }
    }

    /**
     * The same on a clock that only moves when told to: `stepMs` of it pass before every frame,
     * the way the accelerator's frame clock does. Waits, the timer and the calendar all follow it,
     * so a work that reads the clock gives the same values every time. Uses a page of its own.
     * opts.timed: the result's `ms` is the time the engine took for the frames (Entry.engine.update
     * alone, by the real clock, which is kept aside before the page's clock is replaced). Only the
     * first run of a browser can be timed: the clock, once installed, is there for every later page
     * of the browser from its first moment (performance, Date and event times alike).
     * opts.keep: the page stays for the next such run (opening one takes some seconds).
     */
    let clockInstalled = false;
    let keptPage = null;
    async function runVirtual(project, ticks, opts = {}) {
        const stepMs = opts.stepMs ?? 20;
        const again = opts.keep ? keptPage : null;
        const { page, frame } = again ?? await enginePage();
        if (opts.keep) keptPage = { page, frame };
        try {
            if (!again) await frame.evaluate(pagePrepare, { project, seed: opts.seed ?? null });
            if (opts.timed) {
                if (clockInstalled) throw new Error('runVirtual: only the first run of a browser can be timed');
                await frame.evaluate(() => { window.__realNow = performance.now.bind(performance); window.__tickMs = 0; });
            }
            clockInstalled = true;
            if (!again) {
                await page.clock.install();
                await page.clock.pauseAt(new Date(Date.now() + 60000));
            }
            // what waits on a timer inside the page only goes on while the clock is pushed
            const pumped = async (promise) => {
                let settled = false;
                let failure = null;
                promise.then(() => { settled = true; }, (err) => { settled = true; failure = err; });
                while (!settled) await page.clock.runFor(5);
                if (failure) throw failure;
                return promise;
            };
            if (again) await pumped(frame.evaluate(pagePrepare, { project, seed: opts.seed ?? null }));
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
            if (opts.timed) out.ms = await frame.evaluate(() => window.__tickMs);
            if (opts.keep) await pumped(frame.evaluate(pageStop));
            return out;
        } catch (err) {
            keptPage = null;
            throw err;
        } finally {
            if (!opts.keep) await page.close();
        }
    }

    return { run, runOn, enginePage, runVirtual, problems, context, close: () => browser.close() };
}
