// Pictures to look at: the photo mode's picture from a few places.
//   node test/shot.mjs [file.ent] [--res 2] [--samples 0] [--hour 10] [--wet 0.22] [--only name,name] [--bounces 8]
import path from 'node:path';
import { HERE, start, writePng } from './lib.mjs';

const argv = process.argv.slice(2);
const opt = (name, def) => { const i = argv.indexOf('--' + name); return i >= 0 ? argv[i + 1] : def; };
const file = argv.find((a, i) => !a.startsWith('--') && (i === 0 || !argv[i - 1].startsWith('--'))) || path.join(HERE, '..', 'out', 'city.ent');
const res = Number(opt('res', 2)), samples = Number(opt('samples', 0)), hour = Number(opt('hour', 10)), wet = Number(opt('wet', 0.22)), bounces = Number(opt('bounces', 8));
const only = opt('only', '');

// x y z, turn, tilt
export const VIEWS = {
    street: [404, 1.7, 493, -20, -4],
    road: [330, 1.4, 482.5, 0, -6],
    crossing: [372, 3.2, 470, 35, -18],
    pavement: [420, 1.6, 490.6, 180, -22],
    brick: [0, 0, 0, 0, 0],
    plaza: [470, 2.2, 400, 25, -6],
    park: [250, 2, 640, 35, -8],
    tower: [489, 5, 331, 40, 12],
    above: [400, 60, 560, -60, -35],
    sea: [20, 3, 480, 180, -4],
    // v0.2: the building site, the shops one can go into, the tower's roof
    site: [374, 10, 490, 150, -10],
    frame: [350, 5, 552, 195, 4],
    crane: [338, 1.7, 500, 150, 48],
    deck: [336, 19.7, 541, 215, -6],
    shops: [412, 2.2, 483, 70, 3],
    store: [406.5, 1.7, 495.2, 80, -6],
    guns: [421, 1.7, 495.6, 55, -4],
    range: [426, 1.7, 506.6, 90, -1],
    lobby: [447.5, 2.3, 495.2, 98, -6],
    home: [408.6, 1.75, 527, 128, -10],
    yard: [416, 3.2, 522, 205, -12],
    roof: [465, 100.5, 520.5, 232, -16],
    kerb: [330, 1.7, 587, 8, -4],
};

const w = await start(file, { clock: 'frame' });
w.set('tFix', 1); w.set('todH', hour); w.set('wxFix', 1); w.set('wet', wet); w.set('cloud', Number(opt('cloud', 0))); w.set('rain', Number(opt('rain', 0)));
w.begin();
w.frames(20);
// a wall of brick near the start, if there is one: the nearest box in that style
{
    const PT = w.list('PT'), PM = w.list('PM'), PA = w.list('PA'), PB = w.list('PB'), PC = w.list('PC'), PE = w.list('PE'), PF = w.list('PF');
    let best = null;
    for (let p = 0; p < PT.length; p++) {
        if (PT[p] !== 1 || PM[p] !== 19 || PC[p] !== 0) continue;
        const cx = (PA[p] + PB[p]) / 2, cz = PE[p];
        const d = Math.hypot(cx - 404, cz - 490);
        if (!best || d < best.d) best = { d, cx, cz };
    }
    if (best) VIEWS.brick = [best.cx - 3, 7.5, best.cz - 7, 70, 8];
    else delete VIEWS.brick;
}
for (const [name, cam] of Object.entries(VIEWS)) {
    if (only && !only.split(',').includes(name)) continue;
    const s = w.photo({ cam, res, bounces, samples });
    writePng(path.join(HERE, 'shots', `${name}${opt('tag', '')}.png`), w.screen());
    console.log(name, s.toFixed(1) + ' s');
}
