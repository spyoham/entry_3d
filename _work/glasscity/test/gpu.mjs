// The pictures from the graphics card (key U, v0.6) on a real one, in the accelerator's player page:
//   how long the program takes to be made (the browser forgets it when it is closed: accel/gpu/kept.mjs), whether the card's pictures
//   are the processor's (several places, hours and weathers: every pixel compared), how large they get and how fast.
//   node test/gpu.mjs [work.ent] [--ext] [--pics] [--fresh] [--speed] [--threads 1]
// --ext: the player of the extension folder; --fresh: forgets what the browser has kept (out/gpu_profile);
// --speed: only the sizes and times
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { HERE, writePng } from './lib.mjs';
import { serveSources } from '../../accel/test/real/mine.mjs';

const args = process.argv.slice(2);
const flag = (n) => args.includes('--' + n);
const opt = (n, d) => (args.includes('--' + n) ? args[args.indexOf('--' + n) + 1] : d);
const work = args.find((a) => /\.ent$/.test(a)) ?? path.join(HERE, '..', 'out', 'city.ent');
const { chromium } = createRequire(path.join(HERE, '../../../entry-vibe-coding/package.json'))('playwright');
const profile = path.join(HERE, '..', 'out', 'gpu_profile');
if (flag('fresh')) fs.rmSync(profile, { recursive: true, force: true });
const served = await serveSources(flag('ext') ? path.join(HERE, '../../../엔트리 가속기') : undefined, { isolated: true });
const browser = await chromium.launchPersistentContext(profile, { headless: true, channel: 'chromium', viewport: { width: 1280, height: 800 },
    args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
let bad = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) bad++; };
page.on('pageerror', (e) => check(false, 'pageerror ' + e.message));
page.on('console', (m) => { if (['warning', 'error'].includes(m.type()) && !/404/.test(m.text())) console.log('    ', m.text().slice(0, 400)); });

await page.goto(`${served.base}/player.html?mode=js&threads=${opt('threads', '1')}`);
await page.setInputFiles('#file', work);
await page.waitForFunction(() => window.player?.vm && !document.querySelector('.ea-cover button').hidden, null, { timeout: 60000 });
await page.evaluate(() => {
    const vm = window.player.vm;
    const gi = (n) => vm.model.globals.findIndex((v) => v.name === n);
    window.G = (n) => vm.globalGet[gi(n)]();
    window.S = (o) => { for (const [n, v] of Object.entries(o)) vm.globalSet[gi(n)](v); };
    window.L = (n) => vm.listItems(vm.model.lists.findIndex((v) => v.name === n));
});
await page.click('.ea-cover button');
await page.waitForFunction(() => L('TIL').join(' ').includes('도 시') && G('$SCREEN_W') > 0, null, { timeout: 60000 });
const get = (...names) => page.evaluate((names) => Object.fromEntries(names.map((n) => [n, G(n)])), names);
const set = (o) => page.evaluate((o) => S(o), o);
const press = async (k) => { await page.keyboard.down(k); await page.waitForTimeout(60); await page.keyboard.up(k); await page.waitForTimeout(60); };
const loop = () => page.evaluate(() => { const s = window.player.vm.gpu.loops[0]; return { state: s.state, why: s.why, different: s.different, notes: s.notes }; });

// ---- U in the title already: the program is made while the game goes on
await press('u');
let v = await get('gpOn', 'gpS', 'gMode');
check(v.gpOn === 1 && v.gMode === 0, 'U in the title asks for the card');
let t0 = Date.now();
await press('Enter');
await set({ tFix: 1, wxFix: 1 });
const slow = [];
while (Date.now() - t0 < 150000) { v = await get('gpS', 'rateNow'); if (v.gpS !== 1) break; slow.push(v.rateNow); await page.waitForTimeout(500); }
check(v.gpS === 2, `the card draws ${((Date.now() - t0) / 1000).toFixed(1)} s later (gpS ${v.gpS}); until then ${Math.min(...slow.slice(4)).toFixed(0)} pictures a second and more`);
if (v.gpS !== 2) { console.log(await loop()); await browser.close(); served.close(); process.exit(1); }

