// 'EMCL 변환기.html' 을 크롬에서 열어 시험함 (엔트리 AI 키트의 node_modules 를 씀)
//   node 시험/페이지.mjs 쓰임                     넣기·고치기·내려받기·틀린 글·모자라는 파일·폴더·zip
//   node 시험/페이지.mjs 작품 목록.txt k/n         작품들을 두 모드로: 글이 명령줄과 같은가, 되돌린 .ent 가 원본과 같은가
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import url from 'node:url';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { openBrowser } from '../../../entry-ai-kit/tools/browser.mjs';
import { importEnt, buildEmcl, open, writeAll, NAME } from '../files.mjs';

const PAGE = url.pathToFileURL(path.resolve(import.meta.dirname, '../../EMCL 변환기.html')).href, [what, list, part = '0/1', shots] = process.argv.slice(2);
const { browser, why } = await openBrowser(); if (!browser) { console.error(why); process.exit(2); }
const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true, locale: 'ko-KR' });
let bad = 0, good = 0;
const is = (ok, name, more = '') => { if (ok) good++; else { bad++; console.log(`x ${name} ${more}`); } };
const fresh = async () => { const p = await context.newPage(); p.outside = []; p.on('request', (r) => { if (!/^(file|blob|data):/.test(r.url())) p.outside.push(r.url()); }); p.on('pageerror', (e) => { bad++; console.log('x 페이지 오류', e.message); }); p.on('console', (m) => { if (m.type() === 'error') { bad++; console.log('x 콘솔', m.text()); } }); await p.goto(PAGE); return p; };
const ready = (p, t = 120000) => p.waitForFunction(() => document.getElementById('busy').hidden && !document.getElementById('work').hidden && document.getElementById('says').textContent, null, { timeout: t });
const load = async (p, id, files) => { await p.evaluate(() => { document.getElementById('says').replaceChildren(); }); await p.setInputFiles('#' + id, files); await ready(p); };
const get = async (p, id) => { const [d] = await Promise.all([p.waitForEvent('download', { timeout: 120000 }), p.click('#' + id)]); return { name: d.suggestedFilename(), body: fs.readFileSync(await d.path()) }; };
const says = (p) => p.evaluate(() => document.getElementById('says').innerText), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'emcl-'));
const alike = async (a, b) => { const p = await open(a), q = await open(b); return JSON.stringify(p.project) === JSON.stringify(q.project) && [...p.files].every(([k, v]) => /project\.json$/.test(k) || (q.files.has(k) && Buffer.from(v).equals(Buffer.from(q.files.get(k))))); };

