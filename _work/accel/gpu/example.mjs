// A small work for the WebGL option: mirrored balls on a chequered floor, every pixel by rays (EJS -> .ent).
//   node gpu/example.mjs [out.ent] [--small 192x108] [--large 960x540] [--balls 24] [--speed 60]
// The picture is drawn by the function "$GPU 그리기": two loops, one in the other, that write one item of $SCREEN
// in every round. With the accelerator in the JS mode the graphics card runs them; without a card, or with the
// option off, the processor runs the same blocks; the picture is smaller then ($GPU_STATE tells).
import path from 'node:path';
import url from 'node:url';
import { compileProgram } from '../../rt2/ejs.mjs';
import { packEnt } from '../../rt2/pack.mjs';

const HERE = path.dirname(url.fileURLToPath(import.meta.url));
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const [W1, H1] = opt('small', '192x108').split('x').map(Number);
const [W2, H2] = opt('large', '960x540').split('x').map(Number);
const BALLS = Number(opt('balls', 24));
const out = argv.find((a, i) => !a.startsWith('--') && !argv[i - 1]?.startsWith('--')) ?? path.join(HERE, 'GPU 예제.ent');

const source = `
const N = ${BALLS};
let W = ${W1}, H = ${H1};
let $SCREEN = [];
let $SCREEN_W = 0, $SCREEN_H = 0, $SCREEN_FRAME = 0, $GPU_STATE = 0;
let BX = [], BY = [], BZ = [], BR = [], CR = [], CG = [], CB = [];
let x = 0, y = 0, i = 0, k = 0, t = 0, camA = 0, camX = 0, camY = 0, camZ = 0, cs = 1, sn = 0;
let ox = 0, oy = 0, oz = 0, dx = 0, dy = 0, dz = 0, best = 0, hit = 0;
let red = 0, green = 0, blue = 0, left = 1, bounce = 0;
let nx = 0, ny = 0, nz = 0, px = 0, py = 0, pz = 0, light = 0, r = 0, g = 0, b = 0, mirror = 0;
let fps = 0;

/** the nearest ball from (ox, oy, oz) along (dx, dy, dz): hit, best */
function nearest() {
    let k = 0, a = 0, c = 0, s = 0, d = 0;
    best = 1000; hit = 0; k = 1;
    while (k <= N) {
        a = BX[k] - ox; c = BY[k] - oy; s = BZ[k] - oz;
        d = a * dx + c * dy + s * dz;
        a = BR[k] * BR[k] - (a * a + c * c + s * s - d * d);
        if (a > 0) { a = d - Math.sqrt(a); if (a > 0.001 && a < best) { best = a; hit = k; } }
        k += 1;
    }
}
function shadowed(px, py, pz) {
    let k = 0, a = 0, c = 0, s = 0, d = 0, dark = 0;
    k = 1; dark = 0;
    while (k <= N) {
        a = BX[k] - px; c = BY[k] - py; s = BZ[k] - pz;
        d = a * 0.48 + c * 0.8 + s * 0.36;
        if (d > 0 && a * a + c * c + s * s - d * d < BR[k] * BR[k]) { dark = 1; break; }
        k += 1;
    }
    return dark;
}
function $GPU_draw() {
    i = 0; y = 0;
    while (y < H) {
        x = 0;
        while (x < W) {
            i += 1;
            a1 = (x + 0.5 - W / 2) / H; a2 = (H / 2 - y - 0.5) / H;
            t = Math.sqrt(a1 * a1 + a2 * a2 + 1);
            dy = (a2 * 0.985 - 0.174) / t; dz = a2 * 0.174 + 0.985; // (looking down by 10 degrees)
            dx = (sn * dz + cs * a1) / t; dz = (cs * dz - sn * a1) / t;
            ox = camX; oy = camY; oz = camZ;
            red = 0; green = 0; blue = 0; left = 1; bounce = 0;
            while (bounce < 5) {
                bounce += 1;
                nearest();
                if (dy < 0) { t = (0 - oy) / dy; if (t < best) { best = t; hit = 0 - 1; } }
                if (hit == 0) {
                    t = Math.max(0, dy);
                    red += left * (0.75 - 0.5 * t); green += left * (0.85 - 0.35 * t); blue += left * (1 - 0.1 * t);
                    break;
                }
                px = ox + dx * best; py = oy + dy * best; pz = oz + dz * best;
                if (hit < 0) {
                    nx = 0; ny = 1; nz = 0; py = 0; mirror = 0.15;
                    if (mod(Math.floor(px) + Math.floor(pz), 2) == 0) { r = 0.9; g = 0.9; b = 0.85; } else { r = 0.15; g = 0.17; b = 0.2; }
                    t = Math.min(1, best / 60); r = r + (0.8 - r) * t; g = g + (0.88 - g) * t; b = b + (1 - b) * t;
                } else {
                    nx = (px - BX[hit]) / BR[hit]; ny = (py - BY[hit]) / BR[hit]; nz = (pz - BZ[hit]) / BR[hit];
                    r = CR[hit]; g = CG[hit]; b = CB[hit]; mirror = 0.45;
                }
                light = 0.35 + 0.15 * ny;
                t = nx * 0.48 + ny * 0.8 + nz * 0.36;
                if (t > 0) { if (shadowed(px + nx * 0.002, py + ny * 0.002, pz + nz * 0.002) == 0) { light += 0.75 * t; } }
                t = left * (1 - mirror) * light;
                red += t * r; green += t * g; blue += t * b;
                left = left * mirror;
                t = 2 * (dx * nx + dy * ny + dz * nz);
                dx = dx - t * nx; dy = dy - t * ny; dz = dz - t * nz;
                ox = px + nx * 0.002; oy = py + ny * 0.002; oz = pz + nz * 0.002;
            }
            red = Math.min(255, Math.floor(Math.sqrt(red) * 255));
            green = Math.min(255, Math.floor(Math.sqrt(green) * 255));
            blue = Math.min(255, Math.floor(Math.sqrt(blue) * 255));
            $SCREEN[i] = red * 65536 + green * 256 + blue;
            x += 1;
        }
        y += 1;
    }
}
let a1 = 0, a2 = 0, turn = 0;
on('start', 'main', function () {
    i = 0;
    while (i < ${W2 * H2}) { $SCREEN.push(0); i += 1; }
    i = 0;
    while (i < N) {
        i += 1;
        turn = i * 137.5;
        BR.push(0.35 + mod(i * 7, 10) * 0.05); BX.push(sind(turn) * Math.sqrt(i) * 1.1); BZ.push(cosd(turn) * Math.sqrt(i) * 1.1); BY.push(BR[i]);
        CR.push(0.3 + mod(i * 3, 7) / 10); CG.push(0.3 + mod(i * 5, 7) / 10); CB.push(0.3 + mod(i * 2, 7) / 10);
    }
    for (;;) {
        camA += 0.6;
        cs = cosd(camA); sn = sind(camA);
        camX = 0 - sn * 9; camZ = 0 - cs * 9; camY = 2.6;
        k = 1;
        while (k <= N) { BY[k] = BR[k] + Math.abs(sind(camA * 3 + k * 40)) * mod(k * 3, 5) * 0.3; k += 1; }
        if ($GPU_STATE == 2) { W = ${W2}; H = ${H2}; } else { W = ${W1}; H = ${H1}; }
        $GPU_draw();
        $SCREEN_W = W; $SCREEN_H = H; $SCREEN_FRAME += 1;
    }
});
`;
const DOT = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const prog = compileProgram([source], { constPool: false, plainNumbers: true });
for (const f of prog.functions) f.content = f.content.replaceAll('$GPU_draw', '$GPU 그리기');
const object = { id: 'main', name: '그림', pictures: [{ id: 'p_main', name: 'dot', buf: DOT, w: 1, h: 1 }], entity: { visible: false }, script: prog.objectScripts.main };
packEnt(out, { name: 'GPU 예제 (엔트리 가속기)', tmpDir: path.join(HERE, 'out/.pack'), variables: prog.variables, functions: prog.functions, messages: prog.messages, objects: [object], speed: Number(opt('speed', 60)) });
console.log('wrote', out);
