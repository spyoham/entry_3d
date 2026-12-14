// The JPEG decoder (EJS). Everything is integers below 2^31, so both of the accelerator's
// ways of calculating give the same picture.
//
//   decode(p)      one picture from the bytes in D, starting the search for it at D[p].
//                  -> jErr (0: fine), jW, jH, jStart (where it was found), jEnd (the first byte
//                     after it), the pixels in $SCREEN (0xRRGGBB, a row after the other from the top)
//                  With jPeek = 1 only its size is read.
//
// jErr: 1 no picture from p on, 2 the file ends inside it, 3 broken, 4 a kind this does not read
// (12 bits, arithmetic coding, lossless), 5 not grey or three components, 6 no size, 7 too large,
// 8 broken data (shown as far as it came; so is 2)
//
// Bits are read without shifts: `acc` holds the next `cnt` bits as a number, a table of powers
// of two (P2[k + 1] = 2^k) stands in for the shift counts.

let D = [];                 // the file, a byte an item
let QT = [];                // 4 quantizer tables x 64, in zigzag order
// Huffman tables, eight of them (0-3 DC, 4-7 AC), 512 items each: what the next nine bits mean.
//   TL  bits to take (0: the code is longer than nine bits)    TC  those bits, as the nine with the rest cleared
//   TR  zeros before the coefficient (64: end of block)        TZ  bits of the value still to be read
//   TV  the value, when it fitted in the nine bits too         TS  the symbol as it is in the file
let TL = [], TC = [], TR = [], TZ = [], TV = [], TS = [];
// the long codes: per table and length, the largest code and where its values start; the values
let HMAX = [], HVP = [], HV = [];
let HC = [], HX = [];       // a table being read: codes per length, the values
let B = [];                 // one block, dequantized, in natural order
let PL = [];                // the samples of one row of MCUs, component after component
let PRED = [];              // the last DC value of each component
let CP = [];                // components, 8 items each: id, h, v, quantizer, band start, band stride, dc table, ac table
let MB = [];                // the blocks of an MCU, 8 items each (see planMcu)
// a picture that comes in several scans (progressive ones do): every coefficient is kept until the end
let CF = [];                // coefficients as they are in the file, 64 a block in zigzag order
let CFL = [];               // per block: the last coefficient that is not zero
let CO = [];                // where each component's blocks start in CF
let MG = [];                // the blocks of an MCU of the scan, 8 items each (see planScan)
let $SCREEN = [];
let $SCREEN_W = 0, $SCREEN_H = 0, $SCREEN_FRAME = 0;

let jErr = 0, jW = 0, jH = 0, jStart = 0, jEnd = 0, jLen = 0, jPeek = 0;
let jComps = 0, jProg = 0, jHmax = 0, jVmax = 0, jMcuX = 0, jMcuY = 0, jRst = 0, jMode = 0, jBlocks = 0;
let jScanN = 0, jHasTables = 0, jAdobe = 0;
let jSs = 0, jSe = 0, jAh = 0, jAl = 0, jGx = 0, jGy = 0, jGen = 0, jScans = 0;
// 1: chroma is made larger the way libjpeg does it (smooth), 0: each sample is repeated (faster)
let jFancy = 1, jSmooth = 0;

function u16(p) {
    return D[p] * 256 + D[p + 1];
}

function setup() {
    let i = 0;
    while (i < 256) { QT.push(0); i++; }
    i = 0;
    while (i < 4096) { TL.push(0); TC.push(0); TR.push(0); TZ.push(0); TV.push(0); TS.push(0); i++; }
    i = 0;
    while (i < 136) { HMAX.push(0); HVP.push(0); i++; }
    i = 0;
    while (i < 2048) { HV.push(0); i++; }
    i = 0;
    while (i < 256) { HX.push(0); i++; }
    i = 0;
    while (i < 16) { HC.push(0); i++; }
    i = 0;
    while (i < 64) { B.push(0); i++; }
    i = 0;
    while (i < 4) { PRED.push(0); i++; }
    i = 0;
    while (i < 32) { CP.push(0); i++; }
    i = 0;
    while (i < 80) { MB.push(0); MG.push(0); i++; }
    i = 0;
    while (i < 4) { CO.push(0); i++; }
}

// ---------------------------------------------------------------- Huffman tables

