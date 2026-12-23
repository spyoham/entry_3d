// What v0.5 added, played by a script (the clock counts frames): the map with its target and the way there,
// the god mode, the faster flight.
//   node test/play5.mjs [file.ent] [--only name,name] [--pics]      (--pics: pictures to test/shots)
import path from 'node:path';
import { HERE, start, writePng } from './lib.mjs';

const argv = process.argv.slice(2);
const file = argv.find((a, i) => !a.startsWith('--') && (i === 0 || argv[i - 1] !== '--only')) || path.join(HERE, '..', 'out', 'city.ent');
const only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1].split(',') : null;
const pics = argv.includes('--pics');
const NCAR = 133, NPED = 24, NPR = 40, I_PLAYER = NCAR + NPED + 1, I_XT0 = I_PLAYER + 12, I_PR0 = I_XT0 + 22, WORLD = 2304, GW = 288, CS = 8;
let failed = 0;
const check = (ok, what) => { if (!ok) { failed++; console.log('  FAIL', what); } };
const f1 = (v) => Math.round(v * 10) / 10;

async function game() {
    const w = await start(file, { clock: 'frame' });
    w.set('lvFix', 6); w.set('tFix', 1); w.set('wxFix', 1);
    w.begin();
    w.frames(3);
    const L = (n) => w.list(n);
    Object.assign(w, {
        L,
        secs(s) { w.frames(Math.round(s * 30)); },
        put(x, y, z, yaw = 0) {
            for (const [k, v] of Object.entries({ plX: x, plY: y, plZ: z, plVX: 0, plVZ: 0, plVY: 0, plGnd: 1, tgX: x, tgZ: z, yaw, pitch: 0 })) w.set(k, v);
            w.frames(2);
        },
        /** The mouse over the map at a place of the world. */
        over(x, z) { const s = w.get('mpS'); w.vm.mouse.x = ((x - w.get('mpX')) / s) / 2; w.vm.mouse.y = -((z - w.get('mpZ')) / s) / 2; },
        click(x, z) { w.over(x, z); w.one(); w.vm.mouse.down = true; w.one(); w.one(); w.vm.mouse.down = false; w.one(); w.one(); },
        /** Until every pixel of the map has had its ray. */
        done() { let n = 0; while (w.get('mpR') < 540 && n < 4000) { w.one(); n++; } return n; },
        shot(name, lv = 40) { if (!pics) return; if (w.get('gMode') === 1) { w.set('lvFix', lv); w.frames(2); w.picture(); } writePng(path.join(HERE, 'shots', name + '.png'), w.screen()); w.set('lvFix', 6); },
        /** Into the first vehicle of a type that stands about. */
        drive(type) {
            const c = L('VTY').findIndex((t, i) => t === type && L('VKD')[i] === 0 && L('IMS')[i] > 0);
            if (c < 0) throw new Error('no vehicle of type ' + type);
            w.put(L('IX')[c] + L('ISN')[c] * 1.9, L('VY')[c], L('IZ')[c] - L('ICS')[c] * 1.9);
            w.tap(70); w.frames(3);
            if (w.get('plCar') !== c + 1) throw new Error('did not get into ' + (c + 1) + ' but ' + w.get('plCar'));
            return c;
        },
    });
    return w;
}

