# Poly Haven (CC0): pictures of walls, roofs, ground; plants -> raw/tex/<name>/   (what ../circuit has fetched already is taken from there)
import json, os, sys, urllib.request, concurrent.futures as cf
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'raw', 'tex'); UA = {'User-Agent': 'map-builder/1.0'}
rd = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=100).read()
def put(path, u):
    if os.path.exists(path) and os.path.getsize(path) > 0: return 0
    os.makedirs(os.path.dirname(path), exist_ok=True); b = rd(u); open(path, 'wb').write(b); return len(b)
TEX = ['white_sandstone_blocks_02', 'plaster_stone_wall_02', 'roof_slates_03', 'roof_09', 'weathered_planks', 'grass_path_2', 'brown_mud_dry']; MOD = ['tree_small_02']
if len(sys.argv) > 1: TEX = [n for n in sys.argv[1:] if not n.startswith('m:')]; MOD = [n[2:] for n in sys.argv[1:] if n.startswith('m:')]
jobs = []
with cf.ThreadPoolExecutor(8) as ex:
    fs = dict(zip(TEX + MOD, ex.map(lambda n: json.loads(rd('https://api.polyhaven.com/files/' + n)), TEX + MOD)))
    for n in TEX: jobs += [(os.path.join(R, n, k + '.jpg'), fs[n][k]['1k']['jpg']['url']) for k in ('Diffuse', 'nor_gl') if k in fs[n]]
    for n in MOD: g = fs[n]['gltf']['1k']['gltf']; jobs.append((os.path.join(R, n, n + '.gltf'), g['url'])); jobs += [(os.path.join(R, n, k), v['url']) for k, v in g['include'].items()]
    print(len(jobs), 'files', round(sum(ex.map(lambda a: put(*a), jobs)) / 1e6, 1), 'MB')
