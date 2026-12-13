// The built work in tessvm's optimized build, in headless Chrome: pictures, frame rate, the pointer.
//   node test/web.mjs work.ent steps.json [--gpu] [--ext opt/ext-0.4.19]
// steps: [{ wait: ms }, { shot: 'file.png' }, { fps: 'label' }, { key: 'Space' | { code, key, keyCode }, hold: ms },
//         { click: [x, y] }, { drag: [x0, y0, x1, y1], steps: n }, { vars: ['a', 'b'] }, { set: { name: value } }]
//         (x, y: stage coordinates, -240..240 by -135..135)
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import cp from 'node:child_process';
const require = createRequire(new URL('../../../entry-vibe-coding/package.json', import.meta.url));
const { chromium } = require('@playwright/test');
const HERE = path.dirname(url.fileURLToPath(import.meta.url));
const TESS = path.resolve(HERE, '../../tessvm');
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const file = path.resolve(args[0]);
const steps = JSON.parse(fs.readFileSync(path.resolve(args[1]), 'utf8'));
const PORT = Number(opt('port', 3107));
const ext = path.resolve(TESS, opt('ext', 'opt/ext-0.4.19'));
const up = async () => { try { return (await fetch(`http://localhost:${PORT}/harness/index.html`)).ok; } catch { return false; } };
let srv = null;
if (!(await up())) {
    srv = cp.spawn(process.execPath, [path.join(TESS, 'tsrv.mjs'), String(PORT), ext], { stdio: 'ignore' });
    for (let i = 0; i < 50 && !(await up()); i++) await new Promise(r => setTimeout(r, 100));
}
await fetch(`http://localhost:${PORT}/load?file=${encodeURIComponent(file)}`).then(r => r.text()).then(t => { if (t !== 'ok') throw new Error(t); });
const gpu = args.includes('--gpu');
const browser = await chromium.launch({ args: gpu ? ['--use-gl=angle', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-gl=swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1000, height: 600 } });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
await page.goto(`http://localhost:${PORT}/harness/index.html`);
await page.waitForFunction(() => window.__ready, null, { timeout: 120000 });
console.log('compile ms', await page.evaluate(() => Math.round(window.__compileMs)), 'page errors at load', JSON.stringify(await page.evaluate(() => window.__errors)));
await page.evaluate(() => {
    const vm = window.__vm; const R = vm.renderer;
    window.__prof = { tick: 0, n: 0, flush: 0, nf: 0, max: 0 };
    const t0 = vm.tick.bind(vm); vm.tick = (d) => { const a = performance.now(); t0(d); const b = performance.now() - a; const P = window.__prof; P.tick += b; P.n++; if (b > P.max) P.max = b; };
    const f0 = R.flush.bind(R); R.flush = () => { const a = performance.now(); f0(); const P = window.__prof; P.flush += performance.now() - a; P.nf++; };
});
await page.evaluate(() => { window.__handle.start(); window.__t0 = performance.now(); window.__f0 = window.__vm.frame; });
const canvas = await page.$('canvas');
const box = await canvas.boundingBox();
// where a stage point is on the page: asked of the work itself (it keeps the pointer's place in mLX, mLY)
// (the work must have looked at the pointer since it moved: a slow work makes a frame in a tenth of a second)
const seen = async (px, py) => { await page.mouse.move(px, py); await page.waitForTimeout(450); return page.evaluate(() => ['mLX', 'mLY'].map(n => Number(window.__vm.variables.find(q => q.name === n).value))); };
// (and it must be past its first frames, which on a large grid take seconds)
const tS = Date.now();
for (let i = 0; i < 300; i++) { if (await page.evaluate(() => { const v = window.__vm.variables.find(q => q.name === 'stepN'); return v && Number(v.value) >= 6; })) break; await page.waitForTimeout(200); }
console.log('first six steps after', ((Date.now() - tS) / 1000).toFixed(1), 's');
// (the page grows the stage to its size over its first ticks: a slow work takes seconds over them)
for (let i = 0, w0 = -1; i < 100; i++) {
    const w = await page.evaluate(() => Math.round(document.querySelector('canvas').getBoundingClientRect().width));
    if (w === w0) break;
    w0 = w; await page.waitForTimeout(500);
}
await page.waitForTimeout(600);
const pA = [box.x + 100, box.y + 100], pB = [box.x + 400, box.y + 300];
const sA = await seen(...pA), sB = await seen(...pB);
const kx = (pB[0] - pA[0]) / (sB[0] - sA[0]), ky = (pB[1] - pA[1]) / (sB[1] - sA[1]);
const at = (x, y) => [pA[0] + (x - sA[0]) * kx, pA[1] + (y - sA[1]) * ky];
if (process.env.PTR) console.log('pointer samples', JSON.stringify({ pA, pB, sA, sB, box }));
console.log('pointer: a stage unit is', kx.toFixed(3), 'by', ky.toFixed(3), 'page pixels; canvas', Math.round(box.width), 'x', Math.round(box.height));
const KEYS = { Space: { code: 'Space', key: ' ', keyCode: 32 }, S: { code: 'KeyS', key: 's', keyCode: 83 }, R: { code: 'KeyR', key: 'r', keyCode: 82 }, C: { code: 'KeyC', key: 'c', keyCode: 67 }, H: { code: 'KeyH', key: 'h', keyCode: 72 },
    Z: { code: 'KeyZ', key: 'z', keyCode: 90 }, X: { code: 'KeyX', key: 'x', keyCode: 88 }, Left: { code: 'ArrowLeft', key: 'ArrowLeft', keyCode: 37 }, Right: { code: 'ArrowRight', key: 'ArrowRight', keyCode: 39 },
    Up: { code: 'ArrowUp', key: 'ArrowUp', keyCode: 38 }, Down: { code: 'ArrowDown', key: 'ArrowDown', keyCode: 40 }, Delete: { code: 'Delete', key: 'Delete', keyCode: 46 } };
