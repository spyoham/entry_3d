// What WebGL2 can do for calculation on this machine: node micro.mjs [--software]
import { createRequire } from 'node:module';
import http from 'node:http';
const { chromium } = createRequire(new URL('../../../entry-vibe-coding/package.json', import.meta.url))('playwright');
const software = process.argv.includes('--software');
const server = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end('<!doctype html><canvas id=c></canvas>'); });
await new Promise((d) => server.listen(0, '127.0.0.1', d));
const browser = await chromium.launch(software
    ? { headless: true, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }
    : { headless: true, channel: 'chromium', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
page.on('console', (m) => console.log('   [page]', m.text()));
await page.goto(`http://127.0.0.1:${server.address().port}/`);

const out = await page.evaluate(async () => {
    const res = {};
    const gl = document.getElementById('c').getContext('webgl2', { antialias: false, powerPreference: 'high-performance' });
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    res.gpu = gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL);
    res.floatTargets = Boolean(gl.getExtension('EXT_color_buffer_float'));
    res.maxTexture = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    res.maxTexturesInAShader = gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS);
    res.maxDrawBuffers = gl.getParameter(gl.MAX_DRAW_BUFFERS);
    res.uniformVectors = gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS);
    const hp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
    res.highpBits = hp.precision;
    res.parallelCompile = Boolean(gl.getExtension('KHR_parallel_shader_compile'));
    res.webgpu = 'gpu' in navigator;
    if (res.webgpu) { try { const a = await navigator.gpu.requestAdapter(); res.webgpuAdapter = a ? { f64: false, features: [...a.features].filter((f) => /f16|subgroup|timestamp/.test(f)), storage: a.limits.maxStorageBufferBindingSize } : null; } catch (e) { res.webgpuAdapter = String(e); } }

    const VS = `#version 300 es
    void main() { gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0); }`;
    const prog = (fs) => {
        const t = performance.now();
        const p = gl.createProgram();
        for (const [k, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(k); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
        gl.linkProgram(p);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
        p.ms = performance.now() - t;
        return p;
    };
    const target = (w, h, internal, format, type) => {
        const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, internal, w, h);
        const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('target');
        return { fb, w, h, format, type, tex };
    };
    const median = (a) => { a.sort((x, y) => x - y); return a[a.length >> 1]; };
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

    /* 1. there and back: a frame that draws next to nothing and reads the answer */
    res.roundTrip = {};
    const tiny = prog(`#version 300 es
    precision highp float; uniform float u; out vec4 o; void main() { o = vec4(gl_FragCoord.xy * u, u, 1.0); }`);
    const uAt = gl.getUniformLocation(tiny, 'u');
    for (const [w, h] of [[16, 16], [352, 198], [960, 540]]) {
        for (const [name, i, f, t, A] of [['rgba32f', gl.RGBA32F, gl.RGBA, gl.FLOAT, Float32Array], ['rgba8', gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, Uint8Array]]) {
            const g = target(w, h, i, f, t); const buf = new A(w * h * 4); gl.viewport(0, 0, w, h); gl.useProgram(tiny);
            const times = [];
            for (let k = 0; k < 60; k++) { await sleep(4); const a = performance.now(); gl.uniform1f(uAt, k); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, w, h, f, t, buf); times.push(performance.now() - a); }
            res.roundTrip[`${w}x${h} ${name}`] = { ms: +median(times).toFixed(2), worst: +times[times.length - 3].toFixed(2) };
        }
    }

    /* 2. lists up: numbers of 64 bits made into 32 and sent */
    res.upload = {};
    for (const n of [65536, 1048576, 3145728]) {
        const F = new Float64Array(n).map((_, i) => i * 0.37); const S = new Float32Array(n); const w = 2048; const h = n / w;
        const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R32F, w, h);
        const times = []; const conv = []; const px = new Float32Array(4);
        const g = target(1, 1, gl.RGBA32F, gl.RGBA, gl.FLOAT); gl.bindTexture(gl.TEXTURE_2D, tex);
        for (let k = 0; k < 12; k++) { await sleep(5); const a = performance.now(); S.set(F); conv.push(performance.now() - a); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RED, gl.FLOAT, S); gl.viewport(0, 0, 1, 1); gl.useProgram(tiny); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, px); times.push(performance.now() - a); }
        res.upload[n] = { ms: +median(times).toFixed(2), ofThatMakingThem32Bits: +median(conv).toFixed(2) };
        gl.deleteTexture(tex);
    }

    /* 3. the same calculation in every kind of number: z = z*z + c with N rounds for every pixel (4 mul, 5 add a round), nothing left out early */
    const W = 512; const H = 288; const N = 256;
    const SOFT = `
    // 64-bit floats made of two 32-bit integers (x: high, y: low). Exact, to the last bit; subnormals are taken for 0.
    uvec2 mul32(uint a, uint b) { uint al = a & 65535u, ah = a >> 16, bl = b & 65535u, bh = b >> 16; uint ll = al * bl, lh = al * bh, hl = ah * bl, hh = ah * bh; uint m = (ll >> 16) + (lh & 65535u) + (hl & 65535u); return uvec2(hh + (lh >> 16) + (hl >> 16) + (m >> 16), (m << 16) | (ll & 65535u)); }
    uvec2 add64(uvec2 a, uvec2 b) { uint l = a.y + b.y; return uvec2(a.x + b.x + (l < a.y ? 1u : 0u), l); }
    uvec2 sub64(uvec2 a, uvec2 b) { return uvec2(a.x - b.x - (a.y < b.y ? 1u : 0u), a.y - b.y); }
    bool lt64(uvec2 a, uvec2 b) { return a.x < b.x || (a.x == b.x && a.y < b.y); }
    uvec2 shl64(uvec2 a, int n) { return n == 0 ? a : n < 32 ? uvec2((a.x << n) | (a.y >> (32 - n)), a.y << n) : uvec2(a.y << (n - 32), 0u); }
    uvec2 shrS(uvec2 a, int n) { // to the right, what falls out is kept in the last bit
        if (n == 0) return a;
        if (n < 32) return uvec2(a.x >> n, (a.y >> n) | (a.x << (32 - n)) | ((a.y << (32 - n)) != 0u ? 1u : 0u));
        if (n == 32) return uvec2(0u, a.x | (a.y != 0u ? 1u : 0u));
        if (n < 64) return uvec2(0u, (a.x >> (n - 32)) | (((a.x << (64 - n)) | a.y) != 0u ? 1u : 0u));
        return uvec2(0u, (a.x | a.y) != 0u ? 1u : 0u);
    }
    int top(uint x) { int n = 0; if (x >= 65536u) { x >>= 16; n += 16; } if (x >= 256u) { x >>= 8; n += 8; } if (x >= 16u) { x >>= 4; n += 4; } if (x >= 4u) { x >>= 2; n += 2; } return n + int(x >> 1); }
    // m has its first bit at 55 (three bits more than wanted): rounded to the nearest, ties to even
    uvec2 pack(uint sign, int e, uvec2 m) { uint r = m.y & 7u; m = uvec2(m.x >> 3, (m.y >> 3) | (m.x << 29)); if (r > 4u || (r == 4u && (m.y & 1u) == 1u)) m = add64(m, uvec2(0u, 1u)); if (e <= 0) return uvec2(sign, 0u); return add64(uvec2(sign | (uint(e - 1) << 20), 0u), m); }
    uvec2 fadd(uvec2 a, uvec2 b) {
        if (lt64(uvec2(a.x & 0x7fffffffu, a.y), uvec2(b.x & 0x7fffffffu, b.y))) { uvec2 t = a; a = b; b = t; }
        int ea = int((a.x >> 20) & 2047u), eb = int((b.x >> 20) & 2047u);
        if (eb == 0) return ea == 0 ? uvec2(a.x & b.x & 0x80000000u, 0u) : a;
        uvec2 ma = shl64(uvec2((a.x & 0xfffffu) | 0x100000u, a.y), 3), mb = shrS(shl64(uvec2((b.x & 0xfffffu) | 0x100000u, b.y), 3), min(ea - eb, 63));
        uint sign = a.x & 0x80000000u;
        if (((a.x ^ b.x) & 0x80000000u) == 0u) { uvec2 m = add64(ma, mb); if (m.x >= 0x1000000u) { m = shrS(m, 1); ea++; } return pack(sign, ea, m); }
        uvec2 m = sub64(ma, mb);
        if ((m.x | m.y) == 0u) return uvec2(0u);
        int t = m.x != 0u ? 32 + top(m.x) : top(m.y); int n = 55 - t;
        return pack(sign, ea - n, shl64(m, n));
    }
    uvec2 fmul(uvec2 a, uvec2 b) {
        uint sign = (a.x ^ b.x) & 0x80000000u; int ea = int((a.x >> 20) & 2047u), eb = int((b.x >> 20) & 2047u);
        if (ea == 0 || eb == 0) return uvec2(sign, 0u);
        uint ah = (a.x & 0xfffffu) | 0x100000u, bh = (b.x & 0xfffffu) | 0x100000u;
        uvec2 ll = mul32(a.y, b.y), lh = mul32(a.y, bh), hl = mul32(ah, b.y), hh = mul32(ah, bh);
        uint c1 = ll.x; uint c = 0u; uint s = c1 + lh.y; c += s < c1 ? 1u : 0u; uint s2 = s + hl.y; c += s2 < s ? 1u : 0u;
        uvec2 hi = add64(hh, add64(uvec2(0u, lh.x), add64(uvec2(0u, hl.x), uvec2(0u, c))));
        // product = hi : s2 : ll.y, its first bit at 104 or 105; the top 56 bits are wanted, the rest in the last one
        int e = ea + eb - 1023; uvec2 m = uvec2((hi.x << 15) | (hi.y >> 17), (hi.y << 15) | (s2 >> 17)); bool rest = ((s2 << 15) | ll.y) != 0u;
        if (m.x >= 0x1000000u) { rest = rest || (m.y & 1u) != 0u; m = uvec2(m.x >> 1, (m.y >> 1) | (m.x << 31)); e++; }
        if (rest) m.y |= 1u;
        return pack(sign, e, m);
    }`;
    const head = `#version 300 es
    precision highp float; precision highp int; precision highp usampler2D; uniform usampler2D CX; uniform usampler2D CY;`;
    const kinds = {
        f32: `${head} out vec4 o; void main() { float cx = (gl_FragCoord.x - 0.5) * ${(1 / 256).toExponential()} - 1.0, cy = (gl_FragCoord.y - 0.5) * ${(1 / 256).toExponential()} - 0.5; cx *= 0.2; cy *= 0.2; float x = 0.0, y = 0.0; for (int i = 0; i < ${N}; i++) { float t = x * x - y * y + cx; y = x * y + x * y + cy; x = t; } o = vec4(x, y, 0.0, 1.0); }`,
        i32: `${head} out vec4 o; void main() { int cx = int(gl_FragCoord.x) * 16 - 4000, cy = int(gl_FragCoord.y) * 16 - 2000; int x = 0, y = 0; for (int i = 0; i < ${N}; i++) { int t = ((x * x - y * y) >> 14) + cx; y = ((x * y + x * y) >> 14) + cy; x = t; } o = vec4(x, y, 0.0, 1.0); }`,
        'df64 (two f32, about 48 bits)': `${head} out vec4 o; uniform float one;
          vec2 two(float a, float b) { float s = a + b; float v = (s - a) * one; return vec2(s, (a - (s - v)) + (b - v)); }
          vec2 q(float a, float b) { float s = a + b; return vec2(s, b - (s - a) * one); }
          vec2 add(vec2 a, vec2 b) { vec2 s = two(a.x, b.x); return q(s.x, s.y + a.y + b.y); }
          vec2 split(float a) { float t = a * 4097.0; float h = t - (t - a) * one; return vec2(h, a - h); }
          vec2 mul(vec2 a, vec2 b) { float p = a.x * b.x; vec2 s = split(a.x), t = split(b.x); float e = ((s.x * t.x - p) + s.x * t.y + s.y * t.x) + s.y * t.y; return q(p, e + a.x * b.y + a.y * b.x); }
          void main() { vec2 cx = vec2(((gl_FragCoord.x - 0.5) * 0.00390625 - 1.0) * 0.2, 0.0), cy = vec2(((gl_FragCoord.y - 0.5) * 0.00390625 - 0.5) * 0.2, 0.0); vec2 x = vec2(0.0), y = vec2(0.0); for (int i = 0; i < ${N}; i++) { vec2 xy = mul(x, y); vec2 t = add(add(mul(x, x), -mul(y, y)), cx); y = add(add(xy, xy), cy); x = t; } o = vec4(x, y); }`,
        'f64 exact (integers)': `${head} ${SOFT} out uvec4 o; void main() { uvec2 cx = texelFetch(CX, ivec2(gl_FragCoord.x, 0), 0).xy, cy = texelFetch(CY, ivec2(gl_FragCoord.y, 0), 0).xy; uvec2 x = uvec2(0u), y = uvec2(0u); for (int i = 0; i < ${N}; i++) { uvec2 xy = fmul(x, y); uvec2 yy = fmul(y, y); yy.x ^= 0x80000000u; uvec2 t = fadd(fadd(fmul(x, x), yy), cx); y = fadd(fadd(xy, xy), cy); x = t; } o = uvec4(x, y); }`,
    };
    // the numbers of the picture, as WebAssembly's floats would have them
    const cxs = new Float64Array(W).map((_, i) => (i / 256 - 1) * 0.2); const cys = new Float64Array(H).map((_, i) => (i / 256 - 0.5) * 0.2);
    const bitsTex = (v, unit) => { const u = new Uint32Array(v.buffer); const rg = new Uint32Array(v.length * 2); for (let i = 0; i < v.length; i++) { rg[i * 2] = u[i * 2 + 1]; rg[i * 2 + 1] = u[i * 2]; } const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RG32UI, v.length, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, v.length, 1, gl.RG_INTEGER, gl.UNSIGNED_INT, rg); };
    bitsTex(cxs, 1); bitsTex(cys, 2); gl.activeTexture(gl.TEXTURE0);
    const js = (n) => { const o = new Float64Array(W * H * 2); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const cx = cxs[i], cy = cys[j]; let x = 0, y = 0; for (let k = 0; k < n; k++) { const t = x * x - y * y + cx; y = x * y + x * y + cy; x = t; } o[(j * W + i) * 2] = x; o[(j * W + i) * 2 + 1] = y; } return o; };
    js(4); js(16);
    let exact; { const t = []; for (let k = 0; k < 5; k++) { const a = performance.now(); exact = js(N); t.push(performance.now() - a); } res.kernel = { 'CPU f64, one thread': { ms: +median(t).toFixed(2) } }; }
    for (const [name0, fs0] of Object.entries(kinds)) for (const open of [false, true]) { const name = name0 + (open ? ' (rounds from outside)' : ''); const fs = open ? fs0.replace('#version 300 es', '#version 300 es\nuniform int ROUNDS;').replace(`i < ${N}`, 'i < ROUNDS') : fs0;
        const p = prog(fs); gl.useProgram(p); if (open) gl.uniform1i(gl.getUniformLocation(p, 'ROUNDS'), N);
        gl.uniform1i(gl.getUniformLocation(p, 'CX'), 1); gl.uniform1i(gl.getUniformLocation(p, 'CY'), 2); const one = gl.getUniformLocation(p, 'one'); if (one) gl.uniform1f(one, 1);
        const ui = name.startsWith('f64');
        const g = ui ? target(W, H, gl.RGBA32UI, gl.RGBA_INTEGER, gl.UNSIGNED_INT) : target(W, H, gl.RGBA32F, gl.RGBA, gl.FLOAT);
        const buf = ui ? new Uint32Array(W * H * 4) : new Float32Array(W * H * 4);
        gl.viewport(0, 0, W, H);
        const times = [];
        for (let k = 0; k < 9; k++) { const a = performance.now(); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, W, H, g.format, g.type, buf); times.push(performance.now() - a); }
        const r = { ms: +median(times).toFixed(2), compileMs: +p.ms.toFixed(0) };
        if (ui) { const u = new Uint32Array(exact.buffer); let bad = 0; for (let i = 0; i < W * H; i++) for (const c of [0, 1]) if (u[(i * 2 + c) * 2 + 1] !== buf[i * 4 + c * 2] || u[(i * 2 + c) * 2] !== buf[i * 4 + c * 2 + 1]) bad++; r.differentFromTheCpu = `${bad} of ${W * H * 2}`; } else if (!name.startsWith('i32')) {
            const df = name.startsWith('df'); let bad = 0; let worst = 0;
            for (let i = 0; i < W * H; i++) for (const c of [0, 1]) { const want = exact[i * 2 + c]; const got = df ? buf[i * 4 + c * 2] + buf[i * 4 + c * 2 + 1] : buf[i * 4 + c]; if (got !== want) bad++; const d = Math.abs(got - want); if (d > worst) worst = d; }
            r.differentFromTheCpu = `${bad} of ${W * H * 2}, by at most ${worst.toExponential(1)}`;
        }
        res.kernel[name] = r;
    }
    return res;
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
server.close();
