// The lists a work file starts with, longest first. The Entry site keeps 5000 items of a list at
// most when a work is loaded: none may start longer. (What the work makes while it runs is the
// accelerator's own and has no such limit.)
//   node test/sizes.mjs [work.ent]
import path from 'node:path';
import { HERE, loadProject } from './lib.mjs';
const p = await loadProject(process.argv[2] ?? path.join(HERE, '..', 'out', 'city.ent'));
const lists = p.variables.filter((v) => v.variableType === 'list').map((v) => [v.name, (v.array ?? []).length]).sort((a, b) => b[1] - a[1]);
console.log(lists.slice(0, 8).map(([n, k]) => `${n} ${k}`).join(', '));
const long = lists.filter(([, k]) => k > 5000);
console.log(long.length ? `FAIL ${long.length} lists start with more than 5000 items` : `ok   the longest list starts with ${lists[0][1]} items`);
console.log(`objects ${p.objects.length}, variables ${p.variables.length}, functions ${p.functions.length}, speed ${p.speed}`);
process.exit(long.length ? 1 : 0);
