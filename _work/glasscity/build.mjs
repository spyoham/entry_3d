// Builds the game: src/*.js (EJS with M_ macros) + the meshes + the tone table -> .ent
//   node build.mjs [out.ent] [--brute] [--tie] [--lint]
// --brute: rays try every primitive instead of walking the grid (slow; to check the walk against)
// --tie: of two primitives met at exactly the same distance (walls in one plane) the one with the
//        lower number is taken, whatever the order they are tried in (for that check: test/brute.mjs)
// --lint:  lists, for every function, the globals it writes (a macro's working variable that
//          happens to bear a global's name writes that global: this is where to look for it)
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { createRequire } from 'node:module';
import { compileProgram } from './ejs.mjs';
import { expandMacros, declareImplicit } from './inline.mjs';
import { packEnt } from './pack.mjs';
import { meshSource } from './mesh.mjs';
import { bake, putBaked } from './bake.mjs';
import { squeeze, expand, ALPHA, RADIX, TOP, LOWEST, AT, MODELS } from './squeeze.mjs';

const require = createRequire(new URL('../../entry-vibe-coding/package.json', import.meta.url));
const acorn = require('acorn');

const HERE = path.dirname(url.fileURLToPath(import.meta.url));
export const VERSION = '0.5';
export const NAME = '유리 도시';
// Frames a second. A frame of this work is 12 ms of work (FRAME in render.js), so it is done before the
// accelerator's timer calls for the next one, and the page still has time to answer.
const SPEED = 60;
// The most letters of project.json a build may have (the site's limit is about 16.1 MB; see build()).
export const JSON_MAX = 15.5e6;
export const OUT = path.join(HERE, '..', '..', `${NAME} v${VERSION}.ent`);
export const FILES = ['scene.js', 'site.js', 'trace.js', 'shade.js', 'world.js', 'cars.js', 'people.js', 'heli.js', 'guns.js', 'use.js', 'rooms.js', 'floors.js', 'roads.js', 'beach.js', 'fx.js', 'phys.js', 'things.js', 'jobs.js', 'wild.js', 'god.js', 'hud.js', 'map.js', 'render.js', 'main.js'];

const read = (f) => fs.readFileSync(path.join(HERE, 'src', f), 'utf8');

