// What came after the first v0.2 pictures, played by a script (the clock counts frames): the rooms
// in the town's houses and what F does in them, emptying a till, a blow with the fist, a car that
// burns and blows up, the police helicopter.
//   node test/play3.mjs [file.ent] [--only name,name]
import path from 'node:path';
import { HERE, start, writePng } from './lib.mjs';

const argv = process.argv.slice(2);
const file = argv.find((a, i) => !a.startsWith('--') && (i === 0 || argv[i - 1] !== '--only')) || path.join(HERE, '..', 'out', 'city.ent');
const only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1].split(',') : null;
const NCAR = 133, NPED = 24, I_PLAYER = NCAR + NPED + 1;
const NAMES = ['', 'shop', 'diner', 'cafe', 'clothes', 'chemist', 'guns', 'arcade', 'lobby'];
const U = { LIFT: 1, STORE: 2, GUNS: 3, DINER: 9, CAFE: 10, CLOTH: 11, PHARM: 12, ARCADE: 13 };
let failed = 0;
const check = (ok, what) => { if (!ok) { failed++; console.log('  FAIL', what); } };
const f1 = (v) => Math.round(v * 10) / 10, f2 = (v) => Math.round(v * 100) / 100;
// the way in from a door: the block's edge it stands at
function inward(x, z) {
    const lx = ((x % 96) + 96) % 96, lz = ((z % 96) + 96) % 96;
    const d = [[Math.abs(lz - 13), 90], [Math.abs(lz - 83), -90], [Math.abs(lx - 13), 0], [Math.abs(lx - 83), 180]].sort((a, b) => a[0] - b[0]);
    return d[0][1];
}

async function game() {
    const w = await start(file, { clock: 'frame' });
    w.set('lvFix', 6); w.set('tFix', 1); w.set('wxFix', 1);
    w.begin();
    w.frames(3);
    const L = (n) => w.list(n);
    Object.assign(w, {
        L,
        secs(s) { w.frames(Math.round(s * 30)); },
        put(x, y, z, yaw) {
            w.set('plX', x); w.set('plY', y); w.set('plZ', z); w.set('plVX', 0); w.set('plVZ', 0); w.set('plVY', 0); w.set('plGnd', 1);
            w.set('tgX', x); w.set('tgZ', z);
            if (yaw !== undefined) w.set('yaw', yaw);
            w.frames(2);
        },
        me() { return { x: f2(w.get('plX')), y: f2(w.get('plY')), z: f2(w.get('plZ')), hp: f1(w.get('plHP')), car: w.get('plCar') }; },
        walk(secs, keys = [87]) { w.hold(keys); w.secs(secs); w.hold([], keys); w.secs(0.2); },
        /** the first place to use of a kind (its number from 1, and where) */
        use(kind, nth = 0) {
            const UK = L('UK'), UX = L('UX'), UY = L('UY'), UZ = L('UZ');
            let n = 0;
            for (let i = 0; i < UK.length; i++) if (UK[i] === kind && UY[i] < 1 && n++ === nth) return { i: i + 1, x: UX[i], y: UY[i], z: UZ[i] };
            return null;
        },
        at(u) { w.put(u.x, u.y, u.z); w.set('useT', 0); w.frames(2); if (w.get('useI') !== u.i) throw new Error('not at the place ' + u.i + ' but at ' + w.get('useI')); },
        shot(name) { w.set('lvFix', 30); w.frames(2); w.picture(); w.picture(); writePng(path.join(HERE, 'shots', name + '.png'), w.screen()); w.set('lvFix', 6); },
    });
    return w;
}

