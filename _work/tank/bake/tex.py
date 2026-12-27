# The pictures all tanks share, reckoned (nothing is taken from anywhere): out/p/*.bin (float32) and index.json, as bake/data.mjs reads them.
#   tkcam   256: three noises, each spread evenly over 0..1 (where one is above a number there is the second, the third colour of the paint)   5 m
#   tkgrime 512: how light the paint is, where it comes off first, streaks downwards                                                       2.5 m
#   tkbump  512: the slopes of a plate's face (x, y), four times as steep as they are                                                         1 m
import json, os, numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'out', 'p'); os.makedirs(OUT, exist_ok=True); IX = {}
def noise(n, lo, hi, seed, slope=0.0, ax=1.0, ay=1.0):
    """noise that repeats after n pixels, made of waves lo..hi to the picture's width (falling by slope); ax, ay: drawn out along x, y"""
    r = np.random.default_rng(seed); f = np.fft.fft2(r.normal(size=(n, n))); k = np.fft.fftfreq(n) * n; X, Y = np.meshgrid(k * ax, k * ay); K = np.hypot(X, Y) + 1e-9
    w = np.exp(-np.maximum(0, np.log(lo / K)) ** 2 * 6) * np.exp(-np.maximum(0, np.log(K / hi)) ** 2 * 6) * K ** -slope; w[0, 0] = 0
    a = np.real(np.fft.ifft2(f * w)); return a / a.std()
def even(a):
    o = np.empty(a.size); o[np.argsort(a, axis=None)] = (np.arange(a.size) + 0.5) / a.size; return o.reshape(a.shape)
def blur(a, s):
    k = np.fft.fftfreq(a.shape[0]); X, Y = np.meshgrid(k, k); return np.real(np.fft.ifft2(np.fft.fft2(a) * np.exp(-2 * (np.pi * s) ** 2 * (X * X + Y * Y))))
def put(name, a):
    a.astype('<f4').tofile(os.path.join(OUT, name + '.bin')); IX[name] = {'w': a.shape[1], 'h': a.shape[0]}
# (what the shader reads is the square of what is stored, 0 .. 1)
light = lambda a: np.sqrt(np.clip(a, 0, 1)) * 255
def warp(a, dx, dy):
    n = a.shape[0]; y, x = np.mgrid[0:n, 0:n]; return a[np.round(y + dy).astype(int) % n, np.round(x + dx).astype(int) % n]
n = 256; cam = []
for s in (1, 2, 3):
    a = noise(n, 3, 9, 10 * s, 0.7, 1.0, 1.5) + 0.12 * noise(n, 20, 60, 10 * s + 1); a = warp(a, 9 * noise(n, 2, 5, 10 * s + 2), 9 * noise(n, 2, 5, 10 * s + 3)); cam.append(blur(even(a), 0.6))
put('tkcam', np.stack([light(c) for c in cam], -1))
n = 512
tone = 0.5 + 0.11 * noise(n, 3, 40, 101, 0.8) + 0.045 * noise(n, 40, 200, 102) + 0.05 * np.minimum(0, noise(n, 8, 30, 103) + 0.4)
st = noise(n, 14, 120, 104, 0.35, 1.0, 14.0); st2 = noise(n, 3, 20, 105, 0.5, 1.0, 4.0); streak = np.clip(0.5 + 0.17 * st * np.clip(0.55 + 0.45 * st2, 0, 1.6), 0, 1)
# (chips: small flakes in patches; scratches)
fl = noise(n, 30, 150, 106, 0.7); pat = noise(n, 4, 14, 107, 0.4); sc = np.zeros((n, n)); r = np.random.default_rng(5)
for _ in range(110):
    x, y, a, l, w = r.uniform(0, n), r.uniform(0, n), r.normal(0, 0.5) + (np.pi / 2 if r.random() < 0.3 else 0), r.uniform(8, 60), r.uniform(0.5, 1)
    for t in np.arange(0, l, 0.5): sc[int(y + np.sin(a) * t) % n, int(x + np.cos(a) * t) % n] += w * 0.5
chip = even(fl + 0.8 * pat + 2.2 * blur(sc, 0.6))
put('tkgrime', np.stack([light(tone), light(chip), light(streak)], -1))
# the bumps: waves of rolling, dents, fine pits; as slopes
h = 1.6 * noise(n, 3, 9, 201, 0.4) + 0.42 * noise(n, 12, 40, 202, 0.4) + 0.16 * noise(n, 50, 140, 203) - 0.35 * np.maximum(0, noise(n, 24, 70, 204) - 1.6)
gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2; k = 0.052 / np.hypot(gx, gy).mean()
put('tkbump_nx', np.clip(127.5 + 127.5 * 4 * -gx * k, 0, 255)); put('tkbump_nz', np.clip(127.5 + 127.5 * 4 * -gy * k, 0, 255))
json.dump(IX, open(os.path.join(OUT, 'index.json'), 'w'))
see = lambda n_: np.fromfile(os.path.join(OUT, n_ + '.bin'), '<f4').reshape(IX[n_]['h'], IX[n_]['w'], -1).squeeze()
c, g, b = see('tkcam'), see('tkgrime'), np.stack([see('tkbump_nx'), see('tkbump_nz'), np.full((512, 512), 200.0)], -1); W = Image.new('RGB', (1792, 512)); W.paste(Image.fromarray(c.astype('uint8')).resize((512, 512)), (0, 0))
W.paste(Image.fromarray(g.astype('uint8')), (512, 0)); W.paste(Image.fromarray(np.clip(b, 0, 255).astype('uint8')), (1024, 0)); W.paste(Image.fromarray(np.repeat(g[:256, :256, 1:2], 3, 2).astype('uint8')), (1536, 0)); W.paste(Image.fromarray(np.repeat(g[:256, :256, 2:3], 3, 2).astype('uint8')), (1536, 256)); W.save(os.path.join(HERE, '..', 'test', 'shots', 'tex.png'))
print({k: v for k, v in IX.items()})
