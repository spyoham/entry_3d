# More ground to fight over: the survey's land is flatter than a battle likes it. Ridges and hollows, sunken lanes, banks under the hedges, dry washes, larger shell holes; the roads cut through what is higher and run on a bank over what is lower, houses stand on a level place.
#   py -3 -X utf8 bake/relief.py rauray [--fresh] [--look]     after bake/land.py (landde.py, mojave.py), before village.mjs (dorf.mjs, desert.mjs)
# in: out/<map>/p/height.bin as the survey has it (kept as height0.bin; --fresh: the land was made anew, keep it again), world.json (where the houses are), roads.json, maps/<map>.json "relief"
# out: p/height.bin, p/albedo.bin, p/soil.bin, p/grow.bin; look_relief.png
#   relief: { "scale": how much steeper what is there already is (waves of 60 .. 600 m), "humps": [height, m from one to the next], "lines": [[what, height, half its width, [[x, z] ...]] ...], "hills": [[x, z, radius, height] ...], "lane": [roads up to this wide, sunk by], "bank": how high the banks under the hedges are, "holes": [how many, x, z, how far round] }
#   what: "ridge" (below 0: a hollow), "wash" (a dry bed with a flat floor, its banks as steep as a tank can climb); "rills": how deep the water has cut into the slopes, waves of 170, 85, 42 m
#   and the map's "dug": places dug for a tank [x, z, heading, height of the wall] (tools/dig.py)
import json, os, sys, numpy as np, torch
HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); MAP = sys.argv[1]; O = os.path.join(HERE, 'out', MAP); P = os.path.join(O, 'p'); CFG = json.load(open(os.path.join(HERE, 'maps', MAP + '.json'), encoding='utf8')); R = CFG['relief']; N = 1024; FRESH = '--fresh' in sys.argv; DEV = 'cuda' if torch.cuda.is_available() else 'cpu'
def plane(n, c=1, w=N):
    """a picture as the survey's land had it (kept beside it the first time)"""
    a, b = os.path.join(P, n + '.bin'), os.path.join(P, n + '0.bin')
    if FRESH or not os.path.exists(b): open(b, 'wb').write(open(a, 'rb').read())
    v = np.fromfile(b, np.float32); return v.reshape(w, w) if c == 1 else v.reshape(w, w, c)
def blur(a, s):
    r = int(3 * s + 1); k = np.exp(-np.arange(-r, r + 1) ** 2 / (2 * s * s)); k /= k.sum(); f = np.fft.rfft(np.pad(a, ((0, 0), (r, r)), 'edge'), axis=1); n = a.shape[1] + 2 * r; K = np.fft.rfft(np.roll(np.pad(k, (0, n - len(k))), -r)); b = np.fft.irfft(f * K, n, axis=1)[:, r:-r]
    f = np.fft.rfft(np.pad(b, ((r, r), (0, 0)), 'edge'), axis=0); n = a.shape[0] + 2 * r; K = np.fft.rfft(np.roll(np.pad(k, (0, n - len(k))), -r)); return np.fft.irfft(f * K[:, None], n, axis=0)[r:-r]
rng = np.random.default_rng(R.get('seed', 3)); noise = lambda s: (lambda v: v / v.std())(blur(rng.standard_normal((N, N)), s / 2)); smooth = lambda t: (lambda q: q * q * (3 - 2 * q))(np.clip(t, 0, 1))
Z, X = np.mgrid[0:N, 0:N] * 2.0; H0 = plane('height').astype(float); edge = np.minimum(np.minimum(X, Z), np.minimum(2046 - X, 2046 - Z)); rim = smooth((edge - 24) / 150)
# ---- what is there already, steeper
b1, b2 = blur(H0, 14), blur(H0, 130); A = (b1 - b2) * (R.get('scale', 1) - 1)
# ---- lines: how far from them (their way bent a little by chance), how far along
W1, W2, W3, W4, W5 = noise(95), noise(95), noise(85), noise(26), noise(11); BX, BZ = X + W1 * 30 + W4 * 5, Z + W2 * 30 + W4[::-1] * 5; CX, CZ = X + W1 * 12 + W4 * 11 + W5 * 4, Z + W2 * 12 + W4[::-1] * 11 + W5[::-1] * 4
def along(p, x, z):
    best = np.full(x.shape, 1e9); s = np.zeros(x.shape); l = 0; p = np.array(p, float); T = np.hypot(*np.diff(p, axis=0).T).sum()
    for a, b in zip(p[:-1], p[1:]): d = b - a; q = np.hypot(*d); t = np.clip(((x - a[0]) * d[0] + (z - a[1]) * d[1]) / (q * q), 0, 1); e = np.hypot(x - a[0] - d[0] * t, z - a[1] - d[1] * t); m = e < best; best = np.where(m, e, best); s = np.where(m, l + t * q, s); l += q
    return best, s / T
