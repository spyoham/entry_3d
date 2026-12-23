# Elevation (USGS 3DEP) and aerial pictures (USDA NAIP), both public domain, for the box round a circuit in the USA, in tiles side by side.
#   py tools/fetch_geo.py <map>   -> raw/<map>/geo/
import os, sys, urllib.request, urllib.parse, concurrent.futures as cf, json, time
from mapcfg import load
MAP = load(sys.argv[1]); R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'raw', MAP['name'], 'geo'); os.makedirs(R, exist_ok=True)
UA = {'User-Agent': 'circuit-map-builder/1.0'}
DEM = 'https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage'
NAIP = 'https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer/exportImage'
CX, CY, SR = MAP['cx'], MAP['cy'], 32600 + MAP['zone']      # the middle, in its UTM zone (m)
jobs = []
def tiles(name, url, half, res, n, more):
    side = 2 * half / n; px = int(round(side / res))
    for j in range(n):
        for i in range(n):
            x0 = CX - half + i * side; y1 = CY + half - j * side
            jobs.append((f'{name}_{j}_{i}', url, dict(bbox=f'{x0},{y1-side},{x0+side},{y1}', bboxSR=SR, imageSR=SR, size=f'{px},{px}', f='image', **more)))
tiles('dem1', DEM, 1024, 1.0, 4, dict(format='tiff', pixelType='F32', interpolation='RSP_BilinearInterpolation', compression='None'))
tiles('dem16', DEM, 8192, 16.0, 2, dict(format='tiff', pixelType='F32', interpolation='RSP_BilinearInterpolation', compression='None'))
tiles('naip', NAIP, 1024, 0.5, 4, dict(format='png', interpolation='RSP_BilinearInterpolation', bandIds='0,1,2'))
tiles('nir', NAIP, 1024, 1.0, 2, dict(format='png', interpolation='RSP_BilinearInterpolation', bandIds='3,0,1'))
tiles('far', NAIP, 6144, 4.0, 3, dict(format='png', interpolation='RSP_BilinearInterpolation', bandIds='0,1,2'))
def get(j):
    name, url, q = j
    ext = 'tif' if q['format'] == 'tiff' else 'png'
    f = os.path.join(R, name + '.' + ext)
    if os.path.exists(f) and os.path.getsize(f) > 5000: return name, 'kept'
    t = time.time()
    for k in range(5):
        try:
            b = urllib.request.urlopen(urllib.request.Request(url + '?' + urllib.parse.urlencode(q), headers=UA), timeout=120).read()
            if b[:4] in (b'II*\0', b'MM\0*', b'\x89PNG'): open(f, 'wb').write(b); return name, len(b), round(time.time() - t, 1)
            err = b[:200]
        except Exception as e: err = repr(e)
        time.sleep(2 + k * 3)
    return name, 'FAILED', err
with cf.ThreadPoolExecutor(10) as ex:
    for r in ex.map(get, jobs): print(*r, flush=True)
