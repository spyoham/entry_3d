// what is left of the divergence, by the number of pressure iterations (Node, JS backend)
import { createSim } from '../sim.mjs';
const om = Object.fromEntries(process.argv.slice(2).filter(a => a.includes('=')).map(a => a.split('=')).map(([k, v]) => [k, Number(v)]));
const only = om.dim || 0; delete om.dim;
const sim = createSim({ consts: om });
const f = sim.fn, G = (n) => sim.peek(n), S = (n, v) => sim.poke(n, v);
f.allocAll(); f.palInit(); f.init3(); f.uiBuild();
const run = (dim, scene, set, n) => {
    S('dim', dim); f.loadScene(scene);
    for (const [k, v] of Object.entries(set)) S(k, v);
    f.resetSim();
    const step = dim === 2 ? f.step2 : f.step3; let worst = 0, sum = 0, cnt = 0;
    for (let i = 1; i <= n; i++) { step(); if (i > 40 && i % 10 === 0) { const r = (dim === 2 ? f.resid2() : f.resid3()) / 4096; worst = Math.max(worst, r); sum += r; cnt++; } }
    const U = G('U'), V = G('V'); let m = 0; for (let c = 0; c < G('gN'); c++) m = Math.max(m, Math.abs(U[c]), Math.abs(V[c]));
    return `${(sum / cnt).toFixed(3)}/${worst.toFixed(3)} v${(m / 4096).toFixed(1)}`;
};
const its = process.argv.slice(2).filter(a => !a.includes('=')).map(Number);
for (const [label, dim, scene, set, n] of [['2D karman', 2, 1, {}, 400], ['2D forest wind 8', 2, 3, { wind: 8 }, 400], ['2D plume', 2, 4, {}, 400], ['2D 160x100 karman', 2, 1, { res2: 4 }, 250], ['3D ball', 3, 1, {}, 150], ['3D plume', 3, 2, {}, 150]].filter(r => !only || r[1] === only))
    console.log(label.padEnd(20), its.map(it => `${it}: ${run(dim, scene, { iters: it }, n)}`).join('   '));
