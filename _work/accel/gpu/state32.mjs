// A work for some frames with the plain accelerator or the one of 32 bits; all variables and lists to a file: node state32.mjs <accel dir> <work> <frames> <out>
import fs from 'node:fs';
import url from 'node:url';
const [dir, work, frames, out] = process.argv.slice(2);
const { loadProject, makeVm, snapshot } = await import(url.pathToFileURL(dir + '/test/harness.mjs').href);
const vm = makeVm(await loadProject(work), { mode: 'js', tessvm: 'auto', spinLimit: 0 });
vm.start(); const t = performance.now(); for (let i = 0; i < Number(frames); i++) { if (vm.askToken) vm.submitAnswer('개'); vm.tick(); }
if (vm.errors.length) console.log('ERROR', vm.errors[0].message);
fs.writeFileSync(out, JSON.stringify(snapshot(vm)));
process.exit(0);
