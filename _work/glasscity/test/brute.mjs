// The grid walk against a search through everything: the same pictures, pixel for pixel.
//   node build.mjs out/walk.ent --tie; node build.mjs out/brute.ent --brute --tie      then      node test/brute.mjs
//   node test/brute.mjs --views 1,2    only these (run several at the same time)
// (--tie: where two walls lie in one plane, both searches take the same one)
import path from 'node:path';
import { HERE, start, writePng } from './lib.mjs';
const ALL = [
    [404, 3.2, 520, -70, -8],
    [452, 9, 410, 45, -12],
    [130, 1.6, 482, 0, 2],
    [700, 60, 700, 200, -35],
    // v0.3: the beach (palms, the pier), a bridge's hump and the road over the canal (slopes)
    [440, 5, 890, 70, -10],
    [640, 3, 262, 40, 2],
    // v0.4: the land with its hills and woods, the airport, the race track, the ground for leaps
    [1300, 40, 1100, 60, -15],
    [1860, 9, 480, 20, -3],
    [1240, 14, 2110, 20, -6],
    [1190, 9, 1090, 25, -6],
];
const at = process.argv.indexOf('--views');
const NR = at < 0 ? ALL.map((_, i) => i + 1) : process.argv[at + 1].split(',').map(Number), VIEWS = NR.map((n) => ALL[n - 1]);
const pics = [];
for (const file of ['walk.ent', 'brute.ent']) {
    const w = await start(path.join(HERE, '..', 'out', file), { clock: 'frame' });
    w.set('tFix', 1); w.set('wxFix', 1);
    // (the search through everything takes three milliseconds a pixel: small pictures, of more places)
    w.list('RW')[0] = 160; w.list('RH')[0] = 90; w.set('lvFix', 6);
    w.begin(); w.frames(3);
    const out = [];
    for (const cam of VIEWS) {
        const s = w.photo({ cam, res: 1, bounces: 2, samples: 0 });
        out.push({ s, ...w.screen() });
    }
    pics.push(out);
    console.log(file, out.map((p) => p.s.toFixed(1) + ' s').join(', '));
}
let bad = 0;
VIEWS.forEach((cam, i) => {
    const a = pics[0][i], b = pics[1][i];
    let diff = 0, worst = 0;
    for (let k = 0; k < a.rgb.length; k += 3) {
        const d = Math.max(Math.abs(a.rgb[k] - b.rgb[k]), Math.abs(a.rgb[k + 1] - b.rgb[k + 1]), Math.abs(a.rgb[k + 2] - b.rgb[k + 2]));
        if (d > 2) diff++;
        worst = Math.max(worst, d);
    }
    const share = diff / (a.w * a.h);
    if (diff > 0) {
        // where: the two pictures, and the pixels that differ in white
        const mask = Buffer.alloc(a.rgb.length);
        let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
        for (let k = 0; k < a.rgb.length; k += 3) {
            const d = Math.max(Math.abs(a.rgb[k] - b.rgb[k]), Math.abs(a.rgb[k + 1] - b.rgb[k + 1]), Math.abs(a.rgb[k + 2] - b.rgb[k + 2]));
            if (d > 2) { mask[k] = mask[k + 1] = mask[k + 2] = 255; const p = k / 3, x = p % a.w, y = (p - x) / a.w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        }
        console.log('     in x', x0, '..', x1, ' y', y0, '..', y1);
        writePng(path.join(HERE, 'shots', 'brute' + NR[i] + '_walk.png'), a);
        writePng(path.join(HERE, 'shots', 'brute' + NR[i] + '_all.png'), b);
        writePng(path.join(HERE, 'shots', 'brute' + NR[i] + '_diff.png'), { w: a.w, h: a.h, rgb: mask });
    }
    const ok = share < 0.0005;
    if (!ok) bad++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} view ${NR[i]} (${a.w}x${a.h}): ${diff} pixels differ (${(share * 100).toFixed(3)}%), at most by ${worst}`);
});
process.exit(bad ? 1 : 0);
