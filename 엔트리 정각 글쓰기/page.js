const $ = (id) => document.getElementById(id);
const ask = (what, more) => chrome.runtime.sendMessage({ ask: what, ...more }).catch((e) => ({ error: e.message }));
const two = (n) => String(n).padStart(2, '0');
const PENDING = ['armed', 'preparing', 'sending'];

function localInput(t) {
  const d = new Date(t);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
}
function clockText(t, ms) {
  const d = new Date(t);
  const s = `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}. ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
  return ms ? s + '.' + String(d.getMilliseconds()).padStart(3, '0') : s;
}
function leftText(ms) {
  if (ms <= 0) return '지금';
  const s = Math.ceil(ms / 1000);
  const h = Math.floor(s / 3600);
  return (h ? h + ':' : '') + two(Math.floor(s / 60) % 60) + ':' + two(s % 60);
}
const signed = (ms) => (ms >= 0 ? '+' : '-') + Math.abs(Math.round(ms)) + ' ms';
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

function say(id, r, good) {
  const p = $(id);
  p.className = 'msg ' + (r.ok ? 'good' : 'bad');
  p.textContent = r.ok ? good : r.error || r.warn || '알 수 없는 오류';
}

let jobs = [];
function draw() {
  const wait = jobs.filter((j) => PENDING.includes(j.state)).sort((a, b) => a.at - b.at);
  const over = jobs.filter((j) => !PENDING.includes(j.state)).reverse();
  $('pendingBox').hidden = !wait.length;
  $('doneBox').hidden = !over.length;
  $('pending').replaceChildren(
    ...wait.map((j) => {
      const box = el('div', 'job');
      const top = el('div', 'top');
      const left = el('span', 'left', leftText(j.at - Date.now()));
      left.dataset.at = j.at;
      const x = el('button', 'plain', '취소');
      x.disabled = j.state === 'sending';
      x.onclick = () => ask('cancel', { id: j.id });
      top.append(left, x);
      const kind = j.dry ? ' (연습)' : j.test ? ' (시험)' : '';
      box.append(top, el('div', 'dim', clockText(j.at) + kind + (j.user ? ' · ' + j.user.nickname : '')), el('div', 'text', j.content));
      const state = j.state === 'sending' ? '보내는 중' : j.note;
      if (state) box.append(el('div', j.state === 'armed' ? 'bad' : 'dim', state));
      if (j.clock) box.append(el('div', 'dim', `서버 시계 차이 ${signed(j.clock.offset)} (±${Math.ceil(j.clock.error)}), 왕복 ${Math.round(j.clock.rtt)} ms, 전송 지연 ${Math.round(j.clock.lag)} ms${j.clock.measured ? '' : ' · 시계를 재지 못함'}`));
      return box;
    })
  );
  $('done').replaceChildren(
    ...over.map((j) => {
      const box = el('div', 'job');
      const r = j.result;
      const kind = j.dry ? ' (연습)' : j.test ? ' (시험)' : '';
      box.append(el('div', 'dim', clockText(j.at) + kind), el('div', 'text', j.content));
      if (j.state !== 'done') box.append(el('div', 'bad', (j.state === 'missed' ? '놓침: ' : '실패: ') + (j.error || '')));
      else if (r.dry) box.append(el('div', 'good', `연습 끝: 올렸다면 정각 ${signed(r.diff)}쯤 (짐작한 값)`));
      else {
        const late = r.diff < 0 || r.diff > 500;
        box.append(el('div', late ? 'bad' : 'good', `서버가 적은 시각 ${clockText(r.created, true)} · 정각 ${signed(r.diff)}`));
        if (late && r.rtt) box.append(el('div', 'dim', `보내기까지 ${signed(r.late)}, 보낸 뒤 글이 만들어지기까지 ${Math.round(r.lag)} ms${r.net ? ` (브라우저 ${r.net.queue}, 연결 ${r.net.connect}, 서버 ${r.net.server} ms)` : ''}`));
        if (r.twin) {
          const t = el('a', 'bad', '같은 글이 하나 더 올라갔습니다. 열어서 지우기');
          t.href = 'https://playentry.org/community/entrystory/' + r.twin;
          t.target = '_blank';
          t.style.display = 'block';
          box.append(t);
        }
        const a = el('a', '', '글 보기');
        a.href = 'https://playentry.org/community/entrystory/' + r.post;
        a.target = '_blank';
        box.append(a);
        if (r.tries > 1) box.append(el('span', 'dim', ` · ${r.tries}번째에 올라감`));
        if (r.warning) box.append(el('div', 'bad', '사이트가 이 글에 주의를 표시했습니다.'));
      }
      return box;
    })
  );
}

async function refresh() {
  const s = await chrome.storage.local.get(['jobs', 'lags']);
  jobs = s.jobs || [];
  const l = (s.lags || []).filter((x) => x.lag < 1000).slice(-5);
  $('lags').textContent = l.length ? `배운 전송 지연 ${l.length}개: ${l.map((x) => Math.round(x.lag)).join(', ')} ms` : '아직 배운 전송 지연이 없습니다.';
  $('forget').hidden = !l.length;
  draw();
}

const newTest = () => ($('testText').value = `시각 맞추기 시험 ${two(new Date().getHours())}시 ${two(new Date().getMinutes())}분 ${two(new Date().getSeconds())}초`);

let force = '';
$('go').onclick = async () => {
  $('go').disabled = true;
  const content = $('content').value;
  const r = await ask('reserve', { content, at: new Date($('at').value).getTime(), margin: $('margin').valueAsNumber, force: force === content });
  force = r.warn ? content : '';
  $('go').textContent = r.warn ? '그래도 예약' : '예약';
  say('msg', r, '예약했습니다.');
  $('go').disabled = false;
};
$('content').oninput = () => {
  force = '';
  $('go').textContent = '예약';
  chrome.storage.local.set({ draft: $('content').value });
};
$('test').onclick = async () => {
  $('test').disabled = true;
  const at = Math.ceil((Date.now() + 40000) / 60000) * 60000;
  const r = await ask('reserve', { content: $('testText').value, at, margin: $('margin').valueAsNumber, test: true, dry: $('dry').checked });
  say('testMsg', r, `${clockText(at)}에 시험합니다.`);
  if (r.ok) newTest();
  $('test').disabled = false;
};
$('forget').onclick = () => ask('forget');

chrome.storage.onChanged.addListener((c, area) => area === 'local' && (c.jobs || c.lags) && refresh());
setInterval(() => {
  for (const e of document.querySelectorAll('[data-at]')) e.textContent = leftText(e.dataset.at - Date.now());
}, 200);

async function who() {
  const r = await ask('status');
  $('who').className = r.error || r.problem ? 'bad' : 'dim';
  $('who').textContent = r.error || r.problem || `${r.nickname} 계정으로 올립니다.`;
  if (Math.abs(r.skew) >= 2000) $('who').textContent += ` 컴퓨터 시계가 서버와 약 ${Math.round(Math.abs(r.skew) / 1000)}초 다릅니다 (보정함).`;
}
addEventListener('focus', who);

// 날짜를 잘못 고르면 (연도가 넘어가기 쉽다) 바로 보이게 얼마 뒤인지 적는다
function showWhen() {
  const left = new Date($('at').value).getTime() - Date.now();
  const h = left / 3600e3;
  $('when').className = left < 0 || h > 48 ? 'bad' : 'dim';
  $('when').textContent = !Number.isFinite(left) ? '' : left < 0 ? '이미 지난 시각입니다.' : h >= 48 ? `${Math.floor(h / 24)}일 뒤입니다. 연도와 날짜가 맞는지 보세요.` : h >= 1 ? `${Math.floor(h)}시간 ${Math.floor(h * 60) % 60}분 뒤입니다.` : `${Math.floor(h * 60)}분 뒤입니다.`;
}
$('at').oninput = showWhen;
setInterval(showWhen, 5000);

const n = new Date();
$('at').value = localInput(new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1)); // 다음 자정
showWhen();
chrome.storage.local.get('draft').then((s) => ($('content').value = s.draft || ''));
newTest();
refresh();
who();
