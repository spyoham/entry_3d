// 작품 전체: 엔트리의 project.json <-> EMCL 의 글과 그림·소리·자료 파일. EMCL 변환기의 일부 (EMCL 은 ETUMS 님의 초안을 바탕으로 함)
import crypto from 'node:crypto';
import { BLOCKS, TABLE } from './table.mjs';
import { Names, esc, quoted, unquoted, unesc, closing, quoteEnd, nearest } from './words.mjs';
import { Wrong, B, parts, chosen, findAsset as assetNamed, RESERVED, isBool } from './read.mjs';
import { Writer, memosOf, isFast } from './write.mjs';
import { readBody, readerFor, memoOf, isMemo } from './body.mjs';
import { parsed, sameList, same, differences, isHat, wellFormed, silent, createOf, Original, baseOf } from './kit/exact.mjs';
import { findAsset } from './kit/runner/ent.js';
import { loadRows } from './kit/table.mjs';
import { mp3Duration, wavDuration } from './kit/sound.mjs';

const text = (v) => String(v ?? '');
const numeral = (v) => /^-?(0|[1-9]\d*)(\.\d+)?$/.test(text(v)) && text(Number(v)) === text(v);
const literal = (v) => (numeral(v) ? text(v) : quoted(v ?? ''));
/** "글" 이나 숫자 -> 값 */
const readLiteral = (s) => { if (s[0] === '"' && quoteEnd(s, 0) === s.length - 1) return unquoted(s); if (/^-?\d+(\.\d+)?(e[+-]?\d+)?$/.test(s)) return Number(s); throw new Wrong(`숫자나 "글" 이 와야 합니다: ${s.slice(0, 60)}`); };
const num = (v, other) => (v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v)) ? Number(v) : other);
const fileName = (s) => s.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim().slice(0, 60) || '이름 없음';
const fontSize = (f) => num(/(\d+(?:\.\d+)?)px/.exec(f ?? '')?.[1], 20);

