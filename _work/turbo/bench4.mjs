// The drawing side of the change, which needs a real graphics card to mean anything: pixel collision,
// colour and brightness effects (createjs re-caches the picture through getImageData), stamps (merged into one canvas).
// Block times as in bench3; drawing times by timing Entry.stage.updateForce per phase.
//   node bench4.mjs [config,...] [--headed | --gpu]  -> out/bench4.<config>.<mode>.json
import fs from 'node:fs';
import path from 'node:path';
import { B, newId, list } from '../expfn/lib.mjs';
import { packEnt } from '../cplot/pack.mjs';
import { openEditor, loadEnt, prepare, readState, HERE } from './lib.mjs';
import { CONFIGS } from './configs.mjs';
import { circle } from './png.mjs';

const V = {}, L = {}, vars = [];
const variable = (name, value = 0) => { const id = newId(); V[name] = id; vars.push({ name, id, value, variableType: 'variable', visible: false, isCloud: false, isRealTime: false, cloudDate: false, object: null, x: 0, y: 0 }); };
['T', 'done', 'phase', 'i'].forEach(n => variable(n));
{ const id = newId(); L.R = id; vars.push(list('R', id, [])); }
const num = (v) => B('number', [String(v)]);
const get = (n) => B('get_variable', [V[n], null]);
const set = (n, e) => B('set_variable', [V[n], e, null]);
const calc = (a, op, b) => B('calc_basic', [a, op, b]);
const timer = () => B('get_project_timer_value', [null, 0]);
const trick = () => B('wait_until_true', [B('boolean_not', [null, B('continue_repeat', [null]), null]), null]);
const repeat = (n, body) => B('repeat_basic', [num(n), null], [body]);
const push = (e) => B('add_value_to_list', [e, L.R, null]);
const record = (label, e) => [push(B('text', [label])), push(e)];
const elapsedMs = () => calc(calc(timer(), 'MINUS', get('T')), 'MULTI', num(1000));
const functions = [];
function fn(name, bodyOf, { locals = [] } = {}) {
    const id = newId();
    const loc = Object.fromEntries(locals.map(n => [n, `${id}_${newId()}`]));
    const label = { ...B('function_field_label', [name, null]), copyable: false };
    functions.push({ id, type: 'normal', localVariables: locals.map(n => ({ name: n, value: 0, id: loc[n] })), useLocalVariables: locals.length > 0,
        content: JSON.stringify([[B('function_create', [label, null], [bodyOf({ loc })])]]) });
    return () => B(`func_${id}`, [null]);
}
function measure(label, mk, { per = 10, turns = 100, rounds = 5 } = {}) {
    const f = fn('m_' + newId(), ({ loc }) => [repeat(turns, [...Array.from({ length: per }, (_, k) => mk(k, { t: loc.t })), trick()])], { locals: ['t'] });
    return repeat(rounds, [set('T', timer()), f(), ...record(label + '|' + per + '|' + turns, elapsedMs()), B('wait_second', [num(0), null])]);
}
const loc = (c, e) => B('set_func_variable', [c.t, e, null]);
const STAMPS = 1500, FRAMES = 90;
const stampAll = fn('도장', () => [repeat(STAMPS, [
    set('i', calc(get('i'), 'PLUS', num(1))),
    B('locate_xy', [calc(B('quotient_and_mod', [null, calc(get('i'), 'MULTI', num(37)), null, num(440), null, 'MOD']), 'MINUS', num(220)),
        calc(B('quotient_and_mod', [null, calc(get('i'), 'MULTI', num(91)), null, num(240), null, 'MOD']), 'MINUS', num(120)), null]),
    B('brush_stamp', [null]), trick()])]);
const moveFrames = () => repeat(FRAMES, [B('move_x', [num(1), null])]);   // a plain loop: one turn a frame, the stage is drawn every frame
const main = [B('when_run_button_click', [null]), B('choose_project_timer_action', [null, 'START', null, null]), B('wait_second', [num(0.5), null]),
    set('phase', num(1)),
    measure('touching object (overlapping)', (k, c) => loc(c, B('reach_something', [null, 'TGT2', null])), { per: 10, turns: 200 }),
    B('locate_xy', [num(235), num(0), null]),
    measure('touching wall (at the edge)', (k, c) => loc(c, B('reach_something', [null, 'wall', null])), { per: 10, turns: 200 }),
    B('locate_xy', [num(0), num(0), null]),
    measure('change color effect', (k) => B('change_effect_amount', ['color', num(k % 2 ? 7 : -3), null]), { per: 10, turns: 20 }),
    B('erase_all_effects', [null]),
    measure('change brightness effect', (k) => B('change_effect_amount', ['brightness', num(k % 2 ? 7 : -3), null]), { per: 10, turns: 20 }),
    B('erase_all_effects', [null]),
    measure('change transparency effect', (k) => B('change_effect_amount', ['transparency', num(k % 2 ? 7 : -3), null]), { per: 10, turns: 200 }),
    B('erase_all_effects', [null]),
    // drawing with nothing stamped
    B('set_scale_size', [num(40), null]), B('locate_xy', [num(-200), num(0), null]), B('wait_second', [num(0.2), null]),
    set('phase', num(2)), moveFrames(), set('phase', num(0)),
    // stamp, then draw with the stamps on the stage
    set('T', timer()), stampAll(), ...record(`stamp|1|${STAMPS}`, elapsedMs()),
    B('locate_xy', [num(-200), num(0), null]), B('wait_second', [num(0.5), null]),
    set('phase', num(3)), moveFrames(), set('phase', num(0)),
    B('brush_erase_all', [null]), B('wait_second', [num(0.2), null]),
    set('done', num(1))];
