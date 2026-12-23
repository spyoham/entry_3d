// Build-time side of the triangle meshes: each mesh in its own space (it stands on y = 0 around the
// origin, its front towards +x), its triangles and its BVH, written out as EJS list literals.
// The work places copies of them (instances: a position, a turn about y, a size), so a mesh and its
// tree never change while the work runs.
//
//    1  a sports car: assets/sportsCar.obj by Teh_Bucket (OpenGameArt, CC0)
//    2  a chess knight    3  a spinning top    4  a glass pyramid      (the town's statues)
//    5  a saloon car      6  the same as a taxi (a lit sign on its roof)
//    7  the same as a police car (a bar of lights on its roof)
//    8  a van             9  a lorry with a box                10  a bus
//   11  a person standing, 12 and 13 in mid-stride (left foot forward, right foot forward), 14 lying
//   15  a beacon: a tall thin column of light on a flat ring
//   16  a person aiming a gun   17  a parachute (it hangs from the origin)
//   18  a motorbike, 19 with its rider   20  a bicycle, 21 with its rider
//   22  a helicopter (without its rotor), 23 its rotor   24  a digger
//   (28 on: v0.4, see there)
//
// A triangle's class says what it is made of (shade.js, the lists KA.. KE):
//    0 3  the instance's paint       1 glass          2 tyre            4 skin
//    5 trousers     6 hair, shoes    7 the beacon's light (the instance's colour)
//   17 leaves  18 dark wood, straw's end
//    8 head lamp    9 tail lamp     10 11 the police bar's red and blue
//   12 the taxi's sign              13 bumpers, the lorry's frame      14 white     15 black    16 wheel hub
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
const HERE = path.dirname(url.fileURLToPath(import.meta.url));

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.sqrt(dot(a, a));

function builder(scale = 1) {
    const V = [], T = [];
    const P = (x, y, z) => { V.push([x * scale, y * scale, z * scale]); return V.length - 1; };
    const tri = (a, b, c, cls) => T.push({ v: [a, b, c], cls });
    const quad = (a, b, c, d, cls) => { tri(a, b, c, cls); tri(a, c, d, cls); };
    const b = { V, T, P, tri, quad };
    // a box; `turn`: [pivot x, pivot y, degrees] turns it about the line through the pivot that runs along z
    b.box = (x0, x1, y0, y1, z0, z1, cls, turn = null) => {
        const pt = (x, y, z) => {
            if (!turn) return P(x, y, z);
            const [px, py, deg] = turn, c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180);
            return P(px + (x - px) * c - (y - py) * s, py + (x - px) * s + (y - py) * c, z);
        };
        const v = [pt(x0, y0, z0), pt(x1, y0, z0), pt(x1, y1, z0), pt(x0, y1, z0), pt(x0, y0, z1), pt(x1, y0, z1), pt(x1, y1, z1), pt(x0, y1, z1)];
        quad(v[0], v[3], v[2], v[1], cls); quad(v[4], v[5], v[6], v[7], cls);
        quad(v[0], v[1], v[5], v[4], cls); quad(v[3], v[7], v[6], v[2], cls);
        quad(v[0], v[4], v[7], v[3], cls); quad(v[1], v[2], v[6], v[5], cls);
    };
    // a side view (x, y; counter-clockwise) with a thickness: from z = -w to z = +w
    b.extrude = (prof, w, cls, { bottom = true } = {}) => {
        // (an outline given clockwise is taken the other way round)
        let area2 = 0;
        for (let i = 0; i < prof.length; i++) { const j = (i + 1) % prof.length; area2 += prof[i][0] * prof[j][1] - prof[j][0] * prof[i][1]; }
        if (area2 < 0) prof = [...prof].reverse();
        const front = prof.map(([x, y]) => P(x, y, w)), back = prof.map(([x, y]) => P(x, y, -w));
        for (const [a, c, d] of earClip(prof)) { tri(front[a], front[c], front[d], cls); tri(back[a], back[d], back[c], cls); }
        for (let i = 0; i < prof.length; i++) {
            const j = (i + 1) % prof.length;
            if (!bottom && i === 0) continue;       // (the first edge is the underside)
            quad(front[i], back[i], back[j], front[j], cls);
        }
    };
    // a flat four-cornered piece given by its corners
    b.plate = (p0, p1, p2, p3, cls) => quad(P(...p0), P(...p1), P(...p2), P(...p3), cls);
    // a pane on the slanted edge of a side view from (xa, ya) up to (xb, yb), from z = -w to +w, a little
    // off the body; f0..f1: the part of the edge it takes
    b.pane = (xa, ya, xb, yb, w, cls, f0 = 0.08, f1 = 0.92, off = 0.014) => {
        const dx = xb - xa, dy = yb - ya, l = Math.hypot(dx, dy);
        // (the outward side of a counter-clockwise outline is to the right of the way round it)
        const nx = dy / l * off, ny = -dx / l * off;
        const A = [xa + dx * f0 + nx, ya + dy * f0 + ny], B = [xa + dx * f1 + nx, ya + dy * f1 + ny];
        quad(P(A[0], A[1], -w), P(A[0], A[1], w), P(B[0], B[1], w), P(B[0], B[1], -w), cls);
    };
    // a wheel: its axle along z at (x, r), its outer face at z = zo (side: +1 or -1), `wide` thick
    b.wheel = (x, r, zo, wide, side, SEG = 8) => {
        const out = [], inn = [];
        for (let j = 0; j < SEG; j++) {
            const a = (j + 0.5) * 2 * Math.PI / SEG;
            out.push(P(x + r * Math.cos(a), r + r * Math.sin(a), side * zo));
            inn.push(P(x + r * Math.cos(a), r + r * Math.sin(a), side * (zo - wide)));
        }
        for (let j = 0; j < SEG; j++) { const j1 = (j + 1) % SEG; quad(out[j], inn[j], inn[j1], out[j1], 2); }
        // the tyre's wall and the hub in it
        const hub = [];
        for (let j = 0; j < SEG; j++) {
            const a = (j + 0.5) * 2 * Math.PI / SEG;
            hub.push(P(x + r * 0.55 * Math.cos(a), r + r * 0.55 * Math.sin(a), side * (zo + 0.004)));
        }
        for (let j = 0; j < SEG; j++) { const j1 = (j + 1) % SEG; quad(out[j], out[j1], hub[j1], hub[j], 2); }
        for (let j = 1; j + 1 < SEG; j++) tri(hub[0], hub[j], hub[j + 1], 16);
    };
    return b;
}

// a simple polygon (counter-clockwise, x and y) into triangles, by cutting ears
function earClip(pts) {
    const idx = pts.map((_, i) => i), out = [];
    const area = (a, b, c) => (pts[b][0] - pts[a][0]) * (pts[c][1] - pts[a][1]) - (pts[b][1] - pts[a][1]) * (pts[c][0] - pts[a][0]);
    const inside = (p, a, b, c) => area(a, b, p) >= 0 && area(b, c, p) >= 0 && area(c, a, p) >= 0;
    let guard = 0;
    while (idx.length > 3 && guard++ < 10000) {
        let cut = false;
        for (let i = 0; i < idx.length; i++) {
            const a = idx[(i + idx.length - 1) % idx.length], b = idx[i], c = idx[(i + 1) % idx.length];
            if (area(a, b, c) <= 1e-9) continue;
            if (idx.some(p => p !== a && p !== b && p !== c && inside(p, a, b, c))) continue;
            out.push([a, b, c]); idx.splice(i, 1); cut = true; break;
        }
        if (!cut) throw new Error('earClip: no ear (is the outline counter-clockwise and simple?)');
    }
    out.push([idx[0], idx[1], idx[2]]);
    return out;
}

// ---- 1: the sports car (4.5 m long, nose towards +x) ----
function sportsCar() {
    const src = fs.readFileSync(path.join(HERE, 'assets', 'sportsCar.obj'), 'utf8').split(/\r?\n/);
    const ov = [], faces = [];
    for (const l of src) {
        const p = l.trim().split(/\s+/);
        if (p[0] === 'v') ov.push(p.slice(1, 4).map(Number));
        if (p[0] === 'f') { const ix = p.slice(1).map(s => parseInt(s) - 1); for (let k = 1; k + 1 < ix.length; k++) faces.push([ix[0], ix[k], ix[k + 1]]); }
    }
    // the model: nose towards -x, 5.5 long, wheels at x = -1.58 and 1.53
    const S = 4.5 / 5.5;
    const { V, T, P, tri } = builder(1);
    const xs = ov.map(v => v[0]), mid = (Math.min(...xs) + Math.max(...xs)) / 2;
    const weld = new Map();
    // (turned half round: x and z change sign, which keeps the triangles' winding)
    const vid = (i) => { const k = ov[i].map(x => x.toFixed(4)).join(','); if (!weld.has(k)) weld.set(k, P(-(ov[i][0] - mid) * S, Math.max(0, ov[i][1] - 0.03) * S, -ov[i][2] * S)); return weld.get(k); };
    for (const f of faces) {
        const p = f.map(i => ov[i]), n0 = cross(sub(p[1], p[0]), sub(p[2], p[0])), nl = len(n0);
        if (nl < 1e-9) continue;
        const n = n0.map(x => x / nl), c = [0, 1, 2].map(a => (p[0][a] + p[1][a] + p[2][a]) / 3);
        // left out: the wing mirrors (28 slivers)
        if (p.every(q => Math.abs(q[2]) > 1.0 && q[1] > 0.86 && q[0] > -1.05 && q[0] < -0.7)) continue;
        const wheel = [-1.58, 1.53].some(xw => p.every(q => Math.hypot(q[0] - xw, q[1] - 0.45) < 0.52 && Math.abs(q[2]) > 0.8));
        const windscreen = Math.abs(n[0] + 0.28) < 0.05 && n[1] > 0.94 && c[1] > 1.0;
        const sideGlass = n[1] > 0.55 && n[1] < 0.68 && Math.abs(n[2]) > 0.7 && c[1] > 0.98;
        tri(vid(f[0]), vid(f[1]), vid(f[2]), wheel ? 2 : (windscreen || sideGlass) ? 1 : 0);
    }
    return { V, T };
}

