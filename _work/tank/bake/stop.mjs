// How far a tank's gun may be lowered when the turret looks back over the engine: real tanks have a cam or a switch there that lifts it.   node bake/stop.mjs name …   (bake/data.mjs asks stopOf(tank))
//   -> [from which turn of the turret on (degrees, to either side) it begins to lift, how low the gun goes there (degrees); it takes RISE degrees of turning to get there (src/drive.js gunLow())]
import path from 'node:path'; import url from 'node:url';
import { mesh, rods } from './mesh.mjs'; import { MATS } from './parts.mjs'; import { barrelAt } from './weak.mjs';
const C = 20, N = 700, RISE = 15, AIR = 12, cell = (x, z) => (Math.round(z / C) + N / 2) * N + Math.round(x / C) + N / 2;
const spread = (v, step, f) => { const a = [3, 4, 5].map((i) => v[i] - v[i - 3]), b = [6, 7, 8].map((i) => v[i] - v[i - 6]), n = Math.max(1, Math.ceil(Math.max(Math.hypot(...a), Math.hypot(...b), Math.hypot(...a.map((q, i) => b[i] - q))) / step)); for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) f(v[0] + (a[0] * i + b[0] * j) / n, v[1] + (a[1] * i + b[1] * j) / n, v[2] + (a[2] * i + b[2] * j) / n); };
export function stopOf(t) {
    if (!t.elev || !t.gun) return [180, -5];
    const [TX, , TZ] = t.turret, [, GY, GZ] = t.gun, NEAR = Math.min(2000, GZ - TZ + barrelAt(t) + 60), top = new Float32Array(N * N).fill(-1e9);
    // the hull from above; what a bump sticks up is made as wide as two cells, so that nothing falls between them
    const bend = rods(t); for (const q of mesh(t, [0])) if (!bend.has(q.p)) spread(q.v, 14, (x, y, z) => { const k = cell(x - TX, z - TZ); if (y > top[k]) top[k] = y; });
    // the gun's points outside the turret's own ring, thinned out
    const pts = new Map(); for (const q of mesh(t, [2])) spread(q.v, 40, (x, y, z) => { const k = [x, y, z].map((v) => Math.round(v / 24)).join(); if (!pts.has(k)) pts.set(k, [x - TX, y - GY, z - GZ]); });
    const P = [...pts.values()], need = (a) => { const s = Math.sin(a * Math.PI / 180), c = Math.cos(a * Math.PI / 180); for (let e = t.elev[0]; e < Math.min(t.elev[1], 12); e += 0.5) { const se = Math.sin(e * Math.PI / 180), ce = Math.cos(e * Math.PI / 180); let free = true; for (const [x, dy, dz] of P) { const y = GY + dy * ce + dz * se, z = GZ + dz * ce - dy * se - TZ; const far = Math.hypot(x, z); if (far < 1500) continue; const h = top[cell(x * c + z * s, z * c - x * s)]; /* (the shield's lower edge right before the turret: lifting the gun does not lift it, a few cm in a box on the deck stay) */ if (h > y - (far < NEAR ? -60 : AIR)) { free = false; break; } } if (free) return e; } return 12; };
    let from = 180, low = t.elev[0]; for (let a = 90; a <= 180; a += 4) { const e = Math.max(need(a), need(-a)); if (e > t.elev[0] + 0.3) { from = Math.min(from, a); low = Math.max(low, e); } }
    return [from < 180 ? from - RISE : 180, low];
}
if (process.argv[1] && import.meta.url === url.pathToFileURL(path.resolve(process.argv[1])).href) for (const n of process.argv.slice(2)) { const t = (await import(url.pathToFileURL(path.join(path.dirname(url.fileURLToPath(import.meta.url)), n + '.mjs')).href)).default(MATS), t0 = performance.now(); console.log(n.padEnd(12), 'gun', t.elev.join(' .. '), ' over the engine', stopOf(t).join(' deg on: not under '), `(${(performance.now() - t0).toFixed(0)} ms)`); }
