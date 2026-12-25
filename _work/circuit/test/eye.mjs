// what the player sees while the car drives itself: node test/eye.mjs work.ent prefix [map 1] [sky 1] [seconds,seconds…] [car 5] -> out/<prefix>_n.png (small)
import { open } from './page.mjs';
const [file, pre, map = 1, sky = 1, at = '2,6,10,14,18,22', car = 5, sets = '{}'] = process.argv.slice(2), g = await open(file, { w: 1280, h: 800, quiet: true }), p = g.page, press = async (k) => { await p.keyboard.down(k); await p.waitForTimeout(70); await p.keyboard.up(k); await p.waitForTimeout(70); };
const shot = (n) => p.locator('.ea-stage, canvas').first().screenshot({ path: `out/${pre}_${n}.png` });
await p.waitForFunction(() => G('state') > 0 || window.player.vm.errors.length); await p.waitForFunction(() => G('gpS') >= 2 || window.player.vm.errors.length, null, { timeout: 100000 }); await p.evaluate(([c, s]) => S({ qA: 3, qR: 4, chK: c, chS: s }), [+car, +sky]);
for (let i = 1; i < +map; i++) { await press('ArrowRight'); await p.waitForTimeout(500); await p.waitForFunction(() => G('state') === 1, null, { timeout: 60000 }); } await p.waitForTimeout(1200);
for (let i = 0; i < 3; i++) await press('ArrowDown'); await press('ArrowRight'); await press('ArrowLeft'); await p.waitForTimeout(1000); await shot('title'); await p.evaluate((o) => S(o), JSON.parse(sets)); await press('Enter'); await p.waitForTimeout(2500); await shot('grid'); await p.waitForTimeout(1300); await press('x'); let t0 = Date.now(), n = 0;
for (const s of at.split(',').map(Number)) { await p.waitForTimeout(Math.max(0, s * 1000 - (Date.now() - t0))); await shot(n++); }
console.log(pre, 'errors', JSON.stringify(await g.errors()).slice(0, 300), 'state', await g.get('state'), 'pos', await g.get('pPos')); await g.close();
