// Turns the turret (its underside) and the gun (as low as it goes) once round over the hull: which parts of the hull reach into them?   node tools/check/sweep.mjs name [radius of the turret's neck, mm: nearer than that nothing is looked at]
import { mesh, rods } from '../../bake/mesh.mjs'; import { MATS } from '../../bake/parts.mjs';
const name = process.argv[2], RING = +(process.argv[3] ?? 900), t = (await import('../../bake/' + name + '.mjs')).default(MATS), C = 8, N = 1600, at = (x, z) => (Math.round(x / C) + N / 2) * N + Math.round(z / C) + N / 2;
const [TX, , TZ] = t.turret, [GX, GY, GZ] = t.gun, K = ['box', 'prism', 'turned', 'tube', 'cast', 'ring'];
function sample(q, f) { const A = q.v.slice(0, 3), a = q.v.slice(3, 6).map((v, i) => v - A[i]), b = q.v.slice(6, 9).map((v, i) => v - A[i]), c = b.map((v, i) => v - a[i]), n = Math.max(1, Math.ceil(Math.max(Math.hypot(...a), Math.hypot(...b), Math.hypot(...c)) / 7));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) f(A[0] + (a[0] * i + b[0] * j) / n, A[1] + (a[1] * i + b[1] * j) / n, A[2] + (a[2] * i + b[2] * j) / n); }
const top = new Float32Array(N * N).fill(-1e9), who = new Int16Array(N * N);
const bend = rods(t); for (const q of mesh(t, [0])) if (!bend.has(q.p)) sample(q, (x, y, z) => { const k = at(x - TX, z - TZ); if (y > top[k]) { top[k] = y; who[k] = q.p; } });
const lowest = (bi, turn) => { const m = new Map(); for (const q of mesh(t, [bi])) sample(q, (x, y, z) => { if (turn) { const dy = y - GY, dz = z - GZ, s = Math.sin(turn), c = Math.cos(turn); y = GY + dy * c + dz * s; z = GZ + dz * c - dy * s; } x -= TX; z -= TZ; if (Math.hypot(x, z) < RING) return; const k = at(x, z), o = m.get(k); if (!o || y < o[1]) m.set(k, [x, y, z, q.p]); }); return [...m.values()]; };
for (const [label, pts, body] of [['turret', lowest(1, 0), 1], ['gun, lowest', lowest(2, t.elev[0] * Math.PI / 180), 2]]) {
    const R = new Map(); let near = 1e9;
    for (let a = 0; a < 360; a += 2) { const s = Math.sin(a * Math.PI / 180), c = Math.cos(a * Math.PI / 180); for (const [x, y, z, p] of pts) { const k = at(x * c + z * s, z * c - x * s), d = top[k] - y; if (top[k] < 0) continue; near = Math.min(near, -d); if (d > 1) { const e = R.get(who[k]) ?? R.set(who[k], { d: 0, n: 0, as: new Set() }).get(who[k]); e.n++; e.as.add(a); if (d > e.d) Object.assign(e, { d, a, p, x: x * c + z * s, z: z * c - x * s, y }); } } }
    console.log(name, label, 'smallest gap', near.toFixed(0), 'mm;', R.size, 'hull parts reach in');
    for (const [h, e] of [...R].sort((a, b) => b[1].d - a[1].d).slice(0, 14)) { const o = t.bodies[0].ops[h], g = t.bodies[body].ops[e.p]; console.log(`   hull#${h} ${K[o.kind]} ${t.bodies[0].mats[o.m]}  ${e.d.toFixed(0)} mm into ${label}#${e.p} ${K[g.kind]} ${t.bodies[body].mats[g.m]} at turret ${e.a} deg, x ${e.x.toFixed(0)} y ${e.y.toFixed(0)} z ${e.z.toFixed(0)}; at ${e.as.size} of 180 angles`); }
}
