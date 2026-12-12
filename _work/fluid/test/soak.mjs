// Long runs of every scene and of hard settings (Node, the JS backend, no picture):
// the speeds, the pressure and the smoke must stay inside sane bounds.
//   node test/soak.mjs [steps]
import { createSim } from '../sim.mjs';
const steps = Number(process.argv[2] || 500);
const sim = createSim({});
const f = sim.fn, G = (n) => sim.peek(n), S = (n, v) => sim.poke(n, v);
f.allocAll(); f.palInit(); f.init3(); f.uiBuild();
let bad = 0;
const run = (label, dim, scene, set = {}, n = steps) => {
    S('dim', dim);
    f.loadScene(scene);
    S('iters', dim === 2 ? 12 : 8);          // (what the work starts with: main.js)
    for (const [k, v] of Object.entries(set)) S(k, v);
    f.resetSim();
    const step = dim === 2 ? f.step2 : f.step3;
    let worst = 0;
    for (let i = 1; i <= n; i++) {
        if (G('dirty') === 1) { f.rebuild(); f.buildLines(); }
        step();
        if (i > 30 && i % 50 === 0) { const r = dim === 2 ? f.resid2() : f.resid3(); if (r > worst) worst = r; }
    }
    const N = G('gN'), U = G('U'), V = G('V'), W = G('W'), P = G('P'), DR = G('DR'), DG = G('DG'), DB = G('DB');
    let vmax = 0, pmax = 0, dmin = 0, dmax = 0, nan = 0;
    for (let c = 0; c < N; c++) {
        for (const x of [U[c], V[c], W[c], P[c], DR[c], DG[c], DB[c]]) if (!Number.isInteger(x)) nan++;
        vmax = Math.max(vmax, Math.abs(U[c]), Math.abs(V[c]), Math.abs(W[c])); pmax = Math.max(pmax, Math.abs(P[c]));
        dmin = Math.min(dmin, DR[c], DG[c], DB[c]); dmax = Math.max(dmax, DR[c], DG[c], DB[c]);
    }
    const ok = nan === 0 && vmax < 4096 * 12 && pmax < 2e8 && dmin >= 0 && dmax <= 4096;
    if (!ok) bad++;
    console.log(`${ok ? 'ok ' : 'BAD'} ${label.padEnd(34)} fastest ${(vmax / 4096).toFixed(2)}  |p| ${pmax}  smoke ${dmin}..${dmax}  left over ${(worst / 4096).toFixed(4)}  not whole ${nan}`);
};
for (let s = 1; s <= 6; s++) run(`2D scene ${s}`, 2, s);
for (let s = 1; s <= 4; s++) run(`3D scene ${s}`, 3, s, {}, Math.min(steps, 300));
run('2D wind 10, finest grid', 2, 1, { wind: 10, res2: 4 }, 300);
run('2D wind 10, quick advection', 2, 3, { wind: 10, advMode: 1 });
run('2D plume, lift 5, closed, no fade', 2, 4, { buoy: 5, bnd: 0, fade: 0 }, steps * 2);
run('2D plume, sinking smoke', 2, 4, { buoy: -5 });
run('2D jets, sticky 6', 2, 5, { visc: 6 });
run('2D karman, 4 iterations', 2, 1, { iters: 4 });
run('2D karman, 80 iterations', 2, 1, { iters: 80 }, 200);
run('2D coarsest grid', 2, 1, { res2: 1 });
run('3D wind 10', 3, 1, { wind: 10 }, 200);
run('3D plume, lift 5, closed', 3, 2, { buoy: 5, bnd: 0, fade: 0 }, 300);
run('3D jets, sticky 6, quick', 3, 3, { visc: 6, advMode: 1 }, 200);
run('3D coarsest grid', 3, 1, { res3: 1 }, 300);
// an object dragged through the fluid at two cells a step
S('dim', 2); f.loadScene(1); S('iters', 12); f.resetSim();
for (let i = 0; i < 200; i++) { f.moveObj(1, i < 100 ? 6 : -6, i % 40 < 20 ? 3 : -3, 0); f.rebuild(); f.buildLines(); f.step2(); }
{ const U = G('U'), V = G('V'); let m = 0; for (let c = 0; c < G('gN'); c++) m = Math.max(m, Math.abs(U[c]), Math.abs(V[c])); const ok = m < 4096 * 12; if (!ok) bad++; console.log(`${ok ? 'ok ' : 'BAD'} 2D object dragged about            fastest ${(m / 4096).toFixed(2)}  left over ${(f.resid2() / 4096).toFixed(4)}`); }
console.log(bad ? `${bad} BAD` : 'all inside bounds');
