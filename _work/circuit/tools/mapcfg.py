# A map's settings: maps/<name>.json; where its box lies: cx, cy (m, the UTM zone's own coordinates), 2048 m a side
import json, math, os, sys
H = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(H, '..')
def utm(lat, lon, zone):
    a, f = 6378137.0, 1 / 298.257222101; k0 = 0.9996; e2 = f * (2 - f); ep = e2 / (1 - e2)
    la, lo = math.radians(lat), math.radians(lon) - math.radians(zone * 6 - 183)
    N = a / math.sqrt(1 - e2 * math.sin(la) ** 2); T = math.tan(la) ** 2; C = ep * math.cos(la) ** 2; A = lo * math.cos(la)
    M = a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * la - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * math.sin(2 * la) + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * math.sin(4 * la) - (35 * e2 ** 3 / 3072) * math.sin(6 * la))
    x = k0 * N * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * ep) * A ** 5 / 120) + 500000
    y = k0 * (M + N * math.tan(la) * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * A ** 4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * ep) * A ** 6 / 720))
    return x, y
def load(name): return json.load(open(os.path.join(ROOT, 'maps', name + '.json'), encoding='utf8'))
