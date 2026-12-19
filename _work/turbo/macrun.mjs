// Multiply-and-add throughput (the work of _work/accel/test/macbench.mjs, the same one tessvm's own bench uses)
// on the real Entry engine: each phase does N multiply-adds inside one tick; the tick is timed.
//   node macrun.mjs [config,config...] [--out file.json]  -> out/mac.json   (M MAC/s per phase)
// --out: another file for the result (out/mac.json holds the values of the write-up on the new engine)
import fs from 'node:fs';
import path from 'node:path';
import { openEditor, loadEnt, prepare, HERE } from './lib.mjs';
import { CONFIGS } from './configs.mjs';
const file = path.join(HERE, '..', 'accel', 'test', 'data', 'macbench.ent');
const meta = JSON.parse(fs.readFileSync(file.replace(/\.ent$/, '.json'), 'utf8'));
const argv = process.argv.slice(2), outAt = argv.indexOf('--out');
const which = (argv.find((a, i) => !a.startsWith('--') && i !== outAt + 1) || 'release,dev-block,dev-turbo,dev-fastmath').split(',');
fs.mkdirSync(path.join(HERE, 'out'), { recursive: true });
const outFile = outAt >= 0 ? path.resolve(argv[outAt + 1]) : path.join(HERE, 'out', 'mac.json');
const all = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, 'utf8')) : {};
for (const c of which) {
    const { browser, page, errors } = await openEditor({ engine: CONFIGS[c].engine });
    try {
        await loadEnt(page, file);
        await prepare(page, { flags: CONFIGS[c].flags, hiresTimer: false });
        await page.evaluate(() => {
            const E = window.Entry, real = E.engine.update;
            const phase = () => { const v = E.variableContainer.variables_.find(v => v.name_ === 'phase'); return v ? Number(v.value_) : 0; };
            window.__mac = { best: {}, last: 0, phase: 0, ticks: 0 };
            E.engine.update = function () {
                const t0 = performance.now();
                real.call(E.engine);
                const dt = performance.now() - t0;
                const p = phase(); const m = window.__mac; m.ticks++; m.phase = p;
                if (p !== m.last && p !== 999 && p > 0) { const k = (p % 100) - 1; if (!(dt >= m.best[k])) m.best[k] = dt; m.last = p; }
            };
            // the interval the engine made at boot still holds the old function
            clearInterval(E.engine.ticker);
            E.engine.ticker = setInterval(E.engine.update, Math.floor(1000 / E.FPS));
        });
        const t0 = Date.now();
        let crashed = false; page.on('crash', () => { crashed = true; });
        await page.evaluate(() => window.Entry.engine.toggleRun());
        let st = null, seen = -1;
        while (Date.now() - t0 < 40 * 60 * 1000 && !crashed) {
            const now = await Promise.race([page.evaluate(() => window.__mac).catch(() => null), new Promise(r => setTimeout(() => r(undefined), 120000))]);
            if (now) st = now;
            if (st && st.phase !== seen) { seen = st.phase; if (process.argv.includes('--verbose')) console.log(`   ${c}: phase ${seen} at ${Math.round((Date.now() - t0) / 1000)} s, best ${JSON.stringify(st.best)}`); }
            if (st && st.phase === 999) break;
            await new Promise(r => setTimeout(r, 500));
        }
        if (crashed) errors.unshift('the page crashed');
        const res = await page.evaluate(() => { const l = window.Entry.variableContainer.lists_.find(v => v.name_ === 'res'); return l ? l.array_.slice(0, 4).map(x => x.data) : null; });
        const mps = Object.fromEntries(meta.names.map((n, i) => [n, st && st.best[i] ? +(meta.N / st.best[i] / 1000).toFixed(3) : null]));
        all[c] = { when: new Date().toISOString(), N: meta.N, ms: st ? Object.fromEntries(meta.names.map((n, i) => [n, st.best[i] ? +st.best[i].toFixed(1) : null])) : null, mps, results: res, finished: !!(st && st.phase === 999), seconds: Math.round((Date.now() - t0) / 1000), errors: errors.slice(0, 3) };
        fs.writeFileSync(outFile, JSON.stringify(all, null, 1));
        console.log(`== mac ${c}: ${all[c].finished ? 'finished' : 'NOT finished'} in ${all[c].seconds}s`, JSON.stringify(mps), 'results', JSON.stringify(res), errors.slice(0, 2));
    } finally { await browser.close().catch(() => {}); }
}
