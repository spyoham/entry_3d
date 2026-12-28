# The land of a map in Hesse from the open data of its survey (tools/fetch_fulda.py): the ground as it is, every tree from the surface model, roads and streams from the landscape model, colours from the photograph.
#   py -3 -X utf8 bake/landde.py fulda [trees roads ground heights far kinds planes]     (all of them without one)
# in: raw/<map>/, maps/<map>.json;  out: as bake/land.py: out/<map>/ trees.npy (x z kind half-width height), roads.json, land.npz, albedo.png, p/*.bin with p/index.json, look_*.png
import json, os, sys, time, numpy as np, torch
from PIL import Image, ImageDraw
Image.MAX_IMAGE_PIXELS = None; T0 = time.time(); MAP = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); RAW = os.path.join(HERE, '..', 'raw', MAP); OUT = os.path.join(HERE, '..', 'out', MAP); os.makedirs(os.path.join(OUT, 'p'), exist_ok=True)
CFG = json.load(open(os.path.join(HERE, '..', 'maps', MAP + '.json'), encoding='utf8')); PARTS = sys.argv[2:] or ['trees', 'roads', 'ground', 'heights', 'far', 'kinds', 'planes']; DEV = 'cuda' if torch.cuda.is_available() else 'cpu'; M, N = 256, 2560; F = torch.nn.functional; LOOK = CFG.get('look', {})
say = lambda *a: print(*a, round(time.time() - T0, 1), 's', flush=True); t_ = lambda a: torch.from_numpy(np.array(a, np.float32)).to(DEV)[None, None]; n_ = lambda a: a[0, 0].cpu().numpy()
def blur(a, s):
    if s <= 0: return a
    r = int(3 * s + 1); k = torch.exp(-torch.arange(-r, r + 1, device=DEV).float() ** 2 / (2 * s * s)); k = k / k.sum(); x = a if torch.is_tensor(a) else t_(a); x = F.conv2d(F.pad(x, (r, r, 0, 0), 'replicate'), k[None, None, None]); x = F.conv2d(F.pad(x, (0, 0, r, r), 'replicate'), k[None, None, :, None]); return x if torch.is_tensor(a) else n_(x)
grow_ = lambda b, r: n_(F.max_pool2d(t_(b), 2 * r + 1, 1, r)) > 0.5
down = lambda a, k: a.reshape(a.shape[0] // k, k, a.shape[1] // k, k, *a.shape[2:]).mean((1, 3)); s = lambda a, lo, hi: np.clip((a - lo) / (hi - lo), 0, 1)
lin = lambda a: np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4); sc = lambda v: np.where(v <= 0.0031308, v * 12.92, 1.055 * np.clip(v, 1e-9, 1) ** (1 / 2.4) - 0.055); root = lambda l: np.sqrt(np.clip(l, 0, 1)) * 255
def spread(L, bad, sig=(1.5, 3, 6, 12, 24, 48)):
    """what is bad takes the values of its neighbours"""
    out = L.copy(); have = (~bad).astype(np.float32); left = bad.copy()
    for q in sig:
        w = blur(have, q); f = np.stack([blur(L[..., k] * have, q) for k in range(L.shape[2])], -1) / np.maximum(w, 1e-6)[..., None] if L.ndim == 3 else blur(L * have, q) / np.maximum(w, 1e-6); m = left & (w > 0.06); out[m] = f[m]; left &= ~m
    return out
def lines(P, w, n, k=1.0, off=0.0):
    im = Image.new('L', (n, n)); d = ImageDraw.Draw(im)
    for p, q in zip(P, w):
        q = max(1, int(round(q * k))); d.line([((x + off) * k, (z + off) * k) for x, z in p], fill=255, width=q, joint='curve')
        if q > 3: [d.ellipse(((x + off) * k - q / 2, (z + off) * k - q / 2, (x + off) * k + q / 2, (z + off) * k + q / 2), fill=255) for x, z in (p[0], p[-1])]
    return np.asarray(im).astype(np.float32) / 255