// ---- 2: the knight (2.7 tall) ----
function knight() {
    const { V, T, P, tri, quad } = builder(1.12);
    const prof = [[0.80, 0], [0.80, 0.13], [0.64, 0.25], [0.46, 0.34], [0.50, 0.50], [0.40, 0.62]];
    const SEG = 12;
    const ring = prof.map(([r, y]) => Array.from({ length: SEG }, (_, j) => { const a = j * 2 * Math.PI / SEG; return P(r * Math.cos(a), y, r * Math.sin(a)); }));
    for (let k = 0; k + 1 < prof.length; k++) for (let j = 0; j < SEG; j++) { const j1 = (j + 1) % SEG; quad(ring[k][j], ring[k + 1][j], ring[k + 1][j1], ring[k][j1], 3); }
    const top = prof.length - 1, cen = P(0, prof[top][1], 0);
    for (let j = 0; j < SEG; j++) tri(cen, ring[top][(j + 1) % SEG], ring[top][j], 3);
    // the head and neck: a side view (it looks along +x), with a thickness
    const side = [[-0.36, 0.62], [-0.44, 1.10], [-0.36, 1.58], [-0.20, 1.98], [-0.04, 2.20], [0.03, 2.42], [0.14, 2.20], [0.34, 2.05],
        [0.62, 1.74], [0.71, 1.55], [0.58, 1.44], [0.36, 1.50], [0.21, 1.38], [0.31, 1.04], [0.38, 0.62]].reverse();
    const W = 0.19;
    const front = side.map(([x, y]) => P(x, y, W)), back = side.map(([x, y]) => P(x, y, -W));
    for (const [a, b, c] of earClip(side)) { tri(front[a], front[b], front[c], 3); tri(back[a], back[c], back[b], 3); }
    for (let i = 0; i < side.length; i++) {
        const j = (i + 1) % side.length;
        if (side[i][1] === 0.62 && side[j][1] === 0.62) continue;      // the foot of the neck sits on the base
        quad(front[i], back[i], back[j], front[j], 3);
    }
    return { V, T };
}

// ---- 3: the top (0.75 tall) ----
function spinTop() {
    const { V, T, P, tri, quad } = builder(0.9);
    const prof = [[0.10, 0.11], [0.34, 0.30], [0.30, 0.40], [0.08, 0.50], [0.07, 0.80]];
    const SEG = 16;
    const ring = prof.map(([r, y]) => Array.from({ length: SEG }, (_, j) => { const a = j * 2 * Math.PI / SEG; return P(r * Math.cos(a), y, r * Math.sin(a)); }));
    const tip = P(0, 0, 0), cap = P(0, 0.83, 0);
    for (let j = 0; j < SEG; j++) { const j1 = (j + 1) % SEG; tri(tip, ring[0][j], ring[0][j1], 3); tri(cap, ring[prof.length - 1][j1], ring[prof.length - 1][j], 3); }
    for (let k = 0; k + 1 < prof.length; k++) for (let j = 0; j < SEG; j++) { const j1 = (j + 1) % SEG; quad(ring[k][j], ring[k + 1][j], ring[k + 1][j1], ring[k][j1], 3); }
    return { V, T };
}

// ---- 4: a pyramid (base 2 x 2, 1.3 tall) ----
function pyramid() {
    const { V, T, P, tri } = builder(1);
    const b = [P(-1, 0, -1), P(1, 0, -1), P(1, 0, 1), P(-1, 0, 1)], apex = P(0, 1.3, 0);
    for (let i = 0; i < 4; i++) tri(b[(i + 1) % 4], b[i], apex, 1);
    return { V, T };
}

// ---- 5, 6, 7: a saloon car (4.4 long, 1.76 wide, 1.42 high), plain, as a taxi, as a police car ----
function saloon(kind) {
    const b = builder(1);
    const W = 0.88, WC = 0.78;
    b.extrude([[-2.2, 0.30], [2.2, 0.30], [2.2, 0.60], [2.12, 0.74], [0.95, 0.86], [-1.45, 0.86], [-2.14, 0.84], [-2.2, 0.62]], W, 0);
    // the cabin: a block of glass under a roof, a post behind each front door
    b.extrude([[-1.42, 0.86], [0.92, 0.86], [0.42, 1.38], [-0.92, 1.38]], WC, 1, { bottom: false });
    b.extrude([[-0.95, 1.38], [0.45, 1.38], [0.40, 1.42], [-0.90, 1.42]], WC + 0.005, kind === 'police' ? 15 : 0);
    for (const s of [1, -1]) b.plate([-0.30, 0.86, s * (WC + 0.006)], [-0.18, 0.86, s * (WC + 0.006)], [-0.18, 1.38, s * (WC + 0.006)], [-0.30, 1.38, s * (WC + 0.006)], kind === 'police' ? 15 : 0);
    for (const s of [1, -1]) {
        b.plate([2.21, 0.47, s * 0.45], [2.21, 0.47, s * 0.82], [2.21, 0.59, s * 0.82], [2.21, 0.59, s * 0.45], 8);
        b.plate([-2.21, 0.50, s * 0.45], [-2.21, 0.50, s * 0.84], [-2.21, 0.61, s * 0.84], [-2.21, 0.61, s * 0.45], 9);
        b.wheel(1.35, 0.33, 0.9, 0.2, s);
        b.wheel(-1.35, 0.33, 0.9, 0.2, s);
    }
    b.plate([2.212, 0.30, -0.86], [2.212, 0.30, 0.86], [2.212, 0.43, 0.86], [2.212, 0.43, -0.86], 13);
    b.plate([-2.212, 0.30, -0.86], [-2.212, 0.30, 0.86], [-2.212, 0.45, 0.86], [-2.212, 0.45, -0.86], 13);
    if (kind === 'taxi') b.box(-0.17, 0.17, 1.42, 1.57, -0.3, 0.3, 12);
    if (kind === 'police') {
        b.box(-0.13, 0.13, 1.42, 1.55, -0.52, -0.02, 10);
        b.box(-0.13, 0.13, 1.42, 1.55, 0.02, 0.52, 11);
        // a dark band along the doors
        for (const s of [1, -1]) b.plate([-1.3, 0.5, s * (W + 0.006)], [0.9, 0.5, s * (W + 0.006)], [0.9, 0.66, s * (W + 0.006)], [-1.3, 0.66, s * (W + 0.006)], 15);
    }
    return b;
}

// ---- 8: a van (4.8 long, 1.9 wide, 1.9 high) ----
function van() {
    const b = builder(1);
    const W = 0.95;
    b.extrude([[-2.4, 0.34], [2.4, 0.34], [2.4, 0.9], [2.25, 1.02], [1.5, 1.9], [-2.4, 1.9]], W, 0);
    b.pane(2.25, 1.02, 1.5, 1.9, 0.82, 1, 0.1, 0.9);
    for (const s of [1, -1]) {
        b.plate([0.45, 1.15, s * (W + 0.008)], [1.5, 1.15, s * (W + 0.008)], [1.22, 1.72, s * (W + 0.008)], [0.45, 1.72, s * (W + 0.008)], 1);
        b.plate([2.41, 0.6, s * 0.5], [2.41, 0.6, s * 0.86], [2.41, 0.78, s * 0.86], [2.41, 0.78, s * 0.5], 8);
        b.plate([-2.41, 0.55, s * 0.74], [-2.41, 0.55, s * 0.9], [-2.41, 1.0, s * 0.9], [-2.41, 1.0, s * 0.74], 9);
        b.wheel(1.5, 0.36, 0.97, 0.22, s);
        b.wheel(-1.45, 0.36, 0.97, 0.22, s);
    }
    b.plate([-2.41, 1.2, -0.68], [-2.41, 1.2, 0.68], [-2.41, 1.72, 0.68], [-2.41, 1.72, -0.68], 1);
    b.plate([2.412, 0.34, -0.93], [2.412, 0.34, 0.93], [2.412, 0.5, 0.93], [2.412, 0.5, -0.93], 13);
    b.plate([-2.412, 0.34, -0.93], [-2.412, 0.34, 0.93], [-2.412, 0.5, 0.93], [-2.412, 0.5, -0.93], 13);
    return b;
}

// ---- 9: a lorry with a box (6 long, 2.24 wide, 2.85 high) ----
function lorry() {
    const b = builder(1);
    const W = 1.02;
    b.extrude([[1.0, 0.42], [3.0, 0.42], [3.0, 1.25], [2.86, 1.36], [2.5, 2.15], [1.0, 2.15]], W, 0);
    b.pane(2.86, 1.36, 2.5, 2.15, 0.9, 1, 0.1, 0.9);
    b.box(-3.0, 0.92, 0.85, 2.85, -1.12, 1.12, 14);
    b.box(-3.0, 1.0, 0.45, 0.85, -0.8, 0.8, 13);
    for (const s of [1, -1]) {
        b.plate([1.45, 1.42, s * (W + 0.008)], [2.5, 1.42, s * (W + 0.008)], [2.28, 2.0, s * (W + 0.008)], [1.45, 2.0, s * (W + 0.008)], 1);
        b.plate([3.01, 0.7, s * 0.55], [3.01, 0.7, s * 0.92], [3.01, 0.9, s * 0.92], [3.01, 0.9, s * 0.55], 8);
        b.plate([-3.01, 0.5, s * 0.5], [-3.01, 0.5, s * 0.78], [-3.01, 0.8, s * 0.78], [-3.01, 0.8, s * 0.5], 9);
        b.wheel(2.1, 0.45, 1.1, 0.28, s);
        b.wheel(-1.9, 0.45, 1.1, 0.28, s);
    }
    b.plate([3.012, 0.42, -1.0], [3.012, 0.42, 1.0], [3.012, 0.62, 1.0], [3.012, 0.62, -1.0], 13);
    return b;
}

