// 블록 -> EMCL 의 글. 블록마다 블록표의 꼴을 씁니다. 표에 없거나 칸이 이상한 것(rough)은 '블록 : 타입(…)' 으로 그대로 적습니다.
// EMCL 변환기의 일부 (EMCL 은 ETUMS 님의 초안을 바탕으로 함)
import { BLOCKS, TABLE, KEYS, BY_HAND } from './table.mjs';
import { esc, quoted, fitted } from './words.mjs';
import { KINDS, FIXED, findVar, findAsset, isBool, segsOf, TAKEN } from './read.mjs';

const KO = new Map(TABLE.map(([, type, ko]) => [type, ko.replace(/^:: | ::$/g, '').split(/(\{\d+\})/).filter(Boolean).map((s) => (/^\{\d+\}$/.test(s) ? Number(s.slice(1, -1)) : s))]));
const EN = new Map(TABLE.filter(([, type]) => !BY_HAND.has(type)).map(([, type, , en]) => [type, en.map((p) => ({ text: p.replace(/^:: | ::$/g, ''), segs: segsOf(p) }))]));
const keyName = new Map(KEYS.map(([l, v]) => [v, l])), fixedName = new Map(FIXED.map(([l, v]) => [v, l]));
const CALC = { PLUS: ['+', '+', 5], MINUS: ['-', '-', 5], MULTI: ['x', '*', 6], DIVIDE: ['/', '/', 6] };
const IS = { EQUAL: ['=', '=='], NOT_EQUAL: ['!=', '!='], GREATER: ['>', '>'], LESS: ['<', '<'], GREATER_OR_EQUAL: ['>=', '>='], LESS_OR_EQUAL: ['<=', '<='] };
const numeral = (v) => /^-?\d+(\.\d+)?(e[+-]?\d+)?$/.test(String(v));
const bare = { id: 0, x: 0, y: 0, movable: 0, deletable: 0, emphasized: 0, readOnly: 0, copyable: 0, assemble: 0, extensions: 0, comment: 0 };
const shape = (b) => JSON.stringify(b, (k, v) => (k in bare || (k === 'statements' && !v?.length) ? undefined : typeof v === 'number' ? String(v) : v));
const same = (a, b) => shape(a) === shape(b);

/** 이름으로 가리킬 수 없는 칸이라 그대로 적어야 함 */
class Odd extends Error {}
const odd = () => { throw new Odd(); };
/** 끝에 '쉬지 않고 이번 반복 건너뛰기' 가 있는 반복: 한 프레임 안에서 돕니다 */
export const isFast = (b) => b?.type === 'wait_until_true' && b.params?.[0]?.type === 'boolean_not' && b.params[0].params?.[1]?.type === 'continue_repeat' && !b.comment && !b.params[0].comment;
const BRACKET = { object: 1, scene: 1, message: 1, table: 1 };

export class Writer {
    /** cx: 이름들(read.mjs 와 같음), en: 전문 모드, rough: 그대로 적을 블록들 */
    constructor(cx, en, rough) { Object.assign(this, { cx, en, rough }); }
    at(cx) { return new Writer({ ...this.cx, ...cx }, this.en, this.rough); }

