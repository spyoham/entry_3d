# Looks through the Objaverse catalogue (names and licences only) for real cars. -> raw/obj/cars.json
import json, gzip, io, re, sys, urllib.request, concurrent.futures as cf, os
R = os.path.join(os.path.dirname(__file__), '..', 'raw', 'obj')
files = [f['path'] for f in json.load(open(os.path.join(R, 'meta.json'))) if f['path'].endswith('.json.gz')]
brands = r'porsche|ferrari|lamborghini|mclaren|bmw|audi|mercedes|amg|corvette|mustang|camaro|nissan|skyline|gt-?r\b|toyota|supra|mazda|miata|mx-?5|rx-?7|honda|nsx|civic|subaru|impreza|mitsubishi|lancer|aston|martin|bugatti|koenigsegg|pagani|lotus|alpine|jaguar|ford gt|gt40|gt3|lmp|lexus|hyundai|genesis|kia stinger|dodge|viper|challenger|caterham|bentley|maserati|alfa romeo|volkswagen|golf gti|chevrolet|tesla|radical|ginetta|ruf\b'
rx = re.compile(brands, re.I)
def get(p):
    for _ in range(3):
        try:
            b = urllib.request.urlopen(urllib.request.Request('https://huggingface.co/datasets/allenai/objaverse/resolve/main/' + p, headers={'User-Agent': 'python-urllib'}), timeout=60).read()
            d = json.loads(gzip.decompress(b)); break
        except Exception as e: d = None
    if d is None: return p, None
    o = []
    for uid, m in d.items():
        n = m.get('name') or ''
        if rx.search(n):
            o.append(dict(uid=uid, name=n, lic=m.get('license'), faces=m.get('faceCount'), verts=m.get('vertexCount'), likes=m.get('likeCount'), views=m.get('viewCount'), user=(m.get('user') or {}).get('username'), url=m.get('viewerUrl'), desc=(m.get('description') or '')[:600], tags=[t.get('name') for t in m.get('tags') or []], anim=m.get('animationCount')))
    return p, o
out, bad = [], []
with cf.ThreadPoolExecutor(12) as ex:
    for p, o in ex.map(get, files):
        if o is None: bad.append(p)
        else: out += o
json.dump(out, open(os.path.join(R, 'cars.json'), 'w'), indent=0)
print(len(files), 'files', len(out), 'names', 'failed', bad)
