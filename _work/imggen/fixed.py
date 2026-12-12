# The whole generator in 32-bit integers, exactly as the Entry program computes it.
# This file is the specification: the .ent must give the same integers (test/golden.mjs), and the
# float model is only what the integers are measured against (PSNR).
#
#   stream x        : int, real = x / SX                      (the residual stream of BigGAN-deep)
#   activation a    : 0 .. AMAX, real = a * s (s per tensor)  (after BN and ReLU, the input of a conv)
#   weights         : small ints, real = w * sw[row]
#   requant         : a = clamp(floor((floor(acc / 2^P) * M[c] + C[c]) / D[c]), 0, AMAX)
#                     M and C are per image for a conditional BN: derived from the class and z in integers.
#   to the stream   : x = floor((floor(acc / 2^P) * M[c] + D[c] / 2) / D[c]) + B[c]
# All divisions are floor divisions; every product stays inside int32 for the inputs seen in calibration
# (and where one does not, the answer is still the exact integer: Entry numbers are doubles).
#
#   py -3.12 fixed.py back                      the teacher's front in floats, the back in integers: PSNR
#   py -3.12 fixed.py full --ckpt model/x.pt    student front + back in integers: PSNR against the float student
#   py -3.12 fixed.py tiny                      a small random model of the same kind (for testing the .ent)
#   ... --export DIR                            writes DIR/plan.json, codes.bin, golden*.json|bin
import argparse, json, math, os
import torch, torch.nn.functional as F

AB = 13
AMAX = (1 << AB) - 1
SXB = 12
SX = 1 << SXB          # stream units per 1.0
CB = 13                # cond fixed point: cond_int = round(cond * 2^13)
I = torch.int64
LIM = 2 ** 31
PEAK = {}


def peak(name, t):
    PEAK[name] = max(PEAK.get(name, 0), int(t.abs().max()))


def fdiv(a, b):
    return torch.div(a, b, rounding_mode='floor')


def rnd(x):
    return torch.floor(x.double() + 0.5).to(I)


class QT:
    """A stored weight tensor: the integers of the arithmetic, a scale per row, and its stored codes."""
    def __init__(self, ints, sw, bits, codes, table):
        self.i, self.sw, self.bits, self.codes, self.table = ints, sw.double(), bits, codes, [int(v) for v in table]

    @staticmethod
    def uniform(w, bits=8):
        w = w.detach().double().cpu()
        rows = w.flatten(1)
        m = (1 << (bits - 1)) - 1
        sw = rows.abs().amax(1).clamp_min(1e-12) / m
        ints = torch.round(rows / sw[:, None]).to(I).view_as(w)
        return QT(ints, sw, bits, ints + m, list(range(-m, m + 1)) + [0] * ((1 << bits) - 2 * m - 1))

    @staticmethod
    def levels(qw, lmax=255):
        """From a QW of student.py (per row scale times one of 2^bits learned levels)."""
        if not qw.bits:
            return QT.uniform(qw.w, 8)
        lv = qw.levels.detach().double().cpu()
        top = lv.abs().max()
        table = torch.round(lv / top * lmax).to(I)
        codes = qw.codes().cpu()
        sw = qw.log_s.detach().exp().double().cpu() * top / lmax
        return QT(table[codes], sw, qw.bits, codes, table.tolist())

    def f(self, dev):
        return (self.i.double() * self.sw.view(-1, *([1] * (self.i.dim() - 1)))).float().to(dev)

    def layout(self):
        """Codes in the order the .ent keeps them: [row][ky][kx][c] for a conv, [row][c] otherwise."""
        c = self.codes
        if c.dim() == 4:
            c = c.permute(0, 2, 3, 1)
        return c.reshape(c.shape[0], -1)


def dotT(a, wi):
    """a (N, K) ints, wi (C, K) ints -> (N, C) ints, exactly (through float64)."""
    return (a.double() @ wi.double().t()).round().to(I)


def conv(a, wi, pad):
    if pad == 0 or a.shape[1] * a.shape[2] * a.shape[3] < 2_000_000:
        return F.conv2d(a.double(), wi.double(), padding=pad).round().to(I)
    # a big 3x3: by strips of rows (the unfolded input of the whole picture does not fit in memory)
    wd = wi.double()
    h = a.shape[2]
    ap = F.pad(a, (1, 1, 1, 1))
    out = []
    for y in range(0, h, 32):
        out.append(F.conv2d(ap[:, :, y:min(h, y + 32) + 2].double(), wd).round().to(I))
    return torch.cat(out, 2)


def shift_for(maxabs, bits=16):
    """The smallest P with maxabs / 2^P < 2^bits (0 if it already is)."""
    return max(0, math.ceil(math.log2(max(1.0, float(maxabs)) / 2 ** bits)))


def chan_exp(q):
    """Per channel k (0..17) with |q| * 2^k in [2^11, 2^12) where that is possible."""
    return torch.floor(torch.log2(4096 / q.abs().clamp_min(1e-30))).clamp(0, 17).to(I)


