# Train the small front (student.py) to give the teacher's features, then go on with the weights
# held at a few bits each (QAT).
#   py -3.12 distill.py --steps 30000 --qat-at 20000 --out model/student.pt
# Samples: z = 0.5 * truncated normal (scaled down further in a third of them), a class or a mix of two.
import argparse, json, math, os, time
import torch, torch.nn.functional as F
from biggan import BigGAN, trunc_z
from student import Student

p = argparse.ArgumentParser()
p.add_argument('--steps', type=int, default=30000)
p.add_argument('--bs', type=int, default=48)
p.add_argument('--c0', type=int, default=768)
p.add_argument('--lr', type=float, default=6e-4)
p.add_argument('--lr-mid', type=float, default=1e-4)
p.add_argument('--qat-at', type=int, default=-1)       # step at which the weights go to bits
p.add_argument('--bits-trunk', type=int, default=3)
p.add_argument('--bits-mid', type=int, default=4)
p.add_argument('--trunc', type=float, default=0.5)
p.add_argument('--resume', default='')
p.add_argument('--out', default='model/student.pt')
p.add_argument('--log', type=int, default=100)
p.add_argument('--eval', type=int, default=2000)
p.add_argument('--img-w', type=float, default=0.0)     # weight of the image loss (through the teacher's back)
p.add_argument('--img-bs', type=int, default=4)
p.add_argument('--seed', type=int, default=1)
p.add_argument('--hint-w', type=float, default=1.0)   # weight of the inner hints at step 0
p.add_argument('--hint-until', type=int, default=-1)  # the step where they have faded to 0 (default: 60% of the float phase)
args = p.parse_args()

torch.manual_seed(args.seed)
torch.backends.cudnn.benchmark = True
torch.backends.cuda.matmul.allow_tf32 = True
torch.backends.cudnn.allow_tf32 = True
dev = 'cuda'
T = args.trunc
G = BigGAN().eval().to(dev).to(memory_format=torch.channels_last)
for q in G.parameters():
    q.requires_grad_(False)


def sample(n, gen=None):
    z = trunc_z(n, T, gen=gen, device=dev)
    k = torch.rand(n, device=dev, generator=gen)
    s = torch.where(k < 0.33, torch.rand(n, device=dev, generator=gen), torch.ones(n, device=dev))
    z = z * s[:, None]
    c1 = torch.randint(0, 1000, (n,), device=dev, generator=gen)
    c2 = torch.randint(0, 1000, (n,), device=dev, generator=gen)
    m = torch.where(torch.rand(n, device=dev, generator=gen) < 0.15, torch.rand(n, device=dev, generator=gen), torch.ones(n, device=dev))
    e = G.embed.t()
    emb = e[c1] * m[:, None] + e[c2] * (1 - m[:, None])
    return torch.cat((z, emb), 1)


@torch.no_grad()
def teacher(cond):
    with torch.autocast('cuda', dtype=torch.float16):
        x = (cond @ G.gen_z_w.t() + G.gen_z_b).view(-1, 4, 4, 16 * G.ch).permute(0, 3, 1, 2).contiguous(memory_format=torch.channels_last)
        outs, hint = [], []
        for i, layer in enumerate(G.layers[:G.split]):
            x = layer(x, cond, T)
            if i in (3, 5, 7):
                outs.append(x.float())
            elif i < 3:
                hint.append(x.float())
    return outs + hint


S = Student(G, c0=args.c0, t=T).to(dev).to(memory_format=torch.channels_last)
# training only: 1x1 maps from the trunk's inner features to the teacher's (hints, faded out)
ADAPT = torch.nn.ModuleList([torch.nn.Conv2d(args.c0, 16 * G.ch, 1) for _ in range(3)]).to(dev).to(memory_format=torch.channels_last)
start = 0
qat_on = False
if args.resume:
    ck = torch.load(args.resume, map_location=dev, weights_only=False)
    if ck.get('qat'):
        S.enable_qat(ck['bits_trunk'], ck['bits_mid'])
        qat_on = True
    S.load_state_dict(ck['state'])
    start = ck['step']
    print('resumed', args.resume, 'at step', start, 'qat', qat_on)


def make_opt():
    trunk, mid = [], []
    for n_, q in S.named_parameters():
        (mid if n_.startswith('mid.') else trunk).append(q)
    return torch.optim.Adam([{'params': trunk, 'lr': args.lr}, {'params': mid, 'lr': args.lr_mid}, {'params': list(ADAPT.parameters()), 'lr': args.lr}], betas=(0.9, 0.99))


opt = make_opt()
base = [g['lr'] for g in opt.param_groups]


def lr_at(step):
    warm = min(1.0, (step - seg0 + 1) / 500)
    span = max(1, seg1 - seg0)
    return warm * (0.05 + 0.95 * 0.5 * (1 + math.cos(math.pi * min(1.0, (step - seg0) / span))))


# normalisers: the per channel variance of the teacher's three feature maps
with torch.no_grad():
    acc = None
    g0 = torch.Generator(device=dev).manual_seed(1234)
    for _ in range(8):
        outs = teacher(sample(64, g0))
        v = [(o.var((0, 2, 3)), o.mean((0, 2, 3))) for o in outs]
        acc = v if acc is None else [(a[0] + b[0], a[1] + b[1]) for a, b in zip(acc, v)]
    VAR = [a[0] / 8 for a in acc]
