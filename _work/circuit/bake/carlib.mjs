import fs from 'node:fs'; import path from 'node:path'; import url from 'node:url';
export const HERE = path.join(path.dirname(url.fileURLToPath(import.meta.url)), '..');
export function load(uid) {
    const m = JSON.parse(fs.readFileSync(path.join(HERE, 'out/cars', uid + '.json'), 'utf8')), b = fs.readFileSync(path.join(HERE, 'out/cars', uid + '.bin'));
    const f = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
    for (const p of m.parts) { p.pos = f.subarray(p.at, p.at + p.tris * 9); p.nrm = f.subarray(p.at + p.tris * 9, p.at + p.tris * 18); p.uv = f.subarray(p.at + p.tris * 18, p.at + p.tris * 24); }
    m.pic = (i) => { const r = fs.readFileSync(path.join(HERE, 'out/cars', `${uid}_${i}.rgba`)); return { w: m.pics[i].w, h: m.pics[i].h, d: r }; };
    return m;
}
export const box = (pos, sel) => { const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let i = 0; i < pos.length; i += 3) { if (sel && !sel(pos[i], pos[i + 1], pos[i + 2])) continue; for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], pos[i + k]); b[k + 3] = Math.max(b[k + 3], pos[i + k]); } } return b; };
