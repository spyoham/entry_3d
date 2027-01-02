// EMCL 의 글 -> 블록. 일반 모드는 줄의 글에서 칸을 뺀 것을 블록표에서 찾고, 전문 모드는 블록표의 꼴에 차례로 맞춰 봅니다.
// EMCL 변환기의 일부 (EMCL 은 ETUMS 님의 초안을 바탕으로 함)
import { BLOCKS, TABLE, KEYS, BY_HAND } from './table.mjs';
import { closing, quoteEnd, unquoted, unesc, plain, nearest, fitted } from './words.mjs';

export class Wrong extends Error { constructor(message, far = 0) { super(message); this.far = far; } }
export const B = (type, params = [], statements) => (statements ? { type, params, statements } : { type, params });
export const KINDS = { pictures: 'picture', sounds: 'sound', messages: 'message', scenes: 'scene', variables: 'var', lists: 'list', tables: 'table', sprites: 'object', allSprites: 'object', clone: 'object', spritesWithMouse: 'object', spritesWithSelf: 'object', textBoxWithSelf: 'object', collision: 'object', objectSequence: 'object' };
/** 오브젝트 이름이 오는 칸에서 미리 정해진 것 */
export const FIXED = [['자신', 'self'], ['마우스 포인터', 'mouse'], ['벽', 'wall'], ['위쪽 벽', 'wall_up'], ['아래쪽 벽', 'wall_down'], ['오른쪽 벽', 'wall_right'], ['왼쪽 벽', 'wall_left'], ['모든', 'all']];
const fixedOf = new Map(FIXED.flatMap(([ko, v]) => [[ko, v], [v, v]])), keyOf = new Map(KEYS.map(([l, v]) => [l.toLowerCase(), v]));
for (const [a, b] of [['space', '32'], ['left', '37'], ['up', '38'], ['right', '39'], ['down', '40'], ['enter', '13'], ['backspace', '8'], ['\\', '220']]) keyOf.set(a, b);
export const isBool = (b) => !!b?.type && (BLOCKS[b.type]?.k === 'b' || /^booleanParam_/.test(b.type));

/* ------------------------------------------------ 이름이 가리키는 것 --- */
/** cx: { names, fn: { params: Map(이름 -> {id, yes}), locals: Map(이름 -> id) } | null, object: id | null } */
export function findVar(text, cx, kind = 'var') {
    const { names, fn, object } = cx, plainly = (t) => {
        if (fn && kind === 'var') { if (fn.locals.has(t)) return { k: 'local', id: fn.locals.get(t) }; if (fn.params.has(t)) return { k: 'param', ...fn.params.get(t) }; }
        const own = object !== null ? names.find(kind, object, t) : null, id = own ?? names.find(kind, '', t);
        return id === null ? null : { k: 'var', id };
    };
    const hit = plainly(text);
    if (hit) return hit;
    for (let i = text.indexOf('.'); i >= 0; i = text.indexOf('.', i + 1)) {
        const a = text.slice(0, i).trim(), b = text.slice(i + 1).trim();
        if ((a === '지역' || a === 'local') && fn?.locals.has(b)) return { k: 'local', id: fn.locals.get(b) };
        if ((a === '매개' || a === 'param') && fn?.params.has(b)) return { k: 'param', ...fn.params.get(b) };
        const who = a === '전역' || a === 'global' ? '' : names.find('object', '', a), id = who === null ? null : names.find(kind, who, b);
        if (id !== null) return { k: 'var', id };
    }
    return null;
}
export function findAsset(text, cx, kind) {
    const own = cx.object !== null ? cx.names.find(kind, cx.object, text) : null;
    if (own !== null) return own;
    for (let i = text.indexOf('.'); i >= 0; i = text.indexOf('.', i + 1)) { const who = cx.names.find('object', '', text.slice(0, i).trim()), id = who === null ? null : cx.names.find(kind, who, text.slice(i + 1).trim()); if (id !== null) return id; }
    return null;
}
/** 선택 상자 [글] -> 그 칸에 들어갈 값. p: blocks.json 의 칸 */
export function chosen(raw, p, cx) {
    const t = raw.trim();
    if (t === '') return null;
    if (t[0] === '=' && t.length > 1) return unesc(t.slice(1));
    const [k, menu, options] = p[0] === 'o' ? ['o', '', p[1]] : p;
    if (k === 'k') { const v = keyOf.get(unesc(t).toLowerCase()); if (v === undefined) throw new Wrong(`[${t}]: 모르는 키입니다 (q, 스페이스, 왼쪽 화살표, 엔터 …)`); return v; }
    const hit = options?.find(([l, v]) => l === unesc(t)) ?? options?.find(([, v]) => v === unesc(t));
    if (hit) return hit[1];
    const kind = KINDS[menu];
    if (kind === 'object') { if (fixedOf.has(t)) return fixedOf.get(t); const id = cx.names.find('object', '', t); if (id !== null) return id; } else if (kind === 'var' || kind === 'list') { const r = findVar(t, cx, kind); if (r?.k === 'var') return r.id; } else if (kind === 'picture' || kind === 'sound') { const id = findAsset(t, cx, kind); if (id !== null) return id; } else if (kind) { const id = cx.names.find(kind, '', t); if (id !== null) return id; } else if (menu === 'blockCount') {
        if (t === '모든' || t === 'all') return 'all'; if (t === '자신' || t === 'self') return 'self';
        const o = cx.names.find('object', '', t); if (o !== null) return `object-${o}`; const s = cx.names.find('scene', '', t.replace(/^장면 *: */, '')); if (s !== null) return `scene-${s}`;
    }
    const what = { object: '오브젝트', var: '변수', list: '리스트', picture: '모양', sound: '소리', message: '신호', scene: '장면', table: '테이블' }[kind], all = k === 'o' ? options.map(([l]) => l) : kind ? [...cx.names.all(kind, ''), ...(cx.object !== null ? cx.names.all(kind, cx.object) : [])] : [], near = nearest(t, all);
    throw new Wrong(`[${t}]: ${what ? `그런 ${what}${fitted(' 이(가)', what).trim()} 없습니다` : '여기서 고를 수 없는 것입니다'}${near.length ? ` (비슷한 것: ${near.join(', ')})` : all.length && all.length < 20 ? ` (고를 수 있는 것: ${all.join(', ')})` : ''}`, 50);
}