wash = np.zeros((N, N)); floor = np.zeros((N, N))
for what, h, w, p in R.get('lines', []):
    d, t = along(p, BX, BZ) if what == 'ridge' else along(p, CX, CZ); ends = smooth(np.minimum(t, 1 - t) * 6 + 0.12)
    if what == 'ridge': A += h * (1 + 0.42 * np.clip(W3, -1.7, 1.7)) * ends / np.cosh(d / w * 1.25) ** 2
    else:
        # (its floor flat, now wider, now narrower; the banks rise by one in two)
        f = w * np.clip(1 + 0.5 * W3 + 0.3 * W4, 0.4, 2.4); q = smooth((f + h * 2.3 - d) / (h * 2.3)); wash = np.maximum(wash, h * np.clip(1 + 0.16 * W3, 0.6, 1.3) * q * np.minimum(1, ends * 1.3) + 1.1 * ends * smooth(1.2 - d / (w * 4.5))); floor = np.maximum(floor, smooth((f - d) / 4 + 0.5))
for x, z, r, h in R.get('hills', []): d = np.hypot(BX - x, BZ - z) / r; A += h * (1 + 0.15 * W4) * np.exp(-(d / 0.72) ** 2 * (1 + 0.25 * np.sin(np.arctan2(Z - z, X - x) * 3 + x)))
if 'humps' in R: h, w = R['humps']; n = noise(w / 3.2); A += h * n * smooth(1.15 - np.abs(W3) * 0.35)
# ---- what the water has cut into the slopes: stripes that run down them, in cells that overlap, the finer ones down the sides of the coarser ones
def rills(H, deep):
    t = lambda a: torch.from_numpy(np.ascontiguousarray(a, np.float32)).to(DEV); B = blur(H, 11); gz, gx = [t(a) for a in np.gradient(B, 2.0)]; x, z = t(X), t(Z); out = torch.zeros_like(x); dhx, dhz = torch.zeros_like(x), torch.zeros_like(x)
    for L, a in zip((170.0, 85.0, 42.0), deep):
        sx, sz = gx + dhx * 0.9, gz + dhz * 0.9; s = torch.sqrt(sx * sx + sz * sz) + 1e-6; k = torch.clamp(s / 0.045, 0, 1); ux, uz = -sz / s * k, sx / s * k; px, pz = x / L + 7.3, z / L + 3.1; ix, iz = torch.floor(px), torch.floor(pz); v = torch.zeros_like(x); dv = torch.zeros_like(x); w_ = torch.zeros_like(x)
        for i in range(-1, 3):
            for j in range(-1, 3):
                cx, cz = ix + i, iz + j; h = torch.sin(cx * 127.1 + cz * 311.7 + L) * 43758.5453; h1 = h - torch.floor(h); h = torch.sin(cx * 269.5 + cz * 183.3 + L) * 43758.5453; h2 = h - torch.floor(h); ex, ez = px - cx - h1 * 0.6, pz - cz - h2 * 0.6; d = ex * ex + ez * ez; w = torch.exp(-d * 2); m = (ex * ux + ez * uz) * 6.2832; v += torch.cos(m) * w; dv -= torch.sin(m) * w; w_ += w
        v, dv = v / w_, dv / w_; out += a * k * v; dhx += a * k * dv * ux * 6.2832 / L; dhz += a * k * dv * uz * 6.2832 / L
    return out.cpu().numpy().astype(float)
