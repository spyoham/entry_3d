// The order of a tank's parts that takes the fewest letters (some 2 to 7 % fewer than bake/parts.mjs tidy finds), by trying.
//   node tools/order.mjs name [seconds (60)] [seed] [--put]
// The best order is printed (numbers of the parts as they are built, body by body); with --put it goes into bake/<name>.mjs in place of its `const ORDER = { … };` (m18, t54, kpz70, pz4f2, pz4h have one; what sorts by it is `sorted` there).
// An order holds as long as no part is added or taken away: then ORDER is passed over, body by body, until it is looked for again.
import url from 'node:url'; import path from 'node:path'; import fs from 'node:fs'; import os from 'node:os';
const PUT = process.argv.includes('--put'); if (PUT) process.argv.splice(process.argv.indexOf('--put'), 1);
const T0 = path.join(path.dirname(url.fileURLToPath(import.meta.url)), '..').replaceAll('\\', '/') + '/', im = (p) => import(url.pathToFileURL(path.resolve(T0, p)).href);
const { Writer, CTX } = await im('../circuit/tools/codec.mjs'), { MATS, write } = await im('bake/parts.mjs'), { tankText } = await im('bake/way.mjs');
const name = process.argv[2], secs = +(process.argv[3] ?? 60); let seed = +(process.argv[4] ?? 1) * 7919 + 13; const rnd = () => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return (seed >>> 8) / 16777216; }, ri = (n) => Math.floor(rnd() * n);
// the file without its ORDER, so that the numbers are those of the parts as built
let s0 = fs.readFileSync(T0 + 'bake/' + name + '.mjs', 'utf8').replace(/^const ORDER = [^\n]*\n(?:[^\n]*\n)*?\};\n/m, 'const ORDER = {};\n').replace(/from '\.\//g, `from '${url.pathToFileURL(T0 + 'bake/').href}`);
const raw = path.join(os.tmpdir(), 'order_' + name + '_' + process.pid + '.mjs'); fs.writeFileSync(raw, s0); const t = { id: name, ...(await import(url.pathToFileURL(raw).href)).default(MATS) }; fs.unlinkSync(raw); t.first = 1;
const src = t.bodies.map((b) => [...b.ops]), size = () => { const W = new Writer(); tankText(W, 1, t, 1, () => {}); return { n: W.text().length, p: W.p, bits: W.bits }; };
const put = (o) => t.bodies.forEach((b, i) => { b.ops = o[i].map((j) => src[i][j]); }), test = (o) => { put(o); return size(); };
const first = size(), exact = (r) => { if (Array.isArray(r.bits)) return r.bits.length; return r.bits ?? r.n; };
const model = (p) => { const b = (c, v) => { const q = (p[c] ?? 2048) / 4096; return -Math.log2(Math.max(0.004, Math.min(0.996, v ? q : 1 - q))); };
    const num = (c, v) => { const e = 31 - Math.clz32(v + 1), m = v + 1; let s = 0; for (let k = 0; k < e; k++) s += b(c + k, 1); s += b(c + e, 0); for (let k = e - 1; k >= 0; k--) s += b(k === e - 1 ? c + 21 + e : c + 42 + Math.min(4, k), (m >> k) & 1); return s; };
    const sig = (c, v) => num(c, Math.abs(v)) + (v ? b(c + 47, v < 0 ? 1 : 0) : 0), at = (k) => 1 + CTX * k;
    return (a, o) => { const pk = a ? a.kind : 0, pm = a ? a.m + 1 : 0, pf = a ? a.flags : 0, pa = a ? a.at : [0, 0, 0]; let s = num(at(pk), o.kind) + sig(at(6), o.m + 1 - pm) + num(at(7 + Math.min(1, pf & 1)), o.flags); for (let i = 0; i < 3; i++) s += sig(at(9 + i), o.at[i] - pa[i]);
        if (o.kind !== 3 && o.kind !== 4) { const g = a && a.kind !== 3 && a.kind !== 4 ? a.ang : [0, 0, 0]; for (let i = 0; i < 3; i++) s += sig(at(12 + i), o.ang[i] - g[i]); }
        s += num(at(15), o.taper) + num(at(16), o.n - 1); if (o.kind !== 4) s += num(at(63), o.arm);
        const L = a && a.kind === o.kind ? a.geo : [0, 0, 0, 0, 0, 0], c = 27 + 6 * o.kind; if (o.kind === 0) o.geo.forEach((v, i) => { s += sig(at(c + i), v - L[i]); }); else if (o.kind < 4) s += sig(at(c), o.geo[0] - L[0]); return s; }; };
/** better by moving runs of parts and turning them round, from a given order */
const improve = (seq, C) => { const n = seq.length, c = (i, j) => C[i + 1][j]; let go = true, r = 0;
    while (go && r++ < 80) { go = false; for (let len = 1; len <= 8; len++) for (let i = 0; i + len <= n; i++) {
        const P = i ? seq[i - 1] : -1, a = seq[i], z = seq[i + len - 1], N = i + len < n ? seq[i + len] : null, out = c(P, a) + (N !== null ? c(z, N) - c(P, N) : 0); let bg = 1e-6, bp = null;
        const rest = [...seq.slice(0, i), ...seq.slice(i + len)]; for (let k = 0; k <= rest.length; k++) { if (k === i) continue; const p = k ? rest[k - 1] : -1, q = k < rest.length ? rest[k] : null, g = out - (c(p, a) + (q !== null ? c(z, q) - c(p, q) : 0)); if (g > bg) { bg = g; bp = k; } }
        if (bp !== null) { seq = [...rest.slice(0, bp), ...seq.slice(i, i + len), ...rest.slice(bp)]; go = true; } } }
    return seq; };
const table = (ops, cost) => Array.from({ length: ops.length + 1 }, (_, i) => Float64Array.from({ length: ops.length }, (_, j) => cost(i ? ops[i - 1] : null, ops[j]))), total = (s, C) => s.reduce((a, j, i) => a + C[(i ? s[i - 1] : -1) + 1][j], 0);
const greedy = (n, C) => { const left = new Set(Array(n).keys()), seq = []; let cur = -1; while (left.size) { let b = -1, bc = 1e9; for (const j of left) if (C[cur + 1][j] < bc) { bc = C[cur + 1][j]; b = j; } seq.push(b); left.delete(b); cur = b; } return seq; };
const kick = (s) => { const n = s.length; if (n < 8) return s; const c = [ri(n), ri(n), ri(n)].sort((a, b) => a - b); return [...s.slice(0, c[0]), ...s.slice(c[1], c[2]), ...s.slice(c[0], c[1]), ...s.slice(c[2])]; };
let best = src.map((o) => o.map((_, i) => i)), bn = first; const T = Date.now(), left = () => secs - (Date.now() - T) / 1000, bits = (r) => (typeof r.bits === 'number' ? r.bits : r.n); console.log('as built', first.n, 'letters', typeof first.bits, Array.isArray(first.bits) ? 'array' : '');
let cur = best.map((o, i) => o), p = first.p;
// the learned odds' own best order, a few rounds; then kicks of the longest bodies
for (let it = 0; left() > secs * 0.45; it++) { const cost = model(p); cur = src.map((ops, b) => { const C = table(ops, cost); let s = improve(it < 4 ? greedy(ops.length, C) : [...best[b]], C), v = total(s, C); const tries = ops.length > 30 ? 6 : 12; for (let k = 0; k < tries && left() > secs * 0.45; k++) { const q = improve(kick(s), C), w = total(q, C); if (w < v - 1e-6) { v = w; s = q; } } return s; });
    const r = test(cur); if (r.n < bn.n) { bn = r; best = cur; } p = r.p; if (it % 40 === 0) console.log('round', it, r.n, 'best', bn.n, Math.round((Date.now() - T) / 1000), 's'); }
// then by the true count: moves and turns kept if they are no longer than before (finer than letters if the writer tells its bits)
const fine = (o) => { put(o); const W = new Writer(); tankText(W, 1, t, 1, () => {}); return W.bits; };
let v = fine(best), k = 0, ok = 0; const w = src.map((o) => o.length); while (left() > 0) { k++; let q = ri(w.reduce((a, b) => a + b, 0)), b = 0; while (q >= w[b]) q -= w[b++]; const n = w[b]; if (n < 3) continue; const s = [...best[b]], len = 1 + ri(Math.min(6, n - 1)), i = ri(n - len + 1), run = s.splice(i, len); if (rnd() < 0.3) run.reverse(); s.splice(ri(s.length + 1), 0, ...run); const o = best.map((x, j) => (j === b ? s : x)), nv = fine(o); if (nv <= v) { if (nv < v - 1e-9) ok++; v = nv; best = o; } }
v = test(best).n; console.log('true count: tries', k, 'better', ok, '->', v); const NL = '\n', text = 'const ORDER = {' + NL + t.bodies.map((b, i) => (best[i].some((v, j) => v !== j) ? `    ${b.name}: [${best[i].join(', ')}],${NL}` : '')).join('') + '};' + NL;
if (!PUT) console.log(text); else { const p = T0 + 'bake/' + name + '.mjs', s = fs.readFileSync(p, 'utf8'), re = /^const ORDER = \{[^\n]*\n(?:[^\n]*\n)*?\};\r?\n/m; if (!re.test(s)) throw new Error('no const ORDER = { … }; in ' + p); fs.writeFileSync(p, s.replace(re, () => (s.includes('\r\n') ? text.replaceAll('\n', '\r\n') : text))); console.log('written into', p); }
