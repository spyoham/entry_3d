// Prints the JavaScript a work compiles to.  node test/src.mjs file.ent [--mode js]
import { loadProject, makeVm } from './harness.mjs';
const args = process.argv.slice(2);
const mode = args.includes('--mode') ? args[args.indexOf('--mode') + 1] : 'entry';
const vm = makeVm(await loadProject(args[0]), { mode });
console.log(vm.source);
if (vm.unknown.length) console.error('unknown blocks:', vm.unknown);