// The long lists of numbers (the meshes' triangles and boxes, the tone table, the town: 1.1 million letters if
// written out) as texts. An item of a list is some 15 to 20 letters of the work's file ({"data":-1.978847},)
// whatever it holds, and the site takes a work of a limited size (JSON_MAX). So a list of 64 numbers or more
// starts empty; its numbers - whole ones (of thousandths, where it has decimals) less the smallest, or each less
// the one before it (STEPS) - are squeezed (squeeze.mjs) into the texts PKS, of 8000 letters each, led by a P so that
// each stays a text. unpackLists() - the first thing the work does - fills the lists. -> the source for it
const SCALES = [1, 10, 100, 500, 1000, 5000, 10000, 100000, 1000000];
const STEPS = new Set(['PA', 'PB', 'PE', 'PF', 'HTV', 'RGI', 'TAX', 'TAY', 'TAZ', 'LOX', 'LOZ', 'LOP', 'NSK']);
const LETTERS = 8000;
export function packLists(L) {
    const parts = [], groups = new Map(), all = [];
    let first = '', items = 0;
    for (const [k, v0] of Object.entries(L)) {
        const plain = () => parts.push(`let ${k} = [${v0.join(',')}];`);
        if (process.env.NOPACK === '1' || v0.length < 64 || !v0.every((x) => typeof x === 'number' && Number.isFinite(x))) { plain(); continue; }
        const S = SCALES.find((m) => v0.every((x) => Math.round(x * m) / m === x));
        if (!S) { plain(); continue; }
        const st = STEPS.has(k) ? 1 : 0;
        let v = v0.map((x) => Math.round(x * S));
        if (st) v = v.map((x, i) => x - (i ? v[i - 1] : 0));
        let mn = v[0], mx = v[0];
        for (const x of v) { if (x < mn) mn = x; if (x > mx) mx = x; }
        let w = 1; while (256 ** w <= mx - mn) w++;
        if (w > 3) { plain(); continue; }
        const bytes = new Uint8Array(v.length * w);
        v.forEach((x, i) => { x -= mn; for (let j = w - 1; j >= 0; j--) { bytes[i * w + j] = x % 256; x = Math.floor(x / 256); } });
        if (!groups.has(v.length)) groups.set(v.length, []);
        groups.get(v.length).push({ k, v0, n: v.length, w, mn, S, st, bytes });
        parts.push(`let ${k} = [];`);
        items += v0.length;
    }
    for (const g of groups.values()) all.push(...g);
    if (!all.length) return { src: parts.join('\n') + '\nfunction unpackLists() { }\n', packed: 0, items: 0, texts: 0, letters: 0 };
    // (it takes some seconds: kept for the next build of the same town)
    const dir = path.join(HERE, 'out', 'squeezed');
    const sum = crypto.createHash('sha256').update(fs.readFileSync(path.join(HERE, 'squeeze.mjs')));
    for (const p of all) sum.update(`${p.k} ${p.n} ${p.w};`).update(p.bytes);
    const kept = path.join(dir, sum.digest('hex').slice(0, 24) + '.txt');
    let text = '';
    if (fs.existsSync(kept)) text = fs.readFileSync(kept, 'latin1');
    else { text = squeeze(all).text; fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(kept + process.pid, text, 'latin1'); fs.renameSync(kept + process.pid, kept); }
    // (what the work will do with it, done here: every number must come back as it was)
    expand(text, all).forEach((b, j) => {
        const { k, v0, n, w, mn, S, st } = all[j]; let was = 0;
        for (let i = 0; i < n; i++) { let v = 0; for (let q = 0; q < w; q++) v = v * 256 + b[i * w + q]; v += mn; if (st) { v += was; was = v; } if (v / S !== v0[i]) throw new Error(`packing ${k}: it does not come back as it was`); }
    });
    const texts = [];
    for (let i = 0; i < text.length; i += LETTERS) texts.push('P' + text.slice(i, i + LETTERS));
    first = all[0].k;
    const unpack = [...groups].map(([n, g]) => `    UPK = []; unpk(${g.length}); i = 1; while (i <= ${n}) { ${g.map((p, j) => `${p.k}.push(UPK[${j ? 'i + ' + j * n : 'i'}]);`).join(' ')} i = i + 1; }`);
    parts.push(`let PKS = [${texts.map((t) => JSON.stringify(t)).join(', ')}];`, `let PKA = '${ALPHA}';`, 'let UPK = [], UPB = [], PKO = [];',
        `// of each list: how many numbers, bytes a number, the smallest, what they are divided by, 1: each less the one before\nlet PKJ = [${all.map((p) => [p.n, p.w, p.mn, p.S, p.st].join(',')).join(',')}];`);
    // (the parameters as numbers, x = ax * 1: or the accelerator would not know the lists for lists of numbers)
    parts.push(`// one choice: 0 or 1, with the odds PKO[c]
let pkC = 0, pkR = ${TOP}, pkT = 1, pkQ = 2, pkL = 0, pkD = 1, pkW = 0, pkB = 0;
function pkNext() {
  pkC = pkC * ${RADIX} + indexOf(PKA, charAt(PKS[pkT], pkQ)) - 1; pkQ++;
  if (pkQ > ${LETTERS + 1}) { pkQ = 2; pkT++; }
}
function pkBit(ac) {
  let c = ac * 1, p = PKO[c], b = Math.floor(pkR / 4096) * p, r = 0;
  if (pkC < b) { pkR = b; PKO[c] = p + Math.floor((4096 - p) / 16); }
  else { pkC = pkC - b; pkR = pkR - b; PKO[c] = p - Math.floor(p / 16); r = 1; }
  while (pkR < ${LOWEST}) { pkR = pkR * ${RADIX}; pkNext(); }
  return r;
}
function pkTree(aat, an) {
  let at = aat - 1, n = an * 1, m = 1;
  while (m < n) m = m * 2 + pkBit(at + m);
  return m - n;
}
function pkNum(aat, an, ab) {
  let n = pkTree(aat, an), b = ab + 32 * n, v = 1;
  while (n > 0) { n = n - 1; v = v * 2 + pkBit(b + n); }
  return v;
}
// the next lists, one after the other, to UPK
let pkJ = 0;
function unpk(aq) {
  let q = aq * 1, n = 0, w = 0, mn = 0, sc = 1, st = 0, k = 0, v = 0, x = 0;
  while (q > 0) {
   n = PKJ[pkJ + 1]; w = PKJ[pkJ + 2]; mn = PKJ[pkJ + 3]; sc = PKJ[pkJ + 4]; st = PKJ[pkJ + 5]; pkJ += 5; q--; x = 0;
   while (n > 0) {
    v = 0; k = 0;
    while (k < w) {
      if (pkL == 0) {
        if (pkBit(${AT.MT} + pkW) == 1) { pkW = 1; if (pkBit(${AT.RP}) == 0) pkD = pkNum(${AT.DN}, 32, ${AT.DB}); pkL = pkNum(${AT.LN}, 16, ${AT.LB}); }
        else { pkW = 0; pkB = pkTree(${AT.LT} + 256 * (3 * Math.floor(pkB / 64) + k), 256); }
      }
      if (pkL > 0) { pkB = UPB[UPB.length + 1 - pkD]; pkL = pkL - 1; }
      UPB.push(pkB); v = v * 256 + pkB; k++;
    }
    x = v + mn + x * st; UPK.push(x / sc); n = n - 1;
   }
  }
}`);
    // (only once: a list that is not empty has been filled already)
    parts.push(`function unpackLists() {\n  let i = 0;\n  if (${first}.length == 0) {\n    while (i < ${MODELS}) { PKO.push(2048); i++; }\n    i = 0; while (i < 6) { pkNext(); i++; }\n${unpack.join('\n')}\n  }\n  UPK = []; UPB = []; PKO = [];\n}`);
    return { src: parts.join('\n') + '\n', packed: all.length, items, texts: texts.length, letters: text.length };
}

