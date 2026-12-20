// Keyboard, pointer and the answer box in the player page: a small work that counts what it gets,
// driven with real browser input (headless Chromium). Also the keys Entry has no number for (F1,
// Home, Delete, the number pad), which have tessvm's numbers, and the mouse buttons one by one.
//   node test/input.mjs [--mode js]
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { serveSources } from './real/mine.mjs';
import { Project, B, s, getv, setv, chgv, onStart, onKey, forever, ifelse } from './real/build.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.join(here, '../../../entry-vibe-coding/package.json'));
const { chromium } = require('playwright');
const args = process.argv.slice(2);
const mode = args.includes('--mode') ? args[args.indexOf('--mode') + 1] : 'entry';

const p = new Project('input');
const v = {};
for (const name of ['mx', 'my', 'held', 'down', 'keys', 'clicks', 'ups', 'hits', 'hitUps', 'over', 'answer']) v[name] = p.variable(name, name === 'answer' ? '' : 0);
// keys beyond Entry's list, by tessvm's numbers: F1 112, Home 36, the pad's 1 97 and + 107, the top row's 1 49; Delete 46 and F2 113 start blocks
const HELD = { f1: 112, home: 36, pad1: 97, top1: 49, padAdd: 107, caps: 20, pageDown: 34 };
for (const name of [...Object.keys(HELD), 'dels', 'f2s']) v[name] = p.variable(name, 0);
p.variable('$M_BUTTONS', 0);
const mouse = (axis) => B('coordinate_mouse', [null, axis, null]);
p.object('target', [
    onStart(forever([
        setv(v.mx, mouse('x')),
        setv(v.my, mouse('y')),
        ifelse(B('is_press_some_key', ['32', null]), [setv(v.held, 1)], [setv(v.held, 0)]),
        ifelse(B('is_clicked', [null]), [setv(v.down, 1)], [setv(v.down, 0)]),
        ifelse(B('reach_something', [null, 'mouse', null]), [setv(v.over, 1)], [setv(v.over, 0)]),
        ...Object.entries(HELD).map(([name, code]) => ifelse(B('is_press_some_key', [String(code), null]), [setv(v[name], 1)], [setv(v[name], 0)])),
    ])),
    onKey(46, chgv(v.dels, 1)),
    onKey(113, chgv(v.f2s, 1)),
    onKey(39, chgv(v.keys, 1)),
    onKey(65, B('ask_and_wait', [s('이름?'), null]), setv(v.answer, B('get_canvas_input_value', [null, null]))),
    [B('mouse_clicked', [null]), chgv(v.clicks, 1)],
    [B('mouse_click_cancled', [null]), chgv(v.ups, 1)],
    [B('when_object_click', [null]), chgv(v.hits, 1)],
    [B('when_object_click_canceled', [null]), chgv(v.hitUps, 1)],
], { x: 100, y: 50, width: 120, height: 40, bgColor: '#ffd000' });
const project = p.json();