class Static:
    """y = floor((accr * M + D / 2) / D) + B: a fixed affine map of an accumulator to integers of a given unit."""
    def __init__(self, u, b, target):
        q = u.double().cpu() * target
        self.k = chan_exp(q)
        self.D = 2 ** self.k
        self.M = rnd(q * self.D)
        self.B = rnd(torch.as_tensor(b, dtype=torch.float64).cpu().expand(q.numel()) * target)

    def __call__(self, accr):
        s = (1, -1) + (1,) * (accr.dim() - 2)
        t = accr * self.M.view(s) + fdiv(self.D, 2).view(s)
        peak('static', t)
        return fdiv(t, self.D.view(s)) + self.B.view(s)

    def plan(self):
        return dict(M=self.M.tolist(), B=self.B.tolist(), k=self.k.tolist())


class FBN:
    """A (conditional) batch norm followed by ReLU and the step to activation integers."""
    def __init__(self, mean, var, eps, S=None, O=None, weight=None, bias=None):
        self.mean = mean.detach().double().cpu()
        self.rs = torch.rsqrt(var.detach().double().cpu() + eps)
        self.cond = S is not None
        self.S, self.O = S, O
        self.ds = self.do = 1.0
        if not self.cond:
            self.weight, self.bias = weight.detach().double().cpu(), bias.detach().double().cpu()

    def to(self, dev):
        self.fmean, self.frs = self.mean.float().to(dev), self.rs.float().to(dev)
        if self.cond:
            self.fS, self.fO = self.S.f(dev), self.O.f(dev)
        else:
            self.fw, self.fb = self.weight.float().to(dev), self.bias.float().to(dev)

    def observe(self, x, cond, ci):
        """Float BN + ReLU; notes how large the two dot products with the cond vector get."""
        if self.cond:
            self.ds = max(self.ds, float(dotT(ci, self.S.i).abs().max()))
            self.do = max(self.do, float(dotT(ci, self.O.i).abs().max()))
            a = (1 + cond @ self.fS.t()) * self.frs
            b = cond @ self.fO.t() - self.fmean * a
            return F.relu(x * a[:, :, None, None] + b[:, :, None, None])
        a = self.frs * self.fw
        return F.relu(x * a[None, :, None, None] + (self.fb - self.fmean * a)[None, :, None, None])

    def prepare(self, u, b, s_out):
        """u: real value of one incoming integer (per channel or a number), b: real bias added before the BN."""
        n = self.mean.numel()
        u = torch.as_tensor(u, dtype=torch.float64).cpu().expand(n)
        b = torch.as_tensor(b, dtype=torch.float64).cpu().expand(n)
        self.s_out = s_out
        if not self.cond:
            q = u * self.rs * self.weight / s_out
            self.k = chan_exp(q)
            self.D = 2 ** self.k
            self.M0 = rnd(q * self.D)
            self.C0 = fdiv(self.D, 2) + rnd((self.bias - (self.mean - b) * self.rs * self.weight) * self.D.double() / s_out)
            return
        q = u * self.rs / s_out
        self.k = chan_exp(q)
        self.D = 2 ** self.k
        self.MQ = rnd(q * self.D)
        Dd = self.D.double()
        self.us = shift_for(2 * self.ds, 15)
        base = self.S.sw * 2.0 ** (14 - CB + self.us)
        self.ts = int(min(24, math.floor(math.log2(32767 / float(base.max())))))
        if self.ts < 0:
            self.us -= self.ts
            self.ts = 0
            base = self.S.sw * 2.0 ** (14 - CB + self.us)
        self.SR = rnd(base * 2.0 ** self.ts)
        self.uo = shift_for(2 * self.do, 15)
        baseo = self.O.sw * Dd / s_out * 2.0 ** (self.uo - CB)
        self.to_ = int(min(24, math.floor(math.log2(32767 / float(baseo.max())))))
        if self.to_ < 0:
            self.uo -= self.to_
            self.to_ = 0
            baseo = self.O.sw * Dd / s_out * 2.0 ** (self.uo - CB)
        self.OR = rnd(baseo * 2.0 ** self.to_)
        MU = (self.mean - b) * self.rs * Dd / s_out
        self.v = min(14, shift_for(MU.abs().max(), 15))
        self.MUr = rnd(MU / 2.0 ** self.v)

    def derive(self, ci):
        """(N, 256) ints -> M (N, C), C (N, C)."""
        if not self.cond:
            n = ci.shape[0]
            return self.M0[None].expand(n, -1), self.C0[None].expand(n, -1)
        DSr = fdiv(dotT(ci, self.S.i), 2 ** self.us)
        G = 16384 + fdiv(self.SR * DSr + (2 ** self.ts >> 1), 2 ** self.ts)
        M = fdiv(self.MQ * G + 8192, 16384)
        DOr = fdiv(dotT(ci, self.O.i), 2 ** self.uo)
        t2 = fdiv(self.OR * DOr, 2 ** self.to_)
        t3 = fdiv(self.MUr * G, 2 ** (14 - self.v))
        peak('bn_derive', self.SR * DSr); peak('bn_derive', self.MQ * G); peak('bn_derive', self.OR * DOr); peak('bn_derive', self.MUr * G)
        return M, fdiv(self.D, 2) + t2 - t3

    def apply(self, accr, M, C):
        t = accr * M[:, :, None, None] + C[:, :, None, None]
        peak('bn', t)
        return fdiv(t, self.D[None, :, None, None]).clamp(0, AMAX)

    def plan(self, tens):
        if not self.cond:
            return dict(cond=0, M0=self.M0.tolist(), C0=self.C0.tolist(), k=self.k.tolist())
        return dict(cond=1, S=tens(self.S), O=tens(self.O), MQ=self.MQ.tolist(), k=self.k.tolist(), SR=self.SR.tolist(), OR=self.OR.tolist(),
                    MUr=self.MUr.tolist(), us=self.us, ts=self.ts, uo=self.uo, to=self.to_, v=self.v)


