// A race without pictures, driven by the work's own driver: node test/race.mjs work.ent [car 5] [place on the grid 6] [how hard 1] [seconds 330]
//   -> who passes whom, everybody's laps, how near the cars come to one another, jumps, cars that stand
import { start } from './lib.mjs';
const [file, car = 5, place = 6, hard = 1, secs = 330] = process.argv.slice(2), g = await start(file); while (g.get('state') === 0) g.one();
const S = (o) => { for (const [k, v] of Object.entries(o)) g.set(k, v); }, L = (n) => Array.from(g.list(n)).map(Number), tm = (x) => `${Math.floor(x / 60)}:${(x % 60).toFixed(2).padStart(5, '0')}`;
S({ tsN: 1 }); g.one(); S({ chK: +car, chM: 1, tsB: +place }); g.one(); S({ tsV: +hard, tsR: 3 });
const N = g.get('NC'), kinds = L('CKN'), names = ['P1', '930', 'M3', 'R32', 'C8', 'LPI', 'Z', 'TS', 'GT', 'i30'], done = Array.from({ length: N }, () => []); let order = '', px = null, near = 99, hits = 0, stand = Array(N).fill(0), worst = 0, jumps = 0, outMost = 0, last = L('aiL');
const t0 = Date.now(); let ms = 0;
for (let n = 0; g.get('raT') < +secs; n++) {
    const a = performance.now(); g.one(); ms += performance.now() - a; const T = g.get('raT'), x = L('CPX'), z = L('CPZ'), pr = L('PRG').slice(0, N), P = L('PS'), v = Array.from({ length: N }, (_, c) => Math.hypot(P[c * 36 + 3], P[c * 36 + 5])), l = L('aiL'), o = pr.map((p, i) => [p, i]).sort((p, q) => q[0] - p[0]).map((p) => p[1] + 1).join('');
    if (o !== order) { if (T > 1) console.log(T.toFixed(1), 'order', o.split('').map((c) => names[kinds[c - 1] - 1] + (c === '1' ? '*' : '')).join(' ')); order = o; }
    if (px) for (let c = 0; c < N; c++) { const d = Math.hypot(x[c] - px[0][c], z[c] - px[1][c]) * 20, sp = v[c]; if (Math.abs(d - sp) > 9) { jumps++; if (jumps < 9) console.log(T.toFixed(1), 'car', c + 1, 'moves', d.toFixed(1), 'm/s but goes', sp.toFixed(1)); } if (sp < 3 && T > 6) stand[c] += 0.05; }
    px = [x, z]; for (let c = 0; c < N; c++) for (let d = c + 1; d < N; d++) near = Math.min(near, Math.hypot(x[c] - x[d], z[c] - z[d]));
    const h = g.get('hitV'); if (h > 0.5) { hits++; worst = Math.max(worst, h); if (hits < 12) console.log(T.toFixed(1), 'a knock of', h.toFixed(1), 'm/s at', g.get('rdK')); g.set('hitV', 0); }
    for (let c = 1; c < N; c++) if (l[c] > last[c]) done[c].push(T); last = l; if (g.get('pLap') > done[0].length - 1) done[0].push(T); if (done[0].length === 4) { console.log('the player is done at', tm(T), 'place', g.get('pPos')); break; }
}
for (let c = 0; c < N; c++) console.log((names[kinds[c] - 1] + (c ? '' : '*')).padEnd(5), done[c].slice(1).map((t, i) => tm(t - done[c][i])).join(' '), 'stood', stand[c].toFixed(1), 's'); const cr = L('PCR'); console.log('pushed in most', Array.from({ length: N }, (_, c) => Math.max(...cr.slice(c * 16, c * 16 + 16)).toFixed(2)).join(' '), 'm'); console.log('nearest', near.toFixed(2), 'm; knocks', hits, 'worst', worst.toFixed(1), 'm/s; jumps', jumps, '; took', ((Date.now() - t0) / 1000).toFixed(1), 's,', (ms / (g.get('raT') * 60) * 1000).toFixed(0), 'us a step');
