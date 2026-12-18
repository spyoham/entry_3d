// Which way of starting Chromium gives a real graphics card (a canvas that is read back from the GPU is what
// makes the old collision test and colour effect slow on a real computer)? usage: node gpu.mjs
import { createRequire } from 'node:module';
const require = createRequire(new URL('../../entry-vibe-coding/package.json', import.meta.url));
const { chromium } = require('@playwright/test');
const probe = () => {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl');
    const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = gl ? (ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)) : 'no webgl';
    // a 2D canvas: draw, then read a few pixels back, many times
    const k = document.createElement('canvas'); k.width = 480; k.height = 270;
    const ctx = k.getContext('2d');
    const t0 = performance.now();
    for (let i = 0; i < 200; i++) { ctx.fillStyle = `rgb(${i},0,0)`; ctx.fillRect(0, 0, 480, 270); ctx.getImageData(10, 10, 64, 64); }
    return { renderer, readbackMs: +((performance.now() - t0) / 200).toFixed(3) };
};
const ways = {
    'headless shell (default)': { headless: true },
    'new headless + gpu flags': { headless: true, channel: 'chromium', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] },
    'new headless + gl=angle': { headless: true, channel: 'chromium', args: ['--use-gl=angle', '--use-angle=d3d11', '--enable-gpu-rasterization', '--ignore-gpu-blocklist'] },
};
if (process.argv.includes('--headed')) ways.headed = { headless: false, args: ['--window-size=900,700'] };
for (const [name, opt] of Object.entries(ways)) {
    try {
        const b = await chromium.launch(opt);
        const p = await b.newPage();
        await p.goto('about:blank');
        console.log(name.padEnd(28), JSON.stringify(await p.evaluate(probe)));
        await b.close();
    } catch (e) { console.log(name.padEnd(28), 'ERROR', String(e).split('\n')[0].slice(0, 160)); }
}
