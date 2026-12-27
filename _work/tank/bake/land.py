# The land of a map as it was: the photograph of the fifties becomes colours, what grows where, hedges and trees; the roads are laid; the heights made smooth.
#   py bake/land.py rauray [part ...]     parts: trees, ground, far, heights (all of them without one)
# in: raw/<map>/ (tools/fetch_map.py), maps/<map>.json;  out: out/<map>/ trees.npy (x z half-width height kind), land.npz, albedo.png, faralb.png, p/*.bin with p/index.json; look_*.png
import json, os, sys, time, numpy as np, torch
from PIL import Image, ImageDraw
Image.MAX_IMAGE_PIXELS = None; T0 = time.time(); MAP = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); RAW = os.path.join(HERE, '..', 'raw', MAP); OUT = os.path.join(HERE, '..', 'out', MAP); os.makedirs(os.path.join(OUT, 'p'), exist_ok=True)
CFG = json.load(open(os.path.join(HERE, '..', 'maps', MAP + '.json'), encoding='utf8')); PARTS = sys.argv[2:] or ['trees', 'ground', 'far', 'heights']; DEV = 'cuda' if torch.cuda.is_available() else 'cpu'; M = 256
say = lambda *a: print(*a, round(time.time() - T0, 1), 's', flush=True); t_ = lambda a: torch.from_numpy(np.array(a, np.float32)).to(DEV)[None, None]; n_ = lambda a: a[0, 0].cpu().numpy()
def blur(a, s):
    if s <= 0: return a
    r = int(3 * s + 1); k = torch.exp(-torch.arange(-r, r + 1, device=DEV).float() ** 2 / (2 * s * s)); k = k / k.sum(); x = a if torch.is_tensor(a) else t_(a); F = torch.nn.functional
    x = F.conv2d(F.pad(x, (r, r, 0, 0), 'replicate'), k[None, None, None]); x = F.conv2d(F.pad(x, (0, 0, r, r), 'replicate'), k[None, None, :, None]); return x if torch.is_tensor(a) else n_(x)
def median(a, r):
    x = t_(a); F = torch.nn.functional; p = F.pad(x, (r, r, r, r), 'replicate')[0, 0]; o = []
    for j in range(0, a.shape[0], 64): b = p[j:j + 64 + 2 * r]; b = b[:min(64, a.shape[0] - j) + 2 * r]; o.append(b.unfold(0, 2 * r + 1, 1).unfold(1, 2 * r + 1, 1).reshape(b.shape[0] - 2 * r, a.shape[1], -1).median(-1).values)
    return torch.cat(o).cpu().numpy()
