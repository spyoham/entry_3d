// Two places that see each other: node test/sight.mjs work.ent metres  -> x z of the tank, x z of the eye (nothing between them: neither ground nor trees, houses)
import { start } from './lib.mjs';
const g = await start(process.argv[2]), D = +(process.argv[3] ?? 800); while (g.get('state') === 0) g.one();
const T = Float64Array.from(g.list('$GPU_T')), H = Float64Array.from(g.list('$GPU_H')); const hAt = (x, z) => { const u = x / 2, v = z / 2, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, q = (n, m) => H[m * 1024 + n]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; };
// (how high things stand on every 4 m square: trees by their place, their size, everything else by its corners)
const N = 512, top = new Float32Array(N * N).fill(-1e9), put = (x, z, y, r) => { for (let b = Math.floor((z - r) / 4); b <= (z + r) / 4; b++) for (let a = Math.floor((x - r) / 4); a <= (x + r) / 4; a++) if (a >= 0 && b >= 0 && a < N && b < N) top[b * N + a] = Math.max(top[b * N + a], y); };
for (let i = 0; i < T.length; i += 10) { const x = T[i], y = T[i + 1], z = T[i + 2]; if (x > 50000) { put(x - 100000, z, y + T[i + 4], T[i + 3]); continue; } if (Math.abs(x) < 20 && Math.abs(z) < 20) continue; const ex = T[i + 3], ey = T[i + 4], ez = T[i + 5], fx = T[i + 6], fy = T[i + 7], fz = T[i + 8]; put(x + (ex + fx) / 3, z + (ez + fz) / 3, Math.max(y, y + ey, y + fy), Math.min(60, Math.max(Math.abs(ex), Math.abs(ez), Math.abs(fx), Math.abs(fz), 2))); }
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, res = [];
for (let t = 0; t < 60000 && res.length < 10; t++) {
    const x = 80 + rnd() * 1888, z = 80 + rnd() * 1888, a = rnd() * 2 * Math.PI, X = x + Math.sin(a) * D, Z = z + Math.cos(a) * D; if (X < 40 || Z < 40 || X > 2008 || Z > 2008) continue; const y0 = hAt(x, z) + 0.8, y1 = hAt(X, Z) + 2.4; let ok = 1;
    for (let s = 0; s <= D && ok; s += 4) { const f = s / D, px = x + (X - x) * f, pz = z + (Z - z) * f, y = y0 + (y1 - y0) * f; if (hAt(px, pz) > y - 0.15 || (top[Math.floor(pz / 4) * N + Math.floor(px / 4)] > y - 0.5 && s > 0)) ok = 0; }
    if (ok) res.push([x, z, X, Z, (Math.atan2(x - X, z - Z) * 180) / Math.PI, (Math.asin((y0 + 0.7 - y1) / D) * 180) / Math.PI].map((v) => +v.toFixed(2)).join('  '));
}
console.log('tank x z | eye x z | yaw pitch'); for (const r of res) console.log(r);
