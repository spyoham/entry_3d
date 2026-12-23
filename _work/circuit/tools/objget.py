# Fetches chosen Objaverse models: py objget.py uid8 uid8 ...   -> raw/cars/<uid8>.glb and .json (who made it, licence)
import json, gzip, os, sys, urllib.request, concurrent.futures as cf
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'raw')
UA = {'User-Agent': 'python-urllib'}
B = 'https://huggingface.co/datasets/allenai/objaverse/resolve/main/'
pj = os.path.join(R, 'obj', 'paths.json.gz')
if not os.path.exists(pj): open(pj, 'wb').write(urllib.request.urlopen(urllib.request.Request(B + 'object-paths.json.gz', headers=UA), timeout=100).read())
paths = json.loads(gzip.open(pj).read())
cars = {c['uid'][:8]: c for c in json.load(open(os.path.join(R, 'obj', 'cars.json')))}
def get(u):
    c = cars[u]; f = os.path.join(R, 'cars', u + '.glb')
    json.dump(c, open(f[:-3] + 'json', 'w'), indent=1)
    if not os.path.exists(f):
        b = urllib.request.urlopen(urllib.request.Request(B + paths[c['uid']], headers=UA), timeout=110).read(); open(f, 'wb').write(b)
    return u, os.path.getsize(f), c['name'], c['user'], c['lic']
with cf.ThreadPoolExecutor(8) as ex:
    for r in ex.map(get, sys.argv[1:]): print(*r)
