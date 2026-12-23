# The driving line: from edge to edge of the asphalt so that it bends as little as it can -> out/<map>/line.npz (la: metres to the right of the middle line)
from common import *
T = np.load(os.path.join(OUT, 'terrain.npz')); E = np.load(os.path.join(OUT, 'edges.npz')); p, r = T['p'].astype(np.float64), T['r'].astype(np.float64); n = len(p)
low = lambda a, w: np.min([np.roll(a, k) for k in range(-w, w + 1)], 0); lo, hi = -low(E['eL'] - 1.35, 3).astype(np.float64), low(E['eR'] - 1.35, 3).astype(np.float64)
la = np.zeros(n); I1 = np.eye(n); H = 2; D = np.roll(I1, -H, 0) - 2 * I1 + np.roll(I1, H, 0); D3 = np.roll(I1, -1, 0) - I1
# How much a line bends is a linear thing of how far each of its points lies to the side, once it is known which way the line goes there and how
# far apart its points are: both from the last round. Least squares between the edges: by turns (ADMM). A little for the length as well.
for it in range(6):
    g = p + r * la[:, None]; t = np.roll(g, -H, 0) - np.roll(g, H, 0); ds = np.maximum(0.4, np.hypot(*t.T) / 2); t /= np.hypot(*t.T)[:, None]; N = np.stack([-t[:, 1], t[:, 0]], 1); w = ds ** -1.5
    A = (D * r[:, 0][None] * N[:, :1] + D * r[:, 1][None] * N[:, 1:]) * w[:, None]; y = -((D @ p) * N).sum(1) * w
    # (and its bend changes slowly)
    A2 = D3 @ A * 1.5; y2 = D3 @ y * 1.5; e = 0.0006; Lx, Ly = (D3 * r[:, 0][None]) * e, (D3 * r[:, 1][None]) * e; lp = -(D3 @ p) * e
    M = np.concatenate([A, A2, Lx, Ly]).astype(np.float64); Y = np.concatenate([y, y2, lp[:, 0], lp[:, 1]]); Q = M.T @ M; b = M.T @ Y; rho = 3e-3 * np.trace(Q) / n; J = np.linalg.inv(Q + rho * I1); z = np.clip(la, lo, hi); u = np.zeros(n)
    for _ in range(700): x = J @ (b + rho * (z - u)); z = np.clip(x + u, lo, hi); u += x - z
    print(f'round {it}: moved by at most {np.abs(z - la).max():.2f} m, out of the edges by {np.abs(x - z).max():.3f} m'); la = la + (z - la) * (1 if it < 2 else 0.7)
la = np.clip(smooth_closed(la[:, None], 1.2)[:, 0], lo, hi); np.savez(os.path.join(OUT, 'line.npz'), la=la); print('steepest move sideways', np.abs(np.diff(la)).max() / 2, 'length', np.hypot(*(np.roll(p + r * la[:, None], -1, 0) - p - r * la[:, None]).T).sum().round(1))
