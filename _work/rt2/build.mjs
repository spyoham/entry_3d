// Builds the ray tracer: src/*.js (EJS with M_ macros) + the meshes + the tone table -> .ent
//   node build.mjs [out.ent] [--brute]
// --brute: rays try every primitive instead of walking the grid (slow; to check the walk against)
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { compileProgram } from './ejs.mjs';
import { expandMacros, declareImplicit } from './inline.mjs';
import { packEnt } from './pack.mjs';
import { meshSource } from './mesh.mjs';

const HERE = path.dirname(url.fileURLToPath(import.meta.url));
export const VERSION = '2.0';
export const NAME = '엔트리 레이트레이서';
// Frames a second. A frame of this work is 25 ms of rendering (FRAME in main.js): at 60 a second the
// accelerator's timer would call for frames faster than they are done, and the page would stop answering.
const SPEED = 30;
export const OUT = path.join(HERE, '..', '..', `${NAME} v${VERSION}.ent`);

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
        bold: false, underLine: false, strike: false, italic: false, fontSize, width, height, visible: true, ...more },
});
const sprite = (id) => ({ id, name: id, pictures: [{ id: 'p_' + id, name: 'dot', buf: DOT, w: 1, h: 1 }], entity: { visible: false } });

export function sources({ brute = false } = {}) {
    const mesh = meshSource();
    // (to try other grids: CS=16 MS=2 node build.mjs)
    let scene = read('scene.js');
    if (process.env.CS) scene = scene.replace('const CS = 8, MS = 4;', `const CS = ${Number(process.env.CS)}, MS = ${Number(process.env.MS || 4)};`);
    const raw = [
        mesh.src,
        `let TL = [${toneTable().join(',')}];`,
        scene, read('trace.js'),
        `function M_FIND(ANY) { ${brute ? 'M_BRUTE' : 'M_WALK'}(ANY); }`,
        read('shade.js'), read('main.js'),
    ].join('\n');
    const { src, count } = expandMacros(raw);
    return { src: declareImplicit(src), count, mesh: mesh.info };
}

export function build(out = OUT, opts = {}) {
    const { src, count, mesh } = sources(opts);
    const prog = compileProgram([src], { consts: {}, constPool: false, plainNumbers: true });
    // front to back
    const objects = [
        textBox('tip', 0, 0, 440, 60, 13, { visible: false, bgColor: '#141a26', textAlign: 1 }),
        textBox('hud', 0, -113, 472, 40, 7, { textAlign: 1 }),
        // the same words in black, a little to the side and behind: white letters can be read on any picture
        textBox('hud2', 0.6, -113.6, 472, 40, 7, { textAlign: 1, colour: '#000000' }),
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
    const out = argv.find((a) => !a.startsWith('--')) || OUT;
    console.log('wrote', out, JSON.stringify(build(out, { brute: argv.includes('--brute') }).stats));
}
