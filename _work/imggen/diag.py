# Per layer: how far the integer stream is from the float one (relative RMS), and the float stream's size.
import sys, torch
from fixed import *
from biggan import BigGAN
torch.manual_seed(0)
dev = 'cuda'
with torch.no_grad():
    G = BigGAN().eval().to(dev)
    S, ck = load_student(G, sys.argv[1] if len(sys.argv) > 1 else 'model/snap.pt', dev)
    m = from_models(G, S, 0.5, 6)
    m.to(dev)
    gen = torch.Generator().manual_seed(5)
    rc = lambda: int(torch.randint(0, 1000, (1,), generator=gen))
    rs = lambda: int(torch.randint(1, 2 ** 31 - 2, (1,), generator=gen))
    for k in range(int(sys.argv[2]) if len(sys.argv) > 2 else 32):
        m.observe(m.cond(rc(), seed=rs()))
    m.freeze()
    ci = m.cond(rc(), seed=rs())
    tf, ti = [], []
    cond = (ci.double() / (1 << CB)).float().to(dev)
    xf = m.lin.observe(cond)
    xi = m.lin.forward(ci)
    def rep(name, f, i, extra=''):
        f = f.double().cpu(); i = i.double() / SX
        print(f'{name:10s} float std {float(f.std()):8.4f} max {float(f.abs().max()):8.3f}  rel err {float(((i - f) ** 2).mean().sqrt() / f.std()):.4f} {extra}')
    rep('lin', xf, xi, f'P {m.lin.P}')
    for j, b in enumerate(m.front):
        xf = b.observe(xf, cond, ci)
        xi = b.forward(xi, ci)
        rep(f'front{j}', xf, xi, f'P {b.P} amax {[round(a, 2) for a in b.amax]} us/ts/uo/to/v {[(n.us, n.ts, n.uo, n.to_, n.v) for n in b.bn]}')
    xf = m.attn.observe(xf); xi = m.attn.forward(xi)
    rep('attn', xf, xi)
    for j, b in enumerate(m.back[:2]):
        xf = b.observe(xf, cond, ci)
        xi = b.forward(xi, ci)
        rep(f'back{j}', xf, xi)
