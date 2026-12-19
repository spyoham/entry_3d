// The blocks of older Entry versions (no longer in the palette, but old works still carry them and
// the engine still runs them) against the real Entry engine: turning and direction, the old effect
// and pen-opacity blocks, the blocks a lesson hides, and the event blocks that never fire.
// Compared after every block: the object's rotation and direction, its effects and its pen's
// opacity; and at the end the lists, every object's place, and whether the work stopped by an error.
//   node test/legacy.mjs [--show]
import { openRealEntry, pagePrepare, pageStart, pageStop } from './real/entry.mjs';
import * as b from './real/build.mjs';
import { serveSources } from './real/mine.mjs';

const show = process.argv.includes('--show');
/** A picture of one clear dot. */
const DOT = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const B = b.B;
const self = (what) => B('coordinate_object', [null, 'self', null, what]);

/** name -> (project, out, note) => the blocks of the main object's script (after the event block). `note()` writes the object's state down. */
const works = {
    'turning': (p, out, note) => [
        B('rotate_by_angle', [b.n(30), null]), note(), B('rotate_by_angle', [b.s('-400.5'), null]), note(), B('rotate_by_angle', [b.s('abc'), null]), note(),
        B('rotate_by_angle_dropdown', ['45', null]), note(), B('rotate_by_angle_dropdown', ['180', null]), note(),
        B('see_angle', [b.n(120), null]), note(), B('see_angle', [b.n(-30), null]), note(), B('see_angle', [b.n(725), null]), note(),
        B('rotate_direction', [b.n(33), null]), note(), B('rotate_direction', [b.n(-500), null]), note(),
        B('flip_arrow_horizontal', [null]), note(), B('flip_arrow_vertical', [null]), note(), B('flip_arrow_vertical', [null]), note(),
        B('see_angle_direction', [b.n(77), null]), note(), B('see_angle_direction', [b.n(-200), null]), note(),
        B('rotate_by_angle', [b.n(12.5), null]), B('see_angle_direction', [b.n(0), null]), note(),
    ],
    'facing another object': (p, out, note) => {
        const blocks = [];
        // the other object right, left, above, below, and at the very spot
        for (const [x, y] of [[100, 50], [-100, 50], [-60, -80], [60, -80], [0, 70], [0, -70], [0, 0], [35, 0], [-35, 0]]) {
            const id = p.object(`at ${x} ${y}`, [], { x, y });
            blocks.push(B('see_direction', [id, null]), note());
        }
        blocks.push(B('move_x', [b.n(40), null]), B('move_y', [b.n(-25), null]), B('see_direction', [p.objects[0].id, null]), note());
        return blocks;
    },
    'facing an object that is not there': () => [B('rotate_by_angle', [b.n(10), null]), B('see_direction', ['nobody', null]), B('rotate_by_angle', [b.n(10), null])],
    'turning in time': (p, out, note) => [
        B('rotate_by_angle_time', [b.n(2), 0.05, null]), note(),
        B('rotate_by_angle_time', [b.n(2), 0.1, null]), note(),
        B('rotate_by_angle_time', [b.n(2), 0, null]), note(),
        B('rotate_by_angle_time', [b.n(2), 0.01, null]), note(),
    ],
    'turning in time, the other way': (p, out, note) => [B('rotate_by_angle', [b.n(5), null]), note(), B('rotate_by_angle_time', [b.n(1), -0.05, null]), note()],
    'effects and the pen': (p, out, note) => [
        B('set_effect_volume', ['color', b.n(30), null]), note(), B('set_effect_volume', ['color', b.n(400), null]), note(), B('set_effect_volume', ['color', b.n(-555.5), null]), note(),
        B('set_effect_volume', ['brightness', b.n(40), null]), note(), B('set_effect_volume', ['brightness', b.n(90), null]), note(), B('set_effect_volume', ['brightness', b.n(-300), null]), note(),
        B('set_effect_volume', ['opacity', b.n(-30), null]), note(), B('set_effect_volume', ['opacity', b.n(55), null]), note(), B('set_effect_volume', ['opacity', b.n(-250), null]), note(),
        B('set_effect_volume', ['opacity', b.n(40), null]), note(),
        B('set_effect_volume', ['blur', b.n(40), null]), note(), B('set_effect_volume', ['lens', b.n(40), null]), note(),
        B('change_opacity', [b.n(-30), null]), note(), B('change_opacity', [b.n(-90), null]), note(), B('change_opacity', [b.n(45.5), null]), note(), B('change_opacity', [b.n(300), null]), note(),
        B('set_opacity', [b.n(55), null]), note(), B('set_opacity', [b.n(-5), null]), note(), B('set_opacity', [b.n(500), null]), note(), B('set_opacity', [b.s('x'), null]), note(),
        B('erase_all_effects', [null]), note(),
    ],
    'the old picture block': (p, out, note) => [
        B('change_to_nth_shape', ['pic_two', null]), b.waitSec(0), B('change_to_nth_shape', ['pic_three', null]), b.waitSec(0),
        B('change_to_nth_shape', ['pic_one', null]), b.waitSec(0), B('change_to_nth_shape', ['two', null]), b.waitSec(0),
        B('change_to_nth_shape', ['3', null]), b.waitSec(0), B('change_to_nth_shape', [null, null]), b.waitSec(0), note(),
    ],
    'the old picture block, a picture that is not there': (p, out, note) => [B('change_to_nth_shape', ['pic_two', null]), b.waitSec(0), B('change_to_nth_shape', ['pic_none', null]), b.waitSec(0), note()],
    'what a lesson hides': (p, out, note) => [
        B('hidden', ['x', null]), b.push(out, 1),
        B('hidden_loop', [null, null], [[b.push(out, 'never')]]), b.push(out, 2),
        B('hidden_loop2', ['x', null], [[b.push(out, 'never')]]), b.push(out, 3),
        B('hidden_if_else', ['x', null, null], [[b.push(out, 'never')], [b.push(out, 'never')]]), b.push(out, 4),
        B('hidden_if_else2', ['x', null, null, 'y'], [[b.push(out, 'never')], [b.push(out, 'never')]]), b.push(out, 5),
        B('set_object_order', ['0', null]), b.push(out, 6),
        b.push(out, B('hidden_string', ['x'])), b.push(out, b.join('<', B('hidden_string', ['x']))), b.push(out, b.add(B('hidden_string', ['x']), 5)),
        b.push(out, b.strlen(B('hidden_boolean', ['x']))),
        b.ifelse(B('hidden_boolean', ['x']), [b.push(out, 'yes')], [b.push(out, 'no')]),
        b.ifelse(B('boolean_shell', ['x']), [b.push(out, 'yes')], [b.push(out, 'no')]),
        b.ifelse(b.not(B('boolean_shell', ['x'])), [b.push(out, 'yes')], [b.push(out, 'no')]),
        b.ifelse(b.or(B('hidden_boolean', ['x']), b.T()), [b.push(out, 'yes')], [b.push(out, 'no')]),
        b.repeat(2, [B('hidden', ['x', null])]), b.push(out, 7),
        note(),
    ],
    // a script under an event block that has no event never runs
    'events that never come': (p, out) => {
        p.object('sleeper', [
            [B('press_some_key', [null, '81', null]), b.push(out, 'key')],
            [B('hidden_event', ['x', null]), b.push(out, 'hidden')],
            b.onStart(b.push(out, 'sleeper started')),
        ]);
        return [b.waitSec(0), b.push(out, 'main'), b.push(out, B('get_block_count', ['all']))];
    },
    'the old true and false': (p, out) => [b.push(out, 'before'), b.ifelse(B('true_or_false', ['true']), [b.push(out, 'yes')], [b.push(out, 'no')]), b.push(out, 'after')],
    'the old false': (p, out) => [b.push(out, 'before'), b.push(out, B('true_or_false', ['false'])), b.push(out, 'after')],
};

