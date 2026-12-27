// The picture that goes from the graphics card to the stage without coming back (gpu.js, picture): the stage must look
// like the one of the same work without the card, pixel for pixel and frame by frame, and so must what the list holds.
//   node test/gpuscreen.mjs [--software] [--only text] [--tell]
// Every work also says which way it must go: 'card' (the last frames came from the card, and nobody waited for it), 'waits'
// (they came from the card, but something else had to come back), 'back' (the loop runs on the
// card, but its picture comes back), 'never' (seen when the work is compiled: something else touches the list).
import { createRequire } from 'node:module';
import { serveSources } from './real/mine.mjs';
import * as b from './real/build.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const software = args.includes('--software');
const { chromium } = createRequire(new URL('../../../entry-vibe-coding/package.json', import.meta.url))('playwright');
const v = b.getv;
const tail = () => b.waitUntil(b.not(b.continueRepeat()));
const eq = (x, n) => b.cmp(x, 'EQUAL', n);

/** A work with a picture of w x h. inside(t, p): the blocks that run in every frame, before the picture is shown; functions are made with t.gpu(name, blocks). */
function work(inside, { w = 96, h = 54, more = 0, visible = false } = {}) {
    const p = new b.Project('picture');
    const t = { w, h };
    for (const [name, value] of Object.entries({ $SCREEN_W: w, $SCREEN_H: h, $SCREEN_FRAME: 0, W: w, H: h, N: w * h, x: 0, y: 0, i: 0, k: 0, f: 0, out: 0, got: 0 })) t[name] = p.variable(name, value);
    t.S = p.list('$SCREEN', Array(w * h + more).fill(255));
    t.L = p.list('L', Array.from({ length: 5000 }, (_, i) => (i * 7919) % 251));
    t.O = p.list('O', Array(w * h).fill(0));
    if (visible) p.variables.find((x) => x.id === t.S).visible = true;
    t.gpu = (name, blocks) => p.func(`$GPU ${name}`, [], [], () => ({ body: blocks }))();
    t.colour = b.add(b.qm(b.add(b.mul(v(t.i), 61), b.mul(v(t.f), 70001)), 16777216, 'MOD'), 0);
    /** for every pixel, one after the other */
    t.pic = (body) => [b.setv(t.i, 0), b.setv(t.y, 0), b.repeat(v(t.H), [b.setv(t.x, 0), b.repeat(v(t.W), [b.chgv(t.i, 1), ...body, b.chgv(t.x, 1), tail()]), b.chgv(t.y, 1), tail()])];
    const blocks = inside(t, p);
    p.object('o', [b.onStart(b.forever([b.chgv(t.f, 1), ...blocks, b.chgv(t.$SCREEN_FRAME, 1)]))]);
    return JSON.parse(JSON.stringify(p.json()));
}
const grow = (t, w, h) => [b.repeat(b.sub(w * h, b.len(t.S)), [b.push(t.S, 0), tail()]), b.setv(t.W, w), b.setv(t.H, h), b.setv(t.$SCREEN_W, w), b.setv(t.$SCREEN_H, h)];

