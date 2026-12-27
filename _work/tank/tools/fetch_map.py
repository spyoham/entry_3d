# What the IGN gives for a map (maps/<map>.json: the middle of its 2048 m box in Lambert-93) -> raw/<map>/: py tools/fetch_map.py rauray [part ...]
#   dem.npy   heights every metre, 2176 a side (64 m more on every side)      far.npy  every 16 m, 1024 a side
#   old.png   the photograph of 1950-1965, half a metre, 5120 a side (256 m more on every side)     oldfar.png  4 m, 3072 a side     now.png  today's, 1 m, 2560 a side
#   topo.json buildings, roads, streams, hedges, woods of today (BD TOPO): places in metres from the box's north-west corner (x east, z south)
import json, sys, time
from ign import *
MAP = sys.argv[1] if len(sys.argv) > 1 else 'rauray'; ROOT = os.path.join(HERE, '..'); CFG = json.load(open(os.path.join(ROOT, 'maps', MAP + '.json'), encoding='utf8')); O = os.path.join(ROOT, 'raw', MAP); os.makedirs(O, exist_ok=True)
X, Y = CFG['l93']; box = lambda h: (X - h, Y - h, X + h, Y + h); NW = (X - 1024, Y + 1024); PARTS = sys.argv[2:] or ['dem', 'far', 'old', 'oldfar', 'now', 'topo']
def wfs(name, h):
    x0, y0, x1, y1 = box(h); out = []; start = 0
    while True:
        q = urllib.parse.urlencode({'SERVICE': 'WFS', 'VERSION': '2.0.0', 'REQUEST': 'GetFeature', 'TYPENAMES': 'BDTOPO_V3:' + name, 'SRSNAME': 'EPSG:2154', 'BBOX': f'{x0},{y0},{x1},{y1},EPSG:2154', 'OUTPUTFORMAT': 'application/json', 'COUNT': 1000, 'STARTINDEX': start})
        with urllib.request.urlopen(urllib.request.Request('https://data.geopf.fr/wfs/ows?' + q, headers={'User-Agent': 'terrain-builder/1.0'}), timeout=90) as r: j = json.load(r)
        out += j['features']; start += 1000
        if len(j['features']) < 1000: return out
def local(c): return [local(q) for q in c] if isinstance(c[0], (list, tuple)) else [round(c[0] - NW[0], 2), round(NW[1] - c[1], 2)] + [round(v, 2) for v in c[2:]]
for p in PARTS:
    t = time.time()
    if p == 'dem': a = dem(*box(1088), 1); np.save(os.path.join(O, 'dem.npy'), a); print(p, a.shape, a.min(), a.max())
    if p == 'far': a = dem(*box(8192), 16); np.save(os.path.join(O, 'far.npy'), a); print(p, a.shape, a.min(), a.max())
    if p == 'old': Image.fromarray(photo(OLD, *box(1280), 0.5)[..., 0]).save(os.path.join(O, 'old.png'))
    if p == 'oldfar': Image.fromarray(photo(OLD, *box(6144), 4)[..., 0]).save(os.path.join(O, 'oldfar.png'))
    if p == 'now': Image.fromarray(photo(NOW, *box(1280), 1)).save(os.path.join(O, 'now.png'))
    if p == 'topo':
        j = {}
        for n in ('batiment', 'troncon_de_route', 'troncon_hydrographique', 'surface_hydrographique', 'haie', 'zone_de_vegetation', 'cimetiere', 'construction_lineaire', 'construction_surfacique', 'lieu_dit_non_habite', 'zone_d_habitation'):
            f = wfs(n, 1500); j[n] = [{**{k: v for k, v in q['properties'].items() if v is not None}, 'geom': local(q['geometry']['coordinates']), 'type': q['geometry']['type']} for q in f if q['geometry']]; print(n, len(j[n]), end='; ')
        json.dump(j, open(os.path.join(O, 'topo.json'), 'w', encoding='utf8'), ensure_ascii=False); print()
    print(p, round(time.time() - t, 1), 's', flush=True)
