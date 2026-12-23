# For world.mjs: the ground's heights, the walls, houses and bridges of OpenStreetMap, the roofs' colours and (where it was measured) heights -> out/<map>/world.json, ground.f32
from common import *
T = np.load(os.path.join(OUT, 'terrain.npz')); E = np.load(os.path.join(OUT, 'edges.npz')); T['G'].astype(np.float32).tofile(os.path.join(OUT, 'ground.f32')); edge = 60 if MAP == 'laguna' else 6
alb = np.asarray(Image.open(os.path.join(OUT, 'naip.png')).resize((2048, 2048), Image.BOX)).astype(np.float32) / 255; out = {k: [] for k in ('walls', 'houses', 'bridges', 'fences', 'rails', 'tyres')}; up = np.load(os.path.join(OUT, 'geo.npz')); up = up['up'] if 'up' in up else np.zeros((1, 1))
lo, hi = (np.array(v) for v in CFG.get('ground', {}).get('haze', [[.10, .145, .175], [.90, .905, .895]])); alb = np.clip((alb - lo) / (hi - lo), 0, 1) ** 1.08
from PIL import ImageDraw
for e in osm():
    if e['type'] != 'way': continue
    t = e.get('tags', {}); P = e['p']; b = t.get('barrier')
    if P[:, 0].min() < edge or P[:, 0].max() > 2040 - edge or P[:, 1].min() < edge or P[:, 1].max() > 2040 - edge: continue
    r = {'id': e['id'], 'p': P.round(2).tolist(), 'tags': {k: v for k, v in t.items() if k in ('name', 'building', 'building:levels', 'height', 'highway', 'layer', 'man_made', 'barrier', 'covered', 'roof:shape')}}
    if b in ('wall', 'retaining_wall'): out['walls'].append(r)
    elif b == 'guard_rail': out['rails'].append(r)
    elif b == 'tyres': out['tyres'].append(r)
    elif b == 'fence': out['fences'].append(r)
    elif 'building' in t or t.get('man_made') in ('storage_tank', 'tower'):
        if len(P) < 4: continue
        m = Image.new('L', (2048, 2048)); ImageDraw.Draw(m).polygon([tuple(q) for q in P], fill=1); k = np.asarray(m) > 0
        r['roof'] = np.median(alb[k], 0).round(3).tolist() if k.any() else [.6, .6, .6]
        if up.shape[0] == 2048 and k.any(): r['up'] = [round(float(v), 1) for v in np.percentile(up[k], [20, 60, 95])]
        out['houses'].append(r)
    elif t.get('bridge') == 'yes' and 'highway' in t: out['bridges'].append(r)
for k in ('p', 'r', 't', 'w', 'y', 'bank', 'kap'): out['T' + k] = T[k].round(4).tolist()
for k in ('eL', 'eR', 'groove', 'kL', 'kR', 'tL', 'tR'): out['E' + k] = E[k].round(3).tolist()
out['Egroove'] = np.load(os.path.join(OUT, 'line.npz'))['la'].round(3).tolist() # (line.py: where it is driven, and where the rubber lies)
out['step'] = float(T['step']); out['map'] = MAP; json.dump(out, open(os.path.join(OUT, 'world.json'), 'w')); print(MAP, {k: len(v) for k, v in out.items() if isinstance(v, list)})
if len(sys.argv) > 1: # (the large ones and those near the circuit, to look at)
    p = T['p']; step = out['step']; ar = lambda q: abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(q, q[1:]))) / 2
    for h in out['houses'] + out['bridges']:
        c = np.mean(h['p'], 0); d = np.hypot(*(p - c).T); k = int(d.argmin()); a = ar(h['p'])
        if a > 700 or (d[k] < 60 and a > 60) or 'name' in h['tags'] or h in out['bridges']: print(h['id'], 's', round(k * step), 'la', round(float(((c - p[k]) * T['r'][k]).sum())), 'at', c.round().astype(int).tolist(), 'm2', round(a), 'roof', h.get('roof'), 'up', h.get('up'), {k: v.encode('ascii', 'replace').decode() for k, v in h['tags'].items()})
