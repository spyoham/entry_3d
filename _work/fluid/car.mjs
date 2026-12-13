// car.mjs - the sports car of the wind-tunnel test build (build.mjs, CAR=1)
//
// A shape of this file's own making, no real car's: a low wedge with a cabin, four wheels
// and a wing, described by a few curves. At build time it is turned into the solid cells
// of every grid the tunnel can have, each cell with its material and its shade, once
// facing the wind and once turned in it. The work only copies those cells into its grid.
//
// Metres. Model: x from the nose (0) to the tail (LEN), y up from the road, z across (0 the
// middle). The tunnel is TUNNEL long (the work's 960 world units), the wind blows along +x.

// the grids: cells along, up, across
export const LEVELS = [[42, 14, 16], [54, 18, 20], [66, 22, 25], [84, 28, 32]];
// the car facing the wind, and turned by this many degrees
export const YAWS = [0, 12];
export const TUNNEL = 10, LEN = 4.5, NOSE = 1.9;
// materials, and where the sixteen shades of each begin in the work's shade lists
export const MAT = { paint: 1, glass: 2, tyre: 3, rim: 4, trim: 5, head: 6, tail: 7 };
const SHADE0 = 32;

// a smooth curve through points [x, y] (Catmull-Rom, flat past the ends)
function curve(pts) {
    const n = pts.length;
    const m = pts.map((p, i) => {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
        return (b[1] - a[1]) / (b[0] - a[0]);
    });
    return (x) => {
        if (x <= pts[0][0]) return pts[0][1];
        if (x >= pts[n - 1][0]) return pts[n - 1][1];
        let i = 0;
        while (x > pts[i + 1][0]) i++;
        const h = pts[i + 1][0] - pts[i][0], t = (x - pts[i][0]) / h, t2 = t * t, t3 = t2 * t;
        return (2 * t3 - 3 * t2 + 1) * pts[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * pts[i + 1][1] + (t3 - t2) * h * m[i + 1];
    };
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// the side view: the top along the middle, the shoulder (where the sides turn in), the floor
const topC = curve([[0, 0.27], [0.12, 0.41], [0.45, 0.55], [0.95, 0.66], [1.45, 0.75], [1.75, 0.94], [2.05, 1.10], [2.45, 1.19], [2.9, 1.15], [3.3, 1.05], [3.7, 0.95], [4.15, 0.87], [4.5, 0.83]]);
const shoulder = curve([[0, 0.25], [0.12, 0.37], [0.45, 0.50], [0.95, 0.60], [1.45, 0.68], [2.5, 0.74], [3.3, 0.80], [4.15, 0.81], [4.5, 0.77]]);
const bottom = curve([[0, 0.17], [0.12, 0.12], [0.5, 0.12], [3.75, 0.13], [4.15, 0.22], [4.5, 0.36]]);
// the top view: half the width at the shoulder, and half the width of the flat of the top
const planW = curve([[0, 0.52], [0.08, 0.70], [0.25, 0.84], [0.6, 0.93], [1.0, 0.96], [1.6, 0.94], [2.3, 0.93], [3.0, 0.965], [3.5, 0.98], [4.2, 0.96], [4.5, 0.90]]);
const roofW = curve([[0, 0.36], [0.25, 0.60], [0.95, 0.74], [1.45, 0.72], [1.75, 0.64], [2.05, 0.58], [2.45, 0.55], [2.9, 0.55], [3.3, 0.58], [3.7, 0.66], [4.15, 0.76], [4.5, 0.72]]);
// how much of a cabin there is at x (0 over the bonnet and the tail)
const cabin = (x) => smooth(1.45, 2.05, x) * (1 - smooth(2.9, 3.7, x));

const WHEELS = [{ x: 0.93, r: 0.335, w: 0.27, lift: 0.09 }, { x: 3.56, r: 0.35, w: 0.33, lift: 0.05 }];
for (const w of WHEELS) { w.zout = planW(w.x) - 0.015; w.zin = w.zout - w.w; }
const GAP = 0.05;
// the wings over the wheels: the shoulder and the top are lifted there
const fender = (x, az) => {
    let f = 0;
    for (const w of WHEELS) { const t = Math.abs(x - w.x) / 0.62; if (t < 1) f = Math.max(f, w.lift * (1 - t * t) * (1 - t * t) * smooth(0.42, 0.72, az)); }
    return f;
};

// the top of the body over (x, z): the height its skin reaches there, or 0 outside its plan
export function bodyTop(x, z) {
    if (x < 0 || x > LEN) return 0;
    const az = Math.abs(z), W = planW(x);
    if (az > W) return 0;
    const f = fender(x, az), yt = topC(x) + f, ys = Math.min(shoulder(x) + f, yt - 0.02), wr = Math.min(roofW(x), W - 0.02);
    if (az <= wr) return yt;
    const n = 2.6 - 0.9 * cabin(x), u = (az - wr) / (W - wr);
    return ys + (yt - ys) * Math.pow(Math.max(0, 1 - Math.pow(u, n)), 1 / n);
}
function inBody(x, y, z) {
    if (x < 0 || x > LEN) return false;
    const yb = bottom(x);
    if (y < yb) return false;
    const az = Math.abs(z), W = planW(x), f = fender(x, az), ys = Math.min(shoulder(x) + f, topC(x) + f - 0.02);
    if (y <= ys) {
        // (the sides tuck in toward the floor)
        const s = (ys - y) / (ys - yb);
        return az <= W * (1 - 0.09 * Math.pow(s, 2.5));
    }
    return y <= bodyTop(x, z);
}
// what is at a point: 0 nothing, 1 the body, 3 a tyre, 4 the outside of a wheel
export function inside(x, y, z) {
    const az = Math.abs(z);
    for (const w of WHEELS) {
        if (az < w.zin - 0.03) continue;
        const dx = x - w.x, dy = y - w.r, d2 = dx * dx + dy * dy;
        if (d2 > (w.r + GAP) * (w.r + GAP)) continue;
        if (d2 <= w.r * w.r && az >= w.zin && az <= w.zout) return d2 <= 0.37 * w.r * w.r && az >= w.zout - 0.11 ? MAT.rim : MAT.tyre;
        if (az <= w.zout + 0.05) return 0;       // (the hollow of the wheel arch)
    }
    return inBody(x, y, z) ? MAT.paint : 0;
}

// thin parts, each a box: they would fall between the cells, so each is put into the one
// layer of cells nearest to it (thin: the axis it is thin along)
const PLATES = [
    { name: 'wing', thin: 'y', x: [4.00, 4.44], y: 1.10, z: [-0.88, 0.88], mat: MAT.trim, n: [0, 1, 0] },
    { name: 'strut', thin: 'z', x: [4.10, 4.36], y: [0.84, 1.10], z: 0.47, mat: MAT.trim, n: [0, 0.3, 1] },
    { name: 'strut', thin: 'z', x: [4.10, 4.36], y: [0.84, 1.10], z: -0.47, mat: MAT.trim, n: [0, 0.3, -1] },
    { name: 'mirror', thin: 'z', x: [1.56, 1.74], y: [0.80, 0.93], z: 1.0, mat: MAT.paint, n: [-0.3, 0.6, 0.7] },
    { name: 'mirror', thin: 'z', x: [1.56, 1.74], y: [0.80, 0.93], z: -1.0, mat: MAT.paint, n: [-0.3, 0.6, -0.7] },
];

// the solid cells of one grid for one turn of the car: [{ i, j, k, mat, n: [x, y, z] }]
export function voxelize([gW, gH, gD], yawDeg, { sub = 4, light = [0.45, 0.8, 0.4] } = {}) {
    const h = TUNNEL / gW, cy = Math.cos(yawDeg * Math.PI / 180), sy = Math.sin(yawDeg * Math.PI / 180);
    const xc = NOSE + LEN / 2, zc = gD * h / 2;
    // tunnel -> model, model -> tunnel (a turn about the upright through the car's middle)
    const toModel = (X, Z) => [LEN / 2 + (X - xc) * cy + (Z - zc) * sy, -(X - xc) * sy + (Z - zc) * cy];
    const rot = (v) => [v[0] * cy - v[2] * sy, v[1], v[0] * sy + v[2] * cy];
    // the box of cells the car can be in
    const R = Math.hypot(LEN / 2, 1.1) + 2 * h;
    const i0 = Math.max(1, Math.floor((xc - R) / h) + 1), i1 = Math.min(gW, Math.floor((xc + R) / h) + 1);
    const k0 = Math.max(1, Math.floor((zc - R) / h) + 1), k1 = Math.min(gD, Math.floor((zc + R) / h) + 1);
    const j0 = 1, j1 = Math.min(gH, Math.floor(1.45 / h) + 2);
    const ni = i1 - i0 + 1, nj = j1 - j0 + 1, nk = k1 - k0 + 1;
    // how much of each cell is solid, of what, on a grid `sub` times finer
    const fi = ni * sub, fj = nj * sub, fk = nk * sub;
    const fine = new Uint8Array(fi * fj * fk);
    for (let c = 0; c < fk; c++) for (let b = 0; b < fj; b++) for (let a = 0; a < fi; a++) {
        const X = (i0 - 1) * h + (a + 0.5) * h / sub, Y = (j0 - 1) * h + (b + 0.5) * h / sub, Z = (k0 - 1) * h + (c + 0.5) * h / sub;
        const [mx, mz] = toModel(X, Z);
        fine[a + fi * (b + fj * c)] = inside(mx, Y, mz);
    }
    const cells = new Map();
    const key = (i, j, k) => i + 1000 * (j + 1000 * k);
    for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        let body = 0, wheel = 0, rim = 0;
        for (let c = 0; c < sub; c++) for (let b = 0; b < sub; b++) for (let a = 0; a < sub; a++) {
            const m = fine[(i - i0) * sub + a + fi * ((j - j0) * sub + b + fj * ((k - k0) * sub + c))];
            if (m === MAT.paint) body++; else if (m === MAT.rim) { wheel++; rim++; } else if (m === MAT.tyre) wheel++;
        }
        // (the lowest layer is the gap under the car: only the wheels reach the road)
        if (j === 1) body = 0;
        if (body + wheel < sub * sub * sub / 2) continue;
        cells.set(key(i, j, k), { i, j, k, mat: wheel > body ? (rim * 2 > wheel ? MAT.rim : MAT.tyre) : MAT.paint });
    }
    // the thin parts
    for (const p of PLATES) {
        for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
            const X = (i - 0.5) * h, Y = (j - 0.5) * h, Z = (k - 0.5) * h, [mx, mz] = toModel(X, Z);
            if (mx < p.x[0] || mx > p.x[1]) continue;
            if (p.thin === 'y') {
                if (j !== Math.floor(p.y / h) + 1 || mz < p.z[0] || mz > p.z[1]) continue;
            } else {
                if (Math.abs(mz - p.z) > (yawDeg === 0 ? 0.5 : 0.62) * h) continue;
                // (upright parts reach from the cell their foot is in to the cell their head is in)
                if (j < Math.floor(p.y[0] / h) + 1 || j > Math.floor(p.y[1] / h) + 1) continue;
                if (p.name === 'strut' && j >= Math.floor(1.10 / h) + 1) continue;
            }
            if (!cells.has(key(i, j, k))) cells.set(key(i, j, k), { i, j, k, mat: p.mat, n: rot(p.n), plate: 1 });
        }
    }
    // which way each cell's skin faces: away from where the solid is, weighed over the fine
    // grid round the cell (smoother than what the cells themselves could say)
    const solidAt = (a, b, c) => (a < 0 || b < 0 || c < 0 || a >= fi || b >= fj || c >= fk ? (b < 0 ? 0 : 0) : (fine[a + fi * (b + fj * c)] ? 1 : 0));
    const rad = Math.round(1.75 * sub);
    for (const cell of cells.values()) {
        if (cell.plate) continue;
        const a0 = (cell.i - i0) * sub + (sub - 1) / 2, b0 = (cell.j - j0) * sub + (sub - 1) / 2, c0 = (cell.k - k0) * sub + (sub - 1) / 2;
        let nx = 0, ny = 0, nz = 0;
        for (let dc = -rad; dc <= rad; dc++) for (let db = -rad; db <= rad; db++) for (let da = -rad; da <= rad; da++) {
            const d2 = da * da + db * db + dc * dc;
            if (d2 > rad * rad || d2 === 0) continue;
            if (solidAt(Math.round(a0 + da), Math.round(b0 + db), Math.round(c0 + dc))) { const w = Math.exp(-d2 / (rad * rad * 0.5)); nx -= da * w; ny -= db * w; nz -= dc * w; }
        }
        const len = Math.hypot(nx, ny, nz);
        cell.n = len > 1e-9 ? [nx / len, ny / len, nz / len] : [0, 1, 0];
    }
    // the look of each cell
    const L = light.map(v => v / Math.hypot(...light));
    const eye = [Math.sin(32 * Math.PI / 180) * Math.cos(16 * Math.PI / 180), Math.sin(16 * Math.PI / 180), Math.cos(32 * Math.PI / 180) * Math.cos(16 * Math.PI / 180)];
    const H = [L[0] + eye[0], L[1] + eye[1], L[2] + eye[2]], hl = Math.hypot(...H);
    const air = (i, j, k) => !cells.has(key(i, j, k));
    const out = [];
    for (const cell of cells.values()) {
        const { i, j, k, n } = cell;
        const X = (i - 0.5) * h, Y = (j - 0.5) * h, Z = (k - 0.5) * h, [mx, mz] = toModel(X, Z), az = Math.abs(mz);
        // the normal in the car's own directions
        const nm = [n[0] * cy + n[2] * sy, n[1], -n[0] * sy + n[2] * cy];
        let mat = cell.mat;
        if (!cell.plate) {
            // (a wheel cell with open air above it under the wing's line is the wing over the wheel)
            if ((mat === MAT.tyre || mat === MAT.rim) && air(i, j + 1, k) && bodyTop(mx, mz) > Y) mat = MAT.paint;
            if (mat === MAT.paint) {
                const ys = shoulder(mx), yt = topC(mx);
                if (mx >= 1.38 && mx <= 2.12 && Y > ys + 0.04 && az < roofW(mx) + 0.22) mat = MAT.glass;                        // windscreen
                else if (mx > 2.0 && mx <= 3.02 && Y > ys + 0.07 && Y < yt - 0.09 && Math.abs(nm[2]) > 0.42) mat = MAT.glass;     // side windows
                else if (mx > 3.0 && mx <= 3.66 && az < 0.47 && nm[1] > 0.45 && Y > ys + 0.02) mat = MAT.glass;                   // rear window
                else if (mx >= 0.16 && mx <= 0.66 && az >= 0.50 && az <= 0.84 && nm[1] > 0.35) mat = MAT.head;
                else if (mx > LEN - 1.05 * h && Y >= 0.56 && Y <= 0.80 && az <= 0.88 && nm[0] > 0.3) mat = MAT.tail;
                else if (mx < 0.26 && Y < 0.31 && az < 0.62) mat = MAT.trim;                                                     // the intake under the nose
                else if (mx > 4.28 && Y < 0.52) mat = MAT.trim;                                                                  // the diffuser
                else if (Y < 0.235) mat = MAT.trim;                                                                              // the sills
            }
        }
        const lam = Math.max(0, n[0] * L[0] + n[1] * L[1] + n[2] * L[2]);
        const spec = Math.pow(Math.max(0, (n[0] * H[0] + n[1] * H[1] + n[2] * H[2]) / hl), mat === MAT.glass ? 10 : 22);
        let lit = (0.2 + 0.8 * lam) * (0.82 + 0.18 * n[1]);
        if (mat === MAT.glass) lit *= 0.6;
        const level = Math.max(0, Math.min(15, Math.round(11 * Math.min(1, lit)) + Math.round((mat === MAT.glass ? 7 : 4) * spec)));
        out.push({ i, j, k, mat, n, shade: SHADE0 + (mat - 1) * 16 + 1 + level });
    }
    out.sort((a, b) => a.k - b.k || a.j - b.j || a.i - b.i);
    return out;
}

