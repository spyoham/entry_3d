// Builds the game: data/pack.json (bake/data.mjs) + src/*.js (EJS with M_ macros) -> .ent
//   node build.mjs [out.ent] [--lint]
import fs from 'node:fs'; import path from 'node:path'; import url from 'node:url';
import { createRequire } from 'node:module';
import { compileProgram } from './ejs.mjs'; import { expandMacros, declareImplicit } from './inline.mjs'; import { packEnt } from './pack.mjs';
import { ALPHA, RADIX, TOP, LOWEST, LETTERS } from './tools/codec.mjs';
import { sounds } from './sounds.mjs';
import { trim, lint } from '../glasscity/build.mjs';
const HERE = path.dirname(url.fileURLToPath(import.meta.url));
export const VERSION = '0.1', NAME = '광선 서킷', JSON_MAX = 15.5e6, SPEED = 60;
export const OUT = path.join(HERE, '..', '..', `${NAME} v${VERSION}.ent`);
export const FILES = ['codec.js', 'load.js', 'trace.js', 'shade.js', 'render.js', 'carspec.js', 'phys.js', 'race.js', 'sound.js', 'hud.js', 'main.js'];
const num = (x) => (Number.isInteger(x) ? String(x) : String(+x.toPrecision(7)));
const list = (n, a) => `let ${n} = [${a.map((x) => (typeof x === 'number' ? num(x) : JSON.stringify(x))).join(',')}];`;
export function sources() {
    const d = JSON.parse(fs.readFileSync(path.join(HERE, 'data/pack.json'), 'utf8')), t = [];
    for (let i = 0; i < d.text.length; i += LETTERS) t.push('P' + d.text.slice(i, i + LETTERS));
    const C = { RADIX, TOP, LOWEST, LETTERS, NLINE: d.n, LSTEP: d.step, TKN: 11, NOLINE: 2047, HM: 1048576, HF: 2446677, HFM: 2708821, NF: 1048576, TRN: 699040, cS: d.ctx.cS, cM: d.ctx.cM, cI: d.ctx.cI, cV: d.ctx.cV, cRR: d.ctx.cR, NODDS: d.ctx.all, TREEIMG: d.trees.rgb, NMAT: d.mats.length, NCAR: d.cars.length, NJOB: d.jobs.length };
    const im = (n) => d.images.findIndex((i) => i[0] === n) + 1; Object.assign(C, { IALB: im('albedo'), IFAR: im('farcol'), IASP: im('asphalt') });
    const head = [...Object.entries(C).map(([k, v]) => `const ${k} = ${v};`), `let PKA = ${JSON.stringify(ALPHA)};`, list('PKS', t),
        `// the jobs of load.js`, list('JB', [...d.jobs.flat(), 0, 0, 0, 0, 0, 0, 0, 0, 0]), `// pictures: width, height`, list('IMS', d.images.flatMap((i) => [i[1], i[2]])),
        `// materials, 16 numbers: kind, lamp, rough, metal, coat, r, g, b, picture; its first pixel - 1, width, height are put in as the game starts`,
        list('MT', d.mats.flatMap((m) => [m[0], m[1], m[2], m[3], m[4], m[5], m[6], m[7], m[8], 0, 0, 0, 0, 0, 0, 0])), `const MPAINT = 0;`, list('MPT', d.cars.map((c) => d.mats.findIndex((m) => new RegExp('^' + c.name + '/(paint|Material.001|car_paint|Body_Color|main_body)$').test(m[9])) + 1)),
        `// skies: the sun's direction 3, its light 3, the brightest, the picture, then 9 x 3 numbers for the light from all sides`, list('SKY', d.sky.flatMap((s) => [...s.sun, ...s.E, s.top, s.img, ...s.sh.flat()])), `const SKN = 35;`,
        `// the cars' wheels, front and rear: x, y, z, radius, width`, list('CWH', d.cars.flatMap((c) => c.wheels.flatMap((w) => [w.x, w.y, w.z, w.r, w.w])))].join('\n');
    const raw = head + '\n' + FILES.filter((f) => fs.existsSync(path.join(HERE, 'src', f))).map((f) => fs.readFileSync(path.join(HERE, 'src', f), 'utf8')).join('\n');
    const { src, count } = expandMacros(raw); return { src: declareImplicit(src), count, letters: d.text.length };
}
const textBox = (id, x, y, width, height, fontSize, more = {}) => ({ id, name: id, objectType: 'textBox', text: ' ', entity: { x, y, colour: '#ffffff', bgColor: 'transparent', font: `${fontSize}px Nanum Gothic`, textAlign: 0, lineBreak: true, bold: false, underLine: false, strike: false, italic: false, fontSize, width, height, visible: false, ...more } });
export function build(out = OUT, opts = {}) {
    const { src: whole, count, letters } = sources(), { src } = trim(whole);
    const prog = compileProgram([src], { consts: {}, constPool: false, plainNumbers: true, skipZeroInit: true, changeGlobals: true });
    const main = textBox('main', 0, 0, 10, 15, 13, { lineBreak: false, bgColor: '#00000000' }); main.name = NAME; main.text = ' '.repeat(60); main.script = prog.objectScripts.main; main.sounds = sounds();
    const sizes = {}, tmpDir = path.join(HERE, '.pack', String(process.pid)); fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
    packEnt(out, { name: opts.name ?? `${NAME} v${VERSION}`, tmpDir, variables: prog.variables, functions: prog.functions, messages: prog.messages, objects: [main], speed: SPEED, slim: process.env.SLIM !== '0', sizes }); fs.rmSync(tmpDir, { recursive: true, force: true });
    if (sizes.json > JSON_MAX) throw new Error(`project.json is ${(sizes.json / 1e6).toFixed(2)} MB: the site takes ${(JSON_MAX / 1e6).toFixed(1)} MB`);
    const blocks = prog.functions.reduce((a, f) => a + f.content.split('"type"').length - 1, 0) + JSON.stringify(main.script).split('"type"').length - 1;
    return { src, stats: { macros: count, letters, globals: prog.variables.filter((v) => v.variableType === 'variable').length, lists: prog.variables.filter((v) => v.variableType === 'list').length, functions: prog.functions.length, blocks, json: sizes.json, full: sizes.full, bytes: fs.statSync(out).size } };
}
if (process.argv[1] && import.meta.url === url.pathToFileURL(path.resolve(process.argv[1])).href) {
    const argv = process.argv.slice(2);
    if (argv.includes('--lint')) for (const [f, w] of Object.entries(lint(sources().src))) console.log(f.padEnd(12), w.join(' '));
    else { const out = argv.find((a) => !a.startsWith('--')) || OUT; console.log('wrote', out, JSON.stringify(build(out).stats)); }
}
