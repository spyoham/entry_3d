// The solver alone in Node (the JS backend of the same source): a 2D wind tunnel with a round
// obstacle, or a 3D one. Prints what is left of the divergence and the time a step takes,
// and writes pictures of the smoke and of the spin.
//   node test/solver.mjs [2|3] [steps] [k=v ...]     (k: wind buoy visc advMode iters res bnd lines)
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { createRequire } from 'node:module';
import { createSim } from '../sim.mjs';
const require = createRequire(new URL('../../../entry-vibe-coding/package.json', import.meta.url));
const sharp = require('sharp');
const HERE = path.dirname(url.fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const dimArg = Number(args[0] || 2), steps = Number(args[1] || 300);
const kv = Object.fromEntries(args.slice(2).filter(a => a.includes('=')).map(a => a.split('=')).map(([k, v]) => [k, Number(v)]));
const sim = createSim({ files: ['core.js', 'solve2.js', 'solve3.js', 'forces.js'] });
const f = sim.fn, G = (n) => sim.peek(n), S = (n, v) => sim.poke(n, v);
S('dim', dimArg);
S('wind', kv.wind ?? 5); S('buoy', kv.buoy ?? 0); S('visc', kv.visc ?? 0); S('advMode', kv.advMode ?? 2); S('bnd', kv.bnd ?? 0); S('lines', kv.lines ?? 1);
S('iters', kv.iters ?? (dimArg === 2 ? 30 : 16));
if (kv.res) S(dimArg === 2 ? 'res2' : 'res3', kv.res);
const obj = (t, x, y, z, a, b, c, ro = 0, q = 0, p = 0, k = 1) => { G('OT').push(t); G('OX').push(x); G('OY').push(y); G('OZ').push(z); G('OA').push(a); G('OB').push(b); G('OC').push(c); G('ORO').push(ro); G('OQ').push(q); G('OP').push(p); G('OK').push(k); G('OVX').push(0); G('OVY').push(0); G('OVZ').push(0); };
if (kv.obj !== 0) {
    if (dimArg === 2) obj(kv.box ? 2 : 1, 260, 305, 0, 50, 50, 50);
    else obj(kv.box ? 2 : 1, 300, 325, 320, 110, 110, 110);
}
if (kv.noz) { if (dimArg === 2) obj(3, 480, 80, 0, 30, 30, 30, 90, 0, kv.noz, 3); else obj(3, 480, 100, 320, 70, 70, 70, 90, 0, kv.noz, 3); }
f.allocAll(); f.setGrid(); f.clearFluid(); f.rebuild(); f.buildLines();
const W = G('gW'), H = G('gH'), D = G('gD'), s = G('gS'), t = G('gT');
console.log(`grid ${W} x ${H}${dimArg === 3 ? ' x ' + D : ''}  cells ${G('gN')}  fluid ${G('nAll')} (inside ${G('nInt')})  fixed faces ${G('FUI').length}+${G('FVI').length}+${G('FWI').length}  ghosts ${G('GUD').length}+${G('GVD').length}+${G('GWD').length}  solid ${G('SC').length} edge ${G('SB').length}  streak cells ${G('LNC').length}`);
const stepFn = dimArg === 2 ? f.step2 : f.step3, resFn = dimArg === 2 ? f.resid2 : f.resid3;
let t0 = performance.now(), worst = 0;
for (let n = 1; n <= steps; n++) {
    stepFn();
    if (n % Math.max(1, Math.floor(steps / 10)) === 0 || n === steps) {
        const r = resFn(); if (n > 20 && r > worst) worst = r;
        let dye = 0, vmax = 0; const DS = G('DS'), U = G('U'), V = G('V');
        for (let c = 0; c < G('gN'); c++) { dye += DS[c]; vmax = Math.max(vmax, Math.abs(U[c]), Math.abs(V[c])); }
        console.log(`step ${n}: left over ${(r / 4096).toFixed(4)} cells/step, fastest ${(vmax / 4096).toFixed(2)}, smoke ${(dye / 4096 / 3).toFixed(0)}, ${((performance.now() - t0) / n).toFixed(2)} ms/step`);
    }
}
// pictures: the middle layer in 3D
const k = dimArg === 3 ? Math.ceil(D / 2) : 0, Z = 6;
const img = (name, col) => {
    const buf = Buffer.alloc(W * Z * H * Z * 3);
    for (let j = 1; j <= H; j++) for (let i = 1; i <= W; i++) {
        const c = i + j * s + k * t, [r, g, b] = col(c);
        for (let yy = 0; yy < Z; yy++) for (let xx = 0; xx < Z; xx++) { const o = (((H - j) * Z + yy) * W * Z + (i - 1) * Z + xx) * 3; buf[o] = r; buf[o + 1] = g; buf[o + 2] = b; }
    }
    return sharp(buf, { raw: { width: W * Z, height: H * Z, channels: 3 } }).png().toFile(path.join(HERE, name));
};
const T = G('T'), DR = G('DR'), DG = G('DG'), DB = G('DB'), U = G('U'), V = G('V');
const cl = (v) => Math.max(0, Math.min(255, Math.round(v)));
await img(`solver${dimArg}_smoke.png`, (c) => (T[c] === 1 ? [120, 120, 130] : [cl(DR[c] / 16), cl(DG[c] / 16), cl(DB[c] / 16)]));
await img(`solver${dimArg}_spin.png`, (c) => { if (T[c] === 1) return [120, 120, 130]; const w = ((V[c + 1] - V[c]) - (U[c + s] - U[c])) / 4096 * 600; return [cl(128 + w), cl(128 - Math.abs(w) / 2), cl(128 - w)]; });
console.log('worst left over after step 20:', (worst / 4096).toFixed(4), ' pictures in test/');
