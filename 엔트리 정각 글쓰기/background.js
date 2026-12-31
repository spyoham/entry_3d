// 배경: 예약을 맡아 두었다가 때가 되면 준비하고 보낸다.
importScripts('core.js', 'timing.js');
const { SITE, now, api } = globalThis.OnTime;
const { estimate, nextProbe, lagOf, sendAt, LAG_MAX } = globalThis.OnTimeTiming;

const PREPARE = 70 * 1000; // 이만큼 전부터 준비
const MIN_LEAD = 25 * 1000; // 이보다 가까운 시각은 예약받지 않음
const TOO_LATE = 60 * 1000; // 컴퓨터가 잠들었거나 해서 이보다 늦으면 올리지 않음
const QUIET = 15 * 60 * 1000; // 다른 예약 앞 15분에는 시험 글을 막음 (사이트의 도배 제한이 10분)
const MARGIN = 30;
const STUCK = 1500; // 보낸 글이 이만큼 답이 없으면 다른 길로도 보내 본다
const PENDING = ['armed', 'preparing', 'sending'];

const sleep = (ms) => new Promise((r) => setTimeout(r, Math.max(0, ms)));
// 오래 기다릴 때 크롬이 배경을 재우지 않게 20초마다 건드린다.
async function waitTo(t) {
  while (t - now() > 20000) {
    await sleep(20000);
    await chrome.runtime.getPlatformInfo();
  }
  await sleep(t - now());
}

// ---------- 예약 저장 ----------
let chain = Promise.resolve();
const locked = (f) => (chain = chain.then(f, f)); // 읽고 고쳐 쓰기가 겹치지 않게
const load = async () => (await chrome.storage.local.get('jobs')).jobs || [];
const jobOf = async (id) => (await load()).find((j) => j.id === id);
const patch = (id, p) =>
  locked(async () => {
    const jobs = await load();
    const j = jobs.find((x) => x.id === id);
    if (j) Object.assign(j, p);
    await chrome.storage.local.set({ jobs });
    return j;
  });
const note = (id, text) => patch(id, { note: text });
// 컴퓨터 시계가 많이 틀렸을 때를 위한 대강의 차이 (예약할 때와 준비할 때 다시 잰다)
const skewOf = async () => (await chrome.storage.local.get('skew')).skew || 0;

function notify(title, message) {
  chrome.notifications.create({ type: 'basic', iconUrl: 'icon.png', title, message, priority: 2, requireInteraction: true }, () => void chrome.runtime.lastError);
}

// ---------- 엔트리에 말 걸기 ----------
// 전용 엔트리 탭에 시키고, 탭이 안 되면 배경에서 직접 한다. 시각은 모두 배경의 시계(now)로 주고받는다.
async function openLink() {
  const link = { tab: null, delta: 0, via: 'direct' };
  try {
    const tab = await chrome.tabs.create({ url: SITE + '/community/entrystory/list?sort=created&term=all', active: false });
    link.tab = tab.id;
    await chrome.tabs.update(tab.id, { autoDiscardable: false });
    const end = now() + 12000;
    while (now() < end) {
      await sleep(400);
      try {
        await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['core.js'] });
        if ((await chrome.tabs.get(tab.id)).status === 'complete') {
          link.via = 'tab';
          await syncLink(link);
          break;
        }
      } catch (e) {}
    }
  } catch (e) {}
  return link;
}

async function syncLink(link) {
  let best = Infinity;
  for (let i = 0; i < 5; i++) {
    const a = now();
    const t = await call(link, 'clock');
    const b = now();
    if (link.via !== 'tab') return;
    if (b - a < best) {
      best = b - a;
      link.delta = t - (a + b) / 2;
    }
  }
}

