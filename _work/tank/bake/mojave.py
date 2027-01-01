# The land of a desert map from the National Map (tools/fetch_mojave.py): the ground as it was measured, its colours from the aerial picture without the light that lay on it, every bush the picture shows.
#   py -3 -X utf8 bake/mojave.py mojave [ground heights far bushes planes]     (all of them without one)
# in: raw/<map>/, maps/<map>.json;  out: as bake/landde.py: out/<map>/ trees.npy (x z kind half-width height), roads.json, land.npz, albedo.png, p/*.bin with p/index.json, look_*.png
import json, os, sys, time, numpy as np, torch
from PIL import Image, ImageDraw
Image.MAX_IMAGE_PIXELS = None; T0 = time.time(); MAP = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); RAW = os.path.join(HERE, '..', 'raw', MAP); OUT = os.path.join(HERE, '..', 'out', MAP); P_ = os.path.join(OUT, 'p'); os.makedirs(P_, exist_ok=True)
CFG = json.load(open(os.path.join(HERE, '..', 'maps', MAP + '.json'), encoding='utf8')); PARTS = sys.argv[2:] or ['ground', 'heights', 'far', 'bushes', 'planes']; DEV = 'cuda' if torch.cuda.is_available() else 'cpu'; M, N = 256, 2560; F = torch.nn.functional; LOOK = CFG.get('look', {})
say = lambda *a: print(*a, round(time.time() - T0, 1), 's', flush=True); t_ = lambda a: torch.from_numpy(np.array(a, np.float32)).to(DEV)[None, None]; n_ = lambda a: a[0, 0].cpu().numpy()
def blur(a, s):
    r = int(3 * s + 1); k = torch.exp(-torch.arange(-r, r + 1, device=DEV).float() ** 2 / (2 * s * s)); k = k / k.sum(); x = t_(a); x = F.conv2d(F.pad(x, (r, r, 0, 0), 'replicate'), k[None, None, None]); return n_(F.conv2d(F.pad(x, (0, 0, r, r), 'replicate'), k[None, None, :, None]))
