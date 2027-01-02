// 화면 뒤에서 도는 변환기: 모두 { 글, 파일들 } 로 주고받음. 화면(page.html)은 이것을 일꾼(Worker)으로 부름
import { Buffer, crc32, gzip, gunzip } from './shim.mjs';
import { readZip, makeZip } from './zip.mjs';
import { readEnt } from '../kit/runner/ent.js';
import { makeTar } from '../kit/tar.mjs';
import { toEmcl, fromEmcl, knownOf, settle, baseOf, EmclError } from '../work.mjs';

const NAME = '작품.emcl', ENT = '원본/작품.ent', BASE = '원본/기준.json', PROJECT = 'temp/project.json';
const neat = (at) => at.normalize('NFC').replace(/\\/g, '/').replace(/^(\.?\/)+/, '');
const count = (project) => JSON.stringify([project.objects.map((o) => o.script), (project.functions ?? []).map((f) => f.content)]).split(/"type\\*":/).length - 1;
const OUTSIDE = /^(https?:|\.?\/|temp\/|data:)/, PICTURE = /\.(png|jpe?g|svg|gif|bmp|webp)$/i, SOUND = /\.(mp3|wav|ogg|m4a)$/i;

async function open(bytes) {
    let tar = Buffer.from(bytes);
    if (tar[0] === 0x1f && tar[1] === 0x8b) {
        const r = await gunzip(tar);
        if (r.failed && (r.body.length < 1024 || r.body.subarray(-512).some((v) => v))) throw new Error('파일이 깨졌거나 끝까지 내려받아지지 않았습니다');
        tar = r.body;
    } else if (tar[0] === 0x50 && tar[1] === 0x4b) throw new Error('이름은 .ent 이지만 zip 파일입니다');
    try { return await readEnt(tar); } catch (e) { throw new Error(/project\.json/.test(e.message) ? '엔트리 작품 파일이 아닙니다 (안에 project.json 이 없습니다)' : `작품을 읽지 못했습니다: ${e.message}`); }
}
/** .ent -> { text, files: Map, … } */
async function fromEnt(bytes, { en = false } = {}) {
    const { project, files } = await open(bytes), r = toEmcl(project, files, { en }), known = knownOf(project), made = fromEmcl(r.text, (at) => r.files.get(at) ?? null, known), out = new Map([...r.files].map(([k, v]) => [neat(k), v]));
    out.set(ENT, Buffer.from(bytes)); out.set(BASE, Buffer.from(JSON.stringify(baseOf(made.project, project))));
    return { text: r.text, files: out, en, notes: r.notes, generic: [...r.generic], blocks: count(project), objects: project.objects.map((o) => o.name) };
}

