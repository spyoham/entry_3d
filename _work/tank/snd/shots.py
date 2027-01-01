# Guns, shells, steel, earth, fire: recordings laid over each other (what is near: the blow itself; what is far: its echoes over the land).
import numpy as np
from lib import *
_c = {}
def raw(i, a=0.0, b=None, stereo=False):
    if (i, stereo) not in _c: _c[i, stereo] = clip(i, stereo)
    x = _c[i, stereo]; return x[int(a * SR):None if b is None else int(b * SR)]
def onset(x, part=0.3, before=0.002):
    """from just before the first strong stroke on"""
    m = np.abs(x if x.ndim == 1 else x.max(1)); k = int(np.argmax(m > part * m[:SR].max())); return x[max(0, k - int(before * SR)):]
def fit(x, sec): n = int(sec * SR); return x[:n] if len(x) >= n else np.concatenate([x, np.zeros((n - len(x),) + x.shape[1:])])
def T(x): return np.arange(len(x)) / SR
def env(x, f): e = f(T(x)); return x * (e if x.ndim == 1 else e[:, None])
def die(x, tau, hold=0.0): return env(x, lambda t: np.exp(-np.maximum(0, t - hold) / tau))
def rise(x, tau): return env(x, lambda t: 1 - np.exp(-t / tau))
def ends(x, up=0.001, down=0.25): return env(x, lambda t: np.minimum(1, t / up) * np.minimum(1, (len(x) / SR - t) / down) ** 1.5)
def late(x, sec): n = int(sec * SR); return np.concatenate([np.zeros((n,) + x.shape[1:]), x])
def mix(sec, *p):
    """(sound, dB) ...: each is made as loud as the others at first (its loudest 0.3 s), then so many dB louder or softer"""
    n = int(sec * SR); st = any(x.ndim > 1 for x, _ in p); y = np.zeros((n, 2) if st else n)
    for x, g in p: x = fit(x, sec); x = x / peak_loud(x) * 10 ** (g / 20); y += x[:, None] if st and x.ndim == 1 else x
    return y
