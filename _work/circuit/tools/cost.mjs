// What a world's mesh costs in letters, part by part: node tools/cost.mjs <map> (as bake/data.mjs writes it)
import fs from 'node:fs'; import { Writer, CTX } from './codec.mjs';
const w = JSON.parse(fs.readFileSync(new URL(`../out/${process.argv[2]}/world.pak.json`, import.meta.url), 'utf8')); let part = ''; const cost = {}, num = {};
class M extends Writer { bit(c, b) { const p = this.p[c] ?? 2048; cost[part] = (cost[part] ?? 0) - Math.log2(b ? 1 - p / 4096 : p / 4096); super.bit(c, b); } }
const W = new M(), at = (n) => { part = n; num[n] = (num[n] ?? 0) + 1; }, cS = 1, cI = 100, cM = 300, cV = 400, cR = 1300; let next = 0, last = new Array(8).fill(0), pm = 0, lt = new Array(8).fill(0); const seen = new Int32Array(w.V.length).fill(-1);
for (const s of w.shape) { at('shape'); W.num(cS, s); }
for (const p of w.P) {
    if (p.length === 4) { at('material'); W.sig(cM, p[3] + 1 - pm); pm = p[3] + 1; for (let k = 0; k < 3; k++) { const v = p[k]; at('which corner'); if (seen[v] < 0) { W.num(cI + CTX * k, 0); seen[v] = next++; w.V[v].forEach((x, c) => { at('corner ' + 'x y z nu nv u v ao'.split(' ')[c]); W.sig(cV + CTX * (c + (k ? 8 : 0)), x - last[c]); }); last = w.V[v]; } else W.num(cI + CTX * k, next - seen[v]); } }
    else { at('material'); W.sig(cM, -1 - pm); pm = -1; const q = [Math.round(p[0] * 10), Math.round(p[1] * 10), Math.round(p[2] * 10), Math.round(p[3] * 10), Math.round(p[4] * 10), p[5], p[6], Math.round(p[7] * 10)]; q.forEach((x, c) => { at((p[5] === 3 ? 'clump ' : 'tree ') + 'x y z w h kind side shade'.split(' ')[c]); W.sig(cR + CTX * c, c < 3 ? x - lt[c] : x); }); lt = q; }
}
const B = Math.log2(85); let s = 0; for (const [k, v] of Object.entries(cost)) { s += v; console.log(k.padEnd(14), String(num[k]).padStart(7), (v / B / 1000).toFixed(1).padStart(7) + 'K', (v / num[k]).toFixed(2), 'bits each'); } console.log('all', (s / B / 1000).toFixed(0) + 'K');