/* -------------------------------------------------------- 함수의 이름 --- */
/** list: [{ id, shape: [{label} | {id, yes}], value, … }] -> 부르는 글들이 정해짐. taken: 변수의 이름들 */
export function nameFunctions(list, taken) {
    const used = new Set(), seen = new Map(), starts = new Map(), built = new Set(TABLE.map(([, , ko]) => ko.replace(/\{\d+\}/g, '§').replace(/\s+/g, '')));
    for (const f of list) {
        const labels = f.shape.filter((g) => g.label !== undefined).map((g) => g.label);
        let en = labels.join('_').replace(/[^\w가-힣]+/g, '_').replace(/^_+|_+$/g, '') || '함수';
        if (/^\d/.test(en)) en = '_' + en;
        for (let n = 2, was = en; used.has(en) || RESERVED.has(en); n++) en = `${was}_${n}`;
        used.add(en);
        f.en = en;
        f.key = f.shape.map((g) => (g.label === undefined ? '§' : g.label)).join(' ').replace(/\s+/g, '');
        f.says = f.shape.map((g) => (g.label === undefined ? (g.yes ? '?( )' : '( )') : g.label)).join(' ');
        const same = `${f.value}${f.shape.map((g) => (g.label === undefined ? '§' : quoted(g.label))).join(' ')}`;
        f.nth = (seen.get(same) ?? 0) + 1;
        seen.set(same, f.nth);
    }
    const keys = new Map();
    for (const f of list) keys.set(f.key, (keys.get(f.key) ?? 0) + 1);
    for (const f of list) {
        f.plainly = keys.get(f.key) === 1 && !built.has(f.key) && f.shape[0]?.label !== undefined && !/^(함수|블록|결괏값|결과값|지역 변수|local|return|쉬지 않고|[<#:])/.test(f.shape[0].label) && f.shape.every((g) => g.label === undefined || /^[^"()[\]?<>#:\\]+$/.test(g.label)) && !(f.value && taken.has(f.key));
        const first = f.shape[0]?.label?.[0];
        if (first) (starts.get(first) ?? starts.set(first, []).get(first)).push(f);
    }
    return { functions: list, functionById: new Map(list.map((f) => [f.id, f])), callable: (s) => starts.get(s[0]) ?? [] };
}

/* ------------------------------------------- 작품에 있는 것들의 이름 --- */
/** 글에 적히는 차례대로 이름을 붙임 */
export function collect(project) {
    const names = new Names(), ownerOf = new Map(), scenes = (project.scenes ?? []).map((s) => ({ was: s, id: text(s.id), name: text(s.name) }));
    if (!scenes.length) scenes.push({ was: {}, id: 'sc01', name: '장면 1' });
    for (const s of scenes) { s.label = names.add('scene', '', s.name, s.id); s.objects = []; }
    for (const o of project.objects ?? []) (scenes.find((s) => s.id === text(o.scene)) ?? scenes[0]).objects.push({ was: o, id: text(o.id), name: text(o.name) });
    const objects = new Map();
    for (const s of scenes) for (const o of s.objects) {
        o.label = names.add('object', '', o.name, o.id);
        objects.set(o.id, o);
        o.variables = [];
        for (const [kind, list] of [['picture', o.was.sprite?.pictures], ['sound', o.was.sprite?.sounds]]) for (const p of list ?? []) { names.add(kind, o.id, text(p.name), text(p.id)); if (!ownerOf.has(text(p.id))) ownerOf.set(text(p.id), o.id); }
    }
    const variables = [];
    for (const v of project.variables ?? []) {
        if (!['variable', 'list', 'slide'].includes(v.variableType ?? 'variable')) continue;
        const own = v.object && objects.has(text(v.object)) ? objects.get(text(v.object)) : null, kind = v.variableType === 'list' ? 'list' : 'var', label = names.add(kind, own?.id ?? '', text(v.name), text(v.id));
        (own?.variables ?? variables).push({ was: v, label, kind });
        if (own) ownerOf.set(text(v.id), own.id);
    }
    for (const m of project.messages ?? []) names.add('message', '', text(m.name), text(m.id));
    for (const t of project.tables ?? []) names.add('table', '', text(t.name), text(t.id));
    const kept = [], functions = [];
    for (const f of project.functions ?? []) {
        const head = (() => { try { return createOf(f); } catch { return null; } })();
        if (!head || !wellFormed([head])) { kept.push(f); continue; }
        const shape = [];
        for (let b = head.params?.[0]; b && typeof b === 'object'; b = b.params?.[1]) {
            if (b.type === 'function_field_label') { const s = text(b.params?.[0]).trim(); if (s) shape.push({ label: s }); continue; }
            const p = /^(string|boolean)Param_(.+)$/.exec(b.params?.[0]?.type ?? '');
            if (p) shape.push({ id: p[2], yes: p[1] === 'boolean' });
        }
        let a = 0, b = 0;
        const fn = { paramName: new Map(), params: new Map(), localName: new Map(), locals: new Map() };
        for (const g of shape) if (g.label === undefined) { g.name = g.yes ? `판단${++b}` : `값${++a}`; fn.paramName.set(g.id, g.name); fn.params.set(g.name, { id: g.id, yes: g.yes }); }
        const local = new Names();
        for (const v of f.localVariables ?? []) { const l = local.add('l', '', text(v.name), text(v.id)); fn.localName.set(text(v.id), l); fn.locals.set(l, text(v.id)); }
        functions.push({ id: text(f.id), shape, value: head.type === 'function_create_value', fn, was: f, head });
    }
    const taken = new Set([...names.byName.keys()].filter((k) => k.startsWith('var')).map((k) => k.slice(k.lastIndexOf('\u0000') + 1).replace(/\s+/g, '')).concat(functions.flatMap((f) => [...f.fn.locals.keys(), ...f.fn.params.keys()])));
    return { names, ownerOf, scenes, objects, variables, kept, ...nameFunctions(functions, taken), fn: null, object: null };
}

/* ------------------------------------------------ 오브젝트의 설정 --- */
// [일반, 전문, 엔트리의 이름, 꼴]  꼴: n 숫자 · s "글" · c 색이나 "글" · 그 밖에는 낱말이 있으면 그 값
const SET = [
    ['x', 'x', 'x', 'n'], ['y', 'y', 'y', 'n'], ['비율', 'scale', 'scale', 'n'], ['가로 비율', 'scaleX', 'scaleX', 'n'], ['세로 비율', 'scaleY', 'scaleY', 'n'], ['방향', 'dir', 'rotation', 'n'], ['이동 방향', 'movedir', 'direction', 'n'],
    ['너비', 'width', 'width', 'n'], ['높이', 'height', 'height', 'n'], ['중심 x', 'centerX', 'regX', 'n'], ['중심 y', 'centerY', 'regY', 'n'], ['글꼴', 'font', 'font', 's'], ['글자 크기', 'fontSize', 'fontSize', 'n'], ['글자색', 'color', 'colour', 'c'], ['배경색', 'bg', 'bgColor', 'c'],
    ['숨김', 'hidden', 'visible', [false]], ['잠금', 'locked', '@lock', [true]], ['회전 좌우', 'turn leftright', '@rotateMethod', ['vertical']], ['회전 안 함', 'turn off', '@rotateMethod', ['none']], ['왼쪽 정렬', 'left', 'textAlign', [1]], ['오른쪽 정렬', 'right', 'textAlign', [2]],
    ['여러 줄', 'multiline', 'lineBreak', [true]], ['밑줄', 'underline', 'underLine', [true]], ['취소선', 'strike', 'strike', [true]],
];
const defaultsOf = (box, dim, font) => (box ? { x: 0, y: 0, regX: 0, regY: 0, scaleX: 1, scaleY: 1, rotation: 0, direction: 90, width: 200, height: 30, visible: true, font: '20px Nanum Gothic', colour: '#000000', bgColor: 'transparent', textAlign: 0, lineBreak: false, underLine: false, strike: false, fontSize: fontSize(font) }
    : { x: 0, y: 0, regX: (dim?.width ?? 0) / 2, regY: (dim?.height ?? 0) / 2, scaleX: 1, scaleY: 1, rotation: 0, direction: 90, width: dim?.width ?? 1, height: dim?.height ?? 1, visible: true });
function settingsOf(o, cx, en) {
    const e = o.was.entity ?? {}, box = o.was.objectType === 'textBox', pics = o.was.sprite?.pictures ?? [], at = pics.findIndex((p) => p.id === o.was.selectedPictureId), pic = pics[Math.max(0, at)], out = [];
    const base = defaultsOf(box, pic?.dimension, e.font), say = (s, v) => out.push(v === undefined ? s[en ? 1 : 0] : `${s[en ? 1 : 0]} ${v}`), row = (k) => SET.find((s) => s[2] === k);
    for (const k of ['x', 'y']) if (num(e[k], 0)) say(row(k), num(e[k], 0));
    const sx = num(e.scaleX, 1), sy = num(e.scaleY, 1);
    if (sx === sy) { if (sx !== 1) say(row('scale'), sx); } else { say(row('scaleX'), sx); say(row('scaleY'), sy); }
    for (const k of ['rotation', 'direction', 'width', 'height', 'regX', 'regY', ...(box ? ['fontSize'] : [])]) if (num(e[k], base[k]) !== base[k]) say(row(k), num(e[k], 0));
    if (box) { if (e.font && e.font !== base.font) say(row('font'), quoted(e.font)); for (const k of ['colour', 'bgColor']) if (typeof e[k] === 'string' && e[k] !== base[k]) say(row(k), /^#[0-9a-fA-F]{6}$/.test(e[k]) ? e[k] : quoted(e[k])); }
    for (const s of SET) if (Array.isArray(s[3])) { const v = s[2][0] === '@' ? o.was[s[2].slice(1)] : box || s[2] === 'visible' ? e[s[2]] : undefined; if (v !== undefined && (typeof s[3][0] === 'boolean' ? !!v === s[3][0] && (v !== undefined) : v === s[3][0])) say(s); }
    if (at > 0) out.push(`${en ? 'costume' : '모양'} [${cx.names.label('picture', o.id, o.was.selectedPictureId)}]`);
    return out;
}
function readSettings(s, o, line, en) {
    for (const p of parts(s)) {
        const m = /^(?:모양|costume)\s*\[(.*)\]$/s.exec(p);
        if (m) { o.selected = m[1].trim(); continue; }
        const r = SET.filter((q) => q.slice(0, 2).some((w) => p === w || p.startsWith(w + ' '))).sort((a, b) => Math.max(...b.slice(0, 2).filter((w) => p.startsWith(w)).map((w) => w.length)) - Math.max(...a.slice(0, 2).filter((w) => p.startsWith(w)).map((w) => w.length)))[0];
        if (!r) throw new Wrong(`모르는 설정입니다: ${p} (${SET.map((q) => q[en ? 1 : 0]).join(', ')}, ${en ? 'costume [..]' : '모양 [..]'})`);
        const word = r.slice(0, 2).filter((w) => p === w || p.startsWith(w + ' ')).sort((a, b) => b.length - a.length)[0], v = p.slice(word.length).trim();
        let value;
        if (Array.isArray(r[3])) { if (v) throw new Wrong(`${word} 뒤에는 아무것도 오지 않습니다: ${p}`); value = r[3][0]; } else if (r[3] === 'n') { value = Number(v); if (!v || !Number.isFinite(value)) throw new Wrong(`${word} 뒤에는 숫자가 옵니다: ${p}`); } else value = v[0] === '"' ? unquoted(v) : v;
        if (r[2][0] === '@') o.top[r[2].slice(1)] = value; else if (r[2] === 'scale') o.entity.scaleX = o.entity.scaleY = value; else o.entity[r[2]] = value;
    }
}

/* ------------------------------------------------- 작품 -> EMCL --- */
/** { text, files: Map(파일 이름 -> Buffer), notes, generic } */
export function toEmcl(project, files, { en = false, title } = {}) {
    const cx = collect(project), notes = [], out = [], assets = new Map(), stored = new Map(), T = en ? ENGLISH : KOREAN, generic = new Map();
    const asJson = new Set(), counts = new Map();
    const lower = new Set(), store = (bytes, folder, name, ext) => {
        const key = folder + crypto.createHash('sha1').update(bytes).digest('hex') + ext;
        if (stored.has(key)) return stored.get(key);
        let at = `${folder}/${fileName(name)}.${ext}`;
        for (let n = (counts.get(`${folder}/${fileName(name)}`) ?? 1) + 1; lower.has(at.toLowerCase()); n++) { at = `${folder}/${fileName(name)}_${n}.${ext}`; counts.set(`${folder}/${fileName(name)}`, n); }
        lower.add(at.toLowerCase());
        assets.set(at, bytes);
        stored.set(key, at);
        return at;
    };
    /* ---- 블록들의 글. 다시 읽어 같은 블록이 되는지 그 자리에서 보고, 아니면 그 블록만 그대로 적음 */
    const say = (list, here, kind) => {
        const rough = new Set(), at = { ...cx, ...here }, reader = readerFor(at, en);
        for (let round = 0; ; round++) {
            const w = new Writer(at, en, rough);
            w.asJson = asJson;
            const lines = kind === 'hat' ? [w.hat(list[0])] : kind === 'back' ? [`${T.back} ${w.slot(list[0], ['b', ''])}`] : w.lines(list), errors = [];
            let got;
            if (kind === 'hat') { try { got = [reader.hat(lines[0].slice(3, -3))]; } catch (e) { if (!(e instanceof Wrong)) throw e; errors.push({ line: 0 }); } } else { const r = readBody(lines.map((l, i) => [i, l.trim()]), reader, en, errors, { inFunction: kind === 'back' || !!here.fn, loose: kind === 'loose' }); got = kind === 'back' ? [r.back] : r.list; }
            if (!errors.length && sameList(got, list)) { for (const b of rough) if (b.type) generic.set(b.type, (generic.get(b.type) ?? 0) + 1); return lines; }
            if (round > 60) { notes.push(`글로 적지 못한 곳이 있습니다: ${JSON.stringify(list[0]).slice(0, 120)}`); return lines; }
            const before = rough.size + asJson.size, harder = (b) => { if (!b || typeof b !== 'object') return; if (!rough.has(b)) { rough.add(b); return; } const inner = (b.params ?? []).filter((p) => p?.type && !rough.has(p)); if (inner.length) for (const p of inner) rough.add(p); else asJson.add(b); };
            if (errors.length) for (const e of errors) { const b = kind === 'hat' || kind === 'back' ? list[0] : (w.who ?? []).findLast(([i]) => i <= e.line)?.[1]; harder(b); } else if (!differences(got, list, rough) || rough.size + asJson.size === before) for (const b of list) harder(b);
        }
    };
    const memos = (b, pad) => memosOf(b).flatMap((m) => m.split(/\r?\n/)).map((l) => `${pad}# ${l}`.trimEnd());
    const script = (thread, here, pad) => {
        if (!/^<(?!\/)/.test(out.at(-1).trim())) out.push('');
        if (thread[0].type === 'comment') { out.push(`${pad}:: ${T.memo} ::`, ...text(thread[0].value).split(/\r?\n/).map((l) => `${pad}# ${l}`.trimEnd())); return; }
        const hat = isHat(thread[0].type);
        if (hat) out.push(...memos(thread[0], pad), pad + say([thread[0]], here, 'hat')[0]); else out.push(`${pad}:: ${T.loose} ::`);
        for (const l of say(hat ? thread.slice(1) : thread, here, hat ? '' : 'loose')) out.push(pad + l);
    };
    /* ---- 변수와 리스트 */
    const later = new Set(JSON.stringify([project.objects?.map((o) => o.script), project.functions?.map((f) => f.content)]).match(/show_(?:variable|list)\\+",.{0,200}?params\\+":\[\\+"[^"\\]+/g)?.map((m) => /[^"\\]+$/.exec(m)[0]) ?? []);
    const declare = (v, own) => {
        const w = v.was, list = v.kind === 'list', x = num(w.x, 0), y = -num(w.y, 0) || 0, place = w.visible || ((x || y) && later.has(text(w.id))) ? ` ${w.visible ? T.show : T.hide} (${x}, ${y})${list ? ` ${num(w.width, 100)}x${num(w.height, 120)}` : ''}` : '';
        const kind = [own && T.own, w.isRealTime ? T.realtime : w.isCloud ? T.shared : '', w.variableType === 'slide' && T.slide, list ? T.list : T.variable].filter(Boolean).join(' ');
        if (!list) return `${kind} (${v.label}) = ${literal(w.value ?? 0)}${w.variableType === 'slide' ? ` (${num(w.minValue, 0)} ~ ${num(w.maxValue, 100)})` : ''}${place}`;
        const items = (Array.isArray(w.array) ? w.array : []).map((i) => i?.data ?? ''), short = `[${items.map(literal).join(', ')}]`;
        if (items.length <= 60 && short.length <= 400) return `${kind} [${v.label}] = ${short}${place}`;
        const at = store(Buffer.from(items.map((i) => (numeral(i) ? text(i) : quoted(i))).join('\n') + '\n'), T.data, `${v.label}`, 'txt');
        return `${kind} [${v.label}] = ${T.file} ${quoted(at)}${place}`;
    };
    /* ---- 머리 */
    out.push(`<!CLTYPE EMCL 1.0${en ? ' 전문' : ''}>`, '<EMCL>', '<head>', `  ${T.work} ${quoted(title ?? text(project.name))} ${T.speed} ${num(project.speed, 60)}`);
    for (const v of cx.variables) out.push('  ' + declare(v, false));
    for (const m of project.messages ?? []) out.push(`  ${T.message} [${cx.names.label('message', '', text(m.id))}]`);
    for (const t of project.tables ?? []) {
        const columns = (t.fields ?? []).map(text), rows = loadRows(t.data, columns.length), name = cx.names.label('table', '', text(t.id));
        const simple = !(t.chart ?? []).length && rows.every((r) => r.length === columns.length && r.every((v) => typeof v === 'string' || typeof v === 'number'));
        const cell = (v) => (typeof v === 'number' ? text(v) : /^[^",\n\r\s][^",\n\r]*$/.test(v) && !/\s$/.test(v) && Number.isNaN(Number(v)) ? v : `"${v.replace(/"/g, '""')}"`);
        out.push(`  ${T.table} [${name}] = ${T.file} ${quoted(store(Buffer.from(simple ? [columns, ...rows].map((r) => r.map(cell).join(',')).join('\n') + '\n' : JSON.stringify({ fields: columns, rows, chart: t.chart ?? [] })), T.data, name, simple ? 'csv' : 'json'))}`);
    }
    for (const [kind, word] of [['timer', T.timer], ['answer', T.answer]]) { const v = (project.variables ?? []).find((q) => q.variableType === kind); if (v?.visible) out.push(`  ${word} ${T.show} (${num(v.x, 0)}, ${-num(v.y, 0) || 0})`); }
    out.push('</head>');
    /* ---- 함수 */
    for (const f of cx.functions) {
        out.push('', ...memos({ comment: f.head.comment }, ''), `<${T.func} ${f.shape.map((g) => (g.label !== undefined ? quoted(g.label) : g.yes ? `?(${g.name})` : `(${g.name})`)).join(' ')}>`);
        const locals = f.was.localVariables ?? [], here = { fn: f.fn };
        for (let i = 0; i < locals.length; i += 8) out.push(`  ${T.local} ${locals.slice(i, i + 8).map((v) => `(${f.fn.localName.get(text(v.id))})${text(v.value ?? 0) === '0' ? '' : ` = ${literal(v.value)}`}`).join(', ')}`);
        for (const l of say(f.head.statements?.[0] ?? [], here, '')) out.push('  ' + l);
        if (f.value) out.push('  ' + say([f.head.params?.[3] ?? null], here, 'back')[0]);
        out.push(`</${T.func}>`);
        const more = parsed(f.was.content).length - 1;
        if (more > 0) notes.push(`함수 ${f.says}: 함수에 붙지 않은 블록 묶음 ${more}개는 글에 없습니다 (원본 폴더가 있으면 그대로 남습니다)`);
    }
    if (cx.kept.length) notes.push(`함수 ${cx.kept.length}개는 모양이 망가져 있어 글에 없습니다 (원본 폴더가 있으면 그대로 남습니다)`);
    /* ---- 장면과 오브젝트 */
    for (const s of cx.scenes) {
        out.push('', `<${T.scene} ${quoted(s.name)}>`);
        for (const o of s.objects) {
            const box = o.was.objectType === 'textBox', here = { object: o.id }, tag = box ? T.box : T.object;
            out.push(`  <${tag} ${quoted(o.name)}>`);
            if (box) out.push(`    ${T.words} ${quoted(o.was.text ?? o.was.entity?.text ?? '')}`);
            for (const [kind, word, folder, list] of [['picture', T.picture, T.pictures, o.was.sprite?.pictures], ['sound', T.sound, T.sounds, o.was.sprite?.sounds]]) for (const p of list ?? []) {
                const inside = /^data:[^,]*;base64,(.*)$/s.exec(p.fileurl ?? ''), hit = inside ? { bytes: Buffer.from(inside[1], 'base64') } : findAsset(files, p, kind === 'picture' ? 'image' : 'sound'), ext = kind === 'picture' ? p.imageType ?? /\.(\w+)$/.exec(hit?.path ?? '')?.[1] ?? 'png' : text(p.ext || /\.\w+$/.exec(hit?.path ?? p.fileurl ?? '')?.[0] || '.mp3').replace('.', '');
                if (!hit) notes.push(`${word} ${quoted(p.name)} (${o.name}): 파일이 작품에 없어 주소만 적었습니다`);
                out.push(`    ${word} ${quoted(p.name)} = ${quoted(hit ? store(Buffer.from(hit.bytes), folder, kind === 'picture' ? `${o.name}_${p.name}` : p.name, ext) : text(p.fileurl ?? p.filename))}${kind === 'picture' ? ` ${num(p.dimension?.width, 1)}x${num(p.dimension?.height, 1)}` : ` ${num(p.duration, 1)}${T.seconds}`}`);
            }
            const set = settingsOf(o, cx, en);
            if (set.length) out.push(`    ${T.set} ${set.join(', ')}`);
            for (const v of o.variables) out.push('    ' + declare(v, true));
            const odd = [];
            for (const t of parsed(o.was.script)) { if (!Array.isArray(t) || !t.length) continue; if (!wellFormed(t)) { odd.push(t); continue; } script(t, here, '    '); }
            if (odd.length) notes.push(`${o.name}: 모양이 망가진 블록 묶음 ${odd.length}개는 글에 없습니다 (원본 폴더가 있으면 그대로 남습니다)`);
            out.push(`  </${tag}>`);
        }
        out.push(`</${T.scene}>`);
    }
    out.push('</EMCL>', '');
    return { text: out.join('\n'), files: assets, notes, generic };
}
const KOREAN = { back: '결괏값', memo: '메모', loose: '떨어진 블록', own: '전용', realtime: '실시간', shared: '공유', slide: '슬라이드', list: '리스트', variable: '변수', show: '보이기', hide: '숨기기', file: '파일', data: '자료', work: '작품', speed: '속도', message: '신호', table: '테이블', timer: '초시계', answer: '대답', func: '함수', local: '지역 변수', scene: '장면', object: '오브젝트', box: '글상자', words: '글', picture: '모양', sound: '소리', pictures: '그림', sounds: '소리', seconds: '초', set: '설정' };
const ENGLISH = { back: 'return', memo: 'memo', loose: 'loose', own: 'own', realtime: 'realtime', shared: 'shared', slide: 'slide', list: 'list', variable: 'var', show: 'show', hide: 'hide', file: 'file', data: '자료', work: 'work', speed: 'speed', message: 'signal', table: 'table', timer: 'timer', answer: 'answer', func: 'func', local: 'local', scene: 'scene', object: 'object', box: 'textbox', words: 'text', picture: 'costume', sound: 'sound', pictures: '그림', sounds: '소리', seconds: 's', set: 'set' };
const WORDS = Object.fromEntries(Object.keys(KOREAN).map((k) => [k, `(?:${KOREAN[k]}|${ENGLISH[k]})`]));
const RE = {
    variable: new RegExp(`^(${WORDS.own} +)?(${WORDS.realtime} +|${WORDS.shared} +)?(${WORDS.slide} +)?(${WORDS.variable}|${WORDS.list}) *(?=[(\\[])`), work: new RegExp(`^${WORDS.work} +("(?:\\\\.|[^"])*")(?: +${WORDS.speed} +(\\d+))?$`, 's'), message: new RegExp(`^${WORDS.message} *(?=\\[)`), table: new RegExp(`^${WORDS.table} *(?=\\[)`),
    window: new RegExp(`^(${WORDS.timer}|${WORDS.answer}) +(${WORDS.show}|${WORDS.hide}) *\\((.*)\\)$`), file: new RegExp(`^${WORDS.file} +("(?:\\\\.|[^"])*")`, 's'), place: new RegExp(`^ *(${WORDS.show}|${WORDS.hide})(?: *\\(([^)]*)\\))?(?: +([\\d.]+)x([\\d.]+))?$`), local: new RegExp(`^${WORDS.local} *(?=\\()`),
    picture: new RegExp(`^${WORDS.picture} +("(?:\\\\.|[^"])*") *= *("(?:\\\\.|[^"])*")(?: +([\\d.]+)x([\\d.]+))?$`, 's'), sound: new RegExp(`^${WORDS.sound} +("(?:\\\\.|[^"])*") *= *("(?:\\\\.|[^"])*")(?: +([\\d.]+)${WORDS.seconds})?$`, 's'), words: new RegExp(`^${WORDS.words} +("(?:\\\\.|[^"])*")$`, 's'), set: new RegExp(`^${WORDS.set} +(?=\\D)`),
};
const TAG = { [KOREAN.func]: 'func', [ENGLISH.func]: 'func', [KOREAN.scene]: 'scene', [ENGLISH.scene]: 'scene', [KOREAN.object]: 'object', [ENGLISH.object]: 'object', [KOREAN.box]: 'box', [ENGLISH.box]: 'box', head: 'head', EMCL: 'EMCL' };

/* ------------------------------------------------- EMCL -> 작품 --- */
export class EmclError extends Error { constructor(errors, source) { super(errors.slice(0, 30).map((e) => `${e.line}번째 줄: ${e.message}${source?.[e.line - 1] ? `\n      ${source[e.line - 1].trim().slice(0, 160)}` : ''}`).join('\n') + (errors.length > 30 ? `\n… 그 밖에 ${errors.length - 30}곳` : '')); this.errors = errors; } }
/**
 * source: 글. asset(이름): 그 파일의 내용이나 null. known: 가져온 원본의 collect() — 같은 이름은 원본의 id 를 씀
 * -> { project, files: Map, cx, en, title, notes }
 */
export function fromEmcl(source, asset, known = null) {
    const lines = source.replace(/^\ufeff/, '').split(/\r?\n/), errors = [], notes = [], names = new Names(), ownerOf = new Map(), used = new Set(known?.ids ?? []), fail = (line, message) => errors.push({ line, message });
    const fresh = (...key) => { for (let n = 0; ; n++) { const id = BigInt('0x' + crypto.createHash('sha1').update(key.join('\u0000') + (n || '')).digest('hex').slice(0, 14)).toString(36).slice(0, 4).padEnd(4, '0'); if (!used.has(id)) { used.add(id); return id; } } };
    /** 이름을 더함: 원본에 있던 이름이면 그 id */
    const add = (kind, scope, name) => { const label = names.add(kind, scope, name, null), id = known?.names.find(kind, scope, label) ?? fresh(kind, scope, label), at = `${kind}\u0000${scope}\u0000`; names.byId.set(at + id, label); names.byName.set(at + label, id); return id; };
    const en = /^<!CLTYPE\s+EMCL[^>]*(전문|pro|expert)/i.test(lines.find((l) => l.trim()) ?? '');
    const project = { objects: [], scenes: [], variables: [], messages: [], functions: [], tables: [], speed: 60, interface: { canvasWidth: 480, menuWidth: 280, object: '' }, expansionBlocks: [], aiUtilizeBlocks: [], hardwareLiteBlocks: [], externalModules: [], externalModulesLite: [], name: '작품', isPracticalCourse: false };
    const scenes = [], functions = [], files = new Map();
    let where = [], scene = null, object = null, func = null, memo = [];
    const need = (path, line) => { const b = asset(path); if (!b) fail(line, `파일이 없습니다: ${path}`); return b; };
    const variable = (s, line) => {
        const m = RE.variable.exec(s), list = [KOREAN.list, ENGLISH.list].includes(m[4]), at = m[0].length, end = closing(s, at);
        if (end < 0) throw new Wrong('괄호의 짝이 맞지 않습니다');
        if (object && !m[1]) throw new Wrong(`오브젝트 안에서는 '전용 변수 (이름) = 0' 입니다. 모든 오브젝트가 쓰는 변수는 <head> 에 적습니다`);
        const own = object?.id ?? '', label = s.slice(at + 1, end).trim(), name = nameIn(label), id = add(list ? 'list' : 'var', own, name);
        if (own) ownerOf.set(id, own);
        let rest = s.slice(end + 1).trim();
        const v = { name, id, value: 0, variableType: list ? 'list' : m[3] ? 'slide' : 'variable', visible: false, isCloud: /공유|shared/.test(m[2] ?? ''), isRealTime: /실시간|realtime/.test(m[2] ?? ''), cloudDate: false, object: own || null, x: 0, y: 0 };

        if (list) Object.assign(v, { width: 100, height: 120, array: [] });
        if (m[3]) Object.assign(v, { minValue: 0, maxValue: 100 });
        if (rest[0] === '=') {
            rest = rest.slice(1).trim();
            const file = RE.file.exec(rest);
            let items;
            if (file && list) { const b = need(unquoted(file[1]), line); items = b ? b.toString('utf8').replace(/^\ufeff/, '').split(/\r?\n/).filter((l, i, a) => i < a.length - 1 || l !== '').map((l) => (l[0] === '"' && l.length > 1 && quoteEnd(l, 0) === l.length - 1 ? unquoted(l) : numeral(l) ? Number(l) : l)) : []; rest = rest.slice(file[0].length); } else if (list) { const e = rest[0] === '[' ? closing(rest, 0) : -1; if (e < 0) throw new Wrong('리스트의 처음 값은 [1, "둘", 3] 처럼 적습니다'); items = parts(rest.slice(1, e)).map(readLiteral); rest = rest.slice(e + 1); } else {
                const e = rest[0] === '"' ? quoteEnd(rest, 0) + 1 : /^\S*/.exec(rest)[0].length;
                v.value = readLiteral(rest.slice(0, e));
                rest = rest.slice(e);
            }
            if (items) v.array = items.map((d) => ({ data: d }));
        }
        const range = m[3] && /^ *\((-?[\d.]+) *~ *(-?[\d.]+)\)/.exec(rest);
        if (range) { v.minValue = Number(range[1]); v.maxValue = Number(range[2]); rest = rest.slice(range[0].length); }
        if (rest.trim()) {
            const p = RE.place.exec(rest);
            if (!p) throw new Wrong(`남는 글이 있습니다: ${rest.trim().slice(0, 60)}`);
            v.visible = [KOREAN.show, ENGLISH.show].includes(p[1]);
            if (p[2]) { const [x, y] = p[2].split(',').map(Number); v.x = x || 0; v.y = -(y || 0) || 0; }
            if (list && p[3]) { v.width = Number(p[3]); v.height = Number(p[4]); }
        }
        project.variables.push(v);
    };
    const open = (tag, line) => {
        const m = /^(\S+)\s*(.*)$/s.exec(tag), kind = TAG[m[1]];
        if (kind === 'EMCL' || kind === 'head') { where.push(kind); return; }
        if (kind === 'scene') { const name = m[2][0] === '"' ? unquoted(m[2]) : m[2]; scene = { id: add('scene', '', name), name, objects: [] }; scenes.push(scene); where.push(kind); return; }
        if (kind === 'object' || kind === 'box') {
            if (!scene) throw new Wrong(`<${m[1]} …> 은 <${KOREAN.scene} …> 안에 옵니다`);
            const name = m[2][0] === '"' ? unquoted(m[2]) : m[2];
            object = { id: add('object', '', name), name, box: kind === 'box', pictures: [], sounds: [], entity: {}, top: {}, text: '', lines: [], line };
            scene.objects.push(object);
            where.push(kind);
            return;
        }
        if (kind === 'func') {
            const shape = [];
            for (let i = 0, s = m[2]; i < s.length;) {
                if (s[i] === ' ') { i++; continue; }
                const yes = s[i] === '?', at = i + (yes ? 1 : 0), end = s[i] === '"' ? quoteEnd(s, i) : s[at] === '(' ? closing(s, at) : -1;
                if (end < 0) throw new Wrong(`함수의 이름은 <함수 "나누기" (값1) "을" (값2) "로"> 처럼 적습니다`);
                shape.push(s[i] === '"' ? { label: unquoted(s.slice(i, end + 1)).trim() } : { yes, name: s.slice(at + 1, end).trim() });
                i = end + 1;
            }
            func = { shape, lines: [], line, memo, locals: [] };
            memo = [];
            functions.push(func);
            where.push(kind);
            return;
        }
        throw new Wrong(`모르는 태그입니다: <${tag.slice(0, 60)}>`);
    };
    /* ---- 첫째 바퀴: 이름이 있는 것을 모두 모음 */
    for (const [i, raw] of lines.entries()) {
        const line = i + 1, s = raw.trim();
        if (!s || s.startsWith('<!')) continue;
        try {
            const close = /^<\/(\S+?)>$/.exec(s);
            if (close && TAG[close[1]]) {
                const kind = TAG[close[1]], f = where.at(-1);
                if (f !== kind) { const k = where.lastIndexOf(kind); if (k < 0) throw new Wrong(`${s}: 여는 태그가 없습니다`); fail(line, `${s} 앞에 <${f === 'func' ? KOREAN.func : KOREAN[f] ?? f} …> 를 닫는 태그가 빠졌습니다`); where.length = k + 1; }
                where.pop();
                if (kind === 'func') func = null;
                if (kind === 'object' || kind === 'box') object = null;
                if (kind === 'scene') scene = object = null;
                continue;
            }
            const tag = /^<(\S+?)(?=[\s>])(.*)>$/s.exec(s);
            if (tag && TAG[tag[1]] && !func) { if (object) { fail(line, `<${tag[1]} …> 앞에 </${object.box ? KOREAN.box : KOREAN.object}> 가 빠졌습니다`); object = null; where.pop(); } open(s.slice(1, -1).trim(), line); continue; }
            if (func) {
                const m = RE.local.exec(s);
                if (!m) { func.lines.push([line, s]); continue; }
                for (const p of parts(s.slice(m[0].length))) { const e = closing(p, 0), rest = p.slice(e + 1).trim(); if (p[0] !== '(' || e < 0 || (rest && rest[0] !== '=')) throw new Wrong(`지역 변수 (이름) = 0, (이름) 처럼 적습니다: ${p}`); func.locals.push({ label: p.slice(1, e).trim(), value: rest ? readLiteral(rest.slice(1).trim()) : 0 }); }
                continue;
            }
            if (object) {
                let m;
                if (object.lines.length) object.lines.push([line, s]); else if ((m = RE.variable.exec(s))) variable(s, line); else if ((m = RE.picture.exec(s))) object.pictures.push({ name: unquoted(m[1]), at: unquoted(m[2]), w: m[3] && Number(m[3]), h: m[4] && Number(m[4]), line }); else if ((m = RE.sound.exec(s))) object.sounds.push({ name: unquoted(m[1]), at: unquoted(m[2]), seconds: m[3] && Number(m[3]), line }); else if (object.box && (m = RE.words.exec(s))) object.text = unquoted(m[1]); else if ((m = RE.set.exec(s)) && !s.startsWith('::')) readSettings(s.slice(m[0].length), object, line, en); else object.lines.push([line, s]);
                continue;
            }
            if (isMemo(s)) { if (where.at(-1) !== 'head') memo.push(s.slice(2)); continue; }
            if (where.at(-1) === 'head') {
                let m;
                if (RE.variable.test(s)) variable(s, line); else if ((m = RE.work.exec(s))) { project.name = unquoted(m[1]); if (m[2]) project.speed = Number(m[2]); } else if ((m = RE.message.exec(s))) { for (const p of parts(s.slice(m[0].length))) { if (closing(p, 0) !== p.length - 1) throw new Wrong(`신호 [이름] 처럼 적습니다: ${p}`); const name = nameIn(p.slice(1, -1).trim()); project.messages.push({ id: add('message', '', name), name }); } } else if ((m = RE.table.exec(s))) {
                    const e = closing(s, m[0].length), name = nameIn(s.slice(m[0].length + 1, e).trim()), id = add('table', '', name), f = RE.file.exec(s.slice(e + 1).replace(/^\s*=\s*/, ''));
                    if (!f) throw new Wrong('테이블 [이름] = 파일 "자료/이름.csv" 처럼 적습니다');
                    const b = need(unquoted(f[1]), line), t = b ? readTable(b.toString('utf8'), /\.json$/i.test(f[1].slice(0, -1))) : { fields: [], rows: [], chart: [] };
                    project.tables.push({ id, name, fields: t.fields, data: t.rows.map((r, k) => ({ key: `${id}${k.toString(36)}`, value: r })), chart: t.chart });
                } else if ((m = RE.window.exec(s))) { const timer = [KOREAN.timer, ENGLISH.timer].includes(m[1]), [x, y] = m[3].split(',').map(Number); project.variables.push({ name: timer ? '초시계' : '대답', id: known?.windows[timer ? 'timer' : 'answer'] ?? (timer ? 'brih' : '1vu8'), value: 0, variableType: timer ? 'timer' : 'answer', visible: [KOREAN.show, ENGLISH.show].includes(m[2]), isCloud: false, isRealTime: false, cloudDate: false, object: null, x: x || 0, y: -(y || 0) || 0 }); } else throw new Wrong(`<head> 에 올 수 없는 줄입니다 (작품, 변수, 공유 변수, 실시간 변수, 리스트, 신호, 테이블)`);
                continue;
            }
            throw new Wrong(scene ? `<${KOREAN.scene} …> 바로 안에는 <${KOREAN.object} …> 만 옵니다` : '어디에도 들지 않은 줄입니다 (<head>, <함수 …>, <장면 …> 안에 적습니다)');
        } catch (e) { if (!(e instanceof Wrong)) throw e; fail(line, e.message); }
    }
    for (const k of where.filter((w) => w !== 'EMCL')) fail(lines.length, `닫는 태그가 없습니다: </${KOREAN[k] ?? k}>`);
    /* ---- 그림과 소리 */
    for (const s of scenes) for (const o of s.objects) {
        o.pictures = o.pictures.map((p) => { const id = add('picture', o.id, p.name); if (!ownerOf.has(id)) ownerOf.set(id, o.id); return pictureOf(p, id, asset, files, (m) => fail(p.line, m)); });
        o.sounds = o.sounds.map((p) => { const id = add('sound', o.id, p.name); if (!ownerOf.has(id)) ownerOf.set(id, o.id); return soundOf(p, id, asset, files, (m) => fail(p.line, m)); });
    }
    /* ---- 함수의 머리 */
    const sign = (f) => f.shape.map((g) => (g.label === undefined ? (g.yes ? '?' : '§') : quoted(g.label))).join(' '), olds = new Map();
    for (const f of known?.functions ?? []) (olds.get(sign(f)) ?? olds.set(sign(f), []).get(sign(f))).push(f);
    for (const f of functions) {
        f.value = f.lines.some(([, s]) => /^(결괏값|결과값|return)(?=[\s(?"])/.test(s));
        const key = sign(f), same = olds.get(key) ?? [], at = Math.max(0, same.findIndex((o) => o.value === f.value)), old = same.splice(at, 1)[0];
        f.id = old?.id ?? fresh('func', key, text(f.line));
        f.fn = { paramName: new Map(), params: new Map(), localName: new Map(), locals: new Map() };
        const was = old?.shape.filter((g) => g.label === undefined) ?? [];
        f.shape.filter((g) => g.label === undefined).forEach((g, i) => { g.id = was[i]?.id ?? fresh('param', f.id, text(i)); if (f.fn.params.has(g.name)) fail(f.line, `함수의 칸 이름이 겹칩니다: ${g.name}`); f.fn.paramName.set(g.id, g.name); f.fn.params.set(g.name, { id: g.id, yes: g.yes }); });
        const local = new Names();
        for (const v of f.locals) { v.name = nameIn(v.label); const l = local.add('l', '', v.name, null), id = old?.fn.locals.get(l) ?? `${f.id}_${fresh('local', f.id, l)}`;        // (엔트리는 지역 변수의 id 에서 함수를 찾음)
            v.id = id; f.fn.localName.set(id, l); f.fn.locals.set(l, id); }
    }
    const taken = new Set([...names.byName.keys()].filter((k) => k.startsWith('var')).map((k) => k.slice(k.lastIndexOf('\u0000') + 1).replace(/\s+/g, '')).concat(functions.flatMap((f) => [...f.fn.locals.keys(), ...f.fn.params.keys()])));
    const cx = { names, ownerOf, ...nameFunctions(functions, taken), fn: null, object: null };
    /* ---- 둘째 바퀴: 블록 */
    for (const f of functions) {
        const { list, back } = readBody(f.lines, readerFor({ ...cx, fn: f.fn }, en), en, errors, { inFunction: true });
        let next = null;
        for (const g of [...f.shape].reverse()) next = g.label !== undefined ? { ...B('function_field_label', [g.label, next]), copyable: false, assemble: false } : { ...B(g.yes ? 'function_field_boolean' : 'function_field_string', [B(`${g.yes ? 'boolean' : 'string'}Param_${g.id}`, []), next]), copyable: false, assemble: false };
        if (next) next.assemble = true;
        const head = { ...B(f.value ? 'function_create_value' : 'function_create', f.value ? [next, null, null, back ?? null] : [next, null], [list]), x: 50, y: 30, copyable: false, deletable: false };
        if (f.memo.length) head.comment = memoOf(f.memo.join('\n'));
        project.functions.push({ id: f.id, type: f.value ? 'value' : 'normal', localVariables: f.locals.map((v) => ({ name: v.name, value: v.value, id: v.id })), useLocalVariables: f.locals.length > 0, content: JSON.stringify([[head]]) });
    }
    for (const s of scenes) {
        project.scenes.push({ id: s.id, name: s.name });
        for (const o of s.objects) project.objects.push(objectOf(o, s, { ...cx, object: o.id }, en, errors, fail));
    }
    if (!project.scenes.length) project.scenes.push({ id: 'sc01', name: '장면 1' });
    project.interface.object = project.objects[0]?.id ?? '';
    if (errors.length) { errors.sort((a, b) => a.line - b.line); throw new EmclError(errors, lines); }
    const types = new Set([...JSON.stringify([project.objects.map((o) => o.script), project.functions.map((f) => f.content)]).matchAll(/type\\+":\\+"(\w+)/g)].map((m) => m[1])), groups = [...new Set([...types].map((t) => BLOCKS[t]?.g).filter(Boolean))], out = ['weather', 'festival', 'emergencyActionGuidelines', 'disasterAlert'];
    project.expansionBlocks = groups.filter((g) => out.includes(g));
    project.aiUtilizeBlocks = groups.filter((g) => !out.includes(g));
    return { project, files, cx, en, notes };
}
/** 글에 적힌 이름 -> 진짜 이름 ('점수{2}' 의 {2} 는 떼고) */
const nameIn = (label) => unesc(label.replace(/(?<!\\)\{\d+\}$/, ''));
function readTable(s, json) {
    if (json) { const t = JSON.parse(s); return { fields: t.fields, rows: t.rows, chart: t.chart ?? [] }; }
    const rows = [[]];
    for (let i = s[0] === '\ufeff' ? 1 : 0; i < s.length;) {
        let v;
        if (s[i] === '"') { let e = i + 1; v = ''; for (; e < s.length; e++) { if (s[e] === '"') { if (s[e + 1] !== '"') break; e++; } v += s[e]; } i = e + 1; } else { const e = /[,\n]|$/g; e.lastIndex = i; const k = e.exec(s).index, raw = s.slice(i, k).replace(/\r$/, ''); v = raw !== '' && !Number.isNaN(Number(raw)) ? Number(raw) : raw; i = k; }
        rows.at(-1).push(v);
        if (s[i] === '\r') i++;
        if (s[i] === ',') i++; else { i++; if (i < s.length) rows.push([]); }
    }
    return { fields: rows[0].map(text), rows: rows.slice(1), chart: [] };
}
const hashed = (buf, kind, ext, files) => { const h = crypto.createHash('sha1').update(buf).digest('hex').slice(0, 32), at = `temp/${h.slice(0, 2)}/${h.slice(2, 4)}/${kind}/${h}.${ext}`; files.set(at, buf); return { filename: h, fileurl: at }; };
function pictureOf(p, id, asset, files, fail) {
    const b = asset(p.at), ext = (/\.(\w+)$/.exec(p.at)?.[1] ?? 'png').toLowerCase().replace('jpeg', 'jpg');
    if (!b && /^(https?:|\.?\/|temp\/|data:)/.test(p.at)) return { id, name: p.name, dimension: { width: p.w ?? 1, height: p.h ?? 1 }, filename: /([^/]+?)(\.\w+)?$/.exec(p.at)[1], fileurl: p.at, imageType: ext };
    if (!b) { fail(`그림 파일이 없습니다: ${p.at}`); return { id, name: p.name, dimension: { width: 1, height: 1 } }; }
    const size = p.w ? { width: p.w, height: p.h } : sizeOf(b) ?? (fail(`그림의 크기를 알 수 없습니다. = "파일" 96x48 처럼 크기를 적어 주세요: ${p.at}`), { width: 1, height: 1 });
    return { id, dimension: size, ...hashed(b, 'image', ext, files), name: p.name, imageType: ext };
}
function soundOf(p, id, asset, files, fail) {
    const b = asset(p.at), ext = (/\.(\w+)$/.exec(p.at)?.[1] ?? 'mp3').toLowerCase();
    if (!b && /^(https?:|\.?\/|temp\/|data:)/.test(p.at)) return { id, name: p.name, filename: /([^/]+?)(\.\w+)?$/.exec(p.at)[1], fileurl: p.at, ext: '.' + ext, duration: p.seconds ?? 1 };
    if (!b) { fail(`소리 파일이 없습니다: ${p.at}`); return { id, name: p.name }; }
    return { id, name: p.name, ...hashed(b, 'sound', ext, files), ext: '.' + ext, duration: p.seconds ?? ((ext === 'wav' ? wavDuration(b) : mp3Duration(b)) || 1) };
}
function sizeOf(b) {
    if (b[0] === 0x89 && b[1] === 0x50) return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
    if (b[0] === 0xff && b[1] === 0xd8) for (let i = 2; i + 9 < b.length;) { if (b[i] !== 0xff) { i++; continue; } const m = b[i + 1]; if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { height: b.readUInt16BE(i + 5), width: b.readUInt16BE(i + 7) }; i += 2 + b.readUInt16BE(i + 2); }
    const s = b.toString('utf8', 0, 2000), tag = /<svg[^>]*>/.exec(s)?.[0];
    if (!tag) return null;
    const w = /\bwidth="([\d.]+)/.exec(tag), h = /\bheight="([\d.]+)/.exec(tag), v = /viewBox="[\d.\s-]*?([\d.]+)[\s,]+([\d.]+)"/.exec(tag);
    return w && h ? { width: Number(w[1]), height: Number(h[1]) } : v ? { width: Number(v[1]), height: Number(v[2]) } : null;
}
function objectOf(o, s, cx, en, errors, fail) {
    const at = o.selected === undefined ? o.pictures[0]?.id : assetNamed(o.selected, cx, 'picture');
    if (at === null) fail(o.line, `모양 [${o.selected}]: 이 오브젝트에 그런 모양이 없습니다`);
    const first = o.pictures.find((p) => p.id === at), base = defaultsOf(o.box, first?.dimension, o.entity.font), entity = { ...base, ...o.entity };
    if (o.box) { const f = entity.font; entity.fontSize = o.entity.fontSize ?? fontSize(f); entity.bold = /\bbold\b/.test(f); entity.italic = /\bitalic\b/.test(f); entity.text = o.text; } else entity.font = 'undefinedpx ';
    /* 블록 묶음들 */
    const threads = [], reader = readerFor(cx, en);
    let now = null, memo = [], y = 30;
    const finish = () => {
        if (!now) return;
        // (끝에 혼자 남은 메모는 다음 묶음의 시작 블록의 것)
        let cut = now.lines.length;
        while (cut && isMemo(now.lines[cut - 1][1])) cut--;
        const ahead = now.kind === 'memo' ? [] : now.lines.splice(cut).map(([, l]) => l.slice(2));
        if (now.kind === 'memo') threads.push([{ type: 'comment', x: 50, y, ...memoOf(now.lines.map(([, l]) => l.slice(2)).join('\n')) }]);
        else { const { list } = readBody(now.lines, reader, en, errors, { loose: now.kind === 'loose' }), all = [...(now.hat ? [now.hat] : []), ...list]; if (all.length) threads.push([{ ...all[0], x: 50, y }, ...all.slice(1)]); }
        y += 90 + now.lines.length * 32;
        now = null;
        return ahead;
    };
    for (const [line, l] of o.lines) {
        const m = /^::\s*(.*?)\s*::$/s.exec(l);
        if (!m) { if (now) { now.lines.push([line, l]); continue; } if (isMemo(l)) { memo.push(l.slice(2)); continue; } fail(line, `블록은 :: 시작하기 버튼을 클릭했을 때 :: 같은 시작 블록 아래에 적습니다 (시작 블록이 없으면 :: 떨어진 블록 ::)`); now = { kind: 'loose', lines: [] }; continue; }
        const ahead = now ? finish() : memo;
        memo = [];
        if (m[1] === KOREAN.loose || m[1] === ENGLISH.loose) now = { kind: 'loose', lines: (ahead ?? []).map((v) => [line, `# ${v}`]) };
        else if (m[1] === KOREAN.memo || m[1] === ENGLISH.memo) now = { kind: 'memo', lines: [] };
        else { let hat; try { hat = reader.hat(m[1]); } catch (e) { if (!(e instanceof Wrong)) throw e; fail(line, e.message); } now = { kind: 'hat', hat, lines: [] }; if (hat && ahead?.length) hat.comment = memoOf(ahead.join('\n')); }
    }
    finish();
    return { id: o.id, name: o.name, objectType: o.box ? 'textBox' : 'sprite', rotateMethod: o.top.rotateMethod ?? 'free', scene: s.id, sprite: { pictures: o.pictures, sounds: o.sounds }, selectedPictureId: first?.id, lock: !!o.top.lock, script: JSON.stringify(threads.length ? threads : [[]]), entity, ...(o.box ? { text: o.text } : {}) };
}

/* ----------------------------- 가져온 원본: 고치지 않은 것은 그대로 --- */
export function knownOf(project) { const c = collect(project); c.windows = Object.fromEntries((project.variables ?? []).filter((v) => ['timer', 'answer'].includes(v.variableType)).map((v) => [v.variableType, text(v.id)])); c.ids = new Set([...['variables', 'functions', 'messages', 'objects', 'scenes', 'tables'].flatMap((k) => (project[k] ?? []).map((x) => text(x?.id))), ...(project.objects ?? []).flatMap((o) => [...(o.sprite?.pictures ?? []), ...(o.sprite?.sounds ?? [])].map((x) => text(x.id))), ...c.functions.flatMap((f) => [...f.fn.paramName.keys(), ...f.fn.localName.keys()])]); return c; }
/** 혼자 있는 시작 블록과 메모: 글에는 보이지만 키트의 settle() 은 원본에서 가져오는 것 */
const alone = (t) => Array.isArray(t) && t.length > 0 && wellFormed(t) && silent(t);
const sameAlone = (a, b) => (a[0].type === 'comment' ? b[0].type === 'comment' && text(a[0].value).replace(/\r/g, '') === text(b[0].value).replace(/\r/g, '') : sameList(a, b));
/** made: fromEmcl() 이 준 것, was: { project, files }, base: 가져올 때의 기준 -> { project, files } */
export function settle(made, was, known, base) {
    const now = made.project;
    // (글에는 장면마다 따로 적히므로, 오브젝트의 차례가 그대로면 원본의 차례로)
    const order = new Map((was.project.objects ?? []).map((o, i) => [text(o.id), i])), old = new Set(now.objects.map((o) => o.id));
    const per = (list) => JSON.stringify(Object.entries(Object.groupBy(list, (o) => o.scene)).map(([k, v]) => [k, v.map((o) => text(o.id))]).sort());
    const firstScene = text(was.project.scenes?.[0]?.id), sceneIds = new Set((was.project.scenes ?? []).map((s) => text(s.id)));
    if (per(now.objects.filter((o) => order.has(o.id))) === per((was.project.objects ?? []).filter((o) => old.has(text(o.id))).map((o) => ({ id: o.id, scene: sceneIds.has(text(o.scene)) ? text(o.scene) : firstScene })))) {
        const sorted = now.objects.filter((o) => order.has(o.id)).sort((a, b) => order.get(a.id) - order.get(b.id));
        let k = 0;
        now.objects = now.objects.map((o) => (order.has(o.id) ? sorted[k++] : o));
    }
    let objects = was.project.objects ?? [];
    for (const o of now.objects) {
        const w = objects.find((q) => text(q.id) === o.id);
        if (!w) continue;
        const mine = parsed(o.script), theirs = parsed(w.script), left = mine.filter(alone), gone = [];
        for (const t of theirs.filter(alone)) { const i = left.findIndex((q) => sameAlone(q, t)); if (i < 0) gone.push(t); else { mine.splice(mine.indexOf(left[i]), 1); left.splice(i, 1); } }
        o.script = JSON.stringify(mine.length ? mine : [[]]);
        if (gone.length) objects = objects.map((q) => (q === w ? { ...w, script: JSON.stringify(theirs.filter((t) => !gone.includes(t))) } : q));
    }
    const project = objects === was.project.objects ? was.project : { ...was.project, objects }, self = (list) => Object.fromEntries((list ?? []).map((x) => [text(x.id), text(x.id)]));
    const ids = { objects: self(project.objects), scenes: self(project.scenes), messages: self(project.messages), variables: Object.fromEntries([...known.variables, ...[...known.objects.values()].flatMap((o) => o.variables)].map((v) => [text(v.was.id), text(v.was.id)])), tables: self(project.tables), pictures: {}, sounds: {},
        functions: Object.fromEntries([...known.functions.map((f) => [f.id, { id: f.id, params: [], locals: Object.fromEntries([...f.fn.localName.keys()].map((id) => [id, id])) }]), ...known.kept.map((f) => [text(f.id), { id: text(f.id), params: [], locals: {}, kept: true }])]) };
    return new Original(project, was.files, ids, base).settle(now, made.files);
}
export { baseOf };
void isFast; void same; void chosen; void esc; void nearest; void isBool; void parsed;