// ---- 10: a bus (10 long, 2.44 wide, 3 high) ----
function bus() {
    const b = builder(1);
    const W = 1.22;
    b.extrude([[-5, 0.38], [5, 0.38], [5, 1.25], [4.88, 3.0], [-5, 3.0]], W, 0);
    b.pane(5, 1.25, 4.88, 3.0, 1.1, 1, 0.08, 0.8);
    for (const s of [1, -1]) {
        b.plate([-4.6, 1.45, s * (W + 0.008)], [4.3, 1.45, s * (W + 0.008)], [4.3, 2.4, s * (W + 0.008)], [-4.6, 2.4, s * (W + 0.008)], 1);
        b.plate([-4.9, 0.6, s * (W + 0.008)], [4.9, 0.6, s * (W + 0.008)], [4.9, 0.95, s * (W + 0.008)], [-4.9, 0.95, s * (W + 0.008)], 14);
        b.plate([5.01, 0.7, s * 0.6], [5.01, 0.7, s * 1.05], [5.01, 0.92, s * 1.05], [5.01, 0.92, s * 0.6], 8);
        b.plate([-5.01, 0.7, s * 0.7], [-5.01, 0.7, s * 1.08], [-5.01, 1.0, s * 1.08], [-5.01, 1.0, s * 0.7], 9);
        b.wheel(3.3, 0.5, 1.24, 0.3, s);
        b.wheel(-2.9, 0.5, 1.24, 0.3, s);
    }
    b.plate([-5.01, 1.5, -1.0], [-5.01, 1.5, 1.0], [-5.01, 2.4, 1.0], [-5.01, 2.4, -1.0], 1);
    b.plate([5.012, 0.38, -1.2], [5.012, 0.38, 1.2], [5.012, 0.6, 1.2], [5.012, 0.6, -1.2], 13);
    return b;
}

// ---- 11 to 14: a person (1.74 tall); swing: how far the legs and arms are from straight down, in degrees ----
function person(swing, lying = false, aim = false) {
    const b = builder(1);
    // legs (the left one is at z < 0), with a shoe each
    for (const s of [-1, 1]) {
        const a = s * swing, hip = [0, 0.84, a];
        b.box(-0.085, 0.085, 0.07, 0.84, s * 0.11 - 0.08, s * 0.11 + 0.08, 5, hip);
        b.box(-0.09, 0.16, 0, 0.07, s * 0.11 - 0.085, s * 0.11 + 0.085, 6, hip);
    }
    b.box(-0.13, 0.13, 0.84, 1.42, -0.2, 0.2, 0);
    // arms swing against the legs; a hand at the end of each
    for (const s of [-1, 1]) {
        // (aiming: both arms straight out in front, the gun in the hands)
        const a = aim ? 84 : -s * swing * 0.8, sh = [0, 1.38, a], z = aim ? s * 0.17 : s * 0.26;
        b.box(-0.06, 0.06, 0.9, 1.42, z - 0.055, z + 0.055, 0, sh);
        b.box(-0.05, 0.05, 0.78, 0.9, z - 0.045, z + 0.045, 4, sh);
    }
    if (aim) { b.box(0.5, 0.82, 1.36, 1.44, -0.03, 0.03, 15); b.box(0.5, 0.58, 1.22, 1.36, -0.03, 0.03, 15); }
    b.box(-0.1, 0.1, 1.45, 1.68, -0.095, 0.095, 4);
    b.box(-0.115, 0.108, 1.62, 1.74, -0.105, 0.105, 6); // (hair never in one plane with the face: test/flush.mjs)
    if (lying) for (const v of b.V) { const [x, y] = v; v[0] = y - 0.87; v[1] = 0.14 - x; }
    return b;
}

// ---- 15: a beacon (40 tall, its ring 3 across) ----
function beacon() {
    const b = builder(1);
    const SEG = 6, col = [], top = [], ring = [];
    for (let j = 0; j < SEG; j++) {
        const a = j * 2 * Math.PI / SEG;
        col.push(b.P(0.3 * Math.cos(a), 0, 0.3 * Math.sin(a)));
        top.push(b.P(0.3 * Math.cos(a), 40, 0.3 * Math.sin(a)));
        ring.push(b.P(3 * Math.cos(a), 0.06, 3 * Math.sin(a)));
    }
    const mid = b.P(0, 0.06, 0);
    for (let j = 0; j < SEG; j++) {
        const j1 = (j + 1) % SEG;
        b.quad(col[j], top[j], top[j1], col[j1], 7);
        b.tri(mid, ring[j1], ring[j], 7);
    }
    return b;
}

// ---- 25: a flame: a cone 40 tall and 26 across at its foot, of the beacon's light (drawn small)
function flame() {
    const b = builder(1);
    const SEG = 6, foot = [];
    for (let j = 0; j < SEG; j++) { const a = j * 2 * Math.PI / SEG; foot.push(b.P(13 * Math.cos(a), 0, 13 * Math.sin(a))); }
    const tip = b.P(0, 40, 0), mid = b.P(0, 0, 0);
    for (let j = 0; j < SEG; j++) { const j1 = (j + 1) % SEG; b.tri(foot[j], tip, foot[j1], 7); b.tri(mid, foot[j1], foot[j], 7); }
    return b;
}

// ---- 26: a delivery drone: a body, four arms with rotors, a box under it, a red lamp
function drone() {
    const b = builder(1);
    b.box(-0.22, 0.22, 0.2, 0.36, -0.16, 0.16, 14);
    b.box(-0.16, 0.16, 0, 0.2, -0.13, 0.13, 3);
    b.box(-0.5, 0.5, 0.26, 0.31, -0.03, 0.03, 13, null);
    b.box(-0.03, 0.03, 0.26, 0.31, -0.5, 0.5, 13, null);
    for (const [x, z] of [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]) b.box(x - 0.22, x + 0.22, 0.33, 0.35, z - 0.22, z + 0.22, 15);
    b.box(0.2, 0.25, 0.24, 0.3, -0.04, 0.04, 9);
    return b;
}

// ---- 27: the crown of a palm: nine fronds about the top of the trunk (the origin), each a rib
// that rises and then hangs, with a row of leaflets falling away on either side of it
function palmCrown() {
    const b = builder(1);
    const N = 9;
    for (let j = 0; j < N; j++) {
        const a = (j + 0.13 * Math.sin(j * 2.4)) * 2 * Math.PI / N, c = Math.cos(a), s = Math.sin(a);
        const low = j % 2, len = 1 - 0.12 * ((j * 5) % 3);
        // stations along the rib: [how far out, how high, half the frond's width]
        const st = low
            ? [[0.1, 0.05, 0.1], [1.0 * len, 0.3, 0.52], [2.0 * len, -0.25, 0.5], [2.9 * len, -1.35, 0.06]]
            : [[0.1, 0.15, 0.1], [1.1 * len, 0.95, 0.5], [2.2 * len, 0.85, 0.52], [3.2 * len, -0.1, 0.06]];
        const rib = [], lf = [], rt = [];
        for (const [r, y, w] of st) {
            rib.push(b.P(r * c, y, r * s));
            lf.push(b.P(r * c - w * s, y - 0.42 * w, r * s + w * c));
            rt.push(b.P(r * c + w * s, y - 0.42 * w, r * s - w * c));
        }
        for (let k = 0; k + 1 < st.length; k++) {
            b.quad(rib[k], rib[k + 1], lf[k + 1], lf[k], 0);
            b.quad(rib[k], rt[k], rt[k + 1], rib[k + 1], 0);
        }
    }
    // the heart of the crown, and a few nuts under it
    b.box(-0.2, 0.2, -0.25, 0.2, -0.2, 0.2, 0);
    for (const [x, z] of [[0.24, 0.05], [-0.1, 0.24], [-0.14, -0.2]]) b.box(x - 0.11, x + 0.11, -0.42, -0.2, z - 0.11, z + 0.11, 5);
    return b;
}

// ---- 17: a parachute: a canopy 5.6 across, 3.4 above the origin, on eight lines ----
function chute() {
    const b = builder(1);
    const SEG = 8, rim = [], mid = [];
    for (let j = 0; j < SEG; j++) {
        const a = j * 2 * Math.PI / SEG;
        rim.push(b.P(2.8 * Math.cos(a), 2.5, 2.8 * Math.sin(a)));
        mid.push(b.P(1.7 * Math.cos(a), 3.25, 1.7 * Math.sin(a)));
    }
    const top = b.P(0, 3.5, 0), o = b.P(0, 0, 0);
    for (let j = 0; j < SEG; j++) {
        const j1 = (j + 1) % SEG, cls = j % 2 ? 14 : 0;
        b.quad(rim[j], mid[j], mid[j1], rim[j1], cls);
        b.tri(mid[j], top, mid[j1], cls);
        // a line: a sliver from the rim down to the harness
        b.tri(rim[j], b.P(2.74 * Math.cos(j * 2 * Math.PI / SEG + 0.03), 2.5, 2.74 * Math.sin(j * 2 * Math.PI / SEG + 0.03)), o, 15);
    }
    return b;
}

