// Run an .ent in the local editor page (entry-vibe-coding, localhost:3000) with a chosen build of entryjs.
//   engine: 'release' = dist-release (origin/build, v3.20261123.361 = what playentry.org serves, 2026-12-18)
//           'develop' = dist-develop (origin/dist/develop, built by CI from 6f29e8278 = PR #3160 merged)
//           'local'   = whatever the editor page ships (not replaced)
//   flags:  set on Entry before the run, e.g. { useTurboCompiler: false, useBlockCompiler: false }
// The page asks for lib/entry-js/dist/* and lib/entry-js/extern/*; both are answered from the chosen folder.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { ensureServer } from '../gmp/erun.mjs';
const require = createRequire(new URL('../../entry-vibe-coding/package.json', import.meta.url));
const { chromium } = require('@playwright/test');
export const HERE = path.dirname(url.fileURLToPath(import.meta.url));
const MIME = { '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.wasm': 'application/wasm', '.txt': 'text/plain' };
export const ENGINES = { release: 'dist-release', develop: 'dist-develop',
    // builds of the develop branch that CI published on npm (@entrylabs/entry, tag dev), one after each merge; see README
    'dev.2': 'npm/4.0.27-dev.2', 'dev.6': 'npm/4.0.27-dev.6', 'dev.9': 'npm/4.0.27-dev.9', 'dev.10': 'npm/4.0.27-dev.10' };

export async function openEditor({ engine = 'develop', headless = true, viewport = { width: 1280, height: 800 }, args = [], channel } = {}) {
    await ensureServer();
    const browser = await chromium.launch({ headless, args, ...(channel ? { channel } : {}) });
    const page = await browser.newPage({ viewport });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    const served = [];
    if (ENGINES[engine]) {
        const root = path.join(HERE, ENGINES[engine]);
        await page.route(/\/lib\/entry-js\/(dist|extern)\//, (route) => {
            const u = new URL(route.request().url());
            const rel = decodeURIComponent(u.pathname.replace(/^.*\/lib\/entry-js\//, ''));
            const file = path.join(root, rel);
            if (!file.startsWith(root) || !fs.existsSync(file)) { served.push('MISSING ' + rel); return route.fulfill({ status: 404, body: '' }); }
            served.push(rel);
            return route.fulfill({ status: 200, contentType: MIME[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file) });
        });
    }
    await page.goto('http://localhost:3000/editor.html');
    await page.waitForFunction(() => typeof Entry !== 'undefined' && Entry.engine, null, { timeout: 90000 });
    await page.waitForTimeout(1500);
    return { browser, page, errors, served };
}

export async function loadEnt(page, file) {
    const b64 = fs.readFileSync(file).toString('base64');
    const ok = await page.evaluate(async (b64) => {
        const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
        const fd = new FormData(); fd.append('ent', new Blob([bin]), 'x.ent');
        const r = await fetch('/api/load', { method: 'POST', body: fd });
        if (!r.ok) return false;
        Entry.clearProject(); Entry.loadProject(await r.json()); return true;
    }, b64);
    if (!ok) throw new Error('load failed');
    await page.waitForTimeout(1500);
}

// flags + measuring hooks. hiresTimer: the timer block reads the wall clock (the project timer only moves between ticks).
export async function prepare(page, { flags = {}, hiresTimer = true } = {}) {
    await page.evaluate(({ flags, hiresTimer }) => {
        for (const [k, v] of Object.entries(flags)) Entry[k] = v;
        window.__turboMiss = [];
        Entry.turboDebug = (e) => { window.__turboMiss.push(String(e && e.message || e)); };
        if (hiresTimer) Entry.block.get_project_timer_value.func = () => performance.now() / 1000;
    }, { flags, hiresTimer });
}

export const readState = (page, vars, lists) => page.evaluate(({ names, lnames }) => {
    const out = {};
    const V = Entry.variableContainer;
    for (const n of names) { const v = V.variables_.find(v => v.name_ === n); out[n] = v ? v.value_ : undefined; }
    for (const n of lnames) { const v = V.lists_.find(v => v.name_ === n); out[n] = v ? v.array_.map(x => x.data) : undefined; }
    return out;
}, { names: vars, lnames: lists });

export async function runOn(file, { engine = 'develop', flags = {}, vars = [], lists = [], timeout = 600000, hiresTimer = true, onPage, after, headless = true } = {}) {
    const { browser, page, errors, served } = await openEditor({ engine, headless });
    try {
        await loadEnt(page, file);
        await prepare(page, { flags, hiresTimer });
        if (onPage) await onPage(page);
        const t0 = Date.now();
        await page.evaluate(() => Entry.engine.toggleRun());
        let done = false;
        while (Date.now() - t0 < timeout) {
            const d = await page.evaluate(() => { const v = Entry.variableContainer.variables_.find(v => v.name_ === 'done'); return v ? v.value_ : null; });
            if (d == 1) { done = true; break; }
            await page.waitForTimeout(100);
        }
        const res = await readState(page, vars, lists);
        const miss = await page.evaluate(() => window.__turboMiss || []);
        const info = await page.evaluate(() => ({ turbo: !!Entry.TurboCompiler, blockc: !!Entry.BlockCompiler, webgl: !!(Entry.options && Entry.options.useWebGL), flags: { useTurboCompiler: Entry.useTurboCompiler, useBlockCompiler: Entry.useBlockCompiler, turboFastMath: Entry.turboFastMath } }));
        if (after) await after(page);
        return { done, ms: Date.now() - t0, vars: res, errors, miss, info, served: served.length };
    } finally { await browser.close(); }
}
