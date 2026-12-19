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

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36';
const sleep = (ms) => new Promise(res => setTimeout(res, ms));
// the site drops a connection now and then: wait and ask again, a few times
const again = async (f) => { for (let i = 0; ; i++) { try { return await f(); } catch (e) { if (i >= 4) throw e; await sleep(1500 * (i + 1)); } } };
const r = await again(() => fetch('https://playentry.org/community/tips/list', { headers: { 'user-agent': UA } }));
const cookies = r.headers.getSetCookie().map(c => c.split(';')[0]).join('; ');
const csrf = JSON.parse((await r.text()).match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)[1]).props.initialProps.csrfToken;
const QUERY = 'query CHECK_PROHIBITED_WORD($type: String, $word: String) { prohibitedWord(type: $type, word: $word) { status result } }';
// status 0: fine, -1: a forbidden word, -2: a forbidden character; result names it
const ask = async (word) => {
    await sleep(250);
    const rr = await again(() => fetch('https://playentry.org/graphql/CHECK_PROHIBITED_WORD', { method: 'POST', headers: { 'content-type': 'application/json', 'csrf-token': csrf, cookie: cookies, 'user-agent': UA, 'x-client-type': 'Client', origin: 'https://playentry.org', referer: 'https://playentry.org/community/tips/list' }, body: JSON.stringify({ query: QUERY, variables: { type: 'discuss', word } }) }));
    const j = await rr.json();
    if (!j.data || !j.data.prohibitedWord) throw new Error('unexpected answer: ' + JSON.stringify(j).slice(0, 300));
    return j.data.prohibitedWord;
};

// the check must be alive: one phrase it is known to refuse, one character it is known to refuse
const w = await ask('번호로 읽습니다'), c = await ask('0.93 µs');
if (w.status !== -1 || c.status !== -2) throw new Error('the site check no longer answers as before: ' + JSON.stringify([w, c]));

const doc = makeDoc();
let no = 0; for (const p of doc.parts) if (p.t === 'fig') p.no = ++no;
const title = plain(doc.title);
const texts = boardPieces(doc).filter(p => p.kind === 'text').map(p => p.text);
const hits = [];
const check = async (what, text) => {
    const a = await ask(text);
    if (a.status === 0) return;
    // find the lines
    for (const line of text.split('\n').filter(l => l.trim())) {
        const b = await ask(line);
        if (b.status !== 0) hits.push({ what, kind: b.status === -1 ? 'word' : 'character', found: b.result, line });
    }
    if (!hits.some(h => h.what === what)) hits.push({ what, kind: a.status === -1 ? 'word' : 'character', found: a.result, line: '(only across lines)' });
};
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
