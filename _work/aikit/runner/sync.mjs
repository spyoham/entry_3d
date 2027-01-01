// Makes the kit's runner (entry-ai-kit/tools/runner) from the accelerator's source (_work/accel/src):
// the same files, without WebAssembly, threads and the graphics card, with what the kit needs for its checks put in.
//   node _work/aikit/runner/sync.mjs [--dry]
// A patch that does not fit any more stops it: look at the accelerator's change and write the patch anew.
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const HERE = path.dirname(url.fileURLToPath(import.meta.url));
const FROM = path.resolve(HERE, '../../accel/src');
const TO = path.resolve(HERE, '../../../entry-ai-kit/tools/runner');
const dry = process.argv.includes('--dry');

const FILES = ['assets', 'audio', 'bridge', 'cloud', 'collide', 'compiler', 'ent', 'exact', 'expansion', 'expdata', 'extras', 'helpers', 'ops', 'player', 'project', 'render',
    'runtime', 'save', 'savedb', 'sio', 'table', 'tablewin', 'text', 'ui'];

const P = {
    helpers: [
        ['export function makeHelpers({ exact = true, random = Math.random, X = EXACT, today = () => new Date() } = {}) {',
            `export function makeHelpers({ exact = true, random = Math.random, X = EXACT, today = () => new Date(), strict = true } = {}) {
    // (kit) strict: a list block that misses the list stops the work, as it does in Entry itself
    const miss = (message, list, index, does) => { if (strict) throw Object.assign(new Error(message), { list, index, does }); };
    const lmiss = (L, i) => { miss('can not insert value to array', L, i, '를 읽음'); return 0; };`],
        ['        return v === undefined ? 0 : v;\n    };\n    const lset', '        return v === undefined ? lmiss(L, i) : v;\n    };\n    const lset'],
        ['if ((k | 0) === k && k > 0 && k <= L.length) L[k - 1] = v;', "if ((k | 0) === k && k > 0 && k <= L.length) L[k - 1] = v;\n        else miss('can not insert value to array', L, i, '를 바꿈');"],
        ['if (k !== k || k == 0 || k > L.length + 1) return;', "if (k !== k || k == 0 || k > L.length + 1) return miss('can not insert value to array', L, i, '에 넣음');"],
        ['if (k !== k || k > L.length) return;', "if (k !== k || k > L.length) return miss('can not remove value from array', L, i, '를 지움');"],
        ['lget, lset, lins, lrem, lhas, lidx: realIndex,', 'lget, lset, lins, lrem, lhas, lmiss, lidx: realIndex,'],
        ["            return ch === undefined ? '' : ch;", "            if (ch === undefined) miss(`charAt: 글자 범위 밖 (\"${s.length > 20 ? s.slice(0, 20) + '…' : s}\"의 ${i}번째)`);\n            return ch === undefined ? '' : ch;"],
        ['        substring: (s, a, b) => s.substring(Math.min(a, b) - 1, Math.max(a, b)),',
            `        substring: (s, a, b) => {
            if (!(a >= 1 && a <= s.length && b >= 1 && b <= s.length)) miss(\`substr: 글자 범위 밖 ("\${s.length > 20 ? s.slice(0, 20) + '…' : s}"의 \${a}~\${b}번째)\`);
            return s.substring(Math.min(a, b) - 1, Math.max(a, b));
        },`],
    ],
    compiler: [
        [" *       'js'     the JavaScript operators as they are;\n *   - in mode 'js' the functions and loops that only calculate with numbers become WebAssembly (wasm.js);\n *   - and the loops of the functions a work names for it ($GPU ...) can go to the graphics card (glsl.js, gpu.js).",
            " *       'js'     the JavaScript operators as they are."],
        ["import { findLoops, hookLoops, isGpuName } from './glsl.js';\n", ''],
        ["import { Plan } from './wasm.js';\n", "// (kit: what the accelerator does with WebAssembly, threads and the graphics card is left out)\nconst findLoops = null, hookLoops = null, isGpuName = () => false, Plan = null;\n"],
        ['        this.promote = opts.promote !== false; // global variables in locals for the time of a loop',
            '        this.trace = opts.trace === true; // (kit) R.at: the block that runs, to tell where a mistake is\n        this.promote = opts.promote !== false && !this.trace; // global variables in locals for the time of a loop'],
        ['            this.asking = false;\n            out += this.stmt(block, cx, ind);', '            this.asking = false;\n            if (this.trace) out += `${ind}R.at = ${JSON.stringify(block.id)};\\n`;\n            out += this.stmt(block, cx, ind);'],
        ['                if (isNum(at.t)) {\n                    const q = this.tmp(cx);\n                    const index = isI32(at.k) ? String(at.k - 1) : `${at.c} - 1`;\n                    return { c: `((${q} = ${ls.c}[${index}]) !== undefined ? ${q} : 0)`, t, imp: at.imp };',
            "                if (isNum(at.t) && !this.trace) {\n                    const q = this.tmp(cx);\n                    const index = isI32(at.k) ? String(at.k - 1) : `${at.c} - 1`;\n                    return { c: `((${q} = ${ls.c}[${index}]) !== undefined ? ${q} : ${this.hp('lmiss')}())`, t, imp: at.imp };"],
    ],
    runtime: [
        ['        this.cloud = new CloudVars(this);', '        this.cloud = new CloudVars(this);\n        this.answered = []; // (kit) what a server has answered in this frame, when opts.now'],
        ['        cloud.flush();\n        if (this.threads !== null && this.gpu)', '        cloud.flush();\n        if (this.answered.length) for (const go of this.answered.splice(0)) go();\n        if (this.threads !== null && this.gpu)'],
        ['        this.rafQueue = [];\n        this.raf = false;\n        this.display', '        this.rafQueue = [];\n        this.answered = [];\n        this.raf = false;\n        this.display'],
        ["import { makeHelpers, canonical, TRIG_TABLES } from './helpers.js';", "import { makeHelpers, canonical } from './helpers.js';"],
        ["import { Memory } from './wasm.js';\nimport { Threads } from './threads.js';\nimport { Gpu } from './gpu.js';\n", ''],
        ["/** Thrown by a block that ends the running thread from inside a function. */", "// (kit: what the accelerator does with WebAssembly, threads and the graphics card is left out)\nconst Memory = null, Threads = null, Gpu = null, TRIG_TABLES = null;\n\n/** Thrown by a block that ends the running thread from inside a function. */"],
        ['        const epoch = opts.epoch ?? Date.UTC(2026, 0, 1, 0, 0, 0);\n        const today = opts.clock === \'frame\' ? () => new Date(epoch + this.clockMs) : () => new Date();',
            "        // (9 o'clock on this computer's clock, wherever it is; epoch can be set while it runs: another time of day)\n        this.epoch0 = this.epoch = opts.epoch ?? new Date(2026, 0, 1, 9).getTime();\n        const today = opts.clock === 'frame' ? () => new Date(this.epoch + this.clockMs) : () => new Date();"],
        ['this.H = makeHelpers({ exact: this.exact,', 'this.H = makeHelpers({ strict: opts.strict ?? true, exact: this.exact,'],
        ['promote: opts.promote, kernelsOnly: opts.kernelsOnly, wasm,', 'promote: opts.promote, trace: opts.trace, wasm,'],
        ['            compiled ??= load(opts.wasm);', '            compiled ??= load(false);'],
        ['        this.clockMs = 0;\n        this.host.reset?.();', '        this.clockMs = 0;\n        this.epoch = this.epoch0;\n        this.host.reset?.();'],
        ['this.errors.push({ message, target: where, stack: err?.stack });', 'this.errors.push({ message, target: where, stack: err?.stack, list: err?.list, index: err?.index, does: err?.does, length: err?.list?.length, block: this.at });'],
    ],
    ops: [
        ["import { makeExpansion } from './expansion.js';", "import { makeExpansion } from './expansion.js';\nimport { makeExpansionNow } from './expansionnow.js';"],
        ["    O.speakWait = function* (e, text) {\n", `    O.speakWait = function* (e, text) {
        if (vm.opts.now) { const end = vm.clockMs + (host.speak?.(e, text) ?? 0) * 1000; while (vm.clockMs < end) yield; return; }
`],
        ['    const awaited = function* (promise, fallback) {\n', `    // (kit) opts.now: the check, whose frames run one after the other without a pause: what a server would answer is there
    // at once (tools/samples.mjs), and the thread goes on when the frame is over, as it would
    const awaited = function* (promise, fallback) {
        if (vm.opts.now) { yield; return promise ?? fallback; }
`],
        ["    O.nextPicture = (e, which) => {\n        if (e.type !== 'sprite') return;", "    // (kit) Entry's own words for it say nothing: a text box has no effects and no pictures, the work stops there\n    const none = (e, what) => { if (e.type === 'textBox') throw new Error(`글상자에는 ${what} 없습니다 (엔트리에서는 여기서 작품이 멈춤)`); };\n    O.nextPicture = (e, which) => {\n        none(e, '다음 모양이');"],
        ["    const applyEffect = (e) => { e.alpha = clamp(e.alpha, 0, 1); };\n", `    const applyEffect = (e) => { e.alpha = clamp(e.alpha, 0, 1); };
    // (for the check) with a colour or a brightness on it a picture is painted anew, dot by dot, whenever an effect or the picture changes:
    // vm.painted, how many dots for which object. effect: the one that was set (Entry puts its filter on even when it is 0)
    const paint = (e, effect) => {
        if (effect) e.filters = (e.hsv !== 0 || effect === 'color') + (e.hue !== 0) + (e.brightness !== 0 || effect === 'brightness');
        if (e.filters > 0) (vm.painted ??= new Map()).set(e.target.id, (vm.painted.get(e.target.id) ?? 0) + e.filters * e.width * e.height);
    };
`],
        ["        else if (effect === 'transparency') e.alpha -= v / 100;\n        applyEffect(e);\n", "        else if (effect === 'transparency') e.alpha -= v / 100;\n        applyEffect(e);\n        paint(e, effect);\n"],
        ["        else if (effect === 'transparency') e.alpha = 1 - v / 100;\n        applyEffect(e);\n", "        else if (effect === 'transparency') e.alpha = 1 - v / 100;\n        applyEffect(e);\n        paint(e, effect);\n"],
        ["        e.hsv = 0;\n        e.hue = 0;\n        e.brightness = 0;\n        e.alpha = 1;\n    };", "        e.hsv = 0;\n        e.hue = 0;\n        e.brightness = 0;\n        e.alpha = 1;\n        e.filters = 0;\n    };"],
        ["        e.setImage(e.target.getPicture(value));\n", "        e.setImage(e.target.getPicture(value));\n        paint(e);\n"],
        ["        else e.setImage(pictures[index === 0 ? n - 1 : index - 1] ?? pictures[n - 1]);\n", "        else e.setImage(pictures[index === 0 ? n - 1 : index - 1] ?? pictures[n - 1]);\n        paint(e);\n"],
        ["c.brightness = src.brightness; c.alpha = src.alpha;\n", "c.brightness = src.brightness; c.alpha = src.alpha; c.filters = src.filters; paint(c);\n"],
        ["    O.addEffect = (e, effect, v) => {\n", "    O.addEffect = (e, effect, v) => {\n        none(e, '효과가');\n"],
        ["    O.setEffect = (e, effect, v) => {\n", "    O.setEffect = (e, effect, v) => {\n        none(e, '효과가');\n"],
        ['    const expansion = makeExpansion(vm);', '    const expansion = vm.opts.now ? makeExpansionNow(vm) : makeExpansion(vm);'],
        ['        const run = vm.runs;\n        promise.then(', `        const run = vm.runs;
        if (vm.opts.now) vm.answered.push(() => { job.value = promise; job.done = true; vm.wake(thread, job, run); });
        else promise.then(`],
        ['yield* promised(Promise.resolve(blockCount(e, which)), fn)', 'yield* promised(vm.opts.now ? blockCount(e, which) : Promise.resolve(blockCount(e, which)), fn)'],
        ['        if (target.clones.length > MAX_CLONES) return;', '        if (target.clones.length > MAX_CLONES) { (vm.tooManyClones ??= new Set()).add(target.id); return; }'],
        ["        if (dimension === 'WIDTH') e.scaleX *= scale;\n        else e.scaleY *= scale;\n",
            `        if (dimension === 'WIDTH') e.scaleX *= scale;
        else e.scaleY *= scale;
        // (for the check) what was added is taken away again, but the size is not what it was: it goes wrong bit by bit
        const p = ((e.pulled ??= {})[dimension] ??= { sum: 0, by: 1 });
        p.sum += v;
        p.by *= scale;
        if (Math.abs(p.sum) < 0.01 && Math.abs(p.by - 1) > 0.03) (vm.drifted ??= new Map()).set(e.target.id, { by: p.by, wide: dimension === 'WIDTH' });
`],
        ['    O.resetSize = (e) => { e.scaleX = e.scaleOriginX; e.scaleY = e.scaleOriginY; };', '    O.resetSize = (e) => { e.scaleX = e.scaleOriginX; e.scaleY = e.scaleOriginY; e.pulled = null; };'],
        ['    const soundOf = (e, id) => e.target.getSound(id);', '    const soundOf = (e, id) => { const s = e.target.getSound(id); if (!s) (vm.missingSounds ??= new Map()).set(`${e.target.id}\\n${id}`, [e.target.id, id]); return s; };'],
        ['        } else { f[o + 4] = x0; f[o + 5] = y0; }\n        f[o + 8] = b.thickness;',
            `        } else {
            f[o + 4] = x0; f[o + 5] = y0;
            // (for the check) a thick line begun anew just where one like it ended: they are not joined, a gap shows
            const q = o - 10;
            if (q >= 0 && b.thickness >= 4 && f[q + 2] === Math.fround(x0) && f[q + 3] === Math.fround(y0) && f[q + 8] === Math.fround(b.thickness) && layer.u[q + 9] === packColor(b)) {
                const s = (vm.seams ??= new Map()).get(e.target.id) ?? { n: 0, width: 0 };
                s.n++;
                s.width = Math.max(s.width, b.thickness);
                vm.seams.set(e.target.id, s);
            }
        }
        f[o + 8] = b.thickness;`],
    ],
    ui: [
        [`.ea-bubble { position: absolute; box-sizing: border-box; background: #fff; border: 2px solid #4f80ff; border-radius: 9px; padding: 8px 10px;
  font-size: 12px; line-height: 16px; white-space: pre; color: #000; }
.ea-bubble.ea-think { border-style: dashed; }
.ea-bubble.ea-ask { border-color: #ffb500; }
.ea-ask-box { position: absolute; left: 10px; right: 10px; bottom: 8px; height: 30px; display: flex; gap: 4px; pointer-events: auto; }
.ea-ask-box input { flex: 1; min-width: 0; box-sizing: border-box; height: 30px; border: 2px solid #4f80ff; border-radius: 15px; padding: 0 12px; font: inherit; font-size: 13px; outline: none; background: #fff; color: #000; }
.ea-ask-box button { flex: none; width: 44px; height: 30px; border: 0; border-radius: 15px; background: #4f80ff; color: #fff; font: inherit; cursor: pointer; }
`, `.ea-bubble { position: absolute; box-sizing: border-box; background: #fff; border: 2px solid #4f80ff; border-radius: 9px; padding: 9px;
  font-size: 15px; line-height: 18px; white-space: pre; color: #000; }
.ea-bubble::before, .ea-bubble::after { content: ''; position: absolute; left: 10px; bottom: -11px; width: 12px; height: 11px; background: #4f80ff; clip-path: polygon(0 0, 100% 0, 0 100%); }
.ea-bubble::after { left: 12px; bottom: -6px; width: 8px; height: 8px; background: #fff; }
.ea-bubble.ea-west::before { left: auto; right: 10px; clip-path: polygon(0 0, 100% 0, 100% 100%); }
.ea-bubble.ea-west::after { left: auto; right: 12px; clip-path: polygon(0 0, 100% 0, 100% 100%); }
.ea-bubble.ea-below::before, .ea-bubble.ea-below::after, .ea-bubble.ea-think::after { display: none; }
.ea-bubble.ea-think::before { width: 7px; height: 6px; border-radius: 50%; clip-path: none; }
.ea-ask-box { position: absolute; left: 11px; right: 10px; top: 207px; height: 40px; display: flex; gap: 6px; pointer-events: auto; }
.ea-ask-box input { flex: 1; min-width: 0; box-sizing: border-box; height: 40px; border: 1px solid #c8d4e0; border-radius: 5px; padding: 0 12px; font: inherit; font-size: 15px; outline: none; background: #fff; color: #000; }
.ea-ask-box button { flex: none; width: 40px; height: 40px; border: 0; border-radius: 5px; background: #4f80ff; color: #fff; font: inherit; font-size: 20px; font-weight: bold; cursor: pointer; }
`],
        ["            if (e.kind !== 'entity' || !e.dialog || !e.visible) continue;", "            // (what a hidden object says is not to be seen, what it asks is)\n            if (e.kind !== 'entity' || !e.dialog || (!e.visible && e.dialog.mode !== 'ask')) continue;"],
        ['            // above the entity (below when there is no room), on the side towards the middle of the stage\n            const box = boundsOf(e);', '            // above the entity (below when there is no room), on the side towards the middle of the stage; from the size of the text alone\n            const box = boundsOf(e), tw = b.w - 22, th = b.h - 22;'],
        [`            if (by - 20 - 2 > -135) cy = Math.max(by - b.h / 2 - 20 - 10, -135 + b.h / 2 + 10);
            else cy = Math.min(by + bh + b.h / 2 + 20 + 10, 135 - b.h / 2 - 10);
            if (bx + bw / 2 < 0) cx = Math.min(bx + bw + b.w / 2, 240 - b.w / 2 - 10);
            else cx = Math.max(bx - b.w / 2, -240 + b.w / 2 + 10);`, `            const above = by - 20 - 2 > -135, left = bx + bw / 2 < 0;
            if (above) cy = Math.max(by - th / 2 - 20 - 10, -135 + th / 2 + 10);
            else cy = Math.min(by + bh + th / 2 + 20 + 10, 135 - th / 2 - 10);
            if (left) cx = Math.min(bx + bw + tw / 2, 240 - tw / 2 - 10);
            else cx = Math.max(bx - tw / 2, -240 + tw / 2 + 10);
            b.node.classList.toggle('ea-west', !left);
            b.node.classList.toggle('ea-below', !above);
            b.of = e.target.id;
            b.box = [cx - b.w / 2, -cy - b.h / 2, cx + b.w / 2, -cy + b.h / 2];      // left, bottom, right, top on the stage`],
        ['    showAsk() {', `    /** what lies over the stage now: [{ of (id), ask, box: [left, bottom, right, top] }] */
    get covers() {
        const out = this.bubbles.filter((b) => b.on && b.box).map((b) => ({ of: b.of, ask: b.mode === 'ask', box: b.box }));
        if (this.askBox) out.push({ of: null, ask: true, box: [-229, -112, 230, -72] });
        return out;
    }

    showAsk(focus = true) {`],
        ["        button.textContent = '확인';", "        button.textContent = '✓';"],
        ['        setTimeout(() => input.focus(), 0);', '        if (focus) setTimeout(() => input.focus(), 0);'],
    ],
    player: [
        ["import { Pool, goodCount } from './threads.js';\nimport { Card } from './gpu.js';\n", ''],
        [`        const win = this.root.ownerDocument.defaultView;
        const cores = win.navigator.hardwareConcurrency || 1;
        if (!this.threads || this.mode !== 'js' || win.crossOriginIsolated !== true || cores < 2) return null;
        return this.pool ??= new Pool(goodCount(cores) - 1);`, '        return null;'],
        ["return this.webgl && this.mode === 'js' ? (this.card ??= new Card(this.opts.card)) : null;", 'return null;'],
    ],
};
// what a file says that is of the accelerator
const NAMES = [["'[엔트리 가속기]'", "'[엔트리 AI 키트]'"]];

