// The pictures of the player for the write-up: works of this repository running in the player page (headless
// Chromium, the accelerator's own page for .ent files), the bar under the stage and the extension's settings window.
// Writes shots/<key>.png and shots/shots.json (what the page reported while each picture was taken).
//   node article/shots.mjs [--software] [key ...]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serveSources } from '../test/real/mine.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..', '..', '..');
const out = path.join(here, 'shots');
fs.mkdirSync(out, { recursive: true });
const require = createRequire(path.join(root, 'entry-vibe-coding/package.json'));
const { chromium } = require('playwright');

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// what to do with each work before its picture is taken
const WORKS = [
    { key: 'ray', file: '엔트리 레이트레이서 v1.3.1.ent', name: '레이트레이서', act: async () => wait(9000) },
    { key: 'fluid', file: '엔트리 유체 시뮬레이터 v1.0.ent', name: '유체 시뮬레이터', act: async () => wait(9000) },
    { key: 'graph', file: '엔트리 복소함수 그래퍼 v2.1.1.ent', name: '복소함수 그래퍼', act: async (page) => { await wait(2500); await page.mouse.move(480, 300); await page.mouse.down(); await wait(250); await page.mouse.up(); await wait(6000); } },   // (its help closes on a press that lasts a few frames)
    { key: 'f1', file: 'F1 Online 3D v3.3.1.ent', name: 'F1 Online 3D', act: async (page) => {
        // (a key is held for a few frames: the work looks at the keys once a frame)
        const tap = async (key) => { await page.keyboard.down(key); await wait(200); await page.keyboard.up(key); };
        await wait(3000); await tap('Enter'); await wait(1500); await tap('Enter'); await wait(6000);
        await page.keyboard.down('w'); await wait(5000);
    } },
    { key: 'physics', file: '엔트리 3D 물리 시뮬레이터 v1.0.ent', name: '3D 물리 시뮬레이터', act: async () => wait(6000) },
];
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const served = await serveSources();
// with the graphics card, as in a viewer's browser (the plain headless shell draws in software, and a work that
// draws tens of thousands of strokes a frame then shows a frame rate nobody would see); --software for the other
const browser = await chromium.launch(process.argv.includes('--software')
    ? { headless: true, args: ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] }
    : { headless: true, channel: 'chromium', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const statsFile = path.join(out, 'shots.json');
const stats = fs.existsSync(statsFile) ? JSON.parse(fs.readFileSync(statsFile, 'utf8')) : {};
try {
    for (const w of WORKS) {
        if (only.length && !only.includes(w.key)) continue;
        const page = await browser.newPage({ viewport: { width: 1000, height: 720 }, deviceScaleFactor: 2 });
        const problems = [];
        page.on('pageerror', (e) => problems.push(e.message));
        await page.goto(`${served.base}/player.html?mode=entry`);
        await page.setInputFiles('#file', path.join(root, w.file));
        await page.waitForFunction(() => window.player && window.player.vm && !document.querySelector('.ea-cover button').hidden, null, { timeout: 120000 });
        await page.click('.ea-cover button');
        await w.act(page);
        // the readout of the bar is held still from here, so that the picture shows the numbers that are written down
        const s = await page.evaluate(() => {
            const gl = document.createElement('canvas').getContext('webgl'), dbg = gl && gl.getExtension('WEBGL_debug_renderer_info');
            const drawnBy = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : '';
            const p = window.player, info = document.querySelector('.ea-info'), text = info.textContent;
            Object.defineProperty(info, 'textContent', { get: () => text, set() {} });
            const m = text.match(/^(\d+) 프레임\/초 · ([\d.]+) ms$/);
            return { tps: Number(m[1]), ms: Number(m[2]), frames: p.vm.frame, compileMs: p.compileMs, errors: p.vm.errors.map((e) => e.message), unknown: p.vm.unknown.map(([t]) => t), info: text, software: /SwiftShader|llvmpipe/i.test(drawnBy) };
        });
        await page.locator('.ea-player').screenshot({ path: path.join(out, w.key + '.png') });
        if (w.key === 'ray') {
            // the bar alone, and where its parts are (for the numbered marks of the figure)
            const bar = page.locator('.ea-bar');
            await bar.screenshot({ path: path.join(out, 'bar.png') });
            const box = await bar.boundingBox();
            const parts = await page.evaluate(() => {
                const r = (sel) => { const n = document.querySelector(sel); if (!n) return null; const b = n.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; };
                return { run: r('.ea-bar .ea-run'), mode: r('.ea-bar select'), turbo: r('.ea-bar label'), info: r('.ea-bar .ea-info'), full: r('.ea-bar button:last-of-type') };
            });
            stats.bar = { w: box.width, h: box.height, parts: Object.fromEntries(Object.entries(parts).filter(([, v]) => v).map(([k, v]) => [k, { x: v.x - box.x, y: v.y - box.y, w: v.w, h: v.h }])) };
        }
        stats[w.key] = { name: w.name, file: w.file, ...s };
        console.log(w.key, JSON.stringify(s), problems.length ? 'PROBLEMS ' + problems.join(' | ') : '');
        await page.close();
    }
    if (!only.length || only.includes('popup')) {
        // the settings window: the extension's own popup page with a stand-in for the extension's storage
        const page = await browser.newPage({ viewport: { width: 330, height: 600 }, deviceScaleFactor: 2 });
        await page.addInitScript(() => { globalThis.chrome = { storage: { local: { get: async (d) => d, set: async () => {} } }, tabs: { create() {} }, runtime: { getURL: (u) => u } }; });
        await page.goto('file:///' + path.join(root, '엔트리 가속기', 'popup.html').replace(/\\/g, '/'));
        await page.waitForFunction(() => document.querySelector('input[name=mode]:checked'));
        await page.locator('body').screenshot({ path: path.join(out, 'popup.png') });
        const b = await page.locator('body').boundingBox();
        stats.popup = { w: b.width, h: b.height };
        console.log('popup', JSON.stringify(stats.popup));
        await page.close();
    }
} finally {
    await browser.close();
    served.close();
}
fs.writeFileSync(statsFile, JSON.stringify(stats, null, 1) + '\n');
