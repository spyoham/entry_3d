# The driving line: from edge to edge of the asphalt so that it bends as little as it can (and is not much longer for it) -> out/line.npz (la: metres to the right of the middle line)
from common import *
import torch
T = np.load(os.path.join(OUT, 'terrain.npz')); E = np.load(os.path.join(OUT, 'edges.npz')); torch.set_num_threads(4)
p = torch.tensor(T['p'], dtype=torch.float64); r = torch.tensor(T['r'], dtype=torch.float64); n = len(p); K = 4 # a number for every fourth point (8 m), cubic between them
lo = torch.tensor(-E['eL'] + 1.35, dtype=torch.float64); hi = torch.tensor(E['eR'] - 1.35, dtype=torch.float64)
low = lambda a, w: np.min([np.roll(a, k) for k in range(-w, w + 1)], 0); lo = -torch.tensor(low(-lo.numpy(), 3)); hi = torch.tensor(low(hi.numpy(), 3)); m = n // K
q = torch.zeros(m, dtype=torch.float64, requires_grad=True); s = torch.arange(n, dtype=torch.float64) / n * m; i = s.floor().long(); f = s - i
def curve(c):
    a, b, d, e = c[(i - 1) % m], c[i % m], c[(i + 1) % m], c[(i + 2) % m]; return ((1 - f) ** 3 * a + (3 * f ** 3 - 6 * f ** 2 + 4) * b + (-3 * f ** 3 + 3 * f ** 2 + 3 * f + 1) * d + f ** 3 * e) / 6
def cost(c, W):
    u = torch.sigmoid(curve(c)); la = lo + (hi - lo) * u; g = p + r * la[:, None]; d1 = torch.roll(g, -1, 0) - g; L = d1.norm(dim=1); h = 3; a = g - torch.roll(g, h, 0); b = torch.roll(g, -h, 0) - g
    k = (a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]) / (a.norm(dim=1) * b.norm(dim=1) * (a.norm(dim=1) + b.norm(dim=1)) / 2)
    # (how long it takes: as fast as 1.1 g allow, at most 65 m/s, evened over the way there and back)
    v = torch.sqrt(10.8 / (k.abs() + 10.8 / 65 ** 2)); return (L / v).sum() * W + (k ** 2).sum() * 60 + ((k - torch.roll(k, 1)) ** 2).sum() * 2000, la, k, (L / v).sum(), L.sum()
for lr, N, W in ((0.15, 500, 0.3), (0.05, 700, 1.0), (0.015, 500, 1.0)):
    o = torch.optim.Adam([q], lr=lr)
    for _ in range(N): o.zero_grad(); J = cost(q, W); J[0].backward(); o.step()
    print(f'{float(J[3]):.2f} s at 1.1 g, {float(J[4]):.1f} m long, sharpest {1 / float(J[2].abs().max()):.1f} m')
la = J[1].detach().numpy(); np.savez(os.path.join(OUT, 'line.npz'), la=la); print('steepest move sideways', np.abs(np.diff(la)).max() / 2)
for k in range(0, n, 90): print(k * 2, 'edges', round(-E['eL'][k], 1), round(E['eR'][k], 1), 'photo', round(E['groove'][k], 1), 'line', round(la[k], 1), 'radius', round(1 / float(J[2][k]) if abs(float(J[2][k])) > 1e-4 else 9999))
