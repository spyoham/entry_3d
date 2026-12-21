// The game starts, shows its title, begins, and makes pictures: no error, and the pictures to look at.
//   node test/smoke.mjs [file.ent]
import path from 'node:path';
import { HERE, start, writePng } from './lib.mjs';

const file = process.argv[2] || path.join(HERE, '..', 'out', 'city.ent');
const t0 = performance.now();
const w = await start(file, { clock: 'frame' });
console.log('built in', Math.round(performance.now() - t0), 'ms; primitives', w.get('np'), 'instances', w.get('ni'));
w.set('lvFix', 30);
w.frames(3);
w.picture();
writePng(path.join(HERE, 'shots', 'title.png'), w.screen());
w.begin();
w.frames(5);
w.picture();
writePng(path.join(HERE, 'shots', 'start.png'), w.screen());
console.log('player', JSON.stringify(w.player()), 'tA1', JSON.stringify(w.get('tA1')), 'tB1', JSON.stringify(w.get('tB1')));
console.log('ok');
