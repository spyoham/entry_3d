// Where does the game stutter? A battle for some minutes, looked at as somebody plays it (behind the tank, through the sight, its second power, the binoculars, lost and back again), every frame written down:
// how long after the last one it came, what the processor and the card needed for it (the card by its own clock, program by program), what was going on.
//   ACCEL=out/accel1143 MAPN=1 ERAN=2 node test/lag.mjs work.ent [seconds] [out.json]      (then: node test/lagsay.mjs out.json)
//   SLOWER=4: a card that needs four times as long (every drawing is done so many times); CPU=3: a processor that does; BURST=8,2,3: every 8 s the card is three times as slow again for 2 s (something else uses it)
//   RIVAL=40,3,5: another program uses the card at the same time: drawings of 40 ms one after the other for 3 s, then 5 s rest, and so on
//   BESIDE=1: a browser of its own draws one small triangle in every picture of its own meanwhile: if that stands still at the same moment, it is not the game's doing
//   VIEW=0|1|2|3 keeps to one way of looking; RAYS=step holds the fineness (1 .. 8); PROF=file writes what the processor did (a profile for lagsay); SPEC="lvK=3,…" sets variables of the battle
import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { open, chromium, awake } from './page.mjs'; import { HERE } from './lib.mjs';
const [work = 'out/test.ent', secs = '120', out = 'out/lag.json'] = process.argv.slice(2), env = process.env;
const smi = []; let rest = ''; const spy = spawn('nvidia-smi', ['--query-gpu=clocks.sm,utilization.gpu,power.draw', '--format=csv,noheader,nounits', '-lms', '500']); spy.on('error', () => {}); spy.stdout?.on('data', (d) => { const l = (rest + d).split('\n'); rest = l.pop(); for (const q of l) smi.push([Date.now(), ...q.split(',').map(Number)]); }); // (who else puts load on the card, second by second: another program's work makes this one stand still, and that says nothing about the game)
const others = []; let rest2 = ''; const spy2 = spawn('nvidia-smi', ['pmon', '-d', '1', '-s', 'u']); spy2.on('error', () => {}); spy2.stdout?.on('data', (d) => { const l = (rest2 + d).split('\n'); rest2 = l.pop(); for (const q of l) { const w = q.trim().split(/\s+/); if (w[0] === '#' || !(+w[3] > 0)) continue; others.push([Date.now(), +w[1], +w[3], w.slice(9).join(' ')]); } });
process.on('exit', () => { spy.kill(); spy2.kill(); });
const g = await open(work, { w: 1600, h: 1000, quiet: true }), p = g.page; const mine = new Set(await g.awake()); if (!mine.size) console.log('NOT kept awake: Windows may slow the browser down');
await p.waitForFunction(() => G('state') >= 1 || window.player.vm.errors.length, null, { timeout: 90000 }); await p.waitForTimeout(800); await p.keyboard.down('Enter'); await p.waitForTimeout(90); await p.keyboard.up('Enter'); await p.waitForFunction(() => G('state') === 2); await p.waitForTimeout(600);
await g.set({ auP: 1, $M_LOCK: 1, ...Object.fromEntries((env.SPEC ?? '').split(',').filter(Boolean).map((q) => { const [a, b] = q.split('='); return [a, +b]; })) }); if (env.CPU) { const c = await p.context().newCDPSession(p); await c.send('Emulation.setCPUThrottlingRate', { rate: +env.CPU }); }
if (env.SLOWER || env.BURST) await p.evaluate(({ k, burst }) => { const gl = window.player.vm.gpu.card.gl, d = gl.drawArrays, t0 = performance.now(); gl.drawArrays = function (...a) { let n = k; if (burst && ((performance.now() - t0) / 1000) % burst[0] > burst[0] - burst[1]) n *= burst[2]; for (let i = 0; i < n; i++) d.apply(this, a); }; }, { k: +(env.SLOWER ?? 1), burst: env.BURST ? env.BURST.split(',').map(Number) : null });
let rival = null; if (env.RIVAL) {
    const [ms, yes, no] = env.RIVAL.split(',').map(Number); rival = await chromium().launch({ channel: 'chromium', args: ['--ignore-gpu-blocklist', '--use-angle=d3d11'] }); const q = await rival.newPage({ viewport: { width: 640, height: 400 } });
    await q.setContent('<canvas width=640 height=400></canvas>'); console.log('the rival draws for', await q.evaluate(async ({ ms, yes, no }) => {
        const gl = document.querySelector('canvas').getContext('webgl2', { powerPreference: 'high-performance' }), sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }, P = gl.createProgram();
        gl.attachShader(P, sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.0-1.0,0.0,1.0);}')); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;uniform int n;out vec4 o;void main(){float a=gl_FragCoord.x*0.001;for(int i=0;i<n;i++)a=sin(a*1.7+float(i)*0.01);o=vec4(a);}')); gl.linkProgram(P); gl.useProgram(P);
        const at = gl.getUniformLocation(P, 'n'), one = new Uint8Array(4), draw = (n) => { const t = performance.now(); gl.uniform1i(at, n); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); return performance.now() - t; };
        let n = 200; for (let i = 0; i < 14; i++) { const t = draw(n); n = Math.max(50, Math.min(4e6, Math.round(n * Math.min(4, ms / Math.max(0.2, t))))); } const took = draw(n), t0 = performance.now();
        const go = () => { if (((performance.now() - t0) / 1000) % (yes + no) < yes) { draw(n); setTimeout(go, 1); } else setTimeout(go, 20); }; go(); return took.toFixed(0) + ' ms at a time';
    }, { ms, yes, no }));
}
let beside = null, still = null; if (env.BESIDE) {
    const prof = path.join(HERE, '..', 'out', 'beside_profile'); beside = await chromium().launchPersistentContext(prof, { headless: true, channel: 'chromium', viewport: { width: 200, height: 200 }, args: ['--ignore-gpu-blocklist', '--use-angle=d3d11'] }); still = await beside.newPage(); await still.setContent('<canvas width=64 height=64></canvas>'); for (const id of await awake(prof)) mine.add(id);
    await still.evaluate(() => {
        const gl = document.querySelector('canvas').getContext('webgl2', { powerPreference: 'high-performance' }), sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }, P = gl.createProgram(), one = new Uint8Array(4); gl.attachShader(P, sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.0-1.0,0.0,1.0);}')); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;out vec4 o;void main(){o=vec4(0.5);}')); gl.linkProgram(P); gl.useProgram(P);
        // (when, how long after the last one, how long it has waited for the card)
        window.B = []; let last = performance.now(); const go = () => { const t = performance.now(); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); const w = performance.now() - t; if (t - last > 30 || w > 15) B.push([performance.timeOrigin + t, t - last, w]); last = t; requestAnimationFrame(go); }; go();
    });
}
if (env.RAYS) await g.set({ qR: +env.RAYS });
let cdp = null; if (env.PROF) { cdp = await p.context().newCDPSession(p); await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: +(env.EVERY ?? 250) }); await cdp.send('Profiler.start'); }
// (TRACE=file: everything the browser's threads did, for test/lagtrace.mjs)
let trace = null; if (env.TRACE) { trace = { cdp: await p.context().newCDPSession(p), events: [] }; trace.cdp.on('Tracing.dataCollected', (e) => { for (const q of e.value) trace.events.push(q); }); await trace.cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { recordMode: 'recordAsMuchAsPossible', includedCategories: (env.CATS ?? 'blink.user_timing,v8,devtools.timeline,disabled-by-default-v8.gc,gpu,toplevel,cc,viz,blink,disabled-by-default-gpu.service,disabled-by-default-gpu.dawn,ipc,loading').split(',') } }); }
const t0 = Date.now(); await p.evaluate(({ view, rays }) => {
    const vm = window.player.vm, tick = vm.tick, gpu = vm.gpu, draw = gpu.draw, gl = gpu.card.gl, clock = gl.getExtension('EXT_disjoint_timer_query_webgl2'), D = Math.PI / 180;
    performance.mark('lag-begin'); const R = window.__lag = { F: [], names: [], marks: [], raf: [], t0: performance.now() }; let now = null, asked = []; const wrap = (a) => { a %= 360; return a > 180 ? a - 360 : a < -180 ? a + 360 : a; };
    // (one frame's record: when, how long the processor was at it, per program [the processor's part, the card's])
    gpu.draw = function (s, ...a) { const n = s.loop.name.slice(5); let k = R.names.indexOf(n); if (k < 0) k = R.names.push(n) - 1; R.in = n; const t = performance.now(), q = clock && asked.length < 400 ? gl.createQuery() : null; if (q) gl.beginQuery(clock.TIME_ELAPSED_EXT, q); const r = draw.call(this, s, ...a); if (q) { gl.endQuery(clock.TIME_ELAPSED_EXT); asked.push([q, now, k]); } if (now) { now.p[k] = (now.p[k] ?? 0) + performance.now() - t; } return r; };
    const answers = () => { while (asked.length && gl.getQueryParameter(asked[0][0], gl.QUERY_RESULT_AVAILABLE)) { const [q, f, k] = asked.shift(); if (f) f.g[k] = (f.g[k] ?? 0) + gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; gl.deleteQuery(q); } };
    // (who waits for the card: the callers of readPixels and what they have waited)
    const read = gl.readPixels; R.reads = {}; gl.readPixels = function (...a) { const t = performance.now(), q = read.apply(this, a), d = performance.now() - t, k = new Error().stack.split('\n').slice(2, 7).map((x) => (/at ([^ ]+)/.exec(x)?.[1] ?? '?')).join(' < ') + ' | ' + R.in, o = R.reads[k] ??= { n: 0, ms: 0, max: 0 }; o.n++; o.ms += d; o.max = Math.max(o.max, d); if (now) now.rd = (now.rd ?? 0) + d; return q; };
    // (what goes to the card in a frame, in numbers; and when its table of lists is laid anew, with the list that has outgrown its rows)
    const sub = gl.texSubImage2D; gl.texSubImage2D = function (...a) { if (now && a.length === 9) now.up = (now.up ?? 0) + a[4] * a[5]; return sub.apply(this, a); };
    const lay = gl.texStorage2D; R.lays = []; gl.texStorage2D = function (...a) { const t = performance.now(), q = lay.apply(this, a); if (now) { now.tb = (now.tb ?? 0) + 1; R.lays.push([t - R.t0, a[3], a[4], performance.now() - t, R.in]); } return q; };
    const become = gpu.become; R.makes = []; gpu.become = function (s, state) { if (state !== 'on') R.makes.push([performance.now() - R.t0, s.loop.name.slice(5), state]); return become.call(this, s, state); };
    let down = 0, mode = -1, until = 0, last = 0; const V = ['viA', 'viP'];
    vm.tick = function (...a) {
        const t = performance.now(); answers(); if (down && t > down) { vm.keyUp(13); down = 0; }
        if (G('state') === 2) {
            // the eye as somebody would move it: it follows the turret, a little late, and looks up and down
            const PL = G('PL'), c = PL - 1, dead = G('plD') > 0, el = Math.min(0.1, (t - last) / 1000), yaw = Number(L('UYW')[c]), pit = Number(L('UPT')[c]);
            if (!dead && G('viM') === 0) { const A = G('viA'), P = G('viP'); S({ viA: A + wrap(yaw + 9 * Math.sin(t / 2100) - A) * Math.min(1, el * 2.2), viP: P + (pit - 5 + 2.5 * Math.sin(t / 3100) - P) * Math.min(1, el * 2) }); }
            if (G('viM') === 2) S({ viA: yaw + 14 * Math.sin(t / 1700), viP: -1 + 1.5 * Math.sin(t / 2300) });
            if (dead) { mode = -1; until = 0; if (G('plD') > 5.3 && !down) { vm.keyDown(13); down = t + 120; } }
            else if (t > until) { const order = view === '' ? [0, 1, 0, 2, 3] : [+view]; mode++; const m = order[mode % order.length]; until = t + [7000, 5000, 4000, 3500][m]; S({ viM: m === 0 ? 0 : m === 3 ? 2 : 1, viZ: m === 2 ? 2 : 1, viB: 1, histOk: 0 }); }
            if (rays) S({ qR: rays, qN: 0, qNo: 0 });
        }
        now = { t, d: t - last, p: [], g: [], m: G('viM') === 1 ? G('viZ') : G('viM') === 2 ? 3 : 0, st: G('state'), q: G('qR'), w: G('tW'), o: G('NOB'), n: G('NT'), s: G('smN'), hx: G('hxS'), b: +G('btT').toFixed(2), x: +G('cX').toFixed(1), y: +G('cY').toFixed(1), z: +G('cZ').toFixed(1), a: +G('viA').toFixed(1), fx: +G('fX').toFixed(3), fy: +G('fY').toFixed(3), fz: +G('fZ').toFixed(3), h: +G('tanH').toFixed(4), pl: G('plD') > 0 ? 1 : 0, av: G('avS'), fn: gpu.fences.length };
        last = t; const dr = gpu.drained ?? 0, q = tick.apply(this, a); now.c = performance.now() - t; now.wt = gpu.drained ?? 0; R.F.push(now); now = null; return q;
    };
    (function raf() { R.raf.push(performance.now()); requestAnimationFrame(raf); })();
}, { view: env.VIEW ?? '', rays: +(env.RAYS ?? 0) });
// (battles end: then the next one)
for (const end = Date.now() + +secs * 1000; Date.now() < end;) { await p.waitForTimeout(1000); if ((await g.get('state')) !== 2) { await p.waitForTimeout(1200); for (let i = 0; i < 6 && (await g.get('state')) !== 2; i++) { await p.keyboard.down('Enter'); await p.waitForTimeout(90); await p.keyboard.up('Enter'); await p.waitForTimeout(700); } await g.set({ auP: 1, $M_LOCK: 1 }); } if ((await g.errors()).length) break; }
if (cdp) { const { profile } = await cdp.send('Profiler.stop'); fs.writeFileSync(env.PROF, JSON.stringify(profile)); }
if (trace) { const end = new Promise((ok) => trace.cdp.once('Tracing.tracingComplete', ok)); await p.evaluate(() => { performance.mark('lag-end'); }); await trace.cdp.send('Tracing.end'); await end; const f = fs.createWriteStream(env.TRACE); for (const q of trace.events) f.write(JSON.stringify(q) + '\n'); await new Promise((ok) => f.end(ok)); }
const r = await p.evaluate(() => { const R = window.__lag; return { names: R.names, F: R.F, raf: R.raf, t0: R.t0, reads: R.reads, lays: R.lays, makes: R.makes, origin: performance.timeOrigin }; }); r.smi = smi.filter((q) => q[0] > t0).map((q) => [q[0] - t0, ...q.slice(1)]); r.others = others.filter((q) => q[0] > t0 && !mine.has(q[1])).map((q) => [q[0] - t0, ...q.slice(1)]); if (still) r.beside = (await still.evaluate(() => B)).map(([t, d, w]) => [t - r.origin, d, w]); r.errors = await g.errors(); r.states = (await g.loops()).map((x) => x.name + ':' + x.state); r.what = { map: await g.get('mapN'), era: await g.get('erN'), sky: await g.get('skK') };
fs.writeFileSync(out, JSON.stringify(r)); console.log(out, r.F.length, 'frames', JSON.stringify(r.what), r.errors.slice(0, 3), r.states.filter((x) => !x.endsWith(':on')).join(' ')); await g.close(); await rival?.close(); await beside?.close(); process.exit(0);
