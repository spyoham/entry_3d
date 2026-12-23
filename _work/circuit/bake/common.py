# What the bake scripts share. A map is chosen by the environment: MAP=cota py bake/track.py (laguna when nothing is said).
# The world's own coordinates (m): x to the east, z to the south, from the north-west corner of the 2048 m box.
import json, math, os, sys
import numpy as np
from PIL import Image
H = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(H, '..'); sys.path.insert(0, os.path.join(ROOT, 'tools')); import mapcfg
MAP = os.environ.get('MAP', 'laguna'); CFG = mapcfg.load(MAP)
SH = os.path.join(ROOT, 'out'); OUT = os.path.join(SH, MAP); DATA = os.path.join(ROOT, 'data'); RAW = os.path.join(ROOT, 'raw'); os.makedirs(OUT, exist_ok=True)      # (SH: what all maps share: skies, trees, cars)
CX, CY, HALF = float(CFG['cx']), float(CFG['cy']), 1024.0
def local(lat, lon):
    x, y = mapcfg.utm(lat, lon, CFG['zone']); return x - (CX - HALF), (CY + HALF) - y
def osm():
    f = os.path.join(RAW, MAP, 'osm.json'); d = json.load(open(f if os.path.exists(f) else os.path.join(RAW, MAP, 'osm', 'o1.json'), encoding='utf8'))['elements']
    for e in d:
        if e['type'] == 'way': e['p'] = np.array([local(g['lat'], g['lon']) for g in e['geometry']])
    return d
def photo():
    """The sharpest picture there is, and the size of its pixels (m)."""
    f = os.path.join(OUT, 'ortho25.png'); Image.MAX_IMAGE_PIXELS = None
    return (np.asarray(Image.open(f)), 0.25) if os.path.exists(f) else (np.asarray(Image.open(os.path.join(OUT, 'naip.png'))), 0.5)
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
    q = np.concatenate([p, p[:1]]); d = np.hypot(*np.diff(q[:, :2], axis=0).T); s = np.concatenate([[0], np.cumsum(d)]); L = s[-1]
    n = n or int(round(L / step)); t = np.arange(n) * L / n
    return np.stack([np.interp(t, s, q[:, c]) for c in range(p.shape[1])], 1), L
def blur(a, s):
    r = int(3 * s + 1); k = np.exp(-0.5 * (np.arange(-r, r + 1) / s) ** 2); k /= k.sum()
    f = lambda m: np.apply_along_axis(lambda v: np.convolve(np.pad(v, r, 'edge'), k, 'valid'), 0, m)
    return f(f(a).T).T
