// plates whose corners do not lie in one plane: plate() lays them flat without a word, so the corners move and cracks open beside the neighbours
//   node tools/check/flat.mjs <name> [mm, 6]          the plate, how far its corners lie off the plane, where, the line that made it
import url from 'node:url'; import path from 'node:path'; import { MATS, Body, frame } from '../../bake/parts.mjs'; Error.stackTraceLimit = 30;
const HERE = path.join(path.dirname(url.fileURLToPath(import.meta.url)), '../..'), [name, least = 6] = process.argv.slice(2), found = [], f0 = Body.prototype.plate;
Body.prototype.plate = function (mat, pts, t, o) {
    const r = f0.call(this, mat, pts, t, o), op = this.ops.at(-1), C = [0, 1, 2].map((k) => pts.reduce((a, p) => a + p[k], 0) / pts.length), W = frame(op.ang.map((v) => v / 4)).W, d = pts.map((p) => p.reduce((s, v, k) => s + (v - C[k]) * W[k], 0)), far = Math.max(...d.map(Math.abs));
    if (far >= +least) { const line = new Error().stack.split('\n').filter((l) => l.includes('/bake/') && !l.includes('parts.mjs')).slice(0, 2).map((l) => l.match(/(\w+\.mjs:\d+)/)?.[1]).join(' < '); found.push([far, `${this.name} ${mat} plate near ${C.map(Math.round)}: its corners ${d.map((v) => v.toFixed(0)).join(' ')} mm off one plane  (${line})`]); } return r;
};
(await import(url.pathToFileURL(path.join(HERE, 'bake', name + '.mjs')).href)).default(MATS); found.sort((a, b) => b[0] - a[0]); for (const [, l] of found) console.log(name, l); console.log(name, found.length, 'plates are bent by', least, 'mm or more');