up = lambda a, k: np.kron(a, np.ones((k, k), a.dtype)); down = lambda a, k: a.reshape(a.shape[0] // k, k, a.shape[1] // k, k, *a.shape[2:]).mean((1, 3))
resize = lambda a, n: n_(torch.nn.functional.interpolate(t_(a), size=(n, n), mode='bilinear', align_corners=False))
s = lambda a, lo, hi: np.clip((a - lo) / (hi - lo), 0, 1)
def spread(L, bad, sig=(1.5, 3, 6, 12, 24)):
    """what is bad takes the values of its neighbours"""
    out = L.copy(); have = (~bad).astype(np.float32)
    for q in sig: w = blur(have, q); f = blur(L * have, q) / np.maximum(w, 1e-6); m = bad & (w > 0.04); out[m] = f[m]; bad = bad & ~m
    return out
def lines(P, w, n, k=1.0, off=0.0, fill=1.0): im = Image.new('F', (n, n)); d = ImageDraw.Draw(im); [d.line([((x + off) * k, (z + off) * k) for x, z in p], fill=fill, width=max(1, int(round(q * k))), joint='curve') for p, q in zip(P, w)]; return np.asarray(im)
def polys(P, n, k=1.0, off=0.0): im = Image.new('L', (n, n)); d = ImageDraw.Draw(im); [d.polygon([((x + off) * k, (z + off) * k) for x, z in p], fill=255) for p in P]; return np.asarray(im) > 0
A = np.asarray(Image.open(os.path.join(RAW, 'old.png'))).astype(np.float32) / 255                # 5120, half a metre, from -256 m
for x0, z0, x1, z1 in CFG.get('away', []):
    q = np.s_[int((z0 + M) * 2) - 60:int((z1 + M) * 2) + 60, int((x0 + M) * 2) - 60:int((x1 + M) * 2) + 60]; b = np.zeros_like(A[q], bool); b[60:-60, 60:-60] = True; f = spread(A[q], b, (4, 10, 25, 60)); g = A[q].copy(); rng = np.random.default_rng(1); f = f + blur(rng.standard_normal(f.shape), 1.2) * 0.05; g[b] = f[b]; A[q] = g
# ---- the roads: each point goes sideways to where the photograph is brightest
def road(p):
    p = np.array(p, float); l = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p, axis=0).T))]); t = np.linspace(0, l[-1], max(2, int(l[-1] / 5))); p = np.stack([np.interp(t, l, p[:, 0]), np.interp(t, l, p[:, 1])], 1); lat = np.arange(-9, 9.01, 0.5)
    for it in range(3):
        d = np.gradient(p, axis=0); d /= np.hypot(*d.T)[:, None] + 1e-9; n = np.stack([-d[:, 1], d[:, 0]], 1); q = p[:, None] + n[:, None] * lat[None, :, None]; x = ((q[..., 0] + M) * 2).round().astype(int).clip(0, 5119); y = ((q[..., 1] + M) * 2).round().astype(int).clip(0, 5119); v = B1[y, x] - 0.006 * np.abs(lat) * (1 + it)
        v = np.stack([np.convolve(np.pad(v[:, i], 6, 'edge'), np.ones(13) / 13, 'valid') for i in range(v.shape[1])], 1); o = lat[v.argmax(1)]; o = np.convolve(np.pad(np.median(np.lib.stride_tricks.sliding_window_view(np.pad(o, 4, 'edge'), 9), -1), 3, 'edge'), np.ones(7) / 7, 'valid'); p = p + n * o[:, None]
    return p
