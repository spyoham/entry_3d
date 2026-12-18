// Frame times of two small game-like scenes, on a real graphics card: 30 clones that change their colour effect
// every frame, and 30 clones that ask "touching the player?" every frame. For each frame: the time in the blocks
// (Entry.engine.update) and the time to draw the stage (Entry.stage.updateForce).
//   node bench6.mjs [config,...] [--gpu]  -> out/bench6.<config>.<mode>.json
import fs from 'node:fs';
import path from 'node:path';
import { B, newId } from '../expfn/lib.mjs';
import { packEnt } from '../cplot/pack.mjs';
import { openEditor, loadEnt, prepare, readState, HERE } from './lib.mjs';
import { CONFIGS } from './configs.mjs';
import { circle } from './png.mjs';

const V = {}, vars = [];
const variable = (name, value = 0) => { const id = newId(); V[name] = id; vars.push({ name, id, value, variableType: 'variable', visible: false, isCloud: false, isRealTime: false, cloudDate: false, object: null, x: 0, y: 0 }); };
['phase', 'done', 'hits'].forEach(n => variable(n));
const num = (v) => B('number', [String(v)]);
const get = (n) => B('get_variable', [V[n], null]);
const set = (n, e) => B('set_variable', [V[n], e, null]);
const calc = (a, op, b) => B('calc_basic', [a, op, b]);
const eq = (a, b) => B('boolean_basic_operator', [a, 'EQUAL', b]);
const rand = (a, b) => B('calc_rand', [null, num(a), null, num(b), null]);
const N = 30, SECONDS = 3;
const scene = (phase, obj) => [set('phase', num(phase)), B('repeat_basic', [num(N), null], [[B('create_clone', [obj, null])]]), B('wait_second', [num(SECONDS), null]), set('phase', num(0)), B('wait_second', [num(0.5), null])];
const main = [B('when_run_button_click', [null]), B('wait_second', [num(0.5), null]), ...scene(1, 'FX'), ...scene(2, 'HIT'), set('done', num(1))];
main[0].x = 50; main[0].y = 30;
const place = () => B('locate_xy', [rand(-200, 200), rand(-100, 100), null]);
const fx = [B('when_clone_start', [null]), place(), B('repeat_while_true', [eq(get('phase'), num(1)), 'while', null], [[B('change_effect_amount', ['color', num(3), null])]]), B('delete_clone', [null])];
const hit = [B('when_clone_start', [null]), B('locate_xy', [rand(-40, 40), rand(-40, 40), null]),
    B('repeat_while_true', [eq(get('phase'), num(2)), 'while', null], [[B('_if', [B('reach_something', [null, 'main', null]), null], [[set('hits', calc(get('hits'), 'PLUS', num(1)))]])]]), B('delete_clone', [null])];
for (const s of [fx, hit]) { s[0].x = 50; s[0].y = 30; }
const pic = (id, rgb) => [{ id, name: id, buf: circle(96, rgb), w: 96, h: 96 }];
const file = path.join(HERE, 'bench6.ent');
packEnt(file, { name: '새 엔진 장면 측정', tmpDir: path.join(HERE, '.tmp', 'pack6'), variables: vars, functions: [], speed: 60,
    objects: [
        { id: 'main', name: 'main', pictures: pic('p1', [37, 125, 224]), entity: { x: 0, y: 0 }, script: [main] },
        { id: 'FX', name: 'FX', pictures: pic('p2', [244, 114, 48]), entity: { x: -220, y: 120, scaleX: 0.5, scaleY: 0.5 }, script: [fx] },
        { id: 'HIT', name: 'HIT', pictures: pic('p3', [0, 184, 148]), entity: { x: 220, y: 120 }, script: [hit] },
    ] });
if (process.argv.includes('--build-only')) process.exit(0);

const which = (process.argv.slice(2).find(a => !a.startsWith('--')) || 'release,npm-dev.10,dev-turbo').split(',');
const mode = process.argv.includes('--gpu') ? 'gpu' : 'headless';
const launch = mode === 'gpu' ? { channel: 'chromium', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] } : {};
const stat = (a) => { const s = [...a].sort((x, y) => x - y); const at = (p) => (s.length ? +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(3) : null); return { n: s.length, median: at(0.5), p90: at(0.9) }; };
for (const c of which) {
    const { browser, page, errors } = await openEditor({ engine: CONFIGS[c].engine, ...launch });
    try {
        await loadEnt(page, file);
        await prepare(page, { flags: CONFIGS[c].flags, hiresTimer: false });
        await page.evaluate(() => {
            const E = window.Entry;
            const phase = () => { const v = E.variableContainer.variables_.find(v => v.name_ === 'phase'); return v ? Number(v.value_) : 0; };
            window.__f = { update: { 1: [], 2: [] }, draw: { 1: [], 2: [] } };
            const update = E.engine.update, draw = E.stage.updateForce;
            E.engine.update = function () { const t0 = performance.now(); update.call(E.engine); const p = phase(); if (window.__f.update[p]) window.__f.update[p].push(performance.now() - t0); };
            E.stage.updateForce = function () { const t0 = performance.now(); draw.call(this); const p = phase(); if (window.__f.draw[p]) window.__f.draw[p].push(performance.now() - t0); };
            clearInterval(E.engine.ticker);
            E.engine.ticker = setInterval(E.engine.update, Math.floor(1000 / E.FPS));
        });
        const t0 = Date.now();
        await page.evaluate(() => window.Entry.engine.toggleRun());
        let done = false;
        while (Date.now() - t0 < 120000) { const s = await readState(page, ['done'], []); if (s.done == 1) { done = true; break; } await page.waitForTimeout(200); }
        const f = await page.evaluate(() => window.__f);
        const hits = (await readState(page, ['hits'], [])).hits;
        // the first half second of each scene is the clones being made
        const cut = (a) => a.slice(Math.min(a.length, 40));
        const out = { when: new Date().toISOString(), config: c, mode, done, clones: N, hits,
            effect: { blocks: stat(cut(f.update[1])), draw: stat(cut(f.draw[1])) }, touching: { blocks: stat(cut(f.update[2])), draw: stat(cut(f.draw[2])) }, errors: errors.slice(0, 3) };
        fs.writeFileSync(path.join(HERE, 'out', `bench6.${c}.${mode}.json`), JSON.stringify(out, null, 1));
        console.log(`== bench6 ${c} ${mode}: done=${done} hits=${hits}`, errors.slice(0, 2));
        console.log(`   ${N} clones change colour effect: blocks ${JSON.stringify(out.effect.blocks)} draw ${JSON.stringify(out.effect.draw)}`);
        console.log(`   ${N} clones ask touching:         blocks ${JSON.stringify(out.touching.blocks)} draw ${JSON.stringify(out.touching.draw)}`);
    } finally { await browser.close().catch(() => {}); }
}
