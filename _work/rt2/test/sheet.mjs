// Every place at one hour, side by side in one picture (a quick look at the whole work).
//   node test/sheet.mjs [work.ent] [--tod 0..2] [--samples n] [--res 1..4] [--out file.png]
import path from 'node:path';
import { HERE, start, writePng } from './lib.mjs';
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); return i < 0 ? def : args.splice(i, 2)[1]; };
const tod = Number(opt('tod', 0)), samples = Number(opt('samples', 4)), res = Number(opt('res', 1));
const out = opt('out', path.join(HERE, 'shots', `sheet${tod}.png`));
const w = await start(args[0] ?? path.join(HERE, '..', 'out', 'rt2.ent'), {});
const shots = [];
for (let v = 1; v <= w.views(); v++) {
    const sec = w.still({ view: v, res, tod, samples });
    shots.push(w.screen());
    console.log(`view ${v}: ${sec.toFixed(2)} s`);
}
const views = shots.length;
const cols = 2, rows = Math.ceil(views / cols), W = shots[0].w, H = shots[0].h;
const rgb = Buffer.alloc(W * cols * H * rows * 3);
shots.forEach((s, n) => { const ox = (n % cols) * W, oy = Math.floor(n / cols) * H; for (let y = 0; y < H; y++) s.rgb.copy(rgb, ((oy + y) * W * cols + ox) * 3, y * W * 3, (y + 1) * W * 3); });
writePng(out, { w: W * cols, h: H * rows, rgb });
console.log('->', out);