// From light to a shade of the screen. Item 1 + floor(s * 4095) is for the light v = s / (1 - s):
// a film's curve (dark stays dark, bright bends over towards white), then the screen's own curve.
export function toneTable() {
    const out = [];
    for (let i = 0; i < 4096; i++) {
        const s = i / 4095;
        const v = s >= 1 ? 1e9 : s / (1 - s);
        const f = Math.min(1, Math.max(0, (v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14)));
        const e = f <= 0.0031308 ? 12.92 * f : 1.055 * Math.pow(f, 1 / 2.4) - 0.055;
        out.push(Math.round(e * 25500) / 100);
    }
    return out;
}

const DOT = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const textBox = (id, x, y, width, height, fontSize, more = {}) => ({
    id, name: id, objectType: 'textBox', text: ' ',
    entity: { x, y, colour: '#ffffff', bgColor: 'transparent', font: `${fontSize}px Nanum Gothic`, textAlign: 0, lineBreak: true,
        bold: false, underLine: false, strike: false, italic: false, fontSize, width, height, visible: false, ...more },
});
// a line of text on a dark, half clear strip that is as long as the line
const line = (id, x, y, fontSize, textAlign, more = {}) => textBox(id, x, y, 10, fontSize + 2, fontSize, { lineBreak: false, textAlign, bgColor: '#000000a8', ...more });
const sprite = (id) => ({ id, name: id, pictures: [{ id: 'p_' + id, name: 'dot', buf: DOT, w: 1, h: 1 }], entity: { visible: false } });

