// The pictures of the v0.4 manual, 960x540, written to pic/. What happens is played by the game's own means
// up to a moment; then the photo mode takes it (from where the game's eye is, unless a place is given).
//   node test/pics4.mjs [--only leap,race] [--out test/shots] [--samples 12]
import path from 'node:path';
import { HERE, writePng } from './lib.mjs';
import { game } from './phys.mjs';

const argv = process.argv.slice(2);
const opt = (n, d) => (argv.includes('--' + n) ? argv[argv.indexOf('--' + n) + 1] : d);
const only = opt('only', null)?.split(','), out = path.resolve(opt('out', path.join(HERE, '..', 'pic'))), samples = Number(opt('samples', 12));
const [W, S, A, D, SP, SH] = [87, 83, 65, 68, 32, 16];
const DEG = 180 / Math.PI;

function shot(w, name, cam) {
    // (a key still held down would fly the eye away)
    w.hold([], [W, S, A, D, SP, SH]);
    const s = w.photo({ cam, res: 2, bounces: 2, samples });
    writePng(path.join(out, 'v04_' + name + '.png'), w.screen());
    console.log(`wrote v04_${name} (${s.toFixed(1)} s) from ${['camX', 'camY', 'camZ', 'yaw', 'pitch'].map((n) => w.get(n).toFixed(1)).join(', ')}`);
}
// an eye at (x, y, z) that looks at the place (tx, ty, tz)
const at = (x, y, z, tx, ty, tz) => [x, y, z, Math.atan2(tz - z, tx - x) * DEG, Math.atan2(ty - y, Math.hypot(tx - x, tz - z)) * DEG];
// the player in the vehicle c where it stands
function ride(w, c) {
    const k = w.car(c), a = k.yaw / DEG, l = w.L('VTY')[c - 1] > 12 ? 1.6 : 1.7;
    w.foot(k.x + Math.sin(a) * l, k.z - Math.cos(a) * l, k.y + 0.3); w.frames(3); w.tap(70); w.frames(3);
    if (w.get('plCar') !== c) throw new Error('not in ' + c + ' but ' + w.get('plCar'));
}

