/**
 * The part of a work that only calculates with numbers, as WebAssembly (mode 'js').
 *
 * The compiler writes the whole work as JavaScript. This file reads that JavaScript again (it is a
 * small and regular part of the language), picks the functions and the loops whose variables,
 * lists and parameters only ever hold numbers and that never give up the frame, and writes those
 * as one WebAssembly module. What they do is exactly what the JavaScript does: every number is a
 * 64-bit float and every operation the same IEEE operation, so the results agree to the last bit.
 *
 * Why it is faster: V8 compiles JavaScript for the kinds of values it has seen so far and throws
 * the code away when another turns up. A large function with many branches (what does this ray
 * hit?) is compiled again and again while a work shows new things, and even the settled code
 * checks what it reads. WebAssembly says what everything is.
 *
 * Where things live. The global variables and lists such code uses move into the module's memory,
 * and the rest of the work, still JavaScript, reads them there as well (F[12] in place of g12, V7[i]
 * in place of L7[i]). Nothing is ever copied back and forth. To everybody else such a list looks
 * like the array it was (see Memory.list).
 *
 * What WebAssembly cannot do (texts, the stage, blocks of other kinds) a function may still
 * contain: that statement or value stays the JavaScript it was, as a function the module calls
 * (a "bridge"). A call costs, so code that is mostly bridges stays JavaScript altogether.
 *
 * An index: a list's item is read at a number that may be anything (2.5, NaN, 1e300), and a
 * wrong one reads 0. Adding MAGIC (1.5 * 2^52) to a number puts its whole part into the lowest bits
 * of the sum, so one addition, one subtraction of integers and one unsigned comparison settle it
 * for every number there is; a number that may have a fraction is compared with what comes back.
 * (The instruction made for turning a float into an integer takes three times as long.)
 */

const MAGIC = 6755399441055744;
const MAGIC_BITS = new BigInt64Array(new Float64Array([MAGIC]).buffer)[0];
export const F64 = 0x7c;
export const I64 = 0x7e;
export const I32 = 0x7f;
/** One round of a bridge counts as so many plain operations when a piece of code is weighed. */
const BRIDGE_COST = 40;
/** A piece without a loop is only worth a call from JavaScript when it has this many operations. */
const CALL_WORTH = 200;

/** What the names of the runtime give back, as far as it is a number or a truth value. */
const GIVES = {
    f: new Set(['timerValue', 'mouseX', 'mouseY', 'distanceTo', 'volume', 'speed', 'soundDuration', 'getSize',
        'num', 'randB', 'factorial', 'sin', 'cos', 'tan', 'fracB', 'tableCount', 'tableCalc', 'tableCoefficient', 'gpuBack', 'gpuLast']),
    i: new Set(['randInt', 'date', 'hexToRgb', 'gpuBackI', 'gpuLastI']),
    b: new Set(['isClicked', 'isKeyPressed', 'isObjectClicked', 'isBoost', 'isDevice', 'isTouch', 'touching', 'lhas', 'isType', 'bool', 'gpu']),
};
/** Functions of Math that a module may take in directly (V8 calls them without going through JavaScript). */
const MATH = new Set(['log', 'exp', 'sin', 'cos', 'tan', 'asin', 'acos', 'atan']);

/* ---------------------------------------------------------------- reading the JavaScript --- */

/** Something this file does not know (or cannot put into a module): the code stays JavaScript. (No Error: it is thrown thousands of times.) */
export class Unsupported { constructor(message) { this.message = message; } }
export const no = (what) => { throw new Unsupported(what); };

const TOKEN = /(?:\s|\/\*[^]*?\*\/)*(?:(\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|([A-Za-z_$][\w$]*)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)|(===|!==|\*\*|&&|\|\||\+\+|--|\+=|-=|!=|<=|>=|==|=>|[-+*\/%&|<>=!?:;,.(){}[\]])|($))/y;
const BINARY = { '||': 1, '&&': 2, '|': 3, '&': 4, '===': 5, '!==': 5, '==': 5, '!=': 5, '<': 6, '>': 6, '<=': 6, '>=': 6, '+': 7, '-': 7, '*': 8, '/': 8, '%': 8 };

/** The statements and expressions the compiler writes, as a tree. s and e: where a node stands in the text. */
export class Reader {
    constructor(text) {
        this.text = text;
        this.at = 0;
        this.next();
    }
    next() {
        this.last = this.at; // the end of the token that is left
        TOKEN.lastIndex = this.at;
        const m = TOKEN.exec(this.text);
        if (!m) no('a character');
        this.at = TOKEN.lastIndex;
        if (m[1] !== undefined) { this.kind = 1; this.tok = m[1]; }
        else if (m[2] !== undefined) { this.kind = 2; this.tok = m[2]; }
        else if (m[3] !== undefined) { this.kind = 3; this.tok = m[3]; }
        else if (m[4] !== undefined) { this.kind = 4; this.tok = m[4]; }
        else { this.kind = 0; this.tok = ''; }
        this.start = this.at - this.tok.length;
    }
    is(tok) { return this.tok === tok && this.kind !== 3; }
    eat(tok) { if (this.tok !== tok || this.kind === 3) return false; this.next(); return true; }
    want(tok) { if (!this.eat(tok)) no(`${tok} expected, ${this.tok} found`); }
    name() { if (this.kind !== 2) no('a name expected'); const n = this.tok; this.next(); return n; }

    /** `function* f12(e, p0) { ... }` */
    fn() {
        const s = this.start;
        this.want('function');
        const gen = this.eat('*');
        const name = this.name();
        const params = [];
        this.want('(');
        while (!this.eat(')')) { params.push(this.name()); this.eat(','); }
        const body = this.block();
        return { name, gen, params, body, s, e: this.last };
    }
    block() {
        const s = this.start;
        this.want('{');
        const b = [];
        while (!this.is('}')) { if (this.kind === 0) no('the end of the text'); b.push(this.stmt()); }
        this.next();
        return { k: 'block', b, s, e: this.last };
    }
    stmt() {
        const s = this.start;
        const done = (node) => { node.s = s; node.e = this.last; return node; };
        if (this.kind === 4 && this.tok === '{') return this.block();
        if (this.eat(';')) return done({ k: 'block', b: [] });
        if (this.kind === 2) {
            switch (this.tok) {
                case 'let': case 'const': {
                    this.next();
                    const d = [];
                    do {
                        const n = this.name();
                        d.push([n, this.eat('=') ? this.expr(1) : null]);
                    } while (this.eat(','));
                    this.want(';');
                    return done({ k: 'let', d });
                }
                case 'if': {
                    this.next();
                    this.want('(');
                    const c = this.expr(0);
                    this.want(')');
                    const a = this.stmt();
                    const b = this.eat('else') ? this.stmt() : null;
                    return done({ k: 'if', c, a, b });
                }
                case 'while': {
                    this.next();
                    this.want('(');
                    const c = this.expr(0);
                    this.want(')');
                    return done({ k: 'while', c, b: this.stmt() });
                }
                case 'for': {
                    this.next();
                    this.want('(');
                    this.want(';');
                    const c = this.is(';') ? null : this.expr(0);
                    this.want(';');
                    const u = this.is(')') ? null : this.expr(0);
                    this.want(')');
                    return done({ k: 'for', c, u, b: this.stmt() });
                }
                case 'break': case 'continue': {
                    const k = this.tok;
                    this.next();
                    const l = this.kind === 2 ? this.name() : null;
                    this.want(';');
                    return done({ k, l });
                }
                case 'return': {
                    this.next();
                    const a = this.is(';') ? null : this.expr(0);
                    this.want(';');
                    return done({ k: 'return', a });
                }
                case 'throw': {
                    this.next();
                    const a = this.expr(0);
                    this.want(';');
                    return done({ k: 'throw', a });
                }
                default:
            }
        }
        const a = this.expr(0);
        if (a.k === 'id' && this.eat(':')) return done({ k: 'label', l: a.n, a: this.stmt() });
        this.want(';');
        return done({ k: 'expr', a });
    }
    /** level 0: with commas, 1: an assignment or anything stronger */
    expr(level) {
        const s = this.start;
        const first = this.assign();
        if (level > 0 || !this.is(',')) return first;
        const a = [first];
        while (this.eat(',')) a.push(this.assign());
        return { k: 'seq', a, s, e: this.last };
    }
    assign() {
        const s = this.start;
        if (this.is('yield')) {
            this.next();
            this.eat('*');
            const a = this.is(';') || this.is(')') || this.is(',') ? null : this.assign();
            return { k: 'yield', a, s, e: this.last };
        }
        const l = this.binary(0);
        if (this.eat('?')) {
            const a = this.assign();
            this.want(':');
            const b = this.assign();
            return { k: 'cond', c: l, a, b, s, e: this.last };
        }
        if (this.kind === 4 && (this.tok === '=' || this.tok === '+=' || this.tok === '-=')) {
            const op = this.tok;
            const o = this.at;
            this.next();
            const r = this.assign();
            return { k: 'set', op, l, r, s, e: this.last, o }; // (o: the end of the operator)
        }
        return l;
    }
    binary(level) {
        const s = this.start;
        let a = this.unary();
        for (;;) {
            const p = this.kind === 4 ? BINARY[this.tok] : undefined;
            if (p === undefined || p <= level) return a;
            const op = this.tok;
            this.next();
            const b = this.binary(p);
            a = { k: op === '&&' || op === '||' ? 'logic' : 'bin', op, a, b, s, e: this.last };
        }
    }
    unary() {
        const s = this.start;
        if (this.kind === 4 && (this.tok === '-' || this.tok === '!' || this.tok === '+' || this.tok === '++' || this.tok === '--')) {
            const op = this.tok;
            this.next();
            const a = this.unary();
            if (op === '-' && a.k === 'num') return { k: 'num', v: -a.v, s, e: this.last };
            return { k: op === '++' || op === '--' ? 'step' : 'un', op, a, s, e: this.last };
        }
        if (this.kind === 2 && (this.tok === 'new' || this.tok === 'typeof')) {
            this.next();
            const a = this.postfix();
            return { k: 'other', a: [a], s, e: this.last };
        }
        const a = this.postfix();
        if (this.kind === 4 && (this.tok === '++' || this.tok === '--')) {
            const op = this.tok;
            this.next();
            return { k: 'step', op, a, s, e: this.last };
        }
        return a;
    }
    postfix() {
        const s = this.start;
        let a;
        if (this.kind === 1) { a = { k: 'num', v: Number(this.tok), s, e: 0 }; this.next(); a.e = this.last; }
        else if (this.kind === 3) { this.next(); a = { k: 'str', s, e: this.last }; }
        else if (this.kind === 2) {
            const n = this.name();
            a = n === 'Infinity' || n === 'NaN' ? { k: 'num', v: Number(n), s, e: this.last }
                : n === 'true' || n === 'false' ? { k: 'truth', v: n === 'true', s, e: this.last } : { k: 'id', n, s, e: this.last };
        } else if (this.eat('(')) { a = this.expr(0); this.want(')'); }
        else no(`${this.tok} is no value`);
        for (;;) {
            if (this.eat('.')) a = { k: 'of', a, n: this.name(), s, e: this.last };
            else if (this.eat('[')) { const i = this.expr(0); this.want(']'); a = { k: 'item', a, i, s, e: this.last }; }
            else if (this.eat('(')) {
                const args = [];
                while (!this.eat(')')) { args.push(this.expr(1)); this.eat(','); }
                a = { k: 'call', f: a, a: args, s, e: this.last };
            } else return a;
        }
    }
}

/** Every node of a tree, the outer ones first. f gives false to leave out what is inside. */
export function visit(node, f) {
    if (node === null || typeof node !== 'object') return;
    if (Array.isArray(node)) { for (let i = 0; i < node.length; i++) visit(node[i], f); return; }
    if (node.k !== undefined && f(node) === false) return;
    switch (node.k) {
        case 'let': for (const d of node.d) visit(d[1], f); return;
        case 'block': visit(node.b, f); return;
        case 'if': visit(node.c, f); visit(node.a, f); visit(node.b, f); return;
        case 'while': visit(node.c, f); visit(node.b, f); return;
        case 'for': visit(node.c, f); visit(node.u, f); visit(node.b, f); return;
        case 'cond': visit(node.c, f); visit(node.a, f); visit(node.b, f); return;
        case 'set': visit(node.l, f); visit(node.r, f); return;
        case 'item': visit(node.a, f); visit(node.i, f); return;
        case 'call': visit(node.f, f); visit(node.a, f); return;
        case 'bin': case 'logic': visit(node.a, f); visit(node.b, f); return;
        case 'num': case 'str': case 'id': case 'truth': case 'break': case 'continue': return;
        default: visit(node.a, f);
    }
}

/* ------------------------------------------------------------------- writing the module --- */

