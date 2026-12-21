// The JavaScript the accelerator makes of the work, to a file.   node test/src.mjs [work.ent] [out.js] [--mode js|entry]
import fs from 'node:fs';
import path from 'node:path';
import { HERE, start } from './lib.mjs';
const args = process.argv.slice(2);
const mi = args.indexOf('--mode');
const mode = mi < 0 ? 'js' : args.splice(mi, 2)[1];
const w = await start(args[0] ?? path.join(HERE, '..', 'out', 'city.ent'), { mode });
const out = args[1] ?? path.join(HERE, '..', 'out', 'city.gen.js');
fs.writeFileSync(out, w.vm.source);
console.log('wrote', out, w.vm.source.length, 'characters');