    /* ---- 이름 ---- */
    nameOf(id, kind) {
        const { cx } = this, { names, fn, object } = cx, want = String(id), fits = (t) => { const r = findVar(t, cx, kind); return r && r.k === 'var' && r.id === want; };
        const own = object !== null ? names.label(kind, object, want) : null;
        if (own !== null) { if (fits(own)) return own; const who = names.label('object', '', object), t = `${who}.${own}`; if (fits(t)) return t; }
        const all = names.label(kind, '', want);
        if (all !== null) { if (fits(all)) return all; const t = `${this.en ? 'global' : '전역'}.${all}`; if (fits(t)) return t; }
        const owner = cx.ownerOf.get(want);
        if (owner !== undefined) { const t = `${names.label('object', '', owner)}.${names.label(kind, owner, want)}`; if (fits(t)) return t; }
        void fn;
        return `=${esc(want)}`;
    }
    localOf(id, yes) {
        const { fn } = this.cx;
        if (!fn) odd();
        const k = yes === undefined ? 'local' : 'param', label = (k === 'local' ? fn.localName : fn.paramName).get(String(id));
        if (label === undefined) odd();
        for (const t of [label, `${this.en ? k : k === 'local' ? '지역' : '매개'}.${label}`]) { const r = findVar(t, this.cx); if (r?.k === k && r.id === String(id)) return t; }
        return odd();
    }
    assetOf(id, kind) {
        const { cx } = this, { names, object } = cx, want = String(id), own = object !== null ? names.label(kind, object, want) : null;
        if (own !== null && findAsset(own, cx, kind) === want) return own;
        const owner = cx.ownerOf.get(want);
        if (owner !== undefined) { const t = `${names.label('object', '', owner)}.${names.label(kind, owner, want)}`; if (findAsset(t, cx, kind) === want) return t; }
        return `=${esc(want)}`;
    }
    /** 고르는 칸의 글 ([ ] 안). p: blocks.json 의 칸 */
    box(v, p) {
        if (v === null || v === undefined) return '';
        if (typeof v === 'object') return odd();
        const id = String(v), [k, menu, options] = p[0] === 'o' ? ['o', '', p[1]] : p;
        if (k === 'k') return keyName.has(id) ? esc(keyName.get(id)) : `=${esc(id)}`;
        const kind = KINDS[menu];
        if (kind === 'var' || kind === 'list') return this.nameOf(id, kind);
        if (kind === 'picture' || kind === 'sound') return this.assetOf(id, kind);
        if (kind === 'object' && fixedName.has(id)) return this.en ? id : fixedName.get(id);
        if (kind) return this.cx.names.label(kind, '', id) ?? `=${esc(id)}`;
        if (menu === 'blockCount') { if (id === 'all' || id === 'self') return this.en ? id : id === 'all' ? '모든' : '자신'; const m = /^(object|scene)-(.*)$/.exec(id), l = m && this.cx.names.label(m[1], '', m[2]); if (!l) return `=${esc(id)}`; return m[1] === 'scene' ? `장면: ${l}` : l; }
        const hit = options?.find(([, x]) => x === id);
        if (hit && options.filter(([l]) => l === hit[0]).length === 1 && !options.some(([, x]) => x === hit[0] && x !== id)) return esc(hit[0]);
        return `=${esc(id)}`;
    }

