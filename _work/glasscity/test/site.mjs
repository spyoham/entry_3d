// Does the site take the work? In the real editor (playentry.org/ws/new, not signed in; nothing is saved):
// the file is given to the address the menu's 오프라인 작품 불러오기 gives it to (/rest/project/upload),
// the answer is loaded into the editor, and what the editor writes back is compared with the file,
// block for block. Also says how large the work is as the editor itself would send it to be saved.
//   node test/site.mjs [work.ent] [--headed]
// (v0.3 as first written was refused here: project.json 19.6 MB, the site's limit is about 16.1 MB.
//  The site answered 500, which the editor shows as "앗! 업로드에 실패했어요.")
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import url from 'node:url';
import zlib from 'node:zlib';
import cp from 'node:child_process';
import { createRequire } from 'node:module';
import { HERE } from './lib.mjs';
import { makeVm } from '../../accel/test/harness.mjs';
import { tessRef } from './tess.mjs';

const args = process.argv.slice(2);
const headed = args.includes('--headed');
const work = args.find((a) => !a.startsWith('--')) ?? path.join(HERE, '..', 'out', 'city.ent');
const require = createRequire(path.join(HERE, '../../../entry-vibe-coding/package.json'));
const { chromium } = require('playwright');
const LIMIT = 16.1e6;   // 엔트리 최적화 위키 05, chapter 11

let bad = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) bad++; };
const mb = (n) => (n / 1e6).toFixed(2) + ' MB';

// the file's own project.json
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gcsite-'));
cp.execSync('tar -xf -', { cwd: tmp, input: zlib.gunzipSync(fs.readFileSync(work)), maxBuffer: 1 << 30 });
const fileText = fs.readFileSync(path.join(tmp, 'temp', 'project.json'), 'utf8');
fs.rmSync(tmp, { recursive: true, force: true });
const orig = JSON.parse(fileText);
console.log(path.basename(work), fs.statSync(work).size.toLocaleString(), 'bytes; project.json', mb(Buffer.byteLength(fileText)));

// a block as it stands in the file and as the editor writes it, brought to one form
const DEF = { x: 0, y: 0, movable: null, deletable: 1, emphasized: false, readOnly: null, copyable: true, assemble: true };
const norm = (b) => {
    if (!b || typeof b !== 'object') return b;
    if (Array.isArray(b)) return b.map(norm);
    const o = {};
    for (const k of Object.keys(b).sort()) {
        // (only a function's local-variable blocks keep their ids: those must come back the same)
        if (k === 'id' && b.type !== 'get_func_variable' && b.type !== 'set_func_variable') continue;
        // (where a block stands on the board is the editor's: it tidies the shown object's blocks)
        if (k === 'x' || k === 'y') continue;
        if (k in DEF && (b[k] === DEF[k] || b[k] === undefined)) continue;
        if ((k === 'extensions' || k === 'statements') && Array.isArray(b[k]) && !b[k].length) continue;
        if (k === 'params') { const p = b[k].map(norm); while (p.length && (p[p.length - 1] === null || p[p.length - 1] === undefined)) p.pop(); o[k] = p; continue; }
        o[k] = norm(b[k]);
    }
    return o;
};
const same = (a, b) => JSON.stringify(norm(JSON.parse(a))) === JSON.stringify(norm(JSON.parse(b)));

