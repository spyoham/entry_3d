# Parts of a picture, larger: py -3 test/crop.py in.png out.png scale "x,y,w,h" ["x,y,w,h" ...]
import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGB'); s = float(sys.argv[3]); ps = [im.crop((x, y, x + w, y + h)).resize((int(w * s), int(h * s)), Image.NEAREST) for x, y, w, h in (map(int, a.split(',')) for a in sys.argv[4:])]
W = max(p.width for p in ps); H = sum(p.height + 6 for p in ps); o = Image.new('RGB', (W, H)); y = 0
for p in ps: o.paste(p, (0, y)); y += p.height + 6
o.save(sys.argv[2])
