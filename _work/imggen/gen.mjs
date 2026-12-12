// plan.json + codes.bin (from fixed.py) -> the work's data lists, constants and EJS source.
//
// Lists of the work
//   DS  text   the weights: codes of 3..8 bits, packed 13 bits to two characters of a 91 symbol alphabet
//   KS  text   every other integer (tables, per channel constants, the step table), fixed width base 91
//   W   ints   the weights as the arithmetic uses them (unpacked from DS when the work starts)
//   K   ints   unpacked from KS
//   A   ints   activations 0..AMAX: the padded buffers of a block, temporaries, the attention's buffers
//   X   ints   the residual stream (two regions: a block that doubles the size writes to the other one)
//   MM, CC     the per image multiplier and offset of every batch norm channel
//   IM  ints   the picture being shown: one colour (r * 65536 + g * 256 + b) a pixel
// Everything a kernel needs is one record of NF numbers in K (the step table); a step is a number of
// units (rows), so the work can stop after any unit and show how far it is.
import fs from 'node:fs';
import path from 'node:path';

// 95 printable ASCII characters without " \ < & ; the space is kept away from both ends
export const ALPHA = (() => {
    const all = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).filter(c => !'"\\<&'.includes(c));
    const rest = all.filter(c => c !== ' ');
    return rest.slice(0, 45).join('') + ' ' + rest.slice(45).join('');
})();
if (ALPHA.length !== 91) throw new Error('alphabet');
export const ITEM = 7998;          // payload characters of one list item (a letter before, a dot after: 8000)
export const NF = 32;              // numbers in a step record
export const KIND = { Z: 1, LIN: 2, BN: 3, A: 4, B: 5, BU: 6, C: 7, T1: 8, T2: 9, PROBE: 10 };
const OUT_COST = 16;               // what writing one output value costs, in multiply-adds

function packWeights(plan, codes) {
    // bits, first tensor first, most significant bit first -> 13 bit words -> two characters each
    const out = [];
    let acc = 0, nb = 0, ck = 0, n = 0;
    const word = (v) => { out.push(ALPHA[Math.floor(v / 91)], ALPHA[v % 91]); };
    for (const t of plan.tensors) {
        const cnt = t.rows * t.cols, b = t.bits, tab = t.table;
        for (let i = 0; i < cnt; i++) {
            const c = codes[t.off + i];
            if (c >= (1 << b)) throw new Error('code out of range');
            acc = acc * (1 << b) + c; nb += b;
            if (nb >= 13) { nb -= 13; const w = Math.floor(acc / 2 ** nb); acc -= w * 2 ** nb; word(w); }
            ck = (ck * 31 + tab[c] + 300) % 1000003;
            n++;
        }
    }
    if (nb > 0) word(acc * 2 ** (13 - nb));
    const s = out.join('');
    const items = [];
    for (let i = 0; i < s.length; i += ITEM) items.push('w' + s.slice(i, i + ITEM) + '.');
    return { items, cksum: ck, count: n };
}

function packInts(segs) {
    // one or more items a segment: 'k' count(5) width(1) mode(1) min(5) values '.'
    const b91 = (v, w) => { let s = ''; for (let i = 0; i < w; i++) { s = ALPHA[v % 91] + s; v = Math.floor(v / 91); } if (v !== 0) throw new Error('number too wide'); return s; };
    const items = [];
    for (const { vals, pow2 } of segs) {
        let lo = Infinity, hi = -Infinity;
        for (const v of vals) { if (!Number.isInteger(v)) throw new Error('not an integer: ' + v); if (v < lo) lo = v; if (v > hi) hi = v; }
        if (!vals.length) { lo = hi = 0; }
        let w = 1; while (91 ** w <= hi - lo) w++;
        const per = Math.floor((ITEM - 12) / w);
        for (let i = 0; i < Math.max(1, vals.length); i += per) {
            const part = vals.slice(i, i + per);
            items.push('k' + b91(part.length, 5) + ALPHA[w] + ALPHA[pow2 ? 1 : 0] + b91(lo + 2147483648, 5) + part.map(v => b91(v - lo, w)).join('') + '.');
        }
    }
    return items;
}

