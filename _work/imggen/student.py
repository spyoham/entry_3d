# The small front that replaces BigGAN's (52.9M weights -> about 20M at 3-4 bits a weight).
#   trunk: cond(256) -> 16x16x1024, narrow blocks of the same kind, trained from scratch
#   mid:   the teacher's own blocks 16 -> 64 (layers 4..7), starting from the teacher's weights
# Every weight tensor is a QW: its float values while training starts, and from `enable(bits)` on
# a per-row scale times one of 2^bits levels shared by the layer (what the .ent stores).
import math
import torch, torch.nn as nn, torch.nn.functional as F


class QW(nn.Module):
    def __init__(self, w):
        super().__init__()
        self.w = nn.Parameter(w)
        self.bits = 0
        self.log_s = None
        self.levels = None

    @torch.no_grad()
    def enable(self, bits, iters=25):
        rows = self.w.flatten(1)
        s = rows.std(1).clamp_min(1e-8)
        wn = (rows / s[:, None]).flatten()
        sample = wn[torch.randperm(wn.numel(), device=wn.device)[:2_000_000]]
        k = 2 ** bits
        lv = torch.quantile(sample[:1_000_000].float(), (torch.arange(k, device=wn.device) + 0.5) / k)
        for _ in range(iters):                                   # Lloyd-Max on the sample
            idx = torch.bucketize(sample, (lv[1:] + lv[:-1]) / 2)
            sums = torch.zeros(k, device=wn.device).index_add_(0, idx, sample.float())
            cnt = torch.zeros(k, device=wn.device).index_add_(0, idx, torch.ones_like(sample, dtype=torch.float))
            lv = torch.where(cnt > 0, sums / cnt.clamp_min(1), lv)
            lv, _ = torch.sort(lv)
        self.bits = bits
        self.log_s = nn.Parameter(s.log())
        self.levels = nn.Parameter(lv)

    def scale(self):
        return self.log_s.exp().view(-1, *([1] * (self.w.dim() - 1)))

    def codes(self):
        wn = self.w / self.scale()
        return torch.bucketize(wn, (self.levels[1:] + self.levels[:-1]).detach() / 2)

    def forward(self):
        if not self.bits:
            return self.w
        q = self.scale() * self.levels[self.codes()]
        return q + (self.w - self.w.detach())                     # value q; d/dw = 1, d/dlevels, d/dscale through q


class CBNQ(nn.Module):
    """Conditional batch norm. fixed=(mean, var): the teacher's statistics; else its own running ones."""
    def __init__(self, c, cdim=256, fixed=None, scale=None, offset=None, eps=1e-4):
        super().__init__()
        self.eps = eps
        self.fixed = fixed is not None
        if self.fixed:
            self.register_buffer('mean', fixed[0].clone())
            self.register_buffer('var', fixed[1].clone())
        else:
            self.register_buffer('mean', torch.zeros(c))
            self.register_buffer('var', torch.ones(c))
            self.momentum = 0.003
        self.scale = QW(scale.clone() if scale is not None else torch.zeros(c, cdim))
        self.offset = QW(offset.clone() if offset is not None else torch.zeros(c, cdim))

    def forward(self, x, cond):
        if self.fixed or not self.training:
            mean, var = self.mean, self.var
        else:
            xf = x.float()
            mean = xf.mean((0, 2, 3))
            var = xf.var((0, 2, 3), unbiased=False)
            with torch.no_grad():
                self.mean.lerp_(mean, self.momentum)
                self.var.lerp_(var, self.momentum)
        a = (1 + cond @ self.scale().t()) * torch.rsqrt(var + self.eps)
        b = cond @ self.offset().t() - mean * a
        return x * a[:, :, None, None].to(x.dtype) + b[:, :, None, None].to(x.dtype)

    def affine(self, cond):
        a = (1 + cond @ self.scale().t()) * torch.rsqrt(self.var + self.eps)
        return a, cond @ self.offset().t() - self.mean * a


