// How long one block takes, kind by kind: 번개 실행기's general engine against the accelerator (JS and Entry arithmetic).
//   node bungae/blocks.mjs --part script [--sides bungae,js,entry] [--group 계산] [--only 사인] [--rounds 1] [--out file.jsonl]
//   node bungae/blocks.mjs --part draw   [--sides bungae,js] [--only 선] ...      what a frame may draw at 60 frames a second
//   [--bungae folder] [--shots folder] [--slice 1/3]      (a third of the cases: for several commands one after the other)
// script: each case is a work of its own in a page of its own. A function holds a loop, and in it the same block eight times, each time
// with another input that hangs on what came before, so that nothing can be left out. The number of rounds is raised until a tick
// takes 6 ms or more; the shortest of a dozen ticks counts, less that of the empty loop. Both run at their own pace, as for a viewer (the accelerator on one thread).
// Before that the loop runs 40 rounds once, and all variables and lists are compared: whoever skips a block is not fast but wrong.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import * as b from '../test/real/build.mjs';

const { B, getv: v, setv, chgv, item, put, push, add, mul, div, sub, math, qm, cmp, repeat, iff, len } = b;
const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const BUNGAE = path.resolve(opt('bungae', path.join(here, '../../../bungae-extension-0.25.0')));
const ACCEL = path.resolve(here, '..');
const part = opt('part', 'script');
const sides = opt('sides', part === 'draw' ? 'bungae,js' : 'bungae,js,entry').split(',');
const rounds = Number(opt('rounds', 1));
const out = opt('out', null);
const shots = opt('shots', null); // (draw: a picture of each case, with 1000 of what it draws)
if (shots) fs.mkdirSync(shots, { recursive: true });
const tail = () => b.waitUntil(b.not(b.continueRepeat()));

/* ------------------------------------------------------------------ the works --- */

/** A png of one colour with a transparent corner (or with what `solid` says). */
function png(w, h, [r, g, bl], solid = (x, y) => x + y > 6) {
    const raw = Buffer.alloc((w * 4 + 1) * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = y * (w * 4 + 1) + 1 + x * 4; const on = solid(x, y); raw[p] = r; raw[p + 1] = g; raw[p + 2] = bl; raw[p + 3] = on ? 255 : 0; }
    const crc = (buf) => zlib.crc32(buf) >>> 0;
    const chunk = (type, data) => { const t = Buffer.concat([Buffer.from(type), data]); const n = Buffer.alloc(4); n.writeUInt32BE(data.length); const c = Buffer.alloc(4); c.writeUInt32BE(crc(t)); return Buffer.concat([n, t, c]); };
    const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 6;
    return 'data:image/png;base64,' + Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]).toString('base64');
}
const PICTURES = [png(40, 40, [230, 80, 60]), png(40, 40, [60, 120, 230])];
// (two triangles that fill a square but for a gap along its diagonal: their boxes are one and the same, and they never touch)
const HALVES = [(x, y) => x + y < 34, (x, y) => x + y > 44].map((solid) => { const one = png(40, 40, [230, 80, 60], solid); return [one, one]; });
/** An object with two pictures of 40 x 40. */
function sprite(p, name, stacks, entity = {}, pictures = PICTURES) {
    p.object(name, stacks, { width: 40, height: 40, regX: 20, regY: 20, ...entity });
    const o = p.objects.at(-1);
    o.objectType = 'sprite';
    delete o.text;
    o.sprite.pictures = pictures.map((fileurl, i) => ({ id: `pic${p.objects.length}${i}`, name: `그림${i + 1}`, fileurl, imageType: 'png', dimension: { width: 40, height: 40 } }));
    o.selectedPictureId = o.sprite.pictures[0].id;
    return o.id;
}
const color = (c) => B('color', [c]);
/** U times, each with its number */
const U = 8;
const times = (make) => Array.from({ length: U }, (_, k) => make(k)).flat();

