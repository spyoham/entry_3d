# What lies along both edges of the asphalt, every 2 m, read off the aerial picture: the edge's own place, white concrete, red and white kerbs,
# the turquoise strips outside. -> out/edges.npz; out/strip.png to look at
from common import *
T = np.load(os.path.join(OUT, 'terrain.npz')); p, r, t, w, step = T['p'], T['r'], T['t'], T['w'], float(T['step']); n = len(p)
naip = np.asarray(Image.open(os.path.join(OUT, 'naip.png'))).astype(np.float32) / 255
lat = np.arange(-20, 20.01, 0.25); sub = 4
k = np.arange(n * sub) / sub; f = lambda v: np.stack([np.interp(k, np.arange(n + 1), np.append(v[:, c], v[0, c])) for c in range(2)], 1)
P, R = f(p), f(r)
C = bil(naip, P[:, None, 0] + R[:, None, 0] * lat, P[:, None, 1] + R[:, None, 1] * lat, 0.5)      # (n sub, lat, 3)
r_, g_, b_ = C[..., 0], C[..., 1], C[..., 2]; lum = C.mean(-1)
teal = np.clip(((g_ + b_) / 2 - r_ - 0.075) / 0.05, 0, 1); red = np.clip((r_ - g_ - 0.03) / 0.04, 0, 1) * (lum > 0.5); white = np.clip((lum - 0.70) / 0.05, 0, 1) * (np.abs(r_ - b_) < 0.10)
yel = np.clip((r_ - b_ - 0.24) / 0.05, 0, 1) * (lum > 0.5) * (r_ > 0.72)
S = np.concatenate([C[:, ::-1]]).transpose(1, 0, 2); 
def show(a, name):
    rows = []; m = 1802
    for q in range(0, n * sub, m): 
        x = a[:, q:q + m]; x = np.pad(x, ((0, 6), (0, m - x.shape[1]), (0, 0))); rows.append(x)
    Image.fromarray((np.concatenate(rows) * 255).astype(np.uint8)).save(os.path.join(OUT, name))
show(S, 'strip.png')
hw = w / 2; out = {}
for side, sg in (('L', -1), ('R', 1)):
    # (the lateral distance outward from the middle line)
    o = sg * lat; at = lambda a, lo, hi: None
    res = np.zeros((n, 6))
    for i in range(n):
        j0 = i * sub; rows = slice(max(0, j0 - 2), j0 + 3); H = hw[i]
        near = (o > H - 1.6) & (o < H + 1.6); wide = (o > H - 2.0) & (o < H + 9)
        wl = white[rows][:, near].mean(0); res[i, 0] = wl.sum() * 0.25; res[i, 1] = red[rows][:, near].max(1).mean(); res[i, 2] = yel[rows][:, near].max()
        tl = teal[rows][:, wide].mean(0); ow = o[wide]
        if tl.sum() * 0.25 > 0.5: a = np.sort(ow[tl > 0.5]); res[i, 3:5] = (a[0] - 0.12, a[-1] + 0.12) if len(a) > 1 else (0, 0)
    out[side] = res
    print(side, 'white > 0.8 m:', (res[:, 0] > 0.8).sum() * 2, 'm  red:', (res[:, 1] > 0.35).sum() * 2, 'm  yellow:', (res[:, 2] > 0.7).sum() * 2, 'm  teal:', (res[:, 3] > 0).sum() * 2, 'm')
np.savez(os.path.join(OUT, 'edges.npz'), **out)
# ---- the white lines: the brightest smooth path on each side
def path(score, jump=1, cost=0.02):
    n, m = score.shape; s2 = np.concatenate([score[-150:], score, score[:150]]); N = len(s2); D = np.zeros((N, m)); B = np.zeros((N, m), int); D[0] = s2[0]
    for i in range(1, N):
        c = np.stack([np.concatenate([np.full(max(0, d), -1e9), D[i - 1][max(0, -d):m - max(0, d)], np.full(max(0, -d), -1e9)]) - cost * abs(d) for d in range(-jump, jump + 1)])
        B[i] = c.argmax(0); D[i] = s2[i] + c.max(0)
    q = np.zeros(N, int); q[-1] = D[-1].argmax()
    for i in range(N - 1, 0, -1): q[i - 1] = q[i] - (B[i][q[i]] - jump)
    return q[150:150 + n]
