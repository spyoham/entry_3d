# What the bake scripts share. The world's own coordinates (m): x to the east, z to the south, from the north-west corner of the 2048 m box.
import json, math, os
import numpy as np
from PIL import Image
H = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(H, '..')
OUT = os.path.join(ROOT, 'out'); DATA = os.path.join(ROOT, 'data'); RAW = os.path.join(ROOT, 'raw')
CX, CY, HALF = 611520.0, 4049520.0, 1024.0
def utm(lat, lon, zone=10):
    a, f = 6378137.0, 1 / 298.257222101; k0 = 0.9996; e2 = f * (2 - f); ep = e2 / (1 - e2)
    la, lo = math.radians(lat), math.radians(lon) - math.radians(zone * 6 - 183)
    N = a / math.sqrt(1 - e2 * math.sin(la) ** 2); T = math.tan(la) ** 2; C = ep * math.cos(la) ** 2; A = lo * math.cos(la)
    M = a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * la - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * math.sin(2 * la) + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * math.sin(4 * la) - (35 * e2 ** 3 / 3072) * math.sin(6 * la))
    x = k0 * N * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * ep) * A ** 5 / 120) + 500000
    y = k0 * (M + N * math.tan(la) * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * A ** 4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * ep) * A ** 6 / 720))
    return x, y
def local(lat, lon):
    x, y = utm(lat, lon); return x - (CX - HALF), (CY + HALF) - y
def osm():
    d = json.load(open(os.path.join(RAW, 'osm', 'o1.json'), encoding='utf8'))['elements']
    for e in d:
        if e['type'] == 'way': e['p'] = np.array([local(g['lat'], g['lon']) for g in e['geometry']])
    return d
_g = None
def geo():
    global _g
    if _g is None: _g = np.load(os.path.join(OUT, 'geo.npz'))
    return _g
def bil(img, x, z, res=1.0, off=0.5):
    """An image's value at world points; its pixel (j, i) lies at ((i + off) res, (j + off) res)."""
    u = np.asarray(x) / res - off; v = np.asarray(z) / res - off
    i = np.clip(np.floor(u).astype(int), 0, img.shape[1] - 2); j = np.clip(np.floor(v).astype(int), 0, img.shape[0] - 2)
    a = np.clip(u - i, 0, 1); b = np.clip(v - j, 0, 1)
    if img.ndim == 3: a = a[..., None]; b = b[..., None]
    return (img[j, i] * (1 - a) + img[j, i + 1] * a) * (1 - b) + (img[j + 1, i] * (1 - a) + img[j + 1, i + 1] * a) * b
def smooth_closed(a, s):
    """A closed curve's values smoothed with a gaussian of s samples."""
    n = len(a); r = int(min(n // 2 - 1, 4 * s + 1)); k = np.exp(-0.5 * (np.arange(-r, r + 1) / max(s, 1e-6)) ** 2); k /= k.sum()
    pad = np.concatenate([a[-r:], a, a[:r]]); return np.stack([np.convolve(pad[:, c], k, 'valid') for c in range(a.shape[1])], 1) if a.ndim == 2 else np.convolve(pad, k, 'valid')
def resample_closed(p, step=None, n=None):
    q = np.concatenate([p, p[:1]]); d = np.hypot(*np.diff(q, axis=0).T); s = np.concatenate([[0], np.cumsum(d)]); L = s[-1]
    n = n or int(round(L / step)); t = np.arange(n) * L / n
    return np.stack([np.interp(t, s, q[:, c]) for c in range(p.shape[1])], 1), L
def blur(a, s):
    r = int(3 * s + 1); k = np.exp(-0.5 * (np.arange(-r, r + 1) / s) ** 2); k /= k.sum()
    f = lambda m: np.apply_along_axis(lambda v: np.convolve(np.pad(v, r, 'edge'), k, 'valid'), 0, m)
    return f(f(a).T).T
