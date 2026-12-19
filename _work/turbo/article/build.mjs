// Builds the write-up from content.mjs:
//   article/index.html                      the page (published as an artifact; light and dark)
//   노하우 팁/새 엔진/글.txt                 the text for the Entry board ("사진 N" where a picture goes, us for microseconds)
//   노하우 팁/새 엔진/올리기 도우미.html      the same text cut at the pictures, with copy buttons (see board.mjs)
//   노하우 팁/새 엔진/사진N ….png             the pictures, cut out of the page
//   노하우 팁/새 엔진/엔트리 새 엔진 직접 재 보기.pdf
// usage: node article/build.mjs [--no-shots]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { makeDoc } from './content.mjs';
import { esc } from './charts.mjs';
import { HERE } from './data.mjs';
import crypto from 'node:crypto';
import { plain, assertBoardChars, writeHelper, boardWhole } from './board.mjs';
const require = createRequire(new URL('../../../entry-vibe-coding/package.json', import.meta.url));
const { chromium } = require('@playwright/test');
const DEST = path.join(HERE, '..', '..', '..', '노하우 팁', '새 엔진');
const PDF_NAME = '엔트리 새 엔진 직접 재 보기.pdf';

// ---- inline marks ----
const inlineHtml = (s) => esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`(.+?)`/g, '<code>$1</code>')
    .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '<a href="$2">$1</a>');

const doc = makeDoc();
let figNo = 0;
for (const p of doc.parts) if (p.t === 'fig') p.no = ++figNo;
// {fig:key} anywhere in the text becomes that figure's number
const noOf = Object.fromEntries(doc.parts.filter(p => p.t === 'fig').map(p => [p.key, p.no]));
const refs = (s) => s.replace(/\{fig:([\w-]+)\}/g, (m, k) => { if (!noOf[k]) throw new Error('no figure named ' + k); return `사진 ${noOf[k]}`; });
for (const p of doc.parts) {
    for (const k of ['text', 'body', 'note', 'title', 'sub']) if (typeof p[k] === 'string') p[k] = refs(p[k]);
    if (p.t === 'ul') p.items = p.items.map(refs);
}

