// Asks the Entry site's own check (the one its write page runs when a post is sent) whether the board text holds a
// forbidden word or a forbidden character. A read-only question that needs no login; the answer names the word.
// Writes out/boardcheck.json, which build.mjs shows on the helper page when it belongs to the current text.
// usage: node article/boardcheck.mjs            (then node article/build.mjs --no-shots to stamp the helper page)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { makeDoc } from './content.mjs';
import { boardPieces, plain } from './board.mjs';
import { HERE } from './data.mjs';
import { openSiteCheck, checkText } from './sitecheck.mjs';

const ask = await openSiteCheck();

const doc = makeDoc();
let no = 0; for (const p of doc.parts) if (p.t === 'fig') p.no = ++no;
const title = plain(doc.title);
const texts = boardPieces(doc).filter(p => p.kind === 'text').map(p => p.text);
const hits = [];
const check = (what, text) => checkText(ask, hits, what, text);
await check('title', title);
for (let i = 0; i < texts.length; i++) await check('text ' + (i + 1), texts[i]);
// the whole text at once as well, as the site sees it when the post is sent. How the write box joins its paragraphs
// is not known and the filter looks across spaces, so the text is also asked with its line ends as spaces and with
// no spaces at all; and the one-file text (글.txt), which has the "사진 N" lines.
await check('whole text', texts.join('\n'));
for (const [what, t] of [['whole text, lines joined by spaces', texts.join('\n').replace(/\n+/g, ' ')], ['whole text, no spaces', texts.join('').replace(/\s+/g, '')]]) {
    const a = await ask(t);
    if (a.status !== 0) hits.push({ what, kind: a.status === -1 ? 'word' : 'character', found: a.result, line: '(across lines or spaces)' });
}
await check('글.txt', fs.readFileSync(path.join(HERE, '..', '..', '..', '노하우 팁', '새 엔진', '글.txt'), 'utf8'));
for (const h of hits) console.log(`${h.what}: forbidden ${h.kind} ${JSON.stringify(h.found)} in: ${h.line.slice(0, 140)}`);
const sha1 = crypto.createHash('sha1').update(title + '\n' + texts.join('\n')).digest('hex');
const d = new Date(), date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
fs.writeFileSync(path.join(HERE, '..', 'out', 'boardcheck.json'), JSON.stringify({ date, ok: hits.length === 0, sha1, pieces: texts.length, characters: texts.join('\n').length, hits }, null, 1) + '\n');
console.log(`${texts.length} text pieces and the title, ${texts.join('\n').length} characters: ${hits.length ? hits.length + ' problems' : 'nothing forbidden'}`);
