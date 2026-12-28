// What tanks come out as, in ten letters (to see that a change of a shared file changes no tank that is finished): node tools/check/hash.mjs t3485 tiger1 ...
import { createHash } from 'node:crypto'; import { MATS } from '../../bake/parts.mjs';
const md5 = (o) => createHash('md5').update(JSON.stringify(o)).digest('hex');
for (const n of process.argv.slice(2)) { const t = (await import(`../../bake/${n}.mjs`)).default(MATS); console.log(n.padEnd(12), md5([t.bodies, t.way, t.wheels, t.inside, t.spec]).slice(0, 10), t.bodies.map((b) => md5(b.ops).slice(0, 6)).join(' '), t.bodies.reduce((a, b) => a + b.ops.length, 0), 'parts'); }
