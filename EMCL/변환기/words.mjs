// 글을 읽고 쓰는 데 쓰는 작은 것들: 조사, 이름, 괄호 짝. EMCL 변환기의 일부
/** 이름을 괄호 안에 그대로 적을 수 없을 때만 \ 를 붙입니다 */
export function esc(name) {
    let s = String(name ?? '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/"/g, '\\"').replace(/\{(\d+)\}$/, '\\{$1}').replace(/^=(?=.)/, '\\=').replace(/^ | $/g, '\\s');
    if (!balanced(s)) s = s.replace(/[()[\]]/g, '\\$&');
    return s || '\\e';
}
const unescOne = { n: '\n', s: ' ', e: '' };
export const unesc = (s) => s.replace(/\\(.)/gs, (_, c) => (c in unescOne ? unescOne[c] : c));
const PAIR = { '(': ')', '[': ']' };
/** s[i] 는 여는 괄호: 짝이 되는 닫는 괄호의 자리, 없으면 -1 */
export function closing(s, i) {
    const open = [];
    for (let k = i; k < s.length; k++) {
        const c = s[k];
        if (c === '\\') k++;
        else if (c === '"') { k = quoteEnd(s, k); if (k < 0) return -1; } else if (PAIR[c]) open.push(PAIR[c]);
        else if (c === ')' || c === ']') { if (open.pop() !== c) return -1; if (!open.length) return k; }
    }
    return -1;
}
export function quoteEnd(s, i) { for (let k = i + 1; k < s.length; k++) { if (s[k] === '\\') k++; else if (s[k] === '"') return k; } return -1; }
function balanced(s) { for (let k = 0; k < s.length; k++) { const c = s[k]; if (c === '\\') k++; else if (PAIR[c]) { k = closing(s, k); if (k < 0) return false; } else if (c === ')' || c === ']') return false; } return true; }

export const quoted = (v) => `"${String(v ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/\t/g, '\\t')}"`;
export const unquoted = (s) => s.slice(1, -1).replace(/\\(.)/gs, (_, c) => ({ n: '\n', r: '\r', t: '\t' })[c] ?? c);

/* ---- 조사: 블록의 '을(를)' 은 앞말에 맞는 하나로 적고, 읽을 때는 어느 쪽이든 받습니다 ---- */
const JOSA = { '㉠': ['을', '를'], '㉡': ['이', '가'], '㉢': ['으로', '로'], '㉣': ['과', '와'], '㉤': ['이라고', '라고'] };
const AT = [[/^(\(이\)라고|이라고|라고)/, '㉤'], [/^(을\(를\)|을|를)/, '㉠'], [/^(이\(가\)|\(이\)가|이|가)/, '㉡'], [/^(\(으\)로|으로|로)/, '㉢'], [/^(과\(와\)|과|와)/, '㉣']];
/** 칸 바로 뒤에 오는 글의 조사를 하나로: 견주기 위한 것. 띄어쓰기는 세지 않음 */
export function plain(run, afterSlot) { let s = run.replace(/\s+/g, ''); if (afterSlot) for (const [re, mark] of AT) if (re.test(s)) { s = s.replace(re, mark); break; } return s; }
/** 블록의 글(을(를) 이 든 것)을 앞말에 맞게 */
export function fitted(run, before) {
    const m = /^(\s*)(.*)$/s.exec(run);
    for (const [re, mark] of AT) { const hit = re.exec(m[2]); if (hit && (/\(/.test(hit[0]) || /^(\s|$)/.test(m[2].slice(hit[0].length)))) return m[1] + choose(JOSA[mark], before, mark) + m[2].slice(hit[0].length); }
    return run;
}
const DIGIT = { 0: 1, 1: 8, 2: 0, 3: 1, 4: 0, 5: 0, 6: 1, 7: 8, 8: 8, 9: 0 }, LETTER = { l: 8, r: 8, m: 1, n: 1 };
/** 끝소리: 0 없음, 8 ㄹ, 1 그 밖 */
function tail(before) {
    const c = before.replace(/[^가-힣0-9a-zA-Z]+$/, '').at(-1) ?? '';
    if (/[가-힣]/.test(c)) { const t = (c.charCodeAt(0) - 0xac00) % 28; return t === 0 ? 0 : t === 8 ? 8 : 1; }
    return DIGIT[c] ?? LETTER[c.toLowerCase()] ?? 0;
}
const choose = (two, before, mark) => { const t = tail(before); return t === 0 || (mark === '㉢' && t === 8) ? two[1] : two[0]; };

/** 비슷한 글 찾기 (잘못 적은 줄에 알려 줄 것) */
export function nearest(word, list, max = 3) {
    const grams = (s) => { const t = ` ${s.replace(/\s+/g, '').toLowerCase()} `, out = new Set(); for (let i = 0; i < t.length - 1; i++) out.add(t.slice(i, i + 2)); return out; };
    const a = grams(word);
    return list.map((x) => { const b = grams(x); let n = 0; for (const g of a) if (b.has(g)) n++; return [x, (2 * n) / (a.size + b.size)]; }).filter(([, v]) => v > 0.34).sort((p, q) => q[1] - p[1]).slice(0, max).map(([x]) => x);
}

/* ---- 이름과 id: 같은 이름이 또 있으면 두 번째부터 '이름{2}' ---- */
const AWAY = '\u0000';
export class Names {
    constructor() { this.byId = new Map(); this.byName = new Map(); this.count = new Map(); }
    add(kind, scope, name, id) {
        const at = `${kind}${AWAY}${scope}${AWAY}`, base = esc(name), n = (this.count.get(at + base) ?? 0) + 1;
        this.count.set(at + base, n);
        const label = n > 1 ? `${base}{${n}}` : base;
        if (id !== null) { if (!this.byId.has(at + id)) this.byId.set(at + id, label); this.byName.set(at + label, id); }
        return label;
    }
    label(kind, scope, id) { return this.byId.get(`${kind}${AWAY}${scope}${AWAY}${id}`) ?? null; }
    find(kind, scope, text) {
        const at = `${kind}${AWAY}${scope}${AWAY}`, hit = this.byName.get(at + text);
        if (hit !== undefined) return hit;
        const m = /^(.*?)(?<!\\)(\{\d+\})?$/s.exec(text);
        return this.byName.get(at + esc(unesc(m[1])) + (m[2] ?? '')) ?? null;
    }
    all(kind, scope) { const at = `${kind}${AWAY}${scope}${AWAY}`; return [...this.byName.keys()].filter((k) => k.startsWith(at)).map((k) => k.slice(at.length)); }
}
