// The work in the accelerator's player page (Chromium): the sample plays, a file is taken,
// the screen holds what libjpeg decodes. Pictures of the stage go to test/shots/.
//   node test/web.mjs [work.ent] [--mode js|entry] [--headed] [--seconds 6] [--file a.jpg] [--film a.mjpeg] [--turbo]
//                     [--ext]   the player of the extension folder (엔트리 가속기/) and not of _work/accel
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { HERE, DATA, reference } from './lib.mjs';
import { serveSources } from '../../accel/test/real/mine.mjs';

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); return i < 0 ? def : args.splice(i, 2)[1]; };
const flag = (name) => { const i = args.indexOf('--' + name); if (i < 0) return false; args.splice(i, 1); return true; };
const mode = opt('mode', 'entry');
const seconds = Number(opt('seconds', 6));
const still = opt('file', path.join(DATA, 'a420_q2.jpg'));
const film = opt('film', path.join(DATA, 'sample.mjpeg'));
const headed = flag('headed');
const turbo = flag('turbo');
const ext = flag('ext');
const work = args[0] ?? path.join(HERE, '..', 'jpeg.ent');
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
const browser = await chromium.launch({ headless: !headed, args: ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const problems = [];
page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
// (a headed browser asks for the page's icon, which is not there)
page.on('console', (m) => { if (m.type() === 'error' && !/status of 404/.test(m.text())) problems.push('console: ' + m.text().slice(0, 300)); });
let bad = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) bad++; };

/** The work's variables by name. */
const vars = (names) => page.evaluate((names) => {
    const vm = window.player.vm;
    const out = {};
    for (const n of names) { const i = vm.model.globals.findIndex((v) => v.name === n); out[n] = i < 0 ? undefined : vm.globalGet[i](); }
    out.errors = vm.errors.map((e) => e.message);
    return out;
}, names);
const until = (fn, arg, timeout = 60000) => page.waitForFunction(fn, arg, { timeout });
const state = (name) => `(() => { const vm = window.player.vm; return vm.globalGet[vm.model.globals.findIndex((v) => v.name === '${name}')](); })()`;

