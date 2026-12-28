# Fetching from the open services of the survey of Hesse (HVBG; any use allowed without restriction, § 18 HVGG): heights (WCS), aerial photographs (WMS), land use and buildings (WFS).
#   All in EPSG:25832 (UTM 32), x east and y north in metres. What was fetched is kept in raw/hvbg/.
import hashlib, io, json, os, time, urllib.parse, urllib.request, numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); KEEP = os.path.join(HERE, '..', 'raw', 'hvbg'); os.makedirs(KEEP, exist_ok=True); Image.MAX_IMAGE_PIXELS = None
def get(u, ext, tries=4):
    f = os.path.join(KEEP, hashlib.md5(u.encode()).hexdigest()[:16] + ext)
    if os.path.exists(f): return open(f, 'rb').read()
    for t in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'terrain-builder/1.0'}), timeout=180) as r: b = r.read(); kind = r.headers.get('Content-Type', '')
            if ext in ('.tif', '.jpg', '.png') and ('xml' in kind or 'html' in kind): raise ValueError(b[:400])
            open(f + '.part', 'wb').write(b); os.replace(f + '.part', f); return b
        except Exception as e:
            if t == tries - 1: raise
            print('  again:', str(e)[:200]); time.sleep(2 + 3 * t)
def heights(kind, x0, y0, x1, y1, step=1, tile=1024):
    """kind dgm1 (the ground) or dom1 (what stands on it): an array, the first row the northernmost, the middle of step x step metres (the service keeps them for 2, 4, 8, 16 and 32)"""
    w, h = round((x1 - x0) / step), round((y1 - y0) / step); out = np.zeros((h, w), np.float32); m = tile * step
    for j in range(0, h, tile):
        for i in range(0, w, tile):
            a, b = min(tile, w - i), min(tile, h - j); X0 = x0 + i * step; Y1 = y1 - j * step; q = [('SERVICE', 'WCS'), ('VERSION', '2.0.1'), ('REQUEST', 'GetCoverage'), ('COVERAGEID', {'dgm1': 'he_dgm1', 'dom1': 'dom1'}[kind] + (f'_{step}' if step > 1 else '')), ('SUBSET', f'E({X0},{X0 + a * step})'), ('SUBSET', f'N({Y1 - b * step},{Y1})'), ('FORMAT', 'image/tiff')]
            t = np.asarray(Image.open(io.BytesIO(get(f'https://inspire-hessen.de/raster/{kind}/ows?' + urllib.parse.urlencode(q), '.tif')))).astype(np.float32); t = t[:b, :a]; out[j:j + t.shape[0], i:i + t.shape[1]] = t
            if t.shape != (b, a): print('  got', t.shape, 'for', (b, a))
    return out
def photo(x0, y0, x1, y1, step, layer='he_dop_rgb', tile=2000, kind='image/jpeg', srv='images'):
    w, h = round((x1 - x0) / step), round((y1 - y0) / step); out = Image.new('RGB', (w, h))
    for j in range(0, h, tile):
        for i in range(0, w, tile):
            a, b = min(tile, w - i), min(tile, h - j); q = {'SERVICE': 'WMS', 'VERSION': '1.3.0', 'REQUEST': 'GetMap', 'LAYERS': layer, 'STYLES': '', 'CRS': 'EPSG:25832', 'BBOX': f'{x0 + i * step},{y1 - (j + b) * step},{x0 + (i + a) * step},{y1 - j * step}', 'WIDTH': a, 'HEIGHT': b, 'FORMAT': kind}
            out.paste(Image.open(io.BytesIO(get(f'https://www.gds-srv.hessen.de/cgi-bin/lika-services/ogc-free-{srv}.ows?' + urllib.parse.urlencode(q), '.jpg' if 'jpeg' in kind else '.png'))).convert('RGB'), (i, j))
    return np.asarray(out)
def shapes(name, x0, y0, x1, y1):
    """features of the simplified cadastre (ave:Nutzung, ave:GebaeudeBauwerk ...) as [{attributes, rings: [[(x, y)..]..]}]"""
    import xml.etree.ElementTree as ET
    out = []; start = 0; tag = lambda e: e.tag.split('}')[-1]
    while True:
        q = urllib.parse.urlencode({'SERVICE': 'WFS', 'VERSION': '2.0.0', 'REQUEST': 'GetFeature', 'TYPENAMES': name, 'SRSNAME': 'urn:ogc:def:crs:EPSG::25832', 'BBOX': f'{x0},{y0},{x1},{y1},urn:ogc:def:crs:EPSG::25832', 'COUNT': 1000, 'STARTINDEX': start})
        r = ET.fromstring(get('https://www.gds.hessen.de/wfs2/aaa-suite/cgi-bin/alkis/vereinf/wfs?' + q, '.xml')); got = [m[0] for m in r if tag(m) == 'member']
        for f in got:
            o = {'rings': []}
            for c in f:
                if len(c) == 0 and c.text: o[tag(c)] = c.text.strip()
                else:
                    for p in c.iter():
                        if tag(p) == 'posList': v = [float(s) for s in p.text.split()]; o['rings'].append(list(zip(v[::2], v[1::2])))
            out.append(o)
        start += 1000
        if len(got) < 1000: return out
