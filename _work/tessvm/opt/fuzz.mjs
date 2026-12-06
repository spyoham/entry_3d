// Random works for difftest: blocks put together at random, with the literals and the corner
// cases a hand-written work never has, run on the original and on the optimized runtime side by
// side and compared tick by tick.
//
//   node fuzz.mjs [--n 300] [--seed 1] [--ticks 40] [--base ../ext] [--opt ext-0.3.64] [--kernel] [--trial keep|drop|real] [--keep dir]
// A work that comes out different is written to --keep (default: the temp folder) as fuzz-<seed>.json.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import url from 'node:url';
import { installDeterminism, loadSide, runPair } from './difftest.mjs';

const HERE = path.dirname(url.fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const has = (k) => args.includes('--' + k);

function generator(seed) {
    let s = seed | 0;
    const rnd = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const int = (n) => Math.floor(rnd() * n);
    const one = (list) => list[int(list.length)];
    const chance = (p) => rnd() < p;
    let ids = 0;
    let raised = 0;   // which message blocks wait and which are read as a value goes by turns, not by the dice, so a seed keeps its work
    const id = () => `b${(ids++).toString(36)}`;
    const blk = (type, params = [], statements) => (statements ? { id: id(), type, params, statements } : { id: id(), type, params });

    const NUMS = ['0', '1', '2', '3', '5', '10', '-1', '-3', '100', '1024', '0.1', '0.5', '1.5', '0.25', '3.14159', '0.01', '2.5', '-0.5', '7', '12', '360', '1000000', '0.001'];
    const ODD = ['', ' ', 'abc', '007', '1e3', '-0', '0.0', '1.0', '.5', '5.', 'Infinity', '-Infinity', 'NaN', '0x10', 'true', 'false', '12abc', ' 12 ', '1,000', '12345678901234567890', '0.30000000000000004',
        '2147483647', '2147483648', '-2147483648', '4294967296', '9007199254740993', 'FIRST', 'LAST', 'RANDOM', 'null', 'undefined', '가나다', '1 2', '--1', '+1', '1e-7', '0.1e1', '９'];
    const RAW = [0, 1, 2, -1, 0.5, 10, 2.25, -7, 1e21, 2147483647, 2147483648, true, false, null];

    const globals = ['g0', 'g1', 'g2', 'g3', 'g4', 'g5'];
    const locals = ['o0', 'o1'];                 // variables that belong to an object
    const lists = ['l0', 'l1', 'l2'];
    const messages = ['m0', 'm1'];
    const objects = ['A', 'B'];
    const fnCount = 3 + int(4);
    const fns = Array.from({ length: fnCount }, (_, at) => ({
        id: `f${at}`, value: chance(0.5), params: Array.from({ length: int(4) }, (_, k) => `stringParam_f${at}p${k}`),
        locals: Array.from({ length: int(4) }, (_, k) => (chance(0.03) ? one(['constructor', '__proto__', 'toString', 'valueOf']) : `v${at}_${k}`)),
        // locals used the way a counter is: set to whole numbers, stepped, compared, used as a position
        counters: Array.from({ length: int(3) }, (_, k) => `n${at}_${k}`),
    }));

    // what is in reach while a body is written
    let ctx = null;

    const counter = () => (ctx && ctx.fn !== null && fns[ctx.fn].counters.length ? one(fns[ctx.fn].counters) : null);
    const readCounter = (name) => blk('get_func_variable', [name]);
    const WHOLE = ['0', '1', '2', '10', '-3', '100', 7, 0, '1024'];
    const NEARLY = ['007', '1.0', '1.5', '', 'abc', '-0', '1e2', ' 1', 2.5, '2147483648'];
    const counterStep = (name) => {
        const r = rnd();
        if (r < 0.45) return blk('set_func_variable', [name, blk('calc_basic', [readCounter(name), one(['PLUS', 'PLUS', 'MINUS', 'MULTI']), blk('number', [one(['1', '1', '2', '-1', '0.5', '3'])])])]);
        if (r < 0.75) return blk('set_func_variable', [name, chance(0.85) ? blk(one(['number', 'text']), [one(WHOLE)]) : blk('text', [one(NEARLY)])]);
        if (r < 0.85) return blk('set_func_variable', [name, blk('calc_basic', [readCounter(name), 'PLUS', chance(0.8) ? blk('number', [one(WHOLE)]) : value(1)])]);
        if (r < 0.90) return blk('set_func_variable', [name, blk('calc_basic', [value(1), one(['MINUS', 'MULTI', 'DIVIDE']), value(1)])]);
        if (r < 0.93) return blk('set_func_variable', [name, value(1)]);                                   // anything at all
        if (r < 0.96) return blk('set_variable', [one(globals), readCounter(name)]);                       // shown as it is
        if (r < 0.98) return blk('add_value_to_list', [readCounter(name), one(lists)]);
        return blk('change_value_list_index', [one(lists), readCounter(name), value(1)]);
    };
    const literal = () => {
        const r = rnd();
        if (r < 0.62) return blk('number', [one(NUMS)]);
        if (r < 0.80) return blk('text', [one(ODD)]);
        if (r < 0.90) return one(RAW);
        return blk('number', [String(int(2000) - 1000)]);
    };
    const anyVar = () => (chance(0.04) ? 'nope' : chance(0.2) ? one(locals) : one(globals));
    const anyList = () => (chance(0.03) ? 'nope' : chance(0.08) ? one(globals) : one(lists));
    const listAt = (depth) => {
        const r = rnd();
        if (r < 0.15) return blk('options_for_list', [one(['FIRST', 'LAST', 'RANDOM'])]);
        if (r < 0.25) return one(['FIRST', 'LAST', 'RANDOM', '1', '2', '0', '-1', '1.5', 'abc', '99', 3, 1]);
        return value(depth);
    };
    const callOf = (depth, wantValue) => {
        const upTo = ctx.fn === null ? fnCount : ctx.fn;          // a function calls the ones before it
        if (upTo <= 0 && !chance(0.05)) return null;
        const target = chance(0.03) ? { id: 'missing', params: [] } : chance(0.04) && ctx.fn !== null ? fns[ctx.fn] : upTo > 0 ? fns[int(upTo)] : null;
        if (!target) return null;
        const count = Math.max(0, target.params.length + (chance(0.15) ? int(3) - 1 : 0));
        const params = Array.from({ length: count }, () => value(depth - 1));
        if (chance(0.3)) params.push(null);
        if (target === fns[ctx.fn]) ctx.recursive = true;
        return blk(`func_${target.id}`, params);
    };
    function value(depth) {
        const stepped = counter();
        if (stepped && chance(0.12)) {
            const r = rnd();
            if (r < 0.45) return blk('calc_basic', [readCounter(stepped), one(['PLUS', 'MINUS', 'MULTI', 'DIVIDE']), blk('number', [one(['1', '2', '0.5', '10'])])]);
            if (r < 0.75) return blk('value_of_index_from_list', [null, one(lists), null, readCounter(stepped), null]);
            if (r < 0.92) return blk('boolean_basic_operator', [readCounter(stepped), one(['EQUAL', 'NOT_EQUAL', 'GREATER', 'LESS', 'GREATER_OR_EQUAL', 'LESS_OR_EQUAL']), chance(0.7) ? blk('number', [one(WHOLE)]) : value(0)]);
            if (r < 0.96) return blk('combine_something', [null, readCounter(stepped), null, blk('text', ['!']), null]);     // shown as text
            return readCounter(stepped);
        }
        if (depth <= 0 || chance(0.28)) {
            const r = rnd();
            if (r < 0.40) return literal();
            if (r < 0.62) return blk('get_variable', [anyVar(), null]);
            if (r < 0.74 && ctx.fn !== null && fns[ctx.fn].params.length) return blk(one(fns[ctx.fn].params), []);
            if (r < 0.88 && ctx.fn !== null) return blk('get_func_variable', [chance(0.05) ? 'undeclared' : one(fns[ctx.fn].locals.length ? fns[ctx.fn].locals : ['undeclared'])]);
            if (r < 0.90 && ctx.fn === null) return blk('get_func_variable', ['outside']);
            if (r < 0.95) return blk('length_of_list', [null, anyList(), null]);
            return literal();
        }
        const r = rnd();
        const d = depth - 1;
        if (r < 0.34) return blk('calc_basic', [value(d), one(['PLUS', 'PLUS', 'MINUS', 'MINUS', 'MULTI', 'MULTI', 'DIVIDE']), value(d)]);
        if (r < 0.44) return blk('value_of_index_from_list', [null, anyList(), null, listAt(d), null]);
        if (r < 0.52) return bool(d);
        if (r < 0.58) return blk('quotient_and_mod', [null, value(d), null, value(d), null, one(['QUOTIENT', 'MOD'])]);
        if (r < 0.66) return blk('calc_operation', [null, value(d), null, one(['square', 'root', 'sin', 'cos', 'tan', 'asin_radian', 'acos_radian', 'atan_radian', 'log', 'ln', 'unnatural', 'floor', 'ceil', 'round', 'factorial', 'abs', 'what'])]);
        if (r < 0.70) return blk('calc_rand', [null, value(d), null, value(d), null]);
        if (r < 0.75) return blk('combine_something', [null, value(d), null, value(d), null]);
        if (r < 0.78) return blk('length_of_string', [null, value(d), null]);
        if (r < 0.80) return blk('char_at', [null, value(d), null, value(d), null]);
        if (r < 0.83) return blk(one(['calc_plus', 'calc_minus', 'calc_times', 'calc_divide', 'calc_mod', 'calc_share']), [value(d), null, value(d)]);
        if (r < 0.86) return blk('get_project_timer_value', [null, null]);
        if (r < 0.87) return blk('coordinate_object', [null, one(['self', 'A', 'B']), null, one(['x', 'y', 'rotation', 'direction', 'size'])]);
        if (r < 0.88) return blk('coordinate_mouse', [null, one(['x', 'y'])]);
        if (r < 0.89) return blk('get_canvas_input_value', [null]);
        if (r < 0.90) {
            // every other one is "send a message and wait" read as a value (0.4: it raises on the spot and reads as text)
            const inner = value(d);
            return raised++ % 2 ? blk('message_cast_wait', [messages[raised % messages.length], null]) : blk('unknown_reporter', [inner]);
        }
        return callOf(depth, true) ?? literal();
    }
    function bool(depth) {
        const d = depth - 1;
        if (depth <= 0) return chance(0.5) ? blk(one(['True', 'False']), []) : value(0);
        const r = rnd();
        if (r < 0.50) return blk('boolean_basic_operator', [value(d), one(['EQUAL', 'NOT_EQUAL', 'GREATER', 'LESS', 'GREATER_OR_EQUAL', 'LESS_OR_EQUAL', 'weird']), value(d)]);
        if (r < 0.62) return blk('boolean_and_or', [bool(d), one(['AND', 'OR']), bool(d)]);
        if (r < 0.70) return blk('boolean_not', [null, bool(d), null]);
        if (r < 0.75) return blk('is_included_in_list', [null, anyList(), null, value(d), null]);
        if (r < 0.79) return blk(one(['boolean_equal', 'boolean_bigger', 'boolean_smaller', 'boolean_and', 'boolean_or']), [value(d), null, value(d)]);
        if (r < 0.82) return blk('is_press_some_key', [one(['32', '37', '65']), null]);
        if (r < 0.84) return blk('is_clicked', [null]);
        if (r < 0.86) return blk('boolean_and_or', [value(d), one(['AND', 'OR']), value(d)]);        // values where booleans go
        if (r < 0.90) return blk(one(['True', 'False']), []);
        return value(d);
    }
    // a loop that is sure to end: it counts in a variable nothing else writes
    let counters = 0;
    const trick = () => blk('wait_until_true', [blk('boolean_not', [null, blk(one(['continue_repeat', 'continue_repeat', 'stop_repeat']), []), null])]);
    function countedLoop(depth) {
        const counter = `c${counters++}`;
        ctx.counters.push(counter);
        const limit = String(1 + int(chance(0.1) ? 40 : 6));
        const body = stack(depth - 1, 1 + int(3));
        body.push(blk('set_variable', [counter, blk('calc_basic', [blk('get_variable', [counter, null]), 'PLUS', blk('number', ['1'])])]));
        if (chance(0.7)) body.push(trick());      // the round costs no frame
        const until = chance(0.5);
        const test = blk('boolean_basic_operator', [blk('get_variable', [counter, null]), until ? 'GREATER_OR_EQUAL' : 'LESS', blk('number', [limit])]);
        return [blk('set_variable', [counter, blk('number', ['0'])]), blk('repeat_while_true', [test, until ? 'until' : 'while'], [body])];
    }
    function statement(depth) {
        const stepped = counter();
        if (stepped && chance(0.16)) return [counterStep(stepped)];
        const r = rnd();
        const d = depth - 1;
        if (r < 0.22) return [blk('set_variable', [anyVar(), value(2)])];
        if (r < 0.28) return [blk('change_variable', [anyVar(), value(1)])];
        if (r < 0.36 && ctx.fn !== null) return [blk('set_func_variable', [chance(0.05) ? 'undeclared' : one(fns[ctx.fn].locals.length ? fns[ctx.fn].locals : ['undeclared']), value(2)])];
        if (r < 0.42) return [blk('add_value_to_list', [value(1), anyList()])];
        if (r < 0.46) return [blk('change_value_list_index', [anyList(), listAt(1), value(1)])];
        if (r < 0.49) return [blk('insert_value_to_list', [value(1), anyList(), listAt(1)])];
        if (r < 0.52) return [blk('remove_value_from_list', [listAt(1), anyList()])];
        if (depth > 0 && r < 0.62) return [blk('_if', [bool(2)], [stack(d, 1 + int(3))])];
        if (depth > 0 && r < 0.68) return [blk('if_else', [bool(2)], [stack(d, 1 + int(2)), stack(d, 1 + int(2))])];
        if (depth > 0 && r < 0.75) return countedLoop(depth);
        if (depth > 0 && r < 0.79) {
            const body = stack(d, 1 + int(3));
            if (chance(0.5)) body.push(trick());
            // any value at all as the count, but one that cannot be large
            const count = chance(0.75) ? blk('number', [String(int(5))])
                : chance(0.5) ? one([blk('text', [one(['abc', '', '-3', '2.5', 'NaN', '0x10', ' 2 ', '1e0', '3', '-0', '2.999999'])]), 3, true, null, 2.5])
                : blk('quotient_and_mod', [null, value(1), null, blk('number', [one(['5', '4', '3.5'])]), null, 'MOD']);
            return [blk('repeat_basic', [count], [body])];
        }
        if (r < 0.84) { const call = callOf(2, false); if (call) return [call]; }
        if (r < 0.86) return [blk('wait_second', [blk('number', [one(['0', '0.01', '0.03', '0.05'])])])];
        if (r < 0.87) return [blk(one(['move_x', 'move_y', 'rotate_relative', 'direction_relative', 'move_direction']), [value(1)])];
        if (r < 0.88) return [blk('locate_xy', [value(1), value(1)])];
        if (r < 0.89) return [blk('dialog', [value(1), 'speak'])];
        if (r < 0.90) return [blk(one(['show', 'hide', 'remove_dialog', 'start_drawing', 'stop_drawing', 'brush_stamp']), [])];
        if (r < 0.91) return [blk(raised++ % 3 === 2 ? 'message_cast_wait' : 'message_cast', [one(messages), null])];
        if (r < 0.915 && ctx.loop > 0) return [blk(one(['stop_repeat', 'continue_repeat']), [])];
        if (r < 0.925) return [blk('stop_object', [one(['thisThread', 'thisThread', 'thisOnly', 'otherThread'])])];
        if (r < 0.93) return [blk('create_clone', [one(['self', 'A', 'B'])])];
        if (r < 0.935) return [blk('show_variable', [anyVar()])];
        if (r < 0.94) return [blk('switch_scope', [one(['A', 'B', 'nobody'])])];
        if (r < 0.945) return [blk('unknown_statement', [value(1)])];
        if (r < 0.95) return [blk('wait_until_true', [bool(1)])];
        if (r < 0.955) return [blk('move_x', [value(1), blk('continue_repeat', [])])];    // a flow block carried in a slot
        if (r < 0.96) return [blk('ask_and_wait', [value(1)])];
        return [blk('set_variable', [anyVar(), value(3)])];
    }
    function stack(depth, count) {
        const out = [];
        ctx.loop += 1;
        for (let k = 0; k < count; k++) out.push(...statement(depth));
        ctx.loop -= 1;
        return out;
    }

    const allCounters = [];
    const functions = fns.map((fn, at) => {
        ctx = { fn: at, loop: 0, counters: allCounters, recursive: false };
        let body = stack(2, 1 + int(5));
        if (ctx.recursive) {
            // a function that calls itself does it a bounded number of times
            const guard = `r${at}`;
            allCounters.push(guard);
            body = [blk('set_variable', [guard, blk('calc_basic', [blk('get_variable', [guard, null]), 'PLUS', blk('number', ['1'])])]),
                blk('_if', [blk('boolean_basic_operator', [blk('get_variable', [guard, null]), 'LESS', blk('number', ['12'])])], [body])];
        }
        let chain = null;
        for (let k = fn.params.length - 1; k >= 0; k--) chain = blk('function_field_string', [blk(fn.params[k], []), chain]);
        chain = blk('function_field_label', [`fn${at}`, chain]);
        const define = fn.value
            ? blk('function_create_value', [chain, null, null, value(2)], chance(0.5) ? [body] : undefined)
            : blk('function_create', [chain], chance(0.5) ? [body] : undefined);
        const content = define.statements ? [[define]] : [[define, ...body]];
        const localVariables = fn.locals.map((name) => ({ id: name, value: one([0, '0', '', 'x', 1.5, undefined]) }));
        for (const name of fn.counters) localVariables.push({ id: name, value: one([0, '0', '1', 5, '-2', 0, '0', '00', '1.0', 2.5, undefined]) });
        if (chance(0.05) && localVariables.length) localVariables.push({ id: localVariables[0].id, value: 'again' });
        return { id: fn.id, type: fn.value ? 'value' : 'normal', localVariables, content: JSON.stringify(content) };
    });

    const scripts = (name) => {
        const out = [];
        const hats = [['when_run_button_click', [null]], ['when_run_button_click', [null]], ['when_message_cast', [null, one(messages)]], ['when_some_key_pressed', [null, one(['32', '37', '65'])]],
            ['mouse_clicked', [null]], ['when_clone_start', [null]]];
        const count = 1 + int(4);
        for (let k = 0; k < count; k++) {
            const [type, params] = k === 0 ? hats[0] : one(hats);
            ctx = { fn: null, loop: 0, counters: allCounters, recursive: false };
            const body = stack(3, 2 + int(6));
            if (type === 'when_clone_start') body.push(blk('delete_clone', []));
            if (type === 'when_run_button_click' && chance(0.4)) {
                // keeps running: a few frames of work each
                const inner = stack(2, 1 + int(3));
                body.push(blk('repeat_basic', [blk('number', [String(3 + int(20))])], [inner]));
            }
            out.push([blk(type, params), ...body]);
        }
        return out;
    };
    const objectsOut = objects.map((name, at) => ({
        id: name, name, objectType: 'sprite', scene: 's0', rotateMethod: one(['free', 'vertical', 'none']), lock: false,
        script: JSON.stringify(scripts(name)),
        sprite: { pictures: [{ id: `pic${at}`, name: 'p', fileurl: 'data:,', dimension: { width: 20, height: 20 } }], sounds: [] },
        selectedPictureId: `pic${at}`,
        entity: { x: at * 30, y: 0, regX: 10, regY: 10, scaleX: 1, scaleY: 1, rotation: 0, direction: 90, width: 20, height: 20, visible: true },
    }));

    const initial = () => one([0, '0', 1, '1', '', 'abc', 0.5, '10', '3.5', 7, '007', -2]);
    const variables = [
        ...globals.map((name) => ({ id: name, name, variableType: 'variable', value: initial(), visible: false })),
        ...locals.map((name) => ({ id: name, name, variableType: 'variable', object: one(objects), value: initial(), visible: false })),
        ...lists.map((name) => ({ id: name, name, variableType: 'list', value: 0, visible: false, array: Array.from({ length: int(6) }, () => ({ data: initial() })) })),
        { id: 'g5s', name: 'slide', variableType: 'slide', value: 5, minValue: 0, maxValue: 10, visible: false },
        ...allCounters.map((name) => ({ id: name, name, variableType: 'variable', value: 0, visible: false })),
    ];
    // one of the general variables is a slide, now and then
    if (chance(0.2)) variables[int(globals.length)].variableType = 'slide';
    if (chance(0.5)) variables.push({ id: 'tess', name: '$TESSVM', variableType: 'variable', value: 0, visible: false });
    // shared and real-time variables (the runner reports every write to them); drawn last so that
    // the rest of the work is the same as before for a given seed
    if (chance(0.35)) {
        for (const variable of variables) {
            if (variable.object || variable.name === '$TESSVM' || !chance(0.4)) continue;
            if (chance(0.5)) variable.isCloud = true; else variable.isRealTime = true;
        }
    }
    // one list in three belongs to an object, so that its clones carry their own copy (by the seed, not by the dice)
    if (seed % 3 === 0) {
        const owned = variables.filter((variable) => variable.variableType === 'list')[seed % 2];
        if (owned) {
            owned.object = objects[(seed >> 1) % objects.length]; delete owned.isCloud; delete owned.isRealTime;
            // its owner makes clones of itself, and each clone works on its own copy for a while
            const owner = objectsOut.find((object) => object.id === owned.object);
            const threads = JSON.parse(owner.script);
            const n = (x) => blk('number', [String(x)]);
            const item = (at) => blk('value_of_index_from_list', [null, owned.id, null, at, null]);
            threads[0].splice(1, 0, blk('create_clone', ['self']), blk('create_clone', ['self']));
            threads.push([blk('when_clone_start', [null]),
                blk('add_value_to_list', [n(seed % 7), owned.id]),
                blk('repeat_basic', [n(3 + seed % 4)], [[
                    blk('add_value_to_list', [blk('length_of_list', [null, owned.id, null]), owned.id]),
                    blk('change_value_list_index', [owned.id, n(1), blk('calc_basic', [item(n(1)), 'PLUS', n(2)])]),
                    blk('insert_value_to_list', [blk('text', [seed % 2 ? 'x' : '4']), owned.id, n(1)]),
                    blk('remove_value_from_list', [seed % 5 ? n(2) : 'LAST', owned.id]),
                    blk('set_variable', [globals[seed % globals.length], blk('calc_basic', [item(blk('options_for_list', ['LAST'])), 'PLUS', item(n(1 + seed % 3))])]),
                    blk('_if', [blk('is_included_in_list', [null, owned.id, null, n(2), null])], [[blk('add_value_to_list', [item(n(99)), owned.id])]]),
                    blk('wait_second', [blk('number', ['0.01'])]),
                ]]),
            ]);
            owner.script = JSON.stringify(threads);
        }
    }
    return {
        speed: 60, scenes: [{ id: 's0', name: 'scene' }], messages: messages.map((name) => ({ id: name, name })),
        variables, objects: objectsOut, functions, tables: [],
    };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === url.fileURLToPath(import.meta.url);
const basePath = path.resolve(opt('base', path.join(HERE, '../ext')));
const optPath = path.resolve(opt('opt', path.join(HERE, 'ext-0.3.64')));
const count = Number(opt('n', 300)), first = Number(opt('seed', 1)), ticks = Number(opt('ticks', 40));
const keep = path.resolve(opt('keep', os.tmpdir()));

// One process runs a stretch of seeds and says which one it is on, so that the one that
// takes the process down (a work that grows without end does) can be told from the rest.
if (isMain && has('worker')) {
    installDeterminism();
    const base = await loadSide(basePath);
    const fast = has('solo') ? null : await loadSide(optPath);
    const out = { done: 0, bad: 0, errors: 0, refused: 0 };
    for (let k = 0; k < count; k++) {
        const seed = first + k;
        process.stderr.write(`seed ${seed}\n`);
        const project = generator(seed);
        const result = await runPair(base, fast, null, { ticks, seed, inputs: true, kernel: has('kernel'), trial: opt('trial', 'keep'), fullEvery: 1, projects: [structuredClone(project), structuredClone(project)] });
        out.done += 1;
        if (result.ok) { out.errors += result.errors; if (result.refused) out.refused += 1; continue; }
        out.bad += 1;
        const file = path.join(keep, `fuzz-${seed}.json`);
        fs.writeFileSync(file, JSON.stringify(project));
        console.log(`DIFF seed ${seed} at tick ${result.tick}: ${String(result.why).slice(0, 500).replace(/\n/g, ' | ')} (kept as ${file})`);
    }
    console.log(`RESULT ${JSON.stringify(out)}`);
    process.exit(0);
}

if (isMain && !has('worker')) {
    const { spawn } = await import('node:child_process');
    const jobs = Number(opt('jobs', 4)), stretch = Number(opt('stretch', 20));
    const worker = (from, n, { solo = false, heap = 2500, limit = 60 } = {}) => new Promise((resolve) => {
        const argv = [`--max-old-space-size=${heap}`, url.fileURLToPath(import.meta.url), '--worker', '--seed', String(from), '--n', String(n), '--ticks', String(ticks),
            '--base', basePath, '--opt', optPath, '--keep', keep, ...(has('kernel') ? ['--kernel', '--trial', opt('trial', 'keep')] : []), ...(solo ? ['--solo'] : [])];
        const child = spawn(process.execPath, argv, { stdio: ['ignore', 'pipe', 'pipe'] });
        let out = '', last = from - 1;
        child.stdout.on('data', (d) => { out += d; });
        child.stderr.on('data', (d) => { for (const m of String(d).matchAll(/^seed (\d+)$/gm)) last = Number(m[1]); });
        const timer = setTimeout(() => child.kill(), limit * 1000);
        child.on('close', () => {
            clearTimeout(timer);
            const lines = out.split('\n');
            const result = lines.find((l) => l.startsWith('RESULT '));
            resolve({ diffs: lines.filter((l) => l.startsWith('DIFF ')), result: result ? JSON.parse(result.slice(7)) : null, last });
        });
    });
    const queue = [];
    for (let k = 0; k < count; k += stretch) queue.push([first + k, Math.min(stretch, count - k)]);
    const tally = { same: 0, bad: 0, errors: 0, refused: 0, heavy: [], stuck: [] };
    const diffs = [];
    const t0 = performance.now();
    const take = (r, done) => { diffs.push(...r.diffs); tally.bad += r.diffs.length; tally.same += done - r.diffs.length; };
    await Promise.all(Array.from({ length: jobs }, async () => {
        while (queue.length) {
            const [from, n] = queue.shift();
            const r = await worker(from, n);
            if (r.result) { take(r, r.result.done); tally.errors += r.result.errors; tally.refused += r.result.refused ?? 0; continue; }
            // the process went down on seed r.last: what came before it is counted, what comes after is run again
            const seed = Math.max(r.last, from);
            take(r, seed - from);
            if (seed + 1 < from + n) queue.push([seed + 1, from + n - seed - 1]);
            const alone = await worker(seed, 1, { heap: 6000, limit: 60 });
            if (alone.result) { take(alone, 1); tally.errors += alone.result.errors; tally.refused += alone.result.refused ?? 0; continue; }
            // not even alone: is it the work (the original by itself does not get through it either)?
            const original = await worker(seed, 1, { solo: true, heap: 3000, limit: 45 });
            if (!original.result) { tally.heavy.push(seed); continue; }
            // the original gets through it: the pair is both runs and the comparing, so it gets a long time before it is called stuck
            const long = await worker(seed, 1, { heap: 6000, limit: 400 });
            if (long.result) { take(long, 1); tally.errors += long.result.errors; tally.refused += long.result.refused ?? 0; continue; }
            tally.stuck.push(seed);
        }
    }));
    for (const line of diffs.slice(0, 15)) console.log(line);
    if (tally.stuck.length) console.log(`STUCK: the original alone finishes these, the pair does not: ${tally.stuck.join(', ')}`);
    console.log(`${count} random works from seed ${first}${has('kernel') ? ` (kernel on, trial clock ${opt('trial', 'keep')})` : ''}: ${tally.same} ran the same, ${tally.bad} different, ${tally.heavy.length} too heavy for the original itself` +
        `${tally.heavy.length ? ` (${tally.heavy.join(', ')})` : ''}, ${tally.stuck.length} stuck; ${tally.refused} of the same refused at load by both sides alike; ${tally.errors} script errors, the same on both sides; ${((performance.now() - t0) / 1000).toFixed(0)} s`);
    process.exit(tally.bad || tally.stuck.length ? 1 : 0);
}

export { generator };
