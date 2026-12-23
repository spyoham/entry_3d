// What v0.3 added, played by a script (the clock counts frames): the rifle with its glass and the
// drones' job, the floors of the houses, the beach, the roads.
//   node test/play4.mjs [file.ent] [--only name,name]
import path from 'node:path';
import { HERE, start, writePng } from './lib.mjs';

const argv = process.argv.slice(2);
const file = argv.find((a, i) => !a.startsWith('--') && (i === 0 || argv[i - 1] !== '--only')) || path.join(HERE, '..', 'out', 'city.ent');
const only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1].split(',') : null;
const NCAR = 133, NPED = 24, I_PLAYER = NCAR + NPED + 1, I_XT0 = I_PLAYER + 12;
const BULV = 820, G = 9.8, DEG = 180 / Math.PI;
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
        put(x, y, z, yaw) {
            w.set('plX', x); w.set('plY', y); w.set('plZ', z); w.set('plVX', 0); w.set('plVZ', 0); w.set('plVY', 0); w.set('plGnd', 1);
            w.set('tgX', x); w.set('tgZ', z);
            if (yaw !== undefined) w.set('yaw', yaw);
            w.frames(2);
        },
        me() { return { x: f2(w.get('plX')), y: f2(w.get('plY')), z: f2(w.get('plZ')), hp: f1(w.get('plHP')), car: w.get('plCar') }; },
        walk(secs, keys = [87]) { w.hold(keys); w.secs(secs); w.hold([], keys); w.secs(0.2); },
        use(kind, nth = 0) {
            const UK = L('UK'), UX = L('UX'), UY = L('UY'), UZ = L('UZ');
            let n = 0;
            for (let i = 0; i < UK.length; i++) if (UK[i] === kind && n++ === nth) return { i: i + 1, x: UX[i], y: UY[i], z: UZ[i] };
            return null;
        },
        at(u) { w.put(u.x, u.y, u.z); w.set('useT', 0); w.frames(2); if (w.get('useI') !== u.i) throw new Error('not at the place ' + u.i + ' but at ' + w.get('useI')); },
        shot(name, lv = 30) { w.set('lvFix', lv); w.frames(2); w.picture(); w.picture(); writePng(path.join(HERE, 'shots', name + '.png'), w.screen()); w.set('lvFix', 6); },
        /** The hairs so that a bullet from the eye meets (x, y, z): yaw and pitch (the fall on the way allowed for). */
        aimAt(x, y, z) {
            for (let i = 0; i < 3; i++) {
                const ex = w.get('eyeX'), ey = w.get('eyeY'), ez = w.get('eyeZ');
                const dh = Math.hypot(x - ex, z - ez), d = Math.hypot(dh, y - ey), t = d / BULV;
                w.set('yaw', Math.atan2(z - ez, x - ex) * DEG - w.get('swY'));
                w.set('pitch', Math.atan2(y - ey + 0.5 * G * t * t, dh) * DEG - w.get('swP'));
                w.tick();
            }
        },
    });
    return w;
}

