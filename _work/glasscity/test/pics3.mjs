// The pictures of the v0.3 manual: the game's own screen (quality "best", 960x540), written to pic/.
//   node test/pics3.mjs [--only beach,pier] [--out test/shots]
import path from 'node:path';
import { HERE, start, writePng } from './lib.mjs';

const argv = process.argv.slice(2);
const only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1].split(',') : null;
const out = argv.includes('--out') ? path.resolve(argv[argv.indexOf('--out') + 1]) : path.join(HERE, '..', 'pic');
const file = path.join(HERE, '..', 'out', 'city.ent');
const DEG = 180 / Math.PI;

async function game(hour = 14) {
    const w = await start(file, { clock: 'frame' });
    w.set('lvFix', 6); w.set('tFix', 1); w.set('wxFix', 1); w.set('todH', hour);
    w.begin(); w.frames(3);
    const L = (n) => w.list(n);
    w.L = L;
    w.put = (x, y, z, yaw, pitch = -4) => {
        w.set('plX', x); w.set('plY', y); w.set('plZ', z); w.set('plVX', 0); w.set('plVZ', 0); w.set('plVY', 0); w.set('plGnd', 1);
        w.set('tgX', x); w.set('tgZ', z); w.set('yaw', yaw); w.set('pitch', pitch); w.frames(3);
    };
    // into the player's own car, set at (x, z) at height y, heading yaw
    w.car = (x, z, yaw, y = 0, pitch = -6) => {
        if (w.get('plCar') !== 1) {
            const cx = L('IX')[0], cz = L('IZ')[0], cs = L('ICS')[0], sn = L('ISN')[0];
            w.set('plX', cx + sn * 1.9); w.set('plZ', cz - cs * 1.9); w.set('plY', 0); w.frames(2); w.tap(70); w.frames(3);
            if (w.get('plCar') !== 1) throw new Error('not in the car');
        }
        L('IX')[0] = x; L('IZ')[0] = z; L('VVX')[0] = 0; L('VVZ')[0] = 0; L('VSP')[0] = 0; L('VY')[0] = y; L('IY')[0] = y;
        L('VYAW')[0] = yaw; L('ICS')[0] = Math.cos(yaw / DEG); L('ISN')[0] = Math.sin(yaw / DEG);
        w.set('yaw', yaw); w.set('pitch', pitch); w.set('tgX', x); w.set('tgZ', z);
        w.frames(40);
    };
    w.shot = (name, lv = 60) => {
        w.set('qual', 3); w.set('lvFix', lv); w.frames(2);
        for (let k = 0; k < 20; k++) w.picture();
        writePng(path.join(out, 'v03_' + name + '.png'), w.screen());
        w.set('lvFix', 6); w.set('qual', 0);
        console.log('wrote v03_' + name);
    };
    return w;
}

const pics = {
    async beach() {
        const w = await game(15);
        w.put(431, 0, 899, 38, -3);
        w.shot('beach');
    },
    async pier() {
        const w = await game(18.4);
        w.put(480, 2.4, 912, 90, -2);
        w.shot('pier');
    },
    async sea() {
        const w = await game(11);
        w.put(600, -0.9, 946, 200, 2);
        w.shot('sea');
    },
    async boulevard() {
        const w = await game(13);
        w.car(330, 194.2, 0);
        w.shot('boulevard');
    },
    // the road over the canal, from the street that passes under it
    async over() {
        const w = await game(16);
        w.put(626, 0, 284, 14, 5);
        w.shot('over');
    },
    async hump() {
        const w = await game(14);
        w.put(397, 0, 290, 100, -2);
        w.shot('hump');
    },
    async lane() {
        const w = await game(14);
        w.put(290, 0, 596, 90, -8);
        w.shot('lane');
    },
    // through the rifle's glass from the tower's roof
    async scope() {
        const w = await game(14);
        const L = w.L;
        L('WOWN')[3] = 1; L('WAMMO')[3] = 10; w.set('wpn', 4); w.set('scZ', 1);
        w.put(439.2, 96, 500, 183, -17.5);
        w.hold([81]); w.frames(20);
        w.shot('scope');
        w.hold([], [81]);
    },
    // floors of the tallest house, by its lift: one half way up, the one under the roof
    async floor() {
        const w = await game(14);
        const L = w.L, UK = L('UK'), UX = L('UX'), UY = L('UY'), UZ = L('UZ'), UA = L('UA'), UB = L('UB'), FBH = L('FBH');
        let best = -1;
        for (let i = 0; i < UK.length; i++) if (UK[i] === 15 && UB[i] === 1 && (best < 0 || FBH[UA[i] - 1] > FBH[UA[best] - 1])) best = i;
        const ride = (taps, key) => {
            w.set('useT', 0); w.frames(2); w.tap(70); w.frames(3);
            for (let k = 0; k < taps; k++) { w.tap(key); w.frames(2); }
            w.tap(70); w.frames(40);
        };
        w.put(UX[best], UY[best], UZ[best], 0);
        ride(3, 68);
        for (const n of names()) {
            console.log('floor', w.get('flN'), 'kind', w.get('flKind'), 'at', w.get('plX').toFixed(1), w.get('plY').toFixed(1), w.get('plZ').toFixed(1));
            w.set('yaw', 0); w.set('pitch', -5); w.frames(3); w.shot(n);
            // (to the floor under the roof: up to the roof's stop, one back)
            w.set('useT', 0); w.frames(2); w.tap(70); w.frames(3);
            for (let k = 0; k < 13; k++) { w.tap(68); w.frames(2); }
            w.tap(83); w.frames(2);
            w.tap(70); w.frames(40);
        }
        function names() { return ['floor', 'top']; }
    },
};

for (const [name, fn] of Object.entries(pics)) {
    if (only && !only.includes(name)) continue;
    try { await fn(); } catch (e) { console.log('FAIL', name, e.message); }
}
process.exit(0);
