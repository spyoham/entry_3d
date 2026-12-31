// 가짜 엔트리 서버: 진짜와 같은 요청 모양만 받고, 시계는 일부러 틀리게, 답은 일부러 늦게 한다.
import { createSecureServer } from 'node:http2';
import { readFileSync } from 'node:fs';
const file = (n) => readFileSync(new URL('./.tmp/' + n, import.meta.url));
const wall = () => performance.timeOrigin + performance.now();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms || 0));
const wait = (ms) => new Promise((done) => {
  const end = wall() + ms;
  (function f() { wall() >= end ? done() : setImmediate(f); })(); // setTimeout은 윈도우에서 15 ms씩 튄다
});

export async function mock({ skew = 0, up = 15, work = 25, down = 15, user = { id: 'u1', nickname: '시험이', xToken: 'x1', isCheckCaptcha: true } } = {}) {
  const s = { posts: [], creates: 0, log: [], user, csrf: 'c1', onCreate: null, hold: null, twins: false, now: () => wall() + skew };
  let n = 0;
  s.add = (content) => (s.posts.unshift({ id: 'p' + ++n, created: new Date(s.now()).toISOString(), content, user: { id: 'u1' } }), s.posts[0]);
  const server = createSecureServer({ key: file('key.pem'), cert: file('cert.pem'), allowHTTP1: true }, async (q, a) => {
    let body = '';
    for await (const c of q) body += c;
    await wait(up + Math.random() * 3);
    const date = () => new Date(Math.floor(s.now() / 1000) * 1000).toUTCString();
    const out = async (status, type, text) => {
      const d = date();
      await wait(down + Math.random() * 3);
      if (a.destroyed) return;
      a.writeHead(status, { 'content-type': type, date: d, 'cache-control': 'no-store' });
      a.end(text);
    };
    const logged = /(^|; )sess=ok/.test(q.headers.cookie || '') ? s.user : null;
    if (q.url === '/favicon.ico') return out(200, 'image/x-icon', '');
    if (!q.url.startsWith('/graphql/')) {
      const state = { common: { user: logged } };
      return out(200, 'text/html; charset=utf-8', `<html><head><meta name="csrf-token" content="${s.csrf}" data-next-head=""/></head><body>가짜 엔트리<script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ props: { initialState: state, pageProps: { initialState: state } } })}</script></body></html>`);
    }
    const name = q.url.slice(9);
    const json = (o, status = 200) => out(status, 'application/json', JSON.stringify(o));
    if (s.hold) await sleep(s.hold(name, /^https/.test(q.headers.origin || '') ? 'tab' : 'direct')); // 처리하기 전에 붙잡아 둔다
    if (q.headers['csrf-token'] !== s.csrf) return json({ error: 'invalid csrf token' }, 403);
    const { variables: v } = JSON.parse(body);
    if (name === 'CHECK_PROHIBITED_WORD') return json({ data: { prohibitedWord: v.word.includes('금지') ? { status: -1, result: '금지' } : { status: 0, result: {} } } });
    if (name === 'SELECT_ENTRYSTORY') return json({ data: { discussList: { list: s.posts.filter((p) => p.user.id === v.user) } } });
    if (name !== 'CREATE_ENTRYSTORY') return json({}, 404);
    s.creates++;
    s.log.push({ origin: q.headers.origin, content: v.content });
    const no = (statusCode, more) => json({ errors: [{ statusCode, ...more }], data: { createEntryStory: null } });
    if (!logged || q.headers['x-token'] !== logged.xToken) return no(401);
    if (!s.twins && s.posts.some((p) => p.content === v.content)) return no(2003);
    await wait(work + Math.random() * 5);
    const trick = s.onCreate && s.onCreate(v, s);
    if (trick) return out(trick.status, 'text/html', 'Bad Gateway');
    const p = s.add(v.content);
    return json({ data: { createEntryStory: { warning: null, discuss: { id: p.id, created: p.created } } } });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  s.port = server.address().port;
  s.close = () => server.close();
  return s;
}
