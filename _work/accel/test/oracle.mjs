// The arithmetic of mode 'entry' done by bignumber.js itself (the copy Entry ships), with the
// interface of src/exact.js. Slow; the tests run a work on it to check the fast kernels.
import { createRequire } from 'node:module';
import path from 'node:path';
import url from 'node:url';
import { isNumber } from '../src/exact.js';

const HERE = path.dirname(url.fileURLToPath(import.meta.url));

export function makeOracle(bnPath = path.join(HERE, '../../../entryjs/extern/util/bignumber.min.js')) {
    const BigNumber = createRequire(import.meta.url)(path.resolve(bnPath));
    BigNumber.config({ ERRORS: false });
    const S = new Float64Array(4);
    const g = (v) => parseFloat(v) || 0; // getNumberValue
    const add = (a, b) => new BigNumber(g(a)).plus(g(b)).toNumber();
    const sub = (a, b) => new BigNumber(g(a)).minus(g(b)).toNumber();
    const mul = (a, b) => new BigNumber(g(a)).times(g(b)).toNumber();
    const div = (a, b) => new BigNumber(g(a)).dividedBy(g(b)).toNumber();
    const parseNumber = (value) => {
        if (typeof value === 'string') {
            if ((isNumber(value) && value[0] === '0') || (value[0] === '0' && value[1].toLowerCase() === 'x')) return value;
            if (isNumber(value)) return Number(value);
        } else if (typeof value === 'number' && isNumber(value)) return value;
        return false;
    };
    const maxFloatPoint = (numbers) => {
        let max = 0;
        for (const x of numbers) {
            const n = String(x);
            const idx = n.indexOf('.');
            if (idx !== -1) max = Math.max(max, n.length - (idx + 1));
        }
        return Math.min(max, 20);
    };
    const chg = (cur, value) => {
        // eslint-disable-next-line eqeqeq
        if (value == false && typeof value === 'boolean') throw new Error('Type is not correct');
        let text;
        if (isNumber(value) && isNumber(cur)) {
            const v = parseNumber(value);
            const c = parseNumber(cur);
            text = new BigNumber(v).plus(c).toNumber().toFixed(maxFloatPoint([v, cur]));
        } else text = `${cur}${value}`;
        // the accelerator keeps a text that is exactly a number as that number
        if (isNumber(value) && isNumber(cur)) {
            const n = Number(text);
            if (n - n === 0 && String(n) === text) return n;
        }
        return text;
    };
    const frac = (v) => {
        let r = new BigNumber(v).minus(Math.floor(v)).toNumber();
        if (v < 0 && r !== 0) r = 1 - r;
        return r;
    };
    return {
        S, add, sub, mul, div, chg, frac, isNumber,
        addS() { S[2] = add(S[0], S[1]); },
        subS() { S[2] = sub(S[0], S[1]); },
        mulS() { S[2] = mul(S[0], S[1]); },
        divS() { S[2] = div(S[0], S[1]); },
    };
}