// The table `slot` from HC (codes per length) and HX (the values in code order).
function buildHuff(slot) {
    let tb = slot * 512, sb = slot * 17, vb = slot * 256;
    let i = 1;
    while (i <= 512) { TL[tb + i] = 0; i++; }
    let code = 0, k = 0, len = 1;
    while (len <= 16) {
        n = HC[len];
        HVP[sb + len] = k - code;
        if (n > 0) HMAX[sb + len] = code + n - 1;
        else HMAX[sb + len] = -1;
        j = 0;
        while (j < n) {
            rs = HX[k + 1];
            HV[vb + k + 1] = rs;
            if (len <= 9 && code < P2[len + 1]) {
                r = idiv(rs, 16);
                s = rs % 16;
                if (s == 0 && r != 15) r = 64;
                if (s > 0 && len + s <= 9) {
                    // the value fits in the nine bits as well: an item for each value
                    nv = P2[s + 1];
                    span = P2[10 - len - s];
                    vbits = 0;
                    while (vbits < nv) {
                        val = vbits;
                        if (vbits < P2[s]) val = vbits - nv + 1;
                        base = (code * nv + vbits) * span;
                        e = 1;
                        while (e <= span) {
                            ix = tb + base + e;
                            TL[ix] = len + s; TC[ix] = base; TR[ix] = r; TZ[ix] = 0; TV[ix] = val; TS[ix] = rs;
                            e++;
                        }
                        vbits++;
                    }
                } else {
                    span = P2[10 - len];
                    base = code * span;
                    e = 1;
                    while (e <= span) {
                        ix = tb + base + e;
                        TL[ix] = len; TC[ix] = base; TR[ix] = r; TZ[ix] = s; TV[ix] = 0; TS[ix] = rs;
                        e++;
                    }
                }
            }
            code++; k++; j++;
        }
        code = code * 2;
        len++;
    }
}

// A DHT segment's payload: D[p .. p + len).
function readDht(p, len) {
    let q = p, end = p + len;
    while (q + 17 <= end) {
        tc = idiv(D[q], 16);
        th = D[q] % 16;
        q++;
        n = 0;
        i = 1;
        while (i <= 16) { HC[i] = D[q]; n += D[q]; q++; i++; }
        if (tc > 1 || th > 3 || n > 256) { jErr = 3; q = end; }
        else {
            i = 1;
            while (i <= n) { HX[i] = D[q]; q++; i++; }
            buildHuff(tc * 4 + th);
        }
    }
    jHasTables = 1;
}

// The tables of the standard's annex K: what a picture without tables of its own uses (frames of
// a motion-JPEG film often do).
function stdTables() {
    let q = 1, end = STDH.length;
    while (q + 17 <= end) {
        tc = idiv(STDH[q], 16);
        th = STDH[q] % 16;
        q++;
        n = 0;
        i = 1;
        while (i <= 16) { HC[i] = STDH[q]; n += STDH[q]; q++; i++; }
        i = 1;
        while (i <= n) { HX[i] = STDH[q]; q++; i++; }
        buildHuff(tc * 4 + th);
    }
}

function readDqt(p, len) {
    let q = p, end = p + len;
    while (q < end) {
        pq = idiv(D[q], 16);
        tq = D[q] % 16;
        q++;
        if (tq > 3 || pq > 1) { jErr = 3; q = end; }
        else {
            i = 1;
            while (i <= 64) {
                if (pq == 0) { QT[tq * 64 + i] = D[q]; q++; }
                else { QT[tq * 64 + i] = u16(q); q += 2; }
                i++;
            }
        }
    }
}

// ---------------------------------------------------------------- the frame

// SOFn: the size and the components. marker: 192 baseline, 193 extended, 194 progressive.
function readSof(p, marker) {
    if (D[p] != 8) jErr = 4;
    jH = u16(p + 1);
    jW = u16(p + 3);
    jComps = D[p + 5];
    jProg = 0;
    if (marker == 194) jProg = 1;
    if (jComps != 1 && jComps != 3) jErr = 5;
    if (jW == 0 || jH == 0) jErr = 6;
    if (jErr == 0) {
        jHmax = 1; jVmax = 1;
        let c = 0;
        while (c < jComps) {
            q = p + 6 + c * 3;
            h = idiv(D[q + 1], 16);
            v = D[q + 1] % 16;
            if (h < 1 || h > 4 || v < 1 || v > 4 || D[q + 2] > 3) jErr = 3;
            CP[c * 8 + 1] = D[q]; CP[c * 8 + 2] = h; CP[c * 8 + 3] = v; CP[c * 8 + 4] = D[q + 2] * 64;
            if (h > jHmax) jHmax = h;
            if (v > jVmax) jVmax = v;
            c++;
        }
        if (jComps == 1) { CP[2] = 1; CP[3] = 1; jHmax = 1; jVmax = 1; }
        jMcuX = idiv(jW + jHmax * 8 - 1, jHmax * 8);
        jMcuY = idiv(jH + jVmax * 8 - 1, jVmax * 8);
        // where each component's samples of one row of MCUs are kept
        let at = 0;
        c = 0;
        while (c < jComps) {
            CP[c * 8 + 6] = jMcuX * CP[c * 8 + 2] * 8;
            // (a spare row above: the last row of the MCUs before, see keepRows)
            CP[c * 8 + 5] = at + CP[c * 8 + 6];
            at += CP[c * 8 + 6] * (CP[c * 8 + 3] * 8 + 1);
            c++;
        }
        if (jPeek == 0) {
            while (PL.length < at) PL.push(0);
        }
        // which way the samples become pixels
        jMode = 0;
        if (jComps == 1) jMode = 1;
        else if (CP[2] == jHmax && CP[3] == jVmax && CP[10] == CP[18] && CP[11] == CP[19]) {
            if (CP[10] == jHmax && CP[11] == jVmax) jMode = 2;
            if (CP[10] * 2 == jHmax && CP[11] * 2 == jVmax) jMode = 3;
            if (CP[10] * 2 == jHmax && CP[11] == jVmax) jMode = 4;
        }
        // (libjpeg repeats the samples of a component that is two samples wide or less)
        jSmooth = 0;
        if (jFancy == 1 && (jMode == 3 || jMode == 4) && jW > 4) jSmooth = 1;
        if (jW * jH > PIXMAX) jErr = 7;
    }
    if (jErr == 0 && jPeek == 0) {
        n = jW * jH;
        if ($SCREEN.length > n) $SCREEN = [];
        while ($SCREEN.length < n) $SCREEN.push(0);
    }
}

