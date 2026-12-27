// Builds the work: data/pack.json (bake/data.mjs) + src/*.js (EJS with M_ macros) -> .ent.   The tools and what is the same come from ../circuit.
//   node build.mjs [out.ent] [--lint]   (out/test.ent; the one to open: node build.mjs "전차 시험 v0.0.ent")
import fs from 'node:fs'; import path from 'node:path'; import url from 'node:url';
import { compileProgram } from '../circuit/ejs.mjs'; import { expandMacros, declareImplicit } from '../circuit/inline.mjs'; import { packEnt } from '../circuit/pack.mjs';
import { ALPHA, RADIX, TOP, LOWEST, LETTERS } from '../circuit/tools/codec.mjs'; import { trim, lint } from '../glasscity/build.mjs';
const HERE = path.dirname(url.fileURLToPath(import.meta.url)), C = '../circuit/src/';
export const VERSION = '0.0', NAME = '전차 시험', JSON_MAX = 15.5e6, SPEED = 60, OUT = path.join(HERE, 'out', 'test.ent');
export const FILES = [C + 'codec.js', C + 'load.js', C + 'world.js', 'src/tank.js', 'src/trace.js', 'src/shade.js', 'src/smoke.js', 'src/render.js', 'src/place.js', 'src/view.js', 'src/main.js'];
const num = (x) => (Number.isInteger(x) ? String(x) : String(+x.toPrecision(7)));
const list = (n, a) => { if (a.length > 5000) throw new Error(`the list ${n} has ${a.length} items: the site keeps 5000`); return `let ${n} = [${a.map((x) => (typeof x === 'number' ? num(x) : JSON.stringify(x))).join(',')}];`; };
// paints: three colours, how much of the second and the third, how sharp the borders are; dust, how high the mud goes (m), how worn the edges are, 0
export const PAINTS = [
    [0.40, 0.29, 0.135, 0.105, 0.105, 0.042, 0.105, 0.040, 0.022, 0.30, 0.24, 9, 0.34, 0.62, 0.34, 0],      // German 1943: dark yellow, olive green, red brown (sprayed)
    [0.066, 0.075, 0.030, 0, 0, 0, 0, 0, 0, -9, -9, 9, 0.42, 0.62, 0.42, 0],                                 // Soviet green
    [0.082, 0.080, 0.044, 0, 0, 0, 0, 0, 0, -9, -9, 9, 0.40, 0.55, 0.3, 0],                                  // olive drab
];
const TN = 28, PN = 16;
export function sources() {
    const d = JSON.parse(fs.readFileSync(path.join(HERE, 'data/pack.json'), 'utf8')), t = [], first = []; for (const x of d.texts) { first.push(t.length + 1); for (let i = 0; i < x.length; i += LETTERS) t.push('P' + x.slice(i, i + LETTERS)); }
    const jobs = [], begin = []; for (const j of d.jobs) { begin.push(jobs.length + 1); jobs.push(...j, [0, 0, 0, 0, 0, 0, 0, 0, 0]); } begin.push(jobs.length + 1);
    const SET = d.maps.map((m) => { const l = m.look; return [m.n, m.step, m.top, l.green ? 3 : 2, l.green ? 1048572 : 699048, ...(l.trees ?? [1, 1, 1]), ...(l.clumps ?? [1, 1, 1]), l.asphalt ?? 1, ...(l.strip ?? [0.045, 0.3, 0.29]), ...(l.turn ?? [0, 0, 0, 0]), l.rivals ?? 1]; });
    // the tanks: where their bodies, wheels, ways begin and what they measure (src/place.js, src/tank.js)
    const TKI = [], TWL = [], TWZ = [], TWY = [], m = (v) => v / 1000;
    for (const k of d.tanks) { const [h] = k.origins; TKI.push(k.first, m(k.x), m(k.wheelR), k.wheels.length, TWL.length, m(h[1]), m(h[2]), TWZ.length, k.links, d.mats.findIndex((x) => x[9] === 'track') + 1, m(k.pitch), ...k.turret.map(m), ...k.gun.map(m), m(k.sprocket[0]), m(k.sprocket[1]), m(k.idler[0]), m(k.idler[1]), m(k.sprocket[2]), m(k.idler[2]), k.link2, ...k.wide, 0); TWL.push(...k.wheels.flatMap(([z, y, v]) => [m(z), m(y), v])); TWZ.push(...k.way.z.map(m)); TWY.push(...k.way.y.map(m)); }
    const K = { RADIX, TOP, LOWEST, LETTERS, TKN: 11, NOLINE: 4095, NMAP: d.maps.length, MPN: SET[0].length, HM: 1048576, HF: 2446677, HFM: 2708821, NF: 1048576, TRN: 699040, NODDS: d.ctx.all, TREEIMG: d.trees.rgb, NMAT: d.mats.length, TKN2: TN, PNN: PN, ITKC: d.tk.cam, ITKG: d.tk.grime, TKB: d.tk.bump, ITKP: d.tk.puff, SPX: 1548, SPZ: 1848 };
    Object.assign(K, { IALB: d.nShared + 1, IFAR: d.nShared + 2, IASP: d.images.findIndex((i) => i[0] === 'asphalt') + 1 });
    const head = [...Object.entries(K).map(([k, v]) => `const ${k} = ${v};`), `let PKA = ${JSON.stringify(ALPHA)};`, list('PKS', t), list('JB', jobs.flat()), list('JBS', begin), list('PKP', first), list('MPS', SET.flat()), list('IMS', d.images.flatMap((i) => [i[1], i[2]])),
        list('MT', d.mats.flatMap((m) => [...m.slice(0, 9).map((x) => +(+x).toPrecision(5)), 0, 0, 0])), list('SKY', d.sky.flatMap((s) => [...s.sun, ...s.E, s.top, s.img, ...s.sh.flat()])), 'const SKN = 35;', list('TKI', TKI), list('TWL', TWL), list('TWZ', TWZ), list('TWY', TWY), list('PNT', PAINTS.flat())].join('\n');
    const raw = head + '\n' + FILES.filter((f) => fs.existsSync(path.join(HERE, f))).map((f) => fs.readFileSync(path.join(HERE, f), 'utf8')).join('\n'), { src, count } = expandMacros(raw); return { src: declareImplicit(src), count, letters: d.texts.reduce((a, x) => a + x.length, 0) };
}
export function build(out = OUT) {
    const { src: whole, count, letters } = sources(), { src } = trim(whole), prog = compileProgram([src], { consts: {}, constPool: false, plainNumbers: true, skipZeroInit: true, changeGlobals: true });
    const main = { id: 'main', name: NAME, objectType: 'textBox', text: ' '.repeat(60), script: prog.objectScripts.main, entity: { x: 0, y: 0, colour: '#ffffff', bgColor: '#00000000', font: '13px Nanum Gothic', textAlign: 0, lineBreak: false, bold: false, underLine: false, strike: false, italic: false, fontSize: 13, width: 10, height: 15, visible: false } };
    const sizes = {}, tmpDir = path.join(HERE, '.pack', String(process.pid)); fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
    packEnt(out, { name: `${NAME} v${VERSION}`, tmpDir, variables: prog.variables, functions: prog.functions, messages: prog.messages, objects: [main], speed: SPEED, slim: true, sizes }); fs.rmSync(tmpDir, { recursive: true, force: true });
    if (sizes.json > JSON_MAX) throw new Error(`project.json is ${(sizes.json / 1e6).toFixed(2)} MB`);
    const blocks = prog.functions.reduce((a, f) => a + f.content.split('"type"').length - 1, 0) + JSON.stringify(main.script).split('"type"').length - 1;
    return { src, stats: { macros: count, letters, globals: prog.variables.filter((v) => v.variableType === 'variable').length, lists: prog.variables.filter((v) => v.variableType === 'list').length, functions: prog.functions.length, blocks, json: sizes.json, full: sizes.full, bytes: fs.statSync(out).size } };
}
if (process.argv[1] && import.meta.url === url.pathToFileURL(path.resolve(process.argv[1])).href) {
    const argv = process.argv.slice(2);
    if (argv.includes('--lint')) for (const [f, w] of Object.entries(lint(sources().src))) console.log(f.padEnd(12), w.join(' '));
    else { const out = argv.find((a) => !a.startsWith('--')) || OUT; console.log('wrote', out, JSON.stringify(build(out).stats)); }
}