try {
    await page.goto(`${served.base}/player.html?${new URLSearchParams({ mode, ...(turbo ? { turbo: '1' } : {}) })}`);
    await page.setInputFiles('#file', work);
    await until(() => window.player && window.player.vm && !document.querySelector('.ea-cover button').hidden, null, 120000);
    const ready = await page.evaluate(() => ({ unknown: window.player.vm.unknown.map(([t]) => t), compileMs: window.player.compileMs }));
    check(ready.unknown.length === 0, `the work loads [${mode}], compiled in ${ready.compileMs.toFixed(0)} ms${ready.unknown.length ? ', unknown blocks: ' + ready.unknown.join(',') : ''}`);
    const t0 = Date.now();
    await page.click('.ea-cover button');
    await until(`${state('uPhase')} === 1 && ${state('uIdx')} > 0`);
    console.log(`     the sample is on the screen ${((Date.now() - t0) / 1000).toFixed(1)} s after the start`);

    // ---- the sample plays
    await page.waitForTimeout(seconds * 1000);
    let v = await vars(['uFps', 'uMs', 'uIdx', 'uCount', 'uStill', 'uErr', 'jW', 'jH', 'jMode']);
    const stat = await page.evaluate(() => ({ tps: window.player.stat.tps, ms: window.player.stat.ms, screen: { w: window.player.vm.screen.w, h: window.player.vm.screen.h }, canvas: [window.player.canvas.width, window.player.canvas.height] }));
    check(v.errors.length === 0 && v.uErr === 0 && v.uCount === 30 && v.uStill === 0, `the sample plays: ${v.jW}x${v.jH}, ${v.uCount} pictures, ${Number(v.uFps).toFixed(1)} a second, ${v.uMs} ms a picture (stage ${stat.tps.toFixed(0)} frames/s, canvas ${stat.canvas.join('x')})${v.errors.length ? ' | ' + v.errors[0] : ''}`);
    check(stat.screen.w === 1920 && stat.screen.h === 1080, `the runner shows a screen of ${stat.screen.w}x${stat.screen.h}`);
    await page.locator('.ea-player').screenshot({ path: path.join(shots, `sample.${mode}.png`) });

    // as many as can be: the speed of the decoder itself
    for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowUp');
    await page.waitForTimeout(4000);
    v = await vars(['uFps', 'uMs', 'uCapI']);
    console.log(`     with no limit: ${Number(v.uFps).toFixed(1)} pictures a second, ${v.uMs} ms a picture`);

    // ---- a photograph from the viewer
    const picker = page.locator('.ea-stage input[type=file]');
    check(await picker.count() === 1, 'the stage has a file input');
    await picker.setInputFiles(still);
    await until(`${state('uSeen')} === 1 && ${state('uPhase')} === 1`);
    await page.waitForTimeout(300);
    v = await vars(['uStill', 'uErr', 'uCount', 'jW', 'jH', 'uName', 'uMs', 'uWarn']);
    const ref = reference(still);
    const diff = await page.evaluate(() => Array.from(new Uint8Array(window.player.vm.screen.pixels.buffer)));
    let wrong = 0;
    for (let i = 0; i < ref.w * ref.h; i++) {
        if (diff[i * 4] !== ref.rgb[i * 3 + 2] || diff[i * 4 + 1] !== ref.rgb[i * 3 + 1] || diff[i * 4 + 2] !== ref.rgb[i * 3]) wrong++;
    }
    check(v.uStill === 1 && v.uErr === 0 && v.jW === ref.w && v.jH === ref.h && wrong === 0, `a photograph: ${v.uName}, ${v.jW}x${v.jH}, ${v.uMs} ms, ${wrong} pixels differ from libjpeg`);
    await page.locator('.ea-player').screenshot({ path: path.join(shots, `still.${mode}.png`) });

    // ---- a film from the viewer, by dropping it on the stage
    const bytes = fs.readFileSync(film);
    await page.evaluate(async ({ b64, name }) => {
        const raw = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
        const data = new DataTransfer();
        data.items.add(new File([raw], name, { type: 'video/x-motion-jpeg' }));
        const stage = document.querySelector('.ea-stage');
        stage.dispatchEvent(new DragEvent('dragover', { dataTransfer: data, bubbles: true, cancelable: true }));
        stage.dispatchEvent(new DragEvent('drop', { dataTransfer: data, bubbles: true, cancelable: true }));
    }, { b64: bytes.toString('base64'), name: path.basename(film) });
    await until(`${state('uSeen')} === 2 && ${state('uPhase')} === 1`);
    await page.waitForTimeout(5000);
    v = await vars(['uStill', 'uErr', 'uCount', 'uIdx', 'jW', 'jH', 'uName', 'uFps', 'uMs']);
    check(v.uStill === 0 && v.uErr === 0 && v.uCount > 1 && v.errors.length === 0, `a film dropped on the stage: ${v.uName}, ${v.uCount} pictures of ${v.jW}x${v.jH}, ${Number(v.uFps).toFixed(1)} a second, ${v.uMs} ms a picture`);

    // ---- the keys: stop, one picture on and one back
    await page.keyboard.press('Space');
    await page.waitForTimeout(400);
    const a = (await vars(['uIdx'])).uIdx;
    await page.waitForTimeout(600);
    const b = (await vars(['uIdx'])).uIdx;
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(300);
    const c = (await vars(['uIdx'])).uIdx;
    await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(300);
    const d = (await vars(['uIdx'])).uIdx;
    const next = (i, n) => (i % n) + 1;
    check(a === b && c === next(b, v.uCount) && d === b, `space stops it (${a}), the arrows step one picture (${b} -> ${c} -> ${d})`);
    await page.keyboard.press('KeyQ');
    await page.waitForTimeout(400);
    const q = await vars(['jFancy', 'jSmooth', 'uMs']);
    check(q.jFancy === 0 && q.jSmooth === 0, `Q: the quick way of colours (${q.uMs} ms a picture)`);
    await page.locator('.ea-player').screenshot({ path: path.join(shots, `film.${mode}.png`) });
    check(problems.length === 0, `no errors on the page${problems.length ? ': ' + problems.slice(0, 3).join(' | ') : ''}`);
} catch (err) {
    console.log('FAIL', err.message.split('\n')[0], problems.slice(0, 3).join(' | '));
    try { console.log('     ', JSON.stringify(await vars(['uPhase', 'uIdx', 'uErr', 'uItem', 'jErr', 'uSeen']))); } catch { /* the page is gone */ }
    await page.locator('body').screenshot({ path: path.join(shots, `failed.${mode}.png`) }).catch(() => {});
    bad++;
}
await browser.close();
served.close();
process.exit(bad ? 1 : 0);
