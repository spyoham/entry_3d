// Does the picture stand still now and then? A battle as it goes (the computer drives the player's tank too), every frame timed in the page: the slow ones, and what had just happened.   node test/hitch.mjs work.ent [seconds] [slow: ms]
import { open } from './page.mjs';
const [work = 'out/test.ent', secs = '45', slow = '45'] = process.argv.slice(2), g = await open(work, { w: 1600, h: 1000 }), p = g.page;
await p.waitForFunction(() => G('state') >= 1 || window.player.vm.errors.length, null, { timeout: 90000 }); await p.waitForTimeout(600); await p.keyboard.down('Enter'); await p.waitForTimeout(90); await p.keyboard.up('Enter'); await p.waitForFunction(() => G('state') === 2); await p.waitForTimeout(3000); await g.set({ auP: 1, brT: 6, avT: 3, qLim: 999 });
const r = await p.evaluate(async ([s, lim]) => {
    const T = [], out = [], look = () => ({ obN: G('obN'), obj: L('OBJ').length, puffs: L('pfN').reduce((a, b) => a + Number(b), 0), craters: G('ptN'), plane: G('avS'), fell: L('FEL').length, t: G('btT') }); let a = performance.now(), was = look(); const t0 = a;
    while (performance.now() - t0 < s * 1000) { await frame(); const b = performance.now(), d = b - a; T.push(d); a = b; if (d > lim) { const n = look(); out.push([+d.toFixed(0), Object.fromEntries(Object.entries(n).filter(([k, v]) => v !== was[k]).map(([k, v]) => [k, `${(+was[k]).toFixed(0)}>${(+v).toFixed(0)}`]))]); } was = look(); }
    T.sort((x, y) => x - y); return { frames: T.length, median: T[T.length >> 1], p99: T[Math.floor(T.length * 0.99)], worst: T.at(-1), out };
}, [+secs, +slow]);
console.log(`${r.frames} frames, the middle ${r.median.toFixed(1)} ms, one of a hundred ${r.p99.toFixed(1)}, the slowest ${r.worst.toFixed(0)}; over ${slow} ms: ${r.out.length}`); for (const o of r.out.slice(0, 12)) console.log('  ', o[0], 'ms', JSON.stringify(o[1])); const e = await g.errors(); if (e.length) console.log('ERRORS', e.slice(0, 3)); await g.close();
