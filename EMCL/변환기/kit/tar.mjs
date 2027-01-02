// 엔트리 AI 키트(만든이: spyoham)의 tools/pack.mjs 에서 옮긴 것
function tarHeader(name, size, isDir) {
    const h = Buffer.alloc(512);
    if (Buffer.byteLength(name) > 100) throw new Error('path too long for tar: ' + name);
    h.write(name, 0, 100, 'utf8');
    h.write(isDir ? '0000755\0' : '0000644\0', 100, 8, 'ascii');
    h.write('0000000\0', 108, 8, 'ascii');
    h.write('0000000\0', 116, 8, 'ascii');
    h.write(size.toString(8).padStart(11, '0') + '\0', 124, 12, 'ascii');
    h.write('00000000000\0', 136, 12, 'ascii');
    h.write('        ', 148, 8, 'ascii');
    h.write(isDir ? '5' : '0', 156, 1, 'ascii');
    h.write('ustar\0', 257, 6, 'ascii');
    h.write('00', 263, 2, 'ascii');
    let sum = 0;
    for (let i = 0; i < 512; i++) sum += h[i];
    h.write(sum.toString(8).padStart(6, '0') + '\0 ', 148, 8, 'ascii');
    return h;
}

/** files: Map(path -> Buffer); folders are added before what they hold */
export function makeTar(files) {
    const parts = [];
    const dirs = new Set();
    const paths = [...files.keys()].sort();
    for (const p of paths) {
        const seg = p.split('/');
        for (let i = 1; i < seg.length; i++) {
            const d = seg.slice(0, i).join('/') + '/';
            if (!dirs.has(d)) { dirs.add(d); parts.push(tarHeader(d, 0, true)); }
        }
        const body = files.get(p);
        parts.push(tarHeader(p, body.length, false), body);
        const pad = (512 - (body.length % 512)) % 512;
        if (pad) parts.push(Buffer.alloc(pad));
    }
    parts.push(Buffer.alloc(1024));
    return Buffer.concat(parts);
}
