# What the survey of Hesse gives for a map (maps/<map>.json: "utm": the north-west corner of its 2048 m box, EPSG:25832) -> raw/<map>/: py -3 -X utf8 tools/fetch_fulda.py fulda [part ...]
#   dem.npy   heights every metre, 2560 a side (256 m more on every side)       top.npy  the same with trees and roofs      far.npy, fartop.npy  every 16 m, 1024 a side
#   mid.npy, midtop.npy   every 8 m, 1536 a side (the land of the far picture)    now.png  the photograph, half a metre, 5120 a side      nowfar.png  4 m, 3072 a side
#   use.json  land use and buildings of the cadastre: places in metres from the box's corner (x east, z south)
import sys, time; from hvbg import *
MAP = sys.argv[1] if len(sys.argv) > 1 else 'fulda'; ROOT = os.path.join(HERE, '..'); CFG = json.load(open(os.path.join(ROOT, 'maps', MAP + '.json'), encoding='utf8')); O = os.path.join(ROOT, 'raw', MAP); os.makedirs(O, exist_ok=True)
X, Y = CFG['utm']; PARTS = sys.argv[2:] or ['dem', 'top', 'mid', 'far', 'now', 'nowfar', 'use']; box = lambda m: (X - m, Y - 2048 - m, X + 2048 + m, Y + m)
for p in PARTS:
    t = time.time()
    if p in ('dem', 'top'): a = heights('dgm1' if p == 'dem' else 'dom1', *box(256), 1); np.save(os.path.join(O, p + '.npy'), a); print(p, a.shape, a.min(), a.max())
    if p in ('mid', 'far'):
        for k, n in (('dgm1', p + '.npy'), ('dom1', p + 'top.npy')): a = heights(k, *box(5120 if p == 'mid' else 7168), 8 if p == 'mid' else 16); np.save(os.path.join(O, n), a); print(n, a.shape, a.min(), a.max())
    if p == 'now': Image.fromarray(photo(*box(256), 0.5)).save(os.path.join(O, 'now.png'))
    if p == 'nowfar': Image.fromarray(photo(*box(5120), 4)).save(os.path.join(O, 'nowfar.png'))
    if p == 'use':
        loc = lambda f: {**{k: v for k, v in f.items() if k != 'rings'}, 'rings': [[(round(x - X, 2), round(Y - z, 2)) for x, z in r] for r in f['rings']]}
        j = {n: [loc(f) for f in shapes('ave:' + n, *box(256))] for n in ('Nutzung', 'GebaeudeBauwerk')}; json.dump(j, open(os.path.join(O, 'use.json'), 'w', encoding='utf8'), ensure_ascii=False); print({k: len(v) for k, v in j.items()})
    print(p, round(time.time() - t, 1), 's', flush=True)