if 'rills' in R: A += rills(H0 + A, R['rills'])
A -= wash; A *= rim
# ---- the houses: what has been added is level under each
B = json.load(open(os.path.join(O, 'world.json'), encoding='utf8'))['blocks']; num, den = np.zeros((N, N)), np.zeros((N, N)); under = np.zeros((N, N), bool); HOUSES = []
for b in B:
    x, z, l, q, a, t = b[0] / 100, b[1] / 100, b[2] / 100, b[3] / 100, np.radians(b[4] / 10), b[5] / 10
    if q < 1.5: continue
    k = l + q + 14; i0, i1, j0, j1 = int(max(0, (x - k) / 2)), int(min(N, (x + k) / 2 + 2)), int(max(0, (z - k) / 2)), int(min(N, (z + k) / 2 + 2)); s = np.s_[j0:j1, i0:i1]; u = np.abs((X[s] - x) * np.cos(a) + (Z[s] - z) * np.sin(a)) - l; v = np.abs((Z[s] - z) * np.cos(a) - (X[s] - x) * np.sin(a)) - q; d = np.hypot(np.maximum(u, 0), np.maximum(v, 0))
    if d.size == 0: continue
    w = 30 * np.clip(1 - d / 11, 0, 1) ** 3; den[s] += w; under[s] |= d < 3; HOUSES.append((s, d < max(1.5, d.min() + 0.5), w))
# (where many stand together only the long waves of it are left)
town = smooth(blur(under.astype(float), 13) * 5 - 0.15); A = A * (1 - town) + blur(A, 20) * town; num[:] = 0
for s, m, w in HOUSES: num[s] += w * (A[s][m].mean() if m.any() else 0)
A = (A + num) / (1 + den); G = H0 + A
# ---- the roads: level across, their ups and downs rounded off; the small ones sunk between banks
RD = json.load(open(os.path.join(O, 'roads.json'))); LANE = R.get('lane', [0, 0]); rn, rd_, near = np.zeros((N, N)), np.zeros((N, N)), np.full((N, N), 99.0)
samp = lambda a, x, z: (lambda i, j, u, v: (a[j, i] * (1 - u) + a[j, i + 1] * u) * (1 - v) + (a[j + 1, i] * (1 - u) + a[j + 1, i + 1] * u) * v)(np.clip((x / 2).astype(int), 0, N - 2), np.clip((z / 2).astype(int), 0, N - 2), np.clip(x / 2, 0, N - 1.001) % 1, np.clip(z / 2, 0, N - 1.001) % 1)
if R.get('roads', 1):
    for w, p in sorted(RD, key=lambda q: q[0]):
        p = np.array(p, float); l = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p, axis=0).T))])
        if l[-1] < 8: continue
        t = np.linspace(0, l[-1], int(l[-1] / 2) + 2); x, z = np.interp(t, l, p[:, 0]), np.interp(t, l, p[:, 1]); h = samp(G, x, z); K = np.exp(-np.arange(-21, 22) ** 2 / (2 * 7.0 ** 2)); K /= K.sum(); h = np.convolve(np.pad(h, 21, 'edge'), K, 'valid'); h = 0.15 * samp(G, x, z) + 0.85 * h; s = LANE[1] if w <= LANE[0] else 0
        # (sunk less at its ends, where it meets others, and here and there not at all: there a tank gets in and out)
        if s: o = np.sin(t / 31 + x[0]) + 0.6 * np.sin(t / 13.7 + z[0]); s = s * smooth(np.minimum(t, t[-1] - t) / 30) * smooth(1.25 - 0.9 * np.maximum(0, o - 0.55)); h = h - s * (1 - 0.8 * (samp(under.astype(float), x, z) > 0))
        for a, b, c in zip(x, z, h):
            if not (0 <= a < 2046 and 0 <= b < 2046): continue
            i0, i1, j0, j1 = int(max(0, (a - w / 2 - 8) / 2)), int(min(N, (a + w / 2 + 8) / 2 + 1)), int(max(0, (b - w / 2 - 8) / 2)), int(min(N, (b + w / 2 + 8) / 2 + 1)); q = np.s_[j0:j1, i0:i1]; d = np.hypot(X[q] - a, Z[q] - b); e = np.exp(-(d / 2.2) ** 2) + 1e-7; rn[q] += e * c; rd_[q] += e; near[q] = np.minimum(near[q], d - w / 2)
