// node test/play.mjs : the tool in the Node simulator - models, standing, jump height, mobs, a bot through stage 1, pictures
import { createSim } from '../sim.mjs';
import { toolCodec } from '../build.mjs';
const sim = createSim();
const P = (n) => sim.peek(n);
const L = (n, i) => Number(sim.peek(n)[i - 1]);
const run = (n) => { for (let i = 0; i < n; i++) sim.frame(); };
const call = (f, ...a) => sim.as('붓', () => sim.fn[f](...a));
let fail = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
const types = () => P('obj_type');
const find = (name) => P('obj_name').indexOf(name) + 1;
run(30);
// the models: what the page wrote is what the work read
const { Codec, SAMPLES } = toolCodec();
const names = Object.keys(SAMPLES);
ok(P('model_name').join() === names.join(), `models read: ${P('model_name').join(' ')}`);
let same = true;
names.forEach((k, mi) => {
    const m = SAMPLES[k];
    if (Codec.encode(Codec.decode(Codec.encode(m))) !== Codec.encode(m)) same = false;
    const first = L('model_first', mi + 1);
    m.boxes.forEach((b, j) => {
        const q = first + j;
        if (L('part_x', q) !== b.x || L('part_y', q) !== b.y || L('part_z', q) !== b.z || L('part_w', q) !== b.w || L('part_h', q) !== b.h || L('part_d', q) !== b.d) same = false;
        if (P('color_light')[L('part_color', q) - 1] !== b.color) same = false;
    });
});
ok(same, 'every part and colour as in the page, and the code decodes back to the model');
ok(Math.abs(P('player_y')) < 0.01 && P('on_ground') === 1, `stands on the first platform (y ${P('player_y')})`);
ok(types().filter((t, i) => t === 'part' && P('parent')[i] === 1).length === SAMPLES.player.boxes.length, 'the player is drawn from the player model');
ok(types().filter(t => t === 'platform').length === 8 + 3 + 3, 'the tree and the arch stand as platforms');
// the player's parts turn with the way it walks
sim.keys.add(68); run(10); sim.keys.delete(68);
const eye = types().findIndex((t, i) => t === 'part' && P('parent')[i] === 1 && Number(P('obj_w')[i]) === 0.04) + 1;
ok(P('dir')[0] === 90 && eye > 0 && L('obj_x', eye) > P('player_x'), `walking right, the face is on the right (dir ${P('dir')[0]})`);
run(40);
// one jump, key held
sim.keys.add(32); let top = 0; for (let i = 0; i < 80; i++) { sim.frame(); top = Math.max(top, P('player_y')); if (i === 40) sim.keys.delete(32); }
ok(top > 2.0 && top < 2.4, `jump height ${top.toFixed(2)}`);
run(30);
await sim.png('test/s1_start.png');
// the slime walks to and fro about its place
const sl = find('slime');
let lo = 9, hi = -9; for (let i = 0; i < 400; i++) { sim.frame(); const x = L('obj_x', sl) + 0.45; lo = Math.min(lo, x); hi = Math.max(hi, x); }
ok(lo < -1 && lo > -1.4 && hi > 1 && hi < 1.4, `the slime patrols ${lo.toFixed(2)} .. ${hi.toFixed(2)}`);
// touched from the side: back to the start. Landed on: the slime is gone and the player bounces
const put = (x, y, z) => { sim.poke('player_x', x); sim.poke('player_y', y); sim.poke('player_z', z); sim.poke('vx', 0); sim.poke('vy', 0); sim.poke('vz', 0); };
put(L('obj_x', sl) + 0.45, 0.05, 8); run(2);
ok(Math.abs(P('player_x')) < 0.2 && Math.abs(P('player_z')) < 0.2 && P('state')[sl - 1] === 0, 'touching the slime sends the player back');
put(L('obj_x', sl) + 0.45, 2.5, 8); let up = false; for (let i = 0; i < 60 && P('state')[sl - 1] !== 2; i++) sim.frame();
run(1); up = P('vy') > 5;
ok(P('state')[sl - 1] === 2 && up && types().every((t, i) => P('parent')[i] !== sl || P('state')[i] === 2), 'landing on the slime removes it and bounces the player');
put(0, 0.1, 0); run(30);

