// How still a gun is while its tank drives over a field: the angle between where it is to point and where it points (up and down, to the sides; degrees), for a gun that is not held (0), held up and down (1), held both ways (2).
//   node test/stab.mjs out/test.ent [which tank]
import { start } from './lib.mjs';
const w = await start(process.argv[2] ?? 'out/test.ent'), vm = w.vm; vm.tick(); w.set('tsN', 3); w.set('tsF', 0); while (w.get('state') !== 2) w.one(); w.set('auP', 0);
const at = Object.fromEntries(vm.model.lists.map((l, i) => [l.name, i])), A = (n) => w.live(n), names = w.items('TNM'), SPN = A('TKS').length / names.length, kind = +(process.argv[3] ?? names.length), r = Math.PI / 180;
for (let c = 1; c < 10; c++) { A('URL')[c] = 9999; A('AIC')[c] = 9999; A('AIW')[c] = 9999; A('WMO')[c] = 2; A('WTI')[c] = -99999; A('TPX')[c] = 60 + c * 14; A('TPZ')[c] = 1980; }
const step = () => { A('SEE').fill?.(0); w.set('btT', 1); w.set('tsF', 1); w.one(); }, put = (k, x, z, h) => { const L = (n, v) => { A(n)[0] = v; }; L('TNK', k); L('TPX', x); L('TPZ', z); L('UHD', h); L('UAL', 1); for (const n of ['UVL', 'UTN', 'UTH', 'UST', 'UKL', 'UKR', 'UFI', 'UPA', 'URA', 'UPV', 'URV', 'THW', 'TTU', 'TGU', 'UTV', 'UGV', 'USG', 'USD']) L(n, 0); for (const n of ['UEN', 'UGB', 'UBR', 'UTG']) L(n, 1); };
console.log(names[kind - 1]);
for (const stab of [0, 1, 2]) for (const v of [0.35, 0.7, 1]) {
    A('TKS')[(kind - 1) * SPN + 37] = stab; put(kind, 1760, 400, 340); const wish = 340 + 50; A('UYW')[0] = wish; A('UPT')[0] = 0.5; for (let i = 0; i < 160; i++) { A('UTH')[0] = v; step(); }
    let n = 0, up = 0, side = 0, speed = 0, sh = [0, 0]; for (let i = 0; i < 500; i++) {
        A('UTH')[0] = v; A('UST')[0] = i % 200 < 30 ? 0.4 : i % 200 >= 100 && i % 200 < 130 ? -0.4 : 0; step(); const R = A('TRO'), t = A('TTU')[0] * r, g = A('TGU')[0] * r, l = [Math.sin(t) * Math.cos(g), Math.sin(g), Math.cos(t) * Math.cos(g)], d = [0, 1, 2].map((k) => R[k] * l[0] + R[3 + k] * l[1] + R[6 + k] * l[2]);
        const el = Math.asin(d[1]) / r - 0.5; let az = Math.atan2(d[0], d[2]) / r - wish; az -= 360 * Math.round(az / 360); n++; up += el * el; side += az * az; speed += A('UVL')[0] * 3.6; if (Math.abs(el) < 0.12) sh[0]++; if (Math.abs(az) < 0.15) sh[1]++;
    }
    console.log(`held ${stab}, ${(speed / n).toFixed(0).padStart(2)} km/h: off by ${Math.sqrt(up / n).toFixed(2)}° up and down, ${Math.sqrt(side / n).toFixed(2)}° aside; on the target ${(sh[0] / n * 100).toFixed(0)} % / ${(sh[1] / n * 100).toFixed(0)} % of the time`);
}
process.exit(0);