const WORKS = {
    'row by row': ['card', work((t) => [t.gpu('그림', t.pic([b.put(t.S, v(t.i), t.colour)]))])],
    'one loop, more items than pixels': ['card', work((t) => [t.gpu('그림', [b.setv(t.i, 0), b.repeat(v(t.N), [b.chgv(t.i, 1), b.put(t.S, v(t.i), t.colour), tail()])])], { more: 5000 })],
    'a large picture': ['card', work((t) => [t.gpu('그림', t.pic([b.put(t.S, v(t.i), t.colour)]))], { w: 640, h: 360 })],
    'numbers that are no colours': ['card', work((t) => [t.gpu('그림', t.pic([b.put(t.S, v(t.i), b.mul(b.sub(b.qm(b.add(b.mul(v(t.i), 37), v(t.f)), 8192, 'MOD'), 4096), 1048576))]))])],
    'numbers with fractions': ['card', work((t) => [t.gpu('그림', t.pic([b.put(t.S, v(t.i), b.div(b.sub(b.qm(b.add(b.mul(v(t.i), 37), v(t.f)), 65536, 'MOD'), 32768), 4))]))])],
    'the picture grows': ['card', work((t) => [b.iff(eq(v(t.f), 9), grow(t, 160, 90)), t.gpu('그림', t.pic([b.put(t.S, v(t.i), t.colour)]))])],
    'the picture gets smaller': ['card', work((t) => [b.iff(eq(v(t.f), 9), [b.setv(t.W, 48), b.setv(t.H, 27), b.setv(t.$SCREEN_W, 48), b.setv(t.$SCREEN_H, 27)]), t.gpu('그림', t.pic([b.put(t.S, v(t.i), t.colour)]))])],
    'it grows after it was drawn': ['card', work((t) => [t.gpu('그림', t.pic([b.put(t.S, v(t.i), t.colour)])), b.iff(eq(v(t.f), 9), [b.repeat(5000, [b.push(t.S, 77), tail()]), b.setv(t.$SCREEN_H, 60)])])],
    'one loop above, one below': ['card', work((t) => [
        t.gpu('위', [b.setv(t.i, 0), b.repeat(2592, [b.chgv(t.i, 1), b.put(t.S, v(t.i), t.colour), tail()])]),
        t.gpu('아래', [b.setv(t.i, 2592), b.repeat(2592, [b.chgv(t.i, 1), b.put(t.S, v(t.i), b.sub(16777215, t.colour)), tail()])])])],
    'only some pixels are new': ['card', work((t) => [t.gpu('그림', t.pic([b.iff(eq(b.qm(b.add(v(t.i), v(t.f)), 7, 'MOD'), 0), [b.put(t.S, v(t.i), t.colour)])]))])],
    'shown every third frame only': ['card', work((t) => [t.gpu('그림', t.pic([b.put(t.S, v(t.i), t.colour)])), b.iff(b.not(eq(b.qm(v(t.f), 3, 'MOD'), 0)), [b.chgv(t.$SCREEN_FRAME, -1)])])],
    'from right to left': ['back', work((t) => [t.gpu('그림', [b.setv(t.i, 5185), b.repeat(5184, [b.chgv(t.i, -1), b.put(t.S, v(t.i), t.colour), tail()])])])],
    'two pixels a round': ['back', work((t) => [t.gpu('그림', [b.setv(t.i, 0), b.repeat(2592, [b.chgv(t.i, 1), b.put(t.S, b.sub(b.mul(v(t.i), 2), 1), t.colour), b.put(t.S, b.mul(v(t.i), 2), 1234), tail()])])])],
    'halves one after the other in a round': ['back', work((t) => [t.gpu('그림', [b.setv(t.i, 0), b.repeat(2592, [b.chgv(t.i, 1), b.put(t.S, v(t.i), t.colour), b.put(t.S, b.add(v(t.i), 2592), 1234), tail()])])])],
    'from right to left now and then': ['waits', work((t) => [
        t.gpu('바로', t.pic([b.put(t.S, v(t.i), t.colour)])),
        b.iff(eq(b.qm(v(t.f), 12, 'MOD'), 5), [t.gpu('거꾸로', [b.setv(t.i, 2001), b.repeat(2000, [b.chgv(t.i, -1), b.put(t.S, v(t.i), t.colour), tail()])])])])],
    'another loop reads the picture': ['back', work((t) => [
        t.gpu('그림', t.pic([b.put(t.S, v(t.i), t.colour)])),
        t.gpu('읽기', t.pic([b.setv(t.got, b.item(t.S, v(t.i))), b.put(t.O, v(t.i), b.add(v(t.got), 1))])), b.setv(t.out, v(t.got))])],
    'the list is shown on the stage': ['back', work((t) => [t.gpu('그림', t.pic([b.put(t.S, v(t.i), t.colour)]))], { visible: true })],
    // variables that only some rounds give a value (tmp…: nobody looks at them, so they may hold another value than without the card)
    'values some rounds set, for a function inside': ['card', work((t, p) => {
        const [a, c] = ['tmp1', 'tmp2'].map((n) => p.variable(n, 0));
        const shade = p.func('밝기', [], [], () => ({ body: [b.setv(c, b.add(b.mul(v(a), 3), 1)), b.iff(b.cmp(v(c), 'GREATER', 900), [b.setv(c, 900)])] }));
        return [t.gpu('그림', t.pic([b.setv(t.got, t.colour), b.iff(eq(b.qm(v(t.i), 3, 'MOD'), 0), [b.setv(a, b.add(b.qm(v(t.i), 400, 'MOD'), v(t.f))), shade(), b.chgv(t.got, v(c))]), b.put(t.S, v(t.i), v(t.got))]))];
    })],
    'a function nobody calls touches the list': ['card', work((t, p) => {
        p.func('안 쓰는 것', [], [], () => ({ body: [b.put(t.S, 1, 0)] }));
        return [t.gpu('그림', t.pic([b.put(t.S, v(t.i), t.colour)]))];
    })],
    'and the script calls that function too': ['waits', work((t, p) => {
        const [a, c] = ['tmp1', 'tmp2'].map((n) => p.variable(n, 0));
        const shade = p.func('밝기', [], [], () => ({ body: [b.setv(c, b.add(b.mul(v(a), 3), 1))] }));
        return [t.gpu('그림', t.pic([b.setv(t.got, t.colour), b.iff(b.cmp(v(t.i), 'LESS', b.add(4000, v(t.f))), [b.setv(a, v(t.i)), shade(), b.chgv(t.got, v(c))]), b.put(t.S, v(t.i), v(t.got))])),
            shade(), b.put(t.O, 1, v(c)), b.setv(t.out, b.item(t.O, 1))];
    })],
    'the function begins with what a round has left': ['waits', work((t, p) => {
        const a = p.variable('tmp1', 0);
        return [t.gpu('그림', [b.put(t.O, 1, v(a)), ...t.pic([b.iff(b.cmp(v(t.i), 'LESS', b.add(4000, v(t.f))), [b.setv(a, v(t.i))]), b.put(t.S, v(t.i), t.colour)])]), b.setv(t.out, b.item(t.O, 1))];
    })],
    'a function around it begins with that': ['waits', work((t, p) => {
        const a = p.variable('tmp1', 0);
        const all = p.func('모두', [], [], () => ({ body: [b.put(t.O, 1, v(a)), t.gpu('그림', t.pic([b.iff(b.cmp(v(t.i), 'LESS', b.add(4000, v(t.f))), [b.setv(a, v(t.i))]), b.put(t.S, v(t.i), t.colour)]))] }));
        return [all(), b.setv(t.out, b.item(t.O, 1))];
    })],
    'a pixel is put by the processor': ['never', work((t) => [t.gpu('그림', t.pic([b.put(t.S, v(t.i), t.colour)])), b.put(t.S, 100, 255)])],
    'a pixel is read by the processor': ['never', work((t) => [t.gpu('그림', t.pic([b.put(t.S, v(t.i), t.colour)])), b.setv(t.out, b.item(t.S, v(t.f)))])],
    'a pixel is taken out by the processor': ['never', work((t) => [t.gpu('그림', t.pic([b.put(t.S, v(t.i), t.colour)])), b.remove(t.S, 3), b.push(t.S, 9)])],
    'the processor asks whether a colour is there': ['never', work((t) => [t.gpu('그림', t.pic([b.put(t.S, v(t.i), t.colour)])), b.iff(b.has(t.S, 70062), [b.chgv(t.out, 1)])])],
};

