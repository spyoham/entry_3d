// The lists a work file starts with, longest first. The Entry site keeps 5000 items of a list at
// most when a work is loaded: none may start longer. (What the work makes while it runs is the
// accelerator's own and has no such limit.)
//   node test/sizes.mjs [work.ent]
import path from 'node:path';
import { HERE, loadProject, start } from './lib.mjs';
import { meshSource } from '../mesh.mjs';
import { toneTable } from '../build.mjs';
const file = process.argv[2] ?? path.join(HERE, '..', 'out', 'city.ent');
const p = await loadProject(file);
const lists = p.variables.filter((v) => v.variableType === 'list').map((v) => [v.name, (v.array ?? []).length]).sort((a, b) => b[1] - a[1]);
console.log(lists.slice(0, 8).map(([n, k]) => `${n} ${k}`).join(', '));
const long = lists.filter(([, k]) => k > 5000);
console.log(long.length ? `FAIL ${long.length} lists start with more than 5000 items` : `ok   the longest list starts with ${lists[0][1]} items`);
console.log(`objects ${p.objects.length}, variables ${p.variables.length}, functions ${p.functions.length}, speed ${p.speed}`);
// The long lists of numbers are texts in the file (build.mjs packLists) and unpacked by the work's first
// frame: every item must be the number the build had.
const w = await start(file, { clock: 'frame' });
const want = { ...meshSource().lists, TL: toneTable() };
let wrong = 0, items = 0, packed = 0;
for (const [name, v] of Object.entries(want)) {
    const got = w.list(name);
    if (!(p.variables.find((x) => x.name === name).array ?? []).length && v.length) packed++;
    items += v.length;
    let bad = got.length !== v.length ? 1 : 0;
    for (let i = 0; i < v.length && !bad; i++) if (got[i] !== v[i]) bad = 1;
    if (bad) { wrong++; console.log('     ', name, 'has', got.length, 'items, the build', v.length); }
}
console.log(`${wrong ? 'FAIL' : 'ok  '} the ${Object.keys(want).length} lists of the meshes and the tone table hold the build's numbers once the work has started (${items.toLocaleString()} items; ${packed} of the lists are packed in the file)`);
process.exit(long.length || wrong ? 1 : 0);
