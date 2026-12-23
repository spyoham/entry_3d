# Which way to turn each sky so that its sun reaches as much of the circuit as it can (the hills stand in a low sun's way) -> prints it; sky.py's TURN has it
from common import *
G = np.fromfile(os.path.join(OUT, 'ground.f32'), np.float32).reshape(1024, 1024); far = geo()['far']; L = np.load(os.path.join(OUT, 'track.npz')); P = L['p'] if 'p' in L else np.stack([L['x'], L['z']], 1); y0 = bil(G, P[:, 0], P[:, 1], 2.0, 0) + 0.6
for s in json.load(open(os.path.join(OUT, 'sky.json'))):
    el = np.arcsin(s['sun'][1]); a0 = np.degrees(np.arctan2(s['sun'][2], s['sun'][0])); best = []
    for az in range(-180, 180, 10):
        c, t = np.cos(np.radians(az)), np.sin(np.radians(az)); lit = np.ones(len(P), bool)
        for d in np.concatenate([np.arange(4, 200, 4), np.arange(200, 900, 10)]):
            x, z = P[:, 0] + c * d, P[:, 1] + t * d; ok = (x > 0) & (z > 0) & (x < 2046) & (z < 2046); lit &= ~(ok & (bil(G, np.clip(x, 0, 2046), np.clip(z, 0, 2046), 2.0, 0) > y0 + d * np.tan(el)))
        best.append((round(float(lit.mean()), 2), az))
    print(s['name'], 'now az', round(float(a0)), 'lit', [b for b in best if abs((b[1] - a0 + 180) % 360 - 180) <= 5], 'best', sorted(best)[::-1][:6])
