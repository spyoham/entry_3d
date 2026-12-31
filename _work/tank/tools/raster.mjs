// A tank's parts drawn by the processor, from any place, in a second and without waiting for the graphics card: what tools/photo.mjs and tools/sides.mjs share.
import path from 'node:path'; import url from 'node:url'; import { execFileSync } from 'node:child_process';
import { mesh } from '../bake/mesh.mjs'; import { MATS } from '../bake/parts.mjs';
export const HERE = path.join(path.dirname(url.fileURLToPath(import.meta.url)), '..'), rad = Math.PI / 180;
export const tankOf = async (name) => ({ id: name, ...(await import(url.pathToFileURL(path.join(HERE, 'bake', name + '.mjs')).href)).default(MATS) });
/** a place of the turret (1) or the gun (2) of a tank whose turret is turned (degrees, to its left) and whose gun is raised */
export const pose = (T, tur = 0, gun = 0) => {
    const [tx, , tz] = T.turret, [, gy, gz] = T.gun, s = Math.sin(tur * rad), c = Math.cos(tur * rad), a = Math.sin(gun * rad), b = Math.cos(gun * rad);
    return (p, body) => { let [x, y, z] = p; if (body === 2) { const Y = y - gy, Z = z - gz; y = gy + Y * b + Z * a; z = gz + Z * b - Y * a; } if (body === 1 || body === 2) { const X = x - tx, Z = z - tz; x = tx + X * c + Z * s; z = tz + Z * c - X * s; } return [x, y, z]; };
};
/** every triangle of it as it stands: v 9 numbers each (mm), id: body * 1000 + part, m: the material. gear: 0 without wheels and tracks */
export function posed(T, { tur = 0, gun = 0, gear = 1 } = {}) {
    const V = [], id = [], m = [], put = pose(T, tur, gun), one = (t, f, body = t.b) => { for (let i = 0; i < 9; i += 3) V.push(...f([t.v[i], t.v[i + 1], t.v[i + 2]])); id.push(body * 1000 + t.p); m.push(Math.max(0, MATS.indexOf(t.m))); };
    for (const t of mesh(T, [0, 1, 2])) one(t, (p) => put(p, t.b));
    if (gear) for (const s of [1, -1]) {
        const at = (b, y, z, dy = 0, dz = 1) => { const o = T.bodies[b].o; return (p) => { const x = p[0] - o[0], v = p[1] - o[1], w = p[2] - o[2]; return [s * (T.x + x), y + w * dy + v * dz, z + w * dz - v * dy]; }; }, by = {}, of = (b) => (by[b] ??= mesh(T, [b]));
        for (const [z, y, k] of T.wheels) for (const t of of(3 + (k || 0))) one(t, at(3 + (k || 0), y, z)); for (const t of of(5)) one(t, at(5, T.sprocket[1], T.sprocket[0])); for (const t of of(6)) one(t, at(6, T.idler[1], T.idler[0]));
        const { z, y } = T.way, n = z.length / 2, last = T.bodies.length - 1; for (let i = 0; i < n; i++) { /* a link reaches from its pin to the next one, as in src/place.js */ const j = (i + 1) % n, l = Math.hypot(z[2 * j] - z[2 * i], y[2 * j] - y[2 * i]) || 1, dz = (z[2 * j] - z[2 * i]) / l, dy = (y[2 * j] - y[2 * i]) / l, b = i % 2 ? last : 7, o = T.bodies[b].o; for (const t of of(b)) one(t, (p) => { const v = p[1] - o[1], w = p[2] - o[2]; return [s * (T.x + p[0] - o[0]), y[2 * i] + w * dy - v * dz, z[2 * i] + w * dz + v * dy]; }); }
    }
    return { v: Float64Array.from(V), id: Int32Array.from(id), m: Uint8Array.from(m), n: id.length };
}
/** a camera: yaw, pitch, roll (degrees; yaw 0 looks ahead from behind it, 180 at its front, 90 at its right side), its place (mm), f in pixels, k how much it bends, the middle of the picture */
export function camera({ yaw, pitch = 0, roll = 0, at, f, k = 0, cx, cy }) {
    const a = yaw * rad, b = pitch * rad, r = roll * rad, sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(b), cb = Math.cos(b), cr = Math.cos(r), sr = Math.sin(r), w = [sa * cb, sb, ca * cb], R0 = [-ca, 0, sa], U0 = [-sa * sb, cb, -ca * sb], R = R0.map((v, i) => v * cr + U0[i] * sr), U = U0.map((v, i) => v * cr - R0[i] * sr), [X, Y, Z] = at;
    const see = (x, y, z) => { const p = x - X, q = y - Y, s = z - Z, d = p * w[0] + q * w[1] + s * w[2], u = (p * R[0] + q * R[1] + s * R[2]) / d, v = (p * U[0] + q * U[1] + s * U[2]) / d, g = 1 + k * (u * u + v * v); return [cx + f * u * g, cy - f * v * g, d]; };
    /** the way a pixel looks */
    const ray = (px, py) => { const u = (px - cx) / f, v = (cy - py) / f; let g = 1; for (let i = 0; i < 8; i++) g = 1 + k * (u * u + v * v) / (g * g); return w.map((c, i) => c + (R[i] * u + U[i] * v) / g); };
    return { see, ray, at, w, R, U, flat: 0 };
}
/** seen from very far: r to the right, u up, w the way it looks (all in the tank's space), mm a pixel, the place in the picture's middle */
export function level(r, u, w, scale, mid, cx, cy) { const dot = (a, x, y, z) => a[0] * x + a[1] * y + a[2] * z, m = [r, u].map((a) => dot(a, ...mid)); return { see: (x, y, z) => [cx + (dot(r, x, y, z) - m[0]) / scale, cy - (dot(u, x, y, z) - m[1]) / scale, dot(w, x, y, z) + 1e6], at: w.map((v) => -v * 1e6), flat: 1 }; }
/** -> for every pixel: how far, which triangle (-1 nothing), where it faces */
export function draw(P, cam, W, H) {
    const far = new Float64Array(W * H).fill(1e12), tri = new Int32Array(W * H).fill(-1), N = new Float32Array(P.n * 3), v = P.v;
    for (let t = 0; t < P.n; t++) {
        const o = t * 9, a = cam.see(v[o], v[o + 1], v[o + 2]), b = cam.see(v[o + 3], v[o + 4], v[o + 5]), c = cam.see(v[o + 6], v[o + 7], v[o + 8]); if (a[2] < 200 || b[2] < 200 || c[2] < 200) continue;
        const ar = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); const e1 = [v[o + 3] - v[o], v[o + 4] - v[o + 1], v[o + 5] - v[o + 2]], e2 = [v[o + 6] - v[o], v[o + 7] - v[o + 1], v[o + 8] - v[o + 2]], n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], l = Math.hypot(...n) || 1, s = n[0] * (cam.at[0] - v[o]) + n[1] * (cam.at[1] - v[o + 1]) + n[2] * (cam.at[2] - v[o + 2]) < 0 ? -1 : 1; for (let i = 0; i < 3; i++) N[t * 3 + i] = n[i] / l * s; if (Math.abs(ar) < 1e-7) continue;
        const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), x1 = Math.min(W - 1, Math.ceil(Math.max(a[0], b[0], c[0]))), y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), y1 = Math.min(H - 1, Math.ceil(Math.max(a[1], b[1], c[1]))), ia = 1 / a[2], ib = 1 / b[2], ic = 1 / c[2];
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const px = x + 0.5, py = y + 0.5, q = ((px - a[0]) * (c[1] - a[1]) - (py - a[1]) * (c[0] - a[0])) / ar, r = ((b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0])) / ar; if (q < -1e-6 || r < -1e-6 || q + r > 1 + 1e-6) continue; const d = cam.flat ? a[2] + (b[2] - a[2]) * q + (c[2] - a[2]) * r : 1 / (ia + (ib - ia) * q + (ic - ia) * r), i = y * W + x; if (d < far[i]) { far[i] = d; tri[i] = t; } }
    }
    return { far, tri, N, W, H };
}
export const COL = { paint: [168, 176, 148], cast: [186, 170, 138], weld: [160, 160, 160], steel: [150, 152, 164], track: [118, 100, 84], rubber: [70, 70, 76], wood: [186, 132, 66], rust: [160, 98, 64], cable: [205, 205, 205], glass: [50, 130, 210], black: [24, 24, 24], white: [240, 240, 240], dark: [48, 48, 50], cloth: [160, 140, 88], red: [225, 45, 45], amber: [240, 150, 30] };
/** shaded, and where its lines are: an edge where the part, the depth or the facing jumps. -> { rgb, line } (line 1: an outline, 2: inside it) */
export function shaded(P, D, { sun = [0.35, 0.8, 0.45], ground = 90, jump = 45 } = {}) {
    const { tri, far, N, W, H } = D, rgb = Buffer.alloc(W * H * 3, ground), line = new Uint8Array(W * H), S = Math.hypot(...sun), names = Object.values(COL), off = (t, q) => N[q * 3] * P.v[t * 9] + N[q * 3 + 1] * P.v[t * 9 + 1] + N[q * 3 + 2] * P.v[t * 9 + 2];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x, t = tri[i]; if (t < 0) { if (x + 1 < W && tri[i + 1] >= 0 || y + 1 < H && tri[i + W] >= 0) line[i] = 1; continue; }
        const nx = N[t * 3], ny = N[t * 3 + 1], nz = N[t * 3 + 2], l = 0.38 + 0.62 * Math.max(0, (nx * sun[0] + ny * sun[1] + nz * sun[2]) / S), c = names[P.m[t]] ?? [255, 0, 255]; for (let k = 0; k < 3; k++) rgb[i * 3 + k] = Math.min(255, c[k] * l);
        for (const j of [x + 1 < W ? i + 1 : -1, y + 1 < H ? i + W : -1]) { if (j < 0) continue; const q = tri[j]; if (q < 0) { line[i] = 1; break; } const turn = N[q * 3] * nx + N[q * 3 + 1] * ny + N[q * 3 + 2] * nz; if (turn > 0.9995 && Math.abs(off(q, t) - off(t, t)) < 4) continue; if (Math.abs(far[j] - far[i]) > jump * 6) { line[i] = Math.max(line[i], 2); continue; } if (Math.abs(far[j] - far[i]) > jump || turn < 0.85 || P.id[q] !== P.id[t] && turn < 0.985) line[i] = Math.max(line[i], 2); }
    }
    return { rgb, line };
}
/** a picture with words on it: labels [x, y, text, [r, g, b], size]; lines [x0, y0, x1, y1, [r, g, b]] */
export function save(file, rgb, W, H, labels = [], lines = []) {
    execFileSync('py', ['-3', '-I', '-X', 'utf8', '-c', 'import sys,json,struct\nfrom PIL import Image, ImageDraw, ImageFont\nb=sys.stdin.buffer.read(); n=struct.unpack("<I",b[:4])[0]; o=json.loads(b[4:4+n].decode("utf8")); i=Image.frombytes("RGB",(o["W"],o["H"]),b[4+n:]); d=ImageDraw.Draw(i); F={}\nfor x0,y0,x1,y1,c in o["lines"]: d.line((x0,y0,x1,y1),fill=tuple(c))\nfor x,y,t,c,s in o["labels"]:\n    f=F.get(s) or F.setdefault(s,ImageFont.truetype("arial.ttf",s)); w=d.textlength(t,font=f); d.rectangle((x-1,y-1,x+w+1,y+s+1),fill=(0,0,0)); d.text((x,y),t,fill=tuple(c),font=f)\ni.save(sys.argv[1])', file], { input: (() => { const j = Buffer.from(JSON.stringify({ W, H, labels: labels.map(([x, y, t, c = [255, 230, 90], s = 13]) => [Math.round(x), Math.round(y), String(t), c, s]), lines })), h = Buffer.alloc(4); h.writeUInt32LE(j.length); return Buffer.concat([h, j, rgb]); })(), maxBuffer: 1e9 });
}
/** a photograph as plain numbers: { W, H, rgb }; most: not wider than that (scale: how much smaller it has become) */
export function photo(file, most = 0, box = null) {
    const b = execFileSync('py', ['-3', '-I', '-c', 'import sys,struct\nfrom PIL import Image, ImageOps\nImage.MAX_IMAGE_PIXELS=None\ni=ImageOps.exif_transpose(Image.open(sys.argv[1])).convert("RGB"); w0,h0=i.size\nif sys.argv[3]: i=i.crop(tuple(int(float(v)) for v in sys.argv[3].split(",")))\nm=int(sys.argv[2]); s=1.0\nif m and i.width>m: s=m/i.width; i=i.resize((m,round(i.height*s)),Image.LANCZOS)\nsys.stdout.buffer.write(struct.pack("<IIIId",i.width,i.height,w0,h0,s)+i.tobytes())', file, String(most), box ? box.join(',') : ''], { maxBuffer: 1e9 });
    return { W: b.readUInt32LE(0), H: b.readUInt32LE(4), W0: b.readUInt32LE(8), H0: b.readUInt32LE(12), s: b.readDoubleLE(16), rgb: b.subarray(24) };
}
