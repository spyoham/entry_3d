// The lines the drivers take: the fastest one of the whole road, of its left half, of its right half; for every circuit -> data/lines.json
//   py -3 bake/lanes.py for each map first (where to begin, how far out one may go), then: node bake/lines.mjs [seconds 45]     (one process a line, all together)
// A line is a number every 4th point of the middle line: how many metres to its right. The time of a lap is reckoned as the game reckons it (src/race.js: lineMake, lineSpeed)
// for the Corvette; numbers are moved, a few beside one another at a time, and it is kept when the lap gets shorter.
import fs from 'node:fs'; import path from 'node:path'; import url from 'node:url'; import { spawn } from 'node:child_process'; import { ALPHA } from '../tools/codec.mjs';
const HERE = path.join(path.dirname(url.fileURLToPath(import.meta.url)), '..'), MAPS = ['laguna', 'cota', 'rbr'], R = ALPHA.length;
export const code = (v) => { const n = Math.round((v + 15) * 100); return ALPHA[Math.floor(n / R)] + ALPHA[n % R]; };
export function model(map, car = 5) {
    const w = JSON.parse(fs.readFileSync(path.join(HERE, 'out', map, 'world.json'))), pack = JSON.parse(fs.readFileSync(path.join(HERE, 'data/pack.json'))), N = w.Tp.length, NN = Math.ceil(N / 4), step = w.step;
    const S = new Function(fs.readFileSync(path.join(HERE, 'src/specs.js'), 'utf8') + ';return {sMU,sMA,sCL,sCD,sBK,sFR,s4W,sGR,sTQ,sFD,sNG,sRD};')(), V = (n) => S[n][car - 1], r = pack.cars[car - 1].wheels[1].r;
    const mu = V('sMU') * 0.97, ma = V('sMA'), cl = V('sCL') / ma, cd = V('sCD') / ma, bk = V('sBK'), fr = V('sFR'), w4 = V('s4W'), GR = S.sGR.slice(car * 8 - 8, car * 8), TQ = S.sTQ.slice(car * 9 - 9, car * 9), fd = V('sFD'), ng = V('sNG'), rd = V('sRD');
    const tq = (n) => { n = Math.min(8.99, Math.max(1, n / 1000)); const i = Math.floor(n); return TQ[i - 1] + (TQ[i] - TQ[i - 1]) * (n - i); }, PULL = Float64Array.from({ length: 1200 }, (_, q) => { const v = q / 10; let b = 0; for (let i = 0; i < ng; i++) { let n = v / r * GR[i] * fd * 9.5493; if (n < 2500 && i === 0) n = 2500; if (n < rd) b = Math.max(b, tq(n) * GR[i] * fd * 0.9 / r); } return b / ma; });
    const X = w.Tp.map((p) => p[0]), Z = w.Tp.map((p) => p[1]), Y = w.Ty, F = () => new Float64Array(N), tx = F(), tz = F(), U = F(), px = F(), pz = F(), k = F(), l = F(), v = F(), sl = F(), la = F();
    for (let i = 0; i < N; i++) { const a = (i + N - 1) % N, b = (i + 1) % N, x = X[b] - X[a], z = Z[b] - Z[a], q = Math.hypot(x, z); tx[i] = x / q; tz[i] = z / q; U[i] = Math.min(0.012, Math.max(-0.03, (Y[(i + N - 5) % N] - 2 * Y[i] + Y[(i + 5) % N]) / 100)); }
    const even = (a, n) => { for (; n > 0; n--) { const first = a[0]; let p = a[N - 1]; for (let i = 0; i < N; i++) { const c = a[i], q = i + 1 < N ? a[i + 1] : first; a[i] = (p + 2 * c + q) / 4; p = c; } } };
    const expand = (nodes) => { for (let i = 0; i < N; i++) { const q = i >> 2, f = (i - 4 * q) / Math.min(4, N - 4 * q), a = nodes[q], b = nodes[(q + 1) % NN]; la[i] = a + (b - a) * f; } even(la, 8); return la; };
    // -> seconds a lap; soft: what a line costs that bends one way and the other more quickly than hands and springs follow
    const lap = (nodes, soft = 0) => {
        expand(nodes); for (let i = 0; i < N; i++) { px[i] = X[i] - tz[i] * la[i]; pz[i] = Z[i] + tx[i] * la[i]; } even(px, 6); even(pz, 6);
        for (let i = 0; i < N; i++) { const a = (i + N - 4) % N, b = (i + 4) % N, d = (i + 1) % N, x1 = px[i] - px[a], z1 = pz[i] - pz[a], x2 = px[b] - px[i], z2 = pz[b] - pz[i], P = Math.hypot(x1, z1), G = Math.hypot(x2, z2); k[i] = Math.asin(Math.max(-1, Math.min(1, (x2 * z1 - z2 * x1) / (P * G)))) / ((P + G) / 2); l[i] = Math.hypot(px[d] - px[i], pz[d] - pz[i]); sl[i] = (Y[d] - Y[i]) / l[i]; }
        for (let i = 0; i < N; i++) { let c = 0; for (let j = -5; j <= 5; j++) c = Math.max(c, Math.abs(k[(i + j + N) % N])); const b = k[i] > 0 ? w.Tbank[i] : -w.Tbank[i], q = c - mu * cl - mu * U[i]; let s = q < 0.0005 ? 110 : Math.min(110, Math.sqrt(9.81 * (mu + b) / q)); if (U[i] < -0.001) s = Math.min(s, Math.sqrt(7 / -U[i])); v[i] = s; }
        for (let n = 0; n < 2; n++) {
            for (let i = N - 1; i >= 0; i--) { const s = v[(i + 1) % N]; let a = Math.min(bk, Math.max(0.2, mu + (cl + U[i]) * s * s * mu / 9.81)), f = Math.min(0.95, s * s * Math.abs(k[i]) / (9.81 * a)); f = Math.sqrt(1 - f * f); a = Math.max(0.5, (a * f * 0.9 + sl[i]) * 9.81 + cd * s * s); const q = Math.sqrt(s * s + 2 * a * l[i]); if (q < v[i]) v[i] = q; }
            for (let i = 0; i < N; i++) { const j = (i + 1) % N, s = v[i], e = (mu * 9.81 + (cl + U[i]) * s * s * mu) * (1 - fr + w4 * 0.9 + 0.08); let f = Math.min(0.98, s * s * Math.abs(k[i]) / (9.81 * mu + cl * s * s * mu)); f = Math.sqrt(1 - f * f); const a = Math.min(PULL[Math.min(1199, Math.round(s * 10))], e * f) - sl[i] * 9.81 - cd * s * s - 0.15, q = Math.sqrt(Math.max(25, s * s + 2 * a * l[i])); if (q < v[j]) v[j] = q; }
        }
        let t = 0, h = 0; for (let i = 0; i < N; i++) { const j = (i + 1) % N, s = (v[i] + v[j]) / 2; t += l[i] / s; const q = (k[j] - k[i]) / l[i] * s * s * s; h += q * q * l[i] / s; } return t + soft * h;
    };
    return { N, NN, lap, expand, v, k, w };
}
if (process.argv[2] === 'one') {
    const [, , , map, p, secs] = process.argv, m = model(map), { N, NN } = m, L = JSON.parse(fs.readFileSync(path.join(HERE, 'out', map, 'lanes.json'))), MID = 1.45, at = (a) => Array.from({ length: NN }, (_, q) => a[Math.min(N - 1, q * 4)]), SOFT = 1.2e-5;
    const hi = at(L.eR).map((x) => (p === '1' ? -MID : p === '2' ? Math.max(x, MID + 0.1) : x)), lo = at(L.eL).map((x) => (p === '2' ? MID : p === '1' ? -Math.max(x, MID + 0.1) : -x)), clip = (q, x) => Math.min(hi[q], Math.max(lo[q], x));
    let la = at([L.race, L.left, L.right][+p]).map((x, q) => clip(q, x)), T = m.lap(la, SOFT); const T0 = m.lap(la), W = [0, 1, 2, 3, 5, 8, 13], B = W.map((w) => Array.from({ length: 2 * w + 1 }, (_, i) => 0.5 + 0.5 * Math.cos((i - w) / (w + 1) * Math.PI))), t0 = Date.now(), end = secs * 1000; let kept = 0, tries = 0;
    let seed = 7; const rnd = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
    for (;;) { const u = (Date.now() - t0) / end; if (u >= 1) break; const b = Math.floor(rnd() * W.length), w = W[b], c = Math.floor(rnd() * NN), h = (rnd() * 2 - 1) * (1 - 0.85 * u), n = la.slice(); for (let i = -w; i <= w; i++) { const q = (c + i + NN) % NN; n[q] = clip(q, n[q] + h * B[b][i + w]); } const t = m.lap(n, SOFT); tries++; if (t < T - 1e-6) { T = t; la = n; kept++; } }
    console.log(map, ['whole road', 'left half', 'right half'][+p], `${T0.toFixed(2)} -> ${m.lap(la).toFixed(2)} s (and ${(T - m.lap(la)).toFixed(2)} for its turns; ${tries} tries, ${kept} kept)`); fs.writeFileSync(path.join(HERE, 'out', map, `fast_${p}.json`), JSON.stringify(la.map((x) => +x.toFixed(3)))); process.exit(0);
}
if (process.argv[1] && import.meta.url === url.pathToFileURL(path.resolve(process.argv[1])).href) {
    const secs = process.argv[2] ?? 45; await Promise.all(MAPS.flatMap((m) => [0, 1, 2].map((p) => new Promise((ok) => spawn(process.execPath, [url.fileURLToPath(import.meta.url), 'one', m, p, secs], { stdio: 'inherit' }).on('exit', ok)))));
    const d = Object.fromEntries(MAPS.map((m) => [m, [0, 1, 2].map((p) => JSON.parse(fs.readFileSync(path.join(HERE, 'out', m, `fast_${p}.json`))).map(code).join('')).join('')])); fs.writeFileSync(path.join(HERE, 'data/lines.json'), JSON.stringify(d)); console.log('letters', Object.values(d).map((x) => x.length).join(' '));
}
