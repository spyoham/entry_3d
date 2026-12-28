# Where a tank stands well: near every wish the place from which most of the ground towards the other side is seen, not in a hedge or a house.   py -3 tools/posts.py rauray
import json, sys, os, numpy as np
H = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); name = sys.argv[1]; O = os.path.join(H, 'out', name); M = os.path.join(H, 'maps', name + '.json'); m = json.load(open(M, encoding='utf8'))
h = np.fromfile(os.path.join(O, 'p', 'height.bin'), np.float32).reshape(1024, 1024); cov = np.zeros((1024, 1024), np.float32); w = json.load(open(os.path.join(O, 'world.json'), encoding='utf8'))
yy, xx = np.mgrid[0:1024, 0:1024]; X = xx * 2.0; Z = yy * 2.0; block = np.zeros((1024, 1024), bool)
for x, z, k, hw, ht in w['trees']:
    x /= 10; z /= 10; r = max(1.6, hw / 10 * 0.8); i0, i1, j0, j1 = int(max(0, (x - r) // 2)), int(min(1023, (x + r) // 2 + 1)), int(max(0, (z - r) // 2)), int(min(1023, (z + r) // 2 + 1))
    if i0 > i1 or j0 > j1: continue
    s = np.s_[j0:j1 + 1, i0:i1 + 1]; near = (X[s] - x) ** 2 + (Z[s] - z) ** 2 < r * r; cov[s] = np.where(near, np.maximum(cov[s], ht / 10 * 0.85), cov[s])
for b in w['blocks']:
    x, z, l, q, a, t = b[0] / 100, b[1] / 100, b[2] / 100, b[3] / 100, np.radians(b[4] / 10), b[5] / 10; u = (X - x) * np.cos(a) + (Z - z) * np.sin(a); v = (Z - z) * np.cos(a) - (X - x) * np.sin(a)
    cov = np.maximum(cov, np.where((abs(u) < l) & (abs(v) < q), t, 0)); block |= (abs(u) < l + 4) & (abs(v) < q + 4)
top = h + cov; at = lambda g, x, z: g[np.clip((np.asarray(z) / 2 + 0.5).astype(int), 0, 1023), np.clip((np.asarray(x) / 2 + 0.5).astype(int), 0, 1023)]
HULL = m['fight'].get('hull', 0)
def seen(x, z, P, eye=2.6, aim=1.9):
    y0 = at(h, x, z) + eye; n = 260; t = (np.arange(n) + 0.5) / n; dx = P[:, 0] - x; dz = P[:, 1] - z; y1 = at(h, P[:, 0], P[:, 1]) + aim; L = np.hypot(dx, dz)
    gx = x + dx[:, None] * t; gz = z + dz[:, None] * t; gy = y0 + (y1 - y0)[:, None] * t; hid = (at(top, gx, gz) > gy) & (L[:, None] * t > 9) & (L[:, None] * (1 - t) > 6); return hid.sum(1) * L / n < 5
f = m['fight']; cx, cz, cr = f['point']; out = [[], []]
mid = [np.mean([p[:2] for p in q], 0) for q in f['spawn']]
for k in (0, 1):
    # (what counts: the land round the point and beyond it, towards the other side)
    d = mid[1 - k] - mid[k]; d = d / np.hypot(*d); d = np.array([0.0, np.sign(d[1])]) if abs(d[1]) > 0.8 else d; a, b = np.meshgrid(np.arange(-500, 500, 40.), np.arange(-60, 620, 40.)); P = np.stack([cx + d[0] * b.ravel() - d[1] * a.ravel(), cz + d[1] * b.ravel() + d[0] * a.ravel()], 1); P = P[((P > 20) & (P < 2028)).all(1)]; P = P[at(cov, P[:, 0], P[:, 1]) < 1]
    for x, z in f['wish'][k]:
        best = None
        for ax in np.arange(-56, 57, 8.):
            for az in np.arange(-56, 57, 8.):
                px, pz = x + ax, z + az
                if at(cov, px, pz) > 0.4 or at(block, px, pz): continue
                D = np.hypot(P[:, 0] - px, P[:, 1] - pz); s = seen(px, pz, P); v = (s * np.clip(1.4 - D / 900, 0.1, 1)).sum() / len(P)
                # (something to stand behind: leaves within 14 m towards the other side)
                q = np.radians(np.arange(-40, 41, 10)) + np.arctan2(d[0], d[1]); c = max(at(cov, px + np.sin(q) * r, pz + np.cos(q) * r).max() for r in (6, 10, 14)); v += 0.05 * (c > 1)
                # (fight.hull: how much it counts that the ground hides the hull of who stands there from what he sees)
                if HULL: v += HULL * (s & ~seen(px, pz, P, 1.0)).mean()
                if best is None or v > best[0]: best = (v, px, pz, s.mean())
        out[k].append([int(best[1]), int(best[2])]); print(k + 1, (x, z), '->', out[k][-1], 'sees %.0f %%' % (best[3] * 100), '%.2f' % best[0])
f['posts'] = out; json.dump(m, open(M, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
# (do the two sides see each other where they begin?)
A = np.array([p[:2] for p in f['spawn'][0]], float); B = np.array([p[:2] for p in f['spawn'][1]], float); print('spawns see each other:', [int(seen(x, z, B).sum()) for x, z in A], 'free:', [float(at(cov, x, z)) for x, z in np.concatenate([A, B])], [bool(at(block, x, z)) for x, z in np.concatenate([A, B])])
