// Pictures by the card: node test/views.mjs work.ent out.png "t0,0,1.6,0,-3,70;…" [--size 1600x900] [--rays 1600x900] [--n 24] [--sky 1] [--cars "t10,-3,1;t20,3,2"] [--fresh] [--map 2] [--dent "1:1=0.4,4=0.2;2:…"] (car: place round it = how far in)
import path from 'node:path'; import { open } from './page.mjs';
const args = process.argv.slice(2), opt = (n, d) => (args.includes('--' + n) ? args[args.indexOf('--' + n) + 1] : d), [file, out, view] = args;
const [w, h] = opt('size', '1600x900').split('x').map(Number), [tw, th] = opt('rays', `${w}x${h}`).split('x').map(Number), n = +opt('n', 24);
let t = Date.now(); const g = await open(file, { fresh: args.includes('--fresh') }), sec = () => ((Date.now() - t) / 1000).toFixed(1);
if (opt('map')) await g.set({ mapN: +opt('map') }); await g.page.waitForFunction(() => G('state') > 0 || window.player.vm.errors.length); await g.set({ tsN: 1 }); console.log(`loaded in ${sec()} s`, await g.errors()); t = Date.now();
if (opt('sky')) await g.page.evaluate((k) => S({ tsS: k }), +opt('sky'));
// the programs: asked for with a tiny picture until all are there
await g.set({ tW: 16, tH: 9, sW: 16, sH: 9 }); let c = 0;
for (;;) { await g.set({ tsG: 2 }); await g.page.waitForTimeout(400); const s = await g.loops(); c++; if (s.every((x) => ['on', 'off', 'resting'].includes(x.state)) || Date.now() - t > 100000) { console.log(`programs after ${sec()} s`, JSON.stringify(s)); if (s.some((x) => x.state === 'off') || (await g.refused()).length) console.log(JSON.stringify(await g.refused())); break; } }
console.log(await g.errors());
const cars = opt('cars'), dent = opt('dent');
for (const [i, v] of view.split(';').entries()) {
    const r = await g.page.evaluate(async ({ v, w, h, tw, th, n, cars, dent }) => {
        let NL = 1802; try { NL = G('NLINE'); } catch { /* v0.1 */ } const K = L('$GPU_K'), at = (s) => { const k = ((Math.round(s / 2) % NL) + NL) % NL; return Array.from({ length: 11 }, (_, i) => Number(K[k * 11 + i])); }, deg = 180 / Math.PI;
        if (cars) { for (const [i, q] of cars.split(';').entries()) { const [s, la, kind, turn = 0] = q.slice(1).split(',').map(Number), a = at(s); S({ tsK: kind, tsX: a[0] - a[3] * la, tsZ: a[1] + a[2] * la, tsA: Math.atan2(a[2], a[3]) * deg + turn, tsC: i + 1 }); while (G('tsC')) await frame(); } }
        let [x, y, z, yaw, pitch, fov = 60] = v.slice(v[0] === 't' ? 1 : 0).split(',').map(Number);
        if (v[0] === 't') { const [s, la, up, turn, p2, f2] = [x, y, z, yaw, pitch, fov], a = at(s); x = a[0] - a[3] * la; y = a[4] + a[5] * la + up; z = a[1] + a[2] * la; yaw = Math.atan2(a[2], a[3]) * deg + turn; pitch = p2; fov = f2; }
        S({ cX: x, cY: y, cZ: z, tsY: yaw, tsP: pitch, tsF: fov, tW: tw, tH: th, sW: w, sH: h });
        if (dent) { for (const q of dent.split(';')) { const [c, l] = q.split(':'); for (const e of l.split(',')) { const [i, a] = e.split('=').map(Number); window.player.vm.lists[window.player.vm.model.lists.findIndex((v) => v.name === 'PCR')][(c - 1) * 16 + i - 1] = a; } S({ tsG: 2 }); for (let k = 0; k < 50; k++) await frame(); S({ tsG: 1 }); while (G('tsG')) await frame(); } }
        const ms = []; for (let k = 0; k < n; k++) { S({ tsG: k ? 1 : 2 }); const t = performance.now(); while (G('tsG')) await frame(); ms.push(performance.now() - t); }
        return { ms: ms.sort((a, b) => a - b)[n >> 1], at: [x, y, z, yaw].map((q) => +q.toFixed(1)) };
    }, { v, w, h, tw, th, n, cars, dent });
    const p = view.includes(';') ? out.replace('.png', `_${i}.png`) : out; await g.screen(p); console.log(path.basename(p), r.at.join(','), `${r.ms.toFixed(1)} ms a picture`);
}
console.log(await g.errors(), (await g.loops()).map((x) => `${x.name} ${x.state} ${x.why}`).join('; ')); await g.close();
