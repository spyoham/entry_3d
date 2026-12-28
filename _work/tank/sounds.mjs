// The sounds, worked out here (nothing recorded): engines, tracks, guns near and far, shells on steel and in earth, explosions, the loader, trees.
//   node sounds.mjs   writes them to out/snd/ to listen to
// `volume` and `soundSpeed` act on every sound at once in Entry, so how loud something is is a part of its file, and an engine is a row of pieces, one for every speed it runs at.
import fs from 'node:fs'; import path from 'node:path'; import url from 'node:url'; import cp from 'node:child_process';
const SR = 32000, HERE = path.dirname(url.fileURLToPath(import.meta.url));
const noise = ((s) => () => { s = (Math.imul(s, 1103515245) + 12345) >>> 0; return s / 2147483648 - 1; })(4711);
const reson = (x, f, q) => { const w = 2 * Math.PI * f / SR, a = Math.sin(w) / (2 * q), b0 = a / (1 + a), a1 = -2 * Math.cos(w) / (1 + a), a2 = (1 - a) / (1 + a), y = new Float64Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = b0 * (x[i] - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y; };
const low = (x, f) => { const k = 1 - Math.exp(-2 * Math.PI * f / SR), y = new Float64Array(x.length); let v = 0; for (let i = 0; i < x.length; i++) y[i] = v += (x[i] - v) * k; return y; };
const high = (x, f) => { const l = low(x, f); return x.map((v, i) => v - l[i]); };
const mix = (...p) => { const y = new Float64Array(Math.max(...p.map(([x]) => x.length))); for (const [x, g] of p) for (let i = 0; i < x.length; i++) y[i] += x[i] * g; return y; };
const gain = (x, rms, hard = 1) => { let m = 0; for (const v of x) m += v * v; m = Math.sqrt(m / x.length) || 1; return x.map((v) => Math.tanh(v / m * rms * hard) / hard); };
const top = (x, peak, hard = 1) => { let m = 0; for (const v of x) m = Math.max(m, Math.abs(v)); return x.map((v) => Math.tanh(v / m * hard) / Math.tanh(hard) * peak); };
const N = (sec) => Math.round(sec * SR), air = (sec) => Float64Array.from({ length: N(sec) }, noise), env = (x, f) => x.map((v, i) => v * f(i / SR));
const ends = (x, up, down) => { const n = x.length; return x.map((v, i) => v * Math.min(1, i / (up * SR)) * Math.min(1, (n - i) / (down * SR))); };
function wav(x) { const b = Buffer.alloc(44 + x.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40); x.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32700), 44 + i * 2)); return b; }
const FFMPEG = fs.existsSync('E:/ffmpeg-7.0.1-full_build/bin/ffmpeg.exe') ? 'E:/ffmpeg-7.0.1-full_build/bin/ffmpeg.exe' : 'ffmpeg';
const mp3 = (w) => cp.execFileSync(FFMPEG, ['-v', 'error', '-f', 'wav', '-i', 'pipe:0', '-ac', '1', '-b:a', '80k', '-f', 'mp3', 'pipe:1'], { input: w, maxBuffer: 1 << 26 });
// ---- engines: cylinders, how unevenly they fire, the pipe (m), the body's resonances; diesel: every firing knocks
// (e1 a petrol V12, e2 a diesel V12, e3 thirty cylinders of five car engines, e4 a petrol V8, e5 a smaller petrol V12, e6 two bus diesels side by side, e7 a slow petrol six, e8 a radial of nine, e9 a flat eight, e10 an aero engine's V12)
export const ENGINES = [
    { cyl: 12, un: 0.07, pipes: [2.1, 2.3], body: [[88, 1.1, 1.2], [190, 1.4, 1], [420, 1.8, .6], [1100, 2, .28]], knock: 0.04, idle: 700, top: 2600 },
    { cyl: 12, un: 0.13, pipes: [1.6, 1.7], body: [[75, 1.1, 1.2], [160, 1.5, 1.1], [520, 2, .7], [1700, 2.4, .5]], knock: 0.5, idle: 600, top: 1900 },
    { cyl: 30, un: 0.16, pipes: [1.9, 2.4], body: [[95, 1.2, 1], [240, 1.5, 1], [560, 1.8, .7], [1300, 2, .3]], knock: 0.05, idle: 750, top: 2500 },
    { cyl: 8, un: 0.1, pipes: [2.0, 2.2], body: [[80, 1.1, 1.3], [175, 1.4, 1.1], [390, 1.7, .6], [980, 2, .3]], knock: 0.04, idle: 650, top: 2600 },
    { cyl: 12, un: 0.08, pipes: [1.5, 1.6], body: [[118, 1.2, 1], [250, 1.5, 1], [560, 1.9, .7], [1450, 2, .35]], knock: 0.05, idle: 800, top: 2800 },
    { cyl: 12, un: 0.24, pipes: [1.4, 1.8], body: [[92, 1.2, 1.1], [205, 1.6, 1.1], [610, 2.1, .7], [1900, 2.4, .45]], knock: 0.45, idle: 550, top: 2000 },
    { cyl: 6, un: 0.09, pipes: [2.4, 2.4], body: [[70, 1.1, 1.3], [150, 1.4, 1.1], [360, 1.7, .6], [900, 2, .25]], knock: 0.06, idle: 500, top: 1900 },
    { cyl: 9, un: 0.2, pipes: [1.2, 1.7], body: [[98, 1.2, 1.2], [215, 1.5, 1.1], [480, 1.8, .7], [1250, 2.1, .4]], knock: 0.07, idle: 600, top: 2400 },
    { cyl: 8, un: 0.13, pipes: [1.1, 1.3], body: [[125, 1.2, 1], [270, 1.5, 1.1], [600, 1.9, .7], [1500, 2.1, .35]], knock: 0.05, idle: 800, top: 3100 },
    { cyl: 12, un: 0.06, pipes: [2.6, 2.7], body: [[74, 1.1, 1.4], [158, 1.4, 1.1], [350, 1.7, .6], [940, 2, .3]], knock: 0.04, idle: 600, top: 2500 },
];
// (the tanks after 1955, made after everything else so that what was there stays as it was: e11 a large diesel V10 or V12 with turbochargers, e12 two-stroke with opposed pistons: a howl and its blower, e13 a flat twelve,
//  e14 a V8 whose charger is a small turbine, e15 a gas turbine: hardly any firing, a rush and a high tone). whistle: its pitch idling and at full speed, how loud; two: fires at every turn; jet: 1 no pistons at all
export const LATER = [
    { cyl: 12, un: 0.09, pipes: [1.3, 1.4], body: [[66, 1.1, 1.4], [142, 1.4, 1.2], [440, 1.9, .7], [1500, 2.3, .4]], knock: 0.32, idle: 600, top: 2300, whistle: [[1650, 3900, 0.035], [2480, 5850, 0.016]] },
    { cyl: 6, two: 1, un: 0.05, pipes: [1.0, 1.1], body: [[105, 1.3, 1.1], [228, 1.7, 1.2], [610, 2.2, .9], [1750, 2.6, .5]], knock: 0.4, idle: 700, top: 2100, whistle: [[940, 2240, 0.06], [470, 1120, 0.05]] },
    { cyl: 12, un: 0.12, pipes: [1.5, 1.9], body: [[84, 1.2, 1.2], [186, 1.5, 1.1], [520, 2, .8], [1700, 2.3, .45]], knock: 0.4, idle: 700, top: 2500, whistle: [[1200, 3100, 0.02]] },
    { cyl: 8, un: 0.07, pipes: [1.2, 1.2], body: [[78, 1.2, 1.2], [170, 1.5, 1.1], [500, 2, .7], [1400, 2.2, .35]], knock: 0.25, idle: 800, top: 2500, whistle: [[2900, 5200, 0.07], [4350, 7800, 0.035]] },
    { jet: 1, cyl: 12, un: 0.02, pipes: [0.8, 0.9], body: [[58, 1.1, 1], [240, 0.8, 1.2], [760, 0.9, .8], [1900, 1, .5]], knock: 0, idle: 900, top: 3000, whistle: [[2360, 4700, 0.075], [3540, 7050, 0.04], [1180, 2350, 0.03]] },
];
export const STEPS = 6;
function engine(e, step) {
    // half a second and what overlaps; the number of turns in it is a whole one
    const load = step / (STEPS - 1), rpm = Math.max(e.whistle ? 2 : 4, Math.round((e.idle + (e.top - e.idle) * load) / 240) ) * 240, n = N(0.62), pre = SR, L = n + pre, cyc = SR * (e.two ? 60 : 120) / rpm, out = new Float64Array(L), T = 0.0016 * SR, D = T * (4.5 + 3 * (1 - load)), len = Math.ceil(D * 6), pipe = e.pipes.map(() => new Float64Array(L)), kn = new Float64Array(L);
    const un = Array.from({ length: e.cyl }, (_, i) => 1 + e.un * Math.sin(i * 2.4 + i * i)), late = Array.from({ length: e.cyl }, (_, i) => e.un * 0.05 * Math.sin(i * 5.1));
    for (let c = -1; c * cyc < L; c++) for (let j = 0; j < e.cyl; j++) { const t = (c + (j + late[j]) / e.cyl) * cyc, i0 = Math.ceil(t); for (let i = Math.max(0, i0); i < Math.min(L, i0 + len); i++) { const u = i - t, v = (Math.exp(-u / D) - Math.exp(-u / T)) * un[j]; pipe[j % 2][i] += v; if (u < 0.004 * SR) kn[i] += Math.exp(-u / (0.0006 * SR)) * un[j]; } }
    pipe.forEach((x, k) => { const d = 4 * e.pipes[k] / 480 * SR / 2, y = new Float64Array(L); for (let i = 0; i < L; i++) { const j = i - d, a = Math.floor(j), r = a >= 1 ? y[a] + (y[a + 1] - y[a]) * (j - a) : 0; y[i] = x[i] - 0.42 * r; } y.forEach((v, i) => { out[i] += v; }); });
    const dc = high(out, 28), hiss = Float64Array.from({ length: L }, noise), clatter = hiss.map((v, i) => v * kn[i]);
    // (the fan and the tracks: a rush that grows with the speed)
    let y = mix([low(dc, 260 + 500 * load), 0.9], ...e.body.map(([f, q, g]) => [reson(dc, f, q), g * 1.8]), [reson(clatter, 1900, 1.4), e.knock * 5], [reson(hiss, 620, 0.8), 0.06 + 0.16 * load], [low(hiss, 240), 0.2 + 0.4 * load]);
    if (e.jet) y = mix([low(dc, 200), 0.12], ...e.body.map(([f, q, g]) => [reson(hiss, f, q), g * (0.35 + 0.5 * load)]), [high(low(hiss, 5200), 1500), 0.10 + 0.12 * load]);
    let z = gain(y.slice(pre), (e.jet ? 0.07 : 0.085) + (e.jet ? 0.06 : 0.085) * load, e.jet ? 1.1 : 1.6);
    // (a whistle: whole turns in half a second, so that one piece runs into the next)
    for (const [f0, f1, g] of e.whistle ?? []) { const f = Math.round((f0 + (f1 - f0) * load) / 2) * 2; z = z.map((v, i) => v + Math.sin(2 * Math.PI * f * i / SR) * g * (0.55 + 0.45 * load) * (0.92 + 0.08 * Math.sin(2 * Math.PI * 14 * i / SR))); }
    return ends(z, 0.12, 0.12);
}
// ---- the tracks: links that strike the sprocket and the ground, squeaks; an piece of 0.5 s for three speeds
function track(rate, amp) { const n = N(0.62), x = new Float64Array(n); for (let k = 0; k * SR / rate < n; k++) { const t = k * SR / rate + 0.12 * SR / rate * Math.sin(k * 2.7), g = 1 + 0.4 * Math.sin(k * 1.9); for (let i = Math.max(0, Math.ceil(t)); i < Math.min(n, t + 0.05 * SR); i++) x[i] += noise() * g * Math.exp(-(i - t) / (0.007 * SR)); } return ends(gain(mix([reson(x, 420, 2.5), 2.6], [reson(x, 1150, 5), 1.8], [reson(x, 2700, 9), 1.1], [low(x, 160), 3], [low(air(0.62), 200), 0.5]), amp, 1.5), 0.12, 0.12); }
// ---- a gun: the crack, the blast that rolls, what comes back from the hedges; far: only the low part, later and longer
function gun(size, far) {
    const sec = far ? 2.6 : 2.2, a = air(sec), crack = env(a, (t) => Math.exp(-t * 90)), boom = env(a, (t) => (1 - Math.exp(-t * 300)) * Math.exp(-t * (8 / size))), roll = env(air(sec), (t) => Math.min(1, t * 6) * Math.exp(-t * 2.4) * (0.6 + 0.4 * Math.sin(t * 19) * Math.sin(t * 7.3)));
    const f = 1 / size, x = far ? mix([low(low(boom, 190 * f), 190 * f), 9], [low(low(roll, 150 * f), 260 * f), 5]) : mix([high(crack, 700), 1.4], [low(boom, 420 * f), 5], [low(boom, 75 * f), 16], [reson(boom, 52 * f, 1.2), 9], [low(roll, 340 * f), 2.4]);
    return ends(top(x, far ? 0.34 : 0.98, far ? 1.4 : 3.2), 0.001, 0.4);
}
// ---- steel: struck (dull: it went in; bright: it did not), a shell that flies off singing
const PLATE = [[212, 14, 1], [347, 20, .8], [611, 26, .75], [933, 34, .55], [1490, 40, .5], [2310, 46, .3], [3650, 50, .2]];
function steel(sec, sing, bright, thud) { const hit = env(air(sec), (t) => Math.exp(-t * 260)), x = mix([low(env(air(sec), (t) => Math.exp(-t * 22)), 130), thud], ...PLATE.map(([f, q, g]) => [env(reson(hit, f, q), (t) => Math.exp(-t * sing)), g * (f > 900 ? bright : 1) * 14]), [high(hit, 1500), 0.6 * bright]); return x; }
function whine(sec, f0, f1) { let p = 0; const n = N(sec); return Float64Array.from({ length: n }, (_, i) => { const t = i / SR, f = f1 + (f0 - f1) * Math.exp(-t * 3.2); p += 2 * Math.PI * f / SR; return (Math.sin(p) + 0.4 * Math.sin(2.02 * p) + 0.5 * noise() * Math.sin(p * 0.5)) * Math.min(1, t * 60) * Math.exp(-t * 4.2) * (0.7 + 0.3 * Math.sin(2 * Math.PI * 27 * t)); }); }
function earth(sec, far) { const a = env(air(sec), (t) => (1 - Math.exp(-t * 400)) * Math.exp(-t * 7)), grit = Float64Array.from({ length: N(sec) }, (_, i) => { const t = i / SR; return noise() > 0.985 ? noise() * Math.min(1, t * 5) * Math.exp(-t * 3) * 3 : 0; }); return far ? top(low(low(a, 170), 170), 0.26, 1.4) : top(mix([low(a, 110), 12], [low(a, 600), 2.6], [reson(grit, 1900, 1.2), 1.6], [low(grit, 700), 1.4]), 0.8, 2.4); }
function boom(sec, far) { const a = env(air(sec), (t) => (1 - Math.exp(-t * 120)) * (Math.exp(-t * 3.2) + 0.5 * Math.exp(-Math.abs(t - 0.23) * 9))), b = env(air(sec), (t) => Math.exp(-t * 1.6) * (0.5 + 0.5 * Math.sin(t * 23) * Math.sin(t * 11))), bits = Float64Array.from({ length: N(sec) }, (_, i) => (noise() > 0.992 && i > SR * 0.4 ? noise() * 4 * Math.exp(-(i / SR - 0.4) * 1.8) : 0)); return far ? top(mix([low(low(a, 130), 160), 9], [low(b, 90), 3]), 0.42, 1.5) : top(mix([low(a, 90), 16], [low(a, 520), 3.2], [low(b, 210), 3], [reson(bits, 1250, 9), 1.6], [reson(bits, 2600, 12), 1]), 0.98, 3); }
export function sounds() {
    const L = []; ENGINES.forEach((e, k) => { for (let s = 0; s < STEPS; s++) L.push([`eng${k + 1}${s + 1}`, engine(e, s)]); });
    [[9, 0.05], [17, 0.085], [27, 0.12]].forEach(([r, a], i) => L.push([`trk${i + 1}`, track(r, a)]));
    L.push(['gun0', ends(top(gun(0.62, false), 0.7, 1), 0.001, 0.4)], ['gun1', gun(1, false)], ['gun2', gun(1.2, false)], ['gun3', gun(1.5, false)], ['gunN', ends(top(mix([gun(1.05, false), 0.5]), 0.6, 1), 0.001, 0.4)], ['gunF', gun(1.1, true)]);
    L.push(['pen', ends(top(mix([steel(1, 10, .5, 9), 1], [low(env(air(1), (t) => Math.exp(-t * 14)), 300), 5]), 0.85, 2), 0.001, 0.2)], ['stop', ends(top(steel(1.1, 4.5, 1, 4), 0.75, 1.5), 0.001, 0.2)], ['rico', ends(top(mix([steel(1.3, 6, 1.2, 1.5), 0.8], [env(whine(1.3, 3300, 900), (t) => 0.9), 5]), 0.62, 1.2), 0.001, 0.2)], ['hitF', ends(top(low(steel(0.8, 7, .8, 3), 1500), 0.22, 1), 0.001, 0.2)]);
    L.push(['ere', ends(earth(1.5, false), 0.001, 0.3)], ['erF', ends(earth(1.3, true), 0.001, 0.3)], ['boom', ends(boom(3.4, false), 0.001, 0.6)], ['booF', ends(boom(3, true), 0.001, 0.6)]);
    // the loader: the case rings on the floor, the round slides in, the breech closes
    { const x = new Float64Array(N(1.2)), put = (y, t, g) => y.forEach((v, i) => { const j = i + N(t); if (j < x.length) x[j] += v * g; }); put(reson(env(air(0.5), (t) => Math.exp(-t * 60)), 1900, 40), 0, 5); put(reson(env(air(0.4), (t) => Math.exp(-t * 70)), 2350, 44), 0.13, 3); put(low(env(air(0.4), (t) => Math.min(1, t * 9) * Math.exp(-t * 6)), 1400), 0.45, 0.9); put(steel(0.4, 22, .8, 4), 0.86, 0.9); L.push(['load', ends(top(x, 0.42, 1.2), 0.002, 0.1)]); }
    // links that break, wood that breaks, the bell of the point
    L.push(['link', ends(top(mix([steel(0.9, 14, 1, 3), 1], [track(31, 0.4), 1.2]), 0.7, 1.4), 0.001, 0.2)]);
    { const n = N(0.7), x = new Float64Array(n); for (let k = 0; k < 26; k++) { const t = 0.42 * SR * Math.abs(noise()) ** 1.6, g = 0.4 + Math.abs(noise()); for (let i = Math.ceil(t); i < Math.min(n, t + 0.02 * SR); i++) x[i] += noise() * g * Math.exp(-(i - t) / (0.0022 * SR)); } L.push(['wood', ends(top(mix([reson(x, 780, 2), 2], [reson(x, 2100, 2.5), 1.2], [low(x, 260), 2], [high(low(air(0.7), 5200), 1400), 0.05]), 0.5, 1.6), 0.002, 0.25)]); }
    for (const [k, f] of [[1, [523, 784]], [2, [392, 311]]]) L.push([`bell${k}`, ends(Float64Array.from({ length: N(1) }, (_, i) => { const t = i / SR, u = t - 0.22; return 0.16 * (Math.sin(2 * Math.PI * f[0] * t) * Math.exp(-t * 5) + (u > 0 ? Math.sin(2 * Math.PI * f[1] * u) * Math.exp(-u * 4) : 0)); }), 0.004, 0.2)]);
    // rain: a rush, drops on the steel; four seconds that run into the next four
    { const n = N(4), a = Float64Array.from({ length: n }, noise), x = new Float64Array(n); for (let k = 0; k < 900; k++) { const t = Math.abs(noise()) * (n - 1200), g = Math.abs(noise()) ** 3, d = 0.0012 + 0.002 * Math.abs(noise()); for (let i = Math.ceil(t); i < t + 0.02 * SR; i++) x[i] += noise() * g * Math.exp(-(i - t) / (d * SR)); } L.push(['rain', ends(gain(mix([low(high(a, 900), 6500), 0.5], [low(a, 500), 0.35], [reson(x, 1300, 3), 5], [reson(x, 3100, 4), 4]), 0.045, 1), 0.5, 0.5)]); }
    LATER.forEach((e, k) => { for (let s = 0; s < STEPS; s++) L.push([`eng${k + 1 + ENGINES.length}${s + 1}`, engine(e, s)]); });
    // a machine that loads: its motor runs up, the round is pushed in, the breech closes; smoke pots: a few dull thumps; a block of explosive that goes off on the armour; the rangefinder's click
    { const x = new Float64Array(N(2.1)), put = (y, t, g) => y.forEach((v, i) => { const j = i + N(t); if (j < x.length) x[j] += v * g; }); let p = 0; put(Float64Array.from({ length: N(1.3) }, (_, i) => { const t = i / SR, f = 210 + 170 * Math.min(1, t * 4) - 60 * Math.max(0, t - 1) * 3; p += 2 * Math.PI * f / SR; return (Math.sin(p) * 0.5 + Math.sin(3 * p) * 0.24 + Math.sin(7.02 * p) * 0.1 + noise() * 0.12) * Math.min(1, t * 12) * Math.min(1, (1.3 - t) * 9); }), 0, 0.55); put(steel(0.4, 26, .6, 4), 0.02, 0.5); put(low(env(air(0.4), (t) => Math.min(1, t * 12) * Math.exp(-t * 8)), 1100), 1.22, 1.1); put(steel(0.45, 20, .8, 5), 1.6, 0.95); L.push(['auto', ends(top(x, 0.42, 1.2), 0.004, 0.1)]); }
    { const x = new Float64Array(N(1.3)), put = (y, t, g) => y.forEach((v, i) => { const j = i + N(t); if (j < x.length) x[j] += v * g; }); [0, 0.045, 0.08, 0.13, 0.17, 0.22].forEach((t, i) => put(mix([low(env(air(0.5), (u) => Math.exp(-u * 26)), 380), 5], [high(env(air(0.5), (u) => Math.exp(-u * 70)), 900), 0.4]), t, 0.8 + 0.2 * Math.sin(i * 3))); L.push(['pots', ends(top(x, 0.6, 1.4), 0.001, 0.3)]); }
    L.push(['era', ends(top(mix([boom(1.2, false), 0.7], [steel(1.2, 7, 1, 4), 0.8], [env(air(1.2), (t) => Math.exp(-t * 60)), 1.2]), 0.9, 2.4), 0.001, 0.3)], ['lase', ends(Float64Array.from({ length: N(0.16) }, (_, i) => { const t = i / SR; return 0.13 * Math.sin(2 * Math.PI * 1850 * t) * Math.exp(-t * 26) + 0.07 * noise() * Math.exp(-t * 400); }), 0.001, 0.03)]);
    // the machine gun beside the gun: six shots, the next piece begins 0.45 s later; a shell that goes by: its crack and the rush after it; a wall that falls: a thud, then stones; a bullet on steel
    { const x = new Float64Array(N(0.62)), put = (y, t, g) => y.forEach((v, i) => { const j = i + N(t); if (j < x.length) x[j] += v * g; }); for (let k = 0; k < 6; k++) put(mix([high(env(air(0.2), (t) => Math.exp(-t * 210)), 900), 1.1], [low(env(air(0.2), (t) => (1 - Math.exp(-t * 900)) * Math.exp(-t * 42)), 520), 2.6], [reson(env(air(0.2), (t) => Math.exp(-t * 60)), 165, 1.6), 1.3]), k * 0.075, 0.9 + 0.1 * Math.sin(k * 2.3)); L.push(['mg', ends(top(x, 0.42, 1.8), 0.001, 0.12)]); }
    L.push(['crack', ends(top(mix([high(env(air(0.55), (t) => Math.exp(-t * 420)), 1200), 2.2], [reson(env(air(0.55), (t) => Math.min(1, t * 40) * Math.exp(-t * 9)), 950, 0.9), 0.7], [low(env(air(0.55), (t) => Math.exp(-t * 60)), 300), 1.2]), 0.5, 1.5), 0.001, 0.2)]);
    { const n = N(1.5), x = new Float64Array(n); for (let k = 0; k < 70; k++) { const t = (0.04 + 0.95 * Math.abs(noise()) ** 1.5) * SR, g = (0.35 + Math.abs(noise())) * Math.exp(-t / SR * 1.3); for (let i = Math.ceil(t); i < Math.min(n, t + 0.05 * SR); i++) x[i] += noise() * g * Math.exp(-(i - t) / (0.005 * SR)); } L.push(['wall', ends(top(mix([reson(x, 340, 2), 2.6], [reson(x, 820, 2.4), 1.6], [reson(x, 1750, 2), 0.7], [low(env(air(1.5), (t) => Math.exp(-t * 11)), 120), 9]), 0.62, 1.6), 0.002, 0.4)]); }
    L.push(['tick', ends(top(steel(0.35, 17, 1.3, 0.4), 0.2, 1), 0.001, 0.08)]);
    // a hull that meets a wall or another one
    L.push(['ram', ends(top(mix([steel(0.9, 13, .35, 9), 0.9], [low(env(air(0.9), (t) => (1 - Math.exp(-t * 200)) * Math.exp(-t * 12)), 140), 8], [reson(env(air(0.9), (t) => Math.exp(-t * 9) * (0.5 + 0.5 * Math.sin(t * 190))), 640, 3), 0.8]), 0.6, 1.6), 0.002, 0.25)]);
    return L.map(([name, x]) => ({ id: name, name, x, duration: +(x.length / SR).toFixed(3) }));
}
/** As the work wants them (kept in out/snd: made again only when this file has changed) */
export function files() {
    const d = path.join(HERE, 'out/snd'), me = fs.readFileSync(url.fileURLToPath(import.meta.url), 'utf8'), stamp = path.join(d, 'made.json'); fs.mkdirSync(d, { recursive: true });
    const key = [...me].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) | 0, 7), was = fs.existsSync(stamp) ? JSON.parse(fs.readFileSync(stamp, 'utf8')) : {};
    if (was.key !== key) { const l = sounds().map(({ id, name, x, duration }) => { fs.writeFileSync(path.join(d, name + '.mp3'), mp3(wav(Array.from(x)))); return { id, name, duration }; }); fs.writeFileSync(stamp, JSON.stringify({ key, l })); was.l = l; }
    return was.l.map((s) => ({ ...s, ext: 'mp3', buf: fs.readFileSync(path.join(d, s.name + '.mp3')) }));
}
if (process.argv[1] && import.meta.url === url.pathToFileURL(path.resolve(process.argv[1])).href) { const l = files(); console.log(l.length, 'sounds', (l.reduce((a, s) => a + s.buf.length, 0) / 1e6).toFixed(2), 'MB', l.map((s) => s.name).join(' ')); }