// SOS: which components the scan carries and with which tables. -> the scan's component count
function readSos(p) {
    let n = D[p], i = 0;
    jScanN = n;
    if (n < 1 || n > jComps) jErr = 3;
    else {
        while (i < n) {
            id = D[p + 1 + i * 2];
            c = 0;
            while (c < jComps && CP[c * 8 + 1] != id) c++;
            if (c >= jComps) jErr = 3;
            else {
                t = D[p + 2 + i * 2];
                CP[c * 8 + 7] = idiv(t, 16) * 512;
                CP[c * 8 + 8] = (4 + t % 16) * 512;
            }
            MB[70 + i + 1] = c;
            i++;
        }
        jSs = D[p + 1 + n * 2];
        jSe = D[p + 2 + n * 2];
        jAh = idiv(D[p + 3 + n * 2], 16);
        jAl = D[p + 3 + n * 2] % 16;
        if (jProg == 0) { jSs = 0; jSe = 63; jAh = 0; jAl = 0; }
        if (jSs > jSe || jSe > 63 || jAl > 13) jErr = 3;
    }
}

// The blocks of an MCU of a scan with every component in it, 8 items each:
//   component, quantizer start, dc table start, ac table start, where the block goes in PL
//   for the first MCU of a row, how far the next MCU's is, the stride of its rows
function planMcu() {
    let c = 0, b = 0;
    while (c < jComps) {
        h = CP[c * 8 + 2];
        v = CP[c * 8 + 3];
        y = 0;
        while (y < v) {
            x = 0;
            while (x < h) {
                MB[b + 1] = c + 1;
                MB[b + 2] = CP[c * 8 + 4];
                MB[b + 3] = CP[c * 8 + 7];
                MB[b + 4] = CP[c * 8 + 8];
                MB[b + 5] = CP[c * 8 + 5] + y * 8 * CP[c * 8 + 6] + x * 8;
                MB[b + 6] = h * 8;
                MB[b + 7] = CP[c * 8 + 6];
                b += 8;
                x++;
            }
            y++;
        }
        c++;
    }
    jBlocks = b;
    if (b > 64) jErr = 3;
}

// ---------------------------------------------------------------- reading bits

// one more byte into acc. A marker is not taken: zeros come instead and pos stays on it.
function M_BYTE() {
    bt = D[pos];
    pos++;
    if (bt == 255) {
        if (D[pos] == 0) pos++;
        else { pos--; bt = 0; }
    }
    acc = acc * 256 + bt;
    cnt += 8;
}
// at least 16 bits in acc
function M_FILL() {
    if (cnt < 16) {
        M_BYTE();
        M_BYTE();
        if (cnt < 24) { M_BYTE(); }
    }
}
// v = the next s bits (1..15) as the signed value they stand for
function M_VALUE() {
    if (cnt < s) { M_BYTE(); M_BYTE(); }
    cnt -= s;
    d = P2[cnt + 1];
    v = idiv(acc, d);
    acc -= v * d;
    if (v < P2[s]) v = v - P2[s + 1] + 1;
}
// one symbol of the table at tb: r, s, v (v only when it came with the code), rs
// (acc must hold 16 bits)
function M_SYMBOL() {
    d = P2[cnt - 8];
    ix = tb + idiv(acc, d) + 1;
    l = TL[ix];
    if (l > 0) {
        acc -= TC[ix] * d;
        cnt -= l;
        r = TR[ix]; s = TZ[ix]; v = TV[ix];
    } else {
        M_LONG();
        v = 0;
        r = idiv(rs, 16);
        s = rs % 16;
        if (s == 0 && r != 15) r = 64;
    }
}
// rs = the symbol of a code of 10 to 16 bits (0 and bad = 1 when there is no such code)
function M_LONG() {
    d = P2[cnt - 15];
    look = idiv(acc, d);
    sb = idiv(tb, 512) * 17;
    l = 10;
    while (l < 17 && idiv(look, P2[17 - l]) > HMAX[sb + l]) l++;
    if (l > 16) { bad = 1; rs = 0; }
    else {
        code = idiv(look, P2[17 - l]);
        rs = HV[idiv(tb, 512) * 256 + HVP[sb + l] + code + 1];
        acc -= code * P2[17 - l] * d;
        cnt -= l;
    }
}
// one symbol as the file has it: r and s are its two halves, v the value that follows it
function M_SYMP() {
    d = P2[cnt - 8];
    ix = tb + idiv(acc, d) + 1;
    l = TL[ix];
    if (l > 0) {
        acc -= TC[ix] * d;
        cnt -= l;
        rs = TS[ix]; v = TV[ix]; need = TZ[ix];
    } else {
        M_LONG();
        v = 0;
        need = rs % 16;
    }
    r = idiv(rs, 16);
    s = rs % 16;
    if (need > 0) { M_VALUE(); }
}
// bit = the next bit
function M_BIT() {
    if (cnt == 0) { M_BYTE(); M_BYTE(); }
    cnt--;
    d = P2[cnt + 1];
    bit = idiv(acc, d);
    acc -= bit * d;
}
// v = the next n bits as they are
function M_BITS(n) {
    if (cnt < n) { M_BYTE(); M_BYTE(); }
    cnt -= n;
    d = P2[cnt + 1];
    v = idiv(acc, d);
    acc -= v * d;
}
// a restart marker: the bits left over are padding, the predictions start again
function M_RESTART() {
    acc = 0; cnt = 0;
    while (D[pos] != 255 && pos <= jLen) pos++;
    while (D[pos] == 255) pos++;
    if (D[pos] >= 208 && D[pos] <= 215) pos++;
    else bad = 1;
    PRED[1] = 0; PRED[2] = 0; PRED[3] = 0; PRED[4] = 0;
    left = jRst;
}

