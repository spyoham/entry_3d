// How fast it goes from the air: node test/air.mjs work.ent [map 1] [out prefix] -> for four places (behind the cars, over the woods, high over the circuit, straight down) the frames a second at 960, 1280 and 1600 rays. Alone, on the fast cores (README)
import { open } from './page.mjs';
const [file, map = 1, pre] = process.argv.slice(2), g = await open(file, { w: 1600, h: 1000, quiet: true }), p = g.page, press = async (k) => { await p.keyboard.down(k); await p.waitForTimeout(80); await p.keyboard.up(k); await p.waitForTimeout(80); };
await p.waitForFunction(() => G('state') > 0 && G('gpS') >= 2, null, { timeout: 90000 }); for (let i = 1; i < +map; i++) { await press('ArrowRight'); await p.waitForTimeout(300); await p.waitForFunction(() => G('state') === 1, null, { timeout: 60000 }); }
await p.evaluate(() => S({ chM: 3, qA: 4 })); await press('Enter'); await p.waitForTimeout(5200);
// the place with the most trees within 150 m
const wood = await p.evaluate(() => { const T = L('$GPU_T'), n = new Map(); for (let i = 0; i < T.length; i += 10) { const q = Number(T[i]); if (q > 90000) { const x = q - 100000, z = Number(T[i + 2]), k = Math.floor(x / 150) * 100 + Math.floor(z / 150); n.set(k, (n.get(k) ?? 0) + 1); } } const [k, c] = [...n].filter(([k]) => { const a = Math.floor(k / 100), b = k % 100; return a > 1 && a < 12 && b > 1 && b < 12; }).sort((a, b) => b[1] - a[1])[0]; return { x: Math.floor(k / 100) * 150 + 75, z: (k % 100) * 150 + 75, trees: c }; });
for (const [name, o] of [['behind the cars', null], [`over ${wood.trees} trees`, { flC: 0, flU: 0, flV: 0, flW: 0, cX: wood.x, cZ: wood.z + 140, up: 30, flA: 180, flP: -12 }], ['high', { flC: 0, cX: 1024, cZ: 1950, up: 260, flA: 180, flP: -22 }], ['down', { flC: 0, cX: wood.x, cZ: wood.z, up: 150, flA: 180, flP: -80 }]]) {
    if (o) await p.evaluate((o) => { const { up, ...q } = o, H = L('$GPU_H'); S({ ...q, cY: Number(H[Math.round(o.cZ / 2) * 1024 + Math.round(o.cX / 2)]) + up }); }, o);
    const r = []; for (const q of [3, 4, 5]) { await p.evaluate((q) => S({ qA: q, qR: q * 2 - 2 }), q); await p.waitForTimeout(700); r.push(await p.evaluate(async () => { const a = G('$SCREEN_FRAME'), t = performance.now(); await new Promise((q) => setTimeout(q, 1500)); return `${G('tW')}: ${((G('$SCREEN_FRAME') - a) / (performance.now() - t) * 1000).toFixed(1)}`; })); }
    console.log('map', map, name.padEnd(18), r.join('  ')); if (pre) await p.locator('.ea-stage, canvas').first().screenshot({ path: `out/${pre}_${map}_${name.split(' ')[0]}.png` });
}
console.log(await g.errors()); await g.close();
