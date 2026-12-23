// The game played by a script, with the clock counting frames (a frame is a thirtieth of a second
// whatever it takes): the player walks, drives, takes every job, meets the police, the garage and
// the hospital; the traffic is watched for cars that leave the streets or stand for ever.
//   node test/play.mjs [file.ent] [--only name,name]
import path from 'node:path';
import { HERE, start, writePng } from './lib.mjs';

const argv = process.argv.slice(2);
const file = argv.find((a, i) => !a.startsWith('--') && (i === 0 || argv[i - 1] !== '--only')) || path.join(HERE, '..', 'out', 'city.ent');
const only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1].split(',') : null;
const PITCH = 96, NCAR = 133, NPED = 24;
let failed = 0;
const check = (ok, what) => { if (!ok) { failed++; console.log('  FAIL', what); } };

async function game() {
    const w = await start(file, { clock: 'frame' });
    w.set('lvFix', 6); w.set('tFix', 1); w.set('wxFix', 1);
    w.begin();
    w.frames(3);
    const L = (n) => w.list(n);
    Object.assign(w, {
        secs(s) { w.frames(Math.round(s * 30)); },
        /** The player (or the car he drives) put somewhere, standing still. */
        put(x, z, yawDeg) {
            const c = w.get('plCar');
            if (c > 0) {
                L('IX')[c - 1] = x; L('IZ')[c - 1] = z; L('VVX')[c - 1] = 0; L('VVZ')[c - 1] = 0; L('VSP')[c - 1] = 0;
                if (yawDeg !== undefined) { L('VYAW')[c - 1] = yawDeg; L('ICS')[c - 1] = Math.cos(yawDeg * Math.PI / 180); L('ISN')[c - 1] = Math.sin(yawDeg * Math.PI / 180); }
            } else { w.set('plX', x); w.set('plZ', z); w.set('plVX', 0); w.set('plVZ', 0); }
            w.set('tgX', x); w.set('tgZ', z);
            w.frames(2);
        },
        /** Into the car c: the player is set beside it and F is pressed. */
        board(c) {
            if (w.get('plCar') > 0) { w.tap(70); w.frames(2); }
            const x = L('IX')[c - 1], z = L('IZ')[c - 1], cs = L('ICS')[c - 1], sn = L('ISN')[c - 1];
            w.put(x + sn * 1.9, z - cs * 1.9);
            w.tap(70); w.frames(2);
            if (w.get('plCar') !== c) throw new Error('could not get into car ' + c + ' (in ' + w.get('plCar') + ')');
        },
        car(c) { return { x: L('IX')[c - 1], z: L('IZ')[c - 1], v: L('VSP')[c - 1], kind: L('VKD')[c - 1], type: L('VTY')[c - 1], hp: L('VHP')[c - 1] }; },
    });
    return w;
}

