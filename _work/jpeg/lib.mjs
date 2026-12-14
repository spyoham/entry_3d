// From EJS to a work: src/*.js (with M_ macros) + the generated parts -> .ent
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { compileProgram } from './ejs.mjs';
import { expandMacros, declareImplicit } from './inline.mjs';
import { packEnt } from './pack.mjs';
import { idctSource, tables } from './gen.mjs';

const HERE = path.dirname(url.fileURLToPath(import.meta.url));
export const VERSION = '1.1';
export const NAME = 'JPEG 로더';

export const consts = {
    // the largest picture: what a list and a texture can take without trouble
    PIXMAX: 40000000,
};

const read = (f) => fs.readFileSync(path.join(HERE, 'src', f), 'utf8');

/** The EJS source of the whole work. `files`: what follows the decoder (the screen, or a test's own main). */
export function sources(files, extra = '') {
    const T = tables();
    const lists = Object.entries(T).map(([name, items]) => `let ${name} = [${items.join(',')}];`).join('\n');
    const raw = [lists, read('core.js'), [1, 2, 4, 8].map(idctSource).join('\n'), ...files.map(read), extra].join('\n');
    const { src, count } = expandMacros(raw);
    return { src: declareImplicit(src), count };
}

const DOT = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
export const textBox = (id, x, y, width, height, fontSize, more = {}) => ({
    id, name: id, objectType: 'textBox', text: ' ',
    entity: { x, y, colour: '#ffffff', bgColor: 'transparent', font: `${fontSize}px Nanum Gothic`, textAlign: 0, lineBreak: true,
        bold: false, underLine: false, strike: false, italic: false, fontSize, width, height, visible: true, ...more },
});
export const sprite = (id) => ({ id, name: id, pictures: [{ id: 'p_' + id, name: 'dot', buf: DOT, w: 1, h: 1 }], entity: { visible: false } });

/** Compiles and packs. `objects`: front to back, without their scripts. */
export function pack(out, { files, extra = '', objects, name = `${NAME} v${VERSION}`, lists = {}, realTime = [], more = {} }) {
    const { src, count } = sources(files, extra);
    const prog = compileProgram([src], { consts: { ...consts, ...more }, constPool: false, plainNumbers: true });
    for (const o of objects) o.script = prog.objectScripts[o.id];
    for (const k of Object.keys(prog.objectScripts)) if (!objects.some((o) => o.id === k)) throw new Error('script for an unknown object: ' + k);
    // data that is too long to go through the compiler as text
    for (const [listName, items] of Object.entries(lists)) {
        const v = prog.variables.find((x) => x.variableType === 'list' && x.name === listName);
        if (!v) throw new Error('no list ' + listName);
        v.array = items.map((data, i) => ({ id: `${v.id}_${i}`, data }));
    }
    // lists that Entry keeps on its server for all viewers
    for (const listName of realTime) {
        const v = prog.variables.find((x) => x.variableType === 'list' && x.name === listName);
        if (!v) throw new Error('no list ' + listName);
        v.isCloud = true;
        v.isRealTime = true;
    }
    const project = packEnt(out, { name, tmpDir: path.join(HERE, '.pack'), variables: prog.variables, functions: prog.functions, messages: prog.messages, objects, speed: 60 });
    const blocks = prog.functions.reduce((a, f) => a + f.content.split('"type"').length - 1, 0) + JSON.stringify(objects.map((o) => o.script)).split('"type"').length - 1;
    return { project, src, prog, stats: { macros: count, globals: prog.variables.filter((v) => v.variableType === 'variable').length, lists: prog.variables.filter((v) => v.variableType === 'list').length, functions: prog.functions.length, blocks, bytes: fs.statSync(out).size } };
}
