// Laps by the work's own driver on the real physics, without pictures: node test/lap.mjs work.ent [kinds 1,2,…,10] [how hard 1] [--trace]
import { start } from './lib.mjs';
const [file, kinds = '1,2,3,4,5,6,7,8,9,10', hard = 1] = process.argv.slice(2).filter((a) => !a.startsWith('--')), trace = process.argv.includes('--trace');
const NAMES = ['', 'P1 GTR', '930 Turbo', 'M3 E30', 'GT-R R32', 'Corvette C8', 'Countach', 'Nissan Z', '911 Turbo S', 'e-tron GT', 'i30 N'];
const g = await start(file); while (g.get('state') === 0) g.one(); g.set('tsN', 1); const NL = g.get('NLINE');
const get = (...n) => n.map((x) => g.get(x)), call = (o) => { for (const [k, v] of Object.entries(o)) g.set(k, v); };
for (const k of kinds.split(',').map(Number)) {
    call({ tsQ: k, raceT: 0 }); g.one(); const V = g.list('lnV'), b = g.list('LNB')[k - 1], L = g.list('lnL'); let ideal = 0; for (let i = 0; i < NL; i++) ideal += L[i] / V[b + i];
    call({ tsV: +hard, tsL: 3 }); let last = 0, laps = [], t0 = 0, top = 0, out = 0, hit = 0, off = 0, gy = 0, gx = 0, gb = 0, worst = [], from100 = 0, ms = 0, n = 0;
    while (laps.length < 2 && g.get('raceT') < 420) {
        const t = performance.now(); g.one(); ms += performance.now() - t; n += 3; const [rk, e, u, T, ax, ay, hv] = get('rdK', 'rdE', 'vU', 'raceT', 'vAx', 'vAy', 'hitV'); const i = g.list('aiI')[0] - 1;
        if (last > NL - 300 && i < 300) { laps.push(T - t0); t0 = T; } last = i; top = Math.max(top, u); if (e > 1) off++; if (hv > hit) { hit = hv; worst = [i, T]; } gy = Math.max(gy, Math.abs(ay)); gx = Math.max(gx, ax); gb = Math.min(gb, ax);
        if (!from100 && u > 27.78) from100 = T; if (trace && n % 30 === 0 && T > (+process.env.T0 || 0)) console.log(T.toFixed(1), 'at', i, 'u', (u * 3.6).toFixed(0), 'gear', g.get('eG'), 'rpm', g.get('eN').toFixed(0), 'want', (V[b + i] * 3.6).toFixed(0), 'edge', e.toFixed(1), 'right', g.get('rdL').toFixed(1), 'line', g.list('LGR')[i].toFixed(1), 'beta', (Math.atan2(g.get('vV'), u) * 57.3).toFixed(1), 'steer', g.get('inS').toFixed(1), 'ay', ay.toFixed(1), 'ax', ax.toFixed(1), 'slip', Array.from(g.list('wS')).map((x) => x.toFixed(1)).join(' '), 'load', Array.from(g.list('wF')).map((x) => (x / 1000).toFixed(1)).join(' '), 'thr', g.get('inT').toFixed(2), 'brk', g.get('inB').toFixed(2));
        if (!Number.isFinite(u)) { console.log('NOT A NUMBER'); break; }
    }
    const tm = (x) => `${Math.floor(x / 60)}:${(x % 60).toFixed(2).padStart(5, '0')}`;
    console.log(`${NAMES[k].padEnd(12)} line's time ${tm(ideal)}; driven ${laps.map(tm).join(', ') || '-'}; 0-100 km/h ${from100.toFixed(1)} s, top ${(top * 3.6).toFixed(0)} km/h, g: side ${(gy / 9.81).toFixed(2)}, faster ${(gx / 9.81).toFixed(2)}, brake ${(-gb / 9.81).toFixed(2)}; off the asphalt ${(off / 20).toFixed(1)} s, hardest wall ${hit.toFixed(1)} m/s ${worst.join(' @ ')}; ${(ms / n * 1000).toFixed(0)} us a step of 1/60 s`);
}
