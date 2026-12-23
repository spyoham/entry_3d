# The pictures on walls and houses, made from Poly Haven's surfaces (CC0) and drawn by hand here -> out/wt/<name>.png
from common import *
from PIL import ImageDraw, ImageFont, ImageFilter
D = os.path.join(OUT, 'wt'); os.makedirs(D, exist_ok=True); rng = np.random.default_rng(5)
S = 2 # (all sizes and places below are those of pictures half as large)
ph = lambda n, s: Image.open(os.path.join(RAW, 'tex', n, 'Diffuse.jpg')).convert('RGB').resize((s * S, s * S), Image.LANCZOS)
F = lambda s: ImageFont.truetype('C:/Windows/Fonts/malgunbd.ttf', s * S)
class Pen:
    def __init__(self, im): self.d = ImageDraw.Draw(im)
    def sc(self, q): return [self.sc(v) for v in q] if isinstance(q[0], (tuple, list)) else tuple(v * S for v in q)
    def box(self, q): return (q[0] * S, q[1] * S, (q[2] + 1) * S - 1, (q[3] + 1) * S - 1)
    def rectangle(self, q, width=1, **k): self.d.rectangle(self.box(q), width=width * S, **k)
    def ellipse(self, q, **k): self.d.ellipse(self.box(q), **k)
    def rounded_rectangle(self, q, r, **k): self.d.rounded_rectangle(self.box(q), r * S, **k)
    def polygon(self, q, **k): self.d.polygon([tuple(p) for p in self.sc(q)], **k)
    def line(self, q, width=1, **k): self.d.line(self.sc(q), width=width * S, **k)
    def text(self, q, t, **k): self.d.text(self.sc(q), t, **k)
def toned(im, col, amt=1.0):
    """the surface's grain on a colour of its own (0..255)"""
    a = np.asarray(im).astype(np.float32); g = a.mean(-1, keepdims=True); g = g / g.mean(); return Image.fromarray(np.clip(np.array(col, np.float32) * (1 + (g - 1) * amt), 0, 255).astype(np.uint8))