/* ------------------------------------------------------ 값 만들기 --- */
/** 칸이 채워진 블록. slots: [칸 번호, 값] 들 */
export function filled(type, slots) { const b = BLOCKS[type], params = new Array(b.p.length).fill(null); for (const [i, v] of slots) params[i] = v; return B(type, params); }
const NUMBER = /-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/y, COLOUR = /#[0-9a-fA-F]{6}(?![0-9a-fA-F])/y, LETTER = /[A-Za-z가-힣_]/;
const calc = (op, a, b) => B('calc_basic', [a, op, b]);
const get = (r) => (r.k === 'local' ? B('get_func_variable', [r.id, null]) : r.k === 'param' ? B(`${r.yes ? 'boolean' : 'string'}Param_${r.id}`, []) : B('get_variable', [r.id, null]));
/** 블록 : 타입(값, 값) — 표에 없는 블록. 칸: 값, [선택], {json}, - (비움) */
const GENERIC = /^(?:블록|block)\s*:\s*([\w$]+)\s*\(/;
function generic(s, cx, read) {
    const m = GENERIC.exec(s);
    if (!m) return null;
    const open = m[0].length - 1, end = closing(s, open);
    if (end < 0) throw new Wrong('괄호의 짝이 맞지 않습니다');
    const p = BLOCKS[m[1]]?.p ?? [], params = parts(s.slice(open + 1, end)).map((a, i) => {
        if (a === '-') return null;
        if (a[0] === '{') return JSON.parse(a);
        if (a[0] === '[' && closing(a, 0) === a.length - 1) { const t = a.slice(1, -1); if (['o', 'd', 'k'].includes(p[i]?.[0])) return chosen(t, p[i], cx); if (p[i]?.[0] !== 'b' || !/^get_(pictures|sounds)$/.test(p[i][1])) return t.startsWith('=') && t.length > 1 ? unesc(t.slice(1)) : unesc(t); }
        return read(a, p[i]);
    });
    return { b: B(m[1], params), end: end + 1 };
}
/** 쉼표로 나눈 것 */
export function parts(s) {
    const out = [];
    let from = 0;
    for (let i = 0; i < s.length; i++) {
        const c = s[i];
        if (c === '\\') i++; else if (c === '"') i = quoteEnd(s, i); else if (c === '(' || c === '[') i = closing(s, i); else if (c === '{') { let n = 0; for (; i < s.length; i++) { if (s[i] === '"') i = quoteEnd(s, i); else if (s[i] === '{') n++; else if (s[i] === '}' && !--n) break; } } else if (c === ',') { out.push(s.slice(from, i).trim()); from = i + 1; }
        if (i < 0) throw new Wrong('따옴표나 괄호의 짝이 맞지 않습니다');
    }
    const last = s.slice(from).trim();
    if (last || out.length) out.push(last);
    return out;
}

/* ------------------------------------------------------ 일반 모드 --- */
/** 글 -> 조각: {t:'글', s} {t:'n'|'a', s} {t:'s', v} {t:'c', s} {t:'(' | '?(' | '[', s: 안의 글} */
function pieces(s) {
    const out = [], n = s.length;
    let run = '';
    const flush = () => { if (run.trim()) out.push({ t: '글', s: run.trim() }); run = ''; };
    for (let i = 0; i < n;) {
        const c = s[i];
        if (c === '(' || c === '[' || (c === '?' && s[i + 1] === '(')) {
            const josa = c === '(' && /^\((으\)로|이\)가|이\)라고)/.exec(s.slice(i, i + 6));
            if (josa) { run += josa[0]; i += josa[0].length; continue; }
            const at = c === '?' ? i + 1 : i, end = closing(s, at);
            if (end < 0) throw new Wrong(`괄호의 짝이 맞지 않습니다: ${s.slice(i, i + 30)}`);
            flush();
            out.push({ t: c === '?' ? '?(' : c, s: s.slice(at + 1, end), i, e: end + 1 });
            i = end + 1;
        } else if (c === '"') {
            const end = quoteEnd(s, i);
            if (end < 0) throw new Wrong(`따옴표의 짝이 맞지 않습니다: ${s.slice(i, i + 30)}`);
            flush();
            out.push({ t: 's', v: unquoted(s.slice(i, end + 1)), i, e: end + 1 });
            i = end + 1;
        } else if (((c >= '0' && c <= '9') || (c === '-' && s[i + 1] >= '0' && s[i + 1] <= '9')) && !LETTER.test(s[i - 1] ?? '') && !(c === '-' && /[\d)\]]/.test(s[i - 1] ?? ''))) {
            NUMBER.lastIndex = i;
            const m = NUMBER.exec(s)[0], e = i + m.length, deg = /^(°|도(?![가-힣]))/.exec(s.slice(e, e + 2));
            if (/[A-Za-z]/.test(s[e] ?? '')) { run += m; i = e; continue; }
            flush();
            out.push({ t: deg ? 'a' : 'n', s: m, i, e: e + (deg ? 1 : 0) });
            i = e + (deg ? 1 : 0);
        } else if (c === '#' && ((COLOUR.lastIndex = i), COLOUR.test(s))) { flush(); out.push({ t: 'c', s: s.slice(i, i + 7), i, e: i + 7 }); i += 7; } else if ((c === '을' && s.startsWith('을(를)', i)) || (c === '이' && s.startsWith('이(가)', i)) || (c === '과' && s.startsWith('과(와)', i))) { run += s.slice(i, i + 4); i += 4; } else { run += c; i++; }
    }
    flush();
    return out;
}
const OPS = { '+': ['calc_basic', 'PLUS', 5], '-': ['calc_basic', 'MINUS', 5], x: ['calc_basic', 'MULTI', 6], '×': ['calc_basic', 'MULTI', 6], '*': ['calc_basic', 'MULTI', 6], '/': ['calc_basic', 'DIVIDE', 6], '&': ['combine_something', '', 4],
    '=': ['boolean_basic_operator', 'EQUAL', 3], '==': ['boolean_basic_operator', 'EQUAL', 3], '!=': ['boolean_basic_operator', 'NOT_EQUAL', 3], '>': ['boolean_basic_operator', 'GREATER', 3], '<': ['boolean_basic_operator', 'LESS', 3], '>=': ['boolean_basic_operator', 'GREATER_OR_EQUAL', 3], '≥': ['boolean_basic_operator', 'GREATER_OR_EQUAL', 3], '<=': ['boolean_basic_operator', 'LESS_OR_EQUAL', 3], '≤': ['boolean_basic_operator', 'LESS_OR_EQUAL', 3],
    그리고: ['boolean_and_or', 'AND', 2], 또는: ['boolean_and_or', 'OR', 1] };
