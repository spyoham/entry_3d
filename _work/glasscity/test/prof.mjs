// Where the time goes: reads a .cpuprofile and prints the functions by their own time.
//   node --cpu-prof --cpu-prof-dir=out/prof test/shot.mjs ...     then     node test/prof.mjs out/prof
import fs from 'node:fs';
import path from 'node:path';
const dir = process.argv[2];
const file = fs.readdirSync(dir).filter((f) => f.endsWith('.cpuprofile')).map((f) => path.join(dir, f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
const p = JSON.parse(fs.readFileSync(file, 'utf8'));
const self = new Map();
const byId = new Map(p.nodes.map((n) => [n.id, n]));
const dt = p.timeDeltas;
let total = 0;
p.samples.forEach((id, i) => {
    const n = byId.get(id);
    const key = `${n.callFrame.functionName || '(anonymous)'}:${n.callFrame.lineNumber}`;
    self.set(key, (self.get(key) || 0) + dt[i]);
    total += dt[i];
});
for (const [k, v] of [...self].sort((a, b) => b[1] - a[1]).slice(0, Number(process.argv[3] || 14))) console.log(`${(v / total * 100).toFixed(1).padStart(5)}%  ${(v / 1000).toFixed(0).padStart(7)} ms  ${k}`);
