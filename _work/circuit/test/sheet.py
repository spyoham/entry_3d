# puts pictures side by side: py -3 test/sheet.py out.png columns width a.png b.png ...
import sys
from PIL import Image
o, c, w = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); im = [Image.open(f).convert('RGB') for f in sys.argv[4:]]; h = round(w * im[0].height / im[0].width); s = Image.new('RGB', (c * w, h * ((len(im) + c - 1) // c)))
for i, m in enumerate(im): s.paste(m.resize((w, h), Image.LANCZOS), (i % c * w, i // c * h))
s.save(o)