B1 = blur(A, 2.2) - blur(A, 9); RD = [road(r['p']) for r in CFG['roads']]; RW = [r['w'] for r in CFG['roads']]; json.dump([[w, p.round(2).tolist()] for w, p in zip(RW, RD)], open(os.path.join(OUT, 'roads.json'), 'w')); say('roads', len(RD))
onroad = lines(RD, [w + 1.5 for w in RW], 5120, 2.0, M) > 0
# ---- what is darker than what lies round it: hedges, trees, their shade
# (their tops are 0.15 to 0.25 bright, the darkest fields 0.3; small trees are blurred with what is round them, so they may be lighter where all else is light)
bg = median(down(A, 4), 10); bg = -n_(torch.nn.functional.max_pool2d(t_(-bg), 11, 1, 5)); bg = resize(blur(bg, 2), 5120); A7 = blur(A, 1.3); lim = np.maximum(0.27, np.minimum(bg * 0.74, 0.43)); dark = s(lim - A7, -0.012, 0.03) * ~onroad
roofs = polys([[(x + h[8], z + h[9]) for x, z in h[1]] for h in json.load(open(os.path.join(RAW, 'houses.json'), encoding='utf8')) if h[6] > 8.5], 5120, 2.0, M); roofs = blur(roofs.astype(np.float32), 3) > 0.12; dark = dark * ~roofs
if 'trees' in PARTS:
    F = torch.nn.functional; d2 = down(dark.astype(np.float32), 2); a2 = down(A7, 2); open_ = polys(CFG['arable'], 2560, 1.0, M)
    # how far it is to the edge of the dark: the crown that fits
    m = d2 > 0.45; dist = np.zeros(m.shape, np.float32); cur = t_(m.astype(np.float32)); ring = torch.ones(1, 1, 3, 3, device=DEV); ring[0, 0, [0, 0, 2, 2], [0, 2, 0, 2]] = 0
    for r in range(9): dist += n_(cur) * (1.0 if r else 0.6); cur = (F.conv2d(F.pad(cur, (1, 1, 1, 1)), ring if r % 2 else torch.ones(1, 1, 3, 3, device=DEV)) >= (5 if r % 2 else 9)).float()
    q = blur(dist, 0.8) + 0.02 * np.random.default_rng(3).random(m.shape); mx = n_(F.max_pool2d(t_(q), 3, 1, 1)); J, I = np.nonzero(m); v = q[J, I]; o = np.lexsort((-v,)); J, I, v = J[o], I[o], v[o]; used = np.zeros(m.shape, bool); out = []
    for j, i, r in zip(J, I, v):
        if used[j, i]: continue
        # (in the open fields only what is as dark and as large as a tree)
        if r < 0.95 or (open_[j, i] and (r < 1.9 or a2[j, i] > 0.235)): continue
        rad = float(np.clip(r * 1.12 + 0.3, 1.2, 5.2)); k = rad * 0.9 + 0.45; a, b, c, e = int(max(0, j - k)), int(min(2560, j + k + 2)), int(max(0, i - k)), int(min(2560, i + k + 2)); y, x = np.ogrid[a:b, c:e]; used[a:b, c:e] |= (y - j) ** 2 + (x - i) ** 2 <= k * k; out.append((i + 0.5 - M, j + 0.5 - M, rad))
    T = np.array(out, np.float32); say('trees', len(T), 'radius', np.percentile(T[:, 2], [5, 25, 50, 75, 95]).round(2)); inside = ((T[:, :2] > 0) & (T[:, :2] < 2048)).all(1); print('in the box', int(inside.sum())); np.save(os.path.join(OUT, 'crowns.npy'), T); np.savez_compressed(os.path.join(OUT, 'masks.npz'), dark=(d2 * 255).astype(np.uint8))
    im = Image.fromarray((down(A, 1)[512:4608, 512:4608] * 255).astype(np.uint8)).convert('RGB'); g = ImageDraw.Draw(im)
    for x, z, r in T[inside]: g.ellipse(((x - r) * 2, (z - r) * 2, (x + r) * 2, (z + r) * 2), outline=(255, 90, 60) if r > 2.6 else (60, 255, 90))
    for p, w in zip(RD, RW): g.line([(x * 2, z * 2) for x, z in p], fill=(255, 255, 0), width=1)
    im.save(os.path.join(OUT, 'look_trees.png'))

