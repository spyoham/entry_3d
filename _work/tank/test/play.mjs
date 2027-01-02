// The game as somebody plays it, with pictures of the whole page: the title, a battle, the sight, a shot.   node test/play.mjs work.ent [name] ["step;step;…"]
//   steps: shot N | key K ms | down K | up K | wait ms | move x y | click | type words | js <code in the page: G S L, no semicolon> | until name [ms] (till it is more than 0) | say names… (@file: the steps are its lines)
//   HEAR=file.wav writes down what is heard; the step `mark name` tells how far that is
import fs from 'node:fs'; import { open } from './page.mjs'; import { tap, save } from './hear.mjs';
const [work = 'out/test.ent', name = 'play', steps = ''] = process.argv.slice(2), HEAR = process.env.HEAR, g = await open(work, { w: 1600, h: 1000, before: HEAR ? tap : null }), p = g.page, T0 = Date.now();
const errors = async () => { const e = await g.errors(); if (e.length) { console.log('ERRORS', JSON.stringify([...new Set(e)].slice(0, 6))); return true; } return false; };
const shot = async (n) => { await p.screenshot({ path: `test/shots/${name}_${n}.png` }); };
await p.waitForFunction(() => G('state') >= 1 || window.player.vm.errors.length, null, { timeout: 90000 }); console.log('title after', ((Date.now() - T0) / 1000).toFixed(1), 's'); await errors(); await p.waitForTimeout(1200);
for (const s of (steps[0] === '@' ? fs.readFileSync(steps.slice(1), 'utf8').split('\n') : steps.split(';')).map((x) => x.trim()).filter(Boolean)) {
    const [k, ...r] = s.split(' ');
    if (k === 'shot') await shot(r[0]); else if (k === 'mark') console.log('heard', (await p.evaluate(() => window.heard?.time() ?? 0)).toFixed(1), 's:', r.join(' ')); else if (k === 'key') { await p.keyboard.down(r[0]); await p.waitForTimeout(+(r[1] ?? 80)); await p.keyboard.up(r[0]); } else if (k === 'down') await p.keyboard.down(r[0]); else if (k === 'up') await p.keyboard.up(r[0]); else if (k === 'wait') await p.waitForTimeout(+r[0]); else if (k === 'move') await p.mouse.move(+r[0], +r[1]); else if (k === 'click') { await p.mouse.down(); await p.waitForTimeout(90); await p.mouse.up(); }
    else if (k === 'until') console.log(r[0], await p.evaluate(async ([n, ms]) => { const t = performance.now(); while (performance.now() - t < ms) { if (G(n) > 0) return 'after ' + Math.round(performance.now() - t) + ' ms'; await frame(); } return 'never'; }, [r[0], +(r[1] ?? 60000)]));
    else if (k === 'type') await p.keyboard.type(r.join(' '), { delay: 30 }); else if (k === 'js') console.log(JSON.stringify(await p.evaluate(r.join(' ')))); else if (k === 'say') console.log(((Date.now() - T0) / 1000).toFixed(1), JSON.stringify(await p.evaluate((l) => Object.fromEntries(l.map((n) => { const [a, i] = n.split('.'); return [n, i ? +(+L(a)[i - 1]).toFixed(3) : typeof G(a) === 'number' ? +G(a).toFixed(3) : G(a)]; })), r)));
    if (await errors()) break;
}
if (HEAR) await save(p, HEAR); const l = await g.loops(); console.log(l.map((x) => `${x.name}:${x.state}${x.different ? ' ' + (x.different * 100).toFixed(2) + '%' : ''}${x.why ? ' ' + x.why : ''}`).join(' | ')); const ref = await g.refused(); if (ref?.length) console.log('refused', JSON.stringify(ref).slice(0, 600)); await g.close();