main[0].x = 50; main[0].y = 30;
const SIZE = 96;
const pic = (id, rgb) => [{ id, name: id, buf: circle(SIZE, rgb), w: SIZE, h: SIZE }];
const file = path.join(HERE, 'bench4.ent');
packEnt(file, { name: '새 엔진 그리기 측정', tmpDir: path.join(HERE, '.tmp', 'pack4'), variables: vars, functions, speed: 60,
    objects: [
        { id: 'main', name: 'main', pictures: pic('p1', [37, 125, 224]), entity: { x: 0, y: 0 }, script: [main] },
        { id: 'TGT2', name: 'TGT2', pictures: pic('pt2', [242, 166, 0]), entity: { x: 48, y: 0 }, script: [[]] },
    ] });
if (process.argv.includes('--build-only')) process.exit(0);

const which = (process.argv.slice(2).find(a => !a.startsWith('--')) || 'release,dev-turbo').split(',');
const mode = process.argv.includes('--headed') ? 'headed' : process.argv.includes('--gpu') ? 'gpu' : 'headless';
const launch = mode === 'headed' ? { headless: false, args: ['--window-size=1300,900'] }
    : mode === 'gpu' ? { headless: true, channel: 'chromium', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] } : { headless: true };
fs.mkdirSync(path.join(HERE, 'out'), { recursive: true });
for (const c of which) {
    const { browser, page, errors } = await openEditor({ engine: CONFIGS[c].engine, ...launch });
    try {
        await loadEnt(page, file);
        await prepare(page, { flags: CONFIGS[c].flags });
        const gpu = await page.evaluate(() => {
            const E = window.Entry;
            const k = document.createElement('canvas'); const gl = k.getContext('webgl'); const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
            const phase = () => { const v = E.variableContainer.variables_.find(v => v.name_ === 'phase'); return v ? Number(v.value_) : 0; };
            window.__draw = { 2: [], 3: [] };
            const real = E.stage.updateForce;
            E.stage.updateForce = function () { const t0 = performance.now(); real.call(this); const p = phase(); if (window.__draw[p]) window.__draw[p].push(performance.now() - t0); };
            return gl ? String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) : 'no webgl';
        });
        const t0 = Date.now();
        await page.evaluate(() => window.Entry.engine.toggleRun());
        let done = false;
        while (Date.now() - t0 < 900000) { const s = await readState(page, ['done'], []); if (s.done == 1) { done = true; break; } await page.waitForTimeout(200); }
        const st = await readState(page, [], ['R']);
        const draw = await page.evaluate(() => window.__draw);
        const raw = {}; const R = st.R || [];
        for (let k = 0; k < R.length; k += 2) (raw[R[k]] ??= []).push(Number(R[k + 1]));
        const us = {};
        for (const [k, v] of Object.entries(raw)) { const [label, per, turns] = k.split('|'); us[label] = +(Math.min(...v) / Number(turns) / Number(per) * 1000).toFixed(3); }
        const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? +s[Math.floor(s.length / 2)].toFixed(3) : null; };
        const out = { when: new Date().toISOString(), config: c, mode, renderer: gpu, done, us, drawMs: { empty: med(draw[2]), stamps: med(draw[3]), nEmpty: draw[2].length, nStamps: draw[3].length, stampsCount: STAMPS }, raw, errors: errors.slice(0, 4) };
        fs.writeFileSync(path.join(HERE, 'out', `bench4.${c}.${mode}.json`), JSON.stringify(out, null, 1));
        console.log(`== bench4 ${c} ${mode} [${gpu}] done=${done}`);
        for (const [k, v] of Object.entries(us)) console.log('  ' + k.padEnd(36), String(v).padStart(10), 'us');
        console.log('  draw a frame (ms, median): no stamps', out.drawMs.empty, `(${out.drawMs.nEmpty} frames)`, `| ${STAMPS} stamps`, out.drawMs.stamps, `(${out.drawMs.nStamps} frames)`, errors.slice(0, 2));
    } finally { await browser.close().catch(() => {}); }
}