const out = new Map();
let bad = 0;
/** expansion.js without its promises: what it asks for is there at once */
function atOnce(text) {
    const change = [
        ['export function makeExpansion(vm) {', 'export function makeExpansionNow(vm) {'],
        [/        const job = \(async \(\) => \{[\s\S]*?\n        \}\)\(\);\n        page\.kept\.set\(key, job\);\n        return job;/, `        try {
            if (!ask) throw new Error('no network');
            const answer = { data: ask(path, query) };
            page.kept.set(key, answer);
            return answer;
        } catch (err) {
            page.kept = new Map();
            throw err;
        }`],
        ['return festivalAt(number, { area: area.code, month: F.months[month] }).then((festival) => {', 'return ((festival) => {'],
        ['                return festival[field] || words.noData;\n            });', '                return festival[field] || words.noData;\n            })(festivalAt(number, { area: area.code, month: F.months[month] }));'],
        [/\/\*\*\n \* Entry's expansion blocks[\s\S]*?\n \*\/\n/, '/**\n * expansion.js for the check of the kit: the same without promises, what a block asks for is there at once.\n * Made from it by a script, not written by hand.\n */\n'],
        [/\/\*\*\n \* The blocks, for the compiler[\s\S]*?export const EXPANSION_NOW = [^\n]*\n/, ''],
        ['const WEATHER = new Set(Object.keys(EXPANSION_BLOCKS).slice(0, 21));', "import { EXPANSION_BLOCKS } from './expansion.js';\nconst WEATHER = new Set(Object.keys(EXPANSION_BLOCKS).slice(0, 21));"],
    ];
    for (const [was, now] of change) {
        const n = typeof was === 'string' ? text.split(was).length - 1 : (text.match(new RegExp(was.source, 'g')) ?? []).length;
        if (n !== 1) { bad++; console.error(`expansionnow.js: ${n} places instead of 1: ${String(was).slice(0, 90)}`); continue; }
        text = text.replace(was, () => now);
    }
    text = text.replace(/\basync (?=function|\()/g, '').replace(/\bawait /g, '');
    if (/async|await|Promise|\.then\(/.test(text)) { bad++; console.error('expansionnow.js: a promise is left: ' + text.match(/.*(async|await|Promise|\.then\().*/)[0]); }
    return text;
}
for (const f of FILES) {
    let text = fs.readFileSync(path.join(FROM, f + '.js'), 'utf8').replace(/\r\n/g, '\n');
    for (const [i, [was, now]] of (P[f] ?? []).entries()) {
        const n = text.split(was).length - 1;
        if (n !== 1) { bad++; console.error(`${f}.js, patch ${i + 1}: ${n} places instead of 1: ${was.trim().slice(0, 90)}`); continue; }
        text = text.replace(was, () => now);
    }
    for (const [was, now] of NAMES) text = text.replaceAll(was, now);
    out.set(f, text);
    if (f === 'expansion') out.set('expansionnow', atOnce(text));
}
if (bad) process.exit(1);
if (!dry) {
    for (const f of fs.readdirSync(TO)) if (!out.has(f.replace(/\.js$/, ''))) console.log('there is something else in the runner: ' + f);
    for (const [f, text] of out) fs.writeFileSync(path.join(TO, f + '.js'), text);
}
console.log(`${out.size} files, ${[...out.values()].reduce((s, t) => s + Buffer.byteLength(t), 0)} bytes${dry ? ' (nothing written)' : ''}`);
