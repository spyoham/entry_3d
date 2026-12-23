# The heights the game uses: 1024 x 1024 every 2 m (the asphalt made even across and smooth along), 512 x 512 every 32 m for the hills beyond,
# and the circuit as a list of points every 2 m. -> out/terrain.npz
from common import *
g = geo(); dem = g['dem']; far = g['far']
T = np.load(os.path.join(OUT, 'track.npz')); p = T['p']; w = T['w']; n = len(p)
START = CFG.get('startIndex', CFG.get('start'))                                  # the line, on the pit straight
p2, L = resample_closed(np.roll(np.column_stack([p, w, T['eL'], T['eR']]) if 'eL' in T else np.column_stack([p, w, w / 2, w / 2]), -START, 0), n=CFG['points']); eL, eR = p2[:, 3], p2[:, 4]; w = p2[:, 2]; p = p2[:, :2]; n = len(p); step = L / n
t = np.roll(p, -1, 0) - np.roll(p, 1, 0); t /= np.hypot(*t.T)[:, None]; r = np.stack([-t[:, 1], t[:, 0]], 1)
lat = np.arange(-6, 6.01, 0.5)
Y = bil(dem, p[:, None, 0] + r[:, None, 0] * lat, p[:, None, 1] + r[:, None, 1] * lat)
y0 = np.median(Y, 1); raw = y0.copy()
ys = smooth_closed(y0, 12); bad = np.abs(y0 - ys) > 0.6; print('off the line', np.nonzero(bad)[0][:40] * step)
idx = np.arange(n); fill = lambda v, ok: np.interp(idx, np.concatenate([idx[ok] - n, idx[ok], idx[ok] + n]), np.tile(v[ok], 3))
for _ in range(3):
    ys = smooth_closed(fill(y0, ~bad), 5); bad = np.abs(y0 - ys) > 0.35
y0 = smooth_closed(fill(y0, ~bad), 2.2)
wt = np.exp(-((Y - np.median(Y, 1)[:, None]) / 0.8) ** 2); mY = (Y * wt).sum(1) / wt.sum(1); mL = (lat * wt).sum(1) / wt.sum(1)
bank = (wt * (Y - mY[:, None]) * (lat - mL[:, None])).sum(1) / (wt * (lat - mL[:, None]) ** 2).sum(1); bank = smooth_closed(np.clip(bank, -0.2, 0.2), 5)
yaw = np.unwrap(np.arctan2(t[:, 1], t[:, 0])); kap = smooth_closed((np.roll(yaw, -1) - np.roll(yaw, 1) + np.where(idx == 0, 0, 0)), 1.0) / (2 * step)
dy = np.roll(yaw, -2) - np.roll(yaw, 2); dy = (dy + np.pi) % (2 * np.pi) - np.pi; kap = smooth_closed(dy, 2) / (4 * step)
print('height', y0.min().round(1), y0.max().round(1), 'climb', (y0.max() - y0.min()).round(1), 'steepest', (np.diff(y0) / step).min().round(3), (np.diff(y0) / step).max().round(3), 'bank', bank.min().round(3), bank.max().round(3), 'tightest', (1 / np.abs(kap).max()).round(1))
# ---- the grid
N = 1024; gx, gz = np.meshgrid(np.arange(N) * 2.0, np.arange(N) * 2.0)
D = blur(dem, 0.7); G = bil(D, gx, gz)
best = np.full((N, N), 1e9); I = np.zeros((N, N), int); R = 40
for k in range(n):
    x, z = p[k]; i0, i1, j0, j1 = int(max(0, (x - R) // 2)), int(min(N, (x + R) // 2 + 1)), int(max(0, (z - R) // 2)), int(min(N, (z + R) // 2 + 1))
    d = (gx[j0:j1, i0:i1] - x) ** 2 + (gz[j0:j1, i0:i1] - z) ** 2; m = d < best[j0:j1, i0:i1]
    best[j0:j1, i0:i1][m] = d[m]; I[j0:j1, i0:i1][m] = k
near = best < R * R; k = I[near]; q = np.stack([gx[near], gz[near]], 1) - p[k]; al = (q * t[k]).sum(1); la = (q * r[k]).sum(1)
f = lambda v: np.interp(k + al / step, np.arange(-3, n + 3), np.concatenate([v[-3:], v, v[:3]]))
hw = f(w) / 2; plane = f(y0) + f(bank) * la; a = np.clip((np.abs(la) - hw - 2.2) / 6, 0, 1); a = a * a * (3 - 2 * a)
G[near] = G[near] * a + plane * (1 - a)
# ---- the lake: flat
# ---- beyond: every 32 m, the inner box's own heights at its rim
M = 512; F = blur(far, 0.8); fx, fz = np.meshgrid(np.arange(M) * 32.0 - 7168, np.arange(M) * 32.0 - 7168); FG = bil(F, fx + 7168, fz + 7168, 16.0)
ins = (fx >= 0) & (fx <= 2046) & (fz >= 0) & (fz <= 2046); rim = ins & ((fx < 40) | (fx > 1990) | (fz < 40) | (fz > 1990))
off = bil(G, np.clip(fx[rim], 0, 2046), np.clip(fz[rim], 0, 2046), 2.0, 0) - FG[rim]; print('rim: far heights off by', off.mean().round(2), off.std().round(2))
print('grid', G.min().round(1), G.max().round(1), 'far', FG.min().round(1), FG.max().round(1))
np.savez_compressed(os.path.join(OUT, 'terrain.npz'), G=G.astype(np.float32), F=FG.astype(np.float32), p=p, w=w, y=y0, bank=bank, kap=kap, yaw=yaw, t=t, r=r, L=L, step=step, dist=np.sqrt(best), I=I, eL=eL, eR=eR)
from PIL import ImageDraw
low, big = y0.min() - 4, min(5, 320 / (y0.max() - y0.min())); im = Image.new('RGB', (n, 420), 'white'); d = ImageDraw.Draw(im)
for v, c in ((raw, 'red'), (y0, 'black')): d.line([(i, 400 - (v[i] - low) * big) for i in range(n)], fill=c)
d.line([(i, 60 - bank[i] * 300) for i in range(n)], fill='blue'); d.line([(i, 60 - kap[i] * 600) for i in range(n)], fill='green')
for i in range(0, n, 100): d.text((i, 405), str(int(i * step)), fill='gray')
im.save(os.path.join(OUT, 'profile.png'))
