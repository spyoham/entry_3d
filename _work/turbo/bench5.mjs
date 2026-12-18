// What a value-returning function does to the new engine: a script that has such a call in a value slot is not
// compiled at all (the compiler's reason: "flow block in value: func_…"), so every block of that script runs the old way.
//   node bench5.mjs [config,...]  -> out/bench5.<config>.json   (microseconds a statement, the empty loop taken off)
import fs from 'node:fs';
import path from 'node:path';
import { B, newId, list } from '../expfn/lib.mjs';
import { packEnt } from '../cplot/pack.mjs';
import { runOn, HERE } from './lib.mjs';
import { CONFIGS } from './configs.mjs';
import { circle } from './png.mjs';

const V = {}, L = {}, vars = [];
const variable = (name, value = 0) => { const id = newId(); V[name] = id; vars.push({ name, id, value, variableType: 'variable', visible: false, isCloud: false, isRealTime: false, cloudDate: false, object: null, x: 0, y: 0 }); };
['T', 'done', 'x'].forEach(n => variable(n));
variable('a', 12345); variable('b', 678);
{ const id = newId(); L.R = id; vars.push(list('R', id, [])); }
const num = (v) => B('number', [String(v)]);
const get = (n) => B('get_variable', [V[n], null]);
const set = (n, e) => B('set_variable', [V[n], e, null]);
const calc = (a, op, b) => B('calc_basic', [a, op, b]);
const timer = () => B('get_project_timer_value', [null, 0]);
const trick = () => B('wait_until_true', [B('boolean_not', [null, B('continue_repeat', [null]), null]), null]);
const repeat = (n, body) => B('repeat_basic', [num(n), null], [body]);
const record = (label, e) => [B('add_value_to_list', [B('text', [label]), L.R, null]), B('add_value_to_list', [e, L.R, null])];
const elapsedMs = () => calc(calc(timer(), 'MINUS', get('T')), 'MULTI', num(1000));
const functions = [];
// a function that returns (its argument + 1)
const valueFn = (() => {
    const id = newId(), pid = newId();
    const chain = { ...B('function_field_string', [B(`stringParam_${pid}`, []), null]), copyable: false, assemble: false };
    const label = { ...B('function_field_label', ['더하기1', chain]), copyable: false };
    const r = `${id}_${newId()}`;
    // one statement in the body: a value function with an empty body waits a frame or two on every call (a known quirk)
    const header = B('function_create_value', [label, null, null, B('get_func_variable', [r, null])], [[B('set_func_variable', [r, calc(B(`stringParam_${pid}`, []), 'PLUS', num(1)), null])]]);
    functions.push({ id, type: 'value', localVariables: [{ name: 'r', value: 0, id: r }], useLocalVariables: true, content: JSON.stringify([[header]]) });
    return (arg) => B(`func_${id}`, [arg, null]);
})();
// the same as an ordinary function that leaves the result in a global variable
const plainFn = (() => {
    const id = newId(), pid = newId();
    const chain = { ...B('function_field_string', [B(`stringParam_${pid}`, []), null]), copyable: false, assemble: false };
    const label = { ...B('function_field_label', ['더하기1 변수에', chain]), copyable: false };
    functions.push({ id, type: 'normal', localVariables: [], useLocalVariables: false, content: JSON.stringify([[B('function_create', [label, null], [[set('x', calc(B(`stringParam_${pid}`, []), 'PLUS', num(1)))]])]]) });
    return (arg) => B(`func_${id}`, [arg, null]);
})();
const ROUNDS = 7;
function measure(label, mk, { per = 20, turns = 5000, after = [] } = {}) {
    const id = newId(), t = `${id}_${newId()}`;
    const fl = { ...B('function_field_label', ['m_' + id, null]), copyable: false };
    const body = [repeat(turns, [...(mk ? Array.from({ length: per }, (_, k) => mk(k, t)) : []), trick()]), ...after.map(f => f(t))];
    functions.push({ id, type: 'normal', localVariables: [{ name: 't', value: 0, id: t }], useLocalVariables: true, content: JSON.stringify([[B('function_create', [fl, null], [body])]]) });
    return repeat(ROUNDS, [set('T', timer()), B(`func_${id}`, [null]), ...record(label + '|' + per + '|' + turns, elapsedMs()), B('wait_second', [num(0), null])]);
}
const loc = (t, e) => B('set_func_variable', [t, e, null]);
const sum = (k, t) => loc(t, calc(get('a'), 'PLUS', get('b')));
const E = [
    measure('empty', null),
    measure('empty, script has a value-function call', null, { after: [(t) => loc(t, valueFn(num(1)))] }),
    measure('local = a + b', sum),
    measure('local = a + b, script has a value-function call', sum, { after: [(t) => loc(t, valueFn(num(1)))] }),
    measure('local = value function (k)', (k, t) => loc(t, valueFn(num(k))), { turns: 2000 }),
    measure('ordinary function (k), result in a global', (k) => plainFn(num(k)), { turns: 2000 }),
];
const main = [B('when_run_button_click', [null]), B('choose_project_timer_action', [null, 'START', null, null]), B('wait_second', [num(0.5), null]), ...E, set('done', num(1))];
main[0].x = 50; main[0].y = 30;
const file = path.join(HERE, 'bench5.ent');
packEnt(file, { name: '새 엔진 값 함수 측정', tmpDir: path.join(HERE, '.tmp', 'pack5'), variables: vars, functions, speed: 60,
    objects: [{ id: 'main', name: 'main', pictures: [{ id: 'p1', name: 'p1', buf: circle(96, [37, 125, 224]), w: 96, h: 96 }], entity: { x: 0, y: 0 }, script: [main] }] });
if (process.argv.includes('--build-only')) process.exit(0);

const which = (process.argv.slice(2).find(a => !a.startsWith('--')) || 'release,dev-block,dev-turbo').split(',');
for (const c of which) {
    const r = await runOn(file, { ...CONFIGS[c], vars: ['done'], lists: ['R'], timeout: 900000 });
    const raw = {}; const R = r.vars.R || [];
    for (let k = 0; k < R.length; k += 2) (raw[R[k]] ??= []).push(Number(R[k + 1]));
    const turnOf = (key) => { const k = Object.keys(raw).find(x => x.startsWith(key + '|')); return k ? Math.min(...raw[k]) / Number(k.split('|')[2]) : 0; };
    const us = {};
    for (const [k, v] of Object.entries(raw)) {
        const [label, per, turns] = k.split('|'); const min = Math.min(...v);
        if (label.startsWith('empty')) us[label + ' (a turn)'] = +(min / Number(turns) * 1000).toFixed(4);
        else us[label] = +(((min / Number(turns)) - turnOf(label.includes('script has') ? 'empty, script has a value-function call' : 'empty')) / Number(per) * 1000).toFixed(4);
    }
    fs.writeFileSync(path.join(HERE, 'out', `bench5.${c}.json`), JSON.stringify({ when: new Date().toISOString(), config: c, done: r.done, us, raw, miss: [...new Set(r.miss)], errors: r.errors }, null, 1));
    console.log(`== bench5 ${c}: done=${r.done} ${Math.round(r.ms / 1000)}s`, 'not compiled:', JSON.stringify([...new Set(r.miss)].map(m => m.replace(/func_\w+/, 'func_…'))), r.errors.slice(0, 2));
    for (const [k, v] of Object.entries(us)) console.log('  ' + k.padEnd(52), String(v).padStart(10), 'us');
}