    /* ---- 값: { s, p } p: 기호의 세기, 9 는 괄호 없이 칸에 넣을 수 있는 것 ---- */
    value(b, p) {
        if (b === null || b === undefined) return { s: '()', p: 9 };
        if (typeof b !== 'object' || !b.type) return odd();
        if (this.rough.has(b)) return this.plainly(b);
        try { return this.known(b, p); } catch (e) { if (!(e instanceof Odd)) throw e; return this.plainly(b); }
    }
    plainly(b) { return { s: this.raw(b), p: 0 }; }
    /** 블록 : 타입(칸, 칸) */
    raw(b) {
        const q = BLOCKS[b.type]?.p ?? [], list = (b.params ?? []).map((v, i) => {
            if (v === null || v === undefined) return '-';
            if (typeof v === 'object') return v.type && !this.asJson?.has(b) ? this.slot(v, ['b', '']) : JSON.stringify(v);
            if (['o', 'd', 'k'].includes(q[i]?.[0])) { const t = this.box(v, q[i]); return `[${t}]`; }
            return `[=${esc(v)}]`;
        });
        while (list.at(-1) === '-') list.pop();
        return `${this.en ? 'block' : '블록'} : ${b.type}(${list.join(', ')})`;
    }
    /** 칸에 넣을 글 */
    slot(b, p, min = 0) {
        const e = this.value(b, p), yes = isBool(b);
        if (!this.en) return e.p === 9 ? e.s : `${yes ? '?(' : '('}${e.s})`;
        if (yes && min === 0) return /^\?\(/.test(e.s) ? e.s : `?(${e.s})`;
        return e.p > 0 && e.p >= min ? e.s : `(${e.s})`;
    }
    /** 판단 칸: 언제나 ?( ) */
    judge(b) { if (b === null || b === undefined) return '?()'; const e = this.value(b); return e.p === 9 && e.s.startsWith('?(') ? e.s : `?(${e.s})`; }
    infix(a, sign, c, p) { const l = this.operand(a, p), r = this.operand(c, p + 1); return { s: `${l} ${sign} ${r}`, p }; }
    operand(b, min) { const e = this.value(b); return e.p >= min ? e.s : `${isBool(b) ? '?(' : '('}${e.s})`; }
    known(b, p) {
        const q = b.params ?? [], t = b.type, { en } = this;
        switch (t) {
            case 'number': if (q.length === 1 && numeral(q[0])) return { s: String(q[0]), p: 9 }; return odd();
            case 'angle': if (numeral(q[0])) return { s: `${q[0]}°`, p: 9 }; return odd();
            case 'text': if (typeof q[0] === 'string' || typeof q[0] === 'number') return { s: quoted(q[0]), p: 9 }; return odd();
            case 'color': case 'text_color': if (/^#[0-9a-fA-F]{6}$/.test(q[0] ?? '')) return { s: q[0], p: 9 }; return odd();
            case 'get_pictures': case 'get_sounds': if (p?.[1] === t && typeof q[0] === 'string') return { s: `[${this.box(q[0], BLOCKS[t].p[0])}]`, p: 9 }; return odd();
            case 'get_variable': { if (q[0] === null || q[0] === undefined) return odd(); const n = this.nameOf(q[0], 'var'); return { s: n[0] === '=' || (!en && TAKEN.has(n.replace(/\s+/g, ''))) ? (en ? `([${n}])` : `([${n}] 값)`) : `(${n})`, p: 9 }; }
            case 'get_func_variable': { const n = this.localOf(q[0]); return { s: !en && TAKEN.has(n.replace(/\s+/g, '')) ? `(지역.${n})` : `(${n})`, p: 9 }; }
            case 'calc_basic': { const op = CALC[q[1]]; if (!op) return odd(); return this.infix(q[0], op[en ? 1 : 0], q[2], op[2]); }
            case 'boolean_basic_operator': { const op = IS[q[1]]; if (!op) return odd(); const e = this.infix(q[0], op[en ? 1 : 0], q[2], 4); return { s: e.s, p: 3 }; }
            case 'boolean_and_or': {
                const or = q[1] === 'OR'; if (!or && q[1] !== 'AND') return odd();
                // (그리고 와 또는 을 섞으면 언제나 괄호)
                const own = or ? 1 : 2, one = (x, min) => { const e = this.value(x); return e.p >= min && !(x?.type === 'boolean_and_or' && x.params[1] !== q[1]) ? e.s : `?(${e.s})`; };
                return { s: `${one(q[0], own)} ${en ? (or ? 'or' : 'and') : or ? '또는' : '그리고'} ${one(q[2], own + 1)}`, p: own };
            }
            case 'combine_something': { const e = this.infix(q[1], '&', q[3], 4); return e; }
        }
        const m = /^(string|boolean)Param_(.+)$/.exec(t);
        if (m) { const n = this.localOf(m[2], m[1] === 'boolean'); return { s: m[1] === 'boolean' ? `?(${n})` : !en && TAKEN.has(n.replace(/\s+/g, '')) ? `(매개.${n})` : `(${n})`, p: 9 }; }
        if (t.startsWith('func_')) return { s: this.call(b, true), p: en ? 9 : 0 };
        if (!BLOCKS[t] || !['v', 'b'].includes(BLOCKS[t].k)) return odd();
        if (en) switch (t) {
            case 'quotient_and_mod': { const op = { QUOTIENT: '//', MOD: '%' }[q[5]]; if (!op) return odd(); return this.infix(q[1], op, q[3], 6); }
            case 'boolean_not': { const e = this.value(q[1]); return { s: `not ${q[1] ? (e.p >= 3 ? e.s : `(${e.s})`) : '()'}`, p: 3 }; }
            case 'is_type': { const w = { number: 'number', en: 'english', ko: 'korean' }[q[2]]; if (!w || typeof q[0] === 'string') return odd(); return { s: `${this.operand(q[0], 4)} is ${w}`, p: 3 }; }
            case 'char_at': return { s: `${this.operand(q[1], 9)}[${this.value(q[3]).s}]`, p: 9 };
            case 'substring': return { s: `${this.operand(q[1], 9)}[${this.value(q[3]).s}..${this.value(q[5]).s}]`, p: 9 };
            case 'value_of_index_from_list': return { s: `[${this.list(q[1])}][${this.value(q[3]).s}]`, p: 9 };
            case 'length_of_list': return { s: `[${this.list(q[1])}].len`, p: 9 };
            case 'is_included_in_list': return { s: `[${this.list(q[1])}].has(${this.value(q[3]).s})`, p: 9 };
        }
        // 숫자 바로 뒤의 [3] 은 읽을 수 없음
        return { s: this.formed(b), p: en ? 9 : 0 };
    }
    list(id) { return typeof id === 'string' ? this.nameOf(id, 'list') : odd(); }
    /** 블록표의 꼴대로 */
    formed(b) {
        const q = b.params ?? [], def = BLOCKS[b.type];
        if (b.type !== 'get_project_timer_value') for (const [i, v] of q.entries()) { const k = def.p[i]?.[0]; if (v !== null && v !== undefined && (k === undefined || k === 't' || k === 'i' ? v !== '' : k === 'b' ? typeof v !== 'object' : typeof v === 'object')) odd(); }
        if (!this.en) {
            let s = '';
            for (const x of KO.get(b.type) ?? odd()) s += typeof x === 'string' ? (s ? (/[0-9]$/.test(s) && /^[A-Za-z]/.test(x) ? ' ' : '') + fitted(x, s) : x) : def.p[x][0] === 'b' ? (def.p[x][2] ? this.judge(q[x]) : this.slot(q[x], def.p[x])) : `[${this.box(q[x], def.p[x])}]`;
            return s;
        }
        for (const { text, segs } of EN.get(b.type) ?? odd()) {
            if (segs.some((g) => (g.v !== undefined && String(q[g.i]) !== g.v) || (g.o && !g.o.some((o) => o[0] === String(q[g.i]))))) continue;
            let k = 0;
            const holes = segs.filter((g) => g.w === undefined);
            return text.replace(/\{\d+[^}]*\}/g, () => { const g = holes[k++], v = q[g.i], p = def.p[g.i]; return g.v !== undefined ? '' : g.o ? g.o.find((o) => o[0] === String(v))[1] : p[0] === 'b' ? (p[2] ? this.judge(v) : this.slot(v, p)) : `[${this.box(v, p)}]`; }).replace(/\+= -(\d[\d.]*(?:e[+-]?\d+)?)$/, '-= $1');
        }
        return odd();
    }
    call(b, asValue) {
        const f = this.cx.functionById.get(b.type.slice(5));
        if (!f || f.value !== asValue) return odd();
        const n = f.shape.filter((g) => g.label === undefined).length, q = b.params ?? [];
        if (q.slice(n).some((x) => x !== null && x !== undefined) || q.slice(0, n).some((x) => x !== null && x !== undefined && typeof x !== 'object')) return odd();
        if (this.en) return `${f.en}(${Array.from({ length: n }, (_, i) => this.slot(q[i], ['b', ''])).join(', ')})`;
        let i = 0;
        const put = (say) => { i = 0; return f.shape.map((g) => (g.label === undefined ? (g.yes ? this.judge(q[i++]) : this.slot(q[i++], ['b', ''])) : say(g.label))).join(' '); };
        if (f.plainly) return put((l) => l);
        return `함수${f.nth > 1 ? `{${f.nth}}` : ''}: ${put(quoted)}`;
    }

    /* ---- 실행 블록 ---- */
    lines(list, ind = 0, out = []) {
        const pad = '  '.repeat(ind);
        for (const b of list ?? []) {
            (this.who ??= []).push([out.length, b]);
            for (const memo of memosOf(b)) for (const l of memo.split(/\r?\n/)) out.push(`${pad}# ${l}`.trimEnd());
            this.one(b, ind, pad, out);
        }
        return out;
    }
    one(b, ind, pad, out) {
        const { en } = this, q = b.params ?? [], st = b.statements ?? [], inside = (s) => this.lines(s, ind + 1, out);
        const made = (f) => { if (this.rough.has(b)) return null; try { return f(); } catch (e) { if (!(e instanceof Odd)) throw e; return null; } };
        if (/^repeat_(basic|inf|while_true)$/.test(b.type)) {
            const body = st[0] ?? [], fast = isFast(body.at(-1)) && !this.rough.has(body.at(-1)), tail = fast ? (en ? ' fast' : ' 쉬지 않고') : '';
            const head = made(() => {
                if (b.type === 'repeat_inf') return en ? `loop${tail}` : `반복 계속${tail}`;
                if (b.type === 'repeat_basic') return en ? `loop ${this.slot(q[0], ['b', ''], 1)}${tail}` : `반복 ${this.slot(q[0], ['b', ''])}번${tail}`;
                if (q[1] !== 'until' && q[1] !== 'while') return odd();
                return en ? `loop ${q[1]} ${this.judge(q[0])}${tail}` : `반복 ${this.judge(q[0])} ${q[1] === 'until' ? '까지' : '동안'}${tail}`;
            });
            if (head) { out.push(`${pad}<${head}>`); inside(fast ? body.slice(0, -1) : body); out.push(`${pad}</${en ? 'loop' : '반복'}>`); return; }
        }
        if (b.type === '_if' || b.type === 'if_else') {
            let c = b, head = made(() => `${en ? 'if' : '만일'} ${this.judge(q[0])}`);
            if (head) {
                out.push(`${pad}<${head}>`);
                for (;;) {
                    inside(c.statements?.[0]);
                    if (c.type === '_if') break;
                    const rest = c.statements?.[1] ?? [], next = rest.length === 1 && /^(_if|if_else)$/.test(rest[0].type) && !rest[0].comment && !this.rough.has(rest[0]) ? rest[0] : null;
                    const more = next && made(() => `${en ? 'else if' : '아니면 만일'} ${this.judge(next.params?.[0])}`);
                    if (!more) { out.push(`${pad}<${en ? 'else' : '아니면'}>`); inside(rest); break; }
                    out.push(`${pad}<${more}>`);
                    c = next;
                }
                out.push(`${pad}</${en ? 'if' : '만일'}>`);
                return;
            }
        }
        if (isFast(b) && !this.rough.has(b)) { out.push(`${pad}${en ? 'continue fast' : '쉬지 않고 이번 반복 건너뛰기'}`); return; }
        const line = made(() => this.statement(b)) ?? this.raw(b);
        if (!st.some((s) => s?.length)) { out.push(pad + line); return; }
        out.push(`${pad}<${line}>`);
        st.forEach((s, i) => { if (i) out.push(`${pad}<${en ? 'next' : '다음'}>`); inside(s); });
        out.push(`${pad}</${en ? 'block' : '블록'}>`);
    }
    statement(b) {
        const q = b.params ?? [], t = b.type, { en } = this;
        if ((b.statements ?? []).some((s) => s?.length)) return odd();
        if (t.startsWith('func_')) return this.call(b, false);
        if (t === 'set_func_variable' || t === 'set_variable' || t === 'change_variable') {
            if (typeof q[0] !== 'string') return odd();
            const local = t === 'set_func_variable', n = local ? this.localOf(q[0]) : this.nameOf(q[0], 'var'), v = q[1];
            if (!en) return `[${n}]${t === 'change_variable' ? ` 에 ${this.slot(v, ['b', ''])} 만큼 더하기` : `${fitted(' 을(를) ', n)}${this.slot(v, ['b', ''])}${fitted(' (으)로 정하기', this.slot(v, ['b', '']))}`}`;
            const left = n[0] === '=' ? `([${n}])` : `(${n})`;
            if (t === 'change_variable') { const s = this.slot(v, ['b', '']); return s[0] === '-' && v.type === 'number' ? `${left} -= ${s.slice(1)}` : `${left} += ${s}`; }
            const own = v?.type === 'calc_basic' && !this.rough.has(v) && !v.comment && v.params[0]?.type === (local ? 'get_func_variable' : 'get_variable') && v.params[0].params[0] === q[0] && !this.rough.has(v.params[0]) ? CALC[v.params[1]] : null;
            if (own && (local || own[2] === 6 || (own[1] === '-' && v.params[2]?.type !== 'number'))) return `${left} ${own[1]}= ${this.slot(v.params[2], ['b', ''])}`;
            return `${left} = ${this.slot(v, ['b', ''])}`;
        }
        if (!BLOCKS[t] || BLOCKS[t].k !== 'c') return odd();
        if (en) switch (t) {
            case 'show_variable': case 'hide_variable': { const n = this.nameOf(q[0] ?? odd(), 'var'); return `${n[0] === '=' ? `([${n}])` : `(${n})`} ${t.slice(0, 4)}`; }
            case 'show_list': case 'hide_list': return `[${this.list(q[0])}] ${t.slice(0, 4)}`;
            case 'add_value_to_list': return `[${this.list(q[1])}].push(${this.value(q[0]).s})`;
            case 'remove_value_from_list': return `[${this.list(q[1])}].remove(${this.value(q[0]).s})`;
            case 'insert_value_to_list': return `[${this.list(q[1])}].insert(${this.value(q[2]).s}, ${this.value(q[0]).s})`;
            case 'change_value_list_index': {
                const left = `[${this.list(q[0])}][${this.value(q[1]).s}]`, v = q[2], a = v?.type === 'calc_basic' && !this.rough.has(v) && !v.comment ? v.params[0] : null;
                if (a?.type === 'value_of_index_from_list' && a.params[1] === q[0] && same(a.params[3], q[1]) && !this.rough.has(a) && CALC[v.params[1]]) return `${left} ${CALC[v.params[1]][1]}= ${this.slot(v.params[2], ['b', ''])}`;
                return `${left} = ${this.slot(v, ['b', ''])}`;
            }
        }
        return this.formed(b);
    }
    hat(b) { if (!this.rough.has(b)) try { return `:: ${this.formed(b)} ::`; } catch (e) { if (!(e instanceof Odd)) throw e; } return `:: ${this.raw(b)} ::`; }
}
/** 블록에 붙은 메모들 (그 칸에 든 블록의 것도) */
export function memosOf(b) {
    const out = [], go = (x) => { if (!x || typeof x !== 'object') return; if (typeof x.comment?.value === 'string' && x.comment.value.trim()) out.push(x.comment.value); for (const p of x.params ?? []) go(p); };
    go(b);
    return out;
}
void BRACKET;
