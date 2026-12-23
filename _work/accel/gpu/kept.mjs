// Does the browser keep the shaders it has made? Each file is made once, again after the page was loaded anew, again on
// another address, and again after the browser was closed and opened (the same profile, a new one for each file).
//   node gpu/kept.mjs [--limit 60] [--channel chrome] [--hold 1.5] [--wait 0] [--before 0] [--plain [--xenable-gpu …]] a.glsl b.glsl ...
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args.splice(i, 2)[1] : d; };
const more = args.filter((a) => a.startsWith('--x')).map((a) => '--' + a.slice(3)); for (const a of args.filter((a) => a.startsWith('--x'))) args.splice(args.indexOf(a), 1);
const channel = opt('channel', 'chromium'), hold = Number(opt('hold', 1.5)), wait = Number(opt('wait', 0)), before = Number(opt('before', 0)), plain = args.includes('--plain') && args.splice(args.indexOf('--plain'), 1);
const limit = Number(opt('limit', 60));
const { chromium } = createRequire(new URL('../../../entry-vibe-coding/package.json', import.meta.url))('playwright');
const page0 = (q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end('<!doctype html><canvas id=c></canvas>'); };
const servers = await Promise.all([0, 1].map(() => new Promise((d) => { const s = http.createServer(page0); s.listen(0, '127.0.0.1', () => d(`http://127.0.0.1:${s.address().port}/`)); })));
const make = (page, source) => Promise.race([page.evaluate(async ([source, hold]) => {
    const gl = document.getElementById('c').getContext('webgl2'), ext = gl.getExtension('KHR_parallel_shader_compile'); gl.getExtension('EXT_color_buffer_float');
    const p = gl.createProgram(), t = performance.now();
    for (const [kind, text] of [[gl.VERTEX_SHADER, '#version 300 es\nvoid main() { gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0); }'], [gl.FRAGMENT_SHADER, source]]) {
        const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    while (!gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR)) await new Promise((r) => setTimeout(r, 5));
    const ok = gl.getProgramParameter(p, gl.LINK_STATUS);
    const took = performance.now() - t;
    await new Promise((r) => setTimeout(r, hold * 1000));
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    window.card = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
    return ok ? (took / 1000).toFixed(2) + ' s' : 'FAILED';
}, [source, hold]).catch((e) => 'broke: ' + e.message.slice(0, 80)), new Promise((d) => setTimeout(() => d(`> ${limit} s`), limit * 1000))]);
await Promise.all(args.map(async (file) => {
    const source = fs.readFileSync(file, 'utf8'), profile = fs.mkdtempSync(path.join(os.tmpdir(), 'kept-')), seen = [];
    const open = () => chromium.launchPersistentContext(profile, { headless: true, channel, ...(plain ? { ignoreDefaultArgs: true, args: ['--headless=new', '--remote-debugging-pipe', '--no-first-run', '--no-default-browser-check', `--user-data-dir=${profile}`, ...more, 'about:blank'] } : { args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] }) });
    if (before) { const b = await open(); await new Promise((d) => setTimeout(d, before * 1000)); await b.close(); }
    let browser = await open(), page = await browser.newPage();
    await page.goto(servers[0]); seen.push('first ' + await make(page, source));
    await page.reload(); seen.push('loaded anew ' + await make(page, source));
    await page.goto(servers[1]); seen.push('another address ' + await make(page, source));
    await browser.close();
    browser = await open(); page = await browser.newPage();
    await page.goto(servers[0]); await page.waitForTimeout(wait * 1000); seen.push('browser opened again ' + await make(page, source));
    for (const d of ['Default/GPUCache', 'ShaderCache', 'GrShaderCache']) { const p = path.join(profile, d); if (fs.existsSync(p)) seen.push(d + ' ' + fs.readdirSync(p).map((f) => Math.round(fs.statSync(path.join(p, f)).size / 1024)).join('+') + ' KB'); }
    seen.push(await page.evaluate(() => window.card));
    await browser.close();
    fs.rmSync(profile, { recursive: true, force: true });
    console.log(path.basename(file).padEnd(20), source.length, 'letters:', seen.join(' | '));
}));
process.exit(0);
