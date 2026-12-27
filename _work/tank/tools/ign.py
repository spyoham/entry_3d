# Heights and aerial pictures of France from the open services of the IGN (Géoplateforme, Licence Ouverte 2.0), in Lambert-93 (EPSG:2154), north up.
#   from ign import dem, photo, l93        dem(x0, y0, x1, y1, step) -> float32 (rows from the north); photo(layer, x0, y0, x1, y1, step) -> uint8 h w 3
import io, os, time, urllib.parse, urllib.request
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
HERE = os.path.dirname(os.path.abspath(__file__)); RAW = os.path.join(HERE, '..', 'raw', 'ign'); os.makedirs(RAW, exist_ok=True)
B = 'https://data.geopf.fr/wms-r/wms?'
OLD, NOW = 'ORTHOIMAGERY.ORTHOPHOTOS.1950-1965', 'HR.ORTHOIMAGERY.ORTHOPHOTOS'
DEM, DSM = 'ELEVATION.ELEVATIONGRIDCOVERAGE.HIGHRES', 'ELEVATION.ELEVATIONGRIDCOVERAGE.HIGHRES.MNS'
# Lambert-93 (a cone that cuts the ellipsoid at 44 and 49 degrees) by its formula: nothing but numpy is needed for it
_E = 0.0818191910428158; _R = np.pi / 180
def _iso(p): s = np.sin(p); return np.arctanh(s) - _E * np.arctanh(_E * s)
def _m(p): return np.cos(p) / np.sqrt(1 - (_E * np.sin(p)) ** 2)
_N = (np.log(_m(44 * _R)) - np.log(_m(49 * _R))) / (_iso(49 * _R) - _iso(44 * _R)); _C = 6378137 * _m(44 * _R) / _N * np.exp(_N * _iso(44 * _R)); _R0 = _C * np.exp(-_N * _iso(46.5 * _R))
def l93(lat, lon):
    """(numbers or arrays) degrees -> metres"""
    r = _C * np.exp(-_N * _iso(np.asarray(lat, float) * _R)); g = _N * (np.asarray(lon, float) - 3) * _R; x, y = 700000 + r * np.sin(g), 6600000 + _R0 - r * np.cos(g)
    return (float(x), float(y)) if np.ndim(x) == 0 else (x, y)
def wgs(x, y):
    """metres -> (lat, lon)"""
    dx, dy = np.asarray(x, float) - 700000, 6600000 + _R0 - np.asarray(y, float); q = -np.log(np.hypot(dx, dy) / _C) / _N; p = 2 * np.arctan(np.exp(q)) - np.pi / 2
    for _ in range(8): p = np.arcsin(np.tanh(q + _E * np.arctanh(_E * np.sin(p))))
    return p / _R, 3 + np.arctan2(dx, dy) / _N / _R
def get(layer, box, w, h, fmt):
    f = os.path.join(RAW, f"{layer.split('.')[-1]}_{'_'.join(str(int(round(v))) for v in box)}_{w}x{h}.{'bil' if 'bil' in fmt else fmt.split('/')[1]}")
    if not os.path.exists(f):
        q = urllib.parse.urlencode({'SERVICE': 'WMS', 'VERSION': '1.3.0', 'REQUEST': 'GetMap', 'LAYERS': layer, 'STYLES': 'normal' if 'bil' in fmt else '', 'CRS': 'EPSG:2154', 'BBOX': ','.join(map(str, box)), 'WIDTH': w, 'HEIGHT': h, 'FORMAT': fmt})
        for k in range(5):
            try:
                with urllib.request.urlopen(urllib.request.Request(B + q, headers={'User-Agent': 'terrain-builder/1.0'}), timeout=90) as r: d = r.read(); t = r.headers.get('Content-Type', '')
                if 'xml' in t or 'text' in t: raise RuntimeError(d[:400].decode('utf8', 'replace'))
                break
            except Exception as e:
                if k == 4 or getattr(e, 'code', 500) < 500: raise RuntimeError(f"{layer}: {e} {e.read()[:500] if hasattr(e, 'read') else ''}")
                time.sleep(2 + 3 * k)
        open(f, 'wb').write(d)
    return open(f, 'rb').read()
def tiles(x0, y0, x1, y1, step, most=2048):
    W, H = int(round((x1 - x0) / step)), int(round((y1 - y0) / step))
    for j in range(0, H, most):
        for i in range(0, W, most):
            w, h = min(most, W - i), min(most, H - j); yield i, j, w, h, (x0 + i * step, y1 - (j + h) * step, x0 + (i + w) * step, y1 - j * step)
def many(jobs, fn):
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(6) as p: return list(p.map(fn, jobs))
def dem(x0, y0, x1, y1, step, layer=DEM):
    o = np.zeros((int(round((y1 - y0) / step)), int(round((x1 - x0) / step))), np.float32)
    def one(t): i, j, w, h, b = t; o[j:j + h, i:i + w] = np.frombuffer(get(layer, b, w, h, 'image/x-bil;bits=32'), '<f4').reshape(h, w)
    many(tiles(x0, y0, x1, y1, step), one); return o
def photo(layer, x0, y0, x1, y1, step, fmt=None):
    fmt = fmt or ('image/png' if '19' in layer else 'image/jpeg')
    o = np.zeros((int(round((y1 - y0) / step)), int(round((x1 - x0) / step)), 3), np.uint8)
    def one(t): i, j, w, h, b = t; o[j:j + h, i:i + w] = np.asarray(Image.open(io.BytesIO(get(layer, b, w, h, fmt))).convert('RGB'))
    many(tiles(x0, y0, x1, y1, step), one); return o
def shade(d, step, k=1.0):
    gy, gx = np.gradient(d, step); return np.clip(0.62 + (-gx * 0.7 + gy * 0.7) * 2.2 * k, 0, 1)
