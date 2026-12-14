// The sample film of the work: a dusk over the sea, drawn here (no photograph is used), three
// seconds that loop. -> data/sample.mjpeg (the pictures one after the other), data/sample.png
//   node sample.mjs [frames=30] [fps=10] [quality=4]
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import cp from 'node:child_process';

const HERE = path.dirname(url.fileURLToPath(import.meta.url));
const W = 1920, H = 1080;
const FRAMES = Number(process.argv[2] ?? 30);
const FPS = Number(process.argv[3] ?? 10);
const QUALITY = Number(process.argv[4] ?? 4);
const HORIZON = 0.63 * H;

// ---- noise that gives the same film every time
function hash(x, y, z) {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 - 1640531535);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const fade = (t) => t * t * (3 - 2 * t);
function noise3(x, y, z) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    const u = fade(x - xi), v = fade(y - yi), w = fade(z - zi);
    const at = (a, b, c) => hash(xi + a, yi + b, zi + c);
    const x00 = at(0, 0, 0) + (at(1, 0, 0) - at(0, 0, 0)) * u, x10 = at(0, 1, 0) + (at(1, 1, 0) - at(0, 1, 0)) * u;
    const x01 = at(0, 0, 1) + (at(1, 0, 1) - at(0, 0, 1)) * u, x11 = at(0, 1, 1) + (at(1, 1, 1) - at(0, 1, 1)) * u;
    const y0 = x00 + (x10 - x00) * v, y1 = x01 + (x11 - x01) * v;
    return y0 + (y1 - y0) * w;
}
function fbm(x, y, z, octaves) {
    let sum = 0, amp = 0.5, f = 1;
    for (let i = 0; i < octaves; i++) { sum += amp * noise3(x * f, y * f, z * f + i * 17.3); amp *= 0.5; f *= 2.03; }
    return sum;
}
const mix = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a, b, v) => fade(clamp01((v - a) / (b - a)));

// ---- what does not move: the sky's colours, the stars, the hills
const SKY = [[0.0, [10, 14, 44]], [0.3, [28, 36, 92]], [0.55, [96, 62, 122]], [0.78, [226, 112, 86]], [0.93, [255, 176, 96]], [1.0, [255, 214, 150]]];
function skyColour(v) {   // v: 0 at the top, 1 at the horizon
    for (let i = 1; i < SKY.length; i++) {
        if (v <= SKY[i][0]) return mix3(SKY[i - 1][1], SKY[i][1], (v - SKY[i - 1][0]) / (SKY[i][0] - SKY[i - 1][0]));
    }
    return SKY[SKY.length - 1][1];
}
const SUN = { x: 0.66 * W, y: HORIZON - 34, r: 46 };
const stars = [];
for (let i = 0; i < 900; i++) {
    const x = hash(i, 1, 7) * W, y = hash(i, 2, 7) ** 1.7 * HORIZON * 0.62;
    stars.push({ x, y, size: 0.6 + hash(i, 3, 7) * 1.5, light: 0.35 + hash(i, 4, 7) * 0.65, cycles: 1 + Math.floor(hash(i, 5, 7) * 3), phase: hash(i, 6, 7) * 6.283 });
}
const ridges = [
    { base: HORIZON - 4, height: 150, scale: 420, seed: 3, colour: [58, 44, 84] },
    { base: HORIZON + 2, height: 105, scale: 250, seed: 11, colour: [30, 24, 52] },
    { base: HORIZON + 6, height: 62, scale: 130, seed: 23, colour: [12, 10, 26] },
].map((r) => {
    const top = new Float32Array(W);
    for (let x = 0; x < W; x++) {
        const far = Math.abs(x - 0.3 * W) / W;
        top[x] = r.base - r.height * (fbm(x / r.scale, r.seed, 0.5, 6) - 0.28) * (1.25 - far) * 1.5;
    }
    return { ...r, top };
});

/** The colour above the water at (x, y) at time t (0..1 of the loop), before the hills. */
function airColour(x, y, t) {
    const v = y / HORIZON;
    let c = skyColour(v);
    // the sun and its glow
    const dx = x - SUN.x, dy = y - SUN.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    const glow = Math.exp(-d / 260) * 0.75 + Math.exp(-d / 70) * 0.6;
    c = [c[0] + 255 * glow, c[1] + 190 * glow, c[2] + 110 * glow];
    if (d < SUN.r + 1.5) c = mix3(c, [255, 246, 214], clamp01(SUN.r + 1.5 - d));
    // clouds: they drift and change, and the end of the loop is faded into its start
    const cloud = (time) => fbm(x / 520 - time * 0.55, y / 150 + 3, time * 0.5, 6);
    const n = mix(cloud(t), cloud(t - 1), t);
    const band = smooth(0.1, 0.5, v) * (1 - smooth(0.9, 1.02, v));
    const k = smooth(0.47, 0.72, n) * band;
    if (k > 0) {
        const lit = clamp01(1.25 - d / 900) * smooth(0.5, 1, v);
        const cc = mix3([52, 44, 86], [255, 150, 104], lit);
        const edge = smooth(0.47, 0.56, n) * (1 - smooth(0.56, 0.7, n));
        c = mix3(c, [cc[0] + 70 * edge * lit, cc[1] + 50 * edge * lit, cc[2] + 30 * edge * lit], k * 0.88);
    }
    return c;
}

