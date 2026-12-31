// 엔트리 정각 글쓰기 - 엔트리 탭과 배경(service worker)이 같이 쓰는 부분.
// 엔트리 서버에 말을 거는 일은 모두 여기서 한다. 배경이 시키는 대로만 움직인다.
(() => {
  if (globalThis.OnTime) return;
  const SITE = 'https://playentry.org';
  // 컴퓨터 시계를 중간에 맞춰도 흔들리지 않는 시계 (ms, 소수점 아래까지)
  const now = () => performance.timeOrigin + performance.now();
  // 짧은 기다림은 돌면서 기다린다. setTimeout은 가려진 탭에서 1초까지 늦어진다.
  const spinTo = (at) => {
    if (at - now() > 1500) throw new Error('기다릴 시간이 너무 깁니다');
    while (now() < at);
  };

  // 요청 하나가 어디서 시간을 썼는지 (늦었을 때 까닭을 보려고 남긴다)
  function netOf(url) {
    const e = performance.getEntriesByName(url, 'resource').pop();
    if (!e || !e.requestStart) return null;
    const ms = (a, b) => Math.round(b - a);
    return { queue: ms(e.startTime, e.requestStart), connect: ms(e.connectStart, e.connectEnd), server: ms(e.requestStart, e.responseStart), protocol: e.nextHopProtocol };
  }

  async function send(url, init, at, timeout) {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), timeout);
    try {
      if (at) spinTo(at);
      const sent = now();
      const res = await fetch(url, { credentials: 'include', cache: 'no-store', ...init, signal: ac.signal });
      const got = now();
      return { sent, got, status: res.status, date: Date.parse(res.headers.get('date') || ''), text: await res.text() };
    } finally {
      clearTimeout(timer);
    }
  }

  async function gql(auth, name, query, variables, at, timeout = 10000) {
    const headers = { 'content-type': 'application/json', 'CSRF-Token': auth.csrf, 'x-client-type': 'Client' };
    if (auth.user && auth.user.xToken) headers['x-token'] = auth.user.xToken;
    const init = { method: 'POST', headers, body: JSON.stringify({ query, variables }) };
    const r = await send(SITE + '/graphql/' + name, init, at, timeout);
    let json = null;
    try {
      json = JSON.parse(r.text);
    } catch (e) {}
    return { sent: r.sent, got: r.got, status: r.status, data: (json && json.data) || null, error: (json && json.errors && json.errors[0]) || null, run: json && json.extensions && json.extensions.runTime, net: netOf(SITE + '/graphql/' + name) };
  }

  const LIST = `query SELECT_ENTRYSTORY($pageParam: PageParam $user: String $category: String $term: String $searchType: String){
    discussList(pageParam: $pageParam user: $user category: $category term: $term searchType: $searchType){
      list { id created content user { id } }
    }
  }`;
  const WORDS = `query CHECK_PROHIBITED_WORD($type: String, $word: String) { prohibitedWord(type: $type, word: $word) { status result } }`;
  const CREATE = `mutation CREATE_ENTRYSTORY($content: String $text: String $image: String $sticker: ID $stickerItem: ID $cursor: String){
    createEntryStory(content: $content text: $text image: $image sticker: $sticker stickerItem: $stickerItem cursor: $cursor){
      warning
      discuss { id created }
    }
  }`;

  const api = {
    clock: () => now(),

    // 엔트리 페이지를 새로 받아 지금 로그인 정보를 읽는다.
    async auth() {
      const r = await send(SITE + '/community/entrystory/list', {}, 0, 15000);
      if (r.status !== 200) throw new Error('엔트리 페이지를 못 받음 (HTTP ' + r.status + ')');
      const meta = (r.text.match(/<meta[^>]+name="csrf-token"[^>]*>/) || [''])[0];
      const csrf = (meta.match(/content="([^"]*)"/) || [])[1] || '';
      let u = null;
      try {
        const p = JSON.parse(r.text.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)[1]).props;
        const of = (s) => s && s.common && s.common.user;
        u = of(p.pageProps && p.pageProps.initialState) || of(p.initialState);
      } catch (e) {}
      const user = u && u.id ? { id: u.id, nickname: u.nickname || '', xToken: u.xToken || '', isCheckCaptcha: u.isCheckCaptcha } : null;
      return { csrf, user, sent: r.sent, got: r.got, date: r.date };
    },

    // 가장 가벼운 요청으로 서버 시계(Date 헤더, 초 단위)를 본다.
    async probe(at) {
      const r = await send(SITE + '/favicon.ico', { method: 'HEAD' }, at, 5000);
      return { sent: r.sent, got: r.got, date: r.date };
    },

    // 글쓰기와 같은 길로 가벼운 요청을 보낸다: 연결 데우기, 연습.
    warm: (auth, at) => gql(auth, 'CHECK_PROHIBITED_WORD', WORDS, { type: 'discuss', word: '안녕' }, at),

    // 사이트의 금칙어 검사. 괜찮으면 '', 아니면 걸린 말.
    async words(auth, text) {
      const r = await gql(auth, 'CHECK_PROHIBITED_WORD', WORDS, { type: 'discuss', word: text });
      const p = r.data && r.data.prohibitedWord;
      if (!p) throw new Error('금칙어 검사가 답하지 않음');
      return p.status === 0 ? '' : String(p.result || '?');
    },

    // 내가 최근에 쓴 글
    async mine(auth) {
      const r = await gql(auth, 'SELECT_ENTRYSTORY', LIST, {
        category: 'free',
        searchType: 'scroll',
        term: 'all',
        user: auth.user.id,
        pageParam: { display: 20, sort: 'created' },
      });
      const l = r.data && r.data.discussList && r.data.discussList.list;
      if (!l) throw new Error('내 글 목록을 못 받음');
      return l.filter((x) => x && x.user && x.user.id === auth.user.id).map(({ id, created, content }) => ({ id, created, content }));
    },

    // 글을 올린다. at까지 기다렸다가 보낸다.
    post: (auth, content, at) => gql(auth, 'CREATE_ENTRYSTORY', CREATE, { content }, at, 20000),
  };

  globalThis.OnTime = { SITE, now, api };

  // 탭 안에서는 배경이 시키는 일을 받는다.
  if (typeof document !== 'undefined') {
    chrome.runtime.onMessage.addListener((m, sender, reply) => {
      if (!m || !m.ontime || !api[m.ontime]) return;
      Promise.resolve()
        .then(() => api[m.ontime](...m.args))
        .then((value) => reply({ value }), (e) => reply({ error: e.name === 'AbortError' ? '응답 없음 (시간 초과)' : e.message }));
      return true;
    });
  }
})();
