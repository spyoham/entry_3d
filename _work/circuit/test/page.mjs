// The work in the accelerator's player page on a real graphics card (what the tests with pictures share).
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
import { HERE, writePng } from './lib.mjs'; import { serveSources } from '../../accel/test/real/mine.mjs';
export async function open(work, { ext = false, threads = 0, fresh = false, w = 1600, h = 900, quiet = false, before = null, angle = 'd3d11' } = {}) {
    const { chromium } = createRequire(path.join(HERE, '../../../entry-vibe-coding/package.json'))('playwright');
    const profile = path.join(HERE, '..', 'out', process.env.PROFILE ?? 'gpu_profile'); if (fresh) fs.rmSync(profile, { recursive: true, force: true });
    const served = await serveSources(ext ? path.join(HERE, '../../../엔트리 가속기') : undefined, { isolated: true });
    const browser = await chromium.launchPersistentContext(profile, { headless: true, channel: 'chromium', viewport: { width: w, height: h }, args: ['--enable-gpu', `--use-angle=${angle}`, '--ignore-gpu-blocklist'] });
    const page = await browser.newPage(); page.setDefaultTimeout(0); if (before) await page.addInitScript(before);
    page.on('pageerror', (e) => console.log('pageerror', e.message)); page.on('console', (m) => { if (!quiet && ['warning', 'error'].includes(m.type()) && !/404/.test(m.text())) console.log('    ', m.text().slice(0, 600)); });
    await page.goto(`${served.base}/player.html?mode=js${threads ? '&threads=' + threads : ''}`);
    await page.setInputFiles('#file', work); await page.waitForFunction(() => window.player?.vm && !document.querySelector('.ea-cover button').hidden, null, { timeout: 60000 });
    await page.evaluate(() => {
        const vm = window.player.vm, gi = (n) => { const i = vm.model.globals.findIndex((v) => v.name === n); if (i < 0) throw new Error('no variable ' + n); return i; };
        window.G = (n) => vm.globalGet[gi(n)](); window.S = (o) => { for (const [n, v] of Object.entries(o)) vm.globalSet[gi(n)](v); }; window.L = (n) => vm.listItems(vm.model.lists.findIndex((v) => v.name === n));
        window.frame = () => new Promise((r) => requestAnimationFrame(r));
    });
    await page.click('.ea-cover button'); if (process.env.MAPN) await page.evaluate((m) => { S({ mapN: m }); }, +process.env.MAPN);
    const me = {
        page, get: (n) => page.evaluate((n) => G(n), n), set: (o) => page.evaluate((o) => S(o), o),
        errors: () => page.evaluate(() => window.player.vm.errors.map((e) => e.message)),
        loops: () => page.evaluate(() => window.player.vm.gpu.loops.map((s) => ({ name: s.loop.name, state: s.state, why: s.why, different: s.different, notes: s.notes, took: s.program?.took }))),
        refused: () => page.evaluate(() => window.player.vm.gpu.refused),
        async screen(file) {
            const d = await page.evaluate(() => { const W = G('$SCREEN_W'), H = G('$SCREEN_H'), s = L('$SCREEN'), a = new Uint8Array(W * H * 3); for (let i = 0; i < W * H; i++) { const v = Number(s[i]); a[i * 3] = v >> 16; a[i * 3 + 1] = v >> 8; a[i * 3 + 2] = v; } let t = ''; for (let i = 0; i < a.length; i += 30000) t += String.fromCharCode(...a.subarray(i, i + 30000)); return { W, H, t: btoa(t) }; });
            const rgb = Buffer.from(d.t, 'base64'); if (file) writePng(file, { w: d.W, h: d.H, rgb }); return { w: d.W, h: d.H, rgb };
        },
        async close() { await browser.close(); served.close(); },
    };
    return me;
}
