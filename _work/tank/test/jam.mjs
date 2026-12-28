// How long tanks that want to drive do not get anywhere (less than 5 m in 10 s), and what is beside them.   node test/jam.mjs work.ent [battles] [--why]     (MAPN, ERAN, SKY as everywhere)
import { start } from './lib.mjs';
const [work = 'out/test.ent', many = '3'] = process.argv.slice(2).filter((a) => !a.startsWith('--')), why = process.argv.includes('--why'), w = await start(work); w.one(); w.set('tsN', 3); w.set('tsF', 0); while (w.get('state') !== 2) w.one();
const G = (n) => Number(w.get(n)), L = (n) => w.items(n), t0 = performance.now(); let drives = 0, jams = 0, beside = 0, total = 0; const at = {}, ends = [];
for (let b = 0; b < +many; b++) {
    if (b > 0) { w.set('tsS', 9); w.one(); } let n = 0; const trail = Array.from({ length: 17 }, () => []), told = Array(17).fill(0);
    while (G('btW') === 0) {
        w.set('tsF', 1); w.one(); n++; if (n % 30) continue;
        const X = L('TPX'), Z = L('TPZ'), A = L('UAL'), T = L('AIT'), M = L('WMO'), H = L('UHD'), k = ['UKL', 'UKR'].map(L), e = ['UEN', 'UGB'].map(L), N = G('NT');
        for (let c = 1; c <= 10; c++) {
            const i = c - 1; if (!(A[i] > 0 && +k[0][i] <= 0 && +k[1][i] <= 0 && +e[0][i] >= 1 && +e[1][i] >= 1 && +T[i] === 0 && +M[i] === 1)) { trail[c] = []; continue; }
            const q = trail[c]; q.push([+X[i], +Z[i]]); if (q.length > 10) q.shift(); drives++; if (q.length < 10 || Math.hypot(q[0][0] - X[i], q[0][1] - Z[i]) >= 5) { told[c] = 0; continue; }
            let d = 99, o = 0; for (let j = 0; j < N; j++) if (j !== i) { const l = Math.hypot(X[j] - X[i], Z[j] - Z[i]); if (l < d) { d = l; o = j + 1; } } jams++; if (d < 10) beside++; const key = `${Math.round(X[i] / 20) * 20},${Math.round(Z[i] / 20) * 20}`; at[key] = (at[key] ?? 0) + 1;
            if (why && !told[c]) { told[c] = 1; const v = (l) => ['UHD', 'UTH', 'UST', 'UVL', 'AIR', 'AIK', 'AIN', 'AIX', 'AIZ'].map((x) => x + ' ' + (+L(x)[l - 1]).toFixed(1)).join(' '); console.log(`battle ${b + 1} t ${G('btT').toFixed(0)} tank ${c} at ${(+X[i]).toFixed(1)} ${(+Z[i]).toFixed(1)}: ${v(c)} | nearest ${o} ${d.toFixed(1)} m ${A[o - 1] > 0 ? '' : 'lost '}team ${L('UTM')[o - 1]}, mode ${M[o - 1]}, target ${T[o - 1]}: ${o ? `${(X[o - 1] - X[i]).toFixed(1)} ${(Z[o - 1] - Z[i]).toFixed(1)} ` + v(o) : ''}`); }
        }
    }
    total += G('btT'); ends.push(Math.round(G('btT')));
}
console.log(`${many} battles (${ends.join(' ')} s) in ${((performance.now() - t0) / 1000).toFixed(1)} s: driving ${drives} s, stuck ${jams} s (${(jams / drives * 100).toFixed(1)} %), ${beside} of them beside another tank; where: ${Object.entries(at).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `${k} ${v} s`).join(', ')}`); process.exit(0);
