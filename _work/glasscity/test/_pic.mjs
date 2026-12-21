// node test/_pic.mjs name x y z yaw pitch [hour] [res]
import path from 'node:path';
import { HERE, start, writePng } from './lib.mjs';
const [name, x, y, z, yaw, pitch, hour = 14, res = 2] = process.argv.slice(2);
const w = await start(path.join(HERE, '..', 'out', 'city.ent'), { clock: 'frame' });
w.set('lvFix', 6); w.set('tFix', 1); w.set('wxFix', 1); w.set('todH', +hour);
w.begin(); w.frames(40);
w.photo({ cam: [+x, +y, +z, +yaw, +pitch], res: +res, bounces: 2, samples: 1 });
writePng(path.join(HERE, 'shots', name + '.png'), w.screen());
console.log('wrote', name);
process.exit(0);
