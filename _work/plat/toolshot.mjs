// node toolshot.mjs : open the design tool page, try it, save pictures to shots/
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { createRequire } from 'node:module';
import { TOOL } from './build.mjs';
const require = createRequire(new URL('../../entry-vibe-coding/package.json', import.meta.url));
const { chromium } = require('@playwright/test');
const HERE = path.dirname(url.fileURLToPath(import.meta.url));
const browser = await chromium.launch({ headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(url.pathToFileURL(TOOL).href);
await page.waitForTimeout(500);
fs.mkdirSync(path.join(HERE, 'shots'), { recursive: true });
const shot = (n) => page.screenshot({ path: path.join(HERE, 'shots', `tool_${n}.png`) });
await shot('slime');
for (const k of ['player', 'golem', 'tree']) { await page.selectOption('#samples', k); await page.waitForTimeout(200); await shot(k); }
// the code of every example comes back the same through "불러오기"
const same = await page.evaluate(() => Object.values(SAMPLES).every(m => Codec.encode(Codec.decode(Codec.encode(m))) === Codec.encode(m)));
// click the middle of the view: a box is chosen; drag it: it moves; an overlap is told
await page.selectOption('#samples', 'slime'); await page.waitForTimeout(200);
const before = await page.evaluate(() => JSON.stringify(M().boxes));
const box = await (await page.$('#gl')).boundingBox();
const cx = box.x + box.width / 2, cy = box.y + box.height * 0.62;
await page.mouse.move(cx, cy); await page.mouse.down(); await page.mouse.move(cx + 60, cy + 10, { steps: 5 }); await page.mouse.up();
const after = await page.evaluate(() => ({ boxes: JSON.stringify(M().boxes), sel, warn: document.getElementById('warn').textContent, code: document.getElementById('code').value }));
await shot('dragged');
await page.keyboard.press('Control+z'); await page.waitForTimeout(100);
const undone = await page.evaluate(() => JSON.stringify(M().boxes));
// orbit by dragging the sky
await page.mouse.move(box.x + 60, box.y + 60); await page.mouse.down(); await page.mouse.move(box.x + 260, box.y + 120, { steps: 5 }); await page.mouse.up();
await shot('orbit');
console.log(JSON.stringify({ errors, same, moved: before !== after.boxes, sel: after.sel, warn: after.warn.slice(0, 40), undone: undone === before, code: after.code.slice(0, 80) }));
await browser.close();
