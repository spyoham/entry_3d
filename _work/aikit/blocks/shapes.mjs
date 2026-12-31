// Makes entry-ai-kit/tools/blocks.json out of all.json (dump.mjs): what every ordinary block of Entry takes.
//   type: [what it is, its places, the group that has to be loaded, how the editor writes it, [choices of each menu]]
//   what it is: v value, b yes / no, c command, h event, l loop (statements inside), w two of them; a capital letter: it may take more than a frame
//   places: v value, c condition, d choice or text, V variable, L list, M message, S scene, T table, O object, N sound, - nothing
import fs from 'node:fs';
const all = JSON.parse(fs.readFileSync(new URL('all.json', import.meta.url), 'utf8'));
const OLD = `stop_run ai_repeat_until_reach set_effect_amount set_effect set_entity_effect set_scale_percent change_scale_percent reset_project_timer change_to_nth_shape set_effect_volume set_object_order
rotate_by_angle rotate_by_angle_dropdown see_angle see_direction rotate_by_angle_time flip_arrow_horizontal flip_arrow_vertical see_angle_direction rotate_direction sound_something sound_something_second
sound_something_wait sound_something_second_wait change_opacity set_opacity angle True False get_pictures get_sounds get_table_fields color text_color options_for_list
calc_plus calc_minus calc_times calc_divide calc_mod calc_share boolean_equal boolean_bigger boolean_smaller boolean_comparison boolean_and boolean_or get_x_coordinate get_y_coordinate get_angle get_rotation_direction timer_variable`.split(/\s+/);
const WAITS = new Set(`wait_second move_xy_time locate_xy_time locate_object_time rotate_by_time direction_relative_duration dialog_time sound_something_wait_with_block sound_something_second_wait_with_block
sound_from_to_and_wait message_cast_wait ask_and_wait read_text_wait_with_block wait_until_true get_block_count get_translated_string check_language speech_to_text_convert timed_speech_to_text_convert`.split(/\s+/));
const CATS = new Set(['start', 'flow', 'moving', 'looks', 'brush', 'text', 'sound', 'judgement', 'calc', 'variable', 'func', 'analysis', 'expansion', 'ai_utilize']);
const GROUPS = new Set(['weather', 'festival', 'emergencyActionGuidelines', 'disasterAlert', 'audio', 'tts', 'translate', 'video', 'gestureRecognition', 'poseLandmarker', 'faceLandmarker', 'objectDetector']);
const MENU = { variables: 'V', lists: 'L', messages: 'M', scenes: 'S', tables: 'T', sounds: 'N', clone: 'O', collision: 'O' };
const place = (p) => {
    if (!p || typeof p !== 'object' || ['Indicator', 'Text', 'LineBreak'].includes(p.type)) return '-';
    if (p.type === 'Block') return p.accept === 'boolean' ? 'c' : 'v';
    if (p.type === 'DropdownDynamic') return MENU[p.menuName] ?? (/sprites|textBox/i.test(p.menuName) ? 'O' : 'd');
    return 'd';
};
const KIND = { basic: 'c', basic_without_next: 'c', basic_event: 'h', basic_string_field: 'v', basic_boolean_field: 'b', basic_loop: 'l', basic_double_loop: 'w' };
const out = {};
for (const [type, b] of Object.entries(all)) {
    const cats = b.menu ?? [];
    if (!(cats.some((c) => CATS.has(c)) || OLD.includes(type)) || !KIND[b.skeleton]) continue;
    const group = (b.notFor ?? []).map((g) => (g === 'weather_legacy' ? 'weather' : g)).find((g) => GROUPS.has(g)) ?? '';
    if ((b.notFor ?? []).includes('checker')) continue;             // (only for the makers of courses)
    if (cats.includes('ai_utilize') && !group) continue;            // (these need a model trained by hand)
    if (type === 'insert_data_for_test') continue;
    let kind = KIND[b.skeleton];
    if (WAITS.has(type) || cats.includes('expansion')) kind = kind.toUpperCase();
    const places = b.params.map(place).join('');
    const choices = b.params.map((p) => (p?.type === 'Dropdown' && Array.isArray(p.options) ? p.options.map((o) => [String(o[0]), o[1]]) : 0));
    const text = String(b.text ?? '').replace(/%(\d+)/g, (m, n) => (places[n - 1] === '-' ? b.params[n - 1]?.text ?? '' : m)).replace(/\s+/g, ' ').trim();
    out[type] = [kind, places, group, text, ...(choices.some(Boolean) ? [choices] : [])];
}
const file = new URL('../../../entry-ai-kit/tools/blocks.json', import.meta.url);
fs.writeFileSync(file, '{\n' + Object.entries(out).map(([t, v]) => JSON.stringify(t) + ':' + JSON.stringify(v)).join(',\n') + '\n}\n');
console.log(Object.keys(out).length, 'blocks', fs.statSync(file).size, 'bytes');
const groups = {};
for (const [t, v] of Object.entries(out)) (groups[v[2] || '-'] ??= []).push(t);
for (const [g, l] of Object.entries(groups)) console.log(g, l.length);
