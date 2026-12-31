// 확장을 진짜 크로미움에 올려 가짜 엔트리 서버(mock.mjs)를 상대로 시험한다.
//   node test.mjs <이름>    learn | login | lost | retry | block | guard | wake | tabstuck | allstuck | poststuck | twins | real      이름이 없으면 모두 동시에
// real만 진짜 사이트에 간다: 로그인 없이 연습만 하므로 아무것도 올리지 않는다.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mock } from './mock.mjs';
const { chromium } = createRequire('E:/entry_3d/entry-vibe-coding/package.json')('@playwright/test');
const ME = fileURLToPath(import.meta.url);
const EXT = path.resolve(path.dirname(ME), '../../엔트리 정각 글쓰기');
const TMP = process.env.ONTIME_TMP || fs.mkdtempSync(path.join(os.tmpdir(), 'ontime-'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0;
const born = Date.now();
const ok = (c, what, more) => { if (!c) bad++; console.log(((Date.now() - born) / 1000).toFixed(1).padStart(5), c ? 'ok  ' : 'FAIL', what, more === undefined ? '' : JSON.stringify(more)); };

async function open(server) {
  const dir = fs.mkdtempSync(path.join(TMP, 'b-'));
  const args = [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`];
  if (server) args.push(`--host-resolver-rules=MAP playentry.org 127.0.0.1:${server.port}`, '--ignore-certificate-errors');
  const ctx = await chromium.launchPersistentContext(dir, { channel: 'chromium', headless: true, args, locale: 'ko-KR', ignoreHTTPSErrors: !!server });
  const sw = ctx.serviceWorkers()[0] || (await ctx.waitForEvent('serviceworker'));
  const id = sw.url().split('/')[2];
  const page = await ctx.newPage();
  page.on('pageerror', (e) => ok(false, '화면 오류', e.message));
  await page.goto(`chrome-extension://${id}/page.html`);
  const b = { ctx, page };
  b.ask = (ask, more) => page.evaluate((m) => chrome.runtime.sendMessage(m), { ask, ...more });
  b.jobs = () => page.evaluate(async () => (await chrome.storage.local.get('jobs')).jobs || []);
  b.job = async (content) => (await b.jobs()).filter((j) => j.content === content).pop();
  b.until = async (content, f, ms = 70000) => {
    for (const end = Date.now() + ms; Date.now() < end; await sleep(150)) {
      const j = await b.job(content);
      if (j && f(j)) return j;
    }
    throw new Error('기다리다 지침: ' + JSON.stringify(await b.jobs()));
  };
  b.over = (content) => b.until(content, (j) => ['done', 'failed', 'missed'].includes(j.state));
  b.login = (sameSite = 'Lax') => ctx.addCookies([{ name: 'sess', value: 'ok', domain: 'playentry.org', path: '/', secure: true, httpOnly: true, sameSite }]);
  return b;
}
const soon = (skew = 0, lead = 28500) => Math.ceil((Date.now() + skew + lead) / 1000) * 1000;

const cases = {
  // 시계가 1.7초 틀린 서버. 올리며 전송 지연을 배운다. 값이 둘은 있어야 쓰므로 첫 값을 하나 더 넣어 준다.
  async learn() {
    const s = await mock({ skew: 1737 });
    const b = await open(s);
    await b.login();
    await b.page.fill('#margin', '30');
    const diffs = [];
    for (let i = 1; i <= 2; i++) {
      const t = soon();
      const d = new Date(t);
      const two = (n) => String(n).padStart(2, '0');
      await b.page.fill('#content', `새해 복 많이 받으세요 ${i}`);
      await b.page.fill('#at', `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`);
      await b.page.click('#go');
      await b.page.waitForFunction(() => document.querySelector('#msg').textContent && !document.querySelector('#go').disabled);
      ok(true, '예약 화면의 답', await b.page.textContent('#msg'));
      if (i === 1) { await b.until('새해 복 많이 받으세요 1', (j) => j.clock); await b.page.screenshot({ path: path.join(path.dirname(ME), '.tmp/wait.png'), fullPage: true }); }
      const j = await b.over(`새해 복 많이 받으세요 ${i}`);
      const p = s.posts[0];
      diffs.push(Date.parse(p.created) - t);
      ok(j.state === 'done' && j.result.via === 'tab' && j.result.diff === Date.parse(p.created) - t, `${i}번째 글`, { ...j.result, clock: j.clock, error: j.error });
      if (i === 1) await b.page.evaluate(async () => { const { lags } = await chrome.storage.local.get('lags'); await chrome.storage.local.set({ lags: [...lags, ...lags] }); });
      ok(Math.abs(j.clock.offset - 1737) < 15, '서버 시계 차이를 맞게 잼', j.clock.offset);
    }
    ok(diffs[0] >= 0 && diffs[0] < 110, '배우기 전에도 정각보다 이르지 않음', diffs);
    ok(diffs[1] >= 15 && diffs[1] < 50, '배운 뒤에는 여유(30 ms) 언저리', diffs[1]);
    ok(s.posts.length === 2 && s.creates === 2, '글은 하나씩만 올라감', s.creates);
    ok(s.log.every((l) => l.origin === 'https://playentry.org'), '사이트 자신의 요청과 같은 출처', s.log[0]);
    ok(b.ctx.pages().filter((p) => p.url().includes('playentry')).length === 0, '열었던 탭을 닫음');
    await sleep(300);
    await b.page.screenshot({ path: path.join(path.dirname(ME), '.tmp/done.png'), fullPage: true });
  },

  // 서버 시계가 90초 빠르다. 준비 중에 로그아웃되어 있다가 다시 로그인한다.
  async login() {
    const s = await mock({ skew: 90000 });
    const b = await open(s);
    ok(/로그인/.test((await b.ask('reserve', { content: '가', at: soon(90000) })).error), '로그인 없이는 예약 안 됨');
    await b.login('Strict');
    const t = soon(90000, 32000);
    ok((await b.ask('reserve', { content: '로그인 시험', at: t })).ok, '예약');
    await b.ctx.clearCookies();
    const j = await b.until('로그인 시험', (x) => /로그인되어/.test(x.note));
    ok(true, '로그아웃을 알아채고 알림', j.note);
    await b.login('Strict');
    const r = await b.over('로그인 시험');
    ok(r.state === 'done' && r.result.diff >= 0 && r.result.diff < 120, '다시 로그인하면 제때 올라감', { ...r.result, error: r.error });
    ok(s.posts.length === 1, '글 하나');
  },

  // 올라갔는데 답은 502
  async lost() {
    const s = await mock();
    const b = await open(s);
    await b.login();
    s.onCreate = (v, s) => { s.onCreate = null; s.add(v.content); return { status: 502 }; };
    await b.ask('reserve', { content: '올라갔는데 502', at: soon() });
    let r = await b.over('올라갔는데 502');
    ok(r.state === 'done' && r.result.found && s.posts.length === 1 && s.creates === 1, '502여도 올라간 글을 찾고 또 올리지 않음', { ...r.result, error: r.error });
  },

  // 준비가 끝난 뒤 토큰이 바뀌고, 다음에는 안 올라가고 500
  async retry() {
    const s = await mock();
    const b = await open(s);
    await b.login();
    let r;
    let n = 0;
    s.onCreate = () => { if (++n < 2) return { status: 500 }; };
    await b.ask('reserve', { content: '첫 번째는 500', at: soon() });
    await b.until('첫 번째는 500', (j) => j.note === '준비 끝');
    s.csrf = 'c2'; // 준비가 끝난 뒤에 토큰이 바뀜
    r = await b.over('첫 번째는 500');
    ok(r.state === 'done' && r.result.tries === 3 && s.posts.length === 1 && r.result.diff < 3000, '토큰을 새로 받고, 500이면 다시 보내 하나만 올림', { ...r.result, error: r.error });
  },

  // 막아야 할 예약과 취소
  async block() {
    const s = await mock();
    const b = await open(s);
    await b.login();
    const far = Date.now() + 10 * 60e3;
    s.add('이미 올린 글');
    ok(/최근에/.test((await b.ask('reserve', { content: '이미 올린 글', at: far })).error), '이미 올린 내용은 막음');
    ok(/금지/.test((await b.ask('reserve', { content: '금지', at: far })).warn), '금칙어 알림');
    ok(/25초/.test((await b.ask('reserve', { content: '나', at: Date.now() + 9000 })).error), '너무 가까운 시각은 막음');
    s.user = { ...s.user, isCheckCaptcha: false };
    ok(/보안문자/.test((await b.ask('reserve', { content: '나', at: far })).error), '보안문자가 남아 있으면 막음');
    s.user = { ...s.user, isCheckCaptcha: true };
    ok((await b.ask('reserve', { content: '진짜 글', at: far })).ok, '예약');
    ok(/이미 있습니다/.test((await b.ask('reserve', { content: '진짜 글', at: far - 5 * 60e3, test: true })).error), '진짜 글과 같은 내용의 시험은 막음');
    ok(/15분/.test((await b.ask('reserve', { content: '시험', at: far - 5 * 60e3, test: true })).error), '진짜 글 15분 전부터 시험은 막음');
    ok(/가깝/.test((await b.ask('reserve', { content: '시험', at: far - 30e3 })).error), '다른 예약과 겹치면 막음');
    await b.ask('cancel', { id: (await b.job('진짜 글')).id });
    ok(!(await b.job('진짜 글')), '취소');
  },

  // 준비 중 취소, 탭이 닫힐 때, 꺼졌다 켜질 때
  async guard() {
    const s = await mock();
    const b = await open(s);
    await b.login();
    await b.ask('reserve', { content: '취소할 글', at: soon() });
    await b.ask('cancel', { id: (await b.until('취소할 글', (j) => j.state === 'preparing')).id });
    await sleep(500);
    await b.ask('reserve', { content: '탭 닫기', at: soon() });
    await b.until('탭 닫기', (j) => /재는 중/.test(j.note));
    for (const p of b.ctx.pages()) if (p.url().includes('playentry')) await p.close();
    const r = await b.over('탭 닫기');
    ok(r.state === 'done' && r.result.via === 'direct' && r.result.diff >= 0 && r.result.diff < 120, '탭이 닫히면 배경에서 바로 보냄', { ...r.result, error: r.error });
    ok(!s.posts.some((p) => p.content === '취소할 글'), '준비 중에 취소한 글은 안 올라감');

    const before = s.creates;
    s.add('보내다 꺼짐');
    await b.page.evaluate(async () => {
      const mk = (content, state, ago) => ({ id: content, content, state, at: Date.now() - ago, margin: 30, note: '' });
      await chrome.storage.local.set({ jobs: [mk('놓친 글', 'armed', 300e3), mk('보내다 꺼짐', 'sending', 1000)] });
      await chrome.runtime.sendMessage({ ask: 'cancel', id: 'x' });
    });
    ok((await b.over('놓친 글')).state === 'missed', '5분 늦었으면 올리지 않음');
    const f = await b.over('보내다 꺼짐');
    ok(f.state === 'done' && f.result.found && s.creates === before, '보내다 꺼졌으면 찾아보기만 함');
  },

  // 2026-12-31 13:00에 실제로 있었던 일: 정각 직전부터 요청이 9초씩 붙잡힘. 탭 쪽만 그럴 때
  async tabstuck() {
    const s = await mock();
    const b = await open(s);
    await b.login();
    const t = soon();
    await b.ask('reserve', { content: '탭이 막힘', at: t });
    s.hold = (name, via) => (Date.now() > t - 5000 && via === 'tab' ? 9000 : 0);
    const r = await b.over('탭이 막힘');
    ok(r.state === 'done' && r.result.via === 'direct' && r.result.diff >= 0 && r.result.diff < 150 && s.posts.length === 1, '살아 있는 길로 제때 보냄', { ...r.result, error: r.error });
  },

  // 두 길이 다 붙잡힐 때: 어쩔 수 없이 늦지만, 보내는 것까지 늦지는 않는다
  async allstuck() {
    const s = await mock();
    const b = await open(s);
    await b.login();
    const t = soon();
    await b.ask('reserve', { content: '다 막힘', at: t });
    s.hold = () => (Date.now() > t - 5000 ? 6000 : 0);
    const r = await b.over('다 막힘');
    ok(r.state === 'done' && Math.abs(r.result.late) < 20 && r.result.diff < 6300 && s.posts.length === 1, '정각에 보내기는 함', { ...r.result, error: r.error });
    ok(!(await b.page.evaluate(async () => (await chrome.storage.local.get('lags')).lags)), '붙잡힌 값은 배우지 않음');
  },

  // 글 요청 하나만 붙잡힐 때: 1.5초 뒤 다른 길로 보내고, 늦게 닿은 것은 서버가 거절한다
  async poststuck() {
    const s = await mock();
    const b = await open(s);
    await b.login();
    s.hold = (name, via) => (name === 'CREATE_ENTRYSTORY' && via === 'tab' ? 6000 : 0);
    await b.ask('reserve', { content: '글만 막힘', at: soon() });
    const r = await b.over('글만 막힘');
    ok(r.state === 'done' && r.result.via === 'direct' && r.result.diff < 2000, '다른 길로 보냄', { ...r.result, error: r.error });
    await sleep(6000);
    ok(s.creates === 2 && s.posts.length === 1 && !(await b.job('글만 막힘')).result.twin, '늦게 닿은 것은 거절되어 하나만 남음');
  },

  // 만약 사이트가 거절하지 않아 둘 다 올라가면 알려 준다
  async twins() {
    const s = await mock();
    s.twins = true;
    const b = await open(s);
    await b.login();
    s.hold = (name, via) => (name === 'CREATE_ENTRYSTORY' && via === 'tab' ? 4000 : 0);
    await b.ask('reserve', { content: '쌍둥이', at: soon() });
    const r = await b.until('쌍둥이', (j) => j.result && j.result.twin, 60000);
    ok(s.posts.length === 2 && r.result.twin !== r.result.post, '둘이 올라갔다고 알림');
    await b.page.screenshot({ path: path.join(path.dirname(ME), '.tmp/twin.png'), fullPage: true });
  },

  // 예약해 두고 배경이 잠든 뒤 알람으로 깨어난다 (준비가 70초 전부터라 100초쯤 걸린다)
  async wake() {
    const s = await mock();
    const b = await open(s);
    await b.login();
    await b.ask('reserve', { content: '자다 깨서', at: soon(0, 97000) });
    await sleep(500);
    const cdp = await b.ctx.newCDPSession(b.page);
    const alive = () => b.page.evaluate(async () => (await chrome.runtime.getContexts({ contextTypes: ['BACKGROUND'] })).length);
    const before = await alive();
    await cdp.send('ServiceWorker.enable');
    await cdp.send('ServiceWorker.stopAllWorkers');
    await sleep(1500);
    ok(before === 1 && (await alive()) === 0, '배경이 멈춤');
    ok((await b.job('자다 깨서')).state === 'armed', '예약은 그대로');
    const j = await b.until('자다 깨서', (x) => x.state === 'preparing', 45000);
    ok(j.at - Date.now() > 55000, '알람으로 깨어나 준비를 시작', Math.round((j.at - Date.now()) / 1000) + '초 전');
    const r = await b.until('자다 깨서', (x) => x.result || x.error, 80000);
    ok(r.state === 'done' && r.clock.measured && r.result.diff >= 0 && r.result.diff < 110 && s.posts.length === 1, '제때 하나 올라감', { ...r.result, error: r.error });
  },

  // 진짜 사이트에서 연습만 (로그인 없음)
  async real() {
    const b = await open(null);
    ok((await b.ask('reserve', { content: '연습', at: soon(), dry: true })).ok, '예약');
    const r = await b.over('연습');
    ok(r.state === 'done' && r.result.via === 'tab' && r.clock.measured && r.clock.error < 15, '진짜 서버의 시계를 잼', r.clock);
    ok(Math.abs(r.result.late) < 3, '정한 순간에 보냄 (늦은 ms)', r.result);
    ok(r.result.warmed.length === 4 && r.result.warmed.every((w) => w.ms < 1000), '두 길 모두 답이 옴');
  },
};

const pick = process.argv[2];
if (pick) {
  const t = Date.now();
  await cases[pick]().catch((e) => ok(false, pick, e.stack));
  console.log(bad ? `  실패 ${bad}` : '  모두 통과', ((Date.now() - t) / 1000).toFixed(0) + '초');
  // 확장이 든 크로미움은 곱게 닫으면 수십 초가 걸리기도 한다. 그냥 끝내면 Playwright가 함께 정리한다.
  process.exit(bad ? 1 : 0);
}
// 한꺼번에 여섯까지만: 더 많으면 컴퓨터가 밀려 시각 시험이 흔들린다. 가장 긴 wake부터.
const queue = Object.keys(cases).sort((a, b) => ['wake', 'learn'].includes(b) - ['wake', 'learn'].includes(a));
const codes = [];
const one = (name) => new Promise((done) => {
  const p = spawn(process.execPath, [ME, name], { env: { ...process.env, ONTIME_TMP: TMP } });
  let out = '';
  p.stdout.on('data', (d) => (out += d));
  p.stderr.on('data', (d) => (out += d));
  p.on('close', (code) => { console.log(`== ${name}\n${out}`); codes.push(code); done(); });
});
await Promise.all(Array.from({ length: 6 }, async () => { while (queue.length) await one(queue.shift()); }));
try {
  fs.rmSync(TMP, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
} catch (e) {
  console.log('임시 폴더가 남음:', TMP);
}
process.exit(codes.some(Boolean) ? 1 : 0);