def polys(P, n, k=1.0, off=0.0): im = Image.new('L', (n, n)); d = ImageDraw.Draw(im); [d.polygon([((x + off) * k, (z + off) * k) for x, z in p], fill=255) for p in P if len(p) > 2]; return np.asarray(im) > 0
def fill(a, bad=-100):
    """what the survey does not know (beyond the state's border): smoothly on from what lies next to it"""
    b = a < bad; return spread(np.where(b, 0, a).astype(np.float32), b, (4, 8, 16, 32, 64, 128, 200)) if b.any() else a.astype(np.float32)
DEM = np.load(os.path.join(RAW, 'dem.npy')); TOP = np.load(os.path.join(RAW, 'top.npy')); USE = json.load(open(os.path.join(RAW, 'use.json'), encoding='utf8')); DLM = {k[4:]: v for k, v in json.load(open(os.path.join(RAW, 'dlm.json'), encoding='utf8')).items()}
use = lambda *w: [q['rings'][0] for q in USE['Nutzung'] if any(k in (q['nutzart'] + ' ' + q.get('bez', '')) for k in w)]; HOUSE = polys([q['rings'][0] for q in USE['GebaeudeBauwerk']], N, 1.0, M); masts = [q['geom'][0][0] for q in DLM['51002_ax_industriebw_point'] if 'mast' in q.get('bwf_bauwer', '')]
CAN = np.clip(TOP - DEM, 0, 45); CAN[grow_(HOUSE.astype(np.float32), 1)] = 0; yy, xx = np.mgrid[0:N, 0:N]
for x, z in masts:
    if -M < x < 2304 and -M < z < 2304: CAN[np.hypot(xx - x - M, yy - z - M) < 17] = 0
# ================ the trees: the tops of the surface model; how wide each may be: as far as to its neighbours
if 'trees' in PARTS:
    S = blur(CAN, 0.7) + np.random.default_rng(1).random(CAN.shape).astype(np.float32) * 1e-3; high = (CAN > 2).astype(np.float32); den = n_(F.avg_pool2d(t_(high), 31, 1, 15)); wood = (den > 0.75) & (blur(CAN, 8) > 7); mx = lambda r: n_(F.max_pool2d(t_(S), 2 * r + 1, 1, r)) == S
    top = np.where(wood, mx(3), mx(2)) & (S > 1.9); z, x = np.nonzero(top); h = S[z, x]; o = np.argsort(-h); x, z, h = x[o] - M + 0.5, z[o] - M + 0.5, h[o]; w = wood[(z + M).astype(int), (x + M).astype(int)]
    xz = torch.from_numpy(np.stack([x, z], 1).astype(np.float32)).to(DEV); d3 = torch.cat([torch.cdist(xz[i:i + 2000], xz).topk(4, largest=False).values[:, 1:].mean(1) for i in range(0, len(x), 2000)]).cpu().numpy(); np.save(os.path.join(OUT, 'tops.npy'), np.stack([x, z, h, w, d3], 1).astype(np.float32)); say('tops', len(x), 'in woods', int(w.sum()), 'heights', np.percentile(h, [5, 25, 50, 75, 95]).round(1))
