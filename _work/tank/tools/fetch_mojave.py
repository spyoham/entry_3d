# The land of a map in the USA from the services of the National Map (USGS: heights 3DEP, pictures NAIP; works of the US government, free of rights): what bake/mojave.py reads.   py -3 -X utf8 tools/fetch_mojave.py mojave
#   -> raw/<map>/ dem.npy (2560 x 2560, every m from -256 m), far.npy (1024 x 1024, every 16 m from -7168 m), now.png (2560 x 2560 x 3, 1 m), nowfar.png (1536 x 1536, every 8 m from -5120 m)
#   tiles: both pictures from ready-made tiles (2 m a pixel at best); now, nowfar: from the service that has them as they were taken (1 m), often too slow to answer; the year it gives for this place shows less (few tracks and bushes), so the map is made from the tiles
import io, json, math, os, sys, time, urllib.request, numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None; H = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); MAP = sys.argv[1]; RAW = os.path.join(H, 'raw', MAP); os.makedirs(RAW, exist_ok=True); CFG = json.load(open(os.path.join(H, 'maps', MAP + '.json'), encoding='utf8'))
lon, lat = CFG['centre']; R = 6378137.0; K = 1 / math.cos(math.radians(lat)); X0 = math.radians(lon) * R; Y0 = math.log(math.tan(math.pi / 4 + math.radians(lat) / 2)) * R   # (the middle of the 2048 m box; the world: x east, z south, from its north-west corner)
def get(kind, x, z, m, n):
    """a square of m metres from (x, z), n x n pixels"""
    url = {'dem': 'https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage?format=tiff&pixelType=F32&interpolation=RSP_BilinearInterpolation', 'pic': 'https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer/exportImage?format=png&interpolation=RSP_BilinearInterpolation'}[kind]; b = [X0 + (x - 1024) * K, Y0 - (z + m - 1024) * K, X0 + (x + m - 1024) * K, Y0 - (z - 1024) * K]; url += '&bboxSR=3857&imageSR=3857&f=image&size=%d,%d&bbox=%s' % (n, n, ','.join('%.2f' % v for v in b)); f = os.path.join(RAW, 'part', '%s_%d_%d_%d_%d' % (kind, x, z, m, n)); os.makedirs(os.path.dirname(f), exist_ok=True)
    for go in range(12):
        if os.path.exists(f):
            try: return np.asarray(Image.open(f))
            except Exception: os.remove(f)
        try:
            d = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=120).read()
            if len(d) > 5000: open(f, 'wb').write(d); continue
        except Exception as e: print(kind, x, z, m, 'again:', str(e)[:60], flush=True)
        time.sleep(6 + 4 * go)
    raise SystemExit('no answer for ' + url)
def tiles(kind, x0, z0, size, px, k): a = [np.concatenate([get(kind, x0 + i * size // k, z0 + j * size // k, size // k, px // k) for i in range(k)], 1) for j in range(k)]; return np.concatenate(a, 0)
def ready(x0, z0, size, px, zoom):
    """a square of the same pictures from the ready-made tiles (quick; the finest are 2 m a pixel)"""
    from concurrent.futures import ThreadPoolExecutor
    W = 2 * math.pi * R / 2 ** zoom; fx = lambda x: (X0 + (x - 1024) * K + math.pi * R) / W; fy = lambda z: (math.pi * R - Y0 + (z - 1024) * K) / W; i0, i1, j0, j1 = int(fx(x0)), int(fx(x0 + size)), int(fy(z0)), int(fy(z0 + size))
    def one(q):
        i, j = q; f = os.path.join(RAW, 'part', 'tile_%d_%d_%d.jpg' % (zoom, j, i)); os.makedirs(os.path.dirname(f), exist_ok=True)
        for go in range(8):
            try:
                if not os.path.exists(f): open(f, 'wb').write(urllib.request.urlopen(urllib.request.Request('https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/%d/%d/%d' % (zoom, j, i), headers={'User-Agent': 'Mozilla/5.0'}), timeout=60).read())
                return i, j, Image.open(f).convert('RGB').copy()
            except Exception as e: print('tile', i, j, 'again:', str(e)[:60], flush=True); os.path.exists(f) and os.remove(f); time.sleep(3 + 3 * go)
        raise SystemExit('no tile')
    im = Image.new('RGB', ((i1 - i0 + 1) * 256, (j1 - j0 + 1) * 256)); [im.paste(t, ((i - i0) * 256, (j - j0) * 256)) for i, j, t in ThreadPoolExecutor(6).map(one, [(i, j) for j in range(j0, j1 + 1) for i in range(i0, i1 + 1)])]
    return np.asarray(im.transform((px, px), Image.EXTENT, ((fx(x0) - i0) * 256, (fy(z0) - j0) * 256, (fx(x0 + size) - i0) * 256, (fy(z0 + size) - j0) * 256), Image.BICUBIC))
what = sys.argv[2:] or ['dem', 'far', 'tiles']
if 'tiles' in what:
    for n, a in (('now', (-256, -256, 2560, 2560, 16)), ('nowfar', (-5120, -5120, 12288, 1536, 14))): p = ready(*a); Image.fromarray(p).save(os.path.join(RAW, n + '.png')); print(n, p.shape, p.mean((0, 1)).round(1), flush=True)
if 'dem' in what: a = tiles('dem', -256, -256, 2560, 2560, 2).astype(np.float32); np.save(os.path.join(RAW, 'dem.npy'), a); print('dem', a.shape, a.min(), a.max(), flush=True)
if 'far' in what: a = tiles('dem', -7168, -7168, 16384, 1024, 2).astype(np.float32); np.save(os.path.join(RAW, 'far.npy'), a); print('far', a.shape, a.min(), a.max(), flush=True)
if 'now' in what: a = tiles('pic', -256, -256, 2560, 2560, 4)[..., :3]; Image.fromarray(a).save(os.path.join(RAW, 'now.png')); print('now', a.shape, a.mean((0, 1)), flush=True)
if 'nowfar' in what: a = tiles('pic', -5120, -5120, 12288, 1536, 6)[..., :3]; Image.fromarray(a).save(os.path.join(RAW, 'nowfar.png')); print('nowfar', a.shape, a.mean((0, 1)), flush=True)
