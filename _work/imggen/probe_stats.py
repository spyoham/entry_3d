# Ranges of everything in the back of the float model (to choose the fixed-point scales).
import torch, torch.nn.functional as F
from biggan import BigGAN, trunc_z, Attn
torch.manual_seed(0)
G = BigGAN().eval().cuda()
T = 0.5
def q(x, p=0.9999):
    x = x.flatten()[::7].abs().float()
    if x.numel() > 4_000_000: x = x[torch.randint(0, x.numel(), (4_000_000,), device=x.device)]
    return float(torch.quantile(x, p)), float(x.max())
st = {}
def note(k, x):
    a, b = q(x)
    o = st.setdefault(k, [0.0, 0.0, 0.0]); o[0] = max(o[0], a); o[1] = max(o[1], b); o[2] = max(o[2], float(x.float().std()))
with torch.no_grad():
    print('gamma', float(G.layers[G.split].gamma), 'embed range', float(G.embed.min()), float(G.embed.max()), 'embed std', float(G.embed.std()))
    for it in range(16):
        n = 2
        z = trunc_z(n, T, device='cuda'); cls = torch.randint(0, 1000, (n,), device='cuda')
        c = G.cond(z, cls)
        x = G.front(c, T)
        note('front_out', x)
        for li, layer in enumerate(G.layers[G.split:]):
            name = f'L{G.split + li}'
            if isinstance(layer, Attn):
                nb, ch, h, w = x.shape
                th = layer.theta(x).view(nb, ch // 8, h * w); ph = F.max_pool2d(layer.phi(x), 2).view(nb, ch // 8, h * w // 4)
                lg = torch.bmm(th.permute(0, 2, 1), ph)
                note('attn.theta', th); note('attn.phi', ph); note('attn.logit', lg)
                at = torch.softmax(lg, -1)
                if it == 0:
                    print('attn keys with p>2^-12 per query: mean', float((at > 2 ** -12).sum(-1).float().mean()), 'max', int((at > 2 ** -12).sum(-1).max()),
                          ' p>2^-8: mean', float((at > 2 ** -8).sum(-1).float().mean()), ' logit max-min mean', float((lg.max(-1).values - lg.min(-1).values).mean()))
                g = F.max_pool2d(layer.g(x), 2).view(nb, ch // 2, h * w // 4)
                note('attn.g', g)
                ag = torch.bmm(g, at.permute(0, 2, 1)).view(nb, ch // 2, h, w)
                o = layer.o(ag); note('attn.o*gamma', o * layer.gamma)
                x = x + layer.gamma * o
                note('attn_out', x)
                continue
            x0 = x
            a = F.relu(layer.bn[0](x, c, T)); note(name + '.a0', a)
            y = layer.conv[0](a); note(name + '.c0', y)
            a = F.relu(layer.bn[1](y, c, T)); note(name + '.a1', a)
            if layer.up: a = F.interpolate(a, scale_factor=2, mode='nearest')
            y = layer.conv[1](a); note(name + '.c1', y)
            a = F.relu(layer.bn[2](y, c, T)); note(name + '.a2', a)
            y = layer.conv[2](a); note(name + '.c2', y)
            a = F.relu(layer.bn[3](y, c, T)); note(name + '.a3', a)
            y = layer.conv[3](a); note(name + '.c3', y)
            if layer.cin != layer.cout: x0 = x0[:, :layer.cin // 2]
            if layer.up: x0 = F.interpolate(x0, scale_factor=2, mode='nearest')
            x = y + x0; note(name + '.out', x)
        a = F.relu(G.bn(x, c, T)); note('final.a', a)
        y = G.rgb(a)[:, :3]; note('rgb.pre', y)
for k, v in st.items():
    print(f'{k:14s} q99.99 {v[0]:9.3f}  max {v[1]:9.3f}  std {v[2]:8.3f}')
