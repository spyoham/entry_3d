// Run the write-up's measuring projects (_work/tips/bench.ent, bench2.ent) on each engine setting.
// usage: node runbench.mjs [bench|bench2] [config,config...]   -> out/<name>.<config>.json
import fs from 'node:fs';
import path from 'node:path';
import { runOn, HERE } from './lib.mjs';
export const CONFIGS = {
    release: { engine: 'release', flags: {} },                                                   // what the site serves today
    'dev-off': { engine: 'develop', flags: { useTurboCompiler: false, useBlockCompiler: false } }, // new build, both compilers off
    'dev-block': { engine: 'develop', flags: { useTurboCompiler: false } },                        // value-block compiler only (#3153)
    'dev-turbo': { engine: 'develop', flags: {} },                                                 // default of the new build
    'dev-fastmath': { engine: 'develop', flags: { turboFastMath: true } },                         // experimental option
};
const name = process.argv[2] || 'bench';
const which = (process.argv[3] || Object.keys(CONFIGS).join(',')).split(',');
const file = path.join(HERE, '..', 'tips', name + '.ent');
const lists = name === 'bench' ? ['R', 'FA', 'FB'] : ['R'];
fs.mkdirSync(path.join(HERE, 'out'), { recursive: true });
for (const c of which) {
    const t0 = Date.now();
    const r = await runOn(file, { ...CONFIGS[c], vars: ['done'], lists, timeout: 1200000 });
    const res = {};
    const R = r.vars.R || [];
    for (let k = 0; k < R.length; k += 2) (res[R[k]] ??= []).push(R[k + 1]);
    const out = { when: new Date().toISOString(), config: c, ...CONFIGS[c], done: r.done, ms: r.ms, info: r.info, results: res, FA: r.vars.FA, FB: r.vars.FB, miss: r.miss, errors: r.errors };
    fs.writeFileSync(path.join(HERE, 'out', `${name}.${c}.json`), JSON.stringify(out, null, 1));
    console.log(`== ${name} ${c}: done=${r.done} ${Math.round((Date.now() - t0) / 1000)}s miss=${r.miss.length} errors=${r.errors.length}`);
    for (const [k, v] of Object.entries(res)) console.log('  ' + k.padEnd(44), v.map(x => (typeof x === 'number' ? +x.toPrecision(4) : String(x).slice(0, 12))).join('  '));
    if (r.miss.length) console.log('  miss:', [...new Set(r.miss)].slice(0, 8));
    if (r.errors.length) console.log('  errors:', r.errors.slice(0, 4));
}
