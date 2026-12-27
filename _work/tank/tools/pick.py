# Which place? Hills and the photograph of the 1950s of some, 6 km a side:  py tools/pick.py
import os, sys, numpy as np
from PIL import Image, ImageDraw
from ign import *
P = {'hill112': (49.1185, -0.4680), 'villers': (49.0830, -0.6350), 'lingevres': (49.1750, -0.6730), 'ormel': (48.8390, 0.1330), 'cramesnil': (49.0600, -0.2950), 'rauray': (49.1560, -0.5680)}
OUT = os.path.join(HERE, '..', 'out', 'pick'); H = 3000
for n in sys.argv[1:] or P:
    x, y = l93(*P[n]); x, y = round(x), round(y); b = (x - H, y - H, x + H, y + H)
    d = dem(*b, 8); s = shade(d, 8); lo, hi = d.min(), d.max(); t = (d - lo) / (hi - lo); rgb = np.stack([0.35 + 0.6 * t, 0.6 + 0.2 * t, 0.35 + 0.3 * t], -1) * s[..., None]
    a = Image.fromarray((np.clip(rgb, 0, 1) * 255).astype(np.uint8)).resize((1000, 1000)); p = Image.fromarray(photo(OLD, *b, 4)).resize((1000, 1000), Image.BOX)
    o = Image.new('RGB', (2010, 1000)); o.paste(a, (0, 0)); o.paste(p, (1010, 0)); g = ImageDraw.Draw(o)
    for q in (0, 1010): g.rectangle((q + 500 - 171, 500 - 171, q + 500 + 171, 500 + 171), outline=(255, 60, 60), width=2)
    g.text((8, 8), f'{n} {x} {y}  {lo:.0f}..{hi:.0f} m', fill=(255, 255, 0)); o.save(os.path.join(OUT, n + '.png')); c = d[375 - 128:375 + 128, 375 - 128:375 + 128]; print(n, x, y, f'{lo:.0f}..{hi:.0f} m; the box {c.min():.0f}..{c.max():.0f}', flush=True)