// a wheel as thin as a bicycle's or a motorbike's: a disc about (x, r), w half its thickness
function disc(b, x, r, w, cls = 2, SEG = 8) {
    const prof = [];
    for (let j = 0; j < SEG; j++) { const a = (j + 0.5) * 2 * Math.PI / SEG; prof.push([x + r * Math.cos(a), r + r * Math.sin(a)]); }
    b.extrude(prof, w, cls);
}
// somebody sitting on a saddle at (sx, sy), leaning forward to bars at (hx, hy): cls the jacket, helmet the helmet
function rider(b, sx, sy, hx, hy, footY, cls, helmet) {
    const lean = Math.atan2(hx - sx - 0.18, 0.62) * 180 / Math.PI * 0.55;
    // the trunk, turned forward about the hips
    b.box(sx - 0.11, sx + 0.13, sy, sy + 0.6, -0.19, 0.19, cls, [sx, sy, -lean]);
    const c = Math.cos(lean * Math.PI / 180), sn = Math.sin(lean * Math.PI / 180);
    const shx = sx + 0.56 * sn, shy = sy + 0.56 * c;
    // the head in its helmet
    b.box(shx - 0.02, shx + 0.22, shy + 0.04, shy + 0.3, -0.12, 0.12, helmet);
    b.box(shx + 0.2, shx + 0.23, shy + 0.1, shy + 0.22, -0.09, 0.09, 1);
    for (const s of [-1, 1]) {
        // an arm from the shoulder to the bar
        const al = Math.hypot(hx - shx, hy - shy), aa = Math.atan2(hy - shy, hx - shx) * 180 / Math.PI;
        b.box(shx, shx + al, shy - 0.05, shy + 0.05, s * 0.2 - 0.05, s * 0.2 + 0.05, cls, [shx, shy, aa]);
        // the thigh forward, the shin down to the foot rest
        b.box(sx, sx + 0.42, sy - 0.02, sy + 0.12, s * 0.17 - 0.07, s * 0.17 + 0.07, 5, [sx, sy + 0.05, -12]);
        b.box(sx + 0.36, sx + 0.48, footY, sy + 0.04, s * 0.17 - 0.06, s * 0.17 + 0.06, 5);
        b.box(sx + 0.34, sx + 0.58, footY - 0.07, footY, s * 0.17 - 0.06, s * 0.17 + 0.06, 6);
    }
}

// somebody sitting on a seat at (sx, sy, sz), bareheaded, the hands on a wheel at (hx, hy)
function driver(b, sx, sy, sz, hx, hy, footY) {
    b.box(sx - 0.12, sx + 0.12, sy, sy + 0.56, sz - 0.2, sz + 0.2, 14, [sx, sy, 5]);
    b.box(sx - 0.13, sx + 0.07, sy + 0.6, sy + 0.82, sz - 0.095, sz + 0.095, 4);
    b.box(sx - 0.15, sx + 0.078, sy + 0.77, sy + 0.88, sz - 0.105, sz + 0.105, 6);
    const x = sx - 0.02, y = sy + 0.46, l = Math.hypot(hx - x, hy - y), a = Math.atan2(hy - y, hx - x) * 180 / Math.PI;
    for (const s of [-1, 1]) {
        b.box(x, x + l * 0.8, y - 0.05, y + 0.05, sz + s * 0.2 - 0.05, sz + s * 0.2 + 0.05, 14, [x, y, a]);
        b.box(x + l * 0.8, x + l, y - 0.045, y + 0.045, sz + s * 0.2 - 0.045, sz + s * 0.2 + 0.045, 4, [x, y, a]);
        b.box(sx - 0.05, sx + 0.44, sy, sy + 0.15, sz + s * 0.11 - 0.08, sz + s * 0.11 + 0.08, 5);
        b.box(sx + 0.34, sx + 0.46, footY, sy, sz + s * 0.11 - 0.07, sz + s * 0.11 + 0.07, 5);
    }
}

// ---- 18, 19: a motorbike (2.1 long), alone or with its rider ----
function motorbike(withRider) {
    const b = builder(1);
    disc(b, 0.72, 0.32, 0.06); disc(b, -0.72, 0.32, 0.07);
    disc(b, 0.72, 0.15, 0.065, 16, 6); disc(b, -0.72, 0.15, 0.075, 16, 6);
    // the engine and frame, the tank, the saddle and tail
    b.box(-0.38, 0.36, 0.26, 0.64, -0.12, 0.12, 13);
    b.extrude([[-0.08, 0.62], [0.36, 0.62], [0.44, 0.78], [0.3, 0.92], [0.02, 0.9], [-0.1, 0.8]], 0.14, 0);
    b.extrude([[-0.78, 0.74], [-0.08, 0.66], [-0.08, 0.8], [-0.5, 0.84], [-0.8, 0.86]], 0.12, 15);
    b.box(-0.84, -0.78, 0.74, 0.84, -0.07, 0.07, 9);
    // the fork up from the front axle, the bars, the lamp
    b.extrude([[0.69, 0.32], [0.76, 0.32], [0.5, 1.04], [0.43, 1.04]], 0.1, 13);
    b.box(0.4, 0.47, 1.02, 1.07, -0.34, 0.34, 15);
    b.box(0.52, 0.62, 0.78, 0.96, -0.09, 0.09, 8);
    // the exhaust on the right
    b.box(-0.86, 0.0, 0.3, 0.4, 0.13, 0.22, 16);
    if (withRider) rider(b, -0.34, 0.8, 0.43, 1.07, 0.36, 15, 0);
    return b;
}

// ---- 20, 21: a bicycle (1.75 long), alone or with its rider ----
function bicycle(withRider) {
    const b = builder(1);
    disc(b, 0.54, 0.34, 0.02); disc(b, -0.54, 0.34, 0.02);
    const tube = (x0, y0, x1, y1, cls = 0) => {
        const l = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI;
        const w = cls ? 0.025 : 0.022;
        b.box(x0, x0 + l, y0 - 0.022, y0 + 0.022, -w, w, cls, [x0, y0, a]);
    };
    // the frame: from the back axle to the cranks, to the saddle, along the top, down to the front axle
    tube(-0.54, 0.34, -0.1, 0.3); tube(-0.1, 0.3, -0.22, 0.86); tube(-0.54, 0.34, -0.2, 0.8);
    tube(-0.2, 0.8, 0.36, 0.84); tube(-0.1, 0.3, 0.38, 0.8); tube(0.54, 0.34, 0.34, 0.98, 13);
    b.box(-0.36, -0.1, 0.86, 0.91, -0.06, 0.06, 15);
    b.box(0.3, 0.36, 0.96, 1.0, -0.24, 0.24, 15);
    if (withRider) rider(b, -0.26, 0.91, 0.33, 1.0, 0.22, 3, 14);
    return b;
}

// ---- 22: a helicopter (the cabin 4 long, 7.6 with its tail; the rotor's mast ends at 2.72) ----
function helicopter() {
    const b = builder(1);
    // the cabin: a side view with its nose towards +x, 1.5 wide
    const prof = [[-1.7, 0.55], [1.2, 0.5], [1.95, 0.75], [2.15, 1.15], [1.75, 1.75], [0.9, 2.2], [-0.9, 2.25], [-1.7, 1.75]];
    b.extrude(prof, 0.75, 0);
    // the glass of the nose and of the doors
    b.pane(1.95, 0.75, 2.15, 1.15, 0.6, 1, 0.1, 0.95, 0.02);
    b.pane(2.15, 1.15, 1.75, 1.75, 0.66, 1, 0.05, 0.95, 0.02);
    b.pane(1.75, 1.75, 0.9, 2.2, 0.62, 1, 0.08, 0.9, 0.02);
    for (const s of [-1, 1]) b.plate([0.2, 1.15, s * 0.765], [1.55, 1.15, s * 0.765], [1.35, 1.8, s * 0.765], [0.2, 1.95, s * 0.765], 1);
    // the tail: a boom, a fin, the small rotor on its left
    b.extrude([[-5.4, 1.55], [-1.7, 1.2], [-1.7, 1.75], [-5.4, 1.8]], 0.16, 0);
    b.extrude([[-5.5, 1.5], [-5.0, 1.5], [-5.3, 2.7], [-5.75, 2.7]], 0.05, 3);
    b.box(-5.45, -5.35, 1.25, 2.45, 0.2, 0.24, 15);
    b.box(-5.95, -4.85, 1.8, 1.9, 0.2, 0.24, 15);
    // the engine's housing and the mast
    b.box(-1.3, 0.5, 2.22, 2.5, -0.45, 0.45, 13);
    b.box(-0.08, 0.08, 2.5, 2.72, -0.08, 0.08, 15);
    // the skids and their struts
    for (const s of [-1, 1]) {
        b.box(-1.5, 1.7, 0, 0.08, s * 1.05 - 0.05, s * 1.05 + 0.05, 15);
        for (const x of [-0.9, 0.9]) b.plate([x - 0.05, 0.06, s * 1.05], [x + 0.05, 0.06, s * 1.05], [x + 0.05, 0.6, s * 0.7], [x - 0.05, 0.6, s * 0.7], 15);
    }
    // lamps: white at the nose, red at the tail
    b.box(1.6, 1.75, 0.52, 0.62, -0.12, 0.12, 8);
    b.box(-5.75, -5.68, 2.3, 2.4, -0.04, 0.04, 9);
    return b;
}
// ---- 23: its rotor: two blades, 9.6 across, turning about the origin ----
function rotor() {
    const b = builder(1);
    b.box(-4.8, 4.8, 0, 0.14, -0.2, 0.2, 15);
    b.box(-0.2, 0.2, 0, 0.14, -4.8, 4.8, 15);
    b.box(-0.22, 0.22, -0.04, 0.1, -0.22, 0.22, 13);
    return b;
}

