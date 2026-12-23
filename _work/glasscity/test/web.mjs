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
const tip = `(() => { const vm = window.player.vm; return [...vm.listItems(vm.model.lists.findIndex((v) => v.name === 'TIL'))].join(' '); })()`; // the panel's lines
const state = (name) => `(() => { const vm = window.player.vm; return vm.globalGet[vm.model.globals.findIndex((v) => v.name === '${name}')](); })()`;
const said = () => page.evaluate(() => window.player.vm.displayList.filter((x) => x.kind === 'entity' && x.type === 'textBox' && x.visible && String(x.text).trim() !== '').map((x) => String(x.text)));
const until = (fn, timeout = 120000) => page.waitForFunction(fn, null, { timeout });
const shot = (name) => page.locator('.ea-player').screenshot({ path: path.join(shots, `web_${name}.${mode}.png`) });
const NAMES = ['gMode', '$SCREEN_W', '$SCREEN_H', 'userD', 'todH', 'exact', 'plX', 'plZ', 'plCar', 'tgX', 'tgZ', 'yaw', 'tA1', 'tA2', 'tB1', 'tB2', 'tC1', 'tD', 'money', 'lvNow', 'stepMs', '$M_LOCK', 'stW', 'stPhase', 'stN',
    'plY', 'plHP', 'wpn', 'stShots', 'plGnd', 'useI', 'msKind', 'qual', 'rateNow', 'cafT', 'nRm'];

