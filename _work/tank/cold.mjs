// Code that runs seldom, as a text instead of blocks. A block takes about 235 bytes when the editor saves the work, whatever it does; an instruction here takes 9 letters and does the work of two or three.
//   chill(src, names) -> the program without the functions `names`: they are translated into instructions (a text), and a small machine (vmGo below, made of blocks once) runs them.
// The machine: vmS is its memory (numbers only): constants, the variables and lists nobody else uses, a fixed place for every parameter, variable and half result of every function (so no function may come to itself again: looked for here).
// vmT holds texts; a text in vmS is its number there (constant ones first, the others are thrown away when the outermost run ends). vmC is the code, 4 numbers an instruction: what to do (o), a, b, c; before every instruction x = vmS[b], y = vmS[c].
// What other code uses too (variables, lists, functions, blocks) is reached by number: vmRd and vmWr, two trees of `if`, one leaf for each.
// The rules of the language stay: 1-based lists, variables of a function begin at 0. One thing is different: && and || leave out their second half when it cannot matter and does nothing but look.
import { createRequire } from 'node:module';
const acorn = createRequire(new URL('../../entry-vibe-coding/package.json', import.meta.url))('acorn');

const OPS = { '+': 'ADD', '-': 'SUB', '*': 'MUL', '/': 'DIV' }, CMP = new Set(['==', '===', '!=', '!==', '<', '<=', '>', '>=']);
const UNARY = new Set(['sind', 'cosd', 'tand', 'atand', 'asind', 'acosd', 'frac', 'sqr']), TEXTS = new Set(['str', 'charAt', 'substr', 'replace', 'rgb', 'nickname', 'userId', 'answer']);
// (blocks that change nothing and always say the same while nothing else happens)
const LOOKS = new Set([...UNARY, ...TEXTS, 'mod', 'idiv', 'key', 'mouseX', 'mouseY', 'mouseDown', 'timer', 'strlen', 'indexOf', 'selfSize', 'bool']);
const WAITS = new Set(['waitSec', 'waitUntil', 'ask', 'stopThread', 'deleteClone', 'cloneSelf']);
const NX = 12, FIELD = [2, 3, 2, 2];

// Numbers as texts of at most `letters` letters. A number is m / 10^e. Its first letter: e * 8 + 4 if it is below 0 + how many letters m has - 1; 80: e, then 40 if below 0 + letters of m - 1, then m; 81: so many zeros (two letters)
export function pressed(l, alphabet, letters) {
    const R = alphabet.length, out = [''], put = (s) => { if (out.at(-1).length + s.length > letters) out.push(''); out[out.length - 1] += s; }, dig = (v) => { let s = ''; do { s = alphabet[v % R] + s; v = Math.floor(v / R); } while (v); return s; };
    for (let i = 0; i < l.length;) {
        if (l[i] === 0) { let n = 1; while (l[i + n] === 0 && n < R * R - 1) n++; i += n; put(alphabet[81] + alphabet[Math.floor(n / R)] + alphabet[n % R]); continue; }
        const v = +l[i++].toPrecision(15), [, a, b = '', x = 0] = Math.abs(v).toString().match(/^(\d+)(?:\.(\d+))?(?:e([-+]\d+))?$/); let e = b.length - x, m = Number(a + b); while (e < 0) { m *= 10; e++; } if (m / 10 ** e !== Math.abs(v) || m > 2 ** 53 || e > 22) throw new Error('cold: the number ' + v);
        const s = dig(m); put((e < 10 && s.length < 5 ? alphabet[e * 8 + (v < 0 ? 4 : 0) + s.length - 1] : alphabet[80] + alphabet[e] + alphabet[(v < 0 ? 40 : 0) + s.length - 1]) + s);
    }
    return out;
}

