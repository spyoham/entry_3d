# A sheet to look at: for some classes, the student's picture (float, with its stored weights) over the teacher's.
#   py -3.12 sheet.py model/studentA.pt out/sheet.png 207,980,985,1,980+985:5 [seed]
import sys, torch
import torch.nn.functional as F
from PIL import Image
from fixed import *
from biggan import BigGAN
dev = 'cuda'
with torch.no_grad():
    G = BigGAN().eval().to(dev)
    S, ck = load_student(G, sys.argv[1], dev)
    m = from_models(G, S, 0.5, 6)
    seed0 = int(sys.argv[4]) if len(sys.argv) > 4 else 7
    top, bot = [], []
    for k, spec in enumerate(sys.argv[3].split(',')):
        # a class, or a+b:mix (mix 0..16, of the second) with the same seed for all of that kind
        if '+' in spec:
            ab, mix = spec.split(':')
            ca, cb = (int(c) for c in ab.split('+'))
            ci = m.cond(ca, cb, int(mix), seed0, 64)
        else:
            ci = m.cond(int(spec), seed=seed0 + k)
        cond = (ci.double() / (1 << CB)).float().to(dev)
        a = G.back(S(cond)[2].float(), cond, 0.5).float()
        b = G.back(G.front(cond, 0.5), cond, 0.5).float()
        top.append(F.interpolate(a, size=192, mode='area')[0])
        bot.append(F.interpolate(b, size=192, mode='area')[0])
    grid = torch.cat((torch.cat(top, 2), torch.cat(bot, 2)), 1)
    Image.fromarray(((grid.permute(1, 2, 0).clamp(-1, 1) + 1) * 127.5).round().byte().cpu().numpy()).save(sys.argv[2])