# ================ the roads: from the landscape model, moved to where the photograph (tracks) or the cadastre's strip (roads) has them
if 'roads' in PARTS:
    A = np.asarray(Image.open(os.path.join(RAW, 'now.png'))).astype(np.float32) / 255; g = A.mean(-1); sat = A.max(-1) - A.min(-1); B1 = blur(g - sat * 0.9, 1.6) - blur(g - sat * 0.9, 9); strip = blur(polys(use('Straßenverkehr', 'Weg', 'Platz'), N * 2, 2.0, M).astype(np.float32), 5)
    def move(p, own):
        p = np.array(p, float); l = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p, axis=0).T))]); t = np.linspace(0, l[-1], max(2, int(l[-1] / 5))); p = np.stack([np.interp(t, l, p[:, 0]), np.interp(t, l, p[:, 1])], 1); lat = np.arange(-5, 5.01, 0.5)
        if len(p) < 4: return p
        for it in range(3):
            d = np.gradient(p, axis=0); d /= np.hypot(*d.T)[:, None] + 1e-9; n = np.stack([-d[:, 1], d[:, 0]], 1); q = p[:, None] + n[:, None] * lat[None, :, None]; i = ((q + M) * 2).round().astype(int).clip(0, 2 * N - 1); v = (B1[i[..., 1], i[..., 0]] * own + 0.35 * strip[i[..., 1], i[..., 0]]) - 0.012 * np.abs(lat) * (1 + it)
            v = np.stack([np.convolve(np.pad(v[:, k], 6, 'edge'), np.ones(13) / 13, 'valid') for k in range(v.shape[1])], 1); o = lat[v.argmax(1)]; o = np.convolve(np.pad(np.median(np.lib.stride_tricks.sliding_window_view(np.pad(o, 4, 'edge'), 9), -1), 3, 'edge'), np.ones(7) / 7, 'valid'); o[0] *= 0.5; o[-1] *= 0.5; p = p + n * o[:, None]
        return p
    R = []; box = lambda p: any(-M - 40 < x < 2304 + 40 and -M - 40 < z < 2304 + 40 for x, z in p)
    # pieces that go on from one another become one road
    def join(L):
        L = [list(map(tuple, p)) for p in L]; n = {}
        for p in L:
            for e in (p[0], p[-1]): n[e] = n.get(e, 0) + 1
        done = False
        while not done:
            done = True; ends = {}
            for i, p in enumerate(L):
                for e in (p[0], p[-1]):
                    if n[e] == 2 and e in ends and ends[e] != i:
                        a, b = L[ends[e]], L[i]; a = a if a[-1] == e else a[::-1]; b = b if b[0] == e else b[::-1]; j = ends[e]; L[j] = a + b[1:]; L.pop(i); done = False; break
                    ends[e] = i
                if not done: break
        return L
    kinds = {}
    for q in DLM['42003_ax_strassnachse']: kinds.setdefault(('road', {'7.0': 7.2, '11.0': 7.2, '6.5': 6.2, '6.0': 6.0, '5.0': 5.2, '4.5': 4.6}.get(q.get('brf_breite'), 4.4)), []).extend(q['geom'])
    for q in DLM['42008_ax_fahrwegachse']: kinds.setdefault(('track' if q['fkt_funkti'][:4] == '5211' else 'path', 3.1 if q['fkt_funkti'][:4] == '5211' else 2.5), []).extend(q['geom'])
    for (k, w), L in kinds.items(): R += [{'k': k, 'w': w, 'p': move(p, 1.0 if k != 'road' else 0.15).round(2).tolist()} for p in join(L) if box(p)]
    json.dump(R, open(os.path.join(OUT, 'ways.json'), 'w')); say('ways', len(R), {k: round(sum(np.hypot(*np.diff(np.array(r['p']), axis=0).T).sum() for r in R if r['k'] == k)) for k in ('road', 'track', 'path')}, 'm')
    im = Image.fromarray((A[512:4608, 512:4608] * 255).astype(np.uint8)); d = ImageDraw.Draw(im); [d.line([(x * 2, z * 2) for x, z in r['p']], fill={'road': (255, 60, 60), 'track': (255, 255, 0), 'path': (0, 255, 255)}[r['k']], width=1) for r in R]
    if os.path.exists(os.path.join(OUT, 'tops.npy')): [d.ellipse(((x - 1) * 2, (z - 1) * 2, (x + 1) * 2, (z + 1) * 2), outline=(255, 120, 255) if h > 5 else (120, 255, 120)) for x, z, h, w, q in np.load(os.path.join(OUT, 'tops.npy')) if 0 < x < 2048 and 0 < z < 2048]
    im.save(os.path.join(OUT, 'look_ways.png'))
