// The rooms in the town's houses: how many of each kind, and pictures of some from the street and from inside.
//   node test/rooms.mjs [file.ent] [--pics 2] [--res 1] [--samples 2]
import path from 'node:path';
import { HERE, start, writePng } from './lib.mjs';

const argv = process.argv.slice(2);
const opt = (name, def) => { const i = argv.indexOf('--' + name); return i >= 0 ? argv[i + 1] : def; };
const file = argv.find((a, i) => !a.startsWith('--') && (i === 0 || !argv[i - 1].startsWith('--'))) || path.join(HERE, '..', 'out', 'city.ent');
const pics = Number(opt('pics', 1)), res = Number(opt('res', 1)), samples = Number(opt('samples', 2));
const NAMES = ['', 'shop', 'diner', 'cafe', 'clothes', 'chemist', 'guns', 'arcade', 'lobby'];

const w = await start(file, { clock: 'frame' });
w.set('tFix', 1); w.set('wxFix', 1);
w.begin();
w.frames(10);
const RMX = w.list('RMX'), RMZ = w.list('RMZ'), RMK = w.list('RMK');
const count = {};
for (const k of RMK) count[NAMES[k]] = (count[NAMES[k]] || 0) + 1;
console.log(RMX.length + ' rooms:', JSON.stringify(count), ' primitives', w.get('np'), ' instances', w.get('ni'), ' places to use', w.get('nUse'), ' shards', w.get('nGem'));
// the way in from the door: the block's edge it stands at
export function inward(x, z) {
    const lx = ((x % 96) + 96) % 96, lz = ((z % 96) + 96) % 96;
    const d = [[Math.abs(lz - 13), 90], [Math.abs(lz - 83), -90], [Math.abs(lx - 13), 0], [Math.abs(lx - 83), 180]].sort((a, b) => a[0] - b[0]);
    return d[0][1];
}
const seen = {};
for (let i = 0; i < RMX.length; i++) {
    const k = RMK[i];
    seen[k] = (seen[k] || 0) + 1;
    if (seen[k] > pics) continue;
    const yaw = inward(RMX[i], RMZ[i]), cs = Math.cos(yaw * Math.PI / 180), sn = Math.sin(yaw * Math.PI / 180);
    // from across the pavement, and from just inside the door
    w.photo({ cam: [RMX[i] - cs * 7 - sn * 4, 2.2, RMZ[i] - sn * 7 + cs * 4, yaw + 24, -2], res, bounces: 4, samples });
    writePng(path.join(HERE, 'shots', `room_${NAMES[k]}${seen[k]}_out.png`), w.screen());
    w.photo({ cam: [RMX[i] + cs * 2.6, 1.9, RMZ[i] + sn * 2.6, yaw + 12, -8], res, bounces: 4, samples });
    writePng(path.join(HERE, 'shots', `room_${NAMES[k]}${seen[k]}_in.png`), w.screen());
    console.log(NAMES[k], Math.round(RMX[i]), Math.round(RMZ[i]), 'looks', yaw);
}
