// The whole work in Node (the JS backend, pen and fills rasterised; no text): frames, then a picture.
//   node test/run.mjs dim scene frames [out.png] [k=v ...]   (k: a global to set after the start, e.g. view=4 camAz=60)
import path from 'node:path';
import url from 'node:url';
import { createSim } from '../sim.mjs';
const HERE = path.dirname(url.fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const dim = Number(args[0] || 2), scene = Number(args[1] || 1), frames = Number(args[2] || 120);
const out = args[3] && !args[3].includes('=') ? args[3] : path.join(HERE, `run${dim}_${scene}.png`);
const kv = Object.fromEntries(args.filter(a => a.includes('=')).map(a => a.split('=')).map(([k, v]) => [k, Number(v)]));
const sim = createSim({ consts: { DIM0: dim, START: scene } });
const t0 = performance.now();
sim.frame();
for (const [k, v] of Object.entries(kv)) sim.poke(k, v);
if ('camAz' in kv || 'camEl' in kv || 'camZoom' in kv || 'dens' in kv) sim.poke('camGen', sim.peek('camGen') + 1);
for (let i = 1; i < frames; i++) sim.frame();
const pen = sim.base.pen.pen.strokes, ui = sim.base.ui.pen.strokes;
console.log(`${frames} frames ${(performance.now() - t0).toFixed(0)} ms; pen: ${pen.filter(s => s.poly).length} fills ${pen.filter(s => !s.poly).length} lines; ui: ${ui.filter(s => s.poly).length} fills ${ui.filter(s => !s.poly).length} lines; clones ${sim.stats.clones}`);
if (dim === 3) console.log(`rays ${sim.peek('MB')} x ${sim.peek('MC')}, axis ${sim.peek('axA')}, hit box ${sim.peek('hM0')}..${sim.peek('hM1')} x ${sim.peek('hN0')}..${sim.peek('hN1')}, castK ${sim.peek('castK')}`);
await sim.png(out);
console.log('wrote', out);
