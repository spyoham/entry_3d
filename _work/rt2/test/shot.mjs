// A picture of the work, made in Node.
//   node test/shot.mjs [work.ent] [--mode js|entry] [--view n | --cam x,y,z,yaw,pitch] [--res 1..4] [--tod 0..2]
//                      [--bounces n] [--samples n] [--seconds s] [--out file.png] [--move n]
// --samples: how many samples a pixel gathers before the picture is taken (0: the plain picture alone)
// --move n: n frames of moving first (W held), their times are printed
import path from 'node:path';
import { HERE, start, writePng } from './lib.mjs';

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); return i < 0 ? def : args.splice(i, 2)[1]; };
const mode = opt('mode', 'js');
const view = Number(opt('view', 1));
const cam = opt('cam', '');
const res = Number(opt('res', 1));
const tod = Number(opt('tod', 0));
const bounces = Number(opt('bounces', 8));
const samples = Number(opt('samples', 0));
const seconds = Number(opt('seconds', 600));
const move = Number(opt('move', 0));
const out = opt('out', path.join(HERE, 'shots', 'shot.png'));
const work = args[0] ?? path.join(HERE, '..', 'out', 'rt2.ent');

const t0 = performance.now();
const w = await start(work, { mode });
console.log(`start ${(performance.now() - t0).toFixed(0)} ms  prims ${w.get('np')}  instances ${w.get('ni')}  grid items ${w.list('GI').length}  hmax ${w.get('hmax')}`);
w.set('tod', tod);
w.look(...(cam ? cam.split(',').map(Number) : w.list('VP').slice((view - 1) * 5, view * 5)));
w.set('userD', bounces);
if (move > 0) {
    w.vm.keyDown(87);
    const ms = [];
    for (let i = 0; i < move; i++) ms.push(w.tick());
    w.vm.keyUp(87);
    ms.sort((a, b) => a - b);
    console.log(`moving: ${w.get('$SCREEN_W')}x${w.get('$SCREEN_H')}  median ${ms[ms.length >> 1].toFixed(1)} ms  worst ${ms[ms.length - 1].toFixed(1)} ms`);
    writePng(out.replace(/\.png$/, '_move.png'), w.screen());
}
const sec = w.still({ res, tod, bounces, samples, seconds });
const s = w.screen();
writePng(out, s);
console.log(`${s.w}x${s.h}  phase ${w.get('stPhase')}  samples ${w.get('stN')}  ${sec.toFixed(2)} s  -> ${out}`);
