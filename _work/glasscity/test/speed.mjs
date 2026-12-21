// How large the game's pictures get, and how long the frames take, with the real clock.
//   node test/speed.mjs [file.ent] [--mode entry] [--secs 6]
import path from 'node:path';
import { HERE, start, writePng } from './lib.mjs';

const argv = process.argv.slice(2);
const opt = (name, def) => { const i = argv.indexOf('--' + name); return i >= 0 ? argv[i + 1] : def; };
const file = argv.find((a, i) => !a.startsWith('--') && (i === 0 || !argv[i - 1].startsWith('--'))) || path.join(HERE, '..', 'out', 'city.ent');
const mode = opt('mode', 'js'), secs = Number(opt('secs', 6));

const w = await start(file, { mode });
w.begin();
const L = (n) => w.list(n);
function run(name, seconds) {
    const t0 = performance.now(), f0 = w.get('$SCREEN_FRAME');
    let frames = 0, worst = 0, over = 0, lv = 0, step = 0, n = 0, next = t0, share = 0;
    while (performance.now() - t0 < seconds * 1000) {
        // (a frame every thirtieth of a second, as the accelerator's timer calls for them)
        while (performance.now() < next) { /* wait */ }
        next += 1000 / 30;
        if (performance.now() > next + 100) next = performance.now();
        const ms = w.tick();
        frames++; worst = Math.max(worst, ms); if (ms > 33) over++;
        if (frames > 30) { lv += w.get('lvNow'); step += w.get('stepMs'); share += w.get('rayShare'); n++; }
    }
    const pics = w.get('$SCREEN_FRAME') - f0, el = (performance.now() - t0) / 1000;
    const m = lv / n;
    console.log(name.padEnd(18), 'picture', (Math.round(m) * 16) + 'x' + (Math.round(m) * 9), '(' + Math.round(m * m * 144).toLocaleString() + ' px)', ' rays/px', (share / n).toFixed(2), ' pictures/s', (pics / el).toFixed(1), ' world step', (step / n).toFixed(2), 'ms', ' worst frame', worst.toFixed(0), 'ms', ' frames over 33 ms:', over + '/' + frames);
    writePng(path.join(HERE, 'shots', 'speed_' + name.replace(/\W+/g, '_') + '.png'), w.screen());
}
function board() {
    const x = L('IX')[0], z = L('IZ')[0], cs = L('ICS')[0], sn = L('ISN')[0];
    w.set('plX', x + sn * 1.9); w.set('plZ', z - cs * 1.9); w.frames(2);
    w.tap(70); w.frames(2);
    if (w.get('plCar') !== 1) throw new Error('not in the car');
}
function put(x, z, yawDeg) {
    L('IX')[0] = x; L('IZ')[0] = z; L('VVX')[0] = 0; L('VVZ')[0] = 0; L('VSP')[0] = 0;
    L('VYAW')[0] = yawDeg; L('ICS')[0] = Math.cos(yawDeg * Math.PI / 180); L('ISN')[0] = Math.sin(yawDeg * Math.PI / 180);
}
w.set('tFix', 1);
for (const kv of String(opt('set', '')).split(',').filter(Boolean)) { const [k, v] = kv.split('='); w.set(k, Number(v)); console.log('set', k, v); }
run('on foot, day', secs);
board();
put(120, 482.2, 0);
w.hold([87]);
run('driving, day', secs);
w.hold([], [87]);
put(300, 482.2, 0);
w.set('todH', 18.1); w.set('yaw', 0);
run('standing, sunset', secs);
w.set('todH', 23);
put(120, 482.2, 0);
w.hold([87]);
run('driving, night', secs);
w.hold([], [87]);
w.set('wxFix', 1); w.set('wet', 1); w.set('cloud', 1); w.set('rain', 1); w.set('todH', 15);
put(120, 386.2, 0);
w.hold([87]);
run('driving, rain', secs);
w.hold([], [87]);
w.set('wet', 0.22); w.set('cloud', 0); w.set('rain', 0); w.set('todH', 12);
put(452, 410, 45);
w.set('yaw', 45);
run('the square, noon', secs);
