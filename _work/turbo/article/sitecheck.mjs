// The Entry site's own check for forbidden words and characters (the one its write page runs when a post is sent).
// A read-only question that needs no login; the answer names the word. Used by boardcheck.mjs here and by the
// checks of other write-ups (_work/accel/article/boardcheck.mjs).
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36';
const sleep = (ms) => new Promise(res => setTimeout(res, ms));
// the site drops a connection now and then: wait and ask again, a few times
const again = async (f) => { for (let i = 0; ; i++) { try { return await f(); } catch (e) { if (i >= 4) throw e; await sleep(1500 * (i + 1)); } } };
const QUERY = 'query CHECK_PROHIBITED_WORD($type: String, $word: String) { prohibitedWord(type: $type, word: $word) { status result } }';

/** Opens a visit to the site and gives `ask(text)`: { status, result }, status 0 fine, -1 a forbidden word, -2 a forbidden character. */
export async function openSiteCheck() {
    const r = await again(() => fetch('https://playentry.org/community/tips/list', { headers: { 'user-agent': UA } }));
    const cookies = r.headers.getSetCookie().map(c => c.split(';')[0]).join('; ');
    const csrf = JSON.parse((await r.text()).match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)[1]).props.initialProps.csrfToken;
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
    return ask;
}

/**
 * Asks about one text; when it is refused, about each of its lines, to find where. Adds what it finds to `hits`:
 * { what, kind: 'word' | 'character', found, line }.
 */
export async function checkText(ask, hits, what, text) {
    const a = await ask(text);
    if (a.status === 0) return;
    const before = hits.length;
    for (const line of text.split('\n').filter(l => l.trim())) {
        const b = await ask(line);
        if (b.status !== 0) hits.push({ what, kind: b.status === -1 ? 'word' : 'character', found: b.result, line });
    }
    if (hits.length === before) hits.push({ what, kind: a.status === -1 ? 'word' : 'character', found: a.result, line: '(only across lines)' });
}
