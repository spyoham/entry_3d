// How long a program for the card takes until it draws: the browser's compiler, then the driver's (at the first picture). Each file in a browser of its own, all at the same time; nothing comes from a cache
// (a number in it is another one every time).   node test/ctime.mjs [--limit 55] a.glsl b.glsl ...
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import url from 'node:url';
const HERE = path.dirname(url.fileURLToPath(import.meta.url)), args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args.splice(i, 2)[1] : d; }, limit = +opt('limit', 55), { chromium } = createRequire(path.join(HERE, '../../../entry-vibe-coding/package.json'))('playwright');
const server = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end('<!doctype html><canvas id=c></canvas>'); }); await new Promise((d) => server.listen(0, '127.0.0.1', d));
await Promise.all(args.map(async (file) => {
    const browser = await chromium.launch({ headless: true, channel: 'chromium', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--disable-gpu-watchdog', '--disable-gpu-shader-disk-cache'] }), page = await browser.newPage(); await page.goto(`http://127.0.0.1:${server.address().port}/`);
    const src = fs.readFileSync(file, 'utf8').replace(/#define PATIENCE \d+/, `#define PATIENCE ${2000000 + Math.floor(Math.random() * 1e6)}`);
    const job = page.evaluate(async (fs) => {
        const gl = document.getElementById('c').getContext('webgl2'), ext = gl.getExtension('KHR_parallel_shader_compile'); gl.getExtension('EXT_color_buffer_float'); const p = gl.createProgram(), t = performance.now(), sec = (a) => ((performance.now() - a) / 1000).toFixed(1);
        const hs = [[gl.VERTEX_SHADER, `#version 300 es\nvoid main() { gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0); }`], [gl.FRAGMENT_SHADER, fs]].map(([k, src]) => { const h = gl.createShader(k); gl.shaderSource(h, src); gl.compileShader(h); gl.attachShader(p, h); return h; }); gl.linkProgram(p);
        while (!gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR)) await new Promise((r) => setTimeout(r, 20));
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return `${sec(t)} s FAILED ${(gl.getShaderInfoLog(hs[1]) || gl.getProgramInfoLog(p) || '').slice(0, 300)}`;
        const a = sec(t), u = performance.now(), outs = (fs.match(/layout\(location = \d+\) out/g) ?? []).length, fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
        for (let i = 0; i < outs; i++) { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, 4, 4); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0); }
        gl.drawBuffers(Array.from({ length: outs }, (_, i) => gl.COLOR_ATTACHMENT0 + i)); const x = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, x); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R32F, 4, 4); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.useProgram(p); gl.viewport(0, 0, 1, 1); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, new Float32Array(4)); return `browser ${a} s, driver ${sec(u)} s`;
    }, src).catch((e) => 'broke: ' + e.message.slice(0, 200));
    const r = await Promise.race([job, new Promise((d) => setTimeout(() => d(null), limit * 1000))]); console.log(path.basename(file).padEnd(24), r ?? `more than ${limit} s`); await Promise.race([browser.close(), new Promise((d) => setTimeout(d, 2000))]);
})); process.exit(0);
