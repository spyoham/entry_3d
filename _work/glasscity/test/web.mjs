// The game in the accelerator's player page (Chromium): the title, the start, walking, getting
// into the car, driving, the map, the photo mode; the lines of text are where they belong.
// Pictures of the stage go to test/shots/.
//   node test/web.mjs [work.ent] [--mode js|entry] [--headed] [--ext]
// --ext: the player of the extension folder (엔트리 가속기/) and not of _work/accel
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
const headed = flag('headed'), ext = flag('ext');
const work = args[0] ?? path.join(HERE, '..', 'out', 'city.ent');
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
const setVars = (o) => page.evaluate((o) => {
    const vm = window.player.vm;
    for (const [n, v] of Object.entries(o)) vm.globalSet[vm.model.globals.findIndex((g) => g.name === n)](v);
}, o);
const listItem = (name, i) => page.evaluate(([name, i]) => { const vm = window.player.vm; return vm.lists[vm.model.lists.findIndex((v) => v.name === name)][i]; }, [name, i]);
const state = (name) => `(() => { const vm = window.player.vm; return vm.globalGet[vm.model.globals.findIndex((v) => v.name === '${name}')](); })()`;
const until = (fn, timeout = 120000) => page.waitForFunction(fn, null, { timeout });
const shot = (name) => page.locator('.ea-player').screenshot({ path: path.join(shots, `web_${name}.${mode}.png`) });
const NAMES = ['gMode', '$SCREEN_W', '$SCREEN_H', 'userD', 'todH', 'exact', 'plX', 'plZ', 'plCar', 'tgX', 'tgZ', 'yaw', 'tA1', 'tA2', 'tB1', 'tB2', 'tC1', 'tD', 'tipT', 'money', 'lvNow', 'stepMs', '$M_LOCK', 'stW', 'stPhase', 'stN'];

