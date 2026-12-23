// Pictures and numbers for the v0.6 manual: the game as it is played, in the accelerator's player page on this
// computer's graphics card, first drawn by the processor (all its threads), then by the card, at the same places.
//   node test/pics6.mjs [work.ent] [--out ../pic] [--threads 12] [--only street,beach] [--table]
// --table: only the sizes and rates while the view turns (nothing is written)
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { createRequire } from 'node:module';
import { HERE, writePng } from './lib.mjs';
import { serveSources } from '../../accel/test/real/mine.mjs';

const args = process.argv.slice(2);
const flag = (n) => args.includes('--' + n);
const opt = (n, d) => (args.includes('--' + n) ? args[args.indexOf('--' + n) + 1] : d);
const work = args.find((a) => /\.ent$/.test(a)) ?? path.join(HERE, '..', 'out', 'city.ent');
const out = path.resolve(HERE, opt('out', '../pic'));
const only = opt('only', '').split(',').filter(Boolean);
const PLACES = [
    ['street', '시가지, 낮', { plX: 404, plZ: 490, yaw: -70, pitch: -8, todH: 10, wet: 0, rain: 0, cloud: 0 }],
    ['evening', '광장, 저녁', { plX: 452, plZ: 410, yaw: 45, pitch: -3, todH: 17.4, wet: 0, rain: 0, cloud: 0 }],
    ['night', '비 오는 밤', { plX: 404, plZ: 490, yaw: -70, pitch: -6, todH: 22, wet: 1, rain: 1, cloud: 0.8 }],
    ['beach', '해변', { plX: 420, plZ: 930, yaw: 60, pitch: -10, todH: 14, wet: 0, rain: 0, cloud: 0.2 }],
].filter(([n]) => !only.length || only.includes(n));
const { chromium } = createRequire(path.join(HERE, '../../../entry-vibe-coding/package.json'))('playwright');
const served = await serveSources(undefined, { isolated: true });
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'pics6-'));
const browser = await chromium.launchPersistentContext(profile, { headless: true, channel: 'chromium', viewport: { width: 1280, height: 800 }, args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto(`${served.base}/player.html?mode=js&threads=${opt('threads', '12')}`);
await page.setInputFiles('#file', work);
await page.waitForFunction(() => window.player?.vm && !document.querySelector('.ea-cover button').hidden, null, { timeout: 60000 });
await page.evaluate(() => {
    const vm = window.player.vm, gi = (n) => vm.model.globals.findIndex((v) => v.name === n);
    window.G = (n) => vm.globalGet[gi(n)]();
    window.S = (o) => { for (const [n, v] of Object.entries(o)) vm.globalSet[gi(n)](v); };
    window.L = (n) => vm.listItems(vm.model.lists.findIndex((v) => v.name === n));
    // (a picture as it is shown: between two frames)
    window.shot = () => { const w = G('$SCREEN_W'), h = G('$SCREEN_H'), a = L('$SCREEN'); return { w, h, a: Array.from({ length: w * h }, (_, i) => Number(a[i])) }; };
});
await page.click('.ea-cover button');
await page.waitForFunction(() => L('TIL').join(' ').includes('도 시') && G('$SCREEN_W') > 0, null, { timeout: 60000 });
const press = async (k) => { await page.keyboard.down(k); await page.waitForTimeout(60); await page.keyboard.up(k); await page.waitForTimeout(60); };
const go = async (o) => { await page.evaluate((o) => S({ ...o, plY: 0.08, plVX: 0, plVZ: 0, plVY: 0, plGnd: 1, tFix: 1, wxFix: 1 }), o); };
const write = async (name) => {
    const { w, h, a } = await page.evaluate(() => shot());
    const rgb = Buffer.alloc(w * h * 3);
    a.forEach((c, i) => { rgb[i * 3] = (c >> 16) & 255; rgb[i * 3 + 1] = (c >> 8) & 255; rgb[i * 3 + 2] = c & 255; });
    writePng(path.join(out, name), { w, h, rgb });
};
const rows = new Map(PLACES.map(([n, say]) => [n, [say]]));
async function round(label, seconds) {
    for (const [name, , place] of PLACES) {
        await go(place);
        await page.keyboard.down('ArrowRight');
        await page.waitForTimeout(2500); // (what was written before made it stumble; the size settles)
        const r = await page.evaluate((ms) => new Promise((d) => { const f = G('$SCREEN_FRAME'), t = performance.now(), w = []; const i = setInterval(() => w.push(G('$SCREEN_W')), 40); setTimeout(() => { clearInterval(i); w.sort((a, b) => a - b); d({ w: w[w.length >> 1], rate: (G('$SCREEN_FRAME') - f) / (performance.now() - t) * 1000 }); }, ms); }), seconds * 1000);
        await page.keyboard.up('ArrowRight');
        rows.get(name).push(`${r.w}×${Math.round(r.w * 9 / 16)}, ${r.rate.toFixed(0)}장`);
        if (flag('table')) continue;
        await go(place); await page.waitForTimeout(1500);
        await write(`v06_${name}_${label}.png`);
    }
}
await press('Enter');
await page.waitForTimeout(5000);
await round('cpu', 1.5);
await press('u');
await page.waitForFunction(() => G('gpS') !== 1, null, { timeout: 150000 });
if (await page.evaluate(() => G('gpS')) !== 2) { console.log('the card does not draw'); process.exit(1); }
for (const q of [0, 3]) { await page.evaluate((q) => S({ qual: q }), q); await page.waitForTimeout(1200); await round('gpu' + q, 1.5); }
for (const r of rows.values()) console.log('| ' + r.join(' | ') + ' |');
await browser.close();
served.close();
fs.rmSync(profile, { recursive: true, force: true });
