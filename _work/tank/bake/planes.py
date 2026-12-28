# The pictures all maps share, as the work stores them (the root of the light, 0..255): ground, trees, walls, roofs, windows -> out/p/<name>.bin, out/p/index.json (with those of bake/tex.py)
#   py -3 bake/planes.py [ground trees world]
import json, os, sys, numpy as np
from PIL import Image, ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__)); O = os.path.join(HERE, '..', 'out'); P = os.path.join(O, 'p'); IX = os.path.join(P, 'index.json'); idx = json.load(open(IX)); RAW = [os.path.join(HERE, '..', 'raw', 'tex'), os.path.join(HERE, '..', '..', 'circuit', 'raw', 'tex')]; WHAT = sys.argv[1:] or ['ground', 'trees', 'world', 'dorf']
lin = lambda a: np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4); root = lambda l: np.sqrt(np.clip(l, 0, 1)) * 255; sc = lambda v: np.where(v <= 0.0031308, v * 12.92, 1.055 * np.clip(v, 1e-9, 1) ** (1 / 2.4) - 0.055)
def put(n, a): a = np.ascontiguousarray(a, np.float32); a.tofile(os.path.join(P, n + '.bin')); idx[n] = {'w': a.shape[1], 'h': a.shape[0], 'c': 1 if a.ndim == 2 else a.shape[2]}
def pic(n, k, w, h=None): f = next(p for p in (os.path.join(r, n, k + '.jpg') for r in RAW) if os.path.exists(p)); return np.asarray(Image.open(f).convert('RGB').resize((w, h or w), Image.LANCZOS)).astype(np.float32) / 255
if 'ground' in WHAT:
    # (their mean is 0.25: they make the ground's own colour lighter and darker)
    for n, f in (('road', 'grass_path_2'), ('soil', 'brown_mud_dry'), ('grass', 'leafy_grass'), ('straw', 'withered_grass')):
        a = lin(pic(f, 'Diffuse', 512)); m = a.mean((0, 1)); put('g_' + n, root(np.clip(a / m * 0.25, 0, 1))); q = pic(f, 'nor_gl', 512); put('g_' + n + '_nx', q[..., 0] * 255); put('g_' + n + '_nz', (1 - q[..., 1]) * 255); print(n, m.round(3), (a / m).std().round(3))
if 'trees' in WHAT:
    LIFT = [[1.25, 1.3, 1.2], [1.0, 1.05, 0.85], [1.4, 1.5, 1.35], [1.0, 1.08, 0.9], [1.05, 1.0, 0.95], [1.0, 1.18, 1.25]] # (oak, elm, hazel, thorn, apple, spruce: a little nearer to one another)
    for k in range(len(LIFT)):
        a = np.fromfile(os.path.join(O, f'tree_{k}.bin'), np.float32).reshape(8, 256, 256, 8); a = np.concatenate(list(a), 1); al = a[..., 3]; f = a.copy()
        # what is not tree takes its neighbours' values, so that there is no edge to store
        m = (al > 0)[..., None].astype(np.float32); acc = f[..., [0, 1, 2, 4, 5, 6, 7]] * m; mean = acc.sum((0, 1)) / m.sum((0, 1)); cur, cw = acc.copy(), m.copy(); fill = np.where(m > 0, acc, 0); have = m > 0
        for r in range(7): b = lambda q: (np.roll(q, 1, 0) + np.roll(q, -1, 0) + np.roll(q, 1, 1) + np.roll(q, -1, 1) + q); cur, cw = b(cur), b(cw); new = ~have & (cw > 0); fill = np.where(new, cur / np.maximum(cw, 1e-6), fill); have |= new
        fill = np.where(have, fill, mean); put(f'tree{k}_rgb', root(fill[..., :3] * np.array(LIFT[k]) / 255 * 3)); put(f'tree{k}_a', al * 255); put(f'tree{k}_nx', (fill[..., 3] * .5 + .5) * 255); put(f'tree{k}_ny', (fill[..., 4] * .5 + .5) * 255); put(f'tree{k}_ao', fill[..., 6] * 255)