/* 없는 그림과 소리를 대신하는 것 */
function png(w, h) {
    const row = w * 3 + 1, raw = Buffer.alloc(row * h), word = (n) => { const b = Buffer.alloc(4); b.view().setUint32(0, n); return b; }, part = (type, body) => { const b = Buffer.concat([Buffer.from(type), body]); return Buffer.concat([word(body.length), b, word(crc32(b))]); };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const edge = x < 2 || y < 2 || x >= w - 2 || y >= h - 2, c = edge ? 120 : ((x >> 3) + (y >> 3)) & 1 ? 205 : 225; raw.fill(c, y * row + 1 + x * 3, y * row + 4 + x * 3); }
    const blocks = [Buffer.from([0x78, 1])];
    for (let at = 0; at < raw.length; at += 65535) { const body = raw.subarray(at, at + 65535), h5 = Buffer.alloc(5), v = h5.view(); h5[0] = at + 65535 >= raw.length ? 1 : 0; v.setUint16(1, body.length, true); v.setUint16(3, ~body.length & 65535, true); blocks.push(h5, body); }
    let a = 1, b = 0; for (let i = 0; i < raw.length; i++) { a = (a + raw[i]) % 65521; b = (b + a) % 65521; }
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', Buffer.concat([word(w), word(h), Buffer.from([8, 2, 0, 0, 0])])), part('IDAT', Buffer.concat([...blocks, word(((b << 16) | a) >>> 0)])), part('IEND', Buffer.alloc(0))]);
}
const quiet = () => { const one = Buffer.alloc(417); one.set([0xff, 0xfb, 0x90, 0x00]); return Buffer.concat(Array(12).fill(one)); };       // 소리 없는 mp3 0.3초
function standIn(at, text) {
    if (SOUND.test(at)) return quiet();
    const i = text.indexOf(`"${at}"`), size = /^"\s+(\d+)(?:\.\d+)?x(\d+)/.exec(text.slice(i + at.length + 1, i + at.length + 40)), w = Math.min(1000, Math.max(4, Number(size?.[1] ?? 60))), h = Math.min(1000, Math.max(4, Number(size?.[2] ?? 60)));
    return /\.svg$/i.test(at) ? Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect x="1" y="1" width="${w - 2}" height="${h - 2}" fill="#ddd" stroke="#777" stroke-width="2"/></svg>`) : png(w, h);
}

/** 글과 파일들 -> 작품. 모자라는 파일이 있으면 { missing }, 틀린 곳이 있으면 { errors } */
async function work(text, files, { fill = false, keep = true } = {}) {
    const all = new Map([...files].map(([k, v]) => [neat(k), Buffer.from(v)])), missing = new Map(), filled = new Map();
    const asset = (path) => {
        const at = neat(path), hit = all.get(at);
        if (hit) return hit;
        if (OUTSIDE.test(path)) return null;
        const can = PICTURE.test(at) || SOUND.test(at);
        if (!can || !fill) missing.set(at, can);
        if (!can) return Buffer.alloc(0);
        if (!filled.has(at)) filled.set(at, standIn(at, text));
        return filled.get(at);
    };
    const was = keep && all.has(ENT) && all.has(BASE) ? await open(all.get(ENT)) : null, known = was && knownOf(was.project);
    let made;
    try { made = fromEmcl(text, asset, known); } catch (e) { if (!(e instanceof EmclError)) throw e; return { errors: e.errors.map((x) => ({ line: x.line, message: x.message })), missing: [...missing] }; }
    if (missing.size) return { missing: [...missing] };
    if (was) { const done = settle(made, was, known, JSON.parse(all.get(BASE).toString())); return { project: done.project, tar: done.files, made, filled, kept: true }; }
    const tar = new Map(made.files); tar.set(PROJECT, Buffer.from(JSON.stringify(made.project)));
    return { project: made.project, tar, made, filled, kept: false };
}
async function toEnt(text, files, options) {
    const r = await work(text, files, options);
    if (!r.project) return r;
    return { bytes: await gzip(makeTar(r.tar)), en: r.made.en, notes: r.made.notes, blocks: count(r.project), objects: r.project.objects.map((o) => o.name), filled: r.filled, kept: r.kept };
}
/** 같은 작품을 다른 모드의 글로 */
async function otherMode(text, files, { en, fill }) {
    const r = await work(text, files, { fill });
    if (!r.project) return r;
    const t = toEmcl(r.project, r.tar, { en }), out = new Map([...t.files].map(([k, v]) => [neat(k), v]));
    for (const at of [ENT, BASE]) if (files.has(at)) out.set(at, files.get(at));
    return { text: t.text, files: out, en, notes: t.notes, generic: [...t.generic], blocks: count(r.project), objects: r.project.objects.map((o) => o.name) };
}
/** 글 하나와 거기 딸린 것 모두: 명령줄 변환기가 읽는 폴더와 같은 모양 */
const bundle = (text, files) => makeZip(new Map([[NAME, Buffer.from(text)], ...files]));
export const api = { fromEnt, toEnt, otherMode, bundle, readZip };
