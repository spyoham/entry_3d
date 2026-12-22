// What v0.2 added, played by a script (the clock counts frames): rooms and their counters, stairs,
// lifts, jumping, falling, the parachute, swimming, guns and the range, two wheels, the helicopter
// and its job, the shards.
//   node test/play2.mjs [file.ent] [--only name,name]
import path from 'node:path';
import { HERE, start, writePng } from './lib.mjs';

const argv = process.argv.slice(2);
const file = argv.find((a, i) => !a.startsWith('--') && (i === 0 || argv[i - 1] !== '--only')) || path.join(HERE, '..', 'out', 'city.ent');
const only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1].split(',') : null;
const C_X0 = 110;
let failed = 0;
const check = (ok, what) => { if (!ok) { failed++; console.log('  FAIL', what); } };
const f1 = (v) => Math.round(v * 10) / 10, f2 = (v) => Math.round(v * 100) / 100;

async function game() {
    const w = await start(file, { clock: 'frame' });
    w.set('lvFix', 6); w.set('tFix', 1); w.set('wxFix', 1);
    w.begin();
    w.frames(3);
    const L = (n) => w.list(n);
    Object.assign(w, {
        L,
        secs(s) { w.frames(Math.round(s * 30)); },
        /** The player on foot put at (x, y, z), standing still, the eye turned to yaw. */
        put(x, y, z, yaw) {
            w.set('plX', x); w.set('plY', y); w.set('plZ', z); w.set('plVX', 0); w.set('plVZ', 0); w.set('plVY', 0); w.set('plGnd', 1);
            w.set('tgX', x); w.set('tgZ', z);
            if (yaw !== undefined) w.set('yaw', yaw);
            w.frames(2);
        },
        me() { return { x: f2(w.get('plX')), y: f2(w.get('plY')), z: f2(w.get('plZ')), hp: f1(w.get('plHP')), car: w.get('plCar'), gnd: w.get('plGnd'), sw: w.get('plSw') }; },
        walk(secs, keys = [87]) { w.hold(keys); w.secs(secs); w.hold([], keys); w.secs(0.2); },
        board(c) {
            const x = L('IX')[c - 1], z = L('IZ')[c - 1], cs = L('ICS')[c - 1], sn = L('ISN')[c - 1], y = L('VY')[c - 1];
            w.put(x + sn * 1.7, y, z - cs * 1.7);
            w.set('useT', 0);
            w.tap(70); w.frames(2);
            if (w.get('plCar') !== c) throw new Error('could not get into ' + c + ' (in ' + w.get('plCar') + ', at ' + JSON.stringify(w.me()) + ')');
        },
        shot(name) { w.set('lvFix', 30); w.frames(2); w.picture(); w.picture(); writePng(path.join(HERE, 'shots', name + '.png'), w.screen()); w.set('lvFix', 6); },
    });
    return w;
}

