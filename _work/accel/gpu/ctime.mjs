// How long the browser takes to make the shaders in these files, all at the same time (one browser each).
//   node gpu/ctime.mjs [--limit 55] [--angle d3d11] a.glsl b.glsl ...
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args.splice(i, 2)[1] : d; };
const limit = Number(opt('limit', 55));
const angle = opt('angle', 'd3d11');
const { chromium } = createRequire(new URL('../../../entry-vibe-coding/package.json', import.meta.url))('playwright');
const server = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end('<!doctype html><canvas id=c></canvas>'); });
await new Promise((d) => server.listen(0, '127.0.0.1', d));
await Promise.all(args.map(async (file) => {
    const browser = await chromium.launch({ headless: true, channel: 'chromium', args: ['--enable-gpu', '--use-angle=' + angle, '--ignore-gpu-blocklist', '--disable-gpu-watchdog', '--disable-gpu-shader-disk-cache'] });
    const page = await browser.newPage();
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    const job = page.evaluate(async (fs) => {
        const gl = document.getElementById('c').getContext('webgl2'); const ext = gl.getExtension('KHR_parallel_shader_compile'); gl.getExtension('EXT_color_buffer_float');
        const p = gl.createProgram(); const t = performance.now();
        const hs = [[gl.VERTEX_SHADER, `#version 300 es\nvoid main() { gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0); }`], [gl.FRAGMENT_SHADER, fs]].map(([k, src]) => { const h = gl.createShader(k); gl.shaderSource(h, src); gl.compileShader(h); gl.attachShader(p, h); return h; });
        gl.linkProgram(p);
        while (!gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR)) await new Promise((r) => setTimeout(r, 20));
        const ok = gl.getProgramParameter(p, gl.LINK_STATUS);
        return `${((performance.now() - t) / 1000).toFixed(1)} s ${ok ? '' : 'FAILED ' + (gl.getShaderInfoLog(hs[1]) || gl.getProgramInfoLog(p) || (gl.isContextLost() ? 'context lost' : '')).slice(0, 300)}`;
    }, fs.readFileSync(file, 'utf8')).catch((e) => 'broke: ' + e.message.slice(0, 200));
    const r = await Promise.race([job, new Promise((d) => setTimeout(() => d(null), limit * 1000))]);
    console.log(path.basename(file).padEnd(24), r ?? `more than ${limit} s`);
    await Promise.race([browser.close(), new Promise((d) => setTimeout(d, 2000))]);
}));
process.exit(0);
