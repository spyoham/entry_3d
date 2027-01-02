// 파일을 읽고 쓰는 부분: .ent 하나 <-> 폴더 하나 (작품.emcl, 그림/, 소리/, 자료/, 원본/)
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { readEnt } from './kit/runner/ent.js';
import { makeTar } from './kit/tar.mjs';
import { toEmcl, fromEmcl, knownOf, settle, baseOf } from './work.mjs';

export const open = (bytes) => readEnt(new Uint8Array(bytes), (b) => new Uint8Array(zlib.gunzipSync(b)));
export const pack = (files) => zlib.gzipSync(makeTar(files), { level: 9 });
const NAME = '작품.emcl', KEPT = '원본';

/** .ent 의 내용 -> 쓸 파일들 { files: Map, notes, … } */
export async function importEnt(bytes, { en = false, title, keep = true } = {}) {
    const { project, files } = await open(bytes), r = toEmcl(project, files, { en, title }), out = new Map([[NAME, Buffer.from(r.text)], ...r.files]);
    // 적은 글을 다시 읽어 봄: 여기서 틀리면 변환기의 잘못
    const known = knownOf(project), made = fromEmcl(r.text, (at) => r.files.get(at) ?? null, known);
    if (keep) { out.set(`${KEPT}/작품.ent`, Buffer.from(bytes)); out.set(`${KEPT}/기준.json`, Buffer.from(JSON.stringify(baseOf(made.project, project)))); }
    return { ...r, files: out, project, made, known };
}
/** 폴더나 .emcl 파일 -> .ent 의 내용 { bytes, project } */
export async function buildEmcl(file, { keep = true } = {}) {
    const dir = path.dirname(file), source = fs.readFileSync(file, 'utf8'), asset = (at) => { const p = path.resolve(dir, at); return !path.relative(dir, p).startsWith('..') && fs.existsSync(p) && fs.statSync(p).isFile() ? fs.readFileSync(p) : null; };
    const ent = path.join(dir, KEPT, '작품.ent'), base = path.join(dir, KEPT, '기준.json');
    if (!keep || !fs.existsSync(ent) || !fs.existsSync(base)) { const made = fromEmcl(source, asset), files = new Map(made.files); files.set('temp/project.json', Buffer.from(JSON.stringify(made.project))); return { bytes: pack(files), project: made.project, made }; }
    const was = await open(fs.readFileSync(ent)), known = knownOf(was.project), made = fromEmcl(source, asset, known), done = settle(made, was, known, JSON.parse(fs.readFileSync(base, 'utf8')));
    return { bytes: pack(done.files), project: done.project, made };
}
/** .emcl 의 글을 다른 모드로 */
export function otherMode(file, en) {
    const dir = path.dirname(file), made = fromEmcl(fs.readFileSync(file, 'utf8'), (at) => { const p = path.resolve(dir, at); return fs.existsSync(p) ? fs.readFileSync(p) : null; });
    return toEmcl(made.project, new Map([...made.files].map(([k, v]) => [k, v])), { en });
}
export function writeAll(dir, files) { for (const [at, body] of files) { const p = path.join(dir, at); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, body); } }
export { NAME };
