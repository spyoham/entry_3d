# BigGAN-deep (the DeepMind TF-Hub generator in its Hugging Face PyTorch form), rewritten as plain
# modules with the spectral normalisation already folded into the weights.
#   front = gen_z + the blocks up to 64x64 (95% of the weights)
#   back  = self attention at 64x64 + the blocks 64 -> 512 + the last conv (5% of the weights)
# py -3.12 biggan.py            downloads the weights once (model/) and prints a self check
import json, math, os, sys
import torch, torch.nn as nn, torch.nn.functional as F

HERE = os.path.dirname(os.path.abspath(__file__))
MODEL_DIR = os.path.join(HERE, 'model')
REPO = 'biggan-deep-512'


def fetch():
    """model/pytorch_model.bin and model/config.json (225 MB, once)."""
    os.makedirs(MODEL_DIR, exist_ok=True)
    out = {}
    for name in ('config.json', 'pytorch_model.bin'):
        p = os.path.join(MODEL_DIR, name)
        if not os.path.exists(p):
            from huggingface_hub import hf_hub_download
            got = hf_hub_download(REPO, name, local_dir=MODEL_DIR)
            if os.path.abspath(got) != os.path.abspath(p):
                os.replace(got, p)
        out[name] = p
    return out


def sn(sd, key):
    """The weight a spectral-normalised layer uses in eval mode: weight_orig / (u . W v)."""
    w = sd[key + '.weight_orig']
    u, v = sd[key + '.weight_u'], sd[key + '.weight_v']
    sigma = torch.dot(u, torch.mv(w.reshape(w.shape[0], -1), v))
    return w / sigma


class CBN(nn.Module):
    """out = (x - mean_t) / sqrt(var_t + eps) * (1 + S cond) + O cond; the statistics are per truncation."""
    def __init__(self, sd, key, eps):
        super().__init__()
        self.register_buffer('means', sd[key + '.running_means'].clone())
        self.register_buffer('vars', sd[key + '.running_vars'].clone())
        self.eps = eps
        self.conditional = (key + '.scale.weight_orig') in sd
        if self.conditional:
            self.scale = nn.Parameter(sn(sd, key + '.scale'))
            self.offset = nn.Parameter(sn(sd, key + '.offset'))
        else:
            self.weight = nn.Parameter(sd[key + '.weight'].clone())
            self.bias = nn.Parameter(sd[key + '.bias'].clone())

    def stats(self, truncation):
        step = 1.0 / (self.means.shape[0] - 1)
        coef, start = math.modf(truncation / step)
        start = int(start)
        if coef != 0.0:
            mean = self.means[start] * coef + self.means[start + 1] * (1 - coef)
            var = self.vars[start] * coef + self.vars[start + 1] * (1 - coef)
        else:
            mean, var = self.means[start], self.vars[start]
        return mean, var

    def affine(self, cond, truncation):
        """Per sample, per channel (a, b) with out = x * a + b."""
        mean, var = self.stats(truncation)
        inv = torch.rsqrt(var + self.eps)
        if self.conditional:
            g = 1 + cond @ self.scale.t()
            o = cond @ self.offset.t()
        else:
            g = self.weight.unsqueeze(0).expand(cond.shape[0], -1)
            o = self.bias.unsqueeze(0).expand(cond.shape[0], -1)
        a = g * inv
        b = o - mean * a
        return a, b

    def forward(self, x, cond, truncation):
        a, b = self.affine(cond, truncation)
        return x * a[:, :, None, None] + b[:, :, None, None]


class Conv(nn.Module):
    def __init__(self, sd, key, pad):
        super().__init__()
        self.weight = nn.Parameter(sn(sd, key))
        self.bias = nn.Parameter(sd[key + '.bias'].clone()) if (key + '.bias') in sd else None
        self.pad = pad

    def forward(self, x):
        return F.conv2d(x, self.weight, self.bias, padding=self.pad)


