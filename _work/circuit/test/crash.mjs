// What happens when something is hit, without pictures: node test/crash.mjs work.ent
//   a car into a wall (how fast, how steep), car against car, a kerb, the grass, a fall, a roll -> how fast it is thrown back, how far it is pushed in, how hard it is, energy that comes from nowhere
import { start } from './lib.mjs';
const [file, only = ''] = process.argv.slice(2), g = await start(file); while (g.get('state') === 0) g.one();
const L = (n) => g.list(n), PSN = 36; g.set('tsN', 1); g.one(); g.set('chK', 5); g.set('chM', 1); g.set('tsB', 1); g.one(); g.set('tsV', -1);
const H = L('$GPU_H'), W = L('WLL'), hAt = (x, z) => { const i = Math.floor(x / 2), j = Math.floor(z / 2), u = x / 2 - i, v = z / 2 - j, q = (a, b) => H[(j + b) * 1024 + i + a]; return (q(0, 0) * (1 - u) + q(1, 0) * u) * (1 - v) + (q(0, 1) * (1 - u) + q(1, 1) * u) * v; };
const kinds = Array.from(L('CKN')), M = (c) => L('sMA')[L('PS')[(c - 1) * PSN + 30] - 1], CG = (c) => L('sHG')[L('PS')[(c - 1) * PSN + 30] - 1];
/** car c at (x, z), turned by yaw (degrees), going u forward, v to the left, up m above the ground, leaning by roll */
function put(c, x, z, yaw, u = 0, v = 0, up = 0, roll = 0) {
    const P = L('PS'), b = (c - 1) * PSN, s = Math.sin(yaw / 57.2958), k = Math.cos(yaw / 57.2958), sr = Math.sin(roll / 57.2958), cr = Math.cos(roll / 57.2958);
    for (let i = 3; i < 29; i++) P[b + i] = 0; const l = [k, 0, -s], f = [s, 0, k], U = [0, 1, 0], ll = l.map((a, i) => a * cr + U[i] * sr), uu = U.map((a, i) => a * cr - l[i] * sr);
    [x, hAt(x, z) + CG(c) + up, z, l[0] * v + f[0] * u, 0, l[2] * v + f[2] * u, 0, 0, 0, ...ll, ...uu, ...f, 1500, 5].forEach((a, i) => { P[b + i] = a; }); P[b + 27] = 1;
    const R = Array.from(L('CWH')).slice((kinds[c - 1] - 1) * 10); for (let i = 0; i < 4; i++) { const o = ((c - 1) * 4 + i) * 16, Q = L('PW'); for (let j = 0; j < 8; j++) Q[o + j] = 0; Q[o] = u / (i < 2 ? R[3] : R[8]); Q[o + 13] = 0; }
}
const away = () => { for (let c = 2; c <= 6; c++) put(c, 100 + c * 12, 100, 0); for (let i = 0; i < L('PCR').length; i++) L('PCR')[i] = 0; for (let c = 0; c < 6; c++) for (const i of [32, 33, 34]) L('PS')[c * PSN + i] = 0; };
const WALLS = Array.from(W), real = () => { W.length = 0; for (const v of WALLS) W.push(v); }; // (the circuit's own walls, for what comes after a wall put across the road)
const E = (c) => { const P = L('PS'), b = (c - 1) * PSN, m = M(c); return 0.5 * m * (P[b + 3] ** 2 + P[b + 4] ** 2 + P[b + 5] ** 2) + 0.5 * m * 1.75 * (P[b + 6] ** 2 + P[b + 7] ** 2) + 0.25 * m * P[b + 8] ** 2; };
const S = (c) => { const P = L('PS'), b = (c - 1) * PSN; return { x: P[b], y: P[b + 1], z: P[b + 2], vx: P[b + 3], vy: P[b + 4], vz: P[b + 5], wy: P[b + 7], up: P[b + 13] }; };
const step = () => { g.set('tsR', 1); g.one(); };
const crush = (c) => Array.from(L('PCR')).slice((c - 1) * 16, c * 16);
let bad = 0; const check = (ok, t) => { if (!ok) { bad++; console.log('   WRONG:', t); } };
if (!only || only === 'wall') {
    // a wall across the road, the only one there is
    const K = L('$GPU_K'), TKN = K.length / g.get('NLINE'), k = TKN * 200, q = [K[k + 3], -K[k + 2]], i = 0; W.length = 0; for (let j = -8; j < 8; j++) W.push(K[k] + q[0] * j * 6, K[k + 1] + q[1] * j * 6, K[k] + q[0] * (j + 1) * 6, K[k + 1] + q[1] * (j + 1) * 6);
    const x0 = K[k], z0 = K[k + 1], tyaw = Math.atan2(q[0], q[1]) * 57.2958;
    for (const [v, ang] of process.env.V ? [process.env.V.split(",").map(Number)] : [[4, 90], [10, 90], [20, 90], [50, 90], [15, 20], [40, 15], [40, 45], [10, -90]]) {
        away(); const back = ang < 0, a = Math.abs(ang), yaw = tyaw + (back ? a + 180 : a), s = Math.sin(a / 57.2958), d = a < 30 ? 1.3 + v * s * 0.03 : 3.2 + v * s * 0.1, dir = (tyaw + a) / 57.2958; put(1, x0 - Math.sin(dir) * (d / s), z0 - Math.cos(dir) * (d / s), yaw, back ? -v : v);
        const n = [Math.sin((tyaw + 90) / 57.2958), Math.cos((tyaw + 90) / 57.2958)]; let e = E(1), out = 0, g1 = 0, p = S(1), jump = 0, hop = 0, e0 = e, y0 = 0;
        for (let t = 0; t < (v > 30 && a < 90 ? 45 : 90); t++) { step(); if (process.env.V && t < 40) { const q = S(1); console.log(t, 'v', q.vx.toFixed(2), q.vy.toFixed(2), q.vz.toFixed(2), 'turn', q.wy.toFixed(2), 'crush', crush(1).map((x) => x.toFixed(2)).join(' '), 'walls', L('NWL').length / 8, Array.from({ length: L('NWL').length / 8 }, (_, i) => { const o = i * 8, N = L('NWL'); return ((q.x - N[o + 1]) * N[o + 6] + (q.z - N[o + 2]) * N[o + 7]).toFixed(2) + (N[o] > 1 ? '!' : ''); }).join(' ')); } const q = S(1), en = E(1); if (en > e + 900) jump = Math.max(jump, en - e); e = en; g1 = Math.max(g1, Math.hypot(q.vx - p.vx, q.vz - p.vz) * 60 / 9.81); out = Math.max(out, -(q.vx * n[0] + q.vz * n[1])); if (Math.hypot(q.x - x0, q.z - z0) < 11) hop = Math.max(hop, q.y - hAt(q.x, q.z) - CG(1)); /* (beside the road the ground falls away) */ p = q; }
        const c = crush(1), sp = Math.hypot(p.vx, p.vz); console.log(`${v} m/s at ${ang}: ${g1.toFixed(0)} g, thrown back ${out.toFixed(2)} m/s, pushed in ${Math.max(...c).toFixed(2)} m, goes on at ${sp.toFixed(1)} m/s, turning ${(p.wy * 57.3).toFixed(0)}/s, up ${hop.toFixed(2)} m, energy +${(jump / e0 * 100).toFixed(1)}%`);
        check(out < 1.2 + v * 0.1, 'thrown back'); check(jump < e0 * 0.02 + 3000, 'energy from nowhere'); check(Math.max(...c) < 1.1, 'pushed in too far'); check(hop < 0.25 + v * v * 0.0002, 'thrown up'); check(p.up > 0.8 || v > 40, 'fell over');
    }
}
if (!only || only === 'cars') {
    real();
    const K = L('$GPU_K'), TKN = K.length / g.get('NLINE'), k = TKN * 200, x0 = K[k], z0 = K[k + 1], yaw = Math.atan2(K[k + 2], K[k + 3]) * 57.2958, f = [K[k + 2], K[k + 3]], l = [K[k + 3], -K[k + 2]];
    for (const [name, v1, v2, off, turn] of [['from behind', 30, 20, 0.2, 0], ['head on', 15, 15, 0.3, 180], ['side by side', 40, 40, 1.9, 0], ['into its side', 15, 0, 0, 90], ['its rear corner', 40, 36, 1.5, 0]]) {
        away(); put(1, x0, z0, yaw, v1); const dx = turn ? 12 : name === 'side by side' ? 0.3 : name === 'its rear corner' ? 4.4 : 6; put(2, x0 + f[0] * dx + l[0] * off, z0 + f[1] * dx + l[1] * off, yaw + turn, v2, name === 'side by side' ? -2.5 : 0);
        const m1 = M(1), m2 = M(2); let e = E(1) + E(2), e0 = e, jump = 0, sep = 0, near = 99, hop = 0; const mom = () => { const a = S(1), b = S(2); return [a.vx * m1 + b.vx * m2, a.vz * m1 + b.vz * m2]; }; const M0 = mom(); let dm = 0, last = M0, g1 = 0, p = S(1);
        for (let t = 0; t < 60; t++) { step(); const a = S(1), b = S(2), en = E(1) + E(2); if (en > e + 900) jump = Math.max(jump, en - e); e = en; g1 = Math.max(g1, Math.hypot(a.vx - p.vx, a.vz - p.vz) * 60 / 9.81); p = a; hop = Math.max(hop, a.y - hAt(a.x, a.z) - CG(1), b.y - hAt(b.x, b.z) - CG(2)); near = Math.min(near, Math.hypot(a.x - b.x, a.z - b.z)); }
        const a = S(1), b = S(2), dv = Math.hypot(a.vx - b.vx, a.vz - b.vz); console.log(`${name}: ${v1} and ${v2} m/s: ${g1.toFixed(0)} g, then ${Math.hypot(a.vx, a.vz).toFixed(1)} and ${Math.hypot(b.vx, b.vz).toFixed(1)} m/s, apart by ${dv.toFixed(1)}, pushed in ${Math.max(...crush(1)).toFixed(2)} ${Math.max(...crush(2)).toFixed(2)} m, turning ${(a.wy * 57.3).toFixed(0)} ${(b.wy * 57.3).toFixed(0)}/s, nearest ${near.toFixed(2)} m, up ${hop.toFixed(2)}, energy +${(jump / e0 * 100).toFixed(1)}%`);
        check(jump < e0 * 0.02 + 3000, 'energy from nowhere'); check(hop < 0.4, 'thrown up'); check(a.up > 0.8 && b.up > 0.8, 'fell over'); check(near > 1.1, 'through one another');
    }
}
if (!only || only === 'fall') {
    real();
    const K = L('$GPU_K'), x0 = K[0], z0 = K[1];
    for (const [name, up, roll, v] of [['stands', 0, 0, 0], ['falls 0.5 m', 0.5, 0, 0], ['falls 1 m going 40', 1, 0, 40], ['on two wheels', 0.4, 30, 20], ['on its side', 0.8, 90, 15], ['on its roof', 1, 180, 15]]) {
        away(); put(1, x0, z0, Math.atan2(K[2], K[3]) * 57.2958, v, 0, up, roll); let top = 0, e = E(1), last = 0, n = 0, y = [], bounces = 0, w = 0; for (let t = 0; t < 300; t++) { step(); const q = S(1), h = q.y - hAt(q.x, q.z); y.push(h); if (t > 2 && y[t - 1] < y[t - 2] - 0.0005 && h > y[t - 1] + 0.0005) bounces++; if (t > 270) w = Math.max(w, Math.abs(h - y[t - 1])); }
        const q = S(1); console.log(`${name}: rests ${y.at(-1).toFixed(3)} m high (its middle is ${CG(1)} up), swings ${bounces} times, highest again ${Math.max(...y.slice(30)).toFixed(2)}, still moving ${(w * 1000).toFixed(2)} mm a picture, up ${q.up.toFixed(2)}, ${Math.hypot(q.vx, q.vz).toFixed(1)} m/s`);
        check(Number.isFinite(q.y) && Math.abs(q.y) < 1e4, 'lost'); check(w < (Math.abs(roll) > 60 ? 0.012 : 0.004), 'does not come to rest'); check(bounces < 9, 'keeps bouncing');
    }
}
if (!only || only === 'setting') {
    // the damage's three settings: 1 as in life, 2 only to look at, 3 none: the same hit, slanting, then two seconds more
    const K = L('$GPU_K'), TKN = K.length / g.get('NLINE'), k = TKN * 200, q = [K[k + 3], -K[k + 2]]; W.length = 0; for (let j = -8; j < 8; j++) W.push(K[k] + q[0] * j * 6, K[k + 1] + q[1] * j * 6, K[k] + q[0] * (j + 1) * 6, K[k + 1] + q[1] * (j + 1) * 6);
    const tyaw = Math.atan2(q[0], q[1]) * 57.2958, a = 70, dir = (tyaw + a) / 57.2958, d = 6, was = {};
    for (const m of [1, 2, 3]) {
        g.set('dmM', m); g.call?.('carMend', 1); away(); for (const [n, e] of [['PCM', 16], ['PCR', 16]]) for (let i = 0; i < e; i++) L(n)[i] = 0; for (const i of [32, 33, 34]) L('PS')[i] = 0; for (let i = 0; i < 4; i++) L('PW')[i * 16 + 14] = 0;
        put(1, K[k] - Math.sin(dir) * d, K[k + 1] - Math.cos(dir) * d, tyaw + a, 24); for (let t = 0; t < 80; t++) step();
        const r = { pushed: Math.max(...crush(1)), engine: L('PS')[32], air: L('PS')[33], bent: Math.max(...[0, 1, 2, 3].map((i) => Math.abs(L('PW')[i * 16 + 14]))) }; was[m] = r; console.log(['', 'as in life', 'only to look at', 'none'][m] + ':', Object.entries(r).map(([n, v]) => n + ' ' + v.toFixed(2)).join(', '));
    }
    check(was[1].pushed > 0.2 && was[1].engine > 0 && was[1].bent > 0, 'as in life: nothing broken'); check(was[2].pushed > 0.2 && !was[2].engine && !was[2].air && !was[2].bent, 'only to look at: it drives worse'); check(!was[3].engine && !was[3].air && !was[3].bent, 'none: it drives worse'); g.set('dmM', 1);
}
console.log(bad ? bad + ' WRONG' : 'ALL GOOD');
