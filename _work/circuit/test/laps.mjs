// MAPN=1 node test/laps.mjs work.ent kinds hard [laps] : several laps in a row by each car alone: do warm tyres and hot brakes change anything?
import { start } from './lib.mjs';
const [file, kinds, hard = 1, laps = 3, sets = ''] = process.argv.slice(2), g = await start(file); while (g.get('state') === 0) g.one(); g.set('tsN', 1); for (const q of sets.split(',').filter(Boolean)) { const [n, v] = q.split('='); g.set(n, +v); } const N = g.get('NLINE');
for (const k of kinds.split(',')) {
  for (const l of ['PCR', 'PCM']) for (let j = 0; j < 16; j++) g.list(l)[j] = 0; for (const j of [32, 33, 34]) g.list('PS')[j] = 0;
  g.set('tsL', 0); g.set('tsQ', +k); g.set('raceT', 0); g.one(); g.set('tsV', +hard); g.set('tsL', 6);
  let t0 = 0, off = 0, last = 0, tm = 0, bh = 0, hiB = 0, hiT = 0, far = 0, se = 0, n = 0, res = [], where = {};
  for (; res.length < +laps;) { g.one(); const i = +g.list('aiI')[0], T = g.get('raceT'), PW = g.list('PW'); const e = g.get('rdE'); if (T > 2 && e > 0.6) { off += 0.1; where[Math.round(i / 20) * 20] = 1; } se += Math.min(9, g.list('aiO')[0] ** 2); n++;
    tm = 0; bh = 0; for (let w = 0; w < 4; w++) { tm = Math.max(tm, PW[w * 16 + 8] * 0.6 + PW[w * 16 + 9] * 0.4); bh = Math.max(bh, PW[w * 16 + 11]); } hiT = Math.max(hiT, tm); hiB = Math.max(hiB, bh);
    if (i > N / 2 && i < N - 30) far = 1; if (far && i < 100) { res.push(`${(T - t0).toFixed(1)}${off > 0.05 ? '(off ' + off.toFixed(1) + ' at ' + Object.keys(where) + ')' : ''} e ${Math.sqrt(se / n).toFixed(2)} tyres ${tm.toFixed(0)} <${hiT.toFixed(0)} brakes <${hiB.toFixed(0)}`); t0 = T; off = 0; far = 0; hiT = 0; hiB = 0; se = n = 0; where = {}; } if (T > 700) { res.push('lost'); break; } }
  console.log('map', process.env.MAPN ?? 1, 'car', k, res.join(' | '));
}
process.exit(0);