const browser = await chromium.launch({ headless: !headed, args: ['--js-flags=--max-old-space-size=6000'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
const problems = [];
page.on('pageerror', (e) => problems.push(e.message));
await page.goto('https://playentry.org/ws/new', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => typeof Entry !== 'undefined' && Entry.variableContainer && Entry.playground && Entry.playground.object && Entry.isLoadProject === true, null, { timeout: 90000 });
await page.waitForTimeout(2000);
problems.length = 0;

// 1. the upload, as the editor does it
const up = await page.evaluate(async (b64) => {
    const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const fd = new FormData(); fd.append('projects', new File([bin], 'work.ent'));
    const res = await fetch('/rest/project/upload', { method: 'POST', body: fd });
    const text = await res.text();
    let project = null;
    try { project = JSON.parse(text); } catch { /* not a project */ }
    window.__up = res.ok && project && Array.isArray(project.objects) ? project : null;
    return { status: res.status, bytes: text.length, said: window.__up ? '' : text.slice(0, 200), functions: project?.functions?.length, variables: project?.variables?.length, objects: project?.objects?.length };
}, fs.readFileSync(work).toString('base64'));
check(up.status === 200 && up.functions === orig.functions.length && up.variables === orig.variables.length && up.objects === orig.objects.length,
    `the site takes the file: answer ${up.status}${up.said ? ' ' + up.said : ''}, ${up.functions} functions, ${up.variables} variables and lists, ${up.objects} objects`);

if (up.status === 200) {
    // 2. into the editor (what the editor does with the answer)
    const t0 = Date.now();
    await page.evaluate(() => { Entry.clearProject(); Entry.loadProject(window.__up); });
    await page.waitForFunction((n) => Object.keys(Entry.variableContainer.functions_ || {}).length === n && Entry.container.getAllObjects().length > 0, orig.functions.length, { timeout: 900000, polling: 1000 });
    await page.waitForTimeout(3000);
    console.log('     the editor opened it in', ((Date.now() - t0) / 1000).toFixed(0), 's');
    // 3. what the editor writes back
    const out = await page.evaluate(() => {
        const p = Entry.exportProject({});
        return {
            bytes: new Blob([JSON.stringify(p)]).size,
            functions: p.functions.map((f) => ({ id: f.id, content: f.content, locals: (f.localVariables || []).map((v) => v.id) })),
            scripts: p.objects.map((o) => ({ id: o.id, script: o.script })),
            variables: p.variables.map((v) => ({ id: v.id, object: v.object || null, name: v.name, type: v.variableType, value: v.value, n: v.array ? v.array.length : -1, sum: v.array ? v.array.reduce((a, x) => a + (typeof x.data === 'number' ? x.data : String(x.data).length), 0) : 0 })),
        };
    });
    const byId = new Map(out.functions.map((f) => [f.id, f]));
    let diff = 0, first = '';
    for (const f of orig.functions) {
        const g = byId.get(f.id);
        if (g && same(f.content, g.content) && JSON.stringify((f.localVariables || []).map((v) => v.id)) === JSON.stringify(g.locals)) continue;
        diff++;
        if (!first && g) { const a = JSON.stringify(norm(JSON.parse(f.content))), b = JSON.stringify(norm(JSON.parse(g.content))); let i = 0; while (i < a.length && a[i] === b[i]) i++; first = `${f.id}: …${a.slice(Math.max(0, i - 90), i + 90)}  |  …${b.slice(Math.max(0, i - 90), i + 90)}`; }
    }
    check(diff === 0, `the ${orig.functions.length} functions come back from the editor with the same blocks${diff ? ': ' + diff + ' differ\n     ' + first : ''}`);
    const scripts = orig.objects.filter((o) => { const g = out.scripts.find((s) => s.id === o.id); return !g || !same(o.script, g.script); });
    check(scripts.length === 0, `and the ${orig.objects.length} objects' own blocks${scripts.length ? ': differ in ' + scripts.map((o) => o.id) : ''}`);
    for (const o of scripts.slice(0, 1)) { const g = out.scripts.find((x) => x.id === o.id); const x = JSON.stringify(norm(JSON.parse(o.script))), y = g ? JSON.stringify(norm(JSON.parse(g.script))) : ''; let i = 0; while (i < x.length && x[i] === y[i]) i++; console.log(`     ${o.id}: …${x.slice(Math.max(0, i - 120), i + 120)}\n       |  …${y.slice(Math.max(0, i - 120), i + 120)}`); }
    const vars = orig.variables.filter((v) => {
        const g = out.variables.find((x) => x.name === v.name && x.type === v.variableType);
        // (a block finds its variable by the id, and one of an object's own by the object's id too)
        if (!g || g.id !== v.id || g.object !== (v.object || null)) return true;
        if (!v.array) return false;
        return g.n !== v.array.length || Math.abs(g.sum - v.array.reduce((a, x) => a + (typeof x.data === 'number' ? x.data : String(x.data).length), 0)) > 1e-6;
    });
    const items = orig.variables.reduce((a, v) => a + (v.array ? v.array.length : 0), 0);
    check(vars.length === 0, `and the ${orig.variables.length} variables and lists (${items.toLocaleString()} items)${vars.length ? ': differ in ' + vars.slice(0, 8).map((v) => v.name) : ''}`);
    // the ids kept in the file must not be ones the editor could give a block of its own (always 4 letters)
    const kept = new Set(); let twice = 0, four = 0;
    for (const f of orig.functions) for (const m of f.content.matchAll(/"id":"([^"]+)"/g)) { if (kept.has(m[1])) twice++; kept.add(m[1]); if (m[1].length === 4) four++; }
    check(twice === 0 && four === 0, `ids kept in the file: ${kept.size.toLocaleString()} (the local-variable blocks'), none twice, none of 4 letters`);
    // the object copied and the first one deleted (so does one who puts it into a work of theirs): the editor gives the
    // object's own variables new ids and changes them in its scripts, not in the functions
    const lost = async () => {
        const n = await page.evaluate(() => (window.__copy = JSON.stringify(Entry.exportProject({}))).length);
        let text = '';
        for (let i = 0; i < n; i += 4e6) text += await page.evaluate((i) => window.__copy.slice(i, i + 4e6), i);
        const work = JSON.parse(text);
        // (what is on the site is what the editor wrote: tessvm must be able to turn that into its text as well)
        let tess = 'not looked at: no tessvm in _work/tessvm/rel';
        if (toTess) { try { toTess({ ...work, id: 'local' }); tess = ''; } catch (e) { tess = e.message; } }
        return { unknown: makeVm(work, { mode: 'js' }).unknown.map(([what]) => what), tess };
    };
    const toTess = tessRef() && (await import(url.pathToFileURL(path.join(tessRef(), 'page/tess-project.js')).href)).toTessProject;
    const asIs = await lost();
    const knows = (r) => { const n = r.unknown.length; return n ? ': not ' + r.unknown.slice(0, 6) : ''; };
    const reads = (r) => { if (!toTess) console.log('     tessvm ' + r.tess); else check(r.tess === '', `and tessvm can read it${r.tess ? ': ' + r.tess : ''}`); };
    check(asIs.unknown.length === 0, `the accelerator knows every block and variable of what comes back${knows(asIs)}`);
    reads(asIs);
    await page.evaluate(() => { const first = Entry.container.getAllObjects()[0]; Entry.container.addCloneObject(first); Entry.container.removeObject(first); });
    await page.waitForTimeout(2000);
    const copied = await lost();
    check(copied.unknown.length === 0, `the same of a copy of the object, the first one deleted${knows(copied)}`);
    reads(copied);
    check(problems.length === 0, `no errors in the page${problems.length ? ': ' + problems.slice(0, 3).join(' | ') : ''}`);
    // 4. saving: the editor sends what it writes back
    console.log(`     saved from the editor as it is, the work is ${mb(out.bytes)} (the site's limit: about ${mb(LIMIT)})`);
    console.log(out.bytes < LIMIT ? '     -> it can be saved on the site as it is' : '     -> to save it on the site, the 엔트리 작품 줄여 저장 extension (_work/vox/slim-ext) is needed: it sends the blocks without their defaults');
}
await browser.close();
console.log(bad ? `${bad} FAILED` : 'all ok');
process.exit(bad ? 1 : 0);