// ---------------------------------------------------------------- a sequential scan

// A scan that carries every component, from D[p0]: decoded, transformed and made pixels a row
// of MCUs at a time. -> where the scan ended
function scanSeq(p0) {
    let pos = p0, acc = 0, cnt = 0, bad = 0;
    let my = 0, mx = 0, b = 0, left = jRst, nb = jBlocks, mcux = jMcuX, mcuy = jMcuY;
    let k = 0, last = 0, q = 0, tb = 0, o = 0;
    PRED[1] = 0; PRED[2] = 0; PRED[3] = 0; PRED[4] = 0;
    while (my < mcuy && bad == 0) {
        if (jSmooth == 1 && my > 0) keepRows();
        mx = 0;
        while (mx < mcux) {
            if (jRst > 0) {
                if (left == 0) { M_RESTART(); }
                left--;
            }
            b = 0;
            if (bad != 0) b = nb;
            while (b < nb) {
                q = MB[b + 2];
                tb = MB[b + 3];
                M_FILL();
                M_SYMBOL();
                if (s > 0) { M_VALUE(); }
                ci = MB[b + 1];
                v = PRED[ci] + v;
                PRED[ci] = v;
                B[1] = v * QT[q + 1];
                tb = MB[b + 4];
                k = 1;
                last = 0;
                while (k < 64) {
                    M_FILL();
                    M_SYMBOL();
                    k += r;
                    if (s > 0) { M_VALUE(); }
                    if (v != 0) { B[ZZ[k + 1]] = v * QT[q + k + 1]; last = k; }
                    k++;
                }
                o = MB[b + 5] + mx * MB[b + 6];
                if (last == 0) idct1(o, MB[b + 7]);
                else if (last <= 2) idct2(o, MB[b + 7]);
                else if (last <= 9) idct4(o, MB[b + 7]);
                else idct8(o, MB[b + 7]);
                b += 8;
            }
            mx++;
        }
        toPixels(my);
        my++;
    }
    if (bad != 0) jErr = 8;
    return pos;
}

// ---------------------------------------------------------------- scan after scan

// Room for every coefficient of the picture, all zero.
function initGen() {
    let c = 0, at = 0, i = 0, n = 0;
    while (c < jComps) {
        CO[c + 1] = at;
        at += idiv(CP[c * 8 + 6], 8) * jMcuY * CP[c * 8 + 3] * 64;
        c++;
    }
    while (CF.length < at) CF.push(0);
    i = 1;
    for (const _ of rep(at)) { CF[i] = 0; i++; }
    n = idiv(at, 64);
    while (CFL.length < n) CFL.push(0);
    i = 1;
    for (const _ of rep(n)) { CFL[i] = 0; i++; }
    jGen = 1;
}