try {
    await page.goto(`${served.base}/player.html?${new URLSearchParams({ mode })}`);
    await page.setInputFiles('#file', work);
    await until(() => window.player && window.player.vm && !document.querySelector('.ea-cover button').hidden);
    const ready = await page.evaluate(() => ({ unknown: window.player.vm.unknown.map(([t]) => t), compileMs: window.player.compileMs }));
    check(ready.unknown.length === 0, `the work loads [${mode}], compiled in ${ready.compileMs.toFixed(0)} ms${ready.unknown.length ? ', unknown blocks: ' + ready.unknown.join(',') : ''}`);
    let t0 = Date.now();
    await page.click('.ea-cover button');

    // ---- the title
    await until(`String(${state('tipT')}).includes('도 시') && ${state('$SCREEN_W')} > 0`);
    let v = await vars(NAMES);
    check(v.errors.length === 0 && v.gMode === 0, `the title shows ${((Date.now() - t0) / 1000).toFixed(1)} s after the start (${v.$SCREEN_W}x${v.$SCREEN_H})${v.errors.length ? ' | ' + v.errors[0] : ''}`);
    check(v.exact === (mode === 'entry' ? 1 : 0), `the work knows the arithmetic it runs with (exact ${v.exact})`);
    await page.waitForTimeout(1500);
    console.log('     the title\'s pictures: ' + (await vars(NAMES)).$SCREEN_W + ' wide');
    await shot('title');
    if (mode === 'entry') check(String(v.tipT).includes('JS 연산'), 'with Entry arithmetic the title asks for the other arithmetic');

    // ---- the game begins
    await page.keyboard.press('Enter');
    await until(`${state('gMode')} === 1`);
    await page.waitForTimeout(mode === 'entry' ? 6000 : 2500);
    v = await vars(NAMES);
    check(String(v.tA1).includes('₩') && String(v.tA2).includes('체력'), `in the game: "${String(v.tA1).trim()}" / "${String(v.tA2).trim()}"`);
    check(v.ms < 40, `pictures of ${v.$SCREEN_W}x${v.$SCREEN_H}, a frame takes ${v.ms.toFixed(1)} ms (${v.tps.toFixed(0)} frames/s), the world's step ${Number(v.stepMs).toFixed(2)} ms`);
    await shot('start');
    if (mode === 'entry') {
        check(v.errors.length === 0 && problems.length === 0, `no errors${v.errors.length ? ': ' + v.errors.join('; ') : ''}${problems.length ? ' | ' + problems.slice(0, 3).join(' | ') : ''}`);
        await browser.close();
        served.close?.();
        process.exit(bad ? 1 : 0);
    }

    // ---- walking, looking around
    const x0 = v.plX, z0 = v.plZ;
    await page.keyboard.down('w');
    await page.waitForTimeout(1500);
    await page.keyboard.up('w');
    v = await vars(NAMES);
    check(Math.hypot(v.plX - x0, v.plZ - z0) > 2, `W walks (${Math.hypot(v.plX - x0, v.plZ - z0).toFixed(1)} m in 1.5 s)`);
    const yaw0 = v.yaw;
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(500);
    await page.keyboard.up('ArrowRight');
    v = await vars(NAMES);
    check(Math.abs(v.yaw - yaw0) > 10, `the arrow turns the eye (${(v.yaw - yaw0).toFixed(0)} degrees in half a second)`);
    const box = await page.locator('.ea-stage canvas').first().boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 80, box.y + box.height / 2, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(200);
    const yaw1 = (await vars(NAMES)).yaw;
    check(Math.abs(yaw1 - v.yaw) > 3, `the mouse turns the eye (${(yaw1 - v.yaw).toFixed(1)} degrees)`);
    await shot('walk');

    // ---- into the car, and off
    const cx = await listItem('IX', 0), cz = await listItem('IZ', 0), cs = await listItem('ICS', 0), sn = await listItem('ISN', 0);
    await setVars({ plX: cx + sn * 1.9, plZ: cz - cs * 1.9 });
    await page.waitForTimeout(500);
    v = await vars(NAMES);
    check(String(v.tB1).includes('F:'), `beside the car the bottom line says "${String(v.tB1).trim()}"`);
    await shot('atcar');
    await page.keyboard.press('f');
    await until(`${state('plCar')} === 1`, 5000);
    await page.keyboard.down('w');
    await page.waitForTimeout(3500);
    v = await vars(NAMES);
    await shot('drive');
    check(String(v.tD).includes('km/h') && Math.hypot(v.tgX - cx, v.tgZ - cz) > 8, `driving: ${String(v.tD).trim()}, ${Math.hypot(v.tgX - cx, v.tgZ - cz).toFixed(0)} m in 3.5 s; pictures of ${v.$SCREEN_W}x${v.$SCREEN_H}, ${v.tps.toFixed(0)} frames/s, ${v.ms.toFixed(1)} ms a frame`);
    await page.keyboard.up('w');
    await page.keyboard.press('v');
    await page.waitForTimeout(900);
    await shot('far');
    await page.keyboard.press('v');
    await page.waitForTimeout(900);
    await shot('roof');
    await page.keyboard.press('v');

    // ---- night, rain
    await setVars({ tFix: 1, todH: 21.5 });
    await page.waitForTimeout(1500);
    await shot('night');
    await setVars({ todH: 14, wxFix: 1, cloud: 1, rain: 1, wet: 1 });
    await page.waitForTimeout(1500);
    await shot('rain');
    await setVars({ wxFix: 0, cloud: 0, rain: 0, wet: 0.2, tFix: 0 });

    // ---- the map, the help, the photo mode
    await page.keyboard.press('m');
    await until(`${state('gMode')} === 2 && ${state('$SCREEN_W')} === 480`, 5000);
    await page.waitForTimeout(400);
    await shot('map');
    await page.keyboard.press('m');
    await until(`${state('gMode')} === 1`, 5000);
    await page.keyboard.press('h');
    await page.waitForTimeout(500);
    v = await vars(NAMES);
    check(String(v.tipT).includes('조작'), 'H: the help');
    await shot('help');
    await page.keyboard.press('h');
    await page.keyboard.press('p');
    await until(`${state('gMode')} === 3 && ${state('stPhase')} >= 3 && ${state('stN')} >= 3`, 120000);
    v = await vars(NAMES);
    check(v.$SCREEN_W === 960, `P: the photo mode, ${v.$SCREEN_W}x${v.$SCREEN_H}, ${v.stN} samples a pixel`);
    await shot('photo');
    await page.keyboard.press('p');
    await until(`${state('gMode')} === 1`, 5000);
    await page.waitForTimeout(800);
    v = await vars(NAMES);
    check(v.$SCREEN_W < 960, `back in the game (${v.$SCREEN_W}x${v.$SCREEN_H})`);
    check(v.errors.length === 0 && problems.length === 0, `no errors${v.errors.length ? ': ' + v.errors.join('; ') : ''}${problems.length ? ' | ' + problems.slice(0, 3).join(' | ') : ''}`);
} finally {
    await browser.close();
    served.close?.();
}
process.exit(bad ? 1 : 0);