if (what === '작품') {
    const [k, n] = part.split('/').map(Number);
    for (const file of fs.readFileSync(list, 'utf8').split(/\r?\n/).filter(Boolean).filter((_, i) => i % n === k)) {
        const bytes = fs.readFileSync(file), name = path.basename(file), p = await fresh();
        try {
            let t = performance.now();
            await load(p, 'first', file); t = performance.now() - t;
            for (const en of [false, true]) {
                if (en) { await p.evaluate(() => { document.getElementById('says').replaceChildren(); }); await p.click('#modes label:nth-child(2)'); await ready(p); }
                const text = await p.evaluate(() => window.emcl.now.text), want = await importEnt(bytes, { en });
                is(text === want.text, `${name} ${en ? '전문' : '일반'}: 글이 명령줄과 다름`);
                // (.ent 를 그대로 되돌려 주지 않게, 글을 한 번 만들게 함)
                // (내려받지 않고 글로 건네받음: 내려받은 파일은 윈도우가 먼저 검사하느라 1분씩 걸릴 때가 있음)
                const b64 = await p.evaluate(async () => { const r = await window.emcl.ask('toEnt', window.emcl.now.text, window.emcl.now.files, {}); if (!r.bytes) throw new Error(JSON.stringify(r).slice(0, 300)); return new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(f.result.split(',')[1]); f.readAsDataURL(new Blob([r.bytes])); }); });
                is(await alike(bytes, Buffer.from(b64, 'base64')), `${name} ${en ? '전문' : '일반'}: 되돌린 것이 원본과 다름`);
            }
            is(!p.outside.length, `${name}: 바깥으로 나간 요청`, p.outside.join());
            if (t > 3000) console.log(`· ${name}: 넣고 글이 보일 때까지 ${(t / 1000).toFixed(1)}초`);
        } catch (e) { bad++; console.log(`x ${name}: ${e.message.slice(0, 300)}`); } finally { await p.close(); }
    }
} else {
    const sample = path.join(tmp, '별 줍기.ent'), dir = path.join(tmp, '별 줍기');
    // 시험 작품: 문법.md 의 보기에 그림 하나와 소리 하나
    const guide = [...fs.readFileSync(new URL('../../문법.md', import.meta.url), 'utf8').replace(/\r\n/g, '\n').matchAll(/```\n(<!CLTYPE[\s\S]*?)```/g)].map((m) => m[1]);
    const box = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEklEQVR4nGP4z8CAFWEXHbQSACj/P8Fu7N9hAAAAAElFTkSuQmCC', 'base64'), quiet = Buffer.concat(Array(40).fill(Buffer.concat([Buffer.from([255, 251, 144, 0]), Buffer.alloc(413)])));
    writeAll(dir, new Map([[NAME, guide[0]], ['그림/여우.png', box], ['소리/야옹.mp3', quiet]]));
    fs.writeFileSync(sample, (await buildEmcl(path.join(dir, NAME))).bytes);
    const only = path.join(tmp, '고친 글.emcl');

    let p = await fresh();
    if (shots) await p.screenshot({ path: path.join(shots, '처음.png') });
    await load(p, 'first', sample);
    is((await p.inputValue('#text')).includes('<함수 "두배"'), '.ent 를 넣으면 글이 보임'); is(/EMCL 글로 바꾸었습니다/.test(await says(p)), '바꾸었다는 말');
    if (shots) await p.screenshot({ path: path.join(shots, '글.png') });
    let d = await get(p, 'saveEnt'); is(d.name === '별 줍기 고침.ent' && await alike(d.body, fs.readFileSync(sample)), '고치지 않고 받은 .ent', d.name);
    const text = (await p.inputValue('#text')).replace('변수 (점수) = 0', '변수 (점수) = 77');
    await p.fill('#text', text); d = await get(p, 'saveEnt'); { const { project } = await open(d.body); is(project.variables.find((v) => v.name === '점수').value === 77, '고친 값이 들어감'); }
    await p.click('#modes label:nth-child(2)'); await p.waitForFunction(() => document.getElementById('text').value.includes('var (점수) = 77')); is(true, '고친 글의 모드를 바꿈');
    await p.click('#modes label:nth-child(1)'); await p.waitForFunction(() => document.getElementById('text').value.includes('변수 (점수) = 77')); is(await p.inputValue('#text') === text, '두 번 바꾸면 처음 글');
    // 틀린 글
    await p.fill('#text', text.replace('[벽] 에 닿았는가?', '[벽] 에 부딪혔는가?')); await p.click('#saveEnt'); await p.waitForSelector('.bad .line');
    { const s = await says(p), line = text.split('\n').findIndex((l) => l.includes('[벽] 에 닿았는가?')) + 1; is(s.includes(`${line}번째 줄`) && s.includes('에 닿았는가?'), '틀린 줄과 비슷한 블록', s); const sel = await p.evaluate(() => { const t = document.getElementById('text'); return t.value.slice(t.selectionStart, t.selectionEnd); }); is(sel.includes('부딪혔는가'), '그 줄로 감', sel); is(await p.locator('#nums b').count() === 1, '줄 번호에 표시'); }
    if (shots) await p.screenshot({ path: path.join(shots, '틀림.png') });
    await p.fill('#text', text); d = await get(p, 'saveEnt'); is(d.body.length > 500 && !(await says(p)).includes('틀린'), '고치면 다시 됨');
    const zip = await get(p, 'saveAll'); fs.writeFileSync(path.join(tmp, 'a.zip'), zip.body); is(zip.name === '별 줍기 EMCL.zip', 'zip 의 이름', zip.name);
    fs.writeFileSync(only, (await get(p, 'saveText')).body);
    // 같은 페이지에 고친 글만 다시 넣음: 방금 것이 원본
    await load(p, 'again', only); is(/원본으로 삼았습니다/.test(await says(p)) && !/모자랍니다/.test(await says(p)), '방금 넣은 작품이 원본', await says(p)); d = await get(p, 'saveEnt'); is(d.name === '고친 글.ent', '.ent 의 이름', d.name);
    is(!p.outside.length, '바깥으로 나간 요청 없음', p.outside.join()); await p.close();

    // 글만 넣음 -> 모자란다고 알림 -> 원본을 더하면 이어서 됨
    p = await fresh(); await load(p, 'first', only); is(/2개 모자랍니다/.test(await says(p)), '모자라는 파일을 알림', await says(p));
    if (shots) await p.screenshot({ path: path.join(shots, '모자람.png') });
    await load(p, 'again', sample); is(/원본으로 삼았습니다/.test(await says(p)), '원본을 더함', await says(p)); d = await get(p, 'saveEnt'); { const a = await open(d.body), b = await open(fs.readFileSync(sample)); is(a.project.objects[1].script === b.project.objects[1].script && a.project.variables.find((v) => v.name === '점수').value === 77, '고치지 않은 것은 원본의 id 그대로'); } await p.close();
    // 글만 -> 낱낱의 그림과 소리
    p = await fresh(); await load(p, 'first', only); await load(p, 'again', [path.join(dir, '그림/여우.png'), path.join(dir, '소리/야옹.mp3')]); is(/\.ent 로 바꾸었습니다/.test(await says(p)), '그림과 소리를 더함', await says(p)); await p.close();
    // 글만 -> 빈 것으로 채움
    p = await fresh(); await load(p, 'first', only); await p.click('#fill'); await p.waitForFunction(() => /빈 것으로 채웠/.test(document.getElementById('says').textContent)); d = await get(p, 'saveEnt'); { const { project, files } = await open(d.body), o = project.objects.find((x) => x.sprite.pictures.length), pic = o.sprite.pictures[0], snd = o.sprite.sounds[0];
        const seen = await p.evaluate(async ([a, b]) => { const un = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)), i = await createImageBitmap(new Blob([un(a)])), s = await new OfflineAudioContext(1, 44100, 44100).decodeAudioData(un(b).buffer); return [i.width, i.height, s.duration]; }, [files.get(pic.fileurl), files.get(snd.fileurl)].map((b) => Buffer.from(b).toString('base64')));
        is(seen[0] === pic.dimension.width && seen[1] === pic.dimension.height && seen[2] > 0.1, '빈 그림과 소리가 열림', JSON.stringify([seen, pic.dimension])); } await p.close();
    // zip, 폴더, 글과 원본을 함께
    p = await fresh(); await load(p, 'first', path.join(tmp, 'a.zip')); is(/\.ent 로 바꾸었습니다/.test(await says(p)), '받은 zip 을 도로 넣음', await says(p)); await p.close();
    p = await fresh(); await load(p, 'folder', dir); is(/\.ent 로 바꾸었습니다/.test(await says(p)) && await p.textContent('#name') === '별 줍기', '폴더', await says(p)); await p.close();
    p = await fresh(); await load(p, 'first', [only, sample]); is(/원본으로 삼아/.test(await says(p)), '글과 원본을 함께', await says(p)); await p.close();
    { const un = path.join(tmp, 'un'); fs.mkdirSync(un); const t = path.join(tmp, 'z'); writeAll(t, new Map([['a.emcl', guide[1]]])); }
    // 끌어다 놓기
    p = await fresh(); await p.evaluate(([b]) => { const t = new DataTransfer(); t.items.add(new File([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))], '끌어온 것.ent')); for (const k of ['dragenter', 'dragover', 'drop']) dispatchEvent(new DragEvent(k, { dataTransfer: t, bubbles: true, cancelable: true })); }, [fs.readFileSync(sample).toString('base64')]); await ready(p); is(await p.textContent('#name') === '끌어온 것', '끌어다 놓기'); await p.close();
    // 바로 내려받기
    p = await fresh(); await load(p, 'first', sample); await p.check('#auto'); { const [x] = await Promise.all([p.waitForEvent('download'), p.setInputFiles('#again', sample)]); is(x.suggestedFilename() === '별 줍기.emcl', '바로 내려받기', x.suggestedFilename()); const [y] = await Promise.all([p.waitForEvent('download'), p.setInputFiles('#again', only)]); is(y.suggestedFilename() === '고친 글.ent', '바로 내려받기 (.ent)', y.suggestedFilename()); } await p.uncheck('#auto'); await p.close();
    // 빈 글에서, 모르는 파일, 깨진 파일
    p = await fresh(); await p.click('#blank'); await p.fill('#text', (await p.inputValue('#text')).replace('"새 작품"', '"내 작품"')); d = await get(p, 'saveEnt'); { const { project } = await open(d.body); is(project.name === '내 작품' && project.objects.length === 1, '빈 글에서 시작'); } await p.close();
    p = await fresh(); await p.click('#blank'); await p.click('#modes label:nth-child(2)'); is((await p.inputValue('#text')).includes(':: start ::'), '빈 글의 전문 모드'); d = await get(p, 'saveEnt'); is(d.body.length > 200, '전문 모드의 빈 글로 .ent'); await p.close();
    const junk = path.join(tmp, '사진.txt'), broken = path.join(tmp, '깨진.ent'); fs.writeFileSync(junk, 'x'); fs.writeFileSync(broken, fs.readFileSync(sample).subarray(0, 900));
    p = await fresh(); await p.setInputFiles('#first', junk); await p.waitForSelector('#wrong:not([hidden])'); is(/\.ent 나 \.emcl 파일이 아닙니다/.test(await p.textContent('#wrong')), '모르는 파일'); await p.setInputFiles('#first', broken); await p.waitForFunction(() => /깨졌|읽지/.test(document.getElementById('wrong').textContent)); is(true, '깨진 파일'); await p.close();
    // 압축한 zip 과 뒤에 군더더기가 붙은 .ent
    p = await fresh(); const tail = path.join(tmp, '군더더기.ent'); fs.writeFileSync(tail, Buffer.concat([fs.readFileSync(sample), Buffer.alloc(7, 1)])); await load(p, 'first', tail); is(/EMCL 글로/.test(await says(p)), '뒤에 군더더기가 붙은 .ent', await says(p));
    { const { project, files } = await open(fs.readFileSync(sample)), noise = crypto.randomBytes(900000); const { makeTar } = await import('../kit/tar.mjs'); files.set('temp/잡음.bin', noise); files.set('temp/project.json', Buffer.from(JSON.stringify(project))); for (const [n, junk] of [[1, 1], [40000, 7], [5, 0]]) { fs.writeFileSync(tail, Buffer.concat([zlib.gzipSync(makeTar(files)), Buffer.alloc(n, junk)])); await load(p, 'again', tail); is(/EMCL 글로/.test(await says(p)), `큰 .ent 뒤의 군더더기 ${n}`, await says(p)); } fs.writeFileSync(broken, fs.readFileSync(tail).subarray(0, 500000)); await p.evaluate(() => { document.getElementById('says').replaceChildren(); }); await p.setInputFiles('#again', broken); await p.waitForFunction(() => /깨졌/.test(document.getElementById('says').textContent)); is(true, '큰 파일이 잘림'); } await p.close();
    // 좁은 화면, 어두운 화면
    const phone = await browser.newContext({ viewport: { width: 390, height: 780 }, colorScheme: 'dark' }), q = await phone.newPage(); await q.goto(PAGE); if (shots) await q.screenshot({ path: path.join(shots, '폰1.png') }); await q.setInputFiles('#first', sample); await ready(q); is(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '폰에서 옆으로 넘치지 않음'); if (shots) await q.screenshot({ path: path.join(shots, '폰2.png'), fullPage: true });
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`맞음 ${good}, 틀림 ${bad}`);
await browser.close();
process.exit(bad ? 1 : 0);
