// Statement costs on the current and the new engine, with enough work per measurement for a 0.1 ms clock.
// Same method as _work/tips/bench.mjs E3: PER statements a turn in a no-delay loop inside a function,
// the empty loop subtracted, minimum of ROUNDS.
// usage: node bench3.mjs [--build-only] [config,config...]  -> out/bench3.<config>.json
import fs from 'node:fs';
import path from 'node:path';
import { B, newId, list } from '../expfn/lib.mjs';
import { packEnt } from '../cplot/pack.mjs';
import { runOn, HERE } from './lib.mjs';
import { CONFIGS } from './configs.mjs';
import { circle } from './png.mjs';

const V = {}, L = {}, vars = [];
const variable = (name, value = 0, visible = false) => { const id = newId(); V[name] = id; vars.push({ name, id, value, variableType: 'variable', visible, isCloud: false, isRealTime: false, cloudDate: false, object: null, x: -230, y: -130 }); };
const mklist = (name, arr, { visible = false, object = null } = {}) => { const id = newId(); L[name] = id; const l = list(name, id, arr); l.visible = visible; l.object = object; if (visible) { l.x = 120; l.y = -120; } vars.push(l); };
variable('first', 7);
['T', 'done', 'n', 'x', 'i'].forEach(n => variable(n));
variable('a', 12345); variable('b', 678); variable('c', 0.1234567); variable('d', 0.7654321);
variable('sa', 'abc'); variable('sb', 'def');
variable('xv', 0, true);
for (let i = 0; i < 300; i++) variable('pad' + i, i);
variable('last', 7);
mklist('R', []); mklist('BIG', Array.from({ length: 4000 }, (_, i) => i)); mklist('L100', Array.from({ length: 100 }, (_, i) => i * 3 + 1));
mklist('LH', Array.from({ length: 10 }, (_, i) => i)); mklist('LV', Array.from({ length: 10 }, (_, i) => i), { visible: true });

const num = (v) => B('number', [String(v)]);
const get = (n) => B('get_variable', [V[n], null]);
const set = (n, e) => B('set_variable', [V[n], e, null]);
const calc = (a, op, b) => B('calc_basic', [a, op, b]);
const cmp = (a, op, b) => B('boolean_basic_operator', [a, op, b]);
const timer = () => B('get_project_timer_value', [null, 0]);
const trick = () => B('wait_until_true', [B('boolean_not', [null, B('continue_repeat', [null]), null]), null]);
const repeat = (n, body) => B('repeat_basic', [num(n), null], [body]);
const push = (l, e) => B('add_value_to_list', [e, L[l], null]);
const record = (label, e) => [push('R', B('text', [label])), push('R', e)];
const elapsedMs = () => calc(calc(timer(), 'MINUS', get('T')), 'MULTI', num(1000));

const functions = [];
function fn(name, bodyOf, { param = false, locals = [] } = {}) {
    const id = newId(), pid = newId();
    const P = () => B(`stringParam_${pid}`, []);
    const loc = Object.fromEntries(locals.map(n => [n, `${id}_${newId()}`]));
    const chain = param ? { ...B('function_field_string', [P(), null]), copyable: false, assemble: false } : null;
    const label = { ...B('function_field_label', [name, chain]), copyable: false };
    const call = (arg) => B(`func_${id}`, param ? [arg, null] : [null]);
    const body = bodyOf({ P, loc, call });
    functions.push({ id, type: 'normal', localVariables: locals.map(n => ({ name: n, value: 0, id: loc[n] })), useLocalVariables: locals.length > 0,
        content: JSON.stringify([[B('function_create', [label, null], [body])]]) });
    return call;
}
const ROUNDS = 7;
// label|per|turns -> ms per round
function measure(label, mk, { per = 20, turns = 10000, param = false, rounds = ROUNDS } = {}) {
    const f = fn('m_' + newId(), ({ loc, P }) => [repeat(turns, [...(mk ? Array.from({ length: per }, (_, k) => mk(k, { t: loc.t, P })) : []), trick()])], { locals: ['t'], param });
    return repeat(rounds, [set('T', timer()), param ? f(num(5)) : f(), ...record(label + '|' + per + '|' + turns, elapsedMs()), B('wait_second', [num(0), null])]);
}
const loc = (c, e) => B('set_func_variable', [c.t, e, null]);
const old = (type, a, b) => B(type, [a, null, b]);

// functions that are called from measured loops
const oneStmt = fn('한 줄 함수', ({ loc }) => [B('set_func_variable', [loc.t, num(1), null])], { locals: ['t'] });
const oneStmtP = fn('한 줄 함수 인자', ({ loc, P }) => [B('set_func_variable', [loc.t, P(), null])], { locals: ['t'], param: true });
const recur = fn('재귀', ({ P, call }) => [B('_if', [cmp(P(), 'GREATER', num(0)), null], [[set('x', calc(get('x'), 'PLUS', num(1))), call(calc(P(), 'MINUS', num(1)))]])], { param: true });

