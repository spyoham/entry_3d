// What the work does with real touch events in the Entry site's player (CreateJS), a part at a time:
//   node test/touch.mjs panel | chord | pong | slow | editor      (no part named: all of them, one after another)
import { open } from './lib.mjs';
const parts = process.argv.slice(2);
const want = (n) => !parts.length || parts.includes(n);
let fails = 0;
const ok = (c, what) => { console.log((c ? 'ok   ' : 'FAIL ') + what); if (!c) fails++; };
const held = async (p) => (await p.L('손가락')).filter((n) => n > 0).sort((a, b) => a - b);
// the middle of a cell, 1..144
const cell = (n) => [((n - 1) % 16) * 30 - 225, 120 - Math.floor((n - 1) / 16) * 30];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const until = async (p, f, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await p.wait(50); } return false; };

async function panel(p) {
    await p.sounds();
    // fingers one after another, lifted in another order
    const seq = [20, 60, 100, 140];
    for (let i = 0; i < seq.length; i++) { await p.down(i, ...cell(seq[i])); await p.wait(120); ok(+(await p.V('몇개')) === i + 1, `finger ${i + 1} down: count ${await p.V('몇개')}`); }
    ok(same(await held(p), seq), 'the cells held: ' + (await held(p)));
    await p.up(1); await p.wait(120);
    ok(same(await held(p), [20, 100, 140]), 'the second one lifted, the others stay: ' + (await held(p)));
    await p.down(1, ...cell(75)); await p.wait(120);
    ok(same(await held(p), [20, 75, 100, 140]) && (await p.L('손가락'))[1] === 75, 'down again elsewhere: it gets the free number 2');
    ok(same(await p.sounds(), ['음1', '음2', '음3', '음4', '음4']), 'a sound for each finger');
    await p.upAll(); await p.wait(120);
    ok(+(await p.V('몇개')) === 0, 'all lifted: 0');
    // ten at once
    const ten = [18, 21, 24, 27, 30, 98, 101, 104, 107, 110];
    await p.downAll(ten.map(cell)); await p.wait(400);
    ok(same(await held(p), ten) && +(await p.V('최고')) === 10, 'ten at once: ' + (await held(p)).length);
    await p.shot('ten');
    await p.upAll(); await p.wait(120);
    ok(+(await p.V('몇개')) === 0, 'and none is left behind');
    // taps shorter than a frame: down and up together
    await p.sounds();
    for (let i = 0; i < 6; i++) { await p.down(0, ...cell(40 + i)); await p.up(0); }
    await p.wait(200);
    ok((await p.sounds()).length === 6 && +(await p.V('몇개')) === 0, 'six quick taps: none lost, none stuck');
    // a finger that slides onto another one's cell and is lifted there: the other one stays
    await p.down(0, ...cell(50)); await p.down(1, ...cell(58)); await p.move(1, ...cell(54)); await p.move(1, ...cell(50)); await p.wait(100);
    ok(same(await held(p), [50, 58]), 'a slide keeps the cell it began on: ' + (await held(p)));
    await p.up(1); await p.wait(120);
    ok(same(await held(p), [50]), 'lifted over another finger: only its own is freed: ' + (await held(p)));
    // the browser takes the touches away (a system gesture)
    await p.down(1, ...cell(90)); await p.wait(80);
    await p.cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] }); p.forget(); await p.wait(150);
    ok(+(await p.V('몇개')) === 0, 'touches cancelled by the browser: 0 left');
    // every cell can be touched, in its corners too
    let bad = [];
    for (let n = 17; n <= 144; n += 1) { const [x, y] = cell(n), s = n % 2 ? 1 : -1; await p.down(0, x + 13 * s, y - 13 * s); await p.wait(25); const h = await held(p); await p.up(0); if (!same(h, [n])) bad.push(n + ':' + h); }
    ok(!bad.length, 'all 128 cells answer near their corners' + (bad.length ? ': not ' + bad.join(' ') : ''));
    // stopped and started again
    await p.stop(); await p.wait(400); await p.run();
    await p.downAll([cell(33), cell(48)]); await p.wait(200);
    ok(same(await held(p), [33, 48]) && +(await p.V('최고')) === 2, 'stopped and started again: works as before');
    await p.upAll();
}
async function chord(p) {
    await p.tap(0, 120); await p.wait(400);
    ok(+(await p.V('화면')) === 2, 'the middle tab opens the chords');
    await p.shot('chord0'); await p.sounds();
    const key = (k) => [k * 60 - 255, -60];
    for (const [keys, name, words] of [[[1, 3, 5], 'C 화음', '도  ·  미  ·  솔'], [[4, 6, 8], 'F 화음', '파  ·  라  ·  높은 도'], [[2, 4, 5, 7], 'G7 화음', '레  ·  파  ·  솔  ·  시'], [[1, 8], '', '도  ·  높은 도'], [[1, 3, 5, 8], 'C 화음', '도  ·  미  ·  솔  ·  높은 도']]) {
        await p.downAll(keys.map(key)); await p.wait(200);
        const [t, w, s] = [await p.V('제목'), await p.V('안내'), await p.sounds()];
        ok(String(t) === name && w === words && same(s, keys.map((k) => '음' + k)), `${keys}: "${t}" / ${w} / ${s}`);
        if (keys.length === 4 && keys[0] === 2) await p.shot('chord_G7');
        await p.upAll(); await p.wait(150);
    }
    ok((await p.L('건반')).every((n) => n === 0) && String(await p.V('제목')).includes('눌러'), 'lifted: no key held');
    // two fingers on one key: one lifted, the key stays
    await p.downAll([[-225, -60], [-195, -60]]); await p.wait(100); await p.up(1); await p.wait(120);
    ok((await p.L('건반'))[0] === 1, 'two fingers on a key, one lifted: the key stays down'); await p.upAll();
}
async function pong(p) {
    await p.tap(165, 120); await p.wait(500);
    ok(+(await p.V('화면')) === 3 && +(await p.V('경기')) === 0, 'the right tab opens the game: it waits');
    await p.down(0, -210, 45); await p.wait(300);
    ok(+(await p.V('경기')) === 0, 'one side alone does not start it');
    await p.down(1, 210, -75); await p.wait(120);
    ok(+(await p.V('경기')) === 1, 'both sides together do');
    await p.wait(300);
    ok(+(await p.V('막대1')) > 0 && +(await p.V('막대2')) < -30, `both bats move at once: ${await p.V('막대1')}, ${await p.V('막대2')}`);
    await p.shot('pong');
    await p.setV('막대1', -90); await p.setV('막대2', 60); await p.wait(60);
    await p.up(0); await p.wait(60); const a = +(await p.V('막대1')); await p.wait(200);
    ok(+(await p.V('막대1')) === a && a < 78 && +(await p.V('막대2')) < 0, `one lifted: its bat stands (${a}), the other goes on (${await p.V('막대2')})`); await p.upAll();
    // two players who follow the ball, each with a finger of their own
    let hits = 0; await p.sounds();
    const t = Date.now(); let on = [0, 0];
    while (Date.now() - t < 9000) {
        const s = await p.page.evaluate(() => { const v = (n) => +Entry.variableContainer.variables_.find((x) => x.name_ === n).value_; return [v('공y'), v('막대1'), v('막대2')]; });
        for (const k of [0, 1]) {
            const d = s[0] - s[1 + k], w = d > 9 ? 1 : d < -9 ? -1 : 0;
            if (w !== on[k]) { if (on[k]) await p.up(k); if (w) await p.down(k, k ? 210 : -210, w > 0 ? 45 : -75); on[k] = w; }
        }
        await p.wait(15);
    }
    await p.upAll(); hits = (await p.sounds()).filter((s) => s === '막대').length;
    ok(hits >= 4, `two players keep the ball going: ${hits} hits in 9 s, ${await p.V('점수1')} : ${await p.V('점수2')}`);
    // to the end: nobody moves out of the corner
    await p.setV('점수1', 4); await p.setV('점수2', 4);
    await p.downAll([[-210, -75], [210, -75]]);
    ok(await until(p, async () => +(await p.V('경기')) === 3, 30000), `it ends: ${await p.V('점수1')} : ${await p.V('점수2')}, "${await p.V('안내')}"`);
    await p.shot('pong_end');
    await p.wait(1500);
    ok(+(await p.V('경기')) === 3, 'the fingers still down do not start the next one');
    await p.upAll(); await p.wait(300);
    await p.downAll([[-210, 45], [210, 45]]); await p.wait(200);
    ok(+(await p.V('경기')) === 1 && +(await p.V('점수1')) + +(await p.V('점수2')) === 0, 'both again: a new game from 0 : 0');
    await p.upAll();
    // the keyboard, for those without a touch screen
    await p.tap(-165, 120); await p.wait(200); await p.tap(165, 120); await p.wait(300);
    await p.page.keyboard.down('w'); await p.page.keyboard.down('ArrowDown'); await p.wait(300);
    ok(+(await p.V('경기')) === 1 && +(await p.V('막대1')) > +(await p.V('막대2')), 'W and the down arrow do it too');
    await p.page.keyboard.up('w'); await p.page.keyboard.up('ArrowDown');
    await p.tap(-165, 120); await p.wait(400);
    ok(+(await p.V('화면')) === 1, 'back to the first tab'); await p.shot('back');
}
// frames a second of the work's own loop
async function pace(p, name) {
    const r = await p.page.evaluate(() => new Promise((res) => { let n = 0, t0 = performance.now(); const u = Entry.engine.update; Entry.engine.update = function () { n++; return u.apply(this, arguments); }; clearInterval(Entry.engine.ticker); Entry.engine.ticker = setInterval(Entry.engine.update, Math.floor(1000 / 60)); setTimeout(() => { Entry.engine.update = u; res(n / (performance.now() - t0) * 1000); }, 3000); }));
    console.log(`     ${name}: ${r.toFixed(1)} ticks a second`);
    return r;
}
const run = async (name, opt, f) => {
    if (!want(name)) return;
    console.log('--- ' + name);
    const p = await open(opt); await p.run();
    try { await f(p); ok(!p.errors.length && (await p.running()) === 'run', 'still running, no errors ' + p.errors.join(' | ')); } finally { await p.close(); }
};
await run('panel', {}, panel);
await run('chord', {}, chord);
await run('pong', {}, pong);
// a processor six times slower than this one
await run('slow', { slow: 6 }, async (p) => {
    await p.wait(2000);
    await pace(p, 'panel, nothing touched');
    await p.downAll([20, 60, 100, 140, 75].map(cell)); await p.wait(600);
    ok(+(await p.V('몇개')) === 5, 'five at once: ' + (await p.V('몇개')));
    await pace(p, 'panel, five fingers'); await p.upAll();
    await p.tap(165, 120); await p.wait(800); await p.downAll([[-210, 45], [210, -75]]); await p.wait(300);
    ok((await pace(p, 'pong')) > 40, 'the game keeps its pace');
});
// the editor's stage, a computer with a touch screen, and its mouse
await run('editor', { where: 'editor', phone: false }, async (p) => {
    await p.downAll([20, 60, 100, 140].map(cell)); await p.wait(400);
    ok(+(await p.V('몇개')) === 4, 'the editor: four at once: ' + (await p.V('몇개')));
    await p.shot('editor'); await p.upAll(); await p.wait(200);
    const b = await p.page.evaluate(() => { const r = document.querySelector('#entryCanvas').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; });
    await p.page.mouse.move(b[0] + b[2] / 2, b[1] + b[3] / 2); await p.page.mouse.down(); await p.wait(150);
    ok(+(await p.V('몇개')) === 1, 'the mouse is one finger'); await p.page.mouse.up(); await p.wait(150);
    ok(+(await p.V('몇개')) === 0, 'and lets go');
});
console.log(fails ? fails + ' FAILED' : 'all passed');
process.exit(fails ? 1 : 0);