# ================ the ground: every field its colour, as the photograph has it lighter and darker
W2 = lambda P, n, k, off: polys(P, n, k, off)
if 'ground' in PARTS:
    T = np.load(os.path.join(OUT, 'crowns.npy')); d2 = np.load(os.path.join(OUT, 'masks.npz'))['dark'].astype(np.float32) / 255; a = down(A, 2)                      # 2560, a metre, from -256 m
    # what stands on it and its shade away; the grain of the film smoothed a little
    cr = Image.new('L', (2560, 2560)); g = ImageDraw.Draw(cr); [g.ellipse((x - r * 1.15 + M, z - r * 1.15 + M, x + r * 1.15 + M, z + r * 1.15 + M), fill=255) for x, z, r in T]; crown = np.asarray(cr) > 0; dk = blur(np.maximum(d2, crown.astype(np.float32)), 1.2) > 0.18; roof = blur(down(roofs.astype(np.float32), 2), 1.0) > 0.1
    L = spread(a, dk | roof); say('hedges and houses away', round(float((dk | roof).mean()), 3)); rd = blur(lines(RD, RW, 2560 * 2, 2.0, M), 0.8); road = down(rd, 2); base = spread(L, blur(road, 1.0) > 0.12, (2, 4, 8)); reg = median(down(base, 2), 5); reg = up(reg, 2)            # each field's own light: the middle one of 22 m round it
    reg = blur(reg, 1.0); det = np.clip(base / np.maximum(reg, 0.05), 0.55, 1.6); field = W2(CFG['arable'], 2560, 1.0, M); fz = blur(field.astype(np.float32), 0.8)[..., None]
    # colours by a field's light: (light in the photograph, colour as light): what is ploughed and sown; then pasture
    ramp = lambda v, pts: np.stack([np.interp(v, [p[0] for p in pts], [p[1][k] for p in pts]) for k in range(3)], -1)
    crop = ramp(reg, CFG['look']['crop']); grass = ramp(reg, CFG['look']['grass'])
    rng = np.random.default_rng(5); no = lambda q: (lambda v: v / v.std())(blur(rng.standard_normal((2560, 2560)).astype(np.float32), q)); n1, n2, n3 = no(28), no(9), no(2.2)
    # (pasture: greener in the hollows, here and there dry; and trodden paler near the gates and roads)
    wet = np.clip(n1 * 0.5 + n2 * 0.35, -1.5, 1.5)[..., None]; grass = grass * (1 + wet * np.array([-0.13, 0.02, -0.08])); C = crop * fz + grass * (1 - fz); C = C * (det ** CFG['look'].get('detail', 0.9))[..., None] * (1 + 0.05 * n3[..., None])
    near = blur(road, 5.0); C = C * (1 - np.clip(near * 1.3, 0, 0.5)[..., None]) + np.array([0.19, 0.165, 0.095]) * np.clip(near * 1.3, 0, 0.5)[..., None] * det[..., None]
    # under hedges and trees: leaves, earth and shade
    un = blur(np.maximum(crown, d2 > 0.5).astype(np.float32), 0.9)[..., None]; C = C * (1 - un * 0.8) + np.array([0.055, 0.05, 0.026]) * un * 0.8
    # the roads: pale earth and chalk with two worn ruts, the main street and road tarred long ago
    rr = np.clip(road * 1.15, 0, 1)[..., None]; lum = np.clip(L / 0.8, 0.7, 1.15)[..., None]; C = C * (1 - rr) + np.array(CFG['look']['road']) * lum * rr
    yard = np.zeros((2560, 2560), np.float32)
    for q in CFG.get('yards', []): yard = np.maximum(yard, polys([q], 2560, 1.0, M).astype(np.float32))
    yd = blur(yard, 1.6) * (1 - rr[..., 0]); C = C * (1 - yd[..., None]) + np.array([0.27, 0.225, 0.155]) * (0.6 + 0.55 * np.clip(L, 0.2, 1))[..., None] * yd[..., None]
    # shell holes: earth thrown out round a dark middle, more of them where the two sides met
    holes = []; bad = blur(np.maximum(road, roof.astype(np.float32)), 4) > 0.03
    while len(holes) < CFG['look'].get('holes', 260):
        x, z = rng.uniform(0, 2048, 2); r = float(np.clip(rng.lognormal(0.35, 0.5), 0.8, 5.5)); q = np.exp(-((z - 1000) / 620) ** 2)
        if rng.random() > q or bad[int(z + M), int(x + M)] or un[int(z + M), int(x + M), 0] > 0.3: continue
        holes.append((x, z, r)); R = int(r * 2.6 + 3); i, j = int(x + M), int(z + M); y_, x_ = np.mgrid[j - R:j + R + 1, i - R:i + R + 1]; dd = np.hypot(x_ + .5 - x - M, y_ + .5 - z - M) / r; ang = np.arctan2(y_ - z - M, x_ - x - M); ed = 1.5 + 0.35 * np.sin(ang * 3 + x) + 0.25 * np.sin(ang * 7 + z); w = np.clip((ed - dd) * 1.6, 0, 1) * 0.88; e = np.where(dd < 0.75, 0.6, 1.0)
        S_ = np.s_[j - R:j + R + 1, i - R:i + R + 1]; C[S_] = C[S_] * (1 - w[..., None]) + np.array([0.145, 0.105, 0.066]) * e[..., None] * w[..., None]
    C = np.clip(C, 0.004, 0.75); json.dump([[round(float(v), 1) for v in h] for h in holes], open(os.path.join(OUT, 'holes.json'), 'w')); sc = lambda v: np.where(v <= 0.0031308, v * 12.92, 1.055 * np.clip(v, 1e-9, 1) ** (1 / 2.4) - 0.055)
    Image.fromarray((sc(C[M:-M, M:-M]) * 255).round().astype(np.uint8)).save(os.path.join(OUT, 'albedo.png')); np.savez_compressed(os.path.join(OUT, 'wide.npz'), C=C.astype(np.float16))
    # what grows, how high (m): ripe corn stands where fields are light, roots where they are dark; meadows for hay, pasture eaten short
    rs = blur(reg, 5.0); tall = np.where(field, np.where(rs > 0.50, 0.86, np.where(rs > 0.37, 0.34, 0.27)), 0.16 + 0.07 * np.clip(n1, -1, 1)); tall = np.where(blur(np.maximum(road, yard), 1.0) > 0.3, 0.0, np.where(crown | (d2 > 0.5), 0.4, tall)); hole = np.zeros((2560, 2560), bool)
    for x, z, r in holes: y_, x_ = np.ogrid[:2560, :2560]; i, j, R = int(x + M), int(z + M), int(r * 1.5 + 2); hole[j - R:j + R + 1, i - R:i + R + 1] |= np.hypot(*np.ogrid[-R:R + 1, -R:R + 1]) < r * 1.3
    tall[hole] = 0; grow = tall[M:-M, M:-M][1::2, 1::2]; paved = down(np.clip(road * 1.1, 0, 1)[M:-M, M:-M], 2); soil = down(np.clip(np.maximum(yd, hole * 0.9) * (1 - rr[..., 0]), 0, 1)[M:-M, M:-M], 2)
    np.savez_compressed(os.path.join(OUT, 'land.npz'), grow=grow.astype(np.float32), paved=paved.astype(np.float32), soil=soil.astype(np.float32)); say('ground', C.mean((0, 1)).round(3), 'tall corn', round(float((grow > 0.8).mean()), 3), 'holes', len(holes))
    v = Image.fromarray((sc(C[M:-M, M:-M]) * 255).astype(np.uint8)).resize((1400, 1400), Image.LANCZOS); v.save(os.path.join(OUT, 'look_ground.png')); Image.fromarray((np.clip(grow, 0, 1) * 255).astype(np.uint8)).save(os.path.join(OUT, 'look_grow.png'))
