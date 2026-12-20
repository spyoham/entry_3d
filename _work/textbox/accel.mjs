// 엔트리 가속기를 켠 채 실제 사이트에서 작품을 열어, 그림이 보일 때 페이지가 얼마나 멈추는지 잰다.
//   node accel.mjs [--ext <확장 폴더>] [--profile]
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire('E:/entry_3d/entry-vibe-coding/package.json');
const { chromium } = require('playwright');
const ei = process.argv.indexOf('--ext');
const EXT = path.resolve(ei > 0 ? process.argv[ei + 1] : 'E:/entry_3d/엔트리 가속기');
const ID = '6af87d00fd75b9cf0d0eafa1';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'accel-tb-'));
const ctx = await chromium.launchPersistentContext(dir, { channel: 'chromium', headless: true, viewport: { width: 1400, height: 900 },
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
await ctx.route('**/graphql/UPDATE_VARIABLE', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: { updateVariable: { status: 'ok', result: true } } }) }));
// --many N: 사이트가 주는 작품에서 그림 목록을 N장으로 늘린다(실시간 서버에 그림이 더 쌓인 때를 흉내)
const mi = process.argv.indexOf('--many'); const MANY = mi > 0 ? +process.argv[mi + 1] : 0;
if (MANY) await ctx.route('**/graphql/SELECT_PROJECT', async (route) => {
  const res = await route.fetch(); const j = await res.json(); const p = j.data && j.data.project;
  if (p && Array.isArray(p.variables)) {
    const info = p.variables.find((v) => v.name === '정보' && v.variableType === 'list'), pic = p.variables.find((v) => v.name === '그림' && v.variableType === 'list');
    if (info && pic && pic.array.length) { const n0 = pic.array.length; for (let i = n0; i < MANY; i++) { pic.array.push({ ...pic.array[i % n0] }); const d = String(info.array[i % n0].data); info.array.push({ data: (('|'.repeat(10) + (i + 1)).slice(-10)) + d.slice(10) }); } console.log('work given with', pic.array.length, 'drawings'); }
  }
  await route.fulfill({ response: res, json: j });
});
const page = await ctx.newPage();
const problems = [];
page.on('pageerror', (e) => problems.push(e.message.slice(0, 200)));
await page.goto('https://playentry.org/project/' + ID, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.ea-player', { timeout: 60000 });
await page.waitForFunction(() => { const b = document.querySelector('.ea-cover button'); return b && !b.hidden; }, null, { timeout: 120000 });
await page.evaluate(() => { window.__gap = []; let last = performance.now(); const loop = () => { const n = performance.now(); window.__gap.push(n - last); last = n; requestAnimationFrame(loop); }; requestAnimationFrame(loop); });
const gaps = async (label, ms) => {
  await page.evaluate(() => { window.__gap.length = 0; });
  const t0 = Date.now();
  await page.waitForTimeout(ms);
  const r = await page.evaluate(() => { const g = window.__gap.slice(); const vm = window.entryAccel?.player?.vm; return { n: g.length, max: Math.round(Math.max(0, ...g)), over100: g.filter((x) => x > 100).length, frozen: Math.round(g.filter((x) => x > 100).reduce((a, b) => a + b, 0)), uploads: window.entryAccel?.player?.renderer?.stats?.uploads, clones: vm ? [...(vm.entities ?? vm.stage?.entities ?? [])].length : null, frame: vm?.frame, info: document.querySelector('.ea-info')?.textContent, shown: vm ? [...(vm.entities ?? [])].filter((e) => e.visible && e.type === 'textBox').length : null }; });
  console.log(label.padEnd(22), JSON.stringify(r), 'answered after', Date.now() - t0, 'ms');
};
await page.click('.ea-cover button');
const box = await page.locator('.ea-player canvas').first().boundingBox();
const at = (fx, fy) => [box.x + box.width * fx, box.y + box.height * fy];
await page.mouse.move(...at(0.5, 0.5));
await gaps('started', 5000);
if (process.argv.includes('--profile')) { var cdp = await ctx.newCDPSession(page); await cdp.send('Profiler.enable'); await cdp.send('Profiler.start'); }
{ const mv = (async () => { await page.waitForTimeout(300); for (let i = 0; i < 12; i++) { await page.mouse.move(...at(0.5 + 0.002 * i, 0.5)); await page.waitForTimeout(40); } })(); await gaps('a mouse move', MANY ? 40000 : 8000); await mv; }
await gaps('resting', 4000);
if (MANY) { // 오래 움직였다 멈춤: 숨어 있던 그림들이 다시 나타날 때
  const mv = (async () => { for (let i = 0; i < 140; i++) { await page.mouse.move(...at(0.5 + 0.02 * Math.sin(i / 4), 0.5)); await page.waitForTimeout(50); } })();
  await gaps('moving 7 s', 7000); await mv; await gaps('after moving', 20000);
}
if (!MANY) { const mv = (async () => { for (let i = 0; i < 70; i++) { await page.mouse.move(...at(0.5 + 0.02 * Math.sin(i / 4), 0.5)); await page.waitForTimeout(50); } })(); await gaps('mouse moving', 3500); await mv; }
if (!MANY) { await gaps('after it', 3000);
await page.keyboard.down('w'); await gaps('W held', 3000); await page.keyboard.up('w'); await gaps('after W', 3000);
await page.keyboard.down(' '); await gaps('Space held 6 s', 6000); await page.keyboard.up(' '); await gaps('after Space', 4000);
await page.keyboard.down('Shift'); await gaps('Shift held', 3000); await page.keyboard.up('Shift'); await gaps('after Shift', 3000); }
if (cdp) {
  const { profile } = await cdp.send('Profiler.stop');
  const self = new Map(); const dt = profile.timeDeltas; const byId = new Map(profile.nodes.map((n) => [n.id, n]));
  profile.samples.forEach((id, i) => { const n = byId.get(id); const k = n.callFrame.functionName + ' ' + n.callFrame.url.split('/').pop() + ':' + n.callFrame.lineNumber; self.set(k, (self.get(k) || 0) + dt[i] / 1000); });
  console.log([...self].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, v]) => v.toFixed(0).padStart(7) + ' ms  ' + k).join('\n'));
}
await page.locator('.ea-player').screenshot({ path: 'shots/accel.png' }).catch(() => {});
if (problems.length) console.log('problems', problems.slice(0, 5));
await ctx.close();
