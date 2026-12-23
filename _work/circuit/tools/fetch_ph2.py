# Poly Haven (CC0): surfaces for the buildings -> raw/tex/<name>/Diffuse.jpg
import json, os, urllib.request, concurrent.futures as cf
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'raw', 'tex'); UA = {'User-Agent': 'circuit-map-builder/1.0'}
rd = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=60).read()
def go(n):
    try:
        f = json.loads(rd('https://api.polyhaven.com/files/' + n))['Diffuse']['1k']['jpg']['url']; os.makedirs(os.path.join(R, n), exist_ok=True); b = rd(f); open(os.path.join(R, n, 'Diffuse.jpg'), 'wb').write(b); return n, len(b)
    except Exception as e: return n, str(e)
with cf.ThreadPoolExecutor(8) as ex:
    for r in ex.map(go, ['corrugated_iron_02', 'painted_metal_shutter', 'concrete_wall_007', 'beige_wall_001', 'wood_planks_grey', 'metal_plate', 'container_side', 'clay_roof_tiles_02']): print(*r)
