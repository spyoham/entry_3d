// node test/clear.mjs : can every stage be finished? A bot plays them in the Node simulator, mobs and all.
// The bot walks to each waypoint, jumps where its platform ends or a step blocks it, and waits for moving platforms.
import { createSim } from '../sim.mjs';
const sim = createSim();
const P = (n) => sim.peek(n);
const L = (n, i) => Number(sim.peek(n)[i - 1]);
const KEYS = [87, 83, 68, 65, 32];
// the platform whose first place (the middle of its top) is this
function plat(x, y, z) {
    const T = P('obj_type');
    for (let i = 1; i <= T.length; i++) if (T[i - 1] === 'platform' && Math.abs(L('base_x', i) + L('obj_w', i) / 2 - x) < 0.01 && Math.abs(L('base_y', i) + L('obj_h', i) - y) < 0.01 && Math.abs(L('base_z', i) + L('obj_d', i) / 2 - z) < 0.01) return i;
    throw new Error(`no platform at ${x} ${y} ${z}`);
}
const mid = (i) => [L('obj_x', i) + L('obj_w', i) / 2, L('obj_z', i) + L('obj_d', i) / 2];
const top = (i) => L('obj_y', i) + L('obj_h', i);
// way: [{ at: () => [x, z], go: () => may it leave the ground now?, y: the height to reach before the next one }]
function play(stage, way, maxFrames = 6000) {
    let w = 0, hold = 0, still = 0, deaths = 0, lastX = 0, lastZ = 0;
    for (let f = 0; f < maxFrames; f++) {
        if (P('stage') !== stage) return { ok: true, f, deaths };
        const px = P('player_x'), py = P('player_y'), pz = P('player_z');
        const step = way[Math.min(w, way.length - 1)];
        const [tx, tz] = step.at();
        const dx = tx - px, dz = tz - pz, far = Math.hypot(dx, dz);
        for (const k of KEYS.slice(0, 4)) sim.keys.delete(k);
        const may = !step.go || step.go();
        if (may || P('on_ground') !== 1) {
            if (dz > 0.15) sim.keys.add(87); if (dz < -0.15) sim.keys.add(83);
            if (dx > 0.15) sim.keys.add(68); if (dx < -0.15) sim.keys.add(65);
        }
        const g = P('ground_obj');
        let edge = false;
        if (g > 0 && far > 0.5) { const ax = px + dx / far * 0.55, az = pz + dz / far * 0.55; edge = ax < L('obj_x', g) || ax > L('obj_x', g) + L('obj_w', g) || az < L('obj_z', g) || az > L('obj_z', g) + L('obj_d', g); }
        // blocked by a step: not getting anywhere on the ground
        still = (P('on_ground') === 1 && may && far > 0.5 && Math.hypot(px - lastX, pz - lastZ) < 0.02) ? still + 1 : 0;
        lastX = px; lastZ = pz;
        if ((edge || still > 12) && hold <= 0 && may) { sim.keys.add(32); hold = 34; still = 0; }
        // a second jump at the top of the first when the place is still higher or far
        if (hold > 0 && hold < 16 && P('on_ground') !== 1 && P('vy') < 1 && P('jumps_left') > 0 && (step.y > py + 0.3 || far > 2.5)) { sim.keys.delete(32); sim.frame(); sim.keys.add(32); hold = 30; }
        if (--hold === 4) sim.keys.delete(32);
        if (far < 0.45 && P('on_ground') === 1 && Math.abs(py - (step.y ?? py)) < 0.6) w++;
        const sx = P('start_x'), sz = P('start_z');
        sim.frame();
        // sent back: go on from the waypoint nearest the place it woke at
        if (Math.hypot(P('player_x') - px, P('player_z') - pz) > 3) {
            deaths++; hold = 0; sim.keys.delete(32);
            if (process.env.LOG) console.log(`  sent back at frame ${f}: was at (${px.toFixed(1)}, ${py.toFixed(1)}, ${pz.toFixed(1)}) going to waypoint ${w}`);
            let best = 0, bd = Infinity; way.forEach((s, i) => { const [ax, az] = s.at(); const d = Math.hypot(ax - sx, az - sz) + Math.abs((s.y ?? 0) - P('start_y')); if (d < bd) { bd = d; best = i; } });
            w = best;
        }
    }
    const s = way[Math.min(w, way.length - 1)].at();
    return { ok: false, w, deaths, at: [P('player_x'), P('player_y'), P('player_z')].map(v => +v.toFixed(2)), to: s.map(v => +v.toFixed(2)) };
}
const fixed = (x, y, z) => ({ at: () => [x, z], y });
const load = (n) => { for (const k of KEYS) sim.keys.delete(k); sim.poke('stage', n); sim.as('붓', () => sim.fn.load_stage()); sim.frame(); };
let fail = 0;
const report = (n, r) => { console.log((r.ok ? 'ok   ' : 'FAIL ') + `stage ${n}: ` + (r.ok ? `finished in ${r.f} frames, sent back ${r.deaths} times` : JSON.stringify(r))); if (!r.ok) fail++; };
sim.frame();

load(1);
report(1, play(1, [fixed(0, 0, 8), fixed(0, 1, 14), fixed(5, 2, 14), fixed(10, 2, 14), fixed(10, 3, 20), fixed(10, 3, 27), fixed(4, 4, 27)]));

load(2);
{
    const a = plat(0, 0, 5), b = plat(4.5, 0, 18), c = plat(9, 4, 23);
    report(2, play(2, [
        { at: () => mid(a), y: 0, go: () => mid(a)[1] < 6.5 },
        { at: () => [-2, 16], y: 0, go: () => mid(a)[1] > 11.5 },
        fixed(-2, 0, 20), fixed(2.4, 0, 20),
        { at: () => mid(b), y: 0, go: () => top(b) < 0.6 },
        { at: () => [9, 18], y: 4, go: () => top(b) > 3.4 },
        { at: () => mid(c), y: 4, go: () => mid(c)[0] < 10.5 },
        { at: () => [17, 28], y: 4, go: () => mid(c)[0] > 15.5 },
    ]));
}

load(3);
{
    const m1 = plat(-1, 6, 5), m2 = plat(-5, 6, -3.5);
    report(3, play(3, [
        fixed(1, 0.5, -6), fixed(2, 1, -6), fixed(3, 1.5, -6), fixed(4, 2, -6),
        fixed(5.5, 2, -3), fixed(5, 3, 1), fixed(3, 4.5, 5),
        { at: () => mid(m1), y: 6, go: () => mid(m1)[0] > -2.2 },
        { at: () => [-5, 1.3], y: 6, go: () => mid(m1)[0] < -4.3 },
        fixed(-6.1, 6, 1.3), fixed(-6.1, 6, 0),
        { at: () => [-6.1, mid(m2)[1] + 0.6], y: 6, go: () => top(m2) < 6.6 },
        { at: () => [-1, -4], y: 10, go: () => top(m2) > 9.3 },
        fixed(4, 11, -3.5), fixed(2.9, 11, -2.6), fixed(0, 12, 0),
    ]));
}
process.exit(fail ? 1 : 0);
