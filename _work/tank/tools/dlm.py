# the lines of the state's landscape model inside a box: py -3 -I -X utf8 dlm.py zip out.json
import zipfile, struct, sys, json
Z = zipfile.ZipFile(sys.argv[1]); X, Y = 556400, 5618440; M = 600; bx = (X - M, Y - 2048 - M, X + 2048 + M, Y + M); names = [i.filename[:-4] for i in Z.infolist() if i.filename.endswith('.shp')]
if len(sys.argv) < 3: print('\n'.join(names)); sys.exit()
out = {}
for n in sys.argv[3:]:
    n = next(q for q in names if n in q); s = Z.open(n + '.shp'); s.read(100); keep = []; i = 0
    while True:
        h = s.read(8)
        if len(h) < 8: break
        l = struct.unpack('>i', h[4:])[0] * 2; b = s.read(l); t = struct.unpack('<i', b[:4])[0]
        if t in (3, 5, 13, 15, 23, 25):
            x0, y0, x1, y1 = struct.unpack('<4d', b[4:36])
            if x1 > bx[0] and x0 < bx[2] and y1 > bx[1] and y0 < bx[3]:
                np_, nn = struct.unpack('<2i', b[36:44]); parts = list(struct.unpack(f'<{np_}i', b[44:44 + 4 * np_])) + [nn]; o = 44 + 4 * np_; v = struct.unpack(f'<{2 * nn}d', b[o:o + 16 * nn]); p = [(round(v[2 * k] - X, 2), round(Y - v[2 * k + 1], 2)) for k in range(nn)]; keep.append((i, [p[parts[k]:parts[k + 1]] for k in range(np_)]))
        elif t in (1, 11, 21):
            x, y = struct.unpack('<2d', b[4:20])
            if bx[0] < x < bx[2] and bx[1] < y < bx[3]: keep.append((i, [[(round(x - X, 2), round(Y - y, 2))]]))
        i += 1
    d = Z.open(n + '.dbf'); hd = d.read(32); cnt, hl, rl = struct.unpack('<IHH', hd[4:12]); f = d.read(hl - 32); F = []; q = 1
    for k in range(0, len(f) - 31, 32):
        if f[k] == 13: break
        F.append((f[k:k + 11].split(b'\0')[0].decode(), q, f[k + 16])); q += f[k + 16]
    pos = 0; res = []
    for k, g in keep:
        skip = (k - pos) * rl
        while skip > 0: c = d.read(min(skip, 1 << 22)); skip -= len(c)
        r = d.read(rl); pos = k + 1; a = {nm: r[a0:a0 + ln].decode('utf8', 'replace').strip() for nm, a0, ln in F}; res.append({**{x: y for x, y in a.items() if y}, 'geom': g})
    out[n] = res; print(n, len(res), list(res[0].items())[:40] if res else '')
json.dump(out, open(sys.argv[2], 'w', encoding='utf8'), ensure_ascii=False)
