// A battle of the computer against itself, without pictures and as fast as it goes: what happens, who gets stuck, how it ends.   node test/battle.mjs out/test.ent [seconds] [--log]
import { start } from './lib.mjs';
const [work = 'out/test.ent', secs = '300'] = process.argv.slice(2).filter((a) => !a.startsWith('--')), log = process.argv.includes('--log'), t0 = performance.now(), w = await start(work);
w.vm.tick(); w.set('tsN', 3); w.set('tsF', 0); while (w.get('state') !== 2) { w.one(); if (performance.now() - t0 > 60000) throw new Error('not loaded: ' + w.get('ldPc')); } console.log('loaded', ((performance.now() - t0) / 1000).toFixed(1), 's');
const L = (n) => { const l = w.list(n); return (i) => Number(l.get ? l.get(i) : l[i - 1]); }, li = (n) => { const i = w.vm.model.lists.findIndex((v) => v.name === n); return (k) => Number(w.vm.listItems(i)[k - 1]); };
const N = 10, last = Array(N).fill(null), stuck = Array(N).fill(0); let kills = 0, hits = {}, hn = 0, shots = 0, was = Array(17).fill(0), t1 = performance.now(), worst = 0;
for (let t = 0; t < +secs && w.get('btW') === 0; t += 1) {
    w.set('tsF', 30); const a = performance.now(); w.one(); worst = Math.max(worst, performance.now() - a);
    const X = li('TPX'), Z = li('TPZ'), A = li('UAL'), T = li('AIT'), G = li('WRO'), V = li('UVL'), B = li('WMO'), R = li('AIR'), K = li('SCK'), D = li('SCD');
    for (let c = 1; c <= N; c++) { const p = last[c - 1]; if (A(c) > 0 && T(c) === 0 && B(c) === 1 && p && Math.hypot(X(c) - p[0], Z(c) - p[1]) < 0.4) { stuck[c - 1]++; if (stuck[c - 1] % 15 === 0) console.log(`  t ${t} tank ${c} stands without a reason at ${X(c).toFixed(0)}, ${Z(c).toFixed(0)} part ${G(c)} R ${R(c).toFixed(1)}`); } last[c - 1] = [X(c), Z(c)]; }
    if (log && t % 10 === 0) console.log(String(t).padStart(4), [...Array(N)].map((_, i) => (A(i + 1) > 0 ? `${X(i + 1).toFixed(0)},${Z(i + 1).toFixed(0)}${T(i + 1) ? '>' + T(i + 1) : ''}` : '-').padEnd(12)).join(' '), 'tickets', li('TKT')(1).toFixed(0), li('TKT')(2).toFixed(0), 'point', w.get('cpV').toFixed(2));
}
const K = li('SCK'), D = li('SCD'); console.log('after', w.get('btT').toFixed(0), 's of battle (', ((performance.now() - t1) / 1000).toFixed(1), 's; the slowest second', worst.toFixed(0), 'ms ): won', w.get('btW'), 'tickets', li('TKT')(1).toFixed(0), li('TKT')(2).toFixed(0), 'point', w.get('cpO'), 'hits', w.get('htN'), '| destroyed', [...Array(N)].map((_, i) => K(i + 1)).join(' '), '| lost', [...Array(N)].map((_, i) => D(i + 1)).join(' '), '| standing', stuck.join(' ')); process.exit(0);
