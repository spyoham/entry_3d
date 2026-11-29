// (v3.5, 11-29) A server's record as the tests read it, whatever its form (net.js): five numbers a changed block
// (the work of before), or 'R2' and then strings of cells, twelve letters a cell in the 64 digits of PA -
// x + 8,388,608 (4), z + 8,388,608 (4), y + 256 * world (2), block (2).
const PA = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz+/';
export function cellsIn(l) {
  const out = [];
  if (!l || !l.length) return out;
  if (String(l[0]) !== 'R2') { for (let i = 0; i + 4 < l.length; i += 5) out.push([+l[i], +l[i + 1], +l[i + 2], +l[i + 3], +l[i + 4]]); return out; }
  for (const it of l.slice(1)) {
    const s = String(it);
    for (let j = 0; j + 12 <= s.length; j += 12) {
      const v = (a, n) => { let r = 0; for (let q = 0; q < n; q++) r = r * 64 + PA.indexOf(s[j + a + q]); return r; };
      const yd = v(8, 2);
      out.push([v(0, 4) - 8388608, yd % 256, v(4, 4) - 8388608, v(10, 2), Math.floor(yd / 256)]);
    }
  }
  return out;
}
// the same as the numbers it holds
export function numsIn(l) { return cellsIn(l).flat(); }
