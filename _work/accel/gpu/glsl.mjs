// The ray tracer's own function for one ray (radiance, f20 of the generated code, and what it calls), turned into a WebGL2 shader by machine; the picture
// and the time beside the accelerator's.   node glsl.mjs [threads] [sizes: 1 480x270, 2 960x540 (1,2)]
// out/pic<n>.png: the accelerator's picture, the shader's, and white where they are plainly different; out/rt2.frag: the shader
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
const RT2 = decodeURIComponent(new URL('../../../엔트리 레이트레이서 v2.0.ent', import.meta.url).pathname).replace(/^\/(?=\w:)/, '');
const { start } = await import('../../rt2/test/lib.mjs');
const { pool } = await import('../test/harness.mjs');
const { visit, Reader } = await import('../src/wasm.js');
const threads = Number(process.argv[2] ?? 1);
const w = await start(RT2, { threads: pool(Math.max(1, threads)) });
const { vm } = w; const { plan } = vm.module; const { texts } = plan.parts;
const lname = (i) => vm.model.lists[i].name;

/* ---- the translation ---- */
const order = []; const trees = new Map();
{ const go = (f) => { if (trees.has(f)) return; const t = new Reader(texts.get(f)).fn(); trees.set(f, t); visit(t.body, (x) => { if (x.k === 'call' && x.f.k === 'id' && /^f\d+$/.test(x.f.n)) go(x.f.n); return true; }); order.push(f); }; go('f20'); }
const gRead = new Set(); const gWritten = new Set(); const lRead = new Set(); const lWritten = new Set();
const L = (x) => (x?.k === 'id' && /^L\d+$/.test(x.n) ? Number(x.n.slice(1)) : -1);
for (const t of trees.values()) visit(t.body, (x) => {
    if (x.k === 'id' && /^g\d+$/.test(x.n)) gRead.add(x.n);
    const v = x.k === 'set' ? x.l : x.k === 'step' ? x.a : null;
    if (v?.k === 'id' && /^g\d+$/.test(v.n)) gWritten.add(v.n);
    if (v?.k === 'item') lWritten.add(L(v.a));
    if (x.k === 'call' && x.f.n === 'h_lset') lWritten.add(L(x.a[0]));
    if (x.k === 'item') lRead.add(L(x.a));
    return true;
});
const marks = new Set([...lWritten].filter((l) => /^MB/.test(lname(l))));
const num = (v) => { if (Number.isInteger(v) && Math.abs(v) < 1e9) return v < 0 ? `(${v}.0)` : v + '.0'; const s = String(Math.fround(v)); return v < 0 ? `(${/[.e]/.test(s) ? s : s + '.0'})` : /[.e]/.test(s) ? s : s + '.0'; };
const isB = (e) => (e.k === 'bin' ? /^([=!]==?|[<>]=?)$/.test(e.op) : e.k === 'logic' ? isB(e.a) && isB(e.b) : e.k === 'un' ? e.op === '!' : e.k === 'truth' || (e.k === 'cond' && isB(e.a) && isB(e.b)));
const T = (e) => (isB(e) ? E(e) : `(${E(e)} != 0.0)`);
const N = (e) => (isB(e) ? `(${E(e)} ? 1.0 : 0.0)` : E(e));
const read = (l, i) => (marks.has(l) ? '-1.0' : lWritten.has(l) ? `R${l}(${N(i)})` : `at(${N(i)}, B${l}, C${l})`);
function E(e) {
    switch (e.k) {
        case 'num': return num(e.v);
        case 'truth': return String(e.v);
        case 'id': return e.n;
        case 'bin': {
            if (/^[=!]==?$/.test(e.op) && isB(e.a) && isB(e.b)) return `(${E(e.a)} ${e.op.slice(0, 2)} ${E(e.b)})`;
            if (isB(e)) return `(${N(e.a)} ${e.op.replace(/^([=!])==?$/, '$1=')} ${N(e.b)})`;
            if (e.op === '|') return `trunc(${N(e.a)})`;
            if (e.op === '%') return `md(${N(e.a)}, ${N(e.b)})`;
            return `(${N(e.a)} ${e.op} ${N(e.b)})`;
        }
        case 'logic': return isB(e) ? `(${T(e.a)} ${e.op} ${T(e.b)})` : N(e.a); // (x || 0)
        case 'un': return e.op === '!' ? `(!${T(e.a)})` : `(${e.op}${N(e.a)})`;
        case 'cond': {
            const c = e.c; // ((t0 = L5[i]) !== undefined ? t0 : 0)
            if (c.k === 'bin' && c.op === '!==' && c.a.k === 'set' && c.a.r.k === 'item') return read(L(c.a.r.a), c.a.r.i);
            if (e.a.k === 'set' && e.a.l.k === 'item') return write(L(e.a.l.a), e.a.l.i, e.a.r);
            return isB(e) ? `(${T(e.c)} ? ${E(e.a)} : ${E(e.b)})` : `(${T(e.c)} ? ${N(e.a)} : ${N(e.b)})`;
        }
        case 'seq': return `(${e.a.map((x, i) => (i === e.a.length - 1 ? E(x) : N(x))).join(', ')})`;
        case 'set': return e.l.k === 'item' ? write(L(e.l.a), e.l.i, e.r) : `(${E(e.l)} ${e.op} ${N(e.r)})`;
        case 'step': return `(${E(e.a)} ${e.op[0]}= 1.0)`;
        case 'of': return num(Math[e.n]);
        case 'call': {
            if (e.f.k === 'of') return `${e.f.n === 'round' ? 'rnd' : e.f.n}(${e.a.map(N).join(', ')})`;
            if (e.f.n === 'h_lset') return write(L(e.a[0]), e.a[1], e.a[2], 1);
            if (/^f\d+$/.test(e.f.n)) return `${e.f.n}(${e.a.slice(1).map(N).join(', ')})`;
            if (/^h_(num|cv)$/.test(e.f.n)) return N(e.a[0]);
            return `${e.f.n}(${e.a.map(N).join(', ')})`;
        }
        default: throw new Error('expression ' + e.k);
    }
}
const write = (l, i, v, one = 0) => (marks.has(l) ? '0.0' : `W${l}(${N(i)}${one ? ' - 1.0' : ''}, ${N(v)})`);
function S(s, end) {
    switch (s.k) {
        case 'block': return `{ ${s.b.map((x) => S(x, end)).join('\n')} }`;
        case 'let': return s.d.map(([n, i]) => `float ${n} = ${i ? N(i) : '0.0'};`).join(' ');
        case 'expr': return E(s.a) + ';';
        case 'if': {
            let spin = false; visit(s.c, (x) => { if (x.k === 'id' && x.n === 'spin') spin = true; return true; }); if (spin) return '';
            return `if (${T(s.c)}) ${S(s.a, end)}${s.b ? ' else ' + S(s.b, end) : ''}`;
        }
        case 'while': return `while (${T(s.c)}) ${S(s.b, end)}`;
        case 'label': if (s.l !== 'fn') throw new Error('label ' + s.l); return S(s.a, end);
        case 'break': return s.l ? end : 'break;';
        case 'continue': return 'continue;';
        case 'return': return `return${s.a ? ' ' + N(s.a) : ''};`;
        default: throw new Error('statement ' + s.k);
    }
}
let arith = 0; let loops = 0;
const functions = order.map((f) => {
    const t = trees.get(f); const body = t.body.b; const last = body[body.length - 1]; const value = last?.k === 'return' && last.a;
    visit(t.body, (x) => { if (x.k === 'bin' && /^[-+*/%]$/.test(x.op)) arith++; if (x.k === 'while') loops++; return true; });
    return `${value ? 'float' : 'void'} ${f}(${t.params.slice(1).map((p) => 'float ' + p).join(', ')}) {\n${body.map((s) => S(s, value ? `return ${N(last.a)};` : 'return;')).join('\n')}\n}`;
}).join('\n');
const only = [...lRead].filter((l) => !lWritten.has(l) && l >= 0);
const own = [...lWritten].filter((l) => !marks.has(l));
let at = 0; const consts = only.map((l) => { const n = vm.lists[l].length; const s = `const int B${l} = ${at}, C${l} = ${n};`; at += n; return s; }).join(' ');
const constant = [...gRead].filter((g) => !gWritten.has(g));
const FS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D D; uniform float eye[12]; ${constant.map((g) => `uniform float ${g};`).join(' ')}
${[...gWritten].map((g) => `float ${g};`).join(' ')}
${consts}
float at(float i, int b, int n) { int k = int(i); if (k < 0 || k >= n) return 0.0; k += b; return texelFetch(D, ivec2(k & 4095, k >> 12), 0).x; }
float md(float a, float b) { return a - b * trunc(a / b); }
float rnd(float a) { return floor(a + 0.5); }
float h_sin(float d) { return sin(radians(d)); }
float h_cos(float d) { return cos(radians(d)); }
${own.map((l) => `float A${l}[${vm.lists[l].length}]; float R${l}(float i) { return A${l}[int(i)]; } float W${l}(float i, float v) { A${l}[int(i)] = v; return v; }`).join('\n')}
${functions}
out vec4 o;
void main() { ${[...gWritten].map((g) => `${g} = 0.0;`).join(' ')} ${own.map((l) => `for (int i = 0; i < ${vm.lists[l].length}; i++) A${l}[i] = 0.0;`).join(' ')}
 vec2 p = floor(gl_FragCoord.xy); float px = eye[9], v = eye[10] - (p.y + 0.5) * px, u = (p.x + 0.5) * px - eye[11];
 vec3 d = normalize(vec3(eye[3] + 0.0, eye[4], eye[5]) + vec3(eye[6], eye[7], eye[8]) * v + vec3(eye[0], eye[1], eye[2]) * u);
 f20(g_eyeX, g_eyeY, g_eyeZ, d.x, d.y, d.z, 0.0, 0.0, 0.0);
 o = vec4(R_OUT(0.0), R_OUT(1.0), R_OUT(2.0), 1.0); }`;
const gi = (n) => 'g' + vm.model.globals.findIndex((v) => v.name === n);
const source = FS.replaceAll('R_OUT', 'R' + own.find((l) => lname(l) === 'OUT')).replace('uniform float eye[12];', 'uniform float eye[12]; uniform vec3 E;').replace('g_eyeX, g_eyeY, g_eyeZ', 'E.x, E.y, E.z');
fs.mkdirSync(new URL('out/', import.meta.url), { recursive: true }); fs.writeFileSync(new URL('out/rt2.frag', import.meta.url), source);
console.log(`shader: ${order.length} functions, ${loops} loops, ${arith} calculations, ${source.length} letters; ${only.length} lists in the texture (${at} items), ${own.length} as arrays of the shader, marks ${[...marks].map(lname)}`);

/* ---- the accelerator's pictures ---- */
const data = () => { const a = new Float32Array(4096 * Math.ceil(at / 4096)); let k = 0; for (const l of only) { const x = vm.lists[l].slice(); a.set(x, k); k += x.length; } return a; };
const shots = [];
for (const res of String(process.argv[3] ?? '1,2').split(',').map(Number)) for (const [view, tod] of [[1, 0], [3, 0], [5, 0], [1, 2]]) {
    const times = [];
    for (let k = 0; k < 1; k++) times.push(w.still({ view, tod, res, samples: 0 }) * 1000);
    times.sort((a, b) => a - b);
    const g = w.get; const W = g('stW'), H = g('stH'), WC = 3, TANH = 0.72; const n = W * H;
    const [R, G, B] = ['ACR', 'ACG', 'ACB'].map((x) => w.list(x).slice(0, n));
    const px = 2 * TANH / W;
    shots.push({ view, tod, W, H, ms: times[0], eye: [g('rX'), 0, g('rZ'), g('fX'), g('fY'), g('fZ'), g('uX'), g('uY'), g('uZ'), px, TANH * H / W, TANH], E: [g('eyeX'), g('eyeY'), g('eyeZ')],
        globals: Object.fromEntries(constant.map((c) => [c, Number(vm.globalGet[Number(c.slice(1))]()) || 0])), data: Buffer.from(data().buffer).toString('base64'), want: Buffer.from(new Float32Array([...R, ...G, ...B].map((x) => x / WC)).buffer).toString('base64') });
}
/* ---- the shader's ---- */
const { chromium } = createRequire(new URL('../../../entry-vibe-coding/package.json', import.meta.url))('playwright');
const server = http.createServer((q, r) => { if (q.url.startsWith('/shot')) { r.end(JSON.stringify(shots[Number(q.url.slice(5))])); return; } r.writeHead(200, { 'content-type': 'text/html' }); r.end('<!doctype html><canvas id=c></canvas>'); });
await new Promise((d) => server.listen(0, '127.0.0.1', d));
const browser = await chromium.launch({ headless: true, channel: 'chromium', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--disable-gpu-watchdog', '--disable-gpu-shader-disk-cache'] });
const page = await browser.newPage(); page.on('console', (m) => console.log('   [page]', m.text().slice(0, 600)));
await page.goto(`http://127.0.0.1:${server.address().port}/`);
const result = await Promise.race([page.evaluate(async ({ source, count }) => {
    const gl = document.getElementById('c').getContext('webgl2', { powerPreference: 'high-performance' }); gl.getExtension('EXT_color_buffer_float'); const ext = gl.getExtension('KHR_parallel_shader_compile');
    const p = gl.createProgram(); const t = performance.now();
    const hs = [[gl.VERTEX_SHADER, `#version 300 es\nvoid main() { gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0); }`], [gl.FRAGMENT_SHADER, source]].map(([k, src]) => { const h = gl.createShader(k); gl.shaderSource(h, src); gl.compileShader(h); gl.attachShader(p, h); return h; });
    gl.linkProgram(p); while (!gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR)) await new Promise((r) => setTimeout(r, 5));
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return { error: (gl.getShaderInfoLog(hs[1]) || gl.getProgramInfoLog(p) || 'lost').slice(0, 900), after: performance.now() - t };
    const out = { compileMs: Math.round(performance.now() - t), shots: [] };
    const f32 = (b64) => new Float32Array(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer);
    gl.useProgram(p); let tex = null;
    for (let s = 0; s < count; s++) {
        const S = await (await fetch('/shot' + s)).json(); const { W, H } = S; const d = f32(S.data); const want = f32(S.want);
        if (tex) gl.deleteTexture(tex); tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R32F, 4096, d.length / 4096); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 4096, d.length / 4096, gl.RED, gl.FLOAT, d);
        const rt = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rt); gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA32F, W, H); const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rt); gl.viewport(0, 0, W, H);
        gl.uniform1fv(gl.getUniformLocation(p, 'eye'), S.eye); gl.uniform3fv(gl.getUniformLocation(p, 'E'), S.E); for (const [g, v] of Object.entries(S.globals)) gl.uniform1f(gl.getUniformLocation(p, g), v);
        const got = new Float32Array(W * H * 4); const times = [];
        if (s === 0) { const until = performance.now() + 1200; while (performance.now() < until) { gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, got); } } // (a card that rested is slow at first)
        for (let k = 0; k < 9; k++) { const a = performance.now(); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, W, H, gl.RGBA, gl.FLOAT, got); times.push(performance.now() - a); }
        const first = times[0]; times.sort((a, b) => a - b); const n = W * H; let differ = 0, seen = 0;
        const show = (x) => Math.round(255 * Math.pow(Math.min(Math.max(x, 0), 1), 1 / 2.2));
        for (let i = 0; i < n; i++) { let m = 0; let exact = true; for (let c = 0; c < 3; c++) { const x = got[i * 4 + c], y = want[c * n + i]; if (x !== y) exact = false; m = Math.max(m, Math.abs(show(x) - show(y))); } if (!exact) differ++; if (m > 16) seen++; }
        { const c = document.createElement('canvas'); c.width = W; c.height = H * 3; const x = c.getContext('2d'); const im = x.createImageData(W, H * 3);
          for (let i = 0; i < n; i++) { const d = []; for (let k = 0; k < 3; k++) { const a = show(want[k * n + i]), b = show(got[i * 4 + k]); im.data[i * 4 + k] = a; im.data[(n + i) * 4 + k] = b; d.push(Math.abs(a - b)); } const m = Math.max(...d) > 16 ? 255 : 0; for (let k = 0; k < 3; k++) im.data[(2 * n + i) * 4 + k] = m; im.data[i * 4 + 3] = im.data[(n + i) * 4 + 3] = im.data[(2 * n + i) * 4 + 3] = 255; }
          x.putImageData(im, 0, 0); (out.pics ??= []).push(c.toDataURL('image/png')); }
        out.shots.push({ place: S.view, light: S.tod, size: `${W}x${H}`, cpuMs: Math.round(S.ms), gpuMs: +times[4].toFixed(1), firstMs: Math.round(first), notBitForBit: (differ / n * 100).toFixed(1) + '%', plainlyDifferent: (seen / n * 100).toFixed(2) + '%', lost: gl.isContextLost(), error: gl.getError() });
    }
    return out;
}, { source, count: shots.length }), new Promise((d) => setTimeout(() => d('more than 60 s'), 60000))]).catch((e) => e.message);
result.pics?.forEach((p, i) => fs.writeFileSync(new URL(`out/pic${i}.png`, import.meta.url), Buffer.from(p.split(',')[1], 'base64'))); delete result.pics; console.log(JSON.stringify(result, null, 1));
await Promise.race([browser.close(), new Promise((d) => setTimeout(d, 2000))]);
process.exit(0);
