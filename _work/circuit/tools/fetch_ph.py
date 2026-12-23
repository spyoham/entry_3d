# Poly Haven (CC0): ground textures, skies, plants -> raw/tex/<name>/...
import json, os, sys, urllib.request, concurrent.futures as cf
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'raw', 'tex'); UA = {'User-Agent': 'circuit-map-builder/1.0'}
def rd(u): return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=100).read()
def put(path, u):
    if os.path.exists(path) and os.path.getsize(path) > 0: return 0
    os.makedirs(os.path.dirname(path), exist_ok=True); b = rd(u); open(path, 'wb').write(b); return len(b)
TEX = {'asphalt_track': '2k', 'asphalt_02': '1k', 'coast_sand_01': '1k', 'gravel_ground_01': '1k', 'withered_grass': '1k', 'sparse_grass': '1k', 'concrete_floor_01': '1k', 'brown_mud_leaves_01': '1k', 'coast_sand_05': '1k', 'dry_ground_01': '1k'}
SKY = ['kloofendal_48d_partly_cloudy_puresky', 'qwantani_late_afternoon_puresky', 'qwantani_sunset_puresky', 'kloofendal_overcast_puresky', 'kloofendal_43d_clear_puresky', 'syferfontein_18d_clear_puresky']
MOD = ['searsia_burchellii', 'island_tree_01', 'island_tree_02', 'jacaranda_tree', 'grass_medium_01', 'grass_medium_02', 'shrub_02', 'shrub_03', 'shrub_04', 'searsia_lucida']
jobs = []
def files(n): 
    try: return json.loads(rd('https://api.polyhaven.com/files/' + n))
    except Exception as e: return {'error': str(e)}
with cf.ThreadPoolExecutor(12) as ex:
    fs = dict(zip([*TEX, *SKY, *MOD], ex.map(files, [*TEX, *SKY, *MOD])))
    for n, r in TEX.items():
        f = fs[n]
        for kind in ('Diffuse', 'nor_gl', 'Rough'):
            if kind in f: jobs.append((os.path.join(R, n, kind + '.jpg'), f[kind][r]['jpg']['url']))
        if 'error' in f or 'Diffuse' not in f: print('no', n, list(f)[:4])
    for n in SKY:
        if 'hdri' in fs[n]: jobs.append((os.path.join(R, 'sky', n + '.hdr'), fs[n]['hdri']['2k']['hdr']['url']))
        else: print('no', n)
    for n in MOD:
        f = fs[n]
        if 'gltf' not in f: print('no', n, list(f)[:3]); continue
        g = f['gltf']['1k']['gltf']; d = os.path.join(R, n); jobs.append((os.path.join(d, n + '.gltf'), g['url']))
        for k, v in g['include'].items(): jobs.append((os.path.join(d, k), v['url']))
    tot = 0
    for j, b in zip(jobs, ex.map(lambda a: put(*a), jobs)): tot += b
print(len(jobs), 'files', round(tot / 1e6, 1), 'MB')