pick = np.arange(n) * sub; lumS = np.stack([lum[(pick + d) % (n * sub)] for d in range(-2, 3)]).mean(0)
fine = np.arange(0, 12.01, 0.1); res = {}
for side, sg in (('L', -1), ('R', 1)):
    prof = np.stack([np.interp(sg * fine, lat, lumS[i]) for i in range(n)])
    ker = lambda a, m: np.stack([np.convolve(np.pad(x, m, 'edge'), np.ones(2 * m + 1) / (2 * m + 1), 'valid') for x in a])
    ridge = ker(prof, 1) - ker(prof, 9); inside = ker(prof, 4)
    sc = ridge * 6 - 0.012 * np.abs(fine[None] - w[:, None] / 2)
    sc[:, (fine < 4.2) | (fine > 9.2)] = -1; q = path(sc, 1, 0.01); e = smooth_closed(fine[q], 2.0); res[side] = e
    print(side, 'edge', np.percentile(e, [0, 5, 50, 95, 100]).round(2))
eL, eR = res['L'], res['R']
# ---- the racing groove: the darkest smooth path inside
D = np.stack([np.interp(np.arange(-8, 8.01, 0.25), lat, x) for x in lumS]); la2 = np.arange(-8, 8.01, 0.25)
Db = np.stack([np.convolve(np.pad(x, 4, 'edge'), np.ones(9) / 9, 'valid') for x in D]); Db = np.stack([smooth_closed(Db[:, c], 4) for c in range(Db.shape[1])], 1)
for i in range(n): Db[i, (la2 < -eL[i] + 1.3) | (la2 > eR[i] - 1.3)] = 9
base = np.array([np.median(x[x < 5]) for x in Db]); sc = -(Db - base[:, None]) * 8; sc[Db > 5] = -50
groove = la2[path(sc, 1, 0.12)]; groove = smooth_closed(groove, 4)
# ---- kerbs
kinds = {}
for side, sg, e in (('L', -1, eL), ('R', 1, eR)):
    o = sg * lat; K = np.zeros((n, 4))
    for i in range(n):
        rows = np.arange(i * sub - 4, i * sub + 5) % (n * sub); band = (o > e[i] - 0.35) & (o < e[i] + 1.3)
        K[i, 0] = red[rows][:, band].max(1).mean(); K[i, 1] = (np.clip((lum[rows][:, band] - 0.66) / 0.06, 0, 1).mean(0)).sum() * 0.25; K[i, 2] = yel[rows][:, (o > e[i]) & (o < e[i] + 2.2)].max(1).mean()
        wide = (o > e[i] - 0.3) & (o < e[i] + 8); tl = teal[rows][:, wide].mean(0); a = np.sort(o[wide][tl > 0.45])
        if len(a) >= 2: K[i, 3] = a[-1] + 0.12 - e[i]
    med = lambda v, m: np.median(np.stack([np.roll(v, d) for d in range(-m, m + 1)]), 0)
    rd = med((K[:, 0] > 0.22).astype(float), 4); wh = med((K[:, 1] > 0.42).astype(float), 3); yl = med((K[:, 2] > 0.45).astype(float), 1); te = med(K[:, 3], 3)
    kind = np.where(rd > 0, 2, np.where(wh > 0, 1, 0)); kind = np.where(yl > 0, 3, kind)
    kinds[side] = (kind, smooth_closed(te, 1.5) * (te > 0.3)); print(side, 'kerb kinds (m)', np.bincount(kind, minlength=4) * 2, 'teal', (te > 0.3).sum() * 2)
np.savez(os.path.join(OUT, 'edges.npz'), eL=eL, eR=eR, groove=groove, kL=kinds['L'][0], kR=kinds['R'][0], tL=kinds['L'][1], tR=kinds['R'][1])
# a picture to check: the strip again with what was found
from PIL import ImageDraw
Z = 2; im = Image.new('RGB', (1802, 4 * 170)); d = ImageDraw.Draw(im)
im.paste(Image.open(os.path.join(OUT, 'strip.png')).crop((0, 0, 1802, 668)), (0, 0)); cols = {0: None, 1: 'white', 2: 'red', 3: 'yellow'}
for i in range(n * sub):
    q, x = divmod(i, 1802); y0 = q * 167 + 80; j = i // sub
    for v, c in ((-eL[j], 'magenta'), (eR[j], 'magenta'), (groove[j], 'black')): d.point((x, y0 - v * 4), fill=c)
    for sg, e, kd in ((-1, eL, kinds['L']), (1, eR, kinds['R'])):
        if cols[int(kd[0][j])]: d.line((x, y0 - sg * (e[j] + 1.5) * 4, x, y0 - sg * (e[j] + 2.2) * 4), fill=cols[int(kd[0][j])])
        if kd[1][j] > 0: d.point((x, y0 - sg * (e[j] + kd[1][j]) * 4), fill='blue')
im.save(os.path.join(OUT, 'strip2.png'))
