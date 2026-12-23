# Poly Haven (CC0): what the Austrian circuit needs besides: spruces and green grass -> raw/tex/<name>/...
import json, os, sys, urllib.request, concurrent.futures as cf
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'raw', 'tex'); UA = {'User-Agent': 'circuit-map-builder/1.0'}
def rd(u): return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=600)
def put(a):
    path, u = a
    if os.path.exists(path) and os.path.getsize(path) > 0: return
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with rd(u) as r, open(path + '.part', 'wb') as f:
        while b := r.read(1 << 20): f.write(b)
    os.replace(path + '.part', path)
jobs = []
for n in sys.argv[1:] or ['leafy_grass', 'grass_ground', 'fir_tree_01']:
    f = json.loads(rd('https://api.polyhaven.com/files/' + n).read()); d = os.path.join(R, n)
    if 'gltf' in f and 'Diffuse' not in f: g = f['gltf']['1k']['gltf']; jobs += [(os.path.join(d, n + '.gltf'), g['url'])] + [(os.path.join(d, k), v['url']) for k, v in g['include'].items()]
    else: jobs += [(os.path.join(d, k + '.jpg'), f[k]['1k']['jpg']['url']) for k in ('Diffuse', 'nor_gl', 'Rough') if k in f]
with cf.ThreadPoolExecutor(6) as ex: list(ex.map(put, jobs))
print(len(jobs), 'files', round(sum(os.path.getsize(p) for p, _ in jobs) / 1e6), 'MB')