const places = [
    ['street', { plX: 404, plZ: 490, yaw: -70, pitch: -8, todH: 10, wet: 0, rain: 0, cloud: 0 }],
    ['evening', { plX: 676, plZ: 300, yaw: 200, pitch: -4, todH: 17.4, wet: 0, rain: 0, cloud: 0 }],
    ['night in the rain', { plX: 300, plZ: 588, yaw: 20, pitch: -6, todH: 22, wet: 1, rain: 0, cloud: 0.8 }],
    ['beach', { plX: 420, plZ: 930, yaw: 60, pitch: -10, todH: 14, wet: 0, rain: 0, cloud: 0.2 }],
    ['far land', { plX: 1800, plZ: 1500, yaw: 130, pitch: -6, todH: 9, wet: 0, rain: 0, cloud: 0 }],
];
/** One picture that the card and the processor both make, from the same moment. */
async function both(place) {
    await set({ ...place, plY: 0, plVX: 0, plVY: 0, plVZ: 0, lvFix: 30, tgX: place.plX, tgZ: place.plZ });
    await page.waitForTimeout(700);
    return page.evaluate(() => new Promise((done, fail) => {
        const { gpu } = window.player.vm;
        const s = gpu.loops[0];
        const old = gpu.compare;
        const to = setTimeout(() => { gpu.compare = old; fail(new Error('no comparison')); }, 30000);
        gpu.compare = function (x) {
            clearTimeout(to);
            gpu.compare = old;
            const n = x.hold.job.total, [{ items }] = [...x.hold.lists.values()];
            const cpu = L('$SCREEN');
            let sum = 0, far = 0;
            const a = Array.from(items.slice(0, n)), b = Array.from({ length: n }, (_, i) => Number(cpu[i]));
            for (let i = 0; i < n; i++) {
                let d = 0;
                for (const k of [0, 8, 16]) { const e = Math.abs(((a[i] >> k) & 255) - ((b[i] >> k) & 255)); sum += e * e; d = Math.max(d, e); }
                if (d > 12) far++;
            }
            old.call(gpu, x);
            done({ w: G('mvW'), h: G('mvH'), a, b, psnr: 10 * Math.log10(65025 / Math.max(1e-9, sum / (3 * n))), far: far / n, different: x.different });
        };
        s.state = 'checking';
    }));
}
if (!flag('speed')) for (const [name, place] of places) {
    const r = await both(place);
    check(r.psnr > 28 && r.far < 0.03, `${name}: ${r.w} x ${r.h}, ${r.psnr.toFixed(1)} dB from the processor's, ${(r.far * 100).toFixed(2)} % of the pixels plainly another colour`);
    if (flag('pics') || r.psnr <= 28 || r.far >= 0.03) for (const [k, x] of [['gpu', r.a], ['cpu', r.b]]) {
        const rgb = Buffer.alloc(r.w * r.h * 3);
        x.forEach((c, i) => { rgb[i * 3] = (c >> 16) & 255; rgb[i * 3 + 1] = (c >> 8) & 255; rgb[i * 3 + 2] = c & 255; });
        writePng(path.join(HERE, 'shots', `gpu_${name.replaceAll(' ', '_')}_${k}.png`), { w: r.w, h: r.h, rgb });
    }
}

// ---- how fast: fixed sizes, then the size the game finds for itself at each quality
async function speed(label) {
    await page.waitForTimeout(600);
    const r = await page.evaluate(() => new Promise((done) => {
        const { gpu } = window.player.vm;
        const s = gpu.loops[0], old = gpu.draw, bring = gpu.atlas.bring;
        const ms = [], up = [], at = [performance.now()], f0 = G('$SCREEN_FRAME');
        gpu.draw = function (...a) { const t = performance.now(); const r = old.apply(gpu, a); ms.push(performance.now() - t); return r; };
        gpu.atlas.bring = function (...a) { const t = performance.now(); const r = bring.apply(this, a); up.push(performance.now() - t); return r; };
        setTimeout(() => {
            gpu.draw = old; gpu.atlas.bring = bring;
            const mid = (x) => [...x].sort((p, q) => p - q)[x.length >> 1] ?? 0;
            done({ w: G('$SCREEN_W'), h: G('$SCREEN_H'), rate: (G('$SCREEN_FRAME') - f0) / ((performance.now() - at[0]) / 1000), draw: mid(ms), up: mid(up), step: G('stepMs'), all: G('mvT') * 1000, state: s.state });
        }, 2500);
    }));
    console.log(`     ${label}: ${r.w} x ${r.h}, ${r.rate.toFixed(0)} pictures a second; a picture ${r.all.toFixed(1)} ms: the world ${r.step.toFixed(1)}, lists to the card ${r.up.toFixed(1)}, card ${(r.draw - r.up).toFixed(1)}, the rest ${(r.all - r.step - r.draw).toFixed(1)} (${r.state})`);
    return r;
}
await set({ ...places[0][1], tgX: 404, tgZ: 490 });
for (const lv of [40, 80, 120]) { await set({ lvFix: lv }); await speed('size ' + lv); }
await set({ lvFix: 0 });
for (let q = 0; q < 4; q++) {
    await set({ qual: q });
    await page.waitForTimeout(2500);
    const r = await speed('quality ' + q);
    if (q === 0) check(r.rate > 50, `at least 50 pictures a second (${r.rate.toFixed(0)})`);
    if (flag('pics')) await page.locator('.ea-player').screenshot({ path: path.join(HERE, 'shots', `gpu_q${q}.png`) });
}
await set({ qual: 0 });
await press('u');
await page.waitForTimeout(800);
const runs = () => page.evaluate(() => [window.player.vm.gpu.loops[0].runs, G('$SCREEN_FRAME')]);
const [r0, f0] = await runs();
await page.waitForTimeout(700);
const [r1, f1] = await runs();
v = await get('gpOn', 'gpS', 'lvNow');
check(v.gpOn === 0 && v.gpS === 0 && r1 === r0 && f1 > f0 + 10, `U again: the processor draws (size ${v.lvNow}; ${f1 - f0} pictures in 0.7 s, ${r1 - r0} of them the card's)`);
check((await page.evaluate(() => window.player.vm.errors.length)) === 0, 'no errors in the work');
await browser.close();
served.close();
console.log(bad ? `${bad} wrong` : 'all right');
process.exit(bad ? 1 : 0);
