// 시험: node test.mjs <작품.ent> [초=5] [gl=0|1] [count=0|1] [키코드,...]
// entperf.html 을 파일로 열어(더블클릭과 같은 조건) 작품을 넣고 실행한 뒤 결과를 찍는다.
// playwright 는 entry-vibe-coding 의 것을 쓴다. 인터넷이 필요하다 (엔진을 playentry.org 에서 받는다).
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.join(here, '../../entry-vibe-coding/package.json'));
const { chromium } = require('playwright');

const [ent, secs = '5', gl = '0', count = '0', keys = ''] = process.argv.slice(2);
if (!ent) {
  console.log('사용법: node test.mjs <작품.ent> [초=5] [gl=0|1] [count=0|1] [누르고 있을 키,...]');
  process.exit(1);
}
// gl=1 을 시험하려면 진짜 그래픽 카드가 필요하다 (엔트리는 소프트웨어 WebGL 을 거절한다): GPU=1 이면 새 헤드리스 + D3D11 로 띄운다.
const browser = await chromium.launch(process.env.GPU
  ? { channel: 'chromium', headless: !process.env.HEADED, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }
  : { headless: !process.env.HEADED });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const problems = [];
page.on('pageerror', (e) => problems.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') problems.push('console: ' + m.text().slice(0, 200)); });
page.on('requestfailed', (r) => problems.push('requestfailed: ' + r.url().slice(0, 120) + ' ' + (r.failure() || {}).errorText));

const url = pathToFileURL(path.join(here, 'entperf.html')).href + `?gl=${gl}&count=${count}`;
const t0 = Date.now();
await page.goto(url);
await page.waitForFunction(() => window.entperf && window.entperf.ready, null, { timeout: 180000 });
console.log(`엔진 준비 ${((Date.now() - t0) / 1000).toFixed(1)}초`);

const t1 = Date.now();
await page.setInputFiles('#file', ent);
await page.waitForFunction(() => /준비됨\. 실행|불러오지 못했/.test(document.getElementById('status').textContent), null, { timeout: 300000 });
console.log(`작품 불러오기 ${((Date.now() - t1) / 1000).toFixed(1)}초 — ` + (await page.textContent('#status')));
console.log(await page.textContent('#projinfo'));
const warns = await page.textContent('#warns');
if (warns) console.log('경고: ' + warns);

await page.click('#run');
for (const k of keys.split(',').filter(Boolean)) await page.keyboard.down(k);
await page.waitForTimeout(Number(secs) * 1000);
if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT, fullPage: true });
for (const k of keys.split(',').filter(Boolean)) await page.keyboard.up(k);
await page.click('#stop');
await page.waitForTimeout(300);
console.log('\n' + (await page.evaluate(() => window.entperf.reportText())));
if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT.replace(/(\.\w+)$/, '_end$1'), fullPage: true });
if (problems.length) console.log('\n문제 ' + problems.length + '건:\n' + [...new Set(problems)].slice(0, 15).join('\n'));
await browser.close();
