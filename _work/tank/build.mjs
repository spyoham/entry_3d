// Builds the work: data/pack.json (bake/data.mjs) + src/*.js (EJS with M_ macros) -> .ent.   The tools and what is the same come from ../circuit.
//   node build.mjs [out.ent] [--lint]   (out/test.ent; the one to open: node build.mjs "../../전차전 v0.1.ent")
import fs from 'node:fs'; import path from 'node:path'; import url from 'node:url';
import { compileProgram } from '../circuit/ejs.mjs'; import { expandMacros, declareImplicit } from '../circuit/inline.mjs'; import { packEnt } from '../circuit/pack.mjs';
import { files as sounds, tables as soundTables } from './sounds.mjs'; import { WEN } from './bake/weak.mjs'; import { SOFT } from './bake/mesh.mjs'; import { MATS } from './bake/parts.mjs';
import { ALPHA, RADIX, TOP, LOWEST, LETTERS } from '../circuit/tools/codec.mjs'; import { trim, lint } from '../glasscity/build.mjs'; import { chill } from './cold.mjs';
const HERE = path.dirname(url.fileURLToPath(import.meta.url)), C = '../circuit/src/';
export const VERSION = '0.7', NAME = '전차전', JSON_MAX = 15.5e6, SPEED = 60, OUT = path.join(HERE, 'out', 'test.ent');
export const FILES = [C + 'codec.js', 'src/load.js', 'src/world.js', 'src/tank.js', 'src/ears.js', 'src/pits.js', 'src/trace.js', 'src/shade.js', 'src/smoke.js', 'src/render.js', 'src/place.js', 'src/nav.js', 'src/drive.js', 'src/shell.js', 'src/field.js', 'src/mind.js', 'src/wits.js', 'src/aim.js', 'src/hitcam.js', 'src/hud.js', 'src/rank.js', 'src/keep.js', 'src/net.js', 'src/hall.js', 'src/battle.js', 'src/garage.js', 'src/sound.js', 'src/probe.js', 'src/main.js'];
// what runs as a text (cold.mjs): all of these files but the functions named after them
export const COLD = { 'src/ears.js': [], 'src/hud.js': ['houses'], 'src/rank.js': ['AT_비동기저장'], 'src/keep.js': [], 'src/net.js': ['rtGet', 'rtPut', 'postOut', 'serverLook'], 'src/hall.js': [], 'src/battle.js': ['treadsOff'], 'src/garage.js': ['glass'], 'src/hitcam.js': [], 'src/sound.js': [], 'src/mind.js': [], 'src/wits.js': [], 'src/aim.js': [], 'src/shell.js': [], 'src/field.js': [] };
// ... and of these files only the functions named here: what is done once in a while
export const COLD_TOO = { 'src/world.js': ['ldParts', 'ldTrees', 'ldTree2'], 'src/pits.js': ['pitsClear', 'pitMark', 'pitNew', 'bare'], 'src/smoke.js': ['fxShot', 'fxHeavy', 'fxBomb', 'fxBoom', 'fxEarth', 'fxDust', 'fxBurn', 'fxNew', 'fxScreen', 'fxFlash'], 'src/render.js': ['skySet', 'windStep', 'fogEye'], 'src/place.js': ['planePlace', 'planeBody', 'tanksRoom'], 'src/nav.js': ['blown', 'houseGone', 'leaves'], 'src/main.js': ['sizes', 'costs', 'takes'] };
const num = (x) => (Number.isInteger(x) ? String(x) : String(+x.toPrecision(7)));
/** A text in so many lines, none wider than so many Hangul letters (others count a little more than half) */
const wide = (s) => [...s].reduce((a, c) => a + (c.charCodeAt(0) > 0x2fff ? 1 : c === ' ' ? 0.3 : 0.6), 0);
// (a number and its unit stay together; the lines about as long as each other, not one word alone in the last)
export function lines(s, w, n, who = '') {
    const words = s.replace(/(\d) (?=(mm|cm|km|kg|m|t)(?![a-zA-Z]))/g, '$1~').split(/\s+/).filter(Boolean).map((x) => x.replace(/~/g, ' ')), at = (w) => { const out = ['']; for (const x of words) { const t = out.at(-1) ? out.at(-1) + ' ' + x : x; if (wide(t) <= w || !out.at(-1)) out[out.length - 1] = t; else out.push(x); } return out; };
    let out = at(w); if (out.length > n) throw new Error(`${who}: ${out.length} lines: ${s}`); for (let v = w - 0.5; v > w * 0.6; v -= 0.5) { const l = at(v); if (l.length > out.length || l.some((x) => wide(x) > w)) break; out = l; } while (out.length < n) out.push(''); return out;
}
const list = (n, a) => `let ${n} = [${a.map((x) => (typeof x === 'number' ? num(x) : JSON.stringify(x))).join(',')}];`;
// paints: three colours, how much of the second and the third, how sharp the borders are; dust, how high the mud goes (m), how worn the edges are, how much larger the patches are (0: 5 m a round of them; n: 256 / (51.2 - n) m, so 17: half as large again, 26: twice, -20: 0.7 times)
export const PAINTS = [
    [0.40, 0.29, 0.135, 0.105, 0.105, 0.042, 0.105, 0.040, 0.022, 0.30, 0.24, 9, 0.34, 0.62, 0.34, 0],      // German 1943: dark yellow, olive green, red brown (sprayed)
    [0.066, 0.075, 0.030, 0, 0, 0, 0, 0, 0, -9, -9, 9, 0.42, 0.62, 0.42, 0],                                 // Soviet green
    [0.082, 0.080, 0.044, 0, 0, 0, 0, 0, 0, -9, -9, 9, 0.40, 0.55, 0.3, 0],                                  // olive drab
];
// The numbers by which accounts are sealed (src/keep.js): data/seal.json, not in git, since the sources can be read by anybody. An account opens only in a work that was built with the same ones, so keep them for every later version.
// Lost? They are in every released work: build the sources of its commit with any six numbers, look up in out/….ent.json where KPK lies, and read the same six places of the released one (test/lib.mjs: the list vmS).
const SEALF = path.join(HERE, 'data/seal.json'), SEAL = fs.existsSync(SEALF) ? JSON.parse(fs.readFileSync(SEALF, 'utf8')).keys : [1000003, 2000003, 3000017, 4000037, 5000011, 6000011]; if (!fs.existsSync(SEALF)) console.log('no data/seal.json: accounts of the released work will not open in this one');
// the 2350 syllables that are written most (KS X 1001): a name becomes a number by them (src/keep.js)
const SYLLABLES = new TextDecoder('euc-kr').decode(Uint8Array.from(Array.from({ length: 25 * 94 }, (_, i) => [0xb0 + Math.floor(i / 94), 0xa1 + i % 94]).flat()));
const TN = 28, PN = 16;
// what a kind of tank is, SPN numbers (src/drive.js says which), its shells (SHN numbers: src/shell.js), what is inside it (INN numbers)
const NATION = { de: 1, su: 2, uk: 3, fr: 4, us: 5 }, KIND = { AP: 1, APHE: 2, APCR: 3, APDS: 4, HE: 5, HEAT: 6, APFSDS: 7, HESH: 8 }, WHAT = { commander: 1, gunner: 2, loader: 3, driver: 4, radio: 5, ammo: 6, engine: 7, gearbox: 8, fuel: 9, breech: 10, traverse: 11, apart: 12 }, IN = { hull: 0, turret: 1, gun: 2 };
// (what a tank lacks that is not finished yet)
const BLANK = { elev: [-5, 15], muzzle: 4000, sight: { at: [0, 2000, 500], zoom: [2.5], fov: [25] }, eye: [0, 2600, 0], mg: [], exhaust: [[0, 1200, -3000]], paint: PAINTS[1], inside: [['driver', 'hull', 0, 900, 1000, 230, 430, 300]], spec: { nation: 'uk', year: 1944, mass: 30, power: 400, speed: [40, 8], cross: 20, pivot: 0, turn: 16, traverse: 15, lay: 4, reload: 7, rounds: 60, crew: 1, shells: [['?', 'AP', 75, 7, 700, 0, [100, 90, 80, 70, 60]]] } };
// the muzzle of its machine gun from the trunnions: beside the gun, or on the roof where there is none
const gunPlace = (t) => { const g = t.mg.find((q) => q[3] === 'gun') ?? t.mg.find((q) => q[3] === 'roof') ?? [t.gun[0] - 300, t.gun[1], t.gun[2] + 1500]; return [0, 1, 2].map((i) => (g[i] - t.gun[i]) / 1000); };
export function specs(tanks) {
    const TKS = [], SHL = [], SHM = [], INS = [], TNM = []; const m = (v) => v / 1000, some = tanks.find((t) => t.spec && t.inside) ?? BLANK;
    for (const t0 of tanks) {
        const t = t0.spec && t0.inside ? t0 : (console.log('no spec yet:', t0.name), { ...some, ...Object.fromEntries(Object.entries(t0).filter(([, v]) => v !== undefined)) }), s = t.spec, G = t.gun, at = [t.origins[0], t.turret, t.gun], kw = s.power * 0.7355 * 0.72; TNM.push(t.name);
        TKS.push(s.mass, kw, s.speed[0] / 3.6, s.speed[1] / 3.6, s.cross / 3.6, s.turn, s.pivot, s.traverse, s.lay, t.elev[0], t.elev[1], s.reload, s.rounds, s.crew, m(t.muzzle), ...t.sight.at.map((v, i) => m(v - G[i])), t.sight.fov[0], t.sight.fov[1] ?? t.sight.fov[0], t.sight.zoom[0], t.sight.zoom[1] ?? t.sight.zoom[0], ...t.eye.map((v, i) => m(v - t.turret[i])),
            SHL.length / SHN, s.shells.length, INS.length / INN, t.inside.length, m(Math.max(...t.way.z)), m(Math.min(...t.way.z)), m(t.x + t.wide[0]), ...t.exhaust[0].map(m), NATION[s.nation], s.year, s.stab ?? 0, t.inside.some((x) => x[0] === 'loader') ? 3 : s.auto ? 0 : 1, t.inside.some((x) => x[0] === 'gunner') ? 2 : 1,
            (t.barrel ?? 1500) / 1000, { eye: 0, optical: 1, laser: 2 }[s.range ?? 'eye'], s.thermal ? 1 : 0, s.computer ? 1 : 0, Math.max(-9, ...t.inside.filter((x) => x[0] === 'engine').map((x) => m(x[4] - at[0][2] + x[7]))), s.smoke ?? 0, ...(s.ready ?? [0, 0]), ...(t.stop ?? [180, t.elev[0]]), OPEN.has(t0.id) ? 1 : 0, ...gunPlace(t));
        // (slower the farther it has flown: air on its face, by its calibre and weight)
        for (const [name, kind, cal, kg, v0, fill, pen] of s.shells) { if (name.length > 19) console.log('too long for its place on the screen:', t.name, name); SHM.push(name); SHL.push(KIND[kind], cal, kg, v0, fill, ...pen, 0.5 * 1.225 * (kind === 'HE' || kind === 'HESH' ? 0.3 : kind === 'APCR' ? 0.42 : 0.32) * Math.PI / 4 * (cal / 1000 * (kind === 'APDS' ? 0.6 : kind === 'APFSDS' ? 0.3 : 1)) ** 2 / kg); }
        for (const [what, body, x, y, z, hx, hy, hz, n] of t.inside) { const o = at[IN[body]]; INS.push(WHAT[what], IN[body], m(x - o[0]), m(y - o[1]), m(z - o[2]), m(hx), m(hy), m(hz), n ?? 0); }
    }
    return { TKS, SHL, SHM, INS, TNM };
}
const SPN = 54, SHN = 11, INN = 9;
// which engine is heard (snd/engines.py)
const SOUND = { pz3j: 5, t3476: 2, matilda2: 6, b1bis: 7, m4a1: 8, tiger1: 1, t3485: 2, firefly: 3, arl44: 1, m4a3: 4, pantherg: 1, is2: 2, centurion3: 10, amx13: 9, m26: 4,
    leopard1: 11, t62: 2, chieftain: 12, amx30: 13, m60a1: 11, leopard2: 11, t72b: 2, challenger1: 11, leclerc: 14, m1a1: 15,
    pz4f2: 5, kv1: 2, crusader3: 18, s35: 7, m3a1: 8, pz4h: 5, kv85: 2, churchill7: 17, m10: 16, m18: 8, tiger2: 1, t54: 2, comet: 10, bc25t: 9, m47: 21,
    kpz70: 11, t64a: 20, conqueror: 10, amx50: 1, m48a3: 11, leopard2a5: 11, t80u: 19, challenger2: 11, amx40: 13, m1a2: 15 };