// `rooms`: how long a list may get that grows and that only this code uses (16 if it is not named; 0: it stays a list of its own). Such a one lies in the machine's memory, how long it is just before its first item: four leaves less each. What is pushed beyond its room is lost
export function chill(src, names, { alphabet, letters = 8000, profile = false, keep = [], rooms = {} }) {
    const ast = acorn.parse(src, { ecmaVersion: 2022, sourceType: 'script' }), R = alphabet.length, cold = new Set(names);
    const bad = (n, m) => { throw new Error(`cold: ${m}: ${src.slice(n.start, Math.min(n.end, n.start + 90))}`); };
    // ---- what there is
    const consts = {}, globals = new Map(), lists = new Map(), funcs = new Map(), handlers = [];
    const value = (n) => {
        if (n.type === 'Literal') return n.value; if (n.type === 'Identifier' && n.name in consts) return consts[n.name];
        if (n.type === 'UnaryExpression') { const v = value(n.argument); return v === undefined ? undefined : n.operator === '-' ? -v : n.operator === '+' ? +v : undefined; }
        if (n.type === 'BinaryExpression') { const a = value(n.left), b = value(n.right); if (typeof a !== 'number' || typeof b !== 'number') return undefined; return { '+': a + b, '-': a - b, '*': a * b, '/': a / b, '%': a % b }[n.operator]; }
        return undefined;
    };
    const constant = (n, f) => { if (n.type === 'Identifier' && f?.vars.has(n.name)) return undefined; const own = (x) => x.type === 'Identifier' ? f?.vars.has(x.name) : x.type === 'BinaryExpression' ? own(x.left) || own(x.right) : x.type === 'UnaryExpression' ? own(x.argument) : false; return own(n) ? undefined : value(n); };
    for (const s of ast.body) {
        if (s.type === 'VariableDeclaration') for (const d of s.declarations) { if (s.kind === 'const') consts[d.id.name] = value(d.init); else if (d.init?.type === 'ArrayExpression') lists.set(d.id.name, { name: d.id.name, node: d, init: d.init.elements.map(value) }); else globals.set(d.id.name, { name: d.id.name, node: d, init: d.init ? value(d.init) : 0 }); }
        else if (s.type === 'FunctionDeclaration') { const last = s.body.body.at(-1); funcs.set(s.id.name, { name: s.id.name, node: s, params: s.params.map((p) => p.name), value: last?.type === 'ReturnStatement' ? last.argument : null, vars: new Set(s.params.map((p) => p.name)) }); }
        else if (s.type === 'ExpressionStatement' && s.expression.callee?.name === 'on') handlers.push({ name: 'on ' + s.expression.arguments[0].value, node: s.expression.arguments[2], event: s.expression.arguments[0].value, vars: new Set(), params: [] });
    }
    for (const n of names) if (!funcs.has(n)) throw new Error('cold: no function ' + n);
    for (const n of ['vmX', 'vmK', 'vmP', 'vmC', 'vmS', 'vmT', 'vmR', 'vmD', 'vmN', 'vmInit', 'vmRd', 'vmWr', 'vmGo']) if (globals.has(n) || lists.has(n) || funcs.has(n)) throw new Error('cold: the name ' + n + ' is taken');
    const walk = (n, fn, up) => { if (!n || typeof n !== 'object') return; if (Array.isArray(n)) { for (const x of n) walk(x, fn, up); return; } if (typeof n.type === 'string') { if (fn(n, up) === false) return; up = n; } for (const k in n) if (n[k] && typeof n[k] === 'object') walk(n[k], fn, up); };
    const all = [...funcs.values(), ...handlers], inner = (f) => f.node.body;
    for (const f of all) walk(inner(f), (n) => { if (n.type === 'VariableDeclaration') for (const d of n.declarations) f.vars.add(d.id.name); });
    // ---- who uses what, who calls whom
    for (const f of all) {
        f.uses = new Set(); f.calls = new Set(); f.writes = false; f.blocks = new Set();
        walk(inner(f), (n, up) => {
            if (n.type === 'Identifier') { if (up?.type === 'MemberExpression' && up.property === n && !up.computed) return; if (up?.type === 'CallExpression' && up.callee === n) { (funcs.has(n.name) ? f.calls : f.blocks).add(n.name); return; } if (!f.vars.has(n.name)) f.uses.add(n.name); }
            if (n.type === 'AssignmentExpression' || n.type === 'UpdateExpression') { const t = n.left ?? n.argument; if (t.type !== 'Identifier' || !f.vars.has(t.name)) f.writes = true; }
            if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && n.callee.object.name !== 'Math' && n.callee.property.name !== 'includes') f.writes = true;
        });
    }
    const reach = (n, s = new Set()) => { for (const c of funcs.get(n).calls) if (!s.has(c)) { s.add(c); reach(c, s); } return s; };
    for (const f of funcs.values()) f.reach = reach(f.name);
    for (const f of funcs.values()) { f.looks = [f.name, ...f.reach].every((n) => { const g = funcs.get(n); return !g.writes && [...g.blocks].every((b) => LOOKS.has(b)); }); }
    // (what the card runs stays as it is)
    for (const f of funcs.values()) if (/^\$GPU/.test(f.name)) for (const n of [f.name, ...f.reach]) cold.delete(n);
    for (const n of cold) { const f = funcs.get(n); if (f.reach.has(n)) throw new Error(`cold: ${n} comes to itself again`); for (const m of [n, ...f.reach]) for (const b of funcs.get(m).blocks) if (WAITS.has(b)) throw new Error(`cold: ${n} waits (${b} in ${m})`); for (const m of [n, ...f.reach]) walk(inner(funcs.get(m)), (x) => { if (x.type === 'ForStatement' && !x.test) throw new Error(`cold: ${n} waits (a loop in ${m})`); }); }
    const outside = new Set(keep); for (const f of all) if (!cold.has(f.name)) for (const u of f.uses) outside.add(u);
    // (asked whether something is in them, or something is put in between: these stay)
    const asks = new Set(); for (const f of all) walk(inner(f), (n) => { if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && ['includes', 'insertAt'].includes(n.callee.property.name)) asks.add(n.callee.object.name); });
    const written = new Set(), grows = new Set(); for (const f of all) walk(inner(f), (n) => { if (n.type === 'AssignmentExpression' || n.type === 'UpdateExpression') { const t = n.left ?? n.argument; if (t.type === 'MemberExpression') written.add(t.object.name); else if (lists.has(t.name) && !f.vars.has(t.name)) { written.add(t.name); grows.add(t.name); } } if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && ['push', 'removeAt', 'insertAt'].includes(n.callee.property.name)) { written.add(n.callee.object.name); grows.add(n.callee.object.name); } });
    // ---- which variables, lists, parameters, results are texts
    const T = new Set(); for (const g of globals.values()) if (typeof g.init === 'string') T.add('g ' + g.name); for (const l of lists.values()) if (l.init.some((v) => typeof v === 'string')) T.add('l ' + l.name);
    const isText = (n, f) => {
        switch (n.type) {
            case 'Literal': return typeof n.value === 'string'; case 'TemplateLiteral': return true;
            case 'Identifier': return f.vars.has(n.name) ? T.has(`v ${f.name} ${n.name}`) : n.name in consts ? typeof consts[n.name] === 'string' : T.has('g ' + n.name);
            case 'MemberExpression': return n.computed && T.has('l ' + n.object.name);
            case 'ConditionalExpression': return isText(n.consequent, f) || isText(n.alternate, f);
            case 'CallExpression': return n.callee.type === 'Identifier' && (funcs.has(n.callee.name) ? T.has('r ' + n.callee.name) : TEXTS.has(n.callee.name));
        } return false;
    };
    for (let was = -1; was !== T.size;) {
        was = T.size;
        for (const f of all) { walk(inner(f), (n) => {
            if (n.type === 'VariableDeclarator' && n.init && isText(n.init, f)) T.add(`v ${f.name} ${n.id.name}`);
            if (n.type === 'AssignmentExpression' && n.right.type !== 'ArrayExpression' && isText(n.right, f)) T.add(n.left.type === 'MemberExpression' ? 'l ' + n.left.object.name : f.vars.has(n.left.name) ? `v ${f.name} ${n.left.name}` : 'g ' + n.left.name);
            if (n.type === 'CallExpression') { if (n.callee.type === 'MemberExpression' && n.callee.property.name === 'push' && isText(n.arguments[0], f)) T.add('l ' + n.callee.object.name); if (funcs.has(n.callee.name)) n.arguments.forEach((a, i) => { if (isText(a, f)) T.add(`v ${n.callee.name} ${funcs.get(n.callee.name).params[i]}`); }); }
        }); if (f.value && isText(f.value, f)) T.add('r ' + f.name); }
    }
    // ---- places in the memory: found when all are known
    const num = new Map(), mine = new Map(), textAt = new Map(), texts = [], cells = { fn: 0, list: [] };
    const N = (v) => { if (!num.has(v)) num.set(v, { num: v }); return num.get(v); };
    const S = (t) => { if (!textAt.has(t)) { texts.push(t); textAt.set(t, texts.length); } return textAt.get(t); };
    const X = Array.from({ length: NX }, (_, i) => ({ x: i })), cell = (o = {}) => { const c = { ...o }; cells.list.push(c); return c; };
    // (and what is kept or shared has to stay where its name is found: AT_, RT_)
    const own = (n) => !outside.has(n) && !n.startsWith('$') && !/^(AT|RT)_/.test(n);
    // a list only this code uses: numbers in vmS, texts nobody changes in vmT (these may be used elsewhere as well)
    const region = (n) => {
        if (mine.has(n)) return mine.get(n); const l = lists.get(n), text = T.has('l ' + n); let r = null;
        if (text ? !written.has(n) && l.init.every((v) => typeof v === 'string' || typeof v === 'number') && (own(n) || l.init.reduce((a, v) => a + String(v).length, 0) < 1500) : own(n) && !grows.has(n) && l.init.length > 0 && l.init.every((v) => typeof v === 'number')) {
            if (text) { r = { text: true, base: texts.length }; for (const v of l.init) texts.push(String(v)); } else r = { list: n, init: l.init, base: null };
        } else if (!text && own(n) && grows.has(n) && !l.init.length && !asks.has(n) && (rooms[n] ?? 16) > 0) r = { list: n, init: Array(rooms[n] ?? 16).fill(0), room: rooms[n] ?? 16, len: { glob: 'LEN ' + n }, base: null };
        mine.set(n, r); return r;
    };
    const globalCell = (n) => { if (mine.has(n)) return mine.get(n); const c = own(n) && !T.has('g ' + n) ? { glob: n, init: globals.get(n).init } : null; mine.set(n, c); return c; };
    // ---- the instructions
    const code = [], leaves = new Map(); let F = null, depth = 0, loops = [];
    const put = (o, a = null, b = null, c = null) => { code.push({ o, a, b, c, f: F?.name }); };
    const leaf = (key, kind, text) => { if (!leaves.has(key)) leaves.set(key, { key, kind, text, w: 0 }); leaves.get(key).w += 4 ** Math.min(3, loops.length); return key; };
    const label = () => ({ label: -1 }), here = (l) => { l.label = code.length; };
    const temp = () => { const i = depth++; F.temps ??= []; return F.temps[i] ??= cell({ temp: F.name }); };
    for (const n of cold) { const f = funcs.get(n); f.cells = new Map(); f.entry = label(); if (f.value) f.res = cell({ res: n }); }
    const local = (n) => { if (!F.cells.has(n)) F.cells.set(n, cell({ v: n, fn: F.name })); return F.cells.get(n); };
    // does looking at n change anything, or can what n says change on the way?
    const calls = (n) => { let r = false; walk(n, (x) => { if (x.type === 'CallExpression') { if (x.callee.type === 'MemberExpression') { if (x.callee.object.name !== 'Math' && x.callee.property.name !== 'includes') r = true; } else if (funcs.has(x.callee.name) ? !funcs.get(x.callee.name).looks : !LOOKS.has(x.callee.name)) r = true; } }); return r; };
    const may = (n, g) => { let r = false; walk(n, (x) => { if (x.type === 'CallExpression' && funcs.has(x.callee.name)) { const c = funcs.get(x.callee.name); if (c.name === g || c.reach.has(g)) r = true; } }); return r; };
    // the values of several expressions, in their order; ones that a later one could change are kept apart
    const several = (l, as) => l.map((n, i) => { const c = as?.[i] ? as[i](n) : expr(n), late = l.slice(i + 1).some(calls); if (late && c.glob) { const t = temp(); put('MOV', t, c); return t; } return c; });
    // (a place in a list: what is constant about it)
    const place = (n) => { const v = constant(n, F); if (typeof v === 'number') return [null, v]; if (n.type === 'BinaryExpression' && (n.operator === '+' || n.operator === '-')) { const b = constant(n.right, F), a = constant(n.left, F); if (typeof b === 'number') { const [e, k] = place(n.left); return [e, k + (n.operator === '+' ? b : -b)]; } if (typeof a === 'number' && n.operator === '+') { const [e, k] = place(n.right); return [e, k + a]; } } return [n, 0]; };
    // -> [cell, cell]: their sum is the place
    const where = (n) => { const [e, k] = place(n); if (!e) return [N(k), N(0)]; if (k === 0 && e.type === 'BinaryExpression' && e.operator === '+' && !isText(e.left, F)) return several([e.left, e.right]); return [expr(e), N(k)]; };
    const number = (n, to) => { if (!isText(n, F)) return expr(n, to); const t = to ?? temp(); put('T2N', t, expr(n)); return t; };
    const text = (n) => { if (isText(n, F)) return expr(n); const v = constant(n, F); if (v !== undefined) return N(S(String(v))); const t = temp(); put('N2T', t, expr(n)); return t; };
    const into = (c, to) => { if (!to || to === c) return c; put('MOV', to, c); return to; };
    /** The value of n: where it is. `to`: it has to be there. */
    function expr(n, to) {
        const v = constant(n, F); if (typeof v === 'number') return into(N(v), to); if (typeof v === 'string') return into(N(S(v)), to);
        switch (n.type) {
            case 'Identifier': {
                if (F.vars.has(n.name)) return into(local(n.name), to); if (!globals.has(n.name)) bad(n, 'unknown name');
                const g = globalCell(n.name); if (g) return into(g, to); const t = to ?? temp();
                if (T.has('g ' + n.name)) put(leaf('GT ' + n.name, 'r', `vmT.push(${n.name}); r = vmT.length;`), t); else put(leaf('G ' + n.name, 'r', `r = ${n.name};`), t); return t;
            }
            case 'UnaryExpression': { if (n.operator === '!') return yes(n, to); const c = number(n.argument), t = to ?? temp(); put('SUB', t, N(0), c); return t; }
            case 'BinaryExpression': {
                if (CMP.has(n.operator)) return yes(n, to); const d = depth, [a, b] = several([n.left, n.right], [number, number]); depth = d; const t = to ?? temp();
                if (n.operator === '%') put(leaf('mod', 'r', 'r = mod(x, y);'), t, a, b); else { if (!OPS[n.operator]) bad(n, 'operator'); put(OPS[n.operator], t, a, b); } return t;
            }
            case 'LogicalExpression': return yes(n, to);
            case 'ConditionalExpression': { const t = to ?? temp(), no = label(), end = label(), tx = isText(n, F), one = tx ? (m) => into(text(m), t) : (m) => expr(m, t); jump(n.test, false, no); one(n.consequent); put('JMP', end); here(no); one(n.alternate); here(end); return t; }
            case 'MemberExpression': {
                const l = n.object.name; if (!lists.has(l)) bad(n, 'unknown list');
                if (!n.computed) { const t = to ?? temp(), r = region(l); if (r?.room) return into(r.len, to); if (r) return into(N(lists.get(l).init.length), to); put(leaf('LEN ' + l, 'r', `r = ${l}.length;`), t); return t; }
                const r = region(l), d = depth;
                if (r?.text) { const [e, k] = place(n.property); if (!e) return into(N(r.base + k), to); const c = expr(e); depth = d; const t = to ?? temp(); put('ADD', t, N(r.base + k), c); return t; }
                if (r) { const [e, k] = place(n.property), c = e ? expr(e) : N(k); depth = d; const t = to ?? temp(); put('LDX', t, { base: r, k: e ? k : 0 }, c); return t; }
                const [a, b] = where(n.property); depth = d; const t = to ?? temp();
                if (T.has('l ' + l)) put(leaf('LT ' + l, 'r', `vmT.push(${l}[i]); r = vmT.length;`), t, a, b); else put(leaf('L ' + l, 'r', `r = ${l}[i];`), t, a, b); return t;
            }
            case 'CallExpression': return call(n, to, true);
        }
        bad(n, 'expression ' + n.type);
    }
    // 1 or 0
    function yes(n, to) { const t = temp(), end = label(); put('MOV', t, N(1)); jump(n, true, end); put('MOV', t, N(0)); here(end); return into(t, to); }
    /** Goes to l when n is as `when` says. */
    function jump(n, when, l) {
        const d = depth;
        if (n.type === 'UnaryExpression' && n.operator === '!') return jump(n.argument, !when, l);
        if (n.type === 'LogicalExpression') {
            if (calls(n.right)) { const a = yes(n.left), b = yes(n.right), t = temp(); if (n.operator === '&&') put('MUL', t, a, b); else put('ADD', t, a, b); put(when ? 'JNE' : 'JEQ', l, t, N(0)); depth = d; return; }
            if ((n.operator === '&&') === !when) { jump(n.left, when, l); jump(n.right, when, l); } else { const by = label(); jump(n.left, !when, by); jump(n.right, when, l); here(by); }
            return;
        }
        if (n.type === 'BinaryExpression' && CMP.has(n.operator)) {
            let o = n.operator.replace('===', '==').replace('!==', '!='); if (o === '!==') o = '!=';
            const tx = isText(n.left, F) || isText(n.right, F); if (tx && !['==', '!='].includes(o)) bad(n, 'texts compared');
            const [a, b] = several([n.left, n.right], tx ? [text, text] : null); depth = d;
            if (o === '==' || o === '!=') { const eq = (o === '==') === when; put(tx ? (eq ? 'JTE' : 'JTN') : eq ? 'JEQ' : 'JNE', l, a, b); return; }
            if (!when) o = { '<': '>=', '<=': '>', '>': '<=', '>=': '<' }[o];
            if (o === '<') put('JLT', l, a, b); if (o === '<=') put('JLE', l, a, b); if (o === '>') put('JLT', l, b, a); if (o === '>=') put('JLE', l, b, a); return;
        }
        const c = expr(n); depth = d; put(when ? 'JNE' : 'JEQ', l, c, N(0));
    }
    function call(n, to, asked) {
        const c = n.callee, args = n.arguments, d = depth;
        if (c.type === 'MemberExpression') {
            const o = c.object.name, m = c.property.name;
            if (o === 'Math') {
                if (m === 'min' || m === 'max') { const t = temp(); expr(args[0], t); for (const a of args.slice(1)) { const e = expr(a), skip = label(); if (m === 'min') put('JLE', skip, t, e); else put('JLE', skip, e, t); put('MOV', t, e); here(skip); } return into(t, to); }
                const a = number(args[0]); depth = d; const t = to ?? temp(); put(leaf('Math.' + m, 'r', `r = Math.${m}(x);`), t, a); return t;
            }
            if (!lists.has(o)) bad(n, 'unknown list'); const tx = T.has('l ' + o);
            const rm = tx ? null : region(o); if (rm?.room) { const a = expr(args[0]); depth = d; if (m === 'push') put('PSH', { base: rm, k: 0 }, a, N(rm.room)); else if (m === 'removeAt') put('CUT', { base: rm, k: 0 }, a); else bad(n, 'list ' + m); return null; }
            if (m === 'push') { const a = tx ? text(args[0]) : expr(args[0]); depth = d; put(leaf('PUSH ' + o, 'w', `${o}.push(${tx ? 'vmT[x]' : 'x'});`), null, a); return null; }
            if (m === 'removeAt') { const a = expr(args[0]); depth = d; put(leaf('CUT ' + o, 'w', `${o}.removeAt(x);`), null, a); return null; }
            if (m === 'includes') { const a = tx ? text(args[0]) : expr(args[0]); depth = d; const t = to ?? temp(); put(leaf('HAS ' + o, 'r', `if (${o}.includes(${tx ? 'vmT[x]' : 'x'})) r = 1;`), t, a); return t; }
            bad(n, 'list ' + m);
        }
        const f = funcs.get(c.name);
        if (f && cold.has(f.name)) {
            if (args.length !== f.params.length) bad(n, 'arguments'); if (asked && !f.value) bad(n, 'no value');
            const at = f.params.map((p) => { if (!f.cells.has(p)) f.cells.set(p, cell({ v: p, fn: f.name })); return f.cells.get(p); }), tx = (i) => T.has(`v ${f.name} ${f.params[i]}`), one = (i, to) => (tx(i) ? into(text(args[i]), to) : expr(args[i], to));
            if (args.slice(1).some((a) => may(a, f.name) || calls(a))) { const l = args.map((a, i) => { const t = temp(); one(i, t); return t; }); l.forEach((t, i) => put('MOV', at[i], t)); } else args.forEach((a, i) => one(i, at[i]));
            depth = d; put('CALL', f.entry); if (!asked) return null; const t = to ?? temp(); put('MOV', t, f.res); return t;
        }
        if (f && args.length !== f.params.length) bad(n, 'arguments');
        if (c.name === 'str') { let a = null; args.forEach((e, i) => { const v = constant(e, F), tx = isText(e, F) || v !== undefined; if (i === 0) { a = text(e); return; } const b = tx ? text(e) : expr(e), t = temp(); put(tx ? 'CAT' : 'CTN', t, a, b); a = t; }); depth = d; const t = to ?? temp(); return into(a, t); }
        if (c.name === 'bool') return expr(args[0], to);
        if (UNARY.has(c.name)) { const a = number(args[0]); depth = d; const t = to ?? temp(); put(leaf(c.name, 'r', `r = ${c.name}(x);`), t, a); return t; }
        // a function made of blocks, or a block: two arguments are x and y; a third of a statement z; the others wait in the first places of the memory
        const fixed = c.name === 'key' ? [String(value(args[0]))] : null, says = asked || TEXTS.has(c.name), tx = args.map((a) => isText(a, F)), gives = f ? T.has('r ' + f.name) : TEXTS.has(c.name);
        if (f && asked && !f.value) bad(n, 'no value');
        const got = fixed ? [] : several(args), first = says ? 2 : 3, names2 = says ? ['x', 'y'] : ['x', 'y', 'z']; got.slice(first).forEach((g, i) => put('MOV', X[i], g));
        const pass = fixed ?? got.map((_, i) => { const p = i < first ? names2[i] : `vmS[${i - first + 1}]`; return tx[i] ? `vmT[${p}]` : p; }), key = `${c.name}(${pass.join(', ')})`, sig = `${says ? 'V' : 'S'} ${key}`; if (got.length - first > NX) bad(n, 'too many arguments'); depth = d;
        if (!says) { put(leaf(sig, 'w', key + ';'), got[2] ?? null, got[0] ?? null, got[1] ?? null); return null; }
        const t = to ?? temp(), bool = ['key', 'mouseDown'].includes(c.name); put(leaf(sig, 'r', bool ? `if (${key}) r = 1;` : gives ? `vmT.push(${key}); r = vmT.length;` : `r = ${key};`), t, got[0] ?? null, got[1] ?? null); return t;
    }
    function store(target, val) {
        // (val(to): works the value out, there if `to` is given)
        if (target.type === 'Identifier') {
            const nm = target.name; if (F.vars.has(nm)) { val(local(nm), T.has(`v ${F.name} ${nm}`)); return; } if (!globals.has(nm)) bad(target, 'unknown name');
            const g = globalCell(nm); if (g) { val(g, false); return; } const tx = T.has('g ' + nm), c = val(null, tx); put(leaf('SG ' + nm, 'w', `${nm} = ${tx ? 'vmT[x]' : 'x'};`), null, c); return;
        }
        bad(target, 'target');
    }
    const assign = (e) => {
        const up = e.type === 'UpdateExpression', t = up ? e.argument : e.left, o = up ? (e.operator === '++' ? '+' : '-') : e.operator === '=' ? null : e.operator[0], right = up ? null : e.right;
        if (!o && right.type === 'ArrayExpression') { if (right.elements.length || !lists.has(t.name)) bad(e, 'a list'); if (region(t.name)?.room) { put('MOV', region(t.name).len, N(0)); return; } if (region(t.name)) bad(e, 'a list kept in the memory is emptied'); put(leaf('CLEAR ' + t.name, 'w', `${t.name} = [];`)); return; }
        const add = up ? N(1) : null;
        if (t.type === 'Identifier') { store(t, (to, tx) => { if (!o) return tx ? into(text(right), to) : number(right, to); /* (`a += b` works b out first) */ const late = o === '+' && right && calls(right), w = late ? number(right) : null, cur = expr(t), v = w ?? add ?? number(right), r = to ?? temp(); put(OPS[o], r, cur, v); return r; }); return; }
        const l = t.object.name; if (!lists.has(l)) bad(t, 'unknown list'); const tx = T.has('l ' + l), r = region(l);
        if (r?.text) bad(e, 'a constant list');
        const give = (load) => { if (!o) return tx ? text(right) : number(right); const cur = temp(); load(cur); const v = add ?? number(right), q = temp(); put(OPS[o], q, cur, v); return q; };
        // (the value first if working it out does something: the place is read when the block runs, after its value... both are only looked at here)
        if (r) { const [p, k] = place(t.property), c = p ? expr(p) : N(k), kk = p ? k : 0, v = give((q) => put('LDX', q, { base: r, k: kk }, c)); put('STX', { base: r, k: kk }, c, v); return; }
        let [a, b] = where(t.property); if (right && calls(right)) [a, b] = [a, b].map((c) => { if (!c.glob) return c; const q = temp(); put('MOV', q, c); return q; }); const v = give((q) => put(leaf('L ' + l, 'r', `r = ${l}[i];`), q, a, b)); put(leaf((tx ? 'ST ' : 'S ') + l, 'w', `${l}[i] = ${tx ? 'vmT[y]' : 'y'};`), b, a, v);
    };
    const body = (s) => (s.type === 'BlockStatement' ? s.body : [s]).forEach(stmt);
    function stmt(s) {
        depth = 0;
        switch (s.type) {
            case 'VariableDeclaration': for (const d of s.declarations) { const c = local(d.id.name), tx = T.has(`v ${F.name} ${d.id.name}`); depth = 0; if (!d.init) put('MOV', c, tx ? N(S('0')) : N(0)); else if (tx) into(text(d.init), c); else number(d.init, c); } return;
            case 'ExpressionStatement': { const e = s.expression; if (e.type === 'CallExpression') call(e, null, false); else if (e.type === 'AssignmentExpression' || e.type === 'UpdateExpression') assign(e); else bad(s, 'statement'); return; }
            case 'IfStatement': { const no = label(), end = label(); jump(s.test, false, no); body(s.consequent); if (s.alternate) { put('JMP', end); here(no); body(s.alternate); } else here(no); here(end); return; }
            case 'WhileStatement': loop(s.test, () => body(s.body)); return;
            case 'ForStatement': if (!s.test) bad(s, 'a loop that waits'); if (s.init) { if (s.init.type === 'VariableDeclaration') stmt(s.init); else assign(s.init); } loop(s.test, () => { body(s.body); if (s.update) { depth = 0; assign(s.update); } }); return;
            case 'BreakStatement': put('JMP', loops.at(-1)); return;
            case 'BlockStatement': body(s); return; case 'EmptyStatement': return;
        }
        bad(s, 'statement ' + s.type);
    }
    function loop(test, inside) { const again = label(), ask = label(), end = label(); loops.push(end); put('JMP', ask); here(again); inside(); here(ask); depth = 0; jump(test, true, again); here(end); loops.pop(); }
    // (address 0 is no instruction)
    const nativeCalls = new Map(); for (const f of all) if (!cold.has(f.name)) walk(inner(f), (n, up) => { if (n.type === 'CallExpression' && cold.has(n.callee.name)) { const o = nativeCalls.get(n.callee.name) ?? { v: false, enter: label() }; if (up?.type !== 'ExpressionStatement') o.v = true; nativeCalls.set(n.callee.name, o); } });
    for (const n of cold) { F = funcs.get(n); loops = []; here(F.entry); F.from = code.length; for (const p of F.params) local(p); const b = F.node.body.body; for (const s of F.value ? b.slice(0, -1) : b) stmt(s); if (F.value) { depth = 0; if (T.has('r ' + n)) into(text(F.value), F.res); else number(F.value, F.res); } put('RET'); F.size = code.length - F.from; }
    for (const [n, o] of nativeCalls) { F = funcs.get(n); here(o.enter); F.params.forEach((p, i) => put('MOV', local(p), X[i])); put('CALL', F.entry); if (o.v) { if (T.has('r ' + n)) throw new Error('cold: a text comes back from ' + n); put('MOV', X[0], F.res); } put('RET'); }
    F = null;
    // ---- where everything lies: the first NX places, constants, variables, what begins at 0, then the lists, the long ones last (an instruction has two letters for a place: the last list may reach beyond them, only its beginning may not)
    let size = 0; const image = [], give = (c, v) => { c.addr = ++size; image.push(v); }; for (const c of X) give(c, 0);
    const usedNum = new Set(); for (const i of code) for (const c of [i.a, i.b, i.c]) if (c && 'num' in c) usedNum.add(c); if (!num.has(0)) N(0); usedNum.add(num.get(0)); for (const c of usedNum) give(c, c.num);
    const gl = [...mine.entries()].filter(([, c]) => c && !c.text), map = {}; for (const [n, c] of gl) if (c.glob) { give(c, c.init); map[n] = c.addr; } for (const c of cells.list) give(c, 0); for (const [n, c] of gl.filter(([, c]) => c.list).sort((a, b) => a[1].init.length - b[1].init.length)) { if (c.room) { size++; image.push(0); c.len.addr = size; } c.base = size; for (const v of c.init) { image.push(v); size++; } map[n] = [c.base, c.init.length, ...(c.room ? [1] : [])]; } for (const [n, c] of mine) if (c?.text) map[n] = ['t', c.base, lists.get(n).init.length];
    // (COLD_MAP=1: where the lists lie and how long they are; the last one has to begin before R * R)
    if (process.env.COLD_MAP) console.log('cold memory', size, 'limit for a beginning', R * R, Object.entries(map).filter(([, v]) => Array.isArray(v) && v[0] !== 't').map(([n, v]) => n + ' ' + v[0] + '+' + v[1]).slice(-60).join(', '));
    while (image.length && image.at(-1) === 0) image.pop(); const pic = pressed(image, alphabet, letters);
    // ---- the numbers of the instructions: those that leave something in cell a, then the others; the most used ones are found first
    const CORE = { MOV: 'r = x;', ADD: 'r = x + y;', SUB: 'r = x - y;', MUL: 'r = x * y;', DIV: 'r = x / y;', LDX: 'r = vmS[vmC[p - 2] + y];', CAT: 'vmT.push(str(vmT[x], vmT[y])); r = vmT.length;', CTN: 'vmT.push(str(vmT[x], y)); r = vmT.length;', N2T: 'vmT.push(x); r = vmT.length;', T2N: 'r = vmT[x] * 1;' };
    const DOES = { JMP: 'p = a;', JLT: 'if (x < y) p = a;', JLE: 'if (x <= y) p = a;', JEQ: 'if (x == y) p = a;', JNE: 'if (x != y) p = a;', JTE: 'if (vmT[x] == vmT[y]) p = a;', JTN: 'if (vmT[x] != vmT[y]) p = a;', STX: 'vmS[a + x] = y;', PSH: 'if (vmS[a] < y) { vmS[a] += 1; vmS[a + vmS[a]] = x; }', CUT: 'while (x < vmS[a]) { vmS[a + x] = vmS[a + x + 1]; x += 1; } vmS[a] += -1;', CALL: 'vmD += 1; vmR[vmD] = p; p = a;', RET: 'if (vmD == d) p = 0; else { p = vmR[vmD]; vmD += -1; }' };
    const weight = {}; for (const i of code) weight[i.o] = (weight[i.o] ?? 0) + 1; const by = (a, b) => (weight[b[0]] ?? 0) - (weight[a[0]] ?? 0), used = (o) => Object.entries(o).filter(([k]) => weight[k]).sort(by);
    // (a leaf that is a sum, a root ..: with the machine's own ones)
    const small = [...leaves.values()].filter((l) => l.kind === 'r' && /^r = (Math\.\w+|\w+)\((x|x, y)\);$/.test(l.text) && !funcs.has(l.key.split(/[ (]/)[1])), rest = [...leaves.values()].filter((l) => !small.includes(l));
    const g1 = [...used(CORE), ...small.map((l) => [l.key, l.text])].sort(by), g2 = rest.filter((l) => l.kind === 'r').map((l) => [l.key, l.text]).sort(by), g3 = used(DOES), g4 = rest.filter((l) => l.kind === 'w').map((l) => [l.key, l.text]).sort(by);
    const op = {}; [...g1, ...g2, ...g3, ...g4].forEach(([k], i) => { op[k] = i; });
    const tree = (l) => { if (l.length === 1) return l[0][1]; const total = l.reduce((a, [k]) => a + (weight[k] ?? 0) + 0.5, 0); let s = 0, m = 0; while (m < l.length - 1 && (m === 0 || s + (weight[l[m][0]] ?? 0) / 2 < total / 2)) { s += (weight[l[m][0]] ?? 0) + 0.5; m++; } return `if (o < ${op[l[m][0]]}) { ${tree(l.slice(0, m))} } else { ${tree(l.slice(m))} }`; };
    const T2 = g1.length + g2.length, T3 = T2 + g3.length;
    // ---- the code as numbers, then as a text
    const zero = num.get(0).addr, addr = (c, i) => { if (c === null) return zero; if ('label' in c) return c.label * 4 + 1; if ('base' in c) return c.base.base + c.k; if (!c.addr) throw new Error('cold: a place without address in ' + i.f + ' ' + i.o); return c.addr; };
    const words = []; for (const i of code) words.push(op[i.o], addr(i.a, i), addr(i.b, i), addr(i.c, i)); const digits = (v, n) => { if (!(v >= 0 && v < R ** n && Number.isInteger(v))) throw new Error('cold: ' + v + ' does not fit'); let s = ''; for (let k = 0; k < n; k++) { s = alphabet[v % R] + s; v = Math.floor(v / R); } return s; };
    const whole = words.map((v, i) => digits(v, FIELD[i % 4])).join(''), part = Math.floor(letters / 9) * 9, VCT = []; for (let i = 0; i < whole.length; i += part) VCT.push(whole.slice(i, i + part));
    // ---- the program without the cold functions; the calls of them that stay
    const sig = new Map(), says = (n, f, up) => { const g = funcs.get(n.callee.name), o = nativeCalls.get(g.name), v = up?.type !== 'ExpressionStatement', s = g.params.map((p) => (T.has(`v ${g.name} ${p}`) ? 't' : 'n')).join(''), nm = !v && !s ? 'vmGo' : `vm${v ? 'V' : 'S'}${s}`; if (nm !== 'vmGo') sig.set(nm, { v, s }); return `${nm}(${[o.enter.label * 4 + 1, ...n.arguments.map((a) => again(a, f))].join(', ')})`; };
    function again(node, f, upper) { const cuts = []; const go = (n, up) => { if (!n || typeof n !== 'object') return; if (Array.isArray(n)) { n.forEach((x) => go(x, up)); return; } if (n.type === 'CallExpression' && cold.has(n.callee.name)) { cuts.push([n.start, n.end, says(n, f, up)]); return; } for (const k in n) if (n[k] && typeof n[k] === 'object') go(n[k], typeof n.type === 'string' ? n : up); }; go(node, upper); let s = '', p = node.start; for (const [a, b, t] of cuts.sort((q, w) => q[0] - w[0])) { s += src.slice(p, a) + t; p = b; } return s + src.slice(p, node.end); }
    const usedBy = (n) => (outside.has(n) || n.startsWith('$') || [...leaves.values()].some((l) => new RegExp(`(^|[^\\w$])${n.replace(/\$/g, '\\$')}([^\\w$]|$)`).test(l.text))), out = [];
    for (const s of ast.body) {
        if (s.type === 'FunctionDeclaration') { if (!cold.has(s.id.name)) out.push(again(s, s)); }
        else if (s.type === 'VariableDeclaration' && s.kind !== 'const') { const l = s.declarations.filter((d) => usedBy(d.id.name)); if (l.length) out.push(`let ${l.map((d) => src.slice(d.start, d.end)).join(', ')};`); }
        else if (s.type === 'ExpressionStatement' && s.expression.callee?.name === 'on' && s.expression.arguments[0].value === 'start') { const t = again(s, s), at = t.indexOf('{') + 1; out.push(t.slice(0, at) + ' vmInit(); ' + t.slice(at)); }
        else out.push(again(s, s));
    }
    const J = JSON.stringify, arr = (l) => `[${l.map((v) => (typeof v === 'number' ? String(+v.toPrecision(15)) : J(v))).join(', ')}]`; if (texts.length > 5000) throw new Error('cold: a list has more than 5000 items');
    out.push(`let vmX = ${arr(VCT)}, vmK = ${arr(pic)}, vmT = ${arr(texts)}, vmC = [], vmS = [], vmR = [], vmD = 0, vmN = 0;`, profile ? 'let vmP = [];' : '',
        // (one text after the other, 9 letters an instruction: 2, 3, 2, 2)
        `function vmInit() { let i = 1, j = 0, n = 0, v = 0, k = 0, e = 0, g = 0, h = 0; while (i <= vmX.length) { n = strlen(vmX[i]); j = 0; while (j < n) { j++; k = mod(k, 9) + 1; v = v * ${R} + indexOf(PKA, charAt(vmX[i], j)) - 1; if (k == 2 || k == 5 || k == 7 || k == 9) { vmC.push(v); v = 0; } } i++; } i = 1; while (i <= vmK.length) { n = strlen(vmK[i]); j = 0; while (j < n) { j++; h = indexOf(PKA, charAt(vmK[i], j)) - 1; e = Math.floor(h / 8); g = mod(h, 8); if (h >= 80) { j++; e = indexOf(PKA, charAt(vmK[i], j)) - 1; j++; g = indexOf(PKA, charAt(vmK[i], j)) - 1; } if (h == 81) { v = e * ${R} + g; while (v > 0) { v += -1; vmS.push(0); } } else { k = mod(g, 4) + 1; if (h == 80) k = mod(g, 40) + 1; v = 0; while (k > 0) { k += -1; j++; v = v * ${R} + indexOf(PKA, charAt(vmK[i], j)) - 1; } if (h == 80) { if (g >= 40) v = 0 - v; } else if (g >= 4) v = 0 - v; k = 1; while (e > 0) { e += -1; k = k * 10; } vmS.push(v / k); } } i++; } while (vmS.length < ${size}) vmS.push(0); while (vmR.length < 40) vmR.push(0); }`,
        `function vmRd(ao, ax, ay) { let o = ao * 1, x = ax * 1, y = ay * 1, i = x + y, r = 0; ${g2.length ? tree(g2) : ''} return r; }`,
        `function vmWr(ao, az, ax, ay) { let o = ao * 1, x = ax * 1, y = ay * 1, z = az * 1, i = x + z; ${g4.length ? tree(g4) : ''} }`,
        `function vmGo(ae) { let p = ae * 1, o = 0, a = 0, x = 0, y = 0, r = 0, d = vmD * 1; vmN += 1; while (p > 0) { o = vmC[p]; a = vmC[p + 1]; x = vmS[vmC[p + 2]]; y = vmS[vmC[p + 3]]; ${profile ? 'while (vmP.length < vmC.length) vmP.push(0); vmP[p] += 1; ' : ''}p += 4; if (o < ${T2}) { if (o < ${g1.length}) { ${tree(g1)} } else r = vmRd(o, x, y); vmS[a] = r * 1; } else if (o < ${T3}) { ${tree(g3)} } else vmWr(o, vmS[a], x, y); } vmN += -1; if (vmN == 0) { while (vmT.length > ${texts.length}) vmT.removeAt(vmT.length); } }`,
        ...[...sig].map(([nm, { v, s }]) => { const a = [...s].map((_, i) => 'a' + (i + 1)); return `function ${nm}(${['ae', ...a].join(', ')}) { ${[...s].map((t, i) => (t === 't' ? `vmT.push(a${i + 1}); vmS[${i + 1}] = vmT.length;` : `vmS[${i + 1}] = a${i + 1} * 1;`)).join(' ')} vmGo(ae); ${v ? 'return vmS[1];' : ''} }`; }));
    const fns = [...cold].map((n) => { const f = funcs.get(n); return { name: n, from: f.from * 4 + 1, size: f.size }; });
    return { src: out.filter(Boolean).join('\n'), map, fns, stats: { cold: cold.size, instructions: code.length, letters: whole.length, memory: size, constants: usedNum.size, texts: texts.length, reads: g2.length, writes: g4.length, own: Object.keys(map).length }, listing: () => code.map((i, k) => `${k * 4 + 1} ${i.f} ${i.o} ${[i.a, i.b, i.c].map((c) => (c === null ? '-' : 'num' in c ? '#' + c.num : 'label' in c ? '@' + (c.label * 4 + 1) : c.v ?? c.glob ?? (c.base ? `${c.base.list}+${c.k}` : c.temp ? 't' + c.addr : c.res ? 'res' : 'X' + c.x))).join(' ')}`) };
}