W_ = json.load(open(os.path.join(OUT, 'ways.json'))) if os.path.exists(os.path.join(OUT, 'ways.json')) else []
def shade(az, el, reach=70):
    """where the photograph lies in the shade of trees and houses: az where the sun stood (degrees from north, clockwise), el how high"""
    dx, dz = np.sin(np.radians(az)), -np.cos(np.radians(az)); ta = np.tan(np.radians(el)); m = torch.zeros(N, N, dtype=torch.bool, device=DEV); g = torch.from_numpy(DEM).to(DEV); tt = torch.from_numpy(np.where(HOUSE, TOP, DEM + CAN).astype(np.float32)).to(DEV)
    for d in np.arange(1.0, reach, 1.0): m |= torch.roll(tt, (-int(round(dz * d)), -int(round(dx * d))), (0, 1)) > g + d * ta + 0.25
    return m.cpu().numpy()
# ================ the ground: the photograph without what stands on it and its shade, as light (not as a picture made to please)
if 'ground' in PARTS:
    A = lin(down(np.asarray(Image.open(os.path.join(RAW, 'now.png'))).astype(np.float32) / 255, 2)).astype(np.float32); lum = A.mean(-1)
    bad = grow_(((CAN > 0.9) | HOUSE).astype(np.float32), 1) | grow_(shade(*LOOK.get('photosun', [168, 38])).astype(np.float32), 1); field = polys(use('Ackerland'), N, 1.0, M); grass = polys(use('Grünland', 'Sportanlage', 'Unland'), N, 1.0, M); wood = polys(use('Wald', 'Gehölz'), N, 1.0, M); live = polys(use('Wohnbau', 'gemischter', 'Industrie', 'besonderer', 'Friedhof', 'Garten', 'Grünanlage'), N, 1.0, M)
    rd = {k: blur(lines([r['p'] for r in W_ if r['k'] == k], [r['w'] for r in W_ if r['k'] == k], N * 2, 2.0, M), 0.7) for k in ('road', 'track', 'path')}; rd = {k: down(v, 2) for k, v in rd.items()}; road = np.maximum(np.maximum(rd['road'], rd['track']), rd['path']); onroad = blur(road, 0.8) > 0.25
    # (the shade on a field takes the field's colours, that on a road the road's)
    C = np.where(onroad[..., None], spread(A, bad | ~onroad, (2, 4, 8, 16, 32)), spread(A, bad | onroad)); say('hidden', round(float(bad.mean()), 3))
    # how light: a meadow of the photograph is as light as grass is, stubble as straw
    g0 = LOOK.get('gain', 0.52); lu = C.mean(-1, keepdims=True); C = np.clip(lu + (C - lu) * LOOK.get('sat', 1.25), 0.002, 1) * np.array(LOOK.get('tint', [0.98, 1.0, 0.82])) * g0
    # under the trees: old leaves, needles, earth, their own shade
    un = blur((CAN > 1.5).astype(np.float32), 1.0)[..., None]; rng = np.random.default_rng(5); no = lambda q: (lambda v: v / v.std())(blur(rng.standard_normal((N, N)).astype(np.float32), q)); n1, n2, n3 = no(28), no(9), no(2.2)
    C = C * (1 - un * 0.85) + np.array([0.062, 0.05, 0.027]) * (1 + 0.18 * n3[..., None]) * un * 0.85
    # the roads: tar (grey) where the photograph has it dark, gravel and concrete where it has it light; their verges green
    tar = np.clip(rd['road'] * 1.15, 0, 1)[..., None]; q = C.mean(-1, keepdims=True); C = C * (1 - tar) + np.clip(q * np.array([1.0, 0.985, 0.94]), 0.055, 0.17) * tar
    C = np.clip(C * (1 + 0.035 * n3[..., None]), 0.004, 0.75); Image.fromarray((sc(C[M:-M, M:-M]) * 255).round().astype(np.uint8)).save(os.path.join(OUT, 'albedo.png')); np.savez_compressed(os.path.join(OUT, 'wide.npz'), C=C.astype(np.float16))
    # what grows, how high (m): stubble; maize and beet where a field is dark green; meadows, some of them mown
    r_ = blur(C[..., 0], 3); g_ = blur(C[..., 1], 3); l_ = (r_ + g_) / 2; green = g_ / np.maximum(r_, 1e-4); lab = n_(F.avg_pool2d(t_((green > 1.18).astype(np.float32)), 9, 1, 4)); base = np.median(l_[grass & ~bad]); dark = (l_ < base * 1.02) & (lab > 0.6)
    tall = np.where(field, np.where(dark, 1.05, np.where(green > 1.12, 0.3, 0.17)), np.where(live, 0.07, 0.17 + 0.1 * np.clip(n1 * 0.6 + n2 * 0.5, -1, 1.4))); strm = lines([p for q in DLM['44004_ax_gewssrachse'] for p in q['geom']], [5.0] * 999, N, 1.0, M); tall = np.where(strm > 0, 0.55, tall); tall = np.where(CAN > 1.5, np.where(den_ := (n_(F.avg_pool2d(t_((CAN > 2).astype(np.float32)), 31, 1, 15)) > 0.75), 0.12, 0.38), tall)
    tall = np.where(blur(np.maximum(rd['road'], rd['track']), 1.0) > 0.3, 0.0, np.where(blur(rd['path'], 1.0) > 0.35, 0.05, tall)); hard = polys(use('Lagerfläche', 'Parkplatz'), N, 1.0, M) | (live & (green < 1.04)); tall = np.where(hard, 0, tall)
    # maize stands in whole fields: a field is dark or it is not
    for q in USE['Nutzung']:
        if q.get('bez') != 'Ackerland': continue
        m = polys([q['rings'][0]], N, 1.0, M) & ~onroad & (CAN < 1); k = m.sum()
        if k > 400: f = dark[m].mean(); tall[m & (tall > 0.2)] = 1.05 if f > 0.6 else np.minimum(tall[m & (tall > 0.2)], 0.42)
    tall[grow_(HOUSE.astype(np.float32), 1)] = 0
    grow = tall[M:-M, M:-M][1::2, 1::2]; paved = down(np.clip(np.maximum(np.maximum(rd['road'], rd['track'] * 0.9), rd['path'] * 0.55) * 1.1, 0, 1)[M:-M, M:-M], 2); soil = down((np.clip(hard * 0.8, 0, 1) * (1 - np.clip(road, 0, 1)))[M:-M, M:-M], 2); np.savez_compressed(os.path.join(OUT, 'land.npz'), grow=grow.astype(np.float32), paved=paved.astype(np.float32), soil=soil.astype(np.float32))
    say('ground', C.mean((0, 1)).round(3), 'meadow', np.median(C[grass & ~bad], 0).round(3), 'stubble', np.median(C[field & ~bad & (green < 1.05)], 0).round(3), 'maize', round(float((grow > 0.8).mean()), 3)); json.dump([], open(os.path.join(OUT, 'holes.json'), 'w'))
    Image.fromarray((sc(C[M:-M, M:-M]) * 255).astype(np.uint8)).resize((1400, 1400), Image.LANCZOS).save(os.path.join(OUT, 'look_ground.png')); Image.fromarray((np.clip(grow, 0, 1.2) / 1.2 * 255).astype(np.uint8)).save(os.path.join(OUT, 'look_grow.png'))
