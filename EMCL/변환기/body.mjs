// 여러 줄 -> 실행 블록들: <반복 …> </반복>, <만일 …> <아니면> </만일>, # 메모. EMCL 변환기의 일부
import { B, Wrong, Korean, English } from './read.mjs';

/** 반복의 끝에 두면 프레임을 넘기지 않고 바로 다음 바퀴로 가는 블록 */
export const FAST = () => B('wait_until_true', [B('boolean_not', [null, B('continue_repeat', [null]), null]), null]);
export const memoOf = (value) => ({ width: 200, height: Math.min(260, 50 + value.split('\n').length * 16), value, readOnly: false, visible: true, display: true, movable: true, isOpened: false, deletable: 1 });
export const isMemo = (s) => s === '#' || s.startsWith('# ');
const TAGS = { 반복: 'loop', loop: 'loop', 만일: 'if', if: 'if', 블록: 'block', block: 'block' };
const KO = { loop: '반복', if: '만일', block: '블록' };

export const readerFor = (cx, en) => (en ? new English(cx) : new Korean(cx));
/** 줄 끝의 ' # 메모' (따옴표나 괄호 밖) */
function tailMemo(s) {
    if (!s.includes(' # ')) return [s, ''];
    let depth = 0;
    for (let i = 0; i < s.length; i++) {
        const c = s[i];
        if (c === '\\') i++; else if (c === '"') { do { i++; if (s[i] === '\\') i++; } while (i < s.length && s[i] !== '"'); } else if (c === '(' || c === '[') depth++; else if (c === ')' || c === ']') depth--; else if (c === '#' && !depth && s[i - 1] === ' ' && s[i + 1] === ' ') return [s.slice(0, i).trimEnd(), s.slice(i + 2)];
    }
    return [s, ''];
}
/**
 * lines: [[줄 번호, 글]] (앞뒤 빈칸은 떼고). errors: { line, message } 를 모음. inFunction: 결괏값 줄을 받음
 * -> { list, back, rest }  rest: 뒤에 아무 블록도 없는 메모들
 */
