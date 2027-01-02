// 블록표를 엑셀로 만들 자료(JSON)를 냄: node make-table.mjs 나올파일.json  (그다음 py make-table.py 나올파일.json 표.xlsx)
// 표의 예는 모두 변환기가 실제로 적은 글이고, 그 자리에서 다시 읽어 같은 블록이 되는지 봅니다.
import fs from 'node:fs';
import { BLOCKS, TABLE } from './table.mjs';
import { sample, spoken } from './시험/보기.mjs';

const WHY = {
    start_scene: "전문: goto → scene. goto 는 위치로 이동하기와 헷갈림", start_neighbor_scene: '전문: goto → scene',
    repeat_while_true: '끝에 쉬지 않고 / fast 를 붙일 수 있음 (줄임 1)', repeat_basic: '끝에 쉬지 않고 / fast 를 붙일 수 있음 (줄임 1)', if_else: '<아니면 만일 ?( )> / <else if ?( )> 를 더함 (줄임 2)',
    wait_until_true: '일반: 칸이 판단이므로 (값) → ?(판단)', stop_object: "일반: '이' → '이 블록의' (엔트리의 글 그대로)",
    add_effect_amount: '전문: alpha → transparency. 엔트리의 값은 투명도라서 alpha(불투명도)와 방향이 반대', change_effect_amount: '전문: alpha → transparency', change_brush_transparency: '전문: pen.alpha → pen.transparency', set_brush_tranparency: '전문: pen.alpha → pen.transparency',
    set_random_color: '전문: = random → random. random( , ) 과 구별', text_read: '전문: text[글상자] → [글상자].text. [대상].x 와 같은 꼴. 자신이면 text', text_prepend: '전문: 값을 괄호로 감쌈: .prepend( )', text_change_effect: '일반: 선택지를 엔트리의 글(가로줄·밑줄·기울임·두껍게, 켜기·끄기)로',
    sound_from_to: '전문: (a)..(b) → from a to b. ( )( ) 가 잇달아 오면 읽기 어려움', sound_from_to_and_wait: '전문: 위와 같음', get_sound_volume: '일반: □ 없앰 (칸이 없는 블록)', get_project_timer_value: '일반: □ 없앰 (칸이 없는 블록)', sound_silent_all: '전문: mute → sound stop. 음소거가 아니라 멈춤',
    True: '새로 더함 (초안에 없음)', False: '새로 더함 (초안에 없음)', set_func_variable: '새로 더함 (초안에 없음). 이름이 전역 변수와 같으면 지역 변수가 먼저', get_func_variable: '새로 더함 (초안에 없음). 이름이 같으면 지역. → (지역.이름), (전역.이름)',
    is_type: '일반: 글의 앞말에 맞춰 이/가', boolean_and_or: '안쪽 ?( ) 는 뜻이 하나일 때 뺌 (줄임 3)', boolean_basic_operator: '일반: = != > < >= <=', boolean_not: '',
    calc_basic: '안쪽 괄호는 뜻이 하나일 때 뺌 (줄임 3)', calc_operation: '전문: 16가지를 모두 정함 (초안은 4가지). 자주 쓰는 sin·cos·sqrt·abs 가 빠져 있었음', coordinate_object: '전문: 자신이면 [자신]. 을 뺌: x, y, dir', quotient_and_mod: '',
    combine_something: '일반: 과(와) … 을(를) 합친 값 → &. 네댓 개씩 이어 쓰는 일이 많음 (줄임 3)', change_string_case: '일반: 조사 을(를) 더함 (엔트리의 글 그대로)', get_variable: '일반: [변수] 값 → (변수). 값 블록과 이름이 같으면 ([대답] 값)',
    change_variable: '전문: 음수를 더할 때는 -= 1', set_variable: "일반: 를 → 을(를), 앞말에 맞는 하나로 적고 읽을 때는 어느 쪽이든. 전문: *= /= 도 됨 (줄임 4)", value_of_index_from_list: "", change_value_list_index: "일반: 빠진 '의' 를 더함. 전문: [순위][3] += 1 도 됨 (줄임 4)",
    add_value_to_list: '전문: 값을 괄호로 감쌈', remove_value_from_list: '전문: 값을 괄호로 감쌈', insert_value_to_list: '전문: 값을 괄호로 감쌈', is_included_in_list: '전문: 값을 괄호로 감쌈', set_value_from_cell: '전문: A1 → "A1". 칸에 값 블록이 들어감', get_value_from_cell: '전문: A1 → "A1"',
};
const NAME = { variables: '변수', lists: '리스트', messages: '신호', scenes: '장면', tables: '테이블', fn: '지역 변수', pictures: '모양', sounds: '소리', fonts: '글꼴', blockCount: '모든/자신/오브젝트/장면' };
const slot = (type, i) => { const p = BLOCKS[type].p[i]; if (p[0] === 'b') return p[2] ? '?(판단)' : p[1] === 'get_pictures' ? '[모양]' : p[1] === 'get_sounds' ? '[소리]' : p[1] === 'angle' ? '(각도)' : p[1] === 'color' || p[1] === 'text_color' ? '(색)' : '(값)'; if (p[0] === 'k') return '[키]'; if (p[0] === 'o') return `[${p[1].map((o) => o[0]).join('/')}]`; return type === 'open_table_chart' && Number(i) === 1 ? '[차트]' : `[${NAME[p[1]] ?? '오브젝트'}]`; };
const shown = (type, s) => s.replace(/\{(\d+)!\w+\}/g, '').replace(/\{(\d+):([^}]*)\}/g, (_, i, o) => o.split('|').map((x) => x.split('=')[1]).join('/')).replace(/\{(\d+)\}/g, (_, i) => (type === 'get_variable' ? '변수' : type === 'get_func_variable' ? '지역 변수' : type === 'change_variable' || type === 'set_variable' || type === 'set_func_variable' || /^(show|hide)_variable$/.test(type) ? (i === '0' ? '§' : slot(type, i)) : slot(type, i)));
const CLOSE = { repeat_basic: ['</반복>', '</loop>'], repeat_inf: ['</반복>', '</loop>'], repeat_while_true: ['</반복>', '</loop>'], _if: ['</만일>', '</if>'], if_else: ['</만일>', '</if>'] };
const both = (type) => [false, true].map((en) => { const r = spoken(sample(type), en); if (!r.ok) throw new Error(`${type}: ${r.text} ${r.why}`); return r.text; });
const basic = TABLE.map(([group, type, ko, en]) => {
    const c = CLOSE[type], a = shown(type, ko).replace('§', '[변수]'), b = en.map((x) => shown(type, x).replace('§', type === 'set_func_variable' ? '지역 변수' : '변수')).join('  /  ');
    const OPS = { calc_basic: ['(값) + - x / (값)', '(값) + - * / (값)'], boolean_basic_operator: ['(값) = != > < >= <= (값)', '(값) == != > < >= <= (값)'], boolean_and_or: ['?(판단) 그리고 / 또는 ?(판단)', '?(판단) and / or ?(판단)'] }[type];
    if (OPS) return [group, ...OPS, ...both(type), WHY[type] ?? '', type];
    return [group, ko.startsWith('::') || /^</.test(ko) ? (c ? `${a} … ${c[0]}` : a) : a, (c ? `${b} … ${c[1]}` : en[0].startsWith('::') || !b.startsWith('::') ? b : b), ...both(type), WHY[type] ?? '', type];
});
const text = (b) => b.t.replace(/%(\d+)/g, (_, n) => { const p = b.p[n - 1]; return !p || p[0] === 'i' ? '' : p[0] === 't' ? p[1] : '□'; }).replace(/\s+/g, ' ').trim();
const GROUP = { weather: '날씨', festival: '행사', emergencyActionGuidelines: '생활안전 국민행동요령', disasterAlert: '재난문자', audio: '오디오 감지·음성 인식', tts: '읽어주기', translate: '번역', video: '비디오 감지', gestureRecognition: '손 인식', poseLandmarker: '신체 인식', faceLandmarker: '얼굴 인식', objectDetector: '사물 인식' };
const rest = Object.entries(BLOCKS).filter(([, b]) => ['expansion', 'ai_utilize'].includes(b.m)).map(([type, b]) => [b.m === 'expansion' ? '확장' : '인공지능', GROUP[b.g] ?? '모델 학습', text(b), spoken(sample(type), false).text.replace(/\[=lo01\]/g, '-').replace(/\[=0\]/g, '[…]'), b.p.map((p, i) => (['o', 'd'].includes(p[0]) && (p[0] === 'o' ? p[1] : p[2]).length ? `${i + 1}번째 칸: ${(p[0] === 'o' ? p[1] : p[2]).slice(0, 12).map((o) => o[0]).join(', ')}${(p[0] === 'o' ? p[1] : p[2]).length > 12 ? ' …' : ''}` : '')).filter(Boolean).join('\n'), type]);
fs.writeFileSync(process.argv[2], JSON.stringify({ basic, rest }));
console.log(basic.length, rest.length);