// ---- the page ----
const CSS = `
:root{
  /* layout: one reading column; every figure is a ruled block with a numbered title, the plot, and one reading note */
  --bg:#ffffff; --panel:#f5f6f8; --ink:#191919; --ink2:#666666; --rule:#e7e7e7; --axis:#c2c2c2;
  --accent:#1a5fb4; --s1:#257de0; --s2:#f47230; --ctx:#8a9099; --good:#0b7a3e; --bad:#c0392b; --guess:#e3eefb;
  --font-body:"IBM Plex Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif;
  --font-mono:"IBM Plex Mono",Consolas,"Malgun Gothic",monospace;
  color-scheme:light;
}
@media (prefers-color-scheme: dark){ :root:not([data-theme="light"]){
  --bg:#17181b; --panel:#202226; --ink:#efefef; --ink2:#9c9c9c; --rule:#303338; --axis:#5a5e66;
  --accent:#7db4f5; --s1:#338ced; --s2:#e76624; --ctx:#7d838c; --good:#4cc38a; --bad:#f0776a; --guess:#1f3350; color-scheme:dark; } }
:root[data-theme="dark"]{
  --bg:#17181b; --panel:#202226; --ink:#efefef; --ink2:#9c9c9c; --rule:#303338; --axis:#5a5e66;
  --accent:#7db4f5; --s1:#338ced; --s2:#e76624; --ctx:#7d838c; --good:#4cc38a; --bad:#f0776a; --guess:#1f3350; color-scheme:dark; }
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font-family:var(--font-body);font-size:16.5px;line-height:1.75;word-break:keep-all;overflow-wrap:anywhere}
main{max-width:808px;margin:0 auto;padding:56px 24px 96px;display:flex;flex-direction:column;gap:20px}
header{display:flex;flex-direction:column;gap:14px;padding-bottom:24px;border-bottom:2px solid var(--ink)}
.kicker{font-family:var(--font-mono);font-size:13px;color:var(--ink2);letter-spacing:.02em}
h1{font-size:38px;line-height:1.22;font-weight:700;letter-spacing:-.02em;margin:0;text-wrap:balance}
.sub{font-size:18px;line-height:1.6;color:var(--ink2);margin:0;text-wrap:balance}
h2{font-size:25px;line-height:1.35;font-weight:700;letter-spacing:-.01em;margin:34px 0 0;padding-top:20px;border-top:1px solid var(--rule);text-wrap:balance}
h3{font-size:19px;font-weight:600;margin:14px 0 0}
p{margin:0}
a{color:var(--accent);text-underline-offset:3px}
a:focus-visible,summary:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
ul{margin:0;padding-left:1.25em;display:flex;flex-direction:column;gap:8px}
code{font-family:var(--font-mono);font-size:.88em;background:var(--panel);padding:.1em .35em;border-radius:4px}
strong{font-weight:600}
.tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:0;border-top:1px solid var(--rule);border-bottom:1px solid var(--rule)}
.tile{padding:16px 14px 16px 0;display:flex;flex-direction:column;gap:2px}
.tile + .tile{padding-left:14px;border-left:1px solid var(--rule)}
.tile .v{font-family:var(--font-mono);font-size:30px;font-weight:600;line-height:1.2;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.tile .l{font-size:14.5px;font-weight:600;line-height:1.45}
.tile .s{font-size:13px;color:var(--ink2);line-height:1.45}
figure{margin:10px 0;padding:18px 0 0;border-top:2px solid var(--ink);display:flex;flex-direction:column;gap:10px;background:var(--bg)}
figcaption{display:flex;flex-direction:column;gap:2px}
.fno{font-family:var(--font-mono);font-size:12.5px;color:var(--ink2)}
.ft{font-size:18px;font-weight:700;line-height:1.4}
.fs{font-size:14px;color:var(--ink2);line-height:1.5}
.legend{display:flex;flex-wrap:wrap;gap:6px 18px;font-size:13.5px}
.legend span{display:inline-flex;align-items:center;gap:7px}
.legend i{width:11px;height:11px;border-radius:50%;display:inline-block}
.plot{overflow-x:auto}
.note{font-size:14px;color:var(--ink2);line-height:1.6;padding-bottom:4px}
details{font-size:13.5px}
summary{cursor:pointer;color:var(--ink2);width:fit-content}
svg.chart{display:block;max-width:none;font-family:var(--font-body)}
svg.chart + svg.chart{margin-top:6px}
svg .t{fill:var(--ink)} svg .t2{fill:var(--ink2)} svg .lab{font-size:13.5px} svg .grp{font-size:13px;font-weight:600}
svg .tick{font-size:12px} svg .colh{font-size:13.5px;font-weight:600}
svg .num{font-family:var(--font-mono);font-size:12.5px;font-variant-numeric:tabular-nums} svg .strong{font-weight:700}
svg .warn{fill:var(--bad)} svg .halo{paint-order:stroke;stroke:var(--bg);stroke-width:5px;stroke-linejoin:round}
svg .grid{stroke:var(--rule);stroke-width:1} svg .axis{stroke:var(--axis);stroke-width:1} svg .link{stroke:var(--axis);stroke-width:2}
svg .stem{stroke:var(--rule);stroke-width:2} svg .mark{stroke:var(--axis);stroke-width:1;stroke-dasharray:3 3}
svg .s1{fill:var(--s1)} svg .s2{fill:var(--s2)} svg .ctx{fill:var(--ctx)} svg .ring{stroke:var(--bg);stroke-width:2} svg .guess{fill:var(--guess);stroke:var(--s1);stroke-width:1;stroke-dasharray:3 2}
.s1{background:var(--s1)} .s2{background:var(--s2)} .ctx{background:var(--ctx)}
table{border-collapse:collapse;width:100%;font-size:14px;line-height:1.55}
th{font-weight:600;color:var(--ink2);font-size:13px;text-align:left;padding:7px 10px 7px 0;border-bottom:1px solid var(--axis);vertical-align:bottom}
td{padding:9px 10px 9px 0;border-bottom:1px solid var(--rule);vertical-align:top}
table + table{margin-top:18px}
td.v{white-space:nowrap;font-weight:600} td.ok{color:var(--good)} td.bad{color:var(--bad)} td.bad code{color:var(--bad)}
table.check td:nth-child(1){width:34%} table.check td:nth-child(3){color:var(--ink2)}
table.num3 td:nth-child(n+2), table.num4 td:nth-child(n+2), table.data td:nth-child(n+2){font-family:var(--font-mono);font-size:13px;font-variant-numeric:tabular-nums;white-space:nowrap}
table.num3 td:first-child{width:40%} table.tips td:first-child{width:31%} table.tips td:nth-child(2),table.tips td:nth-child(3){font-size:13.5px}
.codegen{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,6fr);gap:18px;align-items:start}
.blk{background:#fff;border:1px solid var(--rule);border-radius:6px;padding:10px;overflow:hidden}
.blk img{display:block;max-width:100%;height:auto}
pre.code{margin:0;font-family:var(--font-mono);font-size:12px;line-height:1.62;background:var(--panel);border-radius:6px;padding:12px 14px;overflow-x:auto;white-space:pre}
pre.code .c{color:var(--ink2)} pre.code b{font-weight:600;color:var(--accent)}
footer{margin-top:28px;padding-top:16px;border-top:1px solid var(--rule);font-size:13px;color:var(--ink2)}
@media (max-width:640px){ h1{font-size:29px} .tiles{grid-template-columns:repeat(2,1fr)} .tile:nth-child(3){padding-left:0;border-left:0} .tile:nth-child(n+3){border-top:1px solid var(--rule)} .codegen{grid-template-columns:1fr} main{padding:32px 16px 64px} }
@media print{ body{font-size:10.6pt} main{max-width:none;padding:0} h2{break-after:avoid} h3{break-after:avoid} figure{break-inside:avoid} details{display:none} a{color:inherit;text-decoration:none} .plot{overflow:visible} svg.chart{max-width:100%;height:auto;break-inside:avoid} tr{break-inside:avoid}
  /* block flow, so that the page-break rules hold; a tall figure may break between its plots or rows, never under its title */
  figure{display:block} figure > * + *{margin-top:10px} figcaption{display:block;break-inside:avoid;break-after:avoid} figcaption span{display:block} .legend{break-after:avoid;break-inside:avoid}
  figure.tall{break-inside:auto} thead{display:table-header-group} }
`;
const figHtml = (f) => `<figure id="fig-${f.key}"${f.tall ? ' class="tall"' : ''} data-no="${f.no}" data-name="${esc(f.name)}">
<figcaption><span class="fno">사진 ${f.no}</span><span class="ft">${inlineHtml(f.title)}</span>${f.sub ? `<span class="fs">${inlineHtml(f.sub)}</span>` : ''}</figcaption>
${f.legend ? `<div class="legend">${f.legend.map(l => `<span><i class="${l.cls}"></i>${esc(l.label)}</span>`).join('')}</div>` : ''}
<div class="plot">${f.body}</div>
${f.note ? `<div class="note">${inlineHtml(f.note)}</div>` : ''}
${f.table ? `<details><summary>표로 보기</summary><div class="plot"><table class="data"><thead><tr>${f.table.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${f.table.rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>` : ''}
</figure>`;
const partHtml = (p) => {
    switch (p.t) {
        case 'h2': return `<h2>${inlineHtml(p.text)}</h2>`;
        case 'h3': return `<h3>${inlineHtml(p.text)}</h3>`;
        case 'p': return `<p>${inlineHtml(p.text)}</p>`;
        case 'ul': return `<ul>${p.items.map(i => `<li>${inlineHtml(i)}</li>`).join('')}</ul>`;
        case 'tiles': return `<div class="tiles">${p.items.map(i => `<div class="tile"><span class="v">${esc(i.value)}</span><span class="l">${esc(i.label)}</span><span class="s">${esc(i.sub)}</span></div>`).join('')}</div>`;
        case 'fig': return figHtml(p);
        default: throw new Error('unknown part ' + p.t);
    }
};
const html = `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<title>엔트리 새 실행 엔진 직접 재 보기</title>
<meta name="claude:search" content="엔트리(playentry.org)의 블록 실행 엔진을 바꾸는 entryjs PR #3160을 조사하고, 개발판 엔진을 지금 엔진과 나란히 돌려 잰 결과를 정리한 한국어 글. 블록 한 개의 실행 시간, PR별 변화, 실제 작품 비교, 바뀌지 않는 동작, 최적화 요령의 전과 후, 외부 가속기와의 비교를 그래프와 표로 보여 준다. 흰 바탕의 한 단짜리 기술 보고서 모양이다.">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;600&family=IBM+Plex+Sans+KR:wght@400;600;700&display=swap" rel="stylesheet">
<style>${CSS}</style>
</head>
<body>
<main>
<header>
<span class="kicker">entryjs PR #3160 · ${esc(doc.date)}</span>
<h1>${esc(doc.title)}</h1>
<p class="sub">${esc(doc.sub)}</p>
</header>
${doc.parts.map(partHtml).join('\n')}
<footer>측정에 쓴 스크립트와 원본 값은 저장소의 _work/turbo 폴더에 있습니다.</footer>
</main>
</body>
</html>
`;
fs.writeFileSync(path.join(HERE, 'index.html'), html);

// ---- the board text ----
fs.mkdirSync(DEST, { recursive: true });
const boardText = boardWhole(doc);
assertBoardChars(boardText, '글.txt');
fs.writeFileSync(path.join(DEST, '글.txt'), boardText);
console.log(`page ${Math.round(html.length / 1024)} KB, ${figNo} figures, board text ${boardText.split('\n').length} lines`);
// the helper page; boardcheck.mjs records whether the site's own check passed this very text
const helper = () => {
    const sha = (t) => crypto.createHash('sha1').update(t).digest('hex');
    const pieces = writeHelper(doc, DEST, { allText: boardText.split('\n').slice(2).join('\n').trim(), checked: '' }).pieces;
    const sum = sha(plain(doc.title) + '\n' + pieces.filter(p => p.kind === 'text').map(p => p.text).join('\n'));
    let rec = null; try { rec = JSON.parse(fs.readFileSync(path.join(HERE, '..', 'out', 'boardcheck.json'), 'utf8')); } catch { /* not checked yet */ }
    const ok = rec && rec.ok && rec.sha1 === sum;
    const r = writeHelper(doc, DEST, { allText: boardText.split('\n').slice(2).join('\n').trim(), checked: ok
        ? `이 글과 제목은 엔트리 사이트의 금칙어, 금지 문자 검사를 통과했습니다(${rec.date} 확인). 글자는 영문, 숫자, 한글, 기본 문장 부호만 썼습니다.`
        : '글자는 영문, 숫자, 한글, 기본 문장 부호만 썼습니다. 엔트리 사이트의 금칙어 검사는 아직 돌리지 않았습니다(node article/boardcheck.mjs).' });
    console.log(`helper: ${r.pieces.length} pieces (${r.pieces.filter(p => p.kind === 'pic').length} pictures), ${Math.round(r.bytes / 1024)} KB, site check ${ok ? 'passed ' + rec.date : 'not recorded for this text'}`);
};

// ---- pictures and PDF ----
if (!process.argv.includes('--no-shots')) {
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 860, height: 1000 }, deviceScaleFactor: 2, colorScheme: 'light' });
    await page.goto('file:///' + path.join(HERE, 'index.html').replace(/\\/g, '/'));
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    for (const f of fs.readdirSync(DEST)) if (/^사진\d+ .*\.png$/.test(f)) fs.unlinkSync(path.join(DEST, f));
    for (const p of doc.parts) {
        if (p.t !== 'fig') continue;
        const el = page.locator(`#fig-${p.key}`);
        await el.evaluate((n) => { n.style.cssText = 'padding:18px 20px 14px;border-top:0;margin:0;width:800px;flex:none'; for (const d of n.querySelectorAll('details')) d.style.display = 'none'; });
        await el.screenshot({ path: path.join(DEST, `사진${p.no} ${p.name}.png`) });
        await el.evaluate((n) => { n.style.cssText = ''; for (const d of n.querySelectorAll('details')) d.style.display = ''; });
    }
    if (process.argv.includes('--look')) await page.screenshot({ path: path.join(HERE, 'look.png'), fullPage: true });
    await page.emulateMedia({ media: 'print' });
    await page.pdf({ path: path.join(DEST, PDF_NAME), format: 'A4', margin: { top: '16mm', bottom: '16mm', left: '15mm', right: '15mm' }, printBackground: true });
    await browser.close();
    console.log('pictures and PDF written to', DEST);
}
helper();
