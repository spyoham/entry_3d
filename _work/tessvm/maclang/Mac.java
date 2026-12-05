// Same MAC benchmark in Java:  java Mac.java
public class Mac {
  static final int L = 1024, REP = 2000;
  static int[] A = new int[L], B = new int[L]; static double[] F = new double[L], G = new double[L];
  static long listInt() { long acc = 0; for (int r = 0; r < REP; r++) for (int j = 0; j < L; j++) acc += A[j] * B[j]; return acc; }
  static double listFlt() { double acc = 0; for (int r = 0; r < REP; r++) for (int j = 0; j < L; j++) acc += F[j] * G[j]; return acc; }
  public static void main(String[] x) {
    for (int i = 1; i <= L; i++) { A[i-1] = i % 13 - 6; B[i-1] = i % 7 - 3; double p = i * 0.6180339887498949, q = i * 0.4142135623730951; F[i-1] = (p - Math.floor(p)) * 1.37 - 0.68; G[i-1] = (q - Math.floor(q)) * 0.93 - 0.47; }
    double N = (double) L * REP;
    for (int k = 0; k < 2; k++) {
      double best = 1e9; long ri = 0; for (int t = 0; t < 15; t++) { long t0 = System.nanoTime(); ri = listInt(); best = Math.min(best, (System.nanoTime() - t0) / 1e9); }
      if (k == 1) System.out.printf("list_int   %8.0f M MAC/s %8.3f ns %d%n", N / best / 1e6, best * 1e9 / N, ri);
      best = 1e9; double rf = 0; for (int t = 0; t < 15; t++) { long t0 = System.nanoTime(); rf = listFlt(); best = Math.min(best, (System.nanoTime() - t0) / 1e9); }
      if (k == 1) System.out.printf("list_flt   %8.0f M MAC/s %8.3f ns %.10g%n", N / best / 1e6, best * 1e9 / N, rf);
    }
  }
}