# ================ the heights: every 2 m in the box, every 32 m beyond
P_ = os.path.join(OUT, 'p'); IX = os.path.join(P_, 'index.json'); idx = json.load(open(IX)) if os.path.exists(IX) else {}
def put(n, a): a = np.ascontiguousarray(a, np.float32); a.tofile(os.path.join(P_, n + '.bin')); idx[n] = {'w': a.shape[1], 'h': a.shape[0], 'c': 1 if a.ndim == 2 else a.shape[2]}; json.dump(idx, open(IX, 'w'))
def bil(a, x, y): x = np.clip(x, 0, a.shape[1] - 1.001); y = np.clip(y, 0, a.shape[0] - 1.001); i, j = x.astype(int), y.astype(int); u, v = x - i, y - j; return (a[j, i] * (1 - u) + a[j, i + 1] * u) * (1 - v) + (a[j + 1, i] * (1 - u) + a[j + 1, i + 1] * u) * v
root = lambda l: np.sqrt(np.clip(l, 0, 1)) * 255
if 'heights' in PARTS:
    D = blur(np.load(os.path.join(RAW, 'dem.npy')).astype(np.float32), 2.3); gx, gz = np.meshgrid(np.arange(1024) * 2.0, np.arange(1024) * 2.0); G = bil(D, gx + 63.5, gz + 63.5)
    F = np.load(os.path.join(RAW, 'far.npy')).astype(np.float32); fx, fz = np.meshgrid(np.arange(512) * 32.0 - 7168, np.arange(512) * 32.0 - 7168); FG = bil(blur(F, 0.8), (fx + 7168) / 16 - 0.5, (fz + 7168) / 16 - 0.5); ins = (fx > -60) & (fx < 2110) & (fz > -60) & (fz < 2110); print('far off by', round(float((bil(D, fx[ins] + 63.5, fz[ins] + 63.5) - FG[ins]).std()), 2)); FG[ins] = bil(blur(D, 5), fx[ins] + 63.5, fz[ins] + 63.5)
    # the banks the hedges stand on; the shell holes
    T = np.load(os.path.join(OUT, 'crowns.npy')); m = np.zeros((1024, 1024), np.float32); q = (T[:, :2] / 2).round().astype(int); xz = torch.from_numpy(T[:, :2]).to(DEV); near2 = torch.cat([torch.cdist(xz[i:i + 2000], xz).topk(3, largest=False).values[:, 2] for i in range(0, len(T), 2000)]).cpu().numpy(); ok = ((q >= 0) & (q < 1024)).all(1) & (near2 < 7); np.add.at(m, (q[ok, 1], q[ok, 0]), 1.0); bank = np.clip(blur(m, 1.7) * 7.0 - 0.12, 0, 1) * 0.5; W_ = np.load(os.path.join(OUT, 'land.npz')); G = G + bank * (1 - blur(W_['paved'], 1.2).clip(0, .5) * 2)
    for x, z, r in json.load(open(os.path.join(OUT, 'holes.json'))):
        if r > 1.4: d = np.hypot(gx - x, gz - z) / r; G -= np.where(d < 2.4, r * 0.3 * np.exp(-(d / 0.75) ** 2) - r * 0.07 * np.exp(-((d - 1.35) / 0.35) ** 2), 0)
    # at the rim: just as high as the land beyond is between its points
    e = np.minimum(np.minimum(gx, gz), np.minimum(2046 - gx, 2046 - gz)); w = np.clip(e / 28, 0, 1); w = w * w * (3 - 2 * w); G = G * w + bil(FG, (gx + 7168) / 32, (gz + 7168) / 32) * (1 - w)
    put('height', G); put('farheight', FG); say('heights', G.min().round(1), G.max().round(1), 'beyond', FG.min().round(1), FG.max().round(1))
    gy, gx_ = np.gradient(G, 2.0); sh = np.clip((0.55 - gx_ * 2.2 - gy * 2.2) / 1.1, 0, 1); Image.fromarray((sh * 255).astype(np.uint8)).save(os.path.join(OUT, 'look_height.png'))