export const uleb = (n) => { const o = []; do { let b = n & 127; n >>>= 7; if (n) b |= 128; o.push(b); } while (n); return o; };
const sleb = (n) => { const o = []; for (;;) { const b = n & 127; n >>= 7; if ((n === 0 && !(b & 64)) || (n === -1 && (b & 64))) { o.push(b); return o; } o.push(b | 128); } };
const sleb64 = (n) => { const o = []; for (;;) { const b = Number(n & 127n); n >>= 7n; if ((n === 0n && !(b & 64)) || (n === -1n && (b & 64))) { o.push(b); return o; } o.push(b | 128); } };
const floatBuffer = new Float64Array(1);
const floatBytes = new Uint8Array(floatBuffer.buffer);
const utf8 = (s) => { const o = []; for (let i = 0; i < s.length; i++) o.push(s.charCodeAt(i)); return o; }; // (only plain letters are used)
const vec = (items) => { const o = uleb(items.length); for (const item of items) for (let i = 0; i < item.length; i++) o.push(item[i]); return o; };
const str = (s) => [...uleb(s.length), ...utf8(s)];

const ARITH = { '+': 0xa0, '-': 0xa1, '*': 0xa2, '/': 0xa3 };
const COMPARE = { '===': 0x61, '==': 0x61, '!==': 0x62, '!=': 0x62, '<': 0x63, '>': 0x64, '<=': 0x65, '>=': 0x66 };
/** Names of variables that live in the function: its own, its parameters, repeat counters, lifted globals, temporaries. */
export const LOCAL = /^(?:v_[\w$]*|[pntG]\d+)$/;

/** One function of the module in the making: a function of the work, or a loop taken out of one. */
export class Piece {
    /**
     * @param plan    the Plan
     * @param text    the JavaScript the tree was read from
     * @param unit    { params: [[name, 'f' | 'b']], body: [statements], ret: node | null, retType: 'f' | 'b' | null, types: name -> TY bits | undefined }
     */
    constructor(plan, text, unit) {
        this.plan = plan;
        this.text = text;
        this.unit = unit;
        this.o = [];
        this.relocs = []; // [position, what]: a function's number, known when the module is put together
        this.hints = []; // [position, 0 | 1]: branches that nearly always go one way (the browser puts the other way aside)
        this.locals = []; // wasm types after the parameters
        this.names = new Map(); // name -> { index, t: 'f' | 'b', int }
        this.alias = new Set(); // copies of global variables that hold other things than numbers: the variable itself is used
        this.stack = []; // the blocks around the code being written: { l: label, k: 'loop' | 'break' | ... }
        this.depth = 0; // loops around it
        this.plain = 0; // operations, weighed by the loops around them
        this.size = 0; // operations as they stand
        this.bridged = 0; // calls of bridges, weighed the same way
        this.loops = 0;
        this.usesE = false; // some bridge asks which object runs
        this.calls = new Set(); // functions of the work it calls
        this.globals = new Set(); // global variables and lists it uses in memory
        this.lists = new Set();
        this.exits = []; // ways out of a loop that was taken out of its function: the statements to go on with
        this.spin = -1; // the local variable that counts the rounds of the loops, when there are any
        this.beside = new Map(); // name -> the local variable with the same whole number as an integer: see besides
        unit.params.forEach(([name, t], i) => this.names.set(name, { index: i, t, int: this.isWhole(name) }));
        this.nParams = unit.params.length;
    }

    /* -------------- small things -------------- */

    op(...bytes) { const o = this.o; for (let i = 0; i < bytes.length; i++) o.push(bytes[i]); }
    put(bytes) { const o = this.o; for (let i = 0; i < bytes.length; i++) o.push(bytes[i]); }
    i32(v) { this.o.push(0x41); this.put(sleb(v)); }
    f64(v) { floatBuffer[0] = v; this.o.push(0x44); this.put(floatBytes); }
    get(i) { this.o.push(0x20); this.put(uleb(i)); }
    set(i) { this.o.push(0x21); this.put(uleb(i)); }
    tee(i) { this.o.push(0x22); this.put(uleb(i)); }
    load(op, align, offset) { this.o.push(op, align); this.put(uleb(offset)); }
    call(what) { this.o.push(0x10); this.relocs.push([this.o.length, what]); this.o.push(0x80, 0x80, 0x80, 0x80, 0x00); }
    fresh(type) { this.locals.push(type); return this.nParams + this.locals.length - 1; }
    /** A scratch variable of the piece, one of each kind for each use. */
    scratch(name, type) {
        let i = this.names.get('#' + name);
        if (i === undefined) this.names.set('#' + name, (i = this.fresh(type)));
        return i;
    }
    open(op, type, label = null, k = '') { this.o.push(op, type); this.stack.push({ l: label, k }); }
    close() { this.o.push(0x0b); this.stack.pop(); }
    otherwise() { this.o.push(0x05); }
    /** An `if` that is nearly always (or nearly never) entered. */
    openLikely(likely, type) { this.hints.push([this.o.length, likely ? 1 : 0]); this.open(0x04, type); }
    /** br to the block for which f is true */
    jump(f, op = 0x0c) {
        for (let i = this.stack.length - 1, d = 0; i >= 0; i--, d++) if (f(this.stack[i])) { this.o.push(op); this.put(uleb(d)); return true; }
        return false;
    }
    count(n = 1) { this.plain += n * this.plan.weights[Math.min(this.depth, 4)]; this.size += n; }

    isWhole(name) { return this.unit.types(name) === 1; }
    local(name) {
        let v = this.names.get(name);
        if (v === undefined) no('variable ' + name);
        return v;
    }
    declare(name, t, int) {
        const v = { index: this.fresh(t === 'f' ? F64 : I32), t, int };
        this.names.set(name, v);
        return v;
    }

    /* -------------- what an expression gives -------------- */

    /** 'i' a whole number (as a float), 'f' a number, 'b' a truth value, '' anything else */
    type(e) {
        if (e.t === undefined) e.t = this.typeOf(e);
        return e.t;
    }
    typeOf(e) {
        switch (e.k) {
            case 'num': return Number.isInteger(e.v) ? 'i' : 'f';
            case 'truth': return 'b';
            case 'id': {
                const n = e.n;
                if (n.charCodeAt(0) === 103 && /^g\d+$/.test(n)) return this.plan.globalKind(Number(n.slice(1)));
                const v = this.names.get(n);
                return v === undefined || typeof v === 'number' ? '' : v.t === 'b' ? 'b' : v.int ? 'i' : 'f';
            }
            case 'bin': {
                if (COMPARE[e.op] !== undefined) {
                    const a = this.type(e.a);
                    const b = this.type(e.b);
                    return a === '' || b === '' || (a === 'b') !== (b === 'b') ? '' : 'b';
                }
                if (e.op === '|' || e.op === '&') return '';
                const a = this.type(e.a);
                const b = this.type(e.b);
                if (a === '' || b === '' || a === 'b' || b === 'b') return '';
                return e.op !== '/' && e.op !== '%' && a === 'i' && b === 'i' ? 'i' : 'f';
            }
            case 'logic': return this.type(e.a) === 'b' && this.type(e.b) === 'b' ? 'b' : '';
            case 'un':
                if (e.op === '!') return this.type(e.a) === '' ? '' : 'b';
                { const a = this.type(e.a); return a === 'b' ? '' : a; }
            case 'cond': {
                const L = this.itemRead(e);
                if (L) return this.plan.listKind(L.list);
                if (this.type(e.c) === '') return '';
                const a = this.type(e.a);
                const b = this.type(e.b);
                if (a === '' || b === '' || (a === 'b') !== (b === 'b')) return '';
                return a === b ? a : 'f';
            }
            case 'seq':
                // the first ones give the temporaries their values: the last is read after them
                for (let i = 0; i < e.a.length - 1; i++) this.noteTemps(e.a[i]);
                return this.type(e.a[e.a.length - 1]);
            case 'set': return e.op === '=' && e.l.k === 'id' ? this.type(e.r) : '';
            case 'of':
                if (e.a.k === 'id') {
                    if (e.a.n === 'Math' && typeof Math[e.n] === 'number') return 'f';
                    if (e.n === 'length' && /^L\d+$/.test(e.a.n) && this.plan.listKind(Number(e.a.n.slice(1))) !== '') return 'i';
                }
                return '';
            case 'call': return this.callType(e);
            default: return '';
        }
    }
    /** A temporary's kind is that of what it was last given (it is read soon after, in the same statement). */
    noteTemps(e) {
        if (e.k === 'set' && e.l.k === 'id' && /^t\d+$/.test(e.l.n)) {
            const t = this.type(e.r);
            if (t === '') return;
            this.temp(e.l.n, t);
        } else if (e.k === 'seq') for (const x of e.a) this.noteTemps(x);
    }
    temp(name, t) {
        const kind = t === 'b' ? 'b' : 'f';
        const key = name + kind;
        let v = this.names.get(key);
        if (v === undefined) this.names.set(key, (v = { index: this.fresh(kind === 'b' ? I32 : F64), t: kind, int: false }));
        const now = { index: v.index, t: kind, int: t === 'i' };
        this.names.set(name, now);
        return now;
    }
    callType(e) {
        const f = e.f;
        if (f.k === 'of' && f.a.k === 'id' && f.a.n === 'Math') {
            if (!e.a.every((x) => { const t = this.type(x); return t === 'i' || t === 'f'; })) return '';
            switch (f.n) {
                case 'floor': case 'ceil': case 'round': return 'i';
                case 'abs': return this.type(e.a[0]);
                case 'sqrt': return 'f';
                default: return MATH.has(f.n) ? 'f' : '';
            }
        }
        if (f.k !== 'id') return '';
        const n = f.n;
        if (/^f\d+$/.test(n)) { const t = this.plan.callees.get(n)?.ret; return t ?? ''; }
        if (n.startsWith('o_') || n.startsWith('h_')) {
            const name = n.slice(2);
            if (name === 'num' || name === 'cv') { const t = e.a.length === 1 ? this.type(e.a[0]) : ''; if (t === 'i' || t === 'f') return t; }
            return GIVES.f.has(name) ? 'f' : GIVES.i.has(name) ? 'i' : GIVES.b.has(name) ? 'b' : '';
        }
        return '';
    }
    /** `((t0 = L5[i - 1]) !== undefined ? t0 : 0)`: { list, i } */
    itemRead(e) {
        const c = e.c;
        if (c.k !== 'bin' || c.op !== '!==' || c.b.k !== 'id' || c.b.n !== 'undefined' || c.a.k !== 'set') return null;
        const from = c.a.r;
        if (from.k !== 'item' || from.a.k !== 'id' || !/^L\d+$/.test(from.a.n)) return null;
        if (e.a.k !== 'id' || c.a.l.k !== 'id' || e.a.n !== c.a.l.n || e.b.k !== 'num' || !Object.is(e.b.v, 0)) return null;
        const t = this.type(from.i);
        return t === 'i' || t === 'f' ? { list: Number(from.a.n.slice(1)), i: from.i } : null;
    }

    /* -------------- expressions -------------- */