// how much a tank is worth in the hands of the computer's crews (test/worth.mjs): the sides of a battle are shared out by it
const WORTH = { m4a1: 5.5, m3a1: -5.5, pz4f2: 5.5, pz3j: -5.5, t3476: 9.5, kv1: -9.5, crusader3: 0.5, matilda2: -0.5, b1bis: 5, s35: -5,
    m18: 3.5, m4a3: -3.5, tiger1: 6, pz4h: -6, t3485: 9, kv85: -9, firefly: 3.5, churchill7: -3.5, arl44: 9, m10: -9,
    centurion3: 9, comet: -9, bc25t: 1, amx13: -1, m47: 11, m26: -11, tiger2: 3.5, pantherg: -3.5, t54: 7, is2: -7,
    chieftain: 8, conqueror: -8, amx50: 1, amx30: -1, m60a1: 1.5, m48a3: -1.5, kpz70: 6.5, leopard1: -6.5, t64a: 6.5, t62: -6.5,
    amx40: 2, leclerc: -2, m1a2: 1.5, m1a1: -1.5, leopard2a5: 3, leopard2: -3, t80u: 6, t72b: -6, challenger2: 1, challenger1: -1 }; // (96 battles an era, 2026-12-31: each value ±2.5)
// whose turret has no roof: bullets and splinters find its men (src/shell.js)
const OPEN = new Set(['m10', 'm18']);
// (how hard each material is: the same in the game and in the tools)
{ const T = JSON.parse(/ TSO = (\[[^\]]*\])/.exec(fs.readFileSync(path.join(HERE, 'src/tank.js'), 'utf8'))[1]); if (T.length !== MATS.length || MATS.some((m, i) => T[i] !== (SOFT[m] ?? 1))) throw new Error('src/tank.js TSO and bake/mesh.mjs SOFT differ'); }
// which tanks can spray oil into their exhaust to make smoke
const FUMES = new Set(['t62', 't72b', 'm1a1', 'challenger2', 'm1a2', 'amx40']);
// where the tanks' bodies, wheels, ways begin (the ways: among those of their era, which come with its text) and what they measure (src/place.js, src/tank.js); track: the material of the tracks
export function measures(tanks, track, eras = [tanks.length]) {
    const TKI = [], TWL = [], m = (v) => v / 1000, from = new Set(eras.reduce((a, n) => [...a, a.at(-1) + n], [0])); let way = 0;
    for (const [i, k] of tanks.entries()) { const [h] = k.origins; if (from.has(i)) way = 0; TKI.push(k.first, m(k.x), m(k.wheelR), k.wheels.length, TWL.length, m(h[1]), m(h[2]), way, k.links, track, m(k.pitch), ...k.turret.map(m), ...k.gun.map(m), m(k.sprocket[0]), m(k.sprocket[1]), m(k.idler[0]), m(k.idler[1]), m(k.sprocket[2]), m(k.idler[2]), k.link2, ...k.wide, k.reach); TWL.push(...k.wheels.flatMap(([z, y, v]) => [m(z), m(y), v])); way += k.way.z.length; }
    return { TKI, TWL };
}
/** All that the lists of the work say of these tanks, for a game that runs already (tools/serve.mjs) */
export function rows(tanks, track) { return { ...measures(tanks, track), TKS: specs(tanks).TKS, PNT: tanks.flatMap((t, i) => t.paint ?? PAINTS[i % 3]) }; }
// (release: without src/probe.js and the lines that end with “// (tests)”)
export function sources(release = false) {
    const d = JSON.parse(fs.readFileSync(path.join(HERE, 'data', (process.env.PACK ?? 'pack') + '.json'), 'utf8')), t = [], first = []; for (const x of d.texts) { first.push(t.length + 1); for (let i = 0; i < x.length; i += LETTERS) t.push('P' + x.slice(i, i + LETTERS)); }
    const jobs = [], begin = []; for (const j of d.jobs) { begin.push(jobs.length + 1); jobs.push(...j, [0, 0, 0, 0, 0, 0, 0, 0, 0]); } begin.push(jobs.length + 1);
    const SET = d.maps.map((m) => { const l = m.look; return [m.top, ...(l.trees ?? [1, 1, 1]), ...(l.turn ?? [0, 0]), ...(l.title ?? [708, 1076, 40]), ...m.fog, l.dry ? 1 : 0, m.fight.range ?? 420]; });
    // the battle: FGN numbers a map: the point (x z radius), for each side five places to begin (x z heading) and five to go to (x z), the place to try a tank and its five targets (x z heading; tools/trial.py); the roads (for the little map): how many points, then each (0 0: all of them)
    const FGT = d.maps.flatMap((m) => [...m.fight.point, ...[0, 1].flatMap((s) => [...m.fight.spawn[s].flat(), ...m.fight.posts[s].flat()]), ...m.fight.trial.flat()]), RDS = d.maps.flatMap((m) => [...m.roads.flatMap(([, p]) => [p.length, ...p.flat().map(Math.round)]), 0]);
    // the tanks: where their bodies, wheels, ways begin and what they measure (src/place.js, src/tank.js)
    const { TKI, TWL } = measures(d.tanks, d.mats.findIndex((x) => x[9] === 'track') + 1, d.eras);
    const K = { RADIX, TOP, LOWEST, LETTERS, NMAP: d.maps.length, MPN: SET[0].length, HM: 1048576, HF: 2446677, HFM: 2708821, NF: 1048576, TRN: 699040, NODDS: d.ctx.all, TREEIMG: d.trees.rgb, NMAT: d.mats.length, TKN2: TN, PNN: PN, ITKC: d.tk.cam, ITKG: d.tk.grime, TKB: d.tk.bump, ITKP: d.tk.puff };
    const S = specs(d.tanks); if (S.TKS.length !== SPN * d.tanks.length || S.TKS.some((v) => !Number.isFinite(v)) || S.INS.some((v) => !Number.isFinite(v)) || S.SHL.some((v) => !Number.isFinite(v))) throw new Error('specs ' + S.TKS.length / d.tanks.length); Object.assign(K, { ITRK: d.mats.findIndex((x) => x[9] === 'track') + 1, SPN, SHN, INN, WEN, NERA: d.eras.length, FGN: FGT.length / d.maps.length });
    Object.assign(K, { IALB: d.nShared + 1, IFAR: d.nShared + 2, IASP: d.images.findIndex((i) => i[0] === 'g_road') + 1 });
    const snd = soundTables(); Object.assign(K, snd.K);
    const head = [...Object.entries(K).map(([k, v]) => `const ${k} = ${v};`), `const NAME = ${JSON.stringify(NAME)};`, `let PKA = ${JSON.stringify(ALPHA)};`, `let KPH = ${JSON.stringify(SYLLABLES)};`, list('KPK', SEAL), list('ENG', d.tanks.map((t) => SOUND[t.id] ?? 1)), ...Object.entries(snd.L).map(([n, l]) => list(n, l)), list('ESK', d.tanks.map((t) => (FUMES.has(t.id) ? 1 : 0))), list('PKS', t), list('JB', jobs.flat()), list('JBS', begin), list('STR', d.tanks.map((t) => WORTH[t.id] ?? 0)), list('ERF', d.eras.reduce((a, n) => [...a, a.at(-1) + n], [0])), list('ERT', d.eraNames), list('ERP', d.eraMaps ?? d.eras.map(() => 1)), list('ERJ', d.jets ?? d.eras.map(() => 0)), list('PKP', first), list('MPS', SET.flat()), list('IMS', d.images.flatMap((i) => [i[1], i[2]])),
        list('MT', d.mats.flatMap((m) => [...m.slice(0, 9).map((x) => +(+x).toPrecision(5)), 0, 0, 0])), list('SKY', d.sky.flatMap((s) => [...s.sun, ...s.E, s.top, s.img, ...s.sh.flat()])), 'const SKN = 35;', list('TKI', TKI), list('TWL', TWL), list('TKS', S.TKS), list('SHL', S.SHL), list('SHM', S.SHM), list('INS', S.INS), list('TNM', S.TNM), list('ABT', d.tanks.flatMap((t) => lines((t.about ?? []).join(' '), 27, 3, t.name))), list('FGT', FGT), list('WEK', d.tanks.flatMap((t) => t.weak ?? d.tanks.find((x) => x.weak).weak)), list('RDS', RDS), list('MTI', d.maps.flatMap((m) => [m.title, m.info, m.goal])), list('PNT', d.tanks.flatMap((t, i) => t.paint ?? PAINTS[i % 3]))].join('\n');
    const raw = head + '\n' + FILES.filter((f) => fs.existsSync(path.join(HERE, f)) && !(release && f === 'src/probe.js')).map((f) => fs.readFileSync(path.join(HERE, f), 'utf8')).join('\n').split('\n').filter((l) => !release || !/\/\/ \(tests\)\s*$/.test(l)).join('\n'), { src, count } = expandMacros(raw);
    // (two functions of one name: the later one would take the place of the other, in all files. So it was in v0.7: the picture's mark() was net.js's, the tracks were gone from the ground and the card's program was made anew with every tank lost)
    const seen = new Set(); for (const [, n] of src.matchAll(/^(?:function|let|const) ([\w$가-힣]+)/gm)) { if (seen.has(n)) throw new Error('there are two of the name ' + n); seen.add(n); }
    return { src: declareImplicit(src), count, letters: d.texts.reduce((a, x) => a + x.length, 0) };
}
/** The program as it is compiled: trimmed, the cold functions as a text (COLD=0: all of it as blocks) */
export function program(release = false, set = COLD) {
    const { src: whole, count, letters } = sources(release), { src: warm } = trim(whole); if (process.env.COLD === '0') return { src: warm, count, letters, cold: null };
    const there = new Set([...warm.matchAll(/(?:^|[\s;}])function ([\w$]+)\(/g)].map((m) => m[1])), names = Object.entries(set).flatMap(([f, not]) => [...fs.readFileSync(path.join(HERE, f), 'utf8').matchAll(/^function ([\w$]+)\(/gm)].map((m) => m[1]).filter((n) => !/^M_/.test(n) && there.has(n) && !not.includes(n))).concat(set === COLD ? Object.values(COLD_TOO).flat().filter((n) => there.has(n) && !(process.env.WARM ?? '').split(',').includes(n)) : []);
    const cold = chill(warm, names, { alphabet: ALPHA, letters: LETTERS, profile: !!process.env.COLD_PROFILE, keep: ['WEK', 'RDS', 'FGT', 'SKY', 'ESK', 'ENG', 'SHL'], rooms: { MNY: 24, GAL: 80, GE: 32, GF: 0, SEE: 0, HCS: 0, SKX: 72, SKZ: 72, SKT: 72, SDQ: 16, SDN: 16, SDX: 16, SDZ: 16, SDV: 16, HSL: 44, FLH: 40, FLO: 40, HFG: 12, HFT: 12, NPV: 24, NPA: 24, NPT: 24, NPR: 24, NPG: 24, NPK: 24, NPP: 24, NPL: 24, NPB: 24, NPN: 24, NPE: 24, NPS: 24, RMV: 4, RMA: 4, RMH: 4, RMF: 4, RME: 4, RMM: 4, RMT: 4, RMN: 4, NSL: 10, NSK: 10, NKT: 10, SDK: 10, EVQ: 24, EVA: 24, NHQ: 64, ...Object.fromEntries([...'XYZUVWPQRT'].map((c) => ['BU' + c, 24])) } }); return { src: cold.src, count, letters: letters + cold.stats.letters, cold };
}
export function build(out = OUT, release = false) {
    // (only the engines that are there)
    const ENGS = new Set(JSON.parse(fs.readFileSync(path.join(HERE, 'data', (process.env.PACK ?? 'pack') + '.json'), 'utf8')).tanks.map((t) => SOUND[t.id] ?? 1));
    const { src, count, letters, cold } = program(release), prog = compileProgram([src], { consts: {}, constPool: false, plainNumbers: true, skipZeroInit: true, changeGlobals: true });
    // (RT_…: what everybody who has the work open shares, on Entry's real-time server)
    for (const v of prog.variables) if (v.name.startsWith('RT_')) { v.name = v.name.slice(3); v.isRealTime = true; }
    for (const v of prog.variables) if ((v.array?.length ?? 0) > 5000) throw new Error(`the list ${v.name} has ${v.array.length} items: the site keeps 5000`);
    // (a function of nothing but a `return` gets an "if false {}" from the compiler, for one with an empty body costs a frame at every call; the accelerator takes the empty branch for a frame that may go by and refuses such a one for the card. Looked for here, for trim() may have emptied it)
    const empty = prog.functions.filter((f) => { const b = JSON.parse(f.content)[0][0].statements?.[0] ?? []; return !b.length || b.length === 1 && b[0].type === '_if' && b[0].params[0]?.type === 'False'; }).map((f) => (f.content.match(/"function_field_label","params":\["([^"]+)/) ?? [])[1]); if (empty.length) throw new Error('nothing in the body of ' + empty.join(', '));
    const main = { id: 'main', name: NAME, objectType: 'textBox', text: ' '.repeat(60), script: prog.objectScripts.main, entity: { x: 0, y: 0, colour: '#ffffff', bgColor: '#00000000', font: '13px Nanum Gothic', textAlign: 0, lineBreak: false, bold: false, underLine: false, strike: false, italic: false, fontSize: 13, width: 10, height: 15, visible: false } };
    main.sounds = sounds(ENGS); const sizes = {}, tmpDir = path.join(HERE, '.pack', String(process.pid)); fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
    packEnt(out, { name: NAME, // (always the same: what a player has reached is kept under the work's name when it runs from the file)
         tmpDir, variables: prog.variables, functions: prog.functions, messages: prog.messages, objects: [main], speed: SPEED, slim: true, sizes }); fs.rmSync(tmpDir, { recursive: true, force: true });
    // (where the tests find what lies in the machine's memory)
    fs.writeFileSync(out + '.json', JSON.stringify({ map: cold?.map ?? {}, fns: cold?.fns ?? [] }));
    if (sizes.json > JSON_MAX) throw new Error(`project.json is ${(sizes.json / 1e6).toFixed(2)} MB`);
    const blocks = prog.functions.reduce((a, f) => a + f.content.split('"type"').length - 1, 0) + JSON.stringify(main.script).split('"type"').length - 1;
    return { src, cold, stats: { ...(cold?.stats ?? {}), macros: count, letters, globals: prog.variables.filter((v) => v.variableType === 'variable').length, lists: prog.variables.filter((v) => v.variableType === 'list').length, functions: prog.functions.length, blocks, json: sizes.json, full: sizes.full, bytes: fs.statSync(out).size } };
}
if (process.argv[1] && import.meta.url === url.pathToFileURL(path.resolve(process.argv[1])).href) {
    const argv = process.argv.slice(2);
    if (argv.includes('--lint')) for (const [f, w] of Object.entries(lint(sources().src))) console.log(f.padEnd(12), w.join(' '));
    else { const out = argv.find((a) => !a.startsWith('--')) || OUT; console.log('wrote', out, JSON.stringify(build(out, argv.includes('--release')).stats)); }
}