def act_scale(amax):
    """The activation step: the largest value seen (with a little room) maps to AMAX."""
    return max(amax, 1e-6) * 1.15 / AMAX


class FBlock:
    """One BigGAN-deep block. spec: cin, cout, up, w[4] (QT), b[4], bn[4] (FBN)."""
    def __init__(self, spec):
        self.cin, self.cout, self.up = spec['cin'], spec['cout'], spec['up']
        self.W = spec['w']
        self.b = [x.detach().double().cpu() for x in spec['b']]
        self.bn = spec['bn']
        self.hid = self.W[0].i.shape[0]
        self.P = [0, 0, 0, 0]
        self.amax = [0.0] * 4
        self.ymax = [0.0] * 4

    def to(self, dev):
        self.fw = [w.f(dev) for w in self.W]
        self.fb = [b.float().to(dev) for b in self.b]
        self.fsw = [w.sw.float().to(dev) for w in self.W]
        for b in self.bn:
            b.to(dev)

    def skip(self, x):
        if self.cin > self.cout:
            x = x[:, :self.cout]
        elif self.cin < self.cout:
            x = F.pad(x, (0, 0, 0, 0, 0, self.cout - self.cin))
        if self.up:
            x = x.repeat_interleave(2, 2).repeat_interleave(2, 3)
        return x

    def observe(self, x, cond, ci):
        pads = (0, 1, 1, 0)
        a = self.bn[0].observe(x, cond, ci)
        self.amax[0] = max(self.amax[0], float(a.max()))
        for i in range(4):
            if i == 1 and self.up:
                a = a.repeat_interleave(2, 2).repeat_interleave(2, 3)
            y = F.conv2d(a, self.fw[i], padding=pads[i])
            self.ymax[i] = max(self.ymax[i], float((y.abs().amax((0, 2, 3)) / self.fsw[i]).max()))
            y = y + self.fb[i][None, :, None, None]
            if i == 3:
                return y + self.skip(x)
            a = self.bn[i + 1].observe(y, cond, ci)
            self.amax[i + 1] = max(self.amax[i + 1], float(a.max()))

    def freeze(self):
        s = act_scale(self.amax[0])
        self.bn[0].prepare(1.0 / SX, 0.0, s)
        for i in range(3):
            self.P[i] = shift_for(2 * self.ymax[i] / s)
            u = self.W[i].sw * s * 2.0 ** self.P[i]
            s = act_scale(self.amax[i + 1])
            self.bn[i + 1].prepare(u, self.b[i], s)
        self.P[3] = shift_for(2 * self.ymax[3] / s)
        self.out = Static(self.W[3].sw * s * 2.0 ** self.P[3], self.b[3], SX)

    def forward(self, x, ci):
        pads = (0, 1, 1, 0)
        a = self.bn[0].apply(x, *self.bn[0].derive(ci))
        for i in range(3):
            if i == 1 and self.up:
                a = a.repeat_interleave(2, 2).repeat_interleave(2, 3)
            acc = conv(a, self.W[i].i, pads[i])
            peak('conv', acc)
            a = self.bn[i + 1].apply(fdiv(acc, 2 ** self.P[i]), *self.bn[i + 1].derive(ci))
        acc = conv(a, self.W[3].i, 0)
        peak('conv', acc)
        return self.out(fdiv(acc, 2 ** self.P[3])) + self.skip(x)

    def plan(self, tens):
        return dict(t='block', cin=self.cin, cout=self.cout, hid=self.hid, up=int(self.up), w=[tens(w) for w in self.W], P=self.P,
                    bn=[b.plan(tens) for b in self.bn], out=self.out.plan())


class FLin:
    """cond (256) -> the first 4x4 stream (rows of the weight in [y][x][c] order)."""
    def __init__(self, W, b, c0):
        self.W, self.b, self.c0 = W, b.detach().double().cpu(), c0
        self.ymax = 0.0

    def to(self, dev):
        self.fw, self.fb, self.fsw = self.W.f(dev), self.b.float().to(dev), self.W.sw.float().to(dev)

    def shape(self, y):
        return y.view(-1, 4, 4, self.c0).permute(0, 3, 1, 2).contiguous()

    def observe(self, cond):
        y = cond @ self.fw.t()
        self.ymax = max(self.ymax, float((y.abs().amax(0) / self.fsw).max()))
        return self.shape(y + self.fb)

    def freeze(self):
        self.P = shift_for(2 * self.ymax * 2.0 ** CB)
        self.out = Static(self.W.sw * 2.0 ** (self.P - CB), self.b, SX)

    def forward(self, ci):
        acc = dotT(ci, self.W.i)
        peak('lin', acc)
        return self.shape(self.out(fdiv(acc, 2 ** self.P)))

    def plan(self, tens):
        return dict(t='lin', c0=self.c0, w=tens(self.W), P=self.P, out=self.out.plan())


