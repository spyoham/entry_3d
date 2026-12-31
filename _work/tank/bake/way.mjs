// A tank in the text of its era: first the way of its tracks (the plain track is laid along it), then its bodies (bake/data.mjs, tools/one.mjs; src/tank.js reads it: ldWay, ldMesh).
import { CTX } from '../../circuit/tools/codec.mjs'; import { write, TANKODDS } from './parts.mjs';
export const TEXTODDS = TANKODDS + CTX * 3;
/** c: the first of TEXTODDS odds; no: which of all tanks it is (from 1); job(kind, numbers …): tells the work what comes. The way: z, then y, mm: each point told from where the two before it lead to; before every body how many parts it has */
export function tankText(W, c, t, no, job) {
    const cW = c + TANKODDS, cN = cW + CTX * 2; job(13, t.way.z.length, 0, 0, 0, 0, 0, cW); for (const [k, a] of [t.way.z, t.way.y].entries()) a.forEach((v, i) => W.sig(cW + CTX * k, v - (i > 1 ? 2 * a[i - 1] - a[i - 2] : i ? a[0] : 0)));
    job(6, t.bodies.length, no, 0, 0, 0, cN, c); for (const b of t.bodies) { W.num(cN, b.ops.length); write(W, c, b, (m) => m + 1); }
}