function frame(index) {
    const t = index / FRAMES;
    const air = new Float32Array(W * Math.ceil(HORIZON + 1) * 3);
    const rows = Math.ceil(HORIZON + 1);
    for (let y = 0; y < rows; y++) {
        for (let x = 0; x < W; x++) {
            let c = airColour(x, y, t);
            for (const r of ridges) {
                const a = clamp01(y - r.top[x] + 0.5);
                if (a > 0) c = mix3(c, r.colour, a);
            }
            const o = (y * W + x) * 3;
            air[o] = c[0]; air[o + 1] = c[1]; air[o + 2] = c[2];
        }
    }
    for (const s of stars) {
        const light = s.light * (0.72 + 0.28 * Math.sin(6.283 * s.cycles * t + s.phase)) * (1 - smooth(0.25, 0.62, s.y / HORIZON));
        for (let yy = Math.floor(s.y - 2); yy <= s.y + 2; yy++) {
            for (let xx = Math.floor(s.x - 2); xx <= s.x + 2; xx++) {
                if (xx < 0 || yy < 0 || xx >= W || yy >= rows) continue;
                const d2 = (xx - s.x) ** 2 + (yy - s.y) ** 2;
                const a = light * Math.exp(-d2 / (s.size * s.size * 0.5));
                const o = (yy * W + xx) * 3;
                air[o] += 235 * a; air[o + 1] += 235 * a; air[o + 2] += 255 * a;
            }
        }
    }
    const out = Buffer.alloc(W * H * 3);
    const put = (x, y, r, g, b) => {
        const o = (y * W + x) * 3;
        out[o] = r < 0 ? 0 : r > 255 ? 255 : r; out[o + 1] = g < 0 ? 0 : g > 255 ? 255 : g; out[o + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
    };
    const phase = 6.283 * t;
    for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
            if (y < HORIZON) { const o = (y * W + x) * 3; put(x, y, air[o], air[o + 1], air[o + 2]); continue; }
            // the water: the picture above it, upside down, pushed about by waves that get larger towards the viewer
            const depth = (y - HORIZON) / (H - HORIZON);
            const near = 0.25 + depth * 3.2;
            const wave = Math.sin(y * 0.9 / near + x * 0.012 + phase * 2) * 0.55 + Math.sin(y * 2.3 / near - x * 0.021 - phase * 3) * 0.3 + Math.sin((x * 0.05 + y * 0.31) / near + phase) * 0.35;
            const sx = Math.min(W - 1, Math.max(0, Math.round(x + wave * 7 * near)));
            const sy = Math.min(rows - 1, Math.max(0, Math.round(HORIZON - (y - HORIZON) * 0.92 - 1 + wave * 5 * near)));
            const o = (sy * W + sx) * 3;
            const dim = 0.86 - depth * 0.34;
            let r = air[o] * dim, g = air[o + 1] * dim, b = air[o + 2] * dim + 10 * depth;
            // the sun's path of light
            const off = Math.abs(x - SUN.x) / (24 + depth * 210);
            if (off < 1.6) {
                const spark = Math.max(0, wave * 0.8 + 0.25 + 0.5 * Math.sin(x * 0.7 + y * 1.9 + phase * 4));
                const a = Math.exp(-off * off * 2.2) * spark * (1 - depth * 0.45);
                r += 250 * a; g += 190 * a; b += 110 * a;
            }
            put(x, y, r, g, b);
        }
    }
    return out;
}

const dataDir = path.join(HERE, 'data');
fs.mkdirSync(dataDir, { recursive: true });
const outFile = path.join(dataDir, 'sample.mjpeg');
const ff = cp.spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-',
    '-c:v', 'mjpeg', '-q:v', String(QUALITY), '-pix_fmt', 'yuvj420p', '-f', 'mjpeg', outFile], { stdio: ['pipe', 'inherit', 'inherit'] });
const began = Date.now();
for (let i = 0; i < FRAMES; i++) {
    const rgb = frame(i);
    if (i === 0) {
        const png = cp.spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${W}x${H}`, '-i', '-', path.join(dataDir, 'sample.png')], { stdio: ['pipe', 'inherit', 'inherit'] });
        png.stdin.end(rgb);
    }
    if (!ff.stdin.write(rgb)) await new Promise((r) => ff.stdin.once('drain', r));
    process.stdout.write(`\rframe ${i + 1}/${FRAMES}  ${((Date.now() - began) / 1000).toFixed(0)} s`);
}
ff.stdin.end();
await new Promise((r) => ff.on('close', r));
console.log(`\n${outFile}: ${fs.statSync(outFile).size} bytes, ${FRAMES} pictures at ${FPS} a second`);
