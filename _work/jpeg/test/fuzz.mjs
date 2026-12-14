// Broken files: cut short at many places, bytes changed at random, and things that are no JPEG.
// The decoder has to come back every time with a jErr or a picture, without stopping the work
// and without taking for ever.
//   node test/fuzz.mjs [--mode js] [--rounds 300]
import fs from 'node:fs';
import path from 'node:path';
import { makeDecoder, DATA } from './lib.mjs';

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); return i < 0 ? def : args[i + 1]; };
const mode = opt('mode', 'js');
const rounds = Number(opt('rounds', 300));
let seed = 12345;
const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const dec = makeDecoder(mode);
const files = ['c_odd.jpg', 'p_oddprog.jpg', 's_411.jpg', 'q_rst.jpg', 'g_grayprog.jpg'].map((f) => fs.readFileSync(path.join(DATA, f)));
const seen = {};
let worst = 0, bad = 0;
function attempt(bytes, what) {
    dec.load(bytes);
    let r;
    try { r = dec.decode(); } catch (err) { console.log(`FAIL ${what}: ${err.message.slice(0, 200)}`); bad++; return null; }
    seen[r.err] = (seen[r.err] ?? 0) + 1;
    if (r.ms > worst) worst = r.ms;
    if (r.ms > 3000) { console.log(`FAIL ${what}: took ${r.ms.toFixed(0)} ms`); bad++; }
    return r;
}
const expect = (r, errs, what) => { if (r && !errs.includes(r.err)) { console.log(`FAIL ${what}: jErr ${r.err}, should be ${errs.join(' or ')}`); bad++; } };
expect(attempt(Buffer.alloc(0), 'nothing'), [1], 'an empty file');
expect(attempt(Buffer.from('hello, this is text'), 'text'), [1], 'text');
expect(attempt(Buffer.from([0xff, 0xd8]), 'soi only'), [2], 'only the first two bytes');
expect(attempt(Buffer.from([0xff, 0xd8, 0xff, 0xd9]), 'no picture'), [2, 3], 'a start and an end and nothing between');
for (const file of files) {
    // every cut in the headers, and cuts all over the rest
    for (let i = 0; i < rounds; i++) {
        const cut = i < rounds / 2 ? Math.floor((i / (rounds / 2)) * 700) : Math.floor(rnd() * file.length);
        expect(attempt(file.subarray(0, cut), `cut at ${cut}`), [1, 2, 3, 8], `cut at ${cut}`);
    }
    for (let i = 0; i < rounds; i++) {
        const copy = Buffer.from(file);
        const n = 1 + Math.floor(rnd() * 4);
        // half of them in the headers, where a wrong byte does the most
        for (let k = 0; k < n; k++) copy[Math.floor(rnd() * (i % 2 ? copy.length : Math.min(700, copy.length)))] = Math.floor(rnd() * 256);
        attempt(copy, `changed bytes, round ${i}`);
    }
}
console.log(`${bad ? 'FAIL' : 'ok  '} [${mode}] ${Object.values(seen).reduce((a, b) => a + b, 0)} broken files, jErr: ${Object.entries(seen).map(([k, v]) => `${k}: ${v}`).join(', ')}; the slowest took ${worst.toFixed(0)} ms`);
process.exit(bad ? 1 : 0);
