// The work in the accelerator's player page (Chromium): it starts, rests, moves, rests again, and
// the keys do what they say. Pictures of the stage go to test/shots/.
//   node test/web.mjs [work.ent] [--mode js|entry] [--headed] [--ext] [--quick]
// --ext: the player of the extension folder (엔트리 가속기/) and not of _work/accel
// --quick: without the long waits (the 1920 x 1080 picture, the other hours)
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { HERE } from './lib.mjs';
import { serveSources } from '../../accel/test/real/mine.mjs';

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); return i < 0 ? def : args.splice(i, 2)[1]; };
const flag = (name) => { const i = args.indexOf('--' + name); if (i < 0) return false; args.splice(i, 1); return true; };
const mode = opt('mode', 'js');
const headed = flag('headed'), ext = flag('ext'), quick = flag('quick');
const work = args[0] ?? path.join(HERE, '..', 'out', 'rt2.ent');
const shots = path.join(HERE, 'shots');
fs.mkdirSync(shots, { recursive: true });

const require = createRequire(path.join(HERE, '../../../entry-vibe-coding/package.json'));
const { chromium } = require('playwright');
function serveDir(root) {
    const types = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json' };
    const server = http.createServer((req, res) => {
        const file = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
        if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
        res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
        fs.createReadStream(file).pipe(res);
    });
    return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ base: `http://127.0.0.1:${server.address().port}`, close: () => server.close() })));
}
const served = ext ? await serveDir(path.join(HERE, '../../../엔트리 가속기')) : await serveSources();
const browser = await chromium.launch({ headless: !headed, args: ['--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const problems = [];
page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/status of 404/.test(m.text())) problems.push('console: ' + m.text().slice(0, 300)); });
let bad = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) bad++; };
const vars = (names) => page.evaluate((names) => {
    const vm = window.player.vm;
    const out = {};
    for (const n of names) { const i = vm.model.globals.findIndex((v) => v.name === n); out[n] = i < 0 ? undefined : vm.globalGet[i](); }
    out.errors = vm.errors.map((e) => e.message);
    out.tps = window.player.stat.tps; out.ms = window.player.stat.ms;
    return out;
}, names);
const state = (name) => `(() => { const vm = window.player.vm; return vm.globalGet[vm.model.globals.findIndex((v) => v.name === '${name}')](); })()`;
const until = (fn, timeout = 120000) => page.waitForFunction(fn, null, { timeout });
const shot = (name) => page.locator('.ea-player').screenshot({ path: path.join(shots, `web_${name}.${mode}.png`) });
const NAMES = ['stW', 'stH', 'stPhase', 'stN', '$SCREEN_W', '$SCREEN_H', 'userD', 'tod', 'resI', 'exact', 'camX', 'camZ', 'yaw', 'hudT'];

