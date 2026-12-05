// MAC/s (multiply-accumulate per second) micro benchmark for tessvm.
// node macbench.mjs [out.ent] [--tess]   (--tess declares $TESSVM: tessvm 0.3.64+ fast paths)
//   then   node tsrv.mjs 3100   and   node macrun.mjs out.ent
// Each variant runs N MACs inside an Entry function (no yields) in a tick of its own, tagged by
// the variable phase; macrun.mjs times those ticks from outside (tessvm's timer counts ticks).
import { compileProgram } from '../smollm/ejs.mjs';
import { packEnt } from '../smollm/pack.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const L = 1024;                 // vector length
const REP = 2000;               // passes over the vector -> N = L * REP MACs per variant
const N = L * REP;
const variants = {
    // acc += a*b on plain variables (no list access): the arithmetic alone
    var_int: { body: `for (let k = 0; k < ${N}; k++) { acc = acc + a * b; }` },
    // dot product of two integer lists
    list_int: { body: `for (let r = 0; r < ${REP}; r++) { for (let j = 1; j <= ${L}; j++) { acc = acc + A[j] * B[j]; } }` },
    // same, 8-way unrolled (less loop overhead per MAC)
    list_int_u8: { body: `for (let r = 0; r < ${REP}; r++) { for (let j = 1; j <= ${L}; j += 8) { acc = acc + (A[j] * B[j] + A[j+1] * B[j+1] + A[j+2] * B[j+2] + A[j+3] * B[j+3] + A[j+4] * B[j+4] + A[j+5] * B[j+5] + A[j+6] * B[j+6] + A[j+7] * B[j+7]); } }` },
    // dot product of two float lists (long decimals, like real weights)
    list_flt: { body: `for (let r = 0; r < ${REP}; r++) { for (let j = 1; j <= ${L}; j++) { acc = acc + F[j] * G[j]; } }` },
};
const names = Object.keys(variants);
let src = `
${process.argv.includes('--tess') ? 'let $TESSVM = 0;' : ''}
let acc = 0; let a = 3; let b = 7; let phase = 0; let res = [];
let A = []; let B = []; let F = []; let G = [];
`;
for (const n of names) src += `function v_${n}() { acc = 0; ${variants[n].body} }\n`;
src += `on('start', 'bench', function () {
  for (let i = 1; i <= ${L}; i++) { A.push(mod(i, 13) - 6); B.push(mod(i, 7) - 3); F.push(frac(i * 0.6180339887498949) * 1.37 - 0.68); G.push(frac(i * 0.4142135623730951) * 0.93 - 0.47); }
  waitSec(0.5);
  ${[1, 2, 3].map((round) => names.map((n, i) => `waitSec(0.1); phase = ${round * 100 + i + 1}; v_${n}(); res.push(acc);`).join('\n  ')).join('\n  ')}
  waitSec(0.1); phase = 999;
});`;
const prog = compileProgram([src]);
const png1 = Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000' + '1f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082', 'hex');
const out = path.resolve(process.argv.slice(2).find(a => !a.startsWith('--')) || 'macbench.ent');
packEnt(out, {
    name: 'macbench', variables: prog.variables, functions: prog.functions, messages: prog.messages,
    objects: [{ id: 'bench', name: 'bench', pictures: [{ id: '1', name: 'dot', buf: png1, w: 1, h: 1 }], script: prog.objectScripts.bench }],
    tmpDir: path.join(os.tmpdir(), 'macbench-pack'),
});
fs.writeFileSync(out.replace(/\.ent$/, '.json'), JSON.stringify({ N, names }));
console.log(out, 'MACs per variant', N, 'variants', names.join(','));
