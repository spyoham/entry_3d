# What lies where: weights of paved / sand / grass (2 m), trees (from the infrared picture, or measured heights), the corrected colours of the ground.
# -> out/<map>/surface.npz (w: 1024x1024x3), trees.npy (x, z, crown radius, green, height or 0), albedo.png (2048, 1 m), faralb.png (1536, 8 m)
# maps/<map>.json: ground: { warm, light, dry: from .. to of what is asphalt; green, bright (sand), dark, leaf (trees) ...; haze: [what black has become, what white has]; paint }
from common import *
import time; T0 = time.time(); from PIL import ImageDraw
g = {'warm': [0.035, 0.09], 'light': [.25, .36], 'dry': [.06, .16], 'green': [.02, .14], 'bright': [.42, .55], 'dark': [.27, .40], 'leaf': [.05, .16], 'haze': [[.10, .145, .175], [.90, .905, .895]], 'gamma': 1.08, 'colour': 1.0,
     'tint': [[1.02, 1, .97], [.93, .82, .64], [.95, .88, .70]], 'fartint': [.97, .89, .74], 'grey': .8, 'paint': 0, 'near': 13, **CFG.get('ground', {})}
naip = np.asarray(Image.open(os.path.join(OUT, 'naip.png'))).astype(np.float32) / 255
nir = np.asarray(Image.open(os.path.join(OUT, 'nir.png'))).astype(np.float32) / 255      # nir, red, green at 1 m
half = lambda a: (a[0::2, 0::2] + a[1::2, 0::2] + a[0::2, 1::2] + a[1::2, 1::2]) / 4
rgb1 = half(naip)
nd = (nir[..., 0] - nir[..., 1]) / (nir[..., 0] + nir[..., 1] + 0.05)
lum = rgb1.mean(-1); warm = rgb1[..., 0] - rgb1[..., 2]
tr = np.load(os.path.join(OUT, 'track.npz')); p = tr['p']; w = tr['w']
# distance to the track's middle line, by stamping
gx, gz = np.meshgrid(np.arange(1024) * 2 + 1.0, np.arange(1024) * 2 + 1.0)
dist = np.full((1024, 1024), 999.0, np.float32); R = 34
for x, z in p[::2]:
    i0, i1, j0, j1 = int(max(0, (x - R) // 2)), int(min(1024, (x + R) // 2 + 1)), int(max(0, (z - R) // 2)), int(min(1024, (z + R) // 2 + 1))
    d = np.hypot(gx[j0:j1, i0:i1] - x, gz[j0:j1, i0:i1] - z); dist[j0:j1, i0:i1] = np.minimum(dist[j0:j1, i0:i1], d)
s = lambda a, lo, hi: np.clip((a - lo) / (hi - lo), 0, 1); up = lambda a, q: s(a, q[0], q[1]); down = lambda a, q: 1 - s(a, q[0], q[1])
paved = down(warm, g['warm']) * up(lum, g['light']) * down(nd, g['dry'])
green = up(nd, g['green'])
# (what OpenStreetMap calls a road or a car park is paved, whatever colour it has; and paint: red, blue, white on the run-offs)
paint = np.zeros((2048, 2048), np.float32)
if CFG['finder'] == 'lines':
    road = Image.new('L', (2048, 2048)); D = ImageDraw.Draw(road); W_ = {'raceway': 11, 'primary': 8, 'secondary': 8, 'tertiary': 7, 'residential': 6, 'unclassified': 6, 'service': 5}
    for e in osm():
        t = e.get('tags', {}); P = [tuple(q) for q in e['p']]
        if t.get('highway') in W_ and t.get('surface', 'asphalt') in ('asphalt', 'concrete', 'paved'): D.line(P, fill=255, width=W_[t['highway']], joint='curve')
        if t.get('surface') in ('asphalt', 'concrete') and (t.get('amenity') == 'parking' or t.get('area') == 'yes') and len(P) > 2: D.polygon(P, fill=255)
    road = blur(np.asarray(road).astype(np.float32) / 255, 0.8); paved = np.maximum(paved, road * down(nd, [g['green'][0], g['green'][1] + .05]))
    r_, g_, b_ = rgb1[..., 0], rgb1[..., 1], rgb1[..., 2]; m = np.maximum.reduce([s(r_ - g_, .10, .17) * down(nd, [-.05, .12]) * s(r_ - b_, .05, .12), s(b_ - r_, .06, .12) * s(b_ - g_, .02, .06), s(lum, .74, .80) * (np.abs(r_ - b_) < .08)]) if g['paint'] else paint
    big = np.kron(dist, np.ones((2, 2), np.float32)); paint = m * (big < g['paint']); paved = np.maximum(paved, paint)
sand = (1 - paved) * (1 - green) * up(lum, g['bright'])
grass = np.clip(1 - paved - sand, 0, 1)
W = np.stack([paved, sand, grass], -1); W /= W.sum(-1, keepdims=True); W1 = np.stack([blur(W[..., k], 1.2) for k in range(3)], -1); W = half(W); W = np.stack([blur(W[..., k], 0.7) for k in range(3)], -1)
np.savez_compressed(os.path.join(OUT, 'surface.npz'), w=W.astype(np.float32), dist=dist)
Image.fromarray((W * 255).astype(np.uint8)).save(os.path.join(OUT, 'surface.png')); print(MAP, 'paved, sand, grass', W.mean((0, 1)).round(3), round(time.time() - T0, 1))
# ---- trees
near = lambda i, j: dist[np.clip(j // 2, 0, 1023), np.clip(i // 2, 0, 1023)]
H = np.load(os.path.join(OUT, 'geo.npz'))['up'] if MAP != 'laguna' else np.zeros((1, 1)); tall = H.shape[0] == 2048
if tall:
    # measured: the tops of what is green and higher than 2.5 m; the farther from the circuit, the fewer
    H = np.where(blur((nd > g['leaf'][0]).astype(np.float32), 1.0) > 0.5, H, 0); m = blur(H, 0.9); mx = m.copy()
    for dx in range(-2, 3):
        for dz in range(-2, 3): mx = np.maximum(mx, np.roll(np.roll(m, dx, 1), dz, 0))
    j, i = np.nonzero((m >= mx) & (m > 2.2)); hh = H[j, i] * 1.02; rad = np.clip(0.9 + hh * 0.13, 1.2, 4.2); q = np.column_stack([p[::4]]); far = np.full(len(i), 1e9)
    for a in range(0, len(i), 20000): far[a:a + 20000] = np.sqrt(((np.stack([i[a:a + 20000], j[a:a + 20000]], 1)[:, None] - q[None]) ** 2).sum(-1).min(1))
    gap = np.interp(far, [30, 150, 400, 900], g.get('gap', [0.62, 0.8, 1.35, 2.2])); order = np.argsort(-hh + far * 0.02); big = m; dark = np.clip(m / 4, 0, 1)
else:
    # dark and green; the crowns are the tops of a blurred mask
    dark = down(lum, g['dark']) * up(nd, g['leaf']); m = blur(dark, 1.6); big = m; mx = big.copy()
    for dx in range(-3, 4):
        for dz in range(-3, 4):
            if dx * dx + dz * dz <= 10: mx = np.maximum(mx, np.roll(np.roll(big, dx, 1), dz, 0))
    j, i = np.nonzero((big >= mx) & (big > 0.42)); rad = np.zeros(len(i)); area = {r: blur(dark, r / 1.6) for r in (2.0, 3.0, 4.2, 5.5)}
    for r, a in area.items(): rad = np.where(a[j, i] > 0.62, r, rad)
    rad = np.where(rad == 0, 1.6, rad); hh = np.zeros(len(i)); gap = np.full(len(i), 0.62); order = np.argsort(-big[j, i] - rad * 0.1)
    if 'gap' in g: q = p[::4]; far = np.concatenate([np.sqrt(((np.stack([i[a:a + 20000], j[a:a + 20000]], 1)[:, None] - q[None]) ** 2).sum(-1).min(1)) for a in range(0, len(i), 20000)]); gap = np.interp(far, [30, 150, 400, 900], g['gap'])
print('tops', len(i)); d2 = near(i, j); keep = []; grid = {}
for k in order:
    if d2[k] < g['near']: continue
    c = (int(i[k] // 16), int(j[k] // 16)); ok = True
    for a in range(-1, 2):
        for bb in range(-1, 2):
            for q in grid.get((c[0] + a, c[1] + bb), []):
                if ok and (i[q] - i[k]) ** 2 + (j[q] - j[k]) ** 2 < (gap[k] * (rad[q] + rad[k])) ** 2: ok = False
    if ok: keep.append(k); grid.setdefault(c, []).append(k)
keep = np.array(keep); trees = np.stack([i[keep] + 0.5, j[keep] + 0.5, rad[keep], nd[j[keep], i[keep]], hh[keep]], 1); np.save(os.path.join(OUT, 'trees.npy'), trees.astype(np.float32))
print('trees', len(trees), 'radius', np.percentile(trees[:, 2], [5, 50, 95]).round(1), 'height', np.percentile(trees[:, 4], [5, 50, 95]).round(1), round(time.time() - T0, 1))
# ---- colour: haze off, then light instead of screen values (sRGB kept for storing)
lo, hi = (np.array(v) for v in g['haze'])
def fix(a):
    a = np.clip((a - lo) / (hi - lo), 0, 1) ** g['gamma']; l = a.mean(-1, keepdims=True); return np.clip(l + (a - l) * g['colour'], 0, 1)
A = fix(rgb1)
# under the trees and in their shadow: the ground nearby, darker
sh = blur(np.clip(m * 1.6 if not tall else dark * 1.3, 0, 1), 1.0)[..., None]; far = np.stack([blur(A[..., k] * (1 - sh[..., 0]) + 1e-4, 7) / blur((1 - sh[..., 0]) + 1e-3, 7) for k in range(3)], -1)
G = A * (1 - 0.75 * sh) + far * 0.62 * 0.75 * sh
# (asphalt is grey: what colour the picture has there comes from cars and kerbs; gravel and grass get what the haze took from them)
lin = lambda a: np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4); scr = lambda a: np.where(a <= 0.0031308, a * 12.92, 1.055 * np.clip(a, 1e-9, 1) ** (1 / 2.4) - 0.055)
L = 0.92 * lin(np.clip(G, 0, 1)) ** 1.35; y = (L * [.3, .59, .11]).sum(-1, keepdims=True); pn = blur(paint, 0.6)[..., None]; k = g['grey'] * (1 - np.clip(pn * 1.4, 0, 1))
if CFG.get('kerbfree'): pass
paveC = y * g['tint'][0] * k + L * (1 - k); T = np.array(g['tint']); L = W1[..., :1] * paveC + W1[..., 1:2] * L * T[1] + W1[..., 2:] * L * T[2]
# (under firs it is needles and moss: the picture from the air has only their shade there)
if tall and 'forest' in g: f = (blur(dark, 2.0) * (1 - W1[..., 0]))[..., None] * 0.85; y = (L * [.3, .59, .11]).sum(-1, keepdims=True); y = np.clip(y / (blur(y[..., 0], 6)[..., None] + 1e-4), 0.6, 1.6); L = L * (1 - f) + np.array(g['forest']) * y * f
# (paving in the sun burns out in the photographs: concrete is a third of white, not two)
if 'knee' in g: v = g['knee']; y = (L * [.3, .59, .11]).sum(-1, keepdims=True); L = L * (1 - W1[..., :1] + W1[..., :1] * np.where(y > v * .5, v * (1 - .5 * np.exp(1 - 2 * y / v)) / np.maximum(y, 1e-3), 1))
# (on paving only real paint keeps its colour: a photograph's colours are noisy, and grey with green and purple stains is not what is there)
y = (L * [.3, .59, .11]).sum(-1, keepdims=True); sat = blur((L.max(-1) - L.min(-1)) / (y[..., 0] + 0.02), 0.8); keep_ = np.clip((sat - 0.4) / 0.35, 0, 1)[..., None]; L = L * (1 - W1[..., :1]) + W1[..., :1] * (y * np.array([1.0, 0.99, 0.96]) * (1 - keep_) + L * keep_)
# ---- the lines, kerbs and painted strips along the circuit are drawn by the game, sharp: here the ground beside them takes their place, or their
# colours would run out from under them (the picture's pixels are a metre wide, its colours two)
t = np.load(os.path.join(OUT, 'terrain.npz')); e = np.load(os.path.join(OUT, 'edges.npz')); P, R = t['p'], t['r']; n = len(P); eo = np.full((2048, 2048), 99.0, np.float32); wide = np.zeros((2048, 2048), np.float32); best = np.full((2048, 2048), 1e9, np.float32)
strip = {-1: np.maximum(np.where(e['kL'] > 0, 1.7, 0.3), e['tL'] % 20.48), 1: np.maximum(np.where(e['kR'] > 0, 1.7, 0.3), e['tR'] % 20.48)}; strip = {k: np.max([np.roll(v, q) for q in range(-2, 3)], 0) for k, v in strip.items()}
for i in range(n):
    x0, z0 = int(P[i, 0]) - 26, int(P[i, 1]) - 26; s = np.s_[max(0, z0):z0 + 53, max(0, x0):x0 + 53]; yy, xx = np.mgrid[s]; dx, dz = xx + .5 - P[i, 0], yy + .5 - P[i, 1]; q = dx * dx + dz * dz; m2 = q < best[s]; la = dx * R[i, 0] + dz * R[i, 1]; v = np.where(la > 0, la - e['eR'][i], -la - e['eL'][i]); best[s] = np.where(m2, q, best[s]); eo[s] = np.where(m2, v, eo[s]); wide[s] = np.where(m2, np.where(la > 0, strip[1][i], strip[-1][i]), wide[s])
inside = eo < -0.9; band_ = (~inside) & (eo < wide + 1.6) & (best < 26 ** 2)
def patch(L, bad, ok):
    out = L.copy(); have = ok.astype(np.float32)
    for s_ in (1.2, 2.5, 5, 10):
        w_ = blur(have, s_); f = np.stack([blur(L[..., k] * have, s_) for k in range(3)], -1) / np.maximum(w_, 1e-6)[..., None]; m_ = bad & (w_ > 0.03); out[m_] = f[m_]; bad = bad & ~m_
    return out
L = patch(L, band_, ~band_ & ~inside)
y = (L * [.3, .59, .11]).sum(-1, keepdims=True); L = np.where(inside[..., None], y, L); print('taken from beside the strips:', int(band_.sum()), 'm2', round(time.time() - T0, 1))
Image.fromarray((scr(np.clip(L, 0, 1)) * 255).round().astype(np.uint8)).save(os.path.join(OUT, 'albedo.png'))
F = half(np.asarray(Image.open(os.path.join(OUT, 'far.png'))).astype(np.float32) / 255); F = 0.92 * lin(fix(F)) ** 1.35 * g['fartint']; Image.fromarray((scr(F) * 255).round().astype(np.uint8)).save(os.path.join(OUT, 'faralb.png'))
print('light of the ground', L.mean((0, 1)).round(3), 'far', F.mean((0, 1)).round(3)); im = Image.fromarray((scr(np.clip(L, 0, 1)) * 255).astype(np.uint8)); d = ImageDraw.Draw(im)
for x, z, r, *_ in trees: d.ellipse((x - r, z - r, x + r, z + r), outline=(255, 0, 255))
sp = Image.fromarray((W * 255).astype(np.uint8)); v = Image.new('RGB', (2048, 1024)); v.paste(im.resize((1024, 1024)), (0, 0)); v.paste(sp, (1024, 0)); v.save(os.path.join(OUT, 'trees.png')); print('done', round(time.time() - T0, 1))
