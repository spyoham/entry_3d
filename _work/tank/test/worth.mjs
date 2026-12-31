// How much each tank is worth in the hands of the computer's crews: battles with the sides shared out by the coin (WORTH in build.mjs should be empty or is made nothing here), then what the result says of the two tanks of every country.
//   node test/worth.mjs run out/test.ent battles out.txt          one line a battle, behind those that are there (MAPN, ERAN; several at once, each its own file)
//   node test/worth.mjs fit a.txt b.txt …                         -> for every era the difference between the two of a country (points of strength left at the end), give or take; what stands in build.mjs: half of it for the one, minus half for the other
import fs from 'node:fs'; const [what, ...a] = process.argv.slice(2);
if (what === 'run') {
    const { start } = await import('./lib.mjs'), [work, many, out] = a, w = await start(work), I = (n) => w.items(n).map(Number), S = w.live('STR'); for (let i = 0; i < S.length; i++) S[i] = 0;
    w.vm.tick(); w.set('tsN', 3); w.set('tsF', 0); while (w.get('state') !== 2) w.one(); const names = w.items('TNM'), t0 = performance.now(), era = +w.get('erN'), F = +w.get('erF');
    for (let b = 0; b < +many; b++) { w.set('plK', F + 1 + Math.floor(Math.random() * 10)); w.set('tsS', 9); w.one(); w.put('WIT', 1, 2); w.put('WIT', 2, 2); const K = I('SDK'); while (w.get('btW') === 0) { w.set('tsF', 6); w.one(); } const T = I('TKT'); fs.appendFileSync(out, JSON.stringify({ era, map: +w.get('mapN'), K: K.map((k) => names[k - 1]), left: T, kills: I('SCK').slice(0, 10), lost: I('SCD').slice(0, 10), len: +w.get('btT') }) + '\n'); }
    console.log(many, 'battles in', ((performance.now() - t0) / 1000).toFixed(0), 's'); process.exit(0);
}
const L = a.flatMap((f) => fs.readFileSync(f, 'utf8').trim().split('\n').map((x) => JSON.parse(x))), eras = [...new Set(L.map((x) => x.era))].sort();
for (const e of eras) {
    const B = L.filter((x) => x.era === e), pairs = []; for (const b of B) for (let i = 0; i < 5; i++) { const k = b.K[i]; if (!pairs.some((p) => p.includes(k))) pairs.push([k]); }
    // (who stands against whom in the same battle: of a country one on each side: found by the fact that they are never on the same side)
    const all = [...new Set(B.flatMap((b) => b.K))], mate = {}; for (const k of all) { const never = all.filter((o) => o !== k && B.every((b) => { const s = b.K.slice(0, 5); return s.includes(k) !== s.includes(o); })); mate[k] = never[0]; } const P = []; for (const k of all) if (!P.flat().includes(k)) P.push([k, mate[k]]);
    // least squares: the difference of what is left = the sum over the countries of (+1 the first of the two fights on side 1, else -1) x half their difference
    const X = B.map((b) => P.map(([k]) => (b.K.slice(0, 5).includes(k) ? 1 : -1))), Y = B.map((b) => Math.max(-100, Math.min(100, b.left[0] - b.left[1]))), n = P.length, A = Array.from({ length: n }, (_, i) => Array.from({ length: n + 1 + n }, (_, j) => (j < n ? X.reduce((s, x) => s + x[i] * x[j], 0) : j === n ? X.reduce((s, x, k) => s + x[i] * Y[k], 0) : j - n - 1 === i ? 1 : 0)));
    for (let i = 0; i < n; i++) { const p = A[i][i]; for (let j = 0; j < A[i].length; j++) A[i][j] /= p; for (let r = 0; r < n; r++) if (r !== i) { const f = A[r][i]; for (let j = 0; j < A[r].length; j++) A[r][j] -= f * A[i][j]; } }
    const c = A.map((r) => r[n]), res = Y.map((y, k) => y - X[k].reduce((s, x, i) => s + x * c[i], 0)), s2 = res.reduce((s, r) => s + r * r, 0) / Math.max(1, B.length - n), kd = {}; for (const b of B) b.K.forEach((k, i) => { const q = (kd[k] ??= [0, 0, 0]); q[0] += b.kills[i]; q[1] += b.lost[i]; q[2]++; });
    console.log(`era ${e}: ${B.length} battles, ${(B.reduce((s, b) => s + b.len, 0) / B.length / 60).toFixed(1)} min each, spread ${Math.sqrt(s2).toFixed(0)}`); P.forEach(([k, o], i) => console.log(`   ${k} ${c[i] > 0 ? '+' : ''}${c[i].toFixed(1)} (±${Math.sqrt(s2 * A[i][n + 1 + i]).toFixed(1)}) against ${o}     knocked out : lost a battle  ${[k, o].map((x) => `${(kd[x][0] / kd[x][2]).toFixed(2)} : ${(kd[x][1] / kd[x][2]).toFixed(2)}`).join('   ')}`));
}