HINT_UNTIL = args.hint_until if args.hint_until >= 0 else int(0.6 * (args.qat_at if args.qat_at > 0 else args.steps))
gv = torch.Generator(device=dev).manual_seed(4321)
VAL = [sample(32, gv) for _ in range(8)]


def nmse(s, t, var):
    return ((s.float() - t) ** 2 / var[None, :, None, None]).mean()


@torch.no_grad()
def evaluate(step):
    S.eval()
    tot = [0.0, 0.0, 0.0]
    for cond in VAL:
        outs = teacher(cond)
        with torch.autocast('cuda', dtype=torch.float16):
            so = S(cond)
        for i in range(3):
            tot[i] += float(nmse(so[i], outs[i], VAR[i]))
    # pictures: the teacher's and the student's front through the same back
    cond = VAL[0][:6]
    with torch.autocast('cuda', dtype=torch.float16):
        a = G.back(teacher(cond)[2], cond, T).float()
        b = G.back(S(cond)[2].float(), cond, T).float()
    psnr = float(-10 * torch.log10(((a - b) ** 2).mean() / 4))
    from PIL import Image
    grid = torch.cat((torch.cat(list(a), 2), torch.cat(list(b), 2)), 1)
    grid = F.avg_pool2d(grid[None], 2)[0]
    im = ((grid.permute(1, 2, 0).clamp(-1, 1) + 1) * 127.5).round().byte().cpu().numpy()
    Image.fromarray(im).save(os.path.join('out', f'distill_{os.path.basename(args.out)[:-3]}.png'))
    S.train()
    return [x / len(VAL) for x in tot], psnr


def save(step):
    torch.save({'state': S.state_dict(), 'step': step, 'qat': qat_on, 'bits_trunk': args.bits_trunk, 'bits_mid': args.bits_mid,
                'c0': args.c0, 'trunc': T}, args.out)


scaler = torch.amp.GradScaler('cuda')
seg0, seg1 = start, (args.qat_at if args.qat_at > start else args.steps)
S.train()
t0 = time.time()
run = [0.0, 0.0, 0.0, 0.0, 0.0]
print('student weights', sum(q.w.numel() for _, q, _ in S.qws()), 'steps', start, '->', args.steps, flush=True)
for step in range(start, args.steps):
    if step == args.qat_at and not qat_on:
        S.enable_qat(args.bits_trunk, args.bits_mid)
        S.to(dev)
        qat_on = True
        opt = make_opt()
        for g, b in zip(opt.param_groups, base):
            g['lr'] = b * 0.5
        base = [g['lr'] for g in opt.param_groups]
        seg0, seg1 = step, args.steps
        scaler = torch.amp.GradScaler('cuda')
        print('QAT on at step', step, 'bits', S.bits_total() / 1e6, 'Mbit', flush=True)
    f = lr_at(step)
    for g, b in zip(opt.param_groups, base):
        g['lr'] = b * f
    cond = sample(args.bs)
    outs = teacher(cond)
    with torch.autocast('cuda', dtype=torch.float16):
        so = S(cond)
    l16, l32, l64 = (nmse(so[i], outs[i], VAR[i]) for i in range(3))
    loss = l16 + l32 + 2 * l64
    lh = torch.zeros((), device=dev)
    hw = args.hint_w * max(0.0, 1 - step / max(1, HINT_UNTIL))
    if hw > 0:
        with torch.autocast('cuda', dtype=torch.float16):
            lh = sum(nmse(ADAPT[i](S.hints[i]), outs[3 + i], VAR[3 + i]) for i in range(3)) / 3
        loss = loss + hw * lh
    limg = torch.zeros((), device=dev)
    if args.img_w > 0:
        k = args.img_bs
        with torch.autocast('cuda', dtype=torch.float16):
            with torch.no_grad():
                ti = G.back(outs[2][:k], cond[:k], T).float()
            si = G.back(so[2][:k].float(), cond[:k], T).float()
        d = si - ti
        limg = (d ** 2).mean() + (F.avg_pool2d(d, 4) ** 2).mean()
        loss = loss + args.img_w * limg
    opt.zero_grad(set_to_none=True)
    scaler.scale(loss).backward()
    scaler.unscale_(opt)
    torch.nn.utils.clip_grad_norm_(S.parameters(), 5.0)
    scaler.step(opt)
    scaler.update()
    for i, v in enumerate((l16, l32, l64, limg, lh)):
        run[i] += float(v)
    if (step + 1) % args.log == 0:
        el = time.time() - t0
        print(f'step {step + 1} l16 {run[0] / args.log:.4f} l32 {run[1] / args.log:.4f} l64 {run[2] / args.log:.4f} img {run[3] / args.log:.5f} hint {run[4] / args.log:.4f} '
              f'lr {opt.param_groups[0]["lr"]:.2e} {(step + 1 - start) / el:.2f} it/s {el / 60:.1f} min', flush=True)
        run = [0.0, 0.0, 0.0, 0.0, 0.0]
    if (step + 1) % args.eval == 0 or step + 1 == args.steps:
        v, psnr = evaluate(step + 1)
        print(f'  eval step {step + 1} nmse16 {v[0]:.4f} nmse32 {v[1]:.4f} nmse64 {v[2]:.4f} image psnr {psnr:.2f} dB', flush=True)
        save(step + 1)
print('done', args.out)