const joined = ([type, op], a, b) => (type === 'combine_something' ? B(type, [null, a, null, b, null]) : B(type, [a, op, b]));
/** [값, 기호, 값, 기호 …] 을 기호의 세기대로 묶음 */
function climb(list, at, min) {
    let left = list[at.i++];
    while (at.i < list.length && list[at.i][2] >= min) { const op = list[at.i++]; left = joined(op, left, climb(list, at, op[2] + 1)); }
    return left;
}
/** 일반 모드의 꼴 -> 찾을 글: '㉠' 처럼 조사를 하나로 한 것, 칸은 § */
const SHAPE = /\{(\d+)\}/g;
const BOOK = new Map();
for (const [, type, ko] of TABLE) {
    if (/^</.test(ko) || ['get_variable', 'get_func_variable', 'set_func_variable', 'combine_something', 'calc_basic', 'boolean_basic_operator', 'boolean_and_or'].includes(type)) continue;
    const slots = [...ko.matchAll(SHAPE)].map((m) => Number(m[1])), runs = ko.replace(/^:: | ::$/g, '').split(/\{\d+\}/), key = runs.map((r, i) => plain(r, i > 0)).join('§');
    (BOOK.get(key) ?? BOOK.set(key, []).get(key)).push({ type, slots, show: ko.replace(SHAPE, (_, i) => { const p = BLOCKS[type].p[i]; return p[0] === 'b' ? (p[2] ? '?( )' : '( )') : p[0] === 'o' && p[1].length < 8 ? `[${p[1].map((o) => o[0]).join('/')}]` : '[ ]'; }) });
}
/** 괄호를 벗겨도 뜻이 정해진 값 블록의 글: 이 글과 같은 이름의 변수는 ([이름] 값) 으로 적습니다 */
export const TAKEN = new Set([...BOOK].filter(([k]) => !k.includes('§')).map(([k]) => k));
/** 고르는 칸의 낱말들: [ ] 를 빼먹은 것을 알아보려고 */
const CHOICES = [...new Set(TABLE.flatMap(([, type]) => BLOCKS[type].p.filter((p) => p[0] === 'o').flatMap((p) => p[1].map((o) => o[0]))))].filter((w) => w.length > 1).sort((a, b) => b.length - a.length);
const SAID = [...BOOK.values()].flat().map((d) => d.show).concat('[변수] 을(를) ( ) (으)로 정하기', '<반복 10번>', '<반복 계속>', '<만일 ?( )>', '</만일>', '</반복>', '결괏값 ( )');
const keyFrom = (list) => list.map((p, i) => (p.t === '글' ? plain(p.s, i > 0) : i && list[i - 1].t !== '글' ? '\u0001' : '') + (p.t === '글' ? '' : '§')).join('').replace(/\u0001/g, '');

