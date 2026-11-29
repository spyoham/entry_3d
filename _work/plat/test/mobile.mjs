// node test/mobile.mjs : in the real Entry engine as a phone - the buttons pressed with fingers (two at once); as a desktop - no buttons
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { createRequire } from 'node:module';
import { ensureServer } from '../../gmp/erun.mjs';
const require = createRequire(new URL('../../../entry-vibe-coding/package.json', import.meta.url));
const { chromium } = require('@playwright/test');
const HERE = path.dirname(url.fileURLToPath(import.meta.url));
await ensureServer();
const browser = await chromium.launch({ headless: !process.argv.includes('--headed') });
const PHONE = 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';
const desktop = process.argv.includes('--desktop');
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true, ...(desktop ? {} : { userAgent: PHONE }) });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto('http://localhost:3000/editor.html');
await page.waitForFunction(() => typeof Entry !== 'undefined' && Entry.engine, null, { timeout: 60000 });
await page.waitForTimeout(1500);
const b64 = fs.readFileSync(path.join(HERE, '..', 'plat.ent')).toString('base64');
await page.evaluate(async (b64) => {
    const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    const fd = new FormData(); fd.append('ent', new Blob([bin]), 'x.ent');
    const r = await fetch('/api/load', { method: 'POST', body: fd });
    Entry.clearProject(); Entry.loadProject(await r.json());
}, b64);
await page.waitForTimeout(1500);
await page.evaluate(() => Entry.engine.toggleRun());
await page.waitForTimeout(2000);
const box = await (await page.$('#entryCanvas')).boundingBox();
const at = (x, y) => ({ x: box.x + (x + 240) / 480 * box.width, y: box.y + (135 - y) / 270 * box.height });
const vars = (names) => page.evaluate((names) => { const V = Entry.variableContainer; const o = {}; for (const n of names) o[n] = Number(V.variables_.find(v => v.name_ === n).value_); return o; }, names);
const cdp = await ctx.newCDPSession(page);
const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ ...p, id: i + 1 })) });
let fail = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const shot = async (n) => { const d = await page.evaluate(() => document.querySelector('#entryCanvas').toDataURL('image/png')); fs.mkdirSync(path.join(HERE, '..', 'shots'), { recursive: true }); fs.writeFileSync(path.join(HERE, '..', 'shots', n + '.png'), Buffer.from(d.split(',')[1], 'base64')); };
const shown = await page.evaluate(() => Entry.container.getAllObjects().filter(o => o.entity.getVisible()).map(o => o.name));
console.log('device', await page.evaluate(() => Entry.Utils.getDeviceType()), '| shown:', shown.join(' '));
if (desktop) { ok(shown.length === 1, 'on a desktop only the pen object is shown'); await shot('d1'); await browser.close(); process.exit(fail ? 1 : 0); }
ok(shown.length === 11, 'on a phone the ten buttons are shown');
await shot('m1');
// one finger on "up": the player walks forward while it is held
const up = at(-185, -45), jump = at(195, -95), camR = at(225, 10), camU = at(195, 40);
await touch('touchStart', [up]); await page.waitForTimeout(400);
const a = await vars(['btn_up', 'player_z']);
// a second finger on "jump" while the first stays
await touch('touchStart', [up, jump]); await page.waitForTimeout(250);
const b = await vars(['btn_up', 'btn_jump', 'player_y', 'player_z']);
await touch('touchEnd', [up]); await page.waitForTimeout(150);
const c = await vars(['btn_up', 'btn_jump']);
await touch('touchEnd', []); await page.waitForTimeout(300);
const d = await vars(['btn_up', 'btn_jump']);
ok(a.btn_up === 1 && a.player_z > 0.5, `"up" held: walking (z ${a.player_z.toFixed(2)})`);
ok(b.btn_up === 1 && b.btn_jump === 1 && b.player_y > 0.3, `"jump" with a second finger: both held, in the air (y ${b.player_y.toFixed(2)})`);
ok(c.btn_up + c.btn_jump === 1, `one finger lifted: the other button stays held (${JSON.stringify(c)})`);
ok(d.btn_up === 0 && d.btn_jump === 0, 'all lifted');
// the camera buttons
const e0 = await vars(['cam_angle', 'cam_tilt']);
await touch('touchStart', [camR]); await page.waitForTimeout(400); await touch('touchEnd', []);
await touch('touchStart', [camU]); await page.waitForTimeout(400); await touch('touchEnd', []); await page.waitForTimeout(200);
const e1 = await vars(['cam_angle', 'cam_tilt']);
ok(e1.cam_angle > e0.cam_angle + 10 && e1.cam_tilt > e0.cam_tilt + 5, `camera turned ${e0.cam_angle.toFixed(0)} -> ${e1.cam_angle.toFixed(0)}, raised ${e0.cam_tilt} -> ${e1.cam_tilt.toFixed(0)}`);
await shot('m2');
ok(errors.length === 0, 'no page errors ' + errors.join(' | ').slice(0, 200));
await browser.close();
process.exit(fail ? 1 : 0);
