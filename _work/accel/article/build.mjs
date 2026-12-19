// Builds the promotional write-up from content.mjs:
//   article/index.html                         the page the pictures are cut from
//   노하우 팁/엔트리 가속기/사진N ….png          the pictures
//   노하우 팁/엔트리 가속기/글.txt               the text for the Entry board ("사진 N" where a picture goes)
//   노하우 팁/엔트리 가속기/올리기 도우미.html     the text cut at the pictures, with copy buttons and a field for the
//                                              Web Store address (the helper of _work/turbo/article/board.mjs)
// usage: node article/build.mjs [--no-shots]
// Before it: node article/shots.mjs (the pictures of the player) and the measurements named in data.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { VARIANTS, STORE } from './content.mjs';
import { readyDoc, checkedTexts, checkSum } from './texts.mjs';
import { HERE, ROOT, DEST } from './data.mjs';
import { esc } from '../../turbo/article/charts.mjs';
import { assertBoardChars, writeHelper, boardWhole, boardPieces } from '../../turbo/article/board.mjs';
const require = createRequire(path.join(ROOT, 'entry-vibe-coding/package.json'));
const { chromium } = require('playwright');

// what the helper page asks the poster: the address of the extension in the Web Store, and whether the repository's goes in
const CHOICE = {
    heading: '받는 곳 주소',
    intro: '글의 6장(설치하고 쓰는 법)에 들어갈 주소입니다. 크롬 웹스토어에 올린 뒤 그 주소를 아래 칸에 붙여넣으세요. 넣은 것은 이 브라우저가 기억합니다.',
    variants: VARIANTS,
    fields: [{ id: 'store', token: STORE, label: '크롬 웹스토어 주소', placeholder: 'https://chromewebstore.google.com/detail/...',
        help: '스토어에서 엔트리 가속기 페이지를 열었을 때 주소창에 보이는 주소입니다.',
        pattern: '^https://(chromewebstore\\.google\\.com|chrome\\.google\\.com/webstore)/', hint: '웹스토어 주소는 보통 https://chromewebstore.google.com/detail/ 로 시작합니다.' }],
    switches: [{ id: 'github', label: '깃허브 저장소 주소도 넣기 (소스 코드가 공개되어 있다고 알림)', on: true }],
    pick: "function (f, s) { return f.store ? (s.github ? 'SG' : 'S') : 'G'; }",
    says: {
        G: '웹스토어 주소가 비어 있습니다. 이대로 올리면 깃허브에서 받아 개발자 모드로 설치하는 방법이 실립니다(받는 양 약 500 MB, 깃허브 주소는 꼭 들어감). 웹스토어에 올린 뒤 그 주소를 넣고 올리는 쪽을 권합니다.',
        S: '웹스토어에서 설치하는 방법만 실립니다. 깃허브 주소는 들어가지 않습니다.',
        SG: '웹스토어에서 설치하는 방법과, 소스 코드가 있는 깃허브 저장소 주소가 실립니다.',
    },
};

// ---- inline marks ----
const inlineHtml = (s) => esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`(.+?)`/g, '<code>$1</code>')
    .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '<a href="$2">$1</a>');

const doc = readyDoc();
const figNo = doc.figures;

