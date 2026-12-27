/**
 * Loops for the graphics card: reads the loops of the functions a work has named for it (a name that
 * begins with $GPU) and writes each as a WebGL2 shader. gpu.js runs them.
 *
 * Only what a work names is looked at, for two reasons. A shader calculates with 32-bit numbers,
 * so its results are not those of the JavaScript to the last digit; and a round of the loop cannot
 * see what another round does. The first is the author's to accept. The second is checked here: a loop
 * is taken only if every round can be shown to stand alone, otherwise the author is told what is in the
 * way and the loop runs as it always did. (The function's blocks are never replaced: they are what
 * runs without a graphics card, in Entry itself, and while the shader is being made.)
 *
 * What a loop may look like:
 *
 *     y = 0                                    the loops around the innermost one that writes lists
 *     repeat H                                 ("levels") are run through at once, one pixel of the
 *         x = 0;  row = y * 2 / H - 1          shader for every round of the innermost; what stands
 *         repeat W                             before an inner loop is worked out by every pixel anew
 *             i += 1
 *             ... any calculation, with loops, functions, scratch lists ...
 *             put c into item i of A
 *             x += 1
 *         y += 1
 *
 * A variable that the rounds change is one of
 *   - a counter: the same amount is added in every round, so any round's value can be told at once;
 *   - its own: given a value in the round before it is read;
 *   - a sum: only added to, and read nowhere in the loop: the shader gives the summands, the page adds them;
 *   - its own, but given a value in some rounds only, and read after the loop: the shader gives that as well;
 *   - anything else depends on the round before: the loop is refused.
 * A list that the loop writes is one of
 *   - an output: the shader gives the item's value (and its number, where that cannot be told
 *     beforehand); it may read the very item it writes, not one another round writes;
 *   - appended to, the same number of items in every round;
 *   - scratch paper: a short list, written and read again within the round: an array of the shader.
 *
 * What is known before the loop begins - a variable that has just been given a certain number, an
 * argument that is one - is put in first, and what can then never run is left out (Folded).
 *
 * The code is read as wasm.js reads it: from the JavaScript the compiler has written.
 */
import { Reader, Unsupported, visit } from './wasm.js';

/** Why a loop stays where it is, for the author of the work. */
export class Refused { constructor(why) { this.message = why; } }
const refuse = (why) => { throw new Refused(why); };

/** The longest list that can be scratch paper. */
export const SCRATCH = 256;
/** Rounds one inner loop may go through before the pixel is given up. */
const PATIENCE = 2000000;
/** A loop that can be shown to end needs no look at that: when it is over after so many rounds at most, and those around it with it after so many together. */
const ENDS = 65536;
const TOGETHER = 4000000;
/** Shorter programs than this are not taken to be misread by the driver's compiler. */
export const LONG = 24000;
/**
 * Microsoft's compiler for shaders (under every browser on Windows) follows the constants a variable begins with through the loops. In a long program it
 * can get that wrong: it holds the way out of a loop, or a branch, for certain that is not (found with a ray tracer of 50,000 letters, _work/circuit: a
 * black picture, or one without its walls; by OpenGL the same program is right). The program with something added to each such constant that the
 * compiler cannot know: a uniform that is always 0. It takes a third longer to make. So it comes first only where a second program would hold up the
 * browser once more (several pictures of results: led), else when the plain one has come out wrong (gpu.js, plainOf and another). The same text when there is nothing to hide, or the program is short.
 */
export function hidden(source) {
    if (source.length < LONG) return source;
    return source.replace(/^((?:float )?[a-z]\d+ = -?\d+\.\d+(?:e-?\d+)?);$/gm, '$1 + nil;').replace('uniform float one;', 'uniform float one, nil;');
}
/**
 * A program with more than four results in a round, for Direct3D. The browser (ANGLE) has Windows' compiler make such a program twice: when it is linked, with
 * nothing but the first picture of results in it, and once more when it draws to all of them for the first time - and that holds up the whole browser. Here the
 * first picture is one of nothing, to which nobody ever draws: the first time takes no time then. (_work/circuit: 12 s + 10 s -> 1 s + 8 s.) The results lie one further on.
 */
export function led(source) {
    let n = 0;
    const moved = source.replace(/layout\(location = (\d+)\) out/g, (_, i) => { n++; return `layout(location = ${Number(i) + 1}) out`; });
    return n > 1 ? moved.replace('layout(location = 1) out', 'layout(location = 0) out vec4 none_; layout(location = 1) out').replace(/\no0 = /, '\nnone_ = vec4(0.0); o0 = ') : source;
}
const NAME = /^\s*\$GPU(?![A-Za-z0-9])/i;
/** Whether a function of this name is meant for the graphics card. */
export const isGpuName = (label) => typeof label === 'string' && NAME.test(label);

const COMPARE = { '===': '==', '==': '==', '!==': '!=', '!=': '!=', '<': '<', '>': '>', '<=': '<=', '>=': '>=' };
/** What the blocks behind the runtime's names are called, for the reasons. */
const BLOCKS = { timerValue: '초시계', mouseX: '마우스 좌표', mouseY: '마우스 좌표', isKeyPressed: '키를 눌렀는가', isClicked: '마우스를 클릭했는가', objProp: '오브젝트의 값', touching: '닿았는가',
    distanceTo: '~까지의 거리', answer: '대답', date: '날짜·시각', lhas: '리스트에 포함되어 있는가', factorial: '팩토리얼', spin: '반복', hexToRgb: '색 바꾸기' };

/* ------------------------------------------------------------------------- polynomials --- */
// What a counter holds in a certain round, as a sum of products: Map 'g3*@1' -> 2 is 2 * g3 * (the round of level 1).
// The parts are names (their value where the loop begins), @1 .. (the rounds), len:4 (a list's length)
// and {n} (something else that stays the same, see Loop.fixed).

const P = {
    num: (n) => (n === 0 ? new Map() : new Map([['', n]])),
    atom: (a) => new Map([[a, 1]]),
    add: (a, b, k = 1) => {
        if (!a || !b) return null;
        const o = new Map(a);
        for (const [m, c] of b) { const s = (o.get(m) ?? 0) + c * k; if (s === 0) o.delete(m); else o.set(m, s); }
        return o;
    },
    mul: (a, b) => {
        if (!a || !b) return null;
        const o = new Map();
        for (const [m, c] of a) for (const [n, d] of b) {
            const key = m === '' ? n : n === '' ? m : [...m.split('*'), ...n.split('*')].sort().join('*');
            const s = (o.get(key) ?? 0) + c * d;
            if (s === 0) o.delete(key); else o.set(key, s);
        }
        return o.size > 24 ? null : o;
    },
    text: (a) => (a ? [...a].map(([m, c]) => `${c}*${m}`).sort().join('+') : '?'),
    atoms: (a) => { const o = new Set(); for (const m of a.keys()) if (m) for (const x of m.split('*')) o.add(x); return o; },
    isNum: (a) => a !== null && (a.size === 0 || (a.size === 1 && a.has(''))),
    value: (a) => a.get('') ?? 0,
    subst: (a, of) => {
        if (!a) return null;
        let o = new Map();
        for (const [m, c] of a) {
            let t = P.num(c);
            if (m) for (const x of m.split('*')) t = P.mul(t, of(x));
            o = P.add(o, t);
        }
        return o;
    },
    /** For numbers: of(atom) gives what it stands for. */
    eval: (a, of) => { let s = 0; for (const [m, c] of a) { let t = c; if (m) for (const x of m.split('*')) t *= of(x); s += t; } return s; },
};
export const evalPoly = P.eval;
/** A polynomial of the rounds as base + @1 * step1 + @2 * step2 ...; null when it is of another shape. */
function linear(p, depth) {
    if (!p) return null;
    const base = new Map();
    const steps = Array.from({ length: depth }, () => new Map());
    for (const [m, c] of p) {
        const parts = m ? m.split('*') : [];
        const rounds = parts.filter((x) => x[0] === '@');
        if (rounds.length > 1) return null;
        if (!rounds.length) base.set(m, c);
        else steps[Number(rounds[0].slice(1)) - 1].set(parts.filter((x) => x[0] !== '@').join('*'), c);
    }
    return { base, steps };
}
const hasRounds = (p) => [...P.atoms(p)].some((x) => x[0] === '@');

/* ---------------------------------------------------------------- the code, simplified --- */
// Statements: { k: 'set', n, r } { k: 'write', l, i, v } { k: 'push', l, v } { k: 'if', c, a, b } { k: 'loop', count | c, pre, body }
//             { k: 'call', f, a } { k: 'break' } { k: 'continue' } { k: 'leave' }
// Values:     { k, t: 'f' | 'b' }: num, bool, var, get (an item, i counted from 1), len, bin, cmp, logic, not, neg, sel, fn, call
// A call of a function of the work stands only as a statement of its own or as all of a `set`.

/** The names a value reads and the lists, calls and so on in it. f(node). */
function each(e, f) {
    if (!e) return;
    f(e);
    switch (e.k) {
        case 'bin': case 'cmp': case 'logic': each(e.a, f); each(e.b, f); return;
        case 'not': case 'neg': each(e.a, f); return;
        case 'sel': each(e.c, f); each(e.a, f); each(e.b, f); return;
        case 'get': each(e.i, f); return;
        case 'fn': case 'call': for (const x of e.a) each(x, f); return;
        default:
    }
}
/** Every statement in a list of them, with those inside, and every value. */
function walk(list, onStmt, onValue = () => {}) {
    for (const s of list) {
        onStmt(s);
        switch (s.k) {
            case 'set': each(s.r, onValue); break;
            case 'write': each(s.i, onValue); each(s.v, onValue); break;
            case 'push': each(s.v, onValue); break;
            case 'call': for (const x of s.a) each(x, onValue); break;
            case 'if': each(s.c, onValue); walk(s.a, onStmt, onValue); walk(s.b, onStmt, onValue); break;
            case 'loop':
                walk(s.pre, onStmt, onValue);
                each(s.count ?? s.c, onValue);
                walk(s.body, onStmt, onValue);
                break;
            default:
        }
    }
}
/** Whether two pieces of the JavaScript's tree say the same. */
function same(a, b) {
    if (a === null || b === null || a === undefined || b === undefined) return a === b;
    if (Array.isArray(a)) return a.length === b.length && a.every((x, i) => same(x, b[i]));
    if (typeof a !== 'object') return a === b;
    if (a.k !== b.k) return false;
    for (const key of ['v', 'n', 'op', 'a', 'b', 'c', 'i', 'f', 'l', 'r']) if ((key in a || key in b) && !same(a[key], b[key])) return false;
    return true;
}
const num = (v) => ({ k: 'num', t: 'f', v });
const truth = (v) => ({ k: 'bool', t: 'b', v });
const isMath = (e, name) => e.k === 'call' && e.f.k === 'of' && e.f.a.k === 'id' && e.f.a.n === 'Math' && e.f.n === name;
const jumps = (s) => s.k === 'break' || s.k === 'continue' || s.k === 'leave';
/** Whether the end of a list of statements is never reached. */
function ends(list) {
    const last = list[list.length - 1];
    return last !== undefined && (jumps(last) || (last.k === 'if' && ends(last.a) && ends(last.b)));
}

/** One function of the work, simplified. */
class Simple {
    /** @param book  the Book; unit: { name, fn (the compiler's), tree } */
    constructor(book, unit) {
        this.book = book;
        this.fn = unit.fn;
        this.name = unit.name;
        this.pre = []; // statements that have to run before the one being read
        this.temps = new Map(); // t0 -> the name it goes by, as a number or as a truth value
        this.kinds = new Map(); // the function's own names -> 'f' | 'b'
        this.count = 0;
    }
    kindOf(name) {
        const known = this.kinds.get(name);
        if (known) return known;
        const kind = this.book.kindOfName(name, this.fn);
        this.kinds.set(name, kind);
        return kind;
    }
    fresh(t) { const n = `x${this.count++}`; this.kinds.set(n, t); return { k: 'var', t, n }; }
    /** Gives a name to a value on the way. */
    keep(value) { const v = this.fresh(value.t); this.pre.push({ k: 'set', n: v.n, r: value }); return v; }

    number(e) {
        const v = this.value(e);
        if (v.t === 'f') return v;
        return refuse('참·거짓을 숫자로 쓰는 계산이 있습니다');
    }
    truth(e) {
        const v = this.value(e);
        return v.t === 'b' ? v : { k: 'cmp', t: 'b', op: '!=', a: v, b: num(0) };
    }
    /** Two values, the first of which must be what it was before the second is worked out. */
    pair(f, g) {
        const a = f();
        const mark = this.pre.length;
        const b = g();
        return [this.held(a, mark), b];
    }
    held(a, mark) {
        if (this.pre.length === mark || a.k === 'num' || a.k === 'bool') return a;
        if (!this.pre.slice(mark).some((s) => { let calls = false; walk([s], (x) => { if (x.k === 'call') calls = true; }, (x) => { if (x.k === 'call') calls = true; }); return calls; })) return a;
        const v = this.fresh(a.t);
        this.pre.splice(mark, 0, { k: 'set', n: v.n, r: a });
        return v;
    }
    /** A value that is only worked out in one case: [the value, the statements it needs first]. */
    apart(f) {
        const outer = this.pre;
        this.pre = [];
        try { const v = f(); return [v, this.pre]; } finally { this.pre = outer; }
    }
    choice(c, f, g) {
        const [a, pa] = this.apart(f);
        const [b, pb] = this.apart(g);
        if (a.t !== b.t) refuse('참·거짓과 숫자가 섞인 계산이 있습니다');
        if (!pa.length && !pb.length) return { k: 'sel', t: a.t, c, a, b };
        const v = this.fresh(a.t);
        this.pre.push({ k: 'if', c, a: [...pa, { k: 'set', n: v.n, r: a }], b: [...pb, { k: 'set', n: v.n, r: b }] });
        return v;
    }
    list(e) {
        if (e.k !== 'id' || !/^L\d+$/.test(e.n)) refuse('오브젝트의 리스트를 씁니다 (“모든 오브젝트에서 사용”하는 리스트만 됩니다)');
        const l = Number(e.n.slice(1));
        this.book.checkList(l);
        return l;
    }