const TIMED = { probe: 0, warm: 1, post: 2 }; // 보낼 시각이 몇 번째 인자인가
async function call(link, fn, ...args) {
  if (link.via === 'tab') {
    const local = args.slice();
    if (fn in TIMED && local[TIMED[fn]]) local[TIMED[fn]] += link.delta;
    let r;
    try {
      r = await chrome.tabs.sendMessage(link.tab, { ontime: fn, args: local });
    } catch (e) {
      // 탭이 닫혔다. 받을 곳이 없었으면 요청도 안 나간 것이니 바로 직접 한다.
      link.via = 'direct';
      if (fn === 'post' && !/Receiving end does not exist|No tab with id/i.test(e.message)) throw new Error('보내는 중에 탭이 닫힘');
      return call(link, fn, ...args);
    }
    if (!r) throw new Error('탭이 답하지 않음');
    if (r.error) throw new Error(r.error);
    const v = r.value;
    if (v && v.sent) {
      v.sent -= link.delta;
      v.got -= link.delta;
    }
    return v;
  }
  return api[fn](...args);
}

// ---------- 확인 ----------
function problemOf(auth, job) {
  if (!auth.user) return '엔트리에 로그인되어 있지 않습니다. 로그인해 주세요.';
  if (job && job.user && auth.user.id !== job.user.id) return `예약한 계정(${job.user.nickname})이 아닌 ${auth.user.nickname} 계정으로 로그인되어 있습니다.`;
  if (auth.user.isCheckCaptcha === false) return '사이트가 보안문자 확인을 요구합니다. 엔트리 이야기에서 글쓰기를 눌러 보안문자를 직접 풀어 주세요.';
  return '';
}

function reasonOf(r) {
  const e = (r.error && (r.error.originalError || r.error)) || {};
  const code = e.statusCode || (r.status >= 400 ? r.status : 0);
  const why = {
    400: e.prohibitedWord ? `금칙어: ${e.prohibitedWord}` : e.prohibitedUrl ? `차단된 링크: ${e.prohibitedUrl}` : '',
    401: '로그인이 필요합니다',
    403: '권한이 없습니다',
    406: '쓸 수 없는 링크가 들어 있습니다',
    429: '도배 방지에 걸렸습니다 (10분 뒤에 다시 쓸 수 있음)',
    2000: '첫 작품을 공유한 뒤 7일이 지나야 글을 쓸 수 있습니다',
    2001: '첫 작품을 공유한 지 7일이 지나지 않았습니다',
    2003: '같은 내용의 글을 다시 올릴 수 없습니다',
    2004: '사이트가 보안문자 확인을 요구합니다',
    2005: `쓸 수 없는 문자: ${e.prohibitedWord || ''}`,
  }[code];
  return { code, text: why || e.message || `서버 오류 (${code || '알 수 없음'})` };
}

// ---------- 실행 ----------
let running = false;
let again = false; // 도는 동안 새 예약이 들어왔다

async function measure(link, until, gone) {
  const samples = [];
  let est = null;
  for (let i = 0; i < 14 && now() < until; i++) {
    if (await gone()) break;
    const at = est ? nextProbe(est, now()) : 0;
    if (at > until) break;
    if (at) await sleep(at - now() - 60);
    try {
      samples.push(await call(link, 'probe', at));
    } catch (e) {
      await sleep(300);
    }
    est = estimate(samples);
  }
  return est;
}

// 답을 못 받았을 때: 글이 올라갔는지 내 글 목록에서 찾는다.
async function findPosted(link, auth, content, since, waits = [1000, 1500, 2000, 2500]) {
  for (const ms of waits) {
    await sleep(ms);
    try {
      const x = (await call(link, 'mine', auth)).find((p) => (p.content || '').trim() === content && Date.parse(p.created) >= since);
      if (x) return x;
    } catch (e) {}
  }
  return null;
}

const madeOf = (x) => {
  const c = x && x.r && x.r.data && x.r.data.createEntryStory;
  return c && c.discuss && c.discuss.id ? c : null;
};