const P1 = 'p1', P2 = 'p2';
const pure = { per: 20, turns: 10000 };
const cases = [
    ['empty', null, pure],
    ['local = 1', (k, c) => loc(c, num(1)), pure],
    ['local = global (first)', (k, c) => loc(c, get('first')), pure],
    ['local = global (last of 300)', (k, c) => loc(c, get('last')), pure],
    ['local = parameter', (k, c) => loc(c, c.P()), { ...pure, param: true }],
    ['local = a + b (whole)', (k, c) => loc(c, calc(get('a'), 'PLUS', get('b'))), pure],
    ['local = c + d (decimal)', (k, c) => loc(c, calc(get('c'), 'PLUS', get('d'))), pure],
    ['local = c x d (decimal)', (k, c) => loc(c, calc(get('c'), 'MULTI', get('d'))), pure],
    ['local = c / d (decimal)', (k, c) => loc(c, calc(get('c'), 'DIVIDE', get('d'))), pure],
    ['local = c + d (old block)', (k, c) => loc(c, old('calc_plus', get('c'), get('d'))), pure],
    ['local = square of c', (k, c) => loc(c, B('calc_operation', [null, get('c'), null, 'square'])), pure],
    ['local = sqrt of c', (k, c) => loc(c, B('calc_operation', [null, get('c'), null, 'root'])), pure],
    ['local = quotient a / b', (k, c) => loc(c, B('quotient_and_mod', [null, get('a'), null, get('b'), null, 'QUOTIENT'])), pure],
    ['local = item 37 of list', (k, c) => loc(c, B('value_of_index_from_list', [null, L.L100, null, num(37), null])), pure],
    ['local = join two texts', (k, c) => loc(c, B('combine_something', [null, get('sa'), null, get('sb'), null])), pure],
    ['if a > b then local = 1', (k, c) => B('_if', [cmp(get('a'), 'GREATER', get('b')), null], [[loc(c, num(1))]]), pure],
    ['local = random 1..100', (k, c) => loc(c, B('calc_rand', [null, num(1), null, num(100), null])), { per: 20, turns: 4000 }],
    ['global x = 1 (hidden)', () => set('x', num(1)), pure],
    ['global xv = 1 (shown)', () => set('xv', num(1)), { per: 20, turns: 4000 }],
    ['change x by 1', () => B('change_variable', [V.x, num(1), null]), pure],
    ['replace item, hidden list', () => B('change_value_list_index', [L.LH, num(3), num(5), null]), pure],
    ['replace item, shown list', () => B('change_value_list_index', [L.LV, num(3), num(5), null]), { per: 20, turns: 2000 }],
    ['add at end, delete last (each)', (k) => k % 2 ? B('remove_value_from_list', [B('length_of_list', [null, L.BIG, null]), L.BIG, null]) : push('BIG', num(1)), { per: 20, turns: 4000 }],
    ['local = list contains (absent, 4000)', (k, c) => loc(c, B('is_included_in_list', [null, L.BIG, null, num(-1), null])), { per: 4, turns: 500 }],
    ['call a one-line function', () => oneStmt(), { per: 20, turns: 4000 }],
    ['call a one-line function (1 argument)', (k) => oneStmtP(num(k)), { per: 20, turns: 4000 }],
    ['recursion, 20 deep (per call)', () => recur(num(19)), { per: 1, turns: 4000 }],
    ['recursion, 500 deep (per call)', () => recur(num(499)), { per: 1, turns: 160 }],
    ['move to x: y:', (k) => B('locate_xy', [num(k), num(-k), null]), { per: 20, turns: 2000 }],
    ['turn to (direction)', (k) => B('rotate_absolute', [num(k * 3), null]), { per: 20, turns: 2000 }],
    ['set size', (k) => B('set_scale_size', [num(100 + k), null]), { per: 20, turns: 2000 }],
    ['change costume', (k) => B('change_to_some_shape', [B('get_pictures', [k % 2 ? P2 : P1]), null]), { per: 20, turns: 2000 }],
    ['change transparency', (k) => B('change_effect_amount', ['transparency', num(k % 2 ? 1 : -1), null]), { per: 20, turns: 2000 }],
    ['local = touching object (far)', (k, c) => loc(c, B('reach_something', [null, 'TGT', null])), { per: 10, turns: 2000 }],
    ['send signal (no receivers)', () => B('message_cast', ['msgNone', null]), { per: 10, turns: 500 }],
];
const E = cases.map(([label, mk, opt]) => measure(label, mk, opt || {}));
E.push(B('erase_all_effects', [null]), B('locate_xy', [num(0), num(0), null]), B('set_scale_size', [num(100), null]), B('rotate_absolute', [num(0), null]));
// touching, the two circles overlap by half (the pixels have to be compared)
E.push(measure('local = touching object (overlapping)', (k, c) => loc(c, B('reach_something', [null, 'TGT2', null])), { per: 10, turns: 300 }));
// touching the wall, in the middle of the stage (not touching) and at the right edge (touching)
E.push(measure('local = touching wall (middle)', (k, c) => loc(c, B('reach_something', [null, 'wall', null])), { per: 10, turns: 2000 }));
E.push(B('locate_xy', [num(235), num(0), null]), measure('local = touching wall (at the edge)', (k, c) => loc(c, B('reach_something', [null, 'wall', null])), { per: 10, turns: 300 }), B('locate_xy', [num(0), num(0), null]));
const clones = (label, obj) => repeat(5, [set('T', timer()), repeat(100, [B('create_clone', [obj, null]), trick()]), ...record(label + '|1|100', elapsedMs()), B('wait_second', [num(0.3), null])]);
E.push(clones('create clone', 'C'));

