// What becomes of a work's $GPU functions, told without a card: the reasons, what the shader gives and how long it is.
//   node gpu/why.mjs work.ent [--save out.glsl]
import fs from 'node:fs';
import zlib from 'node:zlib';
import { Vm } from '../src/runtime.js';
import { readEnt } from '../src/ent.js';
const args = process.argv.slice(2);
const save = args.includes('--save') ? args.splice(args.indexOf('--save'), 2)[1] : '';
console.warn = () => {};
for (const file of args) {
    const { project } = await readEnt(new Uint8Array(fs.readFileSync(file)), (b) => new Uint8Array(zlib.gunzipSync(b)));
    const from = performance.now();
    const vm = new Vm(project, { mode: 'js', clock: 'frame', tessvm: false, gpu: { open: () => null, gl: null, why: 'no card' } });
    console.log(`${file}: compiled in ${(performance.now() - from).toFixed(0)} ms`);
    for (const r of vm.gpu.refused) console.log(`   ${r.name}: ${r.why}`);
    for (const { loop } of vm.gpu.loops) {
        const text = loop.source(new Map(loop.scratch.map((s) => [s.l, 8])));
        console.log(`   ${loop.name}: ${loop.levels.length} loops, ${loop.channels} results a round (${loop.slots.length} written, ${loop.sums.length} sums, last values of ${loop.lasts.map((x) => loop.nameOf(x.n)).join(' ') || 'none'})`);
        console.log(`      ${loop.inputs.length} lists, ${loop.names.length} variables handed over, ${loop.book.orders?.size ?? 0} versions of functions, ${text.length} characters`);
        for (const n of loop.notes) console.log(`      ${n}`);
        if (save) { fs.writeFileSync(save, text); }
    }
}
