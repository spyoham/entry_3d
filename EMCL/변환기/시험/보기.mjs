// 블록마다 보기 하나: 표(엑셀)에 적을 예이자, 모든 블록의 모든 선택지가 두 모드에서 글로 갔다가 그대로 돌아오는지 보는 시험
//   node 시험/보기.mjs
import { BLOCKS, TABLE, KEYS } from '../table.mjs';
import { collect } from '../work.mjs';
import { B, isBool } from '../read.mjs';
import { Writer } from '../write.mjs';
import { readBody, readerFor } from '../body.mjs';
import { sameList } from '../kit/exact.mjs';
import { esc, unesc, quoted, unquoted, quoteEnd } from '../words.mjs';

const param = (id, yes) => ({ type: yes ? 'function_field_boolean' : 'function_field_string', params: [{ type: `${yes ? 'boolean' : 'string'}Param_${id}`, params: [] }, null] });
export const project = {
    scenes: [{ id: 'sc01', name: '장면 1' }, { id: 'sc02', name: '게임' }], messages: [{ id: 'me01', name: '게임끝' }], tables: [{ id: 'ta01', name: '학생', fields: ['이름'], data: [] }],
    variables: [{ id: 'va01', name: '점수', value: 0, variableType: 'variable' }, { id: 'li01', name: '순위', variableType: 'list', array: [] }],
    objects: [{ id: 'ob01', name: '엔트리봇', scene: 'sc01', objectType: 'sprite', script: '[]', sprite: { pictures: [{ id: 'pi01', name: '걷기1' }], sounds: [{ id: 'so01', name: '야옹' }] }, entity: {} }, { id: 'ob02', name: '적', scene: 'sc01', objectType: 'sprite', script: '[]', sprite: { pictures: [], sounds: [] }, entity: {} }],
    functions: [{ id: 'fu01', localVariables: [{ id: 'lo01', name: '결과', value: 0 }], content: [[{ type: 'function_create', params: [{ type: 'function_field_label', params: ['두배', param('pa01')] }, null], statements: [[]] }]] }],
};
export const cx = (() => { const c = collect(project); return { ...c, object: 'ob01', fn: c.functions[0].fn }; })();
const PICK = { variables: 'va01', lists: 'li01', messages: 'me01', scenes: 'sc02', tables: 'ta01', fn: 'lo01', pictures: 'pi01', sounds: 'so01', textBoxWithSelf: 'self', spritesWithSelf: 'self', clone: 'self', blockCount: 'all', collision: 'ob02', fonts: null };
const value = (type, yes, v) => (type === 'get_pictures' ? B(type, ['pi01']) : type === 'get_sounds' ? B(type, ['so01']) : yes ? (BLOCKS[type]?.k === 'b' && type !== 'True' ? sample(type) : B('boolean_basic_operator', [B('get_variable', ['va01', null]), 'GREATER', B('number', ['5'])])) : ['number', 'angle', 'text', 'color', 'text_color'].includes(type) ? B(type, [v ?? { number: '10', angle: '90', text: '엔트리', color: '#ff0000', text_color: '#ff0000' }[type]]) : BLOCKS[type] && ['v', 'b'].includes(BLOCKS[type].k) ? sample(type) : B('text', ['엔트리']));
/** 그 블록의 보기. choose: { 칸: 값 } */
export function sample(type, choose = {}) {
    const d = BLOCKS[type], params = d.p.map((p, i) => (i in choose ? choose[i] : p[0] === 'b' ? value(p[1], p[2], p[3]) : p[0] === 'k' ? '81' : p[0] === 'o' ? p[1][0]?.[1] ?? null : p[0] === 'd' ? (p[1] in PICK && PICK[p[1]] !== null ? PICK[p[1]] : p[2].length ? p[2][0][1] : 'ob02') : null));
    if (type === 'boolean_basic_operator') { params[0] = B('get_variable', ['va01', null]); params[2] = B('number', ['5']); }
    if (type === 'repeat_inf') params.fill(null);
    const n = { repeat_basic: 1, repeat_inf: 1, repeat_while_true: 1, _if: 1, if_else: 2 }[type], inner = () => [B('bounce_wall', [null])];
    return n ? B(type, params, Array.from({ length: n }, inner)) : B(type, params);
}
/** 글: { lines, ok } */
export function spoken(b, en, loose = false) {
    const k = BLOCKS[b.type]?.k, w = new Writer(cx, en, new Set()), r = readerFor(cx, en), errors = [];
    let text, got;
    try {
        if (k === 'h') { text = w.hat(b); got = [r.hat(text.slice(3, -3))]; } else if (k === 'v' || k === 'b' || isBool(b)) { text = `${en ? 'say' : ''} ${w.slot(b, ['b', ''])}${en ? '' : ' 말하기'}`; const list = w.lines([B('dialog', [b, 'speak', null])]); got = [readBody(list.map((l, i) => [i, l.trim()]), r, en, errors).list[0]?.params[0]]; text = w.value(b).s; if (k === 'b' || isBool(b)) text = `?(${text})`; else if (!/^["(#[]/.test(text) && !en) text = `(${text})`; } else { const list = w.lines([b]); text = list.map((l) => l.trim()).join(' '); got = readBody(list.map((l, i) => [i, l.trim()]), r, en, errors, { loose }).list; }
    } catch (e) { return { text, ok: false, why: e.message }; }
    return { text, ok: !errors.length && sameList(got, [b]), why: errors[0]?.message };
}
if (process.argv[1]?.normalize('NFC').endsWith('보기.mjs')) {
    let n = 0, bad = 0, plain = 0;
    const tabled = new Set(TABLE.map(([, t]) => t)), look = (b) => { for (const en of [false, true]) { const r = spoken(b, en); n++; const generic = /(블록|block) : /.test(r.text ?? ''); if (generic && tabled.has(b.type)) plain++; if (!r.ok || (generic && tabled.has(b.type))) { bad += !r.ok; console.log(r.ok ? '그대로' : 'X', b.type, JSON.stringify(b.params).slice(0, 160), '→', r.text, r.why ?? ''); } } };
    for (const [type, d] of Object.entries(BLOCKS)) {
        if (d.k === 'l' || ['True', 'False'].includes(type)) { look(sample(type)); continue; }
        look(sample(type));
        d.p.forEach((p, i) => { for (const [, v] of p[0] === 'o' ? p[1] : p[0] === 'd' ? p[2] : p[0] === 'k' ? KEYS : []) look(sample(type, { [i]: v })); });
        // 빈 칸
        d.p.forEach((p, i) => { if (p[0] === 'b') look(sample(type, { [i]: null })); });
    }
    console.log(`${Object.keys(BLOCKS).length}블록, ${n}번: 틀림 ${bad}, 표에 있는데 그대로 적은 것 ${plain}`);
    // 모든 글자가 글로 갔다가 그대로 돌아오고, 눈에 안 보이는 글자는 글에 그대로 적히지 않는가
    let odd = 0;
    for (let c = 0; c < 65536; c++) for (const s of [String.fromCharCode(c), 'a' + String.fromCharCode(c) + 'b', '\\' + String.fromCharCode(c), String.fromCharCode(c) + 'u0041']) {
        const q = quoted(s), e = esc(s);
        if (unquoted(q) !== s || quoteEnd(q, 0) !== q.length - 1 || unesc(e) !== s || /[\x00-\x08\x0a-\x1f\x7f-\x9f\u2028\u2029\ufeff]/.test(q + e) || !(q + e).isWellFormed()) { if (odd++ < 5) console.log('글자', c, JSON.stringify([s, q, e])); }
    }
    console.log(`글자 65536개: 틀림 ${odd}`);
    process.exitCode = bad || odd ? 1 : 0;
}