// The blocks of an MCU of the scan whose components are in MB[71..], 8 items each:
//   component, -, dc table, ac table, where the block's coefficients are in CF for the first
//   MCU, how far the next MCU's are, how far those of the MCU below
// A scan of one component alone goes block by block over the blocks the picture really has.
function planScan() {
    let n = jScanN, i = 0, b = 0, c = 0, h = 0, v = 0, bw = 0, x = 0, y = 0;
    if (n == 1) {
        c = MB[71];
        bw = idiv(CP[c * 8 + 6], 8);
        jGx = idiv(idiv(jW * CP[c * 8 + 2] + jHmax - 1, jHmax) + 7, 8);
        jGy = idiv(idiv(jH * CP[c * 8 + 3] + jVmax - 1, jVmax) + 7, 8);
        MG[1] = c + 1; MG[3] = CP[c * 8 + 7]; MG[4] = CP[c * 8 + 8];
        MG[5] = CO[c + 1]; MG[6] = 64; MG[7] = bw * 64;
        b = 8;
    } else {
        jGx = jMcuX;
        jGy = jMcuY;
        while (i < n) {
            c = MB[71 + i];
            h = CP[c * 8 + 2];
            v = CP[c * 8 + 3];
            bw = idiv(CP[c * 8 + 6], 8);
            y = 0;
            while (y < v) {
                x = 0;
                while (x < h) {
                    if (b < 80) {
                        MG[b + 1] = c + 1; MG[b + 3] = CP[c * 8 + 7]; MG[b + 4] = CP[c * 8 + 8];
                        MG[b + 5] = CO[c + 1] + (y * bw + x) * 64; MG[b + 6] = h * 64; MG[b + 7] = v * bw * 64;
                    }
                    b += 8;
                    x++;
                }
                y++;
            }
            i++;
        }
    }
    jBlocks = b;
    if (b > 80) jErr = 3;
}

// A correction bit for the coefficient c0 at CF[ci]: one more bit of its size
function M_CORRECT(ci) {
    M_BIT();
    if (bit == 1) {
        if (c0 > 0) CF[ci] = c0 + p1;
        else CF[ci] = c0 - p1;
    }
}

// One scan of a picture that has several, from D[p0]: its bits go into CF. -> where it ended
function scanGen(p0) {
    let pos = p0, acc = 0, cnt = 0, bad = 0;
    let ss = jSs, se = jSe, ah = jAh, p1 = P2[jAl + 1];
    let eob = 0, left = jRst, nb = jBlocks, gx = jGx, gy = jGy;
    let my = 0, mx = 0, b = 0, k = 0, cb0 = 0, tb = 0, last = 0, ci = 0, blk = 0, stop = 0, go = 0, nv = 0, c0 = 0;
    PRED[1] = 0; PRED[2] = 0; PRED[3] = 0; PRED[4] = 0;
    while (my < gy && bad == 0) {
        mx = 0;
        while (mx < gx) {
            if (jRst > 0) {
                if (left == 0) { M_RESTART(); eob = 0; }
                left--;
            }
            b = 0;
            if (bad != 0) b = nb;
            while (b < nb) {
                cb0 = MG[b + 5] + mx * MG[b + 6] + my * MG[b + 7];
                blk = idiv(cb0, 64) + 1;
                last = CFL[blk];
                k = ss;
                if (ss == 0) {
                    if (ah == 0) {
                        tb = MG[b + 3];
                        M_FILL();
                        M_SYMP();
                        ci = MG[b + 1];
                        v = PRED[ci] + v;
                        PRED[ci] = v;
                        CF[cb0 + 1] = v * p1;
                    } else {
                        M_BIT();
                        if (bit == 1) CF[cb0 + 1] = CF[cb0 + 1] + p1;
                    }
                    k = 1;
                }
                if (k <= se) {
                    tb = MG[b + 4];
                    if (ah == 0) {
                        if (eob > 0) eob--;
                        else {
                            while (k <= se) {
                                M_FILL();
                                M_SYMP();
                                if (s == 0) {
                                    if (r < 15) {
                                        // the band ends here, in this block and in eob more
                                        eob = P2[r + 1] - 1;
                                        if (r > 0) { M_BITS(r); eob += v; }
                                        k = 64;
                                    } else k += 16;
                                } else {
                                    k += r;
                                    if (k <= 63) {
                                        CF[cb0 + k + 1] = v * p1;
                                        if (k > last) last = k;
                                    }
                                    k++;
                                }
                            }
                        }
                    } else {
                        // one more bit for the coefficients there are, and new ones of size one
                        stop = 0;
                        if (eob == 0) {
                            while (k <= se && stop == 0) {
                                M_FILL();
                                M_SYMP();
                                nv = 0;
                                if (s == 0) {
                                    if (r < 15) {
                                        eob = P2[r + 1];
                                        if (r > 0) { M_BITS(r); eob += v; }
                                        stop = 1;
                                    }
                                } else nv = v * p1;
                                if (stop == 0) {
                                    // past r coefficients that are zero; each one that is not takes a bit on the way
                                    go = 1;
                                    while (go == 1 && k <= se) {
                                        c0 = CF[cb0 + k + 1];
                                        if (c0 != 0) {
                                            M_CORRECT(cb0 + k + 1);
                                            k++;
                                        } else {
                                            r--;
                                            if (r < 0) go = 0;
                                            else k++;
                                        }
                                    }
                                    if (nv != 0 && k <= 63) {
                                        CF[cb0 + k + 1] = nv;
                                        if (k > last) last = k;
                                    }
                                    k++;
                                }
                            }
                        }
                        if (eob > 0) {
                            while (k <= se) {
                                c0 = CF[cb0 + k + 1];
                                if (c0 != 0) { M_CORRECT(cb0 + k + 1); }
                                k++;
                            }
                            eob--;
                        }
                    }
                }
                CFL[blk] = last;
                b += 8;
            }
            mx++;
        }
        my++;
    }
    if (bad != 0) jErr = 8;
    return pos;
}