def peak_loud(x, win=0.3):
    z = spec_gain(x, kw); z = z ** 2 if z.ndim == 1 else (z ** 2).sum(1) / 2; w = int(win * SR); return float(np.sqrt(np.convolve(np.add.reduceat(z, np.arange(0, len(z), 480)), np.ones(max(1, w // 480)), 'valid').max() / w)) + 1e-9
def top(x, peak, hard=1.0): x = x / np.abs(x).max(); return np.tanh(x * hard) / np.tanh(hard) * peak
def sub(sec, f0, f1, tau): t = np.arange(int(sec * SR)) / SR; f = f1 + (f0 - f1) * np.exp(-t / 0.07); return np.sin(2 * np.pi * np.cumsum(f) / SR + 0.6) * np.exp(-t / tau) * np.minimum(1, t / 0.0015)
def noise(sec, seed): return np.random.default_rng(seed).standard_normal(int(sec * SR))
def wide(a, b): return np.stack([a, b], 1)
def pan(x, p, far=0.0):
    """to one side (-1 left .. 1 right): softer, later and duller at the other ear"""
    if abs(p) < 0.05: return x if x.ndim > 1 else np.stack([x, x], 1)
    a = x if x.ndim > 1 else np.stack([x, x], 1); k = abs(p); near, off = a.mean(1) * 0.75 + a[:, 0] * 0.25, a.mean(1) * 0.75 + a[:, 1] * 0.25; d = int(0.0006 * k * SR); off = np.concatenate([np.zeros(d), off])[:len(off)]; off = lowp(off, 9000 - 6500 * k, 1) * 10 ** (-9 * k / 20); near = near * 10 ** (1.2 * k / 20); return np.stack([near, off] if p < 0 else [off, near], 1)

# ---- the player's gun. c: 0 .. 3 (under 60 mm, 75 .. 90, 100 .. 105, 115 .. 125), v: which of two
RATE = [1.32, 1.08, 0.95, 0.84]
def shots():
    """the blows: artillery (its microphone overcome by it), a cannon, tanks on a range, a launcher in the open"""
    return dict(art=[onset(raw(239137, 3.0, 5.0)), onset(raw(239137, 5.05, 6.9))], can=[onset(raw(187767, 0.05, 6.0)), onset(raw(187767, 6.25, 12.2))], rng=[onset(raw(184275, 11.9, 17.9)), onset(raw(184275, 6.0, 8.9)), onset(raw(184275, 9.0, 11.9)), onset(raw(184275, 0.0, 1.05))],
                rpg=[onset(raw(249298, 0.0, 3.7)), onset(raw(249298, 3.8, 7.6)), onset(raw(249298, 7.7, 11.2))], crk=onset(raw(414515, 0.8, 5.0)))
def own(c, v, s):
    r = RATE[c]; sec = [2.6, 3.3, 3.8, 4.2][c]; big = c / 3
    blow = speed(s['art'][v], r); tail = speed(s['can'][v], r); tail2 = speed(s['can'][1 - v], r * 0.97); land = speed(s['rpg'][v], r * 0.72); land2 = speed(s['rpg'][2], r * 0.70); roll = speed(s['crk'], r * 0.8)
    mid = mix(sec, (die(blow, 0.16 + 0.08 * big, 0.05), 0), (die(highp(tail, 1500, 2), 0.05, 0.012), -7), (sub(sec, 74 * r, 40 * r, 0.10 + 0.05 * big), -5 + 3 * big))
    side = lambda a, b, d: mix(sec, (rise(die(a, 0.8 + 0.4 * big, 0.1), 0.02), -7), (late(rise(die(b, 1.0 + 0.3 * big, 0.3), 0.06), 0.09 + d), -11), (late(lowp(roll, 1600, 2), 0.16 + d * 2), -10 + 2 * big))
    y = mid[:, None] + wide(side(tail, land, 0.0), side(tail2, land2, 0.021)); y = eq(y, [(30, -6), (60, 2 + 2 * big), (120, 2), (300, -1), (1000, 0), (4000, 1.5 - 2 * big), (9000, -2 - 3 * big)]); return ends(top(y, 0.95, 3.0), 0.0008, 1.2)
def own_in(c, v, s):
    """the same from inside: the hull rings, the breech runs back, the case falls"""
    r = RATE[c]; sec = [1.9, 2.1, 2.3, 2.3][c]; big = c / 3; blow = speed(s['art'][v], r * 0.92); tail = speed(s['can'][v], r * 0.9)
    y = mix(sec, (die(lowp(blow, 480, 2), 0.13 + 0.05 * big, 0.03), 0), (sub(sec, 66 * r, 38 * r, 0.12 + 0.05 * big), 0), (rise(die(lowp(tail, 520, 2), 0.5, 0.1), 0.02), -13), (late(steel_blow(0, v, sec), 0.055), -9), (late(brass(v, sec, r), 0.42 + 0.06 * v), -17 + 3 * (c > 0)))
    return ends(top(eq(y, [(30, -4), (70, 2), (200, 1), (600, 0), (3000, -3), (9000, -9)]), 0.86, 2.2), 0.001, 0.5)
# ---- others' guns: near (under 240 m; v 0 a small one, 1 a large one), in the middle (.. 750 m), far; p: where they are
def other(d, v, p, s):
    air = [onset(raw(431825)), onset(raw(431822)), onset(raw(431827, 0.18))]      # (shotguns far off in the open, laid an octave lower)
    if d == 0: r = [1.12, 0.88][v]; sec = 2.6; y = mix(sec, (die(speed(s['art'][v], r), 0.13, 0.03), 0), (die(speed(s['rng'][v], r), 0.9, 0.1), -4), (rise(die(speed(s['can'][v], r), 0.9, 0.1), 0.02), -9)); a = pan(y, p); b = pan(mix(sec, (late(speed(air[v], r * 0.55), 0.07), 0), (late(speed(s['rpg'][v], r * 0.7), 0.16), -5)), p * 0.3); y = a + b * peak_loud(a) * 10 ** (-10 / 20); y = eq(y, [(40, 0), (90, 2), (400, 0), (2500, -2), (7000, -7)]); return ends(top(y, 0.70, 2.0), 0.001, 0.9)
    if d == 1: r = [1.05, 0.9, 0.98][v]; sec = 3.0; y = mix(sec, (die(speed(s['rng'][v], r), 1.4, 0.3), 0), (speed(air[v], 0.5 * r), 0), (late(speed(s['crk'], 0.8 * r), 0.05), -8)); y = eq(pan(y, p), [(40, -2), (90, 3), (300, 1), (900, -2), (2500, -8), (7000, -20)]); return ends(top(y, 0.46, 1.6), 0.002, 1.1)
    r = [1.0, 0.86][v]; sec = 3.4; y = mix(sec, (speed(air[2 - v], 0.42 * r), 0), (speed(s['rng'][v + 1], 0.8 * r), -3), (late(speed(s['crk'], 0.62), 0.12), -3)); y = eq(pan(lowp(y, 900, 2), p * 0.8), [(40, -2), (90, 2), (220, 1), (500, -4), (1200, -13), (4000, -34)]); return ends(top(y, 0.26, 1.4), 0.004, 1.4)
# ---- steel
def steel_blow(k, v, sec):
    """a heavy thing that strikes steel: doors, sheets, hammers, laid lower than they were"""
    a = [onset(raw(48980)), onset(raw(209772)), onset(raw(164220)), onset(raw(14078)), onset(raw(14060))]; n = [[0, 2], [3, 0], [4, 1]][v % 3]; return mix(sec, (speed(a[n[0]], [0.72, 0.6, 0.5][k]), 0), (speed(a[n[1]], [0.66, 0.55, 0.46][k]), -4))
def brass(v, sec, r):
    """an empty case on the floor: small ones, much slower"""
    x = raw(337233); return mix(sec, (speed(pick(x, v), 0.30 * r), 0), (late(speed(pick(x, v + 1), 0.27 * r), 0.17), -5))
def pick(x, n, least=0.05, apart=0.35):
    """the n-th single stroke of a recording with several"""
    e = np.abs(x); m = e.max(); out = []; i = 0; k = int(apart * SR)
    while i < len(x):
        j = i + int(np.argmax(e[i:] > least * 4 * m)) if (e[i:] > least * 4 * m).any() else len(x)
        if j >= len(x): break
        out.append(j); i = j + k
    a = out[n % len(out)]; b = out[n % len(out) + 1] if n % len(out) + 1 < len(out) else len(x); return x[max(0, a - 96):b - 96]

# ---- shells on their way and what they strike
def whiz(v):
    """a shell that goes by: its crack, the rush after it, from one side to the other"""
    sec = 1.0; r = [1.0, 0.9, 1.1, 0.95][v]; k = onset(raw(182050), 0.4); w = [raw(60002), raw(60023)][v % 2]; w = w[max(0, int(np.argmax(np.abs(w))) - int(0.10 * SR)):]
    y = mix(sec, (die(highp(speed(k, 2.4 * r), 700, 2), 0.02, 0.004), 0), (die(highp(noise(sec, 40 + v), 1800, 2), 0.007), 0), (late(eq(speed(w, 1.25 * r), [(100, -18), (300, -8), (900, 0), (2500, 4), (8000, 2)]), 0.012), -7), (late(die(eq(noise(sec, 60 + v), [(200, -20), (700, 0), (2500, 0), (7000, -10)]), 0.10), 0.006), -11), (late(die(highp(speed(k, 1.8 * r), 500, 2), 0.02, 0.004), 0.11), -13))
    t = T(y); m = np.clip((t - 0.05) / 0.35, 0, 1) * 2 - 1; m = -m if v % 2 else m; L, R = np.sqrt((1 - 0.85 * m) / 2), np.sqrt((1 + 0.85 * m) / 2); return ends(top(np.stack([y * L, y * R], 1), 0.62, 1.8), 0.0005, 0.35)
def struck(v, r=1.0):
    """a plate: hammers on steel, doors, a thud with a ring"""
    return [lambda: mix(1.6, (speed(onset(raw(54850, 0.1, 1.4)), 0.62 * r), 0), (speed(onset(raw(164220)), 0.52 * r), -2), (die(speed(onset(raw(182821, 1.4, 2.9)), 0.5 * r), 0.35), -10)), lambda: mix(1.6, (speed(onset(raw(54850, 1.4, 2.8)), 0.55 * r), 0), (speed(onset(raw(14060)), 0.42 * r), -5), (die(speed(onset(raw(386331, 0.0, 0.14)), 0.45 * r), 0.3), -7)), lambda: mix(1.6, (speed(onset(raw(54850, 2.85, 4.25)), 0.66 * r), 0), (speed(onset(raw(14078)), 0.5 * r), -3), (die(speed(onset(raw(182821, 2.9, 4.3)), 0.44 * r), 0.4), -11))][v % 3]()
def pierce(v):
    """through: the blow, the burst behind it, what flies about inside"""
    sec = 1.7; bits = late(speed(onset(raw(386218)), 0.62), 0.05); y = mix(sec, (speed(onset(raw(209772, 0.2)), 0.95 - 0.1 * v), 0), (struck(v, 0.85), -1), (sub(sec, 88, 42, 0.13), -4), (die(speed(onset(raw(67464)), 0.8), 0.12, 0.02), -4), (bits, -11), (late(die(speed(onset(raw(48980)), 0.75), 0.5), 0.03), -7)); return ends(top(eq(y, [(35, -3), (80, 2), (300, 1), (1500, 0), (6000, -2)]), 0.92, 2.2), 0.0008, 0.5)
def stopped(v): sec = 1.5; y = mix(sec, (struck(v), 0), (sub(sec, 96, 58, 0.08), -7), (die(highp(noise(sec, 70 + v), 2500, 2), 0.004), -9)); return ends(top(y, 0.80, 1.7), 0.0006, 0.5)
def whine(sec, f0, f1, spin, seed):
    """a shell that flies off turning over and over: a tone that falls and beats"""
    r = np.random.default_rng(seed); t = np.arange(int(sec * SR)) / SR; f = f1 + (f0 - f1) * np.exp(-t * 2.6); p = 2 * np.pi * np.cumsum(f) / SR; b = 0.5 + 0.5 * np.sin(2 * np.pi * np.cumsum(spin * np.exp(-t * 0.8)) / SR); n = lowp(r.standard_normal(len(t)), 900, 1); n /= np.abs(n).max(); y = (np.sin(p + 2.2 * n) + 0.45 * np.sin(2.01 * p + 3 * n) + 0.2 * np.sin(3.02 * p)) * (0.25 + 0.75 * b ** 2); return y * np.minimum(1, t / 0.012) * np.exp(-t / 0.42)
def glance(v): sec = 1.7; w = whine(sec, [2900, 2300, 3600][v], [950, 700, 1200][v], [34, 27, 41][v], 80 + v); y = mix(sec, (struck(v, 1.25), 0), (late(w, 0.02), -7), (late(lowp(w, 1200, 2), 0.14), -15)); return ends(top(y, 0.74, 1.6), 0.0006, 0.6)
def hit_far(p, v): sec = 1.1; y = mix(sec, (struck(v + 1, 0.95), 0), (late(speed(onset(raw(431822)), 0.8), 0.02), -8)); return ends(top(eq(pan(lowp(y, 2600, 1), p), [(60, -6), (200, 1), (700, 2), (1800, -2), (5000, -14)]), 0.27, 1.2), 0.001, 0.4)
def burst(p, v):
    """high explosive in the earth"""
    sec = 2.6; a = [onset(raw(189778, 0.0, 1.95)), onset(raw(189778, 4.0, 8.0))][v]; b = onset(raw(171971)); y = mix(sec, (die(speed(a, 0.85), 0.5, 0.05), 0), (die(speed(b, 0.8), 0.9), -2), (sub(sec, 78, 36, 0.16), -3), (late(rise(earth_falls(v, sec), 0.15), 0.2), -15)); return ends(top(eq(pan(y, p * 0.8), [(35, -2), (80, 2), (400, 0), (2500, -1), (8000, -4)]), 0.88, 2.2), 0.001, 0.8)
def earth_falls(v, sec):
    """clods and stones that come down again"""
    r = np.random.default_rng(90 + v); y = np.zeros(int(sec * SR)); n = noise(0.25, 91 + v)
    for _ in range(70): t = 0.12 + 1.5 * r.random() ** 1.3; a = int(t * SR); g = r.random() ** 2 * np.exp(-t * 0.9); d = 0.004 + 0.02 * r.random(); e = min(len(y) - a, len(n)); y[a:a + e] += np.roll(n, r.integers(5000))[:e] * np.exp(-np.arange(e) / SR / d) * g if e > 0 else 0
    return eq(y, [(60, -4), (180, 4), (500, 2), (1500, -2), (5000, -10)])
def soil(p, v): sec = 1.4; y = mix(sec, (die(lowp(speed(onset(raw(67464)), 0.7), 700, 2), 0.09, 0.02), 0), (sub(sec, 92, 48, 0.07), -3), (die(speed(onset(raw(431822)), 0.6), 0.25), -8), (late(earth_falls(v + 2, sec), 0.03), -9)); return ends(top(pan(y, p * 0.8), 0.55, 1.6), 0.001, 0.4)
def burst_far(p): sec = 2.4; y = mix(sec, (speed(onset(raw(431825)), 0.42), 0), (speed(onset(raw(414515, 0.8)), 0.7), -4)); return ends(top(eq(pan(lowp(y, 700, 2), p), [(40, 0), (100, 2), (300, 0), (900, -8), (3000, -26)]), 0.30, 1.4), 0.003, 0.9)
def boom(v):
    """the ammunition of a tank: the blow, a second one, the fire that roars out, thunder over the land"""
    sec = 5.2; a = onset(raw(182797, 0.5)); b = onset(raw(189778, 4.0, 8.4)); t = onset(raw(424136)); f = raw(244926); L = lambda q, d: mix(sec, (die(speed(a, 0.8 * q), 1.5, 0.5), 0), (die(speed(b, 0.72 * q), 0.8, 0.1), 0), (sub(sec, 70, 28, 0.32), 0), (late(speed(b, 0.6 * q), 0.21 + 0.05 * v), -4), (late(rise(die(speed(f, 0.8 * q), 0.9, 0.6), 0.2), 0.25), -8), (late(rise(speed(t, 0.62 * q), 0.4), 0.35 + d), -9), (late(rise(earth_falls(v, sec), 0.3), 0.7), -19))
    return ends(top(eq(wide(L(1.0, 0), L(0.965, 0.03)), [(28, -4), (60, 2), (150, 1), (600, 0), (4000, -2), (9000, -6)]), 0.97, 2.8), 0.001, 1.8)
def boom_far(p): sec = 4.6; y = mix(sec, (speed(onset(raw(189778, 4.0, 8.4)), 0.5), 0), (speed(onset(raw(424136)), 0.55), -3), (speed(onset(raw(414515, 0.8)), 0.55), -2)); return ends(top(eq(pan(lowp(y, 600, 2), p * 0.8), [(30, -2), (70, 3), (200, 0), (600, -6), (2000, -24)]), 0.42, 1.7), 0.004, 2.0)
def brick(v): sec = 1.4; y = mix(sec, (die(speed(onset(raw(67464)), 1.0 - 0.12 * v), 0.25, 0.03), 0), (struck(v, 1.1), -4), (sub(sec, 105, 50, 0.09), -4), (late(speed(onset(raw(386213)), 0.7), 0.06), -14)); return ends(top(y, 0.88, 2.2), 0.0006, 0.4)
def pots(v):
    """smoke pots: one dull thump after the other"""
    sec = 1.4; one = die(eq(speed(onset(raw(67463)), 0.62), [(60, 0), (150, 5), (500, 0), (1500, -8), (5000, -20)]), 0.09, 0.01); y = np.zeros(int(sec * SR)); r = np.random.default_rng(v)
    for k in range(6): a = int((k * 0.042 + 0.012 * r.random()) * SR); g = 0.75 + 0.3 * r.random(); e = min(len(one), len(y) - a); y[a:a + e] += one[:e] * g
    return ends(top(y, 0.60, 1.5), 0.001, 0.4)
# ---- under the tracks, against the hull
def wood(v): sec = 1.0; a = [raw(164472), raw(144890), raw(400653)][v]; a = onset(a, 0.35); y = mix(sec, (speed(a, [0.75, 0.62, 0.55][v]), 0), (late(speed(onset(raw(386224), 0.4), 0.6), 0.04), -8), (late(die(eq(noise(sec, 100 + v), [(300, -20), (2000, 0), (6000, 0), (12000, -12)]), 0.18), 0.06), -20)); return ends(top(y, 0.50, 1.4), 0.002, 0.3)
def wall(v): sec = 2.0; y = mix(sec, (die(speed(onset(raw(332058)), 0.5), 0.12), -6), (sub(sec, 80, 45, 0.10), -4), (die(speed(raw(366086, 0.2 + 0.7 * v), 1.0), 0.8, 0.3), 0), (earth_falls(5 + v, sec), -4)); return ends(top(eq(y, [(50, 0), (200, 2), (1000, 0), (4000, -3), (9000, -10)]), 0.60, 1.6), 0.002, 0.6)
def ram(v): sec = 1.1; y = mix(sec, (die(speed(onset(raw(48980)), [0.7, 0.6, 0.78][v]), 0.17, 0.05), 0), (die(speed(onset(raw(332058)), 0.5), 0.10), -5), (sub(sec, 76, 44, 0.09), -3), (late(speed(onset(raw(406883, 5.75 + 0.6 * v, 7.9)), 0.8), 0.05), -12)); return ends(top(y, 0.62, 1.7), 0.002, 0.35)
def link(v): sec = 1.5; y = mix(sec, (speed(onset(raw(386331, 0.0, 0.8)), 0.5), 0), (late(speed(onset(raw(386213)), 0.5), 0.08), -2), (late(speed(onset(raw(386218)), 0.42), 0.22 + 0.1 * v), -3), (struck(v, 0.9), -4)); return ends(top(y, 0.66, 1.5), 0.001, 0.4)
def tick(v): sec = 0.45; y = mix(sec, (speed(onset(raw(182821, 0.0 + 1.48 * v, 1.4 + 1.48 * v)), 0.8), 0), (die(highp(noise(sec, 110 + v), 3000, 2), 0.003), -4)); return ends(top(die(y, 0.10, 0.01), 0.24, 1.2), 0.0005, 0.12)
# ---- the crew's work
def loader(v):
    """a round out of its rack, into the breech, the breech closes"""
    sec = 1.35; y = mix(sec, (speed(onset(raw(14078)), 0.62), -9), (late(speed(pick(raw(337233), 2 + v), 0.42), 0.10), -14), (late(die(eq(speed(raw(429130, 3.6 + 0.2 * v, 4.6), 0.9), [(100, -6), (400, 3), (1500, 0), (5000, -8)]), 0.25, 0.25), 0.44), -11), (late(die(speed(onset(raw(48980)), 1.05 - 0.05 * v), 0.10, 0.03), 0.92), 0), (late(speed(onset(raw(164220)), 0.75), 0.93), -3)); return ends(top(y, 0.36, 1.2), 0.002, 0.25)
def machine(v):
    """a machine that loads: its motor runs up, the round is pushed in, the breech closes"""
    sec = 2.2; h = motor(1.45, 0.9 + 0.1 * v, 3 + v); y = mix(sec, (h, -4), (speed(onset(raw(14078)), 0.7), -7), (late(speed(raw(386173), 0.8), 0.5), -15), (late(die(speed(raw(395041, 0.1, 0.9), 0.8), 0.25, 0.1), 1.2), -9), (late(die(speed(onset(raw(48980)), 1.1), 0.09, 0.03), 1.68), 0), (late(speed(onset(raw(164220)), 0.8), 1.69), -3)); return ends(top(y, 0.36, 1.2), 0.003, 0.25)
def motor(sec, r, v):
    """hydraulics: they come up and run down"""
    x = raw(340686); x = highp(x, 90, 2); a = int((0.4 + 0.9 * v) * SR) % max(1, len(x) - int((sec * r + 0.2) * SR)); x = x[a:]; y = fit(speed(x, r), sec); t = T(y); return y * np.minimum(1, t / 0.12) * np.minimum(1, (sec - t) / 0.2)
def even_ends(x, f): n = int(f * SR); w = np.ones(len(x)); r = np.sin(np.linspace(0, np.pi / 2, n)); w[:n] = r; w[-n:] = r[::-1]; return x * (w if x.ndim == 1 else w[:, None])
def run(i, at_, sec, r=1.0, stereo=False): return fit(speed(raw(i, stereo=stereo) if not stereo else raw(i, stereo=True), r) if r != 1 and not stereo else raw(i, stereo=stereo), 1e9 if False else len(raw(i, stereo=stereo)) / SR / r)[int(at_ * SR):][:int(sec * SR)]
def level(x, want): return x / loud(x if x.ndim == 1 else x.mean(1)) * 10 ** (want / 20)
def turret(h, v): x = motor(2.0, 1.15 + 0.03 * v, v + 1)[int(0.3 * SR):int((0.3 + TU) * SR)]; x = eq(x, [(80, -10), (200, 0), (800, 3), (2500, 1), (6000, -8)] if h else [(80, -14), (200, -3), (800, 1), (2500, -3), (6000, -16)]); return even_ends(level(x, -29 if h else -36), 0.12)
TU = 0.72
# ---- the tracks: links that rattle over the rollers, the ground under them. s: how fast (0 .. 3), h: 1 heard from inside
TR = 0.80
def tracks(s, h, v):
    q = [0.72, 0.88, 1.05, 1.25][s]; a = speed(raw(406883, 4.4, 8.4), q); n = int(TR * SR); i = int((len(a) - n) * [0.05, 0.42, 0.85][v]); a = a[i:i + n]; b = speed(raw(421154), 0.42 * q); j = int((len(b) - n) * [0.2, 0.55, 0.9][v]); b = b[j:j + n]; c = speed(raw(187676), 0.8 * q); c = highp(c, 60, 2); j = int((len(c) - n) * [0.1, 0.5, 0.9][v]); c = c[j:j + n]
    y = level(a, 0) + level(b, -8 + 2 * s) + level(c, -3); y = level(y, 0)
    # (a link after the other strikes the sprocket)
    f = [9, 18, 31, 46][s]; t = T(y); y = y * (1 + 0.45 * np.sin(2 * np.pi * f * t + v) + 0.25 * np.sin(4 * np.pi * f * t + 1 + v)); y = eq(y, [(50, 1), (120, 2), (400, 0), (1500, 0), (5000, -3), (10000, -8)]); y = eq(y, [(50, 4), (110, 4), (250, 0), (600, -7), (2000, -16), (6000, -30)]) if h else y
    return even_ends(np.tanh(level(y, [-36, -31.5, -28, -25.5][s] - (2 if h else 0)) * 1.5) / 1.5, 0.15)
def squeal(h, v): sec = 1.0; x = raw(395041); a = [0.55, 2.35, 4.2, 5.9][v]; y = speed(x[int(a * SR):int((a + 1.3) * SR)], 0.85); y = fit(highp(y, 500, 2), sec); y = mix(sec, (y, 0), (fit(speed(raw(399453, 0.4 + 0.5 * v, 3.5), 1.1), sec), -4)); y = eq(y, [(300, -14), (900, 0), (2500, 2), (6000, -6)]); y = lowp(y, 1500, 1) if h else y; return ends(level(y, -34 if h else -31), 0.12, 0.4)
# ---- other tanks near by: d 0 under 45 m, 1 farther
OT = 1.35
def others(d, p, v):
    import engines as E
    n = int(OT * SR); e = E.laid(['leoa', 'truck'][v], [1500, 1250][v], 0.5); e = np.concatenate([e, e[::-1]]) if len(e) < n + 4800 else e; e = e[int((len(e) - n) * (0.2 + 0.5 * v)):][:n]; g = E.laid('dump', 1450, 0.5); g = g[int((len(g) - n) * (0.3 + 0.4 * v)):][:n]; k = speed(raw(406883, 4.4, 8.4), 0.95); k = k[int((len(k) - n) * (0.15 + 0.6 * v)):][:n]
    y = level(e, 0) + level(g, -5) + level(k, -5 if d == 0 else -11); y = pan(y, p); y = eq(y, [(50, 0), (120, 2), (500, 0), (2000, -3), (6000, -10)] if d == 0 else [(50, -1), (120, 2), (400, -1), (1200, -9), (4000, -26)]); return even_ends(level(y, -27 if d == 0 else -33), 0.25)
# ---- fire, wind, rain, guns beyond the horizon
FI, AI, RA = 1.5, 6.6, 4.6
def flames(d, v): n = int(FI * SR); a = speed(raw(387924), 0.9); a = a[int((len(a) - n) * (0.1 + 0.4 * v)):][:n]; b = raw(234550, 4.0, 11.0); b = highp(b, 900, 2); b = b[int((len(b) - n) * (0.05 + 0.45 * v)):][:n]; y = level(a, 0) + level(b, -3); y = eq(y, [(60, 1), (200, 1), (1000, 0), (5000, -2)]) if d == 0 else eq(y, [(60, 0), (200, 0), (1000, -4), (5000, -14)]); return even_ends(level(np.tanh(level(y, -18) * 2) / 2, -29 if d == 0 else -36), 0.25)
def air(m, v):
    n = int(AI * SR); at_ = lambda i, u, lo=0: (lambda x: x[int((len(x) - n) * u):][:n])(raw(i, stereo=True) if raw(i, stereo=True).ndim > 1 else np.stack([raw(i), raw(i)], 1)) if len(raw(i)) >= n else loop(i, n, u)
    w = lambda i, u, g: level(at_(i, u), g)
    if m == 0: y = w(427085, [0.05, 0.62][v], -4) + w(398736, [0.1, 0.8][v], -3) + w(390849, [0.2, 0.7][v], -5)
    elif m == 1: y = w(395222, [0.1, 0.7][v], -7) + w(429192, [0.2, 0.75][v], -5) + w(432056, [0.0, 0.4][v], -3) + w(390849, [0.6, 0.1][v], -3)
    else: y = w(422859, [0.1, 0.45][v], 0) + w(432056, [0.1, 0.5][v], -2)
    return even_ends(level(eq(y, [(40, -14), (120, -4), (500, 0), (4000, 1), (9000, -2)]), [-40, -40, -38][m]), 1.6)
def loop(i, n, u):
    """longer than the recording: laid over itself"""
    x = raw(i, stereo=True); x = x if x.ndim > 1 else np.stack([x, x], 1); f = int(0.8 * SR); y = np.zeros((n + 2 * len(x), 2)); a = 0; e = even_ends(x, 0.8)
    while a < n + len(x): y[a:a + len(e)] += e; a += len(e) - f
    return y[int(u * len(x)):][:n]
def rain(h, v): n = int(RA * SR); a = raw(415236, stereo=True); a = a if a.ndim > 1 else np.stack([a, a], 1); a = a[int((len(a) - n) * v):][:n]; b = raw(398739, stereo=True); b = b if b.ndim > 1 else np.stack([b, b], 1); b = b[int((len(b) - n) * (0.2 + 0.6 * v)):][:n]; y = level(b, 0) + level(a, -5 if not h else 0); y = eq(y, [(80, -6), (400, 0), (3000, 1), (9000, -2)] if not h else [(80, 0), (300, 3), (1200, -3), (5000, -12)]); return even_ends(level(y, -30 if not h else -33), 1.0)
def front(v): sec = 5.0; r = np.random.default_rng(120 + v); a = [onset(raw(431827, 0.18)), onset(raw(414515, 0.8)), onset(raw(424136))]; y = np.zeros(int(sec * SR)); n = [2, 3, 1][v]; y = mix(sec, *[(late(speed(a[(v + k) % 3], [0.36, 0.45, 0.4][k % 3]), 0.0 + 0.9 * k + 0.4 * r.random() * (k > 0)), -3 * k) for k in range(n)]); y = lowp(y, 260, 2); z = np.stack([y, late(y, 0.017)[:len(y)]], 1); return ends(level(z, -39), 0.03, 2.0)
# ---- the machine gun beside the gun: pieces of a few shots, their echo runs on under the next piece. m: 0 the war's, 1 newer ones; h: from inside
MGS = 0.5
MG = [dict(shots=5, rate=1.0), dict(shots=6, rate=1.13)]
STROKES = [0.757, 0.888, 1.622, 1.737, 1.850, 2.565, 2.684, 2.804, 2.922, 4.400, 4.508]      # (where the shots of the Maxim gun lie in 160773)
def stroke(q, sec): x = raw(160773); a = int((STROKES[q % 11] - 0.02) * SR); a += int(np.argmax(np.abs(x[a:a + int(0.05 * SR)]) > 0.5 * np.abs(x[a:a + int(0.05 * SR)]).max())) - 24; z = x[a:a + int(sec * SR)]; return z / np.abs(z[:int(0.03 * SR)]).max()
def mgun(m, h, v):
    d = MG[m]; n = d['shots']; sec = MGS + 0.75; y = np.zeros(int(sec * SR)); r = np.random.default_rng(130 + v + m * 7); order = r.permutation(11); iron = speed(onset(raw(182821, 0.0, 0.4)), 1.7); iron = highp(iron, 900, 2); iron /= np.abs(iron).max()
    def lay(z, t, g): a = int(t * SR); e = min(len(z), len(y) - a); y[a:a + e] += z[:e] * g
    for k in range(n):
        t = k * MGS / n + 0.002 * r.random(); one = speed(stroke(order[k], 0.13), d['rate']); lay(one * np.interp(T(one), [0, 0.085, 0.105], [1, 1, 0]), t, 0.88 + 0.2 * r.random())
        if h: lay(iron, t + 0.02, 0.10)
    echo = speed(stroke(10, 1.4), d['rate']); lay(echo * np.interp(T(echo), [0, 0.08, 0.10], [0, 0, 1]), (n - 1) * MGS / n, 1.0)
    y = eq(y, [(60, 2), (150, 5), (500, 1), (2500, 0), (8000, -3)]) if not h else eq(y, [(60, 2), (150, 5), (400, 0), (1200, -7), (5000, -18)]); return ends(top(y, 0.46 if not h else 0.34, 1.7), 0.0006, 0.35)
def mgun_far(p, v):
    """another tank's, 50 to 500 m off: a burst of a second, dull, its echo from the land"""
    n = [9, 11, 7][v]; sec = 2.2; y = np.zeros(int(sec * SR)); r = np.random.default_rng(170 + v); order = r.permutation(11); gap = [0.108, 0.098, 0.112][v]
    def lay(z, t, g): a = int(t * SR); e = min(len(z), len(y) - a); y[a:a + e] += z[:e] * g
    for k in range(n): one = speed(stroke(order[k % 11], 0.2), 0.86); lay(one * np.interp(T(one), [0, 0.1, 0.2], [1, 0.6, 0]), k * gap + 0.004 * r.random(), 0.8 + 0.3 * r.random())
    echo = speed(stroke(10, 1.4), 0.8); lay(echo * np.interp(T(echo), [0, 0.08, 0.10], [0, 0, 1]), (n - 1) * gap, 0.9); z = np.concatenate([np.zeros(int(0.21 * SR)), lowp(y, 700, 2)])[:len(y)]; y = y / np.abs(y).max() + 0.35 * z / np.abs(z).max()
    return ends(top(eq(pan(y, p), [(50, -4), (120, 2), (400, 1), (1200, -4), (3000, -11), (8000, -24)]), 0.21, 1.5), 0.001, 0.8)
# ---- engines that are started; the extinguisher; what the crew hears
def starter(k):
    sec = 2.3; out = {0: lambda: mix(sec, (raw(256808, 0.25), 0), (sub(sec, 60, 34, 0.12), -14)), 1: lambda: mix(sec, (speed(raw(156358, 0.05), 1.15), 0)), 2: lambda: mix(sec, (rising(sec), 0))}[k](); return ends(level(out, -25), 0.02, 0.9)
def rising(sec): x = raw(187734, 1.0, 9.0); t = np.arange(len(x)) / SR; y = warp(x, np.array([0, 8.0]), np.array([1.0, 1.0]), 1 / 0.6); n = int(sec * SR); u = np.linspace(0, 1, n); p = np.cumsum(0.45 + 0.65 * u ** 0.8); z = np.interp(p, np.arange(len(x)), x); return z * (0.15 + 0.85 * u)
def exting(): sec = 1.5; return ends(level(fit(raw(155516)[int(0.1 * SR):], sec), -26), 0.03, 0.5)
def bell(k): f = [[523, 784], [392, 311]][k]; t = np.arange(SR) / SR; u = t - 0.22; return ends(0.16 * (np.sin(2 * np.pi * f[0] * t) * np.exp(-t * 5) + np.where(u > 0, np.sin(2 * np.pi * f[1] * u) * np.exp(-np.maximum(u, 0) * 4), 0)), 0.004, 0.2)
def laser(): sec = 0.22; t = np.arange(int(sec * SR)) / SR; return ends(0.10 * np.sin(2 * np.pi * 1850 * t) * np.exp(-t * 26) + fit(level(speed(onset(raw(386331, 0.0, 0.1)), 2.0), -36), sec), 0.001, 0.05)
# ---- what comes down from the sky, what flies there, a house that falls
def even_loud(x, win=0.05):
    """the same all the time, however loud it was"""
    n = int(win * SR); e = np.sqrt(np.convolve(x ** 2, np.hanning(n) / np.hanning(n).sum(), 'same')) + 0.004 * np.abs(x).max(); return x / e
def whistle(v):
    """a shell on its way down: its tone falls, it comes nearer until it is there"""
    sec = 1.75; r = [0.60, 0.69][v]; a = highp(even_loud(raw(186933, 0.02, 1.2)), 500, 2); a = speed(a, r); a = a[max(0, len(a) - int(sec * SR)):]; w = [raw(60002), raw(60023)][v]; w = w[max(0, int(np.argmax(np.abs(w))) - int(0.8 * SR)):]; y = mix(sec, (a, 0), (late(speed(w, 0.8), 0.55), -3)); t = T(y); y = y * (0.06 + 0.94 * (t / sec) ** 2.2); return ends(top(y, 0.52, 1.3), 0.25, 0.05)
def crumble(v):
    """walls and a roof come down: the crash, stones and glass, what still rolls afterwards"""
    sec = 4.4; r = [0.86, 0.74][v]; y = mix(sec, (die(speed(raw(366086, 0.15 + 1.6 * v, 8.0), r), 1.5, 1.2), 0), (rise(die(speed(raw(245581, 2.05, 6.6), r), 1.3, 0.9), 0.05), -3), (late(speed(raw(132929, 2.9, 7.4), r), 0.5), -6), (late(speed(onset(raw(321143)), r), 0.12), -6), (late(speed(onset(raw(321143)), 0.7 * r), 0.62), -8), (sub(sec, 62, 30, 0.25), -3), (late(earth_falls(8 + v, 3.0), 0.9), -9)); return ends(top(eq(y, [(35, -2), (80, 3), (250, 2), (1000, 0), (4000, -2), (9000, -6)]), 0.86, 2.0), 0.004, 1.5)
# (in all of them it is nearest 3.4 s after the beginning)
def flyby(k): i, at_, g = [(143558, 2.85, 0.60), (143560, 3.75, 0.62), (251963, 2.75, 0.78), (189644, 0.0, 0.44)][k]; sec = 7.2; x = raw(i, at_, at_ + sec); x = late(ends(x, 1.1, 0.3), 1.3) if k == 3 else x; y = eq(fit(x, sec), [(40, -3), (100, 1), (600, 0), (4000, 0), (9000, -4)]); return ends(top(y, g, 1.3), 1.4 if k < 3 else 1.5, 1.6)
P3 = (-1, 0, 1)
def _guns(f): s = shots(); return f(s)
CUES = {
    **{f'own{c}': dict(make=lambda c=c: _guns(lambda s: [own(c, v, s) for v in range(2)])) for c in range(4)},
    **{f'inn{c}': dict(make=lambda c=c: _guns(lambda s: [own_in(c, v, s) for v in range(2)])) for c in range(4)},
    'near': dict(places=3, make=lambda: _guns(lambda s: [other(0, v, p, s) for p in P3 for v in range(2)])), 'mid': dict(places=3, make=lambda: _guns(lambda s: [other(1, v, p, s) for p in P3 for v in range(3)])), 'far': dict(places=3, kbit=64, rate=24000, make=lambda: _guns(lambda s: [other(2, v, p, s) for p in P3 for v in range(2)])),
    'whiz': dict(make=lambda: [whiz(v) for v in range(4)]), 'pen': dict(make=lambda: [pierce(v) for v in range(2)]), 'stop': dict(make=lambda: [stopped(v) for v in range(3)]), 'rico': dict(make=lambda: [glance(v) for v in range(3)]),
    'hitf': dict(places=3, kbit=64, rate=24000, make=lambda: [hit_far(p, v) for p in P3 for v in range(2)]), 'eart': dict(places=3, make=lambda: [burst(p, v) for p in P3 for v in range(2)]), 'soil': dict(places=3, make=lambda: [soil(p, v) for p in P3 for v in range(2)]), 'earf': dict(places=3, kbit=64, rate=24000, make=lambda: [burst_far(p) for p in P3]),
    'boom': dict(make=lambda: [boom(v) for v in range(2)]), 'boof': dict(places=3, kbit=64, rate=24000, make=lambda: [boom_far(p) for p in P3]), 'bric': dict(make=lambda: [brick(v) for v in range(2)]), 'pots': dict(make=lambda: [pots(v) for v in range(2)]),
    'whis': dict(make=lambda: [whistle(v) for v in range(2)]), 'crum': dict(make=lambda: [crumble(v) for v in range(2)]), 'prop': dict(kbit=56, make=lambda: [flyby(0), flyby(1)]), 'jetf': dict(kbit=56, make=lambda: [flyby(2), flyby(3)]),
    'wood': dict(make=lambda: [wood(v) for v in range(3)]), 'wall': dict(make=lambda: [wall(v) for v in range(2)]), 'ram': dict(make=lambda: [ram(v) for v in range(3)]), 'link': dict(make=lambda: [link(v) for v in range(2)]), 'tick': dict(make=lambda: [tick(v) for v in range(4)]),
    'load': dict(make=lambda: [loader(v) for v in range(3)]), 'auto': dict(make=lambda: [machine(v) for v in range(2)]), 'turr': dict(places=2, next='TUP', over=0.12, make=lambda: [turret(h, v) for h in range(2) for v in range(3)]),
    'trak': dict(places=8, next='TRP', over=0.15, make=lambda: [tracks(s, h, v) for h in range(2) for s in range(4) for v in range(3)]), 'sque': dict(places=2, make=lambda: [squeal(h, v) for h in range(2) for v in range(4)]),
    'othe': dict(places=6, next='OTP', over=0.25, kbit=64, rate=24000, make=lambda: [others(d, p, v) for d in range(2) for p in P3 for v in range(2)]), 'fire': dict(places=2, next='FIP', over=0.25, make=lambda: [flames(d, v) for d in range(2) for v in range(3)]),
    'airs': dict(places=3, next='QAL', over=1.6, kbit=80, make=lambda: [air(m, v) for m in range(3) for v in range(2)]), 'rain': dict(places=2, next='RAP', over=1.0, kbit=80, make=lambda: [rain(h, v) for h in range(2) for v in range(2)]), 'warr': dict(kbit=48, rate=24000, make=lambda: [front(v) for v in range(3)]),
    'mgun': dict(places=4, next='MGL', over=0.75, make=lambda: [mgun(m, h, v) for h in range(2) for m in range(2) for v in range(3)]),
    'mgfa': dict(places=3, kbit=64, rate=24000, make=lambda: [mgun_far(p, v) for p in P3 for v in range(3)]),
    'star': dict(places=3, make=lambda: [starter(k) for k in range(3)]), 'exti': dict(make=lambda: [exting()]), 'bell': dict(places=2, make=lambda: [bell(0), bell(1)]), 'lase': dict(make=lambda: [laser()]),
}