export function makeProgram(dir, { simrun = 0, budget = 40000 } = {}) {
    const plan = JSON.parse(fs.readFileSync(path.join(dir, 'plan.json'), 'utf8'));
    const codes = fs.readFileSync(path.join(dir, 'codes.bin'));
    const T = plan.tensors;

    // ---------------------------------------------------------------- K: every integer but the weights
    const K = [], segs = [];
    const kAdd = (vals, pow2 = false) => { const off = K.length + 1; for (const v of vals) K.push(pow2 ? 2 ** v : v); segs.push({ vals: [...vals], pow2 }); return off; };
    const kPW = kAdd(Array.from({ length: 31 }, (_, i) => 2 ** i));
    const kEXPT = kAdd(plan.EXPT), kTANH = kAdd(plan.TANH), kTQ = kAdd(plan.TQ);
    // the tensors: where each starts in W, its table (equal tables are kept once)
    const wOff = []; let wn = 1;
    for (const t of T) { wOff.push(wn); wn += t.rows * t.cols; }
    const tables = new Map();
    const tabOff = T.map(t => { const key = t.table.slice(0, 1 << t.bits).join(','); if (!tables.has(key)) tables.set(key, kAdd(t.table.slice(0, 1 << t.bits))); return tables.get(key); });
    const TD0 = kAdd(T.flatMap((t, i) => [t.bits, t.rows * t.cols, tabOff[i]]));

    // ---------------------------------------------------------------- the layers: sizes and where things live
    const L = plan.layers;
    let res = 4;
    const info = [];                 // per layer: { res in, res out }
    for (const l of L) {
        const rin = res;
        if (l.t === 'block' && l.up) res *= 2;
        info.push({ rin, rout: res });
    }
    const lin = L.find(l => l.t === 'lin'), attn = L.find(l => l.t === 'attn'), fin = L.find(l => l.t === 'final');
    const blocks = L.filter(l => l.t === 'block');
    const lastBlock = blocks[blocks.length - 1];
    const RES = res;                                               // the picture's size
    // the stream: region 0 first; an up block writes to the other region (the last block writes none)
    const streams = [];                                            // per layer: region and size of its output
    let reg = 0;
    const regSize = [0, 0];
    L.forEach((l, i) => {
        if (l.t === 'lin') { streams.push({ reg, size: 16 * l.c0, c: l.c0 }); regSize[reg] = Math.max(regSize[reg], 16 * l.c0); }
        else if (l.t === 'block') {
            if (l.up) reg = 1 - reg;
            const size = info[i].rout ** 2 * l.cout;
            streams.push({ reg, size, c: l.cout });
            if (l !== lastBlock) regSize[reg] = Math.max(regSize[reg], size);
        } else streams.push(streams[i - 1]);
    });
    const xBase = [1, 1 + regSize[0]];
    const XSIZE = regSize[0] + regSize[1];
    // the arena A
    let an = 1;
    const aAdd = (n) => { const o = an; an += n; return o; };
    const maxC = Math.max(...blocks.map(b => Math.max(b.cin, b.hid)), attn ? attn.ch : 0, lin ? 256 : 0);
    const aCD = aAdd(256), aT = aAdd(maxC + 8), aT2 = aAdd((attn ? attn.cg : 0) + 8);
    const ai = L.indexOf(attn), ares = attn ? info[ai].rin : 0, NKEY = (ares / 2) ** 2;
    const aLG = aAdd(NKEY + 8), aTH = aAdd(attn ? ares * ares * attn.ct : 0), aPH = aAdd(attn ? NKEY * attn.ct : 0), aGG = aAdd(attn ? NKEY * attn.cg : 0);
    const aRG = aAdd(4 * (RES + 2) * fin.c);
    const aA1 = aAdd(Math.max(...blocks.map(b => (info[L.indexOf(b)].rin + 2) ** 2 * b.hid)));
    const aA2 = aAdd(Math.max(...blocks.map(b => (info[L.indexOf(b)].rout + 2) ** 2 * b.hid)));
    const ASIZE = an - 1;
    // batch norm channels: one place each in MM / CC
    let qn = 1;
    const bnRecs = [];
    const bnAdd = (bn, c) => {
        const q = qn; qn += c;
        const kD = kAdd(bn.k, true);
        if (!bn.cond) bnRecs.push([0, c, kAdd(bn.M0), kAdd(bn.C0), 0, kD, 0, 0, 0, 0, 0, 0, 0, 0, 0, q]);
        else bnRecs.push([1, c, wOff[bn.S], wOff[bn.O], kAdd(bn.MQ), kD, kAdd(bn.SR), kAdd(bn.OR), kAdd(bn.MUr), 2 ** bn.us, 2 ** bn.ts, bn.ts ? 2 ** (bn.ts - 1) : 0, 2 ** bn.uo, 2 ** bn.to, 2 ** (14 - bn.v), q]);
        return { q, kD };
    };
    const stat = (o) => ({ kM: kAdd(o.M), kD: kAdd(o.k, true), kB: kAdd(o.B) });
    // the upsample + 3x3 convs, merged into four 2x2 kernels each when the work starts
    const merges = [];
    let wm = wn;
    const mergeAdd = (t) => { const o = wm; merges.push([wOff[t], T[t].rows, T[t].cols / 9]); wm += 16 * T[t].rows * (T[t].cols / 9); return o; };

    // ---------------------------------------------------------------- the steps
    const steps = [], phases = [], taps = [], probeSteps = [];
    const phase = (name) => { let i = phases.indexOf(name); if (i < 0) { phases.push(name); i = phases.length - 1; } return i + 1; };
    const kmac = (n) => Math.max(1, Math.round(n / 1000));
    const step = (kind, units, cost, ph, params) => { const r = [kind, units, kmac(cost), ph, ...params]; if (r.length > NF) throw new Error('step record too long'); while (r.length < NF) r.push(0); steps.push(r); };
    const bnStepAt = steps.length;
    steps.push(null);                                              // the batch norm step: filled in below
    let xs = xBase[0];
    L.forEach((l, i) => {
        const { rin, rout } = info[i];
        if (l.t === 'lin') {
            const s = stat(l.out), ph = phase(`밑그림 ${rin}×${rin}`);
            step(KIND.LIN, 16, l.c0 * (256 + OUT_COST), ph, [wOff[l.w], l.c0, 2 ** l.P, s.kM, s.kD, s.kB, xs, aCD]);
        } else if (l.t === 'block') {
            const ph = phase(l === lastBlock ? `${rout}×${rout} 마무리` : `${rout}×${rout} 그리기`);
            const bn = l.bn.map((b, j) => bnAdd(b, j === 0 ? l.cin : l.hid));
            const { cin, cout, hid } = l;
            step(KIND.Z, rin + 2, 2 * hid, ph, [aA1, rin, rin, hid]);
            step(KIND.A, rin, rin * (cin * 10 + hid * (cin + OUT_COST)), ph, [rin, cin, hid, xs, bn[0].q, bn[0].kD, wOff[l.w[0]], 2 ** l.P[0], bn[1].q, bn[1].kD, aA1, aT]);
            step(KIND.Z, rout + 2, 2 * hid, ph, [aA2, rout, rout, hid]);
            if (l.up) step(KIND.BU, rout, rout * hid * (4 * hid + OUT_COST), ph, [rin, hid, aA1, aA2, mergeAdd(l.w[1]), 2 ** l.P[1], bn[2].q, bn[2].kD]);
            else step(KIND.B, rout, rout * hid * (9 * hid + OUT_COST), ph, [rin, hid, aA1, aA2, wOff[l.w[1]], 2 ** l.P[1], bn[2].q, bn[2].kD]);
            const s = stat(l.out), last = l === lastBlock;
            const xd = l.up ? xBase[streams[i].reg] : xs;
            const p = [rout, hid, cout, aA2, wOff[l.w[2]], 2 ** l.P[2], bn[3].q, bn[3].kD, wOff[l.w[3]], 2 ** l.P[3], s.kM, s.kD, s.kB, last ? 2 : l.up ? 1 : 0, xs, xd, cin, aT];
            let cost = rout * (hid * (9 * hid + OUT_COST) + cout * (hid + OUT_COST));
            if (last) {
                if (!l.up || cout !== fin.c) throw new Error('the last block must double the size');
                const fb = bnAdd(fin.bn, fin.c), fs_ = stat(fin.req);
                step(KIND.Z, 4, 2 * cout, ph, [aRG, 2, rout, cout]);
                p.push(fb.q, fb.kD, aRG, wOff[fin.w], 2 ** fin.P, fs_.kM, fs_.kD, fs_.kB);
                cost += rout * (cout * OUT_COST + 3 * (9 * cout + OUT_COST));
            }
            step(KIND.C, rout, cost, ph, p);
            xs = xd;
        } else if (l.t === 'attn') {
            const ph = phase(`${rin}×${rin} 전체 구도 맞추기`);
            const r = Object.fromEntries(['theta', 'phi', 'g', 'o'].map(k => { if (l.req[k].B.some(v => v !== 0)) throw new Error('attention bias'); return [k, stat(l.req[k])]; }));
            const { ch, ct, cg } = l;
            step(KIND.T1, rin, rin * (ch * 4 + (2 * ct + cg) * (ch + OUT_COST)), ph, [rin, ch, ct, cg, xs, aT, wOff[l.w.theta], 2 ** l.P.theta, r.theta.kM, r.theta.kD,
                wOff[l.w.phi], 2 ** l.P.phi, r.phi.kM, r.phi.kD, wOff[l.w.g], 2 ** l.P.g, r.g.kM, r.g.kD, aTH, aPH, aGG]);
            step(KIND.T2, rin, rin * (NKEY * (ct + 30) + 0.3 * NKEY * cg * 3 + ch * (cg + OUT_COST)), ph, [rin, ch, ct, cg, xs, aTH, aPH, aGG, aLG, aT2, wOff[l.w.o], 2 ** l.P.o, r.o.kM, r.o.kD, NKEY]);
        }
        if (l.t !== 'final') taps.push({ layer: i, kind: l.t, afterStep: steps.length - 1, base: xs, size: streams[i].size, res: rout, c: streams[i].c });
        for (const pr of plan.probes.filter(p => p.after === i)) {
            const c = streams[i].c, rep = rout < 32 ? 2 : 1;
            step(KIND.PROBE, rout, rout * 3 * (c + OUT_COST), steps[steps.length - 1][3], [rout, c, xs, wOff[pr.w], 2 ** pr.P, kAdd(pr.B), rep, rout * rep]);
            probeSteps.push({ step: steps.length - 1, layer: i, r: rout, rep, outR: rout * rep });
        }
    });
    taps.pop();                                                    // the last block's stream is never stored
    const BNT = kAdd(bnRecs.flat());
    steps[bnStepAt] = [KIND.BN, bnRecs.length, kmac(bnRecs.reduce((a, r) => a + r[1] * 2 * (256 + OUT_COST), 0) / bnRecs.length), 1, BNT, aCD];
    while (steps[bnStepAt].length < NF) steps[bnStepAt].push(0);
    const MU0 = kAdd(merges.flat());
    const ST0 = kAdd(steps.flat());
    const TOTAL = steps.reduce((a, s) => a + s[1] * s[2], 0);

    const w = packWeights(plan, codes);
    if (w.count !== wn - 1) throw new Error('weight count');
    const consts = {
        ALPHA, AMAX: plan.AMAX, XSH: plan.XSH, LSHP: 2 ** plan.LSH, WBP: 2 ** plan.WB, EXPN: plan.EXPT.length - 1, EK: plan.EK,
        NF, ST0, NSTEP: steps.length, TOTAL, kPW, kEXPT, kTANH, kTQ, TD0, NT: T.length, MU0, NMU: merges.length,
        aCD, EMB: wOff[plan.emb], NCLS: T[plan.emb].rows, ASIZE, XSIZE, QSIZE: qn - 1, IMSIZE: Math.max(RES * RES, 32 * 32), RES,
        NDS: w.items.length, CKSUM: w.cksum, WSIZE: wm - 1, WDEC: wn - 1, SIMRUN: simrun, BUD0: budget,
        ...Object.fromEntries(Object.entries(KIND).map(([k, v]) => ['K_' + k, v])),
    };
    const KS = packInts(segs);
    consts.NKS = KS.length;
    consts.KSIZE = K.length;
    return {
        plan, consts, lists: { DS: w.items, KS, PN: phases }, K, steps, taps, probeSteps, phases, RES,
        stats: { weights: wn - 1, wBits: T.reduce((a, t) => a + t.rows * t.cols * t.bits, 0), dsChars: w.items.reduce((a, s) => a + s.length, 0), ksChars: KS.reduce((a, s) => a + s.length, 0),
            K: K.length, A: ASIZE, X: XSIZE, W: wm - 1, steps: steps.length, totalKmac: TOTAL },
    };
}

