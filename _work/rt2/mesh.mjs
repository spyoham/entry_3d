// Build-time side of the triangle meshes: each mesh in its own space (it stands on y = 0 around the
// origin, its front towards +x), its triangles and its BVH, written out as EJS list literals.
// The work places copies of them (instances: a position, a turn about y, a size), so a mesh and its
// tree never change while the work runs.
//
//   1  a sports car: assets/sportsCar.obj by Teh_Bucket (OpenGameArt, CC0), "roughly based on a
//      Lamborghini Huracan". Classes: 0 paint, 1 glass, 2 tyre
//   2  a chess knight (a turned base and a head cut from a side view): class 3
//   3  the spinning top of "Inception" (a turned shape): class 3
//   4  a glass pyramid (four sides): class 1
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
    return { V, T, P, tri, quad };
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

// ---- 1: the car (4.5 m long, nose towards +x) ----
function car() {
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

// ---- BVH: split where the surface-area cost is least, at most LEAF triangles a leaf, nodes in depth-first order ----
// Node i: its first child is i + 1; `skip` is where to go on when the node is missed or done (0: out
// of the tree). A leaf has cnt > 0 triangles from `first` on.
const LEAF = Number(process.env.BVH_LEAF || 4);
function buildBVH(tris, verts) {
    const order = [], nodes = [];
    const bounds = (ids) => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const i of ids) for (const v of tris[i].v) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], verts[v][a]); hi[a] = Math.max(hi[a], verts[v][a]); } return [lo, hi]; };
    const cen = (i) => { const [lo, hi] = bounds([i]); return [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2]; };
    const area = (ix) => { const [lo, hi] = bounds(ix); const d = [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]]; return d[0] * d[1] + d[1] * d[2] + d[2] * d[0]; };
    const rec = (ids) => {
        const me = nodes.length;
        const [lo, hi] = bounds(ids);
        const node = { lo, hi, first: 0, cnt: 0, right: 0, skip: 0 };
        nodes.push(node);
        const leaf = () => { node.first = order.length; node.cnt = ids.length; order.push(...ids); return me; };
        if (ids.length <= LEAF) return leaf();
        const whole = area(ids);
        let best = Infinity, A = null, B = null;
        for (let ax = 0; ax < 3; ax++) {
            const sorted = [...ids].sort((p, q) => cen(p)[ax] - cen(q)[ax]);
            for (let k = 1; k < sorted.length; k++) {
                const l = sorted.slice(0, k), r = sorted.slice(k);
                const cost = 1 + (area(l) * l.length + area(r) * r.length) / (whole || 1);
                if (cost < best) { best = cost; A = l; B = r; }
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
    const meshes = [car(), knight(), spinTop(), pyramid()];
    const L = { TAX: [], TAY: [], TAZ: [], TUX: [], TUY: [], TUZ: [], TVX: [], TVY: [], TVZ: [], TNX: [], TNY: [], TNZ: [], TCL: [],
        NX0: [], NX1: [], NY0: [], NY1: [], NZ0: [], NZ1: [], NFI: [], NCN: [], NSK: [], MRT: [], MHT: [], MRD: [] };
    const info = [];
    for (const { V, T } of meshes) {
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
            L.NX0.push(n.lo[0]); L.NX1.push(n.hi[0]); L.NY0.push(n.lo[1]); L.NY1.push(n.hi[1]); L.NZ0.push(n.lo[2]); L.NZ1.push(n.hi[2]);
            L.NFI.push(n.cnt ? t0 + n.first + 1 : 0); L.NCN.push(n.cnt); L.NSK.push(n.skip < 0 ? 0 : n0 + n.skip + 1);
        }
        L.MRT.push(n0 + 1);
        L.MHT.push(Math.max(...V.map(v => v[1])));
        L.MRD.push(Math.max(...V.map(v => Math.hypot(v[0], v[2]))));
        info.push({ tris: T.length, nodes: nodes.length });
    }
    return { L, info };
}

const fmt = (v) => (Number.isInteger(v) ? String(v) : String(Math.round(v * 1e6) / 1e6));
export function meshSource() {
    const { L, info } = meshData();
    for (const [k, v] of Object.entries(L)) if (v.length > 5000) throw new Error(`list ${k}: ${v.length} items (playentry keeps 5000)`);
    const src = Object.entries(L).map(([k, v]) => `let ${k} = [${v.map(fmt).join(',')}];`).join('\n') + '\n';
    return { src, info };
}

if (process.argv[1] && import.meta.url === url.pathToFileURL(path.resolve(process.argv[1])).href) {
    const { L, info } = meshData();
    console.log(JSON.stringify(info), 'heights', L.MHT.map(fmt).join(' '), 'radii', L.MRD.map(fmt).join(' '));
}
