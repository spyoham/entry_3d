// The game fills a prism's face from the mean of its corners; an outline that cannot be filled that way (an edge looks away from the mean) corner by corner (src/ears.js: at most 28 corners). Which are those?   node tools/check/star.mjs <name> ...
const B = new URL('../../bake/', import.meta.url).href; const { MATS, frame } = await import(B + 'parts.mjs');
for (const name of process.argv.slice(2)) {
    const t = (await import(B + name + '.mjs')).default(MATS); let bad = 0;
    for (const b of t.bodies) b.ops.forEach((o, i) => { if (o.kind !== 1) return; const [h, n, ...g] = o.geo, p = []; for (let k = 0; k < n; k++) p.push([g[2 * k], g[2 * k + 1]]); const c = [0, 1].map((x) => p.reduce((a, q) => a + q[x], 0) / n); let A = 0; p.forEach((q, k) => { const r = p[(k + 1) % n]; A += q[0] * r[1] - q[1] * r[0]; }); const s = Math.sign(A); let w = 1e9, at = 0;
        p.forEach((q, k) => { const r = p[(k + 1) % n], l = Math.hypot(r[0] - q[0], r[1] - q[1]); if (l < 0.5) return; const d = s * ((q[0] - c[0]) * (r[1] - c[1]) - (q[1] - c[1]) * (r[0] - c[0])) / l; if (d < w) { w = d; at = k; } });
        if (w < -0.6) { bad++; if (n > 28) console.log('TOO MANY CORNERS'); const { U, V, W } = frame(o.ang.map((v) => v / 4)), P = [0, 1, 2].map((x) => Math.round(o.at[x] + b.o[x] + U[x] * c[0] + V[x] * c[1] + W[x] * h)); console.log(name, b.name + '#' + i, MATS[o.m], 'h', h, 'corners', n, 'edge', at, 'looks away by', w.toFixed(1), 'mm; middle', P.join(','), 'area', Math.round(Math.abs(A) / 200) / 100, 'dm2'); } });
    console.log(name, bad, 'outlines');
}
