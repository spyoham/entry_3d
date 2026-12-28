# A place to try a tank out: from there five targets are seen at once, 250 .. 1200 m away, and four more tanks have room beside it.   py -3 -X utf8 tools/trial.py rauray   -> maps/<name>.json, fight.trial: [[x, z, heading] of the place, then of the five targets]
import json, sys, os, numpy as np
H = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); name = sys.argv[1]; O = os.path.join(H, 'out', name); M = os.path.join(H, 'maps', name + '.json'); m = json.load(open(M, encoding='utf8'))
h = np.fromfile(os.path.join(O, 'p', 'height.bin'), np.float32).reshape(1024, 1024); cov = np.zeros((1024, 1024), np.float32); w = json.load(open(os.path.join(O, 'world.json'), encoding='utf8')); yy, xx = np.mgrid[0:1024, 0:1024]; X = xx * 2.0; Z = yy * 2.0; block = np.zeros((1024, 1024), bool)
for x, z, k, hw, ht in w['trees']:
    x /= 10; z /= 10; r = max(1.6, hw / 10 * 0.9); i0, i1, j0, j1 = int(max(0, (x - r) // 2)), int(min(1023, (x + r) // 2 + 1)), int(max(0, (z - r) // 2)), int(min(1023, (z + r) // 2 + 1))
    if i0 > i1 or j0 > j1: continue
    s = np.s_[j0:j1 + 1, i0:i1 + 1]; cov[s] = np.where((X[s] - x) ** 2 + (Z[s] - z) ** 2 < r * r, np.maximum(cov[s], ht / 10), cov[s])
for b in w['blocks']:
    x, z, l, q, a, t = b[0] / 100, b[1] / 100, b[2] / 100, b[3] / 100, np.radians(b[4] / 10), b[5] / 10; u = (X - x) * np.cos(a) + (Z - z) * np.sin(a); v = (Z - z) * np.cos(a) - (X - x) * np.sin(a)
    cov = np.maximum(cov, np.where((abs(u) < l + 1) & (abs(v) < q + 1), t, 0)); block |= (abs(u) < l + 7) & (abs(v) < q + 7)
top = h + cov; at = lambda g, x, z: g[np.clip((np.asarray(z) / 2 + 0.5).astype(int), 0, 1023), np.clip((np.asarray(x) / 2 + 0.5).astype(int), 0, 1023)]
block |= cov > 0.5; steep = np.hypot(*np.gradient(h, 2.0)); block |= steep > 0.16; block[:12] = block[-12:] = True; block[:, :12] = block[:, -12:] = True
# (room round a tank)
near = block.copy()
for d in range(1, 4): near[d:] |= block[:-d]; near[:-d] |= block[d:]; near[:, d:] |= block[:, :-d]; near[:, :-d] |= block[:, d:]
DIST = [250, 450, 650, 900, 1200]; AIM = 0.9; EYE = 2.2; best = None
def line(x, z, px, pz):
    """how much of the way from the eye to the target's lower plate is free: the least room under the line (m)"""
    n = 220; t = (np.arange(n) + 0.5) / n; y0 = at(h, x, z) + EYE; y1 = at(h, px, pz) + AIM; L = np.hypot(px - x, pz - z); gx = x + (px - x)[..., None] * t; gz = z + (pz - z)[..., None] * t; r = y0 + (y1 - y0)[..., None] * t - at(top, gx, gz); r[(L[..., None] * t < 12) | (L[..., None] * (1 - t) < 8)] = 9; return r.min(-1)
A = np.arange(0, 360, 2.5)
for z in np.arange(60, 2000, 30.):
    for x in np.arange(60, 2000, 30.):
        if at(near, x, z): continue
        free = np.zeros((5, len(A))) - 9
        for i, d in enumerate(DIST):
            px = x + d * np.sin(np.radians(A)); pz = z + d * np.cos(np.radians(A)); ok = (px > 40) & (px < 2008) & (pz > 40) & (pz < 2008) & ~at(near, px, pz); free[i][ok] = line(x, z, px[ok], pz[ok])
        # (within 35 degrees all five, each in a direction of its own)
        for a in range(len(A)):
            c = np.radians(A[a] + 15); s = [(np.sin(c) * f + np.cos(c) * g, np.cos(c) * f - np.sin(c) * g) for g in (-28, -14, 14, 28) for f in (0,)]
            if any(at(near, x + p, z + q) for p, q in s): continue
            ds = free[:, (a + np.arange(13)) % len(A)]; used = []; v = 9
            for i in np.argsort(ds.max(1)):
                o = ds[i].copy(); o[[j for j in range(13) if any(abs(j - u) < 2 for u in used)]] = -9; j = int(o.argmax()); used.append(j); v = min(v, o[j])
                if v < 0.15: break
            if v < 0.15: continue
            j5 = dict(zip(np.argsort(ds.max(1)).tolist(), used)); q = min(v, 1.2) + 0.02 * np.ptp(used)
            if best is None or q > best[0]: best = (q, x, z, A[a], [j5[i] for i in range(5)], v)
q, x, z, a, j, v = best; mid = (a + 15) % 360; FACE = [180, 215, 90, 150, 180]; out = [[int(x), int(z), int(round(mid))]]
for i, d in enumerate(DIST): b = a + 2.5 * j[i]; out.append([int(round(x + d * np.sin(np.radians(b)))), int(round(z + d * np.cos(np.radians(b)))), int(round((b + FACE[i]) % 360))])
print(name, 'from', out[0], 'targets', out[1:], 'room under the lines %.2f m' % v); m['fight']['trial'] = out; json.dump(m, open(M, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