    value(e) {
        switch (e.k) {
            case 'num': return num(e.v);
            case 'truth': return truth(e.v);
            case 'str': return refuse('글자를 다루는 블록이 있습니다');
            case 'id': {
                const n = e.n;
                if (/^t\d+$/.test(n)) return this.temps.get(n) ?? refuse('알 수 없는 계산이 있습니다');
                if (/^(?:g\d+|p\d+|v_[\w$]*)$/.test(n)) return { k: 'var', t: this.kindOf(n), n };
                return refuse(n === 'e' || n === 'M' ? '오브젝트를 다루는 블록이 있습니다' : '알 수 없는 계산이 있습니다');
            }
            case 'bin': {
                if (COMPARE[e.op]) {
                    const [a, b] = this.pair(() => this.value(e.a), () => this.value(e.b));
                    if (a.t !== b.t) return refuse('참·거짓과 숫자를 견주는 블록이 있습니다');
                    if (a.t === 'b' && !/=/.test(e.op.slice(0, 1) + e.op.slice(1, 2)) ) refuse('참·거짓의 크기를 견주는 블록이 있습니다');
                    return { k: 'cmp', t: 'b', op: COMPARE[e.op], a, b };
                }
                if (e.op === '-') { const m = this.modulo(e, (x) => this.number(x)); if (m) return m; }
                if (e.op === '%') { const [a, b] = this.pair(() => this.number(e.a), () => this.number(e.b)); return { k: 'fn', t: 'f', n: 'rem', a: [a, b] }; }
                if (!/^[-+*/]$/.test(e.op)) return refuse('알 수 없는 계산이 있습니다');
                const [a, b] = this.pair(() => this.number(e.a), () => this.number(e.b));
                if (a.k === 'num' && b.k === 'num') { const v = e.op === '+' ? a.v + b.v : e.op === '-' ? a.v - b.v : e.op === '*' ? a.v * b.v : a.v / b.v; if (Number.isFinite(v)) return num(v); }
                return { k: 'bin', t: 'f', op: e.op, a, b };
            }
            case 'logic': {
                if (e.op === '||' && e.b.k === 'num' && e.b.v === 0) return this.number(e.a); // (x || 0): NaN does not matter here
                const a = this.truth(e.a);
                const [b, pre] = this.apart(() => this.truth(e.b));
                if (!pre.length) return { k: 'logic', t: 'b', op: e.op, a, b };
                const v = this.keep(a);
                this.pre.push({ k: 'if', c: e.op === '&&' ? v : { k: 'not', t: 'b', a: v }, a: [...pre, { k: 'set', n: v.n, r: b }], b: [] });
                return v;
            }
            case 'un': {
                if (e.op === '!') { const a = this.truth(e.a); return a.k === 'bool' ? truth(!a.v) : a.k === 'not' ? a.a : { k: 'not', t: 'b', a }; }
                const a = this.number(e.a);
                return e.op === '-' ? { k: 'neg', t: 'f', a } : a;
            }
            case 'cond': {
                const c = e.c;
                if (c.k === 'bin' && c.op === '!==' && c.a.k === 'set' && c.a.r.k === 'item') return this.item(c.a.r); // ((t0 = L5[i]) !== undefined ? t0 : 0)
                return this.choice(this.truth(c), () => this.value(e.a), () => this.value(e.b));
            }
            case 'seq': return this.sequence(e.a);
            case 'set': { this.assign(e); return this.value(e.l); }
            case 'of': {
                if (e.a.k === 'id' && e.a.n === 'Math' && typeof Math[e.n] === 'number') return num(Math[e.n]);
                if (e.n === 'length') { if (e.a.k !== 'id') refuse('글자를 다루는 블록이 있습니다'); return { k: 'len', t: 'f', l: this.list(e.a) }; }
                return refuse(e.a.k === 'id' && e.a.n === 'e' ? '오브젝트의 위치나 모양을 읽는 블록이 있습니다' : '알 수 없는 계산이 있습니다');
            }
            case 'item': return refuse('오브젝트의 변수를 씁니다 (“모든 오브젝트에서 사용”하는 변수만 됩니다)');
            case 'call': return this.calling(e);
            case 'yield': return refuse('기다리거나 프레임을 넘기는 블록이 있습니다');
            default: return refuse('글자를 다루는 블록이 있습니다');
        }
    }
    /** x - y * Math.floor(x / y): the remainder. of: what to make of x and y. */
    modulo(e, of) {
        const b = e.b;
        if (b.k !== 'bin' || b.op !== '*' || !isMath(b.b, 'floor')) return null;
        const q = b.b.a[0];
        if (q.k !== 'bin' || q.op !== '/' || !same(q.a, e.a) || !same(q.b, b.a)) return null;
        const [x, y] = this.pair(() => of(e.a), () => of(b.a));
        return { k: 'fn', t: 'f', n: 'mod', a: [x, y] };
    }
    /** (t0 = ..., t1 = ..., a value of them) */
    sequence(parts) {
        const last = parts[parts.length - 1];
        const given = new Map();
        for (const x of parts.slice(0, -1)) if (x.k === 'set' && x.op === '=' && x.l.k === 'id' && /^t\d+$/.test(x.l.n)) given.set(x.l.n, x.r); else given.set('', null);
        if (!given.has('')) {
            // the two forms the compiler makes of one operand written twice
            const of = (x) => this.number(x.k === 'id' && given.has(x.n) ? given.get(x.n) : x);
            if (last.k === 'bin' && last.op === '-') { const m = this.modulo(last, of); if (m) return m; }
            if (last.k === 'bin' && last.op === '*' && given.size === 1 && last.a.k === 'id' && same(last.a, last.b) && given.has(last.a.n)) return { k: 'fn', t: 'f', n: 'sq', a: [this.number(given.get(last.a.n))] };
        }
        for (const x of parts.slice(0, -1)) this.effect(x);
        return this.value(last);
    }
    /** L5[x - 1] */
    item(e) {
        const l = this.list(e.a);
        const i = e.i.k === 'bin' && e.i.op === '-' && e.i.b.k === 'num' && e.i.b.v === 1 ? this.number(e.i.a) : e.i.k === 'num' ? num(e.i.v + 1) : { k: 'bin', t: 'f', op: '+', a: this.number(e.i), b: num(1) };
        return { k: 'get', t: 'f', l, i };
    }
    calling(e) {
        const f = e.f;
        const fn = (n, ...args) => ({ k: 'fn', t: 'f', n, a: args });
        const all = (args) => {
            const out = [];
            for (const x of args) { const mark = this.pre.length; const v = this.value(x); for (let i = 0; i < out.length; i++) out[i] = this.held(out[i], mark); out.push(v); }
            return out;
        };
        const numbers = () => { const a = all(e.a); if (a.some((x) => x.t !== 'f')) refuse('참·거짓을 숫자로 쓰는 계산이 있습니다'); return a; };
        if (f.k === 'of') {
            if (f.a.k !== 'id' || f.a.n !== 'Math') return refuse('글자를 다루는 블록이 있습니다');
            const x = e.a[0];
            if (f.n === 'floor' && x.k === 'bin' && x.op === '/') { const [a, b] = this.pair(() => this.number(x.a), () => this.number(x.b)); return fn('quot', a, b); }
            if (['floor', 'ceil', 'round', 'abs', 'sqrt', 'log', 'asin', 'acos', 'atan'].includes(f.n)) return fn(f.n, ...numbers());
            return refuse('알 수 없는 계산이 있습니다');
        }
        if (f.k !== 'id') return refuse('알 수 없는 계산이 있습니다');
        if (/^f\d+$/.test(f.n)) {
            const callee = this.book.unit(f.n);
            const args = all(e.a.slice(1));
            args.forEach((a, i) => { if (a.t !== callee.kindOf('p' + i)) refuse(`함수 ‘${this.book.nameOf(f.n)}’에 숫자와 참·거짓을 섞어 넣습니다`); });
            const call = { k: 'call', t: callee.ret ? callee.ret.t : 'f', f: f.n, a: args };
            const v = this.fresh(call.t);
            this.pre.push({ k: 'set', n: v.n, r: call });
            return v;
        }
        const name = f.n.slice(2);
        if (f.n.startsWith('h_')) {
            switch (name) {
                case 'num': case 'cv': return this.number(e.a[0]);
                case 'bool': return this.truth(e.a[0]);
                case 'sin': case 'cos': case 'tan': return fn('d' + name, ...numbers());
                case 'fracB': return fn('frac', ...numbers());
                case 'slide': return fn('clamp', ...numbers());
                case 'randInt': this.book.random = true; return fn('randInt', ...numbers());
                case 'randB': {
                    this.book.random = true;
                    const ends = e.a.map((x) => this.textOfNumber(x));
                    return fn(ends.some((x) => x.part) ? 'rand2' : 'rand', ends[0].v, ends[1].v);
                }
                case 'lget': return refuse('항목 번호가 숫자가 아닙니다');
                default:
            }
            return refuse(BLOCKS[name] ? `‘${BLOCKS[name]}’ 블록이 있습니다` : '글자를 다루는 블록이 있습니다');
        }
        return refuse(BLOCKS[name] ? `‘${BLOCKS[name]}’ 블록이 있습니다 (반복 앞에서 변수에 담아 두세요)` : '무대를 다루거나 읽는 블록이 있습니다');
    }
    /** An end of a random number's range, which the block takes as a text: "0.0", ("" + g3). part: written with a decimal point. */
    textOfNumber(e) {
        const text = (x) => { let t; try { t = JSON.parse(this.book.textAt(x, this.name)); } catch { return refuse('무작위 수의 범위가 숫자가 아닙니다'); } return t; };
        if (e.k === 'str') { const t = text(e); if (!/^-?\d+(?:\.\d+)?$/.test(t)) refuse('무작위 수의 범위가 숫자가 아닙니다'); return { v: num(Number(t)), part: t.includes('.') }; }
        if (e.k === 'bin' && e.op === '+' && e.a.k === 'str' && text(e.a) === '') return { v: this.number(e.b), part: false };
        return { v: this.number(e), part: false };
    }

    /* ---- statements ---- */

    set(name, op, r) {
        if (/^t\d+$/.test(name)) {
            const v = this.fresh(r.t);
            this.pre.push({ k: 'set', n: v.n, r });
            this.temps.set(name, v);
            return;
        }
        const t = this.kindOf(name);
        if (t !== r.t) refuse(`변수 ‘${this.book.nameOf(name, this.fn)}’에 숫자와 참·거짓이 섞여 들어갑니다`);
        this.pre.push({ k: 'set', n: name, r: op === '=' ? r : { k: 'bin', t: 'f', op: op[0], a: { k: 'var', t: 'f', n: name }, b: r } });
    }
    assign(e) {
        if (e.l.k !== 'id') refuse('오브젝트의 변수를 씁니다 (“모든 오브젝트에서 사용”하는 변수만 됩니다)');
        const v = this.value(e.r);
        this.set(e.l.n, e.op, v);
    }
    /** An expression that stands for what it does. */
    effect(e) {
        if (e.k === 'seq') { for (const x of e.a) this.effect(x); return; }
        if (e.k === 'set') { this.assign(e); return; }
        if (e.k === 'cond' && e.a.k === 'set' && e.a.l.k === 'item' && e.b.k === 'call') { this.effect(e.b); return; } // an item written: the other branch says it in one piece
        if (e.k === 'call' && e.f.k === 'id' && e.f.n === 'h_lset') {
            const l = this.list(e.a[0]);
            const [i, v] = this.pair(() => (e.a[1].k === 'str' ? refuse('항목 번호가 숫자가 아닙니다') : this.number(e.a[1])), () => this.number(e.a[2]));
            this.pre.push({ k: 'write', l, i, v });
            return;
        }
        if (e.k === 'call' && e.f.k === 'of' && e.f.n === 'push') { const l = this.list(e.f.a); this.pre.push({ k: 'push', l, v: this.number(e.a[0]) }); return; }
        if (e.k === 'call' && e.f.k === 'id' && /^h_l(?:ins|rem)$/.test(e.f.n)) refuse('리스트에 항목을 끼워 넣거나 지웁니다');
        if (e.k === 'call' && e.f.k === 'id' && /^f\d+$/.test(e.f.n)) {
            const v = this.calling(e);
            const s = this.pre.find((x) => x.k === 'set' && x.n === v.n);
            this.pre[this.pre.indexOf(s)] = { k: 'call', f: s.r.f, a: s.r.a };
            return;
        }
        this.value(e); // (nothing comes of it but what it needs first)
    }
    /** What a piece of code gives when it is read on its own: its statements, those it needs first included. */
    gather(f) {
        const outer = this.pre;
        this.pre = [];
        try { f(); return this.pre; } finally { this.pre = outer; }
    }
    block(list) {
        const out = [];
        for (const s of list) {
            for (const x of this.gather(() => this.statement(s))) out.push(x);
            if (ends(out)) break;
        }
        return out;
    }
    inside(s) { return s === null ? [] : this.block(s.k === 'block' ? s.b : [s]); }
    statement(s) {
        const out = this.pre;
        switch (s.k) {
            case 'block': {
                const loop = this.repeat(s);
                if (loop) { out.push(loop); return; }
                for (const x of this.block(s.b)) out.push(x);
                return;
            }
            case 'let':
                for (const [n, init] of s.d) if (init && !/^t\d+$/.test(n)) this.set(n, '=', this.value(init));
                return;
            case 'expr': this.effect(s.a); return;
            case 'if': {
                let spin = false;
                const c = s.c;
                if (c.k === 'bin' && c.a.k === 'bin' && c.a.a.k === 'step' && c.a.a.a.n === 'spin') spin = true;
                if (spin) return;
                const v = this.truth(c);
                if (v.k === 'bool') { for (const x of this.inside(v.v ? s.a : s.b)) out.push(x); return; }
                out.push({ k: 'if', c: v, a: this.inside(s.a), b: this.inside(s.b) });
                return;
            }
            case 'while': {
                let c;
                const pre = this.gather(() => { c = this.truth(s.c); });
                out.push({ k: 'loop', count: null, c, pre, body: this.round(s.b), at: s });
                return;
            }
            case 'label': {
                if (s.l !== 'fn') refuse('흐름이 복잡한 반복이 있습니다');
                for (const x of this.inside(s.a)) out.push(x);
                return;
            }
            case 'break':
                if (s.l && s.l !== 'fn') refuse('흐름이 복잡한 반복이 있습니다');
                out.push({ k: s.l ? 'leave' : 'break' });
                return;
            case 'continue': out.push({ k: 'continue' }); return;
            case 'return': return;
            default: refuse('작품을 멈추는 블록이 있습니다');
        }
    }
    round(body) {
        const list = this.inside(body);
        while (list.length && list[list.length - 1].k === 'continue') list.pop();
        return list;
    }
    /** { let n1 = Math.floor(count); if (n1 < 0) throw ...; for (; n1 > 0; n1--) ... } */
    repeat(s) {
        const first = s.b[0];
        const last = s.b[s.b.length - 1];
        if (first?.k !== 'let' || last?.k !== 'for' || !/^n\d+$/.test(first.d[0][0])) return null;
        if (s.b.length > (s.b[1].k === 'if' ? 3 : 2)) return refuse('흐름이 복잡한 반복이 있습니다');
        if (last.u?.k !== 'step') return refuse('반복 횟수가 도는 동안 바뀝니다');
        const count = this.number(first.d[0][1].a[0]);
        return { k: 'loop', count, c: null, pre: [], body: this.round(last.b), at: s };
    }
}

