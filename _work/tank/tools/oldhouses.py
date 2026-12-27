# Which of today's buildings stood there already when the old photograph was taken? Their outlines are looked for in it (a few metres to and fro): py tools/oldhouses.py rauray
# -> raw/<map>/houses.json: [number, x y of the corners, height, walls, roof, year, how clearly the outline is there, the shift]; out/pick/houses_*.png to look at
import json, os, sys, numpy as np
from PIL import Image, ImageDraw
MAP = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(HERE, '..', 'raw', MAP); Image.MAX_IMAGE_PIXELS = None
A = np.asarray(Image.open(os.path.join(R, 'old.png'))).astype(np.float32); T = json.load(open(os.path.join(R, 'topo.json'), encoding='utf8')); M = 256
def blur(a, s):
    r = int(3 * s + 1); k = np.exp(-(np.arange(-r, r + 1) ** 2) / (2 * s * s)); k /= k.sum(); a = np.apply_along_axis(lambda v: np.convolve(np.pad(v, r, 'edge'), k, 'valid'), 0, a); return np.apply_along_axis(lambda v: np.convolve(np.pad(v, r, 'edge'), k, 'valid'), 1, a)
B = blur(A, 1.0); gy, gx = np.gradient(B)
def area(p): p = np.array(p); x, y = p[:, 0], p[:, 1]; return abs((x * np.roll(y, -1) - y * np.roll(x, -1)).sum()) / 2
out = []
for i, b in enumerate(T['batiment']):
    for poly in b['geom']:
        p = np.array([q[:2] for q in poly[0]])
        if len(p) < 4: continue
        c = p[:-1].mean(0)
        if not (-240 < c[0] < 2288 and -240 < c[1] < 2288): continue
        ar = area(p[:-1])
        if ar < 18: continue
        # points along the outline, every half metre, and which way is out
        P, N = [], []
        for a, d in zip(p[:-1], p[1:]):
            v = d - a; l = np.hypot(*v)
            if l < 0.7: continue
            n = np.array([v[1], -v[0]]) / l
            for t in np.arange(0.25, l, 0.5): P.append(a + v * t / l); N.append(n)
        P = np.array(P); N = np.array(N); best = (-1, 0, 0); S = []
        for dx in np.arange(-5, 5.1, 0.5):
            for dy in np.arange(-5, 5.1, 0.5):
                x = ((P[:, 0] + dx + M) * 2).round().astype(int).clip(0, A.shape[1] - 1); y = ((P[:, 1] + dy + M) * 2).round().astype(int).clip(0, A.shape[0] - 1); g = np.abs(gx[y, x] * N[:, 0] + gy[y, x] * N[:, 1]); s = np.minimum(g, 25).mean() - 0.12 * np.hypot(dx, dy); S.append(s)
                if s > best[0]: best = (s, dx, dy)
        S = np.array(S); z = (best[0] - S.mean()) / (S.std() + 0.3)
        out.append([i, [[round(float(v), 2) for v in q] for q in p[:-1]], b.get('hauteur') or 4, b.get('materiaux_des_murs') or '', b.get('materiaux_de_la_toiture') or '', int((b.get('date_d_apparition') or '0')[:4]), round(float(best[0]), 1), round(float(z), 2), float(best[1]), float(best[2]), round(ar), b.get('nature'), b.get('usage_1')])
json.dump(out, open(os.path.join(R, 'houses.json'), 'w', encoding='utf8'), ensure_ascii=False)
old = [o for o in out if 0 < o[5] <= 1945]; new = [o for o in out if o[5] >= 1970]
for n, q in (('until 1945', old), ('since 1970', new)): v = np.array([[o[6], o[7]] for o in q]); print(n, len(q), 'edge', np.percentile(v[:, 0], [10, 25, 50, 75, 90]).round(1), 'how much over its surroundings', np.percentile(v[:, 1], [10, 25, 50, 75, 90]).round(2)); print('   shift', np.median([o[8] for o in q]), np.median([o[9] for o in q]))
def sheet(name, x0, y0, w, k=3):
    im = Image.fromarray(A[int((y0 + M) * 2):int((y0 + w + M) * 2), int((x0 + M) * 2):int((x0 + w + M) * 2)].astype(np.uint8)).resize((int(w * k), int(w * k)), Image.LANCZOS).convert('RGB'); d = ImageDraw.Draw(im)
    for o in out:
        q = [((a - x0) * k, (c - y0) * k) for a, c in o[1]]
        if not any(0 < a < w * k and 0 < c < w * k for a, c in q): continue
        y = o[5]; d.line(q + q[:1], fill=(60, 255, 60) if 0 < y <= 1945 else (255, 60, 60) if y > 1950 else (255, 220, 0), width=1); d.text(q[0], str(o[0]), fill=(0, 255, 255))
    im.save(os.path.join(HERE, '..', 'out', 'pick', f'houses_{name}.png'))
for a in sys.argv[2:]: n, x, y, w, k = a.split(','); sheet(n, float(x), float(y), float(w), float(k))