// ---- 24: a digger on tracks (its arm reaches to 6.2 in front) ----
function digger() {
    const b = builder(1);
    for (let s = 0; s < 2; s++) b.extrude([[-1.7, 0.12], [-1.5, 0], [1.5, 0], [1.7, 0.12], [1.7, 0.5], [1.5, 0.62], [-1.5, 0.62], [-1.7, 0.5]], 0.22, 2);
    // (the tracks stand apart: move the two halves sideways)
    const n = b.V.length / 2;
    for (let i = 0; i < b.V.length; i++) b.V[i][2] += i < n ? -0.95 : 0.95;
    // the turning body, the cab with its glass, the weight at the back
    b.box(-1.9, 1.3, 0.7, 1.5, -1.2, 1.2, 0);
    b.box(-2.3, -1.5, 0.69, 1.9, -1.21, 1.21, 13);
    b.box(-0.2, 1.25, 1.5, 2.75, -1.15, -0.1, 0);
    b.plate([1.262, 1.7, -1.05], [1.262, 1.7, -0.2], [1.262, 2.6, -0.2], [1.262, 2.6, -1.05], 1);
    b.plate([-0.05, 1.7, -1.162], [1.1, 1.7, -1.162], [1.1, 2.6, -1.162], [-0.05, 2.6, -1.162], 1);
    // the boom up and forward, the stick down, the bucket
    const arm = (prof, w, cls) => { const m = builder(1); m.extrude(prof, w, cls); const o = b.V.length; for (const v of m.V) b.V.push([v[0], v[1], v[2] + 0.45]); for (const t of m.T) b.T.push({ v: t.v.map(k => k + o), cls: t.cls }); };
    arm([[0.6, 1.5], [1.1, 1.5], [3.9, 3.9], [3.6, 4.25]], 0.2, 0);
    arm([[3.6, 4.1], [4.0, 3.75], [5.6, 1.5], [5.25, 1.35]], 0.16, 0);
    arm([[5.0, 1.6], [5.9, 1.45], [6.2, 0.75], [5.6, 0.45], [5.05, 0.8]], 0.45, 13);
    // the ram along the boom
    arm([[1.3, 1.9], [1.5, 1.8], [3.2, 3.5], [3.0, 3.6]], 0.07, 16);
    return b;
}

// ============ v0.4 ============
// a ring of points about the x axis (or the y axis) and skins between rings
function ringX(b, x, y, z, ry, rz, SEG = 8, ph = 0.5) { return Array.from({ length: SEG }, (_, j) => { const a = (j + ph) * 2 * Math.PI / SEG; return b.P(x, y + ry * Math.sin(a), z + rz * Math.cos(a)); }); }
function ringY(b, y, r, SEG = 8, cx = 0, cz = 0) { return Array.from({ length: SEG }, (_, j) => { const a = j * 2 * Math.PI / SEG; return b.P(cx + r * Math.cos(a), y, cz + r * Math.sin(a)); }); }
function skin(b, A, B, cls) { for (let j = 0; j < A.length; j++) { const j1 = (j + 1) % A.length; b.quad(A[j], B[j], B[j1], A[j1], cls); } }
function capY(b, R, up, cls) { for (let j = 1; j + 1 < R.length; j++) if (up) b.tri(R[0], R[j + 1], R[j], cls); else b.tri(R[0], R[j], R[j + 1], cls); }
// a body of revolution about y: [radius, height, class of the band below it]
function lathe(b, prof, SEG = 8, cx = 0, cz = 0) {
    const rings = prof.map(([r, y]) => ringY(b, y, r, SEG, cx, cz));
    capY(b, rings[0], false, prof[0][2] ?? 0);
    for (let k = 0; k + 1 < rings.length; k++) skin(b, rings[k], rings[k + 1], prof[k + 1][2] ?? 0);
    capY(b, rings[rings.length - 1], true, prof[prof.length - 1][2] ?? 0);
}

// ---- 28: a pine's crown (3.7 tall, 1.35 across the lowest skirt): four skirts, each a cone
function pine() {
    const b = builder(1);
    const SK = [[0, 1.35, 1.35], [0.75, 1.12, 2.05], [1.55, 0.86, 2.8], [2.35, 0.58, 3.7]];
    SK.forEach(([y, r, top], k) => {
        const SEG = 7, rim = [], t = b.P(0, top, 0), m = b.P(0, y + 0.25, 0);
        for (let j = 0; j < SEG; j++) { const a = (j + k * 0.4) * 2 * Math.PI / SEG, q = r * (0.9 + 0.2 * ((j * 5 + k) % 3) / 2); rim.push(b.P(q * Math.cos(a), y, q * Math.sin(a))); }
        for (let j = 0; j < SEG; j++) { const j1 = (j + 1) % SEG; b.tri(rim[j], t, rim[j1], 0); b.tri(rim[j], rim[j1], m, 0); }
    });
    return b;
}

// ---- 29: a light aeroplane (8.1 long, 10.8 across, on three wheels), 30: its propeller ----
function plane() {
    const b = builder(1);
    // the fuselage: rings from the nose back
    const st = [[2.45, 1.32, 0.34, 0.34], [2.3, 1.32, 0.5, 0.5], [1.2, 1.36, 0.62, 0.58], [0.95, 1.5, 0.8, 0.6], [-0.9, 1.52, 0.8, 0.6], [-2.2, 1.55, 0.5, 0.4], [-5.2, 1.72, 0.2, 0.12]];
    const R = st.map(([x, y, ry, rz]) => ringX(b, x, y, 0, ry, rz, 8));
    for (let k = 0; k + 1 < R.length; k++) skin(b, R[k + 1], R[k], k === 1 ? 0 : k >= 5 ? 14 : 0);
    for (let j = 1; j + 1 < 8; j++) { b.tri(R[0][0], R[0][j], R[0][j + 1], 13); b.tri(R[6][0], R[6][j + 1], R[6][j], 14); }
    // the windows: the screen, the sides
    b.pane(1.32, 1.72, 0.72, 2.28, 0.5, 1, 0, 1, 0.03);
    for (const s of [1, -1]) { b.plate([-0.9, 1.6, s * 0.625], [0.75, 1.6, s * 0.625], [0.6, 2.12, s * 0.5], [-0.75, 2.12, s * 0.5], 1); }
    // the wing over the cabin, its struts; the tail
    b.box(-0.75, 0.75, 2.27, 2.41, -5.4, 5.4, 14);
    b.box(-0.76, -0.55, 2.26, 2.42, -5.41, 5.41, 0);
    for (const s of [1, -1]) {
        b.plate([0.0, 1.0, s * 0.58], [0.12, 1.0, s * 0.58], [0.12, 2.28, s * 2.7], [0.0, 2.28, s * 2.7], 13);
        b.plate([0.12, 1.0, s * 0.59], [0.0, 1.0, s * 0.59], [0.0, 2.28, s * 2.72], [0.12, 2.28, s * 2.72], 13);
        b.box(0.0, 0.14, 2.28, 2.36, s * 5.42 - 0.06, s * 5.42 + 0.06, s > 0 ? 12 : 9);
        b.box(-5.35, -4.45, 1.78, 1.85, Math.min(0, s * 1.75), Math.max(0, s * 1.75), 14);
        // the main wheels on their legs
        b.plate([-0.5, 0.95, s * 0.45], [-0.3, 0.95, s * 0.45], [-0.3, 0.26, s * 1.2], [-0.5, 0.26, s * 1.2], 14);
        b.plate([-0.3, 0.93, s * 0.45], [-0.5, 0.93, s * 0.45], [-0.5, 0.24, s * 1.2], [-0.3, 0.24, s * 1.2], 14);
        b.wheel(-0.4, 0.27, 1.3, 0.16, s, 7);
    }
    b.extrude([[-5.5, 1.75], [-4.4, 1.85], [-4.95, 3.0], [-5.55, 3.0]], 0.05, 0);
    b.wheel(1.75, 0.24, 0.07, 0.14, 1, 7);
    b.box(1.68, 1.8, 0.3, 0.95, -0.04, 0.04, 13);
    b.box(2.46, 2.5, 1.05, 1.16, -0.1, 0.1, 8);
    return b;
}
function propeller() {
    const b = builder(1);
    b.box(-0.03, 0.02, -0.95, 0.95, -0.07, 0.07, 15);
    b.box(-0.02, 0.16, -0.1, 0.1, -0.1, 0.1, 16);
    b.box(-0.032, 0.022, 0.86, 0.96, -0.072, 0.072, 12); b.box(-0.032, 0.022, -0.96, -0.86, -0.072, 0.072, 12);
    return b;
}

