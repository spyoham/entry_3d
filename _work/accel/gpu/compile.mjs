// How long the browser takes to make a shader of so many operations: node compile.mjs <f32|f64> <ops,...> [limit s]
// The code is made to look like a work's: statements on 24 variables, a third of them in branches, a table read now and then, all in a loop.
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
const [kind, sizes, limit = '45'] = process.argv.slice(2);
const { chromium } = createRequire(new URL('../../../entry-vibe-coding/package.json', import.meta.url))('playwright');
const server = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end('<!doctype html><canvas id=c></canvas>'); });
await new Promise((d) => server.listen(0, '127.0.0.1', d));
const browser = await chromium.launch({ headless: true, channel: 'chromium', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--disable-gpu-watchdog', '--disable-gpu-shader-disk-cache'] });
const SOFT = fs.readFileSync(new URL('soft.glsl', import.meta.url), 'utf8');
function shader(ops) {
    let s = 7 + ops; const r = (n) => { s = (s * 48271) % 2147483647; return s % n; };
    const f64 = kind === 'f64'; const T = f64 ? 'uvec2' : 'float';
    const add = (a, b) => (f64 ? `fadd(${a},${b})` : `(${a}+${b})`); const mul = (a, b) => (f64 ? `fmul(${a},${b})` : `(${a}*${b})`);
    const less = (a, b) => (f64 ? `lt64(${a},${b})` : `(${a}<${b})`);
    let body = ''; let n = 0;
    const v = () => 'v' + r(24);
    const line = () => { n += 2; return `${v()} = ${add(mul(v(), v()), v())};\n`; };
    while (n < ops) { const k = r(10); if (k < 3) { body += `if (${less(v(), v())}) { ${line()}${line()} } else { ${line()} }\n`; } else if (k === 3) body += `${v()} = at(int(${f64 ? v() + '.x >> 12' : v() + ' * 100.0'}));\n`; else body += line(); }
    return `#version 300 es
precision highp float; precision highp int; precision highp usampler2D; precision highp sampler2D; uniform int ROUNDS; uniform ${f64 ? 'usampler2D' : 'sampler2D'} D;
${f64 ? SOFT : ''}
${T} at(int i) { i &= 4095; return texelFetch(D, ivec2(i & 63, i >> 6), 0).${f64 ? 'xy' : 'x'}; }
out ${f64 ? 'uvec4' : 'vec4'} o;
void main() { ${Array.from({ length: 24 }, (_, i) => `${T} v${i} = at(int(gl_FragCoord.x) * ${i + 1} + ${i});`).join(' ')}
for (int i = 0; i < ROUNDS; i++) {\n${body}}
o = ${f64 ? 'uvec4(v0 ^ v1 ^ v2 ^ v3, v4 ^ v5 ^ v6 ^ v7)' : 'vec4(v0+v1+v2+v3, v4+v5+v6+v7, v8+v9+v10+v11, v12+v13+v14+v15+v16+v17+v18+v19+v20+v21+v22+v23)'}; }`;
}
for (const ops of sizes.split(',').map(Number)) {
    const page = await browser.newPage();
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    const job = page.evaluate(async (fs) => {
        const gl = document.getElementById('c').getContext('webgl2'); const ext = gl.getExtension('KHR_parallel_shader_compile');
        const p = gl.createProgram(); const t = performance.now();
        const hs = [[gl.VERTEX_SHADER, `#version 300 es\nvoid main() { gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0); }`], [gl.FRAGMENT_SHADER, fs]].map(([k, src]) => { const h = gl.createShader(k); gl.shaderSource(h, src); gl.compileShader(h); gl.attachShader(p, h); return h; });
        gl.linkProgram(p);
        while (!gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR)) await new Promise((r) => setTimeout(r, 5));
        const ok = gl.getProgramParameter(p, gl.LINK_STATUS);
        return `${((performance.now() - t) / 1000).toFixed(2)} s ${ok ? '' : 'FAILED ' + (gl.getProgramInfoLog(p) || gl.getShaderInfoLog(hs[1]) || (gl.isContextLost() ? 'context lost' : '')).slice(0, 160)}`;
    }, shader(ops)).catch((e) => 'broke: ' + e.message.slice(0, 120));
    const r = await Promise.race([job, new Promise((d) => setTimeout(() => d(null), Number(limit) * 1000))]);
    console.log(kind, ops, 'operations:', r ?? `more than ${limit} s`);
    if (r === null) break;
}
await Promise.race([browser.close(), new Promise((d) => setTimeout(d, 3000))]);
process.exit(0);
