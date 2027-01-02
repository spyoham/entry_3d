// 엔트리의 블록표(_work/aikit/blocks/all.json)에서 변환기가 쓰는 것만 뽑아 blocks.json 을 만듭니다: node make-blocks.mjs
import fs from 'node:fs';
const all = JSON.parse(fs.readFileSync(new URL('../../_work/aikit/blocks/all.json', import.meta.url), 'utf8')), out = {};
const { SHAPES } = await import('../../entry-ai-kit/tools/blocks.mjs');        // (인공지능·확장 블록이 어느 묶음인지)
const LITERALS = ['number', 'text', 'angle', 'color', 'text_color', 'True', 'False', 'get_pictures', 'get_sounds'];
const SHOWN = ['7y0y', '7dwq', '8el5', 'vx80', '4t48', 'null'];      // (보기로 든 오브젝트와 장면의 id)
for (const [type, b] of Object.entries(all)) {
    const menu = (b.menu ?? []).find((m) => m !== 'arduino');
    if (!menu && !LITERALS.includes(type)) continue;
    if (/Button$|_title(_|$)/.test(type) || ['function_name', 'check_object_property', 'check_block_execution', 'switch_scope', 'is_answer_submited', 'check_lecture_goal', 'check_variable_by_name', 'show_prompt', 'check_goal_success', 'positive_number', 'negative_number', 'wildcard_string', 'wildcard_boolean', 'register_score'].includes(type)) continue;
    const kind = { basic_string_field: 'v', basic_boolean_field: 'b', basic_event: 'h' }[b.skeleton] ?? 'c';
    const params = b.params.map((p, i) => {
        const options = (p.options ?? []).filter(([, v]) => !SHOWN.some((s) => String(v).endsWith(s))).map(([l, v]) => [String(l).trim(), String(v)]);
        if (p.type === 'Text') return ['t', p.text ?? ''];
        if (p.type === 'Indicator' || p.type === 'LineBreak') return ['i'];
        if (p.type === 'Block') return ['b', b.def?.[i]?.type ?? p.defaultType ?? '', p.accept === 'boolean', ...(typeof b.def?.[i]?.params?.[0] === 'string' || typeof b.def?.[i]?.params?.[0] === 'number' ? [String(b.def[i].params[0])] : [])];
        if (p.type === 'Keyboard') return ['k'];
        if (p.type === 'Dropdown') return ['o', options];
        if (p.type === 'DropdownDynamic') return ['d', typeof p.menuName === 'string' ? p.menuName : 'fn', options];
        return ['x'];
    });
    out[type] = { m: menu ?? '', k: kind, t: b.text, p: params, ...(SHAPES[type]?.group ? { g: SHAPES[type].group } : {}) };
}
out.$keys = all.is_press_some_key.params[0].options.map(([l, v]) => [String(l), String(v)]);
fs.writeFileSync(new URL('blocks.json', import.meta.url), JSON.stringify(out));
console.log(Object.keys(out).length - 1, '블록');