const key = (type, k) => page.evaluate(([type, k]) => document.body.dispatchEvent(new KeyboardEvent(type, { code: k.code, key: k.key, keyCode: k.keyCode, which: k.keyCode, bubbles: true })), [type, k]);
let last = { t: 0, f: 0 };
for (const st of steps) {
    if (st.wait) await page.waitForTimeout(st.wait);
    if (st.rects) console.log(JSON.stringify(await page.evaluate(() => ({ win: [innerWidth, innerHeight, devicePixelRatio], els: [...document.querySelectorAll('canvas, #stage')].map(e => { const r = e.getBoundingClientRect(); return [e.tagName + (e.id ? '#' + e.id : ''), Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height), e.width || 0, e.height || 0, e.style.cssText.slice(0, 80)]; }) }))));
    if (st.key) { const k = typeof st.key === 'string' ? KEYS[st.key] : st.key; await key('keydown', k); await page.waitForTimeout(st.hold || 60); await key('keyup', k); await page.waitForTimeout(40); }
    if (st.click) { const [x, y] = at(...st.click); await page.mouse.move(x, y); await page.waitForTimeout(40); await page.mouse.down(); await page.waitForTimeout(st.hold || 70); await page.mouse.up(); await page.waitForTimeout(60); }
    if (st.drag) {
        const [x0, y0] = at(st.drag[0], st.drag[1]), [x1, y1] = at(st.drag[2], st.drag[3]), n = st.steps || 20;
        await page.mouse.move(x0, y0); await page.waitForTimeout(40); await page.mouse.down(); await page.waitForTimeout(50);
        for (let i = 1; i <= n; i++) { await page.mouse.move(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n); await page.waitForTimeout(st.pause || 25); }
        if (st.shot) await canvas.screenshot({ path: path.resolve(HERE, st.shot) });
        await page.mouse.up(); await page.waitForTimeout(60);
    } else if (st.shot) await canvas.screenshot({ path: path.resolve(HERE, st.shot) });
    if (st.fps) {
        const r = await page.evaluate(() => ({ t: performance.now() - window.__t0, f: window.__vm.frame - window.__f0 }));
        const P = await page.evaluate(() => { const P = { ...window.__prof }; Object.assign(window.__prof, { tick: 0, n: 0, flush: 0, nf: 0, max: 0 }); return P; });
        console.log(`fps [${st.fps}] ${((r.f - last.f) * 1000 / (r.t - last.t)).toFixed(1)}  script ms/tick ${(P.tick / P.n).toFixed(2)} (max ${P.max.toFixed(1)})  draw ms ${(P.flush / P.nf).toFixed(2)}`);
        last = r;
    }
    if (st.mark) { last = await page.evaluate(() => ({ t: performance.now() - window.__t0, f: window.__vm.frame - window.__f0 })); await page.evaluate(() => Object.assign(window.__prof, { tick: 0, n: 0, flush: 0, nf: 0, max: 0 })); }
    if (st.set) await page.evaluate((o) => { for (const [n, v] of Object.entries(o)) { const x = window.__vm.variables.find(q => q.name === n); if (x) x.value = v; } }, st.set);
    if (st.vars) console.log(JSON.stringify(await page.evaluate((names) => Object.fromEntries(names.map(n => { const v = window.__vm.variables.find(q => q.name === n); return [n, v ? (v.isList ? (v.values ?? v.array.map(x => x.data)).slice(0, 30) : v.value) : undefined]; })), st.vars)));
}
const r = await page.evaluate(() => ({ errs: window.__vm.errors.slice(0, 5), f: window.__vm.frame }));
console.log('frames', r.f, 'script errors', JSON.stringify(r.errs), 'page errors', JSON.stringify(errors.slice(0, 6)));
await browser.close();
if (srv) srv.kill();
process.exit(0);
