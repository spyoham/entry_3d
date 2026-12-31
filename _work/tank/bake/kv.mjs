// What the KV-1 (kv1.mjs) and the KV-85 (kv85.mjs) share: the links with 160 between their pins, sprocket, idler, rollers, arms and bump stops, the end of a cable, the digits. Lengths in mm.
// Measured from photographs of the KV-1 in Bovington (cameras worked out, some 10 mm true) and from the drawings of its links in the British report of 1943 (tankarchives.com/2023/02/voroshilov-abroad.html).
import { Body } from './parts.mjs';
export const rad = Math.PI / 180, L = [90, 0], UP = [0, 90], DN = [0, -90], A = [0, 0], B = [180, 0];
/** bolts: heads without a bevel */
export const nuts = (b, at, ang, r, h, n, how, step, o) => b.turned('steel', at, ang, 6, [[0, r], [h, r], [h, 0]], { n, how, step, clean: 1, ...o });
/** small ones: a low cone each (lower than half its width it is shaded like a round head) */
export const studs = (b, at, ang, r, h, n, how, step, o) => b.turned('steel', at, ang, 6, [[0, r], [h, 0]], { n, how, step, clean: 1, ...o });
/** a link: 0 is its pin, the next one 160 ahead; the wheels run on its face 25 above the pins, its bars grip the ground 49 below them. M half its width */
export function link(Mt, half, name = 'link') {
    const k = new Body(name, Mt, [0, 0, 0]), T = 'track';
    // (the plate between the windows, the tabs beside them; one rod with all nine knuckles: this link's and those of the one before)
    k.box(T, [0, 3, 80], UP, [346, 112, 22], { foot: 1, taper: 4 }); k.box(T, [(222 + half) / 2, 2, 80], UP, [half - 222, 98, 23], { mir: 1, foot: 1, taper: 5 });
    const e = [[-301, -245], [-240, -153], [-148, -85], [-80, -31], [-26, 26], [31, 80], [85, 148], [153, 240], [245, 301]];
    k.turned(T, [-301, 0, 0], L, 8, e.flatMap(([a, b], i) => [...(i ? [[a + 301, 20]] : []), [a + 301, 26], [b + 301, 26], ...(i < 8 ? [[b + 301, 20]] : [])]));
    // (bars across: two long ones at the far pin, a short one at the near pin; ribs along, bowed, on both sides of the windows; the slanted ones between)
    k.box(T, [190, -20, 146], DN, [150, 34, 29], { mir: 1, taper: 6 }); k.box(T, [0, -20, 12], DN, [91, 32, 29], { taper: 6 });
    k.prism(T, [165, 0, 80], L, 11, [[-66, 20], [-66, -26], [-40, -12], [0, -7], [40, -14], [66, -26], [66, 20]], { mir: 1, n: 2, step: [54, 0, 0] });
    k.box(T, [70, 4, 80], [0, -90, -9], [11, 100, 24], { mir: 1, taper: 2 });
    // the horn, the pin's ends
    k.prism(T, [-32, 24, 80], L, 64, [[-54, 0], [54, 0], [34, 62], [22, 100], [10, 110], [-10, 110], [-22, 100], [-34, 62]], { foot: 1, taper: 8 }); k.turned('steel', [301, 0, 0], L, 8, [[0, 17], [12, 15], [14, 0]], { mir: 1, clean: 1 });
    return k;
}
/** the sprocket: 16 teeth to a rim; TT turns it so that at rest its teeth stand in the links' windows */
export function sprocket(Mt, X, [y, z], TT = 0) {
    const s = new Body('sprocket', Mt, [X, y, z]), q = (x, r = 0, a = 0) => [X + x, y + r * Math.cos(a * rad), z + r * Math.sin(a * rad)], st = [y, z];
    s.ring('steel', q(-215), [90, 0, TT], { teeth: 16, per: 2, inside: 240, foot: 362, tip: 441, h: 34 }); s.ring('steel', q(181), [90, 0, TT], { teeth: 16, per: 4, inside: 240, foot: 368, tip: 441, h: 34 });
    s.turned('cast', q(-215), L, 20, [[0, 60], [0, 250], [34, 250], [70, 215], [330, 215], [396, 262]]); s.turned('cast', q(215), L, 32, [[-2, 345], [6, 338], [6, 264], [16, 262], [18, 256], [18, 60], [16, 0]], { arm: 30 });
    nuts(s, q(220, 306, TT), L, 15, 14, 16, 1, [22.5, ...st]); nuts(s, q(232, 242, TT + 14), L, 13, 13, 8, 1, [45, ...st]); return s;
}
/** the idler: two rims, six windows between six ribbed spokes, a domed cap */
export function idler(Mt, X, [y, z], R = 327, sides = 36) {
    const b = new Body('idler', Mt, [X, y, z]), q = (x, v = 0, w = 0) => [X + x, y + v, z + w], st = [y, z];
    b.turned('steel', q(-155), L, 22, [[0, R - 24], [0, R - 4], [4, R], [101, R], [105, R - 4], [105, R - 24]], { clean: 1 }); b.turned('cast', q(-155), L, 18, [[0, 60], [18, 302], [87, 302], [70, 110], [270, 104]]);
    b.turned('steel', q(50), L, sides, [[0, R - 40], [0, R - 4], [4, R], [101, R], [105, R - 4], [105, R - 10]], { clean: 1 }); b.turned('cast', q(50), L, sides, [[22, 246], [38, 246], [62, 280], [105, R - 9]]);
    b.prism('cast', q(74), L, 16, [[-34, 100], [34, 100], [38, 170], [58, 222], [92, 236], [0, 254], [-92, 236], [-58, 222], [-38, 170]], { n: 6, how: 1, step: [60, ...st] }); b.prism('cast', q(88, 116, -6), A, 12, [[0, 0], [38, 0], [22, 118], [54, 194], [0, 150]], { n: 6, how: 1, step: [60, ...st], clean: 1 });
    b.turned('cast', q(60), L, 26, [[20, 118], [66, 130], [76, 128], [76, 97], [92, 95], [112, 82], [124, 58], [128, 0]]); nuts(b, q(136, 112 * Math.cos(30 * rad), 112 * Math.sin(30 * rad)), L, 12, 11, 6, 1, [60, ...st]); return b;
}
/** what holds the wheels to the hull's side at W: rollers, arms with their flanges, bump stops (at the wheels of `stops`, only the plugs of their bolts at the others). up: the height of the pivots; wy: of the wheels; s: sides of what is round; even: the first so many wheels stand at even distances (fewer letters) */
export function gear(h, X, W, zs, { rollers, ry, rr = 182, up = 555, wy = 360, ahead = 445, stops = zs, s = 15, even = 0 }) {
    const run = even ? { step: [0, 0, (zs[even - 1] - zs[0]) / (even - 1)] } : {}, plain = zs.slice(0, even).filter((z) => !stops.includes(z));
    for (const z of rollers) {
        h.turned('cast', [X - 155, ry, z], L, s, [[0, 60], [0, rr], [94, rr], [94, 96], [206, 96], [206, rr], [304, rr], [304, rr - 20], [272, rr - 26], [268, 94], [290, 88], [298, 0]], { mir: 1, arm: 20 });
        h.prism('cast', [X + 112, ry + 88, z - 5], A, 10, [[0, 0], [26, 0], [32, 72], [0, 72]], { mir: 1, n: 6, how: 1, step: [60, ry, z], arm: 5, clean: 1, flat: 1 }); studs(h, [X + 136, ry + 74 * Math.cos(30 * rad), z + 74 * Math.sin(30 * rad)], L, 13, 8, 6, 1, [60, ry, z], { mir: 1 });
    }
    h.turned('cast', [W, ry, rollers[0]], L, 12, [[0, 130], [40, 92], [230, 78]], { mir: 1, n: 3, step: [0, 0, (rollers[2] - rollers[0]) / 2], arm: 20 });
    for (const [i, z] of zs.entries()) {
        const o = { mir: 1 }, p = z + ahead, y = up - 8, r = i ? {} : { n: even || 1, ...run }; if (!i || i >= even) { h.turned('cast', [W, y, p], L, s, [[0, 150], [18, 148], [26, 120], [184, 104], [190, 90], [190, 0]], { ...o, ...r, arm: 40 }); h.tube('cast', 47, 8, [[W + 118, up - 4, p - 60], [W + 140, wy, z]], { ...o, ...r, arm: 20 }); }
        studs(h, [W + 16, y, p + 134], L, 16, 9, 5, 1, [45, y, p], o); studs(h, [W + 189, y - 62, p], L, 13, 7, 3, 1, [120, y, p], o);
        if (plain.includes(z)) { if (z === plain[0]) for (const [v, d] of [[771, -112], [771, 48], [682, -126]]) nuts(h, [W, v, z + d], L, 17, 9, plain.length, 0, run.step, o); continue; } if (!stops.includes(z)) { nuts(h, [W, 771, z - 112], L, 17, 9, 2, 0, [0, 0, 160], o); nuts(h, [W, 682, z - 126], L, 17, 9, 1, 0, [0, 0, 0], o); continue; }
        h.prism('cast', [W, 702, z - 66], L, 16, [[-124, 62], [124, 62], [124, -20], [80, -80], [-80, -80], [-124, -20]], { ...o, arm: 16 }); h.turned('cast', [W + 95, 560, z - 66], UP, 12, [[0, 74], [104, 92], [104, 0]], { ...o, arm: 20 }); h.prism('cast', [W + 12, 662, z - 142], A, 14, [[0, 0], [120, 0], [120, 12], [0, 112]], { ...o, foot: 1, n: 2, step: [0, 0, 138], arm: 10 }); studs(h, [W + 95, 662, z - 66], UP, 22, 34, 1, 0, [0, 0, 0], o);
    }
}
/** the end of a cable: its socket, and the loop beyond it (d: which way, along x; up: it lies flat or stands) */
export const sock = (h, at, ang, o) => h.turned('steel', at, ang, 10, [[0, 17], [30, 28], [120, 42], [160, 36], [160, 0]], { arm: 5, ...o });
/** places and directions */
export const V3 = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), unit = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); }, fa = (n) => [Math.atan2(n[0], n[2]) / rad, Math.asin(n[1]) / rad];
/** a number in square strokes on a wall that is not flat: every digit lies on a plane of its own that just touches the wall. f(y, z): the wall on the left (wallOf); k: 1 on the left, -1 on the right; y, z: the middle of the number, d: from digit to digit, s: how high they are, w: how broad the strokes */
export function digits(t, text, f, k, { y, z, d, s = 246, w = 38 }) {
    const P = { 4: [[[0.12, 0.44], [0.12, -0.44]], [[0.06, 0.42], [-0.26, -0.18]], [[-0.27, -0.2], [0.26, -0.2]]], 7: [[[-0.2, 0.44], [0.2, 0.44]], [[0.2, 0.4], [-0.06, -0.44]]], 1: [[[0.05, 0.44], [0.05, -0.44]], [[0.02, 0.41], [-0.12, 0.27]]] };
    [...text].forEach((c, i) => {
        const z0 = z + k * ((text.length - 1) / 2 - i) * d, g = [[0, 0], [118, 0], [-118, 0], [0, 80], [0, -80], ...[-118, -60, 0, 60, 118].flatMap((v) => [[v, 78], [v, -78]])].map(([v, q]) => f(y + v, z0 + q).p), u = V3(g[1], g[2], -1), v = V3(g[4], g[3], -1);
        let n = unit([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]); if (n[0] < 0) n = n.map((q) => -q); const far = Math.max(...g.map((p) => p.reduce((a, q, j) => a + (q - g[0][j]) * n[j], 0))), at = V3(g[0], n, far + 2), m = ([x, ...r]) => [k * x, ...r];
        P[c].forEach((p, j) => t.strokes('white', V3(m(at), m(n), j * 2), fa(m(n)), w, [p.map((q) => q.map((e) => e * s))]));
    });
}
