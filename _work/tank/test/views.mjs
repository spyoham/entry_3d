// Pictures by the card: node test/views.mjs work.ent out.png "yaw,pitch,distance,fov[,up,aside,ahead];…" (round the first tank; e x,y,z,yaw,pitch,fov: the eye itself, y over the ground)
//   [--tanks "x,z,turn,turret,gun,run,paint,burnt,kind;…"] [--size 1600x900] [--rays 1600x900] [--n 24] [--sky 1] [--fresh] [--set "name=value,…"]
import path from 'node:path'; import { open } from './page.mjs';
const args = process.argv.slice(2), opt = (n, d) => (args.includes('--' + n) ? args[args.indexOf('--' + n) + 1] : d), [file, out, view] = args;
const [w, h] = opt('size', '1600x900').split('x').map(Number), [tw, th] = opt('rays', `${w}x${h}`).split('x').map(Number), n = +opt('n', 24);
let t = Date.now(); const g = await open(file, { fresh: args.includes('--fresh') }), sec = () => ((Date.now() - t) / 1000).toFixed(1);
await g.page.waitForFunction(() => G('state') > 0 || window.player.vm.errors.length); await g.set({ tsN: 1 }); console.log(`loaded in ${sec()} s`, await g.errors()); t = Date.now();
if (opt('sky')) await g.set({ tsS: +opt('sky') });
const tanks = opt('tanks', '1548,1848,0').split(';').map((q) => q.split(',').map(Number));
await g.page.evaluate(async (tanks) => { for (const [i, [x, z, a = 0, u = 0, e = 0, r = 0, paint = 1, burnt = 0, kind = 1]] of tanks.entries()) { S({ tsK: kind, tsI: paint, tsX: x, tsZ: z, tsA: a, tsU: u, tsE: e, tsR: r, tsB: burnt, tsC: i + 1 }); while (G('tsC')) await frame(); } }, tanks);
// (--fx "what,tank,seconds;...": 1 burns, 2 blew up, 3 fired, 4 dust, 5 a smoke screen, 6 a shell beside it, 7 the marks of its tracks; --each: every one of them by itself, with all the views)
const fxs = opt('fx') ? opt('fx').split(';').map((q) => q.split(',').map(Number)) : [], happen = ([m, c = 1, s = 1]) => g.page.evaluate(async ([m, c, s]) => { S({ tsV: c, tsW: s, tsM: m }); while (G('tsM')) await frame(); }, [m, c, s]), each = args.includes('--each'); if (!each) for (const f of fxs) await happen(f);
// (--fell "metres,heading": the trees and hedges that near to the first tank lie on the ground)
if (opt('fell')) console.log('felled', await g.page.evaluate(([m, a]) => { const T = L('$GPU_T'), t = Number(G('trA')), x = Number(L('TPX')[0]), z = Number(L('TPZ')[0]); let n = 0; for (let i = 1; (t + i) * 10 <= T.length; i++) { const q = (t + i) * 10 - 10; if (Number(T[q]) > 90000 && Math.hypot(Number(T[q]) - 100000 - x, Number(T[q + 2]) - z) < m) { SL('$GPU_L', i - 1, a + 1); S({ lyQ: 1 }); n++; } } return n; }, opt('fell').split(',').map(Number)));
if (opt('set')) await g.set(Object.fromEntries(opt('set').split(',').map((q) => { const [a, b] = q.split('='); return [a, +b]; })));
// the programs: asked for with a tiny picture until all are there
await g.set({ tW: 160, tH: 90, sW: 160, sH: 90 }); // (smaller: the smoke, half as large, would have too few pixels to be asked of the card)
for (;;) { await g.set({ tsG: 2 }); await g.page.waitForTimeout(300); const s = await g.loops(); if (s.every((x) => ['on', 'off', 'resting'].includes(x.state)) || Date.now() - t > 100000) { console.log(`programs after ${sec()} s`, s.map((x) => `${x.name} ${x.state} ${x.why ?? ''} ${x.different ?? ''} ${x.took ? Math.round(x.took) + ' ms' : ''}`).join('; ')); if (s.some((x) => x.state === 'off') || (await g.refused()).length) console.log(JSON.stringify(await g.refused())); break; } }
if ((await g.refused()).length) { await g.close(); process.exit(1); }
const errs = await g.errors(); if (errs.length) console.log(errs);
for (const [j, fx] of (each ? fxs : [0]).entries()) { if (each) { await happen([10]); await happen(fx); }
for (const [i, v] of view.split(';').entries()) {
    const r = await g.page.evaluate(async ({ v, w, h, tw, th, n }) => {
        const rad = Math.PI / 180, H = L('$GPU_H'), up = (x, z) => Number(H[Math.round(z / 2) * 1024 + Math.round(x / 2)]), P = ['TPX', 'TPY', 'TPZ'].map((q) => Number(L(q)[0])); let e;
        if (v[0] === 'e') { const [x, y, z, yaw, pitch, fov] = v.slice(1).split(',').map(Number); e = [x, up(x, z) + y, z, yaw, pitch, fov]; }
        else { const [yaw, pitch, d, fov = 50, u = 1.3, s = 0, a = 0] = v.split(',').map(Number); e = [P[0] + s - Math.sin(yaw * rad) * Math.cos(pitch * rad) * d, P[1] + u + Math.sin(pitch * rad) * d, P[2] + a - Math.cos(yaw * rad) * Math.cos(pitch * rad) * d, yaw, -pitch, fov]; }
        const low = up(e[0], e[2]) + 0.25; if (e[1] < low) e[1] = low;
        S({ cX: e[0], cY: e[1], cZ: e[2], tsY: e[3], tsP: e[4], tsF: e[5], tW: tw, tH: th, sW: w, sH: h });
        const ms = []; for (let k = 0; k < n; k++) { S({ tsG: k ? 1 : 2 }); const t = performance.now(); while (G('tsG')) await frame(); ms.push(performance.now() - t); }
        return { ms: ms.sort((a, b) => a - b)[n >> 1], at: e.map((q) => +q.toFixed(1)), n: G('NOB') };
    }, { v, w, h, tw, th, n });
    const p = out.replace('.png', `${each ? '_' + j : ''}${view.includes(';') ? '_' + i : ''}.png`); await g.screen(p); console.log(path.basename(p), r.at.join(','), r.n, 'things', `${r.ms.toFixed(1)} ms a picture`);
    // (--cmp: every one of them, small, by the card and by the processor; what differs in more than a hundredth of the pixels is told with examples)
    if (args.includes('--cmp')) { await g.set({ tW: 160, tH: 90, sW: 160, sH: 90 }); console.log('   ', (await g.compare()).map(([n, l]) => { const b = Math.max(...l.map((q) => q[1] / q[2])); return `${n.slice(5)} ${(b * 100).toFixed(1)}%${process.env.LISTS && b > 0.002 ? ' (' + l.filter((q) => q[1] > q[2] * 0.0005).map(([a, d, all, e]) => a + ' ' + (d / all * 100).toFixed(2) + e).join(', ') + ')' : ''}${b > 0.01 ? ' !! ' + l.filter((q) => q[1] > q[2] / 100).map(([a, , , e]) => a + e).join(', ') : ''}`; }).join('; ')); }
} }
console.log(await g.errors(), (await g.loops()).map((x) => `${x.name} ${x.state} ${x.why ?? ''}`).join('; ')); await g.close();
