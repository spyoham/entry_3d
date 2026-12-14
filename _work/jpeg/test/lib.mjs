// What the tests share: the decoder alone as a work, run by the accelerator in Node.
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import cp from 'node:child_process';
import { pack, sprite } from '../lib.mjs';
import { Vm } from '../../accel/src/runtime.js';

export const HERE = path.dirname(url.fileURLToPath(import.meta.url));
export const DATA = path.join(HERE, '..', 'data');

let cached = null;
export function decoderProject() {
    if (!cached) cached = pack(path.join(HERE, '..', '.bench.ent'), { files: ['bench_main.js'], objects: [sprite('main')] });
    return cached;
}

/** A runtime with the decoder ready (its first frame has run). */
export function makeDecoder(mode = 'js', opts = {}) {
    const { project } = decoderProject();
    const vm = new Vm(JSON.parse(JSON.stringify(project)), { mode, tessvm: false, spinLimit: 0, ...opts });
    const g = (name) => vm.model.globals.findIndex((v) => v.name === name);
    const l = (name) => vm.lists[vm.model.lists.findIndex((v) => v.name === name)];
    vm.start();
    vm.tick();
    const fail = () => { if (vm.errors.length) throw new Error('the work stopped: ' + vm.errors.map((e) => e.message).join('; ')); };
    fail();
    const get = (name) => vm.globalGet[g(name)]();
    return {
        vm, get, list: l,
        load(bytes) {
            const D = l('D');
            D.length = 0;
            for (let i = 0; i < bytes.length; i++) D.push(bytes[i]);
        },
        /** Decodes what is loaded; -> { ms, err, w, h, end } */
        decode() {
            vm.globalSet[g('cmd')](1);
            const t0 = performance.now();
            vm.tick();
            const ms = performance.now() - t0;
            fail();
            return { ms, err: get('jErr'), w: get('jW'), h: get('jH'), end: get('jEnd') };
        },
        screen: () => l('$SCREEN'),
    };
}

/** The picture as libjpeg (through Pillow) decodes it: { w, h, rgb }. */
export function reference(file) {
    const out = file + '.ref.rgb';
    const code = 'import sys\nfrom PIL import Image\nim = Image.open(sys.argv[1]).convert("RGB")\nopen(sys.argv[2], "wb").write(im.tobytes())\nprint(im.size[0], im.size[1])';
    const size = cp.execFileSync('py', ['-3', '-c', code, file, out], { encoding: 'utf8' }).trim().split(/\s+/).map(Number);
    const rgb = fs.readFileSync(out);
    fs.rmSync(out);
    return { w: size[0], h: size[1], rgb };
}

/** How far the screen is from the reference: { psnr, max, same } (same: share of equal pixels). */
export function compare(screen, ref) {
    let se = 0, max = 0, same = 0;
    const n = ref.w * ref.h;
    for (let i = 0; i < n; i++) {
        const v = screen[i];
        const dr = ((v >> 16) & 255) - ref.rgb[i * 3], dg = ((v >> 8) & 255) - ref.rgb[i * 3 + 1], db = (v & 255) - ref.rgb[i * 3 + 2];
        se += dr * dr + dg * dg + db * db;
        const m = Math.max(Math.abs(dr), Math.abs(dg), Math.abs(db));
        if (m > max) max = m;
        if (m === 0) same++;
    }
    return { psnr: se === 0 ? Infinity : 10 * Math.log10((255 * 255 * 3 * n) / se), max, same: same / n };
}
