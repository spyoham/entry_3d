// How large the game's pictures get, and how long the frames take, with the real clock.
//   node test/speed.mjs [file.ent] [--mode entry] [--secs 6] [--only driving,beach]   (names, or parts of them; one run at a time: two would slow each other)
import path from 'node:path';
import { HERE, start, writePng } from './lib.mjs';

const argv = process.argv.slice(2);
const opt = (name, def) => { const i = argv.indexOf('--' + name); return i >= 0 ? argv[i + 1] : def; };
const file = argv.find((a, i) => !a.startsWith('--') && (i === 0 || !argv[i - 1].startsWith('--'))) || path.join(HERE, '..', 'out', 'city.ent');
const mode = opt('mode', 'js'), secs = Number(opt('secs', 6));
// (--threads n: on n threads, as the site runs it; --rate: pictures a second that the work asks for)
const nth = Number(opt('threads', 1)), more = {};
if (nth > 1) more.threads = (await import('../../accel/test/harness.mjs')).pool(nth - 1);

const w = await start(file, { mode, ...more });
const RATE = Number(opt('rate', w.vm.fps || 30));
w.begin();
const L = (n) => w.list(n);
const only = opt('only', '').split(',').filter(Boolean);
function run(name, seconds) {
    if (only.length && !only.some((o) => name.includes(o))) return;
    const t0 = performance.now(), f0 = w.get('$SCREEN_FRAME');
    let frames = 0, worst = 0, over = 0, lv = 0, step = 0, n = 0, next = t0, share = 0, work = 0;
    while (performance.now() - t0 < seconds * 1000) {
        // (a frame every thirtieth of a second, as the accelerator's timer calls for them)
        while (performance.now() < next) { /* wait */ }
        next += 1000 / RATE;
        if (performance.now() > next + 100) next = performance.now();
        const ms = w.one();
        frames++; worst = Math.max(worst, ms); if (ms > 1000 / RATE) over++;
        if (frames > 30) { work += ms; lv += w.get('lvNow'); step += w.get('stepMs'); share += w.get('rayShare'); n++; }
    }
    const pics = w.get('$SCREEN_FRAME') - f0, el = (performance.now() - t0) / 1000;
    const m = lv / n;
    console.log(name.padEnd(18), 'picture', (Math.round(m) * 16) + 'x' + (Math.round(m) * 9), '(' + Math.round(m * m * 144).toLocaleString() + ' px)', ' rays/px', (share / n).toFixed(2), ' pictures/s', (pics / el).toFixed(1), ' a frame', (work / n).toFixed(1), 'ms', ' world step', (step / n).toFixed(2), 'ms', ' worst frame', worst.toFixed(0), 'ms', ' frames over ' + Math.round(1000 / RATE) + ' ms:', over + '/' + frames);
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
    for (let k = 0; k < 300 && !(w.get('flB') > 0 && w.get('plY') > 8); k++) w.one();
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
    w.hold([], [87]);
}
// v0.4: outside the town (hills, woods, farmland seen for a kilometre and more), a heap of things knocked over, a race
if (w.vm.lists && w.vm.model.lists.some((l) => l.name === 'LOK')) {
    const H = L('HTV'), ground = (x, z) => { const i = Math.floor(x / 8), j = Math.floor(z / 8); return Math.max(H[j * 289 + i], H[j * 289 + i + 1], H[(j + 1) * 289 + i], H[(j + 1) * 289 + i + 1]) / 32 - 8; };
    const go = (x, z, yaw) => {
        put(x, z, yaw);
        for (const n of ['VY', 'IY']) L(n)[0] = ground(x, z) + 0.1;
        for (const n of ['WX', 'WY', 'WZ', 'VVY']) L(n)[0] = 0;
        L('LYW')[0] = 9999; L('VAW')[0] = 1; L('BON')[0] = 0; L('VHP')[0] = 100;
        w.set('tgX', x); w.set('tgZ', z); w.set('yaw', yaw); w.frames(20);
    };
    go(1200, 1470, 26); w.hold([87]);
    run('a farm lane', secs);
    w.hold([], [87]);
    // (where most trees stand within 60 m)
    const X = L('IX'), Z = L('IZ'), M = L('IMS'), trees = [];
    for (let i = 0; i < M.length; i++) if (M[i] === 28 && X[i] > 1100) trees.push(i);
    let b = 0, n = 0;
    for (const i of trees) { let m = 0; for (const j of trees) if (Math.hypot(X[i] - X[j], Z[i] - Z[j]) < 60) m++; if (m > n) { n = m; b = i; } }
    go(X[b] - 40, Z[b] + 3, 0);
    run('the woods', secs);
    go(1880, 420, 30);
    run('the airport', secs);
    // (tyres on the ground for leaps, driven into)
    const K = L('LOK'), PX = L('LOX'), PZ = L('LOZ');
    n = 0;
    for (let i = 0; i < K.length; i++) { let m = 0; for (let j = 0; j < K.length; j++) if (Math.hypot(PX[i] - PX[j], PZ[i] - PZ[j]) < 5) m++; if (m > n) { n = m; b = i; } }
    go(PX[b] - 12, PZ[b], 0); L('VVX')[0] = 24;
    const t0 = w.get('stProp');
    run('things knocked over', Math.min(secs, 4));
    if (!only.length || only.includes('things')) console.log('  (' + (w.get('stProp') - t0) + ' of the ' + n + ' things there)');
    // (the marker there begins the race: into a racing car, four others ahead)
    go(1296, 2166, 180); w.frames(120); w.hold([87]);
    run('the race', secs);
    w.hold([], [87]);
}
if (nth > 1) { if (w.vm.threads?.error) console.log('threads:', w.vm.threads.error); if (argv.includes('--loops')) for (const l of w.vm.threads.loops) if (l.code || l.said) console.log(JSON.stringify([l.hook.key, l.phase, l.gain, l.ratio, l.bad, l.said])); process.exit(0); }
