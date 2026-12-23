# What lies where: weights of paved / sand / grass (2 m), trees (from the infrared picture), the corrected colours of the ground.
# -> out/surface.npz (w: 1024x1024x3), out/trees.npy (x, z, crown radius, green), out/albedo.png (2048, 1 m), out/faralb.png (1536, 8 m)
from common import *
import time; T0 = time.time()
naip = np.asarray(Image.open(os.path.join(OUT, 'naip.png'))).astype(np.float32) / 255
nir = np.asarray(Image.open(os.path.join(OUT, 'nir.png'))).astype(np.float32) / 255      # nir, red, green at 1 m
half = lambda a: (a[0::2, 0::2] + a[1::2, 0::2] + a[0::2, 1::2] + a[1::2, 1::2]) / 4
rgb1 = half(naip)
nd = (nir[..., 0] - nir[..., 1]) / (nir[..., 0] + nir[..., 1] + 0.05)
lum = rgb1.mean(-1); warm = rgb1[..., 0] - rgb1[..., 2]
print('ndvi', np.percentile(nd, [5, 25, 50, 75, 95]).round(2), 'warm', np.percentile(warm, [5, 25, 50, 75, 95]).round(3), round(time.time() - T0, 1))
tr = np.load(os.path.join(OUT, 'track.npz')); p = tr['p']; w = tr['w']
# distance to the track's middle line, by stamping
gx, gz = np.meshgrid(np.arange(1024) * 2 + 1.0, np.arange(1024) * 2 + 1.0)
dist = np.full((1024, 1024), 999.0, np.float32); R = 34
for x, z in p[::2]:
    i0, i1, j0, j1 = int(max(0, (x - R) // 2)), int(min(1024, (x + R) // 2 + 1)), int(max(0, (z - R) // 2)), int(min(1024, (z + R) // 2 + 1))
    d = np.hypot(gx[j0:j1, i0:i1] - x, gz[j0:j1, i0:i1] - z); dist[j0:j1, i0:i1] = np.minimum(dist[j0:j1, i0:i1], d)
s = lambda a, lo, hi: np.clip((a - lo) / (hi - lo), 0, 1)
b = blur(rgb1, 0.8) if False else rgb1
paved = s(-warm, -0.09, -0.035) * s(lum, 0.25, 0.36) * s(-nd, -0.16, -0.06)
green = s(nd, 0.02, 0.14)
sand = (1 - paved) * (1 - green) * s(lum, 0.42, 0.55)
grass = np.clip(1 - paved - sand, 0, 1)
W = np.stack([paved, sand, grass], -1); W /= W.sum(-1, keepdims=True); W = half(W); W = np.stack([blur(W[..., k], 0.7) for k in range(3)], -1)
np.savez_compressed(os.path.join(OUT, 'surface.npz'), w=W.astype(np.float32), dist=dist)
Image.fromarray((W * 255).astype(np.uint8)).save(os.path.join(OUT, 'surface.png')); print('weights', round(time.time() - T0, 1))
# ---- trees: dark and green; the crowns are the tops of a blurred mask
dark = s(-lum, -0.40, -0.27) * s(nd, 0.05, 0.16)
m = blur(dark, 1.6)
big = m
mx = big.copy()
for dx in range(-3, 4):
    for dz in range(-3, 4):
        if dx * dx + dz * dz <= 10: mx = np.maximum(mx, np.roll(np.roll(big, dx, 1), dz, 0))
top = (big >= mx) & (big > 0.42); j, i = np.nonzero(top); print('tops', len(i))
rad = np.zeros(len(i)); area = {r: blur(dark, r / 1.6) for r in (2.0, 3.0, 4.2, 5.5)}
for r, a in area.items(): rad = np.where(a[j, i] > 0.62, r, rad)
rad = np.where(rad == 0, 1.6, rad); d2 = dist[np.clip(j // 2, 0, 1023), np.clip(i // 2, 0, 1023)]
order = np.argsort(-big[j, i] - rad * 0.1); keep = []; grid = {}
for k in order:
    if d2[k] < 13: continue
    c = (int(i[k] // 8), int(j[k] // 8)); ok = True
    for a in range(-1, 2):
        for bb in range(-1, 2):
            for q in grid.get((c[0] + a, c[1] + bb), []):
                if np.hypot(i[q] - i[k], j[q] - j[k]) < 0.62 * (rad[q] + rad[k]): ok = False
    if ok: keep.append(k); grid.setdefault(c, []).append(k)
keep = np.array(keep); trees = np.stack([i[keep] + 0.5, j[keep] + 0.5, rad[keep], nd[j[keep], i[keep]]], 1); np.save(os.path.join(OUT, 'trees.npy'), trees.astype(np.float32))
print('trees', len(trees), np.bincount((trees[:, 2] * 2).astype(int)), round(time.time() - T0, 1))
# ---- colour: haze off, then light instead of screen values (sRGB kept for storing)
def fix(a):
    a = np.clip((a - np.array([0.10, 0.145, 0.175])) / np.array([0.80, 0.76, 0.72]), 0, 1); return np.clip(a, 0, 1) ** 1.08
A = fix(rgb1)
# under the trees and in their shadow: the ground nearby, darker
sh = blur(np.clip(m * 1.6, 0, 1), 1.0)[..., None]; far = np.stack([blur(A[..., k] * (1 - sh[..., 0]) + 1e-4, 7) / blur((1 - sh[..., 0]) + 1e-3, 7) for k in range(3)], -1)
G = A * (1 - 0.75 * sh) + far * 0.62 * 0.75 * sh
Image.fromarray((np.clip(G, 0, 1) * 255).astype(np.uint8)).save(os.path.join(OUT, 'albedo.png'))
F = np.asarray(Image.open(os.path.join(OUT, 'far.png'))).astype(np.float32) / 255; Image.fromarray((fix(half(F)) * 255).astype(np.uint8)).save(os.path.join(OUT, 'faralb.png'))
im = Image.fromarray((np.clip(G, 0, 1) * 255).astype(np.uint8)); from PIL import ImageDraw; d = ImageDraw.Draw(im)
for x, z, r, _ in trees: d.ellipse((x - r, z - r, x + r, z + r), outline=(255, 0, 255))
im.crop((560, 500, 1560, 1300)).resize((1500, 1200)).save(os.path.join(OUT, 'trees.png')); print('done', round(time.time() - T0, 1))
