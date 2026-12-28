# the buildings of the box out of the state's LoD2 file: py -3 -I -X utf8 lod2.py zip out.json
import zipfile, sys, re, json, io, collections
X, Y, M = 556400, 5618440, 256; z = zipfile.ZipFile(sys.argv[1]); f = io.TextIOWrapper(z.open(next(n for n in z.namelist() if n.endswith('.gml'))), 'utf8'); out = []; buf = []; on = False; n = 0; first = None
num = re.compile(r'<gml:posList[^>]*>([^<]*)<')
def one(t):
    global first
    p = num.search(t)
    if not p: return
    v = [float(a) for a in p.group(1).split()[:3]]
    if not (X - M < v[0] < X + 2048 + M and Y - 2048 - M < v[1] < Y + M): return
    if first is None: first = t[:6000]
    o = {'id': (re.search(r'gml:id="([^"]+)"', t) or [0, ''])[1], 'fn': (re.search(r'<bldg:function>([^<]*)', t) or [0, ''])[1], 'h': float((re.search(r'<bldg:measuredHeight[^>]*>([^<]*)', t) or [0, '0'])[1]), 'rt': (re.search(r'<bldg:roofType>([^<]*)', t) or [0, ''])[1], 'st': (re.search(r'<bldg:storeysAboveGround>([^<]*)', t) or [0, ''])[1], 'ground': [], 'roof': []}
    for k, kk in (('Ground', 'ground'), ('Roof', 'roof')):
        for s in re.findall(rf'<bldg:{k}Surface.*?</bldg:{k}Surface>', t, re.S):
            for q in re.findall(r'<gml:Polygon.*?</gml:Polygon>', s, re.S):
                r = num.search(q); v = [float(a) for a in r.group(1).split()]; o[kk].append([[round(v[i] - X, 2), round(Y - v[i + 1], 2), round(v[i + 2], 2)] for i in range(0, len(v), 3)][:-1])
    out.append(o)
for l in f:
    if '<core:cityObjectMember' in l or '<cityObjectMember' in l: buf = []; on = True
    if on: buf.append(l)
    if 'cityObjectMember>' in l and '</' in l: n += 1; one(''.join(buf)); on = False; buf = []
json.dump(out, open(sys.argv[2], 'w', encoding='utf8')); print(n, 'members', len(out), 'in the box'); print(collections.Counter(o['rt'] for o in out).most_common(), collections.Counter(o['fn'] for o in out).most_common(24)); print((first or '')[:1500])
