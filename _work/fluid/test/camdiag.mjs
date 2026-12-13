// The 3D picture's lists at the camera that needs the most rays (looking along the tank's
// diagonal), on the finest grid: an index past a list's end would stop the work.
//   node test/camdiag.mjs
import { createSim } from '../sim.mjs';
const sim = createSim({ consts: { DIM0: 3, START: 1 } });
sim.frame();
sim.poke('res3', 4); sim.fn.resetSim();
let worst = 0;
for (const [az, el] of [[47, 34], [133, 34], [47, -34], [45, 35.3], [44, 33], [40, 30], [50, 40], [28, 20], [0, 89], [90, 0], [0, 0]]) {
    sim.poke('camAz', az); sim.poke('camEl', el); sim.poke('camGen', sim.peek('camGen') + 1);
    try { sim.frame(); } catch (e) { console.log(`az ${az} el ${el}: ${e.message}`); continue; }
    const need = (sim.peek('MB') + 2) * (sim.peek('MC') + 2);
    worst = Math.max(worst, need);
    console.log(`az ${az} el ${el}: rays ${sim.peek('MB')} x ${sim.peek('MC')}, picture list ${need}, axis ${sim.peek('axA')}`);
}
console.log('longest picture list needed', worst);