const tests = {
    // every room's door can be walked through from the pavement; how many rooms of each kind
    async doors() {
        const w = await game();
        const RMX = w.L('RMX'), RMZ = w.L('RMZ'), RMK = w.L('RMK');
        const count = {};
        let bad = 0;
        for (let i = 0; i < RMX.length; i++) {
            count[NAMES[RMK[i]]] = (count[NAMES[RMK[i]]] || 0) + 1;
            const yaw = inward(RMX[i], RMZ[i]);
            w.put(RMX[i], 0, RMZ[i], yaw);
            w.walk(1.4);
            const p = w.me(), d = Math.hypot(p.x - RMX[i], p.z - RMZ[i]);
            if (!(d > 3 && Math.abs(p.y - 0.08) < 0.01)) { bad++; if (bad <= 5) console.log('  no way in at', f1(RMX[i]), f1(RMZ[i]), NAMES[RMK[i]], 'looking', yaw, '->', JSON.stringify(p)); }
        }
        check(RMX.length >= 80, 'rooms: ' + RMX.length);
        check(Object.keys(count).length === 8, 'all eight kinds: ' + JSON.stringify(count));
        check(bad === 0, bad + ' doors of ' + RMX.length + ' cannot be walked through');
        console.log('  doors:', RMX.length, 'rooms', JSON.stringify(count));
    },
    // what F does at the counters
    async counters() {
        const w = await game();
        const L = w.L;
        w.set('money', 1000);
        w.set('plHP', 20);
        w.at(w.use(U.DINER));
        w.set('hudT', 0); w.frames(2);
        check(String(w.get('tB1')).includes('국밥'), 'the bottom line at the diner: ' + w.get('tB1'));
        w.tap(70); w.frames(2);
        check(Math.abs(w.get('plHP') - 90) < 1.5 && w.get('money') === 940, 'a meal: hp ' + w.get('plHP') + ', money ' + w.get('money'));
        w.shot('p3_diner');
        w.at(w.use(U.PHARM));
        w.tap(70); w.frames(2);
        check(w.get('plHP') === 100 && w.get('money') === 820, 'the chemist: hp ' + w.get('plHP') + ', money ' + w.get('money'));
        const st0 = L('IST')[I_PLAYER - 1];
        w.at(w.use(U.CLOTH));
        w.tap(70); w.frames(2);
        check(L('IST')[I_PLAYER - 1] !== st0 && w.get('money') === 790, 'new clothes: ' + st0 + ' -> ' + L('IST')[I_PLAYER - 1] + ', money ' + w.get('money'));
        w.shot('p3_clothes');
        w.at(w.use(U.ARCADE));
        w.tap(70); w.frames(2);
        check(w.get('money') >= 780 && w.get('money') !== 790, 'a game at the arcade: money ' + w.get('money'));
        w.shot('p3_arcade');
        // coffee: he runs faster for a minute and a half
        w.put(404, 0, 490.5, 0);
        w.hold([87, 16]); w.secs(2);
        const v0 = Math.hypot(w.get('plVX'), w.get('plVZ'));
        w.hold([], [87, 16]);
        w.at(w.use(U.CAFE));
        w.tap(70); w.frames(2);
        check(w.get('cafT') > 89, 'coffee: ' + w.get('cafT'));
        w.shot('p3_cafe');
        w.put(404, 0, 490.5, 0);
        w.hold([87, 16]); w.secs(2);
        const v1 = Math.hypot(w.get('plVX'), w.get('plVZ'));
        w.hold([], [87, 16]);
        check(v1 > v0 * 1.15, 'running ' + f1(v0) + ' -> ' + f1(v1) + ' m/s');
        // a second gun shop sells as the first does
        const g = w.use(U.GUNS, 1);
        check(!!g, 'a gun shop among the rooms');
        w.at(g);
        const m0 = w.get('money');
        w.tap(49); w.frames(2);
        check(L('WOWN')[0] === 1 && w.get('money') === m0 - 300, 'a pistol bought there: ' + JSON.stringify(L('WOWN')) + ', money ' + w.get('money'));
        w.shot('p3_guns');
        console.log('  counters: running', f1(v0), '->', f1(v1), 'm/s after a coffee');
    },
    // every lobby's lift goes up to a roof one can stand on, and back
    async lifts() {
        const w = await game();
        const L = w.L;
        const UK = L('UK'), UX = L('UX'), UY = L('UY'), UZ = L('UZ'), UB = L('UB');
        let n = 0, bad = 0, top = 0;
        // (v0.3: a lobby's lift has a menu of floors; here to the roof, the last of them, and back to the lobby)
        const pick = (key) => { w.set('useT', 0); w.frames(2); w.tap(70); w.frames(3); for (let k = 0; k < 13; k++) { w.tap(key); w.frames(2); } w.tap(70); w.frames(40); };
        for (let i = 0; i < UK.length; i++) {
            if (UK[i] !== 15 || UB[i] !== 1) continue;
            n++;
            w.put(UX[i], UY[i], UZ[i]);
            pick(68);
            const up = w.me();
            top = Math.max(top, up.y);
            w.set('useT', 0); w.frames(2);
            const back = w.get('useI');
            pick(65);
            const down = w.me();
            if (!(up.y > 6 && back > 0 && Math.abs(down.y - 0.13) < 0.1 && Math.hypot(down.x - UX[i], down.z - UZ[i]) < 1.5)) { bad++; if (bad <= 4) console.log('  lift at', f1(UX[i]), f1(UZ[i]), 'up', JSON.stringify(up), 'down', JSON.stringify(down)); }
        }
        check(n >= 10, 'lobbies with a lift: ' + n);
        check(bad === 0, bad + ' lifts of ' + n + ' do not work');
        console.log('  lifts:', n, 'roofs, the highest', Math.round(top), 'm; shards in all', w.get('nGem'));
    },
    // a gun held on the man behind a till
    async rob() {
        const w = await game();
        const L = w.L;
        L('WOWN')[0] = 1; L('WAMMO')[0] = 24; w.set('wpn', 1);
        const u = w.use(U.DINER);
        w.at(u);
        w.set('hudT', 0); w.frames(8);
        const m0 = w.get('money');
        w.hold([81]); w.secs(1);
        check(w.get('money') === m0 && w.get('offence') >= 1.2, 'held up: money ' + w.get('money') + ', offence ' + f1(w.get('offence')));
        w.secs(2);
        const m1 = w.get('money');
        check(m1 >= m0 + 120 && m1 <= m0 + 400 && w.get('stRob') === 1 && w.get('heat') >= 2, 'the till: +' + (m1 - m0) + ', wanted ' + w.get('heat'));
        w.secs(4);
        check(w.get('money') === m1, 'an empty till gives nothing: ' + w.get('money'));
        w.hold([], [81]);
        // without the gun aimed nothing happens
        w.at(w.use(U.DINER, 1));
        w.secs(3);
        check(w.get('money') === m1 && w.get('stRob') === 1, 'no hold-up without aiming');
        console.log('  rob: +' + (m1 - m0), 'wanted', w.get('heat'));
    },
    // a blow with the fist: whoever stands before him falls, and gets up again
    async punch() {
        const w = await game();
        const L = w.L;
        w.put(404, 0, 490.5, 0);
        const k = 3, i = NCAR + k - 1;
        const stand = () => { L('IX')[i] = 405.2; L('IZ')[i] = 490.5; L('QST')[k - 1] = 2; L('QT')[k - 1] = 30; };
        stand(); w.frames(1); stand();
        const o0 = w.get('offence');
        w.hold([69]); w.frames(3); w.hold([], [69]);
        check(L('QST')[k - 1] === 4 && w.get('offence') > o0 + 1, 'knocked down: state ' + L('QST')[k - 1] + ', offence ' + f1(o0) + ' -> ' + f1(w.get('offence')));
        w.secs(9);
        check(L('QST')[k - 1] !== 4, 'up again: state ' + L('QST')[k - 1]);
        // nobody behind him is hit
        w.put(404, 0, 490.5, 180);
        stand(); w.frames(1); stand();
        w.hold([69]); w.frames(3); w.hold([], [69]);
        check(L('QST')[k - 1] !== 4, 'not the one behind him: state ' + L('QST')[k - 1]);
        console.log('  punch: ok');
    },
    // a car shot to pieces burns, blows up, and leaves a wreck
    async fire() {
        const w = await game();
        const L = w.L;
        // (parked cars with four wheels: a bicycle does not burn)
        const four = [];
        for (let n = 2; n <= 64; n++) if (L('VTY')[n - 1] < 8) four.push(n);
        const c = four[0], d = four[1];
        // two parked cars side by side, somebody near, the player twelve metres off
        const place = (n, x, z) => { L('IX')[n - 1] = x; L('IZ')[n - 1] = z; L('VVX')[n - 1] = 0; L('VVZ')[n - 1] = 0; L('IMS')[n - 1] = L('IMS')[n - 1] || 5; };
        place(c, 430, 470); place(d, 430, 474.5);
        const k = 4, i = NCAR + k - 1;
        L('IX')[i] = 433; L('IZ')[i] = 468; L('QST')[k - 1] = 2; L('QT')[k - 1] = 60;
        w.put(418, 0, 470, 0);
        L('VHP')[c - 1] = 0;
        w.frames(3);
        check(L('VBT')[c - 1] > 5, 'it catches fire: ' + L('VBT')[c - 1]);
        w.secs(2);
        const fl = L('IMS')[I_PLAYER - 1 + 8 + 6];
        check(fl > 0, 'a flame on it: mesh ' + fl);
        w.put(421, 0, 466, 25); w.set('pitch', -4);
        w.shot('p3_fire');
        place(four[3], 440, 474.5); L('VHP')[four[3] - 1] = 100; L('VTY')[four[3] - 1] = 1; L('IMS')[four[3] - 1] = 5;
        L('IX')[i] = 433; L('IZ')[i] = 468; L('QST')[k - 1] = 2;
        w.put(424, 0, 470, 0);
        const hp0 = w.get('plHP'), hd0 = L('VHP')[d - 1];
        let t = 0;
        while (L('VBT')[c - 1] > 0 && t++ < 300) w.tick();
        w.frames(2);
        check(L('VBT')[c - 1] === -1 && w.get('stBoom') === 1, 'it blows up: ' + L('VBT')[c - 1] + ', blasts ' + w.get('stBoom'));
        check(w.get('plHP') < hp0 - 10 && w.get('plHP') > 0, 'six metres away it hurts: ' + f1(hp0) + ' -> ' + f1(w.get('plHP')));
        check(L('VHP')[d - 1] < hd0 - 10, 'the car beside it is knocked: ' + hd0 + ' -> ' + f1(L('VHP')[d - 1]));
        check(L('QST')[k - 1] === 4, 'whoever stood near lies on the ground: ' + L('QST')[k - 1]);
        check(L('IDM')[c - 1] < 0.2, 'a black wreck: ' + L('IDM')[c - 1]);
        w.secs(1);
        w.shot('p3_wreck');
        // far away, the wreck is taken for a car again
        for (let i = 0; i < 300 && w.get('plRag') > 0; i++) w.tick();
        w.put(700, 0, 480.5, 0);
        w.secs(1);
        check(L('VBT')[c - 1] === 0 && L('VHP')[c - 1] === 100, 'gone when he is far: ' + L('VBT')[c - 1] + ', ' + L('VHP')[c - 1]);
        // in a burning car: the blast throws him out, badly hurt
        const e = four[2];
        place(e, 700, 482.2);
        w.put(700 + L('ISN')[e - 1] * 1.9, 0, 482.2 - L('ICS')[e - 1] * 1.9, 0);
        w.set('plHP', 100);
        w.tap(70); w.frames(3);
        check(w.get('plCar') === e, 'in car ' + w.get('plCar'));
        L('VHP')[e - 1] = 0;
        w.secs(7.2);
        check(w.get('plCar') === 0 && w.get('plHP') <= 25 && w.get('plHP') > 0, 'thrown out: car ' + w.get('plCar') + ', hp ' + f1(w.get('plHP')));
        console.log('  fire: hp', f1(hp0), '->', 'after the blast; the neighbour', hd0, '->', f1(L('VHP')[d - 1]));
    },
    // four wanted levels: the police helicopter, always over a street
    async polheli() {
        const w = await game();
        const L = w.L;
        w.set('offence', 12);
        let off = 0, n = 0, near = 1e9;
        const sample = () => {
            if (w.get('phOn') !== 1) return;
            const x = w.get('phX'), z = w.get('phZ');
            const dx = Math.abs(x - Math.round(x / 96) * 96), dz = Math.abs(z - Math.round(z / 96) * 96);
            n++;
            if (Math.min(dx, dz) > 1.5) off++;
            near = Math.min(near, Math.hypot(x - w.get('tgX'), z - w.get('tgZ')));
        };
        for (let i = 0; i < 30 * 14; i++) { w.set('offence', 12); w.tick(); sample(); }
        check(w.get('heat') === 4 && w.get('phOn') === 1, 'wanted ' + w.get('heat') + ', the helicopter ' + w.get('phOn'));
        check(near < 40 && Math.abs(w.get('phY') - 46) < 1, 'over him: ' + f1(near) + ' m off, ' + f1(w.get('phY')) + ' m up');
        w.set('pitch', 38); w.set('yaw', Math.atan2(w.get('phZ') - w.get('plZ'), w.get('phX') - w.get('plX')) * 180 / Math.PI);
        w.shot('p3_polheli');
        w.set('pitch', -10);
        // he turns up two streets away: it follows along the streets
        near = 1e9;
        w.put(596, 0, 300, 0);
        for (let i = 0; i < 30 * 22; i++) { w.set('offence', 12); w.set('plX', 596); w.set('plZ', 300); w.tick(); sample(); }
        check(near < 40, 'it has followed: ' + f1(near) + ' m off');
        check(off === 0, off + ' of ' + n + ' samples not over a street');
        // the chase is over: it leaves
        w.set('offence', 0); w.set('heat', 0);
        w.secs(16);
        check(w.get('phOn') === 0 && L('IMS')[I_PLAYER - 1 + 8 + 4] === 0, 'gone: ' + w.get('phOn'));
        console.log('  polheli:', n, 'samples over the streets');
    },
};

for (const [name, fn] of Object.entries(tests)) {
    if (only && !only.includes(name)) continue;
    const t0 = performance.now();
    try { await fn(); } catch (e) { failed++; console.log('  FAIL', name, e.message); }
    console.log(name, 'done in', ((performance.now() - t0) / 1000).toFixed(1), 's');
}
console.log(failed ? failed + ' FAILED' : 'all ok');
process.exit(failed ? 1 : 0);
