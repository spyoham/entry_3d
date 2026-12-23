// The exact 64-bit floats in WebGPU: the kernel of micro.mjs, and how long code of so many operations takes to be made.
//   node wgpu.mjs <kernel|f32|f64> [ops,ops,...] [limit s]
import { createRequire } from 'node:module';
import http from 'node:http';
const [kind, sizes = '', limit = '45'] = process.argv.slice(2);
const { chromium } = createRequire(new URL('../../../entry-vibe-coding/package.json', import.meta.url))('playwright');
const server = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end('<!doctype html>'); });
await new Promise((d) => server.listen(0, '127.0.0.1', d));
const browser = await chromium.launch({ headless: true, channel: 'chromium', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-webgpu', '--disable-gpu-watchdog', '--disable-gpu-shader-disk-cache'] });
const SOFT = `
fn mul32(a: u32, b: u32) -> vec2u { let al = a & 65535u; let ah = a >> 16u; let bl = b & 65535u; let bh = b >> 16u; let ll = al * bl; let lh = al * bh; let hl = ah * bl; let hh = ah * bh; let m = (ll >> 16u) + (lh & 65535u) + (hl & 65535u); return vec2u(hh + (lh >> 16u) + (hl >> 16u) + (m >> 16u), (m << 16u) | (ll & 65535u)); }
fn add64(a: vec2u, b: vec2u) -> vec2u { let l = a.y + b.y; return vec2u(a.x + b.x + select(0u, 1u, l < a.y), l); }
fn sub64(a: vec2u, b: vec2u) -> vec2u { return vec2u(a.x - b.x - select(0u, 1u, a.y < b.y), a.y - b.y); }
fn lt64(a: vec2u, b: vec2u) -> bool { return a.x < b.x || (a.x == b.x && a.y < b.y); }
fn shl64(a: vec2u, n: u32) -> vec2u { if (n == 0u) { return a; } if (n < 32u) { return vec2u((a.x << n) | (a.y >> (32u - n)), a.y << n); } return vec2u(a.y << (n - 32u), 0u); }
fn shrS(a: vec2u, n: u32) -> vec2u {
  if (n == 0u) { return a; }
  if (n < 32u) { return vec2u(a.x >> n, (a.y >> n) | (a.x << (32u - n)) | select(0u, 1u, (a.y << (32u - n)) != 0u)); }
  if (n == 32u) { return vec2u(0u, a.x | select(0u, 1u, a.y != 0u)); }
  if (n < 64u) { return vec2u(0u, (a.x >> (n - 32u)) | select(0u, 1u, ((a.x << (64u - n)) | a.y) != 0u)); }
  return vec2u(0u, select(0u, 1u, (a.x | a.y) != 0u)); }
fn pack(sign: u32, e: i32, m0: vec2u) -> vec2u { let r = m0.y & 7u; var m = vec2u(m0.x >> 3u, (m0.y >> 3u) | (m0.x << 29u)); if (r > 4u || (r == 4u && (m.y & 1u) == 1u)) { m = add64(m, vec2u(0u, 1u)); } if (e <= 0) { return vec2u(sign, 0u); } return add64(vec2u(sign | (u32(e - 1) << 20u), 0u), m); }
fn fadd(a0: vec2u, b0: vec2u) -> vec2u {
  var a = a0; var b = b0;
  if (lt64(vec2u(a.x & 0x7fffffffu, a.y), vec2u(b.x & 0x7fffffffu, b.y))) { a = b0; b = a0; }
  var ea = i32((a.x >> 20u) & 2047u); let eb = i32((b.x >> 20u) & 2047u);
  if (eb == 0) { if (ea == 0) { return vec2u(a.x & b.x & 0x80000000u, 0u); } return a; }
  let ma = shl64(vec2u((a.x & 0xfffffu) | 0x100000u, a.y), 3u); let mb = shrS(shl64(vec2u((b.x & 0xfffffu) | 0x100000u, b.y), 3u), u32(min(ea - eb, 63)));
  let sign = a.x & 0x80000000u;
  if (((a.x ^ b.x) & 0x80000000u) == 0u) { var m = add64(ma, mb); if (m.x >= 0x1000000u) { m = shrS(m, 1u); ea++; } return pack(sign, ea, m); }
  let m = sub64(ma, mb); if ((m.x | m.y) == 0u) { return vec2u(0u); }
  let n = select(24 + countLeadingZeros(m.y), countLeadingZeros(m.x) - 8, m.x != 0u) ;
  return pack(sign, ea - i32(n), shl64(m, u32(n))); }
fn fmul(a: vec2u, b: vec2u) -> vec2u {
  let sign = (a.x ^ b.x) & 0x80000000u; let ea = i32((a.x >> 20u) & 2047u); let eb = i32((b.x >> 20u) & 2047u);
  if (ea == 0 || eb == 0) { return vec2u(sign, 0u); }
  let ah = (a.x & 0xfffffu) | 0x100000u; let bh = (b.x & 0xfffffu) | 0x100000u;
  let ll = mul32(a.y, b.y); let lh = mul32(a.y, bh); let hl = mul32(ah, b.y); let hh = mul32(ah, bh);
  let s = ll.x + lh.y; let s2 = s + hl.y; let c = select(0u, 1u, s < ll.x) + select(0u, 1u, s2 < s);
  let hi = add64(hh, add64(vec2u(0u, lh.x), add64(vec2u(0u, hl.x), vec2u(0u, c))));
  var e = ea + eb - 1023; var m = vec2u((hi.x << 15u) | (hi.y >> 17u), (hi.y << 15u) | (s2 >> 17u)); var rest = ((s2 << 15u) | ll.y) != 0u;
  if (m.x >= 0x1000000u) { rest = rest || (m.y & 1u) != 0u; m = vec2u(m.x >> 1u, (m.y >> 1u) | (m.x << 31u)); e++; }
  if (rest) { m.y |= 1u; }
  return pack(sign, e, m); }`;
function shader(ops) {
    let s = 7 + ops; const r = (n) => { s = (s * 48271) % 2147483647; return s % n; };
    const f64 = kind === 'f64'; const T = f64 ? 'vec2u' : 'f32';
    const add = (a, b) => (f64 ? `fadd(${a},${b})` : `(${a}+${b})`); const mul = (a, b) => (f64 ? `fmul(${a},${b})` : `(${a}*${b})`);
    const less = (a, b) => (f64 ? `lt64(${a},${b})` : `(${a}<${b})`);
    let body = ''; let n = 0; const v = () => 'v' + r(24);
    const line = () => { n += 2; return `${v()} = ${add(mul(v(), v()), v())};\n`; };
    while (n < ops) { const k = r(10); if (k < 3) { body += `if (${less(v(), v())}) { ${line()}${line()} } else { ${line()} }\n`; } else if (k === 3) body += `${v()} = at(i32(${f64 ? v() + '.x >> 12u' : v() + ' * 100.0'}));\n`; else body += line(); }
    return `${f64 ? SOFT : ''}
@group(0) @binding(0) var<storage, read> D: array<${T}>; @group(0) @binding(1) var<storage, read_write> O: array<${T}>;
fn at(i: i32) -> ${T} { return D[u32(i) & 4095u]; }
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) { ${Array.from({ length: 24 }, (_, i) => `var v${i} = at(i32(id.x) * ${i + 1} + ${i});`).join(' ')}
for (var i = 0; i < i32(arrayLength(&D)); i++) {\n${body}}
O[id.x] = ${f64 ? 'v0 ^ v1 ^ v2 ^ v3 ^ v4 ^ v5 ^ v6 ^ v7' : Array.from({ length: 24 }, (_, i) => 'v' + i).join('+')}; }`;
}
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${server.address().port}/`);
if (kind === 'kernel') {
    console.log(JSON.stringify(await page.evaluate(async (SOFT) => {
        const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }); const dev = await adapter.requestDevice();
        const W = 512, H = 288, N = 256;
        const t0 = performance.now();
        const mod = dev.createShaderModule({ code: `${SOFT}
@group(0) @binding(0) var<storage, read> C: array<vec2u>; @group(0) @binding(1) var<storage, read_write> O: array<vec4u>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) { let cx = C[id.x].yx; let cy = C[${W}u + id.y].yx; var x = vec2u(0u); var y = vec2u(0u);
 for (var i = 0; i < ${N}; i++) { let xy = fmul(x, y); var yy = fmul(y, y); yy.x ^= 0x80000000u; let t = fadd(fadd(fmul(x, x), yy), cx); y = fadd(fadd(xy, xy), cy); x = t; } O[id.y * ${W}u + id.x] = vec4u(x, y); }` });
        const pipe = await dev.createComputePipelineAsync({ layout: 'auto', compute: { module: mod, entryPoint: 'main' } });
        const compileMs = performance.now() - t0;
        const C = new Float64Array(W + H); for (let i = 0; i < W; i++) C[i] = (i / 256 - 1) * 0.2; for (let j = 0; j < H; j++) C[W + j] = (j / 256 - 0.5) * 0.2;
        const cb = dev.createBuffer({ size: C.byteLength, usage: 128 | 8 }); dev.queue.writeBuffer(cb, 0, C);
        const size = W * H * 16; const ob = dev.createBuffer({ size, usage: 128 | 4 }); const rb = dev.createBuffer({ size, usage: 1 | 8 });
        const bind = dev.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: cb } }, { binding: 1, resource: { buffer: ob } }] });
        const times = []; let got;
        for (let k = 0; k < 12; k++) { const a = performance.now(); const e = dev.createCommandEncoder(); const p = e.beginComputePass(); p.setPipeline(pipe); p.setBindGroup(0, bind); p.dispatchWorkgroups(W / 8, H / 8); p.end(); e.copyBufferToBuffer(ob, 0, rb, 0, size); dev.queue.submit([e.finish()]); await rb.mapAsync(1); got = new Uint32Array(rb.getMappedRange().slice(0)); rb.unmap(); times.push(performance.now() - a); }
        times.sort((a, b) => a - b);
        let bad = 0;
        for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const cx = C[i], cy = C[W + j]; const o = new Float64Array(2); let x = 0, y = 0; for (let k = 0; k < N; k++) { const t = x * x - y * y + cx; y = x * y + x * y + cy; x = t; } o[0] = x; o[1] = y; const u = new Uint32Array(o.buffer); const at = (j * W + i) * 4; if (u[1] !== got[at] || u[0] !== got[at + 1]) bad++; if (u[3] !== got[at + 2] || u[2] !== got[at + 3]) bad++; }
        return { compileMs: Math.round(compileMs), ms: +times[6].toFixed(2), differentFromTheCpu: `${bad} of ${W * H * 2}` };
    }, SOFT)));
} else for (const ops of sizes.split(',').map(Number)) {
    const job = page.evaluate(async (code) => {
        const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }); const dev = await adapter.requestDevice();
        const t = performance.now(); const mod = dev.createShaderModule({ code });
        const info = (await mod.getCompilationInfo()).messages.filter((m) => m.type === 'error')[0]; if (info) return 'FAILED ' + info.message;
        try { await dev.createComputePipelineAsync({ layout: 'auto', compute: { module: mod, entryPoint: 'main' } }); } catch (e) { return `FAILED after ${((performance.now() - t) / 1000).toFixed(1)} s: ${e.message.slice(0, 150)}`; }
        return ((performance.now() - t) / 1000).toFixed(2) + ' s';
    }, shader(ops)).catch((e) => 'broke: ' + e.message.slice(0, 150));
    const r = await Promise.race([job, new Promise((d) => setTimeout(() => d(null), Number(limit) * 1000))]);
    console.log('WebGPU', kind, ops, 'operations:', r ?? `more than ${limit} s`);
    if (r === null) break;
}
await Promise.race([browser.close(), new Promise((d) => setTimeout(d, 2000))]);
process.exit(0);