/** make(t) gives the statements of one round; count: how many of the block that is; frame: N is fixed and whole ticks are timed. */
const SCRIPT = [
    ['흐름', '빈 반복 한 바퀴 (변수 하나 더하기)', { count: 1, base: true, make: () => [] }],
    ['흐름', '만약 (수 비교)', { make: (t) => times((k) => iff(cmp(v(t.i), 'GREATER', 7 * k), [chgv(t.c, 1)])) }],
    ['흐름', '함수 부르기 (값 1개)', { make: (t) => { const f = t.p.func('더하기', ['a'], [], ([a]) => ({ body: [chgv(t.c, a())] })); return times((k) => f(add(v(t.i), k))); } }],
    ['흐름', '값을 돌려주는 함수', { make: (t) => { const f = t.p.func('다음', ['a'], [], ([a]) => ({ body: [chgv(t.c, 1)], result: add(a(), 3) })); return times(() => setv(t.x, f(v(t.x)))); } }],
    ['흐름', '함수의 지역 변수 정하기', { make: (t) => { const f = t.p.func('지역', [], ['q', 'w'], (_, [q, w]) => ({ body: [q.set(v(t.i)), ...times((k) => (k % 2 ? q.set(add(w.get(), 1)) : w.set(add(q.get(), 1)))), setv(t.x, q.get())] })); return [f()]; } }],
    ['흐름', '자기를 부르는 함수 (피보나치)', { count: 287, make: (t) => { const f = t.p.func('피보', ['n'], ['r'], ([n], [r], call) => ({ body: [b.ifelse(cmp(n(), 'LESS', 2), [r.set(n())], [r.set(add(call(sub(n(), 1)), call(sub(n(), 2))))])], result: r.get() })); return [chgv(t.x, f(11))]; } }],
    ['계산', '변수에 더하기 (정수)', { make: (t) => times((k) => chgv(k % 2 ? t.x : t.y, k % 2 ? v(t.i) : k + 1)) }],
    ['계산', '더하기 (소수)', { make: (t) => times((k) => setv(t.x, add(v(t.x), 0.1 + k / 100))) }],
    ['계산', '곱하고 더하기 (소수)', { make: (t) => times((k) => setv(t.x, add(mul(v(t.x), 0.5), 0.3 + k / 10))) }],
    ['계산', '나누기', { make: (t) => times((k) => setv(t.x, div(7.3 + k, add(v(t.x), 1.1)))) }],
    ['계산', '곱하고 나머지 (정수)', { make: (t) => times((k) => setv(t.x, qm(add(mul(v(t.x), 31), k), 1009, 'MOD'))) }],
    ['계산', '몫', { make: (t) => times((k) => setv(t.x, qm(add(v(t.x), 900 + k), 3, 'QUOTIENT'))) }],
    ['계산', '사인', { make: (t) => times((k) => setv(t.x, math(add(v(t.x), 30 + k), 'sin'))) }],
    ['계산', '제곱근', { make: (t) => times((k) => setv(t.x, math(add(v(t.x), 2 + k), 'root'))) }],
    ['계산', '반올림', { make: (t) => times((k) => setv(t.x, math(add(mul(v(t.x), 0.7), 5.3 + k), 'round'))) }],
    ['계산', '무작위 수 (1~100)', { random: true, make: (t) => times(() => setv(t.x, B('calc_rand', [null, b.n(1), null, b.n(100), null]))) }],
    ['계산', '비교 둘과 그리고', { make: (t) => times((k) => iff(b.and(cmp(v(t.i), 'GREATER', 5 * k), cmp(v(t.x), 'LESS', 1e9)), [chgv(t.x, 1)])) }],
    ['변수·리스트', '오브젝트 변수에 더하기', { make: (t) => times((k) => chgv(k % 2 ? t.own : t.own2, k % 2 ? v(t.i) : k + 1)) }],
    ['변수·리스트', '리스트 읽기', { make: (t) => times(() => setv(t.x, item(t.P, v(t.x)))), setup: (t) => [setv(t.x, 1)] }],
    ['변수·리스트', '리스트 한 칸 읽고 한 칸 바꾸기', { make: (t) => times((k) => [setv(t.x, item(t.P, v(t.x))), put(t.L, v(t.x), add(v(t.i), k))]), setup: (t) => [setv(t.x, 1)] }],
    ['변수·리스트', '끝에 추가하고 지우기', { make: (t) => times(() => [push(t.L, v(t.i)), b.remove(t.L, len(t.L))]) }],
    ['변수·리스트', '맨 앞에 넣고 지우기 (1000칸)', { make: (t) => times(() => [b.insert(t.L, 1, v(t.i)), b.remove(t.L, 1)]) }],
    ['변수·리스트', '포함되어 있는가 (1000칸의 끝)', { make: (t) => times((k) => iff(b.has(t.P, k === 9 ? 1 : v(t.last)), [chgv(t.c, 1)])), setup: (t) => [setv(t.last, item(t.P, 1000))] }],
    ['글자', '글자 합치기', { make: (t) => times((k) => setv(t.s, b.join(add(v(t.i), k), '번째'))) }],
    ['글자', 'n번째 글자', { make: (t) => times(() => setv(t.x, b.charAt('3152460798', add(v(t.x), 1)))) }],
    ['글자', '글자 수', { make: (t) => times((k) => chgv(t.c, b.strlen(b.join(v(t.i), 'ab' + k)))) }],
    ['글자', '글자 찾기 (60자)', { make: (t) => times(() => setv(t.x, b.indexOf(v(t.sixty), item(t.W, add(v(t.x), 1))))) }],
    ['글자', '글자 바꾸기 (60자)', { make: (t) => times((k) => setv(t.s, b.replace(v(t.long), 'ab', k))) }],
    ['글자', '글자끼리 같은지', { make: (t) => times((k) => iff(cmp(v(t.word), 'EQUAL', k % 2 ? '사과' : '포도'), [chgv(t.c, 1)])) }],
    ['움직임·모양', 'x 좌표 바꾸기', { make: () => times((k) => B('move_x', [b.n(k % 2 ? 3 : -3), null])) }],
    ['움직임·모양', 'x·y로 이동하기', { make: (t) => times((k) => B('locate_xy', [add(v(t.x), k), b.n(k), null])) }],
    ['움직임·모양', '방향 돌리기', { make: () => times((k) => B('rotate_relative', [b.n(7 + k), null])) }],
    ['움직임·모양', '이동 방향으로 움직이기', { make: () => times((k) => B('move_direction', [b.n(k % 2 ? 4 : -4), null])) }],
    ['움직임·모양', '크기 정하기', { make: () => times((k) => B('set_scale_size', [b.n(30 + k * 3), null])) }],
    ['움직임·모양', '투명도 효과 정하기', { make: () => times((k) => B('change_effect_amount', ['transparency', b.n(k * 9), null])) }],
    ['움직임·모양', '색깔 효과 정하기', { make: () => times((k) => B('change_effect_amount', ['color', b.n(k * 9), null])) }],
    ['움직임·모양', '다음 모양으로', { make: () => times(() => B('change_to_next_shape', ['next', null])) }],
    ['움직임·모양', '보이기·숨기기', { make: () => times((k) => B(k % 2 ? 'show' : 'hide', [null])) }],
    ['움직임·모양', '좌푯값 읽기', { make: (t) => times(() => chgv(t.c, B('coordinate_object', [null, 'self', null, 'x']))) }],
    ['움직임·모양', '글상자에 글 쓰기', { text: true, make: (t) => times((k) => B('text_write', [add(v(t.i), k), null])) }],
    ['판단·신호', '마우스 좌표', { make: (t) => times(() => chgv(t.c, B('coordinate_mouse', [null, 'x', null]))) }],
    ['판단·신호', '키가 눌렸는가', { make: (t) => times(() => iff(B('is_press_some_key', ['32', null]), [chgv(t.c, 1)])) }],
    ['판단·신호', '초시계 값', { random: true, make: (t) => times(() => setv(t.x, B('get_project_timer_value', [null, null]))) }],
    ['판단·신호', '벽에 닿았는가', { make: (t) => times(() => iff(B('reach_something', [null, 'wall', null]), [chgv(t.c, 1)])) }],
    ['판단·신호', '오브젝트에 닿았는가 (겹침)', { other: 6, make: (t) => times(() => iff(B('reach_something', [null, t.other, null]), [chgv(t.c, 1)])) }],
    ['판단·신호', '오브젝트에 닿았는가 (멀리)', { other: 200, make: (t) => times(() => iff(B('reach_something', [null, t.other, null]), [chgv(t.c, 1)])) }],
    ['판단·신호', '오브젝트에 닿았는가 (네모만 겹침)', { apart: true, make: (t) => times(() => iff(B('reach_something', [null, t.other, null]), [chgv(t.c, 1)])) }],
    ['판단·신호', '신호 보내고 받기', { frame: 100, count: 1, make: (t) => [b.cast(t.msg)] }],
    ['판단·신호', '복제본 만들고 지우기', { frame: 50, count: 1, clone: true, make: () => [b.createClone()] }],
];