    /** Writes the expression; gives 'f' or 'b', what is on the stack then. */
    ex(e) {
        const t = this.type(e);
        if (t === '') return this.bridge(e, null);
        this.count();
        switch (e.k) {
            case 'num': this.f64(e.v); return 'f';
            case 'truth': this.i32(e.v ? 1 : 0); return 'b';
            case 'id': {
                if (/^g\d+$/.test(e.n)) { this.getGlobal(e.n); return 'f'; }
                const v = this.local(e.n);
                this.getLocal(v);
                return v.t;
            }
            case 'bin': {
                const c = COMPARE[e.op];
                if (c !== undefined) {
                    if (this.type(e.a) === 'b') { this.ex(e.a); this.ex(e.b); this.op(e.op === '===' || e.op === '==' ? 0x46 : e.op === '!==' || e.op === '!=' ? 0x47 : no('truth values in order')); return 'b'; }
                    this.ex(e.a);
                    this.ex(e.b);
                    this.op(c);
                    return 'b';
                }
                if (e.op === '%') return this.remainder(e);
                this.ex(e.a);
                this.ex(e.b);
                this.op(ARITH[e.op] ?? no('operator ' + e.op));
                return 'f';
            }
            case 'logic':
                this.truth(e.a);
                if (e.op === '&&') { this.open(0x04, I32); this.truth(e.b); this.otherwise(); this.i32(0); this.close(); }
                else { this.open(0x04, I32); this.i32(1); this.otherwise(); this.truth(e.b); this.close(); }
                return 'b';
            case 'un':
                if (e.op === '!') { this.truth(e.a); this.op(0x45); return 'b'; }
                this.ex(e.a);
                if (e.op === '-') this.op(0x9a);
                return 'f';
            case 'cond': {
                const L = this.itemRead(e);
                if (L) return this.item(L);
                this.truth(e.c);
                const b = t === 'b';
                this.open(0x04, b ? I32 : F64);
                this.ex(e.a);
                this.otherwise();
                this.ex(e.b);
                this.close();
                return b ? 'b' : 'f';
            }
            case 'seq':
                for (let i = 0; i < e.a.length - 1; i++) this.effect(e.a[i]);
                return this.ex(e.a[e.a.length - 1]);
            case 'set': {
                const v = this.target(e.l, e.r);
                this.ex(e.r);
                this.tee(v.index);
                this.wrote(v);
                this.moved(e.l.n, e);
                return v.t;
            }
            case 'of':
                if (e.a.n === 'Math') { this.f64(Math[e.n]); return 'f'; }
                this.length(Number(e.a.n.slice(1)));
                this.op(0xb8);
                return 'f';
            case 'call': return this.calling(e, true);
            default: return no(e.k);
        }
    }
    /** An expression as a condition. */
    truth(e) {
        if (this.ex(e) === 'b') return;
        // a number: anything but 0 and NaN (which is what `if (x)` and `!x` ask in JavaScript)
        const t = this.scratch('truth', F64);
        this.tee(t);
        this.f64(0);
        this.op(0x63);
        this.get(t);
        this.f64(0);
        this.op(0x64, 0x72);
    }
    /** The local variable an assignment writes to (a temporary takes the kind of its new value). */
    target(l, r) {
        if (l.k !== 'id' || !LOCAL.test(l.n)) no('an assignment inside an expression');
        const t = this.type(r);
        if (t === '') no('a value of another kind');
        if (l.n.charCodeAt(0) === 116) return this.temp(l.n, t);
        const v = this.local(l.n);
        if ((v.t === 'b') !== (t === 'b')) no('a value of another kind');
        return v;
    }
    global(name) {
        const i = Number(name.slice(1));
        if (this.plan.globalKind(i) === '') no('variable ' + name);
        this.globals.add(i);
        return this.plan.globalAt(i);
    }
    getLocal(v) { this.get(v.index); }
    /** (called after a local variable was given a value) */
    wrote() {}
    /**
     * Whole numbers that say where in a list, in the innermost loops: beside such a variable goes the same number as a 64-bit integer, and an item is found
     * without making the number one each time (find): a fifth to two fifths more rounds a second for a loop that only adds up products. Only for variables that go
     * on by a small whole number and are used at least twice a round, in loops that call nothing: elsewhere the register is worth more (no work was faster, some
     * slower by a few hundredths). (Beyond 2 ** 51 the integer is another number, but so far from any
     * place in a list that the steps of hours do not lead there; and only one variable at a time: the sum of two such could be a place.)
     */
    besides(n) {
        const uses = new Map(), steps = new Set(), out = new Set();
        const use = (i) => { const x = this.placeOf(i); if (x !== null) uses.set(x.n, (uses.get(x.n) ?? 0) + 1); };
        let not = false; // a loop inside, or a call (but the one of the guard, and those that write an item)
        const look = (x) => {
            if (x !== n && (x.k === 'while' || x.k === 'for')) not = true;
            else if (x.k === 'if' && this.isGuard(x)) return false;
            else if (x.k === 'call' && !(x.f.k === 'id' && x.f.n === 'h_lset')) not = true;
            else if (x.k === 'item' && x.a.k === 'id' && /^L\d+$/.test(x.a.n)) use(x.i);
            else if (x.k === 'let') for (const [name] of x.d) out.add(name);
            else if (x.k === 'step' && x.a.k === 'id') steps.add(x.a.n);
            else if (x.k === 'set' && x.l.k === 'id') { if (stepOf(x) === null) out.add(x.l.n); else steps.add(x.l.n); }
            return !not;
        };
        visit(n, look);
        if (not) return [];
        return [...uses].filter(([name, times]) => times > 1 && steps.has(name) && !out.has(name) && !this.beside.has(name) && this.names.get(name)?.int === true && this.names.get(name).t === 'f')
            .sort((a, b) => b[1] - a[1]).slice(0, BESIDE).map(([name]) => name);
    }
    /** `v`, `v + 3`, `v - 3` (v: a local variable), the last also as the place from 0: { n, more }; else null */
    placeOf(i) {
        let more = 0;
        for (let k = 0; k < 2 && i.k === 'bin' && (i.op === '+' || i.op === '-') && i.b.k === 'num' && small(i.b.v); k++) { more += i.op === '+' ? i.b.v : -i.b.v; i = i.a; }
        return i.k === 'id' && LOCAL.test(i.n) && i.n.charCodeAt(0) !== 116 ? { n: i.n, more } : null;
    }
    /** The integer beside a variable, from the variable. */
    lay(name) {
        this.getLocal(this.local(name));
        this.f64(MAGIC);
        this.op(0xa0, 0xbd, 0x42);
        this.put(sleb64(MAGIC_BITS));
        this.op(0x7d);
        this.set(this.beside.get(name));
    }
    /** (after a variable was given the value of an assignment) */
    moved(name, set) {
        const at = this.beside.get(name);
        if (at === undefined) return;
        const step = stepOf(set);
        if (step === null) { this.lay(name); return; }
        this.get(at);
        this.op(0x42);
        this.put(sleb64(BigInt(step)));
        this.op(0x7c);
        this.set(at);
    }
    getGlobal(name) { this.i32(0); this.load(0x2b, 3, this.global(name)); }
    /** value: writes what the variable is given */
    setGlobal(name, value) {
        const at = this.global(name);
        this.i32(0);
        value();
        this.load(0x39, 3, at);
    }
    list(i) {
        if (this.plan.listKind(i) === '') no('list ' + i);
        this.lists.add(i);
        return this.plan.listAt(i);
    }
    length(i) {
        const at = this.list(i);
        this.i32(0);
        this.load(0x28, 2, at + 4);
    }
    /**
     * The number i (a list's index from 1 when `one`) -> on the stack whether the list has such an
     * item; its place from 0 is then in the scratch variable `at` (a 64-bit integer).
     */
    find(list, i, one) {
        const at = this.scratch('at', I64);
        const place = this.beside.size ? this.placeOf(i) : null;
        if (place !== null && this.beside.has(place.n)) {
            const more = place.more - (one ? 1 : 0);
            this.get(this.beside.get(place.n));
            if (more !== 0) { this.op(0x42); this.put(sleb64(BigInt(more))); this.op(0x7c); }
            this.tee(at);
            this.length(list);
            this.op(0xad, 0x54);
            return at;
        }
        const whole = this.type(i) === 'i';
        this.ex(i);
        const x = whole ? -1 : this.scratch('x', F64);
        const m = whole ? -1 : this.scratch('m', F64);
        if (!whole) this.tee(x);
        this.f64(MAGIC);
        this.op(0xa0);
        if (!whole) this.tee(m);
        this.op(0xbd, 0x42);
        this.put(sleb64(MAGIC_BITS + (one ? 1n : 0n)));
        this.op(0x7d);
        this.tee(at);
        this.length(list);
        this.op(0xad, 0x54);
        if (!whole) {
            this.get(m);
            this.f64(MAGIC);
            this.op(0xa1);
            this.get(x);
            this.op(0x61, 0x71);
        }
        return at;
    }
    /** The address of the item whose place is in `at`. */
    address(list, at) {
        this.get(at);
        this.op(0xa7);
        this.i32(3);
        this.op(0x74);
        this.i32(0);
        this.load(0x28, 2, this.list(list));
        this.op(0x6a);
    }
    item({ list, i }) {
        const one = i.k === 'bin' && i.op === '-' && i.b.k === 'num' && i.b.v === 1;
        this.count(2);
        const at = this.find(list, one ? i.a : i, one);
        this.openLikely(true, F64);
        this.address(list, at);
        this.load(0x2b, 3, 0);
        this.otherwise();
        this.f64(0);
        this.close();
        return 'f';
    }
    remainder(e) {
        // a whole number below 2^31 each: the integer instruction gives what `%` gives (the sign of the left one: -0 too)
        this.ex(e.a);
        this.ex(e.b);
        this.call({ fn: '$mod' });
        this.plan.helpers.add('$mod');
        return 'f';
    }

    /** A call. value: its result is wanted. Gives 'f' or 'b' (or null when there is none). */
    calling(e, value) {
        const f = e.f;
        if (f.k === 'of' && f.a.k === 'id' && f.a.n === 'Math') {
            const t = this.type(e);
            if (t === '') return no('Math.' + f.n);
            this.ex(e.a[0]);
            switch (f.n) {
                case 'floor': this.op(0x9c); break;
                case 'ceil': this.op(0x9b); break;
                case 'abs': this.op(0x99); break;
                case 'sqrt': this.op(0x9f); break;
                case 'round': {
                    // up, and down again when that was more than half a step (NaN, -0 and the largest numbers come out as from Math.round)
                    const x = this.scratch('r', F64);
                    const c = this.scratch('c', F64);
                    this.tee(x);
                    this.op(0x9b);
                    this.tee(c);
                    this.f64(1);
                    this.op(0xa1);
                    this.get(c);
                    this.get(c);
                    this.f64(0.5);
                    this.op(0xa1);
                    this.get(x);
                    this.op(0x64, 0x1b);
                    break;
                }
                default: this.count(8); this.call({ math: f.n });
            }
            return 'f';
        }
        if (f.k !== 'id') return no('a call of something else');
        const n = f.n;
        if (/^f\d+$/.test(n)) {
            const callee = this.plan.callees.get(n);
            if (!callee || (value && callee.ret === '') || e.a.length !== callee.params.length + 1 || e.a[0].k !== 'id' || e.a[0].n !== 'e') return no('a call of ' + n);
            callee.params.forEach((t, i) => {
                const got = this.type(e.a[i + 1]);
                if (got === '' || (got === 'b') !== (t === 'b')) no('an argument of ' + n);
                this.ex(e.a[i + 1]);
            });
            this.count(4);
            this.calls.add(n);
            this.callWeights ??= [];
            this.callWeights.push([n, this.plan.weights[Math.min(this.depth, 4)]]);
            this.counted({ fn: n }, this.plan.loopy.has(n));
            const t = callee.ret === 'b' ? 'b' : 'f';
            if (callee.ret === '') return null;
            if (!value) { this.op(0x1a); return null; }
            return t;
        }
        if (n === 'h_num' || n === 'h_cv') { const t = this.type(e.a[0]); if (t === 'i' || t === 'f') return this.ex(e.a[0]); }
        if ((n === 'h_sin' || n === 'h_cos' || n === 'h_tan') && this.type(e.a[0]) !== '' && this.type(e.a[0]) !== 'b') {
            this.ex(e.a[0]);
            const helper = '$' + n.slice(2);
            this.plan.helpers.add(helper);
            this.count(10);
            this.call({ fn: helper });
            return 'f';
        }
        return this.bridgeCall(e, value);
    }

    /* -------------- bridges: what stays JavaScript -------------- */

    noteBridge() { this.bridged += this.plan.weights[Math.min(this.depth, 4)]; }
    /** A call of the runtime: its numbers are worked out here, the rest of it is written down in the bridge. */
    bridgeCall(e, value) {
        const n = e.f.n;
        if (!/^[oh]_/.test(n)) return no('a call of ' + n);
        const t = this.type(e);
        if (value && t === '') return no('a value of ' + n);
        const params = [];
        const own = new Set(); // temporaries the texts in it use
        let before = 0; // 1: a part before this one is worked out in the bridge, after the numbers; 2: and it may change something
        const parts = e.a.map((x) => {
            const at = this.type(x);
            if (x.k === 'num' || x.k === 'str' || x.k === 'truth') return this.text.slice(x.s, x.e);
            if (at !== '' && (before === 2 || (before === 1 && calls(x)))) no('the order of the parts');
            if (at === '') before = calls(x) ? 2 : Math.max(before, 1);
            if (at !== '') { this.ex(x); params.push(at === 'b' ? 'b' : 'f'); return at === 'b' ? `(a${params.length - 1} !== 0)` : `a${params.length - 1}`; }
            const { text, names, temps } = this.asText(x);
            if (names.length) return no('a text made of a local variable'); // (the whole statement can still be a bridge)
            for (const t of temps) own.add(t);
            return x.k === 'seq' ? `(${text})` : text; // (its parentheses are not part of a node)
        });
        const ret = value ? (t === 'b' ? 'b' : 'f') : null;
        this.noteBridge();
        const code = `${n}(${parts.join(', ')})`;
        const first = own.size ? `let ${[...own].join(', ')}; ` : '';
        this.counted({ bridge: this.plan.bridge(`{ ${first}${ret === null ? `${code};` : `return ${ret === 'b' ? `(${code}) ? 1 : 0` : code};`} }`, params.map((p, i) => [`a${i}`, p]), ret) }, this.plan.callsLoops(code));
        return ret;
    }
    /** The JavaScript of a node with the running object's name changed, and the local variables it reads. */
    asText(node) {
        const names = new Set();
        const cuts = [];
        const given = new Set(); // temporaries it gives a value to before it reads them
        const known = (n) => LOCAL.test(n) && !this.alias.has(n);
        visit(node, (x) => {
            if (x.k === 'yield' || x.k === 'return' || x.k === 'break' || x.k === 'continue' || x.k === 'let' || x.k === 'label') no('a way out');
            if (x.k === 'set' && x.l.k === 'id' && known(x.l.n)) {
                if (!/^t\d+$/.test(x.l.n)) no('a local variable changed in a bridge');
                given.add(x.l.n);
            }
            if (x.k === 'step' && x.a.k === 'id' && known(x.a.n)) no('a local variable changed in a bridge');
            if (x.k === 'id') {
                if (x.n === 'e') { cuts.push([x, 'E']); this.usesE = true; }
                else if (this.alias.has(x.n)) cuts.push([x, 'g' + x.n.slice(1)]);
                else if (LOCAL.test(x.n) && !given.has(x.n)) {
                    names.add(x.n);
                    if (this.local(x.n).t === 'b') cuts.push([x, `(${x.n} !== 0)`]); // (0 and 1 in the module)
                }
            }
            return true;
        });
        let text = '';
        let at = node.s;
        for (const [c, to] of cuts) { text += this.text.slice(at, c.s) + to; at = c.e; }
        text += this.text.slice(at, node.e);
        return { text, names: [...names], temps: [...given] };
    }
    /** A whole expression (wanted: 'f' or 'b') or statement (wanted: null) as a bridge. */
    bridge(node, wanted) {
        if (wanted === null && node.k !== 'expr' && node.k !== 'if' && node.k !== 'throw') return no('a value of another kind');
        const { text, names, temps } = this.asText(node);
        const params = names.map((n) => { const v = this.local(n); this.get(v.index); return [n, v.t]; });
        this.noteBridge();
        const first = temps.length ? `let ${temps.join(', ')}; ` : '';
        const code = wanted === null ? `{ ${first}${text} }` : wanted === 'b' ? `{ ${first}return (${text}) ? 1 : 0; }` : `{ ${first}return ${text}; }`;
        this.counted({ bridge: this.plan.bridge(code, params, wanted) }, this.plan.callsLoops(text));
        return wanted;
    }
    /** Writes with f; when that meets something unknown, takes back what was written and writes with g. */
    attempt(f, g) {
        const at = this.o.length;
        const relocs = this.relocs.length;
        const hints = this.hints.length;
        const stack = this.stack.length;
        const counts = [this.plain, this.size, this.bridged, this.depth, this.loops, this.callWeights?.length ?? 0, this.exits.length];
        const names = new Map(this.names);
        try { return f(); } catch (err) {
            if (!(err instanceof Unsupported)) throw err;
            this.o.length = at;
            this.relocs.length = relocs;
            this.hints.length = hints;
            this.stack.length = stack;
            [this.plain, this.size, this.bridged, this.depth, this.loops] = counts;
            if (this.callWeights) this.callWeights.length = counts[5];
            this.exits.length = counts[6];
            for (const [k, v] of this.names) if (!names.has(k) && typeof v !== 'number' && !/^t\d+[fb]$/.test(k)) this.names.delete(k);
            return g(err);
        }
    }
    value(e, wanted) {
        this.attempt(() => {
            const t = this.ex(e);
            if (wanted === 'b' && t !== 'b') no('a truth value wanted');
            if (wanted === 'f' && t !== 'f') no('a number wanted');
        }, () => { forget(e); this.bridge(e, wanted); });
    }

