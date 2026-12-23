# Where clumps of grass stand: beside the circuit, where the ground is neither paved nor raked, the more the more grass there is -> out/<map>/tufts.json; and the trees of trees.npy -> trees.json (x, z, crown radius, green, height or 0)
from common import *
import sys
T = np.load(os.path.join(OUT, 'terrain.npz')); E = np.load(os.path.join(OUT, 'edges.npz')); S = np.load(os.path.join(OUT, 'surface.npz'))['w'].astype(np.float32); rng = np.random.default_rng(11); p, r = T['p'], T['r']; n = len(p)
S = S / max(1.0, S.max()); M = int(sys.argv[1]) if len(sys.argv) > 1 else 110000
i = rng.integers(0, n, M); side = rng.integers(0, 2, M) * 2 - 1; d = 0.9 + 24 * rng.random(M) ** 1.5; e = np.where(side > 0, E['eR'][i], E['eL'][i]); la = side * (e + d); q = p[i] + r[i] * la[:, None] + rng.normal(0, 0.7, (M, 2))
x = np.clip((q[:, 0] / 2).round().astype(int), 0, 1023); z = np.clip((q[:, 1] / 2).round().astype(int), 0, 1023); w = S[z, x]
# (not on another stretch of the circuit)
far = np.ones(M, bool)
for a in range(0, M, 4000):
    v = q[a:a + 4000, None, :] - p[None, ::2, :]; k = np.argmin((v ** 2).sum(-1), 1); L = np.einsum('ij,ij->i', v[np.arange(len(k)), k], r[::2][k]); far[a:a + 4000] = (L > E['eR'][::2][k] + 0.8) | (L < -E['eL'][::2][k] - 0.8)
keep = far & (w[:, 0] < 0.25) & (rng.random(M) < w[:, 2] * 0.75 + w[:, 1] * 0.05); s = 0.55 + 0.8 * rng.random(M) ** 2 + np.clip(d / 24, 0, 1) * 0.4
o = [[round(float(a), 2), round(float(b), 2), round(float(c), 2)] for (a, b), c in zip(q[keep], s[keep])]; json.dump(o, open(os.path.join(OUT, 'tufts.json'), 'w')); print(MAP, len(o), 'clumps of', M)
tr = np.load(os.path.join(OUT, 'trees.npy')); json.dump([[round(float(v), 2) for v in t] for t in tr], open(os.path.join(OUT, 'trees.json'), 'w')); print(len(tr), 'trees')