// 첫 번째 보내기. 요청이 길에서 붙잡힌 것 같으면(답이 없고 목록에도 없으면) 다른 길로 하나 더 보낸다.
// 붙잡혔던 것이 나중에 닿으면 서버가 같은 내용이라며 거절한다 (2003).
// 돌려주는 것: { x: 결과 { r, error, via }, rest: 아직 안 끝난 다른 하나 }
async function sendFirst(first, second, auth, content, at, since) {
  const via = (link, when) => call(link, 'post', auth, content, when).then((r) => ({ r, via: link.via }), (e) => ({ error: e.message, via: link.via }));
  let ended = false;
  const main = via(first, at).finally(() => (ended = true));
  const quick = await Promise.race([main, waitTo(Math.max(at, now()) + STUCK).then(() => null)]);
  if (quick || !second) return { x: quick || (await main) };
  const there = await Promise.race([
    call(second, 'mine', auth).then((l) => l.some((p) => (p.content || '').trim() === content && Date.parse(p.created) >= since), () => true),
    sleep(2000).then(() => true),
    main.then(() => true),
  ]);
  if (ended || there) return { x: await main }; // 이미 올라갔거나, 다른 길도 막혔다
  const other = via(second, 0);
  const a = await Promise.race([main.then((x) => ({ x, rest: other })), other.then((x) => ({ x, rest: main }))]);
  return madeOf(a.x) ? a : { x: await main, rest: other };
}

async function finish(id, p, title, message) {
  await patch(id, { ...p, note: '' });
  if (title) notify(title, message);
}

