// Makes the 1.13 write-up ready for the board: 노하우 팁/엔트리 가속기 1.13/ gets the text (글.txt), the pictures, the
// example work to attach and the helper page that copies it all piece by piece (../../turbo/article/board.mjs).
//   node article113/shots.mjs            the two pictures of the accelerator (once)
//   node article113/build.mjs            [--no-shots] keeps the pictures as they are
//   node article113/stay.mjs             times the lists that stay on the card (once, alone)
//   node article113/boardcheck.mjs       the site's own check of the text; then build.mjs --no-shots notes it on the page
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { esc } from '../../turbo/article/charts.mjs';
import { assertBoardChars, boardPieces, boardWhole, writeHelper } from '../../turbo/article/board.mjs';
import { HERE, ROOT, DEST, EXAMPLE, VARIANTS, STORE, makeDoc, textsOf } from './content.mjs';

const doc = makeDoc();
fs.mkdirSync(DEST, { recursive: true });
fs.copyFileSync(path.join(HERE, '..', 'gpu', EXAMPLE), path.join(DEST, EXAMPLE));

const CSS = `
:root{--ink:#191919;--ink2:#5f6570;--rule:#e2e5ea;--accent:#1a5fb4}
*{box-sizing:border-box}
body{margin:0;background:#fff;color:var(--ink);font-family:"IBM Plex Sans KR","Malgun Gothic",sans-serif;font-size:16px;line-height:1.6;word-break:keep-all}
figure{margin:0 0 40px;width:800px;padding:20px;background:#fff;display:flex;flex-direction:column;gap:14px}
figcaption b{display:block;font-size:20px;line-height:1.4}
figcaption span,.note{font-size:14.5px;color:var(--ink2);line-height:1.55}
img{display:block;border-radius:6px}
img.wide{width:760px}
.side{display:grid;grid-template-columns:470px 1fr;gap:24px;align-items:center}
.side img{width:470px}
.side.small{grid-template-columns:300px 1fr}
.side.small img{width:300px}
.legend{display:flex;gap:18px;font-size:14px;margin-bottom:6px}
.legend span{display:inline-flex;align-items:center;gap:7px}
.legend i{width:11px;height:11px;border-radius:50%}
.legend .s1{background:#257de0} .legend .s3{background:#00b894}
svg.chart{display:block;font-family:inherit}
svg .t{fill:var(--ink)} svg .t2{fill:var(--ink2)} svg .lab{font-size:14px} svg .grp{font-size:14px;font-weight:600} svg .tick{font-size:12.5px}
svg .num{font-size:14px;font-weight:600;font-variant-numeric:tabular-nums}
svg .grid{stroke:var(--rule);stroke-width:1} svg .link{stroke:#b9bfc9;stroke-width:2}
svg .s1{fill:#257de0} svg .s3{fill:#00b894} svg .ring{stroke:#fff;stroke-width:2}
table{border-collapse:collapse;width:100%}
th{font-size:13.5px;font-weight:600;color:var(--ink2);text-align:left;padding:6px 10px 6px 0;border-bottom:1px solid #b9bfc9}
td{padding:11px 10px 11px 0;border-bottom:1px solid var(--rule)}
td.best{font-weight:700;color:var(--accent);white-space:nowrap}
.times td.best{font-weight:400;color:var(--ink)} .times td.best b{color:var(--accent)}
.threads td:first-child{font-weight:600}
.blocks{display:flex;flex-direction:column;gap:5px}
.b{--c:#8a93a3;border-left:6px solid var(--c);border-radius:6px;background:color-mix(in srgb,var(--c) 11%,#fff);padding:7px 8px 7px 14px;font-size:15.5px}
.b .line{display:flex;justify-content:space-between;gap:16px;padding-right:6px}
.b .line em{font-style:normal;font-size:13.5px;color:var(--ink2)}
.b > .blocks{margin-top:7px}
.b.fn{--c:#c9632b}.b.flow{--c:#1487b8}.b.var{--c:#a33fc4}.b.calc{--c:#b88a00}.b.start{--c:#1d9447}.b.look{--c:#d23f5f}
.two{display:grid;grid-template-columns:1fr 1fr;gap:18px;align-items:start}
.popup{position:relative;overflow:hidden;border:1px solid #b9bfc9;border-radius:8px;margin:0 auto}
.popup img{border-radius:0}
.popup i{position:absolute;border:3px solid var(--accent);border-radius:8px}
`;
if (!process.argv.includes('--no-shots')) {
    const { chromium } = createRequire(path.join(ROOT, 'entry-vibe-coding/package.json'))('playwright');
    const figs = doc.parts.filter((p) => p.t === 'fig');
    const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+KR:wght@400;600;700&display=swap" rel="stylesheet"><style>${CSS}</style></head><body>${figs.map((f) => `<figure id="fig-${f.key}"><figcaption><b>${esc(f.title)}</b><span>${esc(f.sub)}</span></figcaption>${f.body}</figure>`).join('')}</body></html>`;
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 860, height: 1000 }, deviceScaleFactor: 2, colorScheme: 'light' });
    await page.setContent(html, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    for (const f of fs.readdirSync(DEST)) if (/^사진\d+ .*\.png$/.test(f)) fs.unlinkSync(path.join(DEST, f));
    for (const f of figs) {
        const file = path.join(DEST, `사진${f.no} ${f.name}.png`);
        const wide = await page.locator(`#fig-${f.key}`).evaluate((n) => [...n.querySelectorAll('*')].filter((e) => e.getBoundingClientRect().right > n.getBoundingClientRect().right + 1 || e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').length);
        await page.locator(`#fig-${f.key}`).screenshot({ path: file, ...(f.photo ? { scale: 'css' } : {}) }); // (a photograph at two pixels a pixel would pass the board's 1 MB)
        const kb = fs.statSync(file).size / 1024;
        console.log(`  사진${f.no} ${f.name}: ${kb.toFixed(0)} KB${kb > 700 ? '  TOO LARGE' : ''}${wide ? `  ${wide} parts do not fit` : ''}`);
    }
    await browser.close();
}

const whole = Object.fromEntries(VARIANTS.map((v) => [v, boardWhole(doc, boardPieces(doc, v))]));
for (const v of VARIANTS) assertBoardChars(whole[v], v);
fs.writeFileSync(path.join(DEST, '글.txt'), whole.SG.split(STORE).join('(여기에 크롬 웹스토어 주소)'));

const sum = crypto.createHash('sha1').update(JSON.stringify(textsOf(doc))).digest('hex');
let rec = null;
try { rec = JSON.parse(fs.readFileSync(path.join(HERE, 'boardcheck.json'), 'utf8')); } catch { /* not asked yet */ }
const passed = rec?.ok && rec.sha1 === sum;
const r = writeHelper(doc, DEST, {
    pdf: false,
    allText: Object.fromEntries(VARIANTS.map((v) => [v, whole[v].split('\n').slice(2).join('\n').trim()])),
    checked: passed ? `이 글과 제목은 엔트리 사이트의 금칙어, 금지 문자 검사를 통과했습니다(${rec.date} 확인).` : '엔트리 사이트의 금칙어 검사는 아직 돌리지 않았습니다(node article113/boardcheck.mjs).',
    choice: {
        heading: '받는 곳 주소',
        intro: '글의 8장(받는 법과 업데이트)에 들어갈 주소입니다. 비워 두어도 글은 자연스럽게 이어집니다. 넣은 것은 이 브라우저가 기억합니다.',
        variants: VARIANTS,
        fields: [{ id: 'store', token: STORE, label: '크롬 웹스토어 주소', placeholder: 'https://chromewebstore.google.com/detail/...', help: '스토어에서 엔트리 가속기 페이지를 열었을 때 주소창에 보이는 주소입니다.',
            pattern: '^https://(chromewebstore\\.google\\.com|chrome\\.google\\.com/webstore)/', hint: '웹스토어 주소는 보통 https://chromewebstore.google.com/detail/ 로 시작합니다.' }],
        switches: [{ id: 'github', label: '깃허브 저장소 주소도 넣기', on: true }],
        pick: "function (f, s) { return (f.store ? 'S' : '') + (s.github ? 'G' : '') || 'N'; }",
        says: { G: '웹스토어 주소는 빠지고, 깃허브 저장소 주소만 들어갑니다.', N: '주소는 들어가지 않습니다.', S: '웹스토어 주소만 들어갑니다.', SG: '웹스토어 주소와 깃허브 저장소 주소가 들어갑니다.' },
    },
});
// the post says that the example is attached: the page reminds the poster of it
const file = path.join(DEST, '올리기 도우미.html');
let page = fs.readFileSync(file, 'utf8');
const attach = `<li>글쓰기 칸 위의 파일 단추로 같은 폴더의 <b>${EXAMPLE}</b>를 첨부합니다. 글에서 이 파일을 첨부했다고 말합니다.</li>\n`;
for (const before of ['<li>끝나면 말머리를 고르고 등록합니다.', '<li>말머리를 고르고 등록을 누릅니다.</li>']) {
    if (page.split(before).length !== 2) throw new Error('the helper page has changed: ' + before);
    page = page.replace(before, () => attach + before);
}
fs.writeFileSync(file, page);
console.log(`글.txt ${whole.SG.length} characters; helper ${r.pieces.length} pieces, ${Math.round(page.length / 1024)} KB; site check ${passed ? 'passed ' + rec.date : 'not recorded for this text'}`);
