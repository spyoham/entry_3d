# The same for a circuit in Austria, from the federal survey's open files (BEV, CC BY 4.0): ground and surface at 1 m, pictures at 20 cm with infrared; only the parts needed are read.
#   needs rasterio:  py tools/fetch_at.py <map> [part ...]   -> out/<map>/geo_<part>.npy (UTM, north up)
import os, sys, time
os.environ.update(GDAL_HTTP_USERAGENT='circuit-map-builder/1.0', GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif', GDAL_HTTP_TIMEOUT='60', GDAL_HTTP_MAX_RETRY='4', GDAL_CACHEMAX='512', GDAL_HTTP_MULTIPLEX='YES')
import numpy as np, rasterio; from rasterio.vrt import WarpedVRT; from rasterio.enums import Resampling; from rasterio.transform import from_origin; from rasterio.warp import transform
from mapcfg import load, ROOT
M = load(sys.argv[1]); O = os.path.join(ROOT, 'out', M['name']); os.makedirs(O, exist_ok=True); CX, CY, SR = M['cx'], M['cy'], f"EPSG:{32600 + M['zone']}"
B = 'https://data.bev.gv.at/download/'; op = M['operat']; als = lambda k, n, e: f'{B}ALS/{k}/20250915/ALS_{k}_CRS3035RES50000mN{n}E{e}.tif'
PARTS = {'dem': ('DTM', 1024, 1.0), 'dsm': ('DSM', 1024, 1.0), 'demfar': ('DTM', 8192, 16.0), 'rgb': (op + '_RGB.tif', 1024, 0.25), 'nir': (op + '_NIR.tif', 1024, 0.5), 'rgbfar': (op + '_RGB.tif', 6144, 4.0)}
for k in sys.argv[2:] or PARTS:
    t = time.time(); src, half, res = PARTS[k]; n = int(2 * half / res); T = from_origin(CX - half, CY + half, res, res)
    if src in ('DTM', 'DSM'):
        c = [transform(SR, 'EPSG:3035', [CX + a * half], [CY + b * half]) for a in (-1, 1) for b in (-1, 1)]; urls = sorted({als(src, int(y[0] // 50000 * 50000), int(x[0] // 50000 * 50000)) for x, y in c})
    else: urls = [B + 'DOP/' + src]
    out = None
    for u in urls:
        with rasterio.open('/vsicurl/' + u, **({'overview_level': 2} if k == 'demfar' else {'overview_level': 3} if k == 'rgbfar' else {})) as d, WarpedVRT(d, crs=SR, transform=T, width=n, height=n, resampling=Resampling.bilinear, nodata=d.nodata) as v:
            a = v.read(); nd = d.nodata if d.nodata is not None else 0
            if out is None: out = a
            else: m = np.all(out == nd, 0); out[:, m] = a[:, m]
    a = out[0] if out.shape[0] == 1 else out.transpose(1, 2, 0); np.save(os.path.join(O, f'geo_{k}.npy'), a); print(k, a.shape, a.dtype, a.min(), a.max(), 'empty', round(float((np.asarray(a) == nd).mean()), 3), f'{time.time() - t:.0f} s', flush=True)
