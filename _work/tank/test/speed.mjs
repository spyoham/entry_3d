// How long a picture takes on the card with ten tanks (five near, five from 90 to 420 m), two of them burning, dust, a smoke screen, a gun fired every second: node test/speed.mjs work.ent [picture.png] [--tanks 10] [--rays "960,1280,1600"] [--set "lodK=4"]
// (alone, on the fast cores:  cmd //c "start /b /wait /affinity FFF node test/speed.mjs out/test.ent")
import { spawn } from 'node:child_process'; import { open } from './page.mjs';
// (how fast the card's clock runs meanwhile, and how busy it is: other programs and its own thrift change both)
const smi = []; let rest = ''; const spy = spawn('nvidia-smi', ['--query-gpu=clocks.sm,utilization.gpu', '--format=csv,noheader,nounits', '-lms', '250']); spy.on('error', () => {}); spy.stdout?.on('data', (d) => { const l = (rest + d).split('\n'); rest = l.pop(); for (const q of l) { const [a, b] = q.split(',').map(Number); if (a > 0 && b >= 0) smi.push([a, b]); } }); process.on('exit', () => spy.kill());
const args = process.argv.slice(2), opt = (n, d) => (args.includes('--' + n) ? args[args.indexOf('--' + n) + 1] : d), pic = args[1]?.endsWith('.png') ? args[1] : null, g = await open(args[0], { quiet: true }), p = g.page, NT = +opt('tanks', 10);
await p.waitForFunction(() => G('state') > 0 && G('gpS') >= 2 || window.player.vm.errors.length, null, { timeout: 60000 });
const X = 1548, Z = 1848, A = 215, at = [[0, 0], [22, -9], [14, 11], [38, 6], [30, -20], [90, -14], [130, 22], [190, -30], [270, 18], [420, -5]].slice(0, NT), r = Math.PI / 180;
await p.evaluate(async ({ at, X, Z, A, r }) => {
    S({ tsN: 1 }); await frame(); S({ tsM: 10 }); while (G('tsM')) await frame(); for (const [i, [d, s]] of at.entries()) { S({ tsK: 1 + (i % 2), tsI: 1 + (i % 2), tsX: X + Math.sin(A * r) * d + Math.cos(A * r) * s, tsZ: Z + Math.cos(A * r) * d - Math.sin(A * r) * s, tsA: A, tsU: 0, tsE: 1, tsR: 0, tsB: 0, tsC: i + 1 }); while (G('tsC')) await frame(); }
    S({ tsV: Math.min(4, at.length), tsW: 2, tsM: 5 }); while (G('tsM')) await frame(); S({ tsF: 60 });
}, { at, X, Z, A, r });
if (opt('set')) await g.set(Object.fromEntries(opt('set').split(',').map((q) => { const [a, b] = q.split('='); return [a, +b]; })));
// (VARY="lodK=2|lodK=4" before the command: one after the other in turns, six times each, so that whatever else runs on this computer slows all of them alike)
const vary = process.env.VARY ? process.env.VARY.split('|') : [''], ROUNDS = vary.length > 1 ? 6 : 1, SPAN = vary.length > 1 ? 650 : 2500;
for (const w of opt('rays', '960,1280,1600').split(',').map(Number)) {
    await p.evaluate((w) => S({ tW: w, tH: w * 9 / 16, sW: 1600, sH: 900, histOk: 0, tsN: 2 }), w); await p.waitForTimeout(900);
    smi.length = 0; const all = vary.map(() => []); for (let k = 0; k < ROUNDS; k++) for (const [i, v] of vary.entries()) { if (v) { await g.set(Object.fromEntries(v.split(',').map((q) => { const [a, b] = q.split('='); return [a, +b]; }))); await p.waitForTimeout(150); }
    all[i].push(await p.evaluate((SPAN) => new Promise((done) => {
        const vm = window.player.vm, tick = vm.tick, T = [], per = {}, gpu = vm.gpu, draw = gpu.draw, f0 = G('$SCREEN_FRAME'), t0 = performance.now(); let inside = 0;
        // (what the card itself needs for each program: its own clock, asked later)
        const gl = gpu.card.gl, clock = gl.getExtension('EXT_disjoint_timer_query_webgl2'), asked = [];
        gpu.draw = function (s, ...a) { const n = s.loop.name.slice(5), t = performance.now(), c = clock && gl.createQuery(); if (c) gl.beginQuery(clock.TIME_ELAPSED_EXT, c); const q = draw.call(this, s, ...a); if (c) { gl.endQuery(clock.TIME_ELAPSED_EXT); asked.push([n, c]); } const d = performance.now() - t; per[n] = (per[n] ?? 0) + d; inside += d; return q; };
        vm.tick = function (...a) { const t = performance.now(), q = tick.apply(this, a); T.push(performance.now() - t); return q; };
        setTimeout(async () => { delete gpu.draw; vm.tick = tick; await new Promise((r) => setTimeout(r, 60)); const pure = {}; for (const [n, c] of asked) { if (gl.getQueryParameter(c, gl.QUERY_RESULT_AVAILABLE)) (pure[n] ??= []).push(gl.getQueryParameter(c, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(c); }
            done({ pure, T, per, inside, frames: G('$SCREEN_FRAME') - f0, ms: performance.now() - t0, things: G('NOB'), puffs: G('smN') }); }, SPAN);
    }), SPAN)); }
    for (const [i, l] of all.entries()) { const T = l.flatMap((q) => q.T).sort((a, b) => a - b), n = T.length, sum = (f) => l.reduce((a, q) => a + f(q), 0), per = {}; for (const q of l) for (const [k, v] of Object.entries(q.per)) per[k] = (per[k] ?? 0) + v; const pure = {}; for (const q of l) for (const [k, v] of Object.entries(q.pure)) (pure[k] ??= []).push(...v); let whole = 0; for (const k in pure) { const v = pure[k].sort((a, b) => a - b); pure[k] = [+v[v.length >> 1].toFixed(2), +v[Math.floor(v.length / 20)].toFixed(2)]; if (!['tone', 'keep'].includes(k)) whole += pure[k][0]; }
    console.log(vary[i], JSON.stringify({ rays: w, fps: +(sum((q) => q.frames) / sum((q) => q.ms) * 1000).toFixed(1), median: +T[n >> 1].toFixed(1), slow: +T[Math.floor(n * 0.95)].toFixed(1), worst: +T.at(-1).toFixed(1), cpu: +((T.reduce((a, b) => a + b, 0) - sum((q) => q.inside)) / n).toFixed(1), card: Object.fromEntries(Object.entries(per).map(([k, v]) => [k, +(v / n).toFixed(1)])), things: l.at(-1).things, puffs: l.at(-1).puffs }), `\n    the card by its own clock (the middle, the best twentieth; the sum without tone and keep) ${whole.toFixed(1)}`, JSON.stringify(pure), `${Math.round(smi.reduce((a, q) => a + q[0], 0) / Math.max(1, smi.length))} MHz, ${Math.round(smi.reduce((a, q) => a + q[1], 0) / Math.max(1, smi.length))} % busy`); }
    if (pic) await g.screen(pic.replace('.png', '_' + w + '.png'));
}
console.log(await g.errors(), (await g.loops()).filter((x) => x.state !== 'on').map((x) => x.name + ' ' + x.state).join() || 'all on the card'); await g.close(); process.exit(0);
