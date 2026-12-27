# The map from above with a grid, what stands in the way, the roads, and what maps/<name>.json says about the battle (spawn, point, posts).   py -3 tools/plan.py rauray [out.png]
import json, sys, os, numpy as np
from PIL import Image, ImageDraw
H = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); name = sys.argv[1]; O = os.path.join(H, 'out', name)
im = Image.open(os.path.join(O, 'albedo.png')).convert('RGB').resize((2048, 2048)); a = np.asarray(im).astype(float); a = np.clip(a * 1.25 + 14, 0, 255).astype(np.uint8); im = Image.fromarray(a); d = ImageDraw.Draw(im)
w = json.load(open(os.path.join(O, 'world.json'), encoding='utf8')); t = w['trees']
for x, z, k, hw, h in t:
    x /= 10; z /= 10; r = hw / 10
    if 0 < x < 2048 and 0 < z < 2048: d.ellipse([x - r, z - r, x + r, z + r], fill=(30, 70, 25) if h > 60 else (60, 110, 45))
for b in w['blocks']:
    x, z, l, q, an = b[0] / 100, b[1] / 100, b[2] / 100, b[3] / 100, b[4] / 10; c, s = np.cos(np.radians(an)), np.sin(np.radians(an))
    d.polygon([(x + c * u * l - s * v * q, z + s * u * l + c * v * q) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))], fill=(220, 90, 70))
for r in json.load(open(os.path.join(O, 'roads.json'))): d.line([tuple(p) for p in r[1]], fill=(235, 220, 170), width=max(2, int(r[0])))
for g in range(0, 2048, 100): d.line([(g, 0), (g, 2047)], fill=(255, 255, 255) if g % 500 == 0 else (150, 150, 150), width=1); d.line([(0, g), (2047, g)], fill=(255, 255, 255) if g % 500 == 0 else (150, 150, 150), width=1); d.text((g + 2, 2), str(g), fill=(255, 255, 0)); d.text((2, g + 2), str(g), fill=(255, 255, 0))
h = np.fromfile(os.path.join(O, 'p', 'height.bin'), np.float32).reshape(1024, 1024)
from itertools import product
for i, j in product(range(50, 1024, 100), repeat=2): d.text((i * 2, j * 2), '%.0f' % h[j, i], fill=(120, 220, 255))
m = json.load(open(os.path.join(H, 'maps', name + '.json'), encoding='utf8')); f = m.get('fight')
if f:
    x, z, r = f['point']; d.ellipse([x - r, z - r, x + r, z + r], outline=(255, 255, 255), width=4)
    for k, c in ((0, (80, 160, 255)), (1, (255, 90, 80))):
        for x, z, a in f['spawn'][k]: d.ellipse([x - 7, z - 7, x + 7, z + 7], fill=c); d.line([(x, z), (x + 25 * np.sin(np.radians(a)), z + 25 * np.cos(np.radians(a)))], fill=c, width=4)
        for x, z in f['posts'][k]: d.rectangle([x - 8, z - 8, x + 8, z + 8], outline=c, width=4)
im.save(sys.argv[2] if len(sys.argv) > 2 else os.path.join(O, 'look_plan.png')); print('ok', h.min(), h.max())
