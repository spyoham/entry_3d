// The town is made when the work is built, not when it starts.
//
// The functions that make it (genCity in scene.js and all it calls, and gen/*.js, which are plain
// JavaScript) are run here, in Node; what they leave in the lists and variables of the work is what the
// work starts with. The functions that nothing but the making needs are then left out of the work:
// thousands of blocks less, and the town can be as large and as varied as one likes for some 30
// letters a primitive (build.mjs packs the lists into texts).
//
//   bake(src, gen, given)  src: the work's sources with their macros expanded; gen: the text of gen/*.js;
//                       given: lists that are known already (the meshes', the tone table's)
//                       -> { lists, vars }: every list and variable that genAll() has changed
//   putBaked(src, b)    the sources with those as the start values (the lists' declarations taken out:
//                       they go to packLists), and without the functions the work never calls
import { createRequire } from 'node:module';
const require = createRequire(new URL('../../entry-vibe-coding/package.json', import.meta.url));
const acorn = require('acorn');

const parse = (src) => acorn.parse(src, { ecmaVersion: 2022, sourceType: 'script' });
function walk(node, fn) {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) { for (const x of node) walk(x, fn); return; }
    if (typeof node.type === 'string') fn(node);
    for (const k in node) if (k !== 'loc' && k !== 'start' && k !== 'end' && node[k] && typeof node[k] === 'object') walk(node[k], fn);
}
const declared = (ast) => {
    const lists = new Set(), vars = new Set();
    for (const st of ast.body) if (st.type === 'VariableDeclaration' && st.kind === 'let') for (const d of st.declarations) (d.init && d.init.type === 'ArrayExpression' ? lists : vars).add(d.id.name);
    return { lists, vars };
};

// how many places after the point a baked list keeps (positions: millimetres; turns and scales: more)
const PLACES = { ICS: 6, ISN: 6, ISC: 6, IIS: 6 };
// (heights to 2 mm, places on the ground to a centimetre: a letter less each)
const STEPS = { PC: 500, PD: 500, PA: 100, PB: 100, PE: 100, PF: 100 };
const EXACT = /^(S[A-Z0-9]+|BTY|LC[XZ]|HW[XZ]|LP[XZ])$/;

export function bake(src, gen, given = {}) {
    const ast = parse(src);
    const { lists, vars } = declared(ast);
    // an item of a list counts from 1 in Entry
    // (entry: && and || work out both of their sides, as Entry's blocks do - a random number may be drawn there)
    const shift = (text, entry) => {
        const go = (n) => {
            if (!n || typeof n !== 'object') return '';
            if (n.type === 'MemberExpression' && n.computed && n.object.type === 'Identifier' && lists.has(n.object.name)) return `${n.object.name}[(${go(n.property)}) - 1]`;
            if (entry && n.type === 'LogicalExpression') return `${n.operator === '&&' ? 'both' : 'either'}(${go(n.left)}, ${go(n.right)})`;
            // any other node: its text, with those of the nodes in it made over
            const kids = [];
            for (const k in n) {
                if (k === 'loc' || k === 'start' || k === 'end') continue;
                for (const v of Array.isArray(n[k]) ? n[k] : [n[k]]) if (v && typeof v === 'object' && typeof v.type === 'string' && typeof v.start === 'number') kids.push(v);
            }
            kids.sort((a, b) => a.start - b.start);
            let out = '', p = n.start;
            for (const c of kids) { if (c.start < p) continue; out += text.slice(p, c.start) + go(c); p = c.end; }
            return out + text.slice(p, n.end);
        };
        return go(parse(text));
    };
    const L = [...lists].filter((n) => !n.startsWith('$')), V = [...vars].filter((n) => !n.startsWith('$'));
    const R = Math.PI / 180;
    const pre = {
        cosd: (a) => Math.cos(a * R), sind: (a) => Math.sin(a * R), tand: (a) => Math.tan(a * R), atand: (a) => Math.atan(a) / R,
        mod: (a, b) => a - b * Math.floor(a / b), str: (...a) => a.join(''), strlen: (s) => String(s).length,
        indexOf: (s, t) => String(s).indexOf(t) + 1, charAt: (s, i) => String(s)[i - 1], both: (a, b) => a && b, either: (a, b) => a || b, timer: () => 0, on: () => {}, key: () => false,
    };
    const snap = `{ lists: { ${L.map((n) => `${n}: ${n}.slice()`).join(', ')} }, vars: { ${V.join(', ')} } }`;
    const body = `"use strict";\n${shift(src, true)}\n${shift(gen, false)}\n${Object.keys(given).map((k) => `${k} = given_.${k}.slice();`).join('\n')}\nconst before = ${snap};\ngenAll();\nreturn { before, after: ${snap}, info: genInfo };`;
    const { before, after, info } = new Function(...Object.keys(pre), 'console', 'given_', body)(...Object.values(pre), console, given);
    const out = { lists: {}, vars: {}, info };
    for (const n of L) {
        const a = before.lists[n], b = after.lists[n];
        if (a.length === b.length && a.every((v, i) => v === b[i])) continue;
        const p = STEPS[n] ?? 10 ** (PLACES[n] ?? 3);
        out.lists[n] = b.map((v, i) => {
            if (typeof v !== 'number') return v;
            if (!Number.isFinite(v)) throw new Error(`baking ${n}: item ${i + 1} is ${v}`);
            return EXACT.test(n) || Number.isInteger(v) ? v : Math.round(v * p) / p;
        });
    }
    // (radii squared are worked out from the radii when the work starts: squareUp in scene.js)
    const { PT, PE, PF } = out.lists;
    PT.forEach((t, i) => { if (t === 2) { PE[i] = 0; PF[i] = 0; } else if (t === 3) PF[i] = 0; });
    if (out.lists.IIS) out.lists.IIS = out.lists.IIS.map(() => 0);
    for (const n of V) if (before.vars[n] !== after.vars[n]) out.vars[n] = after.vars[n];
    return out;
}

// the functions that are called from the work's scripts, straight or by way of others
export function reachable(ast) {
    const calls = new Map(), todo = [], seen = new Set();
    const of = (node) => { const s = new Set(); walk(node, (n) => { if (n.type === 'CallExpression' && n.callee.type === 'Identifier') s.add(n.callee.name); }); return s; };
    for (const st of ast.body) if (st.type === 'FunctionDeclaration') calls.set(st.id.name, of(st.body)); else todo.push(...of(st));
    while (todo.length) {
        const n = todo.pop();
        if (seen.has(n) || !calls.has(n)) continue;
        seen.add(n);
        todo.push(...calls.get(n));
    }
    return { seen, all: [...calls.keys()] };
}

export function putBaked(src, b) {
    const ast = parse(src), cuts = [];
    const { seen } = reachable(ast);
    for (const st of ast.body) {
        if (st.type === 'FunctionDeclaration') { if (!seen.has(st.id.name)) cuts.push([st.start, st.end, '']); continue; }
        if (st.type !== 'VariableDeclaration' || st.kind !== 'let') continue;
        if (!st.declarations.some((d) => d.id.name in b.lists || d.id.name in b.vars)) continue;
        const keep = st.declarations.filter((d) => !(d.id.name in b.lists)).map((d) => (d.id.name in b.vars ? `${d.id.name} = ${JSON.stringify(b.vars[d.id.name])}` : src.slice(d.start, d.end)));
        cuts.push([st.start, st.end, keep.length ? `let ${keep.join(', ')};` : '']);
    }
    for (const [a, e, t] of cuts.sort((x, y) => y[0] - x[0])) src = src.slice(0, a) + t + src.slice(e);
    return src;
}
