// The cars: out/cars/<uid>.* -> out/cars/<name>.pak.json: what is seen from outside only, fewer triangles, light from the sky at every corner,
// body and wheels apart, sizes as the real car's. Of the body only one half (x > 0) is kept, the game mirrors it; what is not the same on both
// sides (whole: 1: inside, plates, writing) is kept as it is.   node bake/cars.mjs [name ...]
import fs from 'node:fs'; import path from 'node:path';
import { MeshoptSimplifier as S } from '../node_modules/meshoptimizer/meshopt_simplifier.js';
import { HERE, load, box } from './carlib.mjs';
await S.ready;
// what a material is: k 0 as it is, 1 paint, 2 glass, 3 a lamp (g: which: 1 head, 2 tail and brake, 3 day light); tx: its picture's most pixels a side; w 1: turns with the wheel
const P = { paint: { k: 1, rough: 0.35, metal: 0 }, chrome: { col: [0.80, 0.81, 0.82], metal: 1, rough: 0.08 }, black: { col: [0.012, 0.012, 0.013], rough: 0.5 }, rubber: { col: [0.018, 0.018, 0.019], rough: 0.8 }, glass: { k: 2, col: [0.55, 0.60, 0.60] }, dark: { k: 2, col: [0.16, 0.17, 0.18] }, disc: { col: [0.36, 0.36, 0.37], metal: 1, rough: 0.35 } };
// a number plate at the back, its writing as strokes (its maker left the place for it empty): the upper edge at (y, z), the lower one h lower and d farther ahead
const quads = (name, L) => { const n = L.length, pos = new Float32Array(n * 18), nrm = new Float32Array(n * 18); L.forEach(([x0, y0, z0, x1, y1, z1], i) => { pos.set([x0, y0, z0, x1, y0, z0, x1, y1, z1, x0, y0, z0, x1, y1, z1, x0, y1, z1], i * 18); for (let k = 2; k < 18; k += 3) nrm[i * 18 + k] = -1; }); return { name, tris: n * 2, pos, nrm, uv: new Float32Array(n * 12), map: -1, color: [1, 1, 1], rough: 0.4, meshes: [], here: 1 }; };
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 7: 'abc', N: 'fabce' };
const plate = (y, z, h, d, text, wide) => {
    const L = [], at = (x0, v0, x1, v1, o) => [x0, y - h * v0, z + d * v0 - o, x1, y - h * v1, z + d * v1 - o], W = 0.052 * wide, S = 0.074 * wide; let x = text.length * S / 2;
    for (const c of text) { const l = x - (S - W) / 2, r = l - W, t = 0.011 * wide, v = 0.1, s = { a: [l, .18, r, .18 + v], g: [l, .45, r, .45 + v], d: [l, .72, r, .72 + v], f: [l, .18, l - t, .5], e: [l, .5, l - t, .82], b: [r + t, .18, r, .5], c: [r + t, .5, r, .82] }; for (const k of SEG[c] ?? '') L.push(at(...s[k], 0.004)); x -= S; }
    return [quads('plate', [at(0.262 * wide, 0, -0.262 * wide, 1, 0)]), quads('letters', L), quads('black', [[0.45, y + 0.03, z + 0.05, -0.45, y - h - 0.03, z + 0.09]])];
};
export const CARS = {
    p1: { uid: 'd805bec0', wb: 2.670, tyre: ['tires'], body: 27000, wheel: 4200, mats: {
        main_body: { k: 1, tx: 1024 }, wing: { k: 1, tx: 512 }, side_mirrors: { k: 1, tx: 256 }, Carbon: { tx: 256, rough: 0.35, col: [0.7, 0.7, 0.7] }, rims: { tx: 256, rough: 0.35, metal: 0 }, tires: { tx: 256, rough: 0.8 }, tire_logo: { tx: 256, rough: 0.7 },
        brake: { tx: 128, rough: 0.5, still: 1 }, disk: P.disc, disk_circles: { tx: 128, metal: 1, rough: 0.4 }, interior: { tx: 256, rough: 0.8, whole: 1 }, plastic: { tx: 128, rough: 0.6 }, windshieldwindows: P.dark, headlight_glass: { k: 2, col: [0.86, 0.88, 0.9] }, tail_light_glass: { k: 2, col: [0.7, 0.3, 0.25] },
        headlight_light: { k: 3, g: 1, col: [1, 1, 1] }, headlight_inside_strips: { k: 3, g: 3, col: [1, 1, 1] }, tail_light_light1: { k: 3, g: 2, col: [1, 0.05, 0.02] }, tail_light_light2: { k: 3, g: 2, col: [1, 0.05, 0.02] }, tail_light_light13: { k: 3, g: 2, col: [1, 0.05, 0.02] }, tail_light_light4: { k: 3, g: 2, col: [1, 0.05, 0.02] },
        back_extra_3_lights: { tx: 128, rough: 0.4 }, side_mirrors_glass: P.chrome, exhaust: P.chrome, back_body_metal: { tx: 256, rough: 0.5 } } },
    p930: { uid: '8568d9d1', wb: 2.272, tyre: ['930_tire'], body: 27000, wheel: 4200, drop: ['material_0', 'coat', '930_wunderbaum'], cut: (b) => b[1] > 1.42, mats: {
        paint: P.paint, '930_rim': { tx: 256, metal: 1, rough: 0.25 }, '930_tire': { tx: 256, rough: 0.8 }, '930_chromes': { tx: 256, metal: 1, rough: 0.2 }, '930_plastics': { tx: 512, rough: 0.6, whole: (x, y, z) => y > 0.5 && Math.abs(x) < 0.66 && z > -1.0 && z < 0.8 }, '930_lights': { tx: 512, rough: 0.12, coat: 1 }, '930_lights_refraction': { k: 2, col: [0.8, 0.82, 0.84] }, black: P.black, glass: P.glass, plate: { tx: 256, rough: 0.4, whole: 1 }, '930_stickers': { tx: 128, rough: 0.5, whole: 1 } } },
    m3: { uid: '8fa21fe9', one: 1, wb: 2.565, tyre: ['Material.018'], body: 27000, wheel: 7000, mats: {
        'Material.001': P.paint, 'Material.018': P.rubber, 'Material.009': { col: [0.62, 0.63, 0.64], metal: 1, rough: 0.28 }, 'Material.043': { col: [0.62, 0.63, 0.64], metal: 1, rough: 0.28 }, 'Material.044': P.black, 'Material.042': P.disc, 'Material.002': P.black, 'Material.012': P.chrome, 'Material.005': P.glass, 'Material.014': { k: 2, col: [0.6, 0.05, 0.04] }, 'Material.015': { k: 2, col: [0.85, 0.35, 0.03] }, 'Material.011': { k: 2, col: [0.9, 0.9, 0.9] }, Material: { k: 2, col: [0.85, 0.86, 0.88] }, 'Material.022': { k: 2, col: [0.85, 0.86, 0.88] }, 'Material.017': P.chrome, 'Material.013': P.chrome, 'Material.007': P.chrome, 'Material.026': P.disc, 'Material.016': { tx: 256, rough: 0.4, whole: 1 }, 'Material.029': { tx: 256, rough: 0.4, whole: 1 }, 'Material.003': P.black, 'Material.008': { col: [0.02, 0.02, 0.022], rough: 0.9, whole: 1 } } },
    r32: { uid: '8810e677', one: 1, wb: 2.615, tyre: ['rubber'], body: 24000, wheel: 4600, mats: {
        car_paint: P.paint, rubber: { tx: 256, rough: 0.8 }, brake_disc: P.disc, brake_disc1: P.disc, wheel_metal: { col: [0.10, 0.075, 0.05], metal: 1, rough: 0.4 }, plastic: P.black, interior: { col: [0.025, 0.025, 0.028], rough: 0.85, whole: 1 }, metal: P.disc, logo1: P.chrome, chrome: P.chrome, 'nothing.': { col: [0.004, 0.004, 0.004], rough: 1 }, numberplate: { tx: 256, rough: 0.4, whole: 1 }, clear_glass: P.glass, orange_glass: { k: 2, col: [0.85, 0.35, 0.03] }, dark_red_glass: { k: 2, col: [0.45, 0.02, 0.02] }, red_glass: { k: 2, col: [0.65, 0.03, 0.03] }, misc: P.black, mirror: P.chrome, backlight_chrome: P.chrome, backlight: { k: 3, g: 2, tx: 128, col: [1, 1, 1] }, logo3: { col: [0.3, 0.02, 0.02], rough: 0.4 }, logo4: { col: [0.8, 0.8, 0.8], rough: 0.4 }, logo2: { col: [0.6, 0, 0.01], rough: 0.4 } } },
    c8: { uid: '790c40cc', wb: 2.722, turn: 1, tyre: ['Tire_Treads', 'Tire_Sidewall'], body: 28000, wheel: 4600, mats: {
        Body_Color: P.paint, Windshield: P.glass, Other_Glasses_than_Windshield: P.dark, Dark_Engine_View_Glass: P.dark, material: { tx: 256, metal: 1, rough: 0.3 }, Tire_Treads: { tx: 256, rough: 0.8 }, Tire_Sidewall: { tx: 256, rough: 0.75 }, Brake_Disc: { tx: 256, metal: 1, rough: 0.35 }, Misc: { tx: 256, rough: 0.5 }, Misc_2: { tx: 256, rough: 0.5, still: 1 }, Black: P.black, Plastic: P.black, Painted_Black: { col: [0.01, 0.01, 0.01], rough: 0.2, coat: 1 }, Engine_Cover: P.black, Invisible_Unimportant_Black: { col: [0.004, 0.004, 0.004], rough: 1 }, Interior: { tx: 256, rough: 0.7, whole: 1 }, Lights: { tx: 256, rough: 0.15, metal: 0 }, Day_Lights: { k: 3, g: 3, tx: 128, col: [1, 1, 1] }, Headlights: { k: 3, g: 1, tx: 128, col: [1, 1, 1] }, Taillights: { k: 3, g: 2, tx: 128, col: [1, 1, 1] }, Brake_Lights: { k: 3, g: 2, tx: 128, col: [1, 1, 1] }, Reverse_Lights: { tx: 128, rough: 0.2 }, Chrome: P.chrome, Mirror: P.chrome, Interior_Aluminium: P.disc, Aluminium: P.disc, Carbon_Fiber: { tx: 128, rough: 0.2 } } },
};
Object.assign(CARS, {
    // ---- the newer ones
    lpi: { uid: 'd76b9488', turn: 1, wb: 2.700, tyre: ['Material.025'], body: 27000, wheel: 4600, mats: {
        'Material.012': P.paint, 'Material.025': P.rubber, 'Material.011': { col: [0.06, 0.06, 0.065], metal: 1, rough: 0.3 }, 'Material.020': P.disc, 'Material.042': { col: [0.55, 0.012, 0.012], rough: 0.35, still: 1 }, 'Material.002': { col: [0.022, 0.022, 0.024], rough: 0.42 }, 'Material.003': { ...P.chrome, whole: (x, y, z) => z > 1.9 || (z < -1.7 && y > 0.55) }, 'Material.007': { col: [0.012, 0.012, 0.013], rough: 0.2, coat: 1 }, 'Material.009': { k: 3, g: 2, col: [1, 0.05, 0.02] }, 'Material.004': P.dark, 'Material.008': { k: 2, col: [0.86, 0.88, 0.9] },
        'Material.013': { tx: 64, rough: 0.4, whole: 1 }, 'Material.017': { col: [0.01, 0.01, 0.01], rough: 0.9 }, 'Material.018': { col: [0.012, 0.012, 0.012], rough: 0.9 }, 'Material.005': { k: 3, g: 3, col: [1, 1, 1] }, 'Material.016': P.chrome, 'Material.010': P.chrome, 'Material.029': { tx: 128, rough: 0.4, whole: 1 }, 'Material.001': { tx: 128, rough: 0.4, whole: 1 }, 'Lamborghini-text-logo-1440x900': { tx: 64, rough: 0.4, whole: 1 } } },
    z: { uid: 'db9a5f7a', one: 1, drop: ['4909024830658970136_1'], wb: 2.550, tyre: ['Material.002'], body: 27000, wheel: 4600, mats: {
        'Material.001': P.paint, 'Material.002': P.rubber, 'Material.007': { col: [0.012, 0.012, 0.013], rough: 0.22, coat: 1 }, 'Material.004': { col: [0.05, 0.045, 0.045], metal: 1, rough: 0.3 }, 'Material.008': { ...P.chrome, whole: (x, y, z) => Math.abs(x) < 0.12 }, 'Material.006': { col: [0.015, 0.015, 0.016], rough: 0.85 }, 'Material.010': { k: 3, g: 3, col: [1, 1, 1] }, 'Material.011': { col: [0.01, 0.008, 0.008], rough: 0.2, coat: 1 }, 'Material.003': P.disc, 'Material.012': { k: 3, g: 2, col: [1, 0.04, 0.02] }, 'Material.005': P.dark, 'Material.009': { k: 2, col: [0.86, 0.88, 0.9] } } },
    ts: { uid: '68d8ef21', wb: 2.450, tyre: ['Material.036'], body: 27000, wheel: 4600, drop: ['Material.013'], mats: {
        'Material.024': P.paint, 'Material.036': P.rubber, 'Material.025': { col: [0.30, 0.30, 0.31], metal: 1, rough: 0.28 }, 'Material.009': P.black, 'Material.006': { col: [0.012, 0.012, 0.012], rough: 0.85 }, 'Material.019': { k: 2, col: [0.55, 0.05, 0.04] }, 'Material.032': P.black, 'Material.016': P.black, 'Material.027': P.black, 'Material.015': P.chrome, 'Material.028': { col: [0.01, 0.01, 0.01], rough: 0.4 }, 'Material.021': P.black, 'Material.023': { col: [0.16, 0.16, 0.16], rough: 0.5 }, 'Material.017': { k: 3, g: 1, col: [1, 1, 1] }, 'Material.035': P.disc, 'material_0': P.chrome, 'Material.014': P.disc, 'Material.005': { k: 3, g: 3, col: [1, 1, 1] }, 'Material.004': { col: [0.01, 0.01, 0.01], rough: 0.9 }, 'Material.020': P.chrome, 'Material.002': P.black, 'Material.031': P.chrome, 'Material.003': P.chrome, 'Material.026': P.dark, 'Material.011': P.black, 'Material.022': { k: 2, col: [0.86, 0.88, 0.9] }, 'Material.012': P.chrome, Material: { k: 3, g: 2, col: [1, 0.05, 0.02] }, 'Material.029': { col: [0.25, 0.25, 0.25], metal: 1, rough: 0.35, whole: 1 }, 'Material.001': P.black, 'Material.030': { col: [0.62, 0.50, 0.015], rough: 0.35, still: 1 }, 'Material.018': P.black, 'Material.008': { col: [0.02, 0.02, 0.02], rough: 0.4, whole: 1 }, 'Material.038': P.chrome, 'Material.010': P.chrome, 'Material.034': P.disc, 'Material.007': { k: 3, g: 2, col: [1, 0.05, 0.02] }, 'Material.053': { tx: 64, rough: 0.4, whole: 1 } } },
    // (a few parts of this one are not its maker's own work: they are left away, and the light across the back is that maker's own glass)
    gt: { uid: 'a48a8c4a', one: 1, square: (p) => /^rubber/.test(p), wb: 2.900, tyre: ['rubber.001', 'rubber.002', 'rubber.003'], body: 28000, wheel: 4600, drop: ['Ground', 'intTexButtons', '2022_Audi_RS_e-tron_GT_Material__2125663843', '2022_Audi_RS_e-tron_GT_Material__2125663848', '2022_Audi_RS_e-tron_GT_Material__2125663850.001', '2022_Audi_RS_e-tron_GT_BrakeLights2', 'intFabricDk', 'Aluminum', 'intPlasticDkmatte.001', 'SeatLeather', 'Body_plastic.001', 'Rubber', 'intMetallDk', 'Chrome'],
        split: (p, m, c, B) => (p === 'HeadlightsGlassEevee' && c[2] * B.fwd < 0 ? 'back' : p), mats: {
        BodyMain: P.paint, BodyMainPatterned: { k: 0, col: [0.03, 0.03, 0.032], rough: 0.4 }, 'rubber.001': P.rubber, 'rubber.002': P.rubber, 'rubber.003': P.rubber, CarbonFiber: { col: [0.014, 0.015, 0.016], rough: 0.25, coat: 1 }, InteriorBlack: { col: [0.015, 0.015, 0.015], rough: 0.9 }, DiskBlack: { col: [0.012, 0.012, 0.013], rough: 0.25, coat: 1 }, 'DiskBlack.001': { col: [0.012, 0.012, 0.013], rough: 0.25, coat: 1 }, DiskMEtalLight: { col: [0.6, 0.58, 0.56], metal: 1, rough: 0.25 }, 'DiskMEtalLight.001': { col: [0.6, 0.58, 0.56], metal: 1, rough: 0.25 }, HeadlightsGlassEevee: { k: 2, col: [0.86, 0.88, 0.9] }, back: { k: 3, g: 2, col: [1, 0.05, 0.02] }, CarBottom: { col: [0.012, 0.012, 0.012], rough: 0.9 }, BrakeCaliper: { col: [0.6, 0.02, 0.02], rough: 0.3, still: 1 }, 'Material.001': { col: [0.6, 0.02, 0.02], rough: 0.3, still: 1 }, 'silver.002': P.disc, 'silver.003': P.disc, Binnana: { col: [0.01, 0.01, 0.01], rough: 0.25, coat: 1 }, Windows: P.dark, TintedWindows: P.dark, TintedWindows2: P.dark, ObgonOyna: P.chrome, Carbon: P.black, GrayMetal: P.disc, LedLights: { k: 3, g: 3, col: [1, 1, 1] }, GlossyBlue: P.black, HeadlightMetal: P.disc, WhiterMetal: P.disc, NumberPlate: { tx: 128, rough: 0.4, whole: 1 }, ColorHeadlightSide: P.black } },
    // (this one's maker has it nearly all in one colour: what is what goes by the meshes' names)
    i30: { uid: '82f2c746', one: 1, turn: 1, re: (n, x, y, z) => (n === 'paint' && z < -1.5 && y < 0.372 ? 'under2' : n), cutY: ['paint', 0.372], more: plate(0.505, -1.965, 0.09, 0.03, '30N 21', 0.8), square: (p, m) => /WHEEL/.test(m) && !/_1$/.test(m), wb: 2.650, tyre: ['tyre'], body: 27000, wheel: 4600, split: (p, m, c, B) => {
        if (/WHEEL/.test(m)) { const w = B.wheel(c); return w.r > 0.735 ? 'tyre' : w.in ? 'disc' : 'rim'; }
        if (/^zapas01[12]/.test(m) || /^szyba/.test(m)) return 'glass'; if (/^zapas013|^rama|^Plane|^Cube|^zapas016|^grill|^lampa|^zapas019|^zapas021/.test(m)) return 'black'; if (/^rzeba002/.test(m)) return 'under';
        if (/^swiat/.test(m)) return 'tail'; if (/^rzeba004/.test(m)) return 'clear'; if (/^zapas00[567]/.test(m)) return 'dim'; if (/^zapas002/.test(m)) return 'day'; return /zapas.016/.test(p) ? 'paint' : /^plastki/.test(p) ? 'black' : /^biae/.test(p) ? 'lens' : /^wnetrza_prz|^szary/.test(p) ? 'dim' : /^wnetrza/.test(p) ? 'disc' : /^Material.14[568]|^material_0|^Material.197/.test(p) ? 'tail' : p; }, mats: {
        under2: { col: [0.016, 0.016, 0.017], rough: 0.45 }, plate: { col: [0.86, 0.87, 0.88], rough: 0.4, whole: 1 }, letters: { col: [0.02, 0.02, 0.03], rough: 0.5, whole: 1 }, lens: { k: 3, g: 1, col: [1, 1, 1] }, dim: { col: [0.06, 0.06, 0.065], rough: 0.4 },
        paint: P.paint, glass: P.dark, black: { col: [0.014, 0.014, 0.015], rough: 0.3, coat: 1 }, under: { col: [0.012, 0.012, 0.012], rough: 0.9 }, tail: { k: 2, col: [0.42, 0.015, 0.015] }, clear: { k: 2, col: [0.86, 0.88, 0.9] }, day: { k: 3, g: 3, col: [1, 1, 1] }, tyre: P.rubber, rim: { col: [0.10, 0.10, 0.105], metal: 1, rough: 0.3 }, disc: P.disc, 'czerwony_swita_ty': { k: 3, g: 2, col: [1, 0.05, 0.02] } } },
});
const avg = (pic) => { let r = 0, g = 0, b = 0; const n = pic.d.length / 4; for (let i = 0; i < pic.d.length; i += 4) { r += pic.d[i]; g += pic.d[i + 1]; b += pic.d[i + 2]; } return [r / n / 255, g / n / 255, b / n / 255]; };