// Every scan is in: the coefficients become samples and pixels, a row of MCUs at a time.
function finishGen() {
    let i = 0, my = 0, mx = 0, b = 0, k = 0, cb0 = 0, last = 0, q = 0, o = 0, nb = 0, v = 0;
    while (i < jComps) { MB[71 + i] = i; i++; }
    jScanN = jComps;
    planScan();
    planMcu();
    nb = jBlocks;
    while (my < jMcuY) {
        if (jSmooth == 1 && my > 0) keepRows();
        mx = 0;
        while (mx < jMcuX) {
            b = 0;
            while (b < nb) {
                cb0 = MG[b + 5] + mx * MG[b + 6] + my * MG[b + 7];
                last = CFL[idiv(cb0, 64) + 1];
                q = MB[b + 2];
                k = 0;
                while (k <= last) {
                    v = CF[cb0 + k + 1];
                    if (v != 0) B[ZZ[k + 1]] = v * QT[q + k + 1];
                    k++;
                }
                o = MB[b + 5] + mx * MB[b + 6];
                if (last == 0) idct1(o, MB[b + 7]);
                else if (last <= 2) idct2(o, MB[b + 7]);
                else if (last <= 9) idct4(o, MB[b + 7]);
                else idct8(o, MB[b + 7]);
                b += 8;
            }
            mx++;
        }
        toPixels(my);
        my++;
    }
}

// ---------------------------------------------------------------- samples to pixels

function M_PIX(yi, si) {
    y = PL[yi];
    $SCREEN[si] = KR[y + ra] + KG[y + ga] + KB[y + ba];
}
function M_CHROMA(ci) {
    cb = PL[cbo + ci];
    cr = PL[cro + ci];
    ra = CRR[cr + 1];
    ga = idiv(CGB[cb + 1] + CGR[cr + 1], 65536);
    ba = CBB[cb + 1];
}

// the row `my` of MCUs, which is in PL, to the screen
function toPixels(my) {
    let y0 = my * jVmax * 8;
    let rows = jVmax * 8;
    if (y0 + rows > jH) rows = jH - y0;
    if (jMode == 3) {
        if (jSmooth == 1) px420s(my);
        else px420(y0, rows);
    }
    else if (jMode == 2) px444(y0, rows);
    else if (jMode == 4) {
        if (jSmooth == 1) px422s(y0, rows);
        else px422(y0, rows);
    }
    else if (jMode == 1) pxGray(y0, rows);
    else pxAny(y0, rows);
}

// The last row of each component's samples goes to the spare row above them: the next row of
// MCUs is about to take their place, and its first pixels are made from both.
function keepRows() {
    let c = 0, i = 0, from = 0, to = 0;
    while (c < jComps) {
        to = CP[c * 8 + 5] - CP[c * 8 + 6];
        from = CP[c * 8 + 5] + (CP[c * 8 + 3] * 8 - 1) * CP[c * 8 + 6];
        i = 1;
        for (const _ of rep(CP[c * 8 + 6])) {
            PL[to + i] = PL[from + i];
            i++;
        }
        c++;
    }
}

// a pixel whose chroma is eb / dv and er / dv
function M_SPIX(eb, er, dv, yi, si) {
    cb = idiv(eb, dv);
    cr = idiv(er, dv);
    ra = CRR[cr + 1];
    ga = idiv(CGB[cb + 1] + CGR[cr + 1], 65536);
    ba = CBB[cb + 1];
    y = PL[yi];
    $SCREEN[si] = KR[y + ra] + KG[y + ga] + KB[y + ba];
}

// One row of pixels of a 4:2:0 picture, libjpeg's "fancy" way: a pixel's chroma is 9/16 of the
// nearest sample, 3/16 of the two next to it and 1/16 of the one across.
//   yo: the luma row   cA, rA: the nearest row of Cb, Cr   cB, rB: the row on the other side
function row420(yo, cA, cB, rA, rB, so) {
    let cw = idiv(jW + 1, 2);
    let tb = 3 * PL[cA + 1] + PL[cB + 1], tr = 3 * PL[rA + 1] + PL[rB + 1];
    let lb = tb, lr = tr, nb = 0, nr = 0, i = 2, x = 1;
    for (const _ of rep(cw - 1)) {
        nb = 3 * PL[cA + i] + PL[cB + i];
        nr = 3 * PL[rA + i] + PL[rB + i];
        M_SPIX(3 * tb + lb + 8, 3 * tr + lr + 8, 16, yo + x, so + x);
        M_SPIX(3 * tb + nb + 7, 3 * tr + nr + 7, 16, yo + x + 1, so + x + 1);
        lb = tb; tb = nb; lr = tr; tr = nr;
        i++;
        x += 2;
    }
    M_SPIX(3 * tb + lb + 8, 3 * tr + lr + 8, 16, yo + x, so + x);
    if (jW % 2 == 0) { M_SPIX(4 * tb + 7, 4 * tr + 7, 16, yo + x + 1, so + x + 1); }
}

