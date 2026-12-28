# What the sounds are made with: reading, filters, loudness, and following an engine's revs through a recording so that it can be laid out at any speed.
#   py -3 -I -X utf8 ...   (numpy only)
import os, struct, wave, numpy as np
SR = 48000
HERE = os.path.dirname(os.path.abspath(__file__)); RAW = os.path.join(HERE, '..', 'raw', 'snd')

def read(f, stereo=False):
    with wave.open(f, 'rb') as w: ch, sw, sr, n = w.getnchannels(), w.getsampwidth(), w.getframerate(), w.getnframes(); b = w.readframes(n)
    if sw == 2: x = np.frombuffer(b, '<i2').astype(np.float64) / 32768
    elif sw == 3: a = np.frombuffer(b, np.uint8).reshape(-1, 3).astype(np.int32); x = ((a[:, 0] << 8 | a[:, 1] << 16 | a[:, 2] << 24) >> 8) / 8388608.0
    else: x = np.frombuffer(b, '<i4').astype(np.float64) / 2147483648
    x = x.reshape(-1, ch); x = x if stereo and ch > 1 else x.mean(1)
    return rate(x, sr, SR)

def rate(x, a, b):
    if a == b: return x
    if x.ndim > 1: return np.stack([rate(x[:, i], a, b) for i in range(x.shape[1])], 1)
    n = len(x); pad = 256; L = 1
    y = np.concatenate([np.zeros(pad), x, np.zeros(pad)]); N = len(y); M = int(round(N * b / a)); F = np.fft.rfft(y); G = np.zeros(M // 2 + 1, complex); k = min(len(F), len(G)); G[:k] = F[:k]; z = np.fft.irfft(G, M) * (M / N); p = int(round(pad * b / a)); return z[p:p + int(round(n * b / a))]

def clip(i, stereo=False): return read(os.path.join(RAW, f'{i}.wav'), stereo)
def write(f, x):
    x = np.asarray(x); ch = 1 if x.ndim == 1 else x.shape[1]
    with wave.open(f, 'wb') as w: w.setnchannels(ch); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x, -1, 1) * 32767).round().astype('<i2').tobytes())

