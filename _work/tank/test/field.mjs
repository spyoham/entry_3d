// What the field does to a battle: barrages, bombs, houses that fall, craters, and whom they cost his tank. All of the work as blocks, so that every variable has its name:
//   COLD=0 node build.mjs out/testc0.ent; MAPN=1 ERAN=2 node test/field.mjs out/testc0.ent [seconds] [battles]
import { start } from './lib.mjs';
const [work = 'out/testc0.ent', secs = '300', many = '1'] = process.argv.slice(2), t0 = performance.now(), w = await start(work); w.vm.tick(); w.set('tsN', 3); w.set('tsF', 0); while (w.get('state') !== 2) { w.one(); if (performance.now() - t0 > 60000) throw new Error('not loaded'); }
const li = (n) => w.items(n).map(Number), why = {}; let slow = 0, sum = 0, n = 0;
for (let b = 0; b < +many; b++) {
    if (b) { w.set('tsS', 9); w.set('tsF', 0); w.one(); } const seen = { barrages: 0, shells: 0, planes: 0, bombs: 0 }; let was = { brT: 0, avS: 0, n: 0, falls: 0 }, last = [], t1 = performance.now(), t = 0;
    for (; t < +secs && w.get('btW') === 0; t++) {
        w.set('tsF', 30); const a = performance.now(); w.one(); const ms = performance.now() - a; slow = Math.max(slow, ms); sum += ms; n++;
        const br = w.get('brT'), av = w.get('avS'), k = li('FLK'); if (br > was.brT + 2) seen.barrages++; if (av === 1 && was.avS === 0) seen.planes++; if (k.length > was.n) { const f = k.slice(was.n); seen.bombs += f.filter((x) => x > 50).length; seen.shells += f.filter((x) => x < 50).length; } was = { brT: br, avS: av, n: k.length };
        const f = w.items('FDT').map(String), g = w.items('FDA').map(Number); for (let i = 0; i < 4; i++) if (g[i] > 8 - 0.01) { const m = f[i].split('   ').at(-1).trim(); if (f[i] !== '~' && !last.includes(f[i] + t)) { why[m] = (why[m] ?? 0) + 1; } }
    }
    const H = li('HSL'), P = li('PTS'), c = w.get('ptN'); let deep = 0; for (let i = 0; i < c; i++) if (P[i * 4 + 3] > 0.5) deep++;
    console.log(`battle ${b + 1}: ${w.get('btT').toFixed(0)} s, won ${w.get('btW')}, tickets ${li('TKT').map((v) => v.toFixed(0)).join(' ')} |`, JSON.stringify(seen), `| craters ${c} (${deep} deep) | houses fallen ${H.filter((v) => v <= 0).length} of ${H.length} | trees and pieces down ${li('FEL').length}`);
}
console.log('lost by', JSON.stringify(why), `| a second of battle ${(sum / n).toFixed(1)} ms, the slowest ${slow.toFixed(0)}`); process.exit(0);