    /* -------------- statements -------------- */

    /** An expression for what it does. */
    effect(e) {
        this.count();
        if (e.k === 'set') {
            if (e.l.k === 'id') {
                const n = e.l.n;
                if (e.r.k === 'id' && this.alias.has(e.r.n) && e.r.n === 'G' + n.slice(1)) return; // handed back: it was there all the time
                if (this.alias.has(n)) no('a value of another kind');
                const r = e.op === '=' ? e.r : { k: 'bin', op: e.op[0], a: e.l, b: e.r, s: e.r.s, e: e.r.e };
                if (LOCAL.test(n)) {
                    const v = n.charCodeAt(0) === 116 ? this.target(e.l, r) : this.local(n);
                    if (e.op === '=') this.value(r, v.t); else this.ex(r);
                    this.set(v.index);
                    this.wrote(v);
                    this.moved(n, e);
                    return;
                }
                if (/^g\d+$/.test(n)) {
                    this.setGlobal(n, () => { if (e.op === '=') this.value(r, 'f'); else this.ex(r); });
                    return;
                }
            }
            no('an assignment');
        }
        if (e.k === 'seq') { for (const x of e.a) this.effect(x); return; }
        if (e.k === 'cond') {
            const w = this.itemWrite(e);
            if (w) { this.store(w); return; }
            no('a choice');
        }
        if (e.k === 'step' && e.a.k === 'id') {
            this.effect({ k: 'set', op: e.op === '++' ? '+=' : '-=', l: e.a, r: { k: 'num', v: 1, s: e.s, e: e.e }, s: e.s, e: e.e });
            return;
        }
        if (e.k === 'call') {
            const f = e.f;
            if (f.k === 'of' && f.n === 'push' && f.a.k === 'id' && /^L\d+$/.test(f.a.n) && e.a.length === 1) { this.push(Number(f.a.n.slice(1)), e.a[0]); return; }
            if (f.k === 'id' && f.n === 'h_lset' && e.a.length === 3 && e.a[0].k === 'id' && /^L\d+$/.test(e.a[0].n)) {
                const t = this.type(e.a[1]);
                if (t === 'i' || t === 'f') { this.store({ list: Number(e.a[0].n.slice(1)), i: e.a[1], v: e.a[2] }); return; }
            }
            this.calling(e, false);
            return;
        }
        if (e.k === 'id' || e.k === 'num') return; // a value nobody takes
        this.ex(e);
        this.op(0x1a);
    }
    /** `(i | 0) === i && i > 0 && i <= L5.length ? L5[i - 1] = v : h_lset(L5, i, v)`: { list, i, v } */
    itemWrite(e) {
        const w = e.a;
        const h = e.b;
        if (w.k !== 'set' || w.op !== '=' || w.l.k !== 'item' || w.l.a.k !== 'id' || !/^L\d+$/.test(w.l.a.n)) return null;
        if (h.k !== 'call' || h.f.k !== 'id' || h.f.n !== 'h_lset' || h.a.length !== 3) return null;
        const i = h.a[1];
        const t = this.type(i);
        return t === 'i' || t === 'f' ? { list: Number(w.l.a.n.slice(1)), i, v: w.r } : null;
    }
    store({ list, i, v }) {
        // the value first: working it out may read lists as well (and use the scratch variables)
        const simple = v.k === 'num' || (v.k === 'id' && LOCAL.test(v.n));
        let x = -1;
        if (this.plan.listKind(list) === '') no('list ' + list);
        const t = this.type(v);
        if (t === 'b') no('a truth value in a list of numbers');
        this.count(3);
        let where = i;
        if (!simple && calls(v) && i.k !== 'num' && !(i.k === 'id' && LOCAL.test(i.n))) {
            this.type(i);
            this.ex(i);
            this.names.set('#i', where = { index: this.names.get('#i')?.index ?? this.fresh(F64), t: 'f', int: this.type(i) === 'i' });
            this.set(where.index);
            where = { k: 'id', n: '#i' };
        }
        if (!simple) { this.value(v, 'f'); x = this.scratch('w', F64); this.set(x); }
        const at = this.find(list, where, true);
        this.openLikely(true, 0x40);
        this.address(list, at);
        if (simple) this.ex(v); else this.get(x);
        this.load(0x39, 3, 0);
        this.close();
    }
    push(list, v) {
        const at = this.list(list);
        const x = this.scratch('w', F64);
        const n = this.scratch('n', I32);
        this.count(6);
        if (this.type(v) === 'b') no('a truth value in a list of numbers');
        this.value(v, 'f');
        this.set(x);
        this.length(list);
        this.tee(n);
        this.i32(0);
        this.load(0x28, 2, at + 8);
        this.op(0x46);
        this.openLikely(false, 0x40);
        this.i32(list);
        this.call({ grow: true });
        this.close();
        this.get(n);
        this.i32(3);
        this.op(0x74);
        this.i32(0);
        this.load(0x28, 2, at);
        this.op(0x6a);
        this.get(x);
        this.load(0x39, 3, 0);
        this.i32(0);
        this.get(n);
        this.i32(1);
        this.op(0x6a);
        this.load(0x36, 2, at + 4);
    }

    /**
     * `if ((++spin & 1048575) === 0) o_spin();` counts the rounds of loops that never give up the frame.
     * The count is a variable of the module. A piece with loops keeps it in a local one: taken at its
     * start, handed back at its end and around every call of something that counts as well.
     */
    isGuard(n) { return n.k === 'if' && n.c.k === 'bin' && n.c.a.k === 'bin' && n.c.a.op === '&' && n.c.a.a.k === 'step' && n.c.a.a.a.n === 'spin'; }
    guard() {
        this.get(this.spin);
        this.i32(1);
        this.op(0x6a);
        this.tee(this.spin);
        this.i32(0xfffff);
        this.op(0x71, 0x45);
        this.openLikely(false, 0x40);
        this.call({ spin: true });
        this.close();
    }

    /** A call of something that may count rounds itself. */
    counted(what, loopy) {
        const own = loopy && this.spin >= 0;
        if (own) { this.get(this.spin); this.op(0x24, 0); }
        this.call(what);
        if (own) { this.op(0x23, 0); this.set(this.spin); }
    }

    stmts(list) { for (const n of list) this.stmt(n); }
    stmt(n) {
        switch (n.k) {
            case 'block': this.stmts(n.b); return;
            case 'label':
                this.open(0x02, 0x40, n.l);
                this.stmt(n.a);
                this.close();
                return;
            case 'let':
                for (const [name, init] of n.d) {
                    if (/^t\d+$/.test(name)) continue; // (a temporary is made when it is first given a value)
                    if (!/^n\d+$/.test(name) && this.plan.kindOf(this.unit.types(name)) === '') {
                        // (the loop was given copies because nothing else can look while it runs: it does as well without)
                        if (init?.k !== 'id' || init.n !== 'g' + name.slice(1)) no('a variable of another kind');
                        this.alias.add(name);
                        continue;
                    }
                    const whole = this.isWhole(name) || (/^n\d+$/.test(name) && init !== null && this.type(init) === 'i');
                    const had = this.names.get(name);
                    const v = had !== undefined ? had : this.declare(name, 'f', whole);
                    if (init === null) continue;
                    if (init.k === 'num' && Object.is(init.v, 0) && had === undefined && this.depth === 0) continue; // it is 0 as it is
                    this.value(init, 'f');
                    this.set(v.index);
                    this.wrote(v);
                    if (this.beside.has(name)) this.lay(name);
                }
                return;
            case 'expr':
                this.attempt(() => this.effect(n.a), (err) => {
                    // assignments to local variables cannot be left to JavaScript: their values already were
                    if (n.a.k === 'set' && n.a.l.k === 'id' && LOCAL.test(n.a.l.n)) throw err;
                    forget(n.a);
                    this.bridge(n, null);
                });
                return;
            case 'if':
                if (this.isGuard(n)) { this.guard(); return; }
                this.value(n.c, 'b');
                this.open(0x04, 0x40);
                this.stmt(n.a);
                if (n.b) { this.otherwise(); this.stmt(n.b); }
                this.close();
                return;
            case 'while': case 'for': {
                const hook = this.plan.hooks === null ? null : this.hookOf(n);
                this.loops++;
                this.depth++;
                const beside = this.besides(n);
                for (const name of beside) { this.beside.set(name, this.fresh(I64)); this.lay(name); }
                this.open(0x02, 0x40, null, 'break');
                this.open(0x03, 0x40, null, n.k === 'for' ? 'again' : 'continue');
                if (hook !== null) this.hook(hook);
                if (n.c !== null && !(n.c.k === 'truth' && n.c.v)) {
                    this.value(n.c, 'b');
                    this.op(0x45);
                    this.jump((b) => b.k === 'break', 0x0d);
                }
                if (n.k === 'for') {
                    this.open(0x02, 0x40, null, 'continue');
                    this.stmt(n.b);
                    this.close();
                    if (n.u !== null) this.effect(n.u);
                    this.jump((b) => b.k === 'again');
                } else {
                    this.stmt(n.b);
                    this.jump((b) => b.k === 'continue');
                }
                this.close();
                this.close();
                for (const name of beside) this.beside.delete(name);
                this.depth--;
                return;
            }
            case 'break': case 'continue':
                if (n.l !== null ? this.jump((b) => b.l === n.l) : this.jump((b) => b.k === n.k)) return;
                this.exit(n);
                return;
            case 'return':
                if (n.a !== null || this.unit.ret) return no('a return in the middle');
                this.exit(n);
                return;
            case 'throw':
                this.bridge(n, null);
                this.op(0x00);
                return;
            default: no(n.k);
        }
    }
    /**
     * Where several threads may take over (threads.js): a heavy loop counts its entries, and its rounds
     * downwards. When that comes to 0 its local variables are put into memory and `par` is called, which
     * may have done any number of rounds when it comes back: the loop goes on from there.
     */
    hookOf(n) {
        const { plan } = this;
        const weight = plan.weigh(n);
        if (plan.c.threads !== 'all' && !(weight >= (HOOK_WORTH[plan.depthOf(this.unit.key) + this.depth] ?? Infinity))) return null;
        const names = new Set();
        const written = new Set();
        visit(n, (x) => {
            if (x.k === 'id' && LOCAL.test(x.n) && x.n.charCodeAt(0) !== 116) names.add(x.n);
            if (x.k === 'set' && x.l.k === 'id') written.add(x.l.n);
            if (x.k === 'step' && x.a.k === 'id') written.add(x.a.n);
            return true;
        });
        const vars = [...names].filter((name) => this.names.has(name) && !this.alias.has(name)).map((name) => { const v = this.names.get(name); return { name, t: v.t, int: v.int, written: written.has(name) }; });
        if (vars.length > plan.hookRoom) return null;
        const key = `${this.unit.key}:${n.s}`;
        const id = plan.hooks.get(key)?.id ?? plan.hooks.size;
        const hook = { id, key, weight, at: plan.counters + id * 8, vars, alias: new Set(this.alias), text: this.text, start: n.s, types: this.unit.types };
        plan.hooks.set(key, hook);
        this.i32(0);
        this.i32(0);
        this.load(0x28, 2, hook.at + 4);
        this.i32(1);
        this.op(0x6a);
        this.load(0x36, 2, hook.at + 4);
        return hook;
    }
    hook({ id, at, vars }) {
        const left = this.scratch('hook', I32);
        this.i32(0);
        this.i32(0);
        this.load(0x28, 2, at);
        this.i32(1);
        this.op(0x6b);
        this.tee(left);
        this.load(0x36, 2, at);
        this.get(left);
        this.op(0x45);
        this.openLikely(false, 0x40);
        vars.forEach(({ name, t }, i) => {
            this.i32(0);
            this.get(this.local(name).index);
            if (t === 'b') this.op(0xb8);
            this.load(0x39, 3, this.plan.hookState + i * 8);
        });
        this.i32(id);
        this.call({ par: true });
        this.open(0x04, 0x40);
        vars.forEach(({ name, t, written }, i) => {
            if (!written || t === 'b') return;
            this.i32(0);
            this.load(0x2b, 3, this.plan.hookState + i * 8);
            this.set(this.local(name).index);
            if (this.beside.has(name)) this.lay(name);
        });
        this.close();
        this.close();
    }
    /** Out of a loop that was taken out of its function, to somewhere in the function: its number is what the piece gives back. */
    exit(n) {
        if (!this.unit.loop) no('a way out');
        const text = this.text.slice(n.s, n.e);
        let i = this.exits.indexOf(text);
        if (i < 0) i = this.exits.push(text) - 1;
        this.i32(i + 1);
        this.set(this.scratch('exit', I32));
        this.jump((b) => b.k === 'piece');
    }

