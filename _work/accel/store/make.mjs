// The pictures of the Chrome Web Store listing: five screenshots (1280x800), the small tile
// (440x280) and the marquee tile (1400x560), as 24-bit PNG without alpha. The captures inside
// them are the real ones of test/shots (made by test/browser.mjs and test/tablewin.mjs) and the
// extension's own popup.html.
//   node _work/accel/store/make.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../..');
const require = createRequire(path.join(root, 'entry-vibe-coding/package.json'));
const { chromium } = require('playwright');
const shot = (name) => pathToFileURL(path.join(here, '../test/shots', name)).href;
const icon = pathToFileURL(path.join(root, '엔트리 가속기/icons/icon128.png')).href;

const CSS = `
  * { box-sizing: border-box; }
  html, body { margin: 0; }
  body { font-family: "Malgun Gothic", sans-serif; color: #eef1f8; overflow: hidden;
         background: radial-gradient(1200px 700px at 85% -10%, #2a3f8f 0%, #151a2b 55%, #10131d 100%); }
  .page { position: relative; padding: 44px 56px; display: flex; flex-direction: column; }
  .brand { display: flex; align-items: center; gap: 12px; font-size: 22px; font-weight: 700; color: #c9d5ff; }
  .brand img { width: 44px; height: 44px; }
  h1 { font-size: 50px; line-height: 1.2; margin: 18px 0 10px; letter-spacing: -1px; }
  h1 b { color: #7fa4ff; }
  .sub { font-size: 23px; line-height: 1.55; color: #b9c2d8; margin: 0; }
  .cap { border-radius: 12px; box-shadow: 0 18px 50px rgba(0,0,0,.55); display: block; border: 1px solid #2c3550; }
  .row { display: flex; gap: 36px; align-items: center; flex: 1; min-height: 0; }
  .col { flex: 1; min-width: 0; }
  ul { margin: 18px 0 0; padding: 0; list-style: none; }
  li { font-size: 22px; line-height: 1.5; color: #d5dcec; padding: 9px 0 9px 34px; position: relative; }
  li::before { content: ""; position: absolute; left: 4px; top: 21px; width: 12px; height: 12px; border-radius: 3px; background: #6e96ff; }
  li small { display: block; font-size: 17px; color: #97a2bb; }
  .card { background: #1c2236; border: 1px solid #2f3957; border-radius: 14px; padding: 22px 26px; }
  .card h2 { margin: 0 0 6px; font-size: 26px; }
  .card p { margin: 0; font-size: 19px; line-height: 1.55; color: #b9c2d8; }
  .card code { display: inline-block; margin-top: 10px; font: 600 20px Consolas, monospace; color: #9fe3b0; background: #121624; padding: 5px 12px; border-radius: 8px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
  .grid figure { margin: 0; }
  .grid img { width: 100%; }
  .grid figcaption { font-size: 18px; color: #b9c2d8; margin-top: 8px; }
`;
const brand = `<div class="brand"><img src="${icon}">엔트리 가속기</div>`;
const page = (w, h, body, extra = '') => `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${CSS}
  .page { width: ${w}px; height: ${h}px; } ${extra}</style></head><body><div class="page">${body}</div></body></html>`;

