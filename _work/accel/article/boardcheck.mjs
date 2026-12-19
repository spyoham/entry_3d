// Asks the Entry site's own check (the one its write page runs when a post is sent) whether the board text holds a
// forbidden word or a forbidden character: the title and every text piece of every variant of the post, each variant
// as a whole, with its lines joined by spaces and with no spaces at all (the filter looks across spaces).
// A read-only question that needs no login. Two things are not sent as they are: the account name in the
// repository's address is replaced by other letters, and the Web Store address, which is not known yet, by a
// made-up one of the usual shape.
// Writes out/boardcheck.json, which build.mjs shows on the helper page when it belongs to the current text.
// usage: node article/boardcheck.mjs            (then node article/build.mjs --no-shots to stamp the helper page)
import fs from 'node:fs';
import path from 'node:path';
import { HERE } from './data.mjs';
import { VARIANTS, STORE, REPO } from './content.mjs';
import { readyDoc, checkedTexts, checkSum } from './texts.mjs';
import { openSiteCheck, checkText } from '../../turbo/article/sitecheck.mjs';

const texts = checkedTexts(readyDoc());
const REPO_SHOWN = REPO.replace(/github\.com\/[^/]+\//, 'github.com/someone/');
const STORE_SHOWN = 'https://chromewebstore.google.com/detail/entry-accelerator/abcdefghijklmnopabcdefghijklmnop';
const shown = (t) => t.split(REPO).join(REPO_SHOWN).split(STORE).join(STORE_SHOWN);

const ask = await openSiteCheck();
const hits = [];
const asked = new Set();
const check = async (what, text) => { const t = shown(text); if (asked.has(t)) return; asked.add(t); await checkText(ask, hits, what, t); };
await check('title', texts.title);
let characters = 0;
for (const v of VARIANTS) {
    const pieces = texts.variants[v];
    for (let i = 0; i < pieces.length; i++) await check(`${v} text ${i + 1}`, pieces[i]);
    const whole = pieces.join('\n');
    characters = Math.max(characters, whole.length);
    await check(`${v} whole text`, whole);
    for (const [what, t] of [[`${v} whole text, lines joined by spaces`, whole.replace(/\n+/g, ' ')], [`${v} whole text, no spaces`, whole.replace(/\s+/g, '')]]) {
        const a = await ask(shown(t));
        if (a.status !== 0) hits.push({ what, kind: a.status === -1 ? 'word' : 'character', found: a.result, line: '(across lines or spaces)' });
    }
}
for (const h of hits) console.log(`${h.what}: forbidden ${h.kind} ${JSON.stringify(h.found)} in: ${h.line.slice(0, 140)}`);
const d = new Date(), date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
fs.mkdirSync(path.join(HERE, 'out'), { recursive: true });
fs.writeFileSync(path.join(HERE, 'out', 'boardcheck.json'), JSON.stringify({ date, ok: hits.length === 0, sha1: checkSum(texts), variants: VARIANTS, pieces: texts.variants[VARIANTS[0]].length, characters, hits }, null, 1) + '\n');
console.log(`the title and ${texts.variants[VARIANTS[0]].length} text pieces in ${VARIANTS.length} variants, up to ${characters} characters: ${hits.length ? hits.length + ' problems' : 'nothing forbidden'}`);