down = lambda a, k: a.reshape(a.shape[0] // k, k, a.shape[1] // k, k, *a.shape[2:]).mean((1, 3)); lin = lambda a: np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4); sc = lambda v: np.where(v <= 0.0031308, v * 12.92, 1.055 * np.clip(v, 1e-9, 1) ** (1 / 2.4) - 0.055); root = lambda l: np.sqrt(np.clip(l, 0, 1)) * 255
def spread(L, bad, sig=(1.5, 3, 6, 12, 24)):
    """what is bad takes the values of its neighbours"""
    out = L.copy(); have = (~bad).astype(np.float32); left = bad.copy()
    for q in sig:
        w = blur(have, q); f = np.stack([blur(L[..., k] * have, q) for k in range(3)], -1) / np.maximum(w, 1e-6)[..., None]; m = left & (w > 0.06); out[m] = f[m]; left &= ~m
    return out
def flat(L, H, px):
    """the picture L (as light) of the land H (heights every px metres) without the light on it: how light it is, explained by which way the land faces; -> L as if it lay flat"""
    # (only what differs between slopes that face different ways is light: that the steep ones are darker on all sides is their rock)
    gz, gx = np.gradient(H, px); q = 1 / np.sqrt(1 + gx * gx + gz * gz); nx, nz = -gx * q, -gz * q; l = L.mean(-1); s = np.hypot(gx, gz); m = (s > 0.25) & (l > np.percentile(l, 1)); base = blur(l, 30 / px + 3); y = (l / np.maximum(base, 1e-3))[m]
    A = np.stack([nx[m], nz[m], np.ones(m.sum())], 1)[::7]; y = y[::7]; w = np.ones(len(y))
    for _ in range(6): c = np.linalg.lstsq(A * w[:, None], y * w, rcond=None)[0]; r = np.abs(A @ c - y); w = 1 / np.maximum(r, 0.05)
    g = 1 + (c[0] * nx + c[1] * nz) / c[2]; say('  the light on the picture: from', round(float(np.degrees(np.arctan2(c[0], -c[1]))) % 360), 'degrees (clockwise from north), its share %.2f' % (np.hypot(c[0], c[1]) / c[2])); return L / np.clip(g, 0.45, 1.8)[..., None]
def calm(L, s):
    """its colour without the specks of the camera and of the tiles: as it is on the average s pixels round about"""
    l = L.mean(-1); b = np.stack([blur(L[..., k], s) for k in range(3)], -1); return b * (l / np.maximum(b.mean(-1), 1e-4))[..., None]
DEM = np.load(os.path.join(RAW, 'dem.npy'))
def light(L): lu = L.mean(-1, keepdims=True); return np.clip(lu + (L - lu) * LOOK.get('sat', 1.5), 0.004, 1) * np.array(LOOK.get('tint', [1, 0.97, 0.9])) * LOOK.get('gain', 0.62)
# ================ the ground's colour; its bushes: dark spots, where they are and how wide
if 'ground' in PARTS:
    A = lin(np.asarray(Image.open(os.path.join(RAW, 'now.png'))).astype(np.float32) / 255).astype(np.float32); A = flat(A, blur(DEM, 2.0), 1.0); l = A.mean(-1); base = np.minimum(blur(l, 5), blur(l, 14)); d = blur(l, 0.6) / np.maximum(base, 1e-3); steep = np.hypot(*np.gradient(blur(DEM, 2.0)))
    dark = d < 0.86; mn = n_(-F.max_pool2d(-t_(d), 3, 1, 1)) == d; z, x = np.nonzero(mn & (d < 0.86) & (steep < 0.5)); big = blur(dark.astype(np.float32), 1.6)[z, x]; np.save(os.path.join(OUT, 'tops.npy'), np.stack([x - M + 0.5, z - M + 0.5, d[z, x], big], 1).astype(np.float32)); say('dark spots', len(x), 'how dark', np.percentile(d[z, x], [5, 50, 95]).round(2), 'how wide', np.percentile(big, [5, 50, 95]).round(2))
    C = spread(A, n_(F.max_pool2d(t_((d < 0.88).astype(np.float32)), 3, 1, 1)) > 0.5); C = light(calm(C, 9)); np.savez_compressed(os.path.join(OUT, 'wide.npz'), C=C.astype(np.float16)); Image.fromarray((sc(np.clip(C[M:-M, M:-M], 0, 1)) * 255).round().astype(np.uint8)).save(os.path.join(OUT, 'albedo.png')); say('ground', C.mean((0, 1)).round(3), 'lightest', np.percentile(C.mean(-1), 99).round(3))
    Image.fromarray((sc(np.clip(C[M:-M, M:-M], 0, 1)) * 255).astype(np.uint8)).resize((1400, 1400), Image.LANCZOS).save(os.path.join(OUT, 'look_ground.png'))
def bil(a, x, y): x = np.clip(x, 0, a.shape[1] - 1.001); y = np.clip(y, 0, a.shape[0] - 1.001); i, j = x.astype(int), y.astype(int); u, v = x - i, y - j; return (a[j, i] * (1 - u) + a[j, i + 1] * u) * (1 - v) + (a[j + 1, i] * (1 - u) + a[j + 1, i + 1] * u) * v
def ways():
    """the tracks of maps/<map>.json (roughly drawn), each moved onto the light line of the picture next to it; -> how much of every square of 2 m is trodden; roads.json"""
    p = CFG.get('ways', []); out = np.zeros((1024, 1024), np.float32); roads = []
    if not p: json.dump([], open(os.path.join(OUT, 'roads.json'), 'w')); return out
    a = np.asarray(Image.open(os.path.join(RAW, 'now.png'))).astype(np.float32).mean(-1); a = blur(a, 2.2) - blur(a, 12); im = Image.new('L', (4096, 4096)); dr = ImageDraw.Draw(im)
    for wide, q in p:
        q = np.array(q, float); L = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]; n = max(3, int(L[-1] / 14)); s = np.linspace(0, L[-1], n); c = np.stack([np.interp(s, L, q[:, k]) for k in (0, 1)], 1); t = np.gradient(c, axis=0); t /= np.hypot(*t.T)[:, None]; nn = np.stack([-t[:, 1], t[:, 0]], 1); o = np.arange(-26, 27, 2.0)
        # (the lightest way along it that does not jump: 8 steps between two points, so that it is the line and not a stone)
        P = c[:, None] + nn[:, None] * o[None, :, None]; v = sum(bil(a, P[..., 0] + t[:, None, 0] * k + M - 0.5, P[..., 1] + t[:, None, 1] * k + M - 0.5) for k in range(-6, 7, 2)) / 7; v = v - 0.02 * np.abs(o); S = np.zeros_like(v); B = np.zeros(v.shape, int); S[0] = v[0]
        for i in range(1, n): z = S[i - 1][None] - 0.9 * np.abs(o[:, None] - o[None]) ** 1.5; B[i] = z.argmax(1); S[i] = v[i] + z.max(1)
        k = [int(S[-1].argmax())]
        for i in range(n - 1, 0, -1): k.append(int(B[i][k[-1]]))
        w = o[np.array(k[::-1])]; w = np.convolve(np.pad(w, 2, 'edge'), np.ones(5) / 5, 'valid'); r = c + nn * w[:, None]; roads.append([wide, [[round(float(x), 1), round(float(y), 1)] for x, y in r]]); print('  a track', len(r), 'moved by', np.abs(w).mean().round(1), 'm, lighter by', v[np.arange(n), k[::-1]].mean().round(2)); dr.line([(x * 2, y * 2) for x, y in r], 255, int(wide * 2), 'curve')
    json.dump(roads, open(os.path.join(OUT, 'roads.json'), 'w')); return down(blur(np.asarray(im).astype(np.float32) / 255, 1.2), 4)
