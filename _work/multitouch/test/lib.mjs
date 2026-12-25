// The work in the Entry site's own player, on a phone (emulated) with real touch events of several fingers.
// The file goes in the way the menu's 오프라인 작품 불러오기 takes it; nothing is saved, nobody is signed in.
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { createRequire } from 'node:module';
import { build } from '../build.mjs';
const require = createRequire(new URL('../../../entry-vibe-coding/package.json', import.meta.url));
const { chromium, devices } = require('playwright');
export const HERE = path.dirname(url.fileURLToPath(import.meta.url));
export const SHOTS = path.join(HERE, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });
const PLAYER = 'https://playentry.org/iframe/6a487dcf5a9c302cae6cc555', EDITOR = 'https://playentry.org/ws/new';   // (any public work's player)

// (658 x 421 is the frame a work's page gives the player on this phone: lower, and the player's bar lies over the stage)
export async function open({ where = 'player', phone = true, slow = 1 } = {}) {
    const { file } = await build(path.join(SHOTS, `work_${process.pid}.ent`));
    const bytes = fs.readFileSync(file).toString('base64'); fs.rmSync(file);
    const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
    const ctx = await browser.newContext(phone ? { ...devices['Galaxy S9+ landscape'], viewport: { width: 658, height: 421 } } : { viewport: { width: 1400, height: 900 }, hasTouch: true });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(where === 'player' ? PLAYER : EDITOR, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => typeof Entry !== 'undefined' && Entry.engine && Entry.stage && Entry.container && Entry.container.getAllObjects().length > 0, null, { timeout: 90000 });
    await page.waitForTimeout(3000);
    errors.length = 0;
    // the editor's guide for the first visit lies over the stage
    await page.evaluate(() => { for (const e of document.querySelectorAll('.tooltipGuide, [class*=tooltipGuide]')) e.remove(); });
    const up = await page.evaluate(async (b64) => {
        const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
        const fd = new FormData(); fd.append('projects', new File([bin], 'work.ent'));
        const res = await fetch('/rest/project/upload', { method: 'POST', body: fd });
        const t = await res.text();
        if (!res.ok) return `${res.status} ${t.slice(0, 200)}`;
        Entry.clearProject(); Entry.loadProject(JSON.parse(t));
        return 'ok';
    }, bytes);
    if (up !== 'ok') throw new Error('upload: ' + up);
    await page.waitForTimeout(4000);
    // every sound the work plays is noted
    await page.evaluate(() => {
        window.__snd = [];
        const S = createjs.Sound, play = S.play;
        S.play = function (id, ...a) { let name = id; for (const o of Entry.container.getAllObjects()) for (const s of o.sounds || []) if (s.id === id) name = s.name; window.__snd.push(name); return play.call(this, id, ...a); };
    });
    const cdp = await ctx.newCDPSession(page);
    if (slow > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: slow });
    const at = new Map();   // finger -> [x, y] on the stage
    const send = async (type, changed) => {
        const b = await page.evaluate(() => { const r = document.querySelector('#entryCanvas').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; });
        await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: changed.map(([id, [x, y]]) => ({ id, x: b[0] + (x + 240) / 480 * b[2], y: b[1] + (135 - y) / 270 * b[3] })) });
    };
    const p = {
        page, errors, cdp,
        run: async () => { await page.evaluate(() => Entry.engine.toggleRun()); await page.waitForTimeout(1500 * slow); },
        stop: () => page.evaluate(() => Entry.engine.toggleStop()),
        wait: (ms) => page.waitForTimeout(ms),
        // fingers down, moved and up; ids are the test's own (0..)
        down: async (id, x, y) => { at.set(id, [x, y]); await send('touchStart', [...at]); },
        move: async (id, x, y) => { at.set(id, [x, y]); await send('touchMove', [...at]); },
        // (a touchEnd names the fingers that are lifted, the others stay)
        up: async (id) => { const was = at.get(id); at.delete(id); await send('touchEnd', [[id, was]]); },
        // all of them in one event
        downAll: async (list) => { list.forEach(([x, y], i) => at.set(i, [x, y])); await send('touchStart', [...at]); },
        upAll: async () => { if (!at.size) return; at.clear(); await send('touchEnd', []); },
        forget: () => at.clear(),
        tap: async (x, y) => { await p.down(9, x, y); await p.wait(60); await p.up(9); },
        V: (n) => page.evaluate((n) => { const v = Entry.variableContainer.variables_.find((v) => v.name_ === n); return v ? v.value_ : undefined; }, n),
        setV: (n, x) => page.evaluate(([n, x]) => { Entry.variableContainer.variables_.find((v) => v.name_ === n).setValue(x); }, [n, x]),
        L: (n) => page.evaluate((n) => { const v = Entry.variableContainer.lists_.find((v) => v.name_ === n); return v ? v.array_.map((x) => +x.data) : undefined; }, n),
        text: (id) => page.evaluate((id) => Entry.container.getObject(id).entity.getText(), id),
        sounds: () => page.evaluate(() => window.__snd.splice(0)),
        running: () => page.evaluate(() => Entry.engine.state),
        shot: async (name) => { await page.waitForTimeout(60); const d = await page.evaluate(() => { Entry.stage.update(); return document.querySelector('#entryCanvas').toDataURL('image/png'); }); fs.writeFileSync(path.join(SHOTS, name + '.png'), Buffer.from(d.split(',')[1], 'base64')); },
        close: () => browser.close(),
    };
    return p;
}