const tests = {
    // nearer, farther, moved; what is seen stays where it was
    async zoom() {
        const w = await game();
        w.set('$M_LOCK', 1); w.one();
        w.tap(77);
        check(w.get('gMode') === 2, 'M opens the map');
        check(w.get('$M_LOCK') === 0, 'the mouse is let go');
        check(w.get('$SCREEN_W') === 960 && w.get('$SCREEN_H') === 540, 'the map is 960 x 540');
        w.done(); w.shot('v05_map_all');
        const s0 = w.get('mpS');
        w.over(420, 520); w.one();
        for (let i = 0; i < 6; i++) { w.set('$SCROLL_Y', 1); w.one(); }
        const s1 = w.get('mpS');
        check(Math.abs(s0 / s1 - 1.25 ** 6) < 0.01, `six notches make it ${f1(s0 / s1)} times as large`);
        const mx = w.vm.mouse.x * 2, my = -w.vm.mouse.y * 2;
        const at = [w.get('mpX') + mx * s1, w.get('mpZ') + my * s1];
        check(Math.hypot(at[0] - 420, at[1] - 520) < 3 * s0, `the place under the mouse stays: ${at.map(f1)}`);
        const n = w.done(); w.shot('v05_map_near');
        // a drag: the picture moves with the hand, and what was found is kept
        const S = w.list('MPL'), before = S[270 * 1024 + 480], x0 = w.get('mpX');
        w.vm.mouse.x = 0; w.vm.mouse.y = 0; w.one(); w.vm.mouse.down = true; w.one(); w.vm.mouse.x = 30; w.one(); w.one();
        check(S[270 * 1024 + 480 + 60] === before, 'the picture has moved 60 pixels');
        w.vm.mouse.down = false; w.one(); w.one();
        check(Math.abs(x0 - w.get('mpX') - 60 * s1) < 0.01, 'dragged by 60 pixels');
        check(w.get('tgO') === 0, 'a drag sets no target');
        w.hold([68]); w.frames(5); w.hold([], [68]); check(w.get('mpX') > x0, 'D moves it to the right');
        w.hold([69]); w.frames(70); w.hold([], [69]); check(Math.abs(w.get('mpS') - 0.1) < 0.001, 'E goes near, down to 0.1 m a pixel');
        w.hold([81]); w.frames(100); w.hold([], [81]); check(Math.abs(w.get('mpS') - 4.4) < 0.001, 'Q goes far, up to all of it');
        w.tap(32); check(Math.abs(w.get('mpX') - w.get('tgX')) < 3, 'Space: to where he is');
        w.over(1900, 500); w.secs(0.4); const t1 = w.get('tB1');
        check(/공항  /.test(t1), 'it says what is there: ' + t1);
        w.tap(77);
        check(w.get('gMode') === 1 && w.get('$M_LOCK') === 1, 'M closes it, the page has the mouse again');
        return `${n} frames of rays; "${t1.trim()}"`;
    },
    // a target; the way there keeps to the road; it is reached; it is taken away
    async target() {
        const w = await game(), L = w.L, out = [];
        const road = (x, z) => { let n = 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) n += L('NVR')[(Math.floor(z / CS) + j) * GW + Math.floor(x / CS) + i]; return n; };
        for (const [name, x, z] of [['the airport', 1700, 480], ['the island', 610, 1640], ['the mountain', 1796, 1650], ['the race track', 1300, 1900], ['the square', 528, 430]]) {
            w.tap(77); w.set('mpS', 4.4); w.set('mpX', WORLD / 2); w.set('mpZ', WORLD / 2); w.one();
            w.click(x, z);
            check(w.get('tgO') === 1 && Math.hypot(w.get('tgtX') - x, w.get('tgtZ') - z) < 5, `${name}: the target is where the click was`);
            const n = w.get('nNv'), len = w.get('nvLen'), direct = Math.hypot(x - w.get('tgX'), z - w.get('tgZ'));
            check(n > 5 && len > direct * 0.95 && len < direct * 3.5, `${name}: a way of ${Math.round(len)} m (straight ${Math.round(direct)}), ${n} points`);
            let off = 0; for (let i = 2; i < n - 2; i++) if (road(L('NVX')[i], L('NVZ')[i]) === 0) off++;
            check(off === 0, `${name}: ${off} points off the road`);
            if (name === 'the island') { w.done(); w.shot('v05_map_way'); }
            w.tap(77);
            out.push(`${name} ${Math.round(len)} m`);
        }
        w.secs(0.5); w.shot('v05_way');
        check(/목표/.test(w.get('tD')), 'how far it is stands on the picture: ' + w.get('tD'));
        check(L('IMS')[I_PLAYER + 12 - 1] > 0, 'a column of light stands there');
        w.put(528, 0, 424); w.secs(0.3);
        check(w.get('tgO') === 0 && w.get('nNv') === 0, 'reached, it is gone');
        w.tap(77); w.set('mpS', 2); w.set('mpX', 500); w.set('mpZ', 500); w.one();
        w.click(600, 600); check(w.get('tgO') === 1, 'set anew'); w.click(600, 600); check(w.get('tgO') === 0, 'a click on it takes it away');
        return out.join(', ');
    },
    // god: nothing hurts, nobody comes, he flies, strikes, lifts and throws
    async god() {
        const w = await game(), L = w.L;
        w.set('$M_LOCK', 1);
        w.tap(79); check(w.get('god') === 1, 'O');
        w.put(528, 0, 470, -90);
        // off the ground and up
        w.tap(32); w.vm.keyDown(32); w.frames(30); w.vm.keyUp(32); w.frames(2);
        check(w.get('gFly') === 1 && w.get('plY') > 12, `he flies, ${f1(w.get('plY'))} m up`);
        const y0 = w.get('plY'); w.secs(1); check(Math.abs(w.get('plY') - y0) < 8, 'he stays up'); w.shot('v05_god_hover');
        // how fast
        const run = (keys) => { w.put(300, 60, 860, 0); w.set('gFly', 1); w.hold(keys); w.secs(1.5); const x = w.get('plX'); w.secs(1); const v = w.get('plX') - x; w.shot('v05_god_fly' + keys.length); w.hold([], keys); w.secs(1); return v; };
        const v1 = run([87]), v2 = run([87, 16]);
        check(v1 > 38 && v1 < 46, `42 m/s: ${f1(v1)}`); check(v2 > 170 && v2 < 200, `190 m/s with Shift: ${f1(v2)}`);
        // against a house: not through it
        w.put(528, 30, 470, -90); w.set('gFly', 1); w.hold([87, 16]); w.secs(3); w.hold([], [87, 16]);
        check(Number.isFinite(w.get('plX')), 'still somewhere');
        // down again
        w.put(528, 14, 470, 0); w.set('gFly', 1); w.hold([67]); w.secs(2); w.hold([], [67]); w.secs(0.5);
        check(w.get('gFly') === 0 && w.get('plGnd') === 1 && w.get('plY') < 3 && w.get('plHP') === 100, `on his feet at ${f1(w.get('plY'))} m, ${w.get('plHP')}`);
        // lightning at the road before him
        const b0 = w.get('stBoom'); w.put(528, 0, 482, 0); w.set('pitch', -14); w.set('wpn', 0);
        w.hold([69]); w.frames(8); w.shot('v05_god_bolt'); w.secs(1.2); w.hold([], [69]);
        check(w.get('stBoom') - b0 >= 3, `${w.get('stBoom') - b0} strikes`); check(w.get('plHP') === 100 && w.get('heat') === 0 && w.get('plRag') === 0, 'unhurt, unsought, on his feet');
        // a car lifted and thrown
        w.put(300, 0, 482, 0); w.secs(1);
        const c = L('VTY').findIndex((t, i) => i < 40 && t <= 5 && L('VKD')[i] === 0 && L('IMS')[i] > 0);
        const cx = L('IX')[c], cz = L('IZ')[c]; w.put(cx - 12, L('VY')[c], cz, 0); w.set('pitch', -6);
        for (let i = 0; i < 6; i++) { const e = [w.get('eyeX'), w.get('eyeY'), w.get('eyeZ')]; w.set('yaw', Math.atan2(cz - e[2], cx - e[0]) * 180 / Math.PI); w.set('pitch', Math.atan2(L('IY')[c] + 0.6 - e[1], Math.hypot(cz - e[2], cx - e[0])) * 180 / Math.PI); w.one(); }
        w.hold([81]); w.secs(0.5); const held = w.get('gHold'); check(held === c + 1, `he holds car ${held} (looked at ${c + 1})`);
        for (let i = 0; i < 40; i++) { w.set('pitch', Math.min(20, w.get('pitch') + 1)); w.tick(); }
        const up = L('IY')[c]; w.shot('v05_god_lift'); check(up > 2, `it hangs ${f1(up)} m up`);
        w.hold([], [81]); w.secs(0.1); const v = Math.hypot(L('VVX')[c], L('VVY')[c], L('VVZ')[c]); check(w.get('gHold') === 0 && v > 15, `thrown at ${f1(v)} m/s`);
        w.secs(3);
        // a shock wave
        w.put(528, 0, 486, 0); w.secs(1); w.tap(73); const awake = L('BON').slice(0, NCAR).filter((x) => x === 1).length; w.secs(1);
        check(w.get('plHP') === 100 && w.get('plRag') === 0, 'the wave leaves him standing');
        // slow time: the world at a quarter, he not
        w.tap(74); const g0 = w.get('gT'); w.put(200, 0, 482.2, 0); w.hold([87]); w.secs(1); const x1 = w.get('plX'); w.secs(1); w.hold([], [87]);
        const gt = w.get('gT') - g0, wv = w.get('plX') - x1; check(Math.abs(gt - 0.53) < 0.08, `${f1(gt)} s of the world's in 2`); check(wv > 2 && wv < 3.2, `he walks ${f1(wv)} m/s`); w.tap(74);
        // to where he looks
        w.put(100, 0, 482.2, 0); w.set('pitch', -4); w.frames(3); w.tap(78); const jx = w.get('plX'); check(jx > 112, `he jumps to x ${f1(jx)}`);
        // in the map: to the mouse, with the vehicle too
        w.tap(77); w.over(1290, 1180); w.one(); w.tap(84); w.secs(1);
        check(w.get('gMode') === 1 && Math.hypot(w.get('plX') - 1290, w.get('plZ') - 1180) < 8, `the map brings him to ${f1(w.get('plX'))}, ${f1(w.get('plZ'))}`);
        w.set('money', 0); w.tap(66); w.tap(13); w.secs(0.3); check(w.get('money') === 0 && w.get('clN') === 1, 'a call costs nothing');
        w.tap(79); check(w.get('god') === 0, 'O again');
        return `${f1(v1)} and ${f1(v2)} m/s, car thrown at ${f1(v)} m/s, ${awake} cars awake after the wave`;
    },
    // a god's jeep: a rocket under it, and the map with it
    async godcar() {
        const w = await game(), L = w.L;
        w.set('$M_LOCK', 1); w.tap(79);
        const c = w.drive(1);
        L('IX')[c] = 120; L('IZ')[c] = 482.2; L('VYAW')[c] = 0; L('ICS')[c] = 1; L('ISN')[c] = 0; w.set('yaw', 0); w.set('pitch', 0); w.frames(3);
        w.hold([69]); w.secs(2); const v = L('VVX')[c], y = L('IY')[c]; w.hold([], [69]);
        check(v > 30, `the rocket: ${f1(v * 3.6)} km/h, ${f1(y)} m up`);
        w.secs(5); check(L('VHP')[c] === 100, 'and the car is as new');
        w.tap(77); w.over(1300, 1180); w.one(); w.tap(84); w.secs(1.5);
        check(w.get('plCar') === c + 1 && Math.hypot(L('IX')[c] - 1300, L('IZ')[c] - 1180) < 12, `the map brings the car to ${f1(L('IX')[c])}, ${f1(L('IZ')[c])}, ${f1(L('IY')[c])} m`);
        return `${f1(v * 3.6)} km/h`;
    },
    // the helicopter and the aeroplane: faster than in v0.4 (165 and 180 km/h), and still to be flown
    async flight() {
        const w = await game(), L = w.L;
        let c = w.drive(10);
        w.hold([32]); w.secs(1); const y1 = L('IY')[c]; w.secs(4); const climb = (L('IY')[c] - y1) / 4; w.hold([], [32]);
        w.hold([87]); w.secs(9); w.hold([], [87]); const vh = Math.hypot(L('VVX')[c], L('VVZ')[c]); w.shot('v05_heli');
        check(climb > 10, `it climbs ${f1(climb)} m/s`); check(vh > 75, `helicopter ${Math.round(vh * 3.6)} km/h`);
        w.secs(4); const vs = Math.hypot(L('VVX')[c], L('VVZ')[c]); check(vs < 12, `let go it stops: ${f1(vs)} m/s`);
        // down to the ground, softly
        L('IX')[c] = 1700; L('IZ')[c] = 480; w.set('tgX', 1700); w.set('tgZ', 480); w.hold([16]); w.secs(25); w.hold([], [16]);
        check(L('VHP')[c] > 90 && L('VWN')[c] + 1 > 0, `down with ${Math.round(L('VHP')[c])} %, ${f1(L('IY')[c])} m`);
        const g = await game(), M = g.L; c = g.drive(13);
        const z0 = M('IZ')[c]; let up = 0; g.hold([87]); g.secs(3); g.hold([32]);
        for (let i = 0; i < 240 && !up; i++) { g.tick(); if (M('IY')[c] > 12) up = i; }
        g.secs(1.5); g.hold([], [32]); const x0 = M('IX')[c]; g.secs(8); const vp = Math.hypot(M('VVX')[c], M('VVY')[c], M('VVZ')[c]); g.shot('v05_plane');
        check(up > 0, 'the aeroplane takes off'); check(vp > 75, `aeroplane ${Math.round(vp * 3.6)} km/h`); check(M('IUY')[c] > 0.7 && M('VHP')[c] > 0, `it flies level: ${f1(M('IUY')[c])}, ${f1(M('IY')[c])} m`);
        g.hold([68]); g.secs(3); g.hold([], [68]); g.secs(2); check(M('IUY')[c] > 0.8 && M('IY')[c] > 10, `a turn, and level again: ${f1(M('IUY')[c])}, ${f1(M('IY')[c])} m`);
        return `helicopter ${Math.round(vh * 3.6)} km/h, up ${f1(climb)} m/s; aeroplane ${Math.round(vp * 3.6)} km/h (off after ${f1(3 + up / 30)} s)`;
    },
    // the photo mode's eye
    async photo() {
        const w = await game();
        w.tap(80); const y = w.get('yaw'); w.set('yaw', 0); w.set('pitch', 0); w.set('camY', 200); w.set('camX', 100); w.one();
        w.hold([87]); const a = w.get('camX'); w.secs(1); const v1 = w.get('camX') - a; w.hold([16]); const b = w.get('camX'); w.secs(1); const v2 = w.get('camX') - b; w.hold([], [87, 16]);
        check(v1 > 26 && v2 > 160, `the eye flies ${f1(v1)} and ${f1(v2)} m/s (${y})`);
        return `${f1(v1)} and ${f1(v2)} m/s`;
    },
};
for (const [name, run] of Object.entries(tests)) {
    if (only && !only.includes(name)) continue;
    const was = failed;
    try { console.log(name.padEnd(8), await run(), failed === was ? '' : '  <- FAILED'); } catch (e) { failed++; console.log(name, 'FAILED', e.message); }
}
console.log(failed ? `${failed} FAILED` : 'ok');
process.exit(failed ? 1 : 0);