const served = await serveSources();
const browser = await chromium.launch(software
    ? { headless: true, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] }
    : { headless: true, channel: 'chromium', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const pages = await Promise.all([1, 2, 3].map(async () => {
const page = await browser.newPage({ viewport: { width: 1000, height: 720 } });
page.on('pageerror', (e) => console.log('   [page]', e.message));
await page.goto(`${served.base}/player.html?mode=js`);
await page.waitForFunction(() => window.openProject);
await page.evaluate(async (software) => {
    const { Player } = await import('/src/player.js');
    const holder = document.getElementById('player');
    holder.hidden = false;
    const player = new Player(holder, { mode: 'js', threads: false, card: { software, eager: true } });
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    console.warn = () => {};
    /** Runs a work frame by frame in the page's player. Every frame: the stage's pixels as a number, and whether they came from the card. */
    const one = async (project, card, { frames, again, lose }) => {
        const p = player;
        p.webgl = card;
        await p.load(project, async () => null);
        if (card !== Boolean(p.vm.gpu)) throw new Error('the player has not done as it was told');
        p.advance = () => 0; // (the frames are run by hand)
        const { gl } = p.renderer;
        const out = { seen: [], used: [], waits: false, items: [], errors: [], first: p.vm.gpu?.screen };
        const px = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4);
        p.start();
        for (let f = 0; f < frames; f++) {
            if (f === again) { p.stop(); p.start(); }
            if (f === lose && card) { p.card.gl.getExtension('WEBGL_lose_context').loseContext(); await sleep(50); }
            p.bridge.tick(); p.extras.frame(); p.draw();
            gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, px);
            let sum = 0; for (let i = 0; i < px.length; i++) sum = (Math.imul(sum, 31) + px[i]) | 0;
            out.seen.push(sum);
            out.used.push(Boolean(p.vm.screen.canvas));
            out.waits = Boolean(p.vm.gpu?.loops.some((s) => s.waited));
            // (to look at the list is to fetch it: only now and then)
            if (f % 10 === 7 || f === frames - 1) out.items.push(p.vm.model.lists.map((_, i) => { let h = 0; const L = p.vm.listItems(i); for (let k = 0; k < L.length; k++) h = (Math.imul(h, 31) + (L[k] | 0)) | 0; return `${L.length}:${h}`; }), p.vm.model.globals.map((g, i) => (/^(?:\$GPU|tmp)/.test(g.name) ? '' : p.vm.globalGet[i]())));
            for (let i = 0; i < 6000 && p.vm.gpu?.loops.some((s) => s.state === 'making' && s.program.look() === 'making'); i++) await sleep(10);
        }
        out.errors = p.vm.errors.map((e) => e.message);
        out.loops = (p.vm.gpu?.loops ?? []).map((s) => `${s.state} ${s.why} ${s.runs}`);
        out.last = p.vm.gpu?.screen;
        p.stop();
        delete p.advance;
        return out;
    };
    window.pair = async (project, o) => [await one(project, false, o), await one(project, true, o)];
}, software);
return page;
}));

