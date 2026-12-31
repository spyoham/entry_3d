# The numbers behind tools/photo.mjs (call it through that): where photographs were taken from and where the marked places are, all together; and a photograph with a net of its own pixels over it.
import sys, json, os, re, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageOps
Image.MAX_IMAGE_PIXELS = None
rad = np.pi / 180


def grid(file, out, box, wide):
    i = ImageOps.exif_transpose(Image.open(file)).convert('RGB'); W, H = i.size
    x0, y0, x1, y1 = box or (0, 0, W, H); x0, y0, x1, y1 = max(0, x0), max(0, y0), min(W, x1), min(H, y1); k = min(wide / (x1 - x0), 1500 / (y1 - y0)); i = i.crop((x0, y0, x1, y1)).resize((round((x1 - x0) * k), round((y1 - y0) * k)), Image.LANCZOS); d = ImageDraw.Draw(i, 'RGBA'); f = ImageFont.truetype('arial.ttf', 13)
    step = next(s for s in (1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000) if s * k >= 62)
    for v in range(-(-x0 // step) * step, x1 + 1, step): X = (v - x0) * k; d.line((X, 0, X, i.height), fill=(255, 255, 0, 80 if v % (5 * step) else 150)); t = str(v); d.rectangle((X + 1, 0, X + 4 + d.textlength(t, font=f), 15), fill=(0, 0, 0, 190)); d.text((X + 3, 0), t, fill=(255, 230, 90), font=f)
    for v in range(-(-y0 // step) * step, y1 + 1, step): Y = (v - y0) * k; d.line((0, Y, i.width, Y), fill=(0, 255, 255, 80 if v % (5 * step) else 150)); t = str(v); d.rectangle((0, Y + 1, 4 + d.textlength(t, font=f), Y + 16), fill=(0, 0, 0, 190)); d.text((2, Y + 1), t, fill=(120, 240, 255), font=f)
    i.save(out); print(f'{file}: {W}x{H}; the part {x0},{y0},{x1},{y1} is drawn {k:.2f} times as large, a line every {step} pixels of the photograph -> {out}')


def read(path):
    """the text of marks: see the head of photo.mjs"""
    here = os.path.dirname(os.path.abspath(path)); G = [1900.0, 900.0]; names, base, sig, body, photos, ties = [], [], [], [], [], []; cur = None
    guess = [(1000, 1500), (1200, 1500), (0, 4000)]
    for no, raw in enumerate(open(path, encoding='utf8'), 1):
        s = raw.split('#')[0].strip()
        if not s: continue
        w = s.split()
        try:
            if w[0] == 'gun': G = [float(w[1]), float(w[2])]
            elif w[0] == 'photo':
                m = re.match(r'photo\s+("([^"]+)"|\S+)\s*(.*)', s); o = m.group(3).split(); q = dict(zip(o[::2], o[1::2])); f = m.group(2) or m.group(1); p = f if os.path.isabs(f) else os.path.join(here, f); i = Image.open(p); W, H = ImageOps.exif_transpose(i).size
                L = os.path.join(os.path.dirname(p), 'lens.json'); lens = json.load(open(L, encoding='utf8')).get(os.path.basename(p)) if os.path.exists(L) else None
                cur = dict(name=os.path.splitext(os.path.basename(f))[0], file=os.path.abspath(p).replace('\\', '/'), W=W, H=H, opt=q, marks=[], lens=lens); photos.append(cur)
            elif w[0] in ('same', 'line', 'flat'): ties.append((no, w))
            elif cur is not None and w[0].lstrip('-') in names: cur['marks'].append((names.index(w[0].lstrip('-')), -1 if w[0][0] == '-' else 1, float(w[1]), float(w[2]), float(w[3]) if len(w) > 3 else 1.0))
            elif cur is None and len(w) >= 4:
                n = w[0]; b, si = [], []
                for k in range(3):
                    v = w[1 + k]
                    if v == '?': b.append(guess[k][0]); si.append(guess[k][1])
                    elif v[0] == '~': b.append(float(v[1:])); si.append(600.0)
                    elif '~' in v: a, c = v.split('~'); b.append(float(a)); si.append(float(c))
                    else: b.append(float(v)); si.append(0.0)
                names.append(n); base.append(b); sig.append(si); body.append(1 if n[:2] == 't:' else 2 if n[:2] == 'g:' else 0)
            else: raise ValueError('not a place, a photograph or a mark of a known place')
        except Exception as e: sys.exit(f'line {no}: "{raw.strip()}": {e}')
    return G, names, np.array(base, float).reshape(-1, 3), np.array(sig, float).reshape(-1, 3), np.array(body, int), photos, ties


# what a camera is made of: yaw pitch roll x y z log(f) bend middle-x middle-y turret gun
SC = np.array([1, 1, 1, 300, 150, 300, 0.05, 0.02, 20, 20, 2, 2], float)


def project(c, X, body, G, W, H):
    X = X.copy(); t, e = c[10] * rad, c[11] * rad; g = body == 2; T = body >= 1
    if g.any(): Y, Z = X[g, 1] - G[0], X[g, 2] - G[1]; X[g, 1] = G[0] + Y * np.cos(e) + Z * np.sin(e); X[g, 2] = G[1] + Z * np.cos(e) - Y * np.sin(e)
    if T.any(): x, z = X[T, 0].copy(), X[T, 2].copy(); X[T, 0] = x * np.cos(t) + z * np.sin(t); X[T, 2] = z * np.cos(t) - x * np.sin(t)
    a, b, r = c[0] * rad, c[1] * rad, c[2] * rad; sa, ca, sb, cb = np.sin(a), np.cos(a), np.sin(b), np.cos(b); w = np.array([sa * cb, sb, ca * cb]); R = np.array([-ca, 0, sa]); U = np.array([-sa * sb, cb, -ca * sb]); R, U = R * np.cos(r) + U * np.sin(r), U * np.cos(r) - R * np.sin(r)
    d = X - c[3:6]; Z = np.maximum(d @ w, 150); u, v = d @ R / Z, d @ U / Z; q = 1 + c[7] * (u * u + v * v); f = np.exp(c[6]); return np.stack([W / 2 + c[8] + f * u * q, H / 2 + c[9] - f * v * q], 1)


def solve(path, rounds):
    G, names, base, sig, body, photos, ties = read(path); free = sig > 0; N = len(names); num = np.full((N, 3), -1); num[free] = np.arange(free.sum()); np_ = int(free.sum()); x0p = base[free]; s0p = sig[free]
    for q in photos:
        o, m = q['opt'], q['marks']; q['P'] = np.array([a[0] for a in m], int); q['m'] = np.array([a[1] for a in m], float); q['uv'] = np.array([[a[2], a[3]] for a in m], float).reshape(-1, 2); q['b'] = body[q['P']] if len(m) else np.zeros(0, int); q['px'] = max(q['W'], q['H']) / 1000; q['w'] = np.array([a[4] for a in m], float) / q['px']
        fov = float(o.get('fov', '50').strip('~')); lens = q['lens'] if 'fov' not in o else None; q['f0'] = max(q['W'], q['H']) * (lens['f'] if lens else 0.5 / np.tan(fov * rad / 2)); turn, up, mid = o.get('turret', '0'), o.get('gun', '0'), o.get('mid', '')
        vary = [1, 1, 1, 1, 1, 1, 1, 1, mid == '?', mid == '?', turn[0] in '?~', up[0] in '?~']; q['vary'] = np.array([i for i, v in enumerate(vary) if v]); val = lambda s: float(s.strip('?~') or 0); q['c0'] = [0, 0, 0, 0, 0, 0, np.log(q['f0']), 0, 0, 0, val(turn), val(up)]
        sf = 0.05 if lens and not lens['cut'] else 0.15 if lens else 0.06 if 'fov' in o and '~' not in o['fov'] else 0.35; q['wide'] = [0] if sf < 0.1 else [-0.35, 0, 0.35]; q['say'] = f" (the lens: {lens['why']}{', cut out of a larger picture: mid ? may be needed' if lens['cut'] else ''})" if lens else ''; q['prior'] = [(2, 0, 4.0), (6, np.log(q['f0']), sf), (7, 0, 0.03)] + ([(8, 0, q['W'] * 0.1), (9, 0, q['H'] * 0.1)] if mid == '?' else []) + ([(10, val(turn), 6.0)] if turn[0] == '~' else []) + ([(11, val(up), 4.0)] if up[0] == '~' else [])
    pts = lambda x: (lambda p: (p.__setitem__(free, x), p)[1])(base.copy())
    def rows(q, c, p, only=None): sel = slice(None) if only is None else only; return ((project(c, p[q['P'][sel]] * np.stack([q['m'][sel], np.ones(len(q['m'][sel])), np.ones(len(q['m'][sel]))], 1), q['b'][sel], G, q['W'], q['H']) - q['uv'][sel]) * q['w'][sel][:, None])
    def lm(fun, jac, x, it, delta):
        lam = 1e-2; cost = lambda r: delta ** 2 * np.sum(np.sqrt(1 + (r / delta) ** 2) - 1); r = fun(x); c = cost(r)
        for _ in range(it):
            J = jac(x, r); w = 1 / np.sqrt(1 + (r / delta) ** 2); A = J.T @ (J * w[:, None]); g = J.T @ (r * w); ok = False
            for _ in range(10):
                try: d = np.linalg.solve(A + lam * np.diag(np.diag(A) + 1e-9), -g)
                except np.linalg.LinAlgError: lam *= 10; continue
                y = x + d; e = fun(y); e = cost(e) if np.all(np.isfinite(e)) else np.inf
                if e < c: ok = (c - e) > 1e-7 * c; x = y; r = fun(x); c = e; lam = max(lam / 5, 1e-10); break
                lam *= 4
            if not ok: break
        return x, c
    # ---- each camera alone, from what is known well, from several sides
    good = (sig <= 160).all(1)
    for q in photos:
        o = q['opt']; sel = np.where(good[q['P']])[0]; sel = sel if len(sel) >= 4 else np.arange(len(q['P'])); v = q['vary']; far = [float(o['far'])] if 'far' in o else [6500, 12000, 22000]; yaws = [float(o['yaw']) + d for d in (-14, 0, 14)] if 'yaw' in o else list(range(0, 360, 30)); best = None
        if len(sel) < 4: sys.exit(f"{q['name']}: only {len(sel)} marks: four at the least (six are better), not all in one plane")
        X = base[q['P'][sel]] * np.stack([q['m'][sel], np.ones(len(sel)), np.ones(len(sel))], 1); X = X[q['b'][sel] == 0]; sv = np.linalg.svd(X - X.mean(0), compute_uv=False) if len(X) > 3 else np.array([1, 1, 0]); flat = '; ITS MARKS LIE NEARLY IN ONE PLANE: more are needed that are nearer or farther' if sv[2] < 0.09 * sv[0] else ''
        def f1(y, q=q, sel=sel, v=v): c = np.array(q['c0'], float); c[v] = y * SC[v]; return np.concatenate([rows(q, c, base, sel).ravel(), [(c[k] - a) / s for k, a, s in q['prior']]])
        def j1(y, r): return np.stack([(f1(y + 1e-4 * np.eye(len(y))[k]) - r) / 1e-4 for k in range(len(y))], 1)
        starts = []
        for yaw in yaws:
            for D, lf in ((D, lf) for D in far for lf in q['wide']):
                c = np.array(q['c0'], float); c[6] += lf; a = yaw * rad; mid = base[q['P'][sel]].mean(0); c[0] = yaw; c[1] = -4; c[3] = mid[0] - np.sin(a) * D; c[4] = mid[1] + 0.07 * D; c[5] = mid[2] - np.cos(a) * D; starts.append(lm(f1, j1, c[v] / SC[v], 9, 12.0))
        # (a few steps from every side, then the best ones to the end)
        for y, e in sorted(starts, key=lambda s: s[1])[:14]:
            y, e = lm(f1, j1, y, 60, 12.0)
            if best is None or e < best[1]: best = (y, e)
        c = np.array(q['c0'], float); c[v] = best[0] * SC[v]; q['c'] = c; print(f"{q['name']}: alone (from {len(sel)} marks) yaw {c[0] % 360:.1f} pitch {c[1]:.1f}, {np.hypot(c[3], c[5]) / 1000:.1f} m away, {c[4] / 1000:.2f} m high, its angle {2 * np.arctan(max(q['W'], q['H']) / 2 / np.exp(c[6])) / rad:.0f}; off by {np.median(np.hypot(*rows(q, c, base, sel).T)) * q['px']:.1f} px{q['say']}{flat}")
    # ---- all together
    off = np_; at = []
    for q in photos: at.append(off); off += len(q['vary'])
    sp = np.minimum(s0p, 200.0) if np_ else np.zeros(0); T = []
    for no, w in ties:
        L = [names.index(n) for n in w[2:] if n in names] if w[0] == 'same' else [names.index(n) for n in w[1:] if n in names]
        if w[0] == 'same': T += [('same', 'xyz'.index(w[1]), L[0], b) for b in L[1:]]
        elif w[0] == 'line': T += [('line', L[0], b, L[-1]) for b in L[1:-1]]
        else: T += [('flat', L[0], L[1], L[2], b) for b in L[3:]]
    def tie(p):
        r = []
        for t in T:
            if t[0] == 'same': r.append((p[t[2], t[1]] - p[t[3], t[1]]) / 4)
            elif t[0] == 'line': a, b, c = p[t[1]], p[t[2]], p[t[3]]; u = c - a; u = u / (np.linalg.norm(u) or 1); r += list(np.cross(b - a, u) / 5)
            else: a, b, c, d = (p[k] for k in t[1:]); n = np.cross(b - a, c - a); r.append((d - a) @ n / (np.linalg.norm(n) or 1) / 5)
        return np.array(r, float)
    def split(x): p = pts(x[:np_] * sp) if np_ else base; C = []; [C.append((lambda c: (c.__setitem__(q['vary'], x[a:a + len(q['vary'])] * SC[q['vary']]), c)[1])(np.array(q['c0'], float))) for q, a in zip(photos, at)]; return p, C
    def fun(x): p, C = split(x); return np.concatenate([rows(q, c, p).ravel() for q, c in zip(photos, C)] + [(p[free] - x0p) / s0p] + [np.array([(c[k] - a) / s for k, a, s in q['prior']]) for q, c in zip(photos, C)] + [tie(p)])
    def jac(x, r):
        p, C = split(x); J = np.zeros((len(r), len(x))); o = 0; h = 1e-4
        for q, c, a in zip(photos, C, at):
            n = len(q['P']) * 2; r0 = r[o:o + n]
            for k, v in enumerate(q['vary']): d = c.copy(); d[v] += h * SC[v]; J[o:o + n, a + k] = (rows(q, d, p).ravel() - r0) / h
            for k in range(3):
                d = p.copy(); d[:, k] += 0.05; e = (rows(q, c, d).ravel() - r0) / 0.05
                for m, P in enumerate(q['P']):
                    if num[P, k] >= 0: J[o + 2 * m:o + 2 * m + 2, num[P, k]] = e[2 * m:2 * m + 2] * sp[num[P, k]]
            o += n
        for j in range(np_): J[o + j, j] = sp[j] / s0p[j]
        o += np_
        for q, a in zip(photos, at):
            for k, _, s in q['prior']: J[o, a + list(q['vary']).index(k)] = SC[k] / s; o += 1
        if T:
            t0 = tie(p)
            for i, k in zip(*np.where(free)): d = p.copy(); d[i, k] += 0.05; J[o:, num[i, k]] = (tie(d) - t0) / 0.05 * sp[num[i, k]]
        return J
    x = np.concatenate([x0p / sp if np_ else np.zeros(0)] + [q['c'][q['vary']] / SC[q['vary']] for q in photos]); x, c = lm(fun, jac, x, rounds, 10.0); x, c = lm(fun, jac, x, rounds, 2.0); p, C = split(x); J = jac(x, fun(x)); w = 1 / np.sqrt(1 + (fun(x) / 2) ** 2); cov = np.linalg.pinv(J.T @ (J * w[:, None])); marks = sum(len(q['P']) for q in photos); s2 = max(1.0, sum(np.sum(np.minimum(rows(q, d, p), 6) ** 2) for q, d in zip(photos, C)) / max(1, 2 * marks - len(x) + np_ * 0.5)) if marks else 1
    print('---- together'); S = {'gun': G, 'photos': {}, 'points': {}}
    for q, c in zip(photos, C):
        e = np.hypot(*(rows(q, c, p) / q['w'][:, None]).T); bad = ' '.join(f"{'-' if m < 0 else ''}{names[P]}:{v:.0f}" for P, m, v in zip(q['P'], q['m'], e) if v > 3 * q['px']); T1 = f", turret {c[10]:.1f}" if c[10] or 10 in q['vary'] else ''; T2 = f", gun {c[11]:.1f}" if c[11] or 11 in q['vary'] else ''
        print(f"{q['name']}: yaw {c[0] % 360:.2f} pitch {c[1]:.2f} roll {c[2]:.2f} at {c[3]:.0f} {c[4]:.0f} {c[5]:.0f} f {np.exp(c[6]):.0f} bend {c[7]:.3f}{T1}{T2}; off by {np.median(e):.1f} px (one px is {np.linalg.norm(c[3:6] - p[q['P']].mean(0)) / np.exp(c[6]):.1f} mm){'  far off: ' + bad if bad else ''}")
        S['photos'][q['name']] = dict(file=q['file'], W=q['W'], H=q['H'], yaw=c[0], pitch=c[1], roll=c[2], at=c[3:6].tolist(), f=float(np.exp(c[6])), k=c[7], cx=q['W'] / 2 + c[8], cy=q['H'] / 2 + c[9], turret=c[10], gun=c[11], marks=[[('-' if m < 0 else '') + names[P], *map(float, uv)] for P, m, uv in zip(q['P'], q['m'], q['uv'])])
    for i, n in enumerate(names):
        k = [q['name'] for q in photos if i in q['P']]; t = []
        for a in range(3): t.append(f'{p[i, a]:7.0f}' + (f' ±{min(9999, np.sqrt(cov[num[i, a], num[i, a]] * s2) * sp[num[i, a]]):<4.0f}' if free[i, a] else '      '))
        print(f'{n:>14} {" ".join(t)}  {" ".join(k)}'); S['points'][n] = p[i].tolist()
    out = os.path.splitext(path)[0] + '.json'; json.dump(S, open(out, 'w', encoding='utf8'), indent=1); print('->', out.replace('\\', '/'))


if __name__ == '__main__':
    a = sys.argv[1:]
    if a[0] == 'grid': grid(a[1], a[2], tuple(int(float(v)) for v in a[3].split(',')) if a[3] else None, int(a[4]))
    else: solve(a[1], int(a[2]))
