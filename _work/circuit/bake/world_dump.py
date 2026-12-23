# For world.mjs: the ground's heights, the walls, houses and bridges of OpenStreetMap, the roofs' colours -> out/world.json, out/ground.f32
from common import *
T = np.load(os.path.join(OUT, 'terrain.npz')); E = np.load(os.path.join(OUT, 'edges.npz')); T['G'].astype(np.float32).tofile(os.path.join(OUT, 'ground.f32'))
alb = np.asarray(Image.open(os.path.join(OUT, 'albedo.png'))).astype(np.float32) / 255; out = {'walls': [], 'houses': [], 'bridges': [], 'fences': []}
from PIL import ImageDraw
for e in osm():
    if e['type'] != 'way': continue
    t = e.get('tags', {}); P = e['p']
    if P[:, 0].min() < 60 or P[:, 0].max() > 1980 or P[:, 1].min() < 60 or P[:, 1].max() > 1980: continue
    r = {'id': e['id'], 'p': P.round(2).tolist(), 'tags': {k: v for k, v in t.items() if k in ('name', 'building', 'building:levels', 'height', 'highway', 'layer', 'man_made', 'barrier')}}
    if t.get('barrier') == 'wall': out['walls'].append(r)
    elif t.get('barrier') == 'fence': out['fences'].append(r)
    elif 'building' in t or t.get('man_made') == 'storage_tank':
        m = Image.new('L', (2048, 2048)); ImageDraw.Draw(m).polygon([tuple(q) for q in P], fill=1); k = np.asarray(m) > 0
        r['roof'] = np.median(alb[k], 0).round(3).tolist() if k.any() else [.6, .6, .6]; out['houses'].append(r)
    elif t.get('bridge') == 'yes' and 'highway' in t: out['bridges'].append(r)
for k in ('p', 'r', 't', 'w', 'y', 'bank', 'kap'): out['T' + k] = T[k].round(4).tolist()
for k in ('eL', 'eR', 'groove', 'kL', 'kR', 'tL', 'tR'): out['E' + k] = E[k].round(3).tolist()
out['Egroove'] = np.load(os.path.join(OUT, 'line.npz'))['la'].round(3).tolist() # (line.py: where it is driven, and where the rubber lies)
out['step'] = float(T['step']); json.dump(out, open(os.path.join(OUT, 'world.json'), 'w')); print({k: len(v) for k, v in out.items() if isinstance(v, list)})
