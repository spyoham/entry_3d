// How the tanks drive: from standing to speed on a road and in a field, stopping, turning, uphill.   node test/drive.mjs out/test.ent [first last: only these tanks (counted through all the eras): several at once, each its own part]
import { start } from './lib.mjs';
const w = await start(process.argv[2] ?? 'out/test.ent'), vm = w.vm; vm.tick(); w.set('tsN', 3); w.set('tsF', 0); while (w.get('state') !== 2) w.one(); w.set('auP', 0);
const at = Object.fromEntries(vm.model.lists.map((l, i) => [l.name, i])), A = (n) => w.live(n), names = w.items('TNM'), SPN = A('TKS').length / names.length;
for (let c = 1; c < 10; c++) { A('URL')[c] = 9999; A('AIC')[c] = 9999; A('AIW')[c] = 9999; A('WMO')[c] = 2; A('WTI')[c] = -99999; A('TPX')[c] = 60 + c * 14; A('TPZ')[c] = 1980; }
const I = vm.listItems(at['$GPU_I']), paved = (x, z) => { const q = I[Math.floor(z / 2) * 1024 + Math.floor(x / 2)]; return (Math.floor(q / 4096) % 64) / 63; };
const put = (k, x, z, h) => { const L = (n, v) => { A(n)[0] = v; }; L('TNK', k); L('TPX', x); L('TPZ', z); L('UHD', h); L('UAL', 1); for (const n of ['UVL', 'UTN', 'UTH', 'UST', 'UKL', 'UKR', 'UFI', 'UPA', 'URA', 'UPV', 'URV', 'THW']) L(n, 0); for (const n of ['UEN', 'UGB', 'UBR', 'UTG']) L(n, 1); }, step = (n = 1) => { for (let i = 0; i < n; i++) { A('SEE').fill?.(0); w.set('btT', 1); w.set('tsF', 1); w.one(); } }, V = () => A('UVL')[0] * 3.6;
const F = [1760, 400, 340];
for (let k = +(process.argv[3] ?? 1); k <= +(process.argv[4] ?? names.length); k++) {
    const S = (i) => A('TKS')[(k - 1) * SPN + i - 1], out = [];
    // a field: from 0
    put(k, ...F); step(20); A('UTH')[0] = 1; let t = 0, t10 = 0, t20 = 0, top = 0, z0 = A('TPZ')[0]; while (t < 40) { step(); t += 1 / 30; if (!t10 && V() > 10) t10 = t; if (!t20 && V() > 20) t20 = t; top = Math.max(top, V()); } out.push(`field: 10 km/h ${t10.toFixed(1)} s, 20 km/h ${t20 ? t20.toFixed(1) : '-'} s, top ${top.toFixed(0)}`);
    let x1 = A('TPX')[0], z1 = A('TPZ')[0], v = V(); A('UTH')[0] = -1; t = 0; while (V() > 0.3 && t < 20) { step(); t += 1 / 30; } out.push(`brakes from ${v.toFixed(0)} in ${Math.hypot(A('TPX')[0] - x1, A('TPZ')[0] - z1).toFixed(0)} m, ${t.toFixed(1)} s`);
    // turning on the spot, turning at speed
    put(k, ...F); step(20); A('UST')[0] = 1; let a = 0, h = A('UHD')[0]; t = 0; while (a < 180 && t < 60) { step(); t += 1 / 30; let d = A('UHD')[0] - h; if (d > 180) d -= 360; if (d < -180) d += 360; a += d; h = A('UHD')[0]; } out.push(`half a turn standing ${t.toFixed(1)} s, moved ${Math.hypot(A('TPX')[0] - F[0], A('TPZ')[0] - F[1]).toFixed(1)} m`);
    A('UTH')[0] = 1; step(200); a = 0; h = A('UHD')[0]; x1 = A('TPX')[0]; let xa = 1e9, xb = -1e9; t = 0; while (a < 360 && t < 90) { step(); t += 1 / 30; let d = A('UHD')[0] - h; if (d > 180) d -= 360; if (d < -180) d += 360; a += d; h = A('UHD')[0]; xa = Math.min(xa, A('TPX')[0]); xb = Math.max(xb, A('TPX')[0]); } out.push(`circle of ${(xb - xa).toFixed(0)} m at ${V().toFixed(0)} km/h`);
    // the road: the ground is told to be one
    const keep = I.slice(0); { const J = A('$GPU_I'); for (let i = 0; i < J.length; i++) { const q = J[i], r = Math.floor(q / 4096); J[i] = (Math.floor(r / 64) * 64 + 63) * 4096; } } put(k, ...F); step(20); A('UTH')[0] = 1; t = 0; top = 0; let t30 = 0; while (t < 45) { step(); t += 1 / 30; if (!t30 && V() > 30) t30 = t; top = Math.max(top, V()); } out.push(`road: 30 km/h ${t30 ? t30.toFixed(1) : '-'} s, top ${top.toFixed(0)} (${(S(3) * 3.6).toFixed(0)})`); { const J = A('$GPU_I'); for (let i = 0; i < J.length; i++) J[i] = keep[i]; }
    console.log(names[k - 1].padEnd(16), out.join(' | '));
}
process.exit(0);
