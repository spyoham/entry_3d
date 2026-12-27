// Pictures made by the processor, in Node (no graphics card, no browser), and what the loader has made of the parts.
//   node test/cpu.mjs out/test.ent test/shots/cpu.png "yaw,pitch,distance,fov[,turret,gun]" [w] [h]      (round the first tank)
import fs from 'node:fs'; import { start, writePng } from './lib.mjs';
const [file, out, view = '35,10,9,50', w = 480, h = 270] = process.argv.slice(2);
let t = performance.now(); const g = await start(file); let worst = 0, n = 0; while (g.get('state') === 0) { worst = Math.max(worst, g.one()); n++; if (n > 100000) throw new Error('it does not end'); }
console.log(`loaded in ${((performance.now() - t) / 1000).toFixed(1)} s, ${n} frames, the longest ${worst.toFixed(0)} ms`); g.set('tsN', 1);
for (const l of ['$GPU_H', '$GPU_N', '$GPU_I', '$GPU_C', '$GPU_D', '$GPU_F', '$GPU_B', '$GPU_T', '$GPU_A', 'IMB', 'TKR']) process.stdout.write(`${l} ${g.list(l).length}  `); console.log();
{   // the bodies: their triangles, how large they are
    const { default: tiger } = await import('../bake/tiger1.mjs'); void tiger; const d = JSON.parse(fs.readFileSync(new URL('../data/pack.json', import.meta.url))), T = g.list('$GPU_T'), R = g.list('TKR'), B = g.list('$GPU_B'); console.log('roots', Array.from(R).join(' '), 'first box', Array.from(B.slice(R[0] * 14 - 14, R[0] * 14)).map((v) => +v.toFixed(3)).join(' '), 'mats', d.mats.length, 'last triangle', Array.from(T.slice(-10)).map((v) => +v.toFixed(3)).join(' '));
    // (the triangles a body's tree reaches)
    const names = ['hull', 'turret', 'gun', 'wheel1', 'wheel2', 'sprocket', 'idler', 'link', 'track'];
    for (const [i, r] of Array.from(R).entries()) { const lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]; let c = 0, bad = 0; const st = [r]; while (st.length) { const b = st.pop() * 14 - 14; for (const k of [12, 13]) { const x = B[b + k]; if (x > 0) st.push(x); else if (x < 0) { const e = -x, first = Math.floor(e / 8), cnt = e - first * 8; for (let q = 0; q < cnt; q++) { const a = (first + q) * 10; c++; for (let k2 = 0; k2 < 3; k2++) { const p = [T[a + k2], T[a + k2] + T[a + 3 + k2], T[a + k2] + T[a + 6 + k2]]; if (p.some((v) => !Number.isFinite(v))) bad++; lo[k2] = Math.min(lo[k2], ...p); hi[k2] = Math.max(hi[k2], ...p); } } } } } console.log((names[i % 9]).padEnd(9), String(c).padStart(6), 'triangles', lo.map((v) => v.toFixed(3)).join(' '), '..', hi.map((v) => v.toFixed(3)).join(' '), bad ? bad + ' BAD' : ''); }
}
if (out) {
    for (const [i, v] of view.split(';').entries()) {
        const [yaw, pitch, dist, fov = 50, tu = 0, gu = 0] = v.split(',').map(Number), rad = Math.PI / 180; g.set('tsC', 1); g.set('tsX', 1500); g.set('tsZ', 700); g.set('tsA', 0); g.set('tsU', tu); g.set('tsE', gu); g.one();
        const X = g.list('TPX')[0], Y = g.list('TPY')[0], Z = g.list('TPZ')[0]; g.set('cX', X - Math.sin(yaw * rad) * Math.cos(pitch * rad) * dist); g.set('cY', Y + 1.3 + Math.sin(pitch * rad) * dist); g.set('cZ', Z - Math.cos(yaw * rad) * Math.cos(pitch * rad) * dist);
        g.set('tsY', yaw); g.set('tsP', -pitch); g.set('tsF', fov); g.set('tW', +w); g.set('tH', +h); g.set('sW', +w); g.set('sH', +h); t = performance.now(); g.set('tsG', 2); g.one(); while (g.get('tsG')) g.one();
        const p = view.includes(';') ? out.replace('.png', `_${i}.png`) : out; writePng(p, g.screen()); console.log(p, 'things', g.get('NOB'), 'at', [X, Y, Z].map((q) => q.toFixed(1)).join(','), `${((performance.now() - t) / 1000).toFixed(2)} s`);
    }
}
