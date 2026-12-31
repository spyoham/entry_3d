// 확장을 진짜 크로미움에 올려 진짜 엔트리 이야기에서 시험한다 (로그인 없이 보기만 한다).
//   node test.mjs [스크린샷 폴더]
// 화면에 붙은 시각을 사이트가 받은 답(created)과 글마다 견준다. 네 가지를 동시에 돌린다.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire('E:/entry_3d/entry-vibe-coding/package.json')('@playwright/test');
const EXT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../엔트리 이야기 정확한 시각');
const SHOTS = process.argv[2];
const SITE = 'https://playentry.org';
const LIST = SITE + '/community/entrystory/list?sort=created&term=all';
let bad = 0;
const ok = (c, what, more = '') => { if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', what, more); };

async function open(timezoneId = 'Asia/Seoul') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'storytime-'));
  const ctx = await chromium.launchPersistentContext(dir, { channel: 'chromium', headless: true, args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`], locale: 'ko-KR', timezoneId, viewport: { width: 1300, height: 1000 } });
  const page = await ctx.newPage();
  const got = { asked: 0, created: new Map() }; // 사이트가 받은 글·댓글의 id → created
  page.on('request', (r) => { if (r.url().includes('/graphql/')) got.asked++; });
  page.on('response', async (r) => {
    if (!r.url().includes('/graphql/')) return;
    const walk = (v) => { if (!v || typeof v !== 'object') return; if (v.id && v.created && 'content' in v) got.created.set(v.id, v.created); Object.values(v).forEach(walk); };
    try { walk(await r.json()); } catch {}
  });
  page.on('pageerror', (e) => ok(false, '화면 오류', e.message));
  // 화면의 시각마다: 글자, 붙인 값, 그 항목의 id
  const rows = () => page.evaluate(() => [...document.querySelectorAll('em')].filter((e) => /\d\d:\d\d/.test(e.textContent)).map((e) => {
    const k = Object.keys(e).find((x) => x.startsWith('__reactFiber$'));
    let f = e[k];
    while (f && !/^(entrystory_item_|reply-item-)/.test(f.key || '')) f = f.return;
    const s = e.querySelector('[data-exact-time]');
    return { text: e.textContent, iso: s && s.dataset.exactTime, title: s && s.title, spans: e.children.length, reply: /^reply/.test((f && f.key) || ''), id: f && f.key.replace(/^(entrystory_item_|reply-item-)/, '') };
  }));
  const check = async (what, min = 1) => {
    const l = await rows();
    const wrong = l.filter((r) => {
      const iso = got.created.get(r.id);
      if (!iso || r.iso !== iso || r.spans !== 1) return true;
      const here = new Date(iso).toLocaleTimeString('en-GB', { timeZone: timezoneId, hour: '2-digit', minute: '2-digit' });
      return !r.text.endsWith(`${here}:${iso.slice(17, 23)}`);
    });
    ok(l.length >= min && !wrong.length, what, `${l.length}개, 예: ${l[0] && l[0].text}${wrong.length ? ' 틀림: ' + JSON.stringify(wrong.slice(0, 3)) : ''}`);
    return l;
  };
  const ready = () => page.waitForSelector('[data-exact-time]', { timeout: 20000 });
  const shot = (n) => SHOTS && page.screenshot({ path: path.join(SHOTS, n + '.png') });
  return { page, got, rows, check, ready, shot };
}

const cases = {
  async 목록() {
    const b = await open();
    await b.page.goto(LIST);
    await b.ready();
    const l = await b.check('목록의 모든 글', 10);
    ok(/^서버에 등록된 시각: \d{4}-\d\d-\d\d \d\d:\d\d:\d\d\.\d{3} \(한국 시간\)$/.test(l[0].title), '마우스를 올리면', l[0].title);
    ok(b.got.asked === 1, '따로 보낸 요청 없음', b.got.asked);
    await b.shot('list');
    const a = b.page.locator('a.reply:not(:text-is("댓글 0"))').first();
    await a.click();
    await b.page.waitForFunction(() => document.querySelectorAll('[data-exact-time]').length > 10, null, { timeout: 15000 });
    ok((await b.check('댓글까지', 11)).some((r) => r.reply), '댓글에도 붙음');
    await b.shot('reply');
    // 더 보기
    const n = (await b.rows()).length;
    await b.page.getByRole('button', { name: '더 보기', exact: true }).click();
    await b.page.waitForFunction((n) => document.querySelectorAll('[data-exact-time]').length > n, n, { timeout: 15000 });
    await b.check('더 불러온 글', n + 10);
    // React가 글자를 고쳐 써서 붙인 것이 지워져도 다시 하나만 붙는다
    await b.page.evaluate(() => { const e = document.querySelector('[data-exact-time]').parentElement; e.textContent = e.firstChild.nodeValue; });
    await b.page.waitForTimeout(200);
    await b.check('글자가 다시 쓰인 뒤', 10);
  },
  async 이동() {
    const b = await open();
    await b.page.goto(LIST);
    await b.ready();
    const { id } = (await b.rows())[0];
    await b.page.goto(`${SITE}/community/entrystory/${id}`);
    await b.ready();
    await b.check('글 하나 화면');
    // 새로 고치지 않고 다른 게시판에 갔다 온다
    await b.page.goto(SITE + '/community/tips/list');
    await b.page.waitForTimeout(2500);
    ok(!(await b.page.locator('[data-exact-time]').count()), '다른 게시판은 그대로');
    await b.page.evaluate(() => { window.stay = 1; document.querySelector('a[href="/community/entrystory/list"]').click(); });
    await b.ready();
    await b.check('화면 이동으로 들어온 목록', 10);
    ok(await b.page.evaluate(() => window.stay === 1), '새로 고침 없이 이동함');
  },
  async 검색() {
    const b = await open();
    await b.page.goto(LIST + '&query=' + encodeURIComponent('안녕'));
    await b.ready();
    await b.check('검색한 글', 5);
    await b.page.goto(SITE + '/community/entrystory/list?sort=likesLength&term=month');
    await b.ready();
    await b.check('좋아요순', 5);
  },
  async 시간대() {
    const b = await open('America/New_York');
    await b.page.goto(LIST);
    await b.ready();
    const l = await b.check('다른 시간대의 컴퓨터', 10);
    const iso = new Date(Date.parse(l[0].iso) + 9 * 3600e3).toISOString();
    ok(l[0].title.includes(`${iso.slice(0, 10)} ${iso.slice(11, 23)}`), '설명은 한국 시간', l[0].title);
  },
};
await Promise.all(Object.entries(cases).map(([n, f]) => f().catch((e) => ok(false, n, e.message))));
console.log(bad ? `실패 ${bad}` : '모두 통과');
process.exit(bad ? 1 : 0);
