// A full rehearsal of the helper page against the local write box: press the helper's button, paste into the box,
// 27 times, then compare what the box holds with the helper's list. The markup conversion is a local stand-in
// (the real one is the editor platform's service), so this shows the clipboard work and the order, not the styling.
// usage: node article/rehearse.mjs [plain] [--helper <file>] [--set id=text ...] [--off id ...]
//   plain: the helper's letters-only setting; --helper: another post's helper page;
//   --set, --off: what to type into a field and which switch to untick first, on a helper page that has them
import fs from 'node:fs';
import path from 'node:path';
import { openEditor } from './writebox.mjs';
import { HERE } from './data.mjs';
const after = (flag) => process.argv.flatMap((a, i) => (a === flag && process.argv[i + 1] ? [process.argv[i + 1]] : []));
const HELPER = 'file:///' + path.resolve(after('--helper')[0] || path.join(HERE, '..', '..', '..', '노하우 팁', '새 엔진', '올리기 도우미.html')).replace(/\\/g, '/');
const plainMode = process.argv.includes('plain');
// a headless browser keeps its own clipboard, so the computer's clipboard is left alone; it needs the permission that
// a real browser gives a page on a click
const { browser, ctx, page: ed, doc } = await openEditor({ quiet: true, grant: true });
ed.on('pageerror', e => console.log('[editor error]', String(e).slice(0, 200)));
const hp = await ctx.newPage();
hp.on('pageerror', e => console.log('[helper error]', String(e).slice(0, 200)));
hp.on('console', m => { if (m.type() === 'error') console.log('[helper console]', m.text().slice(0, 200)); });
await hp.goto(HELPER);
console.log('helper: secure context', await hp.evaluate(() => window.isSecureContext), '| clipboard api', await hp.evaluate(() => !!(navigator.clipboard && window.ClipboardItem)));
for (const kv of after('--set')) { const k = kv.indexOf('='); await hp.fill('#f-' + kv.slice(0, k), kv.slice(k + 1)); }
for (const id of after('--off')) await hp.uncheck('#s-' + id);
if (await hp.locator('#choice-now').count()) console.log('helper says:', await hp.textContent('#choice-now'));
// (a piece that has variants: the one chosen now, with what was typed filled in)
const items = await hp.evaluate(() => JSON.parse(document.getElementById('items').textContent).map(i => (i.v ? { ...i, text: fill(cur(i).text) } : i)).map(i => ({ kind: i.kind, no: i.no, first: i.text ? i.text.split('\n')[0] : '', last: i.text ? i.text.split('\n').pop() : '', paras: i.text ? i.text.split('\n').length : 0 })));
if (plainMode) await hp.check('input[name=fmt][value=plain]');
// the title
const act = async (f) => { const before = await hp.textContent('#status'); await f(); await hp.waitForFunction((b) => document.getElementById('status').textContent !== b, before, { timeout: 5000 }).catch(() => {}); };
await act(() => hp.click('#copytitle'));
console.log('title status:', await hp.textContent('#status'), '| clipboard:', await hp.evaluate(() => navigator.clipboard.readText()));
await ed.bringToFront();
await ed.locator('.se-component.se-text .se-text-paragraph').last().click();
let bad = 0;
for (let i = 0; i < items.length; i++) {
    await hp.bringToFront();
    await act(() => (i % 2 ? hp.keyboard.press('Space') : hp.click('#next')));     // the button keeps the focus: Space works too
    const st = await hp.textContent('#status'), cls = await hp.getAttribute('#status', 'class');
    if (!/ok/.test(cls)) { bad++; console.log('step', i + 1, 'NOT COPIED:', st); }
    await ed.bringToFront();
    await ed.keyboard.press('Control+V');
    await ed.waitForTimeout(items[i].kind === 'pic' ? 1600 : 900);
}
console.log('helper after the last step:', await hp.textContent('#next'), '|', await hp.textContent('#count'));
const comps = (await doc()).document.components;
for (const c of comps) if (c['@ctype'] === 'text') while (c.value.length > 1 && c.value[c.value.length - 1].nodes.every(n => !n.value)) c.value.pop();   // the empty line the box keeps under the last paste
const got = comps.map(c => (c['@ctype'] === 'image' ? { kind: 'pic' } : { kind: 'text', paras: c.value.length, first: c.value[0].nodes.map(n => n.value).join(''), last: c.value[c.value.length - 1].nodes.map(n => n.value).join(''), bold: c.value.filter(p => p.nodes.some(n => n.style && n.style.bold)).length }))
    .filter(c => !(c.kind === 'text' && c.paras === 1 && c.first === ''));          // the empty line the box keeps at the end
console.log('pieces in the box:', got.length, 'expected', items.length);
for (let i = 0; i < Math.max(got.length, items.length); i++) {
    const g = got[i], e = items[i];
    const same = g && e && g.kind === e.kind && (e.kind === 'pic' || (g.first === e.first && g.last === e.last && g.paras === e.paras));
    if (!same) { bad++; console.log('DIFFERENT at', i + 1, String(JSON.stringify(e)).slice(0, 160), 'vs', String(JSON.stringify(g)).slice(0, 160)); }
}
const ups = await ed.evaluate(() => window.__uploads);
console.log('pictures handed to the upload routine:', ups.length, '| largest', Math.max(...ups.map(u => u.file ? u.file[1] : 0)), 'bytes | types', [...new Set(ups.map(u => u.file && u.file[2]))].join(','));
console.log('bold paragraphs in text pieces:', got.filter(g => g.kind === 'text').map(g => g.bold).join(' '));
const anchors = (globalThis.__posted || []).flatMap(p => [...p.matchAll(/<a href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)].map(m => m[1] === m[2] ? m[1] : m[1] + ' [shown as] ' + m[2]));
console.log('links the box makes:', anchors.length); for (const x of anchors) console.log('   ', x.slice(0, 150));
console.log('first markup sent for conversion:', (globalThis.__posted || [''])[0].slice(0, 330));
console.log(bad ? `FAILED: ${bad} problems` : 'ALL IN ORDER');
await browser.close();
