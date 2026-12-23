// The physics, tried on a flat runway, at walls, over ramps, in the water and in the air.
//   node test/phys.mjs [file.ent] [--only name,name] [-v]
import path from 'node:path';
import { HERE, start } from './lib.mjs';

const argv = process.argv.slice(2);
const file = argv.find((a) => a.endsWith('.ent')) || path.join(HERE, '..', 'out', 'city.ent');
const only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1].split(',') : null;
const verbose = argv.includes('-v');
let failed = 0;
const check = (ok, what) => { if (!ok) { failed++; console.log('  FAIL', what); } else if (verbose) console.log('  ok  ', what); };
const N = ['', 'sport', 'saloon', 'taxi', 'police', 'van', 'lorry', 'bus', 'bike', 'cycle', 'heli', 'jeep', 'racer', 'plane', 'boat'];
const LAND = [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12];
const [W, S, A, D, SP, SH] = [87, 83, 65, 68, 32, 16];
const RX = 2080, RZ = 500;

export async function game(hour) {
    const w = await start(file, { clock: 'frame' });
    w.set('lvFix', 6); w.set('tFix', 1); w.set('wxFix', 1); if (hour !== undefined) w.set('todH', hour);
    w.begin(); w.frames(3);
    const L = (n) => w.list(n);
    Object.assign(w, {
        L,
        secs(s, each) { for (let i = 0; i < Math.round(s * 30); i++) { w.tick(); if (each) each(i); } },
        foot(x, z, y) {
            // (thrown off a motorbike: until he is on his feet again)
            w.hold([], [W, S, A, D, SP, SH]); for (let i = 0; i < 400 && w.get('plRag') > 0; i++) w.tick();
            if (w.get('plCar') > 0) { w.hold([], [W, S, A, D, SP, SH]); const c = w.get('plCar'), k = w.car(c); w.place(c, k.x, k.z, k.yaw, k.y); w.frames(2); w.tap(70); w.frames(2); for (let i = 0; i < 300 && w.get('plRag'); i++) w.tick(); }
            if (w.get('plCar') > 0) throw new Error('could not get out');
            w.set('plX', x); w.set('plZ', z); w.set('plVX', 0); w.set('plVZ', 0); w.set('plVY', 0); w.set('plY', y ?? 300); w.set('plAir', y ?? 0); w.set('tgX', x); w.set('tgZ', z); w.set('plHP', 100); w.set('heat', 0);
        },
        /** a vehicle of the kind t brought to (x, z) by the game's own means, and the player in it */
        drive(t, x, z, yaw, { y, keep } = {}) {
            // (brought on the runway, wherever it is to go)
            w.foot(RX, RZ, 3.2); w.frames(12);
            w.set('clI', 1); w.set('clT', 5); w.set('money', 5000);
            const before = w.get('clN');
            w.tap(13); w.frames(3);
            if (w.get('clN') === before) return 0;
            const car = 130 + (before % 2);
            const other = 261 - car; if (!keep) w.place(other, RX + 12, RZ + 300 + before * 3, 90, 3.2);
            // (some kinds cannot be called: made into one)
            L('VTY')[car - 1] = t; L('IMS')[car - 1] = L('TYM')[t - 1];
            w.place(car, x, z, yaw, y);
            w.foot(x + Math.sin(yaw * Math.PI / 180) * (t === 9 || t === 8 ? 1.2 : 1.8), z - Math.cos(yaw * Math.PI / 180) * (t === 9 || t === 8 ? 1.2 : 1.8), (y ?? 3) + 0.2); w.frames(2);
            w.tap(70); w.frames(2);
            if (w.get('plCar') !== car) throw new Error('not in the car ' + car + ' but ' + w.get('plCar'));
            return car;
        },
        place(c, x, z, yaw, y) {
            const i = c - 1, set = (n, v) => { L(n)[i] = v; };
            set('IX', x); set('IZ', z); if (y !== undefined) { set('IY', y); set('VY', y); }
            set('VYAW', yaw); set('ICS', Math.cos(yaw * Math.PI / 180)); set('ISN', Math.sin(yaw * Math.PI / 180)); set('VAW', 1); set('LYW', 9999); for (const n of ['VVX', 'VVY', 'VVZ', 'VSP', 'WX', 'WY', 'WZ', 'VSTE']) set(n, 0); set('VHP', 100); if (L('BON')[i] === 2) set('BON', 1);
        },
        speed(c, v) { const i = c - 1; L('VVX')[i] = L('IFX')[i] * v; L('VVY')[i] = L('IFY')[i] * v; L('VVZ')[i] = L('IFZ')[i] * v; },
        car(c) { const i = c - 1, g = (n) => L(n)[i]; return { x: g('IX'), y: g('IY'), z: g('IZ'), v: g('VSP'), up: g('IUY'), yaw: g('VYAW'), hp: g('VHP'), on: g('BON'), wheels: g('VWN'), kind: g('VKD'), type: g('VTY'), fy: g('IFY'), ry: g('IRY'), sx: g('VVX'), sy: g('VVY'), sz: g('VVZ') }; },
    });
    return w;
}
const f = (n, d = 1) => Number(n).toFixed(d);

