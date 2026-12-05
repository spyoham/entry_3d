// Same MAC benchmark as ../macbench.mjs, in plain JS (node mac.js)
const L = 1024, REP = 2000, N = L * REP;
const frac = (x) => x - Math.floor(x);
const A = [], B = [], F = [], G = [];
for (let i = 1; i <= L; i++) { A.push(i % 13 - 6); B.push(i % 7 - 3); F.push(frac(i * 0.6180339887498949) * 1.37 - 0.68); G.push(frac(i * 0.4142135623730951) * 0.93 - 0.47); }
const Af = Float64Array.from(F), Gf = Float64Array.from(G), Ai = Int32Array.from(A), Bi = Int32Array.from(B);
let a = 3, b = 7;
const v = {
  var_int() { let acc = 0; for (let k = 0; k < N; k++) acc = acc + a * b; return acc; },
  list_int() { let acc = 0; for (let r = 0; r < REP; r++) for (let j = 0; j < L; j++) acc += A[j] * B[j]; return acc; },
  list_flt() { let acc = 0; for (let r = 0; r < REP; r++) for (let j = 0; j < L; j++) acc += F[j] * G[j]; return acc; },
  typed_int() { let acc = 0; for (let r = 0; r < REP; r++) for (let j = 0; j < L; j++) acc += Ai[j] * Bi[j]; return acc; },
  typed_flt() { let acc = 0; for (let r = 0; r < REP; r++) for (let j = 0; j < L; j++) acc += Af[j] * Gf[j]; return acc; },
};
for (const [n, f] of Object.entries(v)) {
  let best = Infinity, res;
  for (let t = 0; t < 7; t++) { const t0 = performance.now(); res = f(); best = Math.min(best, performance.now() - t0); }
  console.log(n.padEnd(10), (N / best / 1000).toFixed(0).padStart(6), 'M MAC/s', (best * 1e6 / N).toFixed(3), 'ns', res);
}