function scriptWork(spec) {
    const p = new b.Project('blocks');
    const t = { p };
    for (const [n, x] of Object.entries({ go: 0, N: 0, i: 0, x: 0, y: 1, c: 0, s: '', last: 0, long: 'abcdefghij'.repeat(5) + '가나다라마바사아z끝', word: '사과', got: 0 })) t[n] = p.variable(n, x);
    const oid = 'main0';
    t.own = p.variable('own', 0, oid); t.own2 = p.variable('own2', 0, oid);
    // (P: a way through all of its 1000 places, from each to the next)
    const order = Array.from({ length: 1000 }, (_, k) => (k * 387) % 1000 + 1);
    const P = Array(1000); order.forEach((x, k) => { P[x - 1] = order[(k + 1) % 1000]; });
    t.P = p.list('P', P); t.L = p.list('L', Array.from({ length: 1000 }, (_, k) => k + 1));
    // (sixty letters, and for each place among them the letter that is looked for next: 37 places on)
    const letters = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ가나다라마바사아';
    t.sixty = p.variable('sixty', letters); t.W = p.list('W', Array.from({ length: 61 }, (_, k) => letters[(k * 37 + 11) % 60]));
    t.msg = p.message('신호'); t.other = 'other0';
    const run = p.func('시험', [], [], () => ({ body: [repeat(v(t.N), [chgv(t.i, 1), ...spec.make(t), tail()])] }));
    const stacks = [b.onStart(...(spec.setup?.(t) ?? []), b.forever([iff(cmp(v(t.go), 'GREATER', 0), [run(), chgv(t.go, -1)])]))];
    if (spec.frame) stacks.push(b.onMessage(t.msg, chgv(t.got, 1)));
    if (spec.clone) stacks.push(b.onClone(chgv(t.got, 1), b.deleteClone()));
    if (spec.text) p.object('o', stacks, {}, oid); else { sprite(p, 'o', stacks, {}, spec.apart ? HALVES[0] : PICTURES); p.objects.at(-1).id = oid; }
    if (spec.other) { sprite(p, '남', [], { x: spec.other, y: 5 }); p.objects.at(-1).id = t.other; }
    if (spec.apart) { sprite(p, '남', [], {}, HALVES[1]); p.objects.at(-1).id = t.other; }
    return p.json();
}

