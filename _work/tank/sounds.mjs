// The sounds as the work wants them: snd/mp3/*.mp3 (made by snd/make.py out of recordings, see snd/README.md) and where every piece lies in them (snd/cues.json).
import fs from 'node:fs'; import path from 'node:path'; import url from 'node:url';
const HERE = path.dirname(url.fileURLToPath(import.meta.url)), DIR = path.join(HERE, 'snd');
const cues = () => JSON.parse(fs.readFileSync(path.join(DIR, 'cues.json'), 'utf8'));
/** The files, without the engines that no tank has */
export function files(engines) {
    return Object.entries(cues()).filter(([n, c]) => c.kind !== 'engine' || engines.has(+n.slice(3))).map(([name, c]) => ({ id: name, name, duration: c.sec, ext: 'mp3', buf: fs.readFileSync(path.join(DIR, 'mp3', name + '.mp3')) }));
}
/** What the program has to know: constants (Q_NAME: the number of a cue ..) and lists */
export function tables() {
    const all = cues(), C = Object.entries(all).filter(([, c]) => c.kind === 'cue'), E = Object.entries(all).filter(([, c]) => c.kind === 'engine').sort((a, b) => +a[0].slice(3) - +b[0].slice(3)), K = {}, L = { CUN: [], CUF: [], CUS: [], CUL: [], CUV: [] }, one = E[0][1];
    C.forEach(([n, c], i) => { K['Q_' + n.toUpperCase()] = i + 1; L.CUN.push(n); L.CUF.push(c.first); L.CUS.push(c.slot); L.CUL.push(c.len); L.CUV.push(c.num / c.places); if (c.next) K[c.next[0]] = c.next[1]; });
    if (L.CUV.some((v) => v % 1)) throw new Error('sounds: versions'); E.forEach(([n, e], i) => { if (+n.slice(3) !== i + 1) throw new Error('sounds: ' + n); if (JSON.stringify(e.num) !== JSON.stringify(one.num)) throw new Error('sounds: made at different times: ' + n); });
    const num = one.num.flat(); Object.assign(L, { EGN: E.map(([n]) => n), EGA: E.map(([, e]) => e.idle), EGB: E.map(([, e]) => e.top), EGQ: E.map(([, e]) => e.step), EGG: E.map(([, e]) => e.first), EGS: E.map(([, e]) => e.slot), EGV: num, EGI: num.map((_, i) => num.slice(0, i).reduce((a, b) => a + b, 0)) });
    return { K: { ...K, EGL: one.length, EGH: one.fade }, L };
}
if (process.argv[1] && import.meta.url === url.pathToFileURL(path.resolve(process.argv[1])).href) { const l = files(new Set(Array.from({ length: 99 }, (_, i) => i))), all = Object.values(cues()); console.log(l.length, 'files', (l.reduce((a, s) => a + s.buf.length, 0) / 1e6).toFixed(2), 'MB', all.reduce((a, c) => a + c.sec * c.ch, 0).toFixed(0), 's of one channel; pieces', all.reduce((a, c) => a + (c.kind === 'cue' ? c.num : c.num.flat().reduce((x, y) => x + y, 0)), 0)); }
