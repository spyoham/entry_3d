// Is a battle still the same? Chance is fixed; -> a fingerprint of where everybody is and how whole after so many seconds (a change that only tidies the code must not change it).   node test/same.mjs out/test.ent [seconds]
let seed = 20261228; Math.random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const { start } = await import('./lib.mjs'); const { createHash } = await import('node:crypto');
const w = await start(process.argv[2] ?? 'out/test.ent'), vm = w.vm; vm.tick(); w.set('tsN', 3); w.set('tsF', 0); while (w.get('state') !== 2) w.one();
const at = Object.fromEntries(vm.model.lists.map((l, i) => [l.name, i])), I = (n) => vm.listItems(at[n]), t0 = performance.now(); seed = 4711; w.set('tsS', 9); w.one();
const secs = +(process.argv[3] ?? 240), out = []; for (let t = 0; t < secs * 30; t += 30) { w.set('tsF', 30); w.one(); if (t % 1800 === 0) out.push(['TPX', 'TPZ', 'UHD', 'TTU', 'MDS'].map((n) => createHash('md5').update(Array.from(I(n)).slice(0, 300).map((v) => (+v).toPrecision(9)).join()).digest('hex').slice(0, 6)).join('-')); }
console.log(out.join('  '), '| hits', w.get('htN'), 'lost', Array.from(I('SCD')).join(''), '|', ((performance.now() - t0) / 1000).toFixed(1), 's'); process.exit(0);