/* --------------------------------------------------------------- everything about the work --- */

/** The functions a loop may call, as far as they are read, and what is known of them. */
class Book {
    /** compiler: after its last pass; texts: f12 -> its JavaScript, before global variables were taken into locals */
    constructor(compiler, texts, scripts) {
        this.c = compiler;
        this.scripts = scripts;
        this.outsides = new Map();
        this.m = compiler.model;
        this.texts = texts;
        this.units = new Map();
        this.random = false;
        this.reading = new Set();
    }
    textAt(node, name) { return this.texts.get(name).slice(node.s, node.e); }
    /** The function f12, simplified: { name, kindOf, params, body, ret, retPre }. */
    unit(name) {
        const known = this.units.get(name);
        if (known) return known;
        const fn = this.c.fns[Number(name.slice(1))];
        if (this.reading.has(name)) refuse(`함수 ‘${this.nameOf(name)}’이(가) 자기를 다시 부릅니다`);
        if (this.c.fy.get(fn.id)) refuse(`함수 ‘${this.nameOf(name)}’이(가) 기다리거나 프레임을 넘깁니다 (반복 끝에 “계속 반복”이 있는지 보세요)`);
        this.reading.add(name);
        const tree = this.tree(name);
        const s = new Simple(this, { name, fn, tree });
        s.ret = null;
        s.retPre = [];
        const list = tree.body.b.slice();
        const last = list[list.length - 1];
        // what the function gives back is known before its body is read by those that call it: its kind at least
        if (last?.k === 'return' && last.a) list.pop();
        s.body = s.block(list);
        if (last?.k === 'return' && last.a) s.retPre = s.gather(() => { s.ret = s.value(last.a); });
        s.params = tree.params.slice(1);
        for (const p of s.params) s.kindOf(p);
        this.reading.delete(name);
        this.units.set(name, s);
        return s;
    }
    tree(name) { if (!this.texts.has(name)) this.texts.set(name, `function ${name}(e) { fn: { } }`); try { return new Reader(this.texts.get(name)).fn(); } catch (err) { if (err instanceof Unsupported) refuse('알 수 없는 계산이 있습니다'); throw err; } }
    kindOfType(t, what) {
        if (t === 1 || t === 2 || t === 3) return 'f';
        if (t === 8) return 'b';
        return refuse((t & 4) || t === 0 || t === undefined ? `${what}에 글자가 들어갈 수 있습니다` : `${what}에 숫자가 아닌 값이 들어갈 수 있습니다`);
    }
    kindOfName(name, fn) {
        const { c } = this;
        const what = () => `변수 ‘${this.nameOf(name, fn)}’`;
        if (name[0] === 'g') {
            const v = this.m.globals[Number(name.slice(1))];
            if (v.isRealTime) refuse(`${what()}이(가) 실시간 변수입니다`);
            return this.kindOfType(c.vt.get(v.id), what());
        }
        if (name[0] === 'p') return this.kindOfType(c.pt.get(fn.id)[Number(name.slice(1))], what());
        const l = fn.locals.find((x) => 'v_' + c.identOf(x.id) === name);
        return this.kindOfType(l && c.vt.get(fn.id + ':' + l.id), what());
    }
    checkList(l) {
        const v = this.m.lists[l];
        if (v.isRealTime) refuse(`리스트 ‘${v.name}’이(가) 실시간 리스트입니다`);
        if (this.kindOfType(this.c.vt.get(v.id) || 1, `리스트 ‘${v.name}’`) !== 'f') refuse(`리스트 ‘${v.name}’에 참·거짓이 들어갈 수 있습니다`);
    }
    /** What the author calls it. */
    nameOf(name, fn = null) {
        if (name[0] === 'g') return this.m.globals[Number(name.slice(1))].name;
        if (name[0] === 'f') return this.labelOf(this.c.fns[parseInt(name.slice(1), 10)]);
        if (name[0] === 'p') return `${this.labelOf(fn)}의 ${Number(name.slice(1)) + 1}번째 값`;
        const raw = this.m.functions[fn.index]?.localVariables ?? [];
        return raw.find((x) => 'v_' + this.c.identOf(x.id) === name)?.name ?? name;
    }
    labelOf(fn) {
        const words = [];
        for (let node = fn.define?.params?.[0]; node && typeof node === 'object'; node = node.params?.[1]) if (node.type === 'function_field_label') words.push(String(node.params[0] ?? '').trim());
        return words.filter(Boolean).join(' ') || '함수';
    }

    /* ---- what a function does to what is not its own ---- */

    /**
     * { defs: globals it may change, must: those it changes in any case, needs: those (and items L5#3 of
     * lists) it reads before it has changed them itself, reads, writes, grows: lists, any: lists read or written at a
     * place that is no constant }
     */
    summary(name) {
        this.summaries ??= new Map();
        const known = this.summaries.get(name);
        if (known) return known;
        const s = this.unit(name);
        const out = { ...this.touched([...s.body, ...s.retPre], [s.ret]), needs: new Set() };
        const leaves = [];
        const outer = (n) => n[0] === 'g' || n[0] === 'L';
        const f = new Flow(this, (n) => { if (outer(n)) out.needs.add(n); }, leaves);
        let d = f.list(s.body, new Set());
        d = meet([d, ...leaves]);
        d = f.list(s.retPre, d ?? new Set());
        if (s.ret) f.value(s.ret, d ?? new Set());
        out.must = new Set([...(d ?? [])].filter(outer));
        out.defs = new Set([...out.defs].filter(outer));
        this.summaries.set(name, out);
        return out;
    }
    /** Whether anybody may look at a variable after a loop has run, before it is given another value. (In doubt: yes.) */
    readAfter(n, unit, loop) {
        let read = false;
        const leaves = [];
        const flow = new Flow(this, (x) => { if (x === n) read = true; }, leaves, { loop, name: n });
        const end = flow.list(unit.retPre, meet([flow.list(unit.body, new Set()), ...leaves]) ?? new Set()) ?? new Set();
        if (unit.ret) flow.value(unit.ret, end);
        if (read || n[0] !== 'g') return read;
        // (given another value by the function itself, before it is done)
        if (end.has(n)) return false;
        if (this.m.globals[Number(n.slice(1))].visible) return true;
        const word = new RegExp(`\\b${n}\\b`);
        if (this.scripts.some((text) => word.test(text))) return true;
        const outside = this.outside(unit.name);
        for (const [f, text] of this.texts) {
            if (!outside.has(f) || !word.test(text)) continue;
            let s;
            try { s = this.summary(f); } catch (err) { if (err instanceof Refused) return true; throw err; }
            if (s.needs.has(n) || s.called.has(unit.name)) return true;
        }
        return false;
    }
    /** The functions that may run without this one having called them. (One that only runs inside it was looked at where it is called.) */
    outside(name) {
        const known = this.outsides.get(name);
        if (known) return known;
        const out = new Set();
        const look = (text) => { for (const [f] of text.matchAll(/\bf\d+\b/g)) if (f !== name && !out.has(f)) { out.add(f); look(this.texts.get(f) ?? ''); } };
        this.scripts.forEach(look);
        this.outsides.set(name, out);
        return out;
    }
    /** What some statements (and values) may read and write, what they call included. */
    touched(list, values = []) {
        const out = { defs: new Set(), reads: new Set(), writes: new Set(), grows: new Set(), any: new Set(), fixed: new Map(), lens: new Set(), called: new Set(), names: new Set() };
        const place = (l, i) => { if (i.k !== 'num' || !Number.isInteger(i.v) || i.v < 1 || i.v > SCRATCH) out.any.add(l); else { if (!out.fixed.has(l)) out.fixed.set(l, new Set()); out.fixed.get(l).add(i.v); } };
        const call = (f) => {
            out.called.add(f);
            const s = this.summary(f);
            for (const key of ['defs', 'reads', 'writes', 'grows', 'any', 'lens', 'called']) for (const x of s[key]) out[key].add(x);
            for (const x of s.names) if (x[0] === 'g') out.names.add(x);
            for (const [l, places] of s.fixed) { if (!out.fixed.has(l)) out.fixed.set(l, new Set()); for (const x of places) out.fixed.get(l).add(x); }
        };
        const onValue = (e) => {
            if (e.k === 'get') { out.reads.add(e.l); place(e.l, e.i); } else if (e.k === 'len') out.lens.add(e.l); else if (e.k === 'call') call(e.f); else if (e.k === 'var') out.names.add(e.n);
        };
        walk(list, (s) => {
            if (s.k === 'set') { out.defs.add(s.n); out.names.add(s.n); } else if (s.k === 'write') { out.writes.add(s.l); place(s.l, s.i); } else if (s.k === 'push') out.grows.add(s.l); else if (s.k === 'call') call(s.f);
        }, onValue);
        for (const v of values) each(v, onValue);
        return out;
    }
}

/** What is certain on every way that leads here (null: no way does). */
function meet(states) {
    const live = states.filter((x) => x !== null);
    if (!live.length) return null;
    const [first, ...rest] = live;
    return rest.length ? new Set([...first].filter((x) => rest.every((s) => s.has(x)))) : first;
}
/** Goes through statements in the order they run and says which names are read before they are certain to have been given a value. */
class Flow {
    /** without: { loop, name }: the loop is stepped over, after which nothing is certain about the name */
    constructor(book, need, leaves = [], without = null) { this.book = book; this.need = need; this.leaves = leaves; this.loops = []; this.without = without; }
    unsure(d) { const o = new Set(d); o.delete(this.without.name); return o; }
    value(e, d) {
        each(e, (x) => {
            if (x.k === 'var' && !d.has(x.n)) this.need(x.n);
            else if (x.k === 'get') { if (x.i.k === 'num') { if (!d.has(`L${x.l}#${x.i.v}`)) this.need(`L${x.l}#${x.i.v}`); } else this.need(`L${x.l}#?`); }
        });
        if (e.k === 'call') return this.call(e.f, d);
        return d;
    }
    call(f, d) {
        const s = this.book.summary(f);
        for (const n of s.needs) if (!d.has(n)) this.need(n);
        return new Set([...d, ...s.must]);
    }
    list(list, d) {
        for (const s of list) {
            if (d === null) return null;
            d = this.statement(s, d);
        }
        return d;
    }
    statement(s, d) {
        switch (s.k) {
            case 'set': d = new Set(this.value(s.r, d)); d.add(s.n); return d;
            case 'write': this.value(s.i, d); this.value(s.v, d); if (s.i.k === 'num') { d = new Set(d); d.add(`L${s.l}#${s.i.v}`); } return d;
            case 'push': this.value(s.v, d); return d;
            case 'call': for (const x of s.a) this.value(x, d); return this.call(s.f, d);
            case 'if': this.value(s.c, d); return meet([this.list(s.a, d), this.list(s.b, d)]);
            case 'loop': {
                if (this.without !== null) {
                    if (s === this.without.loop) return this.unsure(d);
                    let around = false;
                    walk([s], (x) => { if (x === this.without.loop) around = true; });
                    if (around) d = this.unsure(d);
                }
                const out = [];
                this.loops.push(out);
                if (s.count) this.value(s.count, d);
                const d1 = this.list(s.pre, d);
                if (s.c) this.value(s.c, d1);
                const end = this.list(s.body, d1);
                this.loops.pop();
                // at least one round, when the number of rounds says so
                if (s.count?.k === 'num' && s.count.v >= 1) return meet([end, ...out]);
                return meet([d1, end, ...out]);
            }
            case 'break': case 'continue': this.loops[this.loops.length - 1]?.push(d); return null;
            case 'leave': this.leaves.push(d); return null;
            default: return d;
        }
    }
}

/* ------------------------------------------------------- how long a value is wanted --- */

/**
 * Finds out of a function's own variables, for every statement, which of them are read later on before they are given
 * another value. Every statement gets: before, after (those wanted there), exits (those wanted where a break or
 * continue in it leads to), gives (those it sets), dead (nobody wants what it does). All of them are sets, as the bits of a BigInt.
 * (The compiler of the driver takes many times as long for a variable that seems to be wanted everywhere: Writer.begin.)
 */
