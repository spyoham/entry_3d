// Pictures made by the processor, in Node (no graphics card, no browser): node test/cpu.mjs work.ent out.png "x,y,z,yaw,pitch,fov" [w] [h]  [--car kind,x,z,yaw]
import { start, writePng } from './lib.mjs';
const [file, out, view, w = 480, h = 270] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
let t = performance.now();
const g = await start(file);
let worst = 0, n = 0;
while (g.get('state') === 0) { worst = Math.max(worst, g.one()); n++; }
g.set('tsN', 1); console.log(`loaded in ${((performance.now() - t) / 1000).toFixed(1)} s, ${n} frames, the longest ${worst.toFixed(0)} ms; heap ${(process.memoryUsage().heapUsed / 1e6).toFixed(0)} MB, all ${(process.memoryUsage().rss / 1e6).toFixed(0)} MB`);
for (const l of ['$GPU_H', '$GPU_N', '$GPU_I', '$GPU_C', '$GPU_D', '$GPU_F', '$GPU_B', '$GPU_T', '$GPU_A', '$GPU_K', 'IMB', 'MRT', 'WLL']) process.stdout.write(`${l} ${g.list(l).length}  `);
console.log();
function along([s, la, up, turn, pitch, fov]) { const K = g.list('$GPU_K'), k = Math.round(s / 2) % 1802, a = Array.from({ length: 11 }, (_, i) => K[k * 11 + i]); console.log('  line', a.map((q) => +q.toFixed(3)).join(' ')); return [a[0] - a[3] * la, a[4] + a[5] * la + up, a[1] + a[2] * la, Math.atan2(a[2], a[3]) * 180 / Math.PI + turn, pitch, fov]; }
const views = view.split(';');
for (const [i, v] of views.entries()) {
    // (t12,la,up,yaw,pitch,fov: from the circuit's middle line, 12 m after the start; g before a number: that high above the ground)
    let [x, y, z, yaw, pitch, fov = 60] = v[0] === 't' ? along(v.slice(1).split(',').map(Number)) : v.split(',').map(Number);
    g.set('cX', x); g.set('cY', y); g.set('cZ', z); g.set('tsY', yaw); g.set('tsP', pitch); g.set('tsF', fov); g.set('tW', +w); g.set('tH', +h); g.set('sW', +w); g.set('sH', +h);
    t = performance.now(); g.set('tsG', 2); g.one(); while (g.get('tsG')) g.one();
    const p = out.replace('.png', views.length > 1 ? `_${i}.png` : '.png'); writePng(p, g.screen()); console.log(p, [x, y, z, yaw].map((q) => q.toFixed(1)).join(','), `${((performance.now() - t) / 1000).toFixed(2)} s`);
}
