// How long a picture takes on the card, in the race: node test/speed.mjs work.ent [--ext]   (each size for two seconds, driven by the work's own driver)
import { open } from './page.mjs';
const args = process.argv.slice(2), g = await open(args[0], { w: 1600, h: 1000, ext: args.includes('--ext') }), p = g.page, press = async (k) => { await p.keyboard.down(k); await p.waitForTimeout(70); await p.keyboard.up(k); await p.waitForTimeout(60); };
await p.waitForFunction(() => G('gpS') >= 2 || window.player.vm.errors.length, null, { timeout: 90000 }); await p.waitForTimeout(500); await press('Enter'); await p.waitForTimeout(3800); await press('x'); await p.waitForTimeout(2500);
for (const q of [2, 3, 4, 5]) {
    await p.evaluate((q) => S({ qA: q }), q); await p.waitForTimeout(500);
    const r = await p.evaluate(() => new Promise((done) => {
        const vm = window.player.vm, { gpu } = vm, tick = vm.tick, draw = gpu.draw, bring = gpu.atlas.bring, begin = gpu.begin, gl = gpu.card.gl, read = gl.readPixels, sync = gl.getBufferSubData, T = { tick: [], draw: 0, bring: 0, begin: 0, read: 0, n: 0 }; let f0 = G('$SCREEN_FRAME'), t0 = performance.now();
        const wrap = (o, k, n) => { const old = o[k]; o[k] = function (...a) { const t = performance.now(); try { return old.apply(this, a); } finally { T[n] += performance.now() - t; } }; return () => { delete o[k]; if (o[k] !== old) o[k] = old; }; };
        const un = [wrap(gpu, 'draw', 'draw'), wrap(gpu.atlas, 'bring', 'bring'), wrap(gpu, 'begin', 'begin'), wrap(gl, 'readPixels', 'read'), wrap(gl, 'getBufferSubData', 'read')];
        vm.tick = function (...a) { const t = performance.now(); const r = tick.apply(this, a); T.tick.push(performance.now() - t); T.n++; return r; };
        setTimeout(() => { un.forEach((u) => u()); vm.tick = tick; const m = T.tick.sort((a, b) => a - b), per = (x) => +(x / T.n).toFixed(1); done({ rays: `${G('tW')}x${G('tH')}`, screen: G('sW'), fps: +((G('$SCREEN_FRAME') - f0) / (performance.now() - t0) * 1000).toFixed(1), tick: +m[m.length >> 1].toFixed(1), worst: +m.at(-1).toFixed(1), begin: per(T.begin), draw: per(T.draw), bring: per(T.bring), read: per(T.read) }); }, 2000);
    }));
    console.log(JSON.stringify(r), await p.evaluate(() => window.player.vm.gpu.report().detail.match(/GPU_\w+: [^\n]*|GPU [\d.]+ ms/g).join(' ').replace(/GPU로 돌림 – /g, '')));
}
console.log(await g.errors(), JSON.stringify((await g.loops()).map((x) => [x.name, x.state, x.why]))); await g.close();
