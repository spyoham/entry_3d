// Same MAC benchmark in C:  gcc -O2 mac.c -o mac.exe
#include <stdio.h>
#include <math.h>
#include <windows.h>
#define L 1024
#define REP 2000
static int A[L], B[L]; static double F[L], G[L];
static double now(void) { LARGE_INTEGER f, c; QueryPerformanceFrequency(&f); QueryPerformanceCounter(&c); return (double)c.QuadPart / f.QuadPart; }
__attribute__((noinline)) static long long list_int(void) { long long acc = 0; for (int r = 0; r < REP; r++) { for (int j = 0; j < L; j++) acc += A[j] * B[j]; __asm__ volatile("" : "+m"(acc)); } return acc; }
__attribute__((noinline)) static double list_flt(void) { double acc = 0; for (int r = 0; r < REP; r++) { for (int j = 0; j < L; j++) acc += F[j] * G[j]; __asm__ volatile("" : "+m"(acc)); } return acc; }
int main(void) {
  for (int i = 1; i <= L; i++) { A[i-1] = i % 13 - 6; B[i-1] = i % 7 - 3; double x = i * 0.6180339887498949, y = i * 0.4142135623730951; F[i-1] = (x - floor(x)) * 1.37 - 0.68; G[i-1] = (y - floor(y)) * 0.93 - 0.47; }
  double N = (double)L * REP, best; long long ri = 0; double rf = 0;
  best = 1e9; for (int t = 0; t < 7; t++) { double t0 = now(); ri = list_int(); double d = now() - t0; if (d < best) best = d; }
  printf("list_int   %8.0f M MAC/s %8.3f ns %lld\n", N / best / 1e6, best * 1e9 / N, ri);
  best = 1e9; for (int t = 0; t < 7; t++) { double t0 = now(); rf = list_flt(); double d = now() - t0; if (d < best) best = d; }
  printf("list_flt   %8.0f M MAC/s %8.3f ns %.10g\n", N / best / 1e6, best * 1e9 / N, rf);
  return 0;
}