let cache = null;
// every variant: [turn][level] -> cells
export function allCars(opt) {
    if (!cache) cache = YAWS.map(yaw => LEVELS.map(lv => voxelize(lv, yaw, opt)));
    return cache;
}
// the lists the work reads: the grids; where each variant's cells begin; the cells, each
// its item in the work's lists * 256 + its shade
export function carSource(opt) {
    const cars = allCars(opt), CARO = [], CARC = [];
    cars.forEach(byLevel => byLevel.forEach((cells, li) => {
        const [gW, gH] = LEVELS[li], gS = gW + 2, gT = gS * (gH + 2);
        CARO.push(CARC.length + 1);
        for (const c of cells) CARC.push((1 + c.i + c.j * gS + c.k * gT) * 256 + c.shade);
    }));
    CARO.push(CARC.length + 1);
    return `let CARG = [${LEVELS.flat().join(', ')}], CARO = [${CARO.join(', ')}], CARC = [${CARC.join(', ')}];`;
}
// what the lists of the work must hold for the finest of these grids
export function carLimits(q = 2) {
    const [W, H, D] = LEVELS[LEVELS.length - 1];
    let imax = 0, xmax = 0, tmax = 0;
    for (const [nA, nB, nC] of [[W, H, D], [H, D, W], [D, W, H]]) {
        const mb = (nB + nA) * q, mc = (nC + nA) * q;
        imax = Math.max(imax, (mb + 2) * (mc + 2)); xmax = Math.max(xmax, nA * Math.max(mb, mc)); tmax = Math.max(tmax, mb, mc);
    }
    return { NMAX: (W + 2) * (H + 2) * (D + 2), IMAX: imax + 10, XMAX: xmax + 10, TMAX: tmax + 4 };
}

