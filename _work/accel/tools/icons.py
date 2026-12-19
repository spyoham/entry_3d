# The extension's icons (엔트리 가속기/icons/icon16.png … icon128.png): a blue tile with a white
# fast-forward mark. Drawn large and scaled down; the tile fills 96 of 128 pixels as the Chrome
# Web Store asks (the rest is clear).
#   py -3 _work/accel/tools/icons.py
import os
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', '..', '엔트리 가속기', 'icons')
S = 1024  # drawing size


def tile(pad):
    img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    # the tile: a gradient cut to a rounded square
    grad = Image.new('RGBA', (S, S))
    top, bottom = (98, 146, 255), (50, 84, 214)
    px = grad.load()
    for y in range(S):
        k = y / (S - 1)
        c = tuple(round(top[i] + (bottom[i] - top[i]) * k) for i in range(3)) + (255,)
        for x in range(S):
            px[x, y] = c
    mask = Image.new('L', (S, S), 0)
    box = (pad, pad, S - pad, S - pad)
    ImageDraw.Draw(mask).rounded_rectangle(box, radius=round((S - 2 * pad) * 0.23), fill=255)
    img.paste(grad, (0, 0), mask)
    # the mark: two triangles pointing right, with rounded corners
    d = ImageDraw.Draw(img)
    w = S - 2 * pad
    cy = S / 2
    h = w * 0.27          # half height
    tw = w * 0.30         # width of one triangle
    x0 = pad + w * 0.22
    r = w * 0.035         # corner radius
    for i in range(2):
        a = x0 + i * tw * 0.93
        pts = [(a, cy - h), (a, cy + h), (a + tw, cy)]
        d.polygon(pts, fill=(255, 255, 255, 255))
        d.line(pts + [pts[0]], fill=(255, 255, 255, 255), width=round(2 * r), joint='curve')
        for (x, y) in pts:
            d.ellipse((x - r, y - r, x + r, y + r), fill=(255, 255, 255, 255))
    return img


os.makedirs(OUT, exist_ok=True)
for size in (16, 32, 48, 128):
    # small sizes use the whole square (nothing would be left of the mark otherwise)
    pad = round(S * 16 / 128) if size == 128 else round(S * 0.02)
    tile(pad).resize((size, size), Image.LANCZOS).save(os.path.join(OUT, f'icon{size}.png'), optimize=True)
    print(f'icon{size}.png')
