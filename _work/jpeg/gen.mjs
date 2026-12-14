// The parts of the decoder that are written by a program: the inverse DCTs (unrolled, one
// function per number of coefficients that can be non-zero) and the tables.
//
// The transform is the one of the IJG library's jidctint.c (the "slow, accurate" integer one),
// with the same rounding, so that the samples come out as libjpeg's do.

const C = {
    c0_298: 2446, c0_390: 3196, c0_541: 4433, c0_765: 6270, c0_899: 7373, c1_175: 9633,
    c1_501: 12299, c1_847: 15137, c1_961: 16069, c2_053: 16819, c2_562: 20995, c3_072: 25172,
};

/** The even and odd halves of the 1-D transform as plain integer arithmetic (the reference). */
export function halves(x) {
    let z2 = x[2], z3 = x[6];
    let z1 = (z2 + z3) * C.c0_541;
    const t2 = z1 - z3 * C.c1_847, t3 = z1 + z2 * C.c0_765;
    const t0 = (x[0] + x[4]) * 8192, t1 = (x[0] - x[4]) * 8192;
    const e = [t0 + t3, t1 + t2, t1 - t2, t0 - t3];
    let a0 = x[7], a1 = x[5], a2 = x[3], a3 = x[1];
    z1 = a0 + a3; z2 = a1 + a2; z3 = a0 + a2; let z4 = a1 + a3;
    const z5 = (z3 + z4) * C.c1_175;
    a0 *= C.c0_298; a1 *= C.c2_053; a2 *= C.c3_072; a3 *= C.c1_501;
    z1 *= -C.c0_899; z2 *= -C.c2_562; z3 = z3 * -C.c1_961 + z5; z4 = z4 * -C.c0_390 + z5;
    a0 += z1 + z3; a1 += z2 + z4; a2 += z2 + z3; a3 += z1 + z4;
    return { e, o: [a3, a2, a1, a0] };  // out[i] = e[i] + o[i], out[7 - i] = e[i] - o[i]
}

// what each input contributes to each half-output (the transform is linear)
const basis = [];
for (let j = 0; j < 8; j++) { const x = [0, 0, 0, 0, 0, 0, 0, 0]; x[j] = 1; basis.push(halves(x)); }

/**
 * Statements of one 1-D transform. `inp`: eight expressions, of which only the first n can be
 * non-zero; `out(i, expr)`: the statement that stores output i.
 */
function transform(inp, n, out) {
    const L = [];
    if (n === 8) {
        L.push(`z1 = (${inp[2]} + ${inp[6]}) * ${C.c0_541};`);
        L.push(`t2 = z1 - ${inp[6]} * ${C.c1_847}; t3 = z1 + ${inp[2]} * ${C.c0_765};`);
        L.push(`t0 = (${inp[0]} + ${inp[4]}) * 8192; t1 = (${inp[0]} - ${inp[4]}) * 8192;`);
        L.push('e0 = t0 + t3; e3 = t0 - t3; e1 = t1 + t2; e2 = t1 - t2;');
        L.push(`z1 = ${inp[7]} + ${inp[1]}; z2 = ${inp[5]} + ${inp[3]}; z3 = ${inp[7]} + ${inp[3]}; z4 = ${inp[5]} + ${inp[1]};`);
        L.push(`z5 = (z3 + z4) * ${C.c1_175};`);
        L.push(`z1 = z1 * ${-C.c0_899}; z2 = z2 * ${-C.c2_562}; z3 = z3 * ${-C.c1_961} + z5; z4 = z4 * ${-C.c0_390} + z5;`);
        L.push(`o3 = ${inp[7]} * ${C.c0_298} + z1 + z3; o2 = ${inp[5]} * ${C.c2_053} + z2 + z4;`);
        L.push(`o1 = ${inp[3]} * ${C.c3_072} + z2 + z3; o0 = ${inp[1]} * ${C.c1_501} + z1 + z4;`);
    } else {
        // few inputs: each half-output straight from what the inputs contribute
        for (const [half, name] of [['e', 'e'], ['o', 'o']]) {
            for (let i = 0; i < 4; i++) {
                const terms = [];
                for (let j = 0; j < n; j++) {
                    const k = basis[j][half][i];
                    if (k !== 0) terms.push(`${inp[j]} * ${k}`);
                }
                L.push(`${name}${i} = ${terms.length ? terms.join(' + ') : '0'};`);
            }
        }
    }
    for (let i = 0; i < 4; i++) { L.push(out(i, `e${i} + o${i}`)); L.push(out(7 - i, `e${i} - o${i}`)); }
    return L;
}

