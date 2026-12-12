// 3D scene 2 with other values (Node): node test/var3.mjs frames out.png k=v ...   (p: nozzle strength, plate: its half size)
import { createSim } from '../sim.mjs';
const [frames, out, ...rest] = process.argv.slice(2);
const kv = Object.fromEntries(rest.map(a => a.split('=')).map(([k, v]) => [k, Number(v)]));
const sim = createSim({ consts: { DIM0: 3, START: 2 } });
sim.frame();
const G = (n) => sim.peek(n);
if (kv.p !== undefined) G('OP')[0] = kv.p;
if (kv.plate !== undefined) { G('OA')[1] = kv.plate; G('OC')[1] = kv.plate; }
if (kv.ball !== undefined) { G('OT')[1] = 1; G('OA')[1] = kv.ball; G('OB')[1] = kv.ball; G('OC')[1] = kv.ball; }
for (const k of ['buoy', 'fade', 'bnd']) if (kv[k] !== undefined) sim.poke(k, kv[k]);
sim.poke('dirty', 1);
for (let i = 1; i < Number(frames); i++) sim.frame();
await sim.png(out);
console.log('wrote', out);
