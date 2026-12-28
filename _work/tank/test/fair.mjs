// Is a map fair to both starting places? Battles of equally clever crews: who wins, who knocks out how many, who reaches the point when, who holds it.
//   node test/fair.mjs out/test.ent [battles] ['{"spawn":[[[x,z,angle]×5],[…]],"posts":[[[x,z]×5],[…]],"point":[x,z,r]}']      (what is given stands in for what the map has; MAPN, ERAN as everywhere)
import { start } from './lib.mjs';
const [work = 'out/test.ent', many = '6', other = '{}'] = process.argv.slice(2), O = JSON.parse(other), w = await start(work), vm = w.vm, G = (n) => Number(w.get(n)), items = (n) => w.items(n); vm.tick(); w.set('tsN', 3); w.set('tsF', 0); while (w.get('state') !== 2) w.one();
const F = w.live('FGT'), b0 = G('mapN') * 71 - 71, put = (i, a) => a.forEach((v, j) => { F[b0 + i + j] = v; }); if (O.point) put(0, O.point); for (const s of [0, 1]) { if (O.spawn?.[s]) put(3 + s * 25, O.spawn[s].flat()); if (O.posts?.[s]) put(18 + s * 25, O.posts[s].flat()); }
const PX = +F[b0], PZ = +F[b0 + 1], PR = +F[b0 + 2], won = [0, 0], kills = [0, 0], held = [0, 0], inn = [[], []], left = [[], []], len = [];
for (let b = 0; b < +many; b++) {
    w.set('tsS', 9); w.one(); const n0 = G('btN'), pl = (u) => (n0 + u) % 2, fi = [0, 0]; let n = 0;
    while (G('btW') === 0) { w.set('tsF', 3); w.one(); n++; const o = G('cpO'); if (o > 0) held[pl(o)] += 0.1; if (n % 10 === 0) { const X = items('TPX'), Z = items('TPZ'), A = items('UAL'); for (let c = 0; c < 10; c++) if (+A[c] > 0) { const p = pl(c < 5 ? 1 : 2); if (!fi[p] && Math.hypot(X[c] - PX, Z[c] - PZ) < PR) fi[p] = G('btT'); } } }
    const a = items('SCK'), T = items('TKT'); for (let c = 0; c < 10; c++) kills[pl(c < 5 ? 1 : 2)] += +a[c]; if (G('btW') < 3) won[pl(G('btW'))]++; left[pl(1)].push(Math.round(T[0])); left[pl(2)].push(Math.round(T[1])); len.push(Math.round(G('btT'))); for (const p of [0, 1]) if (fi[p]) inn[p].push(fi[p]);
}
const mean = (a) => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : '-');
console.log(JSON.stringify({ won, kills, held: held.map((x) => Math.round(x / many)), first: inn.map(mean), came: inn.map((a) => a.length), left: left.map(mean), length: mean(len) })); process.exit(0);
