# Where a car brakes, from the driving line's speeds -> out/<map>/corners.json (the boards before the corners): MAP=cota py -3 tools/corners.py -> brake zones (from, to, km/h), where the corner begins, which way
import os, sys, numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'bake')); from common import *
L = np.load(os.path.join(OUT, 'line.npz'))['la']; T = np.load(os.path.join(OUT, 'terrain.npz')); n = len(L); q = T['p'][:n] + T['r'][:n] * L[:, None]
def bend(q, d): a, b = np.roll(q, d, 0), np.roll(q, -d, 0); u, w = q - a, b - q; return 2 * (u[:, 0] * w[:, 1] - u[:, 1] * w[:, 0]) / (np.hypot(*u.T) * np.hypot(*w.T) * np.hypot(*(u + w).T))
kl = bend(q, 5); k = bend(T['p'][:n], 5); v = np.minimum(80, np.sqrt(14 / np.maximum(np.abs(kl), 1e-4)))
for r in range(2):
    for i in range(n): j = (i + 1) % n; v[j] = min(v[j], np.sqrt(v[i] ** 2 + 2 * 2 * min(6, 330 / v[i])))
    for i in range(n - 1, -1, -1): j = (i + 1) % n; v[i] = min(v[i], np.sqrt(v[j] ** 2 + 2 * 2 * 12))
print('about', round(float((np.hypot(*(np.roll(q, -1, 0) - q).T) / v).sum()), 1), 's a lap at 1.4 g')
i = 0; out = []
j0 = int(np.argmax(v)); vv = np.roll(v, -j0); kk = np.roll(k, -j0); i = 0
while i < n - 1:
    if vv[i + 1] < vv[i] - 0.02:
        a = i
        while i < n - 1 and (vv[i + 1] < vv[i] or vv[min(n - 1, i + 6)] < vv[i]): i += 1
        if vv[a] - vv[i] > 6:
            m = np.arange(a, min(n, i + 30)); w = np.sign(kk[m][np.argmax(np.abs(kk[max(0, i - 5):i + 30]))] if 0 else kk[max(0, i - 5):i + 30][np.argmax(np.abs(kk[max(0, i - 5):i + 30]))]); b = i
            while b > a and abs(kk[b]) > 0.004: b -= 1
            out.append((((a + j0) % n) * 2, ((i + j0) % n) * 2, ((b + j0) % n) * 2, vv[a] * 3.6, vv[i] * 3.6, 'R' if w > 0 else 'L'))
    i += 1
for o in sorted(out, key=lambda q: q[2]): print('brakes %5d, slowest %5d, corner from %5d  %3.0f -> %3.0f km/h %s' % o)
json.dump([[int(o[2]), 1 if o[5] == 'R' else -1] for o in sorted(out, key=lambda q: q[2]) if o[3] - o[4] > 45], open(os.path.join(OUT, 'corners.json'), 'w'))
