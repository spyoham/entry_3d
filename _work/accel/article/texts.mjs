// The write-up made ready (its figures numbered, "사진 N" filled in) and the texts of it that go on the board:
// shared by build.mjs and boardcheck.mjs.
import crypto from 'node:crypto';
import { makeDoc, VARIANTS } from './content.mjs';
import { plain, boardPieces } from '../../turbo/article/board.mjs';

export function readyDoc() {
    const doc = makeDoc();
    let no = 0;
    for (const p of doc.parts) if (p.t === 'fig') p.no = ++no;
    const noOf = Object.fromEntries(doc.parts.filter(p => p.t === 'fig').map(p => [p.key, p.no]));
    // {fig:key} anywhere in the text becomes that figure's number
    const refs = (s) => s.replace(/\{fig:([\w-]+)\}/g, (m, k) => { if (!noOf[k]) throw new Error('no figure named ' + k); return `사진 ${noOf[k]}`; });
    for (const p of doc.parts) {
        for (const k of ['text', 'body', 'note', 'title', 'sub']) if (typeof p[k] === 'string') p[k] = refs(p[k]);
        if (p.t === 'ul' || p.t === 'steps') p.items = p.items.map(refs);
    }
    doc.figures = no;
    return doc;
}
// what the site's check is asked about: the title and every text piece of every variant of the post
export function checkedTexts(doc) {
    const out = { title: plain(doc.title), variants: {} };
    for (const v of VARIANTS) out.variants[v] = boardPieces(doc, v).filter(p => p.kind === 'text').map(p => p.text);
    return out;
}
export const checkSum = (texts) => crypto.createHash('sha1').update(JSON.stringify(texts)).digest('hex');
