// does the barrel run into the hull's parts at some height and some way of the turret? every hull vertex against the barrel's round outline
const { MATS: M } = await import('../../bake/parts.mjs'), name = process.argv[2];
const T = (await import(`../../bake/${name}.mjs`)).default(M), { frame, castAt } = await import('../../bake/parts.mjs');
const rad = Math.PI / 180, hull = T.bodies[0], gun = T.bodies[2], [TX, , TZ] = T.turret, [GX, GY, GZ] = T.gun; // (the ring and the gun need not be in the middle: B1 bis)
// the hull's points
const P = []; hull.ops.forEach((o, i) => { const f = frame(o.ang.map((a) => a / 4)), g = o.geo, add = (u, v, w, c) => { let p = o.at.map((x, k) => x + hull.o[k] + f.U[k] * u + f.V[k] * v + f.W[k] * w); if (o.how === 0) p = p.map((x, k) => x + o.st[k] * c); else if (o.how === 1) { const a = o.st[0] / 4 * rad * c, y = p[1] - o.st[1] - hull.o[1], z = p[2] - o.st[2]; p = [p[0], o.st[1] + hull.o[1] + y * Math.cos(a) - z * Math.sin(a), o.st[2] + y * Math.sin(a) + z * Math.cos(a)]; } P.push([i, ...p]); if (o.flags & 1) P.push([i, -p[0], p[1], p[2]]); };
    for (let c = 0; c < o.n; c++) {
        if (o.kind === 0) for (const h of [0, g[2]]) for (const a of [-1, -0.5, 0, 0.5, 1]) for (const b of [-1, -0.5, 0, 0.5, 1]) add(a * g[0], b * g[1], h, c);
        if (o.kind === 1) for (const h of [0, g[0]]) for (let k = 0; k < g[1]; k++) { const j = (k + 1) % g[1]; for (const t of [0, 0.25, 0.5, 0.75]) add(g[2 + 2 * k] * (1 - t) + g[2 + 2 * j] * t, g[3 + 2 * k] * (1 - t) + g[3 + 2 * j] * t, h, c); }
        if (o.kind === 2) for (let k = 0; k < g[1]; k++) for (let s = 0; s < 32; s++) add(Math.cos(s * Math.PI / 16) * g[3 + 2 * k], Math.sin(s * Math.PI / 16) * g[3 + 2 * k], g[2 + 2 * k], c);
        if (o.kind === 3) { let q = [0, 0, 0]; for (let k = 0; k < g[2]; k++) { if (k) q = q.map((v, x) => v + g[3 + (k - 1) * 3 + x]); P.push([i, ...q.map((v, x) => v + o.at[x] + hull.o[x] + o.st[x] * c)]); if (o.flags & 1) { const l = P[P.length - 1]; P.push([i, -l[1], l[2], l[3]]); } } }
    } if (o.kind === 4) { const f4 = castAt(hull, o); for (let r = 0; r <= g[0] - 1; r += 0.5) for (let k = 0; k <= g[1] - 1; k += 0.5) { const p = f4(r, k); P.push([i, ...p], [i, -p[0], p[1], p[2]]); } } });
// the barrel's outline: the turned parts round the gun's own axis
const prof = []; gun.ops.forEach((o) => { if (o.kind === 2 && o.ang[0] === 0 && o.ang[1] === 0 && Math.abs(o.at[0]) < 1 && Math.abs(o.at[1]) < 1) for (let k = 0; k + 1 < o.geo[1]; k++) prof.push([o.at[2] + o.geo[2 + 2 * k], o.geo[3 + 2 * k], o.at[2] + o.geo[4 + 2 * k], o.geo[5 + 2 * k]]); });
const R = (w) => { let r = 0; for (const [a, p, b, q] of prof) if (w >= Math.min(a, b) && w <= Math.max(a, b)) r = Math.max(r, a === b ? Math.max(p, q) : p + (q - p) * (w - a) / (b - a)); return r; };
const bad = new Map();
for (let yaw = 0; yaw < 360; yaw += 3) for (let el = T.elev[0]; el <= T.elev[1]; el += 1) {
    const ca = Math.cos(yaw * rad), sa = Math.sin(yaw * rad), ce = Math.cos(el * rad), se = Math.sin(el * rad);
    for (const [i, x, y, z] of P) { const X = (x - TX) * ca - (z - TZ) * sa - (GX - TX), Z = (x - TX) * sa + (z - TZ) * ca - (GZ - TZ), Y = y - GY, w = Z * ce + Y * se, v = Y * ce - Z * se; if (w < 250) continue; const d = Math.hypot(X, v) - R(w); if (R(w) && d < 0) { const k = i, b = bad.get(k); if (!b || d < b[0]) bad.set(k, [d, yaw, el, x, y, z, b ? Math.max(b[6], el) : el]); else b[6] = Math.max(b[6], el); } }
}
for (const [i, b] of [...bad].sort((a, c) => a[1][0] - c[1][0])) console.log(`hull#${i} ${['box', 'prism', 'turned', 'tube', 'cast', 'ring'][hull.ops[i].kind]} ${M[hull.ops[i].m]}: ${(-b[0]).toFixed(0)} mm into the barrel at turret ${b[1]}, gun ${b[2]} (from ${b[6]} down) near ${b.slice(3, 6).map(Math.round)}`);
console.log(name, P.length, 'points,', bad.size, 'parts in the way');
