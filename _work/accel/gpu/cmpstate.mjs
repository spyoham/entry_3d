// Two files of state32.mjs beside each other: node cmpstate.mjs a.json b.json
import fs from 'node:fs';
const [a, b] = process.argv.slice(2).map((f) => JSON.parse(fs.readFileSync(f, 'utf8')));
let lists = 0, bad = [];
for (const k of Object.keys(a)) { const x = [a[k]].flat(), y = [b[k]].flat(); let d = 0, worst = 0; for (let i = 0; i < Math.max(x.length, y.length); i++) if (x[i] !== y[i]) { d++; worst = Math.max(worst, Math.abs(Number(x[i]) - Number(y[i])) || 0); } lists++; if (d) bad.push(`${k} ${d}/${x.length} (by up to ${worst.toPrecision(3)})`); }
console.log(`  ${bad.length} of ${lists} variables and lists differ`, bad.slice(0, 12).join(', '));