m = smooth(1 - (near - 0.6) / 5.4) * (rd_ > 0) * smooth((edge - 8) / 40); G = G * (1 - m) + np.where(rd_ > 0, rn / np.maximum(rd_, 1e-9), 0) * m
# ---- banks under the hedges: where trees stand close together in a line
bank = np.zeros((N, N))
if R.get('bank'):
    T = np.load(os.path.join(O, 'trees.npy')); c = np.zeros((N, N)); q = np.round(T[:, :2] / 2).astype(int); ok = ((q >= 0) & (q < N)).all(1); np.add.at(c, (q[ok, 1], q[ok, 0]), 1.0); line = blur(c, 1.5); wide = blur((line > 0.03).astype(float), 7); bank = np.clip(line * 9 - 0.15, 0, 1) * smooth((0.42 - wide) * 5); bank = blur(bank, 0.8) * (1 - m) * (1 - blur(under.astype(float), 2)) * rim; G += bank * R['bank']
# ---- places dug for a tank: level inside, a wall of its earth before it and round to both sides, open behind
for x, z, a, *k in CFG.get('dug', []):
    k = k[0] if k else 1.25; r = np.hypot(X - x, Z - z); t = np.abs((np.degrees(np.arctan2(X - x, Z - z)) - a + 540) % 360 - 180); f = np.clip((9 - r) / 5, 0, 1); G += (G[int(z / 2), int(x / 2)] - 0.15 - G) * f * 0.8; G += k * np.exp(-((r - 8.6) / 1.9) ** 2) * np.clip((100 - t) / 30, 0, 1)
# ---- shell holes, some large enough for a tank to stand in up to its turret
f_ = CFG['fight']; holes = []; sore = np.zeros((N, N))
for n, cx, cz, far in R.get('holes', []):
    k = 0
    while k < n:
        a, r = rng.random() * 6.283, far * np.sqrt(rng.random()); x, z, q = cx + np.cos(a) * r, cz + np.sin(a) * r, float(np.clip(rng.lognormal(0.95, 0.42), 1.6, 6.5)); k += 1
        if not (60 < x < 1986 and 60 < z < 1986): continue
        i, j = int(x / 2), int(z / 2); s = np.s_[j - 9:j + 10, i - 9:i + 10]
        if under[s].any() or near[j, i] < q + 2 or bank[s].max() > 0.3 or any(np.hypot(x - p[0], z - p[1]) < 17 for p in CFG.get('dug', [])) or any(np.hypot(x - p[0], z - p[1]) < 14 for p in f_['spawn'][0] + f_['spawn'][1]): continue
        d = np.hypot(X[s] - x, Z[s] - z) / q; G[s] -= q * 0.34 * np.clip(1 - d * d, 0, 1) ** 2 - q * 0.05 * np.exp(-((d - 1.12) / 0.26) ** 2); sore[s] = np.maximum(sore[s], smooth((1.5 - d) * 1.6)); holes.append((x, z, q))