export class Korean {
    constructor(cx) { this.cx = cx; }
    /** 괄호 안의 글 -> 값 블록 (비었으면 null) */
    inside(raw, p) {
        const s = raw.trim();
        if (!s) return null;
        if (!TAKEN.has(s.replace(/\s+/g, ''))) { const r = findVar(s, this.cx); if (r) return get(r); }
        const g = GENERIC.test(s) && generic(s, this.cx, (a, q) => this.value(a, q));
        if (g) { if (g.end !== s.length) throw new Wrong(`이 글 뒤에 남는 것이 있습니다: ${s.slice(g.end)}`); return g.b; }
        return this.list(pieces(s), s, p, true);
    }
    value(s, p) { const list = pieces(s); return list.length === 1 && list[0].t !== '글' ? this.atom(list[0], p) : this.inside(s, p); }
    atom(x, p) {
        switch (x.t) {
            case 'n': return B('number', [x.s]);
            case 'a': return B('angle', [x.s]);
            case 's': return B('text', [x.v]);
            case 'c': return B(p?.[1] === 'text_color' ? 'text_color' : 'color', [x.s]);
            case '[': { const type = p?.[1]; if (type === 'get_pictures' || type === 'get_sounds') return B(type, [chosen(x.s, BLOCKS[type].p[0], this.cx)]); throw new Wrong(`[${x.s}]: 이 칸은 고르는 칸이 아니라 값이 들어가는 둥근 칸입니다. 변수라면 (${x.s}) 로 적습니다`, 40); }
            default: return this.inside(x.s, p);
        }
    }
    list(list, s, p, asValue) {
        if (list.length === 1 && list[0].t !== '글') return this.atom(list[0], p);
        // 점수 + 1 > 3
        const flat = [];
        let infix = list.length > 1;
        for (const [i, x] of list.entries()) {
            if (x.t === '글') { const op = Object.hasOwn(OPS, x.s) ? OPS[x.s] : null; if (!op || flat.length % 2 === 0) { infix = false; break; } flat.push(op); } else if (flat.length % 2 === 0) flat.push(x); else if (x.t === 'n' && x.s[0] === '-') flat.push(OPS['-'], { ...x, s: x.s.slice(1) }); else { infix = false; break; }
        }
        if (infix && flat.length % 2 === 1 && flat.length > 1) return climb(flat.map((x, i) => (i % 2 ? x : this.atom(x))), { i: 0 }, 0);
        const made = this.said(list, s, asValue);
        if (made) return made;
        const near = nearest(s.replace(/\([^()]*\)|\[[^[\]]*\]|"[^"]*"|\d+/g, ' '), SAID);
        if (list.every((x) => x.t === '글')) { const names = [...(this.cx.fn?.locals.keys() ?? []), ...(this.cx.fn?.params.keys() ?? []), ...this.cx.names.all('var', ''), ...(this.cx.object !== null ? this.cx.names.all('var', this.cx.object) : [])], like = nearest(s, names); if (asValue) throw new Wrong(`(${s}): 그런 변수나 값 블록이 없습니다${like.length ? ` (비슷한 변수: ${like.join(', ')})` : ''}`, 30); }
        const bare = list.filter((x) => x.t === '글').flatMap((x) => x.s.split(/\s*(?:[-+x×*/&=<>]|!=|>=|<=|그리고|또는)\s*/)).find((w) => w && findVar(w.trim(), this.cx));
        const box = bare ? null : CHOICES.filter((w) => s.includes(w)).map((w) => s.replace(w, `[${w}]`)).find((t) => { try { return this.said(pieces(t), t, asValue); } catch { return false; } });
        const other = box ? `\n      고르는 칸은 [ ] 로 감쌉니다: ${box}` : bare ? `\n      변수는 언제나 괄호로 감쌉니다: (${bare.trim()})` : /^\(.*\)\s*[-+*/]?=\s/.test(s) || /^(wait|send|show|hide|say|play|scene|return|[a-z]+ [-+]?=)\b/.test(s) ? '\n      전문 모드의 글 같습니다. 그러면 첫 줄이 <!CLTYPE EMCL 1.0 전문> 이어야 합니다. 일반 모드는 [점수] 에 10 만큼 더하기' : '';
        throw new Wrong(`모르는 블록입니다: ${s.slice(0, 80)}${other}${near.length && !other ? `\n      비슷한 블록: ${near.join(' · ')}` : ''}`);
    }
    /** 블록표나 함수에서 */
    said(list, s, asValue) {
        const atoms = list.filter((x) => x.t !== '글'), entries = BOOK.get(keyFrom(list)) ?? [];
        let wrong = null;
        for (const d of entries) {
            const kind = BLOCKS[d.type].k;
            if (asValue === null ? kind !== 'h' : asValue ? kind !== 'v' && kind !== 'b' && !(kind === 'c' && asValue === 'any') : kind !== 'c') continue;
            try {
                if (d.type === 'set_variable' || d.type === 'change_variable') { const r = atoms[0].t === '[' ? findVar(atoms[0].s.trim(), this.cx) : null; if (r?.k === 'local') { const v = this.atom(atoms[1], ['b', '']); return B('set_func_variable', [r.id, d.type === 'set_variable' ? v : calc('PLUS', get(r), v), null]); } if (r?.k === 'param') throw new Wrong(`[${atoms[0].s}]: 함수가 받은 값은 바꿀 수 없습니다. 지역 변수에 옮겨 담아 씁니다`, 60); }
                return filled(d.type, d.slots.map((i, n) => {
                    const p = BLOCKS[d.type].p[i], x = atoms[n];
                    if (p[0] === 'b') return [i, this.atom(x, p)];
                    if (x.t !== '[') throw new Wrong(`${d.show}: ${n + 1}번째 칸은 [ ] 로 고르는 칸입니다`, 20);
                    return [i, chosen(x.s, p, this.cx)];
                }));
            } catch (e) { if (!(e instanceof Wrong)) throw e; if (!wrong || e.far > wrong.far) wrong = e; }
        }
        // ([점수] 값)
        if (asValue && list.length === 2 && list[0].t === '[' && list[1].s === '값') { const t = list[0].s.trim(); if (t[0] === '=' && t.length > 1) return B('get_variable', [unesc(t.slice(1)), null]); const r = findVar(t, this.cx); if (r) return get(r); }
        const call = this.call(s, asValue);
        if (call) return call;
        if (wrong) throw wrong;
        return null;
    }
    /** 함수: 두배 10 · 함수: "이상한 이름(" 10 */
    call(s, asValue) {
        const hits = [], m = /^함수(\{\d+\})?\s*:\s*/.exec(s), rest = m ? s.slice(m[0].length) : s;
        if (m && /^["?([\d-]|^$/.test(rest)) {
            const list = pieces(rest), key = list.map((x) => (x.t === 's' ? 's' + x.v : '§')).join('\u0001');
            // (글자 값과 이름을 가르기: 함수의 꼴에 맞춰 봄)
            for (const f of this.cx.functions) { if (f.shape.length !== list.length) continue; if (f.shape.every((g, i) => (g.label === undefined ? true : list[i].t === 's' && list[i].v.trim() === g.label))) hits.push([f, f.shape.map((g, i) => (g.label === undefined ? list[i] : null)).filter(Boolean)]); }
            void key;
        } else for (const f of this.cx.callable(rest)) { const args = walk(f, rest); if (args) hits.push([f, args]); }
        const fit = hits.filter(([f]) => f.value === !!asValue), use = m?.[1] ? [fit[Number(m[1].slice(1, -1)) - 1]].filter(Boolean) : fit;
        if (!use.length) { if (hits.length) throw new Wrong(`함수 ${hits[0][0].says}: ${asValue ? '결괏값이 없는 함수라 값으로 쓸 수 없습니다' : '결괏값이 있는 함수라 ( ) 안에 값으로 씁니다'}`, 60); return null; }
        const [f, args] = use[0];
        return B(`func_${f.id}`, [...args.map((x) => this.atom(x, ['b', ''])), null]);
    }
    /** 시작 블록의 글 (:: 사이) */
    hat(s) { const g = GENERIC.test(s) && generic(s, this.cx, (a, q) => this.value(a, q)); if (g && g.end === s.length) return g.b; const list = pieces(s), b = this.said(list, s, null); if (!b) throw new Wrong(`모르는 시작 블록입니다: :: ${s} ::${nearest(s, [...BOOK.values()].flat().filter((d) => BLOCKS[d.type].k === 'h').map((d) => d.show)).map((x) => '\n      비슷한 것: ' + x).join('')}`); return b; }
    statement(s, loose) {
        const g = GENERIC.test(s) && generic(s, this.cx, (a, q) => this.value(a, q));
        if (g && g.end === s.length) return g.b;
        const list = pieces(s);
        if (list.length === 1 && list[0].t !== '글') { if (loose) return this.atom(list[0]); throw new Wrong('값만 혼자 있습니다: 값은 다른 블록의 칸에 넣습니다'); }
        return this.list(list, s, null, false);
    }
    bool(s) { const list = pieces(s); if (list.length !== 1 || list[0].t === '글') throw new Wrong(`판단은 ?( ) 안에 적습니다: ${s}`); return this.atom(list[0]); }
}
function walk(f, s) {
    let i = 0;
    const args = [], skip = () => { while (s[i] === ' ') i++; };
    for (const g of f.shape) {
        skip();
        if (g.label !== undefined) { if (!s.startsWith(g.label, i)) return null; i += g.label.length; if (i < s.length && !/[ ([?"]/.test(s[i])) return null; continue; }
        const rest = s.slice(i), c = rest[0];
        if (c === undefined) return null;
        let end;
        if (c === '(' || c === '[') end = closing(s, i); else if (c === '?' && s[i + 1] === '(') end = closing(s, i + 1); else if (c === '"') end = quoteEnd(s, i); else { const m = /^(-?\d+(\.\d+)?(e[+-]?\d+)?(°|도)?|#[0-9a-fA-F]{6})(?=\s|$)/.exec(rest); if (!m) return null; end = i + m[0].length - 1; }
        if (end < 0) return null;
        const [x, more] = pieces(s.slice(i, end + 1));
        if (!x || more || x.t === '글') return null;
        args.push(x);
        i = end + 1;
    }
    skip();
    return i === s.length ? args : null;
}

/* ------------------------------------------------------ 전문 모드 --- */
/** 꼴 -> [{w:'글자'} | {i:칸} | {i, o:[[값,낱말]]} | {i, v:정해진 값}] */
export function segsOf(pattern) {
    const out = [];
    for (const m of pattern.replace(/^:: | ::$/g, '').matchAll(/\{(\d+)(?:!(\w+)|:([^}]*))?\}|[A-Za-z_]+|\.\.|\+=|[^\s\w{}]|\s+/g)) {
        if (m[1] === undefined) { if (m[0].trim()) out.push({ w: m[0] }); } else if (m[2]) out.push({ i: +m[1], v: m[2] }); else if (m[3]) out.push({ i: +m[1], o: m[3].split('|').map((x) => x.split('=')) }); else out.push({ i: +m[1] });
    }
    return out;
}
const SAY = { h: new Map(), c: new Map(), v: new Map() }, POST = [];
export const RESERVED = new Set('and or not is self true false block 블록 last if else loop func object scene return local var list table signal'.split(' '));
for (const [, type, , en] of TABLE) {
    if (BY_HAND.has(type)) continue;
    const kind = BLOCKS[type].k === 'b' ? 'v' : BLOCKS[type].k;
    for (const pattern of en) {
        const segs = segsOf(pattern), first = segs.find((s) => s.v === undefined), d = { type, segs, show: pattern.replace(/\{\d+!\w+\}/g, '').replace(/\{\d+:([^}]*)\}/g, (_, o) => o.split('|').map((x) => x.split('=')[1]).join('/')).replace(/\{\d+\}/g, '…') };
        const heads = first.w ? [first.w] : first.o ? first.o.map((x) => x[1]) : null;
        if (!heads) { POST.push(d); continue; }
        for (const h of heads) { (SAY[kind].get(h) ?? SAY[kind].set(h, []).get(h)).push(d); RESERVED.add(h); }
    }
}
const SAID_EN = [...SAY.c.values(), ...SAY.v.values()].flat().map((d) => d.show).concat('(변수) = …', '(변수) += …', '[리스트].push(…)', '<loop 10>', '<if ?( )>', 'return …');
const INFIX = [['==', OPS['==']], ['!=', OPS['!=']], ['>=', OPS['>=']], ['<=', OPS['<=']], ['>', OPS['>']], ['<', OPS['<']], ['&', OPS['&']], ['+', OPS['+']], ['-', OPS['-']], ['*', OPS['*']], ['//', ['quotient_and_mod', 'QUOTIENT', 6]], ['/', OPS['/']], ['%', ['quotient_and_mod', 'MOD', 6]]];
const WORD = /[A-Za-z_가-힣][\w가-힣]*/y;

export class English {
    constructor(cx) { this.cx = cx; }
    start(s) { this.s = s; this.p = 0; this.far = null; return this; }
    fail(message, far = 0) { const e = new Wrong(message, far || this.p); if (!this.far || e.far > this.far.far) this.far = e; throw e; }
    ws() { while (this.s[this.p] === ' ') this.p++; }
    end() { this.ws(); return this.p >= this.s.length; }
    word() { WORD.lastIndex = this.p; return WORD.exec(this.s)?.[0] ?? null; }
    lit(w) { this.ws(); if (!this.s.startsWith(w, this.p) || (/\w$/.test(w) && /[\w가-힣]/.test(this.s[this.p + w.length] ?? ''))) this.fail(`'${w}' 이(가) 와야 합니다`); this.p += w.length; }
    group() { const end = closing(this.s, this.p); if (end < 0) this.fail('괄호의 짝이 맞지 않습니다', 1e6); const raw = this.s.slice(this.p + 1, end); this.p = end + 1; return raw; }
    sub(raw, slot) { const q = new English(this.cx).start(raw.trim()); if (q.end()) return null; const v = q.expr(0, slot); if (!q.end()) q.fail(`남는 글이 있습니다: ${q.s.slice(q.p)}`); return v; }
    tryAll(list, make) {
        const from = this.p;
        for (const d of list) { this.p = from; try { const r = make(d); if (r) return r; } catch (e) { if (!(e instanceof Wrong)) throw e; if (!this.far || e.far > this.far.far) this.far = e; } }
        this.p = from;
        return null;
    }
    /** 꼴에 맞춰 봄 */
    match(d, whole) {
        const slots = [];
        let minus = false;
        for (const g of d.segs) {
            if (g.v !== undefined) { slots.push([g.i, g.v]); continue; }
            if (g.w === '+=') { this.ws(); if (this.s.startsWith('-=', this.p)) { minus = true; this.p += 2; continue; } }
            if (g.w) { this.lit(g.w); continue; }
            const p = BLOCKS[d.type].p[g.i];
            this.ws();
            if (g.o) { const w = this.word(), hit = g.o.find((o) => o[1] === w); if (!hit) this.fail(`${g.o.map((o) => o[1]).join(', ')} 가운데 하나가 와야 합니다`); this.p += w.length; slots.push([g.i, hit[0]]); continue; }
            if (p[0] === 'b') { let v = this.expr(0, p); if (minus) { v = v?.type === 'number' ? B('number', [String(v.params[0]).replace(/^(-?)/, (m) => (m ? '' : '-'))]) : calc('MINUS', B('number', ['0']), v); minus = false; } slots.push([g.i, v]); continue; }
            if (this.s[this.p] !== '[') this.fail('[ ] 로 고르는 칸입니다');
            const at = this.p;
            try { slots.push([g.i, chosen(this.group(), p, this.cx)]); } catch (e) { if (e instanceof Wrong) e.far += at; throw e; }
        }
        if (whole && !this.end()) this.fail(`남는 글이 있습니다: ${this.s.slice(this.p)}`);
        return filled(d.type, slots);
    }
    expr(min, slot) {
        this.ws();
        let left;
        if (min <= 3 && this.word() === 'not') { this.p += 3; left = B('boolean_not', [null, this.expr(3), null]); } else left = this.primary(slot);
        for (;;) {
            this.ws();
            const w = this.word();
            if (w === 'and' || w === 'or') { const op = OPS[w === 'and' ? '그리고' : '또는']; if (op[2] < min) return left; this.p += w.length; left = joined(op, left, this.expr(op[2] + 1)); continue; }
            if (w === 'is') { if (min > 3) return left; this.p += 2; this.ws(); const t = { number: 'number', english: 'en', korean: 'ko' }[this.word()]; if (!t) this.fail('is 뒤에는 number, english, korean 이 옵니다'); this.p += this.word().length; left = B('is_type', [left, null, t, null]); continue; }
            const hit = INFIX.find(([o]) => this.s.startsWith(o, this.p) && this.s[this.p + o.length] !== '=');
            if (!hit || hit[1][2] < min) return left;
            this.p += hit[0].length;
            const right = this.expr(hit[1][2] + 1);
            left = hit[1][0] === 'quotient_and_mod' ? B('quotient_and_mod', [null, left, null, right, null, hit[1][1]]) : joined(hit[1], left, right);
        }
    }
    primary(slot) {
        this.ws();
        const s = this.s, c = s[this.p], from = this.p;
        let v;
        if ((c >= '0' && c <= '9') || (c === '-' && s[this.p + 1] >= '0' && s[this.p + 1] <= '9')) { NUMBER.lastIndex = from; const m = NUMBER.exec(s)[0]; this.p += m.length; const deg = /^(°|deg\b|도(?![가-힣]))/.exec(s.slice(this.p, this.p + 4)); if (deg) this.p += deg[0].length; return B(deg ? 'angle' : 'number', [m]); }
        if (c === '"') { const end = quoteEnd(s, from); if (end < 0) this.fail('따옴표의 짝이 맞지 않습니다', 1e6); this.p = end + 1; v = B('text', [unquoted(s.slice(from, end + 1))]); } else if (c === '#') { COLOUR.lastIndex = from; if (!COLOUR.test(s)) this.fail('색은 #ff0000 처럼 적습니다'); this.p += 7; return B(slot?.[1] === 'text_color' ? 'text_color' : 'color', [s.slice(from, from + 7)]); } else if (c === '(') v = this.paren(this.group().trim()); else if (c === '?' && s[this.p + 1] === '(') { this.p++; v = this.paren(this.group().trim()); } else if (c === '[') v = this.box(slot); else {
            const w = this.word();
            if (!w) this.fail(c === undefined ? '값이 빠졌습니다' : `값을 읽을 수 없습니다: ${s.slice(from, from + 20)}`);
            const g = (w === '블록' || w === 'block') && generic(s.slice(from), this.cx, (a, q) => this.sub(a, q));
            if (g) { this.p = from + g.end; return g.b; }
            v = this.tryAll(SAY.v.get(w) ?? [], (d) => this.match(d)) ?? (w === 'table' && s[from + 5] === '[' ? null : this.calling(w, true));
            if (!v) { if (this.far && this.far.far > from + 1) throw this.far; const near = nearest(w, [...RESERVED, ...this.cx.functions.map((f) => f.en)]); this.fail(`모르는 말입니다: ${w}${near.length ? ` (비슷한 것: ${near.join(', ')})` : ''}${findVar(w, this.cx) ? ` — 변수는 (${w}) 로 적습니다` : ''}`, from + 2); }
        }
        // 뒤에 붙는 것: 글[3]  글[2..5]
        while (s[this.p] === '[') { const [a, b] = this.range(this.group()); v = b === undefined ? B('char_at', [null, v, null, a, null]) : B('substring', [null, v, null, a, null, b, null]); }
        return v;
    }
    range(raw) { const q = new English(this.cx).start(raw.trim()), a = q.expr(0); q.ws(); if (q.s.startsWith('..', q.p)) { q.p += 2; const b = q.expr(0); if (!q.end()) q.fail('남는 글이 있습니다'); return [a, b]; } if (!q.end()) q.fail(`남는 글이 있습니다: ${q.s.slice(q.p)}`); return [a]; }
    paren(raw) {
        if (!raw) return null;
        const r = findVar(raw, this.cx);
        if (r) return get(r);
        if (raw[0] === '[' && closing(raw, 0) === raw.length - 1) { const t = raw.slice(1, -1).trim(); if (t[0] === '=' && t.length > 1) return B('get_variable', [unesc(t.slice(1)), null]); const q = findVar(t, this.cx); if (q) return get(q); }
        WORD.lastIndex = 0;
        if (WORD.exec(raw)?.[0] === raw && !RESERVED.has(raw)) { const near = nearest(raw, [...(this.cx.fn?.locals.keys() ?? []), ...(this.cx.fn?.params.keys() ?? []), ...this.cx.names.all('var', ''), ...(this.cx.object !== null ? this.cx.names.all('var', this.cx.object) : [])]); this.fail(`(${raw}): 그런 변수가 없습니다${near.length ? ` (비슷한 것: ${near.join(', ')})` : ''}`, 1e5); }
        try { return this.sub(raw); } catch (e) { if (e instanceof Wrong) e.far += this.p; throw e; }
    }
    /** [오브젝트].x  [리스트][3]  [리스트].len  [모양] */
    box(slot) {
        const from = this.p, raw = this.group().trim(), next = this.s[this.p];
        if (next === '.' || next === '[') {
            const r = raw[0] === '=' && raw.length > 1 ? { k: 'var', id: unesc(raw.slice(1)) } : findVar(raw, this.cx, 'list');
            if (next === '[' ) { if (!r) this.fail(`[${raw}]: 그런 리스트가 없습니다${nearest(raw, this.cx.names.all('list', '')).map((x) => ' · ' + x).join('')}`, 1e5); const [a, b] = this.range(this.group()); if (b !== undefined) this.fail('리스트에서는 한 항목만 읽습니다: [리스트][3]'); return B('value_of_index_from_list', [null, r.id, null, a, null]); }
            const m = /^\.(len|has)(?![\w가-힣])/.exec(this.s.slice(this.p, this.p + 5));
            if (m && r) { this.p += m[0].length; if (m[1] === 'len') return B('length_of_list', [null, r.id, null]); if (this.s[this.p] !== '(') this.fail('.has(값)'); return B('is_included_in_list', [null, r.id, null, this.sub(this.group()), null]); }
            this.p = from;
            const v = this.tryAll(POST, (d) => this.match(d));
            if (v) return v;
            throw this.far ?? new Wrong(`[${raw}] 뒤를 읽을 수 없습니다`);
        }
        if (slot?.[1] === 'get_pictures' || slot?.[1] === 'get_sounds') return B(slot[1], [chosen(raw, BLOCKS[slot[1]].p[0], this.cx)]);
        this.fail(`[${raw}]: 여기는 값이 들어가는 칸입니다. 변수라면 (${raw}) 로 적습니다`, from + 1);
    }
    calling(w, asValue) {
        const at = this.p + w.length;
        if (this.s[at] !== '(') return null;
        const f = this.cx.functions.find((q) => q.en === w);
        if (!f) return null;
        this.p = at;
        const args = parts(this.group()), want = f.shape.filter((g) => g.label === undefined).length;
        if (f.value !== asValue) this.fail(`함수 ${w}: ${asValue ? '결괏값이 없는 함수라 값으로 쓸 수 없습니다' : '결괏값이 있는 함수라 값으로 씁니다'}`, 1e5);
        if (args.length !== want) this.fail(`함수 ${w}: 값이 ${want}개 필요한데 ${args.length}개입니다`, 1e5);
        return B(`func_${f.id}`, [...args.map((a) => this.sub(a)), null]);
    }
    hat(s) { const g = GENERIC.test(s) && generic(s, this.cx, (a, q) => this.sub(a, q)); if (g && g.end === s.length) return g.b; this.start(s); const b = this.tryAll(SAY.h.get(this.word()) ?? [], (d) => this.match(d, true)); if (!b) throw this.far ?? new Wrong(`모르는 시작 블록입니다: :: ${s} :: (start, key [q], click, clone, scene, on [신호] …)`); return b; }
    statement(s, loose) {
        const g = GENERIC.test(s) && generic(s, this.cx, (a, q) => this.sub(a, q));
        if (g && g.end === s.length) return g.b;
        this.start(s);
        const w = this.word();
        if (loose) { try { const v = this.expr(0); if (this.end()) return v; } catch (e) { if (!(e instanceof Wrong)) throw e; } this.start(s); }
        if (w) {
            const b = this.tryAll(SAY.c.get(w) ?? [], (d) => this.match(d, true)) ?? this.calling(w, false);
            if (b) { if (!this.end()) this.fail('남는 글이 있습니다'); return b; }
            if (this.far) throw this.far;
            const near = nearest(s, [...SAID_EN, ...this.cx.functions.map((f) => f.en + '(…)')]);
            throw new Wrong(`모르는 블록입니다: ${s.slice(0, 80)}${near.length ? `\n      비슷한 것: ${near.join(' · ')}` : ''}${findVar(w, this.cx) ? `\n      변수는 (${w}) 로 적습니다` : ''}`);
        }
        if (s[0] === '(') {
            const raw = this.group().trim(), box = raw[0] === '[' ? raw.slice(1, -1).trim() : raw, r = box[0] === '=' && box.length > 1 ? { k: 'var', id: unesc(box.slice(1)) } : findVar(box, this.cx);
            if (!r) throw new Wrong(`(${raw}): 그런 변수가 없습니다${nearest(raw, [...(this.cx.fn?.locals.keys() ?? []), ...this.cx.names.all('var', '')]).map((x) => ' · ' + x).join('')}`);
            if (r.k === 'param') throw new Wrong(`(${raw}): 함수가 받은 값은 바꿀 수 없습니다. 지역 변수에 옮겨 담아 씁니다`);
            this.ws();
            const shown = this.word();
            if (r.k === 'var' && (shown === 'show' || shown === 'hide')) { this.p += 4; if (this.end()) return B(`${shown}_variable`, [r.id, null]); }
            const [op, v] = this.assign(), set = (x) => B(r.k === 'local' ? 'set_func_variable' : 'set_variable', [r.id, x, null]);
            if (op === '=') return set(v);
            if (r.k === 'var' && op === '+=') return B('change_variable', [r.id, v, null]);
            if (r.k === 'var' && op === '-=' && v?.type === 'number') return B('change_variable', [r.id, B('number', [String(v.params[0]).replace(/^(-?)/, (m) => (m ? '' : '-'))]), null]);
            return set(calc(SIGN[op], get(r), v));
        }
        if (s[0] === '[') {
            const raw = this.group().trim(), r = raw[0] === '=' && raw.length > 1 ? { id: unesc(raw.slice(1)) } : findVar(raw, this.cx, 'list');
            if (!r) throw new Wrong(`[${raw}]: 그런 리스트가 없습니다${nearest(raw, this.cx.names.all('list', '')).map((x) => ' · ' + x).join('')}`);
            if (this.s[this.p] === '[') {
                const from = this.p, [at] = this.range(this.group()), [op, v] = this.assign();
                if (op === '=') return B('change_value_list_index', [r.id, at, v, null]);
                this.s.slice(from);
                return B('change_value_list_index', [r.id, at, calc(SIGN[op], B('value_of_index_from_list', [null, r.id, null, structuredClone(at), null]), v), null]);
            }
            const m = /^\.(push|remove|insert)\(/.exec(this.s.slice(this.p));
            if (m) {
                this.p += m[0].length - 1;
                const a = parts(this.group()).map((x) => this.sub(x));
                if (!this.end()) this.fail('남는 글이 있습니다');
                if (a.length !== (m[1] === 'insert' ? 2 : 1)) throw new Wrong('[리스트].push(값) · .remove(번째) · .insert(번째, 값)');
                return m[1] === 'push' ? B('add_value_to_list', [a[0], r.id, null]) : m[1] === 'remove' ? B('remove_value_from_list', [a[0], r.id, null]) : B('insert_value_to_list', [a[1], r.id, a[0], null]);
            }
            this.ws();
            const shown = this.word();
            if (shown === 'show' || shown === 'hide') { this.p += 4; if (this.end()) return B(`${shown}_list`, [r.id, null]); }
        }
        throw this.far ?? new Wrong(`모르는 블록입니다: ${s.slice(0, 80)}`);
    }
    assign() { this.ws(); const op = /^([-+*/]?=)(?!=)/.exec(this.s.slice(this.p, this.p + 3))?.[1]; if (!op) this.fail('= 이나 += -= *= /= 이 와야 합니다'); this.p += op.length; const v = this.expr(0); if (!this.end()) this.fail(`남는 글이 있습니다: ${this.s.slice(this.p)}`); return [op, v]; }
    bool(s) { this.start(s); if (!s.startsWith('?(')) throw new Wrong(`판단은 ?( ) 안에 적습니다: ${s}`); const v = this.expr(0); if (!this.end()) this.fail(`남는 글이 있습니다: ${s.slice(this.p)}`); return v; }
    value(s, p) { return this.sub(s, p); }
}
const SIGN = { '+=': 'PLUS', '-=': 'MINUS', '*=': 'MULTI', '/=': 'DIVIDE' };