class Lives {
    constructor() { this.bits = new Map(); }
    bit(n) { let b = this.bits.get(n); if (b === undefined) this.bits.set(n, (b = 1n << BigInt(this.bits.size))); return b; }
    /** The variables a value reads. */
    of(e) { let m = 0n; each(e, (x) => { if (x.k === 'var' && x.n[0] !== 'g') m |= this.bit(x.n); }); return m; }
    /** What a statement itself reads (not what those inside it do). */
    reads(s) {
        const v = [s.r, s.i, s.v, s.count, s.k === 'loop' ? null : s.c, ...(s.k === 'call' ? s.a : [])];
        return v.reduce((m, e) => (e ? m | this.of(e) : m), 0n);
    }
    list(list, after, to) {
        for (let i = list.length - 1; i >= 0; i--) after = this.statement(list[i], after, to);
        return after;
    }
    /** to: what is wanted where a break, a continue, a way out of the function leads to, and for what it gives back */
    statement(s, after, to) {
        if (s.by !== this) { s.by = this; s.reads = this.reads(s); }
        s.after = after;
        s.exits = 0n;
        s.gives = 0n;
        s.dead = false;
        const inside = (list) => { for (const x of list) { s.exits |= x.exits; s.gives |= x.gives; } };
        switch (s.k) {
            case 'set': {
                s.gives = s.n[0] === 'g' ? 0n : this.bit(s.n);
                let does = s.r.k === 'call' || s.n[0] === 'g';
                if (!does && !(after & s.gives)) each(s.r, (x) => { if (x.k === 'fn' && /^rand/.test(x.n)) does = true; });
                s.dead = !does && !(after & s.gives);
                s.before = s.dead ? after : (after & ~s.gives) | s.reads;
                break;
            }
            case 'write': case 'push': case 'call': s.before = after | s.reads; break;
            case 'if': {
                const a = this.list(s.a, after, to);
                const b = this.list(s.b, after, to);
                inside(s.a);
                inside(s.b);
                s.dead = s.a.every((x) => x.dead) && s.b.every((x) => x.dead);
                s.before = s.dead ? after : a | b | s.reads;
                break;
            }
            case 'loop': {
                // (one list for all of a round: what is worked out for the condition is there for the body too)
                s.round ??= s.c ? [...s.pre, { k: 'test', c: s.c }, ...s.body] : [...s.pre, ...s.body];
                let head = s.c ? 0n : after;
                for (;;) {
                    const h = this.list(s.round, head, { break: after, continue: head, leave: to.leave });
                    if ((h | head) === head) break;
                    head |= h;
                }
                for (const x of s.round) s.gives |= x.gives;
                s.before = head | s.reads;
                break;
            }
            case 'test': s.exits = to.break; s.before = after | to.break | s.reads; break;
            case 'break': case 'continue': s.exits = s.before = to[s.k]; break;
            case 'leave': case 'return': s.before = to[s.k]; break;
            default: s.before = after;
        }
        return s.before;
    }
}

/* -------------------------------------------------------- what is known beforehand --- */

/** So many versions of one function may be made to order. */
const VERSIONS = 6;
class Again { constructor(name) { this.name = name; } }
const isConst = (e) => e !== null && e !== undefined && (e.k === 'num' || e.k === 'bool');
const sameConst = (a, b) => isConst(a) && isConst(b) && a.k === b.k && Object.is(a.v, b.v);

/**
 * What the code before a loop leaves in the variables, as far as it is the same number every time:
 * name -> its num or bool. (null: the loop is not in this list.)
 */
function knownAt(book, list, target, env = new Map()) {
    const forget = (names) => { for (const n of names) env.delete(n); };
    for (const s of list) {
        if (s === target) return env;
        let inside = false;
        if (s.k === 'if' || s.k === 'loop') walk([s], (x) => { if (x === target) inside = true; });
        const { defs } = book.touched([s]);
        if (inside) {
            if (s.k === 'if') return knownAt(book, s.a, target, new Map(env)) ?? knownAt(book, s.b, target, new Map(env));
            forget(defs);
            return knownAt(book, s.body, target, env);
        }
        forget(defs);
        if (s.k === 'set' && isConst(s.r)) env.set(s.n, s.r);
    }
    return null;
}

/**
 * Whether a loop is certain to end, whatever else there is in its condition: a part of it is `x < 700`, x begins with a number that is known, and every round
 * adds a whole number to it (or `x > 0`, and takes one away). -> { n: rounds at most, c: the condition, with that number marked (Writer.e) }, or null.
 * x is one of the function's own variables: nobody else can write to it.
 */
function endsAfter(c, round, start) {
    if (!c) return null;
    const by = (s) => { // what a statement adds to x
        const { r } = s;
        if (r.k !== 'bin' || (r.op !== '+' && r.op !== '-')) return null;
        const mine = (e) => e.k === 'var' && e.n === s.n;
        if (mine(r.a) && r.b.k === 'num') return r.op === '+' ? r.b.v : -r.b.v;
        return r.op === '+' && mine(r.b) && r.a.k === 'num' ? r.a.v : null;
    };
    const test = (e) => {
        const [x, end, op] = e.a.k === 'var' && e.b.k === 'num' ? [e.a.n, e.b.v, e.op] : e.b.k === 'var' && e.a.k === 'num' ? [e.b.n, e.a.v, { '<': '>', '>': '<', '<=': '>=', '>=': '<=' }[e.op]] : [];
        const up = op === '<' || op === '<=';
        if (!x || x[0] === 'g' || (!up && op !== '>' && op !== '>=')) return null;
        const from = start.get(x);
        if (from?.k !== 'num' || Math.abs(from.v) > 1e6 || Math.abs(end) > 1e6) return null;
        // every value it is given takes it nearer to the end, and one of them comes in every round: before anything can begin the next one
        let good = true;
        walk(round, (s) => { if (s.k === 'set' && s.n === x) { const d = by(s); if (d === null || !Number.isInteger(d) || (up ? d < 1 : d > -1)) good = false; } });
        if (!good) return null;
        for (const s of round) {
            if (s.k === 'set' && s.n === x) { const n = Math.ceil(Math.abs(end - from.v) / Math.abs(by(s))) + 1; return n <= ENDS ? n : null; }
            if (skips([s])) return null;
        }
        return null;
    };
    const part = (e) => {
        if (e.k === 'logic' && e.op === '&&') {
            const a = part(e.a);
            if (a) return { n: a.n, c: { ...e, a: a.c } };
            const b = part(e.b);
            return b && { n: b.n, c: { ...e, b: b.c } };
        }
        const n = e.k === 'cmp' ? test(e) : null;
        const veil = (x) => (x.k === 'num' ? { ...x, veiled: true } : x);
        return n && { n, c: { ...e, a: veil(e.a), b: veil(e.b) } };
    };
    return part(c);
}
/** Whether something in these statements can begin the next round of the loop they stand in. */
const skips = (list) => list.some((s) => s.k === 'continue' || (s.k === 'if' && (skips(s.a) || skips(s.b))));

/**
 * The work as one loop sees it: what is known beforehand is put in, and what can then never run is
 * left out. A global variable that holds a certain number when the loop begins, and that nothing in the
 * loop changes, is that number (so a work can shut off a part of a function that only the processor
 * is to do); and a function that is called with certain numbers is made to order for them. The shader
 * gets shorter by it, and what is left out cannot stand in the loop's way.
 *
 * That a variable stays as it was is taken for granted at first. If what is left of the loop does
 * change it, everything is begun anew without it: so in the end it is true, round after round.
 */
class Folded extends Book {
    constructor(book, unit, loop) {
        super(book.c, book.texts, book.scripts);
        this.base = book;
        this.root = unit;
        const env = knownAt(book, unit.body, loop) ?? new Map();
        const known = new Map([...env].filter(([n]) => n[0] === 'g'));
        const own = new Map([...env].filter(([n]) => n[0] !== 'g'));
        for (;;) {
            this.known = known;
            this.units = new Map();
            this.versions = new Map(); // f12 -> [{ name, f, consts }]
            this.orders = new Map(); // f12_1 -> the same
            this.summaries = undefined;
            try {
                [this.loop] = this.fold([loop], new Map(own));
                // (every function the loop needs, those the functions need included)
                for (let n = -1; n !== this.units.size;) { n = this.units.size; for (const name of [...this.orders.keys()]) this.unit(name); }
                break;
            } catch (err) {
                if (!(err instanceof Again)) throw err;
                known.delete(err.name);
            }
        }
    }
    /** The version of a function for these arguments: { f, a (those that are left) }. */
    order(f, args) {
        const all = this.versions.get(f) ?? this.versions.set(f, []).get(f);
        const version = (consts) => all.find((v) => v.consts.every((c, i) => (c ? sameConst(c, consts[i]) : consts[i] === null)));
        let consts = args.map((a) => (isConst(a) ? a : null));
        let v = version(consts);
        if (!v) {
            // (too many of them already: the one for any arguments)
            if (all.length >= VERSIONS) { consts = consts.map(() => null); v = version(consts); }
            if (!v) { v = { name: `${f}_${all.length}`, f, consts }; all.push(v); this.orders.set(v.name, v); }
        }
        return { f: v.name, a: args.filter((_, i) => v.consts[i] === null) };
    }
    unit(name) {
        const order = this.orders.get(name);
        if (!order) return this.base.unit(name);
        const known = this.units.get(name);
        if (known) return known;
        const u = this.base.unit(order.f);
        const env = new Map();
        u.params.forEach((p, i) => { if (order.consts[i]) env.set(p, order.consts[i]); });
        const out = { name, fn: u.fn, kinds: u.kinds, kindOf: (n) => u.kindOf(n), params: u.params.filter((p) => !env.has(p)), body: null, ret: null, retPre: [] };
        const params = new Map(env);
        let leaves = false;
        walk(u.body, (s) => { if (s.k === 'leave') leaves = true; });
        out.body = this.fold(u.body, env);
        const last = leaves || ends(out.body) ? params : env;
        out.retPre = this.fold(u.retPre, last);
        out.ret = u.ret ? this.simple(u.ret, last) : null;
        this.units.set(name, out);
        return out;
    }
    simple(e, env) {
        const go = (x) => this.simple(x, env);
        switch (e.k) {
            case 'var': return (e.n[0] === 'g' ? this.known.get(e.n) : env.get(e.n)) ?? e;
            case 'neg': { const a = go(e.a); return a.k === 'num' ? num(-a.v) : { ...e, a }; }
            case 'not': { const a = go(e.a); return a.k === 'bool' ? truth(!a.v) : a.k === 'not' ? a.a : { ...e, a }; }
            case 'bin': {
                const a = go(e.a);
                const b = go(e.b);
                if (a.k === 'num' && b.k === 'num') { const v = e.op === '+' ? a.v + b.v : e.op === '-' ? a.v - b.v : e.op === '*' ? a.v * b.v : a.v / b.v; if (Number.isFinite(v)) return num(v); }
                if (b.k === 'num' && ((b.v === 1 && (e.op === '*' || e.op === '/')) || (b.v === 0 && (e.op === '+' || e.op === '-')))) return a;
                if (a.k === 'num' && ((a.v === 1 && e.op === '*') || (a.v === 0 && e.op === '+'))) return b;
                return { ...e, a, b };
            }
            case 'cmp': {
                const a = go(e.a);
                const b = go(e.b);
                if (isConst(a) && isConst(b)) return truth({ '<': a.v < b.v, '>': a.v > b.v, '<=': a.v <= b.v, '>=': a.v >= b.v, '==': a.v === b.v, '!=': a.v !== b.v }[e.op]);
                return { ...e, a, b };
            }
            case 'logic': {
                const a = go(e.a);
                const b = go(e.b);
                const and = e.op === '&&';
                if (a.k === 'bool') return a.v === and ? b : a;
                if (b.k === 'bool') return b.v === and ? a : b; // (the values here do nothing but give a value)
                return { ...e, a, b };
            }
            case 'sel': { const c = go(e.c); return c.k === 'bool' ? go(c.v ? e.a : e.b) : { ...e, c, a: go(e.a), b: go(e.b) }; }
            case 'get': return { ...e, i: go(e.i) };
            case 'fn': {
                const a = e.a.map(go);
                if (NUMBERS[e.n] && a.every((x) => x.k === 'num')) { const v = NUMBERS[e.n](...a.map((x) => x.v)); if (Number.isFinite(v)) return num(v); }
                return { ...e, a };
            }
            case 'call': return { ...e, ...this.order(e.f, e.a.map(go)) };
            default: return { ...e };
        }
    }
    /** The statements with what is known put in. env (the function's own names) is what is known behind them afterwards. */
    fold(list, env) {
        const out = [];
        const give = (n, r) => {
            if (n[0] === 'g') { if (this.known.has(n) && !sameConst(this.known.get(n), r)) throw new Again(n); } else if (isConst(r)) env.set(n, r); else env.delete(n);
        };
        for (const s of list) {
            switch (s.k) {
                case 'set': { const r = this.simple(s.r, env); give(s.n, r); out.push({ k: 'set', n: s.n, r }); break; }
                case 'write': out.push({ ...s, i: this.simple(s.i, env), v: this.simple(s.v, env) }); break;
                case 'push': out.push({ ...s, v: this.simple(s.v, env) }); break;
                case 'call': out.push({ ...s, ...this.order(s.f, s.a.map((a) => this.simple(a, env))) }); break;
                case 'if': {
                    const c = this.simple(s.c, env);
                    if (c.k === 'bool') { out.push(...this.fold(c.v ? s.a : s.b, env)); break; }
                    const ea = new Map(env);
                    const eb = new Map(env);
                    const a = this.fold(s.a, ea);
                    const b = this.fold(s.b, eb);
                    const ways = [...(ends(a) ? [] : [ea]), ...(ends(b) ? [] : [eb])];
                    env.clear();
                    if (ways.length) for (const [n, v] of ways[0]) if (ways.every((w) => sameConst(w.get(n), v))) env.set(n, v);
                    if (a.length || b.length) out.push({ k: 'if', c, a, b });
                    break;
                }
                case 'loop': {
                    const count = s.count ? this.simple(s.count, env) : null;
                    const start = new Map(env);
                    walk([...s.pre, ...s.body], (x) => { if (x.k === 'set') env.delete(x.n); });
                    const inside = new Map(env);
                    const pre = this.fold(s.pre, inside);
                    const c = s.c ? this.simple(s.c, inside) : null;
                    const after = new Map(inside);
                    if (c?.k === 'bool' && !c.v) { out.push(...pre); env.clear(); for (const [n, v] of after) env.set(n, v); break; }
                    if (count?.k === 'num' && count.v < 1) break;
                    const body = this.fold(s.body, inside);
                    const most = count === null ? endsAfter(c, [...pre, ...body], start) : null;
                    out.push({ k: 'loop', count, c: most ? most.c : c, most: most?.n, pre, body, at: s.at });
                    break;
                }
                default: out.push({ ...s });
            }
            if (ends(out)) break;
        }
        return out;
    }
}