const tests = {
    // every kind stands still on its wheels, and falls asleep when nobody is in it
    async rest() {
        const w = await game();
        const out = [];
        for (const t of LAND) {
            const c = w.drive(t, RX, RZ, 90);
            if (!c) { check(false, N[t] + ' was not brought'); continue; }
            w.secs(2);
            const a = w.car(c); w.secs(1); const b = w.car(c);
            out.push(`${N[t]} y ${f(b.y, 3)} up ${f(b.up, 3)}`);
            check(b.up > 0.995 && Math.abs(b.y - 3) < 0.12 && b.wheels >= 2, `${N[t]} stands: ${JSON.stringify(b)}`);
            check(Math.hypot(a.x - b.x, a.z - b.z) < 0.03, `${N[t]} stands still: ${f(Math.hypot(a.x - b.x, a.z - b.z), 3)}`);
            w.foot(b.x + 3, b.z); w.secs(2.5);
            check(w.car(c).on === 2, `${N[t]} sleeps: ${JSON.stringify(w.car(c))}`);
        }
        console.log('  ' + out.join(' | '));
    },
    // pulls away, how fast after 10 s, how far to stop, how wide it turns; it does not fall over
    async drive() {
        const w = await game();
        for (const t of LAND) {
            const c = w.drive(t, RX, 110, 90);
            w.secs(0.6);
            w.hold([W]); let t27 = 0; w.secs(9, (i) => { if (!t27 && w.car(c).v > 27.8) t27 = (i + 1) / 30; }); w.hold([], [W]);
            const a = w.car(c);
            w.hold([S]); let n = 0; while (w.car(c).v > 0.5 && n++ < 400) w.tick(); w.hold([], [S]);
            const b = w.car(c), stop = Math.hypot(a.x - b.x, a.z - b.z);
            check(Math.abs(b.x - RX) < 3 && b.up > 0.95, `${N[t]} runs straight: ${f(b.x - RX, 2)} m aside, upright ${f(b.up, 3)}`);
            // a bend at full lock at 15 m/s
            w.place(c, RX - 10, RZ, 90, 3.1); w.frames(3); w.speed(c, Math.min(15, a.v * 0.8));
            let lean = 1; w.hold([W, D]); w.secs(3, () => { lean = Math.min(lean, w.car(c).up); }); w.hold([], [W, D]);
            const e = w.car(c), turn = e.yaw - 90;
            console.log(`  ${N[t].padEnd(7)} after 9 s ${f(a.v)} m/s${t27 ? ', 100 km/h in ' + f(t27) + ' s' : ''}; stops in ${f(stop)} m (${f(n / 30)} s); full lock at 15: ${f(turn, 0)} degrees in 3 s, upright ${f(lean, 2)}, now ${f(e.v)} m/s`);
            check(turn > 40, `${N[t]} turns: ${f(turn)}`);
            check(lean > (t === 8 || t === 9 ? 0.5 : 0.8), `${N[t]} does not fall over: ${f(lean, 2)}`);
        }
    },
    // into a wall, into another car; nothing goes through
    async crash() {
        const w = await game();
        for (const [t, v] of [[1, 15], [2, 25], [2, 45], [6, 25], [7, 20], [8, 25], [12, 60]]) {
            // (the hangar's side? the town's own wall: the front of a building at the first crossing)
            const c = w.drive(t, 456, 482, 0, { y: 0.1 });
            w.place(c, 456, 470, 90 + 180, 0.2); w.frames(3); w.speed(c, v); let far = 1e9, low = 1;
            w.secs(2, () => { const k = w.car(c); far = Math.min(far, k.z); low = Math.min(low, k.y); });
            const e = w.car(c);
            console.log(`  ${N[t].padEnd(7)} at ${v} m/s: ends at z ${f(e.z)} (farthest ${f(far)}), y ${f(e.y, 2)}, upright ${f(e.up, 2)}, hp ${f(e.hp, 0)}, ${f(e.v)} m/s`);
            check(low > -0.4 && e.y < 6, `${N[t]} stays above the ground: ${f(low, 2)}`);
        }
    },
    async cars() {
        const w = await game();
        // two cars, head to tail: the one that stands is pushed on
        const a = w.drive(2, RX, RZ, 90); w.secs(0.5); w.foot(RX + 6, RZ, 3.2);
        const b = w.drive(1, RX, RZ - 60, 90, { keep: true }); check(a !== b, 'two cars');
        w.place(a, RX, RZ - 30, 90, 3.1); w.place(b, RX, RZ - 60, 90, 3.1); w.frames(10); w.speed(b, 20);
        const s0 = w.car(a); let near = 99; w.secs(3, () => { const p = w.car(a), q = w.car(b); near = Math.min(near, Math.hypot(p.x - q.x, p.z - q.z)); });
        const p = w.car(a), q = w.car(b);
        console.log(`  hit from behind at 20 m/s: moved ${f(p.z - s0.z)} m, the other is at ${f(q.z - RZ + 60)} m; nearest ${f(near, 2)} m; hp ${f(p.hp, 0)} ${f(q.hp, 0)}`);
        check(p.z - s0.z > 2 && near > 3.9, 'pushed on, not run through');
        // one on top of the other
        w.place(a, RX, RZ, 90, 3.1); w.place(b, RX + 0.2, RZ + 0.1, 90, 5.2); w.secs(4);
        const u = w.car(b), l = w.car(a);
        console.log(`  one dropped onto the other: y ${f(u.y, 2)} over ${f(l.y, 2)}, upright ${f(u.up, 2)} ${f(l.up, 2)}`);
        check(l.y > 2.8 && u.y > 2.8, 'neither in the ground');
    },
    // over the ramps of the park of leaps, and what is loose there and in the town
    async leap() {
        const w = await game();
        for (const [t, x, z, v, len] of [[1, 1195, 1108.5, 30, 0], [2, 1195, 1108.5, 22, 0], [8, 1195, 1108.5, 30, 0], [11, 1285, 1135, 14, 0], [6, 1195, 1108.5, 18, 0], [12, 1195, 1108.5, 45, 0]]) {
            void len;
            const c = w.drive(t, x, z, 0); w.frames(5); w.speed(c, v); w.hold([W]);
            let top = 0, air = 0, up = 1; w.secs(5, () => { const k = w.car(c); top = Math.max(top, k.y); if (k.wheels === 0) air++; up = Math.min(up, k.up); if (k.wheels > 1 && air > 8) w.hold([], [W]); }); w.hold([], [W]);
            const e = w.car(c);
            console.log(`  ${N[t].padEnd(7)} at ${v} m/s: top ${f(top - 3)} m, ${f(air / 30)} s in the air, ends at x ${f(e.x)} y ${f(e.y - 3)}, least upright ${f(up, 2)}, hp ${f(e.hp, 0)}, leaps ${w.get('stLeap')}`);
            check(top > 4.2 && air > 5, N[t] + ' leaves the ramp');
            check(e.y > 2.5, N[t] + ' is on the ground');
        }
    },
    async loose() {
        const w = await game(), LO = ['LOK', 'LOX', 'LOY', 'LOZ', 'LOB'];
        const kinds = {}; for (let i = 0; i < w.L('LOK').length; i++) (kinds[w.L('LOK')[i]] ??= []).push(i);
        void LO;
        for (const [k, list] of Object.entries(kinds)) {
            const i = list[Math.floor(list.length / 2)], x = w.L('LOX')[i], y = w.L('LOY')[i], z = w.L('LOZ')[i];
            const c = w.drive(2, RX, RZ, 90), n0 = w.get('stProp');
            w.place(c, x - 7, z, 0, y + 0.1); w.set('tgX', x); w.set('tgZ', z); w.frames(2); w.speed(c, 16);
            let low = 1e9, moved = 0, s = 0; w.secs(3, () => { s = w.L('LOB')[i]; if (s > 0) { const b = 190 + s; const p = [w.L('IX')[b], w.L('IY')[b], w.L('IZ')[b]]; low = Math.min(low, p[1]); moved = Math.max(moved, Math.hypot(p[0] - x, p[2] - z)); } });
            const n = w.get('stProp') - n0, on = w.L('BON').slice(192, 232).filter((b) => b === 1).length;
            console.log(`  kind ${k} (${list.length}): ${n} came loose, this one ${s > 0 ? 'moved ' + f(moved) + ' m, lowest ' + f(low - y, 2) : 'did not'}; awake after 3 s: ${on}; the car now ${f(w.car(c).v)} m/s, hp ${f(w.car(c).hp, 0)}`);
        }
    },
    async air() {
        const w = await game();
        let c = w.drive(10, RX, RZ, 90); w.secs(1); const y0 = w.car(c).y;
        w.hold([SP]); w.secs(4); w.hold([], [SP]); const a = w.car(c); w.secs(2); const b = w.car(c);
        w.hold([W]); w.secs(6); const d = w.car(c); w.hold([D]); w.secs(2); const e = w.car(c); w.hold([], [W, D]); w.secs(3); const g = w.car(c);
        console.log(`  heli: stands at ${f(y0 - 3, 2)}; up 4 s: ${f(a.y - 3)} m; hover ${f(b.y - a.y, 2)}; forward 6 s: ${f(d.v)} m/s nose ${f(d.fy, 2)}; bend 2 s: ${f(e.yaw - d.yaw, 0)} degrees leaning ${f(e.ry, 2)}; let go 3 s: ${f(g.v)} m/s up ${f(g.up, 2)}`);
        check(a.y > 15 && d.v > 25 && e.yaw - d.yaw > 60 && g.up > 0.97, 'the helicopter flies');
        w.hold([SH]); w.secs(9); w.hold([], [SH]); w.secs(2); const h = w.car(c); console.log(`  heli lands: y ${f(h.y, 2)} up ${f(h.up, 2)} hp ${f(h.hp, 0)} ${f(Math.hypot(h.sx, h.sy, h.sz), 2)} m/s`);
        check(h.up > 0.99 && Math.hypot(h.sx, h.sy, h.sz) < 0.2, 'the helicopter lands');
        c = w.drive(13, RX, 120, 90); w.secs(1.5); const p0 = w.car(c);
        w.hold([W]); let off = 0; w.secs(12, (i) => { const k = w.car(c); if (i === 135) w.hold([SP]); if (!off && k.wheels === 0 && i > 30) off = [(i + 1) / 30, k.z, k.v]; if (i === 270) w.hold([], [SP]); });
        const p1 = w.car(c); w.secs(4); const p2 = w.car(c); w.hold([D]); w.secs(3); const p3 = w.car(c); w.hold([], [D]); w.secs(4); const p4 = w.car(c);
        console.log(`  plane: stands y ${f(p0.y - 3, 2)} nose ${f(p0.fy, 2)}; off the ground ${off ? 'after ' + f(off[0]) + ' s, ' + f(off[1] - 120, 0) + ' m, ' + f(off[2]) + ' m/s' : 'never'}; 12 s: y ${f(p1.y)} v ${f(p1.v)} nose ${f(p1.fy, 2)}; +4 s: y ${f(p2.y)} v ${f(p2.v)}; right 3 s: ${f(p3.yaw - p2.yaw, 0)} degrees, leaning ${f(p3.ry, 2)}; let go 4 s: leaning ${f(p4.ry, 2)} y ${f(p4.y)}`);
        check(off && p2.y > 10 && Math.abs(p4.ry) < 0.35 && p4.y > 8, 'the aeroplane flies');
        w.hold([], [W]);
    },
    // a boat runs, turns and lies still; a car sinks and the player comes out alive; a barrel floats
    async water() {
        const w = await game();
        let c = w.drive(14, 850, 1215, 180, { y: 0.4 });
        w.secs(3); const s0 = w.car(c);
        w.hold([W]); w.secs(7); const a = w.car(c); w.hold([D]); let least = 1; w.secs(3, () => { least = Math.min(least, w.car(c).up); }); const b = w.car(c); w.hold([], [W, D]); w.secs(8); const e = w.car(c);
        console.log(`  boat: lies at y ${f(s0.y, 2)} up ${f(s0.up, 3)}; 7 s: ${f(a.v)} m/s, y ${f(a.y, 2)} nose ${f(a.fy, 2)}; bend 3 s: ${f(b.yaw - a.yaw, 0)} degrees, least upright ${f(least, 2)}; 8 s later ${f(e.v)} m/s, y ${f(e.y, 2)}`);
        check(Math.abs(s0.y) < 0.8 && a.v > 15 && b.yaw - a.yaw > 40 && least > 0.8, 'the boat runs');
        c = w.drive(2, 800, 1229, 0, { y: 2 }); const hp = w.get('plHP'); w.secs(6);
        const k = w.car(c); console.log(`  a car in the sea: y ${f(k.y)} hp ${f(k.hp, 0)}; the player: car ${w.get('plCar')}, hp ${f(w.get('plHP'), 0)} of ${hp}, y ${f(w.get('plY'))}, swims ${w.get('plSw')}`);
        check(w.get('plHP') > 20, 'the player lives');
    },
    // four rivals round the track: laps, places, who gets stuck
    async race() {
        const w = await game(), n = w.L('TKX').length;
        w.foot(w.L('JX')[8], w.L('JZ')[8], 4); w.secs(1.5);
        check(w.get('msKind') === 10, 'the race begins: ' + w.get('msKind')); console.log('  ' + n + ' points; ' + w.get('msTxt'));
        const st = [0, 0, 0, 0], up = [1, 1, 1, 1], v = [0, 0, 0, 0]; let q = 0; const lap = [[], [], [], []];
        w.secs(150, (i) => { q++; for (let r = 0; r < 4; r++) { const k = w.car(126 + r); if (i > 200 && Math.abs(k.v) < 1) st[r]++; up[r] = Math.min(up[r], k.up); v[r] += k.v; const l = Math.floor((w.L('RVI')[r] - n) / n); if (l > 0 && lap[r].length < l) lap[r].push(f((i + 1) / 30 - 3.5)); } });
        for (let r = 0; r < 4; r++) console.log(`  rival ${r + 1}: ${f((w.L('RVI')[r] - n) / n, 2)} laps (at ${lap[r].join(', ')} s), mean ${f(v[r] / q)} m/s, stood ${f(st[r] / 30)} s, least upright ${f(up[r], 2)}, hp ${f(w.car(126 + r).hp, 0)}`);
        for (let r = 0; r < 4; r++) check(w.L('RVI')[r] > 2 * n && st[r] < 450, 'rival ' + (r + 1) + ' goes round');
    },
    // somebody falls: the limbs hold together, he comes to lie on the ground, stands up again
    async rag() {
        const w = await game();
        for (const [name, x, z, y, v] of [['the street', 480, 470, 0.1, [6, 3, 1]], ['the runway', RX, RZ, 3.1, [14, 4, 2]], ['a wall', 456, 466, 0.1, [0, 3, -12]], ['the sea', 700, 1240, 1, [3, 2, 0]]]) {
            w.foot(x, z, y); w.frames(4);
            const g = w.vm; void g;
            // (thrown the way a blast throws him: by a car's door at speed)
            w.set('tgSp', 0); w.list('FQ');
            const c = w.drive(2, x, z, 0, { y }); w.frames(3); w.L('VVX')[c - 1] = v[0]; w.L('VVZ')[c - 1] = v[2]; w.L('VVY')[c - 1] = v[1] * 0.3; w.frames(1); w.tap(70);
            const lies = w.get('plRag'); let worst = 0, low = 99, t = 0, far = 0;
            const X = w.L('RPX'), Y = w.L('RPY'), Z = w.L('RPZ'), A = w.L('RSA'), B = w.L('RSB'), DD = w.L('RSD');
            const o = (lies - 1) * 13;
            while (w.get('plRag') > 0 && t < 400) { w.tick(); t++; if (!w.get('plRag')) break; for (let k = 0; k < 18; k++) { const i = o + A[k] - 1, j = o + B[k] - 1; worst = Math.max(worst, Math.abs(Math.hypot(X[i] - X[j], Y[i] - Y[j], Z[i] - Z[j]) / DD[k] - 1)); } for (let k = 0; k < 13; k++) { low = Math.min(low, Y[o + k]); far = Math.max(far, Math.hypot(X[o + k] - x, Z[o + k] - z)); } }
            console.log(`  ${name}: ${lies ? 'lay ' + f(t / 30) + ' s, limbs stretched by at most ' + f(worst * 100, 0) + ' %, lowest ' + f(low - y, 2) + ', ' + f(far) + ' m away' : 'did not fall'}; now on foot at y ${f(w.get('plY'), 2)}, hp ${f(w.get('plHP'), 0)}`);
        }
    },
    // the town for a minute and a half at each of four places: who stands for ever, who lies on his roof
    async traffic() { await traffic(0); }, async traffic1() { await traffic(1); }, async traffic2() { await traffic(2); }, async traffic3() { await traffic(3); }, async traffic4() { await traffic(4); }, async traffic5() { await traffic(5); },
};
async function traffic(n) {
    const w = await game(), [x, z] = [[480, 470], [1240, 470], [300, 660], [900, 200], [1690, 700], [1300, 1290]][n];
    w.foot(x, z, n < 4 ? 0.2 : 30); if (n < 4) w.set('plAir', 0);
    const still = {}, worst = {}; let seen = 0, flip = 0, ms = 0, big = 0, q = 0; const spd = [];
    w.secs(100, (i) => {
        w.set('plHP', 100); w.set('heat', 0); ms += w.get('stepMs'); big = Math.max(big, i > 30 ? w.get('stepMs') : 0); q++;
        for (let c = 65; c <= 104; c++) {
            if (w.L('VKD')[c - 1] !== 1 || !(n < 4 ? w.L('VNR')[c - 1] : w.L('VDR')[c - 1] > 3)) { still[c] = 0; continue; }
            const k = w.car(c); seen++; spd.push(k.v); if (k.up < 0.7) flip++;
            still[c] = Math.abs(k.v) < 0.4 ? (still[c] ?? 0) + 1 : 0; if (still[c] > (worst[c]?.[0] ?? 0)) worst[c] = [still[c], f(k.x), f(k.z)];
        }
    });
    const w2 = Object.entries(worst).filter(([, v]) => v[0] > 900).map(([c, v]) => c + ' at ' + v[1] + ',' + v[2] + ' for ' + f(v[0] / 30, 0) + ' s');
    console.log(`  near ${x},${z}: ${f(seen / q)} cars in sight, mean ${f(spd.reduce((a, b) => a + b, 0) / (spd.length || 1))} m/s; on the roof ${f(flip / (seen || 1) * 100, 2)} %; a step ${f(ms / q, 2)} ms (worst ${f(big, 1)}); hit by a car: ${w.get('stFall')} fell; standing over 30 s: ${w2.join('; ') || 'none'}`);
    check(flip / (seen || 1) < 0.01, 'cars stay on their wheels'); check(w2.length < 3, 'the traffic flows');
}
if (process.argv[1] && process.argv[1].endsWith('phys.mjs')) {
    const mod = process.env.MORE ? await import('./' + process.env.MORE) : {};
    void mod;
    for (const [name, fn] of Object.entries(tests)) {
        if (only && !only.includes(name)) continue;
        const t0 = performance.now(); console.log(name);
        try { await fn(); } catch (e) { failed++; console.log('  FAIL', e.message.split('\n')[0]); }
        console.log(`  (${((performance.now() - t0) / 1000).toFixed(1)} s)`);
    }
    console.log(failed ? `${failed} FAILED` : 'all good');
    process.exit(failed ? 1 : 0);
}