    /** The whole piece; afterwards o, relocs, locals and the counts are there. */
    write() {
        const { unit } = this;
        let loops = false;
        visit(unit.body, (n) => { if (n.k === 'while' || n.k === 'for') loops = true; return !loops; });
        if (loops) { this.spin = this.fresh(I32); this.op(0x23, 0); this.set(this.spin); }
        this.open(0x02, 0x40, null, 'piece');
        this.stmts(unit.body);
        this.close();
        // what a loop taken out of its function leaves behind for the function's variables
        for (const [name, at] of unit.outs ?? []) {
            this.i32(0);
            this.get(this.local(name).index);
            this.load(0x39, 3, at);
        }
        if (unit.ret) this.value(unit.ret, unit.retType);
        if (loops) { this.get(this.spin); this.op(0x24, 0); }
        if (this.unit.loop) { if (this.exits.length) this.get(this.scratch('exit', I32)); else this.i32(0); }
        this.op(0x0b);
        return this;
    }
}

/**
 * A loop is given a hook when one round of it is about so many parts of the text, those of the
 * functions it calls included and what is in a loop inside counted eight times; and when it is not
 * deeper than so many loops inside each other, over all the functions. (The hook costs a nanosecond or
 * two a round, which a small loop in the middle of everything would feel, and there is nothing to win there.)
 */
const HOOK_WORTH = [100, 200, 1500]; // the least weight, by how many loops there are around it
/** So many variables of a loop at most get an integer beside them: the processor has only so many registers. */
const BESIDE = 3;
const small = (v) => Number.isInteger(v) && Math.abs(v) <= 32768;
/** `v = v + 3`, `v -= 1`, `v++`: the small whole number by which the variable goes on; anything else: null */
function stepOf(e) {
    if (e.k === 'step') return e.op === '++' ? 1 : -1;
    if (e.op === '+=' || e.op === '-=') return e.r.k === 'num' && small(e.r.v) ? (e.op === '+=' ? e.r.v : -e.r.v) : null;
    const r = e.op === '=' ? e.r : null;
    if (r === null || r.k !== 'bin' || (r.op !== '+' && r.op !== '-') || r.a.k !== 'id' || r.a.n !== e.l.n || r.b.k !== 'num' || !small(r.b.v)) return null;
    return r.op === '+' ? r.b.v : -r.b.v;
}
/** Whether working it out may change variables or lists (or takes a random number, whose turn matters). */
function calls(node) {
    let found = false;
    visit(node, (x) => { if (x.k === 'call' && x.f.k === 'id' && /^(?:f\d+$|h_rand|o_)/.test(x.f.n)) found = true; return !found; });
    return found;
}
/** The kinds noted in a tree go with the temporaries as they were then: noted anew after a failed attempt. */
export function forget(node) { visit(node, (x) => { x.t = undefined; return true; }); }

/* --------------------------------------------------------------------------- the plan --- */

/**
 * Decides what becomes part of the module, and puts the module and the JavaScript around it together.
 */
