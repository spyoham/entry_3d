// How large the pictures are while the eye moves: a flight through each place (W held, turning),
// the size the work settles on and the time of a frame.
//   node test/move.mjs [work.ent] [--frames 60] [--mode js]
import path from 'node:path';
import { HERE, start, writePng } from './lib.mjs';
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); return i < 0 ? def : args.splice(i, 2)[1]; };
const frames = Number(opt('frames', 60)), mode = opt('mode', 'js');
const w = await start(args[0] ?? path.join(HERE, '..', 'out', 'rt2.ent'), { mode });
const VP = w.list('VP');
let all = 0, n = 0;
for (let v = 1; v <= w.views(); v++) {
    w.look(...VP.slice((v - 1) * 5, v * 5));
    w.vm.keyDown(87); w.vm.keyDown(39);
    const ms = [], px = [];
    for (let i = 0; i < frames; i++) {
        const t0 = performance.now();
        w.tick();
        const t = performance.now() - t0;
        // (a frame comes every thirtieth of a second: the rest of it is the page's)
        const wait = 1000 / 30 - t;
        if (wait > 0) { const until = performance.now() + wait; while (performance.now() < until); }
        if (i >= frames / 2) { ms.push(t); px.push(w.get('$SCREEN_W') * w.get('$SCREEN_H')); }
    }
    w.vm.keyUp(87); w.vm.keyUp(39);
    ms.sort((a, b) => a - b);
    const mean = px.reduce((a, b) => a + b, 0) / px.length;
    all += mean; n++;
    console.log(`view ${v}: ${w.get('$SCREEN_W')}x${w.get('$SCREEN_H')}  (${Math.round(mean)} pixels on average)  median ${ms[ms.length >> 1].toFixed(1)} ms  worst ${ms[ms.length - 1].toFixed(1)} ms`);
    if (v === 1) writePng(path.join(HERE, 'shots', 'move.png'), w.screen());
}
console.log(`average ${Math.round(all / n)} pixels a picture (${Math.round(Math.sqrt(all / n * 16 / 9))} wide)`);
