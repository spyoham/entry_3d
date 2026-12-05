// Run an .ent headless in Node on a tessvm runtime (no renderer): node nrun.mjs file.ent [--ext dir] [--src out.js] [--ticks n]
// Prints nothing by itself; exports load() for the other tools here.
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import os from 'node:os';
import cp from 'node:child_process';
import zlib from 'node:zlib';
const HERE = path.dirname(url.fileURLToPath(import.meta.url));

export function readEnt(file) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nrun-'));
    try {
        cp.execSync('tar -xf - temp/project.json', { cwd: tmp, input: zlib.gunzipSync(fs.readFileSync(file)) });
        const work = JSON.parse(fs.readFileSync(path.join(tmp, 'temp/project.json'), 'utf8'));
        work.id = 'local';
        return work;
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

/** Loads a work into a Vm of the runtime under `ext`. Returns { vm, src (generated JS), tess (Tess text), dropped, mods }. */
export async function load(work, { ext = path.join(HERE, 'ext'), vmOptions = {}, tag = '' } = {}) {
    const imp = (p) => import(url.pathToFileURL(path.join(ext, p)).href + (tag ? '?' + tag : ''));
    const { toTessProject } = await imp('page/tess-project.js');
    const engine = await imp('vendor/tessvm/runtime/engine.js');
    const conv = toTessProject(typeof work === 'string' ? readEnt(work) : work);
    const F0 = globalThis.Function; let src = '';
    globalThis.Function = function (...a) { if (a.length === 2 && a[0] === 'R') src = a[1]; return F0(...a); };
    globalThis.Function.prototype = F0.prototype;
    let vm;
    try { vm = new engine.Vm({ kernel: null, store: null, ...vmOptions }); vm.load(conv.project); } finally { globalThis.Function = F0; }
    return { vm, src, tess: conv.source, dropped: conv.dropped, project: conv.project };
}

if (process.argv[1] && path.resolve(process.argv[1]) === url.fileURLToPath(import.meta.url)) {
    const args = process.argv.slice(2);
    const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
    const r = await load(path.resolve(args[0]), { ext: opt('ext') ? path.resolve(opt('ext')) : undefined });
    if (opt('src')) fs.writeFileSync(opt('src'), r.src);
    if (r.dropped?.length) console.log('dropped', JSON.stringify(r.dropped).slice(0, 500));
    r.vm.start();
    const n = Number(opt('ticks', 60)); const t0 = performance.now();
    for (let i = 0; i < n; i++) r.vm.tick();
    console.log(`${n} ticks ${(performance.now() - t0).toFixed(1)} ms; errors ${JSON.stringify(r.vm.errors ?? []).slice(0, 500)}`);
    process.exit(0);
}
