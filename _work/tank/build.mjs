// Builds the work: data/pack.json (bake/data.mjs) + src/*.js (EJS with M_ macros) -> .ent.   The tools and what is the same come from ../circuit.
//   node build.mjs [out.ent] [--lint]   (out/test.ent; the one to open: node build.mjs "../../전차전 v0.1.ent")
import fs from 'node:fs'; import path from 'node:path'; import url from 'node:url';
import { compileProgram } from '../circuit/ejs.mjs'; import { expandMacros, declareImplicit } from '../circuit/inline.mjs'; import { packEnt } from '../circuit/pack.mjs';
import { files as sounds } from './sounds.mjs'; import { WEN } from './bake/weak.mjs';
import { ALPHA, RADIX, TOP, LOWEST, LETTERS } from '../circuit/tools/codec.mjs'; import { trim, lint } from '../glasscity/build.mjs';
const HERE = path.dirname(url.fileURLToPath(import.meta.url)), C = '../circuit/src/';
export const VERSION = '0.1', NAME = '전차전', JSON_MAX = 15.5e6, SPEED = 60, OUT = path.join(HERE, 'out', 'test.ent');
export const FILES = [C + 'codec.js', 'src/load.js', 'src/world.js', 'src/tank.js', 'src/trace.js', 'src/shade.js', 'src/smoke.js', 'src/render.js', 'src/place.js', 'src/nav.js', 'src/drive.js', 'src/shell.js', 'src/mind.js', 'src/wits.js', 'src/aim.js', 'src/hitcam.js', 'src/hud.js', 'src/battle.js', 'src/sound.js', 'src/probe.js', 'src/main.js'];
const num = (x) => (Number.isInteger(x) ? String(x) : String(+x.toPrecision(7)));
const list = (n, a) => { if (a.length > 5000) throw new Error(`the list ${n} has ${a.length} items: the site keeps 5000`); return `let ${n} = [${a.map((x) => (typeof x === 'number' ? num(x) : JSON.stringify(x))).join(',')}];`; };
// paints: three colours, how much of the second and the third, how sharp the borders are; dust, how high the mud goes (m), how worn the edges are, 0
export const PAINTS = [
    [0.40, 0.29, 0.135, 0.105, 0.105, 0.042, 0.105, 0.040, 0.022, 0.30, 0.24, 9, 0.34, 0.62, 0.34, 0],      // German 1943: dark yellow, olive green, red brown (sprayed)
    [0.066, 0.075, 0.030, 0, 0, 0, 0, 0, 0, -9, -9, 9, 0.42, 0.62, 0.42, 0],                                 // Soviet green
    [0.082, 0.080, 0.044, 0, 0, 0, 0, 0, 0, -9, -9, 9, 0.40, 0.55, 0.3, 0],                                  // olive drab
];
const TN = 28, PN = 16;
// what a kind of tank is, SPN numbers (src/drive.js says which), its shells (SHN numbers: src/shell.js), what is inside it (INN numbers)
const NATION = { de: 1, su: 2, uk: 3, fr: 4, us: 5 }, KIND = { AP: 1, APHE: 2, APCR: 3, APDS: 4, HE: 5, HEAT: 6 }, WHAT = { commander: 1, gunner: 2, loader: 3, driver: 4, radio: 5, ammo: 6, engine: 7, gearbox: 8, fuel: 9, breech: 10, traverse: 11 }, IN = { hull: 0, turret: 1, gun: 2 };
// (what a tank lacks that is not finished yet)
const BLANK = { elev: [-5, 15], muzzle: 4000, sight: { at: [0, 2000, 500], zoom: [2.5], fov: [25] }, eye: [0, 2600, 0], mg: [], exhaust: [[0, 1200, -3000]], paint: PAINTS[1], inside: [['driver', 'hull', 0, 900, 1000, 230, 430, 300]], spec: { nation: 'uk', year: 1944, mass: 30, power: 400, speed: [40, 8], cross: 20, pivot: 0, turn: 16, traverse: 15, lay: 4, reload: 7, rounds: 60, crew: 1, shells: [['?', 'AP', 75, 7, 700, 0, [100, 90, 80, 70, 60]]] } };
export function specs(tanks) {
    const TKS = [], SHL = [], SHM = [], INS = [], TNM = []; const m = (v) => v / 1000, some = tanks.find((t) => t.spec && t.inside) ?? BLANK;
    for (const t0 of tanks) {
        const t = t0.spec && t0.inside ? t0 : (console.log('no spec yet:', t0.name), { ...some, ...Object.fromEntries(Object.entries(t0).filter(([, v]) => v !== undefined)) }), s = t.spec, G = t.gun, at = [t.origins[0], t.turret, t.gun], kw = s.power * 0.7355 * 0.72; TNM.push(t.name);
        TKS.push(s.mass, kw, s.speed[0] / 3.6, s.speed[1] / 3.6, s.cross / 3.6, s.turn, s.pivot, s.traverse, s.lay, t.elev[0], t.elev[1], s.reload, s.rounds, s.crew, m(t.muzzle), ...t.sight.at.map((v, i) => m(v - G[i])), t.sight.fov[0], t.sight.fov[1] ?? t.sight.fov[0], t.sight.zoom[0], t.sight.zoom[1] ?? t.sight.zoom[0], ...t.eye.map((v, i) => m(v - t.turret[i])),
            SHL.length / SHN, s.shells.length, INS.length / INN, t.inside.length, m(Math.max(...t.way.z)), m(Math.min(...t.way.z)), m(t.x + t.wide[0]), ...t.exhaust[0].map(m), NATION[s.nation], s.year);
        // (slower the farther it has flown: air on its face, by its calibre and weight)
        for (const [name, kind, cal, kg, v0, fill, pen] of s.shells) { SHM.push(name); SHL.push(KIND[kind], cal, kg, v0, fill, ...pen, 0.5 * 1.225 * (kind === 'HE' ? 0.3 : kind === 'APCR' ? 0.42 : 0.32) * Math.PI / 4 * (cal / 1000 * (kind === 'APDS' ? 0.6 : 1)) ** 2 / kg); }
        for (const [what, body, x, y, z, hx, hy, hz, n] of t.inside) { const o = at[IN[body]]; INS.push(WHAT[what], IN[body], m(x - o[0]), m(y - o[1]), m(z - o[2]), m(hx), m(hy), m(hz), n ?? 0); }
    }
    return { TKS, SHL, SHM, INS, TNM };
}
const SPN = 37, SHN = 11, INN = 9;
// which engine is heard (sounds.mjs): a petrol V12, a diesel V12, five car engines in one, a petrol V8
const SOUND = { tiger1: 1, t3485: 2, firefly: 3, arl44: 1, m4a3: 4 };
// (release: without src/probe.js and the lines that end with “// (tests)”)
export function sources(release = false) {
    const d = JSON.parse(fs.readFileSync(path.join(HERE, 'data', (process.env.PACK ?? 'pack') + '.json'), 'utf8')), t = [], first = []; for (const x of d.texts) { first.push(t.length + 1); for (let i = 0; i < x.length; i += LETTERS) t.push('P' + x.slice(i, i + LETTERS)); }
    const jobs = [], begin = []; for (const j of d.jobs) { begin.push(jobs.length + 1); jobs.push(...j, [0, 0, 0, 0, 0, 0, 0, 0, 0]); } begin.push(jobs.length + 1);
    const SET = d.maps.map((m) => { const l = m.look; return [m.top, ...(l.trees ?? [1, 1, 1]), ...(l.turn ?? [0, 0])]; });
    // the battle: FGN numbers a map: the point (x z radius), for each side five places to begin (x z heading) and five to go to (x z); the roads (for the little map): how many points, then each (0 0: all of them)
    const FGT = d.maps.flatMap((m) => [...m.fight.point, ...[0, 1].flatMap((s) => [...m.fight.spawn[s].flat(), ...m.fight.posts[s].flat()])]), RDS = d.maps.flatMap((m) => [...m.roads.flatMap(([, p]) => [p.length, ...p.flat().map(Math.round)]), 0]);
    // the tanks: where their bodies, wheels, ways begin and what they measure (src/place.js, src/tank.js)
    const TKI = [], TWL = [], TWZ = [], TWY = [], m = (v) => v / 1000;
    for (const k of d.tanks) { const [h] = k.origins; TKI.push(k.first, m(k.x), m(k.wheelR), k.wheels.length, TWL.length, m(h[1]), m(h[2]), TWZ.length, k.links, d.mats.findIndex((x) => x[9] === 'track') + 1, m(k.pitch), ...k.turret.map(m), ...k.gun.map(m), m(k.sprocket[0]), m(k.sprocket[1]), m(k.idler[0]), m(k.idler[1]), m(k.sprocket[2]), m(k.idler[2]), k.link2, ...k.wide, k.reach); TWL.push(...k.wheels.flatMap(([z, y, v]) => [m(z), m(y), v])); TWZ.push(...k.way.z.map(m)); TWY.push(...k.way.y.map(m)); }
    const K = { RADIX, TOP, LOWEST, LETTERS, NMAP: d.maps.length, MPN: SET[0].length, HM: 1048576, HF: 2446677, HFM: 2708821, NF: 1048576, TRN: 699040, NODDS: d.ctx.all, TREEIMG: d.trees.rgb, NMAT: d.mats.length, TKN2: TN, PNN: PN, ITKC: d.tk.cam, ITKG: d.tk.grime, TKB: d.tk.bump, ITKP: d.tk.puff };
    const S = specs(d.tanks); if (S.TKS.length !== SPN * d.tanks.length || S.TKS.some((v) => !Number.isFinite(v)) || S.INS.some((v) => !Number.isFinite(v)) || S.SHL.some((v) => !Number.isFinite(v))) throw new Error('specs ' + S.TKS.length / d.tanks.length); Object.assign(K, { ITRK: d.mats.findIndex((x) => x[9] === 'track') + 1, SPN, SHN, INN, WEN, NERA: d.eras.length, FGN: FGT.length / d.maps.length });
    Object.assign(K, { IALB: d.nShared + 1, IFAR: d.nShared + 2, IASP: d.images.findIndex((i) => i[0] === 'g_road') + 1 });
    const head = [...Object.entries(K).map(([k, v]) => `const ${k} = ${v};`), `const NAME = ${JSON.stringify(NAME)};`, `let PKA = ${JSON.stringify(ALPHA)};`, list('ENG', d.tanks.map((t) => SOUND[t.id] ?? 1)), list('PKS', t), list('JB', jobs.flat()), list('JBS', begin), list('ERF', d.eras.reduce((a, n) => [...a, a.at(-1) + n], [0])), list('ERT', d.eraNames), list('PKP', first), list('MPS', SET.flat()), list('IMS', d.images.flatMap((i) => [i[1], i[2]])),
        list('MT', d.mats.flatMap((m) => [...m.slice(0, 9).map((x) => +(+x).toPrecision(5)), 0, 0, 0])), list('SKY', d.sky.flatMap((s) => [...s.sun, ...s.E, s.top, s.img, ...s.sh.flat()])), 'const SKN = 35;', list('TKI', TKI), list('TWL', TWL), list('TWZ', TWZ), list('TWY', TWY), list('TKS', S.TKS), list('SHL', S.SHL), list('SHM', S.SHM), list('INS', S.INS), list('TNM', S.TNM), list('FGT', FGT), list('WEK', d.tanks.flatMap((t) => t.weak ?? d.tanks.find((x) => x.weak).weak)), list('RDS', RDS), list('MTI', d.maps.flatMap((m) => [m.title, m.info])), list('PNT', d.tanks.flatMap((t, i) => t.paint ?? PAINTS[i % 3]))].join('\n');
    const raw = head + '\n' + FILES.filter((f) => fs.existsSync(path.join(HERE, f)) && !(release && f === 'src/probe.js')).map((f) => fs.readFileSync(path.join(HERE, f), 'utf8')).join('\n').split('\n').filter((l) => !release || !/\/\/ \(tests\)\s*$/.test(l)).join('\n'), { src, count } = expandMacros(raw);
    return { src: declareImplicit(src), count, letters: d.texts.reduce((a, x) => a + x.length, 0) };
}
export function build(out = OUT, release = false) {
    const { src: whole, count, letters } = sources(release), { src } = trim(whole), prog = compileProgram([src], { consts: {}, constPool: false, plainNumbers: true, skipZeroInit: true, changeGlobals: true });
    // (a function of nothing but a `return` gets an "if false {}" from the compiler, for one with an empty body costs a frame at every call; the accelerator takes the empty branch for a frame that may go by and refuses such a one for the card. Looked for here, for trim() may have emptied it)
    const empty = prog.functions.filter((f) => { const b = JSON.parse(f.content)[0][0].statements?.[0] ?? []; return !b.length || b.length === 1 && b[0].type === '_if' && b[0].params[0]?.type === 'False'; }).map((f) => (f.content.match(/"function_field_label","params":\["([^"]+)/) ?? [])[1]); if (empty.length) throw new Error('nothing in the body of ' + empty.join(', '));
    const main = { id: 'main', name: NAME, objectType: 'textBox', text: ' '.repeat(60), script: prog.objectScripts.main, entity: { x: 0, y: 0, colour: '#ffffff', bgColor: '#00000000', font: '13px Nanum Gothic', textAlign: 0, lineBreak: false, bold: false, underLine: false, strike: false, italic: false, fontSize: 13, width: 10, height: 15, visible: false } };
    main.sounds = sounds(); const sizes = {}, tmpDir = path.join(HERE, '.pack', String(process.pid)); fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
    packEnt(out, { name: `${NAME} v${VERSION}`, tmpDir, variables: prog.variables, functions: prog.functions, messages: prog.messages, objects: [main], speed: SPEED, slim: true, sizes }); fs.rmSync(tmpDir, { recursive: true, force: true });
    if (sizes.json > JSON_MAX) throw new Error(`project.json is ${(sizes.json / 1e6).toFixed(2)} MB`);
    const blocks = prog.functions.reduce((a, f) => a + f.content.split('"type"').length - 1, 0) + JSON.stringify(main.script).split('"type"').length - 1;
    return { src, stats: { macros: count, letters, globals: prog.variables.filter((v) => v.variableType === 'variable').length, lists: prog.variables.filter((v) => v.variableType === 'list').length, functions: prog.functions.length, blocks, json: sizes.json, full: sizes.full, bytes: fs.statSync(out).size } };
}
if (process.argv[1] && import.meta.url === url.pathToFileURL(path.resolve(process.argv[1])).href) {
    const argv = process.argv.slice(2);
    if (argv.includes('--lint')) for (const [f, w] of Object.entries(lint(sources().src))) console.log(f.padEnd(12), w.join(' '));
    else { const out = argv.find((a) => !a.startsWith('--')) || OUT; console.log('wrote', out, JSON.stringify(build(out, argv.includes('--release')).stats)); }
}
