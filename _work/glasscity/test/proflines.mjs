// Where the time goes inside one function of the accelerator's JavaScript: its lines by their ticks.
//   node --cpu-prof --cpu-prof-dir=out/prof test/speed.mjs ...   then   node test/proflines.mjs out/prof f18 [lines] [work.ent]
import fs from 'node:fs';
import path from 'node:path';
import { HERE, start } from './lib.mjs';
const dir = process.argv[2], fn = process.argv[3], top = Number(process.argv[4] || 30);
const file = fs.readdirSync(dir).filter((f) => f.endsWith('.cpuprofile')).map((f) => path.join(dir, f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
const p = JSON.parse(fs.readFileSync(file, 'utf8'));
const w = await start(process.argv[5] ?? path.join(HERE, '..', 'out', 'city.ent'), {});
const lines = w.vm.source.split('\n');
const ticks = new Map();
let all = 0, first = 0;
for (const n of p.nodes) {
    if (n.callFrame.functionName !== fn) continue;
    first = n.callFrame.lineNumber;
    for (const t of n.positionTicks ?? []) { ticks.set(t.line, (ticks.get(t.line) ?? 0) + t.ticks); all += t.ticks; }
}
// the program is wrapped before it is run: find by how many lines
let shift = 0;
for (let d = -6; d <= 6; d++) if ((lines[first + d] ?? '').startsWith('function ' + fn + '(')) shift = d;
console.log(fn, 'ticks', all, 'starts at line', first, 'shift', shift);
for (const [l, t] of [...ticks].sort((a, b) => b[1] - a[1]).slice(0, top)) console.log(String(l).padStart(6), (t / all * 100).toFixed(1).padStart(5) + '%', (lines[l - 1 + shift] ?? '').trim().slice(0, 150));
