// MAC/s (multiply and add) of the compiled code, both modes.
//   node test/macbench.mjs [file.ent] [--src] [--browser] [--tessvm]
// --browser: in headless Chromium, where a work really runs (Node's V8 is a different build).
// --tessvm: with the tessvm setting on (the work is given a $TESSVM variable, as tessvm's own bench does).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { loadProject } from './harness.mjs';
import { Vm } from '../src/runtime.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--')) ?? path.join(here, 'data/macbench.ent');
const meta = JSON.parse(fs.readFileSync(file.replace(/\.ent$/, '.json'), 'utf8'));
const project = await loadProject(file);
const tessvm = args.includes('--tessvm');
if (tessvm) project.variables.push({ name: '$TESSVM', id: 'tessvmflag', value: 0, variableType: 'variable', visible: false, isCloud: false, isRealTime: false, object: null, x: 0, y: 0 });

/** Runs the bench work in one mode; self-contained so that it can be sent to a page. */
function bench(Machine, project, meta, mode, tessvm, wantSource) {
    const vm = new Machine(project, { mode, tessvm, clock: 'frame' });
    const phaseIndex = vm.model.globals.findIndex((v) => v.name === 'phase');
    const phase = () => vm.globalGet[phaseIndex]();
    const best = {};
    vm.start();
    let last = 0;
    for (let f = 0; f < 5000 && phase() !== 999; f++) {
        const t0 = performance.now();
        vm.tick();
        const dt = performance.now() - t0;
        const p = phase();
        if (p !== last && p !== 999 && p > 0) {
            const name = meta.names[(p % 100) - 1];
            if (!(dt >= best[name])) best[name] = dt;
            last = p;
        }
    }
    const res = vm.lists[vm.model.lists.findIndex((v) => v.name === 'res')];
    return { best, results: res.slice(0, 4), errors: vm.errors.map((e) => e.message), unknown: vm.unknown, source: wantSource ? vm.source : null };
}
const show = (mode, r) => {
    if (r.source) console.log(r.source);
    if (r.unknown.length) console.log('unknown blocks', r.unknown);
    if (r.errors.length) console.log('errors', r.errors);
    console.log(`mode ${mode}:`, meta.names.map((n) => `${n} ${(meta.N / r.best[n] / 1000).toFixed(1)} M/s`).join(' | '));
    console.log('  results', r.results.join(', '));
};

if (args.includes('--browser')) {
    const { serveSources } = await import('./real/mine.mjs');
    const require = createRequire(path.join(here, '../../../entry-vibe-coding/package.json'));
    const { chromium } = require('playwright');
    const served = await serveSources();
    const browser = await chromium.launch();
    try {
        const page = await browser.newPage();
        await page.goto(served.base + '/test/real/mine.html');
        await page.waitForFunction(() => window.accelReady === true);
        console.log('in', await page.evaluate(() => navigator.userAgent.match(/Chrome\/[\d.]+/)?.[0] ?? navigator.userAgent));
        for (const mode of ['entry', 'js']) {
            // eslint-disable-next-line no-new-func
            const r = await page.evaluate(({ src, project, meta, mode, tessvm }) => new Function('return ' + src)()(window.AccelVm, project, meta, mode, tessvm, false),
                { src: bench.toString(), project, meta, mode, tessvm });
            show(mode, r);
        }
    } finally {
        await browser.close();
        served.close();
    }
} else {
    for (const mode of ['entry', 'js']) show(mode, bench(Vm, project, meta, mode, tessvm, args.includes('--src')));
}
process.exit(0);