/** Works that draw. N is what the page sets; f counts the frames that were done. */
const at = (l, i, k) => item(l, add(qm(add(v(i), k), 4096, 'MOD'), 1));
const DRAW = [
    ['같은 색 선', { most: 1 << 18, make: (t) => [B('start_drawing', [null]), repeat(v(t.N), [chgv(t.i, 1), B('locate_xy', [at(t.PX, t.i, 0), at(t.PY, t.i, 0), null]), tail()]), B('stop_drawing', [null])] }],
    ['선마다 색 바꾸기', { most: 1 << 18, make: (t) => [B('start_drawing', [null]), repeat(v(t.N), [chgv(t.i, 1), B('set_color', [at(t.C, t.i, 0), null]), B('locate_xy', [at(t.PX, t.i, 0), at(t.PY, t.i, 0), null]), tail()]), B('stop_drawing', [null])] }],
    ['사각형 채우기 (20×20)', { most: 1 << 17, make: (t) => [repeat(v(t.N), [chgv(t.i, 1), setv(t.x, at(t.PX, t.i, 0)), setv(t.y, at(t.PY, t.i, 0)), B('set_fill_color', [at(t.C, t.i, 0), null]), B('locate_xy', [v(t.x), v(t.y), null]), B('start_fill', [null]),
        B('move_x', [b.n(20), null]), B('move_y', [b.n(20), null]), B('move_x', [b.n(-20), null]), B('stop_fill', [null]), tail()])] }],
    ['도장 찍기 (40×40 그림)', { most: 1 << 17, make: (t) => [repeat(v(t.N), [chgv(t.i, 1), B('locate_xy', [at(t.PX, t.i, 0), at(t.PY, t.i, 0), null]), B('brush_stamp', [null]), tail()])] }],
];
const CLONES = [
    ['움직이고 도는 복제본', (t) => [B('locate_xy', [item(t.PX, add(qm(add(v(t.f), v(t.me)), 4096, 'MOD'), 1)), item(t.PY, add(qm(add(v(t.f), v(t.me)), 4096, 'MOD'), 1)), null]), B('rotate_relative', [b.n(5), null])]],
    ['색깔 효과가 바뀌는 복제본', (t) => [B('locate_xy', [at(t.PX, t.me, 0), at(t.PY, t.me, 0), null]), B('change_effect_amount', ['color', qm(add(v(t.f), v(t.me)), 100, 'MOD'), null])]],
    ['크기가 바뀌는 복제본', (t) => [B('locate_xy', [at(t.PX, t.me, 0), at(t.PY, t.me, 0), null]), B('set_scale_size', [add(20, qm(add(v(t.f), v(t.me)), 60, 'MOD')), null])]],
    ['글이 바뀌는 글상자', (t) => [B('locate_xy', [at(t.PX, t.me, 0), at(t.PY, t.me, 0), null]), B('text_write', [add(v(t.f), v(t.me)), null])], true],
].flatMap(([name, make, text]) => [100, 300].map((many) => [`${name} ${many}개`, { many, clone: make, text }]));

