# The recordings of snd/sources.json out of FSD50K (Zenodo, record 4060432) into raw/snd: single files out of the split archives.   py -3 snd/fetch.py [id ...]
# (ten seconds between two requests, as the server's robots.txt asks: a quarter of an hour for all of them; what is there already is left alone)
import sys, os, struct, zlib, time, json, http.client, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'raw', 'snd'); B = 'https://zenodo.org/api/records/4060432/files/FSD50K.%s_audio.%s/content'; UA = {'User-Agent': 'audio-asset-finder/1.0'}; os.makedirs(OUT, exist_ok=True); last = [0.0]
def get(part, ext, a, b):
    d = 10.5 - (time.time() - last[0])
    if d > 0: time.sleep(d)
    for k in range(4):
        try:
            r = urllib.request.urlopen(urllib.request.Request(B % (part, ext), headers={**UA, 'Range': f'bytes={a}-{b}' if a >= 0 else f'bytes={a}'}), timeout=90); q = r.read(); last[0] = time.time()
            if r.status != 206: raise SystemExit('no ranges: %d' % r.status)
            return q
        except (urllib.error.URLError, http.client.HTTPException, TimeoutError, ConnectionError) as e: print('again', e, flush=True); time.sleep(20)
    raise SystemExit('gave up')
def index(part):
    """what lies where: the list at the end of the last archive"""
    f = os.path.join(OUT, f'index_{part}.json')
    if not os.path.exists(f):
        t = get(part, 'zip', -7000000, 0); e = t.rfind(b'PK\x05\x06'); size = struct.unpack('<I', t[e + 12:e + 16])[0]; i = t.rfind(b'PK\x06\x06')
        if i >= 0: size = struct.unpack('<Q', t[i + 40:i + 48])[0]
        p = (e if i < 0 else i) - size; D = {}
        while t[p:p + 4] == b'PK\x01\x02':
            meth, = struct.unpack('<H', t[p + 10:p + 12]); cs, us, nl, xl, cl, ds = struct.unpack('<IIHHHH', t[p + 20:p + 36]); lo, = struct.unpack('<I', t[p + 42:p + 46]); D[t[p + 46:p + 46 + nl].decode('utf8', 'replace').split('/')[-1]] = [ds, lo, cs, us, meth]; p += 46 + nl + xl + cl
        json.dump(D, open(f, 'w'))
    return json.load(open(f))
want = set(map(int, sys.argv[1:])); idx = {}
for i, part, *_ in json.load(open(os.path.join(HERE, 'sources.json'), encoding='utf8')):
    f = os.path.join(OUT, f'{i}.wav')
    if want and i not in want or os.path.exists(f): continue
    D = idx.setdefault(part, None) or index(part); idx[part] = D; ds, lo, cs, us, meth = D[f'{i}.wav']; n = max(v[0] for v in D.values()) + 1; name = lambda k: 'zip' if k == n - 1 else 'z%02d' % (k + 1); q = get(part, name(ds), lo, lo + 430 + cs)
    if q[:4] != b'PK\x03\x04': print(i, 'no header there'); continue
    nl, xl = struct.unpack('<HH', q[26:30]); d = q[30 + nl + xl:30 + nl + xl + cs]
    if len(d) < cs: d += get(part, name(ds + 1), 0, cs - len(d) - 1)
    w = zlib.decompress(d, -15) if meth == 8 else d; open(f, 'wb').write(w); print(i, len(w), 'ok' if len(w) == us else 'SHORT', flush=True)