// ---- 31: a speedboat (6.2 long, 2.2 wide; it floats with 0.42 of it under water) ----
function speedboat(manned) {
    const b = builder(1);
    // sections from the stern to the bow: x, half width at the chine and at the gunwale, keel, chine, gunwale
    const S = [[-2.9, 0.9, 1.08, 0.12, 0.34, 1.0], [-0.8, 0.95, 1.12, 0.05, 0.34, 1.02], [1.2, 0.8, 1.02, 0.05, 0.42, 1.12], [2.4, 0.42, 0.66, 0.22, 0.62, 1.26], [3.3, 0.03, 0.05, 0.75, 0.95, 1.38]];
    const Q = S.map(([x, c, g, yk, yc, yg]) => ({ k: b.P(x, yk, 0), cl: b.P(x, yc, -c), cr: b.P(x, yc, c), gl: b.P(x, yg, -g), gr: b.P(x, yg, g) }));
    for (let i = 0; i + 1 < Q.length; i++) {
        const A = Q[i], B = Q[i + 1];
        b.quad(A.k, B.k, B.cr, A.cr, 14); b.quad(A.cl, B.cl, B.k, A.k, 14);
        b.quad(A.cr, B.cr, B.gr, A.gr, 0); b.quad(A.gl, B.gl, B.cl, A.cl, 0);
    }
    const A = Q[0]; b.quad(A.k, A.cr, A.gr, A.gl, 0); b.tri(A.k, A.gl, A.cl, 0);
    // the fore deck, the well with its floor, the seats, the wheel, the screen, the engine
    b.quad(Q[2].gl, Q[2].gr, Q[3].gr, Q[3].gl, 14); b.quad(Q[3].gl, Q[3].gr, Q[4].gr, Q[4].gl, 14);
    b.plate([-2.9, 0.55, -1.0], [-2.9, 0.55, 1.0], [1.2, 0.55, 0.95], [1.2, 0.55, -0.95], 13);
    b.plate([1.2, 0.5, -1.0], [1.2, 0.5, 1.0], [1.2, 1.12, 1.0], [1.2, 1.12, -1.0], 14);
    for (const s of [1, -1]) {
        b.plate([-2.9, 1.0, s * 0.86], [-2.9, 1.0, s * 1.08], [-0.8, 1.02, s * 1.12], [-0.8, 1.02, s * 0.9], 14); b.plate([-0.8, 1.02, s * 0.9], [-0.8, 1.02, s * 1.12], [1.2, 1.12, s * 1.02], [1.2, 1.12, s * 0.8], 14);
        b.box(-0.5, 0.1, 0.55, 0.95, s * 0.48 - 0.28, s * 0.48 + 0.28, 0);
        b.box(-0.62, -0.46, 0.9, 1.42, s * 0.48 - 0.275, s * 0.48 + 0.275, 14);
    }
    b.box(-2.5, -1.9, 0.55, 0.98, -0.85, 0.85, 0);
    b.plate([1.35, 1.12, -0.9], [1.35, 1.12, 0.9], [0.95, 1.62, 0.75], [0.95, 1.62, -0.75], 1);
    b.box(0.55, 0.62, 1.05, 1.35, 0.3, 0.66, 15);
    b.box(-3.3, -2.88, 0.75, 1.5, -0.24, 0.24, 15); b.box(-3.2, -3.02, 0.0, 0.8, -0.07, 0.07, 13);
    b.box(-2.95, -2.9, 1.5, 1.6, -0.05, 0.05, 9); b.box(3.1, 3.22, 1.32, 1.42, -0.06, 0.06, 8);
    if (manned) driver(b, -0.24, 0.95, 0.48, 0.55, 1.26, 0.56);
    return b;
}

// ---- 32: an open cross-country car (4 long, 1.86 wide, 1.85 high with its bar) ----
function jeep(manned) {
    const b = builder(1);
    const W = 0.76;
    b.extrude([[-1.95, 0.6], [1.95, 0.6], [1.95, 1.08], [0.7, 1.16], [0.62, 0.86], [-1.2, 0.86], [-1.2, 1.12], [-1.95, 1.12]], W, 0);
    for (const s of [1, -1]) {
        b.box(0.75, 1.9, 0.92, 1.0, s * 0.84 - 0.1, s * 0.84 + 0.1, 15); b.box(-1.9, -0.75, 0.92, 1.0, s * 0.84 - 0.1, s * 0.84 + 0.1, 15);
        b.wheel(1.32, 0.42, 0.95, 0.26, s); b.wheel(-1.32, 0.42, 0.95, 0.26, s);
        b.plate([1.96, 0.82, s * 0.42], [1.96, 0.82, s * 0.68], [1.96, 1.02, s * 0.68], [1.96, 1.02, s * 0.42], 8);
        b.plate([-1.96, 0.8, s * 0.52], [-1.96, 0.8, s * 0.72], [-1.96, 1.0, s * 0.72], [-1.96, 1.0, s * 0.52], 9);
        // seats, the bar over them
        b.box(-0.35, 0.15, 0.86, 1.02, s * 0.38 - 0.24, s * 0.38 + 0.24, 15); b.box(-0.47, -0.33, 0.95, 1.5, s * 0.38 - 0.24, s * 0.38 + 0.24, 15);
        b.box(-0.72, -0.64, 0.9, 1.85, s * 0.68 - 0.04, s * 0.68 + 0.04, 13);
    }
    b.box(-0.72, -0.64, 1.77, 1.85, -0.72, 0.72, 13);
    for (const z of [-0.45, -0.15, 0.15, 0.45]) b.box(-0.66, -0.55, 1.85, 1.98, z - 0.08, z + 0.08, 8);
    b.pane(0.86, 1.13, 0.6, 1.68, 0.7, 1, 0, 1, 0.01); b.pane(0.6, 1.68, 0.86, 1.13, 0.7, 1, 0, 1, 0.01);
    b.box(0.57, 0.63, 1.64, 1.7, -0.74, 0.74, 15);
    b.box(1.95, 2.08, 0.55, 0.76, -0.86, 0.86, 13); b.box(-2.05, -1.95, 0.55, 0.72, -0.86, 0.86, 13);
    b.box(0.3, 0.36, 1.05, 1.32, -0.54, -0.22, 15);
    if (manned) driver(b, -0.18, 1.02, -0.38, 0.32, 1.24, 0.87);
    // the spare wheel on the back
    const sp = []; for (let j = 0; j < 8; j++) { const a = (j + 0.5) * Math.PI / 4; sp.push([0.38 * Math.cos(a), 1.12 + 0.38 * Math.sin(a)]); }
    const f = sp.map(([z, y]) => b.P(-2.2, y, z)), g = sp.map(([z, y]) => b.P(-1.98, y, z));
    for (let j = 0; j < 8; j++) { const j1 = (j + 1) % 8; b.quad(f[j], f[j1], g[j1], g[j], 2); }
    for (let j = 1; j < 7; j++) b.tri(f[0], f[j + 1], f[j], 2);
    return b;
}

// ---- 33: a racing car with open wheels (4.7 long, 1.9 wide) ----
function racer() {
    const b = builder(1);
    b.extrude([[-1.9, 0.12], [1.0, 0.12], [2.3, 0.2], [2.35, 0.3], [0.7, 0.62], [0.35, 0.6], [0.3, 0.42], [-0.35, 0.42], [-0.45, 0.95], [-0.75, 0.95], [-1.9, 0.5]], 0.28, 0);
    b.box(-1.5, 0.35, 0.1, 0.5, -0.72, 0.72, 0);
    b.box(2.0, 2.4, 0.1, 0.16, -0.9, 0.9, 14); b.box(-2.3, -1.9, 0.86, 0.92, -0.62, 0.62, 14); b.box(-2.3, -1.85, 0.35, 1.0, -0.66, -0.62, 0); b.box(-2.3, -1.85, 0.35, 1.0, 0.62, 0.66, 0);
    b.box(2.02, 2.42, 0.1, 0.32, -0.94, -0.9, 0); b.box(2.02, 2.42, 0.1, 0.32, 0.9, 0.94, 0);
    b.box(-0.18, 0.1, 0.6, 0.86, -0.13, 0.13, 12); b.box(0.09, 0.115, 0.68, 0.78, -0.1, 0.1, 1);
    for (const s of [1, -1]) {
        b.wheel(1.55, 0.33, 0.95, 0.34, s); b.wheel(-1.5, 0.34, 0.98, 0.42, s);
        b.box(1.5, 1.6, 0.3, 0.36, Math.min(s * 0.25, s * 0.7), Math.max(s * 0.25, s * 0.7), 15); b.box(-1.55, -1.45, 0.3, 0.36, Math.min(s * 0.25, s * 0.7), Math.max(s * 0.25, s * 0.7), 15);
    }
    b.box(-1.95, -1.9, 0.3, 0.4, -0.1, 0.1, 9);
    return b;
}

// ---- 34 to 39: what a body that falls is made of: trunk, head, upper and lower arm, thigh and
// shin, each about its own middle, its long side along y ----
const limb = (hx, hy, hz, cls, end = null) => { const b = builder(1); b.box(-hx, hx, end ? -hy + end[0] : -hy, hy, -hz, hz, cls); if (end) b.box(-end[1], end[2], -hy, -hy + end[0], -end[3], end[3], end[4]); return b; };
function headPart() { const b = builder(1); b.box(-0.1, 0.1, -0.15, 0.08, -0.095, 0.095, 4); b.box(-0.115, 0.108, 0.03, 0.15, -0.105, 0.105, 6); return b; }