async function run(job) {
  const id = job.id;
  if (!(await jobOf(id))) return; // 기다리는 사이에 취소함
  const T = job.at;
  const skew = await skewOf();
  if (now() + skew - T > TOO_LATE) {
    return finish(id, { state: 'missed', error: '그 시각에 컴퓨터나 크롬이 꺼져 있었습니다. 올리지 않았습니다.' }, '정각 글쓰기: 놓쳤습니다', '늦어서 올리지 않았습니다.');
  }
  await patch(id, { state: 'preparing', note: '엔트리 탭을 여는 중' });
  const link = await openLink();
  const gone = async () => !(await jobOf(id)); // 준비하는 사이에 취소했나 (붙들고 있으면 다음 예약이 늦어진다)
  try {
    if (await gone()) return;
    // 1. 로그인 확인. 문제가 있으면 알리고, 고칠 때까지 다시 본다.
    let auth = null;
    let why = '';
    let told = '';
    for (;;) {
      try {
        auth = await call(link, 'auth');
        why = problemOf(auth, job);
      } catch (e) {
        why = e.message;
      }
      if (!why || (job.dry && auth)) break;
      if (told !== why) notify('정각 글쓰기: 확인이 필요합니다', (told = why));
      await note(id, why);
      if (now() + skew > T - 3000) return finish(id, { state: 'failed', error: why }, '정각 글쓰기: 올리지 못했습니다', why);
      await sleep(3000);
      if (await gone()) return;
    }

    // 2. 서버 시계 재기
    await note(id, '서버 시계를 재는 중');
    let est = await measure(link, T - skew - 5000, gone);
    if (await gone()) return;
    const measured = !!est;
    if (!est) est = { offset: skew, error: 1000, rtt: 60 };
    const { lags = [] } = await chrome.storage.local.get('lags');
    const lag = lagOf(lags.filter((l) => l.via === link.via && now() - l.at < 3 * 86400e3).map((l) => l.lag), est.rtt);
    const at = sendAt(T, job.margin, est, lag);
    await patch(id, { note: '준비 끝', clock: { offset: est.offset, error: est.error, rtt: est.rtt, lag, measured } });

    // 3. 연결 데우기. 탭과 배경 두 길을 다 데우고, 답은 기다리지 않는다 (붙잡히면 글까지 늦어진다).
    const alt = link.via === 'tab' ? { tab: null, delta: 0, via: 'direct' } : null;
    const warmed = [];
    const warm = (l) => {
      const w = { via: l.via, before: Math.round(at - now()), ms: null };
      warmed.push(w);
      call(l, 'warm', auth, 0).then((r) => Object.assign(w, { ms: Math.round(r.got - r.sent), run: r.run, net: r.net }), (e) => (w.error = e.message));
    };
    for (const before of [4000, 2000]) {
      if (at - before > now()) {
        while (at - before - now() > 1500) {
          await sleep(1000);
          await chrome.runtime.getPlatformInfo();
          if (await gone()) return;
        }
        await waitTo(at - before);
        warm(link);
        if (alt) warm(alt);
      }
    }
    await waitTo(at - 400);
    if (await gone()) return;
    await patch(id, { state: 'sending' }); // 여기서 꺼지면 다시 켜졌을 때 또 보내지 않고 찾아보기만 한다
    const alive = (l) => {
      const w = warmed.filter((x) => x.via === l.via).pop();
      return !w || (w.ms !== null && w.ms < 1000);
    };
    // 탭 쪽이 붙잡혀 있고 배경 쪽이 살아 있으면 배경에서 보낸다
    const routes = alt ? (!alive(link) && alive(alt) ? [alt, link] : [link, alt]) : [link, null];
    await waitTo(at - 200);

    // 4. 보내기
    if (job.dry) {
      const r = await call(routes[0], 'warm', auth, at);
      return finish(id, { state: 'done', result: { dry: true, diff: r.sent + est.offset + lag - T, late: r.sent - at, rtt: r.got - r.sent, via: routes[0].via, net: r.net, warmed } });
    }
    const since = T - 5000;
    let error = '';
    for (let n = 1; n <= 3; n++) {
      const route = (n === 2 && routes[1]) || routes[0];
      const { x: sent, rest } =
        n === 1
          ? await sendFirst(routes[0], routes[1], auth, job.content, at, since)
          : { x: await call(route, 'post', auth, job.content, 0).then((r) => ({ r, via: route.via }), (e) => ({ error: e.message, via: route.via })) };
      const r = sent.r || null;
      if (sent.error) error = sent.error;
      const c = madeOf(sent);
      const d = c && c.discuss;
      if (d) {
        const created = Date.parse(d.created);
        const learned = created - (r.sent + est.offset);
        if (n === 1 && measured && learned < LAG_MAX) {
          await chrome.storage.local.set({ lags: [...lags, { at: now(), lag: learned, via: sent.via }].slice(-20) });
        }
        const result = { post: d.id, created, diff: created - T, late: r.sent - at, rtt: r.got - r.sent, lag: learned, tries: n, via: sent.via, warning: !!c.warning, net: r.net, run: r.run, warmed, second: !!rest };
        await finish(id, { state: 'done', result }, '정각 글쓰기: 올렸습니다', `정각과의 차이 ${Math.round(created - T)} ms`);
        const twin = madeOf(rest && (await rest));
        if (twin && twin.discuss.id !== d.id) {
          await patch(id, { result: { ...result, twin: twin.discuss.id } });
          notify('정각 글쓰기: 같은 글이 두 개입니다', '첫 요청이 늦게 닿아 같은 글이 하나 더 올라갔습니다. 결과 화면에서 확인하고 하나를 지워 주세요.');
        }
        return;
      }
      let known = false;
      if (r) {
        const e = reasonOf(r);
        error = e.text;
        if (e.code === 401 || e.code === 403) {
          // 토큰이 낡았다: 글은 안 올라갔으니 새로 받아 바로 다시
          auth = await call(link, 'auth').catch(() => auth);
          if ((why = problemOf(auth, job))) {
            error = why;
            break;
          }
          continue;
        }
        known = e.code > 0 && e.code < 500; // 서버가 까닭을 말하고 거절함
        if (e.code >= 2000) known = true;
        if (e.code === 2003 && n > 1) {
          known = false; // 앞서 보낸 것이 올라갔다는 뜻
          error = '올라간 것으로 보이지만 목록에서 찾지 못했습니다. 엔트리 이야기에서 확인해 주세요.';
        }
      }
      if (known) break;
      // 답을 못 받았거나 서버 오류: 올라갔을 수도 있으니 먼저 찾아보고 다시 보낸다
      // (목록은 검색 색인이라 조금 늦을 수 있다. 다시 보낸 것이 겹치면 서버가 2003으로 거절하고, 그때는 오래 찾는다)
      const long = n === 3 || (r && reasonOf(r).code === 2003);
      const x = await findPosted(link, auth, job.content, since, long ? undefined : [400, 1200]);
      if (!x && long) break;
      if (x) {
        const created = Date.parse(x.created);
        return finish(id, { state: 'done', result: { post: x.id, created, diff: created - T, tries: n, via: link.via, found: true } }, '정각 글쓰기: 올렸습니다', `정각과의 차이 ${Math.round(created - T)} ms`);
      }
    }
    return finish(id, { state: 'failed', error }, '정각 글쓰기: 올리지 못했습니다', error);
  } finally {
    if (link.tab) chrome.tabs.remove(link.tab).catch(() => {});
  }
}