class Block(nn.Module):
    def __init__(self, sd, key, eps):
        super().__init__()
        self.bn = nn.ModuleList([CBN(sd, f'{key}.bn_{i}', eps) for i in range(4)])
        self.conv = nn.ModuleList([Conv(sd, f'{key}.conv_{i}', 1 if i in (1, 2) else 0) for i in range(4)])
        self.cin = self.conv[0].weight.shape[1]
        self.cout = self.conv[3].weight.shape[0]
        self.up = None   # set by the generator from the config

    def forward(self, x, cond, t):
        x0 = x
        x = self.conv[0](F.relu(self.bn[0](x, cond, t)))
        x = F.relu(self.bn[1](x, cond, t))
        if self.up:
            x = F.interpolate(x, scale_factor=2, mode='nearest')
        x = self.conv[1](x)
        x = self.conv[2](F.relu(self.bn[2](x, cond, t)))
        x = self.conv[3](F.relu(self.bn[3](x, cond, t)))
        if self.cin != self.cout:
            x0 = x0[:, :self.cin // 2]
        if self.up:
            x0 = F.interpolate(x0, scale_factor=2, mode='nearest')
        return x + x0


class Attn(nn.Module):
    def __init__(self, sd, key):
        super().__init__()
        self.theta = Conv(sd, key + '.snconv1x1_theta', 0)
        self.phi = Conv(sd, key + '.snconv1x1_phi', 0)
        self.g = Conv(sd, key + '.snconv1x1_g', 0)
        self.o = Conv(sd, key + '.snconv1x1_o_conv', 0)
        self.gamma = nn.Parameter(sd[key + '.gamma'].clone())

    def forward(self, x):
        n, ch, h, w = x.shape
        theta = self.theta(x).view(n, ch // 8, h * w)
        phi = F.max_pool2d(self.phi(x), 2).view(n, ch // 8, h * w // 4)
        attn = torch.softmax(torch.bmm(theta.permute(0, 2, 1), phi), dim=-1)
        g = F.max_pool2d(self.g(x), 2).view(n, ch // 2, h * w // 4)
        ag = torch.bmm(g, attn.permute(0, 2, 1)).view(n, ch // 2, h, w)
        return x + self.gamma * self.o(ag)


class BigGAN(nn.Module):
    def __init__(self, sd=None, cfg=None):
        super().__init__()
        if sd is None:
            f = fetch()
            sd = torch.load(f['pytorch_model.bin'], map_location='cpu', weights_only=True)
            cfg = json.load(open(f['config.json']))
        self.cfg = cfg
        eps = cfg['eps']
        self.ch = cfg['channel_width']
        self.embed = nn.Parameter(sd['embeddings.weight'].clone())       # (128, 1000)
        self.gen_z_w = nn.Parameter(sn(sd, 'generator.gen_z'))           # (32768, 256)
        self.gen_z_b = nn.Parameter(sd['generator.gen_z.bias'].clone())
        self.layers = nn.ModuleList()
        self.attn_at = cfg['attention_layer_position']
        k = 0
        for i, (up, cin, cout) in enumerate(cfg['layers']):
            if i == self.attn_at:
                self.layers.append(Attn(sd, f'generator.layers.{k}'))
                k += 1
            b = Block(sd, f'generator.layers.{k}', eps)
            b.up = bool(up)
            assert b.cin == cin * self.ch and b.cout == cout * self.ch
            self.layers.append(b)
            k += 1
        self.bn = CBN(sd, 'generator.bn', eps)
        self.rgb = Conv(sd, 'generator.conv_to_rgb', 1)
        self.split = self.attn_at     # layers[:split] are the front, layers[split:] the back

    def cond(self, z, cls):
        """z (n,128), cls (n,) long or (n,1000) weights -> (n,256)."""
        if cls.dim() == 1:
            e = self.embed.t()[cls]
        else:
            e = cls @ self.embed.t()
        return torch.cat((z, e), dim=1)

    def front(self, cond, t, upto=None):
        x = (cond @ self.gen_z_w.t() + self.gen_z_b).view(-1, 4, 4, 16 * self.ch).permute(0, 3, 1, 2)
        for layer in self.layers[:self.split if upto is None else upto]:
            x = layer(x, cond, t)
        return x

    def back(self, x, cond, t, taps=None):
        for i, layer in enumerate(self.layers[self.split:]):
            x = layer(x) if isinstance(layer, Attn) else layer(x, cond, t)
            if taps is not None:
                taps.append(x)
        x = self.rgb(F.relu(self.bn(x, cond, t)))[:, :3]
        return torch.tanh(x)

    def forward(self, z, cls, t):
        c = self.cond(z, cls)
        return self.back(self.front(c, t), c, t)


def trunc_z(n, t, gen=None, device='cpu'):
    """t * (a standard normal resampled until it lies in [-2, 2]), as truncated_noise_sample does."""
    z = torch.randn(n, 128, generator=gen, device=device)
    while True:
        bad = z.abs() > 2
        if not bad.any():
            return z * t
        z[bad] = torch.randn(int(bad.sum()), generator=gen, device=device)


if __name__ == '__main__':
    torch.manual_seed(0)
    G = BigGAN().eval()
    n = sum(p.numel() for p in G.parameters())
    nf = G.gen_z_w.numel() + G.gen_z_b.numel() + sum(p.numel() for l in G.layers[:G.split] for p in l.parameters())
    print('parameters', n, 'front', nf, 'back', n - nf - G.embed.numel(), 'embedding', G.embed.numel())
    dev = 'cuda' if torch.cuda.is_available() else 'cpu'
    G.to(dev)
    with torch.no_grad():
        z = trunc_z(2, 0.5, device=dev)
        cls = torch.tensor([207, 980], device=dev)      # golden retriever, volcano
        c = G.cond(z, cls)
        f = G.front(c, 0.5)
        img = G.back(f, c, 0.5)
    print('front out', tuple(f.shape), 'mean', float(f.mean()), 'std', float(f.std()))
    print('image', tuple(img.shape), 'min', float(img.min()), 'max', float(img.max()))
    from PIL import Image
    os.makedirs(os.path.join(HERE, 'out'), exist_ok=True)
    for i in range(2):
        a = ((img[i].permute(1, 2, 0).clamp(-1, 1) + 1) * 127.5).round().byte().cpu().numpy()
        Image.fromarray(a).save(os.path.join(HERE, 'out', f'check{i}.png'))
    print('wrote out/check0.png out/check1.png')