save = lambda n, im: im.save(os.path.join(D, n + '.png'))
# concrete barrier: 4 m x 1 m, one block with a joint, lifting slots and scrapes
c = toned(ph('concrete_wall_007', 256), (176, 174, 168), 0.9).crop((0, 0, 256 * S, 64 * S)); d = Pen(c); d.line((0, 0, 0, 64), fill=(70, 70, 68), width=2); d.line((255, 0, 255, 64), fill=(90, 90, 88)); d.rectangle((60, 54, 84, 64), fill=(60, 58, 55)); d.rectangle((172, 54, 196, 64), fill=(60, 58, 55))
for _ in range(9): x = rng.integers(0, 230); y = rng.integers(20, 50); d.line((x, y, x + rng.integers(15, 60), y + rng.integers(-2, 3)), fill=(60, 60, 60), width=1)
save('barrier', c)
# tyres in stacks, bound with belts: 2.4 m x 1.2 m
a = np.zeros((128 * S, 256 * S, 3), np.float32); yy, xx = np.mgrid[0:128 * S, 0:256 * S] / S; r = 21.33; cx = (np.floor(xx / (2 * r)) + 0.5) * 2 * r; u = (xx - cx) / r; row = (yy % 25.6) / 25.6 * 2 - 1
tread = np.sqrt(np.clip(1 - u * u, 0, 1)); s = tread * np.sqrt(np.clip(1 - 0.8 * row ** 4, 0, 1)); rib = 1 - 0.35 * ((np.arcsin(np.clip(u, -1, 1)) * 9 % 1) < 0.25) * (np.abs(row) < 0.7)
g = 8 + 62 * s * rib; k = (np.floor(xx / (2 * r)) + 3 * np.floor(yy / 25.6)) % 7; g = g * (0.8 + 0.06 * k); a[:] = g[..., None]; a[..., 2] *= 0.97; im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)); d = Pen(im); 
for y in (20, 96): d.rectangle((0, y, 256, y + 5), fill=(120, 116, 104))
save('tyres', im)
im2 = im.copy(); m = np.asarray(im2).astype(np.float32); lum = m.mean(-1, keepdims=True); blk = (np.floor(xx / (2 * r)) % 2 == 0)[..., None]; p = np.where(blk, lum * np.array([3.1, 3.05, 2.95]), lum * np.array([2.7, 0.55, 0.45])); Image.fromarray(np.clip(np.where((yy < 52)[..., None], p, m), 0, 255).astype(np.uint8)).save(os.path.join(D, 'tyrespaint.png'))
# garage doors: a bay of 6 m x 7 m: below a rolled door, above windows and a rail
im = toned(ph('beige_wall_001', 256), (205, 203, 196), 0.6); d = Pen(im); sh = toned(ph('painted_metal_shutter', 200), (170, 172, 176), 0.8); im.paste(sh.crop((0, 0, 200 * S, 112 * S)), (28 * S, 142 * S)); d.rectangle((24, 138, 232, 143), fill=(70, 72, 76)); d.rectangle((24, 138, 28, 256), fill=(70, 72, 76)); d.rectangle((228, 138, 232, 256), fill=(70, 72, 76))
d.rectangle((0, 116, 256, 134), fill=(30, 74, 128)); d.rectangle((0, 114, 256, 116), fill=(230, 230, 230)); 
for x in (14, 96, 178): d.rectangle((x, 30, x + 64, 92), fill=(26, 34, 42)); d.polygon([(x + 4, 90), (x + 30, 32), (x + 44, 32), (x + 18, 90)], fill=(52, 64, 76)); d.rectangle((x, 30, x + 64, 92), outline=(210, 210, 208), width=3); d.line((x + 32, 30, x + 32, 92), fill=(210, 210, 208), width=2)
save('garage', im)
# offices: windows in rows, 4 m x 3.5 m
im = toned(ph('beige_wall_001', 128), (196, 186, 166), 0.7); d = Pen(im); d.rectangle((26, 34, 102, 88), fill=(28, 36, 42)); d.polygon([(30, 86), (60, 36), (76, 36), (46, 86)], fill=(58, 70, 80)); d.rectangle((26, 34, 102, 88), outline=(225, 224, 220), width=3); d.line((64, 34, 64, 88), fill=(225, 224, 220), width=2); d.rectangle((22, 90, 106, 94), fill=(150, 145, 135)); save('office', im)
# the tower's glass, 3 m x 3.4 m
im = Image.new('RGB', (128 * S, 128 * S), (22, 32, 40)); d = Pen(im)
for i in range(128): d.line((0, i, 128, i), fill=(24 + i // 5, 36 + i // 5, 46 + i // 5))
d.rectangle((0, 104, 128, 128), fill=(188, 190, 190)); d.line((0, 0, 0, 128), fill=(200, 200, 200), width=4); d.line((64, 0, 64, 104), fill=(90, 95, 100), width=2); save('glasswall', im)
save('metal', toned(ph('corrugated_iron_02', 256), (206, 207, 205), 0.55)); save('stucco', toned(ph('beige_wall_001', 128), (200, 190, 170), 1.0)); save('roof', toned(ph('metal_plate', 256), (198, 198, 196), 0.25)); save('tiles', ph('clay_roof_tiles_02', 256)); save('planks', toned(ph('wood_planks_grey', 256), (142, 132, 118), 1.0)); save('box', toned(ph('container_side', 256), (225, 225, 224), 0.6))
# rows of seats: aluminium benches, 2 m x 0.8 m (from above and in front)
im = Image.new('RGB', (128 * S, 64 * S), (96, 98, 100)); d = Pen(im); d.rectangle((0, 4, 128, 24), fill=(182, 185, 188)); d.line((0, 14, 128, 14), fill=(150, 153, 156)); d.rectangle((0, 24, 128, 28), fill=(60, 62, 64)); d.rectangle((0, 44, 128, 56), fill=(150, 153, 155)); save('bench', im)
# boards: six of 256 x 64
B = [('광선 서킷', (18, 52, 110), (255, 255, 255)), ('ENTRY 가속기', (0, 150, 105), (255, 255, 255)), ('RAY CIRCUIT', (200, 26, 30), (255, 255, 255)), ('엔트리', (0, 184, 148), (255, 255, 255)), ('3.6 km · 11 코너', (240, 196, 20), (20, 20, 20)), ('WebGL2 RAY TRACING', (24, 24, 28), (240, 240, 240))]
S = 4; im = Image.new('RGB', (256 * S, 384 * S))
for i, (t, bg, fg) in enumerate(B):
    d = Pen(im); d.rectangle((0, i * 64, 256, i * 64 + 64), fill=bg); s = 40
    while F(s).getlength(t) > 236 * S: s -= 1
    d.text((128, i * 64 + 32), t, fill=fg, font=F(s), anchor='mm'); d.rectangle((0, i * 64, 255, i * 64 + 63), outline=tuple(int(x * .7) for x in bg))
im.resize((1024, 1024), Image.LANCZOS).save(os.path.join(D, 'boards.png')); S = 2
# signs of 64 x 64: 3 2 1, a curve to the left, to the right, a chequered field, red and white, SOS
im = Image.new('RGB', (256 * S, 128 * S), 'white'); d = Pen(im)
for i, t in enumerate('321'): d.rectangle((i * 64, 0, i * 64 + 63, 63), fill=(250, 250, 248), outline=(20, 20, 20), width=3); d.text((i * 64 + 32, 30), t, fill=(200, 20, 20) if t == '1' else (20, 20, 20), font=F(48), anchor='mm')
for x in range(8):
    for y in range(8): d.rectangle((192 + x * 8, y * 8, 199 + x * 8, y * 8 + 7), fill=(20, 20, 20) if (x + y) % 2 else (245, 245, 245))
for i, sg in ((0, 1), (1, -1)):
    d.rectangle((i * 64, 64, i * 64 + 63, 127), fill=(245, 200, 20)); 
    for k in range(-1, 3): x = i * 64 + (k * 24 if sg > 0 else 63 - k * 24); d.polygon([(x, 66), (x + sg * 12, 66), (x + sg * 28, 96), (x + sg * 12, 126), (x, 126), (x + sg * 16, 96)], fill=(20, 20, 20))
im2 = im.copy(); d = Pen(im); d.rectangle((128, 64, 191, 127), fill=(235, 235, 235)); 
for k in range(4): d.rectangle((128, 64 + k * 16, 191, 71 + k * 16), fill=(200, 24, 26))
d.rectangle((192, 64, 255, 127), fill=(16, 110, 60)); d.text((224, 95), 'SOS', fill='white', font=F(24), anchor='mm'); save('signs', im)
# a crowd: rows of people, 4 m x 1.2 m
im = Image.new('RGB', (256 * S, 64 * S), (84, 86, 90)); d = Pen(im)
for x in range(4, 256, 11):
    if rng.random() < 0.22: continue
    q = tuple(int(v) for v in rng.choice([[200, 40, 40], [235, 235, 235], [40, 70, 150], [30, 30, 34], [230, 190, 60], [90, 140, 90], [150, 150, 155], [220, 120, 60]]) * rng.uniform(.75, 1.05)); y = 22 + rng.integers(-3, 4); d.ellipse((x + 1, y - 12, x + 8, y - 3), fill=tuple(int(v * rng.uniform(.6, 1.1)) for v in (190, 145, 115))); d.rounded_rectangle((x - 1, y - 2, x + 10, y + 24), 3, fill=q); d.rectangle((x, y + 22, x + 9, 64), fill=(40, 44, 60))
save('crowd', im)
L = sorted(os.listdir(D)); s = Image.new('RGB', (1280, 780), 'gray'); x = y = 0; h = 0
for n in L:
    i = Image.open(os.path.join(D, n))
    if x + i.width > 1280: x = 0; y += h + 4; h = 0
    s.paste(i, (x, y)); x += i.width + 4; h = max(h, i.height)
s.save(os.path.join(OUT, 'v8.png')); print(len(L), 'pictures')
