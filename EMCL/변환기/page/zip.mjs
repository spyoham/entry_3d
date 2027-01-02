// zip 읽기와 쓰기 (쓸 때는 압축하지 않음: 안에 든 것이 거의 이미 압축된 것)
import { Buffer, crc32, inflate } from './shim.mjs';
const name = (b, utf) => { try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder(utf ? 'utf-8' : 'euc-kr').decode(b); } };
export async function readZip(bytes) {
    const b = Buffer.from(bytes), out = new Map();
    let end = b.length - 22;
    while (end >= 0 && b.readUInt32LE(end) !== 0x06054b50) end--;
    if (end < 0) throw new Error('zip 파일이 아니거나 끝이 잘렸습니다');
    for (let i = 0, at = b.readUInt32LE(end + 16); i < b.readUInt16LE(end + 10); i++) {
        const way = b.readUInt16LE(at + 10), size = b.readUInt32LE(at + 20), n = b.readUInt16LE(at + 28), local = b.readUInt32LE(at + 42), file = name(b.subarray(at + 46, at + 46 + n), b.readUInt16LE(at + 8) & 2048);
        const from = local + 30 + b.readUInt16LE(local + 26) + b.readUInt16LE(local + 28), body = b.subarray(from, from + size);
        if (!/[\\/]$/.test(file)) { if (way !== 0 && way !== 8) throw new Error(`zip 안의 '${file}' 은 풀 수 없는 방식으로 압축되어 있습니다`); out.set(file, way ? await inflate(body) : body); }
        at += 46 + n + b.readUInt16LE(at + 30) + b.readUInt16LE(at + 32);
    }
    return out;
}
export function makeZip(files) {
    const parts = [], heads = [], now = new Date(), time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1), day = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    let at = 0;
    for (const [file, body] of files) {
        const n = Buffer.from(file), h = Buffer.alloc(46), v = h.view();
        v.setUint32(0, 0x02014b50, true); v.setUint16(4, 20, true); v.setUint16(6, 20, true); v.setUint16(8, 2048, true); v.setUint16(12, time, true); v.setUint16(14, day, true);
        v.setUint32(16, crc32(body), true); v.setUint32(20, body.length, true); v.setUint32(24, body.length, true); v.setUint16(28, n.length, true); v.setUint32(42, at, true);
        const local = Buffer.alloc(30); local.set(h.subarray(6, 32), 4); local.view().setUint32(0, 0x04034b50, true);
        parts.push(local, n, body); heads.push(h, n); at += 30 + n.length + body.length;
    }
    const size = heads.reduce((s, h) => s + h.length, 0), end = Buffer.alloc(22), v = end.view();
    v.setUint32(0, 0x06054b50, true); v.setUint16(8, files.size, true); v.setUint16(10, files.size, true); v.setUint32(12, size, true); v.setUint32(16, at, true);
    return Buffer.concat([...parts, ...heads, end]);
}
