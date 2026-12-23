# The fetched parts put together: py tools/geo.py <map>  -> out/<map>/geo.npz (dem 2048x2048 at 1 m, far dem 1024 at 16 m), naip.png (4096, 0.5 m), nir.png (2048: infrared, red, green), far.png (3072, 4 m); what stands on the ground (m) too where it was measured
import numpy as np, os, sys
from PIL import Image
H = os.path.dirname(os.path.abspath(__file__)); MAP = sys.argv[1]; R = os.path.join(H, '..', 'raw', MAP, 'geo'); O = os.path.join(H, '..', 'out', MAP); os.makedirs(O, exist_ok=True)
def tif(f):
    im = Image.open(f); return np.asarray(im, dtype=np.float32)
def join(name, n, ext, rd): return np.concatenate([np.concatenate([rd(os.path.join(R, f'{name}_{j}_{i}.{ext}')) for i in range(n)], 1) for j in range(n)], 0)
if __name__ == '__main__':
    if os.path.exists(os.path.join(O, 'geo_dem.npy')): # (fetch_at.py's)
        L = lambda k: np.load(os.path.join(O, f'geo_{k}.npy')); d, f, up = L('dem'), L('demfar'), np.maximum(L('dsm') - L('dem'), 0); im = Image.fromarray(L('rgb')); n = np.asarray(im.resize((4096, 4096), Image.BOX)); g = L('rgbfar')
        q = np.concatenate([np.asarray(Image.fromarray(L('nir')).resize((2048, 2048), Image.BOX))[..., None], np.asarray(im.resize((2048, 2048), Image.BOX))[..., :2]], -1); im.save(os.path.join(O, 'ortho25.png'))
    else:
        d = join('dem1', 4, 'tif', tif); f = join('dem16', 2, 'tif', tif); up = np.zeros((1, 1), np.float32); rgb = lambda f: np.asarray(Image.open(f).convert('RGB')); n = join('naip', 4, 'png', rgb); q = join('nir', 2, 'png', rgb); g = join('far', 3, 'png', rgb)
    print('dem', d.shape, d.min(), d.max(), 'far', f.shape, f.min(), f.max()); np.savez_compressed(os.path.join(O, 'geo.npz'), dem=d, far=f, up=up)
    for a, k in ((n, 'naip'), (q, 'nir'), (g, 'far')): Image.fromarray(a).save(os.path.join(O, k + '.png'))
    print(n.shape, q.shape, g.shape)
    gy, gx = np.gradient(d); L = np.clip(0.6 + (gx * -0.7 + gy * 0.7), 0, 1); Image.fromarray((L * 255).astype(np.uint8)).resize((1400, 1400), Image.BOX).save(os.path.join(O, 'hill.png'))
    Image.fromarray(g).resize((900, 900), Image.BOX).save(os.path.join(O, 'far_s.png'))