# ================ the land beyond: 1536 x 1536 every 8 m from -5120 m, as light; woods and hedges dark (src/shade.js lets trees grow where it is)
if 'far' in PARTS:
    a = np.asarray(Image.open(os.path.join(RAW, 'oldfar.png'))).astype(np.float32) / 255; b = blur(a, 0.7); bg = median(down(a, 4), 6); bg = -n_(torch.nn.functional.max_pool2d(t_(-bg), 7, 1, 3)); bg = resize(blur(bg, 2), 3072); lim = np.maximum(0.27, np.minimum(bg * 0.76, 0.42)); wood = s(lim - b, -0.015, 0.05)
    L = spread(a, wood > 0.25, (2, 4, 8, 16)); reg = median(down(L, 2), 4); reg = up(reg, 2); reg = blur(reg, 1); det = np.clip(L / np.maximum(reg, 0.05), 0.6, 1.5); ramp = lambda v, pts: np.stack([np.interp(v, [p[0] for p in pts], [p[1][k] for p in pts]) for k in range(3)], -1)
    rng = np.random.default_rng(11); n = blur(rng.standard_normal(a.shape).astype(np.float32), 40); n = n / n.std(); f = s(reg + 0.03 * n, 0.55, 0.63)[..., None]; C = (ramp(reg, CFG['look']['crop']) * f + ramp(reg, CFG['look']['grass']) * (1 - f)) * det[..., None]
    w = wood[..., None]; C = C * (1 - w) + np.array([0.034, 0.047, 0.019]) * (0.8 + 0.5 * (a[..., None] / 0.25).clip(0, 1.4)) * w
    # the photograph's own land round the box where it is finer
    wide = np.load(os.path.join(OUT, 'wide.npz'))['C'].astype(np.float32); d2 = np.load(os.path.join(OUT, 'masks.npz'))['dark'].astype(np.float32)[..., None] / 255; wide = wide * (1 - d2 * 0.9) + np.array([0.034, 0.047, 0.019]) * d2 * 0.9; wide = down(wide, 4); i0 = (5120 - 256) // 4; yy, xx = np.mgrid[0:640, 0:640]; e = np.minimum(np.minimum(xx, yy), np.minimum(639 - xx, 639 - yy)); k = np.clip(e / 30, 0, 1)[..., None]; C[i0:i0 + 640, i0:i0 + 640] = C[i0:i0 + 640, i0:i0 + 640] * (1 - k) + wide * k
    C = down(C, 2); put('farcol', root(C)); sc = lambda v: np.where(v <= 0.0031308, v * 12.92, 1.055 * np.clip(v, 1e-9, 1) ** (1 / 2.4) - 0.055); Image.fromarray((sc(np.clip(C, 0, 1)) * 255).astype(np.uint8)).save(os.path.join(OUT, 'look_far.png')); say('far', C.mean((0, 1)).round(3), 'woods', round(float((wood > .5).mean()), 3))
