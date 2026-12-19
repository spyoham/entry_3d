// Multiply-and-add throughput of the site's own engine in a work's player (the page of test/real/entry.mjs, Entry
// started as type 'minimize', which is what a visitor of a work's page gets), with the bench work of
// test/macbench.mjs: each phase does N multiply-adds inside one frame, the frame is timed.
//   node article/macentry.mjs [--rounds 2] [--out file.json]      -> article/out/mac-entry.json (a list of runs)
// A frame takes 12 to 35 seconds on this engine, and its page has stopped answering in the third round of the bench
// (seen twice with _work/turbo/macrun.mjs), so the run ends after --rounds rounds, and a frame that does not come
// back in five minutes ends it with what was measured until then.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openRealEntry, pagePrepare, pageStart } from '../test/real/entry.mjs';
import { loadProjectWithPictures } from '../test/harness.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const outFile = args.includes('--out') ? path.resolve(args[args.indexOf('--out') + 1]) : path.join(here, 'out', 'mac-entry.json');
const rounds = args.includes('--rounds') ? Number(args[args.indexOf('--rounds') + 1]) : 2;
const file = path.join(here, '..', 'test', 'data', 'macbench.ent');
const meta = JSON.parse(fs.readFileSync(file.replace(/\.ent$/, '.json'), 'utf8'));
const project = await loadProjectWithPictures(file);

const real = await openRealEntry();
try {
    const { frame } = await real.enginePage();
    await frame.evaluate(pagePrepare, { project, seed: null });
    await frame.evaluate(pageStart);
    const best = {}, seen = {};
    let last = 0, phase = 0, stopped = null;
    const t0 = Date.now();
    const enough = () => meta.names.every((n) => (seen[n] ?? 0) >= rounds);
    for (let f = 0; f < 5000 && phase !== 999 && !enough(); f++) {
        const tick = frame.evaluate(() => {
            const E = window.Entry;
            if (!E.engine.isState('run')) return null;
            const a = performance.now();
            window.__gate.open = true;
            try { E.engine.update(); } finally { window.__gate.open = false; }
            const dt = performance.now() - a;
            const v = E.variableContainer.variables_.find((x) => x.name_ === 'phase');
            return { dt, phase: v ? Number(v.value_) : 0 };
        });
        tick.catch(() => {});
        const r = await Promise.race([tick, new Promise((res) => setTimeout(() => res('late'), 300000))]);
        if (r === 'late') { stopped = 'a frame did not come back in five minutes'; break; }
        if (!r) { stopped = 'the work stopped'; break; }
        phase = r.phase;
        if (phase !== last && phase !== 999 && phase > 0) {
            const name = meta.names[(phase % 100) - 1];
            if (!(r.dt >= best[name])) best[name] = r.dt;
            seen[name] = (seen[name] ?? 0) + 1;
            console.log(`  ${Math.round((Date.now() - t0) / 1000)} s: phase ${phase} ${name} ${r.dt.toFixed(0)} ms`);
            last = phase;
        }
    }
    const late = () => new Promise((res) => setTimeout(() => res(null), 20000));
    const results = stopped === 'a frame did not come back in five minutes' ? null : await Promise.race([frame.evaluate(() => { const l = window.Entry.variableContainer.lists_.find((v) => v.name_ === 'res'); return l ? l.array_.slice(0, 4).map((x) => x.data) : null; }), late()]);
    const engine = stopped === 'a frame did not come back in five minutes' ? null : await Promise.race([frame.evaluate(() => window.Entry.version ?? null), late()]);
    const mps = Object.fromEntries(meta.names.map((n) => [n, best[n] ? +(meta.N / best[n] / 1000).toFixed(4) : null]));
    const run = { when: new Date().toISOString(), engine, finished: phase === 999, rounds: seen, stopped, seconds: Math.round((Date.now() - t0) / 1000), N: meta.N, mps, results };
    const all = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, 'utf8')) : [];
    all.push(run);
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    fs.writeFileSync(outFile, JSON.stringify(all, null, 1) + '\n');
    console.log(`entry engine ${engine ?? ''} (player page): ${meta.names.map((n) => `${n} ${mps[n]} M/s`).join(' | ')} | ${run.finished ? 'finished' : stopped ? `ended: ${stopped}` : `${rounds} rounds`} in ${run.seconds} s | results ${JSON.stringify(results)}`);
} finally {
    await Promise.race([real.close(), new Promise((res) => setTimeout(res, 15000))]);
}
process.exit(0);
