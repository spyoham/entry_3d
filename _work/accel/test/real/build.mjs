// A small builder of Entry projects for the tests: blocks as function calls.
let uid = 0;
const id = (p = 'b') => `${p}${(uid++).toString(36)}`;

export const B = (type, params = [], statements = []) => ({
    id: id(), x: 0, y: 0, type, params, statements,
    movable: null, deletable: 1, emphasized: false, readOnly: null, copyable: true, assemble: true, extensions: [],
});
export const lit = (v) => (v !== null && typeof v === 'object' ? v : typeof v === 'number' ? n(v) : s(v));

const RED = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACgAAAAUCAIAAABwJOjsAAAAJElEQVR4nGN4pqExIIhh1OJRi0ctHrV41OJRi0ctHrV45FgMAEMuyO5qhNCUAAAAAElFTkSuQmCC';
export const n = (v) => B('number', [v]);
export const s = (v) => B('text', [String(v)]);
export const T = () => B('True', [null]);
export const F = () => B('False', [null]);
export const calc = (a, op, b) => B('calc_basic', [lit(a), op, lit(b)]);
export const add = (a, b) => calc(a, 'PLUS', b);
export const sub = (a, b) => calc(a, 'MINUS', b);
export const mul = (a, b) => calc(a, 'MULTI', b);
export const div = (a, b) => calc(a, 'DIVIDE', b);
export const cmp = (a, op, b) => B('boolean_basic_operator', [lit(a), op, lit(b)]);
export const and = (a, b) => B('boolean_and_or', [a, 'AND', b]);
export const or = (a, b) => B('boolean_and_or', [a, 'OR', b]);
export const not = (a) => B('boolean_not', [null, a, null]);
export const math = (v, op) => B('calc_operation', [null, lit(v), null, op]);
export const qm = (a, b, op) => B('quotient_and_mod', [null, lit(a), null, lit(b), null, op]);
export const join = (a, b) => B('combine_something', [null, lit(a), null, lit(b), null]);
export const strlen = (a) => B('length_of_string', [null, lit(a), null]);
export const charAt = (a, i) => B('char_at', [null, lit(a), null, lit(i), null]);
export const substr = (a, i, j) => B('substring', [null, lit(a), null, lit(i), null, lit(j), null]);
export const indexOf = (a, b) => B('index_of_string', [null, lit(a), null, lit(b), null]);
export const replace = (a, b, c) => B('replace_string', [null, lit(a), null, lit(b), null, lit(c), null]);
export const count = (a, b) => B('count_match_string', [lit(a), null, lit(b), null]);
export const reverse = (a) => B('reverse_of_string', [null, lit(a), null]);
export const changeCase = (a, how) => B('change_string_case', [null, lit(a), null, how, null]);
export const isType = (a, type) => B('is_type', [lit(a), null, type, null]);
export const getv = (v) => B('get_variable', [v, null]);
export const setv = (v, x) => B('set_variable', [v, lit(x), null]);
export const chgv = (v, x) => B('change_variable', [v, lit(x), null]);
export const push = (l, x) => B('add_value_to_list', [lit(x), l, null]);
export const item = (l, i) => B('value_of_index_from_list', [null, l, null, lit(i), null]);
export const len = (l) => B('length_of_list', [null, l, null]);
export const has = (l, x) => B('is_included_in_list', [null, l, null, lit(x), null]);
export const remove = (l, i) => B('remove_value_from_list', [lit(i), l, null]);
export const insert = (l, i, x) => B('insert_value_to_list', [lit(x), l, lit(i), null]);
export const put = (l, i, x) => B('change_value_list_index', [l, lit(i), lit(x), null]);
export const repeat = (count, body) => B('repeat_basic', [lit(count), null], [body]);
export const forever = (body) => B('repeat_inf', [null, null], [body]);
export const until = (cond, body) => B('repeat_while_true', [cond, 'until', null], [body]);
export const whileTrue = (cond, body) => B('repeat_while_true', [cond, 'while', null], [body]);
export const iff = (cond, body) => B('_if', [cond, null], [body]);
export const ifelse = (cond, a, b) => B('if_else', [cond, null, null], [a, b]);
export const waitUntil = (cond) => B('wait_until_true', [cond, null]);
export const waitSec = (v) => B('wait_second', [lit(v), null]);
export const stopRepeat = () => B('stop_repeat', [null]);
export const continueRepeat = () => B('continue_repeat', [null]);
export const stopObject = (which) => B('stop_object', [which, null]);
export const cast = (m) => B('message_cast', [m, null]);
export const castWait = (m) => B('message_cast_wait', [m, null]);
export const createClone = (which = 'self') => B('create_clone', [which, null]);
export const deleteClone = () => B('delete_clone', [null]);
// data tables
export const tget = (t, r, c) => B('get_value_from_table', [t, lit(r), lit(c)]);
export const tlast = (t, c) => B('get_value_from_last_row', [t, lit(c)]);
export const tcell = (t, cell) => B('get_value_from_cell', [t, lit(cell)]);
export const tfind = (t, c, x, want) => B('get_value_v_lookup', [t, lit(c), lit(x), lit(want)]);
export const tcount = (t, what) => B('get_table_count', [t, what]);
export const tcalc = (t, c, how) => B('calc_values_from_table', [t, lit(c), how]);
export const tcorr = (t, a, c) => B('get_coefficient', [t, lit(a), lit(c)]);
export const tset = (t, r, c, x) => B('set_value_from_table', [t, lit(r), lit(c), lit(x), null]);
export const tsetcell = (t, cell, x) => B('set_value_from_cell', [t, lit(cell), lit(x), null]);
export const tappend = (t, what) => B('append_row_to_table', [t, what, null]);
export const tinsert = (t, at, what) => B('insert_row_to_table', [t, lit(at), what, null]);
export const tdelete = (t, at, what) => B('delete_row_from_table', [t, lit(at), what, null]);
export const tsave = (t) => B('save_current_table', [t, null]);
export const onStart = (...body) => [B('when_run_button_click', [null]), ...body];
export const onMessage = (m, ...body) => [B('when_message_cast', [null, m]), ...body];
export const onClone = (...body) => [B('when_clone_start', [null]), ...body];
export const onKey = (code, ...body) => [B('when_some_key_pressed', [null, String(code)]), ...body];

