# What the game will let one hear, worked out beforehand: the revs and gears of a drive as src/sound.js works them out, the pieces it would start (with a sound card's delays), mixed as the accelerator mixes them.
#   py -3 -I -X utf8 snd/drive.py out.wav engine top-speed(km/h) gears [inside]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from lib import *
import engines as E
def drive(k, top, gears, kw_t=11, shift=0.45, secs=36, dt=1 / 60):
    """speed, revs (0 idling .. 1), load, gear at every picture: stands 3 s, pulls away for 17 s, rolls, brakes, turns on the spot, stands"""
    a, b = E.KINDS[k]['rpm']; v = 0.0; r = 0.0; g = 1; sh = 0.0; ld = 0; out = []; R = [(i / gears) ** 1.35 * top / 3.6 for i in range(1, gears + 1)]
    for i in range(int(secs / dt)):
        t = i * dt; th = 1 if 3 < t < 20 else 0; br = 1 if 26 < t < 29 else 0; tn = 1 if 30 < t < 33 else 0
        acc = min(2.2, kw_t / max(v, 1.2)) * 0.62 * th * (sh <= 0) - (0.35 + 0.0022 * v * v) * (v > 0) - 3.5 * br; v = max(0, v + acc * dt)
        u = v / R[g - 1]
        if sh <= 0:
            if u > 0.93 and g < gears and th: g += 1; sh = shift
            elif g > 1 and u < 0.93 * R[g - 2] / R[g - 1] * 0.82: g -= 1; sh = shift * 0.6
        else: sh -= dt
        want = u * 0.97; pull = th
        if th and want < 0.36: want = 0.36
        if tn: want, pull = 0.62, 1
        if sh > 0: pull = 0; want = v / R[g - 1] * 0.9 - 0.05
        want = min(1, max(0, want)); r += (want - r) * (1 - np.exp(-dt * (5 if want > r else 4))); ld = pull
        out.append((v, r, ld, g))
    return np.array(out)
def play(k, B, d, inside=False, dt=1 / 60, seed=1, late=0.010):
    """the voices: a new piece when the last one has come to its cross-over, at the step nearest to the revs"""
    rng = np.random.default_rng(seed); a, b = E.KINDS[k]['rpm']; q = E.base(k, 1) / E.base(k, 0); n = int(round(dt * SR)); y = np.zeros((len(d) + 2) * n); V = []; pos = 1e9; L = 0; s = 0; last = -1; was = 0; log = []
    for i, (v, r, ld, g) in enumerate(d):
        rpm = a + (b - a) * r; x = np.log(rpm / a) / np.log(q)
        if abs(x - s) > 0.62: s2 = int(np.clip(round(x), 0, E.STEPS - 1))
        else: s2 = s
        if pos >= L or (ld > was and pos > 0.22) or (s2 != s and pos > 0.30):
            over = max(0, pos - L) if pos < 1e8 else 0; s = s2; row = B[2 if inside else (0 if ld else 1)][s]; j = rng.integers(len(row[0])); j = (j + 1) % len(row[0]) if j == last and len(row[0]) > 1 else j; last = j
            if len(V) and pos < L: over = 0
            V.append([row[0][j], over * SR, int(rng.uniform(0, late) * SR)]); L = row[1]; pos = over; was = ld; log.append((i * dt, s, ld))
        was = min(was, ld) if ld < was else was
        rate_ = float(np.clip(rpm / E.base(k, s), 0.8, 1.25)); pos += dt * rate_
        for w in V[:]:
            p, at, wait = w; m = n - min(n, wait); w[2] = max(0, wait - n)
            if m <= 0: continue
            z = at + np.arange(m) * rate_; ok = z < len(p) - 1; z = z[ok]; f = z.astype(int); y[i * n + n - m:i * n + n - m + len(z)] += p[f] * (1 - (z - f)) + p[f + 1] * (z - f); w[1] = at + m * rate_
            if w[1] >= len(p) - 1: V.remove(w)
    return y, log
def wobble(x, lo=0.8, hi=9):
    """how much the loudness goes up and down between lo and hi times a second (dB, rms)"""
    e = spec_gain(x, kw) ** 2; n = int(0.05 * SR); e = e[:len(e) // n * n].reshape(-1, n).mean(1); L = 10 * np.log10(e + 1e-9); F = np.fft.rfft(L - np.convolve(np.pad(L, 20, 'edge'), np.ones(41) / 41, 'valid')); f = np.fft.rfftfreq(len(L), 0.05); F[(f < lo) | (f > hi)] = 0; return float(np.std(np.fft.irfft(F, len(L))))
if __name__ == '__main__':
    out, k, top, gears = sys.argv[1], int(sys.argv[2]), float(sys.argv[3]), int(sys.argv[4]); B = E.bank(k); d = drive(k, top, gears); y, log = play(k, B, d, len(sys.argv) > 5); write(out, y); n = int(SR / 60)
    still = d[:, 1]; print(E.KINDS[k]['name'], 'pieces', len(log), 'peak %.2f' % np.abs(y).max(), 'wobble: idling %.2f dB, at speed %.2f dB' % (wobble(y[int(0.5 * SR):int(3 * SR)]), wobble(y[int(15 * SR):int(20 * SR)])), '| the recordings:', ' '.join('%s %.2f' % (z[0], wobble(even(at_x))) for z in E.KINDS[k]['lay'] if z[0] in E.SRC for at_x in [E.source(z[0])[0]] for even in [E.even]))
    print('  gears at', ' '.join('%.1f:%d' % (i / 60, d[i, 3]) for i in range(1, len(d)) if d[i, 3] != d[i - 1, 3]), ' top %.0f km/h' % (d[:, 0].max() * 3.6))
