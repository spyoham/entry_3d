// How full the card's table of lists is (4096 numbers a row, 16,384 rows at most): node test/rows.mjs work.ent
import { open } from './page.mjs';
const g = await open(process.argv[2] ?? 'out/test.ent', { quiet: true }), p = g.page; await p.waitForFunction(() => G('state') >= 1 || window.player.vm.errors.length, null, { timeout: 40000 }); await p.waitForTimeout(1200);
const r = await p.evaluate(() => { const vm = window.player.vm, name = (l) => vm.model.lists[l]?.name ?? String(l); return ['atlas', 'easel'].map((k) => { const a = vm.gpu?.[k]; return a ? [k, a.rows, a.card.maxSize, [...a.places].map(([l, q]) => [name(l), q.rows]).sort((x, y) => y[1] - x[1]).slice(0, 26)] : [k]; }); });
for (const [k, rows, max, l] of r) if (l) console.log(k, rows, 'of', max, 'rows:', l.map((q) => q.join(' ')).join(', ')); await g.close(); process.exit(0);