// ---------------------------------------------------------------- EJS source
// acc = acc + sum of L1[i1 ..] * L2[i2 ..] while i2 < end, eight at a time (the lengths are multiples of 8)
const dot = (L1, i1, L2, i2, end, acc = 'acc') =>
    `while (${i2} < ${end}) { ${acc} = ${acc} + (${[0, 1, 2, 3, 4, 5, 6, 7].map(k => `${L1}[${i1}${k ? ' + ' + k : ''}] * ${L2}[${i2}${k ? ' + ' + k : ''}]`).join(' + ')}); ${i1} = ${i1} + 8; ${i2} = ${i2} + 8; }`;
const clamp = (v, hi = 'AMAX') => `if (${v} < 0) { ${v} = 0; } else { if (${v} > ${hi}) { ${v} = ${hi}; } }`;
const P = (names) => names.split(' ').map((n, i) => (n === '_' ? '' : `let ${n} = K[sb + ${i + 4}];`)).join(' ');
// three rows of a 3x3 window: a0 is the window's first value, st the row stride, n3 = 3 * channels
const dot3 = (a0) => `a = ${a0}; e = a + n3; ${dot('W', 'w', 'A', 'a', 'e')} a = ${a0} + st; e = a + n3; ${dot('W', 'w', 'A', 'a', 'e')} a = ${a0} + st + st; e = a + n3; ${dot('W', 'w', 'A', 'a', 'e')}`;

