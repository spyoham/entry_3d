/**
 * Saving from a page that cannot reach the extension's database itself: the player on playentry.org
 * (its values go through content.js to the extension's worker, background.js) and the sandboxed page
 * for .ent files (straight to the page around it, file.html). Both ends talk over a message channel:
 *
 *   to the keeper    { id, do: 'read', work }
 *                    { id, do: 'write', work, title, base, names, whole }, the values, { id, end: true }
 *   to the player    { hello: true } once somebody is there
 *                    the values, { id, done: true, stamp }
 *                    { id, done: true, again: true }     { id, error: text }     { lost: true }
 *   the values       { id, name, text, last }, a long one in several pieces
 *
 * The pieces are there because an extension's messages may not be longer than 64 MB each.
 */
import { decode, encode, readTexts, writeTexts } from './savedb.js';

const PIECE = 4 * 1024 * 1024;
const HELLO = 5000; // ms for somebody to be there at all
const SILENCE = 30000; // ms without a word before a read or write is given up

function* pieces(id, name, text, size) {
    let at = 0;
    do {
        let end = Math.min(at + size, text.length);
        // (not between the halves of a character: a half one does not travel)
        if (end < text.length && (text.charCodeAt(end - 1) & 0xfc00) === 0xd800) end++;
        yield { id, name, text: text.slice(at, end), last: end >= text.length };
        at = end;
    } while (at < text.length);
}

/**
 * The host for save.js.
 * @param knock  (port) => void: hands the other end of the channel to whoever keeps the values
 */
export function linkedSaves(knock, work, title, { piece = PIECE, hello = HELLO, silence = SILENCE } = {}) {
    let line = null; // { port, there: Promise }
    let count = 0;
    const jobs = new Map(); // id -> { ok, no, texts, open, timer }
    const end = (id, how, what) => {
        const job = jobs.get(id);
        if (!job) return;
        jobs.delete(id);
        clearTimeout(job.timer);
        job[how](what);
    };
    const lose = (why) => {
        line?.port.close();
        line = null;
        for (const id of [...jobs.keys()]) end(id, 'no', new Error(why));
    };
    const alive = (id) => {
        const job = jobs.get(id);
        if (!job) return;
        clearTimeout(job.timer);
        job.timer = setTimeout(() => end(id, 'no', new Error('확장 프로그램이 답하지 않습니다')), silence);
    };
    const dial = () => {
        const { port1: port, port2 } = new MessageChannel();
        const there = new Promise((ok, no) => {
            const timer = setTimeout(() => { if (line?.port === port) line = null; no(new Error('확장 프로그램이 답하지 않습니다')); }, hello);
            port.onmessage = ({ data }) => {
                if (data.hello) { clearTimeout(timer); ok(); return; }
                if (data.lost) { clearTimeout(timer); no(new Error('확장 프로그램과 끊겼습니다')); if (line?.port === port) lose('확장 프로그램과 끊겼습니다'); return; }
                const job = jobs.get(data.id);
                if (!job) return;
                alive(data.id);
                if (data.error) end(data.id, 'no', new Error(data.error));
                else if (data.done) end(data.id, 'ok', { stamp: data.stamp ?? null, again: data.again === true, texts: job.texts });
                else if (data.name !== undefined) {
                    job.open = (job.open ?? '') + data.text;
                    if (data.last) { job.texts.push([data.name, job.open]); job.open = null; }
                }
            };
        });
        there.catch(() => {});
        line = { port, there };
        knock(port2);
        return line;
    };
    const ask = async (send) => {
        const { port, there } = line ?? dial();
        await there;
        const id = ++count;
        return new Promise((ok, no) => {
            jobs.set(id, { ok, no, texts: [], open: null, timer: 0 });
            alive(id);
            send((message) => port.postMessage(message), id);
        });
    };
    return {
        async read() {
            const { stamp, texts } = await ask((post, id) => post({ id, do: 'read', work }));
            return { stamp, values: new Map(texts.map(([name, text]) => [name, decode(text)])) };
        },
        write: ({ base, names, values, whole }) => ask((post, id) => {
            post({ id, do: 'write', work, title, base, names, whole });
            for (const [name, value] of values) for (const part of pieces(id, name, encode(value), piece)) post(part);
            post({ id, end: true });
        }),
    };
}

/** The other end, in a page or worker of the extension. post(message) answers; gives what to call with each message. */
export function saveKeeper(post, { piece = PIECE } = {}) {
    const open = new Map(); // id -> the write whose values are still coming
    const failed = (id) => (err) => post({ id, error: String(err?.message ?? err ?? '저장소를 쓸 수 없습니다') });
    return (message) => {
        const { id } = message ?? {};
        if (typeof id !== 'number') return;
        if (message.do === 'read') {
            readTexts(String(message.work)).then(({ stamp, texts }) => {
                for (const [name, text] of texts) for (const part of pieces(id, name, text, piece)) post(part);
                post({ id, done: true, stamp });
            }).catch(failed(id));
        } else if (message.do === 'write') {
            open.set(id, { work: String(message.work), title: String(message.title ?? ''), base: message.base ?? null, whole: message.whole === true,
                names: Array.isArray(message.names) ? message.names.map(String) : [], texts: [], open: '' });
        } else {
            const write = open.get(id);
            if (!write) return;
            if (message.end) {
                open.delete(id);
                writeTexts(write).then(({ stamp, again }) => post({ id, done: true, stamp, again })).catch(failed(id));
            } else if (typeof message.text === 'string') {
                write.open += message.text;
                if (message.last) { write.texts.push([String(message.name), write.open]); write.open = ''; }
            }
        }
    };
}
