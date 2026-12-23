// The line's speeds for a kind of car, every 40 m: node test/prof.mjs work.ent 5
import { start } from './lib.mjs';
const g = await start(process.argv[2]); while (g.get('state') === 0) g.one(); g.set('tsN', 1); const k = +process.argv[3]; g.set('tsQ', k); g.one();
const V = g.list('lnV'), K = g.list('lnK'), L = g.list('lnL'), T = g.list('$GPU_K'), b = g.list('LNB')[k - 1]; let t = 0, row = [];
for (let i = 0; i < g.get('NLINE'); i++) { t += L[i] / V[b + i]; if (i % 20 === 0) row.push(`${String(i * 2).padStart(5)}m ${(V[b + i] * 3.6).toFixed(0).padStart(4)} R${(1 / (K[i] || 1e-9)).toFixed(0).padStart(6)} bank ${(T[i * 11 + 5] * 100).toFixed(1).padStart(5)} t ${t.toFixed(1).padStart(5)}`); }
for (let i = 0; i < row.length; i += 3) console.log(row.slice(i, i + 3).join('   |   '));
