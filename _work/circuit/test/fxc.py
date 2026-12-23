# out/trace.hlsl by Windows' own shader compiler, with the flags the browser tries: py -3 test/fxc.py [file] -> how long, how large, what it warns of; the assembly to out/trace_<flags>.asm
import ctypes as C, sys, time, re
f = sys.argv[1] if len(sys.argv) > 1 else 'out/trace.hlsl'; s = open(f, encoding='utf8').read()
s = s.replace('@@ PIXEL OUTPUT @@', 'struct PS_OUTPUT { float4 a : SV_TARGET0; float4 b : SV_TARGET1; };\nPS_OUTPUT generateOutput() { PS_OUTPUT o; o.a = out_o0; o.b = out_o1; return o; }').replace('@@ PIXEL MAIN PARAMETERS @@', 'float4 dx_Position : SV_Position').replace('@@ MAIN PROLOGUE @@', 'gl_FragCoord = dx_Position;')
import os; d = C.WinDLL(os.environ.get('FXC', 'd3dcompiler_47')); d.D3DCompile.argtypes = [C.c_char_p, C.c_size_t, C.c_char_p, C.c_void_p, C.c_void_p, C.c_char_p, C.c_char_p, C.c_uint, C.c_uint, C.POINTER(C.c_void_p), C.POINTER(C.c_void_p)]; d.D3DDisassemble.argtypes = [C.c_void_p, C.c_size_t, C.c_uint, C.c_char_p, C.POINTER(C.c_void_p)]
def blob(p):
    v = C.cast(C.cast(p, C.POINTER(C.c_void_p))[0], C.POINTER(C.c_void_p)); ptr = C.WINFUNCTYPE(C.c_void_p, C.c_void_p)(v[3])(p); n = C.WINFUNCTYPE(C.c_size_t, C.c_void_p)(v[4])(p); return ptr, n
open('out/full.hlsl', 'w', encoding='utf8').write(s); b = s.encode()
for name, fl in [('level%s' % k, v) for k, v in [('1', 0), ('2', 3 << 14), ('0', 1 << 14)] if len(sys.argv) < 3 or k in sys.argv[2]]:
    code, err = C.c_void_p(), C.c_void_p(); t = time.time(); h = d.D3DCompile(b, len(b), b'x', None, None, b'main', b'ps_5_0', fl, 0, C.byref(code), C.byref(err)); t = time.time() - t
    msg = C.string_at(*blob(err)).decode('utf8', 'replace') if err else ''; print(name, 'result', hex(h & 0xffffffff), f'{t:.1f} s'); print('\n'.join(msg.split('\n')[:14]))
    if h == 0:
        p, n = blob(code); a = C.c_void_p(); d.D3DDisassemble(p, n, 0, None, C.byref(a)); t = C.string_at(*blob(a)).decode('utf8', 'replace'); open(f'out/trace_{name}.asm', 'w').write(t); print('bytes', n, 'temps', re.findall(r'dcl_temps \d+|dcl_indexableTemp.*', t), re.findall(r'// Approximately.*', t), 'loads', len(re.findall(r'\bld', t)), 'loops', t.count('\nloop') + len(re.findall(r'\n\s+loop', t)))