class SBlock(nn.Module):
    def __init__(self, cin, cout, up, hid=None, teacher=None, t=0.5):
        super().__init__()
        self.cin, self.cout, self.up = cin, cout, up
        if teacher is not None:
            hid = teacher.conv[1].weight.shape[0]
            self.bn = nn.ModuleList([CBNQ(b.means.shape[1], fixed=b.stats(t), scale=b.scale.data, offset=b.offset.data, eps=b.eps) for b in teacher.bn])
            self.w = nn.ModuleList([QW(c.weight.data.clone()) for c in teacher.conv])
            self.b = nn.ParameterList([nn.Parameter(c.bias.data.clone()) for c in teacher.conv])
        else:
            hid = hid or cin // 4
            shapes = [(hid, cin, 1, 1), (hid, hid, 3, 3), (hid, hid, 3, 3), (cout, hid, 1, 1)]
            self.bn = nn.ModuleList([CBNQ(c) for c in (cin, hid, hid, hid)])
            ws = []
            for i, sh in enumerate(shapes):
                w = torch.empty(sh)
                nn.init.kaiming_normal_(w, nonlinearity='relu')
                if i == 3:
                    w.mul_(0.3)
                ws.append(QW(w))
            self.w = nn.ModuleList(ws)
            self.b = nn.ParameterList([nn.Parameter(torch.zeros(sh[0])) for sh in shapes])
        self.hid = hid

    def forward(self, x, cond):
        x0 = x
        x = F.conv2d(F.relu(self.bn[0](x, cond)), self.w[0]().to(x.dtype), self.b[0].to(x.dtype))
        x = F.relu(self.bn[1](x, cond))
        if self.up:
            x = F.interpolate(x, scale_factor=2, mode='nearest')
        x = F.conv2d(x, self.w[1]().to(x.dtype), self.b[1].to(x.dtype), padding=1)
        x = F.conv2d(F.relu(self.bn[2](x, cond)), self.w[2]().to(x.dtype), self.b[2].to(x.dtype), padding=1)
        x = F.conv2d(F.relu(self.bn[3](x, cond)), self.w[3]().to(x.dtype), self.b[3].to(x.dtype))
        if self.cin > self.cout:
            x0 = x0[:, :self.cout]
        elif self.cin < self.cout:
            x0 = F.pad(x0, (0, 0, 0, 0, 0, self.cout - self.cin))
        if self.up:
            x0 = F.interpolate(x0, scale_factor=2, mode='nearest')
        return x + x0


class Student(nn.Module):
    """cond -> the teacher's 64x64x512 front output (and the 16x16 and 32x32 ones on the way)."""
    def __init__(self, G, c0=768, t=0.5, mid_from_teacher=True):
        super().__init__()
        self.c0 = c0
        w = torch.empty(16 * c0, 256)
        nn.init.normal_(w, std=0.02)
        self.gen_z = QW(w)
        self.gen_z_b = nn.Parameter(torch.zeros(16 * c0))
        c16 = G.layers[4].cin                                     # 1024
        self.trunk = nn.ModuleList([
            SBlock(c0, c0, False), SBlock(c0, c0, True),          # 4, 8
            SBlock(c0, c0, False), SBlock(c0, c16, True),         # 8, 16
        ])
        self.mid = nn.ModuleList([SBlock(l.cin, l.cout, l.up, teacher=l if mid_from_teacher else None, t=t) for l in G.layers[4:G.split]])

    def forward(self, cond):
        x = (cond @ self.gen_z().t() + self.gen_z_b).view(-1, 4, 4, self.c0).permute(0, 3, 1, 2)
        x = x.to(memory_format=torch.channels_last)
        hints = []
        for b in self.trunk:
            x = b(x, cond)
            hints.append(x)
        self.hints = hints[:3]                                    # 4x4, 8x8, 8x8: for the training hints only
        f16 = x
        x = self.mid[1](self.mid[0](x, cond), cond)
        f32 = x
        x = self.mid[3](self.mid[2](x, cond), cond)
        return f16, f32, x

    def qws(self):
        """(name, QW, group) for every stored weight tensor; group is 'trunk' or 'mid'."""
        out = [('gen_z', self.gen_z, 'trunk')]
        for g, blocks in (('trunk', self.trunk), ('mid', self.mid)):
            for i, b in enumerate(blocks):
                for j in range(4):
                    out.append((f'{g}{i}.conv{j}', b.w[j], g))
                    out.append((f'{g}{i}.bn{j}.scale', b.bn[j].scale, g))
                    out.append((f'{g}{i}.bn{j}.offset', b.bn[j].offset, g))
        return out

    def enable_qat(self, bits_trunk, bits_mid):
        for name, q, g in self.qws():
            q.enable(bits_trunk if g == 'trunk' else bits_mid)

    def bits_total(self):
        return sum(q.w.numel() * (q.bits or 32) for _, q, _ in self.qws())
