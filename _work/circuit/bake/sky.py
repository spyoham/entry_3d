# Poly Haven's skies (.hdr): the sun taken out of the picture (its direction and strength kept as numbers), the light from the rest of the sky as nine
# numbers a colour (spherical harmonics). -> out/sky_<k>.f32 (512 x 2048 x 3, the upper half, light), out/sky.json
from common import *
SK = ['kloofendal_48d_partly_cloudy_puresky', 'qwantani_late_afternoon_puresky', 'qwantani_sunset_puresky', 'kloofendal_overcast_puresky']
TURN = [0, 0, 264, 0] # (degrees: the low sun shines over 88 % of the circuit so, see sunturn.py)
def hdr(f):
    b = open(f, 'rb').read(); i = b.index(b'\n\n') + 2; j = b.index(b'\n', i); h, w = [int(x) for x in b[i:j].split()[1::2]]; p = j + 1; a = np.zeros((h, w, 4), np.uint8); d = np.frombuffer(b, np.uint8)
    for y in range(h):
        assert d[p] == 2 and d[p + 1] == 2; p += 4
        for c in range(4):
            x = 0
            while x < w:
                n = int(d[p]); p += 1
                if n > 128: a[y, x:x + n - 128, c] = d[p]; p += 1; x += n - 128
                else: a[y, x:x + n, c] = d[p:p + n]; p += n; x += n
    e = a[..., 3].astype(np.float64); return a[..., :3] * (2.0 ** (e - 136))[..., None]
out = []
for k, n in enumerate(SK):
    a = hdr(os.path.join(RAW, 'tex', 'sky', n + '.hdr')); h, w = a.shape[:2]; a = np.roll(a, round(TURN[k] / 360 * w), 1); el = (0.5 - (np.arange(h) + 0.5) / h) * np.pi; az = (np.arange(w) + 0.5) / w * 2 * np.pi
    dO = np.cos(el)[:, None] * (np.pi / h) * (2 * np.pi / w); lum = a @ np.array([.2126, .7152, .0722]); D = np.stack([np.cos(el)[:, None] * np.cos(az), np.repeat(np.sin(el)[:, None], w, 1), np.cos(el)[:, None] * np.sin(az)], -1)
    j, i = np.unravel_index(lum[:h // 2].argmax(), (h // 2, w)); s = D[j, i]; pk = lum[j, i]; m = lum > pk * .3; s = (D[m] * lum[m][:, None]).sum(0); s /= np.linalg.norm(s)
    ang = np.degrees(np.arccos(np.clip(D @ s, -1, 1))); ring = (ang > 3.5) & (ang < 5); bg = np.median(a[ring], 0); near = ang < 3.5; sun = np.maximum(a - bg, 0)[near]; E = (sun * np.broadcast_to(dO, lum.shape)[near][:, None]).sum(0)
    b = a.copy(); t = np.clip((ang - 1.2) / 2.3, 0, 1)[..., None]; lim = bg * 2.2 + 0.3; b = np.where(near[..., None], np.minimum(b, lim), b); top = np.percentile(b[:h // 2].max(-1), 99.9); b = np.minimum(b, top)
    up = b[:h // 2]; g = up[-40:].mean((0, 1)); low = np.broadcast_to((up * np.sin(el[:h // 2])[:, None, None] * dO[:h // 2][..., None]).sum((0, 1)) / np.pi * 0.28 + E * max(s[1], 0) / np.pi * 0.28, (h // 2, w, 3))
    F = np.concatenate([up, low]); x, y, z = D[..., 0], D[..., 1], D[..., 2]; Y = [0.282095 + 0 * x, 0.488603 * y, 0.488603 * z, 0.488603 * x, 1.092548 * x * y, 1.092548 * y * z, 0.315392 * (3 * y * y - 1), 1.092548 * x * z, 0.546274 * (x * x - z * z)]
    A = [np.pi] + [2 * np.pi / 3] * 3 + [np.pi / 4] * 5; sh = [[(F[..., c] * Yk * dO).sum() * Ak * ck for c in range(3)] for Yk, Ak, ck in zip(Y, A, [0.282095, .488603, .488603, .488603, 1.092548, 1.092548, .315392, 1.092548, .546274])]
    Eh = [(up[..., c] * np.sin(el[:h // 2])[:, None] * dO[:h // 2]).sum() for c in range(3)]
    print(n, 'sun at', round(np.degrees(np.arcsin(s[1])), 1), 'deg up; az', round(np.degrees(np.arctan2(s[2], s[0])), 1), 'E sun', E.round(2), 'sky', np.round(Eh, 2), 'top', round(top, 2), 'zenith', up[:20].mean((0, 1)).round(3))
    up.astype(np.float32).tofile(os.path.join(OUT, f'sky_{k}.f32')); out.append({'name': n, 'sun': s.tolist(), 'E': E.tolist(), 'top': float(top), 'sh': sh, 'Eh': Eh})
json.dump(out, open(os.path.join(OUT, 'sky.json'), 'w'))
