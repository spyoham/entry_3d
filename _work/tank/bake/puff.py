# Four puffs of smoke, seen from the front (reckoned: balls on balls on a ball, like a cauliflower): red how much they cover, green and blue which way they face there (right, up).
#   py -3 bake/puff.py   -> out/p/tkpuff.bin (512 x 128)
import json, os
import numpy as np
HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'out', 'p')
N = 128; S = 2; M = N * S
def noise(rng, n, beta, lo):
    f = np.fft.fftfreq(n)[:, None] ** 2 + np.fft.rfftfreq(n)[None, :] ** 2; f = np.sqrt(f); f[0, 0] = 1; a = np.where(f * n < lo, 0, f ** -beta); a[0, 0] = 0
    z = np.fft.irfft2(a * np.exp(2j * np.pi * rng.random(a.shape)), s=(n, n)); return z / z.std()
out = np.zeros((N, N * 4, 3), np.uint8); yy, xx = np.mgrid[0:M, 0:M]; X = (xx + 0.5) / M * 2 - 1; Y = 1 - (yy + 0.5) / M * 2
for v in range(4):
    rng = np.random.default_rng(40 + v); balls = [(0, 0, 0, 0.5)]
    for lvl, (cnt, r0, r1) in enumerate([(13, 0.24, 0.38), (46, 0.12, 0.2), (130, 0.055, 0.1)]):
        base = list(balls)
        for _ in range(cnt):
            b = base[rng.integers(len(base))] if lvl else base[0]; d = rng.normal(size=3); d[2] = abs(d[2]) * (0.8 if lvl else 0.5) - 0.1; d /= np.linalg.norm(d); r = rng.uniform(r0, r1); q = b[3] * rng.uniform(0.75, 1.0)
            c = (b[0] + d[0] * q, b[1] + d[1] * q, b[2] + d[2] * q); e = np.hypot(c[0], c[1]) + r
            if e < 0.93: balls.append((*c, r))
    h = np.full((M, M), -1.0); th = np.zeros((M, M))
    for cx, cy, cz, r in balls:
        d2 = r * r - (X - cx) ** 2 - (Y - cy) ** 2; k = d2 > 0; z = np.sqrt(np.where(k, d2, 0)); h = np.where(k, np.maximum(h, cz + z), h); th = np.maximum(th, np.where(k, z, 0) * (0.6 + 0.8 * r))
    k = h > -0.99; base = np.where(k, h, 0)
    # (soft: the heights blurred a little, some noise)
    def blur(a, s):
        f = np.fft.fftfreq(M)[:, None] ** 2 + np.fft.rfftfreq(M)[None, :] ** 2; return np.fft.irfft2(np.fft.rfft2(a) * np.exp(-2 * (np.pi * s) ** 2 * f), s=(M, M))
    w = blur(k.astype(float), 2.2) + 1e-3; hh = blur(base, 2.6) / w + 0.006 * noise(rng, M, 2.0, 5); gy, gx = np.gradient(hh, 2 / M); l = np.sqrt(gx * gx + gy * gy + 1); nx = -gx / l; ny = gy / l
    rr = np.sqrt(X * X + Y * Y); a = blur(k.astype(float), 3.5) * np.clip((0.97 - rr) / 0.3, 0, 1) ** 0.8; a = np.clip(a * (0.86 + 0.09 * noise(rng, M, 1.5, 4)) * np.clip(0.35 + 1.3 * blur(th, 3), 0, 1.05), 0, 1)
    nx = nx * np.clip(w * 1.5, 0, 1); ny = ny * np.clip(w * 1.5, 0, 1)
    img = np.stack([a * 255, nx * 120 + 127.5, ny * 120 + 127.5], -1).reshape(N, S, N, S, 3).mean((1, 3)); out[:, v * N:(v + 1) * N] = np.clip(img + 0.5, 0, 255).astype(np.uint8)
out.astype('<f4').tofile(os.path.join(HERE, 'tkpuff.bin')); p = os.path.join(HERE, 'index.json'); ix = json.load(open(p)); ix['tkpuff'] = {**ix['tkcam'], 'w': N * 4, 'h': N}; json.dump(ix, open(p, 'w'))
from PIL import Image
o = out / 255.0; a = o[..., 0:1]; nx, ny = (o[..., 1] - 0.5) * 2.125, (o[..., 2] - 0.5) * 2.125; nz = np.sqrt(np.clip(1 - nx * nx - ny * ny, 0, 1)); L = np.clip(-0.5 * nx + 0.7 * ny + 0.5 * nz, 0, 1)[..., None] * np.array([1.0, 0.93, 0.8]) + (0.35 + 0.25 * ny[..., None]) * np.array([0.6, 0.75, 1.0])
see = np.concatenate([out, np.clip((0.35 * (1 - a) + a * L * 0.62) ** 0.6 * 255, 0, 255).astype(np.uint8), np.clip((0.35 * (1 - a) + a * L * 0.07) ** 0.45 * 255, 0, 255).astype(np.uint8)], 0)
Image.fromarray(see).resize((1536, 1152)).save(os.path.join(HERE, '..', '..', 'test', 'shots', 'puff.png')); print('puffs', out.shape, ix['tkpuff'])