const tests = {
    async walk() {
        const w = await game();
        const p0 = w.player();
        w.set('yaw', 213.7);
        w.hold([87]); w.secs(1.3); w.hold([], [87]); w.secs(0.3);
        const p1 = w.player();
        check(Math.hypot(p1.x - p0.x, p1.z - p0.z) > 2, 'the player walks: ' + JSON.stringify([p0, p1]));
        w.set('hudT', 0); w.frames(2);
        check(String(w.get('tB1')).includes('F:'), 'the prompt to get in: ' + w.get('tB1'));
        w.tap(70); w.frames(2);
        check(w.get('plCar') === 1, 'in the car: ' + w.get('plCar'));
        // drives off: W for four seconds (from the middle of the lane: other cars stand at the kerb)
        w.put(398, 482.2, 0);
        w.hold([87]);
        let top = 0;
        for (let i = 0; i < 120; i++) { w.tick(); top = Math.max(top, w.car(1).v); }
        w.hold([], [87]);
        const c = { ...w.car(1), v: top };
        check(c.v > 12, 'the car pulls away: ' + c.v.toFixed(1) + ' m/s');
        check(Math.abs(c.z - 482.2) < 2.5 && c.x > 420, 'straight along the lane: ' + c.x.toFixed(1) + ', ' + c.z.toFixed(1));
        // brakes, gets out
        w.hold([83]); w.secs(3.5); w.hold([], [83]);
        w.hold([32]); w.secs(1); w.hold([], [32]);
        w.tap(70); w.frames(3);
        check(w.get('plCar') === 0, 'out of the car');
        // into a wall: he does not pass through it
        w.set('yaw', 90);
        w.hold([87, 16]); w.secs(6); w.hold([], [87, 16]);
        const p2 = w.player();
        check(p2.z < Math.round(p2.z / PITCH) * PITCH + PITCH - 13.5 || p2.z > 0, 'somewhere sensible ' + JSON.stringify(p2));
        console.log('  walk: car reached', c.v.toFixed(1), 'm/s; player ends at', p2.x.toFixed(1), p2.z.toFixed(1));
    },

    async steer() {
        // the car turns at a crossing and can be parked against a wall without passing through it
        const w = await game();
        w.board(1);
        w.put(430, 482.2, 0);
        w.hold([87]); w.secs(2.2);
        w.hold([68]); w.secs(1.6); w.hold([], [68]);
        w.secs(1.5); w.hold([], [87]);
        const c = w.car(1);
        const yaw = w.list('VYAW')[0];
        check(yaw > 40, 'the car turned right: ' + yaw.toFixed(0) + ' deg');
        // full speed at a building (the nearest wall south of the street)
        const PT = w.list('PT'), PA = w.list('PA'), PB = w.list('PB'), PC = w.list('PC'), PD = w.list('PD'), PE = w.list('PE');
        let wall = null;
        for (let p = 0; p < PT.length; p++) if (PT[p] === 1 && PC[p] === 0 && PD[p] > 8 && PE[p] > 490 && PE[p] < 500 && PB[p] - PA[p] > 12) { wall = { x: (PA[p] + PB[p]) / 2, z: PE[p] }; break; }
        w.put(wall.x, 482.2, 90);
        w.hold([87]); w.secs(5); w.hold([], [87]);
        const c2 = w.car(1);
        check(c2.z < wall.z, 'the wall stops the car: z ' + c2.z.toFixed(1) + ' before ' + wall.z);
        check(c2.hp < 100, 'and dents it: ' + c2.hp.toFixed(0));
        console.log('  steer: yaw', yaw.toFixed(0), '; after the wall z', c2.z.toFixed(1), 'hp', c2.hp.toFixed(0));
    },

    async traffic(wet = 0.22) {
        // two minutes of the town: the cars of the traffic keep to the streets and keep moving
        const w = await game();
        w.set('wet', wet); w.set('rain', wet > 0.9 ? 1 : 0); w.set('cloud', wet > 0.9 ? 1 : 0);
        const IX = w.list('IX'), IZ = w.list('IZ'), VKD = w.list('VKD'), VSP = w.list('VSP');
        const still = new Array(NCAR).fill(0);
        let off = 0, samples = 0, sumV = 0, n = 0, worstStill = 0, count = 0;
        for (let s = 0; s < 120; s++) {
            w.secs(1);
            count = 0;
            for (let c = 0; c < NCAR; c++) {
                if (VKD[c] !== 1 && VKD[c] !== 2) { still[c] = 0; continue; }
                count++;
                const ax = Math.abs(IX[c] - Math.round(IX[c] / PITCH) * PITCH), az = Math.abs(IZ[c] - Math.round(IZ[c] / PITCH) * PITCH);
                samples++;
                if (Math.min(ax, az) > 8.2) off++;
                sumV += Math.abs(VSP[c]); n++;
                still[c] = Math.abs(VSP[c]) < 0.3 ? still[c] + 1 : 0;
                worstStill = Math.max(worstStill, still[c]);
            }
        }
        const stuck = still.filter((x) => x > 40).length;
        console.log('  traffic' + (wet > 0.9 ? ' in the rain' : '') + ':', count, 'cars; off the road', (off / samples * 100).toFixed(2) + '%; mean speed', (sumV / n).toFixed(1), 'm/s; longest stand', worstStill, 's; standing over 40 s:', stuck);
        check(count >= 36, 'the traffic is there: ' + count);
        check(off / samples < 0.01, 'cars keep to the streets');
        check(sumV / n > 4, 'cars move');
        check(stuck <= 2, 'few cars stand for ever: ' + stuck);
        w.picture();
    },

    async trafficwet() { await tests.traffic(1); },

    async police() {
        const w = await game();
        w.board(1);
        w.set('offence', 7);
        w.secs(1);
        check(w.get('heat') === 3, 'heat 3: ' + w.get('heat'));
        let pursuers = 0, t = 0;
        // the player stays where he is: they come, and take him
        const money = w.get('money');
        for (t = 0; t < 90 && w.get('stBust') === 0; t++) {
            w.secs(1);
            const VKD = w.list('VKD'), VPU = w.list('VPU');
            let k = 0;
            for (let c = 0; c < NCAR; c++) if (VKD[c] === 2 && VPU[c] === 1) k++;
            pursuers = Math.max(pursuers, k);
        }
        check(pursuers >= 3, 'police cars after him: ' + pursuers);
        check(w.get('stBust') === 1, 'caught within 90 s (near ' + w.get('polNear').toFixed(0) + ' m)');
        check(w.get('money') < money && w.get('heat') === 0 && w.get('plCar') === 0, 'fined, set down, free: ' + JSON.stringify(w.player()));
        console.log('  police:', pursuers, 'pursuers; caught after', t, 's; money', money, '->', w.get('money'));
        // and away from them: far off, the heat goes
        w.board(1 + w.list('VKD').findIndex((k, c) => c > 0 && c < 64 && k === 0 && w.list('VTY')[c] < 8));
        w.set('offence', 3.5);
        w.secs(1);
        check(w.get('heat') === 2, 'heat 2: ' + w.get('heat'));
        const VKD = w.list('VKD');
        for (t = 0; t < 60 && w.get('heat') > 0; t++) {
            // (the police are kept away: every pursuer is put at the far end of the town)
            for (let c = 104; c < 110; c++) if (VKD[c] === 2) { w.list('IX')[c] = 900; w.list('IZ')[c] = 900; w.list('VVX')[c] = 0; w.list('VVZ')[c] = 0; }
            w.put(100, 100 - 2.2);
            w.secs(1);
        }
        check(w.get('heat') === 0, 'lost them in ' + t + ' s');
        console.log('  police: lost after', t, 's');
    },

    async jobs() {
        const w = await game();
        const JX = w.list('JX'), JZ = w.list('JZ');
        const m0 = w.get('money');
        // 1 parcels
        w.board(1);
        w.put(JX[0], JZ[0]); w.secs(0.5);
        check(w.get('msKind') === 1 && w.get('msStage') === 1, 'parcels taken: ' + w.get('msKind'));
        w.put(w.get('msTX'), w.get('msTZ')); w.secs(0.5);
        check(w.get('msStage') === 2, 'parcel loaded');
        w.put(w.get('msTX'), w.get('msTZ')); w.secs(0.5);
        check(w.get('msKind') === 0 && w.get('money') > m0, 'parcel delivered: ' + w.get('money'));
        console.log('  jobs: parcels paid', w.get('money') - m0, '-', w.get('tC1'), '/', w.get('tC2'));
        w.secs(4);
        // 2 taxi
        let m = w.get('money');
        w.tap(70); w.frames(2);
        w.put(JX[1], JZ[1]); w.secs(0.5);
        check(w.get('msKind') === 2 && w.get('msStage') === 0, 'taxi job taken: ' + w.get('msKind') + '/' + w.get('msStage'));
        w.board(NCAR - 1);
        w.secs(0.3);
        check(w.get('msStage') === 1, 'in the taxi, a fare waits: ' + w.get('msStage'));
        for (let n = 0; n < 4 && w.get('msKind') === 2; n++) {
            w.put(w.get('msTX'), w.get('msTZ')); w.secs(0.4);
            check(w.get('msStage') === 2, 'fare ' + (n + 1) + ' picked up');
            w.put(w.get('msTX'), w.get('msTZ')); w.secs(0.4);
        }
        check(w.get('msKind') === 0 && w.get('money') > m + 200, 'four fares: ' + (w.get('money') - m));
        console.log('  jobs: taxi paid', w.get('money') - m, '-', w.get('tC1'), '/', w.get('tC2'));
        w.secs(4);
        // 3 race
        m = w.get('money');
        w.put(JX[2], JZ[2]); w.secs(0.5);
        check(w.get('msKind') === 3, 'race taken');
        w.secs(3.6);
        check(w.get('msFreeze') <= 0, 'the race has started');
        for (let n = 0; n < 12 && w.get('msKind') === 3; n++) { w.put(w.get('msTX'), w.get('msTZ') - 2.2); w.secs(0.2); }
        check(w.get('msKind') === 0 && w.get('money') >= m + 200, 'race done: ' + (w.get('money') - m));
        console.log('  jobs: race paid', w.get('money') - m, '-', w.get('tC1'), '/', w.get('tC2'));
        w.secs(4);
        // 5 fetching a car
        m = w.get('money');
        w.put(JX[4], JZ[4]); w.secs(0.5);
        check(w.get('msKind') === 5, 'fetch taken');
        const target = w.car(NCAR);
        check(target.kind === 0, 'the car to fetch stands somewhere: ' + JSON.stringify(target));
        w.board(NCAR);
        w.secs(0.3);
        check(w.get('msStage') === 2, 'in it');
        w.put(JX[4], JZ[4]); w.secs(0.5);
        check(w.get('msKind') === 0 && w.get('money') > m, 'handed over: ' + (w.get('money') - m));
        check(w.get('plCar') === 0, 'and the player stands in the street');
        console.log('  jobs: fetching paid', w.get('money') - m, '-', w.get('tC1'), '/', w.get('tC2'), '; heat', w.get('heat'));
        w.set('offence', 0); w.set('heat', 0);
        w.secs(4);
        check(w.get('msKind') === 0, 'the job does not begin again where it ended');
        // 4 drawing the police off
        m = w.get('money');
        w.board(1 + w.list('VKD').findIndex((k, c) => c > 0 && c < 64 && k === 0 && w.list('VTY')[c] < 8));
        w.put(JX[3], JZ[3]); w.secs(0.5);
        check(w.get('msKind') === 4 && w.get('heat') === 3, 'bait: heat ' + w.get('heat'));
        const VKD = w.list('VKD');
        for (let t = 0; t < 80 && w.get('msKind') === 4; t++) {
            for (let c = 104; c < 110; c++) if (VKD[c] === 2) { w.list('IX')[c] = 900; w.list('IZ')[c] = 900; }
            w.put(100, 100 - 2.2);
            w.secs(1);
        }
        check(w.get('msKind') === 0 && w.get('money') > m, 'got away: ' + (w.get('money') - m));
        console.log('  jobs: bait paid', w.get('money') - m, '-', w.get('tC1'), '/', w.get('tC2'));
        // a job given up
        w.secs(4);
        w.put(JX[0], JZ[0]); w.secs(0.5);
        check(w.get('msKind') === 1, 'taken again');
        w.tap(8); w.frames(2);
        check(w.get('msKind') === 0, 'given up');
    },

    async garage() {
        const w = await game();
        w.board(1);
        w.list('VHP')[0] = 40;
        const m = w.get('money');
        w.put(w.list('JX')[5], w.list('JZ')[5]); w.secs(0.5);
        check(w.car(1).hp === 100 && w.get('money') === m - 160, 'repaired for 160: hp ' + w.car(1).hp + ', money ' + w.get('money'));
        // knocked out on foot
        w.tap(70); w.frames(2);
        w.set('plHP', -1);
        w.secs(0.3);
        const p = w.player();
        check(p.hp === 100 && Math.abs(p.x - 500) < 3 && Math.abs(p.z - 586.5) < 3, 'woke up at the hospital: ' + JSON.stringify(p));
        console.log('  garage, hospital: money', m, '->', w.get('money'));
    },

    async modes() {
        const w = await game();
        // the map, the help, the views, the hours of a day, rain
        w.tap(77); w.frames(2);
        check(w.get('gMode') === 2 && w.get('$SCREEN_W') === 960, 'the map shows');
        writePng(path.join(HERE, 'shots', 'map.png'), w.screen());
        w.tap(77); w.frames(3);
        check(w.get('gMode') === 1, 'back from the map');
        w.tap(72); w.frames(2);
        check(String(w.get('tipT')).includes('조작'), 'the help shows');
        w.tap(72); w.frames(2);
        check(w.get('tipT') === '' || w.get('tipT') === 0, 'the help is gone');
        w.board(1);
        for (let v = 0; v < 3; v++) { w.tap(86); w.secs(0.3); }
        w.set('tFix', 0);
        for (let h = 0; h < 24; h += 0.5) {
            w.set('todH', h); w.set('wet', (h % 3) / 3); w.set('cloud', (h % 2) / 2); w.set('rain', (h % 4) / 4);
            w.frames(3);
            const S = w.list('$SCREEN'), n = w.get('$SCREEN_W') * w.get('$SCREEN_H');
            let bad = 0;
            for (let i = 0; i < n; i++) if (!(S[i] >= 0 && S[i] <= 0xffffff && Number.isInteger(S[i]))) bad++;
            check(bad === 0, 'hour ' + h + ': ' + bad + ' pixels that are no colours');
        }
        console.log('  modes: ok');
    },

    async weather() {
        const w = await game();
        w.board(1);
        // clouds and rain at a key, a wet road, and fine again
        w.set('cloud', 0); w.set('rain', 0); w.set('wet', 0.2); w.set('wxFix', 0); w.set('wxS', 0); w.set('wxT', 500);
        w.tap(71); w.secs(45);
        check(w.get('rain') > 0.9 && w.get('cloud') > 0.9 && w.get('wet') > 0.5, 'it rains: ' + [w.get('rain'), w.get('cloud'), w.get('wet').toFixed(2)]);
        check(w.get('gripK') < 0.95, 'the road is slippery: ' + w.get('gripK'));
        w.set('lvFix', 20); w.frames(2); writePng(path.join(HERE, 'shots', 'play_rain.png'), w.screen()); w.set('lvFix', 6);
        w.tap(71); w.secs(50);
        check(w.get('rain') === 0 && w.get('cloud') < 0.1, 'it clears up: ' + [w.get('rain'), w.get('cloud')]);
        w.set('wxFix', 1);
        w.tap(84); w.frames(2);
        // the photo mode and back
        const yaw = w.get('yaw');
        w.tap(80); w.secs(0.5);
        check(w.get('gMode') === 3, 'photo mode');
        w.set('stMax', 1);
        for (let i = 0; i < 3000 && w.get('stPhase') < 4; i++) w.tick();
        check(w.get('stPhase') === 4 && w.get('$SCREEN_W') === 960, 'the photo is made: phase ' + w.get('stPhase') + ', ' + w.get('$SCREEN_W'));
        w.tap(80); w.secs(0.3);
        check(w.get('gMode') === 1 && w.get('$SCREEN_W') === 96, 'back in the game: ' + w.get('$SCREEN_W'));
        console.log('  weather, photo: ok');
    },
};

for (const [name, fn] of Object.entries(tests)) {
    if (only && !only.includes(name)) continue;
    console.log(name);
    const t0 = performance.now();
    try { await fn(); } catch (e) { failed++; console.log('  FAIL (stopped)', e.message); }
    console.log('  ' + ((performance.now() - t0) / 1000).toFixed(1) + ' s');
}
console.log(failed ? failed + ' FAILED' : 'all ok');
process.exit(failed ? 1 : 0);
