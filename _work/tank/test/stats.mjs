// Many battles of the computer against itself: what the shells do, how tanks are lost, how long a battle lasts, who gets stuck.   node test/stats.mjs out/test.ent [battles]
import { start } from './lib.mjs';
const [work = 'out/test.ent', many = '4'] = process.argv.slice(2), w = await start(work), vm = w.vm; vm.tick(); w.set('tsN', 3); w.set('tsF', 0); while (w.get('state') !== 2) w.one();
const at = Object.fromEntries(vm.model.lists.map((l, i) => [l.name, i])), G = (n) => Number(w.get(n)), items = (n) => w.items(n);
const RES = ['', 'through', 'off', 'stuck', 'burst', 'track', 'barrel'], HOW = ['', 'ammo', 'crew', 'fire'], names = items('TNM'), hits = {}, dist = [], lost = {}, len = [], won = [0, 0, 0, 0], place = [0, 0], first = [], stand = {}; let shots = 0, tick = 0, total = 0; const t0 = performance.now(), pens = {}, tally = {};
for (let b = 0; b < +many; b++) {
    if (b > 0) { w.set('tsS', 9); w.one(); } const n0 = G('btN'); let ht = G('htN'), url = Array(11).fill(0), seen = false, dead = Array(11).fill(0), prev = Array(11).fill(null), still = Array(11).fill(0), n = 0;
    while (G('btW') === 0) {
        w.set('tsF', 1); w.one(); n++; const u = items('URL'); for (let c = 1; c <= 10; c++) { const v = Number(u[c - 1]); if (v > url[c] + 1) { shots++; if (!seen) { seen = true; first.push(G('btT')); } } url[c] = v; }
        const h = G('htN'); if (h !== ht) { ht = h; const o = G('htO'), c = G('htC'), K = items('TNK'), X = items('TPX'), Z = items('TPZ'), r = RES[G('htR')], d = Math.hypot(X[o - 1] - X[c - 1], Z[o - 1] - Z[c - 1]); hits[r] = (hits[r] ?? 0) + 1; dist.push(d); const k = names[K[o - 1] - 1] + ' > ' + names[K[c - 1] - 1]; pens[k] ??= {}; pens[k][r] = (pens[k][r] ?? 0) + 1; }
        const S = items('SCD'); for (let c = 1; c <= 10; c++) if (Number(S[c - 1]) > dead[c]) { dead[c] = Number(S[c - 1]); const q = HOW[G('htD')] || 'fire'; lost[q] = (lost[q] ?? 0) + 1; }
        if (n % 30 === 0) { const X = items('TPX'), Z = items('TPZ'), A = items('UAL'), T = items('AIT'), B = items('WMO'), k1 = items('UKL'), k2 = items('UKR'), k3 = items('UEN'), k4 = items('UGB'); for (let c = 1; c <= 10; c++) { const p = prev[c]; if (A[c - 1] > 0 && +k1[c - 1] <= 0 && +k2[c - 1] <= 0 && +k3[c - 1] >= 1 && +k4[c - 1] >= 1 && Number(T[c - 1]) === 0 && Number(B[c - 1]) === 1 && p && Math.hypot(X[c - 1] - p[0], Z[c - 1] - p[1]) < 0.4) { if (++still[c] === 20) { const k = `${Math.round(X[c - 1] / 10) * 10},${Math.round(Z[c - 1] / 10) * 10}`; stand[k] = (stand[k] ?? 0) + 1; if (process.argv.includes('--why')) console.log('t', G('btT').toFixed(0), 'tank', c, k, Object.fromEntries(['UTH', 'UST', 'UVL', 'UTN', 'UHD', 'AIR', 'AIK', 'AIW', 'AIG', 'AIX', 'AIZ', 'UPA', 'URA'].map((x) => [x, +(+items(x)[c - 1]).toFixed(2)]))); } } else still[c] = 0; prev[c] = [X[c - 1], Z[c - 1]]; } }
    }
    { const K = items('TNK'), a = items('SCK'), b = items('SCD'); for (let c = 0; c < 10; c++) { const y = (tally[names[K[c] - 1]] ??= [0, 0, 0]); y[0]++; y[1] += Number(a[c]); y[2] += Number(b[c]); } }
    won[G('btW')]++; if (G('btW') < 3) place[(n0 + G('btW')) % 2]++; len.push(Math.round(G('btT'))); total += G('btT');
}
dist.sort((a, b) => a - b); const q = (p) => Math.round(dist[Math.floor(dist.length * p)]);
console.log(many, 'battles in', ((performance.now() - t0) / 1000).toFixed(1), 's; lengths', len.join(' '), 'won', won.slice(1).join(':'), 'from the first place : the second', place.join(':'), 'first shot after', first.map((x) => Math.round(x)).join(' '));
console.log('shots', shots, 'hits', dist.length, JSON.stringify(hits), 'distances', [0.1, 0.25, 0.5, 0.75, 0.9].map(q).join(' '), 'losses', JSON.stringify(lost), 'a loss every', (total / Object.values(lost).reduce((a, b) => a + b, 0)).toFixed(0), 's');
console.log('knocked out : lost by', Object.entries(tally).map(([k, v]) => `${k} ${v[1]}:${v[2]} (${v[0]} of them)`).join(', '));
if (!process.argv.includes('--short')) for (const [k, v] of Object.entries(pens)) console.log('  ', k, JSON.stringify(v)); console.log('stands still for 20 s at', JSON.stringify(stand)); process.exit(0);