function project(name) {
    const p = new b.Project(name);
    const out = p.list('out');
    const seen = p.list('seen');
    const done = p.variable('done', 0);
    const main = p.object('main', []);
    // what the blocks can read of the object; the effects and the pen are read from outside (see pageNote)
    const note = () => b.push(seen, b.join(b.join(self('rotation'), '/'), self('direction')));
    const body = works[name](p, out, note);
    // the main object has pictures (a text box has no effects in Entry: an effect block stops the work there)
    const o = p.objects.find((x) => x.id === main);
    o.script = JSON.stringify([b.onStart(...body, b.setv(done, 1))]);
    o.objectType = 'sprite';
    o.sprite.pictures = ['one', 'two', 'three'].map((n) => ({ id: `pic_${n}`, name: n, fileurl: DOT, imageType: 'png', dimension: { width: 1, height: 1 } }));
    o.selectedPictureId = 'pic_one';
    Object.assign(o.entity, { width: 1, height: 1, regX: 0.5, regY: 0.5 });
    return p.json();
}

/* ------------------------------------------------------------------- both sides --- */

const text = (v) => (typeof v === 'number' ? String(Math.round(v * 1e9) / 1e9) : String(v));

/** In the engine's frame: one frame, then what the main object looks like. */
async function pageTickNote() {
    const E = window.Entry;
    if (!E.engine.isState('run')) return false;
    window.__gate.open = true;
    try { E.engine.update(); } finally { window.__gate.open = false; }
    await new Promise((r) => setTimeout(r, 0));
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
    if (!E.engine.isState('run')) return false;
    const list = (name) => E.variableContainer.lists_.find((l) => l.getName() === name).getArray().map((x) => `${typeof x.data}:${String(x.data)}`);
    const e = E.container.getAllObjects().find((o) => o.name === 'main').entity;
    const num = (v) => (typeof v === 'number' ? String(Math.round(v * 1e9) / 1e9) : String(v));
    window.__last = {
        out: list('out'), seen: list('seen'), done: String(E.variableContainer.variables_.find((v) => v.getName() === 'done').getValue()),
        look: [num(e.effect.hue), num(e.effect.hsv), num(e.effect.brightness), num(e.effect.alpha), e.brush ? num(e.brush.opacity) : 'no pen', e.picture && e.picture.id].join(' '),
        objects: E.container.getAllObjects().map((o) => `${o.name}: ${num(o.entity.getX())} ${num(o.entity.getY())} ${num(o.entity.getRotation())} ${num(o.entity.getDirection())}`),
    };
    (window.__looks ||= []).push(window.__last.look);
    return window.__last.done !== '1';
}
/** In the accelerator's page: the same. */
async function pageMine({ project, ticks }) {
    const vm = new window.AccelVm(project, { mode: 'entry', clock: 'frame', tessvm: false });
    const list = (name) => vm.lists[vm.model.lists.findIndex((l) => l.name === name)];
    const num = (v) => (typeof v === 'number' ? String(Math.round(v * 1e9) / 1e9) : String(v));
    let last = { out: [], seen: [], done: '0', look: '', objects: [] };
    const looks = [];
    vm.start();
    for (let i = 0; i < ticks && vm.running; i++) {
        vm.tick();
        await new Promise((r) => setTimeout(r, 0));
        if (!vm.running) break;
        const e = vm.targets.find((t) => t.name === 'main').entity;
        last = {
            out: list('out').map((v) => `${typeof v}:${String(v)}`), seen: list('seen').map((v) => `${typeof v}:${String(v)}`),
            done: String(vm.globalGet[vm.model.globals.findIndex((v) => v.name === 'done')]()),
            look: [num(e.hue), num(e.hsv), num(e.brightness), num(e.alpha), e.brush ? num(e.brush.opacity) : 'no pen', e.picture && e.picture.id].join(' '),
            objects: vm.targets.map((t) => `${t.name}: ${num(t.entity.x)} ${num(t.entity.y)} ${num(t.entity.rotation)} ${num(t.entity.direction)}`),
        };
        looks.push(last.look);
        if (last.done === '1') break;
    }
    return { ...last, looks, errors: vm.errors.length, messages: vm.errors.map((e) => String(e.message)), unknown: vm.unknown.map(([type]) => type) };
}