// 보내던 중에 배경이 꺼졌다 켜졌을 때: 다시 보내지 않고 찾아보기만 한다.
async function recover(job) {
  const link = { via: 'direct', delta: 0 };
  let x = null;
  try {
    const auth = await call(link, 'auth');
    if (auth.user && !job.dry) x = await findPosted(link, auth, job.content, job.at - 5000);
  } catch (e) {}
  if (x) {
    const created = Date.parse(x.created);
    return finish(job.id, { state: 'done', result: { post: x.id, created, diff: created - job.at, found: true } });
  }
  return finish(job.id, { state: 'failed', error: '보내는 도중에 크롬이 꺼졌습니다. 올라갔는지 엔트리 이야기에서 확인해 주세요.' }, '정각 글쓰기: 확인이 필요합니다', '보내는 도중에 크롬이 꺼졌습니다.');
}

// 30분 전과 10분 전에 로그인을 미리 확인한다 (고칠 시간이 있게).
async function precheck(job, left) {
  const step = left < 10 * 60e3 ? 10 : left < 30 * 60e3 ? 30 : 0;
  if (job.dry || !step || job.checked === step || left < 2 * 60e3) return;
  await patch(job.id, { checked: step });
  try {
    const why = problemOf(await api.auth(), job);
    await note(job.id, why);
    if (why) notify('정각 글쓰기: 확인이 필요합니다', why);
  } catch (e) {}
}

async function tick() {
  again = true;
  if (running) return;
  running = true;
  try {
    for (;;) {
      again = false;
      const skew = await skewOf();
      const jobs = (await load()).filter((j) => PENDING.includes(j.state)).sort((a, b) => a.at - b.at);
      if (jobs.length) chrome.power.requestKeepAwake('system');
      else chrome.power.releaseKeepAwake();
      chrome.action.setBadgeBackgroundColor({ color: '#2f6bff' });
      chrome.action.setBadgeText({ text: jobs.length ? String(jobs.length) : '' });
      const job = jobs[0];
      if (!job) {
        chrome.alarms.clear('go');
        if (again) continue;
        return;
      }
      if (job.state === 'sending') {
        await recover(job);
        continue;
      }
      const left = job.at - skew - now();
      if (left > PREPARE + 5000) {
        chrome.alarms.create('go', { when: Date.now() + left - PREPARE });
        for (const j of jobs) await precheck(j, j.at - skew - now());
        if (again) continue;
        return;
      }
      await waitTo(job.at - skew - PREPARE);
      try {
        await run(job);
      } catch (e) {
        await finish(job.id, { state: 'failed', error: e.message }, '정각 글쓰기: 올리지 못했습니다', e.message);
      }
    }
  } finally {
    running = false;
  }
}

