// The pictures of the v0.5 manual, as the game shows them (960 x 540), to pic/.   node test/pics5.mjs [--only map,god] [--out test/shots]
import path from 'node:path';
import { HERE, start, writePng } from './lib.mjs';
const argv = process.argv.slice(2), opt = (n, d) => { const i = argv.indexOf('--' + n); return i < 0 ? d : argv[i + 1]; };
const only = opt('only', '').split(',').filter(Boolean), out = path.join(HERE, '..', opt('out', 'pic'));
async function game() {
    const w = await start(path.join(HERE, '..', 'out', 'city.ent'), { clock: 'frame' });
    for (const [k, v] of Object.entries({ lvFix: 60, tFix: 1, wxFix: 1, FRAME: 1 })) w.set(k, v);
    w.begin(); w.frames(3);
    w.L = (n) => w.list(n);
    w.put = (o) => { for (const [k, v] of Object.entries({ plVX: 0, plVY: 0, plVZ: 0, plGnd: 1, tgX: o.plX, tgZ: o.plZ, camIdle: 0, ...o })) w.set(k, v); };
    w.say = () => { w.set('tC1', ''); };
    w.save = (n) => writePng(path.join(out, `v05_${n}.png`), w.screen());
    w.over = (x, z) => { const s = w.get('mpS'); w.vm.mouse.x = (x - w.get('mpX')) / s / 2; w.vm.mouse.y = -(z - w.get('mpZ')) / s / 2; };
    w.click = (x, z) => { w.over(x, z); w.one(); w.vm.mouse.down = true; w.one(); w.one(); w.vm.mouse.down = false; w.one(); w.one(); };
    w.done = () => { while (w.get('mpR') < 540) w.one(); };
    return w;
}
const P = {
    async map() {
        const w = await game();
        w.tap(77); w.done(); w.click(610, 1640); w.done(); w.save('map');
        for (const [n, x, z, s] of [['map_town', 480, 520, 0.75], ['map_near', 548, 440, 0.18], ['map_air', 1960, 420, 0.9]]) { w.set('mpS', s); w.set('mpX', x); w.set('mpZ', z); w.one(); w.done(); w.save(n); }
        w.tap(77); w.put({ plX: 404, plY: 0, plZ: 490, yaw: 20, pitch: -6 }); w.frames(12); w.save('way');
    },
    async fly() {
        const w = await game(); w.tap(79);
        w.put({ plX: 250, plY: 95, plZ: 700, yaw: -28, pitch: -13 }); w.set('gFly', 1); w.hold([87]); w.frames(30); w.save('god_fly');
    },
    async bolt() {
        const w = await game(); w.tap(79); w.set('wpn', 0);
        w.put({ plX: 470, plY: 0, plZ: 482, yaw: 4, pitch: -5 }); w.frames(10); w.hold([69]); for (let i = 0; i < 7; i++) w.one(); w.save('god_bolt');
    },
    async lift() {
        const w = await game(), L = w.L; w.tap(79); w.set('wpn', 0);
        const c = L('VTY').findIndex((t, i) => i < 40 && t <= 5 && L('VKD')[i] === 0 && L('IMS')[i] > 0), cx = L('IX')[c], cz = L('IZ')[c];
        w.put({ plX: cx - 12, plY: L('VY')[c], plZ: cz, yaw: 0, pitch: -6 }); w.frames(2);
        for (let i = 0; i < 8; i++) { const e = ['eyeX', 'eyeY', 'eyeZ'].map((k) => w.get(k)); w.set('yaw', Math.atan2(cz - e[2], cx - e[0]) * 57.29578); w.set('pitch', Math.atan2(L('IY')[c] + 0.6 - e[1], Math.hypot(cz - e[2], cx - e[0])) * 57.29578); w.one(); }
        w.hold([81]); w.secs?.(1); for (let i = 0; i < 45; i++) { w.set('pitch', Math.min(11, w.get('pitch') + 0.7)); w.tick(); } w.save('god_lift');
    },
    async heli() {
        const w = await game(), L = w.L, c = L('VTY').findIndex((t, i) => t === 10 && L('VKD')[i] === 0 && L('IMS')[i] > 0);
        w.put({ plX: L('IX')[c] + L('ISN')[c] * 2.2, plY: L('VY')[c], plZ: L('IZ')[c] - L('ICS')[c] * 2.2 }); w.frames(2); w.tap(70); w.frames(2);
        w.hold([32]); w.frames(60); w.hold([87], [32]); w.frames(150); w.save('heli');
    },
};
for (const [n, f] of Object.entries(P)) if (!only.length || only.includes(n)) { await f(); console.log(n); }
process.exit(0);
