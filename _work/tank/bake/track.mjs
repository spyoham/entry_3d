// The way a track lies round its wheels: circles (z, y, r of the pins' line) from the sprocket along the ground to the idler, then back above.
// -> pins every half link: { z: [], y: [] } in mm; the first is where the lower run leaves the sprocket; they go under the wheels to the back, then forward above.
const H = Math.hypot;
/** the outer tangent of two circles, both on the right of the way from a to b (z ahead, y up; s 1: below when going back, that is the outside of the loop) */
function tangent(a, b, s) {
    const dz = b.z - a.z, dy = b.y - a.y, l = H(dz, dy), c = (a.r - b.r) / l, q = Math.sqrt(1 - c * c), uz = dz / l, uy = dy / l, nz = -uy * s, ny = uz * s, m = [uz * c + nz * q, uy * c + ny * q];
    return [[a.z + m[0] * a.r, a.y + m[1] * a.r], [b.z + m[0] * b.r, b.y + m[1] * b.r]];
}
export function way(circles, top, links, pitch) {
    // (the lower run: going back (towards -z) the outside is below: s = 1 gives ny = uz < 0)
    const all = [...circles, ...top], P = []; const n = all.length;
    for (let i = 0; i < n; i++) {
        const a = all[i], b = all[(i + 1) % n], pr = all[(i + n - 1) % n], [, inp] = tangent(pr, a, 1), [out] = tangent(a, b, 1);
        // along the circle from where it comes in to where it leaves (turning the way the loop turns)
        let t0 = Math.atan2(inp[1] - a.y, inp[0] - a.z), t1 = Math.atan2(out[1] - a.y, out[0] - a.z); while (t1 > t0 + 1e-9) t1 -= 2 * Math.PI; if (t0 - t1 > 1.9 * Math.PI) t1 = t0;
        const k = Math.max(1, Math.ceil((t0 - t1) / 0.03)); for (let j = 0; j <= k; j++) { const t = t0 + (t1 - t0) * j / k; P.push([a.z + Math.cos(t) * a.r, a.y + Math.sin(t) * a.r]); }
    }
    const L = [0]; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; L.push(L[i] + H(q[0] - p[0], q[1] - p[1])); }
    const total = L[P.length], want = links * pitch, z = [], y = [];
    for (let i = 0; i < links * 2; i++) { const s = total * i / (links * 2); let k = 0; while (L[k + 1] < s) k++; const f = (s - L[k]) / (L[k + 1] - L[k] || 1), p = P[k], q = P[(k + 1) % P.length]; z.push(Math.round(p[0] + (q[0] - p[0]) * f)); y.push(Math.round(p[1] + (q[1] - p[1]) * f)); }
    return { z, y, total, want };
}