// Fewer blocks for the same work. A parameter cannot be written to, so the functions here copy theirs
// (let x = ax * 1). Where the copy is only read, the parameter does as well (four blocks each); and what no one names
// is left out.
export function trim(src) {
    const ast = acorn.parse(src, { ecmaVersion: 2022, sourceType: 'script' });
    const walk = (node, fn, up) => {
        if (!node || typeof node !== 'object') return;
        if (Array.isArray(node)) { for (const x of node) walk(x, fn, up); return; }
        if (typeof node.type === 'string') { fn(node, up); up = node; }
        for (const k in node) if (k !== 'loc' && node[k] && typeof node[k] === 'object') walk(node[k], fn, up);
    };
    const cuts = [], named = new Map();
    walk(ast, (n) => { if (n.type === 'Identifier') named.set(n.name, (named.get(n.name) ?? 0) + 1); });
    // (takes one name out of a `let a = 1, b = 2;`, or all of it)
    const drop = (decl, gone) => {
        const left = decl.declarations.filter((d) => !gone.has(d));
        cuts.push([decl.start, decl.end, left.length ? { parts: left, kind: decl.kind } : '']);
    };
    let copies = 0, unused = 0, abs = 0, lines = 0;
    for (const f of ast.body) {
        if (f.type === 'VariableDeclaration') {
            const gone = new Set(f.declarations.filter((d) => named.get(d.id.name) === 1 && !d.id.name.startsWith('$')));
            unused += gone.size;
            if (gone.size) drop(f, gone);
            continue;
        }
        // (s = str(s, 'a'); s = str(s, 'b'); is one line)
        walk(f, (n) => {
            if (n.type !== 'BlockStatement') return;
            const add = (x) => { const e = x?.type === 'ExpressionStatement' ? x.expression : null, r = e?.right, a = r?.arguments; return e?.type === 'AssignmentExpression' && e.operator === '=' && r.type === 'CallExpression' && r.callee.name === 'str' && a.length === 2 && a[0].type === 'Identifier' && a[0].name === e.left.name && a[1].type === 'Literal' && typeof a[1].value === 'string' ? e.left.name : ''; };
            for (let i = 0; i < n.body.length; i++) {
                const v = add(n.body[i]);
                let j = i + 1;
                while (v && add(n.body[j]) === v) j++;
                if (j > i + 1) { cuts.push([n.body[i].start, n.body[j - 1].end, `${v} = str(${v}, ${JSON.stringify(n.body.slice(i, j).map((x) => x.expression.right.arguments[1].value).join(''))});`]); lines += j - i - 1; i = j - 1; }
            }
        });
        // (a < b && a > 0 - b: Math.abs(a) < b)
        walk(f, (n, up) => {
            if (n.type !== 'LogicalExpression' || (up?.type === 'LogicalExpression' && up.operator === n.operator)) return;
            const all = [], flat = (x) => { if (x.type === 'LogicalExpression' && x.operator === n.operator) { flat(x.left); flat(x.right); } else all.push(x); };
            flat(n);
            const t = (x) => src.slice(x.start, x.end), and = n.operator === '&&';
            for (let i = 0; i + 1 < all.length; i++) {
                const a = all[i], b = all[i + 1];
                if (a.type !== 'BinaryExpression' || b.type !== 'BinaryExpression' || a.left.type !== 'Identifier' || t(a.left) !== t(b.left)) continue;
                if (a.operator !== (and ? '<' : '>') || b.operator !== (and ? '>' : '<')) continue;
                const r = t(a.right);
                // (not where rays are followed: there every step counts)
                if ((t(b.right) !== '-' + r && t(b.right) !== '0 - ' + r) || Number(r) < 0.001) continue;
                abs++; cuts.push([a.left.start, a.left.end, `Math.abs(${t(a.left)})`], [a.end, b.end, '']);
            }
        });
        if (f.type !== 'FunctionDeclaration') continue;
        const ps = new Set(f.params.map((p) => p.name)), to = new Map(), written = new Map(), decls = new Map(), of = new Map();
        walk(f.body, (n) => {
            if (n.type === 'AssignmentExpression' && n.left.type === 'Identifier') written.set(n.left.name, 1);
            if (n.type === 'UpdateExpression' && n.argument.type === 'Identifier') written.set(n.argument.name, 1);
            if (n.type === 'VariableDeclaration') for (const d of n.declarations) { decls.set(d.id.name, (decls.get(d.id.name) ?? 0) + 1); of.set(d, n); }
        });
        walk(f.body, (n) => {
            if (n.type !== 'VariableDeclarator' || !n.init || written.has(n.id.name) || decls.get(n.id.name) !== 1) return;
            const i = n.init;
            if (i.type === 'BinaryExpression' && i.operator === '*' && i.left.type === 'Identifier' && ps.has(i.left.name) && !written.has(i.left.name) && i.right.type === 'Literal' && i.right.value === 1) to.set(n.id.name, { p: i.left.name, d: n });
        });
        // (The accelerator works out what is a number from the first line to the last, again and again. A parameter
        // whose callers it has not come to yet could be a text to it, and a sum with a text is a text for good: in a
        // sum, and where it is given back, the * 1 stays. Where that is needed twice, so does the copy.)
        const sum = (n, up) => (up?.type === 'BinaryExpression' && up.operator === '+' && (up.left === n ? up.right : up.left).type !== 'Literal')
            || (up?.type === 'AssignmentExpression' && up.operator === '+=' && up.right === n) || up?.type === 'ReturnStatement';
        const sums = new Map();
        walk(f.body, (n, up) => { if (n.type === 'Identifier' && to.has(n.name) && sum(n, up)) sums.set(n.name, (sums.get(n.name) ?? 0) + 1); });
        for (const [k, n] of sums) if (n > 1) to.delete(k);
        walk(f.body, (n, up) => {
            if (n.type === 'BinaryExpression' && n.operator === '*' && n.left.type === 'Identifier' && ps.has(n.left.name) && n.right.type === 'Literal' && n.right.value === 1 && !sum(n, up)) { cuts.push([n.left.end, n.end, '']); copies++; }
        });
        if (!to.size) continue;
        copies += to.size;
        const by = new Map();
        for (const { d } of to.values()) { const o = of.get(d); if (!by.has(o)) by.set(o, new Set()); by.get(o).add(d); }
        for (const [decl, gone] of by) drop(decl, gone);
        walk(f.body, (n, up) => {
            if (n.type !== 'Identifier' || !to.has(n.name) || (up?.type === 'VariableDeclarator' && up.id === n)) return;
            cuts.push([n.start, n.end, sum(n, up) ? `(${to.get(n.name).p} * 1)` : to.get(n.name).p]);
        });
    }
    // (a declaration that is partly kept has names in it that change too)
    cuts.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
    const text = (from, to, list) => {
        let out = '', at = from;
        for (let i = 0; i < list.length; i++) {
            const [s, e, v] = list[i];
            if (s < at) continue;
            out += src.slice(at, s);
            if (typeof v === 'string') out += v;
            else { const inner = list.filter((c) => c !== list[i] && c[0] >= s && c[1] <= e); out += v.kind + ' ' + v.parts.map((d) => text(d.start, d.end, inner.filter((c) => c[0] >= d.start && c[1] <= d.end))).join(', ') + ';'; }
            at = e;
        }
        return out + src.slice(at, to);
    };
    return { src: text(0, src.length, cuts), copies, unused, abs, lines };
}

