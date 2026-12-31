// What inside a tank can be hit without any armour in the way: node tools/check/bare.mjs <file name without .mjs> …   (nothing named: all tanks of the work)
//   from 21 directions to 27 points of every box of `inside`: how much armour (as thick as it stands to the shell) is met before the point. Told are the boxes that more than 2 % of the shells reach
//   through less than 8 mm. A plate of a material that counts as none (bake/mesh.mjs SOFT: dark, black, white, cloth) looks right and stops nothing: that is how this began (the sides of the Batignolles-Châtillon).
import path from 'node:path'; import url from 'node:url'; import { mesh } from '../../bake/mesh.mjs'; import { MATS } from '../../bake/parts.mjs';
const BAKE = path.join(path.dirname(url.fileURLToPath(import.meta.url)), '../../bake'), LEAST = 8;
let names = process.argv.slice(2); if (!names.length) names = (await import('../../data/pack.json', { with: { type: 'json' } })).default.tanks.map((t) => t.file ?? t.key ?? t.id);
const D = []; for (let k = 0; k < 12; k++) D.push([k * 30, 0]); for (let k = 0; k < 8; k++) D.push([k * 45, 30]); D.push([0, 89.9]);
let faults = 0;
for (const name of names) {
    const tank = (await import(url.pathToFileURL(path.join(BAKE, name + '.mjs')).href)).default(MATS), T = mesh(tank).filter((t) => t.a > 0), N = T.length, V = new Float64Array(N * 9), out = [], ins = (tank.inside ?? []).filter((x) => x[0] !== 'breech' && x[0] !== 'traverse');
    T.forEach((t, i) => V.set(t.v, i * 9)); const bad = ins.map(() => new Map());
    for (const [az, up] of D) {
        // u, v across the shell's way, w along it (it flies towards smaller w)
        const a = az * Math.PI / 180, e = up * Math.PI / 180, W = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], U = [Math.cos(a), 0, -Math.sin(a)], S = [W[1] * U[2] - W[2] * U[1], W[2] * U[0] - W[0] * U[2], W[0] * U[1] - W[1] * U[0]];
        const F = []; for (let i = 0; i < N; i++) { const c = T[i].n[0] * W[0] + T[i].n[1] * W[1] + T[i].n[2] * W[2]; if (c <= 0.02) continue; const p = []; for (let k = 0; k < 9; k += 3) for (const A of [U, S, W]) p.push(V[i * 9 + k] * A[0] + V[i * 9 + k + 1] * A[1] + V[i * 9 + k + 2] * A[2]); F.push({ p, mm: T[i].a / c, u0: Math.min(p[0], p[3], p[6]), u1: Math.max(p[0], p[3], p[6]), v0: Math.min(p[1], p[4], p[7]), v1: Math.max(p[1], p[4], p[7]) }); }
        ins.forEach(([, , x, y, z, bx, by, bz], j) => { for (const sx of [-0.8, 0, 0.8]) for (const sy of [-0.8, 0, 0.8]) for (const sz of [-0.8, 0, 0.8]) {
            const q = [x + bx * sx, y + by * sy, z + bz * sz], u = q[0] * U[0] + q[2] * U[2] + 0.013, v = q[0] * S[0] + q[1] * S[1] + q[2] * S[2] + 0.017, w = q[0] * W[0] + q[1] * W[1] + q[2] * W[2]; let mm = 0;
            for (const f of F) { if (u < f.u0 || u > f.u1 || v < f.v0 || v > f.v1) continue; const p = f.p, d = (p[4] - p[7]) * (p[0] - p[6]) + (p[6] - p[3]) * (p[1] - p[7]); if (Math.abs(d) < 1e-9) continue; const s = ((p[4] - p[7]) * (u - p[6]) + (p[6] - p[3]) * (v - p[7])) / d, t = ((p[7] - p[1]) * (u - p[6]) + (p[0] - p[6]) * (v - p[7])) / d; if (s < 0 || t < 0 || s + t > 1) continue; if (s * p[2] + t * p[5] + (1 - s - t) * p[8] > w) mm += f.mm; if (mm >= LEAST) break; }
            if (mm < LEAST) { const k = up > 80 ? 'above' : `${az}°${up ? ' from above' : ''}`; bad[j].set(k, (bad[j].get(k) ?? 0) + 1); }
        } });
    }
    ins.forEach(([what, where, x, y, z], j) => { const n = [...bad[j].values()].reduce((a, b) => a + b, 0), part = n / (27 * D.length); if (part > 0.02) out.push(`  ${what} (${where} ${x}, ${y}, ${z}): ${(part * 100).toFixed(0)} % reach it bare, from ${[...bad[j]].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, c]) => `${k} (${c}/27)`).join(', ')}`); });
    console.log(out.length ? `== ${name}\n${out.join('\n')}` : `${name}: nothing bare`); faults += out.length;
}
process.exitCode = faults ? 1 : 0;