const pics = {
    async leap() {
        const w = await game(16);
        const c = w.drive(1, 1195, 1108.5, 0); w.frames(5); w.speed(c, 31); w.hold([W]);
        let y = 0; for (let i = 0; i < 90; i++) { w.tick(); const k = w.car(c); if (k.wheels === 0 && k.y < y && y > 9) break; y = k.y; }
        const k = w.car(c);
        shot(w, 'leap', at(k.x + 9, k.y - 2.2, k.z + 8, k.x - 2, k.y - 0.4, k.z));
    },
    // cars run into one another on a street, and what stood on the pavement flies
    async crash() {
        const w = await game(13);
        const LK = w.L('LOK'), LX = w.L('LOX'), LZ = w.L('LOZ'), LY = w.L('LOY');
        // (a hydrant, with other things near it)
        let best = 0, bi = 0; for (let i = 0; i < LK.length; i++) { if (LK[i] !== 3 || LX[i] > 960 || LZ[i] > 800 || LX[i] < 200 || LZ[i] < 300) continue; let n = 0; for (let j = 0; j < LK.length; j++) if (Math.hypot(LX[i] - LX[j], LZ[i] - LZ[j]) < 14) n++; if (n > best) { best = n; bi = i; } }
        const x = LX[bi], z = LZ[bi], y = LY[bi], along = Math.abs(((x + 48) % 96) - 48) > Math.abs(((z + 48) % 96) - 48) ? 0 : 90;
        const c = w.drive(2, 2080, 500, 90), ux = along ? 0 : 1, uz = along ? 1 : 0;
        w.place(c, x - 13 * ux, z - 13 * uz, along, y + 0.1); w.set('tgX', x); w.set('tgZ', z); w.frames(2); w.speed(c, 21); w.hold([W]);
        w.frames(26);
        const k = w.car(c);
        console.log('  props', best, 'at', x.toFixed(1), z.toFixed(1), 'kind', LK[bi], 'the car', k.x.toFixed(1), k.z.toFixed(1));
        shot(w, 'crash', at(k.x + 7 * ux + 5 * uz, y + 2.3, k.z + 7 * uz + 5 * ux, k.x - 1.5 * ux, y + 0.8, k.z - 1.5 * uz));
    },
    // (tyres and crates on the ground for leaps, a jeep through them)
    async things() {
        const w = await game(15);
        const c = w.drive(11, 2080, 500, 90);
        w.place(c, 1398, 1160, 0, 5.1); w.set('tgX', 1398); w.set('tgZ', 1160); w.frames(3); w.speed(c, 24); w.hold([W]); w.frames(19);
        const k = w.car(c);
        shot(w, 'things', at(k.x + 7.5, k.y + 1.6, k.z + 6.5, k.x + 0.6, k.y + 1.0, k.z));
    },
    async race() {
        const w = await game(11);
        w.foot(1296, 2166, 4); w.secs(1.5);
        const c = w.get('plCar');
        console.log('  job', w.get('msKind'), 'car', c);
        w.hold([W]); w.secs(6);
        const k = w.car(127);
        const a = k.yaw / DEG;
        shot(w, 'race', at(k.x + Math.cos(a) * 9 - Math.sin(a) * 4, k.y + 1.7, k.z + Math.sin(a) * 9 + Math.cos(a) * 4, k.x - Math.cos(a) * 4, k.y + 0.5, k.z - Math.sin(a) * 4));
    },
    async plane() {
        const w = await game(15);
        ride(w, 116);
        w.place(116, 1560, 1150, 205, 190); w.set('tgX', 1560); w.set('tgZ', 1150); w.speed(116, 48); w.hold([W]); w.frames(8); w.hold([D]); w.frames(16);
        shot(w, 'plane');
    },
    async boat() {
        const w = await game(17.2);
        ride(w, 120);
        w.place(120, 760, 1500, 160, -0.4); w.set("tgX", 760); w.set("tgZ", 1500); w.frames(2); w.hold([W]); w.secs(5); w.hold([D]); w.frames(14);
        const k = w.car(120), a = k.yaw / DEG;
        shot(w, 'boat', at(k.x + Math.cos(a) * 6 - Math.sin(a) * 9, 1.6, k.z + Math.sin(a) * 6 + Math.cos(a) * 9, k.x, 0.6, k.z));
    },
    async farm() {
        const w = await game(9.5);
        ride(w, 122);
        w.place(122, 1200, 1471.5, 26, 40); w.set('tgX', 1200); w.set('tgZ', 1470); w.secs(2); w.hold([W]); w.secs(3);
        shot(w, 'farm');
    },
    async airport() {
        const w = await game(9);
        w.foot(1862, 452, 3.3); w.frames(20);
        shot(w, 'airport', at(1838, 6.5, 472, 1886, 6, 432));
    },
    async hill() {
        const w = await game(18.6);
        const H = w.L('RSX'), HZ = w.L('RSZ'); void H; void HZ;
        shot(w, 'hill', [1500, 125, 760, 196, -9]);
    },
    async isle() { const w = await game(10); shot(w, 'isle', [250, 46, 1790, -48, -16]); },
    async world() { const w = await game(12.5); shot(w, 'world', [1750, 420, 2200, 232, -22]); },
    async map() {
        const w = await game(12);
        w.set('lvFix', 60); w.tap(77); w.frames(160); w.picture(); w.picture();
        writePng(path.join(out, 'v04_map.png'), w.screen()); console.log('wrote v04_map');
    },
};
for (const [name, fn] of Object.entries(pics)) {
    if (only && !only.includes(name)) continue;
    try { await fn(); } catch (e) { console.log('FAIL', name, e.message.split('\n')[0]); }
}
process.exit(0);