/* ----------------------------------------------------------------------- one loop --- */

const AT = (l) => '@' + (l + 1);

/** A loop, with the loops inside it that are run through together with it. */
export class Loop {
    /**
     * @param folded  the work as the loop sees it (Folded)
     * @param depth   how many loops, one in the other, are taken together
     * @param origin  the loop's statement in the function it stands in
     */
    constructor(folded, depth, origin) {
        const { loop, root: unit } = folded;
        const book = folded;
        this.book = book;
        this.unit = unit;
        this.origin = origin;
        this.fixed = []; // what else stays the same while the loop runs: { e, env }
        this.fixedKeys = new Map();
        this.notes = []; // what could not be shown, and is found out by comparing
        book.random = false;
        for (const f of book.touched([loop]).called) if (this.usesRandom(book.unit(f))) book.random = true;
        this.random = book.random || this.usesRandom({ body: [loop], retPre: [], ret: null });
        this.levels = [];
        for (let node = loop; ; ) {
            const level = { node, pre: node.body, post: [] };
            this.levels.push(level);
            if (this.levels.length === depth) break;
            const next = Loop.inner(book, node);
            const k = node.body.indexOf(next);
            level.pre = node.body.slice(0, k);
            level.post = node.body.slice(k + 1);
            node = next;
        }
        this.leaf = this.levels[depth - 1].node.body;
        this.all = book.touched([loop]);
        for (const l of this.all.grows) if (this.all.lens.has(l)) refuse(`리스트 ‘${this.listName(l)}’의 항목 수를 늘리면서 읽습니다`);
        this.variables();
        this.lists();
        this.outputs();
    }
    listName(l) { return this.book.m.lists[l].name; }
    nameOf(n) { return this.book.nameOf(n, this.unit.fn); }
    usesRandom(unit) { let found = false; const f = (e) => { if (e.k === 'fn' && /^rand/.test(e.n)) found = true; }; walk([...unit.body, ...unit.retPre], () => {}, f); each(unit.ret, f); return found; }
    /** Whether the compiler takes it for a variable that only holds whole numbers. */
    isWhole(n) {
        const { c, m } = this.book;
        const { fn } = this.unit;
        if (n[0] === 'g') return c.vt.get(m.globals[Number(n.slice(1))].id) === 1;
        const l = fn.locals.find((x) => 'v_' + c.identOf(x.id) === n);
        return l !== undefined && c.vt.get(fn.id + ':' + l.id) === 1;
    }
    /** The one loop right inside another that does all the writing, or null. */
    static inner(book, node) {
        const wrote = (s) => { const t = book.touched([s]); return t.writes.size + t.grows.size > 0; };
        const writing = node.body.filter(wrote);
        return writing.length === 1 && writing[0].k === 'loop' ? writing[0] : null;
    }
    static depths(book, node) { let n = 1; for (let x = node; (x = Loop.inner(book, x)); ) n++; return n; }

    /* ---- what the variables hold ---- */

    /** The value as a polynomial, as far as it is one. env: name -> polynomial (null: unknown; not there: what it held at first). */
    poly(e, env) {
        switch (e.k) {
            case 'num': return P.num(e.v);
            case 'var': return e.t !== 'f' ? null : env.has(e.n) ? env.get(e.n) : P.atom(e.n);
            case 'neg': return P.mul(this.poly(e.a, env), P.num(-1));
            case 'bin': {
                const a = this.poly(e.a, env);
                const b = this.poly(e.b, env);
                if (e.op === '+') return P.add(a, b);
                if (e.op === '-') return P.add(a, b, -1);
                if (e.op === '*') return P.mul(a, b);
                if (b && P.isNum(b) && Number.isInteger(Math.log2(Math.abs(P.value(b))))) return P.mul(a, P.num(1 / P.value(b)));
                return this.still(e, env);
            }
            case 'len': return this.all.grows.has(e.l) ? null : P.atom('len:' + e.l);
            default: return e.t === 'f' ? this.still(e, env) : null;
        }
    }
    /** Something that is no polynomial but the same in every round: it gets a name. */
    still(e, env) {
        let ok = true;
        const used = new Map();
        each(e, (x) => {
            if (x.k === 'call' || (x.k === 'fn' && /^rand/.test(x.n)) || (x.k === 'get' && (this.all.writes.has(x.l) || this.all.grows.has(x.l))) || (x.k === 'len' && this.all.grows.has(x.l))) ok = false;
            else if (x.k === 'var') { const p = env.has(x.n) ? env.get(x.n) : P.atom(x.n); if (!p || hasRounds(p)) ok = false; else used.set(x.n, p); }
        });
        if (!ok) return null;
        return this.fix({ e, env: used });
    }
    /** The name of something that stays the same: { e, env } or { ceil, by, env }. */
    fix(f) {
        const key = JSON.stringify(f.e ?? f.by) + [...f.env].map(([n, p]) => `${n}=${P.text(p)}`).join();
        if (!this.fixedKeys.has(key)) { this.fixedKeys.set(key, `{${this.fixed.length}}`); this.fixed.push(f); }
        return P.atom(this.fixedKeys.get(key));
    }
    /** A polynomial seen from further out: env says what its names hold there. */
    seen(p, env) {
        return P.subst(p, (x) => {
            if (x[0] === '@' || x.startsWith('len:')) return P.atom(x);
            if (x[0] !== '{') return env.has(x) ? env.get(x) : P.atom(x);
            const f = this.fixed[Number(x.slice(1, -1))];
            const inside = new Map();
            for (const [n, q] of f.env) { const r = this.seen(q, env); if (!r || hasRounds(r)) return null; inside.set(n, r); }
            return this.fix(f.ceil ? { ceil: inside.get(''), by: f.by, env: inside } : { e: f.e, env: inside });
        });
    }
    /** Runs statements with polynomials. at(s, p): told of every item written, with the place as a polynomial. Gives the env, or null where nothing goes on. */
    follow(list, env, at = null, loose = false) {
        const seen = (e) => { if (at) each(e, (x) => { if (x.k === 'get') at(x, this.poly(x.i, env), loose); }); };
        const forget = (names) => { for (const n of names) env.set(n, null); };
        const calls = (e) => { if (e.k === 'call') forget(this.book.summary(e.f).defs); };
        for (const s of list) {
            switch (s.k) {
                case 'set': { seen(s.r); const p = s.r.k === 'call' ? null : this.poly(s.r, env); calls(s.r); env.set(s.n, p); break; }
                case 'write': seen(s.i); seen(s.v); at?.(s, this.poly(s.i, env), loose); break;
                case 'push': seen(s.v); at?.(s, null, loose); break;
                case 'call': s.a.forEach(seen); forget(this.book.summary(s.f).defs); break;
                case 'if': {
                    seen(s.c);
                    const a = this.follow(s.a, new Map(env), at, true);
                    const b = this.follow(s.b, new Map(env), at, true);
                    if (!a && !b) return null;
                    if (!a || !b) { loose = true; env = a ?? b; break; }
                    const names = new Set([...a.keys(), ...b.keys()]);
                    for (const n of names) {
                        const pa = a.has(n) ? a.get(n) : P.atom(n);
                        const pb = b.has(n) ? b.get(n) : P.atom(n);
                        env.set(n, pa && pb && P.text(pa) === P.text(pb) ? pa : null);
                    }
                    break;
                }
                case 'loop': {
                    if (s.effect) { env = this.after(s, env); break; }
                    if (s.count) seen(s.count);
                    const start = this.start(s, env);
                    this.follow([...s.pre, ...s.body], new Map(start), at, true);
                    if (s.c) seen(s.c);
                    env = start;
                    break;
                }
                case 'break': case 'continue': case 'leave': return null;
                default:
            }
        }
        return env;
    }
    /** What is known in some round of a loop inside: nothing of what it changes. */
    start(s, env) { const out = new Map(env); for (const n of this.book.touched([s]).defs) out.set(n, null); return out; }
    /** What is known after one of the levels' loops has run. */
    after(s, env) {
        const out = this.start(s, env);
        const count = this.seen(s.effect.count, env);
        for (const [n, step] of s.effect.steps) out.set(n, P.add(this.seen(P.atom(n), env), P.mul(count, this.seen(step, env))));
        return out;
    }
    /** Sorts the variables the rounds change into counters, sums and those of the round itself. */
    variables() {
        const { levels, book } = this;
        this.sums = [];
        const sums = new Set();
        const summed = this.summable();
        for (let l = levels.length - 1; l >= 0; l--) {
            const { node } = levels[l];
            if (this.leaves(node.body)) refuse('반복을 중간에 끝내는 블록이 있습니다');
            if (l < levels.length - 1 && [...levels[l].pre, ...levels[l].post].some((s) => { let j = jumps(s); if (s.k === 'if') walk([s], (x) => { if (x.k === 'continue') j = true; }); return j; })) refuse('안쪽 반복을 건너뛰는 블록이 있습니다');
            const defs = book.touched([node]).defs;
            const steps = new Map();
            const env = this.follow([...node.pre, ...node.body], new Map());
            for (const n of defs) {
                const p = env ? (env.has(n) ? env.get(n) : P.atom(n)) : null;
                if (!p) continue;
                const step = P.add(p, P.atom(n), -1);
                if (this.speaksOf(step, defs)) continue;
                steps.set(n, step);
            }
            const needs = new Set();
            new Flow(book, (n) => needs.add(n)).list([...node.pre, ...node.body], new Set());
            if (node.c) new Flow(book, (n) => needs.add(n)).value(node.c, new Set(node.pre.filter((s) => s.k === 'set').map((s) => s.n)));
            for (const n of needs) {
                if (!defs.has(n) || steps.has(n) || sums.has(n)) continue;
                if (summed.has(n)) { sums.add(n); continue; }
                refuse(`변수 ‘${this.nameOf(n)}’의 값이 앞 바퀴에서 이어집니다 (바퀴마다 읽기 전에 값을 새로 정해야 합니다)`);
            }
            for (const n of sums) steps.delete(n);
            node.effect = { steps, count: this.rounds(node, steps, defs, l), defs };
        }
        this.sums = [...sums];
        for (const { node } of levels) for (const n of sums) node.effect.steps.delete(n); // (for an inner loop alone it may have been a counter)
        // those that some rounds only give a value: what the last of these has given is wanted, if anybody looks
        this.lasts = [];
        const { node } = levels[0];
        const leaves = [];
        const end = new Flow(book, () => {}, leaves).list([...node.pre, ...node.body], new Set());
        const sure = meet([end, ...leaves]) ?? new Set();
        const late = book.touched(levels.flatMap(({ post }) => post)).defs;
        for (const n of node.effect.defs) {
            if (/^x\d+$/.test(n) || sure.has(n) || sums.has(n) || node.effect.steps.has(n) || this.kindOf(n) !== 'f' || !book.base.readAfter(n, this.unit, this.origin)) continue;
            let counted = false; // (the number of rounds is read again after the variable has been given its last value)
            each(node.count, (x) => { if (x.k === 'var' && x.n === n) counted = true; });
            if (late.has(n) || counted) refuse(`변수 ‘${this.nameOf(n)}’의 값이 어떤 바퀴에서만 정해집니다`);
            this.lasts.push(n);
        }
    }
    kindOf(n) { return this.unit.kinds.get(n) ?? this.unit.kindOf(n); }
    /** Whether some name in it, however deep, is one of these. */
    speaksOf(p, defs) { return [...P.atoms(p)].some((x) => defs.has(x) || (x[0] === '{' && [...this.fixed[Number(x.slice(1, -1))].env.values()].some((q) => this.speaksOf(q, defs)))); }
    leaves(list) {
        let found = false;
        const go = (items, inside) => { for (const s of items) { if (s.k === 'leave' || (s.k === 'break' && !inside)) found = true; if (s.k === 'if') { go(s.a, inside); go(s.b, inside); } if (s.k === 'loop') { go(s.pre, true); go(s.body, true); } } };
        go(list, false);
        return found;
    }
    /** The variables that are only ever added to in the innermost loop. */
    summable() {
        const out = new Set();
        const others = new Set();
        const only = (s) => {
            const r = s.r;
            if (r.k !== 'bin' || (r.op !== '+' && r.op !== '-')) return null;
            const isN = (e) => e.k === 'var' && e.n === s.n;
            const rest = isN(r.a) ? r.b : r.op === '+' && isN(r.b) ? r.a : null;
            if (!rest) return null;
            let again = false;
            each(rest, (x) => { if (isN(x)) again = true; });
            return again ? null : rest;
        };
        const note = (e) => { if (e.k === 'var') others.add(e.n); };
        const go = (list) => {
            walk(list, (s) => {
                if (s.k === 'set') { const rest = only(s); if (rest) { out.add(s.n); s.sum = rest; } else others.add(s.n); }
                if (s.k === 'call') for (const x of this.book.summary(s.f).names) others.add(x);
            }, (e) => { if (e.k === 'call') for (const x of this.book.summary(e.f).names) others.add(x); });
            // every place a name is read, but for the one in `n = n + ...`
            const values = (items) => {
                for (const s of items) {
                    if (s.k === 'set') each(s.sum ?? s.r, note);
                    else if (s.k === 'write') { each(s.i, note); each(s.v, note); } else if (s.k === 'push') each(s.v, note);
                    else if (s.k === 'call') s.a.forEach((x) => each(x, note));
                    else if (s.k === 'if') { each(s.c, note); values(s.a); values(s.b); } else if (s.k === 'loop') { values(s.pre); each(s.count ?? s.c, note); values(s.body); }
                }
            };
            values(list);
        };
        go(this.leaf);
        for (const { node, pre, post } of this.levels) {
            if (node.body !== this.leaf) for (const list of [pre, post]) for (const n of this.book.touched(list).names) others.add(n);
            for (const s of node.pre) others.add(s.n);
            each(node.count ?? node.c, note);
        }
        for (const n of others) out.delete(n);
        return out;
    }
    /** How many rounds a level has, told where it begins. */
    rounds(node, steps, defs, l) {
        if (node.count) return this.poly(node.count, new Map()) ?? refuse('반복 횟수를 미리 알 수 없습니다');
        const env = new Map();
        for (const n of defs) env.set(n, steps.has(n) ? P.add(P.atom(n), P.mul(P.atom(AT(l)), steps.get(n))) : null);
        this.follow(node.pre, env);
        let c = node.c;
        let not = false;
        while (c.k === 'not') { c = c.a; not = !not; }
        const no = '몇 바퀴를 도는지 미리 알 수 없습니다 (“~번 반복하기”를 쓰거나, 하나씩 늘어나는 변수로 끝을 정하세요)';
        if (c.k !== 'cmp' || c.a.t !== 'f') return refuse(no);
        const op = not ? { '<': '>=', '<=': '>', '>': '<=', '>=': '<', '==': '!=', '!=': '==' }[c.op] : c.op;
        const d = linear(P.add(this.poly(c.a, env), this.poly(c.b, env), -1), l + 1);
        if (!d || d.steps.some((s, i) => i !== l && s.size) || !P.isNum(d.steps[l])) return refuse(no);
        const step = P.value(d.steps[l]);
        const up = op[0] === '<' ? 1 : op[0] === '>' ? -1 : op === '!=' ? Math.sign(step) : 0;
        if (!step || !Number.isInteger(step) || Math.sign(step) !== up) return refuse(no);
        // the condition is distance + round * step < 0 (or <= 0), turned so that step is above 0
        const far = P.mul(d.base, P.num(-up));
        const count = op.length === 2 && op !== '!=' ? P.add(far, P.num(1)) : far;
        if (Math.abs(step) === 1) return count;
        if (op === '!=') return refuse(no);
        // ceil(count / step)
        return this.fix({ ceil: count, by: Math.abs(step), env: new Map([['', count]]) });
    }

