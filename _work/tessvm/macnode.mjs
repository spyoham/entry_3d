// MAC/s of macbench.ent on a tessvm runtime in Node (no browser): node macnode.mjs macbench.ent [--ext dir]
import fs from 'node:fs';
import path from 'node:path';
import { load } from './nrun.mjs';
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const file = path.resolve(args[0]);
const { N, names } = JSON.parse(fs.readFileSync(file.replace(/\.ent$/, '.json'), 'utf8'));
const { vm } = await load(file, { ext: opt('ext') ? path.resolve(opt('ext')) : undefined });
const ph = vm.variables.find(v => v.name === 'phase');
const t = {};
vm.start();
for (let i = 0; i < 100000 && ph.value != 999; i++) { const before = ph.value; const a = performance.now(); vm.tick(); const ms = performance.now() - a; if (ph.value !== before) t[ph.value] = Math.max(t[ph.value] || 0, ms); }
if (vm.errors?.length) console.log('errors', vm.errors);
const res = vm.variables.find(v => v.name === 'res');
console.log(`node ${process.version} fastPaths ${vm.fastPaths} MACs per run ${N}`);
for (let i = 0; i < names.length; i++) {
    const ms = [1, 2, 3].map(round => t[round * 100 + i + 1]); const best = Math.min(...ms);
    console.log(names[i].padEnd(12), 'ms', ms.map(x => x?.toFixed(1)).join(' / ').padEnd(22), 'best', (N / best / 1000).toFixed(1).padStart(7), 'M MAC/s', ' (ns/MAC', (best * 1e6 / N).toFixed(2) + ')');
}
console.log('acc', JSON.stringify((res.values ?? res.array.map(x => x.data)).slice(0, 4)));
process.exit(0);
