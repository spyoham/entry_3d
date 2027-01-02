// EMCL 1.0 의 블록표. 변환기와 엑셀 표(make-table.mjs)가 모두 이것을 씁니다.
// 일반 모드의 글은 엔트리 블록의 글 그대로입니다(blocks.json 에서 옴). 여기에는 전문 모드의 약자를 적습니다.
//   {0} 그 블록의 0번 칸 · {1:START=start|STOP=stop} 고르는 것마다 낱말이 다름 · {1!self} 그 칸이 self 일 때만 (글에는 안 나옴)
// EMCL 은 ETUMS 님의 초안(2027-01-02)을 바탕으로 합니다.
import fs from 'node:fs';
export const BLOCKS = JSON.parse(fs.readFileSync(new URL('blocks.json', import.meta.url), 'utf8'));
export const KEYS = BLOCKS.$keys;
delete BLOCKS.$keys;

const OWN = '{3:x=x|y=y|rotation=dir|direction=movedir|size=size|picture_index=costume|picture_name=costumeName}';
const EFFECT = '{0:color=color|brightness=brightness|transparency=transparency}';
const ROWS = {
    시작: {
        when_run_button_click: ':: start ::', when_some_key_pressed: ':: key {1} ::', mouse_clicked: ':: mousedown ::', mouse_click_cancled: ':: mouseup ::', when_object_click: ':: click ::', when_object_click_canceled: ':: clickup ::',
        when_message_cast: ':: on {1} ::', message_cast: 'send {0}', message_cast_wait: 'send {0} wait', when_scene_start: ':: scene ::', start_scene: 'scene {0}', start_neighbor_scene: 'scene {0:next=next|prev=prev}',
    },
    흐름: {
        wait_second: 'wait {0}', repeat_basic: '<loop {0}>', repeat_inf: '<loop>', repeat_while_true: '<loop {1:until=until|while=while} {0}>', stop_repeat: 'break', continue_repeat: 'continue', _if: '<if {0}>', if_else: '<if {0}> … <else>',
        wait_until_true: 'wait until {0}', stop_object: 'stop {0:all=all|thisOnly=self|thisThread=this|otherThread=others|other_objects=objects}', restart_project: 'restart', when_clone_start: ':: clone ::', create_clone: ['{0!self}clone self', 'clone {0}'], delete_clone: 'delclone', remove_all_clones: 'delclone all',
    },
    움직임: {
        move_direction: 'move {0}', bounce_wall: 'bounce', move_x: 'x += {0}', move_y: 'y += {0}', move_xy_time: 'x, y += {1}, {2} ~{0}', locate_x: 'x = {0}', locate_y: 'y = {0}', locate_xy: 'x, y = {0}, {1}', locate_xy_time: 'x, y = {1}, {2} ~{0}',
        locate: 'x, y = {0}', locate_object_time: 'x, y = {1} ~{0}', rotate_relative: 'dir += {0}', direction_relative: 'movedir += {0}', rotate_by_time: 'dir += {1} ~{0}', direction_relative_duration: 'movedir += {1} ~{0}', rotate_absolute: 'dir = {0}', direction_absolute: 'movedir = {0}', see_angle_object: 'look {0}', move_to_angle: 'move {1} at {0}',
    },
    생김새: {
        show: 'show', hide: 'hide', dialog_time: '{2:speak=say|think=think} {0} ~{1}', dialog: '{1:speak=say|think=think} {0}', remove_dialog: 'say off', change_to_some_shape: 'costume = {0}', change_to_next_shape: 'costume {0:next=next|prev=prev}',
        add_effect_amount: `${EFFECT} += {1}`, change_effect_amount: `${EFFECT} = {1}`, erase_all_effects: 'effects clear', change_scale_size: 'size += {0}', set_scale_size: 'size = {0}', stretch_scale_size: '{0:WIDTH=width|HEIGHT=height} += {1}', reset_scale_size: 'size reset', flip_x: 'flip ud', flip_y: 'flip lr',
        change_object_index: 'layer {0:FRONT=top|FORWARD=up|BACKWARD=down|BACK=bottom}',
    },
    붓: {
        brush_stamp: 'stamp', start_drawing: 'pen on', stop_drawing: 'pen off', set_color: 'pen.color = {0}', change_thickness: 'pen.size += {0}', set_thickness: 'pen.size = {0}', start_fill: 'fill on', stop_fill: 'fill off', set_fill_color: 'fill.color = {0}', set_random_color: 'pen.color random',
        change_brush_transparency: 'pen.transparency += {0}', set_brush_tranparency: 'pen.transparency = {0}', brush_erase_all: 'pen clear',
    },
    글상자: {
        text_read: ['{0!self}text', '{0}.text'], text_write: 'text = {0}', text_append: 'text += {0}', text_prepend: 'text.prepend({0})', text_change_effect: 'text.{0:strike=strike|underLine=underline|fontItalic=italic|fontBold=bold} {1:on=on|off=off}', text_change_font: 'text.font = {0}', text_change_font_color: 'text.color = {0}', text_change_bg_color: 'text.bg = {0}', text_flush: 'text clear',
    },
    소리: {
        sound_something_with_block: 'play {0}', sound_something_second_with_block: 'play {0} ~{1}', sound_from_to: 'play {0} from {1} to {2}', sound_something_wait_with_block: 'play {0} wait', sound_something_second_wait_with_block: 'play {0} ~{1} wait', sound_from_to_and_wait: 'play {0} from {1} to {2} wait',
        get_sound_duration: 'duration({1})', get_sound_volume: 'volume', sound_volume_change: 'volume += {0}', sound_volume_set: 'volume = {0}', get_sound_speed: 'speed', sound_speed_change: 'speed += {0}', sound_speed_set: 'speed = {0}', sound_silent_all: 'sound stop {0:all=all|thisOnly=self|other_objects=objects}', play_bgm: 'bgm {0}', stop_bgm: 'bgm off',
    },
    판단: {
        True: 'true', False: 'false', is_clicked: 'mousedown', is_object_clicked: 'clicked', is_press_some_key: 'key {0}', reach_something: 'touch {1}', is_type: '{0} is {2:number=number|en=english|ko=korean}', boolean_basic_operator: '{0} == != > < >= <= {2}', boolean_and_or: '{0} and / or {2}', boolean_not: 'not {1}',
        is_boost_mode: 'boost', is_current_device_type: 'device is {0:desktop=desktop|tablet=tablet|mobile=phone}', is_touch_supported: 'touchable',
    },
    계산: {
        calc_basic: '{0} + - * / {2}', calc_rand: 'random({1}, {3})', coordinate_mouse: 'mouse.{1:x=x|y=y}', coordinate_object: [`{1!self}${OWN}`, `{1}.${OWN}`], quotient_and_mod: '{1} // % {3}',
        calc_operation: '{3:square=square|root=sqrt|sin=sin|cos=cos|tan=tan|asin_radian=asin|acos_radian=acos|atan_radian=atan|log=log|ln=ln|unnatural=frac|floor=floor|ceil=ceil|round=round|factorial=factorial|abs=abs}({1})',
        get_project_timer_value: 'timer', choose_project_timer_action: 'timer {1:START=start|STOP=stop|RESET=reset}', set_visible_project_timer: 'timer {1:SHOW=show|HIDE=hide}', get_date: 'now.{1:YEAR=year|MONTH=month|DAY=date|DAY_OF_WEEK=day|HOUR=hour|MINUTE=min|SECOND=sec}', distance_something: 'distance({1})', get_user_name: 'userid', get_nickname: 'nickname',
        length_of_string: 'len({1})', count_match_string: 'count({0}, {2})', combine_something: '{1} & {3}', char_at: '{1}[{3}]', substring: '{1}[{3}..{5}]', index_of_string: 'find({1}, {3})', replace_string: 'replace({1}, {3}, {5})', reverse_of_string: 'reverse({1})', change_string_case: '{3:toUpperCase=upper|toLowerCase=lower}({1})',
        get_block_count: 'blocks({0})', change_rgb_to_hex: 'hex({0}, {1}, {2})', change_hex_to_rgb: 'rgb({0}).{1:r=r|g=g|b=b}', get_boolean_value: 'value({0})',
    },
    자료: {
        ask_and_wait: 'ask {0}', get_canvas_input_value: 'answer', set_visible_answer: 'answer {0:SHOW=show|HIDE=hide}', get_variable: '({0})', change_variable: '({0}) += {1}', set_variable: '({0}) = {1}', show_variable: '({0}) show', hide_variable: '({0}) hide',
        value_of_index_from_list: '{1}[{3}]', add_value_to_list: '{1}.push({0})', remove_value_from_list: '{1}.remove({0})', insert_value_to_list: '{1}.insert({2}, {0})', change_value_list_index: '{0}[{1}] = {2}', length_of_list: '{1}.len', is_included_in_list: '{1}.has({3})', show_list: '{0} show', hide_list: '{0} hide',
    },
    함수: { set_func_variable: '({0}) = {1}', get_func_variable: '({0})' },
    데이터분석: {
        append_row_to_table: 'table{0}.add {1:ROW=row|COL=col}', insert_row_to_table: 'table{0}.insert {2:ROW=row|COL=col} {1}', delete_row_from_table: 'table{0}.delete {2:ROW=row|COL=col} {1}', set_value_from_table: 'table{0}[{1}, {2}] = {3}', save_current_table: 'table{0}.save', get_table_count: 'table{0}.{1:ROW=rows|COL=cols}',
        get_value_from_table: 'table{0}[{1}, {2}]', get_value_from_last_row: 'table{0}[last, {1}]', calc_values_from_table: 'table{0}[{1}].{2:SUM=sum|MAX=max|MIN=min|AVG=avg|STDEV=std|MEDIAN=median}', open_table: 'table{0}.open', open_table_wait: 'table{0}.open ~{1}', open_table_chart: 'table{0}.chart {1}', close_table_chart: 'chart off',
        get_coefficient: 'table{0}.corr({1}, {2})', set_value_from_cell: 'table{0}.cell({1}) = {2}', get_value_from_cell: 'table{0}.cell({1})', get_value_v_lookup: 'table{0}.lookup({1}, {2}, {3})',
    },
};
/** 손으로 읽고 쓰는 것: 기호나 태그로 적는 블록 */
export const BY_HAND = new Set(['repeat_basic', 'repeat_inf', 'repeat_while_true', '_if', 'if_else', 'boolean_basic_operator', 'boolean_and_or', 'boolean_not', 'is_type', 'calc_basic', 'quotient_and_mod', 'combine_something', 'char_at', 'substring', 'get_variable', 'change_variable', 'set_variable', 'show_variable', 'hide_variable',
    'value_of_index_from_list', 'add_value_to_list', 'remove_value_from_list', 'insert_value_to_list', 'change_value_list_index', 'length_of_list', 'is_included_in_list', 'show_list', 'hide_list', 'set_func_variable', 'get_func_variable']);