export const coreSource = () => `
let $TESSVM = 0;
let DS = []; let KS = []; let PN = [];
let W = []; let K = []; let A = []; let X = []; let MM = []; let CC = []; let IM = [];
let BV = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
// unpacking
let dI = 1; let dT = 0; let dLeft = 0; let dB = 0; let dTab = 0; let dBuf = 0; let dN = 0; let dCk = 0; let dDone = 0; let alDone = 0;
// the run
let SI = 0; let SB = 0; let SK = 0; let SU = 0; let SC = 0; let UI = 0; let RUN = 0; let DONE = 0; let BUD = BUD0; let picR = 32;
let gCA = 0; let gCB = 0; let gMIX = 0; let gSEED = 1; let gDV = 64;

function decodeK() {
  let it = 1; let s = ''; let p = 0; let n = 0; let w = 0; let md = 0; let mn = 0; let v = 0; let i = 0; let j = 0;
  while (it <= NKS) {
    s = KS[it]; p = 2;
    n = 0; j = 0; while (j < 5) { n = n * 91 + (indexOf(ALPHA, charAt(s, p)) - 1); p = p + 1; j = j + 1; }
    w = indexOf(ALPHA, charAt(s, p)) - 1; p = p + 1;
    md = indexOf(ALPHA, charAt(s, p)) - 1; p = p + 1;
    mn = 0; j = 0; while (j < 5) { mn = mn * 91 + (indexOf(ALPHA, charAt(s, p)) - 1); p = p + 1; j = j + 1; }
    mn = mn - 2147483648;
    i = 0;
    while (i < n) {
      v = 0; j = 0; while (j < w) { v = v * 91 + (indexOf(ALPHA, charAt(s, p)) - 1); p = p + 1; j = j + 1; }
      v = v + mn;
      if (md == 1) { v = K[kPW + v]; }
      K.push(v);
      i = i + 1;
    }
    it = it + 1;
  }
  dT = 0; dB = K[TD0]; dLeft = K[TD0 + 1]; dTab = K[TD0 + 2];
}

// n more items of DS: bits -> codes -> weights (the bit buffer runs on from tensor to tensor)
function decodeW(n) {
  let s = ''; let p = 0; let len = 0; let v = 0; let code = 0; let pw = 0; let it = 0;
  let buf = dBuf; let nb = dN; let left = dLeft; let b = dB; let tab = dTab; let ck = dCk; let t = dT;
  while (it < n) {
    s = DS[dI]; len = strlen(s); p = 2;
    while (p < len) {
      buf = buf * 8192 + (indexOf(ALPHA, charAt(s, p)) - 1) * 91 + (indexOf(ALPHA, charAt(s, p + 1)) - 1);
      p = p + 2; nb = nb + 13;
      while (nb >= b) {
        nb = nb - b; pw = K[kPW + nb]; code = idiv(buf, pw); buf = buf - code * pw;
        v = K[tab + code]; W.push(v); ck = (ck * 31 + v + 300) % 1000003;
        left = left - 1;
        if (left == 0) {
          t = t + 1;
          if (t >= NT) { b = 99; dDone = 1; } else { b = K[TD0 + t * 3]; left = K[TD0 + t * 3 + 1]; tab = K[TD0 + t * 3 + 2]; }
        }
      }
    }
    dI = dI + 1; it = it + 1;
    if (dI > NDS) { it = n; dDone = 1; }
  }
  dBuf = buf; dN = nb; dLeft = left; dB = b; dTab = tab; dCk = ck; dT = t;
}

// one upsample + 3x3 conv into four 2x2 kernels: [parity y][parity x] [out][row][col][in]
function mergeUp(u) {
  let src = K[MU0 + u * 3]; let on = K[MU0 + u * 3 + 1]; let c = K[MU0 + u * 3 + 2];
  let py = 0; let px = 0; let o = 0; let r = 0; let cc = 0; let ci = 0; let ky = 0; let kx = 0; let ky1 = 0; let kx0 = 0; let kx1 = 0; let s = 0; let b = 0;
  while (py < 2) {
    px = 0;
    while (px < 2) {
      o = 0;
      while (o < on) {
        r = 0;
        while (r < 2) {
          ky1 = py + r * (2 - py);
          cc = 0;
          while (cc < 2) {
            kx0 = cc * (1 + px); kx1 = px + cc * (2 - px);
            ci = 0;
            while (ci < c) {
              s = 0; ky = r * (1 + py);
              while (ky <= ky1) {
                kx = kx0; b = src + ((o * 3 + ky) * 3) * c + ci;
                while (kx <= kx1) { s = s + W[b + kx * c]; kx = kx + 1; }
                ky = ky + 1;
              }
              W.push(s);
              ci = ci + 1;
            }
            cc = cc + 1;
          }
          r = r + 1;
        }
        o = o + 1;
      }
      px = px + 1;
    }
    py = py + 1;
  }
}

function allocChunk(n) {
  let i = 0;
  while (i < n) {
    if (A.length < ASIZE) { A.push(0); } else {
      if (X.length < XSIZE) { X.push(0); } else {
        if (IM.length < IMSIZE) { IM.push(0); } else {
          if (MM.length < QSIZE) { MM.push(0); CC.push(0); } else { alDone = 1; i = n; }
        }
      }
    }
    i = i + 1;
  }
}

// the cond vector: 128 numbers from the seed (Park-Miller, a table of the cut normal), 128 from the class or classes
function buildCond() {
  let s = gSEED; let i = 0; let ea = EMB + gCA * 128; let eb = EMB + gCB * 128;
  while (i < 128) {
    s = 16807 * (s % 127773) - 2836 * idiv(s, 127773);
    if (s <= 0) { s = s + 2147483647; }
    A[aCD + i] = idiv(K[kTQ + idiv(s, 524288)] * gDV + 32, 64);
    i = i + 1;
  }
  i = 0;
  while (i < 128) {
    A[aCD + 128 + i] = idiv((W[ea + i] * (16 - gMIX) + W[eb + i] * gMIX) * EK + 8, 16);
    i = i + 1;
  }
}

// ---------------------------------------------------------------- the kernels (one unit each: a row, mostly)
function kZ(r) {
  let sb = SB; ${P('base h wd c')}
  let n = (wd + 2) * c; let a = base + r * n; let e = a + n;
  if (r == 0 || r == h + 1) { while (a < e) { A[a] = 0; a = a + 1; } }
  else { e = a + c; while (a < e) { A[a] = 0; A[a + n - c] = 0; a = a + 1; } }
}

function kLin(u) {
  let sb = SB; ${P('wb c0 pp km kd kb xd cd')}
  let o = u * c0; let oe = o + c0; let w = wb + o * 256; let a = 0; let e = cd + 256; let acc = 0; let d = 0;
  while (o < oe) {
    acc = 0; a = cd;
    ${dot('W', 'w', 'A', 'a', 'e')}
    d = K[kd + o];
    X[xd + o] = idiv(idiv(acc, pp) * K[km + o] + idiv(d, 2), d) + K[kb + o];
    o = o + 1;
  }
}

// the multiplier and offset of every channel of one batch norm, for this picture
function kBN(u) {
  let r = K[SB + 4] + u * 16; let cd = K[SB + 5];
  let cn = K[r + 1]; let q = K[r + 15]; let c = 0; let acc = 0; let a = 0; let e = cd + 256; let g = 0;
  let ws = K[r + 2]; let wo = K[r + 3]; let kq = K[r + 4]; let kd = K[r + 5]; let ksr = K[r + 6]; let kor = K[r + 7]; let kmu = K[r + 8];
  let us2 = K[r + 9]; let ts2 = K[r + 10]; let rts = K[r + 11]; let uo2 = K[r + 12]; let to2 = K[r + 13]; let v2 = K[r + 14];
  if (K[r] == 0) {
    while (c < cn) { MM[q + c] = K[ws + c]; CC[q + c] = K[wo + c]; c = c + 1; }
  } else {
    while (c < cn) {
      acc = 0; a = cd;
      ${dot('W', 'ws', 'A', 'a', 'e')}
      g = 16384 + idiv(K[ksr + c] * idiv(acc, us2) + rts, ts2);
      MM[q + c] = idiv(K[kq + c] * g + 8192, 16384);
      acc = 0; a = cd;
      ${dot('W', 'wo', 'A', 'a', 'e')}
      CC[q + c] = idiv(K[kd + c], 2) + idiv(K[kor + c] * idiv(acc, uo2), to2) - idiv(K[kmu + c] * g, v2);
      c = c + 1;
    }
  }
}

// BN + ReLU of the stream, 1x1 conv, BN + ReLU -> the first padded buffer
function kA(y) {
  let sb = SB; ${P('wd cin hid xs q0 kd0 wb pp q1 kd1 ad tb')}
  let x = 0; let c = 0; let t = 0; let o = 0; let w = 0; let a = 0; let acc = 0; let te = tb + cin;
  xs = xs + y * wd * cin; ad = ad + ((y + 1) * (wd + 2) + 1) * hid;
  while (x < wd) {
    c = 0;
    while (c < cin) {
      t = idiv(X[xs + c] * MM[q0 + c] + CC[q0 + c], K[kd0 + c]);
      ${clamp('t')}
      A[tb + c] = t;
      c = c + 1;
    }
    xs = xs + cin;
    o = 0; w = wb;
    while (o < hid) {
      acc = 0; a = tb;
      ${dot('W', 'w', 'A', 'a', 'te')}
      t = idiv(idiv(acc, pp) * MM[q1 + o] + CC[q1 + o], K[kd1 + o]);
      ${clamp('t')}
      A[ad + o] = t;
      o = o + 1;
    }
    ad = ad + hid;
    x = x + 1;
  }
}

// 3x3 conv, BN + ReLU: padded buffer -> padded buffer
function kB(y) {
  let sb = SB; ${P('wd hid ab ad wb pp q kd')}
  let x = 0; let o = 0; let w = 0; let a = 0; let e = 0; let acc = 0; let t = 0; let n3 = 3 * hid; let st = (wd + 2) * hid;
  ab = ab + y * st; ad = ad + ((y + 1) * (wd + 2) + 1) * hid;
  while (x < wd) {
    o = 0; w = wb;
    while (o < hid) {
      acc = 0;
      ${dot3('ab')}
      t = idiv(idiv(acc, pp) * MM[q + o] + CC[q + o], K[kd + o]);
      ${clamp('t')}
      A[ad + o] = t;
      o = o + 1;
    }
    ab = ab + hid; ad = ad + hid;
    x = x + 1;
  }
}

// nearest upsample + 3x3 conv as a 2x2 conv on the small buffer (a kernel for each parity), BN + ReLU
function kBU(yy) {
  let sb = SB; ${P('ws hid ab ad wbu pp q kd')}
  let y = idiv(yy, 2); let py = yy - y * 2; let st = (ws + 2) * hid; let n2 = 2 * hid; let ksz = 4 * hid * hid;
  let r0 = ab + (y + py) * st; let x = 0; let px = 0; let a0 = 0; let o = 0; let w = 0; let a = 0; let e = 0; let acc = 0; let t = 0;
  ad = ad + ((yy + 1) * (2 * ws + 2) + 1) * hid;
  while (x < ws) {
    px = 0;
    while (px < 2) {
      a0 = r0 + (x + px) * hid; w = wbu + (py * 2 + px) * ksz; o = 0;
      while (o < hid) {
        acc = 0;
        a = a0; e = a + n2; ${dot('W', 'w', 'A', 'a', 'e')}
        a = a0 + st; e = a + n2; ${dot('W', 'w', 'A', 'a', 'e')}
        t = idiv(idiv(acc, pp) * MM[q + o] + CC[q + o], K[kd + o]);
        ${clamp('t')}
        A[ad + o] = t;
        o = o + 1;
      }
      ad = ad + hid;
      px = px + 1;
    }
    x = x + 1;
  }
}

// 3x3 conv, BN + ReLU, 1x1 conv, + the skip -> the stream (mode 0: in place, 1: a doubled size,
// 2: the last block - the last BN + ReLU instead, into a ring of three rows for the conv to colours)
function kC(y) {
  let sb = SB; ${P('wd hid cout ab wb2 pp2 q3 kd3 wb3 pp3 km kd kb mode xs xd cin tb qf kdf rg')}
  let x = 0; let h = 0; let o = 0; let w = 0; let a = 0; let e = 0; let acc = 0; let t = 0; let v = 0; let d = 0; let s = 0;
  let n3 = 3 * hid; let st = (wd + 2) * hid; let te = tb + hid; let half = idiv(wd, 2);
  let xp = xd + y * wd * cout; let sp = xs + idiv(y, 2) * half * cin; let rp = rg + (y % 3) * (wd + 2) * cout + cout;
  ab = ab + y * st;
  while (x < wd) {
    h = 0; w = wb2;
    while (h < hid) {
      acc = 0;
      ${dot3('ab')}
      t = idiv(idiv(acc, pp2) * MM[q3 + h] + CC[q3 + h], K[kd3 + h]);
      ${clamp('t')}
      A[tb + h] = t;
      h = h + 1;
    }
    o = 0; w = wb3;
    if (mode == 0) {
      while (o < cout) {
        acc = 0; a = tb;
        ${dot('W', 'w', 'A', 'a', 'te')}
        d = K[kd + o];
        X[xp + o] = X[xp + o] + idiv(idiv(acc, pp3) * K[km + o] + idiv(d, 2), d) + K[kb + o];
        o = o + 1;
      }
    } else {
      s = sp + idiv(x, 2) * cin;
      while (o < cout) {
        acc = 0; a = tb;
        ${dot('W', 'w', 'A', 'a', 'te')}
        d = K[kd + o];
        v = idiv(idiv(acc, pp3) * K[km + o] + idiv(d, 2), d) + K[kb + o];
        if (o < cin) { v = v + X[s + o]; }
        if (mode == 1) { X[xp + o] = v; } else {
          t = idiv(v * MM[qf + o] + CC[qf + o], K[kdf + o]);
          ${clamp('t')}
          A[rp + o] = t;
        }
        o = o + 1;
      }
    }
    xp = xp + cout; rp = rp + cout; ab = ab + hid;
    x = x + 1;
  }
}

// one row of the picture: 3x3 conv of the ring to three channels, tanh by table -> a colour
function kRGB(y) {
  let sb = SB; let wd = K[sb + 4]; let c = K[sb + 6]; let rg = K[sb + 24]; let wbr = K[sb + 25]; let pp = K[sb + 26]; let km = K[sb + 27]; let kd = K[sb + 28]; let kb = K[sb + 29];
  let rs = (wd + 2) * c; let n3 = 3 * c; let r0 = rg + 3 * rs; let r1 = rg + (y % 3) * rs; let r2 = rg + 3 * rs;
  let x = 0; let ch = 0; let w = 0; let a = 0; let e = 0; let acc = 0; let v = 0; let d = 0; let col = 0; let nb = idiv(wd, 32); let ip = y * wd + 1;
  if (y > 0) { r0 = rg + ((y - 1) % 3) * rs; }
  if (y < wd - 1) { r2 = rg + ((y + 1) % 3) * rs; }
  while (x < wd) {
    ch = 0; w = wbr; col = 0;
    while (ch < 3) {
      acc = 0;
      a = r0; e = a + n3; ${dot('W', 'w', 'A', 'a', 'e')}
      a = r1; e = a + n3; ${dot('W', 'w', 'A', 'a', 'e')}
      a = r2; e = a + n3; ${dot('W', 'w', 'A', 'a', 'e')}
      d = K[kd + ch];
      v = idiv(idiv(acc, pp) * K[km + ch] + idiv(d, 2), d) + K[kb + ch] + 384;
      ${clamp('v', '768')}
      col = col * 256 + K[kTANH + v];
      ch = ch + 1;
    }
    IM[ip + x] = col;
    r0 = r0 + c; r1 = r1 + c; r2 = r2 + c;
    x = x + 1;
  }
  if ((y + 1) % nb == 0) { picR = wd; BV[idiv(y, nb) + 1] = BV[idiv(y, nb) + 1] + 1; }
}

// attention, first half: theta of every place, phi and g of every 2x2 (the largest of the four)
function kT1(y) {
  let sb = SB; ${P('wd ch ct cg xs tb wth ppth kmth kdth wph ppph kmph kdph wg ppg kmg kdg th ph gg')}
  let x = 0; let c = 0; let o = 0; let w = 0; let a = 0; let acc = 0; let v = 0; let d = 0; let dst = 0; let first = 0; let k = 0;
  let te = tb + ch; let hy = idiv(y, 2); let half = idiv(wd, 2); let xp = xs + y * wd * ch;
  while (x < wd) {
    c = 0;
    while (c < ch) { A[tb + c] = idiv(X[xp + c], XSH); c = c + 1; }
    k = hy * half + idiv(x, 2); first = (y - hy * 2) + (x - idiv(x, 2) * 2);
    o = 0; w = wth; dst = th + (y * wd + x) * ct;
    while (o < ct) {
      acc = 0; a = tb;
      ${dot('W', 'w', 'A', 'a', 'te')}
      d = K[kdth + o];
      A[dst + o] = idiv(idiv(acc, ppth) * K[kmth + o] + idiv(d, 2), d);
      o = o + 1;
    }
    o = 0; w = wph; dst = ph + k * ct;
    while (o < ct) {
      acc = 0; a = tb;
      ${dot('W', 'w', 'A', 'a', 'te')}
      d = K[kdph + o];
      v = idiv(idiv(acc, ppph) * K[kmph + o] + idiv(d, 2), d);
      if (first == 0) { A[dst + o] = v; } else { if (v > A[dst + o]) { A[dst + o] = v; } }
      o = o + 1;
    }
    o = 0; w = wg; dst = gg + k * cg;
    while (o < cg) {
      acc = 0; a = tb;
      ${dot('W', 'w', 'A', 'a', 'te')}
      d = K[kdg + o];
      v = idiv(idiv(acc, ppg) * K[kmg + o] + idiv(d, 2), d);
      if (first == 0) { A[dst + o] = v; } else { if (v > A[dst + o]) { A[dst + o] = v; } }
      o = o + 1;
    }
    xp = xp + ch;
    x = x + 1;
  }
}

// attention, second half: for every place the softmax over the keys (a table of exp), the weighted
// mean of g, the 1x1 conv, added to the stream
function kT2(y) {
  let sb = SB; ${P('wd ch ct cg xs th ph gg lg t2 wo ppo kmo kdo nk')}
  let x = 0; let k = 0; let a = 0; let b = 0; let acc = 0; let l = 0; let mx = 0; let d = 0; let e = 0; let se = 0; let wt = 0; let ws = 0; let c = 0; let g = 0; let o = 0; let w = 0; let hw = 0;
  let ce = t2 + cg; let the = 0; let xp = xs + y * wd * ch; let t0 = th + y * wd * ct;
  while (x < wd) {
    the = t0 + ct; k = 0; b = ph; mx = -2147483647;
    while (k < nk) {
      acc = 0; a = t0;
      ${dot('A', 'a', 'A', 'b', 'the').replace('while (b < the)', 'while (a < the)')}
      l = idiv(acc, LSHP);
      A[lg + k] = l;
      if (l > mx) { mx = l; }
      k = k + 1;
    }
    k = 0; se = 0;
    while (k < nk) {
      d = mx - A[lg + k];
      if (d > EXPN) { d = EXPN; }
      e = K[kEXPT + d];
      A[lg + k] = e; se = se + e;
      k = k + 1;
    }
    c = t2; while (c < ce) { A[c] = 0; c = c + 1; }
    k = 0; ws = 0; g = gg;
    while (k < nk) {
      wt = idiv(A[lg + k] * WBP, se);
      if (wt > 0) {
        ws = ws + wt; c = t2; b = g;
        while (c < ce) {
          ${[0, 1, 2, 3, 4, 5, 6, 7].map(i => `A[c${i ? ' + ' + i : ''}] = A[c${i ? ' + ' + i : ''}] + wt * A[b${i ? ' + ' + i : ''}];`).join(' ')}
          c = c + 8; b = b + 8;
        }
      }
      g = g + cg;
      k = k + 1;
    }
    hw = idiv(ws, 2);
    c = t2; while (c < ce) { A[c] = idiv(A[c] + hw, ws); c = c + 1; }
    o = 0; w = wo;
    while (o < ch) {
      acc = 0; a = t2;
      ${dot('W', 'w', 'A', 'a', 'ce')}
      d = K[kdo + o];
      X[xp + o] = X[xp + o] + idiv(idiv(acc, ppo) * K[kmo + o] + idiv(d, 2), d);
      o = o + 1;
    }
    xp = xp + ch; t0 = t0 + ct;
    x = x + 1;
  }
}

// a rough picture of the stream as it stands: three sums a place
function kProbe(y) {
  let sb = SB; ${P('r c xs wb pp kb rep outr')}
  let x = 0; let ch = 0; let w = 0; let a = 0; let e = 0; let acc = 0; let v = 0; let col = 0; let xp = xs + y * r * c; let ip = 0;
  while (x < r) {
    ch = 0; w = wb; col = 0;
    while (ch < 3) {
      acc = 0; a = xp; e = a + c;
      ${dot('W', 'w', 'X', 'a', 'e')}
      v = idiv(acc, pp) + K[kb + ch];
      ${clamp('v', '255')}
      col = col * 256 + v;
      ch = ch + 1;
    }
    if (rep == 1) { IM[y * r + x + 1] = col; } else {
      ip = (y * 2) * outr + x * 2 + 1;
      IM[ip] = col; IM[ip + 1] = col; IM[ip + outr] = col; IM[ip + outr + 1] = col;
    }
    xp = xp + c;
    x = x + 1;
  }
}

// ---------------------------------------------------------------- the run: steps of units
function stepSetup() {
  SB = ST0 + SI * NF; SK = K[SB]; SU = K[SB + 1]; SC = K[SB + 2]; UI = 0;
}
function startGen() {
  buildCond();
  SI = 0; DONE = 0; RUN = 1;
  stepSetup();
}
function stepEnd() {
  let i = 1;
  if (SK == K_PROBE) { picR = K[SB + 11]; while (i <= 32) { BV[i] = BV[i] + 1; i = i + 1; } }
}
// as many units as the budget of this tick allows (at least one)
function runUnits() {
  let bud = BUD;
  while (bud > 0) {
    if (SK == K_C) {
      kC(UI);
      if (K[SB + 17] == 2) { if (UI > 0) { kRGB(UI - 1); } if (UI == SU - 1) { kRGB(UI); } }
    } else { if (SK == K_B) { kB(UI); } else { if (SK == K_BU) { kBU(UI); } else { if (SK == K_A) { kA(UI); } else {
      if (SK == K_T1) { kT1(UI); } else { if (SK == K_T2) { kT2(UI); } else { if (SK == K_Z) { kZ(UI); } else {
        if (SK == K_BN) { kBN(UI); } else { if (SK == K_LIN) { kLin(UI); } else { kProbe(UI); } }
      } } }
    } } } }
    UI = UI + 1; DONE = DONE + SC; bud = bud - SC;
    if (UI >= SU) {
      stepEnd();
      SI = SI + 1;
      if (SI >= NSTEP) { RUN = 0; bud = 0; } else { stepSetup(); }
    }
  }
}
`;
