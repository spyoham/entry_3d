// title: change the car, a picture of every few frames while its shape comes: node test/swap.mjs work.ent out/swap_a
import { open } from './page.mjs'; import fs from 'node:fs';
const [file, pre] = process.argv.slice(2), g = await open(file, { w: 1280, h: 800, quiet: true }), p = g.page;
await p.waitForFunction(() => G('state') > 0 || window.player.vm.errors.length); await p.waitForFunction(() => G('gpS') >= 2 || window.player.vm.errors.length, null, { timeout: 100000 });
await p.evaluate(() => { S({ qA: 3, qR: 3 }); }); await p.waitForTimeout(2500);
for (const [key, name] of [['ArrowLeft', 'left'], ['ArrowRight', 'right']]) {
  await p.evaluate(() => { S({ chR: 2 }); });
  await p.evaluate(() => { window.LOG = []; window.T0 = performance.now(); (async () => { for (let i = 0; i < 150; i++) { await frame(); const c = L('CSL'); LOG.push([Math.round(performance.now() - T0), Number(c[0]), G('slotsOk'), G('slS')]); if (i % 3 === 0 && i < 100) { const W = G('$SCREEN_W'), H = G('$SCREEN_H'), s = L('$SCREEN'); const w = 320, h = 180, a = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a.push(Number(s[Math.floor(y * H / h) * W + Math.floor(x * W / w)])); (window.PICS ??= []).push([i, a]); } } window.DONE = 1; })(); });
  await p.keyboard.down(key); await p.waitForTimeout(60); await p.keyboard.up(key); await p.waitForFunction(() => window.DONE === 1); const r = await p.evaluate(() => { const q = [LOG, PICS]; window.PICS = []; window.DONE = 0; return q; });
  const none = r[0].filter((x) => x[1] === 0); console.log(name, 'without a shape', none.length, 'frames, from', none[0]?.[0], 'to', none.at(-1)?.[0], 'ms; car', await g.get('chK'), 'errors', await g.errors());
  const N = r[1].length, C = 6, R = Math.ceil(N / C), rgb = Buffer.alloc(C * 320 * R * 180 * 3); r[1].forEach(([, a], n) => { const ox = (n % C) * 320, oy = Math.floor(n / C) * 180; for (let y = 0; y < 180; y++) for (let x = 0; x < 320; x++) { const v = a[y * 320 + x], o = ((oy + y) * C * 320 + ox + x) * 3; rgb[o] = v >> 16; rgb[o + 1] = v >> 8; rgb[o + 2] = v; } });
  const { writePng } = await import('./lib.mjs'); writePng(`${pre}_${name}.png`, { w: C * 320, h: R * 180, rgb });
}
await g.close();
