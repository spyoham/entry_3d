// Asks the Entry site's own check whether the text holds a forbidden word or character (see ../article/boardcheck.mjs):
// a read-only question without login; the account name and the store's address are replaced by made-up ones.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { openSiteCheck, checkText } from '../../turbo/article/sitecheck.mjs';
import { HERE, REPO, STORE, VARIANTS, makeDoc, textsOf } from './content.mjs';

const texts = textsOf(makeDoc());
const shown = (t) => t.split(REPO).join('https://github.com/someone/entry_3d').split(STORE).join('https://chromewebstore.google.com/detail/entry-accelerator/abcdefghijklmnopabcdefghijklmnop');
const ask = await openSiteCheck();
const hits = [];
const asked = new Set();
const once = async (what, text) => { const t = shown(text); if (!asked.has(t)) { asked.add(t); await checkText(ask, hits, what, t); } };
await once('title', texts.title);
for (const v of VARIANTS) {
    for (const [i, t] of texts.variants[v].entries()) await once(`${v} text ${i + 1}`, t);
    const whole = texts.variants[v].join('\n');
    await once(`${v} whole`, whole);
    for (const [what, t] of [['joined by spaces', whole.replace(/\n+/g, ' ')], ['no spaces', whole.replace(/\s+/g, '')]]) {
        const a = await ask(shown(t));
        if (a.status !== 0) hits.push({ what: `${v} ${what}`, kind: a.status === -1 ? 'word' : 'character', found: a.result, line: '(across lines)' });
    }
}
for (const h of hits) console.log(`${h.what}: forbidden ${h.kind} ${JSON.stringify(h.found)} in: ${h.line.slice(0, 160)}`);
const d = new Date();
const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
fs.writeFileSync(path.join(HERE, 'boardcheck.json'), JSON.stringify({ date, ok: !hits.length, sha1: crypto.createHash('sha1').update(JSON.stringify(texts)).digest('hex'), hits }, null, 1) + '\n');
console.log(hits.length ? `${hits.length} problems` : 'nothing forbidden');