// The row `my` of MCUs of a 4:2:0 picture, smooth. Its last row of pixels needs the chroma of
// the MCUs below, so it waits for them: it is drawn first thing with the next row of MCUs.
function px420s(my) {
    let w = jW, ys = CP[6], cs = CP[14], yb = CP[5], cbb = CP[13], crb = CP[21];
    let ch = idiv(jH + 1, 2);
    let rb = jVmax * 8;
    let y0 = my * rb, j0 = my * idiv(rb, 2), r = 0, j = 0, jo = 0;
    if (my > 0) row420(yb - ys, cbb - cs, cbb, crb - cs, crb, (y0 - 1) * w);
    while (r < rb && y0 + r < jH) {
        j = idiv(r, 2);
        if (r % 2 == 0) {
            jo = j - 1;
            if (j0 + j == 0) jo = 0;
        } else {
            jo = j + 1;
            if (j0 + jo >= ch) jo = j;
        }
        if (r < rb - 1 || my >= jMcuY - 1) row420(yb + r * ys, cbb + j * cs, cbb + jo * cs, crb + j * cs, crb + jo * cs, (y0 + r) * w);
        r++;
    }
}

// 4:2:2, smooth: 3/4 of the nearest sample and 1/4 of the next one
function px422s(y0, rows) {
    let w = jW, ys = CP[6], cs = CP[14];
    let cw = idiv(w + 1, 2);
    let j = 0, i = 0, x = 0, yo = 0, so = 0, cA = 0, rA = 0;
    let tb = 0, tr = 0, lb = 0, lr = 0, nb = 0, nr = 0;
    while (j < rows) {
        yo = CP[5] + j * ys;
        so = (y0 + j) * w;
        cA = CP[13] + j * cs;
        rA = CP[21] + j * cs;
        tb = PL[cA + 1]; tr = PL[rA + 1];
        lb = tb; lr = tr;
        i = 2; x = 1;
        for (const _ of rep(cw - 1)) {
            nb = PL[cA + i];
            nr = PL[rA + i];
            M_SPIX(3 * tb + lb + 1, 3 * tr + lr + 1, 4, yo + x, so + x);
            M_SPIX(3 * tb + nb + 2, 3 * tr + nr + 2, 4, yo + x + 1, so + x + 1);
            lb = tb; tb = nb; lr = tr; tr = nr;
            i++;
            x += 2;
        }
        M_SPIX(3 * tb + lb + 1, 3 * tr + lr + 1, 4, yo + x, so + x);
        if (w % 2 == 0) { M_SPIX(4 * tb + 2, 4 * tr + 2, 4, yo + x + 1, so + x + 1); }
        j++;
    }
}

// 4:2:0 - a chroma sample for 2 x 2 pixels
function px420(y0, rows) {
    let w = jW, ys = CP[6], cs = CP[14];
    let half = idiv(w, 2), odd = w % 2;
    let j = 0, i = 0, x = 0, n = 0;
    let yo = 0, yo2 = 0, so = 0, so2 = 0, cbo = 0, cro = 0;
    while (j * 2 < rows) {
        yo = CP[5] + j * 2 * ys;
        so = (y0 + j * 2) * w;
        cbo = CP[13] + j * cs;
        cro = CP[21] + j * cs;
        if (j * 2 + 1 < rows) {
            yo2 = yo + ys;
            so2 = so + w;
            i = 1; x = 1;
            for (const _ of rep(half)) {
                M_CHROMA(i);
                M_PIX(yo + x, so + x);
                M_PIX(yo + x + 1, so + x + 1);
                M_PIX(yo2 + x, so2 + x);
                M_PIX(yo2 + x + 1, so2 + x + 1);
                i++;
                x += 2;
            }
            if (odd == 1) {
                M_CHROMA(i);
                M_PIX(yo + x, so + x);
                M_PIX(yo2 + x, so2 + x);
            }
        } else {
            i = 1; x = 1;
            for (const _ of rep(half)) {
                M_CHROMA(i);
                M_PIX(yo + x, so + x);
                M_PIX(yo + x + 1, so + x + 1);
                i++;
                x += 2;
            }
            if (odd == 1) {
                M_CHROMA(i);
                M_PIX(yo + x, so + x);
            }
        }
        j++;
    }
}

// 4:2:2 - a chroma sample for two pixels of a row
function px422(y0, rows) {
    let w = jW, ys = CP[6], cs = CP[14];
    let half = idiv(w, 2), odd = w % 2;
    let j = 0, i = 0, x = 0;
    let yo = 0, so = 0, cbo = 0, cro = 0;
    while (j < rows) {
        yo = CP[5] + j * ys;
        so = (y0 + j) * w;
        cbo = CP[13] + j * cs;
        cro = CP[21] + j * cs;
        i = 1; x = 1;
        for (const _ of rep(half)) {
            M_CHROMA(i);
            M_PIX(yo + x, so + x);
            M_PIX(yo + x + 1, so + x + 1);
            i++;
            x += 2;
        }
        if (odd == 1) {
            M_CHROMA(i);
            M_PIX(yo + x, so + x);
        }
        j++;
    }
}

