// node test/_views.mjs [part of parts] name:x,y,z,yaw,pitch[,hour] ...   several pictures from one start (for looking at places)
import path from 'node:path';
import { HERE, start, writePng } from './lib.mjs';
const views = process.argv.slice(2).map((a) => { const [n, r] = a.split(':'); return [n, r.split(',').map(Number)]; });
const w = await start(path.join(HERE, '..', 'out', process.env.ENT ?? 'city.ent'), { clock: 'frame' });
w.set('lvFix', 6); w.set('tFix', 1); w.set('wxFix', 1); w.set('todH', views[0][1][5] ?? 14);
w.begin(); w.frames(10);
for (const [name, [x, y, z, yaw, pitch, hour = 14]] of views) {
    w.set('todH', hour);
    w.photo({ cam: [x, y, z, yaw, pitch], res: 1, bounces: 1, samples: 1 });
    writePng(path.join(HERE, '..', 'out', process.env.VDIR ?? 'v', name + '.png'), w.screen());
}
process.exit(0);