# ================ the bushes: the widest of them as things that stand there (kinds 2 and 3 of bake/trees.mjs), the small ones as growth in squares of 2 m
if 'bushes' in PARTS:
    T = np.load(os.path.join(OUT, 'tops.npy')); x, z, dk, big = T.T; rng = np.random.default_rng(3); most = CFG.get('bushes', 12000); s = big + (0.86 - dk) * 0.8 + rng.random(len(x)) * 0.05; o = np.argsort(-s); far = np.maximum(np.maximum(-x, x - 2048), np.maximum(-z, z - 2048)); o = o[(far[o] < 200)]; top = o[:most]; rest = o[most:]; rest = rest[(far[rest] < 0)]
    q = rng.random((len(top), 3)); h = np.clip(0.9 + 1.5 * (big[top] - np.percentile(big[top], 10)) / np.ptp(np.percentile(big[top], [10, 97])), 0.8, 2.6) * (0.85 + 0.35 * q[:, 0]); hw = h * (0.62 + 0.3 * q[:, 1]); kd = np.where(q[:, 2] < 0.55, 2, 3); np.save(os.path.join(OUT, 'trees.npy'), np.stack([x[top], z[top], kd, hw, h], 1).astype(np.float32))
    pav = ways(); g = np.zeros((1024, 1024), np.float32); i, j = (x[rest] / 2).astype(int), (z[rest] / 2).astype(int); g[j, i] = 0.22 + 0.26 * rng.random(len(rest)); g[pav > 0.05] = 0; np.savez_compressed(os.path.join(OUT, 'land.npz'), grow=g, paved=pav * 0.62, soil=1 - pav * 0.62); say('bushes', len(top), 'heights', np.percentile(h, [5, 50, 95]).round(2), 'small ones', len(rest), 'squares with something', round(float((g > 0).mean()), 3))
