# The ways beside the driving line that two cars take side by side: the best line within the left half of the road and within the right half, each from out/<map>/world.json
# (metres to the right of the middle line) -> out/<map>/lanes.json {left, right}: MAP=cota py -3 bake/lanes.py
# (as bake/line.py: it bends as little as it can between its edges; where a wall stands on the asphalt, the wall is the edge)
import json, os, sys
import numpy as np
H = os.path.dirname(os.path.abspath(__file__)); M = os.environ.get('MAP', 'laguna'); OUT = os.path.join(H, '..', 'out', M)
W = json.load(open(os.path.join(OUT, 'world.json'))); p = np.array(W['Tp'], float); n = len(p); t = np.roll(p, -1, 0) - np.roll(p, 1, 0); t /= np.hypot(*t.T)[:, None]; r = np.stack([-t[:, 1], t[:, 0]], 1)
eL, eR = np.array(W['EeL'], float), np.array(W['EeR'], float); walls = np.array(json.load(open(os.path.join(OUT, 'world.pak.json')))['walls'], float)
# how far it is to the first wall on either side
a, d = walls[:, :2], walls[:, 2:] - walls[:, :2]; wL, wR = np.full(n, 99.0), np.full(n, 99.0)
for i in range(n):
    q = a - p[i]; det = r[i, 0] * d[:, 1] - r[i, 1] * d[:, 0]; ok = np.abs(det) > 1e-9; s = np.where(ok, (q[:, 0] * d[:, 1] - q[:, 1] * d[:, 0]) / np.where(ok, det, 1), 99); u = np.where(ok, (q[:, 0] * r[i, 1] - q[:, 1] * r[i, 0]) / np.where(ok, det, 1), 9)
    s = s[(u >= -0.02) & (u <= 1.02)]; wR[i] = min([99, *s[s > 0]]); wL[i] = min([99, *-s[s < 0]])
low = lambda x, w: np.min([np.roll(x, k) for k in range(-w, w + 1)], 0); eL, eR = low(np.minimum(eL - 1.2, wL - 1.7), 3), low(np.minimum(eR - 1.2, wR - 1.7), 3); print(M, 'room', eL.min().round(2), eR.min().round(2), 'walls on the asphalt at', np.flatnonzero(wL < np.array(W['EeL']))[[0, -1]] if (wL < np.array(W['EeL'])).any() else '-', np.flatnonzero(wR < np.array(W['EeR']))[[0, -1]] if (wR < np.array(W['EeR'])).any() else '-')
def smooth(x, k):
    for _ in range(k): x = (np.roll(x, 1) + 2 * x + np.roll(x, -1)) / 4
    return x
def best(lo, hi):
    la = (lo + hi) / 2; I1 = np.eye(n); S = 2; D = np.roll(I1, -S, 0) - 2 * I1 + np.roll(I1, S, 0); D3 = np.roll(I1, -1, 0) - I1
    for it in range(5):
        g = p + r * la[:, None]; t = np.roll(g, -S, 0) - np.roll(g, S, 0); ds = np.maximum(0.4, np.hypot(*t.T) / 2); t /= np.hypot(*t.T)[:, None]; N = np.stack([-t[:, 1], t[:, 0]], 1); w = ds ** -1.5
        A = (D * r[:, 0][None] * N[:, :1] + D * r[:, 1][None] * N[:, 1:]) * w[:, None]; y = -((D @ p) * N).sum(1) * w; A2 = D3 @ A * 1.5; y2 = D3 @ y * 1.5; e = 0.0006; Lx, Ly = (D3 * r[:, 0][None]) * e, (D3 * r[:, 1][None]) * e; lp = -(D3 @ p) * e
        B = np.concatenate([A, A2, Lx, Ly]); Y = np.concatenate([y, y2, lp[:, 0], lp[:, 1]]); Q = B.T @ B; b = B.T @ Y; rho = 3e-3 * np.trace(Q) / n; J = np.linalg.inv(Q + rho * I1); z = np.clip(la, lo, hi); u = np.zeros(n)
        for _ in range(500): x = J @ (b + rho * (z - u)); z = np.clip(x + u, lo, hi); u += x - z
        la = z if it < 3 else la + (z - la) * 0.7
    return np.clip(smooth(la, 3), lo, hi)
MID = 1.45; half = lambda e: np.maximum(e, MID + 0.1); L, R = best(-half(eL), np.full(n, -MID)), best(np.full(n, MID), half(eR)); g = np.array(W['Egroove'], float)
print('  left', L.min().round(2), L.max().round(2), 'right', R.min().round(2), R.max().round(2), 'nearest to one another', (R - L).min().round(2), 'steepest', max(np.abs(np.diff(L)).max(), np.abs(np.diff(R)).max()).round(3))
json.dump({'left': L.round(3).tolist(), 'right': R.round(3).tolist(), 'race': g.round(3).tolist(), 'eL': eL.round(3).tolist(), 'eR': eR.round(3).tolist()}, open(os.path.join(OUT, 'lanes.json'), 'w'))