// ---- 40 to 53: things that stand about and give way ----
function bench() { const b = builder(1); b.box(-0.22, 0.22, 0.38, 0.46, -0.8, 0.8, 0); b.box(-0.23, -0.17, 0.46, 0.9, -0.8, 0.8, 0); b.box(-0.05, 0.05, 0, 0.38, -0.6, 0.6, 15); return b; }
function bin() { const b = builder(1); lathe(b, [[0.26, 0], [0.28, 0.78, 0], [0.28, 0.9, 13]], 10); return b; }
function hydrant() { const b = builder(1); lathe(b, [[0.15, 0], [0.13, 0.08, 0], [0.13, 0.66, 0], [0.15, 0.7, 0], [0.06, 0.85, 0]], 8); b.box(-0.05, 0.05, 0.45, 0.56, -0.2, 0.2, 14); return b; }
function tub() { const b = builder(1); b.box(-0.55, 0.55, 0, 0.5, -0.55, 0.55, 0); const r = [[0.45, 0.5], [0.62, 0.8, 17], [0.55, 1.2, 17], [0.25, 1.52, 17]]; lathe(b, r, 8); return b; }
function crate() { const b = builder(1); b.box(-0.5, 0.5, 0, 1, -0.5, 0.5, 0); for (const s of [-1, 1]) for (const y of [0, 0.9]) { b.box(-0.515, 0.515, y - 0.01, y + 0.11, s * 0.455 - 0.06, s * 0.455 + 0.06, 18); b.box(s * 0.455 - 0.06, s * 0.455 + 0.06, y - 0.01, y + 0.11, -0.515, 0.515, 18); } return b; }
function barrel() { const b = builder(1); lathe(b, [[0.29, 0], [0.3, 0.3, 0], [0.32, 0.33, 0], [0.32, 0.58, 14], [0.3, 0.61, 0], [0.29, 0.9, 0]], 10); return b; }
function lampPost() { const b = builder(1); lathe(b, [[0.14, 0], [0.11, 7.1, 15]], 6); lathe(b, [[0.2, 7.05], [0.44, 7.35, 12], [0.44, 7.65, 12], [0.2, 7.95, 12]], 8); return b; }
function cone() { const b = builder(1); b.box(-0.2, 0.2, 0, 0.04, -0.2, 0.2, 15); lathe(b, [[0.14, 0.04], [0.1, 0.28, 0], [0.075, 0.44, 14], [0.03, 0.7, 0]], 8); return b; }
// a ball of radius 1 about its middle, two colours
function ball() {
    const b = builder(1), N = 6, M = 10, rings = [];
    for (let k = 1; k < N; k++) { const a = Math.PI * (k / N - 0.5); rings.push(ringY(b, Math.sin(a), Math.cos(a), M)); }
    const lo = b.P(0, -1, 0), hi = b.P(0, 1, 0);
    for (let j = 0; j < M; j++) { const j1 = (j + 1) % M; b.tri(lo, rings[0][j], rings[0][j1], 0); b.tri(hi, rings[N - 2][j1], rings[N - 2][j], 0); for (let k = 0; k + 1 < rings.length; k++) b.quad(rings[k][j], rings[k + 1][j], rings[k + 1][j1], rings[k][j1], (j + 2 * k) % 4 < 2 ? 0 : 14); }
    return b;
}
function tyre() { const b = builder(1); lathe(b, [[0.24, 0], [0.33, 0.04, 2], [0.33, 0.2, 2], [0.24, 0.24, 2]], 10); const o = ringY(b, 0.241, 0.17, 10); capY(b, o, true, 13); return b; }
function pin() { const b = builder(1); lathe(b, [[0.24, 0], [0.38, 0.45, 14], [0.4, 0.75, 14], [0.22, 1.35, 14], [0.17, 1.5, 9], [0.17, 1.6, 9], [0.23, 1.85, 14], [0.1, 2.1, 14]], 10); return b; }
function bale() { const b = builder(1); const A = ringX(b, -0.6, 0.7, 0, 0.7, 0.7, 12), B = ringX(b, 0.6, 0.7, 0, 0.7, 0.7, 12); skin(b, A, B, 0); for (let j = 1; j < 11; j++) { b.tri(A[0], A[j + 1], A[j], 18); b.tri(B[0], B[j], B[j + 1], 18); } return b; }
// a road sign on its post; a stretch of fence; a box of an exchange; a machine that sells drinks; a postbox
function sign() { const b = builder(1); b.box(-0.04, 0.04, 0, 2.5, -0.04, 0.04, 13); b.box(0.04, 0.07, 1.75, 2.5, -0.55, 0.55, 0); b.box(0.07, 0.08, 1.95, 2.3, -0.42, 0.42, 14); return b; }
function fence() { const b = builder(1); for (const z of [-0.95, 0.95]) b.box(-0.05, 0.05, 0, 1.15, z - 0.05, z + 0.05, 0); for (const y of [0.35, 0.68, 0.98]) b.box(-0.025, 0.025, y, y + 0.12, -1.2, 1.2, 0); return b; }
function exchange() { const b = builder(1); b.box(-0.22, 0.22, 0, 1.15, -0.22, 0.22, 0); b.plate([0.225, 0.7, -0.15], [0.225, 0.7, 0.15], [0.225, 0.95, 0.15], [0.225, 0.95, -0.15], 14); return b; }
function vending() { const b = builder(1); b.box(-0.35, 0.35, 0, 1.9, -0.5, 0.5, 0); b.plate([0.355, 0.8, -0.42], [0.355, 0.8, 0.22], [0.355, 1.75, 0.22], [0.355, 1.75, -0.42], 12); b.plate([0.355, 0.2, -0.3], [0.355, 0.2, 0.1], [0.355, 0.45, 0.1], [0.355, 0.45, -0.3], 15); return b; }
// ---- 56: a wind turbine's three blades (18 long), turning about the x axis through the origin
function blades() {
    const b = builder(1);
    for (let k = 0; k < 3; k++) {
        const a = k * 2 * Math.PI / 3, c = Math.cos(a), s = Math.sin(a), pt = (x, r, w) => b.P(x, r * c - w * s, r * s + w * c);
        const r0 = [pt(0.2, 0.8, -0.5), pt(0.3, 0.8, 0.5), pt(-0.1, 0.8, 0.5), pt(-0.2, 0.8, -0.5)], r1 = [pt(0.1, 4, -0.9), pt(0.2, 4, 0.7), pt(0, 4, 0.7), pt(-0.1, 4, -0.9)], r2 = [pt(0.05, 18, -0.25), pt(0.07, 18, 0.15), pt(0, 18, 0.15), pt(-0.03, 18, -0.25)];
        for (const [A, B] of [[r0, r1], [r1, r2]]) for (let j = 0; j < 4; j++) { const j1 = (j + 1) % 4; b.quad(A[j], A[j1], B[j1], B[j], 14); }
        b.quad(r2[0], r2[1], r2[2], r2[3], 9);
    }
    const n = ringX(b, 0.9, 0, 0, 0.35, 0.35, 8), m = ringX(b, 0, 0, 0, 1, 1, 8), q = ringX(b, -0.4, 0, 0, 0.9, 0.9, 8);
    skin(b, m, n, 14); skin(b, q, m, 14); for (let j = 1; j < 7; j++) b.tri(n[0], n[j], n[j + 1], 14);
    return b;
}
// ---- 57: an airliner (36 long, 34 across), its nose towards +x, standing on its wheels
function airliner() {
    const b = builder(1);
    const st = [[18, 4.0, 0.3, 0.3], [16.8, 4.1, 1.2, 1.2], [14.5, 4.3, 1.85, 1.85], [-9, 4.3, 1.9, 1.9], [-15, 4.9, 1.2, 1.1], [-18, 5.4, 0.35, 0.3]];
    const R = st.map(([x, y, ry, rz]) => ringX(b, x, y, 0, ry, rz, 10));
    for (let k = 0; k + 1 < R.length; k++) skin(b, R[k + 1], R[k], k === 4 ? 0 : 14);
    for (let j = 1; j < 9; j++) { b.tri(R[0][0], R[0][j], R[0][j + 1], 14); b.tri(R[5][0], R[5][j + 1], R[5][j], 0); }
    b.pane(17.0, 4.7, 15.6, 5.75, 0.8, 1, 0, 1, 0.12);
    for (const s of [1, -1]) {
        b.plate([-9, 4.65, s * 1.92], [13.6, 4.65, s * 1.9], [13.6, 5.05, s * 1.78], [-9, 5.05, s * 1.8], 15);
        b.plate([-9, 3.9, s * 1.93], [13.6, 3.9, s * 1.9], [13.6, 4.3, s * 1.93], [-9, 4.3, s * 1.96], 0);
        // the swept wing (a slab: above and below), its winglet, the engine
        const w = [[5, 3.2, 1.5], [-3.6, 3.2, 1.5], [-6.2, 4.4, 17], [-3.8, 4.4, 17]].map(([x, y, z]) => [x, y, s * z]);
        b.plate(w[0], w[1], w[2], w[3], 14); b.plate(...w.map(([x, y, z]) => [x, y - 0.35, z]).reverse(), 13);
        b.plate(w[0], w[3], [w[3][0], w[3][1] - 0.35, w[3][2]], [w[0][0], w[0][1] - 0.35, w[0][2]], 13); b.plate(w[2], w[1], [w[1][0], w[1][1] - 0.35, w[1][2]], [w[2][0], w[2][1] - 0.35, w[2][2]], 13);
        b.plate(w[3], w[2], [-7, 6, s * 17.3], [-6, 6, s * 17.3], 0); b.plate(w[2], w[3], [-6, 6, s * 17.31], [-7, 6, s * 17.31], 0);
        const e = [[4.6, 0.85], [1.4, 0.8], [0.6, 0.5]].map(([x, r]) => ringX(b, x, 2.3, s * 5.6, r, r, 8));
        skin(b, e[1], e[0], 0); skin(b, e[2], e[1], 13); for (let j = 1; j < 7; j++) b.tri(e[0][0], e[0][j], e[0][j + 1], 15);
        const t = [[-13.5, 5.3, 0.6], [-16, 5.3, 0.6], [-18, 5.7, 6], [-16.6, 5.7, 6]].map(([x, y, z]) => [x, y, s * z]);
        b.plate(...t, 14); b.plate(...t.map(([x, y, z]) => [x, y - 0.15, z]).reverse(), 14);
        b.wheel(-1.6, 0.6, 3.1, 0.8, s, 8); b.box(-1.8, -1.4, 0.7, 3, s * 2.7 - 0.15, s * 2.7 + 0.15, 13);
    }
    b.extrude([[-12.5, 6.0], [-17.6, 5.6], [-19, 10.8], [-17, 10.8]], 0.16, 0);
    b.wheel(13, 0.45, 0.3, 0.6, 1, 8); b.box(12.85, 13.15, 0.5, 2.8, -0.15, 0.15, 13);
    return b;
}
// ---- 58: water that shoots up where a hydrant stood (5 tall): a column that opens out
function spray() { const b = builder(1); const A = ringY(b, 0, 0.12, 6), B = ringY(b, 3.2, 0.3, 6), C = ringY(b, 4.6, 0.9, 6), D = ringY(b, 3.4, 1.5, 6), E = ringY(b, 1.4, 1.9, 6); skin(b, A, B, 14); skin(b, B, C, 14); skin(b, C, D, 14); for (let j = 0; j < 6; j += 1) { const j1 = (j + 1) % 6; if (j % 2) b.quad(D[j], E[j], E[j1], D[j1], 14); } return b; }
// ---- 59: a cow (2.2 long, 1.45 tall)
function cow() {
    const b = builder(1);
    b.box(-0.85, 0.75, 0.65, 1.35, -0.33, 0.33, 14); b.box(-0.5, 0.1, 0.9, 1.37, -0.345, 0.345, 15); b.box(0.35, 0.76, 1.05, 1.36, -0.34, 0.2, 15);
    b.box(0.7, 1.2, 1.04, 1.45, -0.17, 0.17, 14); b.box(1.18, 1.32, 1.06, 1.24, -0.12, 0.12, 4); b.box(0.86, 0.92, 1.4, 1.58, -0.24, 0.24, 13);
    for (const x of [-0.7, 0.6]) for (const s of [-1, 1]) b.box(x - 0.08, x + 0.08, 0, 0.68, s * 0.22 - 0.07, s * 0.22 + 0.07, 14);
    b.box(-0.92, -0.86, 0.7, 1.3, -0.03, 0.03, 15);
    return b;
}

