# The line of the circuit: from OpenStreetMap's ways, moved to the middle of the asphalt as the aerial picture shows it. -> out/track.npz
from common import *
W = {e['id']: e for e in osm() if e['type'] == 'way'}
ids = [10464852, 1315957502, 1315957503, 1315957504, 1315957505, 1315957506, 1315957507, 1315957508]
left = {i: W[i]['p'] for i in ids}
key = lambda p: (round(p[0], 1), round(p[1], 1))
cur = left.pop(10464852); chain = [cur]
while left:
    end = chain[-1][-1]; i = min(left, key=lambda k: np.hypot(*(left[k][0] - end))); gap = np.hypot(*(left[i][0] - end))
    if gap > 1: print('gap', i, gap)
    chain.append(left.pop(i))
p = np.concatenate([c[:-1] for c in chain]); print('closed by', np.hypot(*(chain[-1][-1] - p[0])))
p, L = resample_closed(p, 1.0); p = smooth_closed(p, 2.5); p, L = resample_closed(p, 1.0); print('length', L)
naip = np.asarray(Image.open(os.path.join(OUT, 'naip.png'))).astype(np.float32)
def frame(p):
    t = np.roll(p, -1, 0) - np.roll(p, 1, 0); t /= np.hypot(*t.T)[:, None]; return t, np.stack([-t[:, 1], t[:, 0]], 1)   # (the second: to the right, z being south)
lat = np.arange(-24, 24.01, 0.25)
for it in range(4):
    t, r = frame(p)
    X = p[:, None, 0] + r[:, None, 0] * lat; Z = p[:, None, 1] + r[:, None, 1] * lat
    c = bil(naip, X, Z, 0.5)
    warm = c[..., 0] - c[..., 2]            # sand is yellow, asphalt grey or blue
    warm = np.stack([smooth_closed(warm[:, k], 2.0) for k in range(warm.shape[1])], 1)
    mid = np.abs(lat) < 3; base = np.median(warm[:, mid], 1)
    thr = base + 11
    L_, R_ = np.zeros(len(p)), np.zeros(len(p))
    c0 = len(lat) // 2
    for i in range(len(p)):
        k = c0
        while k < len(lat) - 1 and warm[i, k] < thr[i]: k += 1
        R_[i] = lat[k]; k = c0
        while k > 0 and warm[i, k] < thr[i]: k -= 1
        L_[i] = lat[k]
    ok = (R_ - L_ > 8) & (R_ - L_ < 17)
    m = np.where(ok, (L_ + R_) / 2, np.nan); w = np.where(ok, R_ - L_, np.nan)
    print('round', it, 'usable', ok.mean().round(3), 'middle off by', np.nanmedian(np.abs(m)).round(2), 'width', np.nanpercentile(w, [5, 25, 50, 75, 95]).round(1))
    idx = np.arange(len(p)); fill = lambda v: np.interp(idx, np.concatenate([idx[ok] - len(p), idx[ok], idx[ok] + len(p)]), np.tile(v[ok], 3))
    m = smooth_closed(np.clip(fill(m), -4, 4), 6); w = smooth_closed(fill(w), 12)
    p = p + r * m[:, None]; p = smooth_closed(p, 3.0); p, L = resample_closed(p, 1.0)
    if len(p) != len(w): w = np.interp(np.arange(len(p)) / len(p), np.arange(len(w)) / len(w), w)
print('length', L, 'width', np.percentile(w, [0, 10, 50, 90, 100]).round(1))
np.savez(os.path.join(OUT, 'track.npz'), p=p, w=w, L=L)
im = Image.open(os.path.join(OUT, 'naip.png')).copy(); from PIL import ImageDraw
d = ImageDraw.Draw(im); t, r = frame(p)
for sgn, col in ((0, 'red'), (-1, 'yellow'), (1, 'cyan')):
    q = (p + r * (sgn * w / 2)[:, None]) * 2; d.line([tuple(a) for a in q] + [tuple(q[0])], fill=col, width=1)
for s in range(0, len(p), 100): d.text(tuple(p[s] * 2 + 14), str(s), fill='magenta')
im.crop((1080, 1000, 3060, 3240)).save(os.path.join(OUT, 'track.png'))
im.crop((1100, 1900, 2000, 2800)).save(os.path.join(OUT, 'track_a.png'))
