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
// v0.2: on foot in the corner shop (rays through its glass), at the building site, and in the helicopter over the town
put(452, 410, 45);
w.frames(3);
w.tap(70); w.frames(3);
if (w.get('plCar') !== 0) throw new Error('still in the car');
const foot = (x, y, z, yawDeg, pitch) => { w.set('plX', x); w.set('plY', y); w.set('plZ', z); w.set('plVX', 0); w.set('plVZ', 0); w.set('plGnd', 1); w.set('yaw', yawDeg); w.set('pitch', pitch); w.frames(3); };
foot(406, 0.08, 500, -60, -6);
run('in the shop', secs);
foot(350, 0, 548, 200, 2);
run('the building site', secs);
{
    const h = 111, x = L('IX')[h - 1], z = L('IZ')[h - 1], cs = L('ICS')[h - 1], sn = L('ISN')[h - 1], y = L('VY')[h - 1];
    foot(x + sn * 1.7, y, z - cs * 1.7, 0, -10);
    w.set('useT', 0); w.tap(70); w.frames(3);
    if (w.get('plCar') !== h) throw new Error('not in the helicopter');
    w.hold([87, 32]); w.frames(90); w.hold([], [32]);
    run('flying, day', secs);
    w.hold([], [87]);
}
// v0.3: through the rifle's glass from the tower's roof, ten times enlarged (only the glass's round gets rays)
{
    w.tap(70); w.frames(5);
    L('WOWN')[3] = 1; L('WAMMO')[3] = 10; w.set('wpn', 4); w.set('scZ', 2);
    foot(439.2, 96, 500, 183, -17.5);
    w.hold([81]);
    run('through the glass', secs);
    w.hold([], [81]);
}
// v0.3: a floor high up in a house (the lift's menu: five floors up), the beach, a boulevard, the road over the canal
{
    const UK = L('UK'), UX = L('UX'), UY = L('UY'), UZ = L('UZ');
    const i = UK.indexOf(15);
    foot(UX[i], UY[i], UZ[i], 0, -4);
    w.set('useT', 0); w.frames(2);
    w.tap(70); w.frames(3);
    for (let k = 0; k < 5; k++) { w.tap(87); w.frames(2); }
    // (the ride ends at a step of the world, and at the finest pictures there are four of those a second)
    w.tap(70);
    for (let k = 0; k < 300 && !(w.get('flB') > 0 && w.get('plY') > 8); k++) w.tick();
    if (!(w.get('flB') > 0 && w.get('plY') > 8)) throw new Error('not on a floor: ' + w.get('flB') + ' ' + w.get('plY'));
    w.set('yaw', w.get('yaw') + 150);
    run('a floor upstairs', secs);
    foot(452, 0, 888, 60, -6);
    run('the beach', secs);
    // (back into the car: on the boulevard, then on the road over the canal)
    put(446, 196, 0); w.frames(2);
    foot(446, 0, 194.1, 0, -6); w.set('useT', 0); w.frames(30);
    board();
    put(120, 194.2, 0);
    w.hold([87]);
    run('a boulevard', secs);
    w.hold([], [87]);
    put(669.8, 300, 90); L('VY')[0] = 6.2; w.frames(3);
    run('over the canal', secs);
}
