// The small random model (py -3.12 fixed.py tiny --export build_tiny) through the work's own program:
// every stream after every layer and the picture must equal what fixed.py computed, number for number.
//   node test/golden.mjs [dir]
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { makeProgram, coreSource } from '../gen.mjs';
import { createSim } from '../sim.mjs';
const HERE = path.dirname(url.fileURLToPath(import.meta.url));
const dir = path.resolve(process.argv[2] || path.join(HERE, '..', 'build_tiny'));
const prog = makeProgram(dir, { simrun: 1 });
const C = prog.consts;
const sim = createSim(coreSource(), C, prog.lists);
const fail = (m) => { console.log('FAIL', m); process.exit(1); };
console.log('stats', JSON.stringify(prog.stats));

sim.fn.decodeK();
const K = sim.get('K');
if (K.length !== prog.K.length) fail(`K length ${K.length} != ${prog.K.length}`);
for (let i = 0; i < K.length; i++) if (K[i] !== prog.K[i]) fail(`K[${i + 1}] ${K[i]} != ${prog.K[i]}`);
while (!sim.get('dDone')) sim.fn.decodeW(3);
if (sim.get('W').length !== C.WDEC) fail(`decoded ${sim.get('W').length} weights, expected ${C.WDEC}`);
if (sim.get('dCk') !== C.CKSUM) fail('checksum');
{   // every weight against the table of its tensor
    const codes = fs.readFileSync(path.join(dir, 'codes.bin')), W = sim.get('W');
    let i = 0;
    for (const t of prog.plan.tensors) for (let j = 0; j < t.rows * t.cols; j++, i++) if (W[i] !== t.table[codes[t.off + j]]) fail(`weight ${i}`);
}
for (let u = 0; u < C.NMU; u++) sim.fn.mergeUp(u);
if (sim.get('W').length !== C.WSIZE) fail(`W length ${sim.get('W').length} != ${C.WSIZE}`);
while (!sim.get('alDone')) sim.fn.allocChunk(100000);
console.log('unpacked: K', K.length, 'W', sim.get('W').length, 'A', sim.get('A').length, 'X', sim.get('X').length);

const cases = JSON.parse(fs.readFileSync(path.join(dir, 'golden.json'), 'utf8'));
let n = 0;
for (const cs of cases) {
    sim.set('gCA', cs.ca); sim.set('gCB', cs.cb); sim.set('gMIX', cs.mix); sim.set('gSEED', cs.seed); sim.set('gDV', cs.dv);
    sim.set('BUD', 1);
    sim.fn.startGen();
    const A = sim.get('A'), X = sim.get('X');
    for (let i = 0; i < 256; i++) if (A[C.aCD - 1 + i] !== cs.cond[i]) fail(`case ${n}: cond[${i}] ${A[C.aCD - 1 + i]} != ${cs.cond[i]}`);
    let tap = 0, pic = 0;
    while (sim.get('RUN')) {
        const before = sim.get('SI');
        sim.fn.runUnits();
        const now = sim.get('RUN') ? sim.get('SI') : C.NSTEP;
        for (let s = before; s < now; s++) {
            while (tap < prog.taps.length && prog.taps[tap].afterStep === s) {
                const t = prog.taps[tap], want = cs.taps[tap];
                if (want.length !== t.size) fail(`case ${n}: tap ${tap} size ${t.size} != ${want.length}`);
                for (let i = 0; i < t.size; i++) if (X[t.base - 1 + i] !== want[i]) fail(`case ${n}: after layer ${t.layer} (${t.kind}, ${t.res}x${t.res}x${t.c}) value ${i}: ${X[t.base - 1 + i]} != ${want[i]}`);
                tap++;
            }
            // a rough picture made at this step: IM holds it (each place doubled when the stream is small)
            if (pic < prog.probeSteps.length && prog.probeSteps[pic].step === s) {
                const q = prog.probeSteps[pic], want = cs.pics[pic], IM = sim.get('IM');
                if (sim.get('picR') !== q.outR) fail(`case ${n}: picR ${sim.get('picR')} != ${q.outR}`);
                if (want.length !== q.r * q.r * 3) fail(`case ${n}: rough picture ${pic} size`);
                for (let y = 0; y < q.outR; y++) for (let x = 0; x < q.outR; x++) {
                    const j = (Math.floor(y / q.rep) * q.r + Math.floor(x / q.rep)) * 3, w = want[j] * 65536 + want[j + 1] * 256 + want[j + 2];
                    if (IM[y * q.outR + x] !== w) fail(`case ${n}: rough picture ${pic} (after layer ${q.layer}) at ${x},${y}: ${IM[y * q.outR + x]} != ${w}`);
                }
                pic++;
            }
        }
    }
    if (pic !== prog.probeSteps.length || pic !== cs.pics.length) fail(`case ${n}: ${pic} rough pictures checked of ${prog.probeSteps.length} (${cs.pics.length} in the golden file)`);
    if (tap !== prog.taps.length) fail(`case ${n}: ${tap} taps checked of ${prog.taps.length}`);
    const IM = sim.get('IM');
    for (let i = 0; i < C.RES * C.RES; i++) {
        const want = cs.img[i * 3] * 65536 + cs.img[i * 3 + 1] * 256 + cs.img[i * 3 + 2];
        if (IM[i] !== want) fail(`case ${n}: pixel ${i}: ${IM[i]} != ${want}`);
    }
    console.log(`case ${n}: ${prog.taps.length} streams, ${pic} rough pictures and the ${C.RES}x${C.RES} picture equal`);
    n++;
}
console.log('OK');
