// How many speed nodes the forward half of the advection barely changes (car build, Node):
// there the backward half has next to nothing to correct.
//   node test/smooth.mjs [steps]
import { createSim } from '../sim.mjs';
import { carConsts } from '../build.mjs';
const steps = Number(process.argv[2] || 150);
const sim = createSim({ consts: { ...carConsts } });
for (let i = 0; i < steps; i++) sim.frame();
const G = (n) => sim.peek(n), f = sim.fn;
f.adv3U(); f.adv3V(); f.adv3W();
const gS = G('gS'), gT = G('gT'), gW = G('gW'), gH = G('gH'), gD = G('gD');
for (const [name, F, FH] of [['U', G('U'), G('UH')], ['V', G('V'), G('VH')], ['W', G('W'), G('WH')]]) {
    const cnt = {}; let n = 0;
    for (let k = 1; k <= gD; k++) for (let j = 1; j <= gH; j++) for (let i = 1; i <= gW; i++) {
        const c = i + j * gS + k * gT, d = Math.abs(FH[c] - F[c]); n++;      // (0-based index of the 1-based item)
        for (const e of [1, 2, 4, 8, 16, 32]) if (d <= e) cnt[e] = (cnt[e] || 0) + 1;
    }
    console.log(name, Object.entries(cnt).map(([e, v]) => `<=${e}: ${(100 * v / n).toFixed(0)}%`).join('  '));
}