let failed = 0;
let passed = 0;
const jobs = [];
const check = (...a) => jobs.push(a);
const run = async (page, name, way, project, o) => {
    if (opt('only') && !name.includes(opt('only'))) return;
    const [a, g] = await page.evaluate(([p, o]) => window.pair(p, o), [project, { frames: 24, again: -1, lose: -1, ...o }]);
    const bad = [];
    const at = a.seen.findIndex((x, i) => x !== g.seen[i]);
    if (at >= 0) bad.push(`the stage differs in frame ${at} (${a.seen.filter((x, i) => x !== g.seen[i]).length} of ${a.seen.length})`);
    if (new Set(a.seen).size < 6) bad.push(`only ${new Set(a.seen).size} different pictures: the test shows nothing`);
    if (JSON.stringify(a.items) !== JSON.stringify(g.items)) bad.push('the lists or variables differ');
    if (a.errors.length + g.errors.length) bad.push([...a.errors, ...g.errors][0]);
    if (way !== 'lost' && g.loops.some((s) => !s.startsWith('on '))) bad.push(`loops: ${g.loops.join('; ')}`);
    const late = g.used.slice(-4);
    const went = g.first < 0 ? 'never' : late.every(Boolean) ? (g.waits ? 'waits' : 'card') : late.some(Boolean) ? 'both' : 'back';
    if (way !== 'lost' && went !== way) bad.push(`went the way '${went}', not '${way}'`);
    if (way === 'lost' && (!g.used.includes(true) || went !== 'back')) bad.push(`went the way '${went}'`);
    if (args.includes('--tell')) console.log(name.padEnd(44), went, g.used.map((x) => (x ? '#' : '.')).join(''), g.loops.join('; '));
    if (bad.length) { failed++; console.log(`FAIL ${name}: ${bad.join('; ')}`); } else passed++;
};
for (const [name, [way, project]] of Object.entries(WORKS)) check(name, way, project, way === 'back' ? { frames: 60 } : {});
check('stopped and started again', 'card', WORKS['row by row'][1], { again: 12, frames: 28 });
check('only some pixels are new, started again', 'card', WORKS['only some pixels are new'][1], { again: 12, frames: 28 });
check('the card is lost', 'lost', WORKS['row by row'][1], { lose: 14 });
await Promise.all(pages.map(async (page) => { while (jobs.length) await run(page, ...jobs.shift()); }));
console.log(failed ? `${failed} FAILED` : `all right (${passed})`);
await browser.close();
served.close?.();
process.exit(failed ? 1 : 0);
