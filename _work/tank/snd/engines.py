# The engines: recordings of real ones, laid out at seven speeds (each a fifth faster than the one before) and cut into pieces that run into each other.
# In the game the speed of all sounds (one number, 0.88 .. 1.13) fills the gaps between two steps, so that the revs glide.
import numpy as np
from lib import *
Q = 1.2; STEPS = 7          # a step is so much faster than the one before
LEN, FADE = 0.62, 0.16      # a piece: how long until the next one begins, and how long both are heard (s)
# where the engines come from: clip, from, to (s), the row that is followed (Hz: lowest, highest), how many times a turn of the crankshaft it comes
SRC = {
    'db':   dict(clip=143563, a=19.7, b=30.0, lo=36, hi=90, order=3),          # Bf 109 E, DB 601: a petrol V12 with one pipe a cylinder
    'bmw':  dict(clip=143556, a=8.0, b=17.0, lo=24, hi=34, order=1.5),         # Fw 190 A-5, BMW 801: a radial of fourteen
    'leoa': dict(clip=161886, a=0.0, b=1.55, lo=28, hi=60, order=1.5),         # Leopard 2A4 pulling, MB 873: a diesel V12 with two turbochargers
    'leob': dict(clip=161886, a=4.6, b=15.4, lo=18, hi=28, order=1.5),         # ... and idling
    'aero': dict(clip=425268, a=0.0, b=8.4, lo=15, hi=24, order=1.5),          # a tank's or an aeroplane's, steady
    'gm':   dict(clip=156358, a=6.0, b=23.0, lo=30, hi=42, order=3),           # a Piranha's two-stroke diesel
    'bus':  dict(clip=54909, a=0.0, b=11.8, lo=15, hi=26, order=1.5),          # a bus, idling
    'dump': dict(clip=406194, a=7.0, b=20.0, lo=38, hi=55, order=1.5),         # a lorry pulling away under load
    'truck': dict(clip=134898, a=1.2, b=9.6, lo=20, hi=50, order=1.5),         # ... and another
    'fire': dict(clip=268526, a=0.0, b=20.0, lo=15, hi=25, order=1.5),         # a fire engine, idling
    'v8':   dict(clip=127980, a=0.0, b=3.6, lo=60, hi=95, order=2),            # a petrol V8, revved
}
_flat = {}
def source(n):
    """the recording, its revs, and its bands"""
    if n not in _flat:
        s = SRC[n]; x = clip(s['clip'])[int(s['a'] * SR):int(s['b'] * SR)]; t, f, c = track(x, s['lo'], s['hi']); _flat[n] = (x, t, f / s['order'] * 60, bands(x, 3, 25, 18000))
    return _flat[n]
def at_rpm(n, rpm, keep=0.4, part=None):
    """the recording as if the engine had turned at rpm all the time. keep: how far the tone colour goes along (1 all the way, as a tape played faster; 0 not at all)"""
    x, t, r, (c, b) = source(n)
    if part: i, j = int(part[0] * len(x)), int(part[1] * len(x)); x = x[i:j]; t, r = t - i / SR, r
    y = warp(x, t, r, rpm); q = rpm / float(np.interp(np.arange(len(x)) / SR, t, r).mean()); lb = lambda f: np.interp(np.log2(np.maximum(f, 10)), np.log2(c), b)
    g = lambda f: 10 ** (np.clip(lb(f / q ** keep) - lb(f / q), -14, 14) / 20); return spec_gain(y, g), q
def even(x, win=0.35):
    """slow changes of how loud it is taken out (a vehicle that comes nearer)"""
    n = int(win * SR); e = np.sqrt(np.maximum(smooth(np.pad(spec_gain(x, kw) ** 2, n, 'reflect'), n)[n:-n], 0)) + 1e-6; return x / e * np.median(e)
