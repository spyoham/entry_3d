// 실제 사이트의 작품 화면(iframe, minimize)을 열어 그 안에서 재는 데 쓰는 것들.
// 로그인하지 않고, 실시간 서버와 변수 저장 요청은 막는다(남의 작품 데이터에 아무것도 쓰지 않게).
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire('E:/entry_3d/entry-vibe-coding/package.json');
export const { chromium } = require('@playwright/test');

/** boost: 사이트의 "부스트 모드"(WebGL). 진짜 GPU가 있어야 켜진다(소프트웨어 WebGL은 엔트리가 거절). */
export async function openViewer(id, { boost = false, headed = false, gpu = boost } = {}) {
  const args = ['--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'];
  if (gpu) args.push('--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist');
  if (headed) args.push('--window-position=-2600,50');
  const browser = await chromium.launch({ headless: !headed, channel: gpu && !headed ? 'chromium' : undefined, args });
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 900 } });
  if (boost) await ctx.addCookies([{ name: 'use_webgl', value: 'true', domain: '.playentry.org', path: '/' }]);
  await ctx.routeWebSocket(/.*/, () => {}); // 연결은 열리지만 아무 데도 가지 않는다
  await ctx.route('**/graphql/UPDATE_VARIABLE**', (r) => r.abort());
  await ctx.route('**/api/lpn**', (r) => r.abort());
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
  await page.goto('https://playentry.org/project/' + id, { waitUntil: 'domcontentloaded' });
  let frame = null;
  for (let i = 0; i < 90 && !frame; i++) {
    await page.waitForTimeout(1000);
    for (const f of page.frames()) {
      if (await f.evaluate(() => typeof Entry !== 'undefined' && !!Entry.stage && !!Entry.container && Entry.container.getAllObjects().length > 0).catch(() => false)) frame = f;
    }
  }
  if (!frame) throw new Error('viewer did not load');
  await page.waitForTimeout(1500);
  const info = await frame.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl');
    const e = gl && gl.getExtension('WEBGL_debug_renderer_info');
    return { pixi: !!(Entry.stage._app && Entry.stage._app.renderer), gl: e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : String(!!gl), type: Entry.type };
  });
  return { browser, ctx, page, frame, info, errors };
}

/** 받은 작품에서 실시간·공유 표시를 떼어 낸 사본(값은 받은 때의 것 그대로). */
export function localCopy(file) {
  const p = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const v of p.variables) { v.isRealTime = false; v.isCloud = false; if (v.cloudDate) v.cloudDate = false; }
  p.hasRealTimeVariable = false; p.cloudVariable = [];
  delete p.id;
  return p;
}

/** 페이지 안: 화면 그리기와 틱에 시계를 단다. */
export function instrument() {
  if (window.__m) return;
  const m = (window.__m = { r: [], ticks: 0, raf: 0 });
  const st = Entry.stage;
  const uf = st.updateForce;
  st.updateForce = function () { const t = performance.now(); uf.apply(this, arguments); m.r.push(performance.now() - t); };
  const eu = Entry.engine.update;
  Entry.engine.update = function () { m.ticks++; return eu.apply(this, arguments); };
  // 틱 타이머는 이미 옛 함수를 잡고 돌고 있다: 다시 건다
  if (Entry.engine.ticker) { clearInterval(Entry.engine.ticker); Entry.engine.ticker = setInterval(Entry.engine.update, Entry.tickTime); }
  const loop = () => { m.raf++; requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
}

/** 페이지 안: ms 동안 재서 돌려준다. */
export async function sample(ms) {
  const m = window.__m;
  m.r.length = 0; const t0 = performance.now(), k0 = m.ticks, f0 = m.raf;
  await new Promise((r) => setTimeout(r, ms));
  const dt = (performance.now() - t0) / 1000;
  const r = m.r.slice().sort((a, b) => a - b);
  const q = (x) => (r.length ? +r[Math.min(r.length - 1, Math.floor(x * r.length))].toFixed(2) : null);
  return { renders: +(r.length / dt).toFixed(1), ticks: +((m.ticks - k0) / dt).toFixed(1), raf: +((m.raf - f0) / dt).toFixed(1), ms: { med: q(0.5), p90: q(0.9), max: q(0.999), sum: +(r.reduce((a, b) => a + b, 0) / dt).toFixed(0) } };
}