if 'world' in WHAT:
    rng = np.random.default_rng(4); W = {}
    W['wall'] = lin(pic('white_sandstone_blocks_02', 'Diffuse', 256)); W['rubble'] = lin(pic('plaster_stone_wall_02', 'Diffuse', 256)); W['slate'] = lin(pic('roof_slates_03', 'Diffuse', 256)); W['tile'] = lin(pic('roof_09', 'Diffuse', 256)); W['planks'] = lin(pic('weathered_planks', 'Diffuse', 256))
    def tone(n, c, k): a = W[n]; l = a.mean((0, 1)); W[n] = np.clip(a / l * ((1 - k) * l + k * np.array(c)), 0, 1)
    tone('wall', [0.47, 0.41, 0.30], 1.0); tone('rubble', [0.36, 0.31, 0.225], 1.0); tone('slate', [0.085, 0.092, 0.10], 0.8); tone('tile', [0.215, 0.12, 0.075], 0.7); tone('planks', [0.15, 0.125, 0.10], 0.8)
    # a window: a frame of cut stone, two wings with four panes each; some panes are gone
    w, h = 128, 192; q = Image.new('RGB', (w * 4, h * 4)); d = ImageDraw.Draw(q); R = lambda x0, y0, x1, y1, c: d.rectangle((x0 * 4, y0 * 4, x1 * 4 - 1, y1 * 4 - 1), fill=tuple(c)); R(0, 0, w, h, (205, 193, 165)); R(0, h - 14, w, h, (190, 178, 150)); R(0, h - 15, w, h - 13, (120, 110, 92))
    for y in range(18, h - 14, 26): R(0, y, 15, y + 1.2, (150, 138, 115)); R(w - 15, y + 9, w, y + 10.2, (150, 138, 115))
    R(16, 16, w - 16, h - 14, (30, 28, 25)); R(18, 18, w - 18, h - 16, (150, 150, 140))
    for i in range(2):
        for j in range(4): x = 23 + i * 43; y = 23 + j * 35; c = (14, 16, 17) if rng.random() < .3 else tuple(int(v) for v in np.array([44, 52, 56]) + rng.integers(-8, 14)); R(x, y, x + 39 - i * 0, y + 31, (100, 98, 90)); R(x + 1.5, y + 1.5, x + 38, y + 30, c)
    R(63, 18, 65, h - 16, (92, 90, 82)); W['window'] = lin(np.asarray(q.resize((w, h), Image.LANCZOS)).astype(np.float32) / 255) * (1 + 0.10 * rng.standard_normal((h, w, 1)))
    # a door of boards in its stone frame; shutters are boards alone
    b = np.asarray(Image.fromarray((sc(W['planks']) * 255).astype(np.uint8)).resize((192, 192), Image.LANCZOS)).astype(np.float32) / 255; b = lin(np.concatenate([b, b], 1)[:192, :96]); a = np.zeros((192, 128, 3)) + lin(np.array([205, 193, 165]) / 255); a *= (1 + 0.10 * rng.standard_normal((192, 128, 1))); a[12:, 16:112] = b[12:, :] * 0.85; a[10:13, 14:114] = 0.02; a[12:, 14:17] = 0.02; a[12:, 111:114] = 0.02; a[12:, 63:65] = 0.012; a[[60, 61, 62, 130, 131, 132], 20:108] *= 0.4; W['door'] = a
    # (upside down: in the work a picture's second number grows upwards)
    for n, v in W.items(): put('w_' + n, root(v[::-1])); print(n, v.shape, v.mean((0, 1)).round(3))
    s = Image.new('RGB', (256 * 4, 512)); [s.paste(Image.fromarray((np.clip(sc(np.clip(v, 0, 1)), 0, 1) * 255).astype(np.uint8)), (k % 4 * 256, k // 4 * 256)) for k, v in enumerate(W.values())]; s.save(os.path.join(O, 'look_world.png'))
if 'dorf' in WHAT:
    # walls of a village in Hesse: a bay of a rendered house with its window (3 m x 2.8 m), the same half-timbered, bricks, corrugated sheets of a barn's roof
    rng = np.random.default_rng(12); K = 4; S = 256; W = {}; n2 = lambda q, a: np.asarray(Image.fromarray(rng.standard_normal((S // q, S // q)).astype(np.float32)).resize((S, S), Image.BICUBIC)) * a
    def bay(timber):
        q = Image.new('RGB', (S * K, S * K), (226, 222, 212)); d = ImageDraw.Draw(q); mx, my = S * K / 3.0, S * K / 2.8; R = lambda x0, y0, x1, y1, c: d.rectangle((x0 * mx, y0 * my, x1 * mx - 1, y1 * my - 1), fill=c); wood = lambda: tuple(int(v) for v in np.array([58, 42, 31]) + rng.integers(-7, 8))
        if timber:
            for y in (0, 0.98, 2.62): R(0, y, 3, y + 0.18, wood())
            for x in (0, 0.78, 2.04, 2.82): R(x, 0, x + 0.18, 2.8, wood())
            for x0, y0, x1, y1 in ((0.18, 2.62, 0.78, 1.16), (2.82, 2.62, 2.22, 1.16)): d.line(((x0 * mx, y0 * my), (x1 * mx, y1 * my)), fill=wood(), width=int(0.16 * mx))
            R(0.96, 1.9, 2.04, 2.04, wood())
        x0, x1, y0, y1 = 0.98, 2.02, 0.62, 1.86; g = 0.0 if timber else 0.05
        R(x0 - 0.10 - g, y0 - 0.10 - g, x1 + 0.10 + g, y1 + 0.05, (196, 190, 178)); R(x0 - 0.14, y1 + 0.02, x1 + 0.14, y1 + 0.09, (150, 145, 136)); R(x0 - 0.02, y0 - 0.02, x1 + 0.02, y1 + 0.02, (70, 68, 64)); R(x0, y0, x1, y1, (236, 236, 232))
        for i in range(2): X = x0 + 0.05 + i * 0.49; R(X, y0 + 0.06, X + 0.45, y1 - 0.06, (52, 60, 66)); R(X + 0.02, y0 + 0.08, X + 0.43, y0 + 0.62, (78, 88, 94)); R(X, y0 + 0.40, X + 0.45, y0 + 0.44, (236, 236, 232))
        R(x0 + 0.05, y0 + 0.06, x0 + 0.24, y1 - 0.08, (150, 150, 146)); R(x1 - 0.24, y0 + 0.06, x1 - 0.05, y1 - 0.08, (150, 150, 146)); d.line(((x0 * mx, y0 * my), (x1 * mx, y0 * my)), fill=(60, 58, 54), width=K * 2)
        a = lin(np.asarray(q.resize((S, S), Image.LANCZOS)).astype(np.float32) / 255); y = np.linspace(0, 1, S)[:, None]; dirt = 1 - 0.16 * np.clip((y - 0.86) / 0.14, 0, 1) * (1 + n2(16, 0.5)); return a * (dirt * (1 + n2(4, 0.02) + n2(32, 0.035)) * (1 + 0.03 * rng.standard_normal((S, S))))[..., None]
    W['fass'] = bay(False); W['fach'] = bay(True)
    # bricks, 24 x 7 cm with their joints, 3 m x 3 m
    b = np.zeros((S, S, 3)); bw, bh = S / 12, S / 40
    for r in range(40):
        for c in range(-1, 13):
            x = (c + (0.5 if r % 2 else 0)) * bw; k = rng.normal(1, 0.17); col = np.array([0.255, 0.098, 0.062]) * k * np.array([1, rng.normal(1, 0.06), rng.normal(1, 0.08)]); b[int(r * bh + 1):int((r + 1) * bh), max(0, int(x + 1)):max(0, int(x + bw))] = col
    b[b.sum(-1) == 0] = [0.30, 0.27, 0.235]; W['zieg'] = np.clip(b * (1 + n2(32, 0.10))[..., None], 0.01, 1)
    # waves 17.7 cm wide, sheets 2.5 m long, lichen; grey with a mean of 0.3
    x = np.arange(S) / S * 3.0; w = 0.5 + 0.5 * np.sin(x / 0.177 * 2 * np.pi * (0.177 * 17 / 3.0)); a = 0.30 * (0.55 + 0.75 * w[None, :]) * (1 + n2(8, 0.09) + n2(32, 0.12)); a[int(S * 0.83):int(S * 0.83) + 2] *= 0.55; W['well'] = np.clip(a[..., None] * np.array([1.0, 0.98, 0.93]), 0.01, 1)
    for n, v in W.items(): put('w_' + n, root(np.clip(v, 0, 1)[::-1])); print(n, v.shape, v.mean((0, 1)).round(3))
    s = Image.new('RGB', (256 * 4, 256)); [s.paste(Image.fromarray((np.clip(sc(np.clip(v, 0, 1)), 0, 1) * 255).astype(np.uint8)), (k * 256, 0)) for k, v in enumerate(W.values())]; s.save(os.path.join(O, 'look_dorf.png'))
json.dump(idx, open(IX, 'w')); print(len(idx), 'planes')