def cut(x, n, length=LEN, fade=FADE, rng=None, whole=None):
    """n pieces out of x, as far from each other as they can be, each as loud as the others; whole: a length (s) their beginnings are whole numbers of"""
    L = int((length + fade) * SR); room = len(x) - L; f = int(fade * SR); w = np.ones(L); r = np.sin(np.linspace(0, np.pi / 2, f)); w[:f] = r; w[-f:] = r[::-1]; out = []
    if room <= 0: x = np.concatenate([x, x[::-1]] * (L // len(x) + 1)); room = len(x) - L
    for k in range(n):
        p = (k + 0.5) / n * room if n > 1 else room / 2; p = int(np.clip(p, 0, room))
        if whole: p = int(np.clip(round(p / (whole * SR)) * whole * SR, 0, room))
        y = x[p:p + L]; out.append(y * w)
    return out
# ---- the engines: revs idling and at full speed, layers (source, how loud idling / in the middle / at full speed (dB), revs of the layer against the engine's, how far the colour goes along), colour, how loud
KINDS = {
    1:  dict(name='Maybach HL 230 (V12, petrol)', rpm=(750, 2600), lay=[('db', 0, 0, 0, 1, .45), ('aero', -5, -8, -12, 1, .5)], eq=[(40, 5), (80, 4), (160, 2), (400, 0), (2000, -3), (6000, -8)], loud=0),
    2:  dict(name='V-2 (V12, diesel)', rpm=(600, 1950), lay=[('leob', 0, -3, -9, 1, .4), ('leoa', -10, -3, 0, 1, .4), ('truck', -5, -4, -3, 1, .4)], eq=[(40, 3), (90, 3), (300, 2), (900, 2), (2500, 1), (7000, -6)], loud=1),
    3:  dict(name='Chrysler A57 (thirty cylinders)', rpm=(800, 2500), lay=[('fire', 0, -2, -4, 1, .4), ('db', -4, 0, 0, 1.013, .4), ('v8', -14, -6, -3, .99, .4)], eq=[(40, 0), (100, 2), (300, 2), (1200, -1), (6000, -7)], loud=-1),
    4:  dict(name='Ford GAA (V8, petrol)', rpm=(650, 2600), lay=[('db', 0, -3, -6, 1, .5), ('v8', -6, 0, 0, 1, .4), ('aero', -5, -8, -12, 1, .5)], eq=[(40, 4), (90, 4), (250, 1), (1200, -2), (6000, -8)], loud=0),
    5:  dict(name='Maybach HL 120 (V12, petrol)', rpm=(800, 2800), lay=[('db', 0, 0, 0, 1, .5), ('fire', -9, -9, -9, 1, .4)], eq=[(40, -4), (90, 0), (250, 3), (800, 2), (3000, 0), (7000, -5)], loud=-2),
    6:  dict(name='two AEC sixes (diesel)', rpm=(550, 2000), lay=[('bus', 0, 0, 0, 1, .4), ('bus', -1, -1, -1, 1.021, .4), ('truck', -9, -4, -2, 1, .4)], eq=[(40, 0), (100, 3), (300, 2), (1200, -3), (4000, -4), (8000, -8)], loud=-2),
    7:  dict(name='Renault six (petrol)', rpm=(550, 1900), lay=[('aero', 0, -2, -4, 1, .5), ('db', -4, 0, 0, .985, .5)], eq=[(40, 3), (90, 5), (200, 3), (600, 0), (2000, -4), (6000, -9)], loud=-1),
    8:  dict(name='Continental R975 (radial of nine)', rpm=(600, 2400), lay=[('bmw', 0, 0, 0, 1, .4), ('db', -12, -7, -5, 1, .4)], eq=[(40, 4), (90, 4), (200, 2), (1000, 0), (3000, -1), (7000, -6)], loud=0),
    9:  dict(name='SOFAM 8 Gxb (flat eight, petrol)', rpm=(750, 3100), lay=[('v8', -4, 0, 0, 1, .4), ('db', 0, -2, -3, 1.01, .4)], eq=[(40, -5), (90, -1), (250, 3), (800, 2), (3000, 0), (7000, -5)], loud=-2),
    10: dict(name='Rolls-Royce Meteor (V12, petrol)', rpm=(600, 2550), lay=[('db', -1, 0, 0, 1, .55), ('aero', 0, -4, -8, 1, .55)], eq=[(40, 6), (80, 6), (160, 3), (500, 0), (2000, -3), (6000, -8)], loud=1),
    11: dict(name='MTU, Continental, Perkins (V12, turbodiesel)', rpm=(750, 2500), lay=[('leob', 0, -3, -7, 1, .4), ('leoa', -9, -1, 0, 1, .4), ('dump', -20, -10, -6, 1, .4)], eq=[(40, 3), (90, 2), (300, 1), (1200, 1), (4000, 0), (8000, -4)], loud=1, blow=(2300, 5200, -31)),
    12: dict(name='Leyland L60 (two-stroke, opposed pistons)', rpm=(600, 2100), lay=[('gm', 0, -1, -2, 1, .35), ('leoa', -14, -6, -3, 1, .4)], eq=[(40, 0), (90, 3), (250, 3), (900, 2), (2500, 1), (7000, -5)], loud=0, blow=(980, 2300, -29)),
    13: dict(name='Hispano-Suiza HS 110 (flat twelve)', rpm=(700, 2500), lay=[('truck', 0, 0, -2, 1, .4), ('dump', -9, -3, 0, 1, .4), ('leob', -5, -8, -12, 1, .4)], eq=[(40, 2), (90, 3), (300, 1), (1200, 0), (4000, -2), (8000, -6)], loud=0, blow=(1700, 4300, -34)),
    14: dict(name='SACM V8X (diesel with a gas turbine)', rpm=(800, 2500), lay=[('leob', 0, -5, -9, 1, .4), ('dump', -8, 0, 0, 1, .4), ('jet', -8, -6, -5, 0, 0)], eq=[(40, 1), (90, 2), (300, 1), (1200, 0), (4000, 1), (9000, -3)], loud=0, blow=(3100, 6100, -27)),
    15: dict(name='AGT 1500 (gas turbine)', rpm=(900, 3000), lay=[('m1', 0, 0, 0, 0, 0), ('jet', -9, -7, -5, 0, 0)], eq=[(40, 2), (90, 1), (300, 0), (1200, 0), (4000, 1), (9000, -2)], loud=-2, blow=(2050, 4300, -30)),
    16: dict(name='GM 6046 (two two-stroke diesels of six)', rpm=(600, 2150), lay=[('gm', 0, -1, -1, 1, .35), ('gm', -2, -2, -2, 1.019, .4), ('bus', -5, -9, -13, 1, .4)], eq=[(40, 1), (90, 3), (250, 3), (900, 1), (2500, -1), (7000, -7)], loud=0),
    17: dict(name='Bedford Twin-Six (flat twelve, petrol)', rpm=(550, 2250), lay=[('fire', -2, -5, -8, 1, .4), ('db', 0, 0, 0, .98, .45), ('v8', -13, -8, -6, .99, .4)], eq=[(40, 1), (90, 4), (250, 3), (1000, -1), (3000, -4), (7000, -8)], loud=-2),
    18: dict(name='Nuffield Liberty (V12, petrol)', rpm=(480, 1550), lay=[('aero', 0, -1, -3, 1, .5), ('db', -3, 0, 0, 1, .5), ('v8', -16, -12, -9, 1.01, .4)], eq=[(40, 5), (80, 5), (160, 3), (500, 1), (2000, -3), (6000, -7)], loud=1),
    19: dict(name='GTD-1250 (gas turbine)', rpm=(900, 3000), lay=[('jet', 0, 0, 0, 0, 0), ('m1', -5, -6, -7, 0, 0)], eq=[(40, 0), (90, 1), (300, 1), (1200, 1), (4000, 1), (9000, -3)], loud=-1, blow=(2700, 5700, -28)),
    20: dict(name='5TDF (two-stroke, opposed pistons, five cylinders)', rpm=(800, 2800), lay=[('gm', 0, 0, 0, .8333, .4), ('leoa', -14, -7, -3, 1, .4)], eq=[(40, -1), (90, 2), (250, 2), (900, 3), (2500, 2), (7000, -4)], loud=1, blow=(1500, 3700, -27)),
    21: dict(name='Continental AV-1790 (V12, petrol, air-cooled)', rpm=(650, 2750), lay=[('db', 0, 0, 0, 1, .5), ('bmw', -8, -8, -9, 1, .4), ('v8', -10, -6, -5, 1, .4)], eq=[(40, 5), (90, 5), (200, 2), (700, 0), (2500, -1), (7000, -6)], loud=1),
}
def base(k, s):
    """the revs of step s (0 ..) of engine k: idling is the first one"""
    a, b = KINDS[k]['rpm']; return a * Q ** (s * min(1.0, np.log(b / a) / np.log(Q) / (STEPS - 1 + 0.6)))
def lengths(k, s): c = 120 / base(k, s); return max(1, round(LEN / c)) * c
def lay_curve(a, m, b, u): return np.interp(u, [0, 0.5, 1], [a, m, b])
def turbine(clip_id, u, a=0, b=None):
    """no pistons: the colour moves up a little, the high tones more"""
    x = clip(clip_id)[int(a * SR):None if b is None else int(b * SR)]; return calm(speed(x, 0.86 + 0.34 * u), 8)
def whistle(n, f, seed):
    """the blades of a charger or a turbine: a tone that is never quite still"""
    r = np.random.default_rng(seed); w = np.cumsum(r.standard_normal(n)); w = lowp(w - np.linspace(w[0], w[-1], n), 6); w /= np.abs(w).max() + 1e-9; p = 2 * np.pi * np.cumsum(f * (1 + 0.004 * w)) / SR; a = 1 + 0.3 * lowp(r.standard_normal(n), 9) / 0.02; return (np.sin(p) + 0.45 * np.sin(1.5 * p + 1) + 0.3 * np.sin(2.004 * p + 2)) * a
def calm(x, over=5, lo=500):
    """thin tones (a charger's whistle that another engine has not got) down to over dB above what lies around them"""
    n = len(x); X = np.fft.rfft(x); f = np.fft.rfftfreq(n, 1 / SR); h = f[1]; w = lambda a, hz: smooth(np.pad(a, 4096, 'edge'), max(3, int(hz / h) | 1))[4096:-4096]
    p = 10 * np.log10(np.maximum(w(np.abs(X) ** 2, 3), 1e-20)); m = w(p, 90); g = 10 ** (-np.where(f > lo, np.maximum(0, p - m - over), 0) / 20); return np.fft.irfft(X * w(g, 2), n)
_laid = {}
def laid(n, rpm, keep):
    """(the same one is wanted three times)"""
    key = (n, round(rpm, 2), keep)
    if key not in _laid: _laid[key] = even(calm(at_rpm(n, rpm, keep)[0]))
    return _laid[key]
def step(k, s, load):
    """engine k at step s for as long as there is something to cut from: load 1 pulls, 0 runs along"""
    d = KINDS[k]; u = s / (STEPS - 1); rpm = base(k, s); ys = []
    for j, (n, a, m, b, q, keep) in enumerate(d['lay']):
        if n in ('m1', 'jet'): y = turbine(187676 if n == 'm1' else 187734, u, 0.05, 5.6 if n == 'm1' else 12); g = lay_curve(a, m, b, u)
        else:
            y = laid(n, rpm * q, keep); lo = n in ('leob', 'aero', 'bus', 'fire', 'gm'); g = lay_curve(a, m, b, u) + (0 if load else (3 if lo else -5) * (0.4 + 0.6 * u) if len(d['lay']) > 1 and any(z[0] in ('leob', 'aero', 'bus', 'fire', 'gm') for z in d['lay']) else 0)
        ys.append(y / loud(y) * 10 ** (g / 20))
    return ys, rpm, u
def alike(ps):
    """pieces of the same made of one colour (a third of an octave wide), so that one does not hear them take turns"""
    if len(ps) < 2: return ps
    c = 25 * 2 ** (np.arange(26) / 3); N = 65536; k = np.concatenate([c / 2 ** (1 / 6), [c[-1] * 2 ** (1 / 6)]]) / (SR / N); l = []
    for p in ps: s = np.concatenate([[0], np.cumsum(np.abs(np.fft.rfft(p, N)) ** 2)]); l.append(10 * np.log10(np.maximum(np.diff(np.interp(k, np.arange(len(s)), s)), 1e-12)))
    l = np.array(l); m = 10 * np.log10(np.mean(10 ** (l / 10), 0)); return [spec_gain(p, lambda f, d=np.clip(m - v, -9, 9): 10 ** (np.interp(np.log2(np.maximum(f, 10)), np.log2(c), d) / 20)) for p, v in zip(ps, l)]
# how many different pieces: pulling, running along (it idles for minutes: more of the first), from inside
NUM = [[1, 2, 2, 3, 3, 3, 3], [5, 1, 2, 2, 2, 1, 1], [3, 1, 1, 2, 2, 2, 2]]
def bank(k):
    """all pieces of engine k: [set][step][variant]; sets: 0 pulling, 1 running along, 2 heard from inside"""
    d = KINDS[k]; out = []; tilt = lambda load, u: [(60, 1.5 * load), (250, 0), (1000, 2.5 * load - 2 * (1 - load)), (5000, 4 * load - 5 * (1 - load))]
    for z, (load, inside) in enumerate(((1, 0), (0, 0), (1, 1))):
        row = []
        for s in range(STEPS):
            ys, rpm, u = step(k, s, load); cyc = 120 / rpm; L = lengths(k, s); num = NUM[z][s]; parts = []
            for j, y in enumerate(ys): c = cut(y, num, L, FADE, None, cyc); c = c[j % num:] + c[:j % num]; parts.append(c)
            ps = alike([sum(p[i] for p in parts) for i in range(num)]); want = -30.5 + 8.5 * u ** 0.8 + d['loud'] + (0 if load else -3.2 * (0.3 + 0.7 * u)); res = []
            for i, p in enumerate(ps):
                p = eq(p, d['eq']); p = eq(p, tilt(load, u))
                if 'blow' in d: f0, f1, g = d['blow']; w = np.ones(len(p)); f = int(FADE * SR); r = np.sin(np.linspace(0, np.pi / 2, f)); w[:f] = r; w[-f:] = r[::-1]; p = p / loud(p) + whistle(len(p), f0 + (f1 - f0) * u ** 0.85, k * 100 + s * 10 + i) * w * 10 ** ((g + (5 if load else 0) * u) / 20)
                if inside: p = eq(p, [(40, 2), (70, 5), (140, 3), (260, 0), (420, -7), (900, -16), (2500, -27), (8000, -44)])
                g = 10 ** ((want - (3.5 if inside else 0)) / 20); p = p / loud(p) * g; res.append(soft(p, 0.7))
            row.append((res, L))
        out.append(row)
    return out
