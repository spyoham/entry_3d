// (a test only: the M4A3 with layers ahead, bricks on its bow, a long rod, a hollow charge, soft explosive)
import m4a3 from './m4a3.mjs'; import { pack } from './parts.mjs';
export default function zz(M) {
    const t = m4a3(M), [hull, tur, gun] = t.bodies;
    // the glacis: the biggest plate that looks ahead and up
    const gl = hull.ops.filter((o) => o.kind === 1 && o.ang[1] / 4 > 20 && o.ang[1] / 4 < 70 && Math.abs(o.ang[0]) < 8).sort((a, b) => b.geo[0] * b.geo[1] - a.geo[0] * a.geo[1])[0]; console.log('glacis', gl.at, gl.ang, gl.arm, gl.geo[0]); gl.arm = pack(250, 500);
    for (const b of [tur, gun]) for (const o of b.ops) if (o.kind === 4) { console.log('casting', o.arm); o.arm = [pack(300, 600), pack(150, 250), o.arm[2], o.arm[3]]; }
    hull.box('paint', [0, 1500, 2300], [0, 45], [1400, 500, 60], { arm: 5, heat: 350, once: 1 });
    return { ...t, inside: t.inside.map((q) => (q[0] === 'ammo' ? ['apart', ...q.slice(1)] : q)), name: '시험', spec: { ...t.spec, stab: 2, range: 'laser', thermal: 1, computer: 1, smoke: 2, shells: [['rod', 'APFSDS', 120, 4.5, 1650, 0, [420, 410, 395, 380, 365]], ['jet', 'HEAT', 120, 13.5, 1140, 1800, [480, 480, 480, 480, 480]], ['soft', 'HESH', 120, 17, 670, 5000, [140, 140, 140, 140, 140]]] } };
}