/** Pictures of depth from all round -> f(x, y, z, nx, ny, nz): seen from anywhere, and the share of the sky it sees */
function views(tris, dirs, res) {
    const V = dirs.map((d) => {
        const up = Math.abs(d[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], c = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nz = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l); };
        const r = nz(c(up, d)), u = c(d, r); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        for (const t of tris) for (let i = 0; i < t.length; i += 3) { const x = t[i] * r[0] + t[i + 1] * r[1] + t[i + 2] * r[2], y = t[i] * u[0] + t[i + 1] * u[1] + t[i + 2] * u[2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        const W = Math.ceil((x1 - x0) / res) + 3, H = Math.ceil((y1 - y0) / res) + 3, Z = new Float32Array(W * H).fill(-1e9);
        for (const t of tris) for (let i = 0; i < t.length; i += 9) {
            const X = [], Y = [], D = []; for (let k = 0; k < 9; k += 3) { const a = t[i + k], b = t[i + k + 1], e = t[i + k + 2]; X.push((a * r[0] + b * r[1] + e * r[2] - x0) / res + 1); Y.push((a * u[0] + b * u[1] + e * u[2] - y0) / res + 1); D.push(a * d[0] + b * d[1] + e * d[2]); }
            const ar = (X[1] - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (Y[1] - Y[0]); if (Math.abs(ar) < 1e-9) continue;
            const a0 = Math.max(0, Math.ceil(Math.min(...X))), a1 = Math.min(W - 1, Math.floor(Math.max(...X))), b0 = Math.max(0, Math.ceil(Math.min(...Y))), b1 = Math.min(H - 1, Math.floor(Math.max(...Y)));
            for (let y = b0; y <= b1; y++) for (let x = a0; x <= a1; x++) { const w1 = ((x - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (y - Y[0])) / ar, w2 = ((X[1] - X[0]) * (y - Y[0]) - (x - X[0]) * (Y[1] - Y[0])) / ar; if (w1 < 0 || w2 < 0 || w1 + w2 > 1) continue; const z = D[0] + (D[1] - D[0]) * w1 + (D[2] - D[0]) * w2, q = y * W + x; if (z > Z[q]) Z[q] = z; }
        }
        return { d, r, u, x0, y0, W, H, Z };
    });
    return (x, y, z, nx, ny, nz, eps) => {
        let seen = 0, sum = 0, all = 0;
        for (const v of V) {
            const c = v.d[0] * nx + v.d[1] * ny + v.d[2] * nz; const w = Math.max(0, c);
            const px = Math.round((x * v.r[0] + y * v.r[1] + z * v.r[2] - v.x0) / res + 1), py = Math.round((x * v.u[0] + y * v.u[1] + z * v.u[2] - v.y0) / res + 1), D = x * v.d[0] + y * v.d[1] + z * v.d[2];
            const ok = px < 0 || py < 0 || px >= v.W || py >= v.H || D >= v.Z[py * v.W + px] - eps; if (ok) seen++;
            const sky = v.d[1] > 0 ? 1 : 0.35; all += w * sky; if (ok) sum += w * sky;
        }
        return [seen, all > 0 ? sum / all : 0.5];
    };
}
const sphere = (n, low) => { const o = []; for (let i = 0; i < n; i++) { const y = 1 - (2 * i + 1) / n; if (y < low) continue; const r = Math.sqrt(1 - y * y), a = i * 2.399963; o.push([Math.cos(a) * r, y, Math.sin(a) * r]); } return o; };

function shrink(groups, want) {
    // groups: [{ pos, nrm, uv, mat }] of loose triangles -> the same with fewer; one tolerance for all
    const M = groups.map((g) => {
        const n = g.pos.length / 3, key = new Map(), idx = new Uint32Array(n), P = [], A = [];
        for (let i = 0; i < n; i++) { const k = [Math.round(g.pos[i * 3] * 5000), Math.round(g.pos[i * 3 + 1] * 5000), Math.round(g.pos[i * 3 + 2] * 5000), Math.round(g.nrm[i * 3] * 30), Math.round(g.nrm[i * 3 + 1] * 30), Math.round(g.nrm[i * 3 + 2] * 30), g.tex ? Math.round(g.uv[i * 2] * 2000) : 0, g.tex ? Math.round(g.uv[i * 2 + 1] * 2000) : 0].join(); let j = key.get(k); if (j === undefined) { j = P.length / 3; key.set(k, j); P.push(g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]); A.push(g.nrm[i * 3], g.nrm[i * 3 + 1], g.nrm[i * 3 + 2], g.uv[i * 2], g.uv[i * 2 + 1]); } idx[i] = j; }
        return { g, idx, P: new Float32Array(P), A: new Float32Array(A) };
    });
    const run = (e) => M.map((m) => { const t = m.g.fine ? e * 0.4 : m.g.mat.k === 3 || m.g.mat.k === 2 ? e * 0.6 : e; const [ix] = S.simplifyWithAttributes(m.idx, m.P, 3, m.A, 5, [0.06, 0.06, 0.06, m.g.tex ? 0.5 : 0, m.g.tex ? 0.5 : 0], null, 0, t, m.g.fine ? ['ErrorAbsolute', 'Prune'] : ['ErrorAbsolute', 'Prune', 'Permissive']); return ix; });
    let lo = 0, hi = 0.03, best = null; const tot = (r) => r.reduce((a, x, i) => a + x.length / 3 * (groups[i].half ? 2 : 1), 0);
    if (tot(M.map((m) => m.idx)) <= want) best = M.map((m) => m.idx); else for (let k = 0; k < 11; k++) { const e = (lo + hi) / 2, r = run(e); if (tot(r) > want) lo = e; else { hi = e; best = r; } }
    if (!best) best = run(0.05);
    return { err: hi, groups: M.map((m, i) => ({ mat: m.g.mat, half: m.g.half, idx: best[i], P: m.P, A: m.A })) };
}
/** Loose groups -> one indexed mesh. */
function mesh(groups, sky) {
    const key = new Map(), V = [], T = []; for (const g of groups) for (let i = 0; i < g.idx.length; i += 3) { const v = [g.idx[i], g.idx[i + 1], g.idx[i + 2]]; if (v[0] === v[1] || v[1] === v[2] || v[0] === v[2]) continue; const q = []; for (const j of v) {
        const p = [g.P[j * 3], g.P[j * 3 + 1], g.P[j * 3 + 2]], n = [g.A[j * 5], g.A[j * 5 + 1], g.A[j * 5 + 2]]; if (g.half && p[0] < 0.0005 && Math.abs(n[0]) < 0.35) n[0] = 0; const l = Math.hypot(...n) || 1, m = n.map((x) => x / l), s = Math.abs(m[0]) + Math.abs(m[1]) + Math.abs(m[2]);
        let u = m[0] / s, w = m[1] / s; if (m[2] < 0) { const t = (1 - Math.abs(w)) * (u >= 0 ? 1 : -1); w = (1 - Math.abs(u)) * (w >= 0 ? 1 : -1); u = t; }
        const ao = Math.round(Math.min(1, sky(p[0] + m[0] * 0.012, p[1] + m[1] * 0.012, p[2] + m[2] * 0.012, m[0], m[1], m[2], 0.012)[1] * 1.08) * 15), tx = g.mat.tx ? 1 : 0;
        const r = [Math.round(p[0] * SCALE), Math.round(p[1] * SCALE), Math.round(p[2] * SCALE), Math.round((u + 1) * 127), Math.round((w + 1) * 127), tx ? Math.round(g.A[j * 5 + 3] * 1024) : 0, tx ? Math.round(g.A[j * 5 + 4] * 1024) : 0, ao], k = r.join();
        let id = key.get(k); if (id === undefined) { id = V.length; key.set(k, id); V.push(r); } q.push(id); } T.push([...q, g.mat.id]); }
    return { V, T };
}
/** Triangles cut off at x = 0: what is left of them on the side x > 0. */
function clip(g) {
    const pos = [], nrm = [], uv = []; const put = (a) => { pos.push(...a.slice(0, 3)); nrm.push(...a.slice(3, 6)); uv.push(...a.slice(6)); };
    for (let i = 0; i < g.pos.length / 9; i++) { const P = [0, 1, 2].map((k) => [...g.pos.subarray(i * 9 + k * 3, i * 9 + k * 3 + 3), ...g.nrm.subarray(i * 9 + k * 3, i * 9 + k * 3 + 3), ...g.uv.subarray(i * 6 + k * 2, i * 6 + k * 2 + 2)]), o = [];
        for (const p of P) if (Math.abs(p[0]) < 0.0004) p[0] = 0; if (P.every((p) => p[0] <= 0)) continue;
        for (let k = 0; k < 3; k++) { const a = P[k], b = P[(k + 1) % 3]; if (a[0] >= 0) o.push(a); if (a[0] * b[0] < 0) { const t = a[0] / (a[0] - b[0]), c = a.map((x, j) => x + (b[j] - x) * t); c[0] = 0; o.push(c); } }
        for (let k = 1; k + 1 < o.length; k++) { put(o[0]); put(o[k]); put(o[k + 1]); } }
    return { ...g, half: 1, pos: Float32Array.from(pos), nrm: Float32Array.from(nrm), uv: Float32Array.from(uv) };
}
/** A part whose triangles are cut in two where they cross the height y. */
function cutAt(p, y) {
    const T = []; for (let i = 0; i < p.tris; i++) {
        const P = [0, 1, 2].map((k) => [...p.pos.subarray(i * 9 + k * 3, i * 9 + k * 3 + 3), ...p.nrm.subarray(i * 9 + k * 3, i * 9 + k * 3 + 3), ...p.uv.subarray(i * 6 + k * 2, i * 6 + k * 2 + 2)]);
        for (const s of [1, -1]) { const o = []; for (let k = 0; k < 3; k++) { const a = P[k], b = P[(k + 1) % 3], da = (a[1] - y) * s, db = (b[1] - y) * s; if (da >= 0) o.push(a); if (da * db < 0) { const t = da / (da - db), c = a.map((x, j) => x + (b[j] - x) * t); c[1] = y; o.push(c); } } if (o.length < 3 || o.every((v) => v[1] === y)) continue; for (let k = 1; k + 1 < o.length; k++) T.push([o[0], o[k], o[k + 1]]); }
    }
    const n = T.length, r = { ...p, tris: n, pos: new Float32Array(n * 9), nrm: new Float32Array(n * 9), uv: new Float32Array(n * 6) }; T.forEach((t, i) => t.forEach((v, k) => { r.pos.set(v.slice(0, 3), i * 9 + k * 3); r.nrm.set(v.slice(3, 6), i * 9 + k * 3); r.uv.set(v.slice(6), i * 6 + k * 2); })); return r;
}
export const SCALE = 1000;
/** A model that stands askew: turned so that its four wheels are where a car's are. sel(material, mesh): the tyres. */
function square(parts, sel) {
    const P = []; for (const p of parts) for (const [m, at, n] of p.meshes) if (sel(p.name, m)) for (let i = at * 9; i < (at + n) * 9; i += 3) P.push([p.pos[i], p.pos[i + 1], p.pos[i + 2]]);
    const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2, C = [P[0]]; while (C.length < 4) C.push(P.reduce((a, p) => (Math.min(...C.map((c) => d2(c, p))) > Math.min(...C.map((c) => d2(c, a))) ? p : a)));
    for (let k = 0; k < 12; k++) { const S = C.map(() => [0, 0, 0, 0]); for (const p of P) { let b = 0; for (let i = 1; i < 4; i++) if (d2(p, C[i]) < d2(p, C[b])) b = i; for (let q = 0; q < 3; q++) S[b][q] += p[q]; S[b][3]++; } S.forEach((s, i) => { C[i] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]; }); }
    // (the middle of what is farthest out: the tread)
    for (let k = 0; k < 6; k++) for (let i = 0; i < 4; i++) { const L = P.filter((p) => C.every((c) => d2(p, C[i]) <= d2(p, c))), R = Math.max(...L.slice(0, 1).map((p) => d2(p, C[i])), L.reduce((a, p) => Math.max(a, d2(p, C[i])), 0)), b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const p of L) for (let q = 0; q < 3; q++) { b[q] = Math.min(b[q], p[q]); b[q + 3] = Math.max(b[q + 3], p[q]); } if (R) C[i] = [0, 1, 2].map((q) => (b[q] + b[q + 3]) / 2); }
    const D = [1, 2, 3].sort((a, b) => d2(C[0], C[a]) - d2(C[0], C[b])), [side, axle, diag] = D.map((i) => C[i]), sub = (a, b) => a.map((x, i) => x - b[i]), nz = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l); }, add = (a, b) => a.map((x, i) => x + b[i]), x3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    let f = nz(sub(add(axle, diag), add(C[0], side))); const big = f.map(Math.abs).indexOf(Math.max(...f.map(Math.abs))); if (f[big] < 0) f = f.map((x) => -x); let l = sub(add(C[0], axle), add(side, diag)); const t = l[0] * f[0] + l[1] * f[1] + l[2] * f[2]; l = nz(l.map((x, i) => x - f[i] * t)); let u = x3(f, l); if (u[1] < 0) { l = l.map((x) => -x); u = x3(f, l); }
    console.log('squared: forward', f.map((x) => x.toFixed(3)).join(), 'up', u.map((x) => x.toFixed(3)).join()); for (const p of parts) for (const a of [p.pos, p.nrm]) for (let i = 0; i < a.length; i += 3) { const v = [a[i], a[i + 1], a[i + 2]]; [l, u, f].forEach((e, q) => { a[i + q] = v[0] * e[0] + v[1] * e[1] + v[2] * e[2]; }); }
}
/** Parts of very many triangles: fewer first, as long as nobody could tell (0.4 mm in 4.5 m). */
function fewer(p) {
    if (p.tris < 30000) return p; const key = new Map(), idx = new Uint32Array(p.tris * 3), P = [], A = []; for (let i = 0; i < p.tris * 3; i++) { const k = [p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2], p.nrm[i * 3].toFixed(1), p.nrm[i * 3 + 1].toFixed(1), p.nrm[i * 3 + 2].toFixed(1), p.map >= 0 ? p.uv[i * 2] : 0, p.map >= 0 ? p.uv[i * 2 + 1] : 0].join(); let j = key.get(k); if (j === undefined) { j = P.length / 3; key.set(k, j); P.push(p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2]); A.push(p.nrm[i * 3], p.nrm[i * 3 + 1], p.nrm[i * 3 + 2], p.uv[i * 2], p.uv[i * 2 + 1]); } idx[i] = j; }
    const b = box(p.pos), size = Math.max(b[3] - b[0], b[5] - b[2], b[4] - b[1]), [ix] = S.simplifyWithAttributes(idx, new Float32Array(P), 3, new Float32Array(A), 5, [0.05, 0.05, 0.05, p.map >= 0 ? 0.5 : 0, p.map >= 0 ? 0.5 : 0], null, 0, 0.0002, ['Prune', 'Permissive']), n = ix.length / 3, o = { ...p, tris: n, pos: new Float32Array(n * 9), nrm: new Float32Array(n * 9), uv: new Float32Array(n * 6) };
    ix.forEach((j, i) => { for (let q = 0; q < 3; q++) { o.pos[i * 3 + q] = P[j * 3 + q]; o.nrm[i * 3 + q] = A[j * 5 + q]; } o.uv[i * 2] = A[j * 5 + 3]; o.uv[i * 2 + 1] = A[j * 5 + 4]; }); return o;
}
/** Parts whose triangles are different things: split(material, mesh, middle, about) says what each is. */
function splitUp(parts, c) {
    const cut = new Map(), W = parts.flatMap((p) => p.meshes.filter((m) => /WHEEL/.test(m[0]) && !/_1$/.test(m[0])).map((m) => { const b = box(p.pos.subarray(m[1] * 9, (m[1] + m[2]) * 9)); return { c: [0, 1, 2].map((k) => (b[k] + b[k + 3]) / 2), r: (b[4] - b[1]) / 2, w: b[3] - b[0] }; }));
    const B = { fwd: 1, wheel: (q) => { const w = W.reduce((a, x) => (Math.hypot(x.c[0] - q[0], x.c[2] - q[2]) < Math.hypot(a.c[0] - q[0], a.c[2] - q[2]) ? x : a)); return { r: Math.hypot(q[1] - w.c[1], q[2] - w.c[2]) / w.r, in: Math.abs(q[0]) < Math.abs(w.c[0]) + w.w * 0.12 && Math.hypot(q[1] - w.c[1], q[2] - w.c[2]) / w.r < 0.56 }; } };
    for (const p of parts) for (const [m, at, n] of p.meshes) for (let i = at; i < at + n; i++) { const a = i * 9, q = [0, 1, 2].map((k) => (p.pos[a + k] + p.pos[a + 3 + k] + p.pos[a + 6 + k]) / 3), to = c.by ? c.by(p, i) : c.split(p.name, m, q, B); let l = cut.get(to); if (!l) cut.set(to, l = { p, L: [] }); l.L.push(p, i); }
    return [...cut].map(([name, { p, L }]) => { const n = L.length / 2, o = { ...p, name, tris: n, pos: new Float32Array(n * 9), nrm: new Float32Array(n * 9), uv: new Float32Array(n * 6) }; for (let j = 0; j < n; j++) { const s = L[j * 2], i = L[j * 2 + 1]; o.pos.set(s.pos.subarray(i * 9, i * 9 + 9), j * 9); o.nrm.set(s.nrm.subarray(i * 9, i * 9 + 9), j * 9); o.uv.set(s.uv.subarray(i * 6, i * 6 + 6), j * 6); } return o; });
}
async function make(name) {
    const c = CARS[name], t0 = Date.now(), m = load(c.uid), flip = c.turn ? -1 : 1; let parts = m.parts.filter((p) => !(c.drop ?? []).includes(p.name) && p.tris > 0); if (c.square) square(parts, c.square); if (c.split) parts = splitUp(parts, c); parts = parts.map(fewer);
    const all = parts.filter((p) => p.tris > 2).reduce((b, p) => { const d = box(p.pos); return b.map((x, i) => (i < 3 ? Math.min(x, d[i]) : Math.max(x, d[i]))); }, [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]);
    const mx = (all[0] + all[3]) / 2, mz = (all[2] + all[5]) / 2, W = {};
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { let b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const p of parts) if (c.tyre.includes(p.name)) { const d = box(p.pos, (x, y, z) => (x - mx) * sx > 0 && (z - mz) * sz > 0); b = b.map((x, i) => (i < 3 ? Math.min(x, d[i]) : Math.max(x, d[i]))); } W[`${sx},${sz}`] = { c: [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2], r: (b[4] - b[1]) / 2, w: b[3] - b[0], y: b[1] }; }
    const wb = Math.abs(W['1,1'].c[2] - W['1,-1'].c[2]), k = c.wb / wb, cz = (W['1,1'].c[2] + W['1,-1'].c[2]) / 2, cx = (W['1,1'].c[0] + W['-1,1'].c[0]) / 2, y0 = Math.min(...Object.values(W).map((w) => w.y));
    let ox = 0; { const b = parts.filter((p) => c.mats[p.name]?.k === 1).reduce((b, p) => { const d = box(p.pos); return [Math.min(b[0], d[0]), Math.max(b[1], d[3])]; }, [1e9, -1e9]); ox = ((b[0] + b[1]) / 2 - cx) * k; if (Math.abs(ox) > 0.02) { console.log(name, 'the body lies', (ox * 1000).toFixed(0), 'mm beside its wheels: left as it is'); ox = 0; } }
    const mv = (a) => { const o = new Float32Array(a.length); for (let i = 0; i < a.length; i += 3) { o[i] = ((a[i] - cx) * k - ox) * flip; o[i + 1] = (a[i + 1] - y0) * k; o[i + 2] = (a[i + 2] - cz) * k * flip; } return o; }, tn = (a) => { const o = new Float32Array(a); for (let i = 0; i < a.length; i += 3) { o[i] *= flip; o[i + 2] *= flip; } return o; };
    const wh = Object.values(W).map((w) => ({ c: [(w.c[0] - cx) * k * flip, (w.c[1] - y0) * k, (w.c[2] - cz) * k * flip], r: w.r * k, w: w.w * k }));
    // (the wheels kept: the left ones, +x)
    const F = wh.find((w) => w.c[0] > 0 && w.c[2] > 0), R = wh.find((w) => w.c[0] > 0 && w.c[2] < 0);
    const mats = [], pics = [], bodyG = [], wheelG = [[], []];
    if (c.cutY) parts = parts.map((p) => (p.name === c.cutY[0] ? cutAt(p, c.cutY[1] / k + y0) : p));
    if (c.re) parts = splitUp(parts.map((p) => ({ ...p, meshes: [[p.name, 0, p.tris]], at: mv(p.pos) })), { split: () => '', by: (p, i) => { const a = i * 9, q = [0, 1, 2].map((k) => (p.at[a + k] + p.at[a + 3 + k] + p.at[a + 6 + k]) / 3); return c.re(p.name, ...q); } });
    if (c.more) parts = [...parts, ...c.more];
    for (const p of parts) {
        const s = { k: 0, rough: Math.max(0.2, p.rough), metal: 0, ...(c.mats[p.name] ?? {}) }; if (!c.mats[p.name] && p.map >= 0) s.tx = 128;
        const mat = { id: mats.length, name: p.name, k: s.k, g: s.g ?? 0, rough: s.rough ?? 0.4, metal: s.metal ?? 0, coat: s.k === 1 || s.coat ? 1 : 0, col: s.col ?? (s.tx ? [1, 1, 1] : p.color.map((x) => Math.min(1, x))), tx: s.tx && p.map >= 0 ? s.tx : 0, whole: s.whole ?? 0 };
        if (mat.tx) { const q = p.map + ':' + mat.tx; let j = pics.findIndex((x) => x.q === q); if (j < 0) { j = pics.length; const src = m.pic(p.map); let w = src.w, h = src.h; while (Math.max(w, h) > mat.tx) { w >>= 1; h >>= 1; } pics.push({ q, uid: c.uid, map: p.map, w: Math.max(8, w), h: Math.max(8, h), avg: avg(src) }); } mat.pic = j; }
        mats.push(mat);
        const pos = p.here ? p.pos : mv(p.pos), nrm = p.here ? p.nrm : tn(p.nrm), uv = Float32Array.from(p.uv), G = [[], [], []];
        for (let i = 0; i < p.tris; i++) {
            const a = i * 9, xc = (pos[a] + pos[a + 3] + pos[a + 6]) / 3, yc = (pos[a + 1] + pos[a + 4] + pos[a + 7]) / 3, z = (pos[a + 2] + pos[a + 5] + pos[a + 8]) / 3;
            if (c.cut && c.cut([xc, yc, z])) continue;
            let to = 0; const far = Math.max(...[0, 3, 6].map((q) => Math.hypot(pos[a + q + 1] - F.c[1], pos[a + q + 2] - F.c[2]))), far2 = Math.max(...[0, 3, 6].map((q) => Math.hypot(pos[a + q + 1] - R.c[1], pos[a + q + 2] - R.c[2])));
            const inF = far < F.r * 1.012 && Math.abs(Math.abs(xc) - F.c[0]) < F.w * 0.8, inR = far2 < R.r * 1.012 && Math.abs(Math.abs(xc) - R.c[0]) < R.w * 0.8;
            if ((inF || inR) && !s.still && !/paint|body/i.test(p.name) && !(mat.k === 1)) { if (xc < 0) continue; to = inF ? 1 : 2; }
            G[to].push(i);
        }
        const take = (L, o) => { const g = { mat, tex: !!mat.tx, half: 0, fine: mat.k === 1, pos: new Float32Array(L.length * 9), nrm: new Float32Array(L.length * 9), uv: new Float32Array(L.length * 6) }; L.forEach((i, j) => { for (let q = 0; q < 9; q++) { g.pos[j * 9 + q] = pos[i * 9 + q] - o[q % 3]; g.nrm[j * 9 + q] = nrm[i * 9 + q]; } let u0 = Math.floor(Math.min(uv[i * 6], uv[i * 6 + 2], uv[i * 6 + 4])), v0 = Math.floor(Math.min(uv[i * 6 + 1], uv[i * 6 + 3], uv[i * 6 + 5])); for (let q = 0; q < 6; q += 2) { g.uv[j * 6 + q] = uv[i * 6 + q] - u0; g.uv[j * 6 + q + 1] = uv[i * 6 + q + 1] - v0; } }); return g; };
        if (G[0].length) { const g = take(G[0], [0, 0, 0]); bodyG.push(g); } if (G[1].length && !c.one) wheelG[0].push(take(G[1], F.c)); if (G[2].length) wheelG[1].push(take(G[2], R.c));
    }
    const out = { name, uid: c.uid, wheels: [{ x: F.c[0], y: F.c[1], z: F.c[2], r: F.r, w: F.w }, { x: R.c[0], y: R.c[1], z: R.c[2], r: R.r, w: R.w }], mats, pics, meshes: [] };
    const jobs = [[bodyG, c.body, sphere(150, -0.12)], [wheelG[0], c.wheel, sphere(90, -1).filter((d) => d[0] > 0.12)], [wheelG[1], c.wheel, sphere(90, -1).filter((d) => d[0] > 0.12)]]; const info = [];
    for (const [groups, want, dirs] of jobs) { const body = groups === bodyG; if (!groups.length) { out.meshes.push(null); info.push('as the rear one'); continue; }
        const solid = groups.filter((g) => g.mat.k !== 2).map((g) => g.pos), f = views(solid, dirs, want > 9000 ? 0.007 : 0.0025); let was = 0, is = 0;
        for (const g of groups) { const L = [], n = g.pos.length / 9; was += n; for (let i = 0; i < n; i++) { const p = g.pos, a = i * 9; let s = 0; const pt = (x, y, z) => { s = Math.max(s, f(x, y, z, 0, 1, 0, 0.005)[0]); }; pt((p[a] + p[a + 3] + p[a + 6]) / 3, (p[a + 1] + p[a + 4] + p[a + 7]) / 3, (p[a + 2] + p[a + 5] + p[a + 8]) / 3); for (let q = 0; q < 9 && s < 2; q += 3) pt(p[a + q], p[a + q + 1], p[a + q + 2]); if (s >= 2) L.push(i); } is += L.length;
            for (const [nm, w] of [['pos', 9], ['nrm', 9], ['uv', 6]]) { const o = new Float32Array(L.length * w); L.forEach((i, j) => o.set(g[nm].subarray(i * w, i * w + w), j * w)); g[nm] = o; } }
        const gs = groups.filter((g) => g.pos.length).flatMap((g) => { if (!body || g.mat.whole === 1) return [g]; if (!g.mat.whole) return [clip(g)]; const L = [[], []]; for (let i = 0; i < g.pos.length / 9; i++) { const a = i * 9, m = [0, 1, 2].map((q) => (g.pos[a + q] + g.pos[a + 3 + q] + g.pos[a + 6 + q]) / 3); L[g.mat.whole(...m) ? 0 : 1].push(i); } const sel = (l) => { const o = { ...g }; for (const [nm, w] of [['pos', 9], ['nrm', 9], ['uv', 6]]) { o[nm] = new Float32Array(l.length * w); l.forEach((i, j) => o[nm].set(g[nm].subarray(i * w, i * w + w), j * w)); } return o; }; return [sel(L[0]), clip(sel(L[1]))]; }).filter((g) => g.pos.length), r = shrink(gs, want), H = mesh(r.groups.filter((g) => g.half), f), M = mesh(r.groups.filter((g) => !g.half), f);
        if (body) out.half = H; out.meshes.push(M); info.push(`${was} -> seen ${is} -> ${body ? H.T.length + ' x 2 + ' : ''}${M.T.length} (${(r.err * 1000).toFixed(1)} mm, ${H.V.length + M.V.length} corners)`);
    }
    fs.writeFileSync(path.join(HERE, 'out/cars', name + '.pak.json'), JSON.stringify(out));
    const b = [0, 1, 2].map((q) => { let a = 1e9, e = -1e9; for (const v of [...out.half.V, ...out.half.V.map((v) => [-v[0], v[1], v[2]]), ...out.meshes[0].V]) { a = Math.min(a, v[q]); e = Math.max(e, v[q]); } return ((e - a) / SCALE).toFixed(3); });
    console.log(name, 'box', b.join(' x '), 'track', (F.c[0] * 2).toFixed(2), (R.c[0] * 2).toFixed(2), 'r', F.r.toFixed(3), R.r.toFixed(3), '|', info.join(' | '), '|', pics.length, 'pictures', ((Date.now() - t0) / 1000).toFixed(1), 's');
}
for (const n of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(CARS)) await make(n);