export class Project {
    constructor(name = 'test') {
        this.name = name;
        this.variables = [];
        this.messages = [];
        this.objects = [];
        this.functions = [];
        this.tables = [];
    }
    /** rows: arrays of cells, as Entry saves them ({ key, value }); `plain`: as arrays, the older form. */
    table(name, fields, rows, { plain = false } = {}) {
        const tid = id('t');
        this.tables.push({ id: tid, name, fields: fields.slice(), object: null, chart: [],
            data: rows.map((value, i) => (plain ? value.slice() : { key: `k${tid}x${i}`, value: value.slice() })) });
        return tid;
    }
    variable(name, value = 0, object = null) {
        const vid = id('v');
        this.variables.push({ name, id: vid, value, variableType: 'variable', visible: false, isCloud: false, isRealTime: false,
            cloudDate: false, object, x: 0, y: 0 });
        return vid;
    }
    list(name, array = [], object = null) {
        const lid = id('l');
        this.variables.push({ name, id: lid, value: 0, variableType: 'list', visible: false, isCloud: false, isRealTime: false,
            cloudDate: false, object, x: 0, y: 0, width: 100, height: 120, array: array.map((data) => ({ data })) });
        return lid;
    }
    message(name) {
        const mid = id('m');
        this.messages.push({ name, id: mid });
        return mid;
    }
    /** A text box object (no picture file needed). `stacks`: arrays of blocks, the first a hat. */
    object(name, stacks, entity = {}, oid = id('o')) {
        this.objects.push({
            id: oid, name, objectType: 'textBox', rotateMethod: entity.rotateMethod ?? 'free', scene: 'sc01', text: name,
            sprite: { pictures: [], sounds: [] }, lock: false, script: JSON.stringify(stacks),
            entity: { x: 0, y: 0, regX: 0, regY: 0, scaleX: 1, scaleY: 1, rotation: 0, direction: 90, width: 60, height: 24,
                visible: true, font: '20px Nanum Gothic', colour: '#000000', bgColor: 'transparent', textAlign: 0,
                lineBreak: false, underLine: false, strike: false, text: name, ...entity },
        });
        return oid;
    }
    /** An object with a picture of 40 x 20 (red), which can have effects: a text box has none in Entry. entity.names: of its pictures (one each). */
    sprite(name, stacks, { names = ['빨강'], ...entity } = {}, oid = id('o')) {
        const pictures = names.map((name) => ({ id: id('p'), name, fileurl: RED, thumbUrl: RED, imageType: 'png', scale: 100, dimension: { width: 40, height: 20 } }));
        this.objects.push({
            id: oid, name, objectType: 'sprite', rotateMethod: entity.rotateMethod ?? 'free', scene: 'sc01', selectedPictureId: pictures[0].id,
            sprite: { pictures, sounds: [] }, lock: false, script: JSON.stringify(stacks),
            entity: { x: 0, y: 0, regX: 20, regY: 10, scaleX: 1, scaleY: 1, rotation: 0, direction: 90, width: 40, height: 20, visible: true, ...entity },
        });
        return oid;
    }
    /**
     * A function. params: names of string parameters (one that begins with ? is a truth value). `make(args, locals)` returns { body, result? }
     * where args are parameter blocks makers and result (if given) makes it a value function.
     * Returns call(...argValues) -> block.
     */
    func(name, params, localNames, make) {
        const fid = id('f');
        const paramTypes = params.map((name) => `${name[0] === '?' ? 'boolean' : 'string'}Param_${id('p')}`);
        const locals = localNames.map((ln) => ({ name: ln, value: 0, id: `${fid}_${id('x')}` }));
        const args = paramTypes.map((t) => () => B(t, []));
        const localApi = locals.map((l) => ({
            get: () => B('get_func_variable', [l.id, null]),
            set: (x) => B('set_func_variable', [l.id, lit(x), null]),
        }));
        const call = (...values) => B(`func_${fid}`, [...values.map(lit), null]);
        const { body, result } = make(args, localApi, call);
        let chain = null;
        for (let i = paramTypes.length - 1; i >= 0; i--) chain = B(params[i][0] === '?' ? 'function_field_boolean' : 'function_field_string', [B(paramTypes[i], []), chain]);
        const label = B('function_field_label', [name, chain]);
        const define = result !== undefined
            ? B('function_create_value', [label, null, null, lit(result)], [body])
            : B('function_create', [label, null], [body]);
        this.functions.push({ id: fid, type: result !== undefined ? 'value' : 'normal', localVariables: locals,
            useLocalVariables: locals.length > 0, content: JSON.stringify([[define]]) });
        return call;
    }
    json() {
        return {
            name: this.name, objects: this.objects, scenes: [{ id: 'sc01', name: '장면 1' }], variables: this.variables,
            messages: this.messages, functions: this.functions, tables: this.tables, speed: 60,
            interface: { canvasWidth: 480, menuWidth: 280, object: this.objects[0]?.id },
            expansionBlocks: [], aiUtilizeBlocks: [], hardwareLiteBlocks: [], externalModules: [], externalModulesLite: [],
            isPracticalCourse: false,
        };
    }
}
