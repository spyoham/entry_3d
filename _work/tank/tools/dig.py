# Dug positions for a bare map: one at every post of the crews (tools/posts.py), others here and there where a tank would look at the point from.   py -3 -X utf8 tools/dig.py mojave [how many others]   -> maps/<name>.json, dug: [x, z, heading, height of the wall]; then bake/mojave.py heights
import json, os, sys, numpy as np
H = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); name = sys.argv[1]; M = os.path.join(H, 'maps', name + '.json'); m = json.load(open(M, encoding='utf8')); f = m['fight']; h = np.fromfile(os.path.join(H, 'out', name, 'p', 'height.bin'), np.float32).reshape(1024, 1024); st = np.hypot(*np.gradient(h, 2.0)); rng = np.random.default_rng(5); cx, cz, _ = f['point']; mid = [np.mean([p[:2] for p in q], 0) for q in f['spawn']]; out = []
at = lambda x, z: float(st[int(z / 2) - 3:int(z / 2) + 4, int(x / 2) - 3:int(x / 2) + 4].max()); head = lambda x, z, k: round(float(np.degrees(np.arctan2((cx * 2 + mid[1 - k][0]) / 3 - x, (cz * 2 + mid[1 - k][1]) / 3 - z))) % 360)
for k in (0, 1):
    for x, z in f['posts'][k]: out.append([x, z, head(x, z, k), 1.2])
for go in range(4000):
    if len(out) >= 10 + int(sys.argv[2] if len(sys.argv) > 2 else 18): break
    k = go % 2; a = rng.random() * 6.283; r = 240 + 520 * rng.random(); x, z = cx + r * np.cos(a), cz + r * np.sin(a)
    # (on its own side of the point, on even ground, not next to another one)
    if not (60 < x < 1988 and 60 < z < 1988) or np.hypot(x - mid[k][0], z - mid[k][1]) > np.hypot(x - mid[1 - k][0], z - mid[1 - k][1]) - 60 or at(x, z) > 0.12 or any(np.hypot(x - q[0], z - q[1]) < 110 for q in out): continue
    out.append([int(x), int(z), head(x, z, k), 1.3])
m['dug'] = out; json.dump(m, open(M, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':')); print(len(out), 'positions')
