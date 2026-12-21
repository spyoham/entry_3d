// The lines of the generated JavaScript by their share of the time (from a .cpuprofile's line ticks).
//   node test/lines.mjs out/prof out/city.gen.js [how many] [line offset]
import fs from 'node:fs';
import path from 'node:path';
const dir = process.argv[2];
const file = fs.readdirSync(dir).filter((f) => f.endsWith('.cpuprofile')).map((f) => path.join(dir, f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
const p = JSON.parse(fs.readFileSync(file, 'utf8'));
const src = fs.readFileSync(process.argv[3], 'utf8').split('\n');
const off = Number(process.argv[5] ?? 0);
const ticks = new Map();
let total = 0;
for (const n of p.nodes) for (const t of n.positionTicks ?? []) { if (!/^f\d+$/.test(n.callFrame.functionName)) continue; ticks.set(t.line, (ticks.get(t.line) || 0) + t.ticks); total += t.ticks; }
for (const [line, n] of [...ticks].sort((a, b) => b[1] - a[1]).slice(0, Number(process.argv[4] || 40))) console.log(`${(n / total * 100).toFixed(1).padStart(5)}%  ${String(line).padStart(5)}  ${(src[line - 1 + off] ?? '').trim().slice(0, 150)}`);
