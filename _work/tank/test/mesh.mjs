// What a work has made out of its texts (triangles, boxes, corners' directions): a fingerprint, to compare two builds.   node test/mesh.mjs out/test.ent
import { start } from './lib.mjs'; import { createHash } from 'node:crypto';
const w = await start(process.argv[2] ?? 'out/test.ent'), t0 = performance.now(); w.vm.tick(); w.set('tsN', 3); w.set('tsF', 0); while (w.get('state') !== 2) w.one();
for (const n of ['$GPU_T', '$GPU_B', '$GPU_N', '$GPU_A', '$GPU_NA', '$GPU_NB', 'TKR', 'TKI', 'TKS', 'WEK']) { let l; try { l = w.items(n); } catch { continue; } if (l?.length) console.log(n.padEnd(9), String(l.length).padStart(8), createHash('md5').update(Array.from(l).map((v) => (+v).toPrecision(9)).join()).digest('hex').slice(0, 10)); }
console.log(((performance.now() - t0) / 1000).toFixed(1), 's'); process.exit(0);
