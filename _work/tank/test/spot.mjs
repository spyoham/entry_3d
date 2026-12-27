// Where on the map is it open? node test/spot.mjs work.ent  -> places with nothing round them, how steep they are, how far one sees from there (for the tests)
import { start } from './lib.mjs';
const g = await start(process.argv[2]); while (g.get('state') === 0) g.one();
const T = g.list('$GPU_T'), H = g.list('$GPU_H'), first = 35636, S = 8, N = 256, cell = new Float32Array(N * N).fill(1e9), P = [];
for (let i = first * 10; i < T.length; i += 10) { const x = T[i], z = T[i + 2]; if (x > 0 && z > 0 && x < 2048 && z < 2048) P.push([x, z]); }
const grid = Array.from({ length: 64 * 64 }, () => []); for (const p of P) grid[(p[1] >> 5) * 64 + (p[0] >> 5)].push(p);
const hAt = (x, z) => H[Math.round(z / 2) * 1024 + Math.round(x / 2)], res = [];
for (let z = 60; z < 1988; z += 12) for (let x = 60; x < 1988; x += 12) {
    let d = 1e9; for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) { const q = grid[((z >> 5) + b) * 64 + (x >> 5) + a]; if (q) for (const p of q) d = Math.min(d, Math.hypot(p[0] - x, p[1] - z)); }
    if (d < 45) continue; const y = hAt(x, z), sl = Math.max(...[[8, 0], [-8, 0], [0, 8], [0, -8]].map(([a, b]) => Math.abs(hAt(x + a, z + b) - y) / 8)); res.push([x, z, +y.toFixed(1), +d.toFixed(0), +sl.toFixed(3)]);
}
res.sort((a, b) => (b[3] - 300 * b[4]) - (a[3] - 300 * a[4])); console.log(P.length, 'things;', res.length, 'open places'); for (const r of res.slice(0, 14)) console.log(r.join('  '));