const pages = {
    'screenshot1.png': [1280, 800, page(1280, 800, `
        <div class="row">
          <div style="width: 440px">
            ${brand}
            <h1>엔트리 작품을<br><b>훨씬 빠르게</b></h1>
            <p class="sub">작품의 블록을 자바스크립트로 미리 번역해서 돌립니다. 작품 페이지를 열면 실행 화면이 가속기로 바뀝니다.</p>
          </div>
          <div class="col"><img class="cap" style="width: 100%" src="${shot('엔트리 레이트레이서 v1.3.1.entry.png')}"></div>
        </div>`)],
    'screenshot2.png': [1280, 800, page(1280, 800, `
        ${brand}
        <h1 style="font-size: 44px">계산 방식을 <b>둘 중에서</b> 고릅니다</h1>
        <div class="row" style="align-items: flex-start; margin-top: 14px">
          <img class="cap" id="popup" style="width: 350px; background: #fff" src="${pathToFileURL(path.join(here, 'out/popup.png')).href}">
          <div class="col" style="display: flex; flex-direction: column; gap: 20px">
            <div class="card"><h2>엔트리 연산 <span style="font-size: 18px; color: #97a2bb; font-weight: 400">기본</span></h2>
              <p>엔트리와 똑같은 계산 결과를 내면서 아주 빠릅니다.</p><code>0.1 + 0.2 = 0.3</code></div>
            <div class="card"><h2>JS 연산</h2>
              <p>자바스크립트 계산을 그대로 써서 더 빠릅니다. 소수 끝자리가 엔트리와 다를 수 있습니다.</p><code>0.1 + 0.2 = 0.30000000000000004</code></div>
            <div class="card"><h2>터보</h2>
              <p>프레임 제한 없이 가능한 만큼 빨리 돌립니다. 오래 걸리는 계산 작품에 좋습니다.</p></div>
          </div>
        </div>`)],
    'screenshot3.png': [1280, 800, page(1280, 800, `
        <div class="row">
          <div class="col"><img class="cap" style="width: 100%" src="${shot('엔트리 유체 시뮬레이터 v1.0.entry.png')}"></div>
          <div style="width: 430px">
            ${brand}
            <h1 style="font-size: 42px">화면 아래 <b>막대</b></h1>
            <ul>
              <li>시작 · 정지</li>
              <li>계산 방식과 터보<small>바꾸면 바로 적용되고 다음 작품에도 남습니다</small></li>
              <li>초당 프레임 수와 프레임 하나에 든 시간</li>
              <li>전체 화면</li>
              <li>탭을 가려도 작품은 계속 돕니다</li>
            </ul>
          </div>
        </div>`)],
    'screenshot4.png': [1280, 800, page(1280, 800, `
        <div class="row">
          <div style="width: 430px">
            ${brand}
            <h1 style="font-size: 42px"><b>작품 파일(.ent)</b>도<br>바로 실행</h1>
            <p class="sub">확장 아이콘에서 작품 파일을 열어 실행합니다. 파일은 올리지 않고 이 컴퓨터에서만 읽습니다.</p>
          </div>
          <div class="col"><img class="cap" style="width: 100%" src="${shot('3D v5.js.png')}"></div>
        </div>`)],
    'screenshot5.png': [1280, 800, page(1280, 800, `
        ${brand}
        <h1 style="font-size: 40px; margin-bottom: 4px">엔트리 블록을 <b>거의 모두</b> 돌립니다</h1>
        <p class="sub" style="font-size: 20px; margin-bottom: 16px">인공지능과 하드웨어 블록을 뺀 모든 블록: 붓, 글상자, 소리, 복제본, 함수, 데이터 분석(표·차트 창), 확장, 실시간 변수</p>
        <div class="grid" style="grid-template-columns: repeat(3, 1fr)">
          <figure><img class="cap" src="${shot('엔트리 3D 물리 시뮬레이터 v1.0.js.png')}"><figcaption>3D 물리 시뮬레이터</figcaption></figure>
          <figure><img class="cap" src="${shot('tablewin.entry.pie2.png')}"><figcaption>차트 창</figcaption></figure>
          <figure><img class="cap" src="${shot('3D v5.entry.png')}"><figcaption>3D 엔진</figcaption></figure>
        </div>
        <ul style="display: grid; grid-template-columns: 1fr 1fr; column-gap: 30px; margin-top: 10px">
          <li style="font-size: 19px">실제 엔트리 엔진과 나란히 돌려 22만 개 값을 견주었습니다</li>
          <li style="font-size: 19px">불러오지 못하면 엔트리 원래 화면으로 되돌아갑니다</li>
        </ul>`, 'li::before { top: 19px; } .page { justify-content: center; }')],
    'tile-small-440x280.png': [440, 280, page(440, 280, `
        <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; flex: 1; text-align: center">
          <img src="${icon}" style="width: 104px; height: 104px">
          <div style="font-size: 40px; font-weight: 700; letter-spacing: -1px; margin-top: 6px">엔트리 가속기</div>
          <div style="font-size: 19px; color: #b9c2d8; margin-top: 6px">엔트리 작품을 훨씬 빠르게</div>
        </div>`, '.page { padding: 20px; }')],
    'tile-marquee-1400x560.png': [1400, 560, page(1400, 560, `
        <div class="row" style="gap: 60px">
          <div style="width: 560px">
            <div style="display: flex; align-items: center; gap: 20px">
              <img src="${icon}" style="width: 120px; height: 120px">
              <div style="font-size: 66px; font-weight: 700; letter-spacing: -2px">엔트리 가속기</div>
            </div>
            <div style="font-size: 34px; color: #c9d5ff; margin: 22px 0 0 8px; line-height: 1.45">엔트리 작품을 <b style="color: #7fa4ff">훨씬 빠르게</b>,<br>계산은 엔트리와 똑같이</div>
          </div>
          <div class="col"><img class="cap" style="width: 100%" src="${shot('엔트리 레이트레이서 v1.3.1.entry.png')}"></div>
        </div>`, '.page { padding: 40px 64px; }')],
};

const out = path.join(here, 'out');
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chromium', headless: true });
try {
    // the popup as it looks with the settings a new user has (its script needs the extension: the values are set here)
    const ctx2 = await browser.newContext({ viewport: { width: 328, height: 600 }, deviceScaleFactor: 2, javaScriptEnabled: false });
    const popup = await ctx2.newPage();
    await popup.goto(pathToFileURL(path.join(root, '엔트리 가속기/popup.html')).href);
    await popup.evaluate(() => {
        document.getElementById('enabled').setAttribute('checked', '');
        document.querySelector('input[name=mode][value=entry]').setAttribute('checked', '');
    }).catch(() => {});
    await popup.locator('body').screenshot({ path: path.join(out, 'popup.png') });
    await ctx2.close();

    const ctx = await browser.newContext({ deviceScaleFactor: 1 });
    const tab = await ctx.newPage();
    for (const [name, [w, h, html]] of Object.entries(pages)) {
        const file = path.join(out, name.replace(/\.png$/, '.html'));
        fs.writeFileSync(file, html);
        await tab.setViewportSize({ width: w, height: h });
        await tab.goto(pathToFileURL(file).href);
        await tab.waitForLoadState('load');
        const bad = await tab.evaluate(() => [...document.images].filter((i) => !i.naturalWidth).map((i) => i.src)
            .concat(document.querySelector('.page').scrollHeight > innerHeight ? ['overflow ' + document.querySelector('.page').scrollHeight] : []));
        if (bad.length) console.log('  PROBLEM', name, bad);
        await tab.screenshot({ path: path.join(out, name), omitBackground: false });
        fs.unlinkSync(file);
        console.log(name, w + 'x' + h);
    }
} finally {
    await browser.close();
}
