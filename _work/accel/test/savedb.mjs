// Where works' saves are kept (src/savedb.js) and the line to it (src/savelink.js), in Chromium:
// the store itself, files carried to tessvm and back (tessvm's own store-db.js and its libraries do
// tessvm's part), long values in pieces, a line that breaks or stays silent.
//   node test/savedb.mjs [--ref ../tessvm/rel/0.4.39]
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const ref = path.resolve(here, '..', opt('ref', '../tessvm/rel/0.4.39'));
const { chromium } = createRequire(path.join(here, '../../../entry-vibe-coding/package.json'))('playwright');

const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (rel === '/') { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><meta charset="utf-8">'); return; }
    const root = rel.startsWith('/tess/') ? ref : path.join(here, '../src');
    const file = path.join(root, rel.replace(/^\/(tess|src)\//, ''));
    if (!file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': 'text/javascript' });
    fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch();
let bad = 0;
try {
    const page = await browser.newPage();
    page.on('pageerror', (e) => { bad++; console.log('  FAIL page error', e.message); });
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    const results = await page.evaluate(async () => {
        const db = await import('/src/savedb.js');
        const { linkedSaves, saveKeeper } = await import('/src/savelink.js');
        const { Saves } = await import('/src/save.js');
        const tess = await import('/tess/store-db.js');
        const out = [];
        const ok = (cond, name, extra) => out.push([Boolean(cond), name, extra === undefined ? undefined : JSON.stringify(extra)?.slice(0, 500)]);
        const as = (x) => JSON.stringify(x, (k, v) => (typeof v === 'number' && (!Number.isFinite(v) || Object.is(v, -0)) ? `<${Object.is(v, -0) ? '-0' : v}>` : v));
        const read = async (work) => Object.fromEntries((await db.localSaves(work).read()).values);

        // the store
        const one = db.localSaves('one', '첫 작품');
        ok((await one.read()).stamp === null, 'a work that never saved');
        const values = { '@수': 1.5, '@글': '한글 "\\\n\ud800', '@참': true, '@맵': [1, -0, NaN, Infinity, '0', '{"n":1}', false, 0.1 + 0.2], '@빈': [] };
        const first = await one.write({ base: null, names: Object.keys(values), values: new Map(Object.entries(values)), whole: true });
        ok(as(await read('one')) === as(values), 'read as it was written', as(await read('one')));
        ok((await one.write({ base: 'other', names: ['@수'], values: new Map([['@수', 2]]), whole: false })).again === true && (await read('one'))['@수'] === 1.5, 'a part built on another state is refused, nothing changes');
        const second = await one.write({ base: first.stamp, names: ['@수', '@맵', '@글'], values: new Map([['@수', 2]]), whole: false });
        ok(second.stamp !== first.stamp && as(await read('one')) === as({ '@수': 2, '@맵': values['@맵'], '@글': values['@글'] }), 'a part goes over what is there, names no longer kept go', as(await read('one')));
        await db.localSaves('on', '비슷한 이름').write({ base: null, names: ['@a'], values: new Map([['@a', 1]]), whole: true });
        await db.localSaves('one2', '').write({ base: null, names: ['@a'], values: new Map([['@a', [1, 2]]]), whole: true });
        const rows = await db.listSaves();
        ok(rows.length === 3 && rows.find((r) => r.work === 'one').names === 3 && rows.find((r) => r.work === 'one2').title === 'one2' && rows[0].updated >= rows[2].updated, 'the list', rows);
        await db.removeSaves('one');
        ok((await db.listSaves()).length === 2 && Object.keys(await read('one')).length === 0 && (await read('one2'))['@a'].length === 2 && (await read('on'))['@a'] === 1, 'deleting one leaves the others');
        await db.clearSaves();
        ok((await db.listSaves()).length === 0, 'deleting all');
        ok((await Promise.all(Array.from({ length: 20 }, (_, i) => one.write({ base: null, names: ['@수', '@맵'], values: new Map([['@수', i], ['@맵', [i, i]]]), whole: true })))).every((x) => x.stamp)
            && await read('one').then((v) => v['@맵'][0] === v['@수'] && v['@맵'][1] === v['@수']), 'saves at the same moment do not mix');

        // files, both ways
        await db.clearSaves();
        const item = (x) => ({ data: x });
        const mine = { '@수': 3.25, '@영': '0', '@글': '가"나\\\n', '@맵': [1, '둘', true, -2.5], '@빈': [], '@NaN': NaN };
        await db.localSaves('work-a', '작품 A').write({ base: null, names: Object.keys(mine), values: new Map(Object.entries(mine)), whole: true });
        await db.localSaves('work-b', '작품 B').write({ base: null, names: ['@b'], values: new Map([['@b', 1]]), whole: true });
        await tess.writeWork('stays', '그대로', { '@x': 1 });
        await tess.writeWork('work-b', '덮일 것', { '@b': 0, '@더': 1 });
        const importIn = tess.importAll ?? tess.importFile;
        await importIn(await db.exportSaves());
        const there = await tess.readWork('work-a');
        ok(as(there) === as({ '@수': 3.25, '@영': '0', '@글': '가"나\\\n', '@맵': [1, '둘', true, -2.5].map(item), '@빈': [], '@NaN': 'NaN' }), 'tessvm takes our file', there);
        ok(as(await tess.readWork('work-b')) === as({ '@b': 1 }) && as(await tess.readWork('stays')) === as({ '@x': 1 }), 'it goes over the same work, others stay');
        ok((await tess.listWorks()).find((r) => r.work === 'work-a').title === '작품 A', 'the title comes along');
        await importIn(await db.exportSaves(['work-b']));
        ok((await tess.listWorks()).length === 3, 'the file of one work');

        await tess.clearWorks();
        const theirs = { '@수': 7, '@글': 'ㄱ', '@참': false, '@맵': [0, 'x', 1e21, -0, NaN, Infinity].map(item), '@긴': Array.from({ length: 5000 }, (_, i) => item(i)) };
        await tess.writeWork('work-a', '저쪽 A', theirs);
        await tess.writeWork('work-c', '저쪽 C', { '@c': 'c' });
        const file = await tess.exportAll();
        const count = await db.importSaves(new File([file], 'x.json'));
        const here = await read('work-a');
        ok(count === 2 && as(Object.keys(here).sort()) === as(Object.keys(theirs).sort()) && here['@수'] === 7 && here['@참'] === false && here['@긴'].length === 5000 && here['@긴'][4999] === 4999, 'we take tessvm\'s file', here['@맵']);
        ok(here['@맵'].map(String).join() === '0,x,1e+21,0,NaN,Infinity', 'with the numbers JSON cannot write', here['@맵'].map(String));
        ok((await read('work-b'))['@b'] === 1 && (await db.listSaves()).find((r) => r.work === 'work-a').title === '저쪽 A', 'over the same work, others stay');
        // and there and back once more: nothing is lost on the way
        await tess.clearWorks();
        await importIn(await db.exportSaves());
        const before = as(await read('work-c')) + as((await read('work-a'))['@긴']);
        await db.clearSaves();
        await db.importSaves(await tess.exportAll());
        ok(before === as(await read('work-c')) + as((await read('work-a'))['@긴']) && (await db.listSaves()).length === 3, 'there and back');
        for (const [name, text] of [['no JSON', 'hello'], ['another JSON', '{"a":1}'], ['a list', '[1]'], ['another database', JSON.stringify({ formatName: 'dexie', data: { databaseName: 'x', data: [] } })]]) {
            ok(await db.importSaves(new Blob([text])).then(() => false, (e) => /파일이 아닙니다/.test(e.message)), `a wrong file is refused: ${name}`);
        }

        // the line: in small pieces, answers of several questions at once, half characters at the joints
        await db.clearSaves();
        const keeperOn = (options, spoil) => (port) => { const keep = saveKeeper((m) => port.postMessage(m), options); port.onmessage = (e) => { if (!spoil?.(e.data, port)) keep(e.data); }; port.postMessage({ hello: true }); };
        const link = linkedSaves(keeperOn({ piece: 7 }), 'far', '먼 작품', { piece: 5 });
        const long = { '@긴 글': '😀가나다'.repeat(50) + '\ud800', '@맵': Array.from({ length: 300 }, (_, i) => (i % 3 ? i / 7 : '😀' + i)), '@빈글': '' };
        const w = await link.write({ base: null, names: Object.keys(long), values: new Map(Object.entries(long)), whole: true });
        const [r1, r2] = await Promise.all([link.read(), link.read()]);
        ok(as(Object.fromEntries(r1.values)) === as(long) && as(Object.fromEntries(r2.values)) === as(long) && r1.stamp === w.stamp, 'through the line in small pieces');
        ok(as(await read('far')) === as(long), 'and it is what the store has');
        ok((await link.write({ base: 'x', names: ['@맵'], values: new Map(), whole: false })).again === true, 'a refusal comes through');

        const quick = { hello: 200, silence: 300 };
        const fails = async (host) => { const t = performance.now(); const e = await host.read().then(() => null, (x) => x); return [e?.message, Math.round(performance.now() - t)]; };
        const nobody = await fails(linkedSaves(() => {}, 'far', '', quick));
        ok(/답하지/.test(nobody[0]) && nobody[1] < 1000, 'nobody at the other end', nobody);
        const silent = await fails(linkedSaves((port) => { port.postMessage({ hello: true }); }, 'far', '', quick));
        ok(/답하지/.test(silent[0]) && silent[1] < 1000, 'somebody who stays silent', silent);
        const gone = await fails(linkedSaves((port) => { port.postMessage({ lost: true }); port.close(); }, 'far', '', quick));
        ok(/끊겼/.test(gone[0]) && gone[1] < 150, 'an extension that is gone is known at once', gone);
        // the worker falls asleep: the line is lost, the next question opens another
        let lines = 0;
        let cut = null;
        const sleepy = linkedSaves((port) => { lines++; cut = () => { port.postMessage({ lost: true }); port.close(); }; keeperOn()(port); }, 'far', '', quick);
        await sleepy.read();
        cut();
        await new Promise((r) => setTimeout(r, 50));
        ok((await sleepy.read()).values.size === 3 && lines === 2, 'a line lost in between is opened again', lines);
        // lost in the middle of a write: Saves tries it again
        let drop = true;
        const shaky = linkedSaves(keeperOn({}, (m, port) => { if (m.end && drop) { drop = false; port.postMessage({ lost: true }); port.close(); return true; } return false; }), 'far', '흔들', quick);
        const saves = await Saves.open(shaky);
        let error = 'none';
        saves.onWrite = (x) => { error = x.error; };
        saves.names = ['@맵'];
        saves.values.set('@맵', [9]);
        saves.waiting.add('@맵');
        await saves.send();
        ok(error === null && as(await read('far')) === as({ '@맵': [9] }), 'a line lost in the middle of a write', [String(error), await read('far')]);

        // a large map
        const big = Array.from({ length: 2000000 }, (_, i) => (i * 7919) % 1000);
        const far = linkedSaves(keeperOn(), 'far', '');
        const t0 = performance.now();
        await far.write({ base: null, names: ['@맵', '@작은'], values: new Map([['@맵', big], ['@작은', 1]]), whole: true });
        const t1 = performance.now();
        const got = await far.read();
        const t2 = performance.now();
        await far.write({ base: got.stamp, names: ['@맵', '@작은'], values: new Map([['@작은', 2]]), whole: false });
        const t3 = performance.now();
        const back = got.values.get('@맵');
        ok(back.length === big.length && back.every((x, i) => x === big[i]), 'two million numbers');
        out.push([true, `two million numbers (8 MB of text): write ${Math.round(t1 - t0)} ms, read ${Math.round(t2 - t1)} ms, a small change next to it ${(t3 - t2).toFixed(1)} ms`]);
        return out;
    });
    for (const [good, name, extra] of results) { if (!good) bad++; console.log(good ? '  ok  ' : '  FAIL', name, good ? '' : extra ?? ''); }
} finally {
    await browser.close();
    server.close();
}
console.log(bad ? `${bad} FAILED` : 'all passed');
process.exit(bad ? 1 : 0);