// ---- the page ----
const CSS = `
:root{
  /* one reading column; every figure is a ruled block with a numbered title, the plot or picture, and one reading note */
  --bg:#ffffff; --panel:#f5f6f8; --ink:#191919; --ink2:#666666; --rule:#e7e7e7; --axis:#c2c2c2;
  --accent:#1a5fb4; --s1:#257de0; --s2:#f47230; --s3:#00b894; --ctx:#8a9099; --good:#0b7a3e; --bad:#c0392b;
  --font-body:"IBM Plex Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif;
  --font-mono:"IBM Plex Mono",Consolas,"Malgun Gothic",monospace;
  color-scheme:light;
}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font-family:var(--font-body);font-size:16.5px;line-height:1.75;word-break:keep-all;overflow-wrap:anywhere}
main{max-width:808px;margin:0 auto;padding:56px 24px 96px;display:flex;flex-direction:column;gap:20px}
header{display:flex;flex-direction:column;gap:14px;padding-bottom:24px;border-bottom:2px solid var(--ink)}
.kicker{font-family:var(--font-mono);font-size:13px;color:var(--ink2);letter-spacing:.02em}
h1{font-size:36px;line-height:1.25;font-weight:700;letter-spacing:-.02em;margin:0;text-wrap:balance}
.sub{font-size:18px;line-height:1.6;color:var(--ink2);margin:0;text-wrap:balance}
h2{font-size:25px;line-height:1.35;font-weight:700;letter-spacing:-.01em;margin:34px 0 0;padding-top:20px;border-top:1px solid var(--rule);text-wrap:balance}
p{margin:0}
a{color:var(--accent);text-underline-offset:3px}
ul,ol{margin:0;padding-left:1.25em;display:flex;flex-direction:column;gap:8px}
code{font-family:var(--font-mono);font-size:.88em;background:var(--panel);padding:.1em .35em;border-radius:4px}
strong{font-weight:600}
.addr{font-family:var(--font-mono);font-size:14.5px;color:var(--accent)}
.only{font-family:var(--font-mono);font-size:12px;color:var(--ink2);border:1px dashed var(--axis);border-radius:4px;padding:0 6px;margin-right:8px}
.tiles{display:grid;grid-template-columns:repeat(4,1fr);gap:0;border-top:1px solid var(--rule);border-bottom:1px solid var(--rule)}
.tile{padding:16px 14px 16px 0;display:flex;flex-direction:column;gap:2px}
.tile + .tile{padding-left:14px;border-left:1px solid var(--rule)}
.tile .v{font-family:var(--font-mono);font-size:25px;font-weight:600;line-height:1.3;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.tile .l{font-size:14.5px;font-weight:600;line-height:1.45}
.tile .s{font-size:13px;color:var(--ink2);line-height:1.45}
figure.fig{margin:10px 0;padding:18px 0 0;border-top:2px solid var(--ink);display:flex;flex-direction:column;gap:10px;background:var(--bg)}
figure.fig > figcaption{display:flex;flex-direction:column;gap:2px}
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
svg .t{fill:var(--ink)} svg .t2{fill:var(--ink2)} svg .lab{font-size:13.5px} svg .grp{font-size:13px;font-weight:600}
svg .tick{font-size:12px} svg .colh{font-size:13.5px;font-weight:600}
svg .num{font-family:var(--font-mono);font-size:12.5px;font-variant-numeric:tabular-nums} svg .strong{font-weight:700}
svg .warn{fill:var(--bad)} svg .halo{paint-order:stroke;stroke:var(--bg);stroke-width:5px;stroke-linejoin:round}
svg .grid{stroke:var(--rule);stroke-width:1} svg .axis{stroke:var(--axis);stroke-width:1} svg .link{stroke:var(--axis);stroke-width:2}
svg .stem{stroke:var(--rule);stroke-width:2} svg .mark{stroke:var(--axis);stroke-width:1;stroke-dasharray:3 3}
svg .s1{fill:var(--s1)} svg .s2{fill:var(--s2)} svg .s3{fill:var(--s3)} svg .ctx{fill:var(--ctx)} svg .ring{stroke:var(--bg);stroke-width:2}
.s1{background:var(--s1)} .s2{background:var(--s2)} .s3{background:var(--s3)} .ctx{background:var(--ctx)}
table{border-collapse:collapse;width:100%;font-size:14.5px;line-height:1.55}
th{font-weight:600;color:var(--ink2);font-size:13px;text-align:left;padding:7px 12px 7px 0;border-bottom:1px solid var(--axis);vertical-align:bottom}
td{padding:10px 12px 10px 0;border-bottom:1px solid var(--rule);vertical-align:top}
td.v{white-space:nowrap;font-weight:600} td.ok{color:var(--good)}
td .d{font-size:13px;color:var(--ink2)}
table.modes td:first-child{width:17%;color:var(--ink2);font-size:13.5px} table.modes td:nth-child(2){width:38%}
table.modes td.v{font-family:var(--font-mono);font-size:15px}
table.checks td:first-child{width:43%} table.checks td:nth-child(n+2){white-space:nowrap}
table.data td:nth-child(n+2){font-family:var(--font-mono);font-size:13px;font-variant-numeric:tabular-nums;white-space:nowrap}
/* the pictures of the player: two a row, each with its name and frame time */
.shots{display:grid;grid-template-columns:1fr 1fr;gap:14px 14px}
figure.shot{margin:0;display:flex;flex-direction:column;gap:5px}
figure.shot img{display:block;width:100%;height:auto;border-radius:6px;border:1px solid var(--rule)}
figure.shot figcaption{display:flex;justify-content:space-between;gap:10px;font-size:13.5px}
figure.shot figcaption span{color:var(--ink2);font-family:var(--font-mono);font-size:12.5px}
/* the block categories: a grid of cells, a mark, the name, the count */
.cats{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.cat{display:grid;grid-template-columns:22px 1fr;grid-template-rows:auto auto;column-gap:6px;align-items:baseline;padding:10px 12px;border:1px solid var(--rule);border-radius:8px;min-height:68px;align-content:start}
.cat .mk{grid-row:1 / span 3;font-weight:700;font-size:16px}
.cat.ok .mk{color:var(--good)} .cat.no .mk{color:var(--bad)}
.cat .nm{font-weight:700;font-size:15.5px}
.cat .ct{grid-column:2;font-family:var(--font-mono);font-size:12.5px;color:var(--ink2)}
.cat .nt{grid-column:2;font-size:12px;color:var(--ink2);line-height:1.4}
.cat.no{background:var(--panel)}
.cat.no .nm{color:var(--ink2)}
/* the bar with numbered marks, the list of what they are, the settings window */
.ui{display:flex;flex-direction:column;gap:14px}
.barwrap{position:relative;width:760px}
.barwrap img{display:block;border-radius:6px}
.barwrap .mk,.keys li::before{width:22px;height:22px;border-radius:50%;background:var(--ink);color:#fff;font-family:var(--font-mono);font-size:12.5px;font-weight:600;display:inline-flex;align-items:center;justify-content:center}
.barwrap .mk{position:absolute}
.uirow{display:flex;gap:28px;align-items:flex-start;justify-content:space-between}
.keys{list-style:none;padding:0;counter-reset:k;gap:10px;font-size:15px;padding-top:6px}
.keys li{counter-increment:k;display:flex;gap:10px;align-items:center}
.keys li::before{content:counter(k);flex:none}
img.popup{display:block;border:1px solid var(--axis);border-radius:8px;box-shadow:0 2px 10px rgba(0,0,0,.12)}
footer{margin-top:28px;padding-top:16px;border-top:1px solid var(--rule);font-size:13px;color:var(--ink2)}
`;
const figHtml = (f) => `<figure class="fig" id="fig-${f.key}" data-no="${f.no}" data-name="${esc(f.name)}">
<figcaption><span class="fno">사진 ${f.no}</span><span class="ft">${inlineHtml(f.title)}</span>${f.sub ? `<span class="fs">${inlineHtml(f.sub)}</span>` : ''}</figcaption>
${f.legend ? `<div class="legend">${f.legend.map(l => `<span><i class="${l.cls}"></i>${esc(l.label)}</span>`).join('')}</div>` : ''}
<div class="plot">${f.body}</div>
${f.note ? `<div class="note">${inlineHtml(f.note)}</div>` : ''}
${f.table ? `<details><summary>표로 보기</summary><div class="plot"><table class="data"><thead><tr>${f.table.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${f.table.rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>` : ''}
</figure>`;
const tag = (p) => (p.only ? `<span class="only">${p.only.includes('G') ? '웹스토어 주소가 없을 때' : p.only.includes('S') ? '웹스토어 주소가 있을 때' : '웹스토어와 깃허브 주소가 모두 있을 때'}</span>` : '');
const partHtml = (p) => {
    switch (p.t) {
        case 'h2': return `<h2>${inlineHtml(p.text)}</h2>`;
        case 'p': return `<p>${tag(p)}${inlineHtml(p.text)}</p>`;
        case 'ul': return `<ul>${p.items.map(i => `<li>${inlineHtml(i)}</li>`).join('')}</ul>`;
        case 'steps': return `<ol>${p.items.map(i => `<li>${inlineHtml(i)}</li>`).join('')}</ol>`;
        case 'addr': return `<p class="addr">${tag(p)}${p.url === STORE ? '(크롬 웹스토어 주소)' : esc(p.url)}</p>`;
        case 'tiles': return `<div class="tiles">${p.items.map(i => `<div class="tile"><span class="v">${esc(i.value)}</span><span class="l">${esc(i.label)}</span><span class="s">${esc(i.sub)}</span></div>`).join('')}</div>`;
        case 'fig': return figHtml(p);
        default: throw new Error('unknown part ' + p.t);
    }
};
const html = `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<title>${esc(doc.title)}</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;600&family=IBM+Plex+Sans+KR:wght@400;600;700&display=swap" rel="stylesheet">
<style>${CSS}</style>
</head>
<body>
<main>
<header>
<span class="kicker">엔트리 노하우&amp;팁 · ${esc(doc.date)}</span>
<h1>${esc(doc.title)}</h1>
<p class="sub">${esc(doc.sub)}</p>
</header>
${doc.parts.map(partHtml).join('\n')}
<footer>이 페이지는 게시판에 올릴 사진을 잘라 내려고 만든 것입니다. 글과 사진은 노하우 팁/엔트리 가속기 폴더에 있습니다.</footer>
</main>
</body>
</html>
`;
fs.writeFileSync(path.join(HERE, 'index.html'), html);

// ---- the board text ----
fs.mkdirSync(DEST, { recursive: true });
const whole = Object.fromEntries(VARIANTS.map(v => [v, boardWhole(doc, boardPieces(doc, v))]));
for (const v of VARIANTS) assertBoardChars(whole[v], '글.txt (' + v + ')');
// the file holds the variant with the Web Store address, the address shown as a place to fill in
const fileText = whole.SG.split(STORE).join('(여기에 크롬 웹스토어 주소)');
fs.writeFileSync(path.join(DEST, '글.txt'), fileText);
console.log(`page ${Math.round(html.length / 1024)} KB, ${figNo} figures, board text ${fileText.split('\n').length} lines, ${fileText.length} characters`);

const helper = () => {
    let rec = null; try { rec = JSON.parse(fs.readFileSync(path.join(HERE, 'out', 'boardcheck.json'), 'utf8')); } catch { /* not checked yet */ }
    const ok = rec && rec.ok && rec.sha1 === checkSum(checkedTexts(doc));
    const body = (t) => t.split('\n').slice(2).join('\n').trim();
    const r = writeHelper(doc, DEST, { allText: Object.fromEntries(VARIANTS.map(v => [v, body(whole[v])])), choice: CHOICE, pdf: false, checked: ok
        ? `이 글과 제목은 엔트리 사이트의 금칙어, 금지 문자 검사를 통과했습니다(${rec.date} 확인, 주소가 들어가는 세 가지 경우 모두. 깃허브 주소의 계정 이름과 웹스토어 주소는 다른 글자로 바꿔서 물었습니다). 글자는 영문, 숫자, 한글, 기본 문장 부호만 썼습니다.`
        : '글자는 영문, 숫자, 한글, 기본 문장 부호만 썼습니다. 엔트리 사이트의 금칙어 검사는 아직 돌리지 않았습니다(node article/boardcheck.mjs).' });
    console.log(`helper: ${r.pieces.length} pieces (${r.pieces.filter(p => p.kind === 'pic').length} pictures), ${Math.round(r.bytes / 1024)} KB, site check ${ok ? 'passed ' + rec.date : 'not recorded for this text'}`);
};

// ---- pictures ----
{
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
            const file = path.join(DEST, `사진${p.no} ${p.name}.png`);
            // a figure of photographs is cut at one pixel a CSS pixel: at two it would pass the board's 1 MB a picture
            await el.screenshot({ path: file, ...(p.photo ? { scale: 'css' } : {}) });
            await el.evaluate((n) => { n.style.cssText = ''; for (const d of n.querySelectorAll('details')) d.style.display = ''; });
            const kb = fs.statSync(file).size / 1024;
            console.log(`  사진${p.no} ${p.name}: ${kb.toFixed(0)} KB${kb > 700 ? '  TOO LARGE (the clipboard copy grows by about 1.4 times, the board takes 1 MB)' : ''}`);
        }
        if (process.argv.includes('--look')) await page.screenshot({ path: path.join(HERE, 'look.png'), fullPage: true });
        await browser.close();
        console.log('pictures written to', DEST);
    }
    helper();
}
