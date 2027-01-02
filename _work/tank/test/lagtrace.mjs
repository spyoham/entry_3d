// What the browser was doing in the long gaps that test/lag.mjs has found (run with TRACE=file):   node test/lagtrace.mjs out/lag.json out/trace.txt [gaps] [ms]
import fs from 'node:fs'; import readline from 'node:readline';
const [log, file, gaps = '6', least = '45'] = process.argv.slice(2), r = JSON.parse(fs.readFileSync(log, 'utf8')), E = [], names = new Map();
for await (const l of readline.createInterface({ input: fs.createReadStream(file) })) { const e = JSON.parse(l); if (e.ph === 'M') { if (e.name === 'thread_name') names.set(e.pid + ':' + e.tid, e.args.name); if (e.name === 'process_name') names.set('p' + e.pid, e.args.name); continue; } E.push(e); }
const begin = E.find((e) => e.name === 'lag-begin'); if (!begin) console.log('(no mark: only the longest kinds)'); const at = (t) => (t - r.t0) * 1000 + (begin?.ts ?? 0); console.log(E.length, 'events; processes', [...names].filter(([k]) => k[0] === 'p').map(([k, v]) => v).join(', '));
// (events that begin and end separately)
const open = new Map(), all = []; for (const e of E.sort((a, b) => a.ts - b.ts)) { const k = e.pid + ':' + e.tid; if (e.ph === 'X') all.push({ ...e, dur: e.dur ?? 0 }); else if (e.ph === 'B') { if (!open.has(k)) open.set(k, []); open.get(k).push(e); } else if (e.ph === 'E') { const b = open.get(k)?.pop(); if (b) all.push({ ...b, dur: e.ts - b.ts }); } }
const F = r.F.slice(20).map((f, i, a) => ({ f, d: f.d, from: a[i - 1]?.t ?? f.t - f.d, to: f.t })).filter((q) => q.d > +least).sort((a, b) => b.d - a.d).slice(0, +gaps);
if (begin) for (const q of F.sort((a, b) => a.from - b.from)) {
    const a = at(q.from), b = at(q.to), l = all.map((e) => ({ e, in: Math.min(b, e.ts + e.dur) - Math.max(a, e.ts) })).filter((x) => x.in > (b - a) * 0.12).sort((x, y) => y.in - x.in); console.log(`\n${((q.from - r.F[20].t) / 1000).toFixed(2)} s: ${q.d.toFixed(0)} ms`); const seen = new Set(); let n = 0;
    for (const { e, in: k } of l) { const th = names.get(e.pid + ':' + e.tid) ?? e.tid, key = th + e.name; if (seen.has(key)) continue; seen.add(key); console.log(`   ${(k / 1000).toFixed(0).padStart(5)} ms of ${(e.dur / 1000).toFixed(0).padStart(5)}  ${(names.get('p' + e.pid) ?? e.pid).slice(0, 12).padEnd(12)} ${String(th).slice(0, 26).padEnd(26)} ${e.name} ${JSON.stringify(e.args ?? {}).slice(0, 150)}`); if (++n > 22) break; }
}
// the longest of some kinds, over the whole time
const kinds = new Map(); for (const e of all) { const th = names.get(e.pid + ':' + e.tid) ?? '?', k = (names.get('p' + e.pid) ?? '?').slice(0, 10) + ' | ' + String(th).slice(0, 24) + ' | ' + e.name, o = kinds.get(k) ?? { n: 0, sum: 0, max: 0 }; o.n++; o.sum += e.dur; o.max = Math.max(o.max, e.dur); kinds.set(k, o); }
console.log('\nthe longest kinds:'); for (const [k, o] of [...kinds].sort((a, b) => b[1].max - a[1].max).slice(0, 45)) console.log(`   ${(o.max / 1000).toFixed(0).padStart(5)} ms at most, ${String(o.n).padStart(6)} times, ${(o.sum / 1000).toFixed(0).padStart(6)} ms in all   ${k}`);