const tests = {
    // the rifle: bought, looked through, fired at a car far off; its bullet takes time and falls
    async sniper() {
        const w = await game();
        const L = w.L;
        w.set('money', 5000);
        w.at(w.use(3));
        w.set('hudT', 0); w.frames(8);
        check(String(w.get('tB1')).includes('저격총'), 'the gun shop offers it: ' + w.get('tB1'));
        w.tap(53); w.frames(2);
        check(L('WOWN')[3] === 1 && w.get('money') === 2600 && w.get('wpn') === 4 && L('WAMMO')[3] === 10, 'bought: ' + JSON.stringify(L('WOWN')) + ', money ' + w.get('money') + ', rounds ' + L('WAMMO')[3]);
        // on the tower's roof, at its western wall
        w.put(439.2, 96, 500, 180);
        w.set('pitch', -8);
        const t0 = w.get('tanH');
        w.hold([81]); w.secs(1);
        check(w.get('scOn') === 1 && Math.abs(w.get('tanH') - 0.18) < 0.01 && L('IMS')[I_PLAYER - 1] === 0, 'through the glass: scOn ' + w.get('scOn') + ', tanH ' + f2(t0) + ' -> ' + f2(w.get('tanH')));
        w.tap(67); w.secs(0.6);
        check(Math.abs(w.get('tanH') - 0.072) < 0.004, 'C: ten times (tanH ' + w.get('tanH').toFixed(3) + ')');
        // the hairs wander; with the breath held they hardly do
        let a = 0, b = 0;
        for (let i = 0; i < 60; i++) { w.tick(); a = Math.max(a, Math.hypot(w.get('swY'), w.get('swP'))); }
        w.hold([81, 16]);
        for (let i = 0; i < 60; i++) { w.tick(); b = Math.max(b, Math.hypot(w.get('swY'), w.get('swP'))); }
        check(a > 0.12 && b < 0.05 && w.get('brT') < 2.2, 'the hairs wander ' + f2(a) + ' deg, with the breath held ' + f2(b) + ' (breath left ' + f1(w.get('brT')) + ' s)');
        // a car put far down the street to the west: the mark of the glass on it, a shot, and the wait
        const c = 3, cx = 150, cz = 482.2;
        const place = () => { L('IX')[c - 1] = cx; L('IZ')[c - 1] = cz; L('VVX')[c - 1] = 0; L('VVZ')[c - 1] = 0; L('VHP')[c - 1] = 100; L('VKD')[c - 1] = 0; if (!L('IMS')[c - 1]) L('IMS')[c - 1] = 5; };
        place(); w.frames(2); place();
        w.aimAt(cx, 0.7, cz);
        w.set('hudT', 0); w.frames(1); w.aimAt(cx, 0.7, cz);
        const dist = Math.hypot(cx - w.get('eyeX'), cz - w.get('eyeZ'), 0.7 - w.get('eyeY'));
        check(w.get('ipOk') === 1 && Math.abs(w.get('ipD') - dist) < 6, 'the mark lies on the car: ' + f1(w.get('ipD')) + ' m (the car is ' + f1(dist) + ' m off)');
        w.shot('p4_scope', 21);
        w.aimAt(cx, 0.7, cz);
        w.hold([81, 16, 69]); w.frames(2); w.hold([81, 16], [69]);
        check(L('WAMMO')[3] === 9 && L('BLT').some((t) => t > 0), 'fired: rounds ' + L('WAMMO')[3] + ', a bullet on its way ' + JSON.stringify(L('BLT').map(f1)));
        check(L('VHP')[c - 1] === 100, 'not there yet: ' + L('VHP')[c - 1]);
        let n = 0;
        while (L('BLT').some((t) => t > 0) && n < 90) { w.tick(); n++; }
        const fly = dist / BULV;
        check(L('VHP')[c - 1] < 40 && Math.abs(n / 30 - fly) < 0.12, 'struck after ' + f2(n / 30) + ' s (' + f1(dist) + ' m at 820 m/s: ' + f2(fly) + ' s): the car\'s engine ' + f1(L('VHP')[c - 1]));
        // without allowing for the fall the bullet comes down short: at a place on the road, the car gone
        L('IMS')[c - 1] = 0; w.secs(1.6);
        const gx = 150, gz = 478;
        for (let i = 0; i < 2; i++) {
            const ex = w.get('eyeX'), ey = w.get('eyeY'), ez = w.get('eyeZ');
            w.set('yaw', Math.atan2(gz - ez, gx - ex) * DEG - w.get('swY'));
            w.set('pitch', Math.atan2(0 - ey, Math.hypot(gx - ex, gz - ez)) * DEG - w.get('swP'));
            w.tick();
        }
        w.hold([81, 16, 69]); w.frames(2); w.hold([81, 16], [69]);
        n = 0;
        while (L('BLT').some((t) => t > 0) && n < 90) { w.tick(); n++; }
        const short = Math.hypot(gx - w.get('hfX'), gz - w.get('hfZ'));
        check(short > 1.2 && short < 4 && w.get('hfX') > gx, 'aimed straight at a place on the road the bullet comes down ' + f1(short) + ' m short (' + f2(0.5 * G * fly * fly) + ' m of fall)');
        w.hold([], [81, 16]);
        w.secs(0.5);
        check(w.get('scOn') === 0 && L('IMS')[I_PLAYER - 1] > 0, 'the glass put down: scOn ' + w.get('scOn'));
        console.log('  sniper: a car', f1(dist), 'm off struck after', f2(fly), 's; unallowed fall', f1(short), 'm short');
    },
    // the drones' job: six in sight of the roof's edges; each brought down by a bullet that leads it
    async drones() {
        const w = await game();
        const L = w.L;
        const u = w.use(14);
        check(!!u && Math.abs(u.y - 96) < 0.5, 'the board on the tower\'s roof: ' + JSON.stringify(u));
        w.at(u);
        w.set('hudT', 0); w.frames(8);
        check(String(w.get('tB1')).includes('저격'), 'the bottom line: ' + w.get('tB1'));
        w.tap(70); w.frames(3);
        check(w.get('msKind') === 8 && w.get('wpn') === 4 && L('WAMMO')[3] === 16 && w.get('snLend') === 1, 'the job: kind ' + w.get('msKind') + ', gun ' + w.get('wpn') + ', rounds ' + L('WAMMO')[3] + ', lent ' + w.get('snLend'));
        const DRX = L('DRX'), DRY = L('DRY'), DRZ = L('DRZ'), DRR = L('DRR'), DRS = L('DRS');
        const dists = [];
        for (let k = 0; k < 6; k++) {
            const i = I_XT0 + 8 + k;
            check(DRS[k] === 1 && L('IMS')[i] > 0, 'drone ' + (k + 1) + ' flies: ' + DRS[k]);
            dists.push(Math.round(Math.hypot(DRX[k] - 452, DRZ[k] - 508)));
            const onStreet = Math.min(Math.abs(DRX[k] - Math.round(DRX[k] / 96) * 96), Math.abs(DRZ[k] - Math.round(DRZ[k] / 96) * 96));
            check(onStreet < 0.01 && DRY[k] > 10, 'drone ' + (k + 1) + ' over a street: ' + f1(DRX[k]) + ', ' + f1(DRY[k]) + ', ' + f1(DRZ[k]));
        }
        check(Math.max(...dists) > 170, 'some are far: ' + dists.join(', ') + ' m');
        let shots = 0;
        for (let k = 0; k < 6; k++) {
            // to the roof's edge on its side
            const dx = DRX[k] - 452, dz = DRZ[k] - 508;
            let ex = 452, ez = 508;
            if (Math.abs(dx) > Math.abs(dz)) ex += dx > 0 ? 13.3 : -13.3; else ez += dz > 0 ? 13.3 : -13.3;
            w.put(ex, 96, ez);
            w.hold([81, 16]); w.secs(0.6);
            if (k === 0) { w.tap(67); w.secs(0.5); }
            const i = I_XT0 + 8 + k;
            let tries = 0;
            while (DRS[k] === 1 && tries < 3) {
                tries++;
                // where it will be when the bullet gets there: its round goes on (the angle from two places a frame apart)
                for (let it = 0; it < 4; it++) {
                    const x0 = L('IX')[i], z0 = L('IZ')[i];
                    w.tick();
                    const x1 = L('IX')[i], y1 = L('IY')[i], z1 = L('IZ')[i];
                    const a0 = Math.atan2(z0 - DRZ[k], x0 - DRX[k]), a1 = Math.atan2(z1 - DRZ[k], x1 - DRX[k]);
                    let da = a1 - a0; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
                    const d = Math.hypot(x1 - w.get('eyeX'), y1 - w.get('eyeY'), z1 - w.get('eyeZ'));
                    // (the shot leaves a frame after the hairs are set, and the bullet's first step is that frame's)
                    const a2 = a1 + da * (d / BULV * 30 + 2);
                    const tx = DRX[k] + Math.cos(a2) * DRR[k], tz = DRZ[k] + Math.sin(a2) * DRR[k];
                    const ex2 = w.get('eyeX'), ey2 = w.get('eyeY'), ez2 = w.get('eyeZ');
                    const dh = Math.hypot(tx - ex2, tz - ez2), t = Math.hypot(dh, y1 - ey2) / BULV;
                    w.set('yaw', Math.atan2(tz - ez2, tx - ex2) * DEG - w.get('swY'));
                    w.set('pitch', Math.atan2(y1 + 0.25 - ey2 + 0.5 * G * t * t, dh) * DEG - w.get('swP'));
                }
                if (k === 1 && tries === 1) w.shot('p4_drone', 21);
                w.set('fireT', 0);
                w.hold([81, 16, 69]); w.frames(1); w.hold([81, 16], [69]);
                shots++;
                let n = 0;
                while (L('BLT').some((t) => t > 0) && n < 60) { w.tick(); n++; }
                w.secs(0.2);
            }
            w.hold([], [81, 16]);
            w.secs(0.4);
            w.set('brT', 4);
        }
        const down = DRS.filter((s) => s !== 1).length;
        check(down === 6, down + ' of 6 drones brought down with ' + shots + ' shots');
        w.secs(5);
        check(w.get('msKind') === 0 && w.get('money') > 500 + 6 * 60 + 400 && w.get('snLend') === 0 && L('WOWN')[3] === 0 && w.get('wpn') === 0, 'paid and the rifle given back: money ' + w.get('money') + ', owns ' + JSON.stringify(L('WOWN')));
        console.log('  drones:', dists.join(', '), 'm off;', shots, 'shots; paid', w.get('money') - 500);
    },
    // the floors of the houses: the lift's menu, a floor made and unmade, the stairs up and down
    async floors() {
        const w = await game();
        const L = w.L;
        const nFB = L('FBH').length, FLH = 3.4;
        const FBH = L('FBH'), FBN0 = L('FBN0'), FBRY = L('FBRY'), FBS = L('FBS'), FBOX = L('FBOX'), FBOZ = L('FBOZ'), FBW = L('FBW'), FBD = L('FBD');
        const floorsOf = (b) => Math.max(0, 1 + Math.floor((FBH[b - 1] - 4.6) / FLH) - FBN0[b - 1] + 1);
        const lobby = (b) => { const UK = L('UK'), UA = L('UA'), UB = L('UB'), UX = L('UX'), UY = L('UY'), UZ = L('UZ'); for (let i = 0; i < UK.length; i++) if (UK[i] === 15 && UA[i] === b && UB[i] === 1) return { i: i + 1, x: UX[i], y: UY[i], z: UZ[i] }; return null; };
        // (u, v) of house b's frame on the map
        const pt = (b, u, v) => { const s = FBS[b - 1], x = FBOX[b - 1], z = FBOZ[b - 1]; return s === 1 ? [x + u, z + v] : s === 2 ? [x + u, z - v] : s === 3 ? [x + v, z + u] : [x - v, z + u]; };
        const goTo = (x, z, secs = 6) => {
            for (let k = 0; k < secs * 30; k++) {
                const dx = x - w.get('plX'), dz = z - w.get('plZ');
                if (Math.hypot(dx, dz) < 0.2) break;
                w.set('yaw', Math.atan2(dz, dx) * DEG);
                w.hold([87]); w.frames(1);
            }
            w.hold([], [87]); w.frames(3);
        };
        let all = 0, tall = 0, best = 1, roofs = 0, podium = 0;
        for (let b = 1; b <= nFB; b++) {
            const n = floorsOf(b);
            all += n; if (n > floorsOf(best)) best = b; if (n >= 10) tall++; if (FBRY[b - 1] > 0) roofs++; if (FBN0[b - 1] > 2) podium++;
        }
        check(nFB >= 25 && all > 300, nFB + ' houses with ' + all + ' floors');
        // the tallest: the menu
        const b = best, W = FBW[b - 1], D = FBD[b - 1], top = FBN0[b - 1] + floorsOf(b) - 1;
        const P = () => ({ PC: L('PC'), PD: L('PD') });
        const boxTop = FBH[b - 1], before = L('PD').slice();
        // (the house's box: what is put away while one is in it)
        let box = -1;
        w.at(lobby(b));
        w.tap(70); w.frames(3);
        check(w.get('lfOn') === 1 && w.get('lfSel') === 2, 'the menu opens: ' + w.get('lfOn') + ', stop ' + w.get('lfSel'));
        w.tap(87); w.frames(3); w.tap(68); w.frames(3);
        check(w.get('lfSel') === 8, 'W and D: stop ' + w.get('lfSel'));
        w.hold([87]); w.frames(20); w.hold([], [87]); w.frames(2);
        check(Math.abs(w.me().y - 0.08) < 0.1 && w.get('lfSel') === 9 && Math.hypot(w.me().x - lobby(b).x, w.me().z - lobby(b).z) < 0.05, 'he stands still at the menu (W held: one stop on): ' + w.get('lfSel'));
        w.tap(70); w.frames(6);
        const n1 = FBN0[b - 1] + 7, F1 = 4.8 + (n1 - 2) * FLH;
        check(w.get('flB') === b && w.get('flN') === n1 && Math.abs(w.me().y - F1) < 0.08 && w.get('lfOn') === 0, 'floor ' + w.get('flN') + ' at ' + w.me().y + ' m (looked for ' + n1 + ' at ' + f2(F1) + ')');
        box = before.findIndex((v, i) => v === boxTop && L('PD')[i] === -50);
        check(box >= 0 && w.get('nFH') >= 1 && w.get('dynN') > 40, 'the house is put away: ' + w.get('nFH') + ' boxes, ' + w.get('dynN') + ' new primitives, ' + w.get('nFC') + ' cells');
        // looking out of the window, and into the room
        let [x, z] = pt(b, W * 0.45, 3.2), [x2, z2] = pt(b, W * 0.45, 0);
        w.put(x, F1, z, Math.atan2(z2 - z, x2 - x) * DEG);
        w.set('pitch', -8); w.set('viewM', 0); w.frames(20);
        w.shot('p4_floor_window');
        [x, z] = pt(b, W * 0.3, 2.2); [x2, z2] = pt(b, W * 0.6, D);
        w.put(x, F1, z, Math.atan2(z2 - z, x2 - x) * DEG);
        w.set('pitch', -10); w.frames(20);
        w.shot('p4_floor_room');
        // he cannot walk out of it
        for (const a of [0, 90, 180, 270, 45, 135, 225, 315]) { w.set('yaw', a); w.hold([87, 16]); w.frames(50); w.hold([], [87, 16]); }
        w.frames(5);
        check(Math.abs(w.me().y - F1) < 0.05, 'he stays on the floor: ' + JSON.stringify(w.me()));
        // up the stairs, two floors
        const stairs = (dir) => {
            let q;
            if (dir > 0) q = [[W - 2.275, D - 4.6], [W - 2.275, D - 0.85], [W - 0.875, D - 0.85], [W - 0.875, D - 4.6]];
            else q = [[W - 0.875, D - 4.6], [W - 0.875, D - 0.85], [W - 2.275, D - 0.85], [W - 2.275, D - 4.6]];
            for (const [u, v] of q) { const [gx, gz] = pt(b, u, v); goTo(gx, gz); }
        };
        { const [gx, gz] = pt(b, W - 4, D - 4.6); w.put(gx, F1, gz); }
        stairs(1);
        check(w.get('flN') === n1 + 1 && Math.abs(w.me().y - F1 - FLH) < 0.05, 'a floor up: ' + w.get('flN') + ' at ' + w.me().y);
        { const [gx, gz] = pt(b, W - 1.6, D - 4.9), [hx, hz] = pt(b, W - 1.6, D); w.put(gx, F1 + FLH, gz, Math.atan2(hz - gz, hx - gx) * DEG); w.set('pitch', -6); w.frames(25); }
        w.shot('p4_stairs');
        { const [gx, gz] = pt(b, W - 0.875, D - 4.6); w.put(gx, F1 + FLH, gz); }
        stairs(1);
        check(w.get('flN') === n1 + 2 && Math.abs(w.me().y - F1 - 2 * FLH) < 0.05, 'two floors up: ' + w.get('flN') + ' at ' + w.me().y);
        stairs(-1); stairs(-1); stairs(-1);
        check(w.get('flN') === n1 - 1 && Math.abs(w.me().y - F1 + FLH) < 0.05, 'three floors down: ' + w.get('flN') + ' at ' + w.me().y);
        // out of the well into the room, and by the lift to the roof
        { const [gx, gz] = pt(b, W - 4, D - 4.6); goTo(gx, gz); }
        check(Math.abs(w.me().y - F1 + FLH) < 0.05, 'out of the stair well: ' + JSON.stringify(w.me()));
        const lift = () => { const UK = L('UK'), UY = L('UY'), UX = L('UX'), UZ = L('UZ'); for (let i = UK.length - 1; i >= 0; i--) if (UK[i] === 15 && UY[i] > 1 && Math.abs(UY[i] - w.get('flF')) < 0.1) return { i: i + 1, x: UX[i], y: UY[i], z: UZ[i] }; return null; };
        w.at(lift());
        w.tap(70); w.frames(3);
        for (let k = 0; k < 14; k++) { w.tap(68); w.frames(3); }
        w.tap(70); w.frames(6);
        check(w.get('flB') === 0 && Math.abs(w.me().y - FBRY[b - 1]) < 0.1 && P().PD[box] === boxTop && w.get('dynN') === 0, 'the roof at ' + w.me().y + ' m, the house back');
        // every house: its lowest and highest floor stand, nothing left behind
        let bad = 0, cells = 0, prims = 0, kinds = [0, 0, 0, 0, 0];
        for (let h = 1; h <= nFB; h++) {
            const n = floorsOf(h);
            if (n === 0) continue;
            for (const k of [2, 1 + n]) {
                w.at(lobby(h));
                w.tap(70); w.frames(3);
                w.set('lfSel', k); w.tap(70); w.frames(8);
                const fn = FBN0[h - 1] + k - 2, F = 4.8 + (fn - 2) * FLH, me = w.me();
                kinds[w.get('flKind')]++;
                cells = Math.max(cells, w.get('nFC')); prims = Math.max(prims, w.get('dynN'));
                if (!(w.get('flN') === fn && Math.abs(me.y - F) < 0.08 && w.get('nFH') >= 1 && w.get('nFC') <= 12 && w.get('dynN') < 120 && F + 3.2 <= FBH[h - 1] + 0.01)) { bad++; if (bad < 5) console.log('  house', h, 'stop', k, JSON.stringify(me), 'floor', w.get('flN'), 'hidden', w.get('nFH')); }
                w.set('flRob', 0);
            }
        }
        check(bad === 0, bad + ' floors do not stand');
        w.put(404, 0, 490.5); w.secs(1);
        check(w.get('flB') === 0, 'far from it the floor goes');
        console.log('  floors:', nFB, 'houses,', all, 'floors (', tall, 'with ten or more,', podium, 'towers on a base,', roofs, 'roofs ); the tallest', floorsOf(best), 'floors; a floor is at most', prims, 'primitives in', cells, 'cells; offices/flats/eating/works', kinds.slice(1).join('/'));
    },
    // the streets: their classes, the kerbs to park at, the bridges' humps, the road over the canal, the traffic on all of it
    async roads() {
        const w = await game();
        const L = w.L;
        const NPARK = 64, NTRAF = 40, T0 = NPARK;
        const IX = () => L('IX'), IZ = () => L('IZ');
        // the parked cars: none in a lane, on a bridge or on the ramps; farther out on a boulevard
        const LCX = L('LCX'), LCZ = L('LCZ');
        let bad = 0, wide = 0;
        for (let c = 2; c <= NPARK; c++) {
            const x = IX()[c - 1], z = IZ()[c - 1];
            const kx = Math.round(x / 96), kz = Math.round(z / 96), dx = Math.abs(x - kx * 96), dz = Math.abs(z - kz * 96);
            const onX = dx < dz;   // beside a street x = const
            const cl = onX ? LCX[kx] : LCZ[kz], off = onX ? dx : dz;
            if (cl === 2 || (onX && z > 296 && z < 376) || (onX && kx === 7 && z > 194 && z < 478)) bad++;
            if (cl === 1) { wide++; if (off < 8) bad++; } else if (off > 7.6) bad++;
        }
        check(bad === 0 && wide >= 3, bad + ' parked cars in a wrong place; ' + wide + ' at a boulevard');
        // the player's car over a bridge's hump
        const drive = (x, z, yaw, secs, keys = [87]) => {
            const c = 1;
            L('IX')[c - 1] = x; L('IZ')[c - 1] = z; L('VYAW')[c - 1] = yaw; L('ICS')[c - 1] = Math.cos(yaw / DEG); L('ISN')[c - 1] = Math.sin(yaw / DEG);
            L('VVX')[c - 1] = 0; L('VVZ')[c - 1] = 0; L('VSP')[c - 1] = 0; L('VY')[c - 1] = 0; L('VHP')[c - 1] = 100;
            let top = 0, n = 0, xs = [];
            w.hold(keys);
            for (let k = 0; k < secs * 30; k++) { w.frames(1); const y = L('VY')[c - 1]; top = Math.max(top, y); xs.push(L('IX')[c - 1]); }
            w.hold([], keys); w.frames(2);
            return { top, y: L('VY')[c - 1], x: L('IX')[c - 1], z: L('IZ')[c - 1], xs };
        };
        // (into his own car first)
        w.put(399.5, 0, 488.5); w.tap(70); w.frames(20);
        check(w.get('plCar') === 1, 'in the car: ' + w.get('plCar'));
        let r = drive(386.2, 280, 90, 9);
        check(r.top > 1.75 && r.top < 2.4 && Math.abs(r.y) < 0.04 && r.z > 380, 'over the hump: top ' + f2(r.top) + ', then ' + f2(r.y) + ' at z ' + f1(r.z));
        // up the road over the canal and down again
        r = drive(669.8, 198, 90, 16);
        check(r.top > 6.15 && r.top < 7.2 && Math.abs(r.y) < 0.04 && r.z > 470 && Math.max(...r.xs) < 680 && Math.min(...r.xs) > 664, 'over the canal: top ' + f2(r.top) + ', then ' + f2(r.y) + ' at z ' + f1(r.z) + ', x ' + f1(Math.min(...r.xs)) + '..' + f1(Math.max(...r.xs)));
        // under it along the street z = 288: on the ground all the way
        r = drive(640, 290.2, 0, 7);
        check(r.top < 0.05 && r.x > 700, 'under it: top ' + f2(r.top) + ', x ' + f1(r.x));
        // against its side wall from the top: he stays up
        r = drive(672, 330, 0, 3);
        r = drive(672, 330, 0, 3);
        const fell = L('VY')[0];
        L('VY')[0] = 6.2; w.frames(1);
        r = (() => { L('IX')[0] = 672; L('IZ')[0] = 330; L('VY')[0] = 6.2; L('VYAW')[0] = 0; L('ICS')[0] = 1; L('ISN')[0] = 0; L('VVX')[0] = 0; L('VVZ')[0] = 0; w.hold([87]); w.secs(3); w.hold([], [87]); w.frames(2); return { y: L('VY')[0], x: L('IX')[0] }; })();
        check(Math.abs(r.y - 6.2) < 0.03 && r.x < 680, 'the wall holds him on it: y ' + f2(r.y) + ', x ' + f1(r.x));
        // out of the car on the road over the canal: he stands on it
        w.tap(70); w.frames(20);
        check(w.get('plCar') === 0 && Math.abs(w.me().y - 6.2) < 0.05, 'on foot up there: ' + JSON.stringify(w.me()));
        // the traffic for three minutes, seen from the pavement by the ramp
        w.put(690, 0, 236);
        const seen = { fly: new Set(), hump: new Set(), outer: new Set(), lanes: new Set() };
        let hurt = 0, fastB = 0, slowL = 0, nB = 0, nL = 0, off = 0;
        const hp0 = [...L('VHP')];
        const VKD = L('VKD'), VY = L('VY'), VDR = L('VDR'), VNI = L('VNI'), VNJ = L('VNJ'), VSP = L('VSP'), VLN = L('VLN'), VMD = L('VMD');
        for (let t = 0; t < 180 * 30; t++) {
            w.frames(1);
            if (t % 6) continue;
            const X = IX(), Z = IZ();
            for (let c = T0 + 1; c <= T0 + NTRAF; c++) {
                if (VKD[c - 1] !== 1) continue;
                const x = X[c - 1], z = Z[c - 1], y = VY[c - 1];
                if (y > 6) seen.fly.add(c);
                if (y > 1.7 && y < 2) seen.hump.add(c);
                const d = VDR[c - 1], cl = d % 2 === 0 ? LCZ[VNJ[c - 1]] : LCX[VNI[c - 1]];
                const lat = d % 2 === 0 ? Math.abs(z - VNJ[c - 1] * 96) : Math.abs(x - VNI[c - 1] * 96);
                const s = d % 2 === 0 ? Math.abs(x - VNI[c - 1] * 96) : Math.abs(z - VNJ[c - 1] * 96);
                if (s > 25 && s < 75) {
                    if (cl === 1) { nB++; fastB += VSP[c - 1]; if (Math.abs(lat - 5.5) < 0.6) seen.outer.add(c); }
                    if (cl === 2) { nL++; slowL += VSP[c - 1]; }
                    // (on the roadway of its street)
                    const hw = cl === 1 ? 10.4 : cl === 2 ? 5.2 : 8;
                    if (lat > hw - 0.9) off++;
                }
            }
        }
        const hpNow = L('VHP');
        for (let c = T0 + 1; c <= T0 + NTRAF; c++) if (VKD[c - 1] === 1 && hpNow[c - 1] < hp0[c - 1] - 8) hurt++;
        check(seen.fly.size >= 2 && seen.hump.size >= 2 && seen.outer.size >= 2, 'the traffic: ' + seen.fly.size + ' cars over the canal, ' + seen.hump.size + ' over a hump, ' + seen.outer.size + ' in a boulevard\'s outer lane');
        check(hurt === 0 && off < 30, hurt + ' cars of the traffic knocked hard in three minutes; ' + off + ' sightings off the roadway');
        check(nB > 20 && nL > 5 && fastB / nB > slowL / nL + 2, 'speeds: boulevard ' + f1(fastB / Math.max(nB, 1)) + ' m/s, lane ' + f1(slowL / Math.max(nL, 1)) + ' m/s');
        console.log('  roads: over the canal', seen.fly.size, 'cars, over a hump', seen.hump.size, ', in an outer lane', seen.outer.size, '; knocked', hurt, '; boulevard', f1(fastB / Math.max(nB, 1)), 'm/s, lane', f1(slowL / Math.max(nL, 1)), 'm/s');
        // swimming on under a bridge
        w.put(330, -1.25, 328, 0);
        w.set('plSw', 1); w.frames(5);
        w.hold([87, 16]); w.secs(30); w.hold([], [87, 16]); w.frames(3);
        check(w.me().x > 395 && w.me().y < -1, 'swum under the bridge: ' + JSON.stringify(w.me()));
    },

    // the beach: sand to the water's edge, wading, swimming, the pier, a raft, an ice, no cars
    async beach() {
        const w = await game();
        const L = w.L;
        const U_ICE = 16, NPARK = 64, NTRAF = 40;
        const BTY = L('BTY');
        check(BTY.slice(153, 163).join('') === '0088888800', 'the blocks of the south row: ' + BTY.slice(153, 163).join(''));
        // what was put there
        const PT = L('PT'), PA = L('PA'), PB = L('PB'), PC = L('PC'), PD = L('PD'), PE = L('PE'), PF = L('PF');
        let nb = 0;
        for (let p = 0; p < PT.length; p++) {
            const zc = PT[p] === 1 || PT[p] >= 4 ? (PE[p] + PF[p]) / 2 : PT[p] === 2 ? PC[p] : PB[p];
            const xc = PT[p] === 1 || PT[p] >= 4 ? (PA[p] + PB[p]) / 2 : PA[p];
            if (zc > 876 && xc > 204 && xc < 756) nb++;
        }
        const IMS = L('IMS'), IZ = L('IZ'), IX = L('IX');
        let palms = 0, lying = 0;
        for (let i = I_XT0 + 22 + 80; i < IMS.length; i++) { if (IMS[i] === 27) palms++; if (IMS[i] === 14 && IZ[i] > 884) lying++; }
        check(nb > 500 && palms >= 20 && lying >= 8 && w.use(U_ICE, 3), nb + ' primitives on the beach, ' + palms + ' palms, ' + lying + ' people lying, huts ' + (w.use(U_ICE, 3) ? 4 : '?'));
        console.log('  beach:', nb, 'primitives,', palms, 'palms,', lying, 'people on the beds');
        // from the planks down into the sea: dry, then wading deeper and slower, then swimming
        w.put(440, 0, 880, 90);
        w.hold([87, 16]);
        let dry = 0, wade = 0, swim = 0, zWade = 0, zSwim = 0, prev = 0, mono = true, vDry = 0, vWade = 0;
        for (let k = 0; k < 30 * 30; k++) {
            const z0 = w.get('plZ');
            w.frames(1);
            const m = w.me(), v = (w.get('plZ') - z0) * 30;
            if (w.get('plSw') === 1) { if (!swim) zSwim = m.z; swim++; }
            else if (m.y < -0.05) { if (!wade) zWade = m.z; wade++; if (m.y > prev + 0.02) mono = false; if (m.y < -0.9) vWade = v; }
            else { dry++; if (m.z > 900 && m.z < 920) vDry = v; }
            prev = m.y;
            if (m.z > 956) break;
        }
        w.hold([], [87, 16]); w.frames(3);
        const sh = 934 + 4 * Math.sin(440 * 0.8 / DEG) + 2 * Math.sin((440 * 2.3 + 40) / DEG);
        check(dry > 100 && wade > 60 && swim > 30 && mono, 'into the sea: dry ' + dry + ', wading ' + wade + ', swimming ' + swim + ' frames; deeper all the way ' + mono);
        check(Math.abs(zWade - sh - 1.6) < 1.2 && Math.abs(zSwim - sh - 15.7) < 1.2, 'wading from z ' + f1(zWade) + ', swimming from z ' + f1(zSwim) + ' (the edge at ' + f1(sh) + ')');
        check(vDry > 6 && vWade < 4.2 && vWade > 2, 'running ' + f1(vDry) + ' m/s on the sand, ' + f1(vWade) + ' m/s up to the chest');
        check(Math.abs(w.me().y + 1.25) < 0.01 && w.me().z > 950, 'swimming out there: ' + JSON.stringify(w.me()));
        // back out of the water
        w.set('yaw', -90); w.walk(14, [87, 16]);
        check(w.me().y === 0 && w.me().z < 925 && w.get('plSw') === 0, 'back on the sand: ' + JSON.stringify(w.me()));
        // onto a raft out of the water
        w.put(352, -1.25, 944, 90); w.set('plSw', 1); w.frames(3);
        w.walk(4);
        check(Math.abs(w.me().y - 0.35) < 0.01 && w.me().z > 949, 'on the raft: ' + JSON.stringify(w.me()));
        // up the pier to the light; under it on the sand
        w.put(480, 0, 881, 90); w.walk(13, [87, 16]);
        check(Math.abs(w.me().y - 2.4) < 0.01 && w.me().z > 949.5 && w.me().z < 952, 'on the pier, at the light: ' + JSON.stringify(w.me()));
        w.put(470, 0, 912, 0); w.walk(4, [87, 16]);
        check(w.me().x > 488 && w.me().y === 0, 'under the pier: ' + JSON.stringify(w.me()));
        // an ice at a hut
        w.set('money', 100); w.set('plHP', 50);
        const u = w.use(U_ICE, 1);
        w.at(u); w.tap(70); w.frames(4);
        check(w.get('money') === 80 && w.get('plHP') > 70 && w.get('stIce') === 1, 'an ice: money ' + w.get('money') + ', health ' + f1(w.get('plHP')));
        // the sea wall is still there on either side
        w.put(120, 0, 955, 90); w.walk(3, [87, 16]);
        check(w.me().z < 959.5 && w.me().y === 0, 'the wall west of the beach holds: ' + JSON.stringify(w.me()));
        // a car driven into the sea
        w.put(399.5, 0, 488.5); w.tap(70); w.frames(20);
        check(w.get('plCar') === 1, 'in the car: ' + w.get('plCar'));
        L('IX')[0] = 430; L('IZ')[0] = 900; L('VYAW')[0] = 90; L('ICS')[0] = 0; L('ISN')[0] = 1; L('VVX')[0] = 0; L('VVZ')[0] = 0; L('VSP')[0] = 0; L('VY')[0] = 0; L('VHP')[0] = 100;
        w.hold([87]); w.secs(9); w.hold([], [87]); w.frames(3);
        check(L('VHP')[0] === 0 && L('VY')[0] < -0.7 && L('IZ')[0] > 940, 'the car in the sea: health ' + L('VHP')[0] + ', y ' + f2(L('VY')[0]) + ', z ' + f1(L('IZ')[0]));
        w.tap(70); w.frames(20);
        check(w.get('plCar') === 0, 'out of it: ' + JSON.stringify(w.me()));
        // three minutes: no car of the traffic, nobody walking, south of the coast road's kerb
        const VKD = L('VKD');
        let carsOn = 0, pedsOn = 0, coast = new Set();
        w.put(480, 0, 870);
        for (let k = 0; k < 180; k++) {
            w.secs(1);
            const X = L('IX'), Z = L('IZ');
            for (let c = NPARK + 1; c <= NPARK + NTRAF; c++) {
                if (VKD[c - 1] !== 1) continue;
                if (Z[c - 1] > 875.5 && X[c - 1] > 204 && X[c - 1] < 756) carsOn++;
                if (Math.abs(Z[c - 1] - 864) < 10 && X[c - 1] > 204 && X[c - 1] < 756) coast.add(c);
            }
            for (let i = NCAR + 1; i <= NCAR + NPED; i++) if (Z[i - 1] > 877 && X[i - 1] > 204 && X[i - 1] < 756) pedsOn++;
        }
        check(carsOn === 0 && pedsOn === 0 && coast.size >= 3, carsOn + ' sightings of cars and ' + pedsOn + ' of walkers on the beach; ' + coast.size + ' cars along the coast road');
        // pictures
        w.put(452, 0, 888, 60); w.set('pitch', -6);
        w.shot('p4_beach');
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