/** CL[v + CL_OFF + 1] is the sample for the transform's output v (which has no 128 yet). */
export const CL_OFF = 512;
export const CL_SIZE = 1536;

/**
 * function idctN(o, st): the block in B (dequantized, only the n x n corner can be non-zero) to
 * eight rows of eight samples in PL, the first at PL[o + 1], a row every `st`. B is left all zero.
 */
export function idctSource(n) {
    const L = [`function idct${n}(o, st) {`];
    if (n === 1) {
        L.push(`v = CL[idiv(B[1] + ${4 + (CL_OFF + 128) * 8}, 8) + 1]; B[1] = 0;`);
        L.push('p = o;');
        for (let r = 0; r < 8; r++) {
            for (let c = 1; c <= 8; c++) L.push(`PL[p + ${c}] = v;`);
            if (r < 7) L.push('p = p + st;');
        }
        L.push('}');
        return L.join('\n');
    }
    const w = (r, c) => `w${r}${c}`;
    for (let c = 0; c < n; c++) {
        const inp = [];
        for (let r = 0; r < 8; r++) inp.push(r < n ? `a${r}` : '0');
        for (let r = 0; r < n; r++) L.push(`a${r} = B[${r * 8 + c + 1}];`);
        const body = transform(inp, n, (i, e) => `${w(i, c)} = idiv(${e} + 1024, 2048);`);
        if (n === 8) {
            // a column with nothing but its first coefficient is flat
            L.push('if (a1 == 0 && a2 == 0 && a3 == 0 && a4 == 0 && a5 == 0 && a6 == 0 && a7 == 0) {');
            L.push(`v = a0 * 4; ${[0, 1, 2, 3, 4, 5, 6, 7].map((r) => `${w(r, c)} = v;`).join(' ')}`);
            L.push('} else {', ...body, '}');
        } else L.push(...body);
    }
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) L.push(`B[${r * 8 + c + 1}] = 0;`);
    // 2^17 rounds, the rest moves the result up to the table's first item
    const round = 131072 + (CL_OFF + 128) * 262144;
    L.push('p = o;');
    for (let r = 0; r < 8; r++) {
        const inp = [];
        for (let c = 0; c < 8; c++) inp.push(c < n ? w(r, c) : '0');
        L.push(...transform(inp, n, (i, e) => `PL[p + ${i + 1}] = CL[idiv(${e} + ${round}, 262144) + 1];`));
        if (r < 7) L.push('p = p + st;');
    }
    L.push('}');
    return L.join('\n');
}

export const ZIGZAG = [
    0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27, 20, 13, 6, 7, 14, 21, 28,
    35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63,
];

