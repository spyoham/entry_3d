// Which of the card's programs make the work wait for the card: each program's results must stay on the card, and $SCREEN must go straight to the screen (accelerator 1.14 on). A variable that holds the place of a dot and is
// used for something else meanwhile is enough to lose this (10 ms a picture).      ACCEL=out/accel114 node test/ways.mjs out/test.ent
import { open } from './page.mjs';
const g = await open(process.argv[2] ?? 'out/test.ent', { w: 1280, h: 800, quiet: true }), p = g.page; await p.waitForFunction(() => G('state') >= 1 && G('gpS') >= 2 || window.player.vm.errors.length, null, { timeout: 90000 }); await p.waitForTimeout(1500);
const got = await p.evaluate(() => new Promise((done) => {
    const vm = window.player.vm, gpu = vm.gpu, draw = gpu.draw, seen = {}, m = vm.model, name = (n) => { const k = /^g(\d+)$/.exec(n); return k ? m.globals[+k[1]]?.name ?? n : n; };
    gpu.draw = function (s, ...a) {
        const t = performance.now(), q = draw.call(this, s, ...a), o = seen[s.loop.name] ??= { runs: 0, ms: 0 }, L = s.loop; o.runs++; o.ms += performance.now() - t; o.state = s.state; o.waited = (o.waited ?? 0) + (s.waited ? 1 : 0);
        o.back = L.slots.map((x) => L.listName(x.l)).filter((n) => !(s.kept ?? []).some((x) => L.listName(x.slot.l) === n)); o.more = [...L.lasts, ...L.sums].map((x) => name(x.n)); return q;
    };
    setTimeout(() => { delete gpu.draw; done({ seen, screen: gpu.screen ?? -1 }); }, 2500);
})); await g.close();
let bad = 0; for (const [n, o] of Object.entries(got.seen)) { const w = o.back.length || o.more.length; if (w) bad++; console.log(n.padEnd(11), o.state, (o.ms / o.runs).toFixed(2).padStart(6), 'ms', ('waited ' + o.waited + ' of ' + o.runs).padEnd(18), w ? 'COMES BACK: ' + [...o.back, ...o.more].join(', ') : 'stays on the card'); }
console.log(bad ? 'WRONG: ' + bad + ' programs make the work wait for the card' : 'all of it stays on the card'); process.exit(bad ? 1 : 0);