# ---- its colours: greener and darker in the hollows, drier on the crests; bare earth on steep banks, in washes and holes
slope = np.hypot(*np.gradient(G, 2.0)); s0 = np.hypot(*np.gradient(H0, 2.0)); low = np.clip((blur(G, 32) - G) / 5, -1, 1) - np.clip((blur(H0, 32) - H0) / 5, -1, 1); up2 = lambda a: np.kron(a, np.ones((2, 2))); dry = CFG['look'].get('dry', 0)
bare = np.clip(smooth((slope - np.maximum(s0, 0.16) - 0.14) * 5) * (1 - m * 0.5) * (1 - bank), 0, 1); bare = np.maximum(bare * 0.75, sore * 0.95); bare = np.clip(blur(bare, 0.5), 0, 1); C = plane('albedo', 3, 2048).astype(float); lin = (C / 255) ** 2; lw = blur(low, 2); tone = up2(lw)[..., None]; fine = up2(noise(3))[..., None]
if dry: lin = lin * (1 + tone * np.array([-0.05, -0.02, 0.03])) * (1 - up2(blur(floor * rim, 1))[..., None] * np.array([-0.10, -0.09, -0.06])); earth = np.array([0.40, 0.31, 0.215]) * lin.mean() / 0.31
else: lin = lin * (1 + np.clip(tone, -1, 1) * np.array([-0.20, 0.03, -0.10])); earth = np.array([0.150, 0.110, 0.070])
e = up2(bare)[..., None]; lin = lin * (1 - e) + earth * (1 + 0.12 * fine) * e; C = np.sqrt(np.clip(lin, 0, 1)) * 255
soil = plane('soil').astype(float); soil = np.maximum(soil, bare * 255 * 0.95); grow = plane('grow').astype(float); grow = grow * (1 - smooth(bare * 2.2)); G.astype(np.float32).tofile(os.path.join(P, 'height.bin')); C.astype(np.float32).tofile(os.path.join(P, 'albedo.bin')); soil.astype(np.float32).tofile(os.path.join(P, 'soil.bin')); grow.astype(np.float32).tofile(os.path.join(P, 'grow.bin'))
pc = lambda a: np.percentile(np.degrees(np.arctan(a)), [50, 90, 99, 99.9]).round(1).tolist(); print(MAP, 'heights', G.min().round(1), G.max().round(1), '(was', H0.min().round(1), H0.max().round(1), ') slopes', pc(slope), 'was', pc(s0), 'holes', len(holes))
if '--look' in sys.argv:
    # before and after, side by side: shade, contours every 2 m, houses, roads, what is seen from the point
    from PIL import Image, ImageDraw
    f = CFG['fight']; S = 760; k = S / 2048; out = Image.new('RGB', (S * 2 + 10, S)); lo, hi = np.percentile(G, [1, 99])
    for n, a in enumerate((H0, G)):
        gz, gx = np.gradient(a, 2.0); sh = np.clip(0.6 - (gx + gz) * 2.6, 0, 1); t = np.clip((a - lo) / (hi - lo), 0, 1); v = np.stack([0.35 + 0.6 * t, 0.5 + 0.35 * t, 0.35 + 0.25 * t], -1) * (0.3 + 0.7 * sh[..., None]); c = np.abs(a / 2 - np.round(a / 2)) * 2 / np.maximum(np.hypot(gx, gz), 0.006) / 2 < 0.45; v[c] *= 0.8
        im = Image.fromarray((np.clip(v, 0, 1) * 255).astype(np.uint8)).resize((S, S), Image.LANCZOS); g = ImageDraw.Draw(im)
        for w, p in RD: g.line([(x * k, z * k) for x, z in p], fill=(240, 228, 180), width=1)
        for b in B:
            if b[3] > 150: x, z, r = b[0] / 100 * k, b[1] / 100 * k, max(1.5, b[2] / 100 * k); g.ellipse((x - r, z - r, x + r, z + r), fill=(190, 40, 30))
        x, z, r = f['point']; g.ellipse(((x - r) * k, (z - r) * k, (x + r) * k, (z + r) * k), outline=(255, 255, 255), width=2)
        for i, c in enumerate(((70, 140, 255), (255, 80, 60))): [g.ellipse((q[0] * k - 3, q[1] * k - 3, q[0] * k + 3, q[1] * k + 3), fill=c) for q in f['spawn'][i]]
        out.paste(im, (n * (S + 10), 0))
    out.save(os.path.join(O, 'look_relief.jpg'), quality=86)
