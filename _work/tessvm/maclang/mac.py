# Same MAC benchmark in Python (pure loop, and numpy)
import time, math, numpy as np
L, REP = 1024, 2000; N = L * REP
frac = lambda x: x - math.floor(x)
A = [i % 13 - 6 for i in range(1, L + 1)]; B = [i % 7 - 3 for i in range(1, L + 1)]
F = [frac(i * 0.6180339887498949) * 1.37 - 0.68 for i in range(1, L + 1)]; G = [frac(i * 0.4142135623730951) * 0.93 - 0.47 for i in range(1, L + 1)]
a, b = 3, 7
def var_int():
    acc = 0
    for k in range(N): acc = acc + a * b
    return acc
def list_int():
    acc = 0
    for r in range(REP):
        for j in range(L): acc += A[j] * B[j]
    return acc
def list_flt():
    acc = 0.0
    for r in range(REP):
        for j in range(L): acc += F[j] * G[j]
    return acc
An, Bn, Fn, Gn = np.array(A, np.int64), np.array(B, np.int64), np.array(F), np.array(G)
def np_int():
    acc = 0
    for r in range(REP): acc += int(An @ Bn)
    return acc
def np_flt():
    acc = 0.0
    for r in range(REP): acc += float(Fn @ Gn)
    return acc
for f, k in [(var_int, 2), (list_int, 2), (list_flt, 2), (np_int, 5), (np_flt, 5)]:
    best = 1e9
    for _ in range(k):
        t0 = time.perf_counter(); res = f(); best = min(best, time.perf_counter() - t0)
    print(f"{f.__name__:10} {N / best / 1e6:8.1f} M MAC/s {best * 1e9 / N:8.3f} ns {res}")
