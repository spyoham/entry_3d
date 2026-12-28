// What each part of a tank costs: the dearest by triangles and by letters.   node tools/check/cost.mjs name [how many of each]
import { triangles, write, MATS } from '../../bake/parts.mjs'; import { Writer } from '../../../circuit/tools/codec.mjs';
const tank = (await import('../../bake/' + process.argv[2] + '.mjs')).default(MATS), K = ['box', 'prism', 'turned', 'tube', 'cast', 'ring'], R = []; let base = 0; const done = [];
const len = (list) => { const W = new Writer(); for (const b of list) write(W, 1, b, (m) => m + 1); return W.text().length; };
for (const b of tank.bodies) { for (let i = 0; i < b.ops.length; i++) { const part = Object.assign(Object.create(Object.getPrototypeOf(b)), b, { ops: b.ops.slice(0, i + 1) }), l = len([...done, part]); R.push({ n: `${b.name}#${i}`, k: K[b.ops[i].kind], m: MATS[b.ops[i].m], c: b.ops[i].n * (b.ops[i].flags & 1 ? 2 : 1), t: triangles(b.ops[i]), l: l - base, at: b.ops[i].at.map((v, j) => v + b.o[j]).join(',') }); base = l; } done.push(b); }
const by = {}; for (const r of R) { const q = by[r.n.split('#')[0]] ??= [0, 0, 0]; q[0]++; q[1] += r.t; q[2] += r.l; } console.log(JSON.stringify(by));
const show = (a) => a.map((r) => `${r.n} ${r.k} ${r.m} x${r.c} tri ${r.t} let ${r.l} @${r.at}`).join('\n');
console.log('-- triangles\n' + show([...R].sort((a, b) => b.t - a.t).slice(0, +(process.argv[3] ?? 40)))); console.log('-- letters\n' + show([...R].sort((a, b) => b.l - a.l).slice(0, +(process.argv[3] ?? 40))));
