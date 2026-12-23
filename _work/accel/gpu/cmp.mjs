// Two files of rt32.mjs beside each other: node cmp.mjs a.bin b.bin <pictures>
import fs from 'node:fs';
const [a, b, n = '1'] = process.argv.slice(2);
const A = fs.readFileSync(a), B = fs.readFileSync(b); const size = A.length / Number(n);
for (let p = 0; p < Number(n); p++) { let d = 0, big = 0, worst = 0; for (let i = p * size; i < (p + 1) * size; i += 3) { const x = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2])); if (x) d++; if (x > 16) big++; if (x > worst) worst = x; } console.log(`  picture ${p + 1}: ${(d / size * 300).toFixed(2)}% of the pixels differ, ${(big / size * 300).toFixed(3)}% by more than 16 of 255, worst ${worst}`); }