# ================ the trees: what kind, how large
#   0 broad (oak, apple of old age), 1 high (elm, ash), 2 and 3 bushes of the hedges, 4 small with a stem (apple)
if 'kinds' in PARTS or len(sys.argv) < 3:
    T = np.load(os.path.join(OUT, 'crowns.npy')); rng = np.random.default_rng(7); keep = np.ones(len(T), bool); xz = torch.from_numpy(T[:, :2]).to(DEV); near = np.concatenate([(lambda d: np.stack([d.topk(3, largest=False).values[:, k].cpu().numpy() for k in (1, 2)], 1))(torch.cdist(xz[i:i + 2000], xz)) for i in range(0, len(T), 2000)])
    W_ = np.load(os.path.join(OUT, 'land.npz')); at = lambda a, x, z: a[np.clip((z / 2).astype(int), 0, 1023), np.clip((x / 2).astype(int), 0, 1023)]; yard = at(W_['soil'], T[:, 0], T[:, 1]); R = []
    for i, (x, z, r) in enumerate(T):
        d1, d2_ = near[i]; q = rng.random(4); alone = d1 > 5.2 and r < 3.6 and d2_ < 18
        if alone: k, w, h = 4, r * (0.95 + 0.25 * q[0]) + 0.35, 0; h = w * (1.5 + 0.35 * q[1])
        elif r > 2.9: k = 0 if q[2] < 0.4 else 1; w = r * (1.2 + 0.25 * q[0]); h = w * (1.45 + 0.4 * q[1]) if k == 0 else w * (1.75 + 0.45 * q[1])
        elif r > 2.1 and q[2] < 0.42: k = 1; w = r * (1.25 + 0.3 * q[0]); h = w * (1.8 + 0.5 * q[1])
        else: k = 2 if q[2] < 0.7 else 3; w = r * (1.35 + 0.3 * q[0]); h = w * (1.15 + 0.4 * q[1]) if k == 2 else w * (0.9 + 0.25 * q[1])
        R.append((x, z, k, w, min(h, 17)))
    R = np.array(R, np.float32); np.save(os.path.join(OUT, 'trees.npy'), R); say('kinds', np.bincount(R[:, 2].astype(int)), 'heights', [np.percentile(R[R[:, 2] == k, 4], [10, 50, 90]).round(1).tolist() for k in range(5) if (R[:, 2] == k).any()])
if 'planes' in PARTS or len(sys.argv) < 3:
    lin = lambda a: np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4); put('albedo', root(lin(np.asarray(Image.open(os.path.join(OUT, 'albedo.png'))).astype(np.float32) / 255))); W_ = np.load(os.path.join(OUT, 'land.npz')); put('paved', W_['paved'] * 255); put('soil', W_['soil'] * 255); put('grow', W_['grow'] * 200); say('planes')