export class Plan {
    /** What becomes of the work: see make. null: all of it stays JavaScript. */
    static make(compiler, fns, scripts) {
        try { return new Plan(compiler).make(fns, scripts); } catch (err) { if (err instanceof Unsupported) return null; throw err; }
    }
    /** @param compiler  the compiler after its last pass (types settled) */
    constructor(compiler) {
        this.c = compiler;
        this.weights = [1, 8, 64, 512, 4096];
        this.bridges = new Map(); // code -> { id, params, ret, code }
        this.helpers = new Set();
        this.callees = new Map(); // f12 -> { params: ['f' | 'b'], ret: 'i' | 'f' | 'b' | '' }
        const m = compiler.model;
        this.nGlobals = m.globals.length;
        this.nLists = m.lists.length;
        this.barred = new Set(); // lists some JavaScript takes as an array
        this.loopy = new Set(); // functions with loops in them or in what they call
        this.trees = null; // f12 -> its tree
        this.wholes = null; // what only ever holds whole numbers (see wholeSlots), as 'g3', 'L4', 'f5.p0', 'f5.v_x', 'f5' (what it gives back)
        // where things are in memory (bytes): the globals, a few places for what loops hand back, the tables, a header for every list
        this.mail = this.nGlobals * 8;
        this.mailSize = 64;
        this.tables = this.mail + this.mailSize * 8;
        this.heads = this.tables + 3 * 361 * 8;
        this.heap = (this.heads + this.nLists * 16 + 63) & ~63;
        this.hooks = null; // for threads.js: the loops several threads may take over, see Piece.hookOf
    }
    /** How many parts one round of a loop has: see HOOK_WORTH. */
    weigh(node) {
        let sum = 0;
        let times = 1;
        const inside = (x) => {
            if (x !== node && (x.k === 'while' || x.k === 'for')) { times *= 8; visit(x.c, inside); visit(x.b, inside); if (x.u) visit(x.u, inside); times /= 8; return false; }
            sum += times;
            if (x.k === 'call' && x.f.k === 'id' && this.trees.has(x.f.n)) sum += times * this.weightOf(x.f.n);
            return true;
        };
        visit(node, inside);
        return sum;
    }
    weightOf(name) {
        if (!this.heavy.has(name)) {
            this.heavy.set(name, 1); // (a function that calls itself)
            this.heavy.set(name, this.weigh(this.trees.get(name).body));
        }
        return this.heavy.get(name);
    }
    heavy = new Map();
    /** How many loops there are around a function, at most, wherever it is called from. (Loops that give up the frame do not count.) */
    depthOf(name, above = new Set()) {
        if (this.sites === null) {
            this.sites = new Map(); // f12 -> [the function that calls it, the loops around that place]
            const waits = (node) => { let found = false; visit(node, (x) => { if (x.k === 'yield') found = true; return !found; }); return found; };
            for (const [caller, tree] of [...this.trees, ...this.scriptTrees.map((tree, i) => ['s' + i, tree])]) {
                let depth = 0;
                const inside = (x) => {
                    if ((x.k === 'while' || x.k === 'for') && !waits(x)) { depth++; visit([x.c, x.b, x.u ?? null], inside); depth--; return false; }
                    if (x.k === 'call' && x.f.k === 'id' && this.trees.has(x.f.n)) { if (!this.sites.has(x.f.n)) this.sites.set(x.f.n, []); this.sites.get(x.f.n).push([caller, depth]); }
                    return true;
                };
                visit(tree.body, inside);
            }
            this.depths = new Map();
        }
        if (this.depths.has(name)) return this.depths.get(name);
        if (above.has(name)) return 0;
        above.add(name);
        let most = 0;
        for (const [caller, depth] of this.sites.get(name) ?? []) most = Math.max(most, depth + this.depthOf(caller, above));
        above.delete(name);
        this.depths.set(name, most);
        return most;
    }
    sites = null;
    /** Room for the counters of so many loops, and for the local variables of one of them. */
    makeHooks(count) {
        this.hooks = new Map();
        this.counters = this.heap;
        this.hookRoom = 400;
        this.hookState = (this.counters + count * 8 + 63) & ~63;
        this.heap = this.hookState + this.hookRoom * 8;
    }
    /** Whether code with so many bridges for so many operations of its own is better off in the module. */
    worth(bridged, plain) { return bridged * BRIDGE_COST <= plain || this.c.wasmAll; }
    kindOf(t) { return t === 1 ? 'i' : t === 2 || t === 3 ? 'f' : ''; }
    globalKind(i) {
        const v = this.c.model.globals[i];
        const t = v.isCloud || v.isRealTime ? '' : this.kindOf(this.c.vt.get(v.id));
        return t === 'f' && this.wholes?.has('g' + i) ? 'i' : t;
    }
    listKind(i) {
        const v = this.c.model.lists[i];
        const t = v.isCloud || v.isRealTime || this.barred.has(i) ? '' : this.kindOf(this.c.vt.get(v.id));
        return t === 'f' && this.wholes?.has('L' + i) ? 'i' : t;
    }
    /**
     * The compiler calls a number whole when it can tell from the blocks one by one. Here the work is
     * looked at as a whole: everything that holds numbers is taken for whole at first, and whatever is
     * given a value that may have a fraction somewhere is struck off, until nothing changes. (A list's
     * item is read faster at a number that is known to be whole. NaN and the infinities count as whole
     * here: no list has such an item either way.)
     * @param units  [{ name, tree, fn }] everything the work runs
     */
    wholeSlots(units) {
        const { c } = this;
        const slots = new Set();
        const known = new Set(); // whole whatever happens: the compiler's word
        const start = (key, t, values, free) => {
            if (t === 1) { slots.add(key); known.add(key); } else if (this.kindOf(t) === 'f' && !free && values.every((v) => Number.isInteger(Number(v)))) slots.add(key);
        };
        // (others may write any number into a slide variable and into a variable with one of the special names)
        const free = (v) => v.isCloud || v.isRealTime || v.type === 'slide' || /^(?:\$|\?\?|\?!|!!)/.test(String(v.name));
        c.model.globals.forEach((v, i) => start('g' + i, c.vt.get(v.id), [v.value], free(v)));
        c.model.lists.forEach((v, i) => start('L' + i, c.vt.get(v.id), v.array, free(v)));
        for (const { name, fn } of units) {
            if (!fn) continue;
            fn.locals.forEach((l) => start(`${name}.v_${c.identOf(l.id)}`, c.vt.get(fn.id + ':' + l.id), [l.value], false));
            c.pt.get(fn.id).forEach((t, i) => start(`${name}.p${i}`, t, [], false));
            start(name, c.rt.get(fn.id), [], false);
        }
        let changed = true;
        const strike = (key, whole) => { if (!whole && slots.has(key) && !known.has(key)) { slots.delete(key); changed = true; } };
        let unit = '';
        let temps = new Map();
        const keyOf = (n) => (/^[gG]\d+$/.test(n) ? 'g' + n.slice(1) : `${unit}.${n}`);
        const listOf = (e) => (e.k === 'id' && /^L\d+$/.test(e.n) ? e.n : null);
        const whole = (e) => {
            switch (e.k) {
                case 'num': return Number.isInteger(e.v);
                case 'id': return /^n\d+$/.test(e.n) || (/^t\d+$/.test(e.n) ? temps.get(e.n) === true : slots.has(keyOf(e.n)));
                case 'bin': {
                    // (every part is looked at, whatever comes of it: there may be temporaries given a value in it)
                    const a = whole(e.a);
                    return whole(e.b) && a && (e.op === '+' || e.op === '-' || e.op === '*' || e.op === '%');
                }
                case 'un': return whole(e.a) && e.op !== '!';
                case 'cond': { whole(e.c); const a = whole(e.a); return whole(e.b) && a; }
                case 'logic': whole(e.a); whole(e.b); return false;
                case 'seq': { let last = false; for (const x of e.a) last = whole(x); return last; }
                case 'set': {
                    const r = whole(e.r);
                    if (e.l.k === 'id' && /^t\d+$/.test(e.l.n)) temps.set(e.l.n, r);
                    return r && e.op === '=';
                }
                case 'item': { const l = listOf(e.a); whole(e.i); return l !== null && slots.has(l); }
                case 'of': whole(e.a); return e.n === 'length';
                case 'call': {
                    const f = e.f;
                    const args = e.a.map(whole);
                    if (f.k === 'of') return f.a.k === 'id' && f.a.n === 'Math' && (f.n === 'floor' || f.n === 'ceil' || f.n === 'round' || (f.n === 'abs' && args[0]));
                    if (f.k !== 'id') return false;
                    if (/^f\d+$/.test(f.n)) return slots.has(f.n);
                    return GIVES.i.has(f.n.slice(2));
                }
                case 'other': case 'yield': visit(e.a, (x) => { if (x.k === 'set') whole(x); return true; }); return false;
                default: return false;
            }
        };
        const assign = (l, value) => {
            if (l.k === 'id') { if (!/^t\d+$/.test(l.n)) strike(keyOf(l.n), value); } else if (l.k === 'item') { const L = listOf(l.a); if (L) strike(L, value); }
        };
        // everything that gives something a value, in the order it is written
        const places = units.map(({ name, tree }) => {
            const found = [];
            visit(tree.body, (x) => {
                if (x.k === 'set' || (x.k === 'return' && x.a)) found.push(x);
                else if (x.k === 'call' && (x.f.k === 'of' ? x.f.n === 'push' : x.f.k === 'id' && /^(?:f\d+|h_lset|h_lins)$/.test(x.f.n))) found.push(x);
                return true;
            });
            return { name, found };
        });
        while (changed) {
            changed = false;
            for (const { name, found } of places) {
                unit = name;
                temps = new Map();
                for (const x of found) {
                    if (x.k === 'set') {
                        const r = whole(x.r);
                        if (x.l.k === 'id' && /^t\d+$/.test(x.l.n)) temps.set(x.l.n, r);
                        assign(x.l, r);
                    } else if (x.k === 'return') strike(name, whole(x.a));
                    else if (x.f.k === 'of') { const L = listOf(x.f.a); if (L) strike(L, whole(x.a[0])); } else if (x.f.n[0] === 'h') { const L = listOf(x.a[0]); if (L) strike(L, whole(x.a[2])); } else {
                        for (let i = 1; i < x.a.length; i++) strike(`${x.f.n}.p${i - 1}`, whole(x.a[i]));
                    }
                }
            }
        }
        return slots;
    }
    callsLoops(text) { for (const m of text.matchAll(/\bf\d+(?=\()/g)) if (this.loopy.has(m[0])) return true; return false; }
    globalAt(i) { return i * 8; }
    listAt(i) { return this.heads + i * 16; }
    bridge(code, params, ret) {
        const key = `${ret} ${params.join(' ')} ${code}`;
        let b = this.bridges.get(key);
        if (!b) this.bridges.set(key, (b = { name: 'b' + this.bridges.size, params, ret, code }));
        return b;
    }

    /**
     * @param fns      [{ fn (the compiler's), text }]
     * @param scripts  the texts of the scripts
     * @returns null when nothing is worth it, else { plan, fns: [text], scripts: [text], head, bytes, globals: Set, lists: Set, counts }
     */
    make(fns, scripts) {
        const c = this.c;
        const gen = (fn) => c.fy.get(fn.id);
        if (c.threads) this.makeHooks([...fns.map((f) => f.text), ...scripts].reduce((n, text) => n + (text.match(/\b(?:while|for) \(/g)?.length ?? 0), 0));
        const kindOfParam = (t) => (t === 8 ? 'b' : this.kindOf(t) === '' ? '' : 'f');
        for (const text of [...fns.map((f) => f.text), ...scripts]) {
            // a list that stands somewhere else than in the few forms of the compiler stays an array
            for (const m of text.matchAll(/(h_l(?:get|set|ins|rem|has)\()?\bL(\d+)\b(\[|\.length\b|\.push\()?/g)) if (!m[1] && !m[3]) this.barred.add(Number(m[2]));
        }
        for (const { fn, text } of fns) if (/\b(?:while|for) \(/.test(text)) this.loopy.add(fn.name);
        for (let size = -1; size !== this.loopy.size;) {
            size = this.loopy.size;
            for (const { fn, text } of fns) if (!this.loopy.has(fn.name) && this.callsLoops(text)) this.loopy.add(fn.name);
        }
        for (const { fn } of fns) {
            if (!fn.define || gen(fn)) continue;
            const params = c.pt.get(fn.id).map(kindOfParam);
            const rt = c.rt.get(fn.id);
            this.callees.set(fn.name, { fn, params: params.map((t) => t || 'any'), ret: !fn.isValue ? '' : rt === 8 ? 'b' : this.kindOf(rt), value: fn.isValue });
        }
        // a function with a parameter of another kind can still be called (from a bridge)
        for (const [name, f] of this.callees) if (f.params.includes('any') || (f.value && f.ret === '')) this.callees.delete(name);

        const read = (text) => { try { return new Reader(text).fn(); } catch (err) { if (err instanceof Unsupported) return null; throw err; } };
        const trees = new Map(); // f12 -> its tree
        for (const { fn, text } of fns) { const tree = read(text); if (tree) trees.set(fn.name, tree); }
        const scriptTrees = scripts.map(read);
        this.trees = trees;
        this.scriptTrees = scriptTrees;
        if (trees.size < fns.length || scriptTrees.includes(null)) return null; // (what is not understood may do anything to the lists)
        {
            this.wholes = this.wholeSlots([...fns.map(({ fn }) => ({ name: fn.name, tree: trees.get(fn.name), fn })), ...scriptTrees.map((tree, i) => ({ name: 's' + i, tree, fn: null }))]);
            for (const [name, f] of this.callees) if (f.ret === 'f' && this.wholes.has(name)) f.ret = 'i';
        }

        // ---- whole functions
        const pieces = new Map(); // f12 -> Piece
        const typesOf = (fn) => {
            const names = new Map(fn ? fn.locals.map((l) => ['v_' + c.identOf(l.id), c.vt.get(fn.id + ':' + l.id)]) : []);
            if (fn) c.pt.get(fn.id).forEach((t, i) => names.set('p' + i, t));
            const type = (t, key) => (this.kindOf(t) === 'f' && this.wholes?.has(key) ? 1 : t);
            return (name) => (/^G\d+$/.test(name) ? type(c.vt.get(c.model.globals[Number(name.slice(1))].id), 'g' + name.slice(1)) : type(names.get(name), `${fn?.name}.${name}`));
        };
        for (const { fn, text } of fns) {
            if (!fn.define) continue;
            const tree = trees.get(fn.name);
            const callee = this.callees.get(fn.name);
            if (!callee || fn.locals.some((l) => this.kindOf(c.vt.get(fn.id + ':' + l.id)) === '')) continue;
            const body = tree.body.b.slice();
            const last = body[body.length - 1];
            const ret = fn.isValue && last?.k === 'return' ? body.pop().a : null;
            const unit = { key: fn.name, params: callee.params.map((t, i) => ['p' + i, t]), body, ret, retType: callee.ret === 'b' ? 'b' : 'f', types: typesOf(fn) };
            try { pieces.set(fn.name, new Piece(this, text, unit).write()); } catch (err) { if (!(err instanceof Unsupported)) throw err; }
        }

        // ---- which of them are worth it. A call of a function that stays JavaScript is a bridge as well.
        const good = new Set(pieces.keys());
        for (let changed = true; changed;) {
            changed = false;
            for (const name of [...good]) {
                const p = pieces.get(name);
                let bridged = p.bridged;
                for (const [callee, w] of p.callWeights ?? []) if (!good.has(callee)) bridged += w;
                if (!this.worth(bridged, p.plain)) { good.delete(name); changed = true; }
            }
        }
        const chosen = new Set();
        const take = (name) => { if (chosen.has(name) || !good.has(name)) return; chosen.add(name); for (const callee of pieces.get(name).calls) take(callee); };
        for (const name of good) if (pieces.get(name).loops > 0 || c.wasmAll) take(name);

        // ---- loops of what stays JavaScript
        const loops = []; // { name, piece, args }
        const cutLoops = (text, tree, fn, key) => {
            const types = typesOf(fn);
            const cuts = [];
            const search = (list) => { for (const n of list) seek(n); };
            const seek = (n) => {
                if (n === null) return;
                let loop = false;
                let waits = false;
                visit(n, (x) => { if (x.k === 'while' || x.k === 'for') loop = true; else if (x.k === 'yield') waits = true; return !waits; });
                if (!loop && !waits) return;
                const own = n.k === 'while' || n.k === 'for' || (n.k === 'block' && n.b[0]?.k === 'let');
                if (own && !waits) { const cut = this.loopPiece(text, n, types, good, key); if (cut) { cuts.push(cut); return; } }
                switch (n.k) {
                    case 'block': search(n.b); return;
                    case 'label': seek(n.a); return;
                    case 'if': seek(n.a); seek(n.b); return;
                    case 'while': case 'for': seek(n.b); return;
                    default:
                }
            };
            search(tree.body.b);
            if (!cuts.length) return text;
            let out = '';
            let at = 0;
            for (const cut of cuts) {
                const name = 'w' + loops.length;
                loops.push({ name, piece: cut.piece });
                for (const callee of cut.piece.calls) take(callee);
                const exits = cut.piece.exits;
                const code = [`${exits.length ? 'const X = ' : ''}${name}(${cut.args.join(', ')});`];
                if (cut.piece.usesE || cut.piece.calls.size) { code.unshift('const was = E;', 'E = e;'); code.push('E = was;'); }
                for (const [v, a] of cut.outs) code.push(`${v} = F[${a / 8}];`);
                exits.forEach((x, i) => code.push(`if (X === ${i + 1}) ${x}`));
                out += text.slice(at, cut.s) + `{ ${code.join(' ')} }`;
                at = cut.e;
            }
            return out + text.slice(at);
        };
        const cutFns = fns.map(({ fn, text }) => (chosen.has(fn.name) ? text : cutLoops(text, trees.get(fn.name), fn, fn.name)));
        const cutScripts = scripts.map((text, i) => cutLoops(text, scriptTrees[i], null, 's' + i));
        if (!chosen.size && !loops.length) return null;

        // ---- what moves into memory
        const globals = new Set();
        const lists = new Set();
        const all = [...[...chosen].map((name) => ({ name, piece: pieces.get(name) })), ...loops];
        for (const { piece } of all) { for (const g of piece.globals) globals.add(g); for (const l of piece.lists) lists.add(l); }
        const rewrite = (text) => this.rewrite(this.holdNothing(text, globals, lists), globals, lists);

        // ---- which functions JavaScript goes on needing, as they were or through the module
        const viaModule = new Set();
        const outFns = cutFns.map((text, i) => {
            const name = fns[i].fn.name;
            if (!chosen.has(name)) return rewrite(text);
            const p = pieces.get(name);
            if (p.loops > 0 || p.size >= CALL_WORTH || c.wasmAll) { viaModule.add(name); return this.wrapper(name, pieces, chosen); }
            return rewrite(text);
        });
        const outScripts = cutScripts.map((text) => rewrite(text));

        const bytes = this.module(all, chosen, viaModule);
        if (this.hooks) this.parts = { chosen, texts: new Map(fns.map(({ fn, text }) => [fn.name, text])), typesOf, globals, lists }; // what threads.js writes its modules from
        return { plan: this, fns: outFns, scripts: outScripts, head: this.head(rewrite, all, viaModule), bytes, globals, lists,
            counts: { functions: chosen.size, loops: loops.length, bridges: this.usedBridges.length } };
    }

    /** A loop of a function or script that stays JavaScript, as a piece of its own; null when it is not worth it. */
    loopPiece(text, node, types, good, key) {
        const reads = new Set();
        const writes = new Set();
        const inner = new Set();
        visit(node, (x) => {
            if (x.k === 'let') for (const [name] of x.d) inner.add(name);
            if (x.k === 'id' && /^(?:v_[\w$]*|[pnG]\d+)$/.test(x.n)) reads.add(x.n);
            if ((x.k === 'set' && x.l.k === 'id' && LOCAL.test(x.l.n)) || (x.k === 'step' && x.a.k === 'id' && LOCAL.test(x.a.n))) writes.add((x.k === 'set' ? x.l : x.a).n);
            return true;
        });
        const args = [...reads].filter((n) => !inner.has(n));
        // (the counter of a repeat around this loop is a number, a whole one)
        const kinds = args.map((n) => (/^n\d+$/.test(n) ? 'f' : this.kindOf(types(n)) === '' ? (types(n) === 8 && /^p/.test(n) ? 'b' : '') : 'f'));
        if (kinds.includes('')) return null;
        const outs = args.filter((n) => writes.has(n));
        if (outs.length > this.mailSize || outs.some((n) => kinds[args.indexOf(n)] !== 'f')) return null;
        const mail = outs.map((n, i) => [n, this.mail + i * 8]);
        const unit = { key, params: args.map((n, i) => [n, kinds[i]]), body: [node], ret: null, retType: null, types, outs: mail, loop: true };
        forget(node);
        let piece;
        try { piece = new Piece(this, text, unit).write(); } catch (err) { if (err instanceof Unsupported) return null; throw err; }
        let bridged = piece.bridged;
        for (const [callee, w] of piece.callWeights ?? []) if (!good.has(callee)) bridged += w;
        if (!this.worth(bridged, piece.plain)) return null;
        return { piece, args, outs: mail, s: node.s, e: node.e };
    }

    /** Whether a function of the module, or one it calls, has to know the running object. */
    needsE(name, pieces, chosen, seen = new Set()) {
        if (seen.has(name)) return false;
        seen.add(name);
        const p = pieces.get(name);
        if (p.usesE) return true;
        for (const callee of p.calls) if (!chosen.has(callee) || this.needsE(callee, pieces, chosen, seen)) return true;
        return false;
    }
    /** The JavaScript side of a function that is in the module. */
    wrapper(name, pieces, chosen) {
        const f = this.callees.get(name);
        const params = f.params.map((_, i) => 'p' + i).join(', ');
        const call = `x${name}(${params})${f.ret === 'b' ? ' !== 0' : ''}`;
        const head = `function ${name}(e${params ? ', ' + params : ''}) {`;
        if (!this.needsE(name, pieces, chosen)) return `${head} ${f.value ? 'return ' : ''}${call}; }`;
        return `${head} const was = E; E = e; ${f.value ? 'const r = ' : ''}${call}; E = was;${f.value ? ' return r;' : ''} }`;
    }

    /**
     * A list that grows can make the memory larger, and then every view of it (F, I, V7) is made anew.
     * JavaScript takes hold of what stands on the left first: in `F[3] = f5(e)` a view that is a dead
     * one when f5 comes back. So such an assignment becomes a call, `m_set(3, f5(e))`, and so does
     * the read of an item whose index calls something.
     */
    holdNothing(text, globals, lists) {
        const risky = /\b(?:f\d+\(|w\d+\(|o_\w+\(|yield\b)/;
        if (!text.split('\n').some((line) => risky.test(line) && /\bg\d+ [-+]?= |\bL\d+\[/.test(line))) return text;
        const reader = new Reader(text);
        const tree = reader.is('{') ? reader.block() : reader.fn();
        const edits = [];
        const grows = (node) => {
            let found = false;
            visit(node, (x) => { if (x.k === 'yield' || (x.k === 'call' && !(x.f.k === 'id' && /^h_/.test(x.f.n)) && !(x.f.k === 'of' && x.f.a.k === 'id' && x.f.a.n === 'Math'))) found = true; return !found; });
            return found;
        };
        visit(tree.k === 'block' ? tree : tree.body, (x) => {
            if (x.k === 'set' && x.l.k === 'id' && /^g\d+$/.test(x.l.n) && globals.has(Number(x.l.n.slice(1))) && grows(x.r)) {
                edits.push([x.l.s, x.o, `m_set(${x.l.n.slice(1)}, ${x.op === '=' ? '' : `${x.l.n} ${x.op[0]} `}(`], [x.e, x.e, '))']);
                this.used.add('m_set');
            } else if (x.k === 'item' && x.a.k === 'id' && /^L\d+$/.test(x.a.n) && lists.has(Number(x.a.n.slice(1))) && grows(x.i)) {
                edits.push([x.a.s, x.a.e + 1, `m_at(${x.a.n.slice(1)}, `], [x.e - 1, x.e, ')']);
                this.used.add('m_at');
            }
            if (x.k === 'set' && x.l.k === 'item' && (grows(x.r) || grows(x.l.i))) no('an item given a value that calls something');
            return true;
        });
        edits.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
        let out = '';
        let at = 0;
        for (const [s, e, to] of edits) { out += text.slice(at, s) + to; at = e; }
        return out + text.slice(at);
    }
    /** The JavaScript that uses variables and lists which are in memory now. */
    rewrite(text, globals, lists) {
        return text.replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\bg(\d+)\b|(h_l(?:get|set|ins|rem|has)\()?\bL(\d+)\b(\[|\.length\b|\.push\()?/g, (all, g, helper, l, what) => {
            if (g !== undefined) return globals.has(Number(g)) ? `F[${g}]` : all;
            if (l === undefined || !lists.has(Number(l))) return all;
            const at = this.listAt(Number(l)) >> 2;
            if (helper) { this.used.add('m_' + helper.slice(2, -1)); return `m_${helper.slice(2)}${l}`; }
            if (what === '[') { this.views.add(Number(l)); return `V${l}[`; }
            if (what === '.push(') { this.used.add('m_push'); return `m_push(${l}, `; }
            return `I[${at + 1}]`;
        });
    }
    used = new Set();
    views = new Set();

    /** The lines before the functions: the module is made, and what JavaScript needs of it. */
    head(rewrite, all, viaModule) {
        const lines = [];
        const bridges = this.usedBridges.map((b) => {
            return `  ${b.name}: (${b.params.map((p) => p[0]).join(', ')}) => ${rewrite(b.code)},`;
        });
        const jsCalls = this.usedCalls.map((name) => {
            const f = this.callees.get(name);
            const args = f.params.map((t, i) => (t === 'b' ? `a${i} !== 0` : `a${i}`));
            return `  j${name}: (${f.params.map((_, i) => 'a' + i).join(', ')}) => ${name}(${['E', ...args].join(', ')}),`;
        });
        lines.push('let E = null;', 'const MEM = R.mem;', 'let F = MEM.F, I = MEM.I;');
        const names = [...viaModule].map((n) => `x${n}`).concat(all.filter((x) => /^w/.test(x.name)).map((x) => x.name));
        lines.push(`const { ${names.map((n) => (n[0] === 'x' ? `${n.slice(1)}: ${n}` : n)).join(', ')} } = R.startModule({`,
            '  grow: (l) => { MEM.grow(l); },', '  spin: () => { O.spin(); },', '  mod: (a, b) => a % b,', ...(this.hooks ? ['  par: (loop) => R.threads.enter(loop),'] : []), ...bridges, ...jsCalls, '});');
        const views = [...this.views];
        if (views.length) lines.push(`let ${views.map((l) => `V${l} = MEM.view(${l})`).join(', ')};`);
        lines.push(`MEM.moved = (l) => { switch (l) {${views.map((l) => ` case ${l}: V${l} = MEM.view(${l}); break;`).join('')} } };`);
        lines.push(`MEM.grown = () => { F = MEM.F; I = MEM.I;${views.map((l) => ` V${l} = MEM.view(${l});`).join('')} };`);
        if (this.used.has('m_set')) lines.push('function m_set(g, v) { return (F[g] = v); }');
        if (this.used.has('m_at')) lines.push(`function m_at(l, i) { const h = ${this.heads >> 2} + l * 4; return (i | 0) === i && i >= 0 && i < I[h + 1] ? F[(I[h] >> 3) + i] : undefined; }`);
        if (this.used.has('m_push')) {
            lines.push(`function m_push(l, v) { const h = ${this.heads >> 2} + l * 4, n = I[h + 1]; if (n === I[h + 2]) MEM.grow(l); F[(I[h] >> 3) + n] = v; I[h + 1] = n + 1; }`);
        }
        const rest = [...this.used].filter((n) => n.startsWith('m_l'));
        if (rest.length) lines.push(`const { ${rest.map((n) => `${n.slice(2)}: ${n}`).join(', ')} } = MEM.helpers(H);`);
        return lines.join('\n');
    }

    /** The bytes of the module. */
    module(all, chosen, viaModule) {
        // the helpers' code (they may need Math and `mod`)
        const helpers = [...this.helpers].map((name) => ({ name, ...this.helper(name) }));
        this.usedBridges = [];
        this.usedCalls = [];
        const importOf = (what) => {
            if (what.math) return { key: 'math ' + what.math, from: 'math', name: what.math, params: [F64], results: [F64] };
            if (what.grow) return { name: 'grow', params: [I32], results: [] };
            if (what.spin) return { name: 'spin', params: [], results: [] };
            if (what.mod) return { name: 'mod', params: [F64, F64], results: [F64] };
            if (what.par) return { name: 'par', params: [I32], results: [I32] };
            if (what.bridge) {
                const b = what.bridge;
                return { name: b.name, params: b.params.map((p) => wasmType(p[1])), results: b.ret === null ? [] : [wasmType(b.ret)], first: () => this.usedBridges.push(b) };
            }
            const f = this.callees.get(what.fn);
            return { name: 'j' + what.fn, params: f.params.map(wasmType), results: f.ret === '' ? [] : [wasmType(f.ret)], first: () => this.usedCalls.push(what.fn) };
        };
        const functions = all.map(({ name, piece }) => {
            const f = this.callees.get(name);
            return { name, params: piece.unit.params.map((p) => wasmType(p[1])), results: piece.unit.loop ? [I32] : !f || f.ret === '' ? [] : [wasmType(f.ret)],
                o: piece.o, relocs: piece.relocs, locals: piece.locals, hints: piece.hints, out: viaModule.has(name) || piece.unit.loop };
        });
        for (const h of helpers) functions.push({ ...h, results: [F64] });
        return assemble({ functions, importOf, shared: this.hooks !== null, globals: [[I32, 1, 0x41, 0, 0x0b]] });
    }

    /** $sin, $cos, $tan (of degrees, with the exact values Entry has for some angles) and $mod. */
    helper(name) {
        const p = new Piece(this, '', { params: name === '$mod' ? [['p0', 'f'], ['p1', 'f']] : [['p0', 'f']], body: [], types: () => 0 });
        if (name === '$mod') {
            // both whole and not too large, the left one not negative: a - b * floor(a / b) has no rounding in it. The rest is JavaScript's.
            p.get(0); p.f64(0); p.op(0x66);
            p.get(0); p.f64(2 ** 31); p.op(0x63, 0x71);
            p.get(0); p.get(0); p.op(0x9c, 0x61, 0x71);
            p.get(1); p.f64(0); p.op(0x64, 0x71);
            p.get(1); p.f64(2 ** 31); p.op(0x63, 0x71);
            p.get(1); p.get(1); p.op(0x9c, 0x61, 0x71);
            p.open(0x04, F64);
            p.get(0); p.get(1); p.get(0); p.get(1); p.op(0xa3, 0x9c, 0xa2, 0xa1);
            // (-0 % b is -0)
            p.get(0); p.op(0xa6);
            p.otherwise();
            p.get(0); p.get(1); p.call({ mod: true });
            p.close();
            p.op(0x0b);
            return { o: p.o, relocs: p.relocs, locals: p.locals, params: [F64, F64] };
        }
        const table = this.tables + ['$sin', '$cos', '$tan'].indexOf(name) * 361 * 8;
        const m = p.fresh(F64);
        const t = p.fresh(F64);
        // the angle within a turn
        p.get(0); p.op(0x99); p.f64(360); p.op(0x63, 0x45);
        p.open(0x04, 0x40);
        p.get(0); p.f64(360); p.call({ mod: true }); p.set(0);
        p.close();
        // a whole number of degrees from 0 on: from the table, if that has it
        p.get(0); p.f64(0); p.op(0x66);
        p.open(0x04, 0x40);
        p.get(0); p.f64(MAGIC); p.op(0xa0); p.tee(m); p.f64(MAGIC); p.op(0xa1); p.get(0); p.op(0x61);
        p.open(0x04, 0x40);
        p.get(m); p.op(0xbd, 0xa7); p.i32(511); p.op(0x71); p.i32(3); p.op(0x74); p.load(0x2b, 3, table); p.tee(t); p.get(t); p.op(0x61);
        p.open(0x04, 0x40);
        p.get(t); p.op(0x0f);
        p.close();
        p.close();
        p.close();
        p.get(0); p.f64(Math.PI); p.op(0xa2); p.f64(180); p.op(0xa3); p.call({ math: name.slice(1) });
        p.op(0x0b);
        return { o: p.o, relocs: p.relocs, locals: p.locals, params: [F64] };
    }
}

const wasmType = (t) => (t === 'b' ? I32 : F64);
/** The most memory a module may have, in pages of 64 KB: 2 GB, because addresses are kept as signed integers. */
const MOST_PAGES = 32768;
/**
 * The bytes of a module.
 * @param functions  [{ name, params, results, o (the code), relocs, locals, hints, out (whether it is exported) }]
 * @param importOf   (what a reloc names) -> { name, from, key, params, results, first: called when it is first needed }
 * @param shared     the memory is one that several threads use
 * @param constants  names of the numbers (i32) that are imported: the first globals
 * @param globals    the module's own global variables, as their bytes
 */
export function assemble({ functions, importOf, shared, constants = [], globals }) {
    const types = [];
    const typeIndex = new Map();
    const typeOf = (params, results) => {
        const key = `${params}>${results}`;
        if (!typeIndex.has(key)) { typeIndex.set(key, types.length); types.push([0x60, ...vec(params.map((x) => [x])), ...vec(results.map((x) => [x]))]); }
        return typeIndex.get(key);
    };
    const own = new Set(functions.map((f) => f.name));
    // imports, in the order they are first asked for
    const imports = new Map(); // key -> { index, from, name, type }
    const imported = (what) => {
        const m = importOf(what);
        const key = m.key ?? m.name;
        if (!imports.has(key)) { m.first?.(); imports.set(key, { index: imports.size, from: m.from ?? 'js', name: m.name, type: typeOf(m.params, m.results) }); }
        return imports.get(key).index;
    };
    for (const f of functions) for (const [, what] of f.relocs) if (!(what.fn && own.has(what.fn))) imported(what);
    const inside = new Map(functions.map((f, i) => [f.name, imports.size + i]));
    const numbers = [];
    const codes = [];
    const hinted = []; // [function, its hints]
    for (const { params, results, o, relocs, locals, hints = [] } of functions) {
        numbers.push(uleb(typeOf(params, results)));
        for (const [at, what] of relocs) {
            let n = what.fn && own.has(what.fn) ? inside.get(what.fn) : imported(what);
            for (let k = 0; k < 5; k++) { o[at + k] = (n & 127) | (k < 4 ? 128 : 0); n >>>= 7; }
        }
        const groups = [];
        for (const t of locals) { if (groups.length && groups[groups.length - 1][1] === t) groups[groups.length - 1][0]++; else groups.push([1, t]); }
        const head = vec(groups.map(([n, t]) => [...uleb(n), t]));
        if (hints.length) hinted.push([...uleb(imports.size + codes.length), ...vec(hints.map(([at, likely]) => [...uleb(head.length + at), 1, likely]))]);
        codes.push([uleb(head.length + o.length), head, o]);
    }
    const out = [0, 0x61, 0x73, 0x6d, 1, 0, 0, 0];
    const section = (id, body) => { out.push(id, ...uleb(body.length)); for (let i = 0; i < body.length; i++) out.push(body[i]); };
    section(1, vec(types));
    section(2, vec([[...str('js'), ...str('memory'), 2, ...(shared ? [3, 1, ...uleb(MOST_PAGES)] : [0, 1])], ...constants.map((name) => [...str('js'), ...str(name), 3, I32, 0]),
        ...[...imports.values()].map((m) => [...str(m.from), ...str(m.name), 0, ...uleb(m.type)])]));
    section(3, vec(numbers));
    section(6, vec(globals));
    section(7, vec(functions.filter((f) => f.out).map((f) => [...str(f.name), 0, ...uleb(inside.get(f.name))])));
    section(0, [...str('metadata.code.branch_hint'), ...vec(hinted)]);
    const count = uleb(codes.length);
    let size = count.length;
    for (const parts of codes) for (const p of parts) size += p.length;
    out.push(10, ...uleb(size), ...count);
    // the names of the functions, for the browser's profiler and error messages
    const names = vec([...inside].map(([name, i]) => [...uleb(i), ...str(name)]));
    const end = [...str('name'), 1, ...uleb(names.length), ...names];
    const tail = [0, ...uleb(end.length), ...end];
    const bytes = new Uint8Array(out.length + size - count.length + tail.length);
    bytes.set(out);
    let at = out.length;
    for (const parts of codes) for (const p of parts) { bytes.set(p, at); at += p.length; }
    bytes.set(tail, at);
    return bytes;
}

/* ------------------------------------------------------------------------- the memory --- */

/**
 * The module's memory: F (its floats) and I (its integers) see all of it. A list has a header of four integers:
 * where its items begin (in bytes), how many there are, for how many there is room. Behind the last
 * item there are zeros up to the end of the room, so JavaScript may read an item without looking at
 * the length: a wrong index gives 0 there, and undefined past the room.
 */
export class Memory {
    /** plan: where things are (heads, tables, heap); lists: the numbers of the lists that live here; tables: sin, cos, tan of whole degrees */
    constructor(plan, lists, tables) {
        this.heads = plan.heads >> 2;
        this.own = lists;
        this.top = plan.heap;
        this.free = []; // [address, bytes], in the order of their addresses
        const initial = Math.ceil(this.top / 65536) + Memory.spare;
        this.memory = new WebAssembly.Memory(plan.hooks ? { initial, maximum: MOST_PAGES, shared: true } : { initial, maximum: MOST_PAGES });
        this.moved = () => {};
        this.grown = () => {};
        this.look();
        tables.forEach((t, i) => this.F.set(t, (plan.tables >> 3) + i * 361));
        for (const l of lists) this.reserve(l, 8);
    }
    static spare = 16; // pages (of 64 KB) more than there is need for at the start
    look() {
        this.F = new Float64Array(this.memory.buffer);
        this.I = new Int32Array(this.memory.buffer);
    }
    has(l) { return this.own.has(l); }
    /** Room for `count` items, all 0; its address. */
    allocate(count) {
        const bytes = (count * 8 + 63) & ~63;
        for (let i = 0; i < this.free.length; i++) {
            const f = this.free[i];
            if (f[1] < bytes) continue;
            const at = f[0];
            if (f[1] === bytes) this.free.splice(i, 1);
            else { f[0] += bytes; f[1] -= bytes; }
            this.F.fill(0, at >> 3, (at + bytes) >> 3);
            return at;
        }
        const at = this.top;
        const have = this.memory.buffer.byteLength;
        if (at + bytes > have) {
            const need = Math.ceil((at + bytes - have) / 65536);
            const more = Math.max(need, Math.min(Math.ceil(have / 65536 / 2), 4096));
            try { this.memory.grow(more); } catch {
                try { this.memory.grow(need); } catch { throw new RangeError('리스트가 너무 커서 기억 장소가 모자랍니다'); }
            }
            this.look();
            this.grown();
        }
        this.top += bytes;
        return at;
    }
    release(at, count) {
        const bytes = (count * 8 + 63) & ~63;
        const free = this.free;
        let i = 0;
        while (i < free.length && free[i][0] < at) i++;
        free.splice(i, 0, [at, bytes]);
        if (i + 1 < free.length && at + bytes === free[i + 1][0]) { free[i][1] += free[i + 1][1]; free.splice(i + 1, 1); }
        if (i > 0 && free[i - 1][0] + free[i - 1][1] === at) { free[i - 1][1] += free[i][1]; free.splice(i, 1); }
    }
    /** Makes sure the list has room for `count` items. */
    reserve(l, count) {
        const h = this.heads + l * 4;
        const old = this.I[h];
        const n = this.I[h + 1];
        const room = this.I[h + 2];
        if (room >= count) return;
        const want = (count + 7) & ~7;
        const at = this.allocate(want);
        // (allocating may have made this.F anew)
        if (room > 0) { this.F.copyWithin(at >> 3, old >> 3, (old >> 3) + n); this.release(old, room); }
        this.I[h] = at;
        this.I[h + 2] = want;
        this.moved(l);
    }
    grow(l) {
        const room = this.I[this.heads + l * 4 + 2];
        this.reserve(l, room < 1 << 20 ? room * 2 : room + (room >> 1));
    }
    length(l) { return this.I[this.heads + l * 4 + 1]; }
    /** The whole room of a list, for the compiled JavaScript. */
    view(l) { const h = this.heads + l * 4; return new Float64Array(this.memory.buffer, this.I[h], this.I[h + 2]); }
    /** The items of a list, until something is done to the list. */
    items(l) { const h = this.heads + l * 4; return new Float64Array(this.memory.buffer, this.I[h], this.I[h + 1]); }
    resize(l, n) {
        const old = this.length(l);
        if (n > old) this.reserve(l, n);
        const at = this.I[this.heads + l * 4] >> 3;
        if (n < old) this.F.fill(0, at + n, at + old);
        this.I[this.heads + l * 4 + 1] = n;
    }
    /** The list holds these numbers from now on. */
    assign(l, values) {
        this.resize(l, values.length);
        const at = this.I[this.heads + l * 4] >> 3;
        const F = this.F;
        for (let i = 0; i < values.length; i++) F[at + i] = values[i];
    }
    push(l, v) {
        const n = this.length(l);
        if (n === this.I[this.heads + l * 4 + 2]) this.grow(l);
        this.F[(this.I[this.heads + l * 4] >> 3) + n] = v;
        this.I[this.heads + l * 4 + 1] = n + 1;
    }
    /** Puts v before the k-th item (from 1). */
    insert(l, k, v) {
        const n = this.length(l);
        this.push(l, v);
        const at = this.I[this.heads + l * 4] >> 3;
        this.F.copyWithin(at + k, at + k - 1, at + n);
        this.F[at + k - 1] = v;
    }
    remove(l, k) {
        const n = this.length(l);
        const at = this.I[this.heads + l * 4] >> 3;
        this.F.copyWithin(at + k - 1, at + k, at + n);
        this.F[at + n - 1] = 0;
        this.I[this.heads + l * 4 + 1] = n - 1;
    }
    /** The list blocks of helpers.js, for lists that are here: they take the list's number. */
    helpers(H) {
        const index = (l, i) => (typeof i === 'number' ? i : H.lidx({ length: this.length(l) }, i));
        const has = (l, k) => (k | 0) === k && k > 0 && k <= this.length(l);
        const place = (l, k) => (this.I[this.heads + l * 4] >> 3) + k - 1;
        return {
            lget: (l, i) => { const k = index(l, i); return has(l, k) ? this.F[place(l, k)] : 0; },
            lset: (l, i, v) => { const k = index(l, i); if (has(l, k)) this.F[place(l, k)] = v; },
            lins: (l, i, v) => {
                // (what Array.splice makes of the other numbers: from the end when negative, without the fraction)
                const k = index(l, i);
                const n = this.length(l);
                if (k !== k || k == 0 || k > n + 1) return;
                if (k === n + 1) { this.push(l, v); return; }
                let at = Math.trunc(k - 1);
                if (at < 0) at = Math.max(n + at, 0);
                if (at >= n) this.push(l, v); else this.insert(l, at + 1, v);
            },
            lrem: (l, i) => {
                const k = index(l, i);
                const n = this.length(l);
                if (k !== k || k > n) return;
                if (k === n) { if (n > 0) this.remove(l, n); return; }
                let at = Math.trunc(k - 1);
                if (at < 0) at = Math.max(n + at, 0);
                if (at < n) this.remove(l, at + 1);
            },
            lhas: (l, s) => {
                const items = this.items(l);
                const n = Number(s);
                if (n === n && String(n) === s) { for (let i = 0; i < items.length; i++) if (items[i] === n) return true; return false; }
                if (s === 'NaN') { for (let i = 0; i < items.length; i++) if (items[i] !== items[i]) return true; return false; }
                return H.lhas(Array.from(items), s);
            },
        };
    }
    /**
     * The list as everybody else knows it: something that is used like an array of numbers.
     * (The player's windows, other extensions and the tests read and write lists through it.)
     */
    list(l) {
        const mem = this;
        const index = (key) => { const i = typeof key === 'string' ? Number(key) : -1; return Number.isInteger(i) && i >= 0 && String(i) === key ? i : -1; };
        const quick = {
            push: (...values) => { for (const v of values) mem.push(l, Number(v)); return mem.length(l); },
            pop: () => { const n = mem.length(l); if (!n) return undefined; const v = mem.items(l)[n - 1]; mem.remove(l, n); return v; },
            slice: (...args) => Array.from(mem.items(l)).slice(...args),
            map: (...args) => Array.from(mem.items(l)).map(...args),
            join: (...args) => Array.from(mem.items(l)).join(...args),
            fill: (v, ...args) => { mem.items(l).fill(Number(v), ...args); return proxy; },
        };
        const proxy = new Proxy([], {
            get(target, key) {
                if (key === 'length') return mem.length(l);
                const i = index(key);
                if (i >= 0) return i < mem.length(l) ? mem.F[(mem.I[mem.heads + l * 4] >> 3) + i] : undefined;
                return Object.hasOwn(quick, key) ? quick[key] : target[key];
            },
            set(target, key, v) {
                if (key === 'length') { mem.resize(l, v); return true; }
                const i = index(key);
                if (i < 0) return false;
                if (i >= mem.length(l)) mem.resize(l, i + 1);
                mem.F[(mem.I[mem.heads + l * 4] >> 3) + i] = Number(v);
                return true;
            },
            has(target, key) { const i = index(key); return i >= 0 ? i < mem.length(l) : key in target; },
            deleteProperty(target, key) { const i = index(key); if (i >= 0 && i < mem.length(l)) mem.F[(mem.I[mem.heads + l * 4] >> 3) + i] = 0; return true; },
            ownKeys() { return [...Array(mem.length(l)).keys()].map(String).concat('length'); },
            getOwnPropertyDescriptor(target, key) {
                if (key === 'length') { target.length = mem.length(l); return Object.getOwnPropertyDescriptor(target, 'length'); }
                const i = index(key);
                return i >= 0 && i < mem.length(l) ? { value: mem.F[(mem.I[mem.heads + l * 4] >> 3) + i], writable: true, enumerable: true, configurable: true } : undefined;
            },
            defineProperty(target, key, d) { return this.set(target, key, d.value); },
        });
        return proxy;
    }
}