function drawWork(spec) {
    const p = new b.Project('draw');
    const t = { p };
    for (const n of ['N', 'i', 'x', 'y', 'f']) t[n] = p.variable(n, 0);
    const rnd = (k) => { const s = Math.sin(k * 12.9898) * 43758.5453; return s - Math.floor(s); };
    // (points that go round in steps of about 30: every line is about as long)
    const pts = [[0, 0]]; for (let k = 1; k < 4096; k++) { const a = rnd(k) * 6.283; let [x, y] = pts[k - 1]; x += Math.cos(a) * 30; y += Math.sin(a) * 30; pts.push([Math.abs(x) > 220 ? 0 : x, Math.abs(y) > 115 ? 0 : y]); }
    t.PX = p.list('PX', pts.map(([x]) => Math.round(x * 10) / 10)); t.PY = p.list('PY', pts.map(([, y]) => Math.round(y * 10) / 10));
    t.C = p.list('C', Array.from({ length: 4096 }, (_, k) => '#' + Math.floor(rnd(k + 9000) * 0xffffff).toString(16).padStart(6, '0')));
    if (spec.clone) {
        const oid = 'main0';
        t.me = p.variable('me', 0, oid);
        const stacks = [b.onStart(repeat(spec.many, [chgv(t.me, 1), b.createClone(), tail()]), B('hide', [null]), b.forever([chgv(t.f, 1)])), b.onClone(B('show', [null]), b.forever(spec.clone(t)))];
        if (spec.text) p.object('o', stacks, {}, oid); else { sprite(p, 'o', stacks); p.objects.at(-1).id = oid; }
    } else {
        const run = p.func('그리기', [], [], () => ({ body: spec.make(t) }));
        sprite(p, 'o', [b.onStart(B('set_thickness', [b.n(1), null]), b.forever([B('brush_erase_all', [null]), run(), chgv(t.f, 1)]))]);
    }
    return p.json();
}

/* ------------------------------------------------------------------ the two runners --- */

