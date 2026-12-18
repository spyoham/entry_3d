// What the new engine turns a script into: a small demo project, each script cut out as the editor draws it
// (out/blk<i>.png) and the JavaScript the script compiler generates for it (out/gen.json).
// usage: node gen.mjs
import fs from 'node:fs';
import path from 'node:path';
import { B, newId } from '../expfn/lib.mjs';
import { packEnt } from '../cplot/pack.mjs';
import { openEditor, loadEnt, HERE } from './lib.mjs';

const vn = newId();
const num = (v) => B('number', [String(v)]);
const get = (id) => B('get_variable', [id, null]);
const inc = () => B('set_variable', [vn, B('calc_basic', [get(vn), 'PLUS', num(1)]), null]);
const trick = () => B('wait_until_true', [B('boolean_not', [null, B('continue_repeat', [null]), null]), null]);
const at = (blocks, x, y) => { blocks[0].x = x; blocks[0].y = y; return blocks; };
const body = () => [inc(), B('_if', [B('boolean_basic_operator', [get(vn), 'GREATER', num(50)]), null], [[B('locate_x', [get(vn), null])]])];
const scripts = [
    at([B('when_run_button_click', [null]), B('repeat_basic', [num(100), null], [body()])], 40, 40),
    at([B('when_run_button_click', [null]), B('repeat_basic', [num(100), null], [[...body(), trick()]])], 40, 360),
    at([B('when_run_button_click', [null]), B('repeat_basic', [num(100), null], [[B('if_else', [B('boolean_basic_operator', [get(vn), 'GREATER', num(50)]), null, null], [[inc()], []]), trick()]])], 40, 700),
    at([B('when_run_button_click', [null]), B('repeat_inf', [null], [[inc(), B('wait_second', [num(0.5), null])]])], 520, 40),
];
const variable = (name, id) => ({ name, id, value: 0, variableType: 'variable', visible: false, isCloud: false, isRealTime: false, cloudDate: false, object: null, x: 0, y: 0 });
const DOT = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const demo = path.join(HERE, 'demo.ent');
packEnt(demo, { name: '예시', tmpDir: path.join(HERE, '.tmp', 'pack-demo'), variables: [variable('n', vn)], functions: [], speed: 60,
    objects: [{ id: 'main', name: 'main', pictures: [{ id: 'p1', name: 'dot', buf: DOT, w: 1, h: 1 }], script: scripts }] });

const { browser, page } = await openEditor({ engine: 'develop', viewport: { width: 1600, height: 1300 } });
try {
    await loadEnt(page, demo);
    await page.waitForTimeout(1500);
    const sources = await page.evaluate(() => Entry.container.getAllObjects()[0].script.getThreads().map((th) => {
        try { const g = Entry.TurboCompiler._generate(th.getFirstBlock()); return { source: g.source, blocks: g.N.map(b => b.type), constants: g.K.map(k => typeof k === 'string' ? k : String(k)), funcs: g.F.length }; } catch (e) { return { error: String(e.message || e) }; }
    }));
    fs.mkdirSync(path.join(HERE, 'out'), { recursive: true });
    fs.writeFileSync(path.join(HERE, 'out', 'gen.json'), JSON.stringify(sources, null, 1));
    for (let i = 0; i < scripts.length; i++) {
        const box = await page.evaluate((i) => {
            const th = Entry.container.getAllObjects()[0].script.getThreads()[i];
            const g = th.getFirstBlock().view.svgGroup;
            const bb = g.getBBox();
            document.getElementById('sheet')?.remove();
            const d = document.createElement('div'); d.id = 'sheet';
            d.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;background:#fff;';
            const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            svg.setAttribute('width', bb.width + 12); svg.setAttribute('height', bb.height + 12);
            svg.style.cssText = 'display:block;background:#fff;';
            const c = g.cloneNode(true); c.setAttribute('transform', `translate(${6 - bb.x},${6 - bb.y})`);
            svg.appendChild(c); d.appendChild(svg); document.body.appendChild(d);
            return { width: Math.ceil(bb.width + 12), height: Math.ceil(bb.height + 12) };
        }, i);
        // the page is drawn at 2x so that the picture stays sharp when the write-up is printed
        fs.writeFileSync(path.join(HERE, 'out', `blk${i}.png`), await page.screenshot({ clip: { x: 0, y: 0, ...box } }));
        await page.evaluate(() => document.getElementById('sheet').remove());
    }
    for (const [i, s] of sources.entries()) { console.log(`--- script ${i}`); console.log(s.error || s.source); }
} finally { await browser.close(); }