try {
    await page.goto(`${served.base}/player.html?${new URLSearchParams({ mode })}`);
    await page.setInputFiles('#file', work);
    await until(() => window.player && window.player.vm && !document.querySelector('.ea-cover button').hidden);
    const ready = await page.evaluate(() => ({ unknown: window.player.vm.unknown.map(([t]) => t), compileMs: window.player.compileMs }));
    check(ready.unknown.length === 0, `the work loads [${mode}], compiled in ${ready.compileMs.toFixed(0)} ms${ready.unknown.length ? ', unknown blocks: ' + ready.unknown.join(',') : ''}`);
    let t0 = Date.now();
    await page.click('.ea-cover button');

    // ---- at rest: the plain picture, then the samples
    await until(`${state('stPhase')} >= 3`);
    let v = await vars(NAMES);
    if (mode === 'entry') {
        // some twenty times slower: what matters is that the page keeps answering and the work says why it is slow
        check(v.errors.length === 0 && v.exact === 1 && String(v.hudT).includes('JS 연산'), `with Entry arithmetic the first picture is whole ${((Date.now() - t0) / 1000).toFixed(1)} s after the start, and the work asks for the other arithmetic`);
        await page.keyboard.down('w');
        await page.waitForTimeout(3000);
        v = await vars(NAMES);
        await page.keyboard.up('w');
        check(v.ms < 40, `moving: pictures of ${v.$SCREEN_W}x${v.$SCREEN_H}, a frame takes ${v.ms.toFixed(1)} ms (${v.tps.toFixed(0)} frames/s): the page keeps answering`);
        await shot('move');
        check(v.errors.length === 0 && problems.length === 0, `no errors${v.errors.length ? ': ' + v.errors.join('; ') : ''}${problems.length ? ' | ' + problems.slice(0, 3).join(' | ') : ''}`);
        await browser.close();
        served.close?.();
        process.exit(bad ? 1 : 0);
    }
    check(v.errors.length === 0 && v.stW === 960 && v.$SCREEN_W === 960, `the first picture: ${v.stW}x${v.stH} whole ${((Date.now() - t0) / 1000).toFixed(1)} s after the start${v.errors.length ? ' | ' + v.errors[0] : ''}`);
    check(v.exact === (mode === 'entry' ? 1 : 0), `the work knows the arithmetic it runs with (exact ${v.exact})`);
    await shot('first');
    t0 = Date.now();
    const n0 = v.stN;
    await page.waitForTimeout(4000);
    v = await vars(NAMES);
    check(v.stN > n0, `samples are added while it rests: ${v.stN - n0} in ${((Date.now() - t0) / 1000).toFixed(1)} s (${v.tps.toFixed(0)} frames/s, ${v.ms.toFixed(1)} ms a frame)`);
    console.log('     ' + String(v.hudT).split('\n')[0]);
    await shot('rest');

    // ---- moving
    const x0 = v.camX, z0 = v.camZ;
    await page.keyboard.down('w');
    await page.waitForTimeout(2500);
    v = await vars(NAMES);
    await shot('move');
    check(Math.hypot(v.camX - x0, v.camZ - z0) > 15 && v.$SCREEN_W < 960, `W moves the eye (${Math.hypot(v.camX - x0, v.camZ - z0).toFixed(0)} m in 2.5 s): pictures of ${v.$SCREEN_W}x${v.$SCREEN_H}, ${v.tps.toFixed(0)} frames/s, ${v.ms.toFixed(1)} ms a frame`);
    console.log('     ' + String(v.hudT).split('\n')[0]);
    await page.keyboard.up('w');
    const yaw0 = v.yaw;
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(500);
    await page.keyboard.up('ArrowRight');
    v = await vars(NAMES);
    check(v.yaw > yaw0 + 10, `the arrow turns the eye (${(v.yaw - yaw0).toFixed(0)} degrees in half a second)`);
    // the mouse, dragged over the stage
    const box = await page.locator('.ea-stage canvas').first().boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 80, box.y + box.height / 2, { steps: 8 });
    await page.mouse.up();
    const yaw1 = (await vars(NAMES)).yaw;
    check(Math.abs(yaw1 - v.yaw) > 3, `dragging turns the eye (${(yaw1 - v.yaw).toFixed(1)} degrees)`);
    await until(`${state('stPhase')} >= 3 && ${state('$SCREEN_W')} === 960`);
    check(true, 'at rest again: the picture is made anew');

    // ---- the keys
    await page.keyboard.press('x'); await page.keyboard.press('x');
    await page.waitForTimeout(150);
    v = await vars(NAMES);
    check(v.userD === 10, `X: more bounces (${v.userD})`);
    await page.keyboard.press('z');
    await page.waitForTimeout(150);
    check((await vars(NAMES)).userD === 9, 'Z: fewer');
    await page.keyboard.press('1');
    await until(`${state('stPhase')} >= 3 && ${state('$SCREEN_W')} === 480`);
    check(true, '1: 480 x 270');
    await page.keyboard.press('c');
    await until(`${state('stPhase')} >= 3`);
    await page.waitForTimeout(1500);
    await shot('view2');
    if (!quick) {
        for (const [key, name, n] of [['t', 'sunset', 1], ['t', 'night', 2]]) {
            await page.keyboard.press(key);
            await page.keyboard.press('2');
            await until(`${state('tod')} === ${n} && ${state('stPhase')} >= 3 && ${state('stN')} >= 4 && ${state('$SCREEN_W')} === 960`);
            await shot(name);
            check(true, `T: ${name}`);
        }
        await page.keyboard.press('t');
        await page.keyboard.press('c');
        t0 = Date.now();
        await page.keyboard.press('4');
        await until(`${state('stPhase')} >= 3 && ${state('$SCREEN_W')} === 1920`, 300000);
        const whole = (Date.now() - t0) / 1000;
        await until(`${state('stN')} >= 2`, 300000);
        v = await vars(NAMES);
        check(v.$SCREEN_H === 1080 && v.errors.length === 0, `4: 1920 x 1080, whole after ${whole.toFixed(1)} s, two samples a pixel after ${((Date.now() - t0) / 1000).toFixed(1)} s`);
        await shot('1080');
    }
    await page.keyboard.press('h');
    await page.waitForTimeout(500);
    v = await vars(NAMES);
    check(!String(v.hudT).includes('WASD'), 'H: the help goes away');
    check(v.errors.length === 0 && problems.length === 0, `no errors${v.errors.length ? ': ' + v.errors.join('; ') : ''}${problems.length ? ' | ' + problems.slice(0, 3).join(' | ') : ''}`);
} finally {
    await browser.close();
    served.close?.();
}
process.exit(bad ? 1 : 0);