def spec_gain(x, g):
    """x through a filter without delay; g(f) its gain"""
    if x.ndim > 1: return np.stack([spec_gain(x[:, i], g) for i in range(x.shape[1])], 1)
    n = len(x); N = int(2 ** np.ceil(np.log2(n + SR // 2))); F = np.fft.rfft(x, N); return np.fft.irfft(F * g(np.fft.rfftfreq(N, 1 / SR)), N)[:n]
def lowp(x, f, o=4): return spec_gain(x, lambda h: 1 / np.sqrt(1 + (h / f) ** (2 * o)))
def highp(x, f, o=4): return spec_gain(x, lambda h: 1 / np.sqrt(1 + (f / np.maximum(h, 1e-3)) ** (2 * o)))
def curve(pts):
    """gain in dB at some frequencies, straight between them on a scale of octaves"""
    f, d = np.log2([p[0] for p in pts]), [p[1] for p in pts]; return lambda h: 10 ** (np.interp(np.log2(np.maximum(h, 1)), f, d) / 20)
def eq(x, pts): return spec_gain(x, curve(pts))
def causal(x, f, kind):
    """a filter that does not ring before a shot (one pole twice)"""
    k = np.exp(-2 * np.pi * f / SR); y = x
    for _ in range(2):
        n = int(min(len(y), 12 / (1 - k))); h = (1 - k) * k ** np.arange(n); N = int(2 ** np.ceil(np.log2(len(y) + n))); l = np.fft.irfft(np.fft.rfft(y, N) * np.fft.rfft(h, N), N)[:len(y)]; y = l if kind == 'low' else y - l
    return y

def smooth(x, n): w = np.hanning(n + 2)[1:-1]; N = int(2 ** np.ceil(np.log2(len(x) + n))); y = np.fft.irfft(np.fft.rfft(x, N) * np.fft.rfft(w / w.sum(), N), N); return y[n // 2:n // 2 + len(x)]
# ---- how loud it is to an ear (the weighting of BS.1770: little below 60 Hz, a little more above 2 kHz)
def kw(h): h = np.maximum(h, 1e-3); return (h / 38) ** 2 / (1 + (h / 38) ** 2) * (1 + 0.585 * (h / 1700) ** 2 / (1 + (h / 1700) ** 2))
def rms(x): return float(np.sqrt(np.mean(np.square(x))) + 1e-12)
def loud(x): return rms(spec_gain(x, kw) if x.ndim == 1 else spec_gain(x, kw) * np.sqrt(x.shape[1]))
def db(v): return 20 * np.log10(np.maximum(v, 1e-9))
def soft(x, top, hard=1.0): return np.tanh(x * hard / top) * top / np.tanh(hard) if hard else x

def bands(x, per=3, lo=25, hi=16000):
    """the level in bands of a third of an octave (dB); their middles"""
    N = int(2 ** np.ceil(np.log2(min(len(x), SR * 4)))) ; N = min(N, 65536); w = np.hanning(N); y = x if len(x) >= N else np.concatenate([x, np.zeros(N - len(x))]); k = max(1, (len(y) - N) // (N // 2) + 1); P = np.mean([np.abs(np.fft.rfft(y[i * N // 2:i * N // 2 + N] * w)) ** 2 for i in range(k)], 0) / (w ** 2).sum() / SR * 2
    c = lo * 2 ** (np.arange(int(np.log2(hi / lo) * per) + 1) / per); cs = np.concatenate([[0], np.cumsum(P)]); df = SR / N; at = lambda f: np.interp(f / df + 0.5, np.arange(len(cs)), cs); h = 2 ** (0.5 / per); return c, 10 * np.log10(np.maximum((at(c * h) - at(c / h)) * df, 1e-14))
def shape(x, target, most=12, per=3, amount=1.0):
    """x with the levels of its bands moved towards target (a function of f: dB), its own loudness kept"""
    c, b = bands(x, per); t = target(c); d = t - b; w = kw(c) ** 2 * 10 ** (b / 10); d = d - (d * w).sum() / w.sum(); d = np.convolve(np.pad(d, 1, 'edge'), [0.25, 0.5, 0.25], 'valid'); return eq(x, list(zip(c, np.clip(d * amount, -most, most))))

# ---- an engine's revs
def track(x, lo, hi, win=0.4, hop=0.05, harm=10, stiff=60, top=900):
    """how high the row of lines lies in every hop (Hz), found as the smoothest way through the best rows"""
    q = int(SR // (top * 4)); y = lowp(x, top * 1.3, 6)[::q]; s = SR / q; N = int(win * s); H = int(hop * s); w = np.hanning(N); F = 8192; n = max(1, (len(y) - N) // H + 1)
    S = 20 * np.log10(np.abs(np.stack([np.fft.rfft(y[i * H:i * H + N] * w, F) for i in range(n)])) + 1e-7); fr = np.arange(F // 2 + 1) * s / F; W = int(60 / fr[1]) | 1
    B = np.stack([np.convolve(np.pad(r, W // 2, 'edge'), np.ones(W) / W, 'valid') for r in S]); D = np.clip(S - B, -6, 18); g = np.exp(np.arange(np.log(lo), np.log(hi), 0.004)); R = np.zeros((n, len(g)))
    for j, f0 in enumerate(g): h = np.arange(1, harm + 1) * f0; h = h[h < top]; R[:, j] = D[:, np.round(h / fr[1]).astype(int)].mean(1) - 0.35 * D[:, np.round((h - f0 / 2) / fr[1]).astype(int)].mean(1)
    C = R[0].copy(); back = np.zeros((n, len(g)), int); m = 12
    for i in range(1, n):
        best = np.full(len(g), -1e9); src = np.zeros(len(g), int)
        for d in range(-m, m + 1): v = np.full(len(g), -1e9); a, b = max(0, d), min(len(g), len(g) + d); v[a:b] = C[a - d:b - d] - stiff * (d * 0.004) ** 2 * 25; u = v > best; best[u] = v[u]; src[u] = (np.arange(len(g)) - d)[u]
        C = best + R[i]; back[i] = src
    j = int(C.argmax()); p = [j]
    for i in range(n - 1, 0, -1): j = back[i][j]; p.append(j)
    f = g[np.array(p[::-1])]; f = np.convolve(np.pad(f, 2, 'edge'), np.ones(5) / 5, 'valid'); return np.arange(n) * H / s + win / 2, f, np.array([R[i][k] for i, k in enumerate(p[::-1])])

def warp(x, t, f, to):
    """x laid out so that its row lies at `to` Hz all the time (to may be a list over the turns): tape speed, so everything in it moves along"""
    tt = np.arange(len(x)) / SR; f0 = np.interp(tt, t, f); ph = np.concatenate([[0], np.cumsum(f0)[:-1]]) / SR; n = int(ph[-1] / to * SR * 2); want = np.arange(n) * to / (2 * SR); at = np.interp(want, ph, np.arange(len(x)))
    up = rate(x, 1, 2); a = at * 2; i = np.clip(a.astype(int), 1, len(up) - 3); u = a - i; y0, y1, y2, y3 = up[i - 1], up[i], up[i + 1], up[i + 2]; z = y1 + 0.5 * u * (y2 - y0 + u * (2 * y0 - 5 * y1 + 4 * y2 - y3 + u * (3 * (y1 - y2) + y3 - y0))); return rate(z, 2, 1)
def speed(x, r):
    """as a tape that runs r times as fast: below 1 lower and longer"""
    return warp(x, np.array([0, 1.0]), np.array([1.0, 1.0]), r) if r != 1 else x