chrome.alarms.create('tick', { periodInMinutes: 1 });
chrome.alarms.onAlarm.addListener(() => void tick());
chrome.runtime.onStartup.addListener(() => void tick());
chrome.runtime.onInstalled.addListener((d) => {
  if (d.reason === 'install') openPage();
  tick();
});
const openPage = () => chrome.tabs.create({ url: chrome.runtime.getURL('page.html') });
chrome.action.onClicked.addListener(openPage);
tick();

// ---------- 화면에서 오는 부탁 ----------
const kst = (t) => new Date(t).toLocaleString('ko-KR');

// 로그인과 서버 시계를 대강 본다.
async function check() {
  const auth = await api.auth();
  const skew = Number.isFinite(auth.date) ? auth.date + 500 - (auth.sent + auth.got) / 2 : 0;
  await chrome.storage.local.set({ skew: Math.abs(skew) < 2000 ? 0 : skew });
  return { auth, skew };
}

async function reserve({ content, at, margin, dry, test, force }) {
  content = String(content || '').trim();
  if (!content) return { error: '글 내용을 써 주세요.' };
  if (!Number.isFinite(at)) return { error: '시각을 골라 주세요.' };
  margin = Number.isFinite(margin) ? Math.min(2000, Math.max(0, margin)) : MARGIN;
  const { auth, skew } = await check();
  const left = at - now() - (Math.abs(skew) < 2000 ? 0 : skew);
  if (left < MIN_LEAD) return { error: `준비할 시간이 필요합니다. ${MIN_LEAD / 1000}초 뒤보다 늦은 시각으로 해 주세요.` };
  const jobs = await load();
  const same = (t) => (t || '').trim() === content;
  for (const j of jobs.filter((x) => PENDING.includes(x.state))) {
    if (Math.abs(j.at - at) < 90 * 1000) return { error: `${kst(j.at)} 예약과 너무 가깝습니다. 90초 넘게 띄워 주세요.` };
    if (!dry && !j.dry && same(j.content)) return { error: '같은 내용의 예약이 이미 있습니다. 사이트가 같은 글을 두 번 받지 않아, 하나는 막힙니다.' };
    if (test && !dry && !j.dry && j.at > at && j.at - at < QUIET) return { error: '예약한 글까지 15분도 남지 않았습니다. 지금 시험 글을 올리면 도배 방지(10분)에 걸려 예약한 글이 막힐 수 있습니다.' };
  }
  if (!dry) {
    const why = problemOf(auth, null);
    if (why) return { error: why };
    if ((await api.mine(auth).catch(() => [])).some((p) => same(p.content)))
      return { error: '같은 내용의 글을 최근에 올렸습니다. 사이트가 같은 글을 두 번 받지 않으니 내용을 바꿔 주세요.' };
    if (!force) {
      const bad = await api.words(auth, content).catch(() => '');
      if (bad) return { warn: `사이트의 금칙어 검사에 걸립니다: ${bad}` };
    }
  }
  const user = auth.user ? { id: auth.user.id, nickname: auth.user.nickname } : null;
  const job = { id: crypto.randomUUID(), content, at, margin, dry: !!dry, test: !!test, user, state: 'armed', note: '' };
  await locked(async () => {
    const all = await load();
    const old = all.filter((j) => !PENDING.includes(j.state)).slice(-20);
    await chrome.storage.local.set({ jobs: [...old, ...all.filter((j) => PENDING.includes(j.state)), job] });
  });
  tick();
  return { ok: true };
}

const asks = {
  reserve,
  async status() {
    const { auth, skew } = await check();
    return { nickname: auth.user && auth.user.nickname, problem: problemOf(auth, null), skew };
  },
  async cancel({ id }) {
    await locked(async () => chrome.storage.local.set({ jobs: (await load()).filter((j) => j.id !== id || j.state === 'sending') }));
    tick();
    return { ok: true };
  },
  async forget() {
    await chrome.storage.local.remove('lags');
    return { ok: true };
  },
};
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (!m || !asks[m.ask]) return;
  asks[m.ask](m).then(reply, (e) => reply({ error: e.message }));
  return true;
});
