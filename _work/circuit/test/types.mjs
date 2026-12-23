// How well the accelerator knows the work's types: the lists and variables it does not take for
// numbers, and the helper calls (slow paths) in each function of the JavaScript it makes.
//   node test/types.mjs [work.ent]
import path from 'node:path';
import { HERE, start } from './lib.mjs';
const w = await start(process.argv[2] ?? path.join(HERE, '..', 'out', 'city.ent'), {});
const src = w.vm.source;
const arr = (name) => JSON.parse(src.match(new RegExp('R\\.' + name + ' = (\\[.*?\\]);'))[1]);
const nl = arr('numericLists'), ng = arr('numericGlobals');
console.log('lists not numeric:', w.vm.model.lists.filter((v, i) => !nl[i]).map((v) => v.name).join(' ') || '-');
console.log('variables not numeric:', w.vm.model.globals.filter((v, i) => !ng[i]).map((v) => v.name).join(' ') || '-');
// functions by the name of the Entry function (its id is in the locals' names)
const parts = src.split(/\n(?=function f\d+\()/);
for (const p of parts.slice(1)) {
    const name = p.match(/^function (f\d+)/)[1];
    const count = (re) => (p.match(re) || []).length;
    const n = { cv: count(/h_cv\(/g), num: count(/h_num\(/g), plus: count(/h_plusB?\(/g), lset: count(/h_lset\(/g), lget: count(/h_lget\(/g) };
    const total = Object.values(n).reduce((a, b) => a + b, 0);
    if (total) console.log(name.padEnd(5), String(p.length).padStart(7), 'chars ', JSON.stringify(n));
}