EXPN = 489                                        # exp table: e[d] = round(1024 * exp(-d / 64)), 0 from d = 489 on
EXPT = [int(math.floor(1024 * math.exp(-d / 64) + 0.5)) for d in range(EXPN)] + [0]
XSH = 1 << (SXB - 9)                              # the stream is divided by this before the attention's 1x1 convs (real * 512)
TPB = 9                                           # theta and phi integers: real * 2^9
GQB = 11                                          # g integers: real * 2^11
WB = 12                                           # softmax weights: 12 bits
LSH = 2 * TPB - 6                                 # logits are kept in 1/64ths


class FAttn:
    """Self attention (keys and values max-pooled 2x2), added to the stream. W: dict of QT (rows, C, 1, 1)."""
    def __init__(self, W, gamma):
        self.W, self.gamma = W, float(gamma)
        self.ymax = dict(theta=0.0, phi=0.0, g=0.0, o=0.0)

    def to(self, dev):
        self.fw = {k: w.f(dev) for k, w in self.W.items()}
        self.fsw = {k: w.sw.float().to(dev) for k, w in self.W.items()}

    def observe(self, x):
        n, ch, h, w = x.shape
        y = {k: F.conv2d(x, self.fw[k]) for k in ('theta', 'phi', 'g')}
        for k in y:
            self.ymax[k] = max(self.ymax[k], float((y[k].abs().amax((0, 2, 3)) / self.fsw[k]).max()))
        th = y['theta'].view(n, -1, h * w)
        ph = F.max_pool2d(y['phi'], 2).view(n, -1, h * w // 4)
        g = F.max_pool2d(y['g'], 2).view(n, -1, h * w // 4)
        at = torch.softmax(torch.bmm(th.permute(0, 2, 1), ph), dim=-1)
        ag = torch.bmm(g, at.permute(0, 2, 1)).view(n, -1, h, w)
        yo = F.conv2d(ag, self.fw['o'])
        self.ymax['o'] = max(self.ymax['o'], float((yo.abs().amax((0, 2, 3)) / self.fsw['o']).max()))
        return x + self.gamma * yo

    def freeze(self):
        self.P, self.req = {}, {}
        for k, tb in (('theta', TPB), ('phi', TPB), ('g', GQB)):
            self.P[k] = shift_for(2 * self.ymax[k] * SX / XSH)
            self.req[k] = Static(self.W[k].sw * (XSH / SX) * 2.0 ** self.P[k], 0.0, 2.0 ** tb)
        self.P['o'] = shift_for(2 * self.ymax['o'] * 2.0 ** GQB)
        self.req['o'] = Static(self.gamma * self.W['o'].sw * 2.0 ** (self.P['o'] - GQB), 0.0, SX)

    def mix(self, x):
        """Stream ints -> r (N, G, H, W): the attention weighted mean of g, in g integers."""
        n, ch, h, w = x.shape
        xr = fdiv(x, XSH)
        q = {}
        for k in ('theta', 'phi', 'g'):
            acc = conv(xr, self.W[k].i, 0)
            peak('attn', acc)
            q[k] = self.req[k](fdiv(acc, 2 ** self.P[k]))
        th = q['theta'].view(n, -1, h * w)
        ph = F.max_pool2d(q['phi'].double(), 2).to(I).view(n, -1, h * w // 4)
        g = F.max_pool2d(q['g'].double(), 2).to(I).view(n, -1, h * w // 4)
        out = torch.empty(n, g.shape[1], h * w, dtype=I)
        et = torch.tensor(EXPT, dtype=I)
        self.keys = 0
        for s0 in range(0, h * w, 512):           # by slices of queries (memory)
            lg = (th[:, :, s0:s0 + 512].double().transpose(1, 2) @ ph.double()).round().to(I)      # (n, q, keys)
            peak('attn', lg)
            L = fdiv(lg, 2 ** LSH)
            d = (L.amax(-1, keepdim=True) - L).clamp(max=EXPN)
            e = et[d]
            wt = fdiv(e * (1 << WB), e.sum(-1, keepdim=True))
            self.keys += int((wt > 0).sum())
            ws = wt.sum(-1, keepdim=True)
            num = (wt.double() @ g.double().transpose(1, 2)).round().to(I)                        # (n, q, G)
            peak('attn', num)
            out[:, :, s0:s0 + 512] = fdiv(num + fdiv(ws, 2), ws).transpose(1, 2)
        self.queries = n * h * w
        return out.view(n, -1, h, w)

    def forward(self, x):
        r = self.mix(x)
        acc = conv(r, self.W['o'].i, 0)
        peak('attn', acc)
        return x + self.req['o'](fdiv(acc, 2 ** self.P['o']))

    def plan(self, tens):
        return dict(t='attn', w={k: tens(w) for k, w in self.W.items()}, P=self.P, req={k: r.plan() for k, r in self.req.items()},
                    ch=self.W['theta'].i.shape[1], ct=self.W['theta'].i.shape[0], cg=self.W['g'].i.shape[0])


TANH = [max(0, min(255, int(math.floor((math.tanh((i - 384) / 64) + 1) * 127.5 + 0.5)))) for i in range(769)]


class FFinal:
    """The last BN (not conditional), ReLU, the 3x3 conv to three channels, tanh -> 0..255."""
    def __init__(self, bn, W, b):
        self.bn, self.W, self.b = bn, W, b.detach().double().cpu()
        self.amax = self.ymax = 0.0

    def to(self, dev):
        self.bn.to(dev)
        self.fw, self.fb, self.fsw = self.W.f(dev), self.b.float().to(dev), self.W.sw.float().to(dev)

    def observe(self, x):
        a = self.bn.observe(x, None, None)
        self.amax = max(self.amax, float(a.max()))
        y = F.conv2d(a, self.fw, padding=1)
        self.ymax = max(self.ymax, float((y.abs().amax((0, 2, 3)) / self.fsw).max()))
        return torch.tanh(y + self.fb[None, :, None, None])

    def freeze(self):
        s = act_scale(self.amax)
        self.bn.prepare(1.0 / SX, 0.0, s)
        self.P = shift_for(2 * self.ymax / s)
        self.req = Static(self.W.sw * s * 2.0 ** self.P, self.b, 64.0)

    def forward(self, x):
        a = self.bn.apply(x, *self.bn.derive(torch.zeros(x.shape[0], 1, dtype=I)))
        acc = conv(a, self.W.i, 1)
        peak('conv', acc)
        y = self.req(fdiv(acc, 2 ** self.P))
        return torch.tensor(TANH, dtype=I)[(y + 384).clamp(0, 768)]            # (N, 3, H, W) 0..255

    def plan(self, tens):
        return dict(t='final', c=self.W.i.shape[1], bn=self.bn.plan(tens), w=tens(self.W), P=self.P, req=self.req.plan())


# ---------------------------------------------------------------- the cond vector, in integers
TQN = 4096


def tq_table(t=0.5):
    """Quantiles of the normal cut at +-2, times t, in cond units: z_int = TQ[index]."""
    lo, hi = 0.5 * (1 + math.erf(-2 / math.sqrt(2))), 0.5 * (1 + math.erf(2 / math.sqrt(2)))
    p = lo + (torch.arange(TQN, dtype=torch.float64) + 0.5) / TQN * (hi - lo)
    return rnd(torch.special.ndtri(p) * t * (1 << CB)).tolist()


def lcg(s):
    """Park-Miller by Schrage's method (every step inside int32)."""
    s = 16807 * (s % 127773) - 2836 * (s // 127773)
    return s + 2147483647 if s <= 0 else s


def cond_ints(E, EK, TQ, ca, cb, mix, seed, dv):
    """Class ca mixed with cb (mix 0..16 sixteenths of cb), a seed (1..2^31-2), diversity dv (0..64) -> 256 ints."""
    out = []
    s = seed
    for i in range(128):
        s = lcg(s)
        out.append((TQ[s // 524288] * dv + 32) // 64)
    for i in range(128):
        out.append(((int(E[ca][i]) * (16 - mix) + int(E[cb][i]) * mix) * EK + 8) // 16)
    return out


class FModel:
    def __init__(self, lin, front, attn, back, final, embed, t=0.5):
        self.lin, self.front, self.attn, self.back, self.final = lin, front, attn, back, final
        e = embed.detach().double().cpu()                                    # (classes, 128)
        self.EK = int(math.ceil(float(e.abs().max()) * (1 << CB) / 127))
        self.E = torch.round(e * (1 << CB) / self.EK).clamp(-127, 127).to(I)
        self.TQ = tq_table(t)
        self.probes = []
        self.pacc = {}

    def parts(self):
        return ([self.lin] if self.lin else []) + self.front + [self.attn] + self.back + [self.final]

    def to(self, dev):
        self.dev = dev
        for p in self.parts():
            p.to(dev)

    def cond(self, ca, cb=None, mix=0, seed=1, dv=64):
        return torch.tensor([cond_ints(self.E, self.EK, self.TQ, ca, ca if cb is None else cb, mix, seed, dv)], dtype=I)

    def observe(self, ci, x0=None, taps=None):
        """The float model on integer cond vectors (N, 256); x0: the 64x64 features when there is no front."""
        cond = (ci.double() / (1 << CB)).float().to(self.dev)
        x = self.lin.observe(cond) if self.lin else x0.float().to(self.dev)
        for b in self.front:
            x = b.observe(x, cond, ci)
            if taps is not None:
                taps.append(x)
        x = self.attn.observe(x)
        if taps is not None:
            taps.append(x)
        for b in self.back:
            x = b.observe(x, cond, ci)
            if taps is not None:
                taps.append(x)
        return self.final.observe(x)

    def freeze(self):
        for p in self.parts():
            p.freeze()

    # ---- rough pictures on the way: a 1x1 map from a stream to the finished picture made as small as the stream
    def probe_note(self, taps, img):
        """taps: the float streams of observe (one after every block and the attention), img: its picture (-1..1)."""
        first = 1 if self.lin else 0
        for j, x in enumerate(taps[:-1]):                       # (the last block's stream is never kept in the work)
            n, c, h, w = x.shape
            if h < 16:
                continue
            X = x.permute(0, 2, 3, 1).reshape(-1, c).double()
            T = F.adaptive_avg_pool2d(img.clamp(-1, 1), h).permute(0, 2, 3, 1).reshape(-1, 3).double()
            a = self.pacc.setdefault(j + first, dict(xx=torch.zeros(c, c, dtype=torch.float64, device=x.device), xt=torch.zeros(c, 3, dtype=torch.float64, device=x.device),
                                                     sx=torch.zeros(c, dtype=torch.float64, device=x.device), st=torch.zeros(3, dtype=torch.float64, device=x.device), n=0))
            a['xx'] += X.t() @ X
            a['xt'] += X.t() @ T
            a['sx'] += X.sum(0)
            a['st'] += T.sum(0)
            a['n'] += X.shape[0]

    def fit_probes(self, ridge=3e-3):
        self.probes = []
        for layer in sorted(self.pacc):
            a = self.pacc[layer]
            n, c = a['n'], a['sx'].numel()
            mx, mt = a['sx'] / n, a['st'] / n
            cxx = a['xx'] - n * torch.outer(mx, mx)
            cxt = a['xt'] - n * torch.outer(mx, mt)
            lam = ridge * float(cxx.diagonal().mean())
            W = torch.linalg.solve(cxx + lam * torch.eye(c, dtype=torch.float64, device=cxx.device), cxt).t().cpu()      # (3, C)
            b = (mt.cpu() - W @ mx.cpu())
            q = W * 127.5 / SX                                  # picture levels per stream integer
            P = int(max(0, min(24, math.floor(math.log2(127 / float(q.abs().max()))))))
            wi = rnd(q * 2.0 ** P).clamp(-127, 127)
            self.probes.append(dict(after=layer, w=QT(wi, torch.ones(3), 8, wi + 127, list(range(-127, 129))), B=rnd((b + 1) * 127.5).tolist(), P=P))

    def probe_pic(self, pr, x):
        """The picture a probe makes of a stream of integers: (N, 3, h, w) 0..255."""
        acc = conv(x, pr['w'].i.view(3, -1, 1, 1), 0)
        peak('probe', acc)
        return (fdiv(acc, 2 ** pr['P']) + torch.tensor(pr['B'], dtype=I).view(1, 3, 1, 1)).clamp(0, 255)

    def forward(self, ci, x0=None, taps=None, pics=None):
        at = {p['after']: p for p in self.probes}
        layer = 0

        def seen(x, tap=True):
            nonlocal layer
            if taps is not None and tap:
                taps.append(x)
            if pics is not None and layer in at:
                pics.append(self.probe_pic(at[layer], x))
            layer += 1

        if self.lin:
            x = self.lin.forward(ci)
            seen(x)
        else:
            x = x0
        for b in self.front:
            x = b.forward(x, ci)
            seen(x)
        x = self.attn.forward(x)
        seen(x)
        for b in self.back:
            x = b.forward(x, ci)
            seen(x)
        return self.final.forward(x)

    def export(self, folder):
        os.makedirs(folder, exist_ok=True)
        tensors, blobs, off = [], [], 0

        def tens(q):
            nonlocal off
            c = q.layout().to(torch.uint8)
            tensors.append(dict(rows=c.shape[0], cols=c.shape[1], bits=q.bits, table=q.table, off=off))
            blobs.append(c.flatten().numpy().tobytes())
            off += c.numel()
            return len(tensors) - 1

        emb = QT(self.E, torch.ones(self.E.shape[0]), 8, self.E + 127, list(range(-127, 129)))
        plan = dict(AMAX=AMAX, SX=SX, CB=CB, EK=self.EK, XSH=XSH, LSH=LSH, WB=WB, EXPT=EXPT, TANH=TANH, TQ=self.TQ,
                    emb=tens(emb), layers=[p.plan(tens) for p in self.parts()])
        plan['probes'] = [dict(after=p['after'], w=tens(p['w']), B=p['B'], P=p['P']) for p in self.probes]
        plan['tensors'] = tensors
        with open(os.path.join(folder, 'codes.bin'), 'wb') as f:
            for b in blobs:
                f.write(b)
        json.dump(plan, open(os.path.join(folder, 'plan.json'), 'w'))
        bits = sum(t['rows'] * t['cols'] * t['bits'] for t in tensors)
        print(f'exported {len(tensors)} tensors, {off} weights, {bits / 1e6:.2f} Mbit -> {folder}')
        return plan


# ---------------------------------------------------------------- building it from the models
def teacher_block(block, t, bn_bits=8):
    bn = []
    for b in block.bn:
        mean, var = b.stats(t)
        bn.append(FBN(mean, var, b.eps, QT.uniform(b.scale.data, bn_bits), QT.uniform(b.offset.data, bn_bits)))
    return FBlock(dict(cin=block.cin, cout=block.cout, up=block.up, w=[QT.uniform(c.weight.data, 8) for c in block.conv],
                       b=[c.bias.data for c in block.conv], bn=bn))


def student_block(sb):
    bn = [FBN(b.mean, b.var, b.eps, QT.levels(b.scale), QT.levels(b.offset)) for b in sb.bn]
    return FBlock(dict(cin=sb.cin, cout=sb.cout, up=sb.up, w=[QT.levels(w) for w in sb.w], b=[b.data for b in sb.b], bn=bn))


def teacher_attn(att):
    assert all(getattr(att, k).bias is None for k in ('theta', 'phi', 'g', 'o'))
    return FAttn({k: QT.uniform(getattr(att, k).weight.data, 8) for k in ('theta', 'phi', 'g', 'o')}, att.gamma)


def teacher_final(G, t):
    mean, var = G.bn.stats(t)
    return FFinal(FBN(mean, var, G.bn.eps, weight=G.bn.weight.data, bias=G.bn.bias.data), QT.uniform(G.rgb.weight.data[:3], 8), G.rgb.bias.data[:3])


def from_models(G, S=None, t=0.5, bn_bits=8):
    lin = FLin(QT.levels(S.gen_z), S.gen_z_b.data, S.c0) if S is not None else None
    front = [student_block(b) for b in list(S.trunk) + list(S.mid)] if S is not None else []
    back = [teacher_block(l, t, bn_bits) for l in G.layers[G.split + 1:]]
    return FModel(lin, front, teacher_attn(G.layers[G.split]), back, teacher_final(G, t), G.embed.data.t(), t)


def tiny_model(seed=3):
    """Random weights, every kind of step the real model has, small enough to follow by hand."""
    g = torch.Generator().manual_seed(seed)
    r = lambda *s: torch.randn(*s, generator=g)

    def lev(shape, bits):
        codes = torch.randint(0, 1 << bits, shape, generator=g)
        table = torch.sort(torch.round(torch.randn(1 << bits, generator=g) * 90).clamp(-255, 255))[0].to(I)
        fan = shape[1] * (shape[2] * shape[3] if len(shape) == 4 else 1)
        sw = (torch.rand(shape[0], generator=g) + 0.5) * 0.012 / math.sqrt(fan)
        return QT(table[codes], sw, bits, codes, table.tolist())

    def block(cin, cout, up, hid, bits):
        mk = lambda c: lev((c, 256), bits) if bits else QT.uniform(r(c, 256) * 0.05, 6)
        bn = [FBN(r(c) * 0.3, torch.rand(c, generator=g) + 0.5, 1e-4, mk(c), mk(c)) for c in (cin, hid, hid, hid)]
        if bits:
            for b in bn:
                b.S.sw = b.S.sw * 0.3
                b.O.sw = b.O.sw * 0.3
        shapes = [(hid, cin, 1, 1), (hid, hid, 3, 3), (hid, hid, 3, 3), (cout, hid, 1, 1)]
        w = [lev(s, bits) if bits else QT.uniform(r(*s) / math.sqrt(s[1] * s[2] * s[3]), 8) for s in shapes]
        return FBlock(dict(cin=cin, cout=cout, up=up, w=w, b=[r(s[0]) * 0.2 for s in shapes], bn=bn))

    lin = FLin(lev((16 * 32, 256), 3), r(16 * 32) * 0.3, 32)
    front = [block(32, 32, False, 8, 3), block(32, 64, True, 8, 3), block(64, 64, False, 16, 4), block(64, 64, True, 16, 4)]
    aw = {k: QT.uniform(r(o, 64, 1, 1) / 8, 8) for k, o in (('theta', 8), ('phi', 8), ('g', 32))}
    aw['o'] = QT.uniform(r(64, 32, 1, 1) / 6, 8)
    attn = FAttn(aw, -1.3)
    back = [block(64, 64, False, 16, 0), block(64, 32, True, 16, 0), block(32, 32, True, 8, 0)]
    final = FFinal(FBN(r(32) * 0.3, torch.rand(32, generator=g) + 0.5, 1e-4, weight=torch.rand(32, generator=g) + 0.5, bias=r(32) * 0.2),
                   QT.uniform(r(3, 32, 3, 3) / 12, 8), r(3) * 0.2)
    return FModel(lin, front, attn, back, final, r(10, 128) * 0.07)


def load_student(G, path, dev):
    from student import Student
    ck = torch.load(path, map_location=dev, weights_only=False)
    S = Student(G, c0=ck['c0'], t=ck['trunc']).to(dev)
    if ck['qat']:
        S.enable_qat(ck['bits_trunk'], ck['bits_mid'])
    S.load_state_dict(ck['state'])
    return S.eval(), ck


def psnr(a, b):
    mse = float(((a.double() - b.double()) ** 2).mean())
    return 99.0 if mse == 0 else 10 * math.log10(255 ** 2 / mse)


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('mode', choices=['back', 'full', 'tiny'])
    ap.add_argument('--ckpt', default='model/studentA.pt')
    ap.add_argument('--export', default='')
    ap.add_argument('--cal', type=int, default=48)
    ap.add_argument('--test', type=int, default=3)
    ap.add_argument('--bn-bits', type=int, default=8)
    ap.add_argument('--dev', default='cuda')
    args = ap.parse_args()
    torch.manual_seed(0)
    T = 0.5
    with torch.no_grad():
        if args.mode == 'tiny':
            m = tiny_model()
            m.to('cpu')
            ncls = m.E.shape[0]
            for k in range(64):
                taps = []
                img = m.observe(m.cond(k % ncls, (k * 7) % ncls, (k % 3) * 8, seed=1000 + k, dv=64 if k % 4 else 20), taps=taps)
                m.probe_note(taps, img)
            m.freeze()
            m.fit_probes()
            cases = []
            for k, (ca, cb, mix, seed, dv) in enumerate([(1, 1, 0, 7, 64), (3, 8, 5, 12345, 40), (9, 0, 16, 99, 0)]):
                ci = m.cond(ca, cb, mix, seed, dv)
                taps, pics = [], []
                img = m.forward(ci, taps=taps, pics=pics)
                ref = ((m.observe(ci) + 1) * 127.5).round().cpu()
                print(f'case {k}: PSNR against its float self {psnr(img, ref):.2f} dB')
                cases.append(dict(ca=ca, cb=cb, mix=mix, seed=seed, dv=dv, cond=ci[0].tolist(),
                                  taps=[t[0].permute(1, 2, 0).flatten().tolist() for t in taps], pics=[t[0].permute(1, 2, 0).flatten().tolist() for t in pics],
                                  img=img[0].permute(1, 2, 0).flatten().tolist()))
            print('peaks', PEAK, 'attention keys per query', m.attn.keys / m.attn.queries)
            if args.export:
                m.export(args.export)
                json.dump(cases, open(os.path.join(args.export, 'golden.json'), 'w'))
        else:
            from biggan import BigGAN
            dev = args.dev
            G = BigGAN().eval().to(dev)
            S = None
            if args.mode == 'full':
                S, ck = load_student(G, args.ckpt, dev)
                print('student', args.ckpt, 'step', ck['step'], 'qat', ck['qat'])
            m = from_models(G, S, T, args.bn_bits)
            m.to(dev)
            gen = torch.Generator().manual_seed(5)
            rc = lambda: int(torch.randint(0, 1000, (1,), generator=gen))
            rs = lambda: int(torch.randint(1, 2 ** 31 - 2, (1,), generator=gen))

            def front_float(ci):
                return G.front((ci.double() / (1 << CB)).float().to(dev), T) if S is None else None

            for k in range(args.cal):
                mixed = k % 6 == 5
                ci = m.cond(rc(), rc() if mixed else None, int(torch.randint(1, 16, (1,), generator=gen)) if mixed else 0, rs(),
                            64 if k % 3 else int(torch.randint(0, 65, (1,), generator=gen)))
                taps = []
                img = m.observe(ci, front_float(ci), taps)
                m.probe_note(taps, img)
            m.freeze()
            m.fit_probes()
            print('probes after layers', [(p['after'], p['P']) for p in m.probes], flush=True)
            for k in range(args.test):
                ca, seed = rc(), rs()
                ci = m.cond(ca, seed=seed)
                x0 = front_float(ci)
                ref = ((m.observe(ci, x0).clamp(-1, 1) + 1) * 127.5).round().cpu()
                pics = []
                out = m.forward(ci, None if x0 is None else rnd(x0.double().cpu() * SX), pics=pics)
                line = f'sample {k} class {ca}: PSNR against the float model with the same weights {psnr(out, ref):.2f} dB'
                cond = (ci.double() / (1 << CB)).float().to(dev)
                tref = ((G.back(G.front(cond, T), cond, T).clamp(-1, 1) + 1) * 127.5).round().cpu()
                line += f', against the teacher {psnr(out, tref):.2f} dB'
                print(line, flush=True)
                if args.export:
                    os.makedirs(args.export, exist_ok=True)
                    out[0].permute(1, 2, 0).to(torch.uint8).numpy().tofile(os.path.join(args.export, f'golden{k}.bin'))
                    # to look at: the rough pictures in a row, then the integer picture, its float self and the teacher's
                    from PIL import Image
                    row = [F.interpolate(t.float(), size=256, mode='nearest') for t in pics] + [F.avg_pool2d(t.float(), 2) for t in (out, ref, tref)]
                    Image.fromarray(torch.cat(row, 3)[0].permute(1, 2, 0).clamp(0, 255).to(torch.uint8).numpy()).save(os.path.join(args.export, f'look{k}.png'))
                    json.dump(dict(ca=ca, cb=ca, mix=0, seed=seed, dv=64, cond=ci[0].tolist()), open(os.path.join(args.export, f'golden{k}.json'), 'w'))
            print('peaks', PEAK, ' int32 limit', LIM, ' attention keys per query', m.attn.keys / m.attn.queries)
            if args.export:
                m.export(args.export)
