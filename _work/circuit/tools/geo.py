# The tiles put together: out/geo.npz (dem 2048x2048 at 1 m, far dem 1024 at 16 m), out/naip.png (4096, 0.5 m), out/far.png
import numpy as np, os, struct
from PIL import Image
H = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(H, '..', 'raw', 'geo'); O = os.path.join(H, '..', 'out')
def tif(f):
    im = Image.open(f); return np.asarray(im, dtype=np.float32)
def join(name, n, ext, rd): return np.concatenate([np.concatenate([rd(os.path.join(R, f'{name}_{j}_{i}.{ext}')) for i in range(n)], 1) for j in range(n)], 0)
if __name__ == '__main__':
    d = join('dem1', 4, 'tif', tif); f = join('dem16', 2, 'tif', tif)
    print('dem', d.shape, d.min(), d.max(), 'far', f.shape, f.min(), f.max())
    np.savez_compressed(os.path.join(O, 'geo.npz'), dem=d, far=f)
    rgb = lambda f: np.asarray(Image.open(f).convert('RGB'))
    n = join('naip', 4, 'png', rgb); Image.fromarray(n).save(os.path.join(O, 'naip.png'))
    q = join('nir', 2, 'png', rgb); Image.fromarray(q).save(os.path.join(O, 'nir.png'))
    g = join('far', 3, 'png', rgb); Image.fromarray(g).save(os.path.join(O, 'far.png'))
    print(n.shape, q.shape, g.shape)
    gy, gx = np.gradient(d); L = np.clip(0.6 + (gx * -0.7 + gy * 0.7), 0, 1); Image.fromarray((L * 255).astype(np.uint8)).resize((1400, 1400), Image.BOX).save(os.path.join(O, 'hill.png'))
    Image.fromarray(n[1200:2600, 600:2000]).save(os.path.join(O, 'crop.png'))
    Image.fromarray(g).resize((900, 900), Image.BOX).save(os.path.join(O, 'far_s.png'))
