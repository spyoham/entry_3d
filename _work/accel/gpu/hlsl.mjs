// What the browser (ANGLE) makes of shaders for Direct3D: node gpu/hlsl.mjs a.glsl ...   -> a.hlsl next to each
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
const { chromium } = createRequire(new URL('../../../entry-vibe-coding/package.json', import.meta.url))('playwright');
const server = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end('<!doctype html><canvas id=c></canvas>'); });
await new Promise((d) => server.listen(0, '127.0.0.1', d));
const browser = await chromium.launch({ headless: true, channel: 'chromium', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${server.address().port}/`);
for (const file of process.argv.slice(2)) {
    const text = await page.evaluate((fs) => {
        const gl = document.getElementById('c').getContext('webgl2'); const ext = gl.getExtension('WEBGL_debug_shaders');
        const h = gl.createShader(gl.FRAGMENT_SHADER); gl.shaderSource(h, fs); gl.compileShader(h);
        return gl.getShaderParameter(h, gl.COMPILE_STATUS) ? ext.getTranslatedShaderSource(h) : 'FAILED ' + gl.getShaderInfoLog(h);
    }, fs.readFileSync(file, 'utf8'));
    fs.writeFileSync(file.replace(/\.glsl$/, '.hlsl'), text);
    console.log(file, text.length, text.startsWith('FAILED') ? text.slice(0, 300) : '');
}
await browser.close();
process.exit(0);
