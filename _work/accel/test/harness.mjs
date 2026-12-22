// Headless helpers for the tests: read a work, run it frame by frame.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { readEnt, findAsset } from '../src/ent.js';
import { Worker } from 'node:worker_threads';
import { Vm } from '../src/runtime.js';
import { Pool } from '../src/threads.js';

/** The threads of src/threads.js, as threads of Node: `new Vm(project, { threads: pool(7) })`. */
export function pool(count) {
    return new Pool(count, (program) => { const w = new Worker(program, { eval: true }); w.unref(); w.on('error', (err) => { console.error('a worker failed:', err); process.exitCode = 1; }); return w; });
}

export async function loadProject(file) {
    const bytes = new Uint8Array(fs.readFileSync(file));
    if (file.endsWith('.json')) return JSON.parse(Buffer.from(bytes).toString('utf8'));
    return (await readEnt(bytes, (b) => new Uint8Array(zlib.gunzipSync(b)))).project;
}

/** The project of an .ent file with its pictures put in as data URLs (for an engine that fetches them). */
export async function loadProjectWithPictures(file) {
    if (file.endsWith('.json')) return loadProject(file); // (a work of the site: its pictures have addresses)
    const bytes = new Uint8Array(fs.readFileSync(file));
    const { project, files } = await readEnt(bytes, (b) => new Uint8Array(zlib.gunzipSync(b)));
    const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', svg: 'image/svg+xml', bmp: 'image/bmp', webp: 'image/webp' };
    for (const object of project.objects ?? []) {
        for (const picture of object.sprite?.pictures ?? []) {
            const hit = findAsset(files, picture, 'image');
            if (!hit) continue;
            const ext = (hit.path.match(/\.(\w+)$/) ?? [, 'png'])[1].toLowerCase();
            picture.fileurl = `data:${MIME[ext] ?? 'image/png'};base64,${Buffer.from(hit.bytes).toString('base64')}`;
            delete picture.thumbUrl;
        }
    }
    return project;
}

/** A small deterministic generator, so two runs can be compared. */
export function seeded(seed = 1) {
    let s = seed >>> 0;
    return () => {
        s = (s + 0x6d2b79f5) >>> 0;
        let t = s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export function makeVm(project, opts = {}) {
    return new Vm(project, { clock: 'frame', tessvm: false, random: seeded(opts.seed ?? 1), ...opts });
}

/** Values of every variable and list, by name. */
export function snapshot(vm) {
    const out = {};
    vm.model.globals.forEach((v, i) => { out[`v:${v.name}`] = vm.globalGet[i](); });
    vm.model.lists.forEach((v, i) => { out[`l:${v.name}`] = vm.lists[i].slice(); });
    vm.targets.forEach((t) => t.model.locals.forEach((v, k) => {
        const x = t.entity.v[k];
        out[`${v.isList ? 'l' : 'v'}:${t.name}.${v.name}`] = Array.isArray(x) ? x.slice() : x;
    }));
    return out;
}
