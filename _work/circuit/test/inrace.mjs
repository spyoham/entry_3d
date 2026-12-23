// How long a frame of a real race takes at each number of rays, and what of it is the card's: node test/inrace.mjs work.ent [car 5] [sky 1]
import { open } from './page.mjs';
const [file, car = '5', sky = '1'] = process.argv.slice(2), g = await open(file, { w: 1600, h: 1000 }), p = g.page;
await p.waitForFunction(() => G('gpS') >= 2, null, { timeout: 90000 }); await p.waitForTimeout(1500);
await p.evaluate(([k, s]) => S({ chK: k, chS: s }), [+car, +sky]); const press = async (k) => { await p.keyboard.down(k); await p.waitForTimeout(80); await p.keyboard.up(k); await p.waitForTimeout(80); };
await press('ArrowDown'); await press('ArrowDown'); await press('ArrowDown'); await press('ArrowRight'); await press('ArrowLeft'); await press('Enter'); await p.waitForTimeout(3800); await press('x'); await p.waitForTimeout(4000);
await p.evaluate(() => { const vm = window.player.vm; window.T = []; for (const n of ['tick', 'step', 'frame', 'run']) if (typeof vm[n] === 'function') { const f = vm[n]; vm[n] = function (...a) { const t = performance.now(); try { return f.apply(this, a); } finally { T.push(performance.now() - t); } }; window.timed = n; break; } });
for (const q of [2, 3, 4, 5]) {
    await p.evaluate((q) => S({ qA: q, qR: q * 2 - 2 }), q); await p.waitForTimeout(2500);
    const r = await p.evaluate(async () => { T.length = 0; const a = G('$SCREEN_FRAME'), t = performance.now(); await new Promise((q) => setTimeout(q, 3000)); const s = [...T].sort((x, y) => x - y); return { rays: G('tW'), screen: G('sW'), fps: +((G('$SCREEN_FRAME') - a) / (performance.now() - t) * 1000).toFixed(1), what: window.timed, mid: +(s[s.length >> 1] ?? 0).toFixed(1), p95: +(s[Math.floor(s.length * 0.95)] ?? 0).toFixed(1), kmh: Math.round(G('vU') * 3.6), card: window.player.vm.gpu.report().detail.replace(/\n/g, ' ') }; });
    console.log(JSON.stringify(r).slice(0, 420));
}
console.log(await g.errors()); await g.close();