const main = [B('when_run_button_click', [null]), B('choose_project_timer_action', [null, 'START', null, null]), B('wait_second', [num(0.5), null]), ...E, set('done', num(1))];
main[0].x = 50; main[0].y = 30;
const selfDelete = [[B('when_clone_start', [null]), B('delete_clone', [null])]];
const SIZE = 96;
const pic = (id, rgb) => [{ id, name: id, buf: circle(SIZE, rgb), w: SIZE, h: SIZE }];
export const file = path.join(HERE, 'bench3.ent');
packEnt(file, { name: '새 엔진 측정', tmpDir: path.join(HERE, '.tmp', 'pack3'), variables: vars, functions, speed: 60,
    messages: [{ id: 'msgNone', name: '아무도' }],
    objects: [
        { id: 'main', name: 'main', pictures: [...pic(P1, [37, 125, 224]), ...pic(P2, [244, 114, 48])], entity: { x: 0, y: 0 }, script: [main] },
        { id: 'TGT', name: 'TGT', pictures: pic('pt', [0, 184, 148]), entity: { x: -180, y: 100 }, script: [[]] },
        { id: 'TGT2', name: 'TGT2', pictures: pic('pt2', [242, 166, 0]), entity: { x: 48, y: 0 }, script: [[]] },
        { id: 'C', name: 'C', pictures: pic('pc', [106, 76, 226]), entity: { x: 0, y: -120, scaleX: 0.3, scaleY: 0.3 }, script: selfDelete },
    ] });
if (process.argv.includes('--build-only')) process.exit(0);

const which = (process.argv.slice(2).find(a => !a.startsWith('--')) || 'release,dev-off,dev-block,dev-turbo,dev-fastmath').split(',');
const headless = !process.argv.includes('--headed');
const tag = headless ? '' : '.headed';
fs.mkdirSync(path.join(HERE, 'out'), { recursive: true });
for (const c of which) {
    const r = await runOn(file, { ...CONFIGS[c], vars: ['done'], lists: ['R'], timeout: 1800000, headless });
    const raw = {};
    const R = r.vars.R || [];
    for (let k = 0; k < R.length; k += 2) (raw[R[k]] ??= []).push(Number(R[k + 1]));
    const emptyKey = Object.keys(raw).find(k => k.startsWith('empty|'));
    const emptyTurn = emptyKey ? Math.min(...raw[emptyKey]) / Number(emptyKey.split('|')[2]) : 0;   // ms a turn
    const us = {};
    for (const [k, v] of Object.entries(raw)) {
        const [label, per, turns] = k.split('|'); const min = Math.min(...v);
        if (label === 'empty') us['empty loop turn'] = +(emptyTurn * 1000).toFixed(4);
        else if (label === 'create clone') us[label] = +(min / Number(turns) * 1000).toFixed(3);
        else us[label] = +(((min / Number(turns)) - emptyTurn) / Number(per) * 1000).toFixed(4);
    }
    fs.writeFileSync(path.join(HERE, 'out', `bench3.${c}${tag}.json`), JSON.stringify({ when: new Date().toISOString(), config: c, ...CONFIGS[c], headless, done: r.done, ms: r.ms, info: r.info, us, raw, miss: r.miss, errors: r.errors }, null, 1));
    console.log(`== bench3 ${c}${tag}: done=${r.done} ${Math.round(r.ms / 1000)}s miss=${r.miss.length} errors=${r.errors.length}`);
    for (const [k, v] of Object.entries(us)) console.log('  ' + k.padEnd(40), String(v).padStart(10), 'us');
    if (r.miss.length) console.log('  miss:', [...new Set(r.miss)].slice(0, 8));
    if (r.errors.length) console.log('  errors:', r.errors.slice(0, 4));
}