    /* ---- the lists ---- */

    lists() {
        const { levels, book, all } = this;
        const D = levels.length;
        this.slots = []; // { l, poly | null (its number is given too), writes: [statements], sure }
        this.pushes = [];
        this.scratch = []; // { l, single: [places] | null }
        const outside = book.touched(levels.slice(0, -1).flatMap(({ pre, post }) => [...pre, ...post]));
        for (const l of [...outside.writes, ...outside.grows]) refuse(`리스트 ‘${this.listName(l)}’에 바깥 반복에서 씁니다`);
        // where the variables stand in the round @1, @2 ... of the innermost loop
        let env = new Map();
        levels.forEach((level, l) => {
            const { steps, count, defs } = level.node.effect;
            level.count = this.seen(count, env);
            if (!level.count || hasRounds(level.count)) refuse('안쪽 반복의 횟수가 바퀴마다 다릅니다');
            const next = new Map(env);
            for (const n of defs) next.set(n, null);
            level.steps = [];
            for (const [n, step] of steps) {
                if (!step.size) { next.set(n, this.seen(P.atom(n), env)); continue; } // (changed and put back)
                const whole = this.seen(step, env);
                level.steps.push({ n, step, whole: whole && !hasRounds(whole) ? whole : null });
                next.set(n, P.add(this.seen(P.atom(n), env), P.mul(P.atom(AT(l)), whole)));
            }
            env = next;
            this.follow(level.node.pre, env);
            if (l < D - 1) env = this.follow(level.pre, env) ?? refuse('흐름이 복잡한 반복이 있습니다');
        });
        const seen = new Map(); // list -> { writes: [[s, p, loose]], reads: [[e, p]], pushes: [[s, loose]] }
        const at = (x, p, loose) => {
            const l = x.l;
            if (!all.writes.has(l) && !all.grows.has(l)) return;
            if (!seen.has(l)) seen.set(l, { writes: [], reads: [], pushes: [] });
            if (x.k === 'push') seen.get(l).pushes.push([x, loose]);
            else (x.k === 'write' ? seen.get(l).writes : seen.get(l).reads).push([x, p, loose]);
        };
        this.follow(this.leaf, env, at);
        const here = book.touched(this.leaf);
        const inFunctions = { reads: new Set(), writes: new Set(), grows: new Set() };
        for (const f of here.called) { const s = book.summary(f); for (const k of ['reads', 'writes', 'grows']) for (const l of s[k]) inFunctions[k].add(l); }
        const loops = new Set(); // the writes that stand in a loop of the round
        walk(this.leaf, (s) => { if (s.k === 'loop') walk([...s.pre, ...s.body], (x) => { if (x.k === 'write' || x.k === 'push') loops.add(x); }); });
        const needs = new Set();
        new Flow(book, (n) => needs.add(n)).list(this.leaf, new Set());
        for (const l of new Set([...all.writes, ...all.grows])) {
            const name = `리스트 ‘${this.listName(l)}’`;
            const { writes = [], reads = [], pushes = [] } = seen.get(l) ?? {};
            if (all.grows.has(l)) {
                if (inFunctions.grows.has(l)) refuse(`${name}에 다른 함수에서 항목을 추가합니다`);
                if (all.writes.has(l) || all.reads.has(l)) refuse(`${name}에 항목을 추가하면서 다른 항목을 읽거나 바꿉니다`);
                if (pushes.some(([s, loose]) => loose || loops.has(s))) refuse(`${name}에 바퀴마다 같은 수의 항목을 추가하지 않습니다`);
                pushes.forEach(([s], k) => this.pushes.push({ l, s, k, of: pushes.length }));
                continue;
            }
            const outsideReads = outside.reads.has(l);
            const moves = (p) => p !== null && hasRounds(p);
            const places = new Set(writes.map(([, p]) => P.text(p)));
            const known = writes.every(([, p]) => p !== null && linear(p, D));
            const matched = !outsideReads && !inFunctions.reads.has(l) && !inFunctions.writes.has(l) && known && reads.every(([, p]) => p !== null && places.has(P.text(p)));
            if (matched && (!reads.length || writes.some(([, p]) => moves(p)))) {
                for (const place of places) {
                    const own = writes.filter(([, p]) => P.text(p) === place);
                    this.slots.push({ l, poly: linear(own[0][1], D), writes: own.map(([s]) => s), sure: own.some(([s, , loose]) => !loose && !loops.has(s)), read: reads.length > 0, reads: reads.filter(([, p]) => P.text(p) === place).map(([e]) => e) });
                }
                continue;
            }
            if (!all.reads.has(l) && !inFunctions.writes.has(l)) {
                if (writes.some(([s]) => loops.has(s))) refuse(`${name}에 한 바퀴에 여러 항목을 쓰는데, 어디에 쓰는지 미리 알 수 없습니다`);
                for (const [s, p, loose] of writes) this.slots.push({ l, poly: linear(p, D), writes: [s], sure: !loose, read: false, reads: [] });
                continue;
            }
            if (writes.some(([, p]) => moves(p))) refuse(`${name}에서 다른 바퀴가 바꾸는 항목을 읽습니다 (읽는 리스트와 쓰는 리스트를 나누세요)`);
            if (outsideReads) refuse(`${name}을(를) 바깥 반복에서 읽습니다`);
            const single = !all.any.has(l);
            const early = [...needs].some((n) => n.startsWith(`L${l}#`) && (n.endsWith('?') || writes.length + inFunctions.writes.size > 0));
            if (early) this.notes.push(`${name}의 항목을 바퀴마다 쓰기 전에 읽지 않는지는 결과를 견주어 봅니다`);
            this.scratch.push({ l, single: single ? [...(all.fixed.get(l) ?? [])].sort((a, b) => a - b) : null, early });
        }
        if (!this.slots.length && !this.pushes.length && !this.sums.length) refuse('반복이 리스트에 아무것도 쓰지 않습니다');
    }

    /* ---- where everything goes ---- */

    outputs() {
        let at = 0;
        for (const s of this.slots) { s.out = at; at += s.poly ? 1 : 2; }
        for (const s of this.pushes) s.out = at++;
        this.sums = this.sums.map((n) => ({ n, out: at++ }));
        this.lasts = this.lasts.map((n) => ({ n, out: at++ }));
        this.channels = at;
        if (at > 32) refuse(`한 바퀴가 쓰는 값이 너무 많습니다 (${at}개, 32개까지)`);
        // the variables the shader starts with, and the lists it looks into
        const all = this.all;
        this.names = [...all.names].filter((n) => !/^x\d+$/.test(n)).sort();
        const scratch = new Set(this.scratch.map((s) => s.l));
        this.inputs = [...new Set([...all.reads, ...all.lens, ...scratch])].sort((a, b) => a - b);
        /** The function's own variables among them: they have to be handed over. */
        this.locals = this.names.filter((n) => n[0] !== 'g');
    }

    /**
     * The value of a name that stays the same, or of a polynomial, where the loop begins.
     * read: { name(n), length(l), item(l, i) }
     */
    valueOf(p, read) {
        const of = (x) => {
            if (x[0] === '{') {
                const f = this.fixed[Number(x.slice(1, -1))];
                if (f.ceil) return Math.ceil(P.eval(f.ceil, of) / f.by);
                return this.calc(f.e, (n) => P.eval(f.env.get(n), of), read);
            }
            return x.startsWith('len:') ? read.length(Number(x.slice(4))) : read.name(x);
        };
        return P.eval(p, of);
    }
    calc(e, name, read) {
        const v = (x) => this.calc(x, name, read);
        switch (e.k) {
            case 'num': case 'bool': return e.v;
            case 'var': return name(e.n);
            case 'get': return read.item(e.l, v(e.i));
            case 'len': return read.length(e.l);
            case 'neg': return -v(e.a);
            case 'not': return !v(e.a);
            case 'sel': return v(e.c) ? v(e.a) : v(e.b);
            case 'logic': return e.op === '&&' ? v(e.a) && v(e.b) : v(e.a) || v(e.b);
            case 'cmp': { const a = v(e.a); const b = v(e.b); return { '<': a < b, '>': a > b, '<=': a <= b, '>=': a >= b, '==': a === b, '!=': a !== b }[e.op]; }
            case 'bin': { const a = v(e.a); const b = v(e.b); return e.op === '+' ? a + b : e.op === '-' ? a - b : e.op === '*' ? a * b : a / b; }
            case 'fn': return NUMBERS[e.n](...e.a.map(v));
            default: return NaN;
        }
    }
    /** A polynomial as JavaScript, at the place where the loop begins. */
    code(p) {
        const terms = [...p].map(([m, c]) => [`${c < 0 || Object.is(c, -0) ? `(${c})` : c}`, ...(m ? m.split('*').map((x) => (x.startsWith('len:') ? `L${x.slice(4)}.length` : x[0] === '{' ? this.fixedCode(this.fixed[Number(x.slice(1, -1))]) : x)) : [])].join(' * '));
        return terms.length ? `(${terms.join(' + ')})` : '0';
    }
    fixedCode(f) {
        if (f.ceil) return `Math.ceil(${this.code(f.ceil)} / ${f.by})`;
        const of = (e) => {
            switch (e.k) {
                case 'num': return e.v < 0 || Object.is(e.v, -0) ? `(${e.v})` : String(e.v);
                case 'var': return this.code(f.env.get(e.n));
                case 'len': return `L${e.l}.length`;
                case 'neg': return `(-${of(e.a)})`;
                case 'bin': return `(${of(e.a)} ${e.op} ${of(e.b)})`;
                case 'fn':
                    if (e.n === 'quot') return `Math.floor(${of(e.a[0])} / ${of(e.a[1])})`;
                    if (e.n === 'mod') return `(${of(e.a[0])} - ${of(e.a[1])} * Math.floor(${of(e.a[0])} / ${of(e.a[1])}))`;
                    if (e.n === 'sq') return `(${of(e.a[0])} * ${of(e.a[0])})`;
                    if (e.n === 'rem') return `(${of(e.a[0])} % ${of(e.a[1])})`;
                    if (['floor', 'ceil', 'round', 'abs', 'sqrt'].includes(e.n)) return `Math.${e.n}(${of(e.a[0])})`;
                    // (falls through)
                default: return refuse('바퀴마다 더하는 양을 미리 알 수 없습니다');
            }
        };
        return of(f.e);
    }
    /** The shader. lengths: how long each scratch list is. */
    source(lengths) { return new Writer(this, lengths).text(); }
}
const DEG = Math.PI / 180;
const NUMBERS = {
    quot: (a, b) => Math.floor(a / b), mod: (a, b) => a - b * Math.floor(a / b), rem: (a, b) => a % b, sq: (a) => a * a, floor: Math.floor, ceil: Math.ceil, round: Math.round, abs: Math.abs, sqrt: Math.sqrt,
    log: Math.log, asin: Math.asin, acos: Math.acos, atan: Math.atan, dsin: (a) => Math.sin(a * DEG), dcos: (a) => Math.cos(a * DEG), dtan: (a) => Math.tan(a * DEG),
    frac: (a) => { const r = a - Math.floor(a); return a < 0 && r !== 0 ? 1 - r : r; }, clamp: (v, a, b) => (v < a ? a : v > b ? b : v),
};

