// The grid walk against trying everything: the same plain picture (mode 0, nothing random) must
// come out of both builds, pixel for pixel.     node build.mjs out/brute.ent --brute    first
//   node test/brute.mjs [--res 1] [--tod 0]
import path from 'node:path';
import { HERE, start, writePng } from './lib.mjs';
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); return i < 0 ? def : args.splice(i, 2)[1]; };
const res = Number(opt('res', 1)), tod = Number(opt('tod', 0));
const shots = [];
for (const file of ['rt2.ent', 'brute.ent']) {
    const w = await start(path.join(HERE, '..', 'out', file), {});
    const out = [];
    for (let v = 1; v <= w.views(); v++) { const sec = w.still({ view: v, res, tod }); out.push({ ...w.screen(), sec }); }
    shots.push(out);
}
let bad = 0;
shots[0].forEach((a, v) => {
    const b = shots[1][v];
    let diff = 0, max = 0;
    for (let i = 0; i < a.rgb.length; i += 3) {
        const d = Math.max(Math.abs(a.rgb[i] - b.rgb[i]), Math.abs(a.rgb[i + 1] - b.rgb[i + 1]), Math.abs(a.rgb[i + 2] - b.rgb[i + 2]));
        if (d > 0) diff++;
        if (d > max) max = d;
    }
    // (a ray along the very edge of a thing may fall to either side: a few pixels in a hundred thousand)
    const ok = diff <= a.w * a.h * 0.0005;
    if (!ok) { bad++; writePng(path.join(HERE, 'shots', `brute_${v + 1}_grid.png`), a); writePng(path.join(HERE, 'shots', `brute_${v + 1}_all.png`), b); }
    console.log(`${ok ? 'ok  ' : 'FAIL'} view ${v + 1}: ${diff} of ${a.w * a.h} pixels differ (most ${max}); grid ${a.sec.toFixed(2)} s, everything ${b.sec.toFixed(2)} s`);
});
process.exit(bad ? 1 : 0);
