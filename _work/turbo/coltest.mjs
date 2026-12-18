// Why does "touching an overlapping object" cost about the same on the new engine? Time the collision functions directly:
// the engine's entry point (Entry.FastCollision.check: the alpha-mask path first, the original when that cannot decide)
// against the original ndgmr.checkPixelCollision, for three kinds of sprite and several placements, and count how
// often the mask path had to fall back to the original.
//   node coltest.mjs [--gpu]  -> out/coltest[.gpu].json
import fs from 'node:fs';
import path from 'node:path';
import { newId } from '../expfn/lib.mjs';
import { packEnt } from '../cplot/pack.mjs';
import { openEditor, loadEnt, HERE } from './lib.mjs';
import { png, circle } from './png.mjs';
const gpu = process.argv.includes('--gpu');
const launch = gpu ? { channel: 'chromium', args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] } : {};
const S = 96;
const hard = png(S, S, (x, y) => (Math.hypot(x + 0.5 - S / 2, y + 0.5 - S / 2) <= S / 2 - 1 ? [37, 125, 224, 255] : [0, 0, 0, 0]));   // a circle with a hard edge
const square = png(S, S, () => [244, 114, 48, 255]);                                                                                    // every pixel opaque
// a figure with a hole and thin limbs, the way drawn characters are: a ring and a cross
const figure = png(S, S, (x, y) => { const d = Math.hypot(x + 0.5 - S / 2, y + 0.5 - S / 2); const on = (d > 30 && d < 44) || Math.abs(x - S / 2) < 4 || Math.abs(y - S / 2) < 4; return on ? [0, 184, 148, 255] : [0, 0, 0, 0]; });
const kinds = { 'soft circle': circle(S, [37, 125, 224]), 'hard circle': hard, 'square': square, 'ring and cross': figure };
const objects = [];
for (const [name, buf] of Object.entries(kinds)) for (const side of ['A', 'B']) objects.push({ id: `${name} ${side}`.replace(/ /g, '_'), name: `${name} ${side}`, pictures: [{ id: newId(), name: 'p', buf, w: S, h: S }], entity: { x: 0, y: 0 }, script: [[]] });
const file = path.join(HERE, '.tmp', 'coltest.ent');
fs.mkdirSync(path.dirname(file), { recursive: true });
packEnt(file, { name: '닿기 시험', tmpDir: path.join(HERE, '.tmp', 'packc'), variables: [], functions: [], speed: 60, objects });

const result = {};
for (const engine of ['release', 'develop']) {
    const { browser, page } = await openEditor({ engine, ...launch });
    try {
        await loadEnt(page, file);
        result[engine] = await page.evaluate((names) => {
            const E = window.Entry, nd = window.ndgmr;
            const original = nd.checkPixelCollision;
            let fell = 0;
            const time = (f, n = 300) => { let r, best = Infinity; for (let i = 0; i < 20; i++) r = f(); for (let round = 0; round < 3; round++) { const t0 = performance.now(); for (let i = 0; i < n; i++) r = f(); best = Math.min(best, (performance.now() - t0) / n * 1000); } return [+best.toFixed(1), !!r]; };
            const rows = {};
            for (const name of names) {
                const a = E.container.getObject(`${name} A`.replace(/ /g, '_')).entity, b = E.container.getObject(`${name} B`.replace(/ /g, '_')).entity;
                for (const [place, x, y] of [['overlap by half', 48, 0], ['overlap almost fully', 4, 0], ['overlap by a sliver', 90, 0], ['boxes overlap, corner to corner', 80, 80], ['far apart', 200, 0]]) {
                    a.setX(-100); a.setY(0); b.setX(-100 + x); b.setY(y);
                    E.stage.updateForce && E.stage.updateForce();
                    const row = { original: time(() => original.call(nd, a.object, b.object, 0.2, false)) };
                    if (E.FastCollision) {
                        nd.checkPixelCollision = function (...args) { fell++; return original.apply(nd, args); };
                        fell = 0; E.FastCollision.check(a.object, b.object, 0.2, false); row.fellBack = fell > 0;
                        nd.checkPixelCollision = original;
                        row.engine = time(() => E.FastCollision.check(a.object, b.object, 0.2, false));
                    }
                    rows[`${name} | ${place}`] = row;
                }
            }
            return rows;
        }, Object.keys(kinds));
        console.log(`== ${engine}${gpu ? ' (graphics card)' : ' (no graphics card)'}: microseconds a check [time, touching]`);
        for (const [k, v] of Object.entries(result[engine])) console.log('  ' + k.padEnd(48), 'original', JSON.stringify(v.original).padEnd(15), v.engine ? `engine ${JSON.stringify(v.engine).padEnd(15)} ${v.fellBack ? 'fell back to the original' : 'decided by the mask'}` : '');
    } finally { await browser.close().catch(() => {}); }
}
fs.writeFileSync(path.join(HERE, 'out', `coltest${gpu ? '.gpu' : ''}.json`), JSON.stringify({ when: new Date().toISOString(), gpu, result }, null, 1));
