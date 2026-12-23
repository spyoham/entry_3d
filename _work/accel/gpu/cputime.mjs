// The ray tracer's resting picture on the accelerator, one thread or more: node cputime.mjs <helpers: 0, 11 ...>
const RT2 = decodeURIComponent(new URL('../../../엔트리 레이트레이서 v2.0.ent', import.meta.url).pathname).replace(/^\/(?=\w:)/, '');
const { start } = await import('../../rt2/test/lib.mjs');
const { pool } = await import('../test/harness.mjs');
const n = Number(process.argv[2]);
const w = await start(RT2, n ? { threads: pool(n) } : {});
const t0 = performance.now(); while (performance.now() - t0 < 5000) w.still({ view: 1, res: 1, samples: 0 }); // (time to find the loops worth sharing)
const out = [];
for (const res of [1, 2]) for (const [view, tod] of [[1, 0], [3, 0], [5, 0], [1, 2]]) { const t = []; for (let k = 0; k < 5; k++) t.push(w.still({ view, tod, res, samples: 0 }) * 1000); t.sort((a, b) => a - b); out.push(`${w.get('stW')}x${w.get('stH')} place ${view}/${tod}: ${t[2].toFixed(0)} ms`); }
console.log(n + 1, 'threads |', out.join(' | '), '| loops on threads', w.vm.threads?.loops.filter((L) => L.phase === 'run').length ?? 0);
process.exit(0);