/* ----------------------------------------------------------------------- the shader --- */

/** What an output channel holds for an item that was not written, and for a round that did not come to an end. */
export const KEPT = -(2 ** 126);
export const STUCK = 2 ** 126;

/** The blocks' calculations. A quotient of two whole numbers may come out a hair below: what is rounded down is put right by the remainder. */
const HELPERS = {
    quot: 'float quot(float a, float b) { float q = floor(a / b); float r = a - q * b; if (b > 0.0) { if (r >= b) q += 1.0; else if (r < 0.0) q -= 1.0; } else if (b < 0.0) { if (r <= b) q += 1.0; else if (r > 0.0) q -= 1.0; } return q; }',
    mod: 'float mod_(float a, float b) { float r = a - b * floor(a / b); if (b > 0.0) { if (r >= b) r -= b; else if (r < 0.0) r += b; } else if (b < 0.0) { if (r <= b) r -= b; else if (r > 0.0) r += b; } return r; }',
    // (by a number that is known and above 0; by a power of two the quotient is exact)
    quotp: 'float quotp(float a, float b) { float q = floor(a / b); float r = a - q * b; return r >= b ? q + 1.0 : r < 0.0 ? q - 1.0 : q; }',
    modp: 'float modp(float a, float b) { float r = a - b * floor(a / b); r = r >= b ? r - b : r; return r < 0.0 ? r + b : r; }',
    mod2: 'float mod2(float a, float b) { return a - b * floor(a / b); }',
    quot2: 'float quot2(float a, float b) { return floor(a / b); }',
    rem: 'float rem(float a, float b) { float x = abs(a), y = abs(b); float r = x - y * floor(x / y); if (r >= y) r -= y; else if (r < 0.0) r += y; return a < 0.0 ? -r : r; }',
    sq: 'float sq(float a) { return a * a; }',
    round: 'float round_(float a) { return abs(a) >= 8388608.0 ? a : floor(a + 0.5); }',
    frac: 'float frac_(float a) { float r = a - floor(a); return a < 0.0 && r != 0.0 ? 1.0 - r : r; }',
    dsin: 'float dsin(float a) { return sin((a - 360.0 * floor(a / 360.0)) * 0.017453292519943295); }',
    dcos: 'float dcos(float a) { return cos((a - 360.0 * floor(a / 360.0)) * 0.017453292519943295); }',
    dtan: 'float dtan(float a) { return tan((a - 360.0 * floor(a / 360.0)) * 0.017453292519943295); }',
    clamp: 'float clamp_(float v, float a, float b) { return v < a ? a : v > b ? b : v; }',
    // (a 32-bit permuted generator, begun anew for every round)
    chance: 'uint seed_; float chance() { seed_ = seed_ * 747796405u + 2891336453u; uint w = ((seed_ >> ((seed_ >> 28u) + 4u)) ^ seed_) * 277803737u; return float(((w >> 22u) ^ w) >> 8u) * 5.9604644775390625e-8; }',
    randInt: 'float randInt(float a, float b) { float lo = min(a, b), hi = max(a, b); return min(floor(chance() * (hi - lo + 1.0) + lo), hi); }',
    rand2: 'float rand2(float a, float b) { float lo = min(a, b), hi = max(a, b); return floor((chance() * (hi - lo) + lo) * 100.0 + 0.5) / 100.0; }',
    rand: 'float rand(float a, float b) { return floor(a) != a || floor(b) != b ? rand2(a, b) : randInt(a, b); }',
};
const NEEDS = { randInt: ['chance'], rand2: ['chance'], rand: ['chance', 'rand2', 'randInt'] };
const OWN = { floor: 'floor', ceil: 'ceil', abs: 'abs', sqrt: 'sqrt', log: 'log', asin: 'asin', acos: 'acos', atan: 'atan', mod: 'mod_', round: 'round_', frac: 'frac_', clamp: 'clamp_' };

function literal(v) {
    let x = Math.fround(v);
    if (x === Infinity) x = 3.4e38;
    else if (x === -Infinity) x = -3.4e38;
    else if (x !== x) return '(0.0 / 0.0)';
    if (Number.isInteger(x) && Math.abs(x) < 1e9) return x < 0 || Object.is(x, -0) ? `(${x}.0)` : `${x}.0`;
    const s = x.toPrecision(9);
    return x < 0 ? `(${s})` : s;
}

class Writer {
    constructor(loop, lengths) {
        this.loop = loop;
        this.lengths = lengths;
        this.used = new Set();
        this.names = null; // what the variables of the function being written are called where it is being written
        this.base = null; // and those that are there from its beginning on
        this.kind = null; // (name) => 'f' | 'b'
        this.tail = []; // what comes at the end of the function, wherever it ends, and the value it gives back
        this.gives = null;
        this.lives = null;
        this.fresh = 0;
        this.scratch = new Map(loop.scratch.map((s) => [s.l, s]));
        this.own = new Map(); // a read or write of an output's item -> the slot
        loop.slots.forEach((s, k) => { s.k = k; for (const x of [...s.writes, ...s.reads]) this.own.set(x, s); });
        this.pushes = new Map(loop.pushes.map((s) => [s.s, s]));
        this.sums = new Map(loop.sums.map((s) => [s.n, s]));
        this.main = true;
        this.deep = 0; // loops around the statement being written
        this.rounds_ = 1; // and how often they go round at most, those that are known to end
        this.guarded = false;
    }
    use(name) { if (this.used.has(name)) return; for (const n of NEEDS[name] ?? []) this.use(n); this.used.add(name); }
    /** The shader's name of a variable. */
    name(n) {
        if (n[0] === 'g') return n;
        let s = this.names?.get(n) ?? this.base.get(n);
        if (!s) this.base.set(n, (s = `${this.main ? 'm' : 'l'}${this.base.size}`));
        return s;
    }
    /**
     * Before a statement that gives variables a value of which nothing was wanted before: those whose value is not wanted any more
     * at the end of this block get a name for it that is known in the block only. -> [those that have to be declared, with their names]
     */
    begin(list, i, outer) {
        const s = list[i];
        if (s.before === undefined) return [];
        const starts = s.gives & ~s.before;
        const out = [];
        if (!starts) return out;
        const single = s.k === 'set';
        for (const [n, bit] of this.lives.bits) {
            if (!(starts & bit)) continue;
            if (!single && !(s.after & bit) && !(s.exits & bit)) continue; // (wanted only somewhere inside: a matter of the blocks there)
            let inside = true;
            for (let j = i; ; j++) {
                if (j === list.length || list[j].exits & bit) { inside = false; break; }
                if (!(list[j].after & bit)) break;
            }
            if (inside) {
                const name = `${this.main ? 'n' : 'v'}${this.fresh++}`;
                this.names.set(n, name);
                out.push([n, name]);
            } else if (outer?.has(n)) this.names.set(n, outer.get(n));
            else this.names.delete(n);
        }
        return out;
    }
    e(e) {
        switch (e.k) {
            case 'num': return e.veiled ? `(${literal(e.v)} * one)` : literal(e.v); // (see rounds)
            case 'bool': return String(e.v);
            case 'var': return this.name(e.n);
            case 'neg': return `(-${this.e(e.a)})`;
            case 'not': return `(!${this.e(e.a)})`;
            case 'bin': case 'cmp': case 'logic': return `(${this.e(e.a)} ${e.op} ${this.e(e.b)})`;
            case 'sel': return `(${this.e(e.c)} ? ${this.e(e.a)} : ${this.e(e.b)})`;
            case 'len': return `float(T[${this.loop.inputs.indexOf(e.l)}].y)`;
            case 'get': {
                const own = this.own.get(e);
                const old = `item(${this.e(e.i)}, T[${this.loop.inputs.indexOf(e.l)}])`;
                if (own) return own.writes.length ? `(h${own.k} ? w${own.k} : ${old})` : old;
                const s = this.scratch.get(e.l);
                if (!s) return old;
                return s.single ? `s${e.l}_${e.i.v}` : `get${e.l}(${this.e(e.i)})`;
            }
            case 'fn':
            {
                let { n } = e;
                if ((n === 'mod' || n === 'quot') && e.a[1].k === 'num' && e.a[1].v > 0) n += Number.isInteger(Math.log2(e.a[1].v)) ? '2' : 'p';
                if (HELPERS[n]) this.use(n);
                return `${OWN[n] ?? n}(${e.a.map((x) => this.e(x)).join(', ')})`;
            }
            case 'call': return `${e.f}(${e.a.map((x) => this.e(x)).join(', ')})`;
            default: throw new Error('no such value: ' + e.k);
        }
    }
    /** The statements of a block. */
    s(list) {
        const outer = this.names;
        this.names = new Map(outer ?? []);
        let out = '';
        for (let i = 0; i < list.length; i++) {
            const s = list[i];
            if (s.dead) continue;
            if (s.k === 'set') {
                const sum = this.main && this.sums.has(s.n) ? s.sum : null;
                const value = this.e(sum ?? s.r);
                const [own] = this.begin(list, i, outer);
                if (own) out += `${this.typed(this.kind(s.n))} ${own[1]} = ${value};\n`;
                else if (sum) out += `${this.name(s.n)} ${s.r.op}= ${value};\n`;
                else out += `${this.name(s.n)} = ${value};\n`;
                continue;
            }
            for (const [n, name] of this.begin(list, i, outer)) out += `${this.typed(this.kind(n))} ${name} = ${this.kind(n) === 'b' ? 'false' : '0.0'};\n`;
            switch (s.k) {
                case 'write': {
                    const own = this.own.get(s);
                    if (own) out += `${own.poly ? '' : `i${own.k} = ${this.e(s.i)}; `}w${own.k} = ${this.e(s.v)}; h${own.k} = true;\n`;
                    else out += this.scratch.get(s.l).single ? `s${s.l}_${s.i.v} = ${this.e(s.v)};\n` : `put${s.l}(${this.e(s.i)}, ${this.e(s.v)});\n`;
                    break;
                }
                case 'push': out += `u${this.pushes.get(s).out} = ${this.e(s.v)};\n`; break;
                case 'call': out += `${s.f}(${s.a.map((x) => this.e(x)).join(', ')});\n`; break;
                case 'if': out += `if (${this.e(s.c)}) {\n${this.s(s.a)}}${s.b.length ? ` else {\n${this.s(s.b)}}` : ''}\n`; break;
                case 'loop': {
                    const most = s.count?.k === 'num' ? Math.ceil(s.count.v) : s.most ?? Infinity;
                    const short = (s.count && most <= 1024) || (most <= ENDS && most * this.rounds_ <= TOGETHER);
                    const around = this.rounds_;
                    if (short) this.rounds_ *= most; else this.guarded = true;
                    const n = `c${this.counters++}`;
                    // (one that may not end has a counter of its own, asked when it is over. One for all loops, with a look at it in every round, costs the driver's
                    // compiler a third of its time in a long program. Once a loop has been given up the others go round no more)
                    const [first, next, then] = s.count ? [`${n} = ${this.rounds(s.count)}`, `${n} > 0.0; ${n} -= 1.0`, ''] : [`${n} = stuck_ ? 0.0 : PATIENCE * one`, `${n} > 0.0; ${n} -= 1.0`, `if (${n} <= 0.0) stuck_ = true;\n`];
                    const head = !short && s.count ? `float ${first};\nif (${n} > PATIENCE || stuck_) { stuck_ = true; ${n} = 0.0; }\nfor (; ${next})` : s.count ? `for (float ${first}; ${next})` : short ? 'while (true)' : `float ${first};\nfor (; ${next})`;
                    this.deep++;
                    out += `${head} {\n${this.s(s.round ?? (s.c ? [...s.pre, { k: 'test', c: s.c }, ...s.body] : [...s.pre, ...s.body]))}}\n${short ? '' : then}`;
                    this.deep--;
                    this.rounds_ = around;
                    break;
                }
                case 'test': if (s.c.k !== 'bool' || !s.c.v) out += `if (!${this.e(s.c)}) break;\n`; break;
                case 'break': case 'continue': out += this.main && this.deep === 0 ? 'return;\n' : s.k + ';\n'; break;
                case 'leave': out += `{\n${this.s(this.tail)}}\n`; break;
                case 'return': out += this.gives ? `return ${this.e(this.gives)};\n` : 'return;\n'; break;
                default: throw new Error('no such statement: ' + s.k);
            }
        }
        this.names = outer;
        return out;
    }
    counters = 0;
    /** How often a loop inside goes round. (A number the compiler of the driver knows makes it write the loop out, round for round, which can take it minutes.) */
    rounds(count) { return count.k === 'num' && count.v > 1 ? `floor(${literal(count.v)} * one)` : `floor(${this.e(count)})`; }
    typed(t) { return t === 'b' ? 'bool' : 'float'; }
    func(name) {
        const u = this.loop.book.unit(name);
        this.main = false;
        this.base = new Map();
        this.names = null;
        this.fresh = 0;
        this.kind = (n) => u.kinds.get(n) ?? 'f';
        const params = u.params.map((p) => `${this.typed(u.kindOf(p))} ${this.name(p)}`);
        const made = this.base.size;
        this.gives = u.ret;
        this.tail = [...u.retPre, { k: 'return' }];
        this.lives = new Lives();
        const to = { return: u.ret ? this.lives.of(u.ret) : 0n };
        to.leave = this.lives.list(this.tail, 0n, to);
        this.lives.list(u.body, to.leave, to);
        const body = this.s([...u.body, ...this.tail]);
        const own = [...this.base].slice(made).map(([n, s]) => `${this.typed(this.kind(n))} ${s} = ${this.kind(n) === 'b' ? 'false' : '0.0'};`).join(' ');
        this.main = true;
        return `${u.ret ? this.typed(u.ret.t) : 'void'} ${name}(${params.join(', ')}) {\n${own}\n${body}}\n`;
    }
    /** The polynomial as the shader works it out, from what the variables hold at the time. */
    poly(p) {
        const terms = [...p].map(([m, c]) => [literal(c), ...(m ? m.split('*').map((x) => (x.startsWith('len:') ? `float(T[${this.loop.inputs.indexOf(Number(x.slice(4)))}].y)` : x[0] === '{' ? refuse('바퀴마다 더하는 양을 미리 알 수 없습니다') : this.name(x))) : [])].join(' * '));
        return terms.length ? `(${terms.join(' + ')})` : '0.0';
    }
    text() {
        const { loop } = this;
        const { book, unit } = loop;
        const mainNames = new Map();
        this.base = mainNames;
        for (const n of loop.names) if (n[0] !== 'g') this.name(n);
        // the functions it calls, those they call before them
        const order = [];
        const add = (f) => { if (order.includes(f)) return; const u = book.unit(f); for (const g of book.touched([...u.body, ...u.retPre], [u.ret]).called) add(g); order.push(f); };
        for (const f of loop.all.called) add(f);
        const functions = order.map((f) => this.func(f)).join('');
        const kind = (n) => unit.kinds.get(n) ?? unit.kindOf(n);
        this.base = mainNames;
        this.names = null;
        this.kind = kind;
        this.fresh = 0;
        this.steps = []; // what is added in every round, told from outside: [level, n]
        let body = '';
        const levels = loop.levels;
        levels.forEach((level, l) => {
            level.steps.forEach((s) => {
                if (!loop.names.includes(s.n)) return;
                let by;
                if (s.whole) { by = `S[${this.steps.length >> 2}].${'xyzw'[this.steps.length & 3]}`; this.steps.push(s.whole); } else by = this.poly(s.step);
                level.lines ??= '';
                level.lines += `${this.name(s.n)} += k${l} * ${by};\n`;
            });
            body += level.lines ?? '';
            level.lines = undefined;
            body += this.s(level.node.pre);
            if (l < levels.length - 1) body += this.s(level.pre);
        });
        loop.stepPolys = this.steps;
        this.lives = new Lives();
        let wanted = 0n;
        for (const { n } of [...loop.sums, ...loop.lasts]) wanted |= this.lives.bit(n);
        this.lives.list(loop.leaf, wanted, { break: wanted, continue: wanted });
        const leaf = this.s(loop.leaf);
        const names = loop.names;
        const place = (k, name) => `${name}[${k >> 2}].${'xyzw'[k & 3]}`;
        const globals = [...new Set([...names, ...[...mainNames.keys()]])];
        const isInput = new Set(names);
        const sums = this.sums;
        const lasts = new Set(loop.lasts.map((s) => s.n)); // (nobody reads them before they are given a value)
        const declare = globals.map((n) => `${this.typed(kind(n))} ${this.name(n)};`).join(' ');
        const setup = globals.map((n) => `${this.name(n)} = ${sums.has(n) ? '0.0' : lasts.has(n) ? 'KEPT' : isInput.has(n) ? (kind(n) === 'b' ? `(${place(names.indexOf(n), 'U')} != 0.0)` : place(names.indexOf(n), 'U')) : kind(n) === 'b' ? 'false' : '0.0'};`).join('\n');
        const arrays = [];
        const fill = [];
        for (const { l, single, early } of loop.scratch) {
            const t = `T[${loop.inputs.indexOf(l)}]`;
            if (single) {
                arrays.push(`float ${single.map((i) => `s${l}_${i}`).join(', ')};`);
                for (const i of single) fill.push(`s${l}_${i} = ${early ? `item(${i}.0, ${t})` : '0.0'};`);
            } else {
                const n = this.lengths.get(l);
                arrays.push(`float a${l}[${n}]; float get${l}(float i) { int k = int(i); return k < 1 || k > ${n} || float(k) != i ? 0.0 : a${l}[k - 1]; } void put${l}(float i, float v) { int k = int(i); if (k >= 1 && k <= ${n} && float(k) == i) a${l}[k - 1] = v; }`);
                fill.push(`for (int i = 0; i < ${n}; i++) a${l}[i] = item(float(i + 1), ${t});`);
            }
        }
        const slotVars = [...loop.slots.map((s) => `float w${s.k}; bool h${s.k};${s.poly ? '' : ` float i${s.k};`}`), ...loop.pushes.map((s) => `float u${s.out};`)].join(' ');
        const slotInit = [...loop.slots.map((s) => `w${s.k} = 0.0; h${s.k} = false;${s.poly ? '' : ` i${s.k} = 0.0;`}`), ...loop.pushes.map((s) => `u${s.out} = 0.0;`)].join(' ');
        // the channels, four to a target
        const channels = [];
        for (const s of loop.slots) { channels[s.out] = s.sure || !s.poly ? `w${s.k}` : `(h${s.k} ? w${s.k} : KEPT)`; if (!s.poly) channels[s.out + 1] = `(h${s.k} ? i${s.k} : 0.0)`; }
        for (const s of loop.pushes) channels[s.out] = `u${s.out}`;
        for (const s of [...loop.sums, ...loop.lasts]) channels[s.out] = this.name(s.n);
        const stuck = this.guarded;
        loop.guarded = stuck;
        const targets = Math.ceil(channels.length / 4);
        const width = targets === 1 ? (channels.length === 1 ? 1 : channels.length === 2 ? 2 : 4) : 4;
        loop.width = width;
        loop.targets = targets;
        const type = ['', 'float', 'vec2', '', 'vec4'][width];
        const outs = [];
        const give = [];
        for (let t = 0; t < targets; t++) {
            outs.push(`layout(location = ${t}) out ${type} o${t};`);
            const parts = Array.from({ length: width }, (_, i) => channels[t * 4 + i] ?? '0.0').map((c, i) => (stuck && t === 0 && i === 0 ? `(stuck_ ? STUCK : ${c})` : c));
            give.push(`o${t} = ${width === 1 ? parts[0] : `${type}(${parts.join(', ')})`};`);
        }
        const D = levels.length;
        const count = Math.max(1, Math.ceil(this.steps.length / 4));
        const rounds = [];
        for (let l = D - 1; l > 0; l--) rounds.push(`k${l} = float(q % N[${l}]); q /= N[${l}];`);
        const k = levels.map((_, l) => `k${l}`).join(', ');
        const helpers = [...this.used].map((n) => HELPERS[n]).join('\n');
        return `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
#define KEPT (-8.50705917e37)
#define STUCK 8.50705917e37
#define PATIENCE ${PATIENCE}.0
uniform sampler2D D;
uniform ivec2 T[${Math.max(1, loop.inputs.length)}];
uniform vec4 U[${Math.max(1, Math.ceil(names.length / 4))}];
uniform vec4 S[${count}];
uniform int N[${D}];
uniform int first, wide, total;
uniform uint seed;
uniform float one;
${outs.join(' ')}
// (the item behind a list's last one is 0, and stands for all that are not there: gpu.js Atlas)
// (a place that is no whole number comes out far below 0, without a branch: a third of the time a long program takes the driver's compiler)
float item(float i, ivec2 t) { int k = int(min(uint(int(i - fract(i) * 2.0e9) - 1), uint(t.y))) + t.x; return texelFetch(D, ivec2(k & 4095, k >> 12), 0).x; }
bool stuck_;
${helpers}
${declare}
${slotVars}
${arrays.join('\n')}
${functions}
void leaf() {
${leaf}}
void main() {
int q = first + int(gl_FragCoord.y) * wide + int(gl_FragCoord.x);
bool run = q < total;
stuck_ = false;
${setup}
${slotInit}
${this.used.has('chance') ? 'seed_ = (uint(q) + 1u) * 2654435769u ^ seed; chance();' : ''}
if (run) {
${fill.join('\n')}
float ${k};
${rounds.join(' ')} k0 = float(q);
${body}leaf();
}
${give.join('\n')}
}`;
    }
}

