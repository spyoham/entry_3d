# The line of the circuit: from OpenStreetMap's ways, moved to the middle between its edges as the aerial picture shows them. -> out/<map>/track.npz
#   finder 'sand' (Laguna Seca): asphalt is grey or blue, all round it is sand; finder 'lines': the white lines along both edges (run-offs are paved too).
#   maps/<map>.json: hints: [[side, from, to, metres at from, metres at to] ...] where the picture misleads (places along OpenStreetMap's line, see strips.py)
from common import *
from strips import frame, chain, draw
p, L = chain(); print('length', L)
def lines(p, first, wide, keep, tell=None):
    """How far the white line lies to the left and to the right of p, by the best smooth path along the picture's strips."""
    img, res = photo(); n = len(p); t, r = frame(p); D = 0.125; o = np.arange(-3, 19, D); m = len(o); out = []
    for sg in (-1, 1):
        C = np.zeros((n, m, 3), np.float32)
        for a in (-0.5, 0, 0.5): C += bil(img, p[:, None, 0] + t[:, None, 0] * a + r[:, None, 0] * o * sg, p[:, None, 1] + t[:, None, 1] * a + r[:, None, 1] * o * sg, res).astype(np.float32) / 765
        C = sum(np.roll(C, k, 0) for k in (-1, 0, 1)) / 3; cum = np.concatenate([np.zeros((n, 1, 3)), np.cumsum(C, 1)], 1); I = np.arange(m)
        avg = lambda lo, hi: (lambda i0, i1: (cum[:, i1] - cum[:, i0]) / np.maximum(i1 - i0, 1)[None, :, None])(np.clip(I + round(lo / D), 0, m), np.clip(I + round(hi / D) + 1, 0, m))
        on, ins, outs = avg(-0.2, 0.2), avg(-1.9, -0.6), avg(0.5, 1.3); lum = lambda x: x.mean(-1); chro = lambda x: x - x.mean(-1, keepdims=True)
        mid = np.median(chro(C[:, (o > -2.5) & (o < 2.5)]), 1); dev = np.linalg.norm(chro(avg(-0.4, 0.4)) - mid[:, None], axis=-1); worst = np.maximum.accumulate(np.where(o > 0, dev, 0), 1); was = np.concatenate([np.zeros((n, round(0.9 / D))), worst[:, :-round(0.9 / D)]], 1)
        sc = 4.0 * np.clip(lum(on) - lum(ins), -0.05, 0.12) + 3.0 * np.clip(np.linalg.norm(chro(outs) - chro(ins), axis=-1), 0, 0.1) - 14 * np.clip(was - 0.055, 0, 0.1) - 0.006 * np.abs(o - first)
        sc[:, (o < 3.6) | (o > wide)] = -1e3
        for side, a, b, va, vb in CFG.get('hints', []) if keep is None else []:
            if side == 'LR'[sg > 0]:
                k = np.arange(int(a), int(b)); want = va + (vb - va) * (k - a) / max(1, b - a); sc[k % n] = np.where(np.abs(o[None] - want[:, None]) < 0.35, 0, -10)
        if keep is not None: sc -= 0.35 * np.clip(np.abs(o[None] - keep[sg > 0][:, None]) - 0.5, 0, 3)
        N = n + 300; idx = (np.arange(N) - 150) % n; J = 4; B = np.zeros((N, m), np.int8); d = sc[idx[0]].copy()
        for i in range(1, N):
            c = np.stack([np.concatenate([np.full(max(0, q), -1e9), d[max(0, -q):m - max(0, q)], np.full(max(0, -q), -1e9)]) - 0.012 * abs(q) for q in range(-J, J + 1)]); B[i] = c.argmax(0) - J; d = sc[idx[i]] + c.max(0)
        q = np.zeros(N, int); q[-1] = d.argmax()
        for i in range(N - 1, 0, -1): q[i - 1] = q[i] - B[i][q[i]]
        out.append(o[q[150:150 + n]])
    return out
if CFG['finder'] == 'lines':
    keep = None
    for it in range(3):
        eL, eR = lines(p, CFG.get('half', 6.5), 13 if keep is None else 18.5, keep); print('round', it, 'left', np.percentile(eL, [0, 5, 50, 95, 100]).round(2), 'right', np.percentile(eR, [0, 5, 50, 95, 100]).round(2))
        if it == 0: draw(p, [(-eL, 'magenta'), (eR, 'blue')], 'strips0.png')
        t, r = frame(p); A, B = p - r * eL[:, None], p + r * eR[:, None]; A, B = smooth_closed(A, 1.5), smooth_closed(B, 1.5)
        q = smooth_closed((A + B) / 2, 5.0); q, L = resample_closed(q, 1.0)
        # (where the road is straight and one side of it widens at once, the middle line does not jump with it)
        q2 = smooth_closed(q, 20.0); t2 = frame(q2)[0]; bent = smooth_closed(np.abs(np.arctan2(t2[:, 0] * np.roll(t2[:, 1], -1) - t2[:, 1] * np.roll(t2[:, 0], -1), (t2 * np.roll(t2, -1, 0)).sum(1))), 12.0); f = np.clip((0.0075 - bent) / 0.005, 0, 1); f = smooth_closed(f * f * (3 - 2 * f), 10.0); q = q + (q2 - q) * f[:, None]; q, L = resample_closed(q, 1.0); t, r = frame(q); keep = []
        # (the same edges, told from the new line: where the line across it meets them)
        for E, sg in ((A, -1), (B, 1)):
            v = np.full(len(q), np.nan)
            for a in range(0, len(q), 500):
                d = E[None] - q[a:a + 500, None]; al = np.abs((d * t[a:a + 500, None]).sum(-1)); la = (d * r[a:a + 500, None]).sum(-1) * sg; la = np.where((la > 1) & (la < 22) & (al < 0.8), la, 9e9); k = la.argmin(1); v[a:a + 500] = np.where(la[np.arange(len(k)), k] < 1e3, la[np.arange(len(k)), k], np.nan) # (inside a hairpin the line across meets the edge twice: the nearer one)
            ok = np.isfinite(v); v = np.interp(np.arange(len(q)), np.nonzero(ok)[0], v[ok]); keep.append(v)
        p = q
    eL, eR = keep; w = smooth_closed(eL + eR, 4); draw(p, [(-eL, 'magenta'), (eR, 'blue')], 'strips1.png')
else:
    naip = np.asarray(Image.open(os.path.join(OUT, 'naip.png'))).astype(np.float32)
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
    eL = eR = w / 2
print('length', L, 'width', np.percentile(w, [0, 10, 50, 90, 100]).round(1))
np.savez(os.path.join(OUT, 'track.npz'), p=p, w=w, L=L, eL=eL, eR=eR)
im = Image.open(os.path.join(OUT, 'naip.png')).copy(); from PIL import ImageDraw
d = ImageDraw.Draw(im); t, r = frame(p)
for sgn, col in ((0, 'red'), (-1, 'yellow'), (1, 'cyan')):
    q = (p + r * (sgn * w / 2)[:, None]) * 2; d.line([tuple(a) for a in q] + [tuple(q[0])], fill=col, width=1)
for s in range(0, len(p), 100): d.text(tuple(p[s] * 2 + 14), str(s), fill='magenta')
x0, z0 = (p.min(0) * 2 - 60).astype(int); x1, z1 = (p.max(0) * 2 + 60).astype(int); im.crop((x0, z0, x1, z1)).save(os.path.join(OUT, 'track.png'))