const tests = {
    // into the corner shop through its door; lunch at the counter; no way through its walls or its glass
    async store() {
        const w = await game();
        w.put(406, 0, 491, 90);
        w.walk(2.6);
        let p = w.me();
        check(p.z > 495.5 && Math.abs(p.y - 0.08) < 0.01, 'through the door onto the shop floor: ' + JSON.stringify(p));
        w.put(401, 0, 491, 90);
        w.walk(3);
        p = w.me();
        check(p.z < 494.2, 'not through the glass: ' + JSON.stringify(p));
        w.set('plHP', 40);
        w.put(411.6, 0.08, 496.4, 0);
        w.set('hudT', 0); w.frames(2);
        check(String(w.get('tB1')).includes('도시락'), 'the counter offers lunch: ' + w.get('tB1'));
        const m0 = w.get('money');
        w.tap(70); w.frames(2);
        check(w.get('plHP') > 80 && w.get('money') === m0 - 40, 'lunch: hp ' + w.get('plHP') + ', money ' + w.get('money'));
        w.shot('p2_store');
        console.log('  store: in at', JSON.stringify(p), 'hp', w.get('plHP'));
    },
    // jumping; up the stairs of the building site; the hoist; falling off; the parachute
    async height() {
        const w = await game();
        w.put(404, 0, 490.5, 0);
        w.hold([32]); let top = 0;
        for (let i = 0; i < 20; i++) { w.tick(); top = Math.max(top, w.get('plY')); }
        w.hold([], [32]); w.secs(1);
        check(top > 1 && top < 1.4 && w.get('plY') === 0, 'a jump: up to ' + f1(top) + ', back at ' + w.get('plY'));
        // the first flight of stairs: lane 0 at x 309..310.5, from z 525.2 up to 528.8
        w.put(309.75, 0.15, 524.4, 90);
        w.walk(3.2);
        let p = w.me();
        check(Math.abs(p.y - 3.6) < 0.01 && p.z > 528.8, 'up the first flight: ' + JSON.stringify(p));
        // the second flight comes back the other way in the next lane
        w.put(311.75, 3.6, 529.6, 270);
        w.walk(3.2);
        p = w.me();
        check(Math.abs(p.y - 7.2) < 0.01 && p.z < 525.2, 'up the second flight: ' + JSON.stringify(p));
        // the hoist to the top
        w.put(340.2, 0, 532.35, 0);
        w.set('hudT', 0); w.frames(2);
        check(String(w.get('tB1')).includes('승강기'), 'the hoist offers itself: ' + w.get('tB1'));
        w.tap(70); w.frames(3);
        p = w.me();
        check(Math.abs(p.y - 18.05) < 0.02 && p.gnd === 1, 'the hoist: ' + JSON.stringify(p));
        w.shot('p2_deck');
        // off the edge without the parachute: hurt
        w.put(336, 18, 527, 0);
        w.hold([87, 16]); w.secs(1.2); w.hold([], [87, 16]);
        for (let i = 0; i < 150 && w.get('plGnd') === 0; i++) w.tick();
        w.frames(3);
        p = w.me();
        check(p.y < 0.2 && p.hp < 60 && p.hp > 0, 'the fall hurts: ' + JSON.stringify(p));
        // from the crane's jib (its lift), with the parachute
        w.set('plHP', 100);
        w.put(327.2, 0, 509, 0);
        w.set('useT', 0); w.tap(70); w.frames(3);
        p = w.me();
        check(Math.abs(p.y - 42.05) < 0.02, 'the lift to the jib: ' + JSON.stringify(p));
        w.set('yaw', 0);
        w.hold([87]); w.secs(1.2); w.hold([], [87]);
        w.secs(0.9);
        check(w.get('plGnd') === 0 && w.get('plVY') < -8, 'falling: vy ' + f1(w.get('plVY')));
        w.tap(32);
        check(w.get('plChute') === 1, 'the parachute opens');
        w.secs(1);
        check(w.get('plVY') < -3.5 && w.get('plVY') > -6.5, 'it sinks slowly: ' + f1(w.get('plVY')) + ' m/s at ' + f1(w.get('plY')) + ' m');
        w.shot('p2_chute');
        let n = 0;
        for (; n < 900 && w.get('plGnd') === 0; n++) w.tick();
        w.frames(3);
        p = w.me();
        check(p.hp === 100 && w.get('plChute') === 0, 'landed unhurt after ' + f1(n / 30) + ' s: ' + JSON.stringify(p));
        console.log('  height: jump', f1(top), 'm; parachute down in', f1(n / 30), 's at', JSON.stringify(p));
    },
    // the pond of the park: in, across, out again; the canal's wall is jumped
    async swim() {
        const w = await game();
        w.put(215, 0, 624, 0);
        w.walk(3.5);
        let p = w.me();
        check(p.sw === 1 && Math.abs(p.y + 1.25) < 0.01, 'swimming in the pond: ' + JSON.stringify(p));
        w.shot('p2_swim');
        w.walk(16, [87, 16]);
        p = w.me();
        check(p.sw === 0 && p.y === 0 && p.x > 259, 'out on the other side: ' + JSON.stringify(p));
        // the canal (blocks of row 3): over its wall with a jump, and out again
        w.put(330, 0, 297, 90);
        w.walk(1.5);
        check(w.me().z < 300.2, 'the wall stops a walker: ' + JSON.stringify(w.me()));
        w.hold([87, 32]); w.secs(2.5); w.hold([], [87, 32]); w.secs(0.5);
        p = w.me();
        check(p.sw === 1, 'over the wall into the canal: ' + JSON.stringify(p));
        w.set('yaw', 270);
        w.walk(5);
        p = w.me();
        check(p.sw === 0 && p.z < 300.2, 'and out over it: ' + JSON.stringify(p));
        console.log('  swim: ok');
    },
    // the gun shop: buying, the range, a shot at a car and at somebody
    async guns() {
        const w = await game();
        const L = w.L;
        w.set('money', 3000);
        w.put(428.7, 0.08, 499, 0);
        w.set('hudT', 0); w.frames(2);
        check(String(w.get('tB1')).includes('총포사'), 'the counter: ' + w.get('tB1'));
        w.tap(49); w.frames(2);
        check(L('WOWN')[0] === 1 && w.get('wpn') === 1 && L('WAMMO')[0] === 24 && w.get('money') === 2700, 'a pistol bought: ' + JSON.stringify([L('WOWN'), L('WAMMO'), w.get('money')]));
        w.tap(51); w.tap(52); w.frames(2);
        check(L('WOWN')[2] === 1 && w.get('armor') === 100, 'a shotgun and the vest: ' + JSON.stringify([L('WOWN'), w.get('armor'), w.get('money')]));
        // the range: 45 seconds; the script aims at whatever target is lit
        w.put(426, 0.08, 507.2, 90);
        w.set('useT', 0); w.tap(70); w.frames(2);
        check(w.get('msKind') === 6 && w.get('rgOn') === 1, 'the range begins: ' + w.get('msKind'));
        const TGP = L('TGP'), PM = L('PM'), PA = L('PA'), PB = L('PB'), PC = L('PC'), PD = L('PD'), PE = L('PE');
        const m1 = w.get('money');
        let shots = 0;
        w.shot('p2_range');
        for (let i = 0; i < 45 * 30 + 60 && w.get('msKind') === 6; i++) {
            const up = TGP.filter((p) => PM[p - 1] === 54);
            if (up.length && i % 12 === 0) {
                const p = up[0] - 1, tx = (PA[p] + PB[p]) / 2, ty = (PC[p] + PD[p]) / 2, tz = PE[p];
                const ex = w.get('eyeX'), ey = w.get('eyeY'), ez = w.get('eyeZ');
                const dx = tx - ex, dy = ty - ey, dz = tz - ez;
                w.set('yaw', Math.atan2(dz, dx) * 180 / Math.PI); w.set('pitch', Math.atan2(dy, Math.hypot(dx, dz)) * 180 / Math.PI);
                w.frames(3);
                // (the eye moves with the aim: aim again from where it is now)
                const ex2 = w.get('eyeX'), ey2 = w.get('eyeY'), ez2 = w.get('eyeZ');
                w.set('yaw', Math.atan2(tz - ez2, tx - ex2) * 180 / Math.PI); w.set('pitch', Math.atan2(ty - ey2, Math.hypot(tx - ex2, tz - ez2)) * 180 / Math.PI);
                w.frames(2);
                w.hold([69]); w.frames(2); w.hold([], [69]); shots++;
            } else w.tick();
        }
        const hits = w.get('stJobs') > 0 ? (w.get('money') - m1) : -1;
        check(w.get('msKind') === 0 && w.get('money') > m1, 'the range pays: ' + (w.get('money') - m1) + ' for ' + shots + ' shots');
        check(L('WAMMO')[0] === 24, 'the range\'s own rounds: ' + L('WAMMO')[0]);
        // in the street: a parked car is shot at (the nearest one), then somebody
        w.put(404, 0, 490.5, 0);
        w.tap(50); w.frames(2);
        const hp0 = L('VHP')[0];
        const aim = (tx, ty, tz) => { for (let k = 0; k < 3; k++) { const ex = w.get('eyeX'), ey = w.get('eyeY'), ez = w.get('eyeZ'); w.set('yaw', Math.atan2(tz - ez, tx - ex) * 180 / Math.PI); w.set('pitch', Math.atan2(ty - ey, Math.hypot(tx - ex, tz - ez)) * 180 / Math.PI); w.frames(3); } };
        w.secs(1);
        aim(L('IX')[0], 0.7, L('IZ')[0]);
        w.hold([69]);
        w.frames(7);
        w.hold([], [69]); w.frames(2);
        check(L('VHP')[0] < hp0 && L('WAMMO')[0] === 23, 'the car is hit: ' + L('VHP')[0] + ', rounds ' + L('WAMMO')[0] + ' ' + JSON.stringify({ wpn: w.get('wpn'), fireT: w.get('fireT'), ammo: L('WAMMO'), shots: w.get('stShots'), me: w.me(), use: w.get('useI'), msg: w.get('tC1') }));
        check(w.get('offence') > 0, 'the shot is heard: offence ' + w.get('offence'));
        w.shot('p2_gun');
        // somebody set down ten metres off
        const NCAR = 133, k = 3, i = NCAR + k - 1;
        L('IX')[i] = 414; L('IZ')[i] = 491; L('QST')[k - 1] = 2; L('QT')[k - 1] = 30; L('IMS')[i] = 11; L('IY')[i] = 0;
        w.frames(1);
        const o0 = w.get('offence');
        for (let tries = 0; tries < 6 && L('QST')[k - 1] !== 4; tries++) {
            // (he stands still for the script: whoever hears a shot runs)
            L('IX')[i] = 414; L('IZ')[i] = 491; L('QST')[k - 1] = 2; L('QT')[k - 1] = 30;
            aim(414, 1.15, 491); aim(414, 1.15, 491);
            L('IX')[i] = 414; L('IZ')[i] = 491; L('QST')[k - 1] = 2;
            w.hold([69]); w.frames(4); w.hold([], [69]); w.secs(0.5);
        }
        check(L('QST')[k - 1] === 4, 'somebody shot falls: state ' + L('QST')[k - 1]);
        check(w.get('offence') >= o0 + 3, 'and that is a crime: ' + f1(o0) + ' -> ' + f1(w.get('offence')));
        console.log('  guns: range paid', w.get('stEarn'), 'for', shots, 'shots; heat', w.get('heat'));
    },
    // a motorbike and a bicycle: riding, the rider on it, thrown off by a wall
    async bikes() {
        const w = await game();
        const L = w.L;
        const bike = C_X0 + 3, cyc = C_X0 + 4;
        check(L('VTY')[bike - 1] === 8 || L('VTY')[bike - 1] === 9, 'a two-wheeler stands there: type ' + L('VTY')[bike - 1]);
        const mb = L('VTY')[bike - 1] === 8 ? bike : cyc, cy = mb === bike ? cyc : bike;
        w.board(cy);
        check(L('IMS')[cy - 1] === 21, 'the rider on the bicycle: mesh ' + L('IMS')[cy - 1]);
        // on a street, along the lane
        L('IX')[cy - 1] = 398; L('IZ')[cy - 1] = 482.2; L('VYAW')[cy - 1] = 0; L('ICS')[cy - 1] = 1; L('ISN')[cy - 1] = 0;
        w.hold([87]); w.secs(5); w.hold([], [87]);
        const vc = L('VSP')[cy - 1];
        check(vc > 8 && vc < 12, 'the bicycle\'s speed: ' + f1(vc) + ' m/s');
        w.hold([83]); w.secs(3); w.hold([], [83]);
        w.tap(70); w.frames(3);
        check(w.get('plCar') === 0 && L('IMS')[cy - 1] === 20, 'off it: mesh ' + L('IMS')[cy - 1]);
        w.board(mb);
        L('IX')[mb - 1] = 398; L('IZ')[mb - 1] = 578.2; L('VYAW')[mb - 1] = 0; L('ICS')[mb - 1] = 1; L('ISN')[mb - 1] = 0;
        w.frames(2);
        w.hold([87]);
        let vm = 0;
        for (let i = 0; i < 120; i++) { w.tick(); vm = Math.max(vm, L('VSP')[mb - 1]); }
        check(vm > 25, 'the motorbike pulls: ' + f1(vm) + ' m/s after 4 s');
        w.shot('p2_bike');
        // into a house wall at speed: off he comes
        L('IX')[mb - 1] = 420; L('IZ')[mb - 1] = 532; L('VYAW')[mb - 1] = 90; L('ICS')[mb - 1] = 0; L('ISN')[mb - 1] = 1; L('VVX')[mb - 1] = 0; L('VVZ')[mb - 1] = 22;
        const hp0 = w.get('plHP');
        for (let i = 0; i < 90 && w.get('plCar') > 0; i++) w.tick();
        w.hold([], [87]);
        check(w.get('plCar') === 0 && w.get('plHP') < hp0, 'thrown off: car ' + w.get('plCar') + ', hp ' + f1(w.get('plHP')));
        console.log('  bikes: bicycle', f1(vc), 'm/s, motorbike', f1(vm), 'm/s; hp after the wall', f1(w.get('plHP')));
    },
    // the helicopter on the tower: the lift up, taking off, flying, landing, leaving it in the air
    async heli() {
        const w = await game();
        const L = w.L;
        const h = C_X0 + 1;
        w.put(445.5, 0.08, 520.2, 0);
        w.set('useT', 0); w.tap(70); w.frames(3);
        let p = w.me();
        check(Math.abs(p.y - 96.05) < 0.02, 'the lift to the roof: ' + JSON.stringify(p));
        w.board(h);
        const y0 = L('VY')[h - 1];
        w.hold([32]); w.secs(4); w.hold([], [32]);
        const y1 = L('VY')[h - 1];
        check(y1 > y0 + 12, 'it rises: ' + f1(y0) + ' -> ' + f1(y1));
        w.shot('p2_heli');
        w.secs(2);
        check(Math.abs(L('VY')[h - 1] - y1) < 6 && Math.abs(L('VVY')[h - 1]) < 0.3, 'it hovers: ' + f1(L('VY')[h - 1]) + ', vy ' + f1(L('VVY')[h - 1]));
        const x0 = L('IX')[h - 1], z0 = L('IZ')[h - 1];
        w.hold([87]); w.secs(5); w.hold([], [87]);
        const d = Math.hypot(L('IX')[h - 1] - x0, L('IZ')[h - 1] - z0), v = L('VSP')[h - 1];
        check(d > 60 && v > 25, 'it flies: ' + f1(d) + ' m in 5 s, ' + f1(v) + ' m/s');
        w.hold([68]); w.secs(1); w.hold([], [68]);
        // put over the square of the mirror ball and let down onto its pad (the other helicopter, that stands there, out of the way)
        L('IX')[h] = 700; L('IZ')[h] = 900; w.frames(1);
        L('IX')[h - 1] = 432; L('IZ')[h - 1] = 406; L('VVX')[h - 1] = 0; L('VVZ')[h - 1] = 0; L('VY')[h - 1] = 30;
        w.hold([16]);
        let n = 0;
        for (; n < 600 && L('VY')[h - 1] > 0.31; n++) w.tick();
        w.hold([], [16]); w.secs(0.5);
        check(Math.abs(L('VY')[h - 1] - 0.3) < 0.01 && L('VHP')[h - 1] > 95, 'landed on the pad after ' + f1(n / 30) + ' s: y ' + L('VY')[h - 1] + ', hp ' + f1(L('VHP')[h - 1]));
        // up again, out in the air, down under the parachute; the helicopter comes down by itself
        w.hold([32]); w.secs(9); w.hold([], [32]);
        const yj = L('VY')[h - 1];
        w.tap(70); w.frames(2);
        check(w.get('plCar') === 0 && w.get('plGnd') === 0 && w.get('plY') > 30, 'out in the air at ' + f1(yj) + ' m: ' + JSON.stringify(w.me()));
        w.secs(1);
        w.tap(32);
        check(w.get('plChute') === 1, 'the parachute');
        for (n = 0; n < 1500 && w.get('plGnd') === 0; n++) w.tick();
        w.secs(8);
        p = w.me();
        check(p.hp === 100 && p.gnd === 1, 'down unhurt: ' + JSON.stringify(p));
        check(L('VY')[h - 1] < 1, 'the helicopter has come down too: ' + f1(L('VY')[h - 1]));
        console.log('  heli: rose', f1(y1 - y0), 'm in 4 s; flew', f1(d), 'm in 5 s; jumped from', f1(yj), 'm');
    },
    // the helicopter taxi: three fares between the landing places
    async helijob() {
        const w = await game();
        const L = w.L;
        const h = C_X0 + 1;
        w.put(450, 96, 513.3, 0);
        w.set('hudT', 0); w.frames(2);
        check(String(w.get('tB1')).includes('헬기 택시'), 'the job is offered: ' + w.get('tB1'));
        w.tap(70); w.frames(2);
        check(w.get('msKind') === 7, 'taken: ' + w.get('msKind'));
        w.board(h);
        const LSX = L('LSX'), LSY = L('LSY'), LSZ = L('LSZ');
        const m0 = w.get('money');
        for (let leg = 0; leg < 6 && w.get('msKind') === 7; leg++) {
            const k = (w.get('msStage') === 1 ? w.get('hjA') : w.get('hjB')) - 1;
            // set down over the place, and let sink onto it
            L('IX')[h - 1] = LSX[k]; L('IZ')[h - 1] = LSZ[k]; L('VY')[h - 1] = LSY[k] + 3; L('VVX')[h - 1] = 0; L('VVZ')[h - 1] = 0;
            w.hold([16]); w.secs(3); w.hold([], [16]); w.secs(0.5);
        }
        check(w.get('msKind') === 0 && w.get('stJobs') === 1 && w.get('money') > m0 + 600, 'three fares: ' + (w.get('money') - m0) + ', jobs ' + w.get('stJobs') + ', kind ' + w.get('msKind'));
        console.log('  helijob: earned', w.get('money') - m0);
    },
    // the police shoot back at an armed man they are after (from three wanted levels on)
    async polfire() {
        const w = await game();
        const L = w.L;
        const c = 105;
        w.set('stShots', 1); w.set('offence', 12);
        w.secs(1);
        check(w.get('heat') === 4, 'wanted: ' + w.get('heat'));
        let hurt = 0;
        for (let i = 0; i < 300 && !hurt; i++) {
            // a police car stands twelve metres off, after him
            L('IX')[c - 1] = 404; L('IZ')[c - 1] = 478.5; L('VKD')[c - 1] = 2; L('VPU')[c - 1] = 1; L('IMS')[c - 1] = 7; L('VTY')[c - 1] = 4; L('VVX')[c - 1] = 0; L('VVZ')[c - 1] = 0; L('VSP')[c - 1] = 0;
            w.set('plX', 404); w.set('plZ', 490.5);
            w.tick();
            if (w.get('plHP') < 100) hurt = i;
        }
        check(hurt > 0, 'hit by the police after ' + f1(hurt / 30) + ' s: hp ' + f1(w.get('plHP')));
        console.log('  polfire: first hit after', f1(hurt / 30), 's');
    },
    // the shards: each is found by walking into it
    async gems() {
        const w = await game();
        const L = w.L;
        const n = w.get('nGem'), GX = L('GMX'), GY = L('GMY'), GZ = L('GMZ');
        const m0 = w.get('money');
        for (let k = 0; k < n; k++) { w.put(GX[k], GY[k], GZ[k], 0); w.frames(3); }
        check(w.get('gemN') === n && n >= 11, 'all ' + n + ' found: ' + w.get('gemN'));
        check(w.get('money') === m0 + 150 * n + 2000, 'paid: ' + (w.get('money') - m0));
        // the bed and the wardrobe
        w.put(401.4, 0.08, 536, 0);
        const h0 = w.get('todH');
        w.set('plHP', 30); w.set('useT', 0);
        w.tap(70); w.frames(2);
        check(w.get('plHP') === 100 && Math.abs(((w.get('todH') - h0 + 24) % 24) - 8) < 0.1, 'slept: hp ' + w.get('plHP') + ', hour ' + f1(h0) + ' -> ' + f1(w.get('todH')));
        w.put(410.1, 0.08, 535.5, 0);
        const st0 = L('IST')[133 + 24];
        w.set('useT', 0); w.tap(70); w.frames(2);
        check(L('IST')[133 + 24] !== st0, 'other clothes: ' + st0 + ' -> ' + L('IST')[133 + 24]);
        w.shot('p2_home');
        console.log('  gems:', n, 'shards');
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