function hooked() {
    let text = fs.readFileSync(path.join(BUNGAE, 'bungae.js'), 'utf8').replace(/\r\n/g, '\n');
    for (const [from, to] of [
        ['tick();for(const k of release)', '__h.tick(tick);for(const k of release)'],
        ['if(up){mouse.down=false;up=false}draw()}', 'if(up){mouse.down=false;up=false}__h.draw(draw)}'],
        ['return{stop:stopAll,', 'return{skipped,read:()=>V,ents:()=>ents,stop:stopAll,'],
    ]) { if (text.split(from).length !== 2) throw new Error(`not there once: ${from}`); text = text.replace(from, () => to); }
    return text;
}
const TOOLS = `window.__h={times:[],draws:[],frames:0,tick(f){const a=performance.now();f();this.times.push(performance.now()-a)},draw(f){const a=performance.now();f();this.draws.push(performance.now()-a)}};
(function g(){window.__h.frames++;requestAnimationFrame(g)})();`;
const HEAD = { 'cache-control': 'no-store', 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'credentialless' };
const TYPES = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.json': 'application/json' };
const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (rel === '/bungae.html') { res.writeHead(200, { ...HEAD, 'content-type': 'text/html' }); res.end('<!doctype html><meta charset="utf-8"><style>body{margin:0}</style><div style="width:960px;height:540px"><canvas id="cv" style="width:960px;height:540px;display:block"></canvas></div>'); return; }
    if (rel === '/bungae.js') { res.writeHead(200, { ...HEAD, 'content-type': 'text/javascript' }); res.end(hooked()); return; }
    const file = path.join(ACCEL, rel);
    if (!file.startsWith(ACCEL) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404, HEAD); res.end(); return; }
    res.writeHead(200, { ...HEAD, 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
});
const base = await new Promise((r) => server.listen(0, '127.0.0.1', () => r(`http://127.0.0.1:${server.address().port}`)));
const { chromium } = createRequire(path.join(here, '../../../entry-vibe-coding/package.json'))('playwright');

/** Opens a work and starts it. In the page then: __set(name, x), __get(name), __state(), __skipped(). */
async function open(browser, side, project) {
    const page = await browser.newPage({ viewport: { width: 1000, height: 720 } });
    page.problems = [];
    page.on('pageerror', (e) => page.problems.push(e.message.slice(0, 160)));
    page.on('console', (m) => { if (/번개.*(오류|실패)/.test(m.text())) page.problems.push(m.text().slice(0, 160)); });
    if (side === 'bungae') {
        await page.goto(base + '/bungae.html');
        await page.evaluate(TOOLS);
        await page.addScriptTag({ url: '/bungae.js' });
        await page.evaluate((P) => {
            const IMG = {}; for (const o of P.objects) for (const q of o.sprite.pictures) IMG[q.id] = q.fileurl;
            const ids = Object.fromEntries(P.variables.map((x) => [x.name, x])), c = window.__ctl = window.__bungae(P, IMG, {}, false);
            const all = () => c.ents().find((e) => !e.clone);
            window.__set = (n, x) => { c.read()[ids[n].id] = x; };
            window.__get = (n) => (ids[n].object ? all().lv : c.read())[ids[n].id];
            window.__skipped = () => [...c.skipped];
        }, project);
    } else {
        await page.goto(`${base}/player.html?mode=${side}&threads=0`);
        await page.waitForFunction(() => window.openProject);
        await page.evaluate(TOOLS);
        // (the pictures have to be handed over: without this the accelerator draws none of them, and is fast at that)
        await page.evaluate((P) => { window.openProject(P, async (asset) => (asset.fileurl?.startsWith('data:') ? (await fetch(asset.fileurl)).blob() : null)); }, project);
        await page.waitForFunction(() => window.player?.vm && !document.querySelector('.ea-cover button').hidden, null, { timeout: 20000 });
        await page.evaluate(() => {
            const { vm } = window.player, tick = vm.tick, at = new Map(vm.model.globals.map((g, i) => [g.name, i])), lists = new Map(vm.model.lists.map((g, i) => [g.name, i]));
            vm.tick = function (...a) { const t = performance.now(), r = tick.apply(this, a); window.__h.times.push(performance.now() - t); return r; };
            window.__set = (n, x) => vm.globalSet[at.get(n)](x);
            window.__get = (n) => (lists.has(n) ? Array.from(vm.listItems(lists.get(n))) : at.has(n) ? vm.globalGet[at.get(n)]() : undefined);
            window.__skipped = () => vm.unknown.map(([x]) => x).concat(vm.errors.map((e) => e.message.slice(0, 120)));
        });
        await page.click('.ea-cover button');
    }
    await page.waitForFunction(() => window.__h.times.length > 3, null, { timeout: 15000 });
    return page;
}