# ================ the heights: every 2 m in the box, every 32 m beyond (woods beyond stand up as high as they are)
P_ = os.path.join(OUT, 'p'); IX = os.path.join(P_, 'index.json'); idx = json.load(open(IX)) if os.path.exists(IX) else {}
def put(n, a): a = np.ascontiguousarray(a, np.float32); a.tofile(os.path.join(P_, n + '.bin')); idx[n] = {'w': a.shape[1], 'h': a.shape[0], 'c': 1 if a.ndim == 2 else a.shape[2]}; json.dump(idx, open(IX, 'w'))
def bil(a, x, y): x = np.clip(x, 0, a.shape[1] - 1.001); y = np.clip(y, 0, a.shape[0] - 1.001); i, j = x.astype(int), y.astype(int); u, v = x - i, y - j; return (a[j, i] * (1 - u) + a[j, i + 1] * u) * (1 - v) + (a[j + 1, i] * (1 - u) + a[j + 1, i + 1] * u) * v
def lies(X, Z, m0, m1): e = np.maximum(np.maximum(-X, X - 2048), np.maximum(-Z, Z - 2048)); w = np.clip((e - m0) / (m1 - m0), 0, 1); return w * w * (3 - 2 * w)
if 'heights' in PARTS:
    D = blur(DEM, 1.1); gx, gz = np.meshgrid(np.arange(1024) * 2.0, np.arange(1024) * 2.0); G = bil(D, gx + M - 0.5, gz + M - 0.5); f = fill(np.load(os.path.join(RAW, 'far.npy'))); ft = np.load(os.path.join(RAW, 'fartop.npy')); can = blur(np.where(ft < -100, 0, np.clip(ft - f, 0, 30)), 0.9)
    fx, fz = np.meshgrid(np.arange(512) * 32.0 - 7168, np.arange(512) * 32.0 - 7168); at_ = lambda a: bil(blur(a, 0.8), (fx + 7168) / 16 - 0.5, (fz + 7168) / 16 - 0.5); FG = at_(f); near = (fx > -M + 8) & (fx < 2296) & (fz > -M + 8) & (fz < 2296); FG[near] = bil(blur(DEM, 4), fx[near] + M - 0.5, fz[near] + M - 0.5); FG = FG + np.clip(at_(can) - 4, 0, 30) * lies(fx, fz, 210, 330)
    # the bed of a stream: as deep as the survey has it, its floor even
    e = np.minimum(np.minimum(gx, gz), np.minimum(2046 - gx, 2046 - gz)); w = np.clip(e / 28, 0, 1); w = w * w * (3 - 2 * w); G = G * w + bil(FG, (gx + 7168) / 32, (gz + 7168) / 32) * (1 - w); put('height', G); put('farheight', FG); say('heights', G.min().round(1), G.max().round(1), 'beyond', FG.min().round(1), FG.max().round(1))
    gy, gx_ = np.gradient(G, 2.0); Image.fromarray((np.clip((0.55 - gx_ * 2.2 - gy * 2.2) / 1.1, 0, 1) * 255).astype(np.uint8)).save(os.path.join(OUT, 'look_height.png'))