export function readBody(lines, reader, en, errors, { inFunction = false, loose = false } = {}) {
    const top = { kind: 'top', list: [] }, stack = [top];
    let memo = [], back;
    const now = () => stack.at(-1), put = (b) => { if (memo.length) { b.comment = memoOf(memo.join('\n')); memo = []; } now().list.push(b); return b; };
    const leave = () => { if (!memo.length) return; const f = now(), at = f.list.at(-1) ?? f.block; if (!at) return; const old = at.comment?.value; at.comment = memoOf((old ? [old, ...memo] : memo).join('\n')); memo = []; };
    const open = (tag, line) => {
        const m = /^(\S+)\s*(.*)$/s.exec(tag), [, name, rest] = m;
        if (name === '반복' || name === 'loop') {
            let s = rest.trim(), fast = false;
            s = s.replace(en ? /(^|\s+)fast$/ : /(^|\s+)쉬지 않고$/, () => { fast = true; return ''; }).trim();
            let b;
            const bool = (t) => reader.bool(t.trim());
            if (en) { const u = /^(until|while)\s*(.+)$/s.exec(s); b = s === '' ? B('repeat_inf', [null, null]) : u ? B('repeat_while_true', [bool(u[2]), u[1], null]) : B('repeat_basic', [reader.value(s, ['b', '']), null, null]); } else {
                const u = /^(\?\(.*\))\s*(?:(?:이 될 때)?\s*(까지)|(?:인)?\s*(동안))$/s.exec(s);
                if (s === '계속') b = B('repeat_inf', [null, null]); else if (u) b = B('repeat_while_true', [bool(u[1]), u[2] ? 'until' : 'while', null]); else if (/(번|[\d)])$/.test(s)) b = B('repeat_basic', [reader.value(s.replace(/번$/, '').trim(), ['b', '']), null, null]); else throw new Wrong(`<반복 …> 은 <반복 10번>, <반복 계속>, <반복 ?(…) 까지>, <반복 ?(…) 동안> 가운데 하나입니다: <${tag}>`);
            }
            if (b.type !== 'repeat_while_true') b.params.length = 2 - (b.type === 'repeat_inf');
            b.statements = [[]];
            put(b);
            stack.push({ kind: 'loop', list: b.statements[0], block: b, fast, line });
            return;
        }
        if (name === '만일' || name === 'if') { const b = put(B('_if', [reader.bool(rest.trim().replace(/\s*\(?이\)?라면$/, '')), null], [[]])); stack.push({ kind: 'if', list: b.statements[0], block: b, line }); return; }
        if (name === '아니면' || name === 'else') {
            const f = now();
            if (f.kind !== 'if' || f.last) throw new Wrong(`<${tag}> 은 <${en ? 'if' : '만일'} …> 안에 옵니다`);
            leave();
            const c = /^(?:만일|if)\s*(.+)$/s.exec(rest), b = f.block;
            b.type = 'if_else';
            b.params = [b.params[0], null, null];
            b.statements[1] = [];
            f.list = b.statements[1];
            if (!c) { if (rest) throw new Wrong(`<${tag}>: <${name}> 이거나 <${name} ${en ? 'if' : '만일'} ?(…)> 입니다`); f.last = true; return; }
            const inner = B('_if', [reader.bool(c[1].trim().replace(/\s*\(?이\)?라면$/, '')), null], [[]]);
            f.list.push(inner);
            f.block = inner;
            f.list = inner.statements[0];
            return;
        }
        if (name === '다음' || name === 'next') { const f = now(); if (f.kind !== 'block') throw new Wrong(`<${tag}> 은 <블록 : …> 안에 옵니다`); leave(); f.block.statements.push([]); f.list = f.block.statements.at(-1); return; }
        if (name === '블록' || name === 'block') { const b = reader.statement(tag); b.statements = [[]]; put(b); stack.push({ kind: 'block', list: b.statements[0], block: b, line }); return; }
        throw new Wrong(`모르는 태그입니다: <${tag}> (<반복 …>, <만일 …>, <아니면>${en ? ' → <loop …>, <if …>, <else>' : ''})`);
    };
    for (const [line, raw] of lines) {
        try {
            if (isMemo(raw)) { memo.push(raw.slice(2)); continue; }
            const [s, tail] = tailMemo(raw);
            if (tail) memo.push(tail);
            if (s[0] === '<' && s.at(-1) === '>') {
                if (s[1] !== '/') {
                    const deep = stack.length;
                    // (틀린 태그도 연 것으로 쳐서, 닫는 태그까지 틀렸다고 하지 않게)
                    try { open(s.slice(1, -1).trim(), line); } catch (e) { const kind = TAGS[/^<(\S+?)(?=[\s>])/.exec(s)?.[1]]; if (kind && stack.length === deep) stack.push({ kind, list: [], block: B('_if', [null, null], [[]]), line }); throw e; }
                    continue;
                }
                const name = s.slice(2, -1).trim(), kind = TAGS[name], f = now();
                if (!kind) throw new Wrong(`모르는 닫는 태그입니다: ${s}`);
                leave();
                if (f.kind !== kind) { const at = stack.findLastIndex((x) => x.kind === kind); if (at < 0) throw new Wrong(`${s}: 여는 태그가 없습니다`); errors.push({ line, message: `${s} 앞에 ${f.line}번째 줄의 <${en ? f.kind : KO[f.kind]} …> 를 닫는 태그가 빠졌습니다` }); stack.length = at + 1; }
                const g = stack.pop();
                if (g.fast) g.list.push(FAST());
                continue;
            }
            const ret = /^(?:결괏값|결과값|return)(?=[\s(?"])\s*(.*)$/s.exec(s);
            if (ret && inFunction) { if (stack.length > 1) throw new Wrong('결괏값은 함수의 맨 끝에 한 번만 적습니다 (엔트리의 함수는 중간에 끝나지 않습니다)'); leave(); back = reader.value(ret[1].trim(), ['b', '']); continue; }
            if (back !== undefined) throw new Wrong('결괏값 뒤에는 블록이 올 수 없습니다');
            if (s === '쉬지 않고 이번 반복 건너뛰기' || s === 'continue fast') { put(FAST()); continue; }
            put(reader.statement(s, loose));
        } catch (e) { if (!(e instanceof Wrong) && !(e instanceof SyntaxError)) throw e; errors.push({ line, message: e.message }); }
    }
    for (const f of stack.slice(1)) errors.push({ line: f.line, message: `닫는 태그가 없습니다: </${en ? f.kind : KO[f.kind]}>` });
    leave();
    return { list: top.list, back, rest: memo };
}