async function script(browser, side, spec) {
    const page = await open(browser, side, scriptWork(spec));
    try {
        const r = await page.evaluate(async ({ frame, target }) => {
            const h = window.__h, wait = (n) => new Promise((done) => { const to = h.times.length + n; const f = () => (h.times.length >= to ? done() : setTimeout(f, 2)); f(); });
            // once, 40 rounds: is it the same work?
            window.__set('N', 40); window.__set('go', 1); await wait(4);
            const state = Object.fromEntries(['go', 'i', 'x', 'y', 'c', 's', 'got', 'P', 'L'].map((n) => { const x = window.__get(n); return [n, Array.isArray(x) ? x.map(String).join() : String(x)]; }));
            let N = frame || 64, last = 0;
            window.__set('N', N); window.__set('go', 1e9); await wait(3);
            if (frame) { await wait(60); const T = h.times.slice(-40).sort((a, c) => a - c); return { state, N, ms: T[20], skipped: window.__skipped() }; }
            for (let k = 0; k < 24; k++) {
                await wait(3);
                last = Math.min(...h.times.slice(-2));
                if (last >= target || N >= 1 << 24) break;
                N = Math.min(1 << 24, Math.ceil(N * Math.min(8, Math.max(1.3, (target * 1.25) / Math.max(last, 0.02)))));
                window.__set('N', N);
            }
            await wait(14);
            const T = h.times.slice(-12).sort((a, c) => a - c);
            return { state, N, ms: T[0], median: T[6], skipped: window.__skipped() };
        }, { frame: spec.frame ?? 0, target: 6 });
        return { ...r, problems: page.problems.slice(0, 2) };
    } finally { await page.close(); }
}

async function draw(browser, side, spec) {
    const page = await open(browser, side, drawWork(spec));
    try {
        const cdp = await page.context().newCDPSession(page);
        await cdp.send('Performance.enable');
        const busy = async () => { const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value])); return [m.TaskDuration, m.Timestamp]; };
        /** Frames a second with so many, and what the main thread spends on one. */
        const once = async (N) => {
            if (N) await page.evaluate((x) => window.__set('N', x), N);
            await page.waitForTimeout(500);
            const a = await page.evaluate(() => [window.__get('f'), window.__h.frames]), m0 = await busy();
            await page.waitForTimeout(900);
            const c = await page.evaluate(() => [window.__get('f'), window.__h.frames]), m1 = await busy(), s = m1[1] - m0[1];
            return { N, fps: Math.min(c[0] - a[0], c[1] - a[1]) / s, ms: ((m1[0] - m0[0]) * 1000) / Math.max(1, c[0] - a[0]) };
        };
        // (something else on this computer may take the card for a moment: too slow counts only when it is so twice)
        const look = async (N) => { const r = await once(N); if (r.fps >= 55) return r; const again = await once(N); return again.fps > r.fps ? again : r; };
        const all = [];
        if (shots) { if (!spec.many) await page.evaluate(() => window.__set('N', 1000)); await page.waitForTimeout(900); await page.screenshot({ path: path.join(shots, `${spec.name.replace(/[^가-힣0-9]/g, '')}.${side}.png`), clip: await page.locator(side === 'bungae' ? '#cv' : '.ea-player canvas').first().boundingBox() }); }
        if (spec.many) { await page.waitForTimeout(800); all.push(await look(0)); return { all, skipped: await page.evaluate(() => window.__skipped()), problems: page.problems.slice(0, 2) }; }
        let N = 250, good = 0, bad = 0;
        while (N <= spec.most) { const r = await look(N); all.push(r); if (r.fps < 55) { bad = N; break; } good = N; N *= 2; }
        for (let k = 0; bad && good && k < 2; k++) { const mid = Math.round(Math.sqrt(good * bad)), r = await look(mid); all.push(r); if (r.fps < 55) bad = mid; else good = mid; }
        return { all, good, skipped: await page.evaluate(() => window.__skipped()), problems: page.problems.slice(0, 2) };
    } finally { await page.close(); }
}