# ================ the land beyond: 1536 x 1536 every 8 m from -5120 m, as light; where the surface model has woods they are dark (src/shade.js lets trees grow there)
if 'far' in PARTS:
    a = lin(np.asarray(Image.open(os.path.join(RAW, 'nowfar.png'))).astype(np.float32) / 255).astype(np.float32); m = np.load(os.path.join(RAW, 'mid.npy')); mt = np.load(os.path.join(RAW, 'midtop.npy')); void = m < -100; c = np.where(void, 0, np.clip(mt - m, 0, 40)); wood = blur((c > 3.5).astype(np.float32), 0.5); town = np.zeros_like(wood)
    a = down(a, 2); white = void | (a.min(-1) > 0.93); L = spread(a, (wood > 0.15) | white, (1, 2, 4, 8, 16, 32, 64)); lu = L.mean(-1, keepdims=True); C = np.clip(lu + (L - lu) * LOOK.get('sat', 1.25), 0.002, 1) * np.array(LOOK.get('tint', [0.98, 1.0, 0.82])) * LOOK.get('gain', 0.52)
    rng = np.random.default_rng(11); n = blur(rng.standard_normal(wood.shape).astype(np.float32), 6); n = n / n.std(); w = np.clip(np.where(white & ~void, 0, wood) * 1.15, 0, 1)[..., None]; lw = np.clip(a.mean(-1, keepdims=True) / 0.045, 0.6, 1.5); C = C * (1 - w) + np.array([0.03, 0.043, 0.019]) * (0.55 + 0.4 * lw + 0.05 * n[..., None]) * w
    wide = np.load(os.path.join(OUT, 'wide.npz'))['C'].astype(np.float32); hi = blur((CAN > 3).astype(np.float32), 1.0)[..., None]; wide = wide * (1 - hi * 0.9) + np.array([0.03, 0.043, 0.019]) * hi * 0.9; wide = down(wide, 8); i0 = (5120 - 256) // 8; e = np.minimum(np.minimum(*np.mgrid[0:320, 0:320]), np.minimum(319 - np.mgrid[0:320, 0:320][0], 319 - np.mgrid[0:320, 0:320][1])); k = np.clip(e / 12, 0, 1)[..., None]; q = np.s_[i0:i0 + 320, i0:i0 + 320]; C[q] = C[q] * (1 - k) + wide * k; wood[q] = wood[q] * (1 - k[..., 0]) + down(hi[..., 0], 8) * k[..., 0]
    # (M_TALL of src/shade.js: woods are where the green is below 64)
    r = root(C); r[..., 1] = np.where(wood > 0.45, np.minimum(r[..., 1], 60), np.maximum(r[..., 1], 68)); C = (r / 255) ** 2; put('farcol', r); Image.fromarray((sc(np.clip(C, 0, 1)) * 255).astype(np.uint8)).save(os.path.join(OUT, 'look_far.png')); say('far', C.mean((0, 1)).round(3), 'woods', round(float((wood > .5).mean()), 3), 'green below the line of woods', round(float((root(C)[..., 1] < 64).mean()), 3))
