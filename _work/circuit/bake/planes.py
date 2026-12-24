# Everything data.mjs writes as pictures, brought to one form: raw bytes / floats of the size they are stored in.
#   py bake/planes.py             what all circuits share -> out/p/<name>.bin + out/p/index.json
#   MAP=cota py bake/planes.py map    a circuit's own    -> out/cota/p/...
# Colours are kept as the root of the light (0..255): the shader squares them.
from common import *
import sys
ONE = len(sys.argv) > 1 and sys.argv[1] == 'map'; P = os.path.join(OUT if ONE else SH, 'p'); os.makedirs(P, exist_ok=True); idx = {}
lin = lambda a: np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)
def put(n, a, **k): a = np.asarray(a, np.float32); a.tofile(os.path.join(P, n + '.bin')); idx[n] = {'w': a.shape[1], 'h': a.shape[0], 'c': 1 if a.ndim == 2 else a.shape[2], **k}
root = lambda l: np.sqrt(np.clip(l, 0, 1)) * 255
img = lambda f, s=None: (lambda i: np.asarray(i if s is None else i.resize(s, Image.LANCZOS)).astype(np.float32) / 255)(Image.open(f).convert('RGB'))
def done(): json.dump(idx, open(os.path.join(P, 'index.json'), 'w')); print(MAP if ONE else 'shared', len(idx), 'planes', sum(v['w'] * v['h'] * v['c'] for v in idx.values()) / 1e6, 'M numbers')
if ONE:
    T = np.load(os.path.join(OUT, 'terrain.npz')); S = np.load(os.path.join(OUT, 'surface.npz')); put('height', T['G']); put('farheight', T['F'])
    w = S['w']; h2 = lambda a: (a[0::2, 0::2] + a[1::2, 0::2] + a[0::2, 1::2] + a[1::2, 1::2]) / 4; put('paved', h2(w[..., 0]) * 255); put('sand', h2(w[..., 1]) * 255)
    for n, f in (('albedo', 'albedo'), ('farcol', 'faralb')): a = lin(img(os.path.join(OUT, f + '.png'))); print(MAP, n, a.mean((0, 1)).round(3), np.percentile(a.mean(-1), [1, 50, 99]).round(3)); put(n, root(a)) # (surface.py has put their light right)
    done(); sys.exit()
for n, f, s in (('asphalt', 'asphalt_track', 1024), ('sandtex', 'coast_sand_01', 512), ('grasstex', 'withered_grass', 512), ('greentex', 'leafy_grass', 512)):
    a = lin(img(os.path.join(RAW, 'tex', f, 'Diffuse.jpg'), (s, s))); m = a.mean((0, 1)); r = a / m; put(n, root(np.clip(r * 0.25, 0, 1))); q = img(os.path.join(RAW, 'tex', f, 'nor_gl.jpg'), (512, 512)); put(n + '_nx', (q[..., 0]) * 255); put(n + '_nz', (1 - q[..., 1]) * 255); print(n, 'mean', m.round(3), 'spread', r.std().round(3))
sk = json.load(open(os.path.join(SH, 'sky.json')))
for k, s in enumerate(sk):
    a = np.fromfile(os.path.join(SH, f'sky_{k}.f32'), np.float32).reshape(512, 2048, 3); top = min(s['top'], 9.0); put(f'sky{k}', root(a / top), top=top)
for k in range(5):
    a = np.fromfile(os.path.join(SH, f'tree_{k}.bin'), np.float32).reshape(8, 256, 256, 8); a = np.concatenate(list(a), 1); al = a[..., 3]; f = a.copy()
    # what is not tree takes its neighbours' values, so that there is no edge to store
    m = (al > 0)[..., None].astype(np.float32); acc = f[..., [0, 1, 2, 4, 5, 6, 7]] * m; mean = acc.sum((0, 1)) / m.sum((0, 1)); cur, cw = acc.copy(), m.copy(); fill = np.where(m > 0, acc, 0); have = m > 0
    for r in range(7):
        b = lambda q: (np.roll(q, 1, 0) + np.roll(q, -1, 0) + np.roll(q, 1, 1) + np.roll(q, -1, 1) + q); cur, cw = b(cur), b(cw); new = ~have & (cw > 0); fill = np.where(new, cur / np.maximum(cw, 1e-6), fill); have |= new
    fill = np.where(have, fill, mean)
    if k == 3: # (the clumps of a dry summer: straw instead of green)
        l = fill[..., :3].mean(-1, keepdims=True); fill[..., :3] = l * np.array([1.0, .80, .50]) * (62 / max(1e-3, float((l * m).sum() / m.sum())))
    put(f'tree{k}_rgb', root(fill[..., :3] / 255 * 3)); put(f'tree{k}_a', al * 255); put(f'tree{k}_nx', (fill[..., 3] * .5 + .5) * 255); put(f'tree{k}_ny', (fill[..., 4] * .5 + .5) * 255); put(f'tree{k}_ao', fill[..., 6] * 255)
W = {}
for n in sorted(os.listdir(os.path.join(SH, 'wt'))): put('w_' + n[:-4], root(lin(img(os.path.join(SH, 'wt', n)))))
for c in ('p1', 'p930', 'm3', 'r32', 'c8', 'lpi', 'z', 'ts', 'gt', 'i30'):
    d = json.load(open(os.path.join(SH, 'cars', c + '.pak.json')))
    for i, q in enumerate(d['pics']):
        a = np.fromfile(os.path.join(SH, 'cars', f"{q['uid']}_{q['map']}.rgba"), np.uint8); s = next(m for m in [json.load(open(os.path.join(SH, 'cars', q['uid'] + '.json')))['pics'][q['map']]]); a = a.reshape(s['h'], s['w'], 4)
        w, h = max(16, q['w']), max(16, q['h']); b = np.asarray(Image.fromarray(a[..., :3]).resize((w, h), Image.BOX if w < s['w'] else Image.NEAREST)).astype(np.float32) / 255; put(f'c_{c}_{i}', root(lin(b)))
done()
