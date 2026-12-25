// What 1.13's lists that stay on the graphics card are worth: one work twice, the second time with three of its lists
// named $GPU…, nothing else changed. A picture of 960x540 follows a ray over a map of 2048x2048
// heights for every pixel (up to 200 steps) and is mixed with the picture before it. The blocks are those of the figure "카드에 머무는 리스트" (content.mjs).
//   cmd //c "start /b /wait /affinity FFF node article113/stay.mjs"         (alone: it is timed; 45 s)
// With ordinary lists the accelerator leaves the two light functions to the processor by itself; that is its best way.
// Writes out/stay.json, which the write-up reads, and shots/stay-*.png to look at.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { compileProgram } from '../../rt2/ejs.mjs';
import { packEnt } from '../../rt2/pack.mjs';
import { serveSources } from '../test/real/mine.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..', '..', '..');
const W = 960, H = 540, MAP = 2048, ROUNDS = 3, SECONDS = 5;
const loops = (inside) => `i = 0; y = 0; while (y < ${H}) { x = 0; while (x < ${W}) { i += 1; ${inside} x += 1; } y += 1; }`;
const source = `
let $SCREEN = [], $GPU_지형 = [], $GPU_새그림 = [], $GPU_앞그림 = [];
let $SCREEN_W = ${W}, $SCREEN_H = ${H}, $SCREEN_FRAME = 0, $GPU_STATE = 0, $GPU_LEFT = 0, $GPU_LISTS = 0;
let x = 0, y = 0, i = 0, c = 0, go = 0, a1 = 0, a2 = 0, t = 0, k = 0, h = 0;
function $GPU_a() { ${loops(`
    a1 = (x - ${W / 2}) / ${H}; a2 = (${H / 2} - y) / ${H} - 0.35; t = 4; k = 0; c = 0.95;
    while (k < 200) {
        k += 1; t = t * 1.015 + 0.2;
        h = $GPU_지형[mod(Math.floor(go + t), ${MAP}) * ${MAP} + mod(Math.floor(1024 + a1 * t), ${MAP}) + 1];
        if (44 + a2 * t < h * 30) { c = h * (1 - k / 260); break; }
    }
    $GPU_새그림[i] = $GPU_앞그림[i] * 0.6 + c * 0.4;`)} }
function $GPU_b() { ${loops('$GPU_앞그림[i] = $GPU_새그림[i];')} }
function $GPU_c() { ${loops('$SCREEN[i] = Math.floor($GPU_새그림[i] * 255) * 65793;')} }
on('start', 'main', function () {
    i = 0;
    while (i < ${W * H}) { $SCREEN.push(0); $GPU_새그림.push(0); $GPU_앞그림.push(0); i += 1; }
    i = 0;
    while (i < ${MAP * MAP}) { x = mod(i, ${MAP}) * ${360 / MAP}; y = Math.floor(i / ${MAP}) * ${360 / MAP}; $GPU_지형.push(0.5 + 0.2 * sind(x * 23 + 40 * sind(y * 9)) + 0.2 * sind(y * 31 + 50 * sind(x * 11)) + 0.08 * sind(x * 97) * sind(y * 89)); i += 1; }
    for (;;) { go += 1; $GPU_a(); $GPU_b(); $GPU_c(); $SCREEN_FRAME += 1; }
});
`;
const DOT = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'stay-'));
const files = {};
for (const [kind, text] of [['plain', source.replace(/\$GPU_(지형|새그림|앞그림)/g, '$1')], ['stays', source]]) {
    const prog = compileProgram([text], { constPool: false, plainNumbers: true });
    for (const f of prog.functions) f.content = f.content.replaceAll('$GPU_a', '$GPU 그리기').replaceAll('$GPU_b', '$GPU 남기기').replaceAll('$GPU_c', '$GPU 보여주기');
    files[kind] = path.join(tmp, kind + '.ent');
    packEnt(files[kind], { name: kind, tmpDir: path.join(tmp, 'pack'), variables: prog.variables, functions: prog.functions, messages: prog.messages, speed: 60,
        objects: [{ id: 'main', name: '그림', pictures: [{ id: 'p_main', name: 'dot', buf: DOT, w: 1, h: 1 }], entity: { visible: false }, script: prog.objectScripts.main }] });
}
const { chromium } = createRequire(path.join(root, 'entry-vibe-coding/package.json'))('playwright');
const served = await serveSources(undefined, { isolated: true });
const browser = await chromium.launch({ headless: true, channel: 'chromium', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const out = { plain: [], stays: [] };
for (let round = 0; round < ROUNDS; round++) for (const kind of ['plain', 'stays']) {
    const page = await browser.newPage({ viewport: { width: 1000, height: 720 } });
    page.on('pageerror', (e) => console.log('   error', e.message));
    await page.goto(`${served.base}/player.html?mode=js`);
    await page.setInputFiles('#file', files[kind]);
    await page.waitForFunction(() => window.player?.vm && !document.querySelector('.ea-cover button').hidden, null, { timeout: 30000 });
    await page.click('.ea-cover button');
    await page.waitForFunction(() => { const l = player.vm.gpu?.loops ?? []; return l.length === 3 && l[0].state === 'on' && l[0].runs > 20 && l.every((s) => ['on', 'resting'].includes(s.state)); }, null, { timeout: 30000 })
        .catch(async (e) => { console.log(await page.evaluate(() => JSON.stringify([player.info.textContent, player.info.title, player.vm.errors.map((x) => x.message)]))); throw e; });
    await page.waitForTimeout(1500);
    const seen = [];
    for (let t = 0; t < SECONDS * 2; t++) { await page.waitForTimeout(500); seen.push(await page.evaluate(() => player.info.textContent)); }
    const read = (re) => { const l = seen.map((s) => Number(s.match(re)[1])).sort((a, b) => a - b); return l[l.length >> 1]; };
    const end = await page.evaluate(() => ({ title: player.info.title, errors: player.vm.errors.map((x) => x.message), off: player.vm.gpu.loops[0].state !== 'on' || player.vm.gpu.loops.some((s) => s.state === 'off') }));
    if (end.errors.length || end.off) throw new Error(JSON.stringify(end));
    const got = { fps: read(/^(\d+) 프레임/), ms: read(/([\d.]+) ms/) };
    out[kind].push(got);
    console.log(kind, JSON.stringify(got), round ? '' : '\n   ' + end.title.replaceAll('\n', '\n   '));
    if (!round) await page.locator('.ea-player').screenshot({ path: path.join(here, 'shots', `stay-${kind}.png`) });
    await page.close();
}
await browser.close();
served.close?.();
fs.rmSync(tmp, { recursive: true, force: true });
fs.writeFileSync(path.join(here, 'out', 'stay.json'), JSON.stringify({ width: W, height: H, map: MAP, ...out }, null, 1) + '\n');
process.exit(0);
