// The pictures of the manual, as somebody sees them who plays: node test/pics.mjs work.ent out-folder prefix [which,which]    (title, sight, hit, chase, burn, map; each in a page of its own, at the same time)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { spawn } from 'node:child_process';
const [work = 'out/test.ent', dir = 'test/shots', pre = 'pic', which = 'title,sight,hit,chase,burn,map'] = process.argv.slice(2), one = process.env.ONE;
if (!one) { await Promise.all(which.split(',').map((n, i) => new Promise((d) => { setTimeout(() => spawn(process.execPath, [fileURLToPath(import.meta.url), work, dir, pre], { stdio: 'inherit', env: { ...process.env, ONE: n, PROFILE: 'gpu_pic_' + pre + n } }).on('exit', d), i * 1500); }))); process.exit(0); }
const { open } = await import('./page.mjs'), g = await open(work, { w: 1600, h: 1000, quiet: true }), p = g.page; fs.mkdirSync(dir, { recursive: true });
const shot = async (n = '') => { const f = path.join(dir, `${pre}_${one}${n}.jpg`); await p.screenshot({ path: f, type: 'jpeg', quality: 90, clip: { x: 250, y: 52, width: 1100, height: 619 } }); console.log(f, JSON.stringify(await g.errors())); };
const tap = async (k) => { await p.keyboard.down(k); await p.waitForTimeout(90); await p.keyboard.up(k); }, wait = (t) => p.waitForTimeout(t);
await p.waitForFunction(() => G('state') >= 1 || window.player.vm.errors.length, null, { timeout: 90000 }); await wait(3500);
if (one === 'title') { await shot(); await g.close(); process.exit(0); }
await tap('Enter'); await p.waitForFunction(() => G('state') === 2); await wait(400);
const E0 = await p.evaluate(() => G('erF')); /* (kinds: 1 .. 5 of the era) */
const put = async (c, k, x, z, a, w = 999) => { await g.set({ tsK: +k + E0, tsX: x, tsZ: z, tsA: a, tsW: w, tsC: c }); await p.waitForFunction(() => G('tsC') === 0); }, D = Math.PI / 180;
// (the player's tank in the long field, whom it fights so far ahead and to the side; the others far away and quiet)
const scene = async (me, he, dist, aside, turn, X = 1760, Z = 400, A = 340) => { for (let c = 2; c <= 10; c++) if (c !== 6) await put(c, ((c - 1) % 5) + 1, 60 + c * 12, 1990, 0); await put(1, me, X, Z, A, 0); await put(6, he, X + Math.sin(A * D) * dist + Math.cos(A * D) * aside, Z + Math.cos(A * D) * dist - Math.sin(A * D) * aside, A + 180 + turn); await g.set({ viA: A, viP: -3, viM: 0, btT: 60 }); };
const aim = async (n = 25, y = 1.4) => { for (let i = 0; i < n; i++) { await p.evaluate((y) => { const r = Math.PI / 180, dx = L('TPX')[5] - G('cX'), dz = L('TPZ')[5] - G('cZ'), dy = L('TPY')[5] + y - G('cY'); S({ viA: Math.atan2(dx, dz) / r, viP: Math.atan2(dy, Math.hypot(dx, dz)) / r }); }, y); await wait(60); } };
// (SIGHT="me,he,metres": whose sight, at whom)
if (one === 'sight') { const [me, he, far] = (process.env.SIGHT ?? '1,2,420').split(',').map(Number); await scene(me, he, far, 0, 38); await wait(6500); await tap('v'); await wait(500); await g.set({ rgS: Math.round((far + 5) / 25) * 25, viZ: 2 }); await aim(45); await shot(); if (process.env.THERMAL) { await tap('t'); await wait(900); await aim(12); await shot('t'); await g.set({ viZ: 1 }); await aim(12); await shot('u'); } }
if (one === 'hit') { await scene(3, 1, 330, 0, 52); await wait(6500); await tap('v'); await wait(400); await g.set({ rgS: 325, viZ: 1 }); await aim(35, 1.5); await tap('Enter'); for (const n of [1, 2, 3, 4]) { await wait(650); await shot(n); } }
// (before the farm in the middle of the map: a shot, and what becomes of it)
if (one === 'farm') {
    const [me, he, dist, aside, turn, X, Z, A, look, low] = (process.env.FARM ?? '1,2,74,4,100,706,1222,146,140,-5').split(',').map(Number); await scene(me, he, dist, aside, turn, X, Z, A); await g.set({ viD: 2, viA: look, viP: low }); await wait(6500); await shot(1); await aim(20, 1.3); await tap('Enter'); await wait(50); await shot(2); await wait(150); await shot(3);
    await g.set({ viA: look, viP: low }); await p.evaluate(() => { L('UFI')[5] = 5; L('UFX')[5] = 1; L('UFP')[5] = 100; L('UFB')[5] = 1; }); for (const n of [4, 5, 6, 7]) { await wait(900); await shot(n); }
}
if (one === 'map') { await wait(3000); await tap('m'); await wait(600); await shot(); }
await g.close();
