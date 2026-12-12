// The whole model through the work's program (as plain JS): the picture must equal fixed.py's golden one.
//   node test/full.mjs [dir=build] [case=0]
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { makeProgram, coreSource } from '../gen.mjs';
import { createSim } from '../sim.mjs';
const HERE = path.dirname(url.fileURLToPath(import.meta.url));
const dir = path.resolve(process.argv[2] || path.join(HERE, '..', 'build'));
const k = process.argv[3] || '0';
let t = Date.now();
const lap = (m) => { const n = Date.now(); console.log(m, ((n - t) / 1000).toFixed(1) + ' s'); t = n; };
const prog = makeProgram(dir, { simrun: 1 });
const C = prog.consts;
lap('packed ' + JSON.stringify(prog.stats));
const sim = createSim(coreSource(), C, prog.lists);
sim.fn.decodeK();
while (!sim.get('dDone')) sim.fn.decodeW(64);
if (sim.get('dCk') !== C.CKSUM || sim.get('W').length !== C.WDEC) throw new Error('unpacking');
for (let u = 0; u < C.NMU; u++) sim.fn.mergeUp(u);
while (!sim.get('alDone')) sim.fn.allocChunk(1000000);
lap('unpacked');
const cs = JSON.parse(fs.readFileSync(path.join(dir, `golden${k}.json`), 'utf8'));
const want = fs.readFileSync(path.join(dir, `golden${k}.bin`));
sim.set('gCA', cs.ca); sim.set('gCB', cs.cb); sim.set('gMIX', cs.mix); sim.set('gSEED', cs.seed); sim.set('gDV', cs.dv);
sim.set('BUD', 1e9);
sim.fn.startGen();
const A = sim.get('A');
for (let i = 0; i < 256; i++) if (A[C.aCD - 1 + i] !== cs.cond[i]) throw new Error('cond ' + i);
let last = -1;
while (sim.get('RUN')) {
    sim.set('BUD', 400000);
    sim.fn.runUnits();
    const ph = sim.get('K')[sim.get('SB') + 2];
    if (ph !== last) { lap(`  ${prog.phases[ph - 1]} (step ${sim.get('SI')}/${C.NSTEP}, ${(sim.get('DONE') / C.TOTAL * 100).toFixed(1)}%)`); last = ph; }
}
lap('picture');
const IM = sim.get('IM');
let bad = 0;
for (let i = 0; i < C.RES * C.RES; i++) if (IM[i] !== want[i * 3] * 65536 + want[i * 3 + 1] * 256 + want[i * 3 + 2]) bad++;
console.log(bad ? `PICTURE DIFFERS in ${bad} pixels` : `picture equal to fixed.py's, number for number (class ${cs.ca}, seed ${cs.seed})`);
