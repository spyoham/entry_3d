// Does the browser really give the mouse away? In a window that is to be seen for about 20 seconds (HEAD=1): locks, turns the eye with it, fires, lets go with Esc, takes it again.   HEAD=1 node test/lock.mjs out/test.ent
import { open } from './page.mjs';
const g = await open(process.argv[2] ?? 'out/test.ent', { w: 1300, h: 820 }), p = g.page, t0 = Date.now(); let bad = 0;
const now = () => p.evaluate(() => ({ locked: !!document.pointerLockElement, el: document.pointerLockElement?.tagName ?? '', want: G('$M_LOCK'), view: +(+G('viA')).toFixed(1), up: +(+G('viP')).toFixed(1), paused: G('paU'), shots: G('scS'), state: G('state') })), say = async (n) => { const s = await now(); console.log(((Date.now() - t0) / 1000).toFixed(1).padStart(5), n.padEnd(34), JSON.stringify(s)); return s; };
const ok = (c, w) => { if (!c) { bad++; console.log('      NOT SO:', w); } };
await p.bringToFront(); await p.waitForFunction(() => G('state') >= 1, null, { timeout: 60000 }); await p.waitForTimeout(500);
await p.keyboard.down('Enter'); await p.waitForTimeout(90); await p.keyboard.up('Enter'); await p.waitForFunction(() => G('state') === 2); await p.waitForTimeout(1500);
let a = await say('the battle has begun'); if (!a.locked) { await p.mouse.move(640, 400); await p.mouse.down(); await p.waitForTimeout(60); await p.mouse.up(); await p.waitForTimeout(900); a = await say('after a click'); } ok(a.locked, 'the pointer is locked');
await p.mouse.move(700, 400); await p.waitForTimeout(150); const v0 = await now(); for (let i = 1; i <= 20; i++) { await p.mouse.move(700 + i * 12, 400 + i * 2); await p.waitForTimeout(16); } await p.waitForTimeout(200); const v1 = await say('the mouse 240 to the right, 40 down'); ok(Math.abs(v1.view - v0.view) > 5, 'the eye has turned'); ok(v1.up < v0.up, 'the eye looks down');
await p.waitForTimeout(400); const s0 = await now(); await p.mouse.down(); await p.waitForTimeout(120); await p.mouse.up(); await p.waitForTimeout(400); const s1 = await say('left button'); ok(s1.shots > s0.shots, 'a shot');
await p.keyboard.down('KeyP'); await p.waitForTimeout(90); await p.keyboard.up('KeyP'); await p.waitForTimeout(700); const s2 = await say('P'); ok(s2.paused === 1 && !s2.locked, 'paused, the mouse is free');
await p.waitForTimeout(900); await p.mouse.down(); await p.waitForTimeout(90); await p.mouse.up(); await p.waitForTimeout(1200); const s3 = await say('a click'); ok(s3.paused === 0 && s3.locked, 'goes on, locked again');
await p.evaluate(() => document.exitPointerLock()); await p.waitForTimeout(1200); const s4 = await say('the browser lets go (Esc)'); ok(s4.paused === 1, 'paused by itself');
console.log(bad ? bad + ' things wrong' : 'all as it should be'); await g.close(); process.exit(bad ? 1 : 0);