# ================ the trees: what kind, how large.  0 broad (oak, lime), 1 high (beech, ash, alder), 2 and 3 bushes, 4 small with a stem (fruit trees), 5 spruce
if 'kinds' in PARTS:
    T = np.load(os.path.join(OUT, 'tops.npy')); x, z, h, w, d3 = T.T; i, j = (x + M).astype(int), (z + M).astype(int); rng = np.random.default_rng(7); A = down(np.asarray(Image.open(os.path.join(RAW, 'now.png'))).astype(np.float32) / 255, 2); bg = blur(A[..., 2], 3.5) / np.maximum(blur(A[..., 1], 3.5), 1e-3); nd = polys(use('Wald Nadelholz'), N, 1.0, M)[j, i]; mi = polys(use('Laub- und Nadelholz'), N, 1.0, M)[j, i]; orch = polys(use('Obst', 'Streuobst'), N, 1.0, M)[j, i]; live = polys(use('Wohnbau', 'gemischter', 'Garten'), N, 1.0, M)[j, i]
    near = blur(HOUSE.astype(np.float32), 1.4)[j, i] > 0.12; wet = grow_(lines([p for q in DLM['44004_ax_gewssrachse'] for p in q['geom']], [8.0] * 999, N, 1.0, M), 8)[j, i]; R = []; n = blur(rng.standard_normal((N, N)).astype(np.float32), 14); n = (n / n.std())[j, i]
    for k in range(len(T)):
        q = rng.random(4); spruce = q[0] < (0.88 if nd[k] else np.clip(0.38 + 0.45 * n[k] + 4.0 * (bg[j[k], i[k]] - 0.87), 0.02, 0.9) if mi[k] else 0.05 if w[k] else 0.10 if live[k] and h[k] > 6 else 0.0)
        if near[k] and h[k] < 7: continue
        if h[k] < (5.2 if orch[k] or live[k] else 3.6): kd = 4 if (orch[k] or (live[k] and q[1] < 0.5)) and h[k] > 2.4 else 2 if q[1] < 0.6 else 3; hh = h[k] * (1.02 + 0.1 * q[2]); hw = np.clip(hh * (0.42 if kd == 4 else 0.62), 0.9, 2.6)
        elif spruce: kd = 5; hh = h[k] * 1.03; hw = np.clip(0.9 + 0.105 * hh, 1.2, 4.0)
        else: kd = (1 if q[1] < (0.8 if w[k] or wet[k] else 0.45) else 0); hh = h[k] * 1.03; hw = 1.0 + (0.155 if kd == 1 else 0.24) * hh; hw = np.clip(hw, 0.52 * d3[k], 1.25 * d3[k] + 0.6); hw = np.clip(hw, 1.3, 7.5)
        R.append((x[k], z[k], kd, hw, hh))
    R = np.array(R, np.float32); np.save(os.path.join(OUT, 'trees.npy'), R); say('kinds', np.bincount(R[:, 2].astype(int)), 'heights', [np.percentile(R[R[:, 2] == k, 4], [10, 50, 90]).round(1).tolist() for k in range(6) if (R[:, 2] == k).any()], 'widths', [np.percentile(R[R[:, 2] == k, 3], [10, 50, 90]).round(1).tolist() for k in range(6) if (R[:, 2] == k).any()])
