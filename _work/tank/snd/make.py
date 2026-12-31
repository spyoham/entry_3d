# Makes the sounds of the game out of the recordings in raw/snd (snd/README.md says which, and whose): snd/mp3/*.mp3 and snd/cues.json, where every piece lies in its file.
#   py -3 -I -X utf8 snd/make.py [name ...]      all of them, or only those named (eng1 .. eng21, own, near ...); each in a process of its own
import json, os, subprocess, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from lib import *
OUT = os.path.join(HERE, 'mp3'); FFMPEG = 'E:/ffmpeg-7.0.1-full_build/bin/ffmpeg.exe'; FFMPEG = FFMPEG if os.path.exists(FFMPEG) else 'ffmpeg'
GAP = 0.025     # silence before and after every piece: a decoder may put them a little off
def encode(name, x, rate, kbit):
    """(written to a file, so that the header can say how much silence the encoder has put before it)"""
    os.makedirs(OUT, exist_ok=True); f = tempfile.mktemp('.wav'); write(f, x); subprocess.run([FFMPEG, '-v', 'error', '-y', '-i', f, '-ar', str(rate), '-c:a', 'libmp3lame', '-b:a', f'{kbit}k', '-map_metadata', '-1', os.path.join(OUT, name + '.mp3')], check=True); os.remove(f)
def lay(pieces):
    """pieces one after the other; where each begins and how long it is (s)"""
    st = any(p.ndim > 1 for p in pieces); g = np.zeros((int(GAP * SR), 2) if st else int(GAP * SR)); y, at, n = [], [], 0
    for p in pieces:
        p = p if p.ndim > 1 or not st else np.stack([p, p], 1); y += [g, p, g]; at.append((round((n + len(g)) / SR, 5), round(len(p) / SR, 5))); n += len(p) + 2 * len(g)
    return np.concatenate(y), at
def engine(k):
    import engines as E
    b = E.bank(k); ps = [p for row in b for (ps, L) in row for p in ps]; big = max(len(p) for p in ps); x, at = lay([np.concatenate([p, np.zeros(big - len(p))]) for p in ps]); encode(f'eng{k}', x, 24000, 48)
    a, m = E.KINDS[k]['rpm']; return {f'eng{k}': dict(kind='engine', idle=a, top=m, step=round(E.base(k, 1) / E.base(k, 0), 5), num=E.NUM, first=at[0][0], slot=round(at[1][0] - at[0][0], 5), len=[[round(L, 4) for (_, L) in row] for row in b][0], fade=E.FADE, length=E.LEN, sec=round(len(x) / SR, 3), ch=1)}
def cue(name):
    import shots as S
    d = S.CUES[name]; ps = d['make'](); big = max(len(p) for p in ps); st = any(p.ndim > 1 for p in ps); ps = [np.concatenate([p, np.zeros((big - len(p),) + p.shape[1:])]) for p in ps]; x, at = lay(ps); encode(name, x, d.get('rate', 32000), d.get('kbit', 96 if st else 64))
    return {name: dict(kind='cue', first=at[0][0], slot=round(at[1][0] - at[0][0], 5) if len(at) > 1 else 0, len=round(big / SR, 4), num=len(ps), places=d.get('places', 1), **({'next': [d['next'], round(big / SR - d.get('over', 0), 4)]} if 'next' in d else {}), sec=round(len(x) / SR, 3), ch=2 if st else 1)}
if __name__ == '__main__':
    want = sys.argv[1:]
    if len(want) == 1 and want[0].startswith('='):      # (one of them, in a process of its own)
        n = want[0][1:]; print(json.dumps(engine(int(n[3:])) if n.startswith('eng') else cue(n))); sys.exit()
    import engines, shots; names = [f'eng{k}' for k in engines.KINDS] + list(getattr(shots, 'CUES', {})); names = [n for n in names if not want or n in want or n.rstrip('0123456789') in want]; f = os.path.join(HERE, 'cues.json'); C = json.load(open(f)) if os.path.exists(f) else {}; run, left = [], names[:]
    while left or run:
        while left and len(run) < 7: n = left.pop(0); run.append((n, subprocess.Popen([sys.executable, '-I', '-X', 'utf8', os.path.abspath(__file__), '=' + n], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)))
        n, p = run.pop(0); o, e = p.communicate()
        if p.returncode: print(n, 'FAILED', e[-600:]); continue
        d = json.loads(o); C.update(d); v = d[n]; print(n, v['sec'], 's', v['ch'], 'ch', os.path.getsize(os.path.join(OUT, n + '.mp3')) // 1024, 'kB', flush=True)
    json.dump(C, open(f, 'w'), indent=1); al = list(C.values()); print(len(al), 'files', '%.0f s of one channel' % sum(v['sec'] * v['ch'] for v in al), '%.2f MB' % (sum(os.path.getsize(os.path.join(OUT, n + '.mp3')) for n in C) / 1e6))
