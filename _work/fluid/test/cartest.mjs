// The wind-tunnel test build in Node (the JS backend): frames, what is left of the
// divergence, a picture.
//   node test/cartest.mjs [frames] [out.png] [k=v ...]
//   k in capitals: a build constant (CARRES=3 START=2); otherwise a global set after the start
//   (camAz=90 iters=12); shots=n: a picture every n frames as well (out_0200.png ...)
import path from 'node:path';
import url from 'node:url';
import { createSim } from '../sim.mjs';
import { carConsts } from '../build.mjs';
const HERE = path.dirname(url.fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const frames = Number(args[0] || 200);
const out = args[1] && !args[1].includes('=') ? args[1] : path.join(HERE, 'shots', 'car.png');
const kv = Object.fromEntries(args.filter(a => a.includes('=')).map(a => a.split('=')).map(([k, v]) => [k, Number(v)]));
const C = Object.fromEntries(Object.entries(kv).filter(([k]) => k === k.toUpperCase()));
const pokes = Object.fromEntries(Object.entries(kv).filter(([k]) => k !== k.toUpperCase() && k !== 'shots'));
const sim = createSim({ consts: { ...carConsts, ...C } });
const t0 = performance.now();
sim.frame();
for (const [k, v] of Object.entries(pokes)) sim.poke(k, v);
if (Object.keys(pokes).length) { sim.poke('camGen', sim.peek('camGen') + 1); sim.poke('dirty', 1); }
let worst = 0;
for (let i = 1; i < frames; i++) {
    sim.frame();
    if (i > 20 && i % 20 === 0) worst = Math.max(worst, sim.fn.resid3() / 4096);
    if (kv.shots && i % kv.shots === 0) await sim.png(out.replace(/\.png$/, `_${String(i).padStart(4, '0')}.png`));
}
const pen = sim.base.pen.pen.strokes;
const G = (n) => sim.peek(n), U = G('U'), V = G('V'), W = G('W'), N = G('gN');
let vmax = 0; for (let c = 0; c < N; c++) vmax = Math.max(vmax, Math.abs(U[c]), Math.abs(V[c]), Math.abs(W[c]));
console.log(`grid ${G('gW')} x ${G('gH')} x ${G('gD')}, fluid cells ${G('nAll')}, solid ${G('SC').length}, iterations ${G('iters')}; ${frames} frames ${((performance.now() - t0) / frames).toFixed(0)} ms each`);
console.log(`left over at most ${worst.toFixed(4)}, fastest ${(vmax / 4096).toFixed(2)} cells a step; rays ${G('MB')} x ${G('MC')}, axis ${G('axA')}; fills ${pen.filter(s => s.poly).length}`);
await sim.png(out);
console.log('wrote', out);