// a bot: towards each waypoint, hopping
async function bot(way, name, maxFrames = 3600) {
    let w = 0, f = 0, hold = 0;
    for (; f < maxFrames && w < way.length && P('stage_clear') !== 1; f++) {
        const stage = P('stage');
        const [tx, tz, wait] = way[w];
        const dx = tx - P('player_x'), dz = tz - P('player_z');
        sim.keys.delete(87); sim.keys.delete(83); sim.keys.delete(68); sim.keys.delete(65);
        if (dz > 0.25) sim.keys.add(87); if (dz < -0.25) sim.keys.add(83);
        if (dx > 0.25) sim.keys.add(68); if (dx < -0.25) sim.keys.add(65);
        const far = Math.hypot(dx, dz);
        // jump where the platform under the feet ends
        const g = P('ground_obj');
        let edge = false;
        if (g > 0 && far > 0.6) { const ax = P('player_x') + dx / far * 0.6, az = P('player_z') + dz / far * 0.6, X = L('obj_x', g), Z = L('obj_z', g); edge = ax < X || ax > X + L('obj_w', g) || az < Z || az > Z + L('obj_d', g); }
        if (edge && hold <= 0 && !(wait && wait())) { sim.keys.add(32); hold = 30; }
        if (--hold === 5) sim.keys.delete(32);
        if (far < 0.5 && P('on_ground') === 1) w++;
        sim.frame();
        if (P('stage') !== stage) break;
        if (f % 120 === 0 && process.env.SHOTS) await sim.png(`test/${name}_${f}.png`);
    }
    return { f, w };
}
const s1 = await bot([[0, 8], [0, 14], [5, 14], [10, 14], [10, 20], [10, 27], [4, 27]], 's1');
ok(P('stage') === 2, `stage 1 finished by the bot in ${s1.f} frames (waypoint ${s1.w})`);
run(5);
await sim.png('test/s2_start.png');
// the bat flies; while the time is rewound the mobs stand still
const bat = find('bat');
const bx0 = L('obj_x', bat); run(60); const bx1 = L('obj_x', bat);
ok(Math.abs(bx1 - bx0) > 0.5, `the bat flies (${bx0.toFixed(2)} -> ${bx1.toFixed(2)})`);
// rewind: the first moving platform goes back
const mp = types().findIndex((t, i) => t === 'platform' && Number(P('period')[i]) > 0) + 1;
run(60); const z1 = L('obj_z', mp); sim.keys.add(69); run(2); const bx2 = L('obj_x', bat); run(58); sim.keys.delete(69); const z2 = L('obj_z', mp);
ok(z2 < z1 && P('rewind_gauge') < 3.1, `rewind moves the platform back (${z1.toFixed(2)} -> ${z2.toFixed(2)}), gauge ${P('rewind_gauge').toFixed(2)}`);
ok(L('obj_x', bat) === bx2, 'the bat waits while the time runs back');
// fall: back to the start
sim.keys.add(65); run(200); sim.keys.delete(65); run(120);
ok(Math.abs(P('player_x')) < 0.5 && P('player_y') > -0.5, `fell and came back (x ${P('player_x').toFixed(2)} y ${P('player_y').toFixed(2)})`);
console.log('fills in a frame', sim.stats.fills);
// stage 3: the golem comes after the player and stays on the tower
sim.poke('stage', 3); call('load_stage'); run(10);
await sim.png('test/s3_start.png');
const go = find('golem');
sim.poke('start_x', 1.5); sim.poke('start_y', 12); sim.poke('start_z', -1.5);
put(1.5, 12.05, -1.5); const d0 = Math.hypot(L('obj_x', go) + 0.45 - 1.5, L('obj_z', go) + 0.45 + 1.5);
let near = 9, out = false;
for (let i = 0; i < 300; i++) { put(1.5, 12, -1.5); sim.poke('on_ground', 1); const gx = L('obj_x', go) + 0.45, gz = L('obj_z', go) + 0.45; near = Math.min(near, Math.hypot(gx - 1.5, gz + 1.5)); if (Math.abs(gx) > 2.1 || Math.abs(gz) > 2.1) out = true; call('update_mobs'); call('update_parts'); sim.poke('dt', 1 / 60); }
ok(near < d0 - 1 && !out, `the golem comes closer (${d0.toFixed(2)} -> ${near.toFixed(2)}) and stays on the tower`);
await sim.png('test/s3_top.png');
process.exit(fail ? 1 : 0);
