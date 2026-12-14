// Decodes pictures with the accelerator in Node: the time, and how close to libjpeg.
//   node test/bench.mjs [--mode js|entry] [--runs 8] [--no-ref] file.jpg ...
import fs from 'node:fs';
import path from 'node:path';
import { makeDecoder, reference, compare, DATA } from './lib.mjs';

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); return i < 0 ? def : args.splice(i, 2)[1]; };
const flag = (name) => { const i = args.indexOf('--' + name); if (i < 0) return false; args.splice(i, 1); return true; };
const modes = opt('mode', 'js,entry').split(',');
const runs = Number(opt('runs', 8));
const noRef = flag('no-ref');
const files = args.length ? args : fs.readdirSync(DATA).filter((f) => f.endsWith('.jpg')).map((f) => path.join(DATA, f));

for (const mode of modes) {
    const dec = makeDecoder(mode);
    for (const file of files) {
        dec.load(fs.readFileSync(file));
        const times = [];
        let r;
        for (let i = 0; i < runs; i++) { r = dec.decode(); times.push(r.ms); }
        times.sort((a, b) => a - b);
        let note = '';
        if (r.err) note = `error ${r.err}`;
        else if (!noRef) {
            const ref = reference(file);
            if (ref.w !== r.w || ref.h !== r.h) note = `size ${r.w}x${r.h}, should be ${ref.w}x${ref.h}`;
            else { const c = compare(dec.screen(), ref); note = `${c.psnr.toFixed(1)} dB, max ${c.max}, same ${(c.same * 100).toFixed(1)}%`; }
        }
        console.log(`${mode.padEnd(5)} ${path.basename(file).padEnd(16)} ${r.w}x${r.h}  best ${times[0].toFixed(1)} ms  median ${times[times.length >> 1].toFixed(1)} ms  first ${r.ms === undefined ? '' : ''}| ${note}`);
    }
}
