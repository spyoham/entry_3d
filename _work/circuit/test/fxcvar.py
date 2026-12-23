# (out/in.hlsl: the part between COMPILER INPUT HLSL BEGIN and END of out/trace.hlsl, from test/dump.mjs)
# Variants of out/in.hlsl through the browser's own compiler, side by side: which keep the loops' conditions? (a loop whose way out hangs on a register that nothing in it writes is broken)
import ctypes as C, glob, os, re, sys, time
from concurrent.futures import ProcessPoolExecutor
DLL = os.environ.get('FXC') or (sorted(glob.glob(os.path.expandvars('%LOCALAPPDATA%/ms-playwright/chromium-*/chrome-win64/d3dcompiler_47.dll'))) or ['d3dcompiler_47'])[-1]
def build(a):
    name, s, fl = a; d = C.WinDLL(DLL); P = C.c_void_p
    d.D3DCompile.argtypes = [C.c_char_p, C.c_size_t, C.c_char_p, P, P, C.c_char_p, C.c_char_p, C.c_uint, C.c_uint, C.POINTER(P), C.POINTER(P)]; d.D3DDisassemble.argtypes = [P, C.c_size_t, C.c_uint, C.c_char_p, C.POINTER(P)]
    def blob(p): v = C.cast(C.cast(p, C.POINTER(P))[0], C.POINTER(P)); return C.WINFUNCTYPE(P, P)(v[3])(p), C.WINFUNCTYPE(C.c_size_t, P)(v[4])(p)
    b = s.encode(); code, err = P(), P(); t = time.time(); h = d.D3DCompile(b, len(b), b'x', None, None, b'main', b'ps_5_0', fl, 0, C.byref(code), C.byref(err)); t = time.time() - t
    if h: return name, f'{t:.1f} s', 'ERROR', C.string_at(*blob(err)).decode('utf8', 'replace')[:300]
    q = P(); d.D3DDisassemble(*blob(code), 0, None, C.byref(q)); asm = C.string_at(*blob(q)).decode('utf8', 'replace'); open(f'out/v_{name}.asm', 'w').write(asm); L = [x.strip() for x in asm.split('\n')]
    n = bad = 0; depth = []
    for i, x in enumerate(L):
        if x == 'loop': depth.append(i); n += 1
        elif x == 'endloop':
            a0 = depth.pop(); body = L[a0:i + 1]
            for j, y in enumerate(body):
                m = re.match(r'(?:if_n?z|breakc_n?z) (r\d+)\.(\w)$', y)
                if m and ('breakc' in y or 'break' in body[j + 1:j + 4]) and not any(re.match(r'\w+ (?:r\d+\.\w+, )*' + m[1] + r'\.\w*' + m[2], z) for z in body): bad += 1
    return name, f'{t:.1f} s', f'loops {n}, dead ways out {bad}', re.findall(r'// Approx.*', asm)[0][17:], re.findall(r'dcl_temps \d+', asm)[0]
if __name__ == '__main__':
    s = open('out/in.hlsl', encoding='utf8').read(); G = '(++_rounds_) > 2000000'; L2 = 3 << 14
    assert G in s
    loops = re.compile(r'\{ for\(; true; \)\n\{\nif \(\(\(\+\+_rounds_\) > 2000000\)\)\n\{\n\(_stuck_ = true\);\nbreak;\n\}\nif \(\(!(.*)\)\)\n\{\nbreak;\n\}\n'); print('loops of ours', len(loops.findall(s)))
    V = {'asis': s, 'noguard': loops.sub(lambda m: '{ for(; true; )\n{\nif ((!' + m[1] + '))\n{\nbreak;\n}\n', s), 'cond': loops.sub(lambda m: '{ for(; ' + m[1] + '; )\n{\nif (((++_rounds_) > 2000000))\n{\n(_stuck_ = true);\nbreak;\n}\n', s),
         'both': loops.sub(lambda m: '{ for(; ((++_rounds_) < 2000000) && ' + m[1] + '; )\n{\n', s), 'nostuck': s.replace('(_stuck_ = true);', ''), 'after': loops.sub(lambda m: '{ for(; true; )\n{\nif ((!' + m[1] + '))\n{\nbreak;\n}\nif (((++_rounds_) > 2000000))\n{\n(_stuck_ = true);\nbreak;\n}\n', s)}
    jobs = [(k, v, L2) for k, v in V.items()] + [('level3', s, 1 << 15), ('level0', s, 1 << 14)]
    with ProcessPoolExecutor(8) as ex:
        for r in ex.map(build, jobs): print(*r)
