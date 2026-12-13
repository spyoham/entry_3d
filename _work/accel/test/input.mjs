// Keyboard, pointer and the answer box in the player page: a small work that counts what it gets,
// driven with real browser input (headless Chromium).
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
const mouse = (axis) => B('coordinate_mouse', [null, axis, null]);
p.object('target', [
    onStart(forever([
        setv(v.mx, mouse('x')),
        setv(v.my, mouse('y')),
        ifelse(B('is_press_some_key', ['32', null]), [setv(v.held, 1)], [setv(v.held, 0)]),
        ifelse(B('is_clicked', [null]), [setv(v.down, 1)], [setv(v.down, 0)]),
        ifelse(B('reach_something', [null, 'mouse', null]), [setv(v.over, 1)], [setv(v.over, 0)]),
    ])),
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
} finally {
    await browser.close();
    await served.close();
}
console.log(failed ? `${failed} failed` : 'all ok');
process.exit(failed ? 1 : 0);