// what each function writes of the globals
export function lint(src) {
    const ast = acorn.parse(src, { ecmaVersion: 2022, sourceType: 'script' });
    const globals = new Set();
    for (const st of ast.body) if (st.type === 'VariableDeclaration') for (const d of st.declarations) globals.add(d.id.name);
    const walk = (node, fn) => {
        if (!node || typeof node !== 'object') return;
        if (Array.isArray(node)) { for (const x of node) walk(x, fn); return; }
        if (typeof node.type === 'string') fn(node);
        for (const k in node) if (k !== 'loc' && node[k] && typeof node[k] === 'object') walk(node[k], fn);
    };
    const out = {};
    for (const st of ast.body) {
        if (st.type !== 'FunctionDeclaration') continue;
        const declared = new Set(st.params.map((p) => p.name));
        const assigned = new Set();
        walk(st.body, (n) => {
            if (n.type === 'VariableDeclaration') for (const d of n.declarations) declared.add(d.id.name);
            if (n.type === 'AssignmentExpression' && n.left.type === 'Identifier') assigned.add(n.left.name);
            if (n.type === 'UpdateExpression' && n.argument.type === 'Identifier') assigned.add(n.argument.name);
        });
        const w = [...assigned].filter((n) => !declared.has(n) && globals.has(n)).sort();
        if (w.length) out[st.id.name] = w;
    }
    return out;
}

export function sources({ brute = false, tie = false, debug = false } = {}) {
    const mesh = meshSource();
    const lists = { ...mesh.lists, TL: toneTable() };
    let raw = [
        // (their numbers are put in last: the text is read once for every macro)
        Object.keys(lists).map((k) => `let ${k} = [];`).join('\n'),
        'function unpackLists() { }', mesh.consts,
        read('scene.js'), read('site.js'), read('trace.js'),
        `function M_FIND(ANY) { ${brute ? 'M_BRUTE' : 'M_WALK'}(ANY); }`,
        // --debug: every ray of a picture leaves what it met in the list DBG (for test/brute.mjs)
        debug ? 'let DBG = [];\nfunction M_DBG() { if (depth == 0) DBG.push(-999999); DBG.push(hitP); DBG.push(hitK); DBG.push(t); DBG.push(ox); DBG.push(oy); DBG.push(oz); DBG.push(dx); DBG.push(dy); DBG.push(dz); DBG.push(tG); }' : 'function M_DBG() { }',
        ...FILES.slice(3).map(read),
    ].join('\n');
    if (tie) {
        const n = raw.split('tn > EPS && tn < best').length - 1;
        if (n !== 1) throw new Error('--tie: ' + n + ' places');
        raw = raw.replaceAll('tn > EPS && tn < best', 'tn > EPS && (tn < best || (tn == best && hp > 0 && p < hp))');
    }
    const { src: expanded, count } = expandMacros(raw);
    // the town is made here (bake.mjs); the long lists - the meshes', the tone table's, the town's - are packed
    const gen = fs.readdirSync(path.join(HERE, 'gen')).filter((f) => f.endsWith('.js')).sort().map((f) => fs.readFileSync(path.join(HERE, 'gen', f), 'utf8')).join('\n');
    const whole = declareImplicit(expanded);
    const baked = bake(whole, gen, lists);
    const all = { ...lists, ...baked.lists };
    const packed = packLists(all);
    const src = packed.src + putBaked(whole, { lists: { ...all }, vars: baked.vars }).replace('function unpackLists() { }', '');
    return { src, expanded, count, mesh: mesh.info, lists: all, baked };
}

