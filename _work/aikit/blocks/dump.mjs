// Reads the definition of every block out of the real Entry editor (nothing is saved or sent).
//   node _work/aikit/blocks/dump.mjs   -> _work/aikit/blocks/all.json
import fs from 'node:fs';
import { openBrowser, letGo } from '../../../entry-ai-kit/tools/browser.mjs';
const { browser, why } = await openBrowser();
if (!browser) { console.error(why); process.exit(2); }
try {
    const context = await browser.newContext({ viewport: { width: 1500, height: 900 }, bypassCSP: true, locale: 'ko-KR' });
    const page = await context.newPage();
    await page.route('**/*', (route) => {
        const q = route.request(), u = new URL(q.url());
        if (q.method() !== 'GET' && !(u.pathname.startsWith('/graphql') && !/"query"\s*:\s*"\s*mutation/i.test(q.postData() ?? ''))) return route.abort();
        return route.continue();
    });
    await page.goto('https://playentry.org/ws/new', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => typeof Entry !== 'undefined' && Entry.variableContainer && Entry.playground?.object && Entry.isLoadProject === true, null, { timeout: 90000 });
    await page.waitForTimeout(1500);
    const all = await page.evaluate(() => {
        const out = {};
        const plain = (v, d = 0) => (v === null || typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean' ? v : Array.isArray(v) ? (d > 5 ? '…' : v.map((x) => plain(x, d + 1))) : typeof v === 'function' ? 'fn' : typeof v === 'object' ? (d > 5 ? '…' : Object.fromEntries(Object.entries(v).slice(0, 60).map(([k, x]) => [k, plain(x, d + 1)]))) : undefined);
        const menu = {};
        try { for (const c of EntryStatic.getAllBlocks()) for (const b of c.blocks) (menu[b] ??= []).push(c.category); } catch (e) { menu.error = e.message; }
        for (const [type, b] of Object.entries(Entry.block)) {
            if (!b || typeof b !== 'object') continue;
            const p = (b.params ?? []).map((x) => { const o = plain(x); if (o && typeof o === 'object') { delete o.img; delete o.size; delete o.position; delete o.color; delete o.bgColor; delete o.arrowColor; delete o.fontSize; } return o; });
            out[type] = { skeleton: b.skeleton, class: b.class, params: p, statements: (b.statements ?? []).length || undefined, map: plain(b.paramsKeyMap), notFor: plain(b.isNotFor), def: plain(b.def?.params), menu: menu[type],
                text: (typeof Lang !== 'undefined' && Lang.template?.[type]) || b.template, event: b.event };
        }
        return { blocks: out, menu: Object.keys(menu).length };
    });
    fs.writeFileSync(new URL('all.json', import.meta.url), JSON.stringify(all.blocks, null, 1));
    console.log(Object.keys(all.blocks).length, 'blocks', all.menu, 'in the menu');
} finally { await letGo(browser); }
process.exit(0);