try {
    await page.goto(`${served.base}/player.html?${new URLSearchParams({ mode })}`);
    await page.setInputFiles('#file', work);
    await until(() => window.player && window.player.vm && !document.querySelector('.ea-cover button').hidden);
    const ready = await page.evaluate(() => ({ unknown: window.player.vm.unknown.map(([t]) => t), compileMs: window.player.compileMs }));
    check(ready.unknown.length === 0, `the work loads [${mode}], compiled in ${ready.compileMs.toFixed(0)} ms${ready.unknown.length ? ', unknown blocks: ' + ready.unknown.join(',') : ''}`);
    let t0 = Date.now();
    await page.click('.ea-cover button');

    // ---- the title
    await until(`${tip}.includes('도 시') && ${state('$SCREEN_W')} > 0`);
    let v = await vars(NAMES);
    check(v.errors.length === 0 && v.gMode === 0, `the title shows ${((Date.now() - t0) / 1000).toFixed(1)} s after the start (${v.$SCREEN_W}x${v.$SCREEN_H})${v.errors.length ? ' | ' + v.errors[0] : ''}`);
    check(v.exact === (mode === 'entry' ? 1 : 0), `the work knows the arithmetic it runs with (exact ${v.exact})`);
    await page.waitForTimeout(1500);
    console.log('     the title\'s pictures: ' + (await vars(NAMES)).$SCREEN_W + ' wide');
    await shot('title');
    if (mode === 'entry') check((await page.evaluate(tip)).includes('JS 연산'), 'with Entry arithmetic the title asks for the other arithmetic');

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
    await until(`${state('gMode')} === 2 && ${state('$SCREEN_W')} === 960`, 5000);
    await until(`${state('mpR')} === 540`, 20000);
    await shot('map');
    // (the wheel towards the screen: nearer, and what is under the mouse stays there; a press: the target)
    const at = { x: box.x + box.width * 0.62, y: box.y + box.height * 0.3 };
    await page.mouse.move(at.x, at.y);
    await page.waitForTimeout(150);
    const a0 = await vars(['mpS', 'mpX', 'mpZ', '$M_LOCK']);
    const under = (m) => [m.mpX + 0.12 * 960 * m.mpS, m.mpZ - 0.2 * 540 * m.mpS];
    for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, -100); await page.waitForTimeout(60); }
    await page.waitForTimeout(300);
    const a1 = await vars(['mpS', 'mpX', 'mpZ']), u0 = under(a0), u1 = under(a1);
    check(a0.mpS / a1.mpS > 2 && Math.hypot(u0[0] - u1[0], u0[1] - u1[1]) < 12, `the wheel enlarges the map ${(a0.mpS / a1.mpS).toFixed(2)} times about the mouse (off by ${Math.hypot(u0[0] - u1[0], u0[1] - u1[1]).toFixed(1)} m)`);
    await page.mouse.down(); await page.waitForTimeout(60); await page.mouse.up(); await page.waitForTimeout(400);
    const tg = await vars(['tgO', 'tgtX', 'tgtZ', 'nvLen', 'nNv']);
    check(tg.tgO === 1 && Math.hypot(tg.tgtX - u1[0], tg.tgtZ - u1[1]) < 12 && tg.nNv > 5, `a press sets the target, ${Math.round(tg.nvLen)} m along the road`);
    await page.mouse.down(); for (let i = 1; i <= 8; i++) { await page.mouse.move(at.x - i * 12, at.y + i * 4); await page.waitForTimeout(20); } await page.mouse.up(); await page.waitForTimeout(150);
    const m2 = await vars(['mpX', 'mpZ', 'tgO']);
    check(m2.mpX > a1.mpX + 20 && m2.mpZ < a1.mpZ - 5 && m2.tgO === 1, 'dragged with the mouse, the map moves');
    await until(`${state('mpR')} === 540`, 20000);
    await shot('map_near');
    await page.keyboard.press('m');
    await until(`${state('gMode')} === 1`, 5000);
    await page.keyboard.press('h');
    await page.waitForTimeout(500);
    v = await vars(NAMES);
    check((await page.evaluate(tip)).includes('조작') && (await said()).some((t) => t.includes('조작')), `H: the help (${(await said()).length} lines of text on the stage)`);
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

    // ---- v0.2: out of the car; the corner shop; a jump; the gun shop and a shot; the lift and the helicopter
    await page.keyboard.down('s');
    await page.waitForTimeout(2500);
    await page.keyboard.up('s');
    await page.keyboard.down(' ');
    await page.waitForTimeout(1200);
    await page.keyboard.up(' ');
    await page.keyboard.press('f');
    await until(`${state('plCar')} === 0`, 5000);
    await setVars({ plX: 411.6, plY: 0.08, plZ: 496.4, plVX: 0, plVZ: 0, plHP: 40, yaw: 200, pitch: -8 });
    await until(`${state('useI')} > 0`, 5000);
    await page.waitForTimeout(600);
    v = await vars(NAMES);
    check(String(v.tB1).includes('도시락'), `in the corner shop the bottom line says "${String(v.tB1).trim()}" (pictures of ${v.$SCREEN_W}x${v.$SCREEN_H}, ${v.ms.toFixed(1)} ms a frame)`);
    await shot('store');
    const m0 = v.money;
    await page.keyboard.press('f');
    await page.waitForTimeout(500);
    v = await vars(NAMES);
    check(v.plHP > 80 && v.money === m0 - 40, `F at the counter: lunch (health ${Math.round(v.plHP)}, money ${v.money})`);
    await setVars({ plX: 404, plY: 0, plZ: 490.5 });
    await page.waitForTimeout(300);
    await page.keyboard.down(' ');
    let top = 0;
    for (let i = 0; i < 12; i++) { await page.waitForTimeout(50); top = Math.max(top, (await vars(['plY'])).plY); }
    await page.keyboard.up(' ');
    check(top > 0.5, `Space jumps (${top.toFixed(2)} m up)`);
    await setVars({ plX: 428.7, plY: 0.08, plZ: 499, money: 3000 });
    await until(`${state('useI')} > 0`, 5000);
    await page.keyboard.press('1');
    await until(`${state('wpn')} === 1`, 5000);
    await setVars({ plX: 404, plY: 0, plZ: 490.5, yaw: -60, pitch: -6 });
    await page.waitForTimeout(600);
    await page.keyboard.down('e');
    await page.waitForTimeout(500);
    await page.keyboard.up('e');
    v = await vars(NAMES);
    check(v.stShots >= 1 && String(v.tA2).includes('권총'), `a pistol bought and fired with E (${v.stShots} shots; "${String(v.tA2).trim()}")`);
    await shot('gun');
    // (the mouse's buttons: the right one aims)
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down({ button: 'right' });
    await page.waitForTimeout(500);
    const aimOn = await page.evaluate(state('aimOn'));
    await page.mouse.up({ button: 'right' });
    check(aimOn === 1, `the right button aims (aimOn ${aimOn})`);
    await page.keyboard.press('1');
    await setVars({ plX: 445.5, plY: 0.08, plZ: 520.2, useT: 0 });
    await until(`${state('useI')} > 0`, 5000);
    await page.keyboard.press('f');
    await until(`${state('plY')} > 90`, 5000);
    const hx = await listItem('IX', 110), hz = await listItem('IZ', 110), hy = await listItem('VY', 110), hcs = await listItem('ICS', 110), hsn = await listItem('ISN', 110);
    await setVars({ plX: hx + hsn * 1.7, plY: hy, plZ: hz - hcs * 1.7, useT: 0, yaw: 150, pitch: -14 });
    await page.waitForTimeout(600);
    v = await vars(NAMES);
    check(String(v.tB1).includes('헬리콥터'), `on the tower's roof (${Math.round(v.plY)} m) the bottom line says "${String(v.tB1).trim()}"`);
    await shot('helipad');
    await page.keyboard.press('f');
    await until(`${state('plCar')} === 111`, 5000);
    await page.keyboard.down(' ');
    await page.keyboard.down('w');
    await page.waitForTimeout(4000);
    await page.keyboard.up(' ');
    await page.keyboard.up('w');
    const hy1 = await listItem('VY', 110);
    v = await vars(NAMES);
    check(hy1 > hy + 10 && String(v.tD).includes('높이'), `the helicopter flies: ${String(v.tD).trim()} (pictures of ${v.$SCREEN_W}x${v.$SCREEN_H}, ${v.tps.toFixed(0)} frames/s, ${v.ms.toFixed(1)} ms a frame)`);
    await shot('heli');
    await page.keyboard.press('f');
    await until(`${state('plCar')} === 0`, 5000);

    // ---- a room in one of the town's own houses: a café (found by its counter), and its coffee
    const cafe = await page.evaluate(() => {
        const vm = window.player.vm, L = (n) => vm.lists[vm.model.lists.findIndex((v) => v.name === n)];
        const UK = L('UK'), UX = L('UX'), UZ = L('UZ');
        const i = UK.indexOf(10);
        return { n: UK.length, x: UX[i], z: UZ[i] };
    });
    await setVars({ plX: cafe.x, plY: 0.08, plZ: cafe.z, plVX: 0, plVZ: 0, plVY: 0, plGnd: 1, useT: 0, money: 500, pitch: -6 });
    await until(`${state('useI')} > 0`, 5000);
    await page.waitForTimeout(600);
    v = await vars(NAMES);
    check(v.nRm >= 80 && String(v.tB1).includes('커피'), `${v.nRm} rooms in the town's houses; in a café the bottom line says "${String(v.tB1).trim()}"`);
    await page.keyboard.press('f');
    await page.waitForTimeout(500);
    v = await vars(NAMES);
    check(v.cafT > 80 && v.money === 475, `a coffee (works for ${Math.round(v.cafT)} s, money ${v.money})`);
    await shot('cafe');

    // ---- v0.3: a floor by the lift's menu, the rifle's glass, the beach and its sea, the road over the canal
    const lobby = await page.evaluate(() => {
        const vm = window.player.vm, L = (n) => vm.lists[vm.model.lists.findIndex((v) => v.name === n)];
        const UK = L('UK'), UX = L('UX'), UY = L('UY'), UZ = L('UZ'), UB = L('UB');
        for (let i = 0; i < UK.length; i++) if (UK[i] === 15 && UB[i] === 1) return { x: UX[i], y: UY[i], z: UZ[i] };
        return null;
    });
    await setVars({ plX: lobby.x, plY: lobby.y, plZ: lobby.z, plVX: 0, plVZ: 0, plVY: 0, plGnd: 1, useT: 0, pitch: -6 });
    await until(`${state('useI')} > 0`, 5000);
    await page.keyboard.press('f');
    await until(`${state('lfOn')} === 1`, 5000);
    await page.waitForTimeout(400);
    v = await vars([...NAMES, 'lfSel', 'lfOn']);
    check(String(v.tB1).includes('승강기') && String(v.tB1).includes('층'), `the lift's menu: "${String(v.tB1).trim()}"`);
    for (let i = 0; i < 3; i++) { await page.keyboard.press('w'); await page.waitForTimeout(200); }
    await page.keyboard.press('f');
    await until(`${state('flB')} > 0 && ${state('lfOn')} === 0`, 5000);
    await page.waitForTimeout(800);
    v = await vars([...NAMES, 'flN', 'flKind', 'dynN']);
    check(v.plY > 8 && v.flN >= 3 && v.dynN > 10, `F: on floor ${v.flN} (${v.plY.toFixed(1)} m up, ${v.dynN} things put there; pictures of ${v.$SCREEN_W}x${v.$SCREEN_H}, ${v.ms.toFixed(1)} ms a frame)`);
    await shot('floor');
    // (the rifle from the tower's roof: the right button looks through its glass, C changes its power)
    await page.evaluate(() => {
        const vm = window.player.vm, L = (n) => vm.lists[vm.model.lists.findIndex((v) => v.name === n)];
        L('WOWN')[3] = 1; L('WAMMO')[3] = 10;
    });
    await setVars({ plX: 439.2, plY: 96, plZ: 500, plVX: 0, plVZ: 0, plVY: 0, plGnd: 1, yaw: 183, pitch: -17.5 });
    await page.keyboard.press('5');
    await until(`${state('wpn')} === 4`, 5000);
    await page.keyboard.down('q');
    await until(`${state('scOn')} === 1`, 5000);
    await page.waitForTimeout(1200);
    v = await vars([...NAMES, 'scOn', 'scZ', 'tanH']);
    const tan1 = v.tanH;
    await shot('scope');
    await page.keyboard.press('c');
    await page.waitForTimeout(1200);
    v = await vars([...NAMES, 'scOn', 'scZ', 'tanH']);
    check(v.scOn === 1 && tan1 < 0.3 && v.tanH < tan1 * 0.6, `through the rifle's glass: the picture's half width ${tan1.toFixed(3)}, after C ${v.tanH.toFixed(3)} (pictures of ${v.$SCREEN_W}x${v.$SCREEN_H}, ${v.ms.toFixed(1)} ms a frame)`);
    const shots0 = v.stShots;
    await page.keyboard.down('e');
    await page.waitForTimeout(400);
    await page.keyboard.up('e');
    await page.waitForTimeout(400);
    v = await vars(NAMES);
    check(v.stShots === shots0 + 1, `a shot with the rifle (${v.stShots - shots0})`);
    await page.keyboard.up('q');
    await page.keyboard.press('1');
    // (the beach: sand, then wading deeper)
    await setVars({ plX: 452, plY: 0, plZ: 888, plVX: 0, plVZ: 0, plVY: 0, plGnd: 1, yaw: 60, pitch: -6 });
    await page.waitForTimeout(1500);
    v = await vars(NAMES);
    console.log(`     the beach: pictures of ${v.$SCREEN_W}x${v.$SCREEN_H}, ${v.ms.toFixed(1)} ms a frame`);
    await shot('beach');
    await setVars({ plX: 440, plY: 0, plZ: 934, plVX: 0, plVZ: 0, yaw: 90, pitch: -6 });
    await page.waitForTimeout(300);
    await page.keyboard.down('w');
    await page.waitForTimeout(4000);
    await page.keyboard.up('w');
    v = await vars([...NAMES, 'plSw']);
    check(v.plY < -0.25 && v.plY > -1.2 && v.plSw === 0, `walking into the sea: ${(-v.plY).toFixed(2)} m deep at z ${v.plZ.toFixed(1)}`);
    await shot('sea');
    await page.keyboard.down('w'); await page.keyboard.down('Shift');
    await until(`${state('plSw')} === 1`, 15000);
    await page.keyboard.up('w'); await page.keyboard.up('Shift');
    v = await vars([...NAMES, 'plSw']);
    check(v.plSw === 1 && Math.abs(v.plY + 1.25) < 0.01, `then swimming (z ${v.plZ.toFixed(1)})`);
    // (into the car, up the road over the canal)
    await setVars({ plX: 404, plY: 0, plZ: 490.5, plVX: 0, plVZ: 0, plSw: 0 });
    await page.waitForTimeout(500);
    const c1x = await listItem('IX', 0), c1z = await listItem('IZ', 0), c1cs = await listItem('ICS', 0), c1sn = await listItem('ISN', 0);
    await setVars({ plX: c1x + c1sn * 1.9, plZ: c1z - c1cs * 1.9, useT: 0 });
    await page.waitForTimeout(700);
    await page.keyboard.press('f');
    await until(`${state('plCar')} === 1`, 5000);
    await page.evaluate(() => {
        const vm = window.player.vm, L = (n) => vm.lists[vm.model.lists.findIndex((v) => v.name === n)];
        L('IX')[0] = 669.8; L('IZ')[0] = 200; L('VYAW')[0] = 90; L('ICS')[0] = 0; L('ISN')[0] = 1; L('VVX')[0] = 0; L('VVZ')[0] = 0; L('VSP')[0] = 0; L('VY')[0] = 0;
    });
    await setVars({ yaw: 90 });
    await page.keyboard.down('w');
    let topY = 0;
    for (let i = 0; i < 40; i++) { await page.waitForTimeout(150); topY = Math.max(topY, await listItem('VY', 0)); if (topY > 6.15) break; }
    await page.waitForTimeout(600);
    await page.keyboard.up('w');
    await shot('over');
    v = await vars(NAMES);
    // (it rides on springs since v0.4: over the crest it comes up a little)
    check(topY > 6.15 && topY < 6.6, `the car climbs the road over the canal: ${topY.toFixed(2)} m up (pictures of ${v.$SCREEN_W}x${v.$SCREEN_H}, ${v.ms.toFixed(1)} ms a frame)`);
    await page.keyboard.down(' ');
    await until(`Math.abs(${state('tgSp')}) < 3`, 8000);
    await page.keyboard.up(' ');
    await page.keyboard.press('f');
    await until(`${state('plCar')} === 0`, 5000);
    v = await vars(NAMES);
    check(v.plY > 6, `out of the car up there: ${v.plY.toFixed(1)} m`);

    // ---- v0.4: a leap in the stunt ground, tyres knocked over, an aeroplane taking off
    // (the car 1 is brought to him; he gets in)
    const bring = async (c, x, y, z, yaw) => {
        await setVars({ plX: x + Math.sin(yaw * Math.PI / 180) * 1.8, plZ: z - Math.cos(yaw * Math.PI / 180) * 1.8, plY: y + 0.2, plVX: 0, plVZ: 0, plVY: 0, plGnd: 1, tgX: x, tgZ: z, yaw, pitch: -6, useT: 0 });
        await page.evaluate(([c, x, y, z, yaw]) => {
            const vm = window.player.vm, L = (n) => vm.lists[vm.model.lists.findIndex((v) => v.name === n)], i = c - 1;
            for (const [n, v] of Object.entries({ IX: x, IY: y, VY: y, IZ: z, VYAW: yaw, ICS: Math.cos(yaw * Math.PI / 180), ISN: Math.sin(yaw * Math.PI / 180), VVX: 0, VVY: 0, VVZ: 0, VSP: 0, WX: 0, WY: 0, WZ: 0, LYW: 9999, VAW: 1, BON: 0, ITL: 0, VHP: 100 })) L(n)[i] = v;
        }, [c, x, y, z, yaw]);
        await page.waitForTimeout(900);
        await page.keyboard.press('f');
        await until(`${state('plCar')} === ${c}`, 5000);
    };
    const push = (c, v) => page.evaluate(([c, v]) => { const vm = window.player.vm, L = (n) => vm.lists[vm.model.lists.findIndex((q) => q.name === n)], i = c - 1; L('VVX')[i] = L('ICS')[i] * v; L('VVZ')[i] = L('ISN')[i] * v; }, [c, v]);
    await bring(1, 1195, 3.1, 1108.5, 0);
    await push(1, 30);
    await page.keyboard.down('w');
    let high = 0;
    for (let i = 0; i < 25; i++) { await page.waitForTimeout(100); high = Math.max(high, await listItem('IY', 0)); if (i === 11) await shot('leap'); }
    await page.keyboard.up('w');
    check(high > 8, `the car leaps off the ramp: ${(high - 3).toFixed(1)} m high`);
    await page.keyboard.down(' '); await until(`Math.abs(${state('tgSp')}) < 1`, 8000); await page.keyboard.up(' ');
    await page.keyboard.press('f'); await until(`${state('plCar')} === 0`, 5000);
    await bring(1, 1395, 5.1, 1160, 0);
    const loose0 = await page.evaluate(`${state('stProp')}`);
    await push(1, 24);
    await page.waitForTimeout(1300);
    await shot('tyres');
    v = await vars(NAMES);
    const loose = await page.evaluate(`${state('stProp')}`) - loose0;
    check(loose > 5, `${loose} tyres knocked over (${v.ms.toFixed(1)} ms a frame)`);
    await page.keyboard.down(' '); await until(`Math.abs(${state('tgSp')}) < 1`, 8000); await page.keyboard.up(' ');
    await page.keyboard.press('f'); await until(`${state('plCar')} === 0`, 5000);
    await bring(116, 2080, 3.1, 860, -90);
    await page.keyboard.down('w');
    await page.waitForTimeout(6000);
    await page.keyboard.down(' ');
    await page.waitForTimeout(4000);
    await shot('plane');
    await page.keyboard.up(' '); await page.keyboard.up('w');
    const py = await listItem('IY', 115);
    v = await vars(NAMES);
    check(py > 15, `the aeroplane is ${(py - 3).toFixed(0)} m up after 10 s (pictures of ${v.$SCREEN_W}x${v.$SCREEN_H}, ${v.ms.toFixed(1)} ms a frame)`);
    await page.keyboard.press('f'); await until(`${state('plCar')} === 0`, 5000);

    await setVars({ plX: 404, plY: 0, plZ: 490.5, plVX: 0, plVZ: 0, plVY: 0, plGnd: 1, yaw: 0, pitch: -8 });
    await page.waitForTimeout(800);

    // ---- the god: up, over the town, down a column of light
    await page.keyboard.press('o');
    await page.waitForTimeout(300);
    await shot('god');
    await page.keyboard.press(' '); await page.waitForTimeout(150);
    await page.keyboard.down(' '); await page.waitForTimeout(1500); await page.keyboard.up(' ');
    await page.keyboard.down('w'); await page.waitForTimeout(1500);
    v = await vars([...NAMES, 'god', 'gFly', 'plVX', 'plVZ']);
    check(v.god === 1 && v.gFly === 1 && v.plY > 20 && Math.hypot(v.plVX, v.plVZ) > 30, `the god flies: ${Math.round(v.plY)} m up, ${Math.round(Math.hypot(v.plVX, v.plVZ))} m/s; pictures of ${v.$SCREEN_W}x${v.$SCREEN_H}, ${v.rateNow.toFixed(0)} a second`);
    await shot('god_fly');
    await page.keyboard.up('w');
    const booms = (await vars(['stBoom'])).stBoom;
    await setVars({ pitch: -40, wpn: 0 }); await page.keyboard.down('e'); await page.waitForTimeout(700); await page.keyboard.up('e');
    v = await vars(['stBoom', 'plHP', 'heat']);
    check(v.stBoom > booms && v.plHP === 100 && v.heat === 0, `E: ${v.stBoom - booms} strikes, nobody comes`);
    await page.keyboard.press('o'); await page.waitForTimeout(200);
    await setVars({ plX: 404, plY: 0, plZ: 490.5, plVX: 0, plVZ: 0, plVY: 0, plGnd: 1, plHP: 100, yaw: 0, pitch: -8 });
    await page.waitForTimeout(800);
    v = await vars(NAMES);

    // ---- finer pictures: L twice (a picture in four frames), K back
    const w0 = v.$SCREEN_W;
    await page.keyboard.press('l');
    await page.waitForTimeout(1500);
    await page.keyboard.press('l');
    await page.waitForTimeout(3500);
    v = await vars(NAMES);
    check(v.qual === 2 && v.$SCREEN_W > w0 * 1.6 && v.rateNow < 22 && v.rateNow > 10, `L L: pictures of ${v.$SCREEN_W}x${v.$SCREEN_H} (were ${w0} wide), ${v.rateNow.toFixed(1)} a second, ${v.tps.toFixed(0)} frames/s, ${v.ms.toFixed(1)} ms a frame`);
    await shot('fine');
    // (the world keeps its pace: he walks as far in two seconds as he would)
    const px0 = v.plX, pz0 = v.plZ;
    await setVars({ plX: 404, plY: 0, plZ: 490.5, yaw: 0, pitch: -8 });
    await page.waitForTimeout(600);
    await page.keyboard.down('w');
    await page.waitForTimeout(2000);
    await page.keyboard.up('w');
    v = await vars(NAMES);
    check(Math.abs(Math.hypot(v.plX - 404, v.plZ - 490.5) - 5.2) < 1.3, `walking with fine pictures: ${Math.hypot(v.plX - 404, v.plZ - 490.5).toFixed(1)} m in 2 s (2.6 m/s)`);
    await page.keyboard.press('l');
    await page.waitForTimeout(4000);
    v = await vars(NAMES);
    check(v.qual === 3 && v.$SCREEN_W >= 880, `L again: ${v.$SCREEN_W}x${v.$SCREEN_H}, ${v.rateNow.toFixed(1)} pictures a second`);
    await shot('finest');
    for (let i = 0; i < 3; i++) { await page.keyboard.press('k'); await page.waitForTimeout(250); }
    await page.waitForTimeout(1500);
    v = await vars(NAMES);
    check(v.qual === 0 && v.$SCREEN_W < 720 && v.rateNow > 45, `K K K: back to ${v.$SCREEN_W}x${v.$SCREEN_H}, ${v.rateNow.toFixed(0)} pictures a second`);
    check(v.errors.length === 0 && problems.length === 0, `no errors${v.errors.length ? ': ' + v.errors.join('; ') : ''}${problems.length ? ' | ' + problems.slice(0, 3).join(' | ') : ''}`);
} finally {
    await browser.close();
    served.close?.();
}
process.exit(bad ? 1 : 0);
