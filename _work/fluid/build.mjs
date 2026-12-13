// Build the fluid simulator: src/*.js (EJS, with M_ macros) -> .ent
// usage: node build.mjs [out.ent] [K=V ...]
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { compileProgram } from './ejs.mjs';
import { expandMacros, declareImplicit } from './inline.mjs';
import { packEnt } from './pack.mjs';
import { carSource, carLimits } from './car.mjs';
const HERE = path.dirname(url.fileURLToPath(import.meta.url));
export const VERSION = '1.0';
export const NAME = '엔트리 유체 시뮬레이터';

// the light the solid cells of the 3D picture are shaded by (a unit vector)
const LL = Math.hypot(0.45, 0.8, 0.4);
export const consts = {
    // the longest list: 38 x 26 x 26 cells (3D, finest) - 2D's finest is 162 x 102
    NMAX: 25700,
    // which pressure-round count 3D starts with (an item of ITL: 8 rounds)
    IT3: 3,
    // how far past its neighbours' mean a pressure goes. The pressure starts each step from
    // the last step's, so what is left to do is mostly small and local: 1.65 leaves less
    // divergence than the 1.86 that is best from a cold start, at every number of rounds
    // measured (test/iters.mjs), and 1.86 with fewer than 8 rounds blows up.
    OMEGA2: 1.65, OMEGA3: 1.5,
    LIX: 0.45 / LL, LIY: 0.8 / LL, LIZ: 0.4 / LL,
    // the stage: the view's corner and size, the panel
    PX0: -238, PY0: -133, PW: 384, PH: 240,
    // the middle of the view (3D), rays to a cell, the longest lists of the 3D picture: the
    // rays' picture when the eye looks along the tank's diagonal with the long side the
    // one the rays follow (122 x 122 on the finest grid), the cell tables, the rays a side
    CX3: -46, CY3: -13, QSUB: 2, IMAX: 14900, XMAX: 4400, TMAX: 130,
    OBJMAX: 12, DIM0: 2, START: 1,
    // 3D, precise advection: a speed the forward half changed by no more than this (of
    // 4096) is not corrected by the backward half (-1: all are)
    ADVEPS: -1,
    // the wind-tunnel test build: 1, and the resolution it starts with
    CAR: 0, CARRES: 4,
};
// what CAR=1 changes: the lists as long as the tunnel's finest grid needs, 3D from the start
export const carConsts = { CAR: 1, ...carLimits(consts.QSUB), DIM0: 3, START: 1, ADVEPS: 8 };
const CAR_STUB = 'let CARG = [], CARO = [], CARC = [];';

export const FILES = ['core.js', 'solve2.js', 'solve3.js', 'forces.js', 'scene.js', 'render2.js', 'render3.js', 'ui.js', 'main.js'];
export function sources(C, files = FILES, extra = '') {
    let raw = files.filter(f => fs.existsSync(path.join(HERE, 'src', f))).map(f => fs.readFileSync(path.join(HERE, 'src', f), 'utf8')).join('\n') + '\n' + extra;
    if (C.CAR) {
        if (!raw.includes(CAR_STUB)) throw new Error('the car lists\' line is not in the sources');
        raw = raw.replace(CAR_STUB, carSource({ light: [C.LIX, C.LIY, C.LIZ] }));
    }
    const { src, count } = expandMacros(raw);
    return { src: declareImplicit(src), count };
}

const DOT = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const textBox = (id, x, y, width, height, fontSize, more = {}) => ({
    id, name: id, objectType: 'textBox', text: ' ',
    entity: { x, y, colour: '#e8edf5', bgColor: 'transparent', font: `${fontSize}px Nanum Gothic`, textAlign: 1, lineBreak: true,
        bold: false, underLine: false, strike: false, italic: false, fontSize, width, height, visible: true, ...more },
});

export function build(out, opt = {}) { return buildProject(out, opt).stats; }
export function buildProject(out, { name, more = {} } = {}) {
    const C = { ...consts, ...(more.CAR ? carConsts : {}), ...more };
    if (!name) name = `${NAME} v${VERSION}${C.CAR ? ' 스포츠카 시험판' : ''}`;
    const { src, count } = sources(C);
    // (tessvm's optimized build reads a number block as the number it is; a value put into a
    // variable is still made a number by `- 0`, and a comparison keeps its literal)
    const prog = compileProgram([src], { consts: C, constPool: false });
    // front to back
    const objects = [
        { ...textBox('help', 0, 0, 480, 270, 9, { visible: false, bgColor: '#141a26' }), script: prog.objectScripts.help },
        { ...textBox('btn', 0, 300, 40, 12, 8, { lineBreak: false, visible: false, textAlign: 0 }), script: prog.objectScripts.btn },
        { ...textBox('lbl', 0, 300, 86, 11, 8, { visible: false }), script: prog.objectScripts.lbl },
        { id: 'ui', name: 'ui', pictures: [{ id: 'p2', name: 'dot', buf: DOT, w: 1, h: 1 }], script: prog.objectScripts.ui },
        { id: 'pen', name: 'pen', pictures: [{ id: 'p1', name: 'dot', buf: DOT, w: 1, h: 1 }], script: prog.objectScripts.pen },
    ];
    for (const k of Object.keys(prog.objectScripts)) if (!objects.some(o => o.id === k)) throw new Error('script for an unknown object: ' + k);
    const project = packEnt(out, { name, tmpDir: path.join(HERE, '.pack'), variables: prog.variables, functions: prog.functions, messages: prog.messages, objects, speed: 60 });
    const blocks = prog.functions.reduce((a, f) => a + f.content.split('"type"').length - 1, 0) + JSON.stringify(objects.map(o => o.script)).split('"type"').length - 1;
    return { project, src, C, prog, stats: { macros: count, globals: prog.variables.filter(v => v.variableType === 'variable').length, lists: prog.variables.filter(v => v.variableType === 'list').length, functions: prog.functions.length, blocks, bytes: fs.statSync(out).size } };
}

if (process.argv[1] && import.meta.url === url.pathToFileURL(path.resolve(process.argv[1])).href) {
    const out = process.argv[2] || path.join(HERE, 'fluid.ent');
    const more = Object.fromEntries(process.argv.slice(3).filter(a => a.includes('=')).map(a => a.split('=')).map(([k, v]) => [k, Number(v)]));
    console.log('wrote', out, JSON.stringify(build(out, { more })));
}
