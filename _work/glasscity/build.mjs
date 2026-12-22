// Builds the game: src/*.js (EJS with M_ macros) + the meshes + the tone table -> .ent
//   node build.mjs [out.ent] [--brute] [--tie] [--lint]
// --brute: rays try every primitive instead of walking the grid (slow; to check the walk against)
// --tie: of two primitives met at exactly the same distance (walls in one plane) the one with the
//        lower number is taken, whatever the order they are tried in (for that check: test/brute.mjs)
// --lint:  lists, for every function, the globals it writes (a macro's working variable that
//          happens to bear a global's name writes that global: this is where to look for it)
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { createRequire } from 'node:module';
import { compileProgram } from './ejs.mjs';
import { expandMacros, declareImplicit } from './inline.mjs';
import { packEnt } from './pack.mjs';
import { meshSource } from './mesh.mjs';
import { bake, putBaked } from './bake.mjs';

const require = createRequire(new URL('../../entry-vibe-coding/package.json', import.meta.url));
const acorn = require('acorn');

const HERE = path.dirname(url.fileURLToPath(import.meta.url));
export const VERSION = '0.4';
export const NAME = '유리 도시';
// Frames a second. A frame of this work is 25 ms of work (FRAME in render.js): at 60 a second the
// accelerator's timer would call for frames faster than they are done, and the page would stop answering.
const SPEED = 30;
// The most letters of project.json a build may have (the site's limit is about 16.1 MB; see build()).
export const JSON_MAX = 15.5e6;
export const OUT = path.join(HERE, '..', '..', `${NAME} v${VERSION}.ent`);
export const FILES = ['scene.js', 'site.js', 'trace.js', 'shade.js', 'world.js', 'cars.js', 'people.js', 'heli.js', 'guns.js', 'use.js', 'rooms.js', 'floors.js', 'roads.js', 'beach.js', 'fx.js', 'phys.js', 'things.js', 'jobs.js', 'wild.js', 'hud.js', 'render.js', 'main.js'];

const read = (f) => fs.readFileSync(path.join(HERE, 'src', f), 'utf8');

// The long lists of numbers (the meshes' triangles and boxes, the tone table: 87,000 items) as texts.
// An item of a list is some 15 to 20 letters of the work's file ({"data":-1.978847},) whatever it holds, and
// the site takes a work of a limited size (JSON_MAX). So a list of 64 numbers or more starts empty, and
// its numbers stand in PKS: each as a whole number (of millionths, where it has decimals) less the
// list's smallest, in w digits of 64 (PKA), in texts of up to 8000 letters, each led by a P so that it
// stays a text. ~ and two digits: the number before it so many times more. Lists that are equally long are
// filled in one loop. unpackLists() - the first thing the work does - fills them. -> the source for it
const PKA = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz+/';
const SCALES = [1, 10, 100, 500, 1000, 5000, 10000, 100000, 1000000];
export function packLists(L) {
    const parts = [], texts = [], groups = new Map();
    let first = '', items = 0, lists = 0;
    for (const [k, v0] of Object.entries(L)) {
        const plain = () => parts.push(`let ${k} = [${v0.join(',')}];`);
        if (process.env.NOPACK === '1' || v0.length < 64 || !v0.every((x) => typeof x === 'number' && Number.isFinite(x))) { plain(); continue; }
        const S = SCALES.find((m) => v0.every((x) => Math.round(x * m) / m === x));
        if (!S) { plain(); continue; }
        const v = v0.map((x) => Math.round(x * S));
        let mn = v[0], mx = v[0];
        for (const x of v) { if (x < mn) mn = x; if (x > mx) mx = x; }
        let w = 1; while (64 ** w <= mx - mn) w++;
        if (w > 5) { plain(); continue; }
        const dig = (d, n) => { let q = ''; for (let j = 0; j < n; j++) { q = PKA[d % 64] + q; d = Math.floor(d / 64); } return q; };
        const a = texts.length + 1;
        let t = 'P';
        const put = (q) => { if (t.length + q.length > 8000) { texts.push(t); t = 'P'; } t += q; };
        for (let s = 0; s < v.length;) {
            let e = s + 1; while (e < v.length && v[e] === v[s] && e - s < 4095) e++;
            put(dig(v[s] - mn, w));
            if ((e - s - 1) * w > 3) { put('~' + dig(e - s - 1, 2)); s = e; } else s++;
        }
        texts.push(t);
        // (what the work will do with it, done here: every number must come back as it was)
        const back = [];
        for (let c = a; c <= texts.length; c++) for (let j = 1; j < texts[c - 1].length;) {
            const s = texts[c - 1];
            if (s[j] === '~') { for (let r = PKA.indexOf(s[j + 1]) * 64 + PKA.indexOf(s[j + 2]); r > 0; r--) back.push(back[back.length - 1]); j += 3; continue; }
            let x = 0; for (let q = 0; q < w; q++) x = x * 64 + PKA.indexOf(s[j + q]);
            back.push((x + mn) / S); j += w;
        }
        if (back.length !== v0.length || !back.every((x, i) => x === v0[i])) throw new Error(`packing ${k}: it does not come back as it was`);
        if (!groups.has(v.length)) groups.set(v.length, []);
        groups.get(v.length).push([k, `unpk(${a}, ${texts.length}, ${w}, ${mn}, ${S});`]);
        parts.push(`let ${k} = [];`);
        if (!first) first = k;
        items += v0.length; lists++;
    }
    const unpack = [...groups].map(([n, g]) => `    UPK = []; ${g.map((x) => x[1]).join(' ')} i = 1; while (i <= ${n}) { ${g.map((x, j) => `${x[0]}.push(UPK[${j ? 'i + ' + j * n : 'i'}]);`).join(' ')} i = i + 1; }`);
    parts.push(`let PKS = [${texts.map((t) => JSON.stringify(t)).join(', ')}];`, `let PKA = '${PKA}';`, 'let UPK = [];');
    // one decoder adds to UPK, each list only copies its part of it
    // (the parameters as numbers, x = ax * 1: or the accelerator would not know the lists for lists of numbers)
    parts.push(`function unpk(aa, ab, aw, amn, asc) {
  let c = aa * 1, b = ab * 1, w = aw * 1, mn = amn * 1, sc = asc * 1, s = ' ', n = 0, j = 0, v = 0, q = 0, x = 0;
  while (c <= b) { s = PKS[c]; n = strlen(s); j = 2; while (j <= n) {
    if (charAt(s, j) == '~') { q = indexOf(PKA, charAt(s, j + 1)) * 64 + indexOf(PKA, charAt(s, j + 2)) - 65; j = j + 3; while (q > 0) { UPK.push(x); q = q - 1; } }
    else { v = 0; q = 0; while (q < w) { v = v * 64 + indexOf(PKA, charAt(s, j + q)) - 1; q = q + 1; } x = (v + mn) / sc; UPK.push(x); j = j + w; }
  } c = c + 1; }
}`);
    // (only once: a list that is not empty has been filled already)
    parts.push(`function unpackLists() {\n  let i = 0;\n${first ? `  if (${first}.length == 0) {\n${unpack.join('\n')}\n  }\n` : ''}  UPK = [];\n}`);
    return { src: parts.join('\n') + '\n', packed: lists, items, texts: texts.length };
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
    const { src, count, mesh, baked } = sources(opts);
    const prog = compileProgram([src], { consts: {}, constPool: false, plainNumbers: true });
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