// 4:4:4
function px444(y0, rows) {
    let w = jW, ys = CP[6];
    let j = 0, x = 0;
    let yo = 0, so = 0, cbo = 0, cro = 0;
    while (j < rows) {
        yo = CP[5] + j * ys;
        so = (y0 + j) * w;
        cbo = CP[13] + j * CP[14];
        cro = CP[21] + j * CP[22];
        x = 1;
        for (const _ of rep(w)) {
            M_CHROMA(x);
            M_PIX(yo + x, so + x);
            x++;
        }
        j++;
    }
}

function pxGray(y0, rows) {
    let w = jW, ys = CP[6];
    let j = 0, x = 0, yo = 0, so = 0;
    while (j < rows) {
        yo = CP[5] + j * ys;
        so = (y0 + j) * w;
        x = 1;
        for (const _ of rep(w)) {
            $SCREEN[so + x] = PL[yo + x] * 65793;
            x++;
        }
        j++;
    }
}

// any other sampling: each pixel looks its samples up
function pxAny(y0, rows) {
    let w = jW, hm = jHmax, vm = jVmax;
    let h0 = CP[2], h1 = CP[10], h2 = CP[18];
    let j = 0, x = 0, yo = 0, so = 0, cbo = 0, cro = 0;
    while (j < rows) {
        yo = CP[5] + idiv(j * CP[3], vm) * CP[6];
        cbo = CP[13] + idiv(j * CP[11], vm) * CP[14];
        cro = CP[21] + idiv(j * CP[19], vm) * CP[22];
        so = (y0 + j) * w;
        x = 0;
        while (x < w) {
            M_CHROMA(idiv(x * h1, hm) + 1);
            cr = PL[cro + idiv(x * h2, hm) + 1];
            ra = CRR[cr + 1];
            ga = idiv(CGB[cb + 1] + CGR[cr + 1], 65536);
            M_PIX(yo + idiv(x * h0, hm) + 1, so + x + 1);
            x++;
        }
        j++;
    }
}

// ---------------------------------------------------------------- a picture

function decode(p0) {
    let p = p0, m = 0, len = 0, done = 0, sof = 0;
    jErr = 0;
    jRst = 0;
    jHasTables = 0;
    jGen = 0;
    jScans = 0;
    jLen = D.length;
    while (p < jLen && (D[p] != 255 || D[p + 1] != 216)) p++;
    if (p >= jLen) { jErr = 1; done = 1; }
    jStart = p;
    p += 2;
    while (done == 0) {
        // the next marker: 0xFF (any number of them), then its code
        while (D[p] != 255 && p <= jLen) p++;
        while (D[p] == 255) p++;
        m = D[p];
        p++;
        if (p > jLen + 1) { jErr = 2; done = 1; }
        else if (m == 217) {
            // the end, and nothing was in it
            if (jScans == 0) jErr = 3;
            done = 1;
        }
        else if (m == 216 || m == 1 || (m >= 208 && m <= 215)) len = 0;
        else {
            len = u16(p);
            // a part that the file does not hold to its end (a scan's data sees to itself)
            if (m != 218 && p + len > jLen + 1) jErr = 2;
            else if (m == 219) readDqt(p + 2, len - 2);
            else if (m == 196) readDht(p + 2, len - 2);
            else if (m == 192 || m == 193 || m == 194) {
                readSof(p + 2, m);
                sof = 1;
                if (jPeek == 1) done = 1;
            }
            else if (m == 221) jRst = u16(p + 2);
            else if (m == 218) {
                if (sof == 0) jErr = 3;
                else {
                    readSos(p + 2);
                    if (jHasTables == 0) { stdTables(); jHasTables = 1; }
                    if (jErr == 0) {
                        jScans++;
                        if (jProg == 0 && jScanN == jComps && jGen == 0) {
                            planMcu();
                            if (jErr == 0) len = scanSeq(p + len) - p;
                        } else {
                            if (jGen == 0) initGen();
                            planScan();
                            if (jErr == 0) len = scanGen(p + len) - p;
                        }
                    }
                }
            }
            else if (m >= 195 && m <= 207 && m != 200 && m != 204) jErr = 4;
            p += len;
        }
        if (jErr != 0) done = 1;
    }
    jEnd = p;
    // (a picture that broke off is shown as far as it came)
    if (jGen == 1 && jErr != 3) finishGen();
    if (sof == 1 && jErr != 3 && jErr != 4 && jErr != 5 && jErr != 6 && jErr != 7 && jScans > 0) {
        $SCREEN_W = jW;
        $SCREEN_H = jH;
        $SCREEN_FRAME = $SCREEN_FRAME + 1;
    }
}