export function build(out = OUT, opts = {}) {
    const { src: whole, count, mesh, baked } = sources(opts);
    const { src } = trim(whole);
    const prog = compileProgram([src], { consts: {}, constPool: false, plainNumbers: true, skipZeroInit: true, changeGlobals: true });
    // front to back
    const objects = [
        textBox('tip', 0, 8, 436, 118, 9, { bgColor: '#0c121ee6' }),
        line('hudC1', 0, 78, 13, 0),
        line('hudC2', 0, 60, 9, 0),
        line('hudA1', -237, 126, 9, 1),
        line('hudA2', -237, 113, 8, 1),
        line('hudB1', 36, -109, 8, 0),
        line('hudB2', 36, -122, 8, 0),
        line('hudD', 237, -122, 12, 2),
        sprite('main'),
    ];
    for (const o of objects) o.script = prog.objectScripts[o.id];
    for (const k of Object.keys(prog.objectScripts)) if (!objects.some((o) => o.id === k)) throw new Error('script for an unknown object: ' + k);
    fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
    const sizes = {};
    // (a folder of its own: several builds may run at the same time)
    const tmpDir = path.join(HERE, '.pack', String(process.pid));
    const project = packEnt(out, { name: opts.name ?? `${NAME} v${VERSION}`, tmpDir, variables: prog.variables, functions: prog.functions, messages: prog.messages, objects, speed: SPEED, slim: process.env.SLIM !== '0', sizes });
    // The site does not open a work whose project.json is over about 16.1 MB ("업로드에 실패했어요": v0.3 as
    // first written, 19.6 MB with every block in full). `full` is what the editor itself sends when it
    // saves the work: over the limit, the work is saved with the 엔트리 작품 줄여 저장 extension only.
    if (sizes.json > JSON_MAX) throw new Error(`project.json is ${(sizes.json / 1e6).toFixed(2)} MB: the site takes ${(JSON_MAX / 1e6).toFixed(1)} MB`);
    const blocks = prog.functions.reduce((a, f) => a + f.content.split('"type"').length - 1, 0) + JSON.stringify(objects.map((o) => o.script)).split('"type"').length - 1;
    return { project, src, stats: { macros: count, mesh, made: baked.info, globals: prog.variables.filter((v) => v.variableType === 'variable').length, lists: prog.variables.filter((v) => v.variableType === 'list').length, functions: prog.functions.length, blocks, json: sizes.json, full: sizes.full, bytes: fs.statSync(out).size } };
}

if (process.argv[1] && import.meta.url === url.pathToFileURL(path.resolve(process.argv[1])).href) {
    const argv = process.argv.slice(2);
    if (argv.includes('--lint')) {
        const { expanded } = sources();
        for (const [f, w] of Object.entries(lint(expanded))) console.log(f.padEnd(12), w.join(' '));
    } else {
        const out = argv.find((a) => !a.startsWith('--')) || OUT;
        const { stats } = build(out, { brute: argv.includes('--brute'), tie: argv.includes('--tie'), debug: argv.includes('--debug') });
        console.log('wrote', out, JSON.stringify(stats));
        if (stats.full > JSON_MAX) console.log(`NOTE saved from the editor, the work would be about ${(stats.full / 1e6).toFixed(2)} MB (the blocks' defaults put back): over ${(JSON_MAX / 1e6).toFixed(1)} MB the site may not save it without the 엔트리 작품 줄여 저장 extension. See "작품의 크기" in the README.`);
    }
}