/** [분류, 블록 id, 일반 모드의 꼴, 전문 모드의 꼴들] */
export const TABLE = Object.entries(ROWS).flatMap(([group, rows]) => Object.entries(rows).map(([type, en]) => [group, type, koreanOf(type), [en].flat()]));

/** 엔트리 블록의 글에 칸 번호를 넣은 것: 'x 좌표를 {0} 만큼 바꾸기' */
function koreanOf(type) {
    const b = BLOCKS[type];
    const s = b.t.replace(/%(\d+)/g, (_, n) => { const p = b.p[n - 1]; return !p || p[0] === 'i' ? '' : p[0] === 't' ? p[1] : `{${n - 1}}`; }).replace(/\s+/g, ' ').trim();
    if (type === 'repeat_basic') return '<반복 {0}번>';
    if (type === 'repeat_inf') return '<반복 계속>';
    if (type === 'repeat_while_true') return '<반복 {0} 까지> · <반복 {0} 동안>';
    if (type === '_if') return '<만일 {0}>';
    if (type === 'if_else') return '<만일 {0}> … <아니면>';
    if (type === 'get_variable' || type === 'get_func_variable') return '({0})';
    if (type === 'combine_something') return '{1} & {3}';
    return b.k === 'h' ? `:: ${s} ::` : s;
}
