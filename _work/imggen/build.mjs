// plan (from fixed.py) -> .ent
//   node build.mjs [dir=build] [out.ent]
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { compileProgram } from './ejs.mjs';
import { packEnt } from './pack.mjs';
import { makeProgram, coreSource } from './gen.mjs';
import { uiSource, uiConsts } from './ui.mjs';
const HERE = path.dirname(url.fileURLToPath(import.meta.url));
export const VERSION = '1.0';
export const NAME = '이미지 생성 AI';
const HELP = '예) 골든 리트리버 / 화산 / 강아지\n     나비 + 꽃 섞기 30 (둘 사이의 무언가)\n     씨앗 7 (같은 씨앗은 같은 그림)\n     다양성 50 (낮을수록 무난한 그림)\n     #207 (갈래 번호로 고르기)\n     아무거나';

// the words a description is searched for: name -> class (longest first)
export function dictionary(ncls) {
    const f1 = path.join(HERE, 'names_ko.json'), f2 = path.join(HERE, 'general_ko.json');
    let names = [], general = {};
    if (ncls === 1000 && fs.existsSync(f1)) {
        names = JSON.parse(fs.readFileSync(f1, 'utf8'));
        if (fs.existsSync(f2)) general = JSON.parse(fs.readFileSync(f2, 'utf8'));
    } else if (ncls === 1000) {
        names = fs.readFileSync(path.join(HERE, 'names_en.txt'), 'utf8').split(/\r?\n/).filter(Boolean).map((en, id) => ({ id, en, ko: en, alias: [] }));
    } else names = Array.from({ length: ncls }, (_, id) => ({ id, en: 'c' + id, ko: '갈래' + id, alias: [] }));
    // the same shape the work gives the text it reads: lower case, punctuation as spaces, one space at a time
    const norm = (w) => String(w).toLowerCase().replace(/[,.!?+()~]/g, ' ').replace(/\s+/g, ' ').trim();
    const list = [], GL = [], seen = new Set();
    const put = (word, code) => {
        if (!word || /["\\<&\n=|#]/.test(word) || /^[\d\s]+$/.test(word) || seen.has(word)) return;
        seen.add(word);
        // a name of one letter, or in Latin letters, counts only as a word of its own ('ant' is not in 'plant')
        const own = [...word].length < 2 || /^[\x20-\x7e]+$/.test(word);
        list.push([word, code + (own ? 10000 : 0)]);
    };
    const add = (word, code) => {
        word = norm(word);
        put(word, code);
        if (/^[\x20-\x7e]+$/.test(word)) { if (/^[a-z]{3,}$/.test(word) && !word.endsWith('s')) put(word + 's', code); return; }
        if (word.includes(' ')) put(word.replace(/ /g, ''), code);
        // a one letter word with what is usually stuck to it
        if ([...word].length === 1) for (const j of ['을', '를', '이', '가', '은', '는', '와', '과', '랑', '도', '의', '만']) put(word + j, code);
    };
    for (const n of names) add(n.ko, n.id + 1);
    for (const n of names) for (const a of n.alias || []) add(a, n.id + 1);
    for (const n of names) add(n.en, n.id + 1);
    for (const [word, ids] of Object.entries(general)) {
        const ok = ids.filter(i => Number.isInteger(i) && i >= 0 && i < ncls);
        if (!ok.length) continue;
        GL.push('g' + ok.map(i => String(i).padStart(3, '0')).join(''));
        add(word, 5000 + GL.length);
    }
    list.sort((a, b) => [...b[0]].length - [...a[0]].length);
    // stored in long pieces ('name=code|'), unpacked into DN and DC when the work starts
    const DP = []; let cur = '';
    for (const [w, c] of list) { const e = `${w}=${c}|`; if (cur.length + e.length > 3000) { DP.push(cur); cur = ''; } cur += e; }
    if (cur) DP.push(cur);
    return { DP, GL: GL.length ? GL : ['g000'], CN: names.map(n => n.ko), count: list.length, DN: list.map(x => x[0]), DC: list.map(x => x[1]) };
}

const SLIM_DEFAULTS = { x: 0, y: 0, movable: null, deletable: 1, emphasized: false, readOnly: null, copyable: true, assemble: true };
const DOT = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const textBox = (id, x, y, width, height, fontSize, text, more = {}) => ({
    id, name: id, objectType: 'textBox', text,
    entity: { x, y, colour: '#e8edf5', bgColor: 'transparent', font: `${fontSize}px Nanum Gothic`, textAlign: 1, lineBreak: true,
        bold: false, underLine: false, strike: false, italic: false, fontSize, width, height, visible: true, ...more },
});
const sprite = (id, more = {}) => ({ id, name: id, pictures: [{ id: 'p_' + id, name: 'dot', buf: DOT, w: 1, h: 1 }], entity: more });

export function build(out, { dir = path.join(HERE, 'build'), name = `${NAME} v${VERSION}`, simrun = 0, budget } = {}) {
    const prog = makeProgram(dir, { simrun, budget });
    const dict = dictionary(prog.consts.NCLS);
    const consts = { ...prog.consts, ...uiConsts, NL: '\n', HELP };
    const src = coreSource() + uiSource();
    const comp = compileProgram([src], { consts, constPool: false });
    const data = { ...prog.lists, DP: dict.DP, GL: dict.GL, CN: dict.CN };
    for (const v of comp.variables) if (v.variableType === 'list' && data[v.name]) v.array = data[v.name].map(d => ({ data: d }));
    for (const k of Object.keys(data)) if (!comp.variables.some(v => v.variableType === 'list' && v.name === k)) throw new Error('no list ' + k);
    const S = comp.objectScripts;
    // front to back
    const objects = [
        { ...textBox('title', 133, 112, 200, 22, 13, `${NAME}`, { bold: true }), script: [] },
        { ...textBox('panel', 133, 20, 200, 132, 8, ' '), script: S.panel },
        { ...sprite('bar'), script: S.bar },
        { ...sprite('main', { x: 133, y: -100 }), script: S.main },
        { ...sprite('pen'), script: S.pen },
        { ...sprite('bg'), script: S.bg },
    ];
    for (const k of Object.keys(S)) if (!objects.some(o => o.id === k)) throw new Error('script for an unknown object: ' + k);
    // the default fields of the blocks are left out (Entry fills them in when it opens the work); the size on the site is this one
    const slimWalk = (b) => {
        if (!b || typeof b !== 'object') return;
        if (Array.isArray(b)) { for (const x of b) slimWalk(x); return; }
        if (typeof b.type === 'string') {
            for (const k in SLIM_DEFAULTS) if (k in b && b[k] === SLIM_DEFAULTS[k]) delete b[k];
            if (Array.isArray(b.extensions) && !b.extensions.length) delete b.extensions;
            if (Array.isArray(b.statements) && !b.statements.length) delete b.statements;
            if (Array.isArray(b.params)) while (b.params.length && b.params[b.params.length - 1] === null) b.params.pop();
            if (b.id !== undefined && b.type !== 'get_func_variable' && b.type !== 'set_func_variable') delete b.id;
        }
        if (b.params) for (const p of b.params) slimWalk(p);
        if (b.statements) for (const s of b.statements) slimWalk(s);
    };
    const slim = (sc) => { if (typeof sc === 'string') { if (!sc) return sc; const v = JSON.parse(sc); slimWalk(v); return JSON.stringify(v); } slimWalk(sc); return sc; };
    for (const f of comp.functions) if (f.content) f.content = slim(f.content);
    for (const o of objects) if (o.script) o.script = slim(o.script);
    const project = packEnt(out, { name, tmpDir: path.join(HERE, '.pack'), variables: comp.variables, functions: comp.functions, messages: comp.messages, objects, speed: 60 });
    const json = JSON.stringify(project);
    const blocks = comp.functions.reduce((a, f) => a + f.content.split('"type"').length - 1, 0) + JSON.stringify(objects.map(o => o.script)).split('"type"').length - 1;
    const part = (o) => Buffer.byteLength(JSON.stringify(o));
    const sizes = { weights: part(project.variables.filter(v => v.name === 'DS')), numbers: part(project.variables.filter(v => v.name === 'KS')),
        words: part(project.variables.filter(v => ['DP', 'GL', 'CN', 'PN'].includes(v.name))), functions: part(project.functions), objects: part(project.objects) };
    return { prog, project, stats: { ...prog.stats, names: dict.count, blocks, functions: comp.functions.length, projectBytes: Buffer.byteLength(json), sizes, entBytes: fs.statSync(out).size } };
}

if (process.argv[1] && import.meta.url === url.pathToFileURL(path.resolve(process.argv[1])).href) {
    const dir = path.resolve(process.argv[2] || path.join(HERE, 'build'));
    const out = path.resolve(process.argv[3] || path.join(HERE, path.basename(dir) + '.ent'));
    const { stats } = build(out, { dir });
    console.log('wrote', out, JSON.stringify(stats));
}
