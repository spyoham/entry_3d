# The open data of the state survey of Hesse (HVBG): what there is, and getting it. Any use is allowed without restriction (https://gds.hessen.de: Nutzungsbedingungen, 0.; Datenlizenz Deutschland - Zero - 2.0)
#   py -3 -X utf8 bake/hessen.py list "3D-Daten/Digitales Geländemodell (DGM1)/Landkreis Fulda"
#   py -3 -X utf8 bake/hessen.py get  "<the same>" raw/fulda "Hünfeld,Burghaun"        (the files whose names have one of these words)
import json, os, sys, urllib.parse, urllib.request
REST = 'https://gds.hessen.de/INTERSHOP/rest/WFS/HLBG-Geodaten-Site/-/downloadcenter'
def ask(path, page=1):
    q = urllib.parse.urlencode({'path': path, **({'page': page} if page > 1 else {})})
    r = urllib.request.Request(f'{REST}?{q}', headers={'User-Agent': 'Mozilla/5.0', 'Accept': 'application/json'})
    return json.load(urllib.request.urlopen(r, timeout=60))
def files(path):
    page, out, nav = 1, [], []
    while True:
        j = ask(path, page); s = j.get('searchresult', {}); nav = nav or [n['name'] for n in j.get('navigation', [])]; got = s.get('downloads', []); out += got
        p = s.get('paging', {})
        if not got or p.get('page', 1) * p.get('pageSize', 20) >= p.get('total', 0): return nav, out
        page += 1
if __name__ == '__main__':
    what, path = sys.argv[1], sys.argv[2]; nav, got = files(path)
    if what == 'list':
        for n in nav: print('  >', n)
        for d in got: print(json.dumps(d, ensure_ascii=False)[:400] if '--raw' in sys.argv else f"  {d.get('name')}  {d.get('size', d.get('fileSize', ''))}")
    else:
        to, words = sys.argv[3], sys.argv[4].split(','); os.makedirs(to, exist_ok=True)
        for d in got:
            if not any(w in d['name'] for w in words): continue
            u = 'https://gds.hessen.de' + d['downloadLink']['uri']; f = os.path.join(to, d['name'].replace('/', '_') + ('' if d['name'].endswith('.zip') else '.zip'))
            if os.path.exists(f): print('there:', f); continue
            r = urllib.request.Request(urllib.parse.quote(u, safe=':/?&=%+()'), headers={'User-Agent': 'Mozilla/5.0'}); n = 0
            with urllib.request.urlopen(r, timeout=120) as i, open(f + '.part', 'wb') as o:
                while (b := i.read(1 << 20)): o.write(b); n += len(b)
            os.replace(f + '.part', f); print(f, round(n / 1e6, 1), 'MB')