const real = await openRealEntry();
const served = await serveSources();
const mine = await real.context.newPage();
await mine.goto(served.base + '/test/real/mine.html');
await mine.waitForFunction(() => window.accelReady === true, null, { timeout: 30000 });
const { page, frame } = await real.enginePage();

let bad = 0;
let values = 0;
const TICKS = 60;
for (const name of Object.keys(works)) {
    const json = project(name);
    // the engine stops a work for an error only once in 300 ms
    await new Promise((r) => setTimeout(r, 350));
    await frame.evaluate(pagePrepare, { project: json, seed: null });
    await frame.evaluate(() => { window.__last = { out: [], seen: [], done: '0', look: '', objects: [] }; window.__looks = []; });
    await frame.evaluate(pageStart);
    for (let i = 0; i < TICKS; i++) if (!(await frame.evaluate(pageTickNote))) break;
    const theirs = await frame.evaluate(() => ({ ...window.__last, looks: window.__looks, errors: window.__errors.length, messages: window.__errors }));
    await frame.evaluate(pageStop);
    const ours = await mine.evaluate(pageMine, { project: json, ticks: TICKS });
    const differ = [];
    const lists = (label, a, c) => {
        const n = Math.max(a.length, c.length);
        values += n;
        for (let i = 0; i < n; i++) if (a[i] !== c[i]) differ.push(`${label} ${i + 1}: entry ${a[i]}, mine ${c[i]}`);
    };
    // what a block reads of a rotation goes through arithmetic on both sides: as numbers, to nine places
    const round = (list) => list.map((v) => v.replace(/-?\d+\.\d{6,}(?:e-?\d+)?/g, (m) => text(Number(m))));
    lists('value', theirs.out, ours.out);
    lists('state', round(theirs.seen), round(ours.seen));
    lists('object', theirs.objects, ours.objects);
    lists('effects and pen, frame', theirs.looks, ours.looks);
    if (theirs.done !== ours.done) differ.push(`done: entry ${theirs.done}, mine ${ours.done}`);
    if ((theirs.errors > 0) !== (ours.errors > 0)) differ.push(`stopped by an error: entry ${theirs.errors > 0} (${theirs.messages[0] ?? ''}), mine ${ours.errors > 0} (${ours.messages[0] ?? ''})`);
    if (ours.unknown.length) differ.push(`unknown blocks: ${ours.unknown.join(', ')}`);
    if (differ.length) {
        bad++;
        console.log(`DIFF ${name}: ${differ.length} difference(s)`);
        for (const d of differ.slice(0, show ? 400 : 8)) console.log('   ' + d);
    } else if (show) {
        console.log(`same ${name}: ${theirs.out.length} values, ${theirs.seen.length} states${theirs.errors ? ', stopped by an error on both sides' : ''}, done ${theirs.done}`);
        if (theirs.seen.length) console.log('   ' + theirs.seen.join(' ').slice(0, 300));
    }
}
await page.close();
await mine.close();
served.close();
await real.close();
console.log(bad ? `${bad} work(s) differ` : `all the same (${Object.keys(works).length} works, ${values} values)`);
process.exit(bad ? 1 : 0);
