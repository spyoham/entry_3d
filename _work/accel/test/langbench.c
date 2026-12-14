#include <stdio.h>
#include <math.h>
#include <windows.h>
#define N 1024
static double A[N], B[N];
static double frac(double x) { return x - floor(x); }
__attribute__((noinline)) double mac(const double *a, const double *b, int n, int rounds) {
    double acc = 0;
    for (int r = 0; r < rounds; r++) for (int i = 0; i < n; i++) acc += a[i] * b[i];
    return acc;
}
int main(int argc, char **argv) {
    int rounds = 100000;
    for (int i = 1; i <= N; i++) { A[i - 1] = frac(i * 0.6180339887498949) * 1.37 - 0.68; B[i - 1] = frac(i * 0.4142135623730951) * 0.93 - 0.47; }
    LARGE_INTEGER f, t0, t1; QueryPerformanceFrequency(&f);
    double best = 1e30, value = 0;
    mac(A, B, N, 200);
    for (int k = 0; k < 5; k++) {
        QueryPerformanceCounter(&t0); value = mac(A, B, N, rounds); QueryPerformanceCounter(&t1);
        double ms = (double)(t1.QuadPart - t0.QuadPart) * 1000.0 / (double)f.QuadPart;
        if (ms < best) best = ms;
    }
    printf("%-46s %6.0f M/s   sum %.17g\n", argv[1], (double)N * rounds / best / 1000.0, value);
    return 0;
}
