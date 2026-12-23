// Pack a project (objects with in-memory PNG/WAV assets) into an Entry .ent (tar.gz)
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import cp from 'node:child_process';
import crypto from 'node:crypto';

// The site takes a work whose project.json is under about 16 MB (엔트리 최적화 위키 05, chapter 11), and a
// block written out in full is some 230 letters of it. So the file leaves out of every block what only
// repeats Entry's defaults: Entry fills a missing field in as it opens the work. The same rules as
// _work/vox/legacy.mjs slimBlocks and the 엔트리 작품 줄여 저장 extension, which were checked in the real editor.
const DEFAULTS = { x: 0, y: 0, movable: null, deletable: 1, emphasized: false, readOnly: null, copyable: true, assemble: true };
const ID62 = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
export function slimScripts(scripts) {
    let kept = 0;
    const shortId = (n) => { let r = ''; do { r = ID62[n % 62] + r; n = Math.floor(n / 62); } while (n > 0); if (r.length > 3) throw new Error('too many local-variable blocks for ids of 3 letters'); return r; };
    const walk = (b) => {
        if (!b || typeof b !== 'object') return;
        if (Array.isArray(b)) { for (const x of b) walk(x); return; }
        if (typeof b.type === 'string') {
            for (const k in DEFAULTS) if (b[k] === DEFAULTS[k]) delete b[k];
            if (Array.isArray(b.extensions) && !b.extensions.length) delete b.extensions;
            if (Array.isArray(b.statements) && !b.statements.length) delete b.statements;
            // the nulls at the end of the params: a missing one is filled from the block's schema as a null one is
            if (Array.isArray(b.params)) while (b.params.length && b.params[b.params.length - 1] === null) b.params.pop();
            // the id: a block without one is given a new one as it is loaded. Only a function's local-variable
            // blocks keep one (the editor finds their function by it), and theirs are of 1 to 3 letters: the
            // editor's own are always 4, so no block made on loading can be taken for one of them
            if (b.type === 'get_func_variable' || b.type === 'set_func_variable') b.id = shortId(kept++);
            else delete b.id;
        }
        if (b.params) for (const p of b.params) walk(p);
        if (b.statements) for (const s of b.statements) walk(s);
    };
    return scripts.map((s) => { const v = typeof s === 'string' ? JSON.parse(s) : JSON.parse(JSON.stringify(s)); walk(v); return JSON.stringify(v); });
}

/** slim: the blocks without their default fields (above). -> the project, and in `sizes` (if given) the letters of
 *  project.json as written (`json`) and as the editor writes it when it saves the work (`full`). */
export function packEnt(outFile, { name, objects, variables, functions, messages = [], tables = [], speed = 60, tmpDir, slim = true, sizes = null }) {
    fs.rmSync(tmpDir, { recursive: true, force: true });
    fs.mkdirSync(path.join(tmpDir, 'temp'), { recursive: true });
    const written = new Map();   // content hash -> fileurl
    const store = (buf, kind, ext) => {
        const h = crypto.createHash('sha1').update(buf).digest('hex').slice(0, 32);
        const key = kind + h;
        if (written.has(key)) return { hash: h, fileurl: written.get(key) };
        const rel = `temp/${h.slice(0, 2)}/${h.slice(2, 4)}/${kind}/${h}.${ext}`;
        const abs = path.join(tmpDir, rel);
        fs.mkdirSync(path.dirname(abs), { recursive: true });
        fs.writeFileSync(abs, buf);
        written.set(key, rel);
        return { hash: h, fileurl: rel };
    };
    const sceneId = 'sc01';
    const outObjects = objects.map((o) => {
        const pictures = (o.pictures || []).map((p) => {
            const { hash, fileurl } = store(p.buf, 'image', 'png');
            return { id: p.id, dimension: { width: p.w, height: p.h }, filename: hash, name: p.name, imageType: 'png', fileurl };
        });
        const sounds = (o.sounds || []).map((s) => {
            const { hash, fileurl } = store(s.buf, 'sound', s.ext || 'wav');
            return { id: s.id, name: s.name, fileurl, filename: hash, ext: '.' + (s.ext || 'wav'), duration: s.duration || 1 };
        });
        const ent = {
            x: 0, y: 0, regX: 0, regY: 0, scaleX: 1, scaleY: 1, rotation: 0, direction: 90, width: 1, height: 1, visible: true, font: 'undefinedpx ',
            ...(pictures[0] ? { width: pictures[0].dimension.width, height: pictures[0].dimension.height, regX: pictures[0].dimension.width / 2, regY: pictures[0].dimension.height / 2 } : {}),
            ...(o.entity || {}),
        };
        const out = {
            id: o.id, name: o.name, objectType: o.objectType || 'sprite', rotateMethod: 'free', scene: sceneId,
            sprite: { pictures, sounds }, selectedPictureId: pictures[0] ? pictures[0].id : undefined, lock: false,
            script: JSON.stringify(o.script && o.script.length ? o.script : [[]]), entity: ent,
        };
        if (o.objectType === 'textBox') { out.text = o.text || ''; out.entity.text = o.text || ''; }
        return out;
    });
    // an item of a list is its value alone (the id the compiler gives each is of no use to Entry: 15 letters an item)
    variables = variables.map((v) => (Array.isArray(v.array) ? { ...v, array: v.array.map((a) => ({ data: a.data })) } : v));
    const fullSize = () => Buffer.byteLength(JSON.stringify({ o: outObjects.map((o) => o.script), f: functions.map((f) => f.content) }));
    const full = fullSize();
    if (slim) {
        const done = slimScripts([...functions.map((f) => f.content), ...outObjects.map((o) => o.script)]);
        functions = functions.map((f, i) => ({ ...f, content: done[i] }));
        outObjects.forEach((o, i) => { o.script = done[functions.length + i]; });
    }
    const project = {
        objects: outObjects,
        scenes: [{ id: sceneId, name: '장면 1' }],
        variables, messages, functions, tables, speed,
        interface: { canvasWidth: 480, menuWidth: 280, object: outObjects[0].id },
        expansionBlocks: [], aiUtilizeBlocks: [], hardwareLiteBlocks: [], externalModules: [], externalModulesLite: [],
        name, isPracticalCourse: false,
    };
    const text = JSON.stringify(project);
    if (sizes) { sizes.json = Buffer.byteLength(text); sizes.full = sizes.json - fullSize() + full; }
    fs.writeFileSync(path.join(tmpDir, 'temp', 'project.json'), text);
    const tarFile = path.join(tmpDir, 'out.tar');
    cp.execSync(`tar -cf out.tar temp`, { cwd: tmpDir });
    fs.writeFileSync(outFile, zlib.gzipSync(fs.readFileSync(tarFile), { level: 9 }));
    fs.rmSync(tmpDir, { recursive: true, force: true });
    return project;
}
