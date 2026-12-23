// What the work builds when it loads a circuit against what bake/ has put into the text, in Node: every triangle, the tree of boxes over them (all in it once, inside
// their boxes, no deeper than the ray's list ST), and one circuit after another in the same run leaves nothing of the last:  node test/world.mjs work.ent [2,3,1]
import fs from 'node:fs'; import path from 'node:path'; import { HERE, start } from './lib.mjs'; import { expand } from '../bake/ops.mjs';
const [file, order = '2,3,1'] = process.argv.slice(2), NAMES = ['', 'laguna', 'cota', 'rbr']; let bad = 0; const is = (n, ok, more = '') => { if (!ok) bad++; console.log(ok ? 'ok ' : 'NOT', n, more); };
process.env.MAPN = order[0]; const g = await start(file); const seen = {};
for (const m of order.split(',').map(Number)) {
    if (seen.any) { g.set('tsN', 1); g.set('tsW', m); g.one(); }
    const t0 = performance.now(); let n = 0, most = 0;
    while (g.get('state') === 0 && n++ < 4000) most = Math.max(most, g.one()); seen.any = 1;
    const w = JSON.parse(fs.readFileSync(path.join(HERE, '../out', NAMES[m], 'world.pak.json'), 'utf8')), ref = expand(w, w.rubber), T = g.list('$GPU_T'), B = g.list('$GPU_B'), kT = g.get('kT'), num = (T.length - kT) / 10;
    // (the triangles that are leaves of trees come after the walls')
    const key = (v) => v.map((x) => Math.round(x * 50)).join(), want = new Map(); for (const t of ref) { const k = key([t[1], t[2], t[3], t[4] - t[1] + 0, t[5] - t[2], t[6] - t[3]]); want.set(k, (want.get(k) ?? 0) + 1); }
    let miss = 0, tris = 0, trees = 0; for (let i = 0; i < num; i++) { const o = kT + i * 10; if (Number(T[o + 9]) < 0) { trees++; continue; } tris++; const v = [T[o], T[o + 1], T[o + 2], T[o + 3], T[o + 4], T[o + 5]].map(Number); let f = 0; for (let e = 0; e < 1 && !f; e++) { const k = key(v), c = want.get(k); if (c > 0) { want.set(k, c - 1); f = 1; } } if (!f) miss++; }
    is(`map ${m}: triangles`, num >= ref.length, `${num} in the work, ${ref.length} of walls and houses made out of ${w.ops.length} parts, ${w.trees.length} trees; without a partner after rounding ${miss - w.trees.length} (${((miss - w.trees.length) / ref.length * 100).toFixed(2)} %)`);
    const once = new Uint8Array(num); let deep = 0, out = 0, twice = 0; const box = (o) => [0, 1, 2, 3, 4, 5].map((k) => Number(B[o + k])), S = [[g.get('wRt'), 1, [-1e9, -1e9, -1e9, 1e9, 1e9, 1e9]]];
    while (S.length) { const [nd, d, up] = S.pop(); deep = Math.max(deep, d); if (nd < 0) { const v = -nd, m2 = v % 8, a = Math.floor(v / 8) - kT / 10; for (let i = a; i < a + m2; i++) { if (once[i]++) twice++; } continue; } const o = (nd - 1) * 14; for (const s of [0, 1]) { const b = box(o + 6 * s); for (let k = 0; k < 3; k++) if (b[k] < up[k] - 1e-6 || b[k + 3] > up[k + 3] + 1e-6) out++; S.push([Number(B[o + 12 + s]), d + 1, b]); } }
    is(`map ${m}: the tree`, twice === 0 && once.every((x) => x === 1) && out === 0 && deep <= 40, `${deep} deep, ${once.filter((x) => !x).length} left out, ${twice} twice, ${out} boxes outside theirs`);
    const len = ['$GPU_H', '$GPU_N', '$GPU_I', '$GPU_K', '$GPU_T', '$GPU_A', '$GPU_B', '$GPU_M', '$GPU_C', 'IMB', 'LGR', 'WLL'].map((k) => g.list(k).length).join(); if (seen[m]) is(`map ${m}: the same lengths as the first time`, seen[m] === len); seen[m] = len; console.log('   ', `${n} frames, ${((performance.now() - t0) / 1000).toFixed(1)} s, the longest ${most.toFixed(0)} ms`, len);
}
console.log(bad ? `${bad} NOT as they should be` : 'all as it should be'); process.exit(bad ? 1 : 0);