/* ------------------------------------------------------------- finding them in a work --- */

/**
 * The loops of a work's $GPU functions.
 * @param compiler  after its last pass
 * @param texts     f12 -> { text (as Simple reads it), at (where the function's body begins in it) }
 * @param scripts   the JavaScript of the scripts
 * @returns { loops: [Loop], edits: f12 -> [[from, to, text]] on that text, refused: [{ name, why }] }
 */
export function findLoops(compiler, texts, scripts) {
    const book = new Book(compiler, texts, scripts);
    const loops = [];
    const refused = [];
    const edits = new Map();
    for (const fn of compiler.fns) {
        if (!fn.gpu || !fn.define) continue;
        const name = book.labelOf(fn);
        const mine = [];
        const why = [];
        const attempt = (node) => {
            const reasons = [];
            const folded = new Folded(book, book.unit(fn.name), node);
            const deep = Loop.depths(folded, folded.loop);
            for (let d = deep; d >= 1; d--) {
                try {
                    const loop = new Loop(folded, d, node);
                    // (so that whatever is wrong shows now)
                    loop.source(new Map(loop.scratch.map((s) => [s.l, SCRATCH])));
                    for (const { node } of loop.levels) { if (node.c) loop.code(node.effect.count); for (const step of node.effect.steps.values()) loop.code(step); }
                    loop.id = loops.length;
                    loop.name = name;
                    loop.fn = fn;
                    loops.push(loop);
                    mine.push(loop);
                    return true;
                } catch (err) {
                    if (!(err instanceof Refused)) throw err;
                    walk([folded.loop], (s) => { if (s.k === 'loop') s.effect = undefined; });
                    reasons.push(err.message);
                }
            }
            why.push(reasons[0]);
            return false;
        };
        const search = (list) => {
            for (const s of list) {
                if (s.k === 'loop') { if (!attempt(s)) search(s.body); } else if (s.k === 'if') { search(s.a); search(s.b); }
            }
        };
        try {
            search(book.unit(fn.name).body);
            if (!mine.length) refused.push({ name, why: why[0] ?? '반복이 없습니다' });
            else if (why.length) refused.push({ name, why: `바깥 반복은 CPU로: ${why[0]}`, some: true });
        } catch (err) {
            if (!(err instanceof Refused)) throw err;
            refused.push({ name, why: err.message });
        }
        if (mine.length) edits.set(fn.name, mine);
    }
    return { loops, edits, refused };
}

/**
 * A function with the way to the graphics card before each of its loops:
 *
 *     { let n1000 = 0;
 *       if (o_gpu(0, p0, v_x)) { n1000 = 1; g7 += o_gpuBack(0); }           what is added up comes back (and see Loop.lasts)
 *       { let n1 = Math.floor(g1);
 *         if (n1000 === 1) { g4 += (n1 - 1) * 480; n1 = 1; }                 all rounds but the last one are done
 *         for (; n1 > 0; n1--) {
 *           g2 = 0;
 *           { let n2 = Math.floor(g0);
 *             if (n1000 === 1) { g4 += (n2 - 1) * 1; n2 = 1; }
 *             for (; n2 > 0; n2--) { ... } } } }
 *       o_gpuEnd(0); }                                                       (for what a run on the processor takes)
 *
 * The very last round is always the processor's, so that every variable ends with the value it has
 * after the loop as it stands in the work, whatever the round does with it.
 *
 * @param body   the function's body with the compiler's marks around the loops (\x01, \x02)
 * @param text   the function as it was read, op: notes the use of a call of the runtime
 */
export function hookLoops(body, text, loops, op) {
    const order = [];
    visit(new Reader(text).fn().body, (x) => { if (x.k === 'for' || x.k === 'while') order.push(x.s); return true; });
    order.sort((a, b) => a - b);
    const marks = [];
    for (let i = body.indexOf('\x01'); i >= 0; i = body.indexOf('\x01', i + 1)) marks.push(i);
    if (marks.length !== order.length) throw new Error('loops and marks do not agree');
    const edits = [];
    for (const loop of loops) {
        const flag = 1000 + loop.id * 10;
        loop.levels.forEach(({ node }, l) => {
            const { steps, count } = node.effect;
            const moves = [...steps].filter(([, step]) => step.size);
            const at = node.at.k === 'while' ? node.at : node.at.b[node.at.b.length - 1];
            const open = marks[order.indexOf(at.s)];
            let before = '';
            if (l === 0) {
                let depth = 1;
                let i = open + 1;
                for (; depth > 0; i++) { const ch = body.charCodeAt(i); if (ch === 1) depth++; else if (ch === 2) depth--; }
                const whole = (n) => (loop.isWhole(n) ? 'I' : '');
                const sums = loop.sums.map((s, k) => ` ${s.n} += ${op('gpuBack' + whole(s.n))}(${k});`).join('') + loop.lasts.map((s, k) => ` ${s.n} = ${op('gpuLast' + whole(s.n))}(${k}, ${s.n});`).join('');
                before = `{ let n${flag} = 0;\nif (${op('gpu')}(${[loop.id, ...loop.locals].join(', ')})) { n${flag} = 1;${sums} }\n`;
                edits.push([i, `${op('gpuEnd')}(${loop.id}); }\n`]);
            }
            const move = (n) => moves.map(([name, step]) => ` ${name} += ${n} * ${loop.code(step)};`).join('');
            if (at.k === 'while') {
                const n = `n${flag + l + 1}`;
                edits.push([open, `${before}${moves.length ? `if (n${flag} === 1) { let ${n} = ${loop.code(count)} - 1;${move(n)} }\n` : ''}`]);
            } else {
                if (before) edits.push([open, before]);
                const head = /for \(; (n\d+) > 0;/g;
                head.lastIndex = open;
                const m = head.exec(body);
                edits.push([m.index, `if (n${flag} === 1) {${move(`(${m[1]} - 1)`)} ${m[1]} = 1; }\n`]);
            }
        });
    }
    edits.sort((a, b) => a[0] - b[0]);
    let out = '';
    let at = 0;
    for (const [i, what] of edits) { out += body.slice(at, i) + what; at = i; }
    return out + body.slice(at);
}