// a look at a variant without the work: node car.mjs [level 1-4] [turn 1-2]
if (process.argv[1] && process.argv[1].endsWith('car.mjs')) {
    const li = Number(process.argv[2] || 4) - 1, yi = Number(process.argv[3] || 1) - 1;
    const cells = voxelize(LEVELS[li], YAWS[yi]);
    const names = Object.keys(MAT), count = {};
    for (const c of cells) count[names[c.mat - 1]] = (count[names[c.mat - 1]] || 0) + 1;
    console.log(`grid ${LEVELS[li].join(' x ')}, turned ${YAWS[yi]}: ${cells.length} solid cells`, JSON.stringify(count));
    // the side view (the nearest cell of each column across), a letter a material
    const [gW, gH, gD] = LEVELS[li], ch = ' PGTRDHL';
    for (let j = Math.max(...cells.map(c => c.j)); j >= 1; j--) {
        let row = '';
        for (let i = Math.min(...cells.map(c => c.i)); i <= Math.max(...cells.map(c => c.i)); i++) {
            const col = cells.filter(c => c.i === i && c.j === j).sort((a, b) => b.k - a.k)[0];
            row += col ? ch[col.mat] : '.';
        }
        console.log(row);
    }
    console.log('from above:');
    for (let k = Math.max(...cells.map(c => c.k)); k >= Math.min(...cells.map(c => c.k)); k--) {
        let row = '';
        for (let i = Math.min(...cells.map(c => c.i)); i <= Math.max(...cells.map(c => c.i)); i++) {
            const col = cells.filter(c => c.i === i && c.k === k).sort((a, b) => b.j - a.j)[0];
            row += col ? ch[col.mat] : '.';
        }
        console.log(row);
    }
    console.log(JSON.stringify(carLimits()));
}
