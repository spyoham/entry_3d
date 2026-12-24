// The sounds, worked out here (nothing recorded): engines by their cylinders' firings through their exhaust pipes, tyres, bumps, the start's lights.
//   node sounds.mjs   writes them to out/snd/ to listen to
import fs from 'node:fs'; import path from 'node:path'; import url from 'node:url'; import cp from 'node:child_process';
const SR = 32000;
export const REF = [4080, 3360, 3600, 3840, 3360, 4320, 3600, 3600, 4200, 3360]; // (turns a minute of the pieces: 0.5 s are a whole number of cycles)
const noise = ((s) => () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return s / 2147483648 - 1; })(77);
/** A resonance: f Hz, q; gain at its top 1 */
const reson = (x, f, q) => { const w = 2 * Math.PI * f / SR, a = Math.sin(w) / (2 * q), b0 = a / (1 + a), a1 = -2 * Math.cos(w) / (1 + a), a2 = (1 - a) / (1 + a), y = new Float64Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = b0 * (x[i] - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y; };
const low = (x, f) => { const k = 1 - Math.exp(-2 * Math.PI * f / SR), y = new Float64Array(x.length); let v = 0; for (let i = 0; i < x.length; i++) y[i] = v += (x[i] - v) * k; return y; };
const high = (x, f) => { const l = low(x, f); return x.map((v, i) => v - l[i]); };
const mix = (...p) => { const y = new Float64Array(p[0][0].length); for (const [x, g] of p) for (let i = 0; i < y.length; i++) y[i] += x[i] * g; return y; };
const even = (x, top) => { let m = 0; for (const v of x) m += v * v; m = Math.sqrt(m / x.length); return x.map((v) => Math.tanh(v / m * top) * 0.92); };
export function wav(x) { const b = Buffer.alloc(44 + x.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40); x.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32700), 44 + i * 2)); return b; }
// firings: [degrees of the 720, which pipe, how strong]; pipes: their lengths in metres; body: resonances [Hz, q, how loud]; hiss: turbo and air
const E = [
    { n: 'p1', f: [0, 90, 180, 270, 360, 450, 540, 630].map((d, i) => [d, i % 2, 1 + 0.05 * (i % 3)]), pipes: [1.1, 1.25], body: [[210, 1.2, 1], [520, 1.6, .9], [1150, 2, .7], [2600, 2, .45]], hiss: 0.5, sharp: 0.0009 },
    { n: '930', f: [0, 120, 240, 360, 480, 600].map((d, i) => [d, i % 2, 1 + 0.12 * (i % 2)]), pipes: [1.7, 1.9], body: [[150, 1.1, 1], [330, 1.8, 1], [760, 2.2, .7], [1900, 2, .35]], hiss: 0.45, sharp: 0.0015 },
    { n: 'm3', f: [0, 180, 360, 540].map((d, i) => [d, 0, 1 + 0.08 * (i % 2)]), pipes: [2.0], body: [[190, 1.3, 1], [470, 2, 1], [1050, 2.4, .8], [2300, 2.2, .5]], hiss: 0.3, sharp: 0.0011 },
    { n: 'r32', f: [0, 120, 240, 360, 480, 600].map((d, i) => [d, 0, 1 + 0.04 * (i % 3)]), pipes: [2.4], body: [[170, 1.4, 1.1], [390, 1.7, 1], [880, 2, .65], [2100, 2, .4]], hiss: 0.45, sharp: 0.0013 },
    { n: 'c8', f: [[0, 0, 1], [90, 1, 1.05], [180, 0, .95], [270, 0, 1.1], [360, 1, 1], [450, 0, .92], [540, 1, 1.08], [630, 1, 1]], pipes: [1.5, 1.72], body: [[95, 1, 1.3], [230, 1.4, 1.2], [560, 1.8, .7], [1400, 2, .4]], hiss: 0.25, sharp: 0.0017 },
    // (V12: twelve even firings, six into each pipe)
    { n: 'lpi', f: Array.from({ length: 12 }, (_, i) => [i * 60, i % 2, 1 + 0.05 * (i % 3)]), pipes: [0.95, 1.05], body: [[240, 1.2, 1], [620, 1.6, 1], [1350, 2, .8], [3000, 2, .5]], hiss: 0.2, sharp: 0.0008 },
    { n: 'z', f: [0, 120, 240, 360, 480, 600].map((d, i) => [d, i % 2, 1 + 0.09 * (i % 2)]), pipes: [1.9, 2.05], body: [[140, 1.2, 1.1], [300, 1.6, 1], [700, 2, .7], [1700, 2, .35]], hiss: 0.45, sharp: 0.0015 },
    { n: 'ts', f: [0, 120, 240, 360, 480, 600].map((d, i) => [d, i % 2, 1 + 0.07 * (i % 2)]), pipes: [1.4, 1.5], body: [[180, 1.1, 1.1], [420, 1.8, 1], [950, 2.2, .75], [2200, 2, .4]], hiss: 0.55, sharp: 0.0012 },
    // (two electric motors: turns a second times their poles and their gears' teeth, whole cycles in half a second)
    { n: 'gt', tones: [[70, .5], [140, .45], [210, .3], [560, .5], [842, .28], [1120, .22], [1680, .12], [2520, .1], [3364, .05]] },
    { n: 'i30', f: [0, 180, 360, 540].map((d, i) => [d, 0, 1 + 0.12 * (i % 2)]), pipes: [2.3], body: [[130, 1.2, 1.1], [310, 1.7, 1.1], [720, 2.2, .8], [1800, 2, .4]], hiss: 0.4, sharp: 0.0015 },
];
function engine(e, rpm, load) {
    if (e.tones) {
        const m = Math.round(SR * 0.62), air = low(high(Float64Array.from({ length: m }, noise), 1200), 6000), F = Math.round(SR * 0.12);
        const x = even(Float64Array.from({ length: m }, (_, i) => e.tones.reduce((a, [f, g], k) => a + g * (load || k < 4 ? 1 : 0.4) * Math.sin(2 * Math.PI * f * i / SR + k * k), 0) + air[i] * (load ? 0.35 : 0.2)), load ? 0.42 : 0.24);
        for (let i = 0; i < F; i++) { x[i] *= i / F; x[m - 1 - i] *= i / F; } return x;
    }
    const n = Math.round(SR * 0.62), pre = SR, N = n + pre, cyc = SR * 120 / rpm, pipe = e.pipes.map(() => new Float64Array(N)), env = new Float64Array(N), T = e.sharp * SR, D = T * (load ? 5 : 8), len = Math.ceil(D * 6);
    for (let c = -1; c * cyc < N; c++) for (const [deg, p, g] of e.f) { const t = (c + deg / 720) * cyc, i0 = Math.ceil(t); for (let i = Math.max(0, i0); i < Math.min(N, i0 + len); i++) { const u = i - t, v = (Math.exp(-u / D) - Math.exp(-u / T)) * g; pipe[p][i] += v; env[i] += v; } }
    // (the pipe throws a part of every pulse back)
    const out = new Float64Array(N); pipe.forEach((x, k) => { const d = 4 * e.pipes[k] / 500 * SR / 2, y = new Float64Array(N); for (let i = 0; i < N; i++) { const j = i - d, a = Math.floor(j), r = a >= 1 ? y[a] + (y[a + 1] - y[a]) * (j - a) : 0; y[i] = x[i] - 0.45 * r; } y.forEach((v, i) => { out[i] += v; }); });
    const dc = high(out, 40), air = high(Float64Array.from({ length: N }, noise), 900).map((v, i) => v * (0.25 + env[i])), parts = e.body.map(([f, q, g], i) => [reson(dc, f, q), g * (load ? 1 : [1, .8, .4, .15][i]) * 2]);
    let y = mix([low(dc, load ? 900 : 420), 0.8], ...parts, [low(air, 5200), e.hiss * (load ? 0.16 : 0.07)]); y = even(y.slice(pre), load ? 0.62 : 0.4);
    const F = Math.round(SR * 0.12); for (let i = 0; i < F; i++) { y[i] *= i / F; y[n - 1 - i] *= i / F; } return y;
}
const shape = (n, up, down) => (i) => Math.min(1, i / (up * SR)) * Math.min(1, (n - i) / (down * SR));
const make = (sec, f, up = 0.03, down = 0.08) => { const n = Math.round(sec * SR), s = shape(n, up, down), x = f(n); return x.map((v, i) => v * s(i)); };
// (the site takes mp3 only)
const FFMPEG = fs.existsSync('E:/ffmpeg-7.0.1-full_build/bin/ffmpeg.exe') ? 'E:/ffmpeg-7.0.1-full_build/bin/ffmpeg.exe' : 'ffmpeg';
const mp3 = (w) => cp.execFileSync(FFMPEG, ['-v', 'error', '-f', 'wav', '-i', 'pipe:0', '-ac', '1', '-b:a', '80k', '-f', 'mp3', 'pipe:1'], { input: w, maxBuffer: 1 << 26 });
export function sounds() {
    const L = []; E.forEach((e, k) => { L.push([`eng${k + 1}a`, engine(e, REF[k], true)], [`eng${k + 1}b`, engine(e, REF[k], false)]); });
    // (all sounds are played as fast as the engine: three of each tyre sound, for a slow, a middle and a fast one)
    [0.62, 1, 1.6].forEach((r, i) => {
        L.push([`skid${i + 1}`, make(0.3 * r, (n) => { const x = Float64Array.from({ length: n }, noise); return even(mix([reson(x, 980 / r, 14), 3], [reson(x, 1430 / r, 18), 2], [reson(x, 2100 / r, 9), 1.2], [high(x, 1500 / r), 0.05]), 0.3); }, 0.04, 0.1)]);
        L.push([`dirt${i + 1}`, make(0.34 * r, (n) => { const x = Float64Array.from({ length: n }, () => (noise() > 0.93 ? noise() * 4 : noise() * 0.4)); return even(mix([low(x, 700 / r), 2], [reson(x, 260 / r, 1.5), 2], [high(low(x, 4000 / r), 900 / r), 0.4]), 0.32); }, 0.05, 0.1)]);
    });
    // a car along a wall: metal drawn over stone
    [0.62, 1, 1.6].forEach((r, i) => L.push([`rub${i + 1}`, make(0.36 * r, (n) => { const x = Float64Array.from({ length: n }, () => noise() * (noise() > 0.8 ? 3 : 0.7)); return even(mix([reson(x, 620 / r, 4), 2.4], [reson(x, 1730 / r, 11), 2], [reson(x, 2900 / r, 14), 1.4], [low(x, 420 / r), 1.6]), 0.36); }, 0.05, 0.1)]));
    // a crash: a thud, sheet metal that folds, glass that falls
    L.push(['crash', make(1.1, (n) => { const e2 = (i, t, d) => (i < t * SR ? 0 : Math.exp(-(i / SR - t) * d)), x = Float64Array.from({ length: n }, noise), a = x.map((v, i) => v * (e2(i, 0, 13) + 0.6 * e2(i, 0.07, 18) + 0.35 * e2(i, 0.16, 14))), g = x.map((v, i) => (noise() > 0.985 ? 9 : 0) * noise() * (e2(i, 0.09, 4.5) + 0.02 * v)); return even(mix([low(a, 130), 9], [reson(a, 210, 3), 5], [reson(a, 470, 7), 3], [reson(a, 1130, 9), 2.2], [high(a, 700), 0.5], [reson(g, 4200, 14), 3], [reson(g, 6100, 18), 3]), 0.5).map((v, i) => v * Math.exp(-i / SR * 2.2)); }, 0.001, 0.25)]);
    for (const [k, g] of [[1, 0.35], [2, 0.6]]) L.push([`hit${k}`, make(0.35, (n) => { const x = Float64Array.from({ length: n }, (_, i) => noise() * Math.exp(-i / SR * 16)); return even(mix([low(x, 300), 5], [reson(x, 180, 3), 5], [reson(x, 640, 5), 2], [x, 0.3]), g).map((v, i) => v * Math.exp(-i / SR * 9)); }, 0.001, 0.1)]);
    for (const [k, f, s] of [[1, 440, 0.25], [2, 880, 0.6]]) L.push([`beep${k}`, make(s, (n) => Float64Array.from({ length: n }, (_, i) => 0.35 * Math.sin(2 * Math.PI * f * i / SR) + 0.1 * Math.sin(6 * Math.PI * f * i / SR)), 0.01, 0.12)]);
    return L.map(([name, x]) => ({ id: name, name, buf: mp3(wav(Array.from(x))), ext: 'mp3', duration: +(x.length / SR).toFixed(3) }));
}
if (process.argv[1] && import.meta.url === url.pathToFileURL(path.resolve(process.argv[1])).href) { const d = path.join(path.dirname(url.fileURLToPath(import.meta.url)), 'out/snd'); fs.mkdirSync(d, { recursive: true }); let n = 0; for (const s of sounds()) { fs.writeFileSync(path.join(d, s.name + '.mp3'), s.buf); n += s.buf.length; } console.log(`${(n / 1e6).toFixed(2)} MB`); }
