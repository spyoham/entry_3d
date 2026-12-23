# The circuit laid out straight, to look at: MAP=... py bake/strips.py [from to] -> out/<map>/strips.png (a metre a pixel along, 6 across; every hundred metres marked; what track.py found drawn in)
from common import *
from PIL import ImageDraw
def frame(p): t = np.roll(p, -1, 0) - np.roll(p, 1, 0); t /= np.hypot(*t.T)[:, None]; return t, np.stack([-t[:, 1], t[:, 0]], 1)   # (the second: to the right, z being south)
def chain():
    W = {e['id']: e['p'] for e in osm() if e['type'] == 'way'}; ps = [W[i] for i in CFG['ways']]
    for a, b in zip(ps, ps[1:] + ps[:1]):
        if np.hypot(*(b[0] - a[-1])) > 1: print('gap', a[-1], b[0])
    p = np.concatenate([c[:-1] for c in ps]); p, L = resample_closed(p, 1.0); p = smooth_closed(p, 2.5); return resample_closed(p, 1.0)
def draw(p, lines, name, R=20, row=1400, K=5):
    img, res = photo(); t, r = frame(p); lat = np.arange(R, -R, -1 / K); n = len(p); rows = []
    X = p[:, None, 0] + r[:, None, 0] * lat; Z = p[:, None, 1] + r[:, None, 1] * lat; S = bil(img, X, Z, res).transpose(1, 0, 2).astype(np.uint8)
    for a in range(0, n, row): q = S[:, a:a + row]; rows.append(np.pad(q, ((0, 14), (0, row - q.shape[1]), (0, 0))))
    im = Image.fromarray(np.concatenate(rows)); d = ImageDraw.Draw(im); h = 2 * R * K + 14
    for k in range(0, n, 50): x, y = k % row, k // row * h; d.line((x, y + h - 14, x, y + h - (4 if k % 100 else 0)), fill='yellow'); (k % 100 == 0) and d.text((x + 3, y + h - 13), str(k), fill='yellow')
    for v, col in lines:
        for k in range(n):
            if np.isfinite(v[k]) and abs(v[k]) < R: d.point((k % row, k // row * h + (R - v[k]) * K), fill=col)
    im.save(os.path.join(OUT, name)); return im
if __name__ == '__main__':
    p, L = chain(); print(MAP, 'length', round(L, 1)); draw(p, [], 'strips.png')
