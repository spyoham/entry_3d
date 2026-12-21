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

const require = createRequire(new URL('../../entry-vibe-coding/package.json', import.meta.url));
const acorn = require('acorn');

const HERE = path.dirname(url.fileURLToPath(import.meta.url));
export const VERSION = '0.3';
export const NAME = '유리 도시';
// Frames a second. A frame of this work is 25 ms of work (FRAME in render.js): at 60 a second the
// accelerator's timer would call for frames faster than they are done, and the page would stop answering.
const SPEED = 30;
export const OUT = path.join(HERE, '..', '..', `${NAME} v${VERSION}.ent`);
export const FILES = ['scene.js', 'site.js', 'trace.js', 'shade.js', 'world.js', 'cars.js', 'people.js', 'heli.js', 'guns.js', 'use.js', 'rooms.js', 'floors.js', 'roads.js', 'beach.js', 'fx.js', 'jobs.js', 'hud.js', 'render.js', 'main.js'];

const read = (f) => fs.readFileSync(path.join(HERE, 'src', f), 'utf8');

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
    let raw = [
        mesh.src,
        `let TL = [${toneTable().join(',')}];`,
        read('scene.js'), read('site.js'), read('trace.js'),
        `function M_FIND(ANY) { ${brute ? 'M_BRUTE' : 'M_WALK'}(ANY); }`,
        // --debug: every ray of a picture leaves what it met in the list DBG (for test/brute.mjs)
        debug ? 'let DBG = [];\nfunction M_DBG() { if (depth == 0) DBG.push(-999999); DBG.push(hitP); DBG.push(hitK); DBG.push(t); DBG.push(ox); DBG.push(oy); DBG.push(oz); DBG.push(dx); DBG.push(dy); DBG.push(dz); DBG.push(tG); }' : 'function M_DBG() { }',
        ...FILES.slice(3).map(read),
    ].join('\n');
    if (tie) {
        const n = raw.split('ta > EPS && ta < best').length - 1;
        if (n !== 5) throw new Error('--tie: ' + n + ' places');
        raw = raw.replaceAll('ta > EPS && ta < best', 'ta > EPS && (ta < best || (ta == best && hp > 0 && p < hp))');
    }
    const { src, count } = expandMacros(raw);
    return { src: declareImplicit(src), expanded: src, count, mesh: mesh.info };
}

export function build(out = OUT, opts = {}) {
    const { src, count, mesh } = sources(opts);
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
    const project = packEnt(out, { name: opts.name ?? `${NAME} v${VERSION}`, tmpDir: path.join(HERE, '.pack'), variables: prog.variables, functions: prog.functions, messages: prog.messages, objects, speed: SPEED });
    const blocks = prog.functions.reduce((a, f) => a + f.content.split('"type"').length - 1, 0) + JSON.stringify(objects.map((o) => o.script)).split('"type"').length - 1;
    return { project, src, stats: { macros: count, mesh, globals: prog.variables.filter((v) => v.variableType === 'variable').length, lists: prog.variables.filter((v) => v.variableType === 'list').length, functions: prog.functions.length, blocks, bytes: fs.statSync(out).size } };
}

if (process.argv[1] && import.meta.url === url.pathToFileURL(path.resolve(process.argv[1])).href) {
    const argv = process.argv.slice(2);
    if (argv.includes('--lint')) {
        const { expanded } = sources();
        for (const [f, w] of Object.entries(lint(expanded))) console.log(f.padEnd(12), w.join(' '));
    } else {
        const out = argv.find((a) => !a.startsWith('--')) || OUT;
        console.log('wrote', out, JSON.stringify(build(out, { brute: argv.includes('--brute'), tie: argv.includes('--tie'), debug: argv.includes('--debug') }).stats));
    }
}