IX = os.path.join(P_, 'index.json'); idx = json.load(open(IX)) if os.path.exists(IX) else {}
def put(n, a): a = np.ascontiguousarray(a, np.float32); a.tofile(os.path.join(P_, n + '.bin')); idx[n] = {'w': a.shape[1], 'h': a.shape[0], 'c': 1 if a.ndim == 2 else a.shape[2]}; json.dump(idx, open(IX, 'w'))
if 'heights' in PARTS:
    D = blur(DEM, 0.9); gx, gz = np.meshgrid(np.arange(1024) * 2.0, np.arange(1024) * 2.0); G = bil(D, gx + M - 0.5, gz + M - 0.5); f = np.load(os.path.join(RAW, 'far.npy')); fx, fz = np.meshgrid(np.arange(512) * 32.0 - 7168, np.arange(512) * 32.0 - 7168); FG = bil(blur(f, 0.8), (fx + 7168) / 16 - 0.5, (fz + 7168) / 16 - 0.5); near = (fx > -M + 8) & (fx < 2296) & (fz > -M + 8) & (fz < 2296); FG[near] = bil(blur(DEM, 4), fx[near] + M - 0.5, fz[near] + M - 0.5)
    e = np.minimum(np.minimum(gx, gz), np.minimum(2046 - gx, 2046 - gz)); w = np.clip(e / 28, 0, 1); w = w * w * (3 - 2 * w); G = G * w + bil(FG, (gx + 7168) / 32, (gz + 7168) / 32) * (1 - w)
    # (dug positions: the ground inside level, a wall of its earth before it and round to both sides, open behind)
    for x, z, a, *k in [] if 'relief' in CFG else CFG.get('dug', []):
        k = k[0] if k else 1.25; r = np.hypot(gx - x, gz - z); t = np.abs((np.degrees(np.arctan2(gx - x, gz - z)) - a + 540) % 360 - 180); f = np.clip((9 - r) / 5, 0, 1); G += (G[int(z / 2), int(x / 2)] - 0.15 - G) * f * 0.8; G += k * np.exp(-((r - 8.6) / 1.9) ** 2) * np.clip((100 - t) / 30, 0, 1)
    put('height', G); put('farheight', FG); say('heights', G.min().round(1), G.max().round(1), 'beyond', FG.min().round(1), FG.max().round(1))
# ================ the land beyond: 1536 x 1536 every 8 m from -5120 m 
if 'far' in PARTS:
    a = lin(np.asarray(Image.open(os.path.join(RAW, 'nowfar.png'))).astype(np.float32) / 255).astype(np.float32); f = np.load(os.path.join(RAW, 'far.npy')); X, Z = np.meshgrid(np.arange(1536) * 8.0 - 5120 + 4, np.arange(1536) * 8.0 - 5120 + 4); H = bil(blur(f, 0.7), (X + 7168) / 16 - 0.5, (Z + 7168) / 16 - 0.5); C = light(calm(flat(a, H, 8.0), 4))
    wide = down(np.load(os.path.join(OUT, 'wide.npz'))['C'].astype(np.float32), 8); i0 = (5120 - 256) // 8; j, i = np.mgrid[0:320, 0:320]; e = np.minimum(np.minimum(j, i), np.minimum(319 - j, 319 - i)); k = np.clip(e / 24, 0, 1)[..., None]; q = np.s_[i0:i0 + 320, i0:i0 + 320]; own = C[q].mean((0, 1)); C = C * (wide.mean((0, 1)) / own); C[q] = C[q] * (1 - k) + wide * k; r = root(C); put('farcol', r); Image.fromarray((sc(np.clip((r / 255) ** 2, 0, 1)) * 255).astype(np.uint8)).save(os.path.join(OUT, 'look_far.png')); say('far', C.mean((0, 1)).round(3), 'made to fit by', (wide.mean((0, 1)) / own).round(2))
if 'planes' in PARTS:
    put('albedo', root(lin(np.asarray(Image.open(os.path.join(OUT, 'albedo.png'))).astype(np.float32) / 255))); L = np.load(os.path.join(OUT, 'land.npz')); put('paved', L['paved'] * 255); put('soil', L['soil'] * 255); put('grow', L['grow'] * 200); say('planes')