/* ------------------------------------------------------------------ all of it --- */
const [k0, k1] = opt('slice', '1/1').split('/').map(Number);
const want = (list, name) => list.filter((x) => (!opt('only') || name(x).includes(opt('only'))) && (!opt('group') || x[0].includes(opt('group')))).filter((_, i) => i % k1 === k0 - 1);
const show = (x) => (x === null || !Number.isFinite(x) ? '-' : x < 0.1 ? '<0.1' : x < 10 ? x.toFixed(1) : x < 1e4 ? x.toFixed(0) : `${(x / 1000).toFixed(0)}k`);
const launch = () => chromium.launch({ headless: true, channel: 'chromium', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const browser = part === 'script' ? await launch() : null; // (what draws gets a browser of its own each time: nothing is left over on the card)
const save = (r) => { if (out) fs.appendFileSync(out, JSON.stringify(r) + '\n'); };
for (let round = 0; round < rounds; round++) {
    if (part === 'script') {
        const empty = {};
        const cases = want(SCRIPT.filter((x) => !x[2].base), (x) => x[1]);
        for (const [group, name, spec] of [SCRIPT[0], ...cases]) {
            const got = {};
            for (const side of sides) {
                try {
                    const r = got[side] = await script(browser, side, spec);
                    const one = (r.ms * 1e6) / r.N; // ns a round
                    if (spec.base) empty[side] = one;
                    r.ns = spec.base ? one : (one - (spec.frame ? 0 : empty[side])) / (spec.count ?? U);
                } catch (err) { got[side] = { ns: NaN, state: {}, skipped: [], problems: [String(err.message).split('\n')[0].slice(0, 160)] }; }
            }
            const known = (g) => Object.keys(g?.state ?? {}).length > 0; // (a page that did not open at all has no answer, which is not a wrong one: its note says so)
            const ref = [got.entry, got.js].find(known);
            const notes = [];
            for (const side of sides) {
                const g = got[side];
                const odd = ref && g !== ref && known(g) && !spec.random ? Object.keys(ref.state).filter((k) => ref.state[k] !== g.state[k] && !(Math.abs(ref.state[k] - g.state[k]) <= 1e-9 * Math.abs(ref.state[k]))) : [];
                g.odd = odd.map((k) => `${k} ${String(g.state[k]).slice(0, 20)} (${String(ref.state[k]).slice(0, 20)})`);
                if (g.odd.length) notes.push(`${side} differs: ${g.odd.join(', ')}`);
                if (g.skipped?.length) notes.push(`${side} skips ${g.skipped.join()}`);
                if (g.problems?.length) notes.push(`${side}: ${g.problems[0]}`);
                save({ part, group, name, side, round, ns: g.ns, N: g.N, ms: g.ms, median: g.median, odd: g.odd, skipped: g.skipped, problems: g.problems });
            }
            console.log(`${group.padEnd(6)} ${name.padEnd(24)} ${sides.map((s) => `${s} ${show(got[s].ns)}`).join('  ')} ns${notes.length ? '   !! ' + notes.join(' | ') : ''}`);
        }
    } else {
        for (const [name, spec] of want([...DRAW, ...CLONES], (x) => x[0])) {
            for (const side of sides) {
                let r;
                const own = await launch();
                try { r = await draw(own, side, { ...spec, name }); } catch (err) { r = { all: [], problems: [String(err.message).split('\n')[0].slice(0, 160)] }; }
                await own.close().catch(() => {});
                save({ part, name, side, round, ...r });
                console.log(`${name.padEnd(22)} ${side.padEnd(7)} ${spec.many ? '' : `60 fps up to ${r.good} | `}${r.all.map((x) => `${x.N || spec.many}: ${x.fps.toFixed(0)} fps ${x.ms.toFixed(1)} ms`).join(', ')}${r.skipped?.length ? ` !! skips ${r.skipped}` : ''}${r.problems?.length ? ` !! ${r.problems[0]}` : ''}`);
            }
        }
    }
}
await browser?.close();
server.close();
process.exit(0);