export const MESH_NAMES = ['SPORT', 'KNIGHT', 'TOP', 'PYR', 'SALOON', 'TAXI', 'POLICE', 'VAN', 'LORRY', 'BUS', 'MAN_S', 'MAN_A', 'MAN_B', 'MAN_D', 'BEACON',
    'MAN_G', 'CHUTE', 'BIKE', 'BIKER', 'CYCLE', 'CYCLER', 'HELI', 'ROTOR', 'DIGGER', 'FLAME', 'DRONE', 'PALM',
    'PINE', 'PLANE', 'PROP', 'BOAT', 'JEEP', 'RACER', 'L_TORSO', 'L_HEAD', 'L_ARMU', 'L_ARML', 'L_LEGU', 'L_LEGL',
    'BENCH', 'BIN', 'HYDR', 'TUB', 'CRATE', 'BARREL', 'LAMPP', 'CONE', 'BALL', 'TYRE', 'PIN', 'BALE', 'SIGN', 'FENCE', 'EXCH', 'VEND', 'BLADES', 'AIRL', 'SPRAY', 'COW',
    'JEEPER', 'BOATER'];

// ---- BVH: split where the surface-area cost is least, at most LEAF triangles a leaf, nodes in depth-first order ----
// Node i: its first child is i + 1; `skip` is where to go on when the node is missed or done (0: out
// of the tree). A leaf has cnt > 0 triangles from `first` on.
const LEAF = Number(process.env.BVH_LEAF || 4);
function buildBVH(tris, verts) {
    const order = [], nodes = [];
    const tb = tris.map((t) => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const v of t.v) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], verts[v][a]); hi[a] = Math.max(hi[a], verts[v][a]); } return [lo, hi]; });
    const bounds = (ids) => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const i of ids) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], tb[i][0][a]); hi[a] = Math.max(hi[a], tb[i][1][a]); } return [lo, hi]; };
    const cen = (i, a) => (tb[i][0][a] + tb[i][1][a]) / 2;
    const half = ([lo, hi]) => { const d = [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]]; return d[0] * d[1] + d[1] * d[2] + d[2] * d[0]; };
    const rec = (ids) => {
        const me = nodes.length;
        const [lo, hi] = bounds(ids);
        const node = { lo, hi, first: 0, cnt: 0, right: 0, skip: 0 };
        nodes.push(node);
        const leaf = () => { node.first = order.length; node.cnt = ids.length; order.push(...ids); return me; };
        if (ids.length <= LEAF) return leaf();
        const whole = half([lo, hi]);
        let best = Infinity, A = null, B = null;
        for (let ax = 0; ax < 3; ax++) {
            const sorted = [...ids].sort((p, q) => cen(p, ax) - cen(q, ax));
            // the area of the first k and of the rest, for every k, in two sweeps
            const left = [], right = [];
            let lo1 = [1e9, 1e9, 1e9], hi1 = [-1e9, -1e9, -1e9];
            for (let k = 0; k < sorted.length; k++) { for (let a = 0; a < 3; a++) { lo1[a] = Math.min(lo1[a], tb[sorted[k]][0][a]); hi1[a] = Math.max(hi1[a], tb[sorted[k]][1][a]); } left.push(half([lo1, hi1])); }
            lo1 = [1e9, 1e9, 1e9]; hi1 = [-1e9, -1e9, -1e9];
            for (let k = sorted.length - 1; k >= 0; k--) { for (let a = 0; a < 3; a++) { lo1[a] = Math.min(lo1[a], tb[sorted[k]][0][a]); hi1[a] = Math.max(hi1[a], tb[sorted[k]][1][a]); } right[k] = half([lo1, hi1]); }
            for (let k = 1; k < sorted.length; k++) {
                const cost = 1 + (left[k - 1] * k + right[k] * (sorted.length - k)) / (whole || 1);
                if (cost < best) { best = cost; A = sorted.slice(0, k); B = sorted.slice(k); }
            }
        }
        if (!A) return leaf();
        rec(A);
        node.right = rec(B);
        return me;
    };
    rec(tris.map((_, i) => i));
    const link = (i, next) => { const n = nodes[i]; n.skip = next; if (n.cnt === 0) { link(i + 1, n.right); link(n.right, next); } };
    link(0, -1);
    return { order, nodes };
}

export function meshData() {
    const meshes = [sportsCar(), knight(), spinTop(), pyramid(), saloon('plain'), saloon('taxi'), saloon('police'), van(), lorry(), bus(),
        person(0), person(24), person(-24), person(0, true), beacon(),
        person(7, false, true), chute(), motorbike(false), motorbike(true), bicycle(false), bicycle(true), helicopter(), rotor(), digger(), flame(), drone(), palmCrown(),
        pine(), plane(), propeller(), speedboat(), jeep(), racer(), limb(0.12, 0.29, 0.2, 0), headPart(), limb(0.055, 0.16, 0.055, 0), limb(0.05, 0.16, 0.05, 0, [0.1, 0.045, 0.045, 0.045, 4]), limb(0.08, 0.21, 0.08, 5), limb(0.07, 0.21, 0.07, 5, [0.08, 0.08, 0.18, 0.075, 6]),
        bench(), bin(), hydrant(), tub(), crate(), barrel(), lampPost(), cone(), ball(), tyre(), pin(), bale(), sign(), fence(), exchange(), vending(), blades(), airliner(), spray(), cow(),
        jeep(true), speedboat(true)];
    const L = { TAX: [], TAY: [], TAZ: [], TUX: [], TUY: [], TUZ: [], TVX: [], TVY: [], TVZ: [], TNX: [], TNY: [], TNZ: [], TCL: [],
        NX0: [], NX1: [], NY0: [], NY1: [], NZ0: [], NZ1: [], NFI: [], NCN: [], NSK: [], MRT: [], MHT: [], MRD: [], MLX: [], MLZ: [] };
    const info = [];
    // (corners to a fifth of a millimetre, before anything is made of them: what two triangles share stays one
    // place, and three letters are enough for a number)
    for (const { V, T } of meshes) {
        for (const v of V) for (let k = 0; k < 3; k++) v[k] = Math.round(v[k] * 5000) / 5000;
        const { order, nodes } = buildBVH(T, V);
        const t0 = L.TAX.length, n0 = L.NX0.length;
        for (const i of order) {
            const [a, b, c] = T[i].v.map(k => V[k]);
            const e1 = sub(b, a), e2 = sub(c, a), n = cross(e1, e2), nl = len(n) || 1;
            L.TAX.push(a[0]); L.TAY.push(a[1]); L.TAZ.push(a[2]);
            L.TUX.push(e1[0]); L.TUY.push(e1[1]); L.TUZ.push(e1[2]);
            L.TVX.push(e2[0]); L.TVY.push(e2[1]); L.TVZ.push(e2[2]);
            L.TNX.push(n[0] / nl); L.TNY.push(n[1] / nl); L.TNZ.push(n[2] / nl);
            L.TCL.push(T[i].cls);
        }
        // (list items count from 1)
        for (const n of nodes) {
            const dn = (x) => (Math.round(x * 5000) - 1) / 5000, up = (x) => (Math.round(x * 5000) + 1) / 5000;
            L.NX0.push(dn(n.lo[0])); L.NX1.push(up(n.hi[0])); L.NY0.push(dn(n.lo[1])); L.NY1.push(up(n.hi[1])); L.NZ0.push(dn(n.lo[2])); L.NZ1.push(up(n.hi[2]));
            L.NFI.push(n.cnt ? t0 + n.first + 1 : 0); L.NCN.push(n.cnt); L.NSK.push(n.skip < 0 ? 0 : n0 + n.skip + 1);
        }
        L.MRT.push(n0 + 1);
        L.MHT.push(Math.max(...V.map(v => v[1])));
        L.MRD.push(Math.max(...V.map(v => Math.hypot(v[0], v[2]))));
        // half its length and half its width
        L.MLX.push(Math.max(...V.map(v => Math.abs(v[0]))));
        L.MLZ.push(Math.max(...V.map(v => Math.abs(v[2]))));
        info.push({ tris: T.length, nodes: nodes.length });
    }
    return { L, info };
}

const fmt = (v) => (Number.isInteger(v) ? String(v) : String(Math.round(v * 1e5) / 1e5));
export function meshSource() {
    const { L, info } = meshData();
    // (the lists as numbers, each as it is written: build.mjs packs the long ones)
    const lists = Object.fromEntries(Object.entries(L).map(([k, v]) => [k, v.map((x) => Number(fmt(x)))]));
    const consts = MESH_NAMES.map((n, i) => `const MESH_${n} = ${i + 1};`).join(' ') + '\n';
    return { lists, consts, info };
}

if (process.argv[1] && import.meta.url === url.pathToFileURL(path.resolve(process.argv[1])).href) {
    const { L, info } = meshData();
    console.log(info.map((m, i) => `${MESH_NAMES[i]} ${m.tris}/${m.nodes}`).join('  '));
    console.log('triangles', L.TAX.length, 'nodes', L.NX0.length, 'heights', L.MHT.map(fmt).join(' '), 'radii', L.MRD.map(fmt).join(' '));
}
