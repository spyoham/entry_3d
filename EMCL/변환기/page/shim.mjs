// 변환기가 쓰는 Node 의 것들을 브라우저에서 대신하는 것: Buffer, sha1, crc32, gzip
const utf8 = new TextEncoder(), read = new TextDecoder('utf-8');
export class Buffer extends Uint8Array {
    static from(x, kind) {
        if (typeof x === 'string') {
            if (kind === 'base64') { const s = atob(x.replace(/[^A-Za-z0-9+/]/g, '')), b = new Buffer(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; }
            x = utf8.encode(x);
        }
        return x instanceof Buffer ? x : x instanceof Uint8Array ? new Buffer(x.buffer, x.byteOffset, x.length) : new Buffer(x);
    }
    static alloc(n) { return new Buffer(n); }
    static byteLength(s) { return utf8.encode(s).length; }
    static concat(list) { const all = new Buffer(list.reduce((n, b) => n + b.length, 0)); let at = 0; for (const b of list) { all.set(b, at); at += b.length; } return all; }
    view() { return new DataView(this.buffer, this.byteOffset, this.length); }
    readUInt16BE(i) { return this.view().getUint16(i); }
    readUInt32BE(i) { return this.view().getUint32(i); }
    readUInt16LE(i) { return this.view().getUint16(i, true); }
    readUInt32LE(i) { return this.view().getUint32(i, true); }
    write(s, at, most) { const b = utf8.encode(s).subarray(0, most); this.set(b, at); return b.length; }
    toString(kind = 'utf8', from = 0, to = this.length) { const part = this.subarray(from, to); return kind === 'utf8' ? read.decode(part) : Array.from(part, (c) => String.fromCharCode(c)).join(''); }
}

function sha1(bytes) {
    const long = bytes.length, size = ((long + 8) >> 6) + 1, tail = new Uint8Array(size * 64 - (long & ~63)), w = new Int32Array(80);
    tail.set(bytes.subarray(long & ~63)); tail[long & 63] = 128;
    new DataView(tail.buffer).setUint32(tail.length - 8, Math.floor(long / 0x20000000)); new DataView(tail.buffer).setUint32(tail.length - 4, (long << 3) >>> 0);
    let a = 0x67452301, b = 0xefcdab89 | 0, c = 0x98badcfe | 0, d = 0x10325476, e = 0xc3d2e1f0 | 0;
    const run = (m, from, to) => {
        for (let at = from; at < to; at += 64) {
            for (let i = 0; i < 16; i++) { const k = at + i * 4; w[i] = (m[k] << 24) | (m[k + 1] << 16) | (m[k + 2] << 8) | m[k + 3]; }
            for (let i = 16; i < 80; i++) { const x = w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16]; w[i] = (x << 1) | (x >>> 31); }
            let p = a, q = b, r = c, s = d, t = e;
            for (let i = 0; i < 80; i++) {
                const f = i < 20 ? ((q & r) | (~q & s)) + 0x5a827999 : i < 40 ? (q ^ r ^ s) + 0x6ed9eba1 : i < 60 ? ((q & r) | (q & s) | (r & s)) - 0x70e44324 : (q ^ r ^ s) - 0x359d3e2a, n = (((p << 5) | (p >>> 27)) + f + t + w[i]) | 0;
                t = s; s = r; r = (q << 30) | (q >>> 2); q = p; p = n;
            }
            a = (a + p) | 0; b = (b + q) | 0; c = (c + r) | 0; d = (d + s) | 0; e = (e + t) | 0;
        }
    };
    run(bytes, 0, long & ~63); run(tail, 0, tail.length);
    const out = new DataView(new ArrayBuffer(20)); [a, b, c, d, e].forEach((v, i) => out.setInt32(i * 4, v));
    return new Uint8Array(out.buffer);
}
export const crypto = { createHash() { let body = new Uint8Array(0); return { update(x) { body = typeof x === 'string' ? utf8.encode(x) : x; return this; }, digest(kind) { const h = sha1(body); return kind === 'hex' ? Array.from(h, (v) => v.toString(16).padStart(2, '0')).join('') : btoa(String.fromCharCode(...h)); } }; } };
export const fs = {}, path = {}, zlib = {};        // (여기서는 쓰이지 않음)

const CRC = Int32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
export function crc32(b) { let c = -1; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; }

/** 압축을 풀거나 하는 흐름을 끝까지 읽음. failed: 도중에 난 오류 (뒤에 군더더기가 붙은 파일도 오류로 끝나므로, 그때까지 나온 것을 함께 줌) */
async function flow(bytes, stream) {
    const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader(), parts = [];
    let failed = null;
    try { for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); } } catch (e) { failed = e; }
    return { body: Buffer.concat(parts), failed };
}
export const gzip = async (bytes) => (await flow(bytes, new CompressionStream('gzip'))).body;
/** at 까지는 크게, 거기서부터는 step 씩 넣으며 풂 -> { body, at: 넣다가 막힌 조각의 처음 } */
async function slowly(bytes, at, step) {
    const s = new DecompressionStream('gzip'), w = s.writable.getWriter(), r = s.readable.getReader(), parts = [];
    const reading = (async () => { try { for (;;) { const { done, value } = await r.read(); if (done) break; parts.push(value); } } catch { /* 군더더기에 닿음 */ } })();
    let i = 0;
    try { while (i < bytes.length) { const n = i < at ? Math.min(32768, at - i) : step; await w.write(bytes.subarray(i, i + n)); i += n; } await w.close(); } catch { /* 여기까지 */ }
    await reading;
    return { body: Buffer.concat(parts), at: i };
}
/** 뒤에 군더더기가 붙은 파일도 끝까지 읽음: 한꺼번에 넣으면 브라우저가 마지막 조각을 버리므로, 막히는 자리를 좁혀 감 */
export async function gunzip(bytes) {
    const all = await flow(bytes, new DecompressionStream('gzip'));
    if (!all.failed) return all;
    let r = { at: 0 };
    for (const step of [32768, 512, 16, 1]) { r = await slowly(bytes, r.at, step); if (r.at >= bytes.length) break; }
    return { body: r.body, failed: all.failed };
}
export const inflate = async (bytes) => { const r = await flow(bytes, new DecompressionStream('deflate-raw')); if (r.failed && !r.body.length) throw new Error('압축을 풀지 못했습니다'); return r.body; };
