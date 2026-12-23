# OpenStreetMap (ODbL) for the box round a circuit, by its own API: py tools/fetch_osm.py <map>  -> raw/<map>/osm.json (ways with their points, as Overpass writes them)
import json, math, os, sys, urllib.request, xml.etree.ElementTree as ET, concurrent.futures as cf, time
H = os.path.dirname(os.path.abspath(__file__)); m = sys.argv[1]; C = json.load(open(os.path.join(H, '..', 'maps', m + '.json'), encoding='utf8')); R = os.path.join(H, '..', 'raw', m); os.makedirs(R, exist_ok=True)
la, lo = C['lat'], C['lon']; dy = 1100 / 111200; dx = dy / math.cos(math.radians(la)); n = C.get('osmTiles', 2); nodes, ways = {}, {}
def get(t):
    j, i = t; b = [lo - dx + 2 * dx * i / n, la - dy + 2 * dy * j / n, lo - dx + 2 * dx * (i + 1) / n, la - dy + 2 * dy * (j + 1) / n]
    for k in range(3):
        try: return urllib.request.urlopen(urllib.request.Request('https://api.openstreetmap.org/api/0.6/map?bbox=' + ','.join(f'{v:.6f}' for v in b), headers={'User-Agent': 'circuit-map-builder/1.0'}), timeout=50).read()
        except Exception as e: err = repr(e); time.sleep(3)
    raise SystemExit(err)
with cf.ThreadPoolExecutor(2) as ex:
    for b in ex.map(get, [(j, i) for j in range(n) for i in range(n)]):
        for e in ET.fromstring(b):
            if e.tag == 'node': nodes[e.get('id')] = {'lat': float(e.get('lat')), 'lon': float(e.get('lon'))}
            if e.tag == 'way': ways[e.get('id')] = {'type': 'way', 'id': int(e.get('id')), 'nd': [x.get('ref') for x in e.findall('nd')], 'tags': {x.get('k'): x.get('v') for x in e.findall('tag')}}
out = []
for w in ways.values():
    g = [nodes[r] for r in w.pop('nd') if r in nodes]
    if len(g) > 1 and w['tags']: out.append({**w, 'geometry': g})
json.dump({'elements': out}, open(os.path.join(R, 'osm.json'), 'w')); c = {}
for w in out:
    for k in ('highway', 'barrier', 'building', 'leisure', 'natural', 'landuse', 'man_made', 'bridge', 'waterway'):
        if k in w['tags']: c[k] = c.get(k, 0) + 1
print(m, len(out), 'ways', c); from collections import Counter
print(Counter(w['tags'].get('barrier') for w in out if 'barrier' in w['tags']).most_common(8)); print(Counter(w['tags'].get('building') for w in out if 'building' in w['tags']).most_common(12))
print('raceways', [(w['id'], w['tags'].get('name', '-'), len(w['geometry']), w['tags'].get('oneway')) for w in out if w['tags'].get('highway') == 'raceway'])