let failed = 0;
const ok = (cond, name, extra) => { if (!cond) failed++; console.log(cond ? '  ok  ' : '  FAIL', name, cond || extra === undefined ? '' : JSON.stringify(extra).slice(0, 400)); };
const served = await serveSources();
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
try {
    const page = await browser.newPage({ viewport: { width: 1000, height: 720 } });
    const problems = [];
    page.on('pageerror', (e) => problems.push(e.message));
    await page.goto(`${served.base}/player.html?mode=${mode}`);
    await page.waitForFunction(() => window.openProject);
    await page.evaluate((project) => window.openProject(project), project);
    await page.waitForFunction(() => !document.querySelector('.ea-cover button').hidden);
    await page.click('.ea-cover button');
    await page.waitForTimeout(200);
    const read = () => page.evaluate(() => Object.fromEntries(window.tessvm.vm.variables.map((x) => [x.name, x.value])));
    const rect = await page.locator('.ea-stage').boundingBox();
    // a point of the stage (480 x 270, the middle is 0, 0, up is +y) on the page
    const at = (x, y) => [rect.x + ((x + 240) / 480) * rect.width, rect.y + ((135 - y) / 270) * rect.height];
    const settle = () => page.waitForTimeout(120);

    await page.mouse.move(...at(-150, -80));
    await settle();
    let r = await read();
    ok(Math.abs(r.mx + 150) < 1.5 && Math.abs(r.my + 80) < 1.5, 'the pointer position is read', r);
    ok(r.over === 0, 'not touching the pointer away from the object', r);

    await page.mouse.move(...at(100, 50));
    await settle();
    r = await read();
    ok(Math.abs(r.mx - 100) < 1.5 && Math.abs(r.my - 50) < 1.5 && r.over === 1, 'over the object: position and touching', r);

    await page.mouse.down();
    await settle();
    r = await read();
    ok(r.down === 1 && r.clicks === 1 && r.hits === 1 && r.ups === 0, 'button down: clicked, the object clicked', r);
    await page.mouse.up();
    await settle();
    r = await read();
    ok(r.down === 0 && r.ups === 1 && r.hitUps === 1, 'button up: both release events', r);

    await page.mouse.click(...at(-150, -80));
    await settle();
    r = await read();
    ok(r.clicks === 2 && r.ups === 2 && r.hits === 1 && r.hitUps === 1, 'a click beside the object is not a click on it', r);

    await page.keyboard.press('ArrowRight');
    await settle();
    r = await read();
    ok(r.keys === 1, 'a key press starts its blocks once', r);
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(700); // held down: the keyboard's repeat starts the blocks again, as in Entry
    await page.keyboard.up('ArrowRight');
    r = await read();
    ok(r.keys >= 2, 'holding the key', r);

    await page.keyboard.down('Space');
    await settle();
    r = await read();
    ok(r.held === 1, 'a held key is seen', r);
    await page.keyboard.up('Space');
    await settle();
    r = await read();
    ok(r.held === 0, 'and its release', r);

    // every key of the keyboard: the keys Entry has no number for come with tessvm's numbers
    await page.evaluate(() => {
        window.__keys = [];
        // (the player listens on the way down; this one hears the event after it and sees what became of it)
        document.addEventListener('keydown', (e) => window.__keys.push([e.code, e.defaultPrevented]));
    });
    const hold = async (key, name) => {
        await page.keyboard.down(key);
        await settle();
        const during = await read();
        await page.keyboard.up(key);
        await settle();
        const after = await read();
        return { during: during[name], after: after[name], all: during };
    };
    for (const [key, name] of [['F1', 'f1'], ['Home', 'home'], ['NumpadAdd', 'padAdd'], ['CapsLock', 'caps'], ['PageDown', 'pageDown']]) {
        const got = await hold(key, name);
        ok(got.during === 1 && got.after === 0, `${key} is seen held and let go`, got);
    }
    await page.keyboard.press('Delete');
    await page.keyboard.press('F2');
    await settle();
    r = await read();
    ok(r.dels === 1 && r.f2s === 1, 'Delete and F2 start their blocks', r);
    let pad = await hold('Numpad1', 'top1');
    ok(pad.during === 1 && pad.all.pad1 === 0, "the number pad's 1 is the digit 1, as in Entry", pad);
    // the page keeps a key the work never asks about (F3: the browser's search), and loses the ones it reads
    await page.keyboard.press('F3');
    await page.keyboard.down('Control');
    await page.keyboard.press('F1'); // a chord with Ctrl is the browser's
    await page.keyboard.up('Control');
    await settle();
    const heard = await page.evaluate(() => window.__keys);
    const prevented = (code, nth = 0) => heard.filter(([c]) => c === code)[nth]?.[1];
    ok(prevented('F1') === true && prevented('Home') === true && prevented('Delete') === true, 'the keys the work reads do not reach the page', heard);
    ok(prevented('F3') === false, 'a key the work never reads stays the page’s', heard);
    ok(prevented('F1', 1) === false, 'and so does a chord with Ctrl', heard);

    // the mouse buttons one by one ($M_BUTTONS: 1 left, 2 right, 4 middle)
    const buttons = async () => (await read()).$M_BUTTONS;
    await page.mouse.move(...at(-150, -80));
    await page.mouse.down({ button: 'left' });
    await settle();
    const b1 = await buttons();
    await page.mouse.down({ button: 'right' });
    await settle();
    const b2 = await buttons();
    await page.mouse.move(rect.x + rect.width + 40, rect.y + 20); // away from the stage
    await page.mouse.up({ button: 'left' });
    await settle();
    const b3 = await buttons();
    await page.mouse.up({ button: 'right' });
    await settle();
    const b4 = await buttons();
    ok(b1 === 1 && b2 === 3 && b3 === 2 && b4 === 0, 'each mouse button is told of, also the second one pressed and the first one let go away from the stage', [b1, b2, b3, b4]);
    await page.mouse.move(...at(-150, -80));

    await page.keyboard.press('a');
    await page.waitForSelector('.ea-ask-box input', { state: 'visible', timeout: 5000 });
    const before = (await read()).keys;
    await page.fill('.ea-ask-box input', 'hello 39');
    await page.keyboard.press('ArrowRight'); // typing in the box is not playing
    await page.keyboard.press('Enter');
    await settle();
    r = await read();
    ok(r.answer === 'hello 39', 'the answer comes back', r);
    ok(r.keys === before, 'keys typed into the answer box do not reach the work', { before, after: r.keys });
    ok(await page.locator('.ea-ask-box').isHidden(), 'the answer box is gone');
    ok(problems.length === 0, 'no page errors', problems);
    const errors = await page.evaluate(() => window.tessvm.vm.errors.map((e) => e.message));
    ok(errors.length === 0, 'no errors in the work', errors);

    // the same work run the tessvm way: the number pad's digits have numbers of their own
    await page.goto(`${served.base}/player.html?mode=${mode}&tessvm=on`);
    await page.waitForFunction(() => window.openProject);
    await page.evaluate((project) => window.openProject(project), project);
    await page.waitForFunction(() => !document.querySelector('.ea-cover button').hidden);
    await page.click('.ea-cover button');
    await page.waitForTimeout(200);
    pad = await hold('Numpad1', 'pad1');
    ok(pad.during === 1 && pad.after === 0 && pad.all.top1 === 0, "the tessvm way: the number pad's 1 is key 97, not the digit 1", pad);
    const top = await hold('Digit1', 'top1');
    ok(top.during === 1 && top.all.pad1 === 0, 'and the top row’s 1 is key 49', top);
    const f1 = await hold('F1', 'f1');
    ok(f1.during === 1 && f1.after === 0, 'F1 the tessvm way', f1);
    ok(problems.length === 0, 'no page errors the tessvm way', problems);
} finally {
    await browser.close();
    await served.close();
}
console.log(failed ? `${failed} failed` : 'all ok');
process.exit(failed ? 1 : 0);
