// How long the programs for the card are and what fills them (more than about 50,000 letters: the driver's compiler may get them wrong): node test/letters.mjs work.ent [--save]
import fs from 'node:fs'; import zlib from 'node:zlib'; import './page.mjs';
// (the accelerator as it was released: test/page.mjs takes it out of git)
const { Vm } = await import('../out/accel113/src/runtime.js'), { readEnt } = await import('../out/accel113/src/ent.js');
const file = process.argv[2]; console.warn = () => {};
const { project } = await readEnt(new Uint8Array(fs.readFileSync(file)), (b) => new Uint8Array(zlib.gunzipSync(b))), vm = new Vm(project, { mode: 'js', clock: 'frame', tessvm: false, gpu: { open: () => null, gl: null, why: 'no card' } });
for (const r of vm.gpu.refused) console.log(`REFUSED ${r.name}: ${r.why}`);
for (const { loop } of vm.gpu.loops) {
    const s = loop.source(new Map(loop.scratch.map((x) => [x.l, 8]))), re = /^(?:highp )?(?:void|float|int|uint|vec\d|ivec\d|uvec\d|bool|highp float) (\w+)\(/gm, out = []; let m, last = null; while ((m = re.exec(s))) { if (last) out.push([last[1], m.index - last.index]); last = m; } if (last) out.push([last[1], s.length - last.index]);
    console.log(loop.name.padEnd(12), s.length, 'letters;', out.sort((a, b) => b[1] - a[1]).slice(0, 9).map(([n, l]) => `${n} ${l}`).join(', ')); if (process.argv.includes('--save')) fs.writeFileSync(`test/shots/${loop.name.slice(1)}.glsl`, s);
}