/** The Huffman tables of the standard's annex K, as the payload of a DHT segment. */
export const STD_DHT = (() => {
    const dcL = [0, 1, 5, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0];
    const dcC = [0, 3, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0];
    const dcV = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    const acL = [0, 2, 1, 3, 3, 2, 4, 3, 5, 5, 4, 4, 0, 0, 1, 0x7d];
    const acLV = [
        0x01, 0x02, 0x03, 0x00, 0x04, 0x11, 0x05, 0x12, 0x21, 0x31, 0x41, 0x06, 0x13, 0x51, 0x61, 0x07, 0x22, 0x71, 0x14, 0x32, 0x81, 0x91, 0xa1, 0x08,
        0x23, 0x42, 0xb1, 0xc1, 0x15, 0x52, 0xd1, 0xf0, 0x24, 0x33, 0x62, 0x72, 0x82, 0x09, 0x0a, 0x16, 0x17, 0x18, 0x19, 0x1a, 0x25, 0x26, 0x27, 0x28,
        0x29, 0x2a, 0x34, 0x35, 0x36, 0x37, 0x38, 0x39, 0x3a, 0x43, 0x44, 0x45, 0x46, 0x47, 0x48, 0x49, 0x4a, 0x53, 0x54, 0x55, 0x56, 0x57, 0x58, 0x59,
        0x5a, 0x63, 0x64, 0x65, 0x66, 0x67, 0x68, 0x69, 0x6a, 0x73, 0x74, 0x75, 0x76, 0x77, 0x78, 0x79, 0x7a, 0x83, 0x84, 0x85, 0x86, 0x87, 0x88, 0x89,
        0x8a, 0x92, 0x93, 0x94, 0x95, 0x96, 0x97, 0x98, 0x99, 0x9a, 0xa2, 0xa3, 0xa4, 0xa5, 0xa6, 0xa7, 0xa8, 0xa9, 0xaa, 0xb2, 0xb3, 0xb4, 0xb5, 0xb6,
        0xb7, 0xb8, 0xb9, 0xba, 0xc2, 0xc3, 0xc4, 0xc5, 0xc6, 0xc7, 0xc8, 0xc9, 0xca, 0xd2, 0xd3, 0xd4, 0xd5, 0xd6, 0xd7, 0xd8, 0xd9, 0xda, 0xe1, 0xe2,
        0xe3, 0xe4, 0xe5, 0xe6, 0xe7, 0xe8, 0xe9, 0xea, 0xf1, 0xf2, 0xf3, 0xf4, 0xf5, 0xf6, 0xf7, 0xf8, 0xf9, 0xfa,
    ];
    const acC = [0, 2, 1, 2, 4, 4, 3, 4, 7, 5, 4, 4, 0, 1, 2, 0x77];
    const acCV = [
        0x00, 0x01, 0x02, 0x03, 0x11, 0x04, 0x05, 0x21, 0x31, 0x06, 0x12, 0x41, 0x51, 0x07, 0x61, 0x71, 0x13, 0x22, 0x32, 0x81, 0x08, 0x14, 0x42, 0x91,
        0xa1, 0xb1, 0xc1, 0x09, 0x23, 0x33, 0x52, 0xf0, 0x15, 0x62, 0x72, 0xd1, 0x0a, 0x16, 0x24, 0x34, 0xe1, 0x25, 0xf1, 0x17, 0x18, 0x19, 0x1a, 0x26,
        0x27, 0x28, 0x29, 0x2a, 0x35, 0x36, 0x37, 0x38, 0x39, 0x3a, 0x43, 0x44, 0x45, 0x46, 0x47, 0x48, 0x49, 0x4a, 0x53, 0x54, 0x55, 0x56, 0x57, 0x58,
        0x59, 0x5a, 0x63, 0x64, 0x65, 0x66, 0x67, 0x68, 0x69, 0x6a, 0x73, 0x74, 0x75, 0x76, 0x77, 0x78, 0x79, 0x7a, 0x82, 0x83, 0x84, 0x85, 0x86, 0x87,
        0x88, 0x89, 0x8a, 0x92, 0x93, 0x94, 0x95, 0x96, 0x97, 0x98, 0x99, 0x9a, 0xa2, 0xa3, 0xa4, 0xa5, 0xa6, 0xa7, 0xa8, 0xa9, 0xaa, 0xb2, 0xb3, 0xb4,
        0xb5, 0xb6, 0xb7, 0xb8, 0xb9, 0xba, 0xc2, 0xc3, 0xc4, 0xc5, 0xc6, 0xc7, 0xc8, 0xc9, 0xca, 0xd2, 0xd3, 0xd4, 0xd5, 0xd6, 0xd7, 0xd8, 0xd9, 0xda,
        0xe2, 0xe3, 0xe4, 0xe5, 0xe6, 0xe7, 0xe8, 0xe9, 0xea, 0xf2, 0xf3, 0xf4, 0xf5, 0xf6, 0xf7, 0xf8, 0xf9, 0xfa,
    ];
    return [0x00, ...dcL, ...dcV, 0x10, ...acL, ...acLV, 0x01, ...dcC, ...dcV, 0x11, ...acC, ...acCV];
})();

/** The colour tables, with libjpeg's rounding (jdcolor.c). */
export const K_OFF = 256;      // KR / KG / KB [v + K_OFF + 1]
export const K_SIZE = 768;
export function tables() {
    const fix = (x) => Math.floor(x * 65536 + 0.5);
    const CRR = [], CBB = [], CGB = [], CGR = [];
    for (let i = 0; i < 256; i++) {
        const x = i - 128;
        // what a chroma sample adds to the luma, already moved to the clamp tables' first item
        CRR.push(((fix(1.402) * x + 32768) >> 16) + K_OFF + 1);
        CBB.push(((fix(1.772) * x + 32768) >> 16) + K_OFF + 1);
        CGB.push(-fix(0.34414) * x + 32768 + (K_OFF + 1) * 65536);
        CGR.push(-fix(0.71414) * x);
    }
    const clamp = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);
    const KR = [], KG = [], KB = [];
    for (let i = 0; i < K_SIZE; i++) { const v = clamp(i - K_OFF); KR.push(v * 65536); KG.push(v * 256); KB.push(v); }
    const CL = [];
    for (let i = 0; i < CL_SIZE; i++) CL.push(clamp(i - CL_OFF));
    const P2 = [];
    for (let i = 0; i < 32; i++) P2.push(2 ** i);
    return { CRR, CBB, CGB, CGR, KR, KG, KB, CL, P2, ZZ: ZIGZAG.map((z) => z + 1), STDH: STD_DHT };
}
