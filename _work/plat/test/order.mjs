// node test/order.mjs [stage] : is the painting order right? The picture the work paints is held against one
// made with a depth per pixel (a ray through every pixel to the nearest box). Wrong pixels are counted, standing
// on every platform of a stage and looking round.  SHOTS=1 saves the worst views to test/order_*.png
process.env.SS = '1';
const { createSim, W, H } = await import('../sim.mjs');
const sim = createSim();
const P = (n) => sim.peek(n);
const run = (n) => { for (let i = 0; i < n; i++) sim.frame(); };
const hex = (c) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
function reference() {
    const cx = P('cam_x'), cy = P('cam_y'), cz = P('cam_z'), cos = P('cos'), sin = P('sin'), tc = P('tilt_cos'), ts = P('tilt_sin'), zoom = Number(P('zoom'));
    const R = [cos, 0, -sin], U = [sin * ts, tc, cos * ts], F = [sin * tc, -ts, cos * tc];
    const T = P('obj_type'), st = P('state'), X = P('obj_x').map(Number), Y = P('obj_y').map(Number), Z = P('obj_z').map(Number), Wd = P('obj_w').map(Number), Hh = P('obj_h').map(Number), D = P('obj_d').map(Number), C = P('obj_color').map(Number);
    const light = P('color_light').map(hex), mid = P('color_mid').map(hex), dark = P('color_dark').map(hex);
    const boxes = [];
    const par = P('parent'), px = P('player_x'), py = P('player_y'), pz = P('player_z');
    for (let k = 0; k < T.length; k++) {
        if (T[k] === 'player') { boxes.push({ lo: [px - 0.3, py, pz - 0.3], hi: [px + 0.3, py + 0.75, pz + 0.3], c: 8, i: 1 }, { lo: [px - 0.22, py + 0.75, pz - 0.22], hi: [px + 0.22, py + 1.2, pz + 0.22], c: 6, i: 1 }); continue; }
        if (T[k] === 'mob' || st[k] == 2 || (T[k] === 'part' && st[par[k] - 1] == 2)) continue;
        boxes.push({ lo: [X[k], Y[k], Z[k]], hi: [X[k] + Wd[k], Y[k] + Hh[k], Z[k] + D[k]], c: C[k] - 1, i: k + 1 });
    }
    // (a camera inside a box, or a hand's breadth from one, is no fair view)
    if (boxes.some(b => [0, 1, 2].every(a => [cx, cy, cz][a] > b.lo[a] - 0.4 && [cx, cy, cz][a] < b.hi[a] + 0.4))) return null;
    const out = new Int32Array(W * H * 2);   // colour (as one number) and the box, per pixel
    const o = [cx, cy, cz];
    for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
        const sx = (px + 0.5 - 240) / zoom, sy = (135 - py - 0.5) / zoom;
        const d = [0, 1, 2].map(a => R[a] * sx + U[a] * sy + F[a]);
        let best = Infinity, col = 0xffffff, who = 0;
        for (const b of boxes) {
            let t0 = 0.2 / 1, t1 = Infinity, axis = -1, sign = 0;
            for (let a = 0; a < 3; a++) {
                if (Math.abs(d[a]) < 1e-12) { if (o[a] < b.lo[a] || o[a] > b.hi[a]) { t0 = Infinity; break; } continue; }
                let ta = (b.lo[a] - o[a]) / d[a], tb = (b.hi[a] - o[a]) / d[a], s = -1;
                if (ta > tb) { const t = ta; ta = tb; tb = t; s = 1; }
                if (ta > t0) { t0 = ta; axis = a; sign = s; }
                if (tb < t1) t1 = tb;
            }
            if (t0 <= t1 && t0 < best && axis >= 0) {
                best = t0; who = b.i;
                const c = axis === 1 ? (sign > 0 ? light[b.c] : dark[b.c]) : axis === 0 ? mid[b.c] : dark[b.c];
                col = c[0] << 16 | c[1] << 8 | c[2];
            }
        }
        out[(py * W + px) * 2] = col; out[(py * W + px) * 2 + 1] = who;
    }
    return out;
}
let last = null;
async function dump(name) {
    const sharp = (await import('node:module')).createRequire(new URL('../../../entry-vibe-coding/package.json', import.meta.url))('sharp');
    const buf = Buffer.alloc(W * H * 3 * 2);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = y * W + x, c = last.ref[k * 2]; for (let q = 0; q < 3; q++) { buf[(y * W * 2 + x) * 3 + q] = last.pic[k * 3 + q]; buf[(y * W * 2 + W + x) * 3 + q] = (c >> (16 - 8 * q)) & 255; } }
    await sharp(buf, { raw: { width: W * 2, height: H, channels: 3 } }).png().toFile(name);
}
// wrong pixels, not counting the shadow under the player and the one-pixel seams of edges
function wrong() {
    const ref = reference(), pic = sim.compose();
    if (!ref) return { bad: 0, who: new Map(), skip: true };
    last = { ref, pic: Uint8Array.from(pic) };
    let seen = 0;
    for (let k = 0; k < W * H; k++) if (ref[k * 2 + 1] === 1) seen++;
    if (seen < 20) return { bad: 0, who: new Map(), skip: true };
    const shadow = P('shadow_obj');
    let bad = 0; const who = new Map();
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
        const k = y * W + x, c = pic[k * 3] << 16 | pic[k * 3 + 1] << 8 | pic[k * 3 + 2];
        if (c === ref[k * 2]) continue;
        // an edge: some neighbour of the reference has this colour
        let near = false;
        for (const dk of [-1, 1, -W, W, -W - 1, -W + 1, W - 1, W + 1]) if (ref[(k + dk) * 2] === c) near = true;
        if (near) continue;
        if (ref[k * 2 + 1] === shadow) continue;
        bad++; who.set(ref[k * 2 + 1], (who.get(ref[k * 2 + 1]) || 0) + 1);
    }
    return { bad, who };
}
const stages = process.argv[2] ? [Number(process.argv[2])] : [1, 2, 3];
let worstAll = 0, total = 0, views = 0, badViews = 0;
for (const stage of stages) {
    run(2);
    sim.poke('stage', stage); sim.as('붓', () => sim.fn.load_stage()); run(2);
    const T = P('obj_type');
    const spots = [];
    T.forEach((t, k) => { if (t === 'platform' && Number(P('period')[k]) === 0 && Number(P('obj_w')[k]) >= 1.5 && Number(P('obj_d')[k]) >= 1.5) spots.push([Number(P('obj_x')[k]) + Number(P('obj_w')[k]) / 2, Number(P('obj_y')[k]) + Number(P('obj_h')[k]), Number(P('obj_z')[k]) + Number(P('obj_d')[k]) / 2]); });
    // (standing on the goal would load the next stage)
    const goals = []; T.forEach((t, k) => { if (t === 'goal') goals.push([Number(P('obj_x')[k]) + 0.5, Number(P('obj_z')[k]) + 0.5]); });
    for (let q = spots.length - 1; q >= 0; q--) if (goals.some(([gx, gz]) => Math.hypot(gx - spots[q][0], gz - spots[q][2]) < 1.5)) spots[q][0] += 1.4;
    // (not inside a flag, a gear, a spike or a mob standing there)
    T.forEach((t, k) => { if (['flag', 'gear', 'spike', 'mob', 'deco'].includes(t)) for (const sp of spots) { const ox = Number(P('obj_x')[k]) + Number(P('obj_w')[k]) / 2, oz = Number(P('obj_z')[k]) + Number(P('obj_d')[k]) / 2; if (Math.abs(ox - sp[0]) < 0.9 && Math.abs(oz - sp[2]) < 0.9 && Math.abs(Number(P('obj_y')[k]) - sp[1]) < 2) { sp[0] -= 1.1; sp[2] -= 1.1; } } });
    let worst = { bad: 0 };
    for (const [x, y, z] of spots) for (const tilt of [12, 25, 55]) {
        sim.poke('start_x', x); sim.poke('start_y', y); sim.poke('start_z', z);
        sim.poke('player_x', x); sim.poke('player_y', y + 0.01); sim.poke('player_z', z); sim.poke('vy', 0); sim.poke('cam_tilt', tilt);
        // looking round as a player would: 2 degrees a frame, counted every 30 degrees
        for (let a = 0; a < 360; a += 2) {
            sim.poke('cam_angle', a); sim.poke('player_x', x); sim.poke('player_z', z);
            sim.frame();
            if (a % 30 !== 0) continue;
            if (process.env.STILL) for (let q = 0; q < 40; q++) { sim.poke('player_x', x); sim.poke('player_z', z); sim.frame(); }
            const r = wrong();
            if (r.skip) continue;
            views++; total += r.bad; if (r.bad > 60) { badViews++; if (process.env.LIST) console.log(`  ${r.bad} at (${x}, ${y}, ${z}) angle ${a} tilt ${tilt}: ` + [...r.who].sort((p, q) => q[1] - p[1]).slice(0, 3).map(([i, n]) => `${i}:${P('obj_type')[i - 1]}(${n})`).join(' ')); }
            if (r.bad > worst.bad) { worst = { ...r, x, y, z, a, tilt }; if (process.env.SHOTS) await dump(`test/order_${stage}.png`); }
        }
    }
    const names = [...(worst.who || [])].sort((p, q) => q[1] - p[1]).slice(0, 4).map(([i, n]) => `${i}:${P('obj_type')[i - 1]}(${n})`).join(' ');
    console.log(`stage ${stage}: ${spots.length} places, worst view ${worst.bad} wrong pixels at (${worst.x}, ${worst.y}, ${worst.z}) angle ${worst.a} tilt ${worst.tilt} | hidden boxes ${names}`);
    worstAll = Math.max(worstAll, worst.bad);
}
console.log(`views ${views}, with more than 60 wrong pixels ${badViews}, wrong pixels a view ${(total / views).toFixed(1)}`);
process.exit(badViews ? 1 : 0);