if 'planes' in PARTS:
    put('albedo', root(lin(np.asarray(Image.open(os.path.join(OUT, 'albedo.png'))).astype(np.float32) / 255))); L = np.load(os.path.join(OUT, 'land.npz')); put('paved', L['paved'] * 255); put('soil', L['soil'] * 255); put('grow', L['grow'] * 200)
    json.dump([[r['w'], r['p']] for r in W_ if r['k'] != 'path' or sum(np.hypot(*np.diff(np.array(r['p']), axis=0).T)) > 120], open(os.path.join(OUT, 'roads.json'), 'w')); say('planes')
# ================ what bake/dorf.mjs wants to know of the houses: the colour of every roof in the photograph (as light); of the masts: how high
if 'houses' in PARTS or len(sys.argv) < 3:
    B = json.load(open(os.path.join(RAW, 'lod2.json'), encoding='utf8')); A = lin(np.asarray(Image.open(os.path.join(RAW, 'now.png'))).astype(np.float32) / 255); R = {}
    for q in B:
        im = Image.new('L', (1, 1)); P = [r for r in q['roof'] if len(r) > 2]
        if not P: continue
        v = np.concatenate([np.array(r)[:, :2] for r in P]); x0, z0 = np.floor(v.min(0)) - 1; w, h = (np.ceil(v.max(0)) - np.floor(v.min(0)) + 2).astype(int); im = Image.new('L', (w * 2, h * 2)); d = ImageDraw.Draw(im); [d.polygon([((x - x0) * 2, (z - z0) * 2) for x, z, y in r], fill=255) for r in P]; m = np.asarray(im) > 0; i, j = int((x0 + M) * 2), int((z0 + M) * 2)
        if i < 0 or j < 0 or i + w * 2 > 5120 or j + h * 2 > 5120: continue
        c = A[j:j + h * 2, i:i + w * 2][m]
        if len(c): R[q['id']] = np.median(c, 0).round(4).tolist()
    ms = [[round(x, 2), round(z, 2), round(float((TOP - DEM)[int(z + M) - 9:int(z + M) + 10, int(x + M) - 9:int(x + M) + 10].max()), 1)] for x, z in masts if -M + 10 < x < 2294 and -M + 10 < z < 2294]; json.dump({'roofs': R, 'masts': ms}, open(os.path.join(OUT, 'houses.json'), 'w')); say('roofs', len(R), 'masts', ms)
