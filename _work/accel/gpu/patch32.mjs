// The accelerator with the calculation of some functions (and of what they call) in 32 bits, as a shader would do it: fractions rounded to 32-bit
// floats after every operation and when they are read, whole numbers (GPU32=int) kept to 32-bit integers. GPU_ROOTS=f29,f31: these functions and what they call.
import fs from 'node:fs';
const at = new URL('out/accel32/', import.meta.url);
fs.cpSync(new URL('../src/', import.meta.url), new URL('src/', at), { recursive: true }); fs.cpSync(new URL('../test/harness.mjs', import.meta.url), new URL('test/harness.mjs', at));
const f = new URL('src/wasm.js', at);
let s = fs.readFileSync(f, 'utf8');
const rep = (a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`${n} times: ${a}`); s = s.replace(a, () => b); };
rep(`                this.op(ARITH[e.op] ?? no('operator ' + e.op));
                return 'f';`, `                this.op(ARITH[e.op] ?? no('operator ' + e.op));
                this.to32(t);
                return 'f';`);
rep(`    count(n = 1) {`, `    to32(t) { if (!SHADED(this)) return; if (t === 'i') { if (INT) this.op(0xfc, 0x02, 0xb7); } else this.op(0xb6, 0xbb); }
    count(n = 1) {`);
rep(`            case 'num': this.f64(e.v); return 'f';`, `            case 'num': this.f64(SHADED(this) && !Number.isInteger(e.v) ? Math.fround(e.v) : e.v); return 'f';`);
rep(`        this.load(0x2b, 3, 0);
        this.otherwise();
        this.f64(0);
        this.close();
        return 'f';`, `        this.load(0x2b, 3, 0);
        if (this.plan.listKind(list) !== 'i') this.to32('f');
        this.otherwise();
        this.f64(0);
        this.close();
        return 'f';`);
rep(`    getGlobal(name) { this.i32(0); this.load(0x2b, 3, this.global(name)); }`, `    getGlobal(name) { this.i32(0); this.load(0x2b, 3, this.global(name)); if (this.plan.globalKind(Number(name.slice(1))) !== 'i') this.to32('f'); }`);
rep(`                default: this.count(8); this.call({ math: f.n });
            }
            return 'f';`, `                default: this.count(8); this.call({ math: f.n });
            }
            if (f.n !== 'floor' && f.n !== 'ceil' && f.n !== 'round') this.to32(t);
            return 'f';`);
rep(`export class Piece {`, `const ENV = globalThis.process?.env ?? {};
const INT = ENV.GPU32 === 'int';
const ROOTS = (ENV.GPU_ROOTS ?? '').split(',').filter(Boolean);
const shadedOf = new WeakMap();
function SHADED(piece) {
    if (!ROOTS.length) return false;
    let set = shadedOf.get(piece.plan);
    if (!set) {
        set = new Set(ROOTS); shadedOf.set(piece.plan, set);
        for (const name of set) { const tree = piece.plan.trees?.get(name); if (tree) visit(tree.body, (x) => { if (x.k === 'call' && x.f.k === 'id' && /^f\\d+$/.test(x.f.n)) set.add(x.f.n); return true; }); }
        if (ENV.GPU_SAY) console.error('in 32 bits:', [...set].join(' '));
    }
    return set.has(String(piece.unit.key).split(':')[0]);
}
export class Piece {`);
fs.writeFileSync(f, s);
