// The write-up itself: one list of parts that build.mjs turns into the page, the board text, the pictures and the PDF.
// Inline marks in the text: **bold**, `code`, [text](address), {fig:key} for "사진 N". Numbers come from data.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { dumbbell, stageTable, dotPanels, prTimeline, cadence, fmt, times } from './charts.mjs';
import { B3, B4, B5, B6, COL, STATEMENTS, stmt, q, MAC, MAC_EXT, ACCEL, WORKS, WORKS20, WORKS_EXT, PRS, RELEASES, SITE, HERE } from './data.mjs';

const R = 'release', T = 'dev-turbo';
const x = (key, div = 1) => stmt(key, R, div) / stmt(key, T, div);          // how many times cheaper
const u = (key, cfg = R, div = 1) => fmt(stmt(key, cfg, div));
const n0 = (v) => Math.round(v).toLocaleString('en-US');
// a count given in millions, said the Korean way (만 = ten thousand)
const man = (v) => { const m = v * 100; return (m < 10 ? m.toFixed(1) : n0(m)) + '만 번'; };
const img = (file) => 'data:image/png;base64,' + fs.readFileSync(path.join(HERE, '..', 'out', file)).toString('base64');
const legend2 = [{ cls: 's2', label: '지금 엔진 (사이트, 4.0.26)' }, { cls: 's1', label: '새 엔진 (개발판, 12월 18일)' }];

export function makeDoc() {
    const parts = [];
    const add = (p) => parts.push(p);
    const h2 = (text) => add({ t: 'h2', text });
    const h3 = (text) => add({ t: 'h3', text });
    const p = (...texts) => texts.forEach(text => add({ t: 'p', text }));
    const ul = (items) => add({ t: 'ul', items });
    const fig = (f) => add({ t: 'fig', ...f });
    const tbl = (head, rows, cls = '') => `<table class="${cls}"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c) => `<td${typeof c === 'object' ? ` class="${c.cls}"` : ''}>${typeof c === 'object' ? c.html : c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    const mac = (cfg, k) => MAC[cfg] && MAC[cfg].mps[k];

    // ---------- real works ----------
    const works = Object.entries(WORKS).map(([name, w]) => {
        const row = { name, ...w, a: w.configs[R], b: w.configs[T], frames: w.frames };
        // the raytracer: the current engine does not finish 150 frames, so the pair comes from the 20-frame run
        if (row.a.error && WORKS20[name]) { const w20 = WORKS20[name]; Object.assign(row, { a: w20.configs[R], b: w20.configs[T], b150: w.configs[T], frames: w20.frames, same: w20.same, values: w20.values }); }
        return row;
    });
    const measured = works.filter(w => !w.a.error && !w.b.error && w.a.ticks === w.b.ticks && w.a.ticks > 0);
    const sameN = measured.filter(w => w.same).length;
    const valuesN = measured.filter(w => w.same).reduce((s, w) => s + (w.values || 0), 0);
    const busy = measured.filter(w => w.a.medianMs >= 1).sort((m, n) => n.a.medianMs - m.a.medianMs);
    const idle = measured.filter(w => w.a.totalMs < 50);
    const over = busy.filter(w => w.a.medianMs > 16.7), under = over.filter(w => w.b.medianMs <= 16.7);
    const short = (w) => w.name.replace(/^엔트리 /, '').replace(/ v[\d.]+$/, '');
    const meds = busy.map(w => w.a.medianMs / w.b.medianMs);
    const cover = works.filter(w => w.cover);
    const scriptsAll = cover.reduce((s, w) => s + w.cover.scripts, 0), scriptsOk = cover.reduce((s, w) => s + w.cover.compiled, 0);
    const reasons = {};
    for (const w of cover) for (const [r, n] of Object.entries(w.cover.reasons)) reasons[r] = (reasons[r] || 0) + n;
    const genMs = cover.reduce((s, w) => s + (w.cover.ms || 0), 0);
    const VF = 'flow block in value: func_…';
    const valueFnScripts = reasons[VF] || 0;
    const vfMost = cover.filter(w => w.cover.reasons[VF]).sort((m, n) => n.cover.reasons[VF] - m.cover.reasons[VF])[0];
    const first = (w, c) => w[c].dts[0];
    const b5 = (k, c) => B5[c][k];

    const doc = {
        title: '엔트리 새 실행 엔진, 받아서 직접 재 봤습니다',
        sub: '12월 18일 개발 브랜치에 합쳐진 PR #3160을 읽고, 개발판 엔진을 지금 사이트의 엔진과 나란히 돌린 기록',
        date: '2026년 12월 19일',
        parts,
    };

    p('저의닉네임운 님의 글 "[엔트리 1월 업데이트 200.7ms -> 1.4ms](https://playentry.org/community/tips/6b25038e8811236ac9292631)"를 읽고 더 파 봤습니다. 그 글은 깃허브의 PR에 적힌 내용을 잘 옮겼습니다. 이 글은 한 걸음 더 가서, 엔트리 개발팀이 공개해 둔 개발판 엔진 파일을 받아 지금 사이트의 엔진과 같은 작품으로 나란히 돌려 본 결과입니다. 여기 나오는 숫자는 따로 적지 않으면 PR의 숫자가 아니라 제 컴퓨터에서 잰 숫자입니다.',
        '단위는 ms(1000분의 1초)와 µs(100만분의 1초)를 씁니다.');

    add({ t: 'tiles', items: [
        { value: times(x('local = 1')), label: '변수에 값 넣기 한 번', sub: `${u('local = 1')} µs → ${u('local = 1', T)} µs` },
        { value: times(mac(T, 'var_int') / mac(R, 'var_int')), label: '곱하고 더하기, 1초에 하는 횟수', sub: `${man(mac(R, 'var_int'))} → ${man(mac(T, 'var_int'))}` },
        { value: `${sameN} / ${measured.length}`, label: '두 엔진의 결과가 같은 작품', sub: `변수, 리스트, 오브젝트 값 ${n0(valuesN)}개를 견줌` },
        { value: `${fmt(q('E1 plain', 'turbo'))} ms`, label: '반복 한 바퀴의 쉼', sub: `지금 ${fmt(q('E1 plain'))} ms. 그대로입니다` },
    ] });

    h2('먼저 결론');
    ul([
        '원 글의 내용은 한 곳만 빼고 모두 확인됩니다. 틀린 한 곳은 "기다리는 블록이 섞여 있으면 번역하지 않는다"입니다. 기다리기 블록이 있어도 번역됩니다.',
        `계산, 비교, 변수, 리스트 블록은 ${times(x('local = random 1..100'))}에서 ${times(x('global xv = 1 (shown)'))}까지 싸집니다. 함수 호출은 ${times(x('call a one-line function'))} 안팎, 오브젝트를 움직이는 블록은 1.4~2.7배입니다.`,
        `실제 작품 ${measured.length}개를 두 엔진에서 돌렸더니 ${sameN}개 모두 결과가 값 하나까지 같았습니다. 계산이 많은 작품의 프레임 시간은 ${times(Math.min(...meds))}에서 ${times(Math.max(...meds))}까지 줄었습니다.`,
        `**값을 돌려주는 함수를 부르는 스크립트는 번역되지 않습니다.** 원 글에도 PR 요약에도 없는 내용입니다. 돌려 본 작품들의 스크립트 가운데 ${(valueFnScripts / scriptsAll * 100).toFixed(0)}%가 이 이유로 지금의 방식으로 돕니다.`,
        `반복이 한 바퀴마다 16 ms를 쉬는 것, 빈 칸에서 쉬는 것, 숫자의 반올림은 하나도 바뀌지 않습니다. 딜레이 제거 코드는 새 엔진에서도 필요하고, 넣었을 때의 한 바퀴는 ${times(q('E1 trick') / q('E1 trick', 'turbo'))} 빨라집니다.`,
        '최적화 상식 몇 개가 뒤집힙니다. 전역 변수는 더 이상 비싼 블록이 아니고, 변수를 많이 만들어도 느려지지 않습니다.',
        '도장이 쌓인 화면은 훨씬 빨리 그려집니다. 오브젝트끼리의 닿기 판정은 겹친 모양에 따라 빨라지기도 느려지기도 했고, 색깔 효과와 "리스트에 포함되어 있는가"는 그대로였습니다.',
        `아직 사이트에는 없습니다. 12월 19일에 확인한 사이트의 엔진은 11월 23일 릴리스(${SITE.servedBuild})와 바이트 단위로 같은 파일입니다.`,
    ]);

    // ---------- 1 ----------
    h2('1. 원 글의 내용을 하나씩 확인하기');
    p('원 글의 주장을 PR 본문, 합쳐진 소스 코드, 그리고 직접 잰 값과 맞춰 봤습니다.');
    const ok = { cls: 'v ok', html: '맞음' }, pr = { cls: 'v', html: 'PR의 값' }, no = { cls: 'v bad', html: '다름' };
    fig({ key: 'check', name: '원 글 확인', title: '원 글의 주장과 확인한 결과', tall: true, body: tbl(['원 글의 주장', '결과', '확인한 방법'], [
        ['코드 7,788줄을 더하고 178줄을 뺀 PR이고 12월 18일에 합쳐졌다', ok, '깃허브 PR #3160. 파일 38개, 커밋 7개, 12월 18일 오후 5시 24분에 develop 브랜치에 합쳐짐'],
        ['사이트는 아직 11월 27일 판을 쓴다', ok, `사이트가 주는 엔진 파일을 받아 릴리스 ${SITE.servedBuild}(11월 23일) 빌드와 견줌. 크기 18,932,890바이트, SHA-1까지 같음. 서버에 올라간 날짜가 11월 27일`],
        ['프레임당 블록 실행 200.7 → 1.4 ms, 92.9 → 3.1 ms, 46.9 → 1.8 ms', pr, 'PR 본문에 적힌 값. 어느 작품인지는 PR에 없어서 그대로 다시 잴 수는 없음. 제가 잰 값은 4장'],
        ['스크립트를 통째로 자바스크립트 함수로 번역한다', ok, '새 엔진이 만든 함수의 코드를 꺼내 봄({fig:codegen})'],
        ['닿기 지도, 표시창은 프레임에 한 번, 도장 합치기, 색깔 효과는 그래픽 카드, 사칙연산', ok, '소스 확인. 도장 합치기와 색깔 효과는 보통의 캔버스 그리기에서만 적용됨. 효과의 크기는 4.3장'],
        ['기본으로 켜지고, 실험 기능 두 개만 꺼져 있다', ok, '<code>turboFastCollision</code>, <code>turboFastMath</code> 두 개가 꺼져 있음'],
        ['인기작 239개에서 결과가 달라진 작품이 0개', pr, `PR 본문에 적힌 값. 다른 작품 ${measured.length}개로 따로 확인함: ${sameN}개가 같음(4.2장)`],
        ['기다리는 블록이 섞여 있으면 번역하지 않는다', no, '"~초 기다리기", "~이 될 때까지 기다리기"가 있어도 번역됨. 번역되지 않는 경우는 6장'],
        ['반복은 한 바퀴마다 한 프레임 쉬고, 빈 칸에서도 쉰다', ok, `직접 잼. 한 바퀴 ${fmt(q('E1 plain'))} ms → ${fmt(q('E1 plain', 'turbo'))} ms, 빈 "아니면" ${fmt(q('E2 empty else, taken'))} ms → ${fmt(q('E2 empty else, taken', 'turbo'))} ms`],
        ['딜레이 제거 코드를 알아보고 바로 다음 바퀴로 넘긴다', ok, '생성된 코드에서 그 블록이 <code>continue</code> 한 줄이 됨({fig:codegen})'],
        ['색깔 효과의 색 값이 1 정도 다를 수 있다', pr, 'PR 본문과 소스의 설명에 적혀 있음'],
    ], 'check') });
    p('PR 본문에는 원 글에 없는 내용도 있습니다. 리뷰어 세 명이 여덟 가지를 지적했고(채점 블록이 있는 작품, 함수 안에서 반복 중단하기, 하드웨어 블록의 값, 재귀 깊이 등) 모두 고친 뒤에 합쳐졌습니다. 그리고 커밋 기록에는 이 코드를 AI(Claude)와 함께 썼다고 표시되어 있습니다.');

    // ---------- 2 ----------
    h2('2. 12월에 무슨 일이 있었나');
    p('#3160은 혼자 나온 PR이 아닙니다. 같은 개발자가 12월 4일부터 2주 동안 올린 다섯 개 가운데 마지막입니다.');
    fig({ key: 'timeline', name: '12월의 PR 다섯 개', title: '2주 동안 합쳐진 성능 PR 다섯 개', sub: '막대는 PR이 열린 날부터 합쳐진 날까지. 날짜는 한국 시간',
        body: prTimeline({ start: '2026-11-21T15:00:00Z', end: '2026-12-20T15:00:00Z', label: '11월 23일 릴리스 뒤 12월에 합쳐진 다섯 PR의 기간',
            prs: PRS.map((d, i) => ({ ...d, side: i === 0 ? 'right' : 'left', title: d.title, note: `+${d.add.toLocaleString('en-US')} / −${d.del.toLocaleString('en-US')}줄 · ${d.note}` })),
            marks: [{ at: '2026-11-23T09:44:57Z', label: `11/23 릴리스 ${SITE.servedBuild}` }, { at: '2026-11-27T06:31:47Z', label: '11/27 사이트에 올라감', dy: 14 }, { at: '2026-12-18T08:24:48Z', label: '12/18 합쳐짐', anchor: 'end' }] }),
        note: '지금 사이트의 엔진은 맨 왼쪽 선(11월 23일)의 것입니다. 그 뒤의 다섯 개는 모두 개발 브랜치에만 있습니다.' });
    p('엔트리 개발팀은 개발 브랜치에 PR이 합쳐질 때마다 그 시점의 엔진을 빌드해서 npm에 "dev"라는 꼬리표로 올립니다. 그래서 PR이 하나 합쳐진 직후의 엔진을 각각 받아 같은 측정을 돌릴 수 있었습니다. 어느 PR이 무엇을 줄였는지가 이렇게 나옵니다.');
    const stageCols = [{ label: '지금', sub: '11/23 릴리스', c: R }, { label: '#3147 뒤', sub: '12/4', c: 'npm-dev.2' }, { label: '#3149 뒤', sub: '12/14', c: 'npm-dev.6' }, { label: '#3153 뒤', sub: '12/15', c: 'npm-dev.9' }, { label: '#3156 뒤', sub: '12/16', c: 'npm-dev.10' }, { label: '#3160 뒤', sub: '12/18', c: T }];
    const stageRows = [['지역 변수를 1로 정하기', 'local = 1'], ['소수 곱셈', 'local = c x d (decimal)'], ['만일 a > b 라면', 'if a > b then local = 1'], ['전역 변수 정하기', 'global x = 1 (hidden)', '숨긴 변수'], ['리스트 항목 바꾸기', 'replace item, shown list', '보이는 리스트'], ['한 줄짜리 함수 부르기', 'call a one-line function'], ['벽에 닿았는가', 'local = touching wall (at the edge)', '벽에 걸쳐 있을 때']];
    fig({ key: 'stages', name: 'PR마다 줄어든 시간', title: '블록 한 개에 드는 시간이 PR마다 어떻게 줄었나', sub: '단위 µs. 막대 길이는 그 줄의 가장 큰 값에 대한 비율. 굵은 숫자는 바로 앞보다 1.5배 넘게 줄어든 칸',
        body: stageTable({ cols: stageCols, rows: stageRows.map(([label, key, sub]) => ({ label, sub, values: stageCols.map(c => B3[c.c][key]) })), unit: 'µs', label: '블록 일곱 가지의 시간을 여섯 시점의 엔진에서 잰 표' }),
        table: { head: ['블록', ...stageCols.map(c => `${c.label} (${c.sub})`)], rows: stageRows.map(([label, key, sub]) => [label + (sub ? ` (${sub})` : ''), ...stageCols.map(c => fmt(B3[c.c][key]))]) },
        note: '#3149는 큰 작품을 여는 시간을 줄인 PR이라 블록 실행 시간에는 영향이 없습니다. 닿기 판정을 손본 #3156의 효과는 제 컴퓨터에서는 보이지 않았습니다(4.3장).' });
    p(`읽는 법은 이렇습니다. #3147은 엔진 파일을 쪼갠 PR인데 블록도 10%쯤 빨라졌습니다. #3153에서 계산 블록이 절반으로 줄었고, 전역 변수 정하기가 ${u('global x = 1 (hidden)', 'npm-dev.6')} µs에서 ${u('global x = 1 (hidden)', 'npm-dev.9')} µs로 떨어졌습니다. 나머지 대부분은 #3160의 몫입니다.`,
        '전역 변수 정하기가 왜 비쌌는지도 #3153의 코드에 적혀 있습니다. 지금 엔진은 변수의 값이 바뀔 때마다 그 변수의 표시창 크기를 다시 재는데(글자 폭 측정), 숨겨 놓은 변수도 똑같이 잽니다. #3153은 같은 틱 안에서는 잰 값을 다시 쓰게 했고, #3160은 표시창 갱신 자체를 프레임에 한 번으로 모았습니다. 값은 예전처럼 블록이 실행되는 순간에 바뀝니다.');

    // ---------- 3 ----------
    h2('3. 새 엔진은 무엇을 하나');
    p('지금 엔진은 블록을 하나 실행할 때마다 그 블록을 위한 작은 객체를 만들고, 칸에 끼워진 값 블록을 하나씩 찾아가 계산하고, 숫자는 오차를 없애려고 큰 수 계산 라이브러리(BigNumber)로 계산합니다. 블록이 하는 일보다 블록을 실행하려고 준비하는 일이 훨씬 큽니다.',
        '새 엔진은 두 겹입니다. #3153의 "값 블록 컴파일러"는 칸에 끼워진 계산, 비교, 변수 읽기를 자바스크립트 식 하나로 바꿉니다. #3160의 "스크립트 컴파일러"는 시작 블록부터 끝까지 스크립트 전체를 자바스크립트 함수 하나로 바꿉니다. 번역은 그 스크립트가 처음 실행될 때 한 번만 합니다.');
    fig({ key: 'codegen', name: '블록이 자바스크립트로', title: '블록 스크립트 하나와 새 엔진이 그것으로 만든 함수', sub: '오른쪽은 실제로 생성된 코드에서 오류 처리 부분을 걷어 내고 설명을 단 것',
        body: `<div class="codegen"><div class="blk"><img alt="시작하기 버튼을 클릭했을 때, 100번 반복하기, n을 n+1로 정하기, 만일 n이 50보다 크면 x를 n 위치로 이동하기, 끝에 딜레이 제거 블록" src="${img('blk1.png')}"></div>
<pre class="code">function* (x, e) {   <span class="c">// x: 실행기, e: 오브젝트</span>
  <span class="c">// 100번 반복하기</span>
  c1 = R.rep("100");
  L2: for (; c1 &gt; 0; c1--) {
    <span class="c">// n을 (n + 1)로 정하기</span>
    R.setv(v0, R.add(v0.getValue(), "1"));
    <span class="c">// 만일 n &gt; 50 이라면</span>
    if (R.tb(R.cgt(v0.getValue(), "50"))) {
      <span class="c">// 이동하기: 원래 블록의 함수를 부른다</span>
      s4 = new R.Scope(N[4], x);
      s4.values = [v0.getValue()];
      F[0].call(s4, e, s4);
    }
    <span class="c">// 딜레이 제거 블록</span>
    <b>continue L2;</b>
    <span class="c">// 바퀴 끝의 쉼: 위 줄이 없을 때만 온다</span>
    x.isLooped = true;
    if (--R.q.n &lt;= 0) <b>yield;</b>
  }
}</pre></div>`,
        note: '변수 n은 처음 한 번만 찾아서 v0에 기억합니다. 변수가 300개여도 느려지지 않는 이유입니다. 더하기(R.add)와 비교(R.cgt)는 결과가 지금 엔진과 같다고 보장될 때만 빠른 길로 계산합니다.' });
    p('이 코드에서 볼 것은 세 가지입니다.',
        '**쉬는 지점은 yield입니다.** 번역된 함수는 중간에 멈췄다가 이어서 실행할 수 있는 함수(제너레이터)입니다. 반복의 바퀴 끝, 기다리기 블록, 빈 칸처럼 지금 엔진이 다음 프레임으로 넘기는 자리마다 yield가 들어갑니다. 그래서 프레임이 넘어가는 자리가 지금과 똑같습니다.',
        '**딜레이 제거 코드는 continue입니다.** 반복 끝에 넣는 "<다음 반복으로> 이(가) 아니다 이(가) 될 때까지 기다리기"를 컴파일러가 모양으로 알아보고 `continue` 한 줄로 바꿉니다. 바퀴 끝의 yield를 건너뛰니 쉬지 않고 다음 바퀴가 돕니다. 지금 엔진에서 이 블록이 하는 일과 결과가 같습니다.',
        '**직접 계산되는 블록과 그렇지 않은 블록이 있습니다.** 숫자와 글자, 변수와 리스트 읽고 쓰기, 사칙연산, 비교, 그리고/또는/아니다, 제곱과 루트 같은 수학 함수, 몫과 나머지, 글자 합치기, 함수의 지역 변수는 자바스크립트로 바로 계산됩니다. 이동하기, 모양 바꾸기, 닿았는가, 말하기 같은 나머지 블록은 번역된 함수 안에서 원래 블록의 코드를 그대로 부릅니다. 뒤의 것은 블록을 실행하려는 준비가 줄어든 만큼만 빨라집니다.');
    const idleFirst = idle.map(w => first(w, 'b') - first(w, 'a'));
    p(`번역에는 시간이 듭니다. 작품 ${cover.length}개의 스크립트 ${n0(scriptsAll)}개에 대해 코드를 만드는 시간만 재면 스크립트 하나에 평균 ${fmt(genMs / scriptsAll)} ms였습니다. 실제로는 첫 프레임에서 드러납니다. 시작하자마자 하는 일이 거의 없는 작품 ${idle.length}개에서 첫 프레임이 지금 엔진보다 ${Math.round(Math.min(...idleFirst))}~${Math.round(Math.max(...idleFirst))} ms 길었습니다. 한 번만 드는 값이라 계산이 많은 작품에서는 금방 되찾습니다.`);

    // ---------- 4 ----------
    h2('4. 직접 잰 속도');
    h3('4.1 블록 한 개의 값');
    p('같은 블록 20개를 이어 붙여 딜레이 제거 반복 안에서 1만 바퀴 돌리고, 빈 반복의 시간을 뺀 다음 블록 수로 나눴습니다. 일곱 번 재서 가장 작은 값을 썼습니다. 두 엔진 모두 같은 편집기 화면에서 엔진 파일만 바꿔 끼웠습니다.');
    const groups = STATEMENTS.map(g => ({ title: g.group, rows: g.rows.map(([label, key, div = 1]) => ({ label, now: stmt(key, R, div), next: stmt(key, T, div) })) }));
    fig({ key: 'statements', name: '블록 한 개의 값', title: '블록 한 개에 드는 시간: 지금 엔진과 새 엔진', sub: '가로축은 한 칸에 10배씩 커지는 눈금입니다. 점이 왼쪽에 있을수록 빠릅니다', legend: legend2,
        // one plot a group on the same axis, so that the printed page can break between them
        tall: true,
        body: groups.map((g, i) => dumbbell({ groups: [g], domain: [0.005, 200], unit: 'µs', label: ["값을 읽고 계산하는 블록의 실행 시간을 두 엔진에서 잰 값","변수와 리스트에 쓰는 블록의 실행 시간을 두 엔진에서 잰 값","함수 호출의 실행 시간을 두 엔진에서 잰 값","오브젝트 블록의 실행 시간을 두 엔진에서 잰 값"][i] })).join(''),
        table: { head: ['블록', '지금 엔진 (µs)', '새 엔진 (µs)', '배수'], rows: groups.flatMap(g => g.rows.map(r => [r.label, fmt(r.now), fmt(r.next), times(r.now / r.next)])) },
        note: `빈 반복 한 바퀴는 지금 엔진에서 ${u('empty loop turn')} µs이고 새 엔진에서는 잴 수 없을 만큼 작았습니다(시계의 눈금보다 작음). 이 측정은 그래픽 카드를 쓰지 않는 화면 없는 크롬에서 했습니다.` });
    p(`위쪽 두 묶음이 크게 벌어져 있습니다. 변수에 값을 넣거나 간단한 계산을 하는 블록 하나가 지금은 1~3 µs인데 새 엔진에서는 0.01~0.1 µs입니다. 가장 많이 줄어든 것은 보이는 변수에 값을 넣는 블록(${times(x('global xv = 1 (shown)'))})과 보이는 리스트의 항목을 바꾸는 블록(${times(x('replace item, shown list'))})입니다. 표시창을 블록마다 고치던 일이 프레임에 한 번으로 바뀐 덕입니다.`,
        `소수 계산은 정수 계산보다 덜 줄어듭니다(정수 덧셈 ${times(x('local = a + b (whole)'))}, 소수 덧셈 ${times(x('local = c + d (decimal)'))}). 엔트리는 0.1 + 0.2가 0.3이 되도록 소수를 특별하게 계산하는데, 새 엔진도 그 결과를 한 자리도 다르지 않게 내야 해서 소수에는 확인 절차가 더 붙습니다.`,
        `아래쪽 묶음은 거의 붙어 있습니다. 이동하기, 크기 정하기 같은 블록은 원래 블록의 코드를 그대로 부르기 때문에 ${times(x('set size'))}~${times(x('turn to (direction)'))} 빨라지는 데 그칩니다.`);

    h3('4.2 실제 작품');
    p(`3D 렌더러, 물리 시뮬레이션, 게임 같은 엔트리 작품 ${works.length}개를 두 엔진에서 처음 150프레임씩 돌렸습니다. 시계를 프레임에 묶어서(프레임 하나에 정확히 1/60초가 흐름) 두 엔진이 똑같은 프레임을 돌게 하고, 무작위 수도 같은 순서로 나오게 했습니다. 그런 다음 프레임마다 블록 실행에 든 시간을 재고, 마지막 프레임 뒤의 모든 변수와 리스트 값, 오브젝트의 위치와 방향과 크기를 견줬습니다.`);
    fig({ key: 'works', name: '실제 작품', title: '실제 작품에서 프레임 하나의 블록 실행 시간', sub: '프레임들의 가운데 값. 가로축은 한 칸에 10배씩 커지는 눈금. 화면을 그리는 시간은 들어 있지 않습니다', legend: legend2,
        body: dumbbell({ groups: [{ rows: busy.map(w => ({ label: w.name + (w.frames !== 150 ? ` (${w.frames}프레임)` : ''), now: w.a.medianMs, next: w.b.medianMs })) }], domain: [0.1, 8000], unit: 'ms', labelW: 262, ref: { v: 16.7, label: '초당 60프레임의 한계 16.7 ms' }, label: '작품별 프레임 하나의 블록 실행 시간을 두 엔진에서 잰 값' }),
        table: { head: ['작품', '프레임', '지금: 전체 (ms)', '새: 전체 (ms)', '배수', '지금: 프레임 가운데 값', '새: 프레임 가운데 값', '값 비교', '번역된 스크립트'],
            rows: measured.map(w => [w.name, String(w.frames), fmt(w.a.totalMs), fmt(w.b.totalMs), times(w.a.totalMs / w.b.totalMs), fmt(w.a.medianMs), fmt(w.b.medianMs), w.same ? `같음 (${n0(w.values || 0)}개)` : '다름', w.cover ? `${w.cover.compiled}/${w.cover.scripts}` : '']) },
        note: `보통 프레임에 블록 실행이 1 ms 넘게 드는 작품 ${busy.length}개만 그렸습니다. 나머지 ${measured.length - busy.length}개는 시작한 뒤 입력을 기다리는 작품입니다. 레이트레이서는 지금 엔진이 150프레임을 7분 안에 끝내지 못해서 20프레임만 돌렸습니다. 시계의 눈금이 0.1 ms라서 1 ms 아래의 값과 그 배수는 어림값입니다.` });
    p(`지금 엔진에서 프레임 하나가 16.7 ms를 넘는 작품이 ${over.length}개였고, 그 가운데 ${under.length}개(${under.map(short).join(', ')})가 새 엔진에서 16.7 ms 아래로 내려옵니다. 블록 실행만 보면 초당 60프레임이 가능해진다는 뜻입니다. 나머지 ${over.length - under.length}개(${over.filter(w => !under.includes(w)).map(short).join(', ')})는 크게 줄지만 여전히 한계를 넘습니다.`,
        `배수는 ${times(Math.min(...meds))}에서 ${times(Math.max(...meds))}까지 작품마다 다릅니다. 계산만 하는 작품일수록 많이 줄고, 붓으로 선을 긋거나 값을 돌려주는 함수를 많이 쓰는 작품일수록 적게 줍니다. 붓 블록은 원래 코드를 그대로 부르고, 값을 돌려주는 함수가 있는 스크립트는 번역되지 않기 때문입니다(6장).`,
        `결과 비교에서는 ${measured.length}개 가운데 ${sameN}개가 모든 값이 같았습니다. 견준 값은 모두 ${n0(valuesN)}개입니다. PR 제목의 "실행 순서는 그대로"가 이 작품들에서는 그대로 지켜졌습니다.`);

    h3('4.3 그림을 다루는 부분');
    p('닿기 판정, 색깔 효과, 도장은 그래픽 카드를 쓰는 브라우저에서 재야 뜻이 있어서, 그래픽 카드(RTX 4070, 윈도우)를 쓰는 크롬으로 따로 쟀습니다.');
    const g4 = (c, k) => B4[`${c}.gpu`].us[k];
    const d4 = (c) => B4[`${c}.gpu`].drawMs.stamps;
    const cfgs3 = [R, 'npm-dev.10', T];
    const colKinds = [['soft circle', '원'], ['square', '꽉 찬 네모'], ['ring and cross', '고리와 십자']];
    const colPlaces = [['overlap almost fully', '거의 다 겹침'], ['overlap by half', '반쯤 겹침'], ['overlap by a sliver', '가장자리만 스침'], ['boxes overlap, corner to corner', '대각선으로 비껴 모서리만 겹침']];
    const col = (kind, place) => COL.develop[`${kind} | ${place}`];
    const colCell = (kind, place) => { const r = col(kind, place); return `${Math.round(r.original[0])} → ${Math.round(r.engine[0])}${r.fellBack ? ' *' : ''}`; };
    fig({ key: 'drawing', name: '그림을 다루는 부분', title: '닿기, 색깔 효과, 도장: 그래픽 카드를 쓰는 크롬에서', sub: '위: 가운데 칸은 닿기를 손본 #3156까지만 들어간 엔진. 아래: 닿기 판정 한 번의 시간(µs), 원래 방식 → 새 방식',
        body: tbl(['측정', '지금 엔진', '#3156 뒤', '새 엔진'], [
            ['벽에 닿았는가, 벽에 걸쳐 있을 때 한 번', ...cfgs3.map(c => `${fmt(g4(c, 'touching wall (at the edge)'))} µs`)],
            ['오브젝트에 닿았는가, 반쯤 겹쳐 있을 때 한 번', ...cfgs3.map(c => `${fmt(g4(c, 'touching object (overlapping)'))} µs`)],
            ['복제본 30개가 프레임마다 닿기를 물을 때, 프레임당 블록 시간', ...cfgs3.map(c => `${B6[c].touching.blocks.median.toFixed(1)} ms`)],
            ['복제본 30개가 프레임마다 색깔 효과를 바꿀 때, 프레임당 블록 시간', ...cfgs3.map(c => `${B6[c].effect.blocks.median.toFixed(1)} ms`)],
            ['도장 1,500개가 찍힌 화면을 한 번 그리는 시간', ...cfgs3.map(c => `${d4(c).toFixed(1)} ms`)],
        ], 'num4')
            + tbl(['두 그림이 놓인 모양', ...colKinds.map(([, ko]) => ko)], colPlaces.map(([place, ko]) => [ko, ...colKinds.map(([kind]) => colCell(kind, place))]), 'num4'),
        note: '시험에 쓴 그림은 모두 96픽셀 크기입니다. 원은 가장자리가 흐린 그림, 고리와 십자는 구멍이 있는 그림입니다. * 표는 새 방식이 판정을 내리지 못해서 원래 방식까지 실행한 경우입니다. 닿았는지의 답은 모든 칸에서 두 방식이 같았습니다.' });
    p(`도장은 분명히 빨라집니다. 도장이 쌓인 화면을 그리는 시간이 ${d4(R).toFixed(1)} ms에서 ${d4(T).toFixed(1)} ms로 줄었습니다. 벽 닿기도 ${times(g4(R, 'touching wall (at the edge)') / g4(T, 'touching wall (at the edge)'))} 빨라졌습니다.`,
        `오브젝트끼리의 닿기는 놓인 모양에 따라 달랐습니다. 새 엔진은 그림마다 투명한 부분의 지도를 만들어 두고 그것으로 판정하는데, 꽉 찬 그림이거나 많이 겹쳐 있으면 원래 방식보다 1.5~4배 빠르고(복제본 30개 시험이 ${B6[R].touching.blocks.median.toFixed(1)} ms → ${B6[T].touching.blocks.median.toFixed(1)} ms로 준 것도 이 경우입니다), 투명한 부분이 있는 그림이 반쯤 겹치거나 가장자리만 스치면 오히려 1.3~4배 느렸습니다. 스친 경우에는 지도로 판정을 못 내려서 원래 방식까지 한 번 더 하기 때문입니다.`,
        `색깔 효과는 새 방식(그래픽 카드에서 계산)이 실제로 쓰이는 것을 확인했지만 시간은 차이가 없었습니다. 닿기를 손본 #3156도 앞뒤 차이가 없었습니다(${fmt(g4(R, 'touching object (overlapping)'))} → ${fmt(g4('npm-dev.10', 'touching object (overlapping)'))} µs). #3156의 PR에는 맥의 크롬에서 복제본 30개 기준 7.7 ms → 1.9 ms로 줄었다고 적혀 있고, 윈도우에서는 재 보지 못했다고도 적혀 있습니다. 이 두 가지는 그래픽 카드에서 픽셀을 읽어 오는 일이 느린 환경을 위한 개선인데, 제 컴퓨터에서는 원래 방식도 한 번에 0.1 ms 안팎으로 끝나서 줄어들 것이 많지 않았습니다. 컴퓨터와 브라우저에 따라 결과가 크게 다를 수 있는 부분입니다.`);

    // ---------- 5 ----------
    h2('5. 그대로인 것');
    p('PR 제목의 "실행 순서는 그대로"가 무슨 뜻인지 숫자로 확인했습니다. 엔트리 작품을 만드는 사람들이 버릇처럼 기대고 있는 동작들입니다.');
    const same = (a, b) => (Math.abs(a - b) / a < 0.02 ? { cls: 'v ok', html: '같음' } : { cls: 'v', html: '' });
    const quirkRows = [['반복하기 한 바퀴 (몸체에 블록 한 개)', 'E1 plain', 'ms'], ['함수 안에서 빈 "아니면"으로 들어감', 'E2 empty else, taken', 'ms'], ['함수 안에서 빈 함수를 부름', 'E2 empty function call', 'ms'], ['함수 안에서 0초 기다리기', 'E2 wait 0 seconds', 'ms']];
    const numRows = [['0.5에 0.00000012만큼 더하기', 'E5 0.5 change by 0.00000012'], ['0.5에 (0.00000012 × 1)만큼 더하기', 'E5 0.5 change by (0.00000012 x 1)'], ['0.1 + 0.2', 'E5 0.1 + 0.2'], ['0.000000000000001 ÷ 7', 'E5 1e-15 / 7'], ['1 ÷ 300000000000000000000', 'E5 1 / 3e20']];
    const lit = (v) => (typeof v === 'string' ? `"${v}"` : String(v));
    fig({ key: 'same', name: '그대로인 것', title: '새 엔진에서도 바뀌지 않는 동작', sub: '위는 걸린 시간, 아래는 계산 결과. 따옴표가 있으면 글자, 없으면 숫자',
        body: tbl(['동작', '지금 엔진', '새 엔진', ''], quirkRows.map(([label, key, unit]) => [label, `${fmt(q(key))} ${unit}`, `${fmt(q(key, 'turbo'))} ${unit}`, same(q(key), q(key, 'turbo'))]), 'num3')
            + tbl(['계산', '지금 엔진', '새 엔진', '실험 옵션을 켠 새 엔진'], numRows.map(([label, key]) => [label, `<code>${lit(q(key))}</code>`, `<code>${lit(q(key, 'turbo'))}</code>`, { cls: lit(q(key, 'fastmath')) === lit(q(key)) ? '' : 'bad', html: `<code>${lit(q(key, 'fastmath'))}</code>` }]), 'num3'),
        note: '맨 오른쪽 칸은 기본으로는 쓰이지 않는 실험 옵션(turboFastMath)을 일부러 켰을 때입니다. 계산 결과가 달라지는 것이 보입니다. 이 옵션을 기본으로 켜 두지 않은 이유입니다.' });
    ul([
        '**반복은 여전히 한 바퀴에 16 ms를 쉽니다.** 1000바퀴짜리 반복은 새 엔진에서도 16초가 걸립니다. 한 프레임에 많은 일을 시키려면 지금처럼 딜레이 제거 코드를 넣어야 합니다.',
        '**숨은 쉼표도 그대로입니다.** 함수 안에서 빈 "아니면"으로 들어가거나, 빈 함수를 부르거나, 0초를 기다리면 지금처럼 한 프레임을 넘깁니다. 이것에 기대어 박자를 맞춘 작품도, 모르고 느려진 작품도 그대로 돌아갑니다.',
        '**숫자의 반올림도 그대로입니다.** "만큼 더하기"가 결과를 글자로 바꾸는 것, 아주 작은 수가 0이 되는 것까지 같습니다.',
        '**스크립트가 실행되는 순서도 그대로입니다.** 오브젝트 순서, 스크립트 순서, 신호를 받은 스크립트가 끼어드는 자리가 바뀌지 않습니다.',
    ]);

    // ---------- 6 ----------
    h2('6. 번역되지 않는 스크립트');
    p('컴파일러는 결과가 달라질 수 있다고 판단한 스크립트를 번역하지 않고 지금의 방식으로 돌립니다. 스크립트 단위로 정해지므로, 한 작품 안에서 어떤 스크립트는 번역되고 어떤 스크립트는 안 됩니다. 번역되지 않은 스크립트가 있어도 작품은 똑같이 돌아갑니다. 그 스크립트만 느립니다.');
    h3('6.1 값을 돌려주는 함수');
    p('가장 흔한 경우이고, 원 글에도 PR의 요약에도 나오지 않는 내용입니다. **값을 돌려주는 함수(결괏값이 있는 함수)를 계산 칸이나 조건 칸에 끼워 쓰면, 그 블록이 들어 있는 스크립트 전체가 번역되지 않습니다.** 엔트리 안에서 이 블록은 실행기의 흐름을 직접 건드리는 방식으로 만들어져 있어서, 컴파일러가 손대지 않고 넘깁니다.',
        `4.2장의 작품 ${cover.length}개에 물어보니 스크립트 ${n0(scriptsAll)}개 가운데 ${n0(scriptsOk)}개(${(scriptsOk / scriptsAll * 100).toFixed(0)}%)가 번역되고, 번역되지 않는 ${n0(scriptsAll - scriptsOk)}개 가운데 ${n0(valueFnScripts)}개가 이 이유였습니다. 가장 많이 걸린 작품은 ${short(vfMost)}로, 스크립트 ${n0(vfMost.cover.scripts)}개 가운데 ${n0(vfMost.cover.reasons[VF])}개입니다. 값을 돌려주는 함수를 즐겨 쓰는 작품일수록 새 엔진의 덕을 덜 봅니다.`);
    const vfRows = [
        ['a + b, 보통 스크립트에서', 'local = a + b'],
        ['a + b, 값을 돌려주는 함수를 한 번 부르는 스크립트에서', 'local = a + b, script has a value-function call'],
        ['값을 돌려주는 함수 한 번 부르기', 'local = value function (k)'],
        ['보통 함수를 부르고 결과를 전역 변수로 받기', 'ordinary function (k), result in a global'],
    ];
    fig({ key: 'valuefn', name: '값을 돌려주는 함수', title: '값을 돌려주는 함수가 있으면 스크립트 전체가 느린 길로 간다', sub: '블록 한 개의 시간. 가로축은 한 칸에 10배씩 커지는 눈금', legend: legend2,
        body: dumbbell({ groups: [{ rows: vfRows.map(([label, key]) => ({ label, now: b5(key, R), next: b5(key, T) })) }], domain: [0.02, 20], unit: 'µs', labelW: 372, label: '값을 돌려주는 함수가 있는 스크립트와 없는 스크립트의 블록 시간' }),
        table: { head: ['측정', '지금 엔진 (µs)', '새 엔진 (µs)'], rows: vfRows.map(([label, key]) => [label, fmt(b5(key, R)), fmt(b5(key, T))]) },
        note: `둘째 줄의 스크립트에서 값을 돌려주는 함수는 반복이 끝난 뒤에 한 번만 불립니다. 그런데도 반복 안의 덧셈이 새 엔진에서 ${fmt(b5('local = a + b', T))} µs가 아니라 ${fmt(b5('local = a + b, script has a value-function call', T))} µs가 듭니다. ${times(b5('local = a + b, script has a value-function call', T) / b5('local = a + b', T))} 차이입니다.` });
    p(`지금 엔진에서는 값을 돌려주는 함수가 더 싼 방법입니다(${fmt(b5('local = value function (k)', R))} µs, 보통 함수에 전역 변수를 쓰면 ${fmt(b5('ordinary function (k), result in a global', R))} µs). 새 엔진에서는 거꾸로입니다. 보통 함수는 ${fmt(b5('ordinary function (k), result in a global', T))} µs, 값을 돌려주는 함수는 ${fmt(b5('local = value function (k)', T))} µs이고, 그것을 부른 스크립트의 다른 블록까지 느려집니다.`,
        '그래서 새 엔진이 들어온 뒤에는, 가장 안쪽 반복이 들어 있는 스크립트에서 값을 돌려주는 함수를 부르지 않는 것이 가장 효과가 큰 요령이 됩니다. 결과를 변수에 남기는 보통 함수로 바꾸면 됩니다. 다만 지금 엔진에서는 손해라서 서둘러 바꿀 일은 아닙니다. 이 부분은 사이트에 들어오기 전에 개선될 수도 있습니다.');
    h3('6.2 그 밖의 경우');
    ul([
        '블록이 4,000개를 넘는 스크립트 (스크립트 하나 기준)',
        '반복의 마지막 블록이 결과가 나중에 올 수 있는 블록인 경우',
        '조건이나 반복 횟수 칸에 결과가 나중에 오는 블록(인공지능, 확장 블록 등)이 들어 있는 경우',
        '인공지능 모델 학습 블록이 들어 있는 스크립트',
        '함수 안에서, 반복 밖에 있는 "반복 중단하기"나 "다음 반복으로"',
        '반복 밖에 놓인 딜레이 제거 블록',
        '과제 채점 블록이 있는 작품, 블록 실행을 지켜보는 도구가 붙어 있을 때',
        '번역된 스크립트 안에서 함수 호출이 64단보다 깊어지면 그 아래는 지금의 방식으로',
    ]);
    const reasonKo = { 'too many blocks': '블록 4,000개 초과', 'async block at loop end': '반복의 마지막 블록이 나중에 결과가 오는 블록', 'immediate continue outside loop': '반복 밖의 딜레이 제거 블록' };
    const others = Object.entries(reasons).filter(([r]) => r !== VF).sort((m, n) => n[1] - m[1]).map(([r, n]) => `${reasonKo[r] || r} ${n}개`).join(', ');
    p(`4.2장의 작품들에서 값을 돌려주는 함수 말고 걸린 것은 ${others}였습니다. 왜 번역되지 않았는지는 개발자 도구에서 \`Entry.turboDebug = console.log\`를 넣어 두면 볼 수 있습니다.`);

    // ---------- 7 ----------
    h2('7. 덜 빨라지는 것과 새로 눈에 띄는 것');
    const recur20 = stmt('recursion, 20 deep (per call)', T, 20), recur500 = stmt('recursion, 500 deep (per call)', T, 500);
    ul([
        `**리스트에 포함되어 있는가.** 항목 4,000개짜리 리스트에서 ${u('local = list contains (absent, 4000)')} µs → ${u('local = list contains (absent, 4000)', T)} µs로 그대로입니다. 처음부터 끝까지 하나씩 견주는 블록이라 엔진이 바뀌어도 리스트 길이만큼 걸립니다. 긴 리스트에서 자주 찾는다면 지금처럼 번호를 써서 바로 꺼내는 구조가 낫습니다.`,
        `**깊은 재귀.** 20단 재귀는 한 단에 ${u('recursion, 20 deep (per call)', R, 20)} µs → ${fmt(recur20)} µs로 ${times(stmt('recursion, 20 deep (per call)', R, 20) / recur20)} 빨라지지만, 500단 재귀는 한 단에 ${u('recursion, 500 deep (per call)', R, 500)} µs → ${fmt(recur500)} µs로 ${times(stmt('recursion, 500 deep (per call)', R, 500) / recur500)}에 그칩니다. 64단보다 깊은 곳은 번역된 코드가 아니라 지금의 방식으로 돌기 때문입니다.`,
        `**함수 호출.** 한 줄짜리 함수를 부르는 값이 ${u('call a one-line function')} µs → ${u('call a one-line function', T)} µs입니다. ${times(x('call a one-line function'))} 빨라졌지만, 새 엔진에서는 변수에 값을 넣는 블록 ${Math.round(stmt('call a one-line function', T) / stmt('local = 1', T))}개 값입니다. 아주 짧은 일을 함수로 빼서 수만 번 부르면 함수 호출이 대부분의 시간을 차지하게 됩니다.`,
        `**"만큼 더하기".** 지금은 "정하기"(${u('global x = 1 (hidden)')} µs)와 "만큼 더하기"(${u('change x by 1')} µs)가 비슷한 값입니다. 새 엔진에서는 "정하기"가 ${u('global x = 1 (hidden)', T)} µs, "만큼 더하기"가 ${u('change x by 1', T)} µs로 ${Math.round(stmt('change x by 1', T) / stmt('global x = 1 (hidden)', T))}배 차이가 납니다. "만큼 더하기"는 결과를 반올림해서 글자로 바꾸는 일을 그대로 해야 하기 때문입니다. 새 엔진의 가장 안쪽 반복에서는 "변수를 (변수 + 1)로 정하기"가 더 쌉니다.`,
        '**화면 그리기.** 이 글의 숫자는 4.3장을 빼면 모두 블록 실행 시간입니다. 붓으로 선을 수천 개 긋거나 복제본을 수백 개 띄우는 작품은 그리는 시간이 따로 들고, 그 부분은 도장 합치기를 빼면 이번에 바뀌지 않았습니다.',
    ]);

    // ---------- 8 ----------
    h2('8. 최적화 상식은 어떻게 바뀌나');
    p('지금 엔진에서 통하던 요령이 새 엔진에서도 통하는지 정리했습니다. "지금"의 값도 이번에 다시 잰 것입니다.');
    const keep = { cls: 'v ok', html: '그대로 필요' }, gone = { cls: 'v', html: '효과 없어짐' }, flip = { cls: 'v bad', html: '뒤집힘' };
    fig({ key: 'tips', name: '최적화 상식 전과 후', title: '최적화 요령의 전과 후', tall: true, body: tbl(['요령', '지금 엔진', '새 엔진', ''], [
        ['반복 끝에 딜레이 제거 코드를 넣는다', `한 바퀴 ${fmt(q('E1 plain'))} ms → ${fmt(q('E1 trick') * 1000)} µs`, `한 바퀴 ${fmt(q('E1 plain', 'turbo'))} ms → ${fmt(q('E1 trick', 'turbo') * 1000)} µs`, keep],
        ['함수 안에 빈 "아니면", 빈 함수, 0초 기다리기를 두지 않는다', '한 번에 16 ms', '한 번에 16 ms', keep],
        ['계산을 값을 돌려주는 함수로 묶는다', `값 함수 ${fmt(b5('local = value function (k)', R))} µs, 보통 함수와 전역 변수 ${fmt(b5('ordinary function (k), result in a global', R))} µs`, `값 함수 ${fmt(b5('local = value function (k)', T))} µs에 부른 스크립트가 번역되지 않음. 보통 함수와 전역 변수 ${fmt(b5('ordinary function (k), result in a global', T))} µs`, flip],
        ['가장 안쪽 반복에서는 전역 변수 대신 함수의 지역 변수를 쓴다', `전역 ${u('global x = 1 (hidden)')} µs, 지역 ${u('local = 1')} µs`, `전역 ${u('global x = 1 (hidden)', T)} µs, 지역 ${u('local = 1', T)} µs`, gone],
        ['자주 쓰는 변수를 변수 목록의 앞쪽에 둔다, 변수 수를 줄인다', `첫 변수 ${u('local = global (first)')} µs, 300번째 ${u('local = global (last of 300)')} µs`, `${u('local = global (first)', T)} µs, ${u('local = global (last of 300)', T)} µs`, gone],
        ['계산하는 동안 변수와 리스트 표시창을 숨긴다', `보이는 리스트 항목 바꾸기 ${u('replace item, shown list')} µs, 숨기면 ${u('replace item, hidden list')} µs`, `${u('replace item, shown list', T)} µs, ${u('replace item, hidden list', T)} µs`, gone],
        ['소수 계산을 줄이고 정수로 계산한다', `정수 덧셈 ${u('local = a + b (whole)')} µs, 소수 ${u('local = c + d (decimal)')} µs`, `정수 ${u('local = a + b (whole)', T)} µs, 소수 ${u('local = c + d (decimal)', T)} µs`, { cls: 'v', html: '차이가 더 커짐' }],
        ['짧은 함수를 부르지 말고 그 자리에 풀어 쓴다', `호출 ${u('call a one-line function')} µs (정하기 ${Math.round(stmt('call a one-line function', R) / stmt('local = 1', R))}개 값)`, `호출 ${u('call a one-line function', T)} µs (정하기 ${Math.round(stmt('call a one-line function', T) / stmt('local = 1', T))}개 값)`, { cls: 'v', html: '더 중요해짐' }],
        ['긴 리스트에서 "포함되어 있는가"로 찾지 않는다', `4,000개에 ${u('local = list contains (absent, 4000)')} µs`, `${u('local = list contains (absent, 4000)', T)} µs`, keep],
        ['겹친 오브젝트의 닿기 판정을 아낀다', `반쯤 겹친 원 ${fmt(g4(R, 'touching object (overlapping)'))} µs`, `${fmt(g4(T, 'touching object (overlapping)'))} µs`, keep],
    ], 'tips') });
    p('정리하면, 프레임을 넘기는 자리에 관한 요령은 모두 그대로 필요하고, 블록 값의 차이에서 나온 요령은 대부분 의미가 줄어듭니다. 새 엔진에서는 세 가지가 속도를 정합니다. 쉬지 않게 만들었는가, 스크립트가 번역되는가(값을 돌려주는 함수), 리스트를 처음부터 훑거나 픽셀을 견주는 블록을 얼마나 부르는가입니다.');

    // ---------- 9 ----------
    h2('9. 외부 가속기는 필요 없어지나');
    p('원 글의 마지막 질문입니다. 가속기의 속도 측정에 흔히 쓰는 "곱하고 더하기"(합 = 합 + a × b)를 200만 번 하는 작품으로 1초에 몇 번 하는지 쟀습니다. 크롬 확장 tessvm 0.4.19와 ' + ACCEL + '의 값은 같은 컴퓨터에서 같은 작품으로 따로 재 둔 것입니다.');
    const macRows = [
        { label: '지금 엔진', sub: `사이트, ${SITE.servedBuild}`, cls: 's2', v: (k) => mac(R, k) },
        { label: '새 엔진', sub: '개발판, 기본 설정', cls: 's1', v: (k) => mac(T, k) },
        { label: '새 엔진 + 실험 옵션', sub: 'turboFastMath, 결과가 달라짐', cls: 's1', v: (k) => mac('dev-fastmath', k) },
        { label: 'tessvm 0.4.19', sub: '크롬 확장', cls: 'ctx', v: (k) => MAC_EXT['tessvm 0.4.19'][k] },
        { label: ACCEL, sub: '크롬 확장, 엔트리와 같은 계산', cls: 'ctx', v: (k) => MAC_EXT['엔트리 가속기 (엔트리 연산)'][k] },
    ];
    const macPanels = [['변수에 담긴 정수', 'var_int'], ['리스트에 담긴 긴 소수', 'list_flt']];
    const show = (v) => (Array.isArray(v) ? `${show(v[0])}~${show(v[1])}` : Number.isInteger(v) ? String(v) : fmt(v));
    fig({ key: 'mac', name: '곱하고 더하기', title: '곱하고 더하기를 1초에 몇 번 하나', sub: '단위는 백만 번. 가로축은 한 칸에 10배씩 커지는 눈금. 오른쪽일수록 빠릅니다',
        body: dotPanels({ rows: macRows, panels: macPanels.map(([title, k]) => ({ title, values: macRows.map(r => r.v(k)) })), domain: [0.03, 3000], unit: '백만 번/초', label: '다섯 가지 실행 환경의 곱하고 더하기 처리량' }),
        table: { head: ['실행 환경', '변수 정수', '리스트 정수', '리스트 정수(8개씩 풀어 씀)', '리스트 긴 소수'], rows: macRows.map(r => [r.label + ' (' + r.sub + ')', ...['var_int', 'list_int', 'list_int_u8', 'list_flt'].map(k => show(r.v(k)))]) },
        note: '가속기의 값은 ' + ACCEL + ' 설명서에 적힌 값이고 그 프로젝트의 측정 도구로 잰 것입니다. 이번에 잰 위의 세 줄과 재는 방법이 조금 다르므로 자릿수를 견주는 용도로 보세요.' });
    const tess = MAC_EXT['tessvm 0.4.19'];
    p(`지금 엔진은 1초에 ${man(mac(R, 'var_int'))}, 새 엔진은 ${man(mac(T, 'var_int'))}으로 ${times(mac(T, 'var_int') / mac(R, 'var_int'))} 빨라집니다. 긴 소수는 ${man(mac(R, 'list_flt'))}에서 ${man(mac(T, 'list_flt'))}으로 ${times(mac(T, 'list_flt') / mac(R, 'list_flt'))}입니다. tessvm 0.4.19는 같은 일을 정수 ${man(tess.var_int)}, 긴 소수 ${man(tess.list_flt)} 합니다. 새 엔진은 tessvm의 ${Math.round(mac(T, 'var_int') / tess.var_int * 100)}%(정수), ${Math.round(mac(T, 'list_flt') / tess.list_flt * 100)}%(긴 소수) 속도까지 올라오는 셈입니다.`);
    const extWorks = works.filter(w => WORKS_EXT[w.name]);
    const full = (w) => (w.frames === 150 ? { a: w.a.totalMs, b: w.b.totalMs, est: false } : { a: w.a.medianMs * 150, b: w.b150.totalMs, est: true });
    const nowCell = (w) => { const f = full(w); return f.est ? `약 ${n0(Math.round(f.a / 10000) * 10000)}` : n0(f.a); };
    fig({ key: 'extworks', name: '작품으로 본 가속기와의 거리', title: '같은 작품의 처음 150프레임: 엔진과 가속기', sub: '블록 실행에 든 시간(ms). 짧을수록 빠릅니다',
        body: tbl(['작품', '지금 엔진', '새 엔진', 'tessvm 0.4.19', ACCEL], extWorks.map(w => [w.name, nowCell(w), `<b>${n0(full(w).b)}</b>`, n0(WORKS_EXT[w.name].tessvm), `${WORKS_EXT[w.name].accel[0]}~${WORKS_EXT[w.name].accel[1]}`]), 'num4'),
        note: '가속기 두 칸은 ' + ACCEL + ' 설명서의 값입니다. 브라우저가 아니라 Node에서 스크립트만 돌려 잰 값이라 붓으로 그리는 일의 무게가 다를 수 있습니다. 자릿수를 견주는 용도로 보세요. 레이트레이서의 지금 엔진 값은 20프레임에서 잰 프레임 시간으로 셈한 것입니다.' });
    const gain = extWorks.map(w => full(w).a / full(w).b), gap = extWorks.map(w => full(w).b / WORKS_EXT[w.name].tessvm);
    const gapA = extWorks.map(w => full(w).b / ((WORKS_EXT[w.name].accel[0] + WORKS_EXT[w.name].accel[1]) / 2));
    p(`작품으로 보면 새 엔진은 지금 엔진보다 ${times(Math.min(...gain))}~${times(Math.max(...gain))} 빠르지만, tessvm 0.4.19보다는 아직 ${times(Math.min(...gap))}~${times(Math.max(...gap))}, ${ACCEL}보다는 ${times(Math.min(...gapA))}~${times(Math.max(...gapA))} 느립니다.`,
        '그래서 제 예상은 이렇습니다. 지금 엔진에서 조금 버겁던 작품, 예를 들어 프레임 하나에 20~100 ms가 들던 작품은 새 엔진에서 가속기 없이 부드럽게 돌 것입니다. 원 글의 예상이 맞는 부분입니다. 하지만 처음부터 가속기의 속도를 전제로 만든 무거운 작품(레이트레이서, 물리 시뮬레이션)은 새 엔진에서도 여전히 가속기가 필요합니다. 프레임 제한 없이 돌리기처럼 엔진이 주지 않는 기능에 기대는 작품도 마찬가지입니다.');

    // ---------- 10 ----------
    h2('10. 언제 들어오나');
    p('공지는 없습니다. 확인할 수 있는 사실은 세 가지입니다.');
    ul([
        `12월 19일 현재 사이트의 엔진은 11월 23일 릴리스 ${SITE.servedBuild} 그대로입니다.`,
        `개발판(${SITE.devBuild})은 12월 18일 PR이 합쳐진 지 11분 뒤에 npm에 올라왔습니다. 누구나 받을 수 있지만 사이트에서 골라 쓰는 방법은 없습니다.`,
        '올해 엔트리의 엔진 릴리스는 두 달에 한 번꼴이었습니다.',
    ]);
    const gaps = RELEASES.map(([d], i) => (i ? Math.round((Date.parse(d) - Date.parse(RELEASES[i - 1][0])) / 86400000) : 0));
    fig({ key: 'cadence', name: '릴리스 간격', title: '엔진 릴리스 날짜와 간격', sub: '깃허브의 릴리스 꼬리표 날짜. 며칠 안에 이어진 수정판은 첫날만 표시',
        body: cadence({ start: '2025-11-01T00:00:00Z', end: '2027-02-01T00:00:00Z', label: '2025년 11월부터의 릴리스 날짜와 다음 릴리스의 예상 구간',
            releases: RELEASES.map(([d, label], i) => ({ at: d + 'T03:00:00Z', label, gap: gaps[i] })), guess: { from: '2027-01-13T00:00:00Z', to: '2027-01-21T00:00:00Z', label: '같은 간격이면 1월 중순' } }),
        note: `간격은 ${Math.min(...gaps.slice(1))}~${Math.max(...gaps.slice(1))}일이었습니다. 11월 18일에서 같은 간격을 더하면 1월 13일~20일입니다. 지난겨울에는 11월 25일 다음이 1월 27일이었습니다. 색칠한 구간은 간격만으로 셈한 것이고 개발팀이 알린 날짜가 아닙니다.` });
    p('원 글의 "1월 업데이트" 짐작은 이 간격과 맞습니다. 다만 이만큼 큰 변경은 한 번 더 시험을 거치느라 다음 릴리스를 건너뛸 수도 있습니다.',
        '들어온 뒤에 어떤 작품이 이상하게 돈다면 원인을 가르는 방법이 있습니다. 개발자 도구에서 `Entry.useTurboCompiler = false`를 넣고 작품을 다시 시작하면 스크립트 컴파일러 없이 돕니다. `Entry.useBlockCompiler = false`까지 넣으면 값 블록 컴파일러도 꺼집니다. 이렇게 해서 정상으로 돌아오면 새 엔진의 버그이니 엔트리에 알릴 만한 일입니다.');

    // ---------- 11 ----------
    h2('11. 어떻게 쟀나, 어디까지 믿을 수 있나');
    ul([
        '**엔진 파일.** 지금 엔진은 깃허브 build 브랜치의 릴리스 빌드(사이트가 주는 파일과 SHA-1이 같음), 새 엔진은 개발팀의 자동 빌드가 dist/develop 브랜치와 npm에 올린 파일입니다. 제가 직접 빌드한 것은 없습니다.',
        '**실행 환경.** 컴퓨터에 띄운 엔트리 편집기 화면에서 엔진 파일만 바꿔 끼웠습니다. 윈도우 11, 크롬(Chromium), 캔버스 그리기 방식, i5-13600KF. 4.3장만 그래픽 카드를 쓰는 크롬이고 나머지는 화면 없는 크롬입니다.',
        '**블록 한 개의 값.** 초시계 블록이 실제 시계를 읽게 바꾸고, 같은 블록 20개를 1만 바퀴 돌려 빈 반복을 뺐습니다. 일곱 번 가운데 가장 작은 값입니다. 0.01 µs 아래의 값은 시계 눈금에 가까워서 오차가 큽니다.',
        '**곱하고 더하기.** 지금 엔진은 200만 번에 25~34초가 걸리고 세 번째 바퀴에서 페이지가 응답을 멈춰서 두 바퀴의 값을 썼습니다.',
        '**작품 비교.** 처음 150프레임만, 입력 없이 돌렸습니다. 키보드나 마우스를 받은 뒤에 시작되는 부분은 보지 못했습니다.',
        '**그림을 다루는 부분.** 컴퓨터 한 대에서 96픽셀짜리 그림 몇 가지로 잰 것입니다. PR이 적은 값과 차이가 큰 부분이라 다른 환경에서는 다르게 나올 수 있습니다.',
        '**개발판은 바뀔 수 있습니다.** 12월 18일의 개발 브랜치를 잰 것입니다. 사이트에 들어올 때까지 고쳐질 수 있습니다.',
    ]);

    h2('출처');
    ul([
        '원 글: [엔트리 1월 업데이트 200.7ms -> 1.4ms](https://playentry.org/community/tips/6b25038e8811236ac9292631) (저의닉네임운)',
        'PR: [#3160 스크립트 컴파일러](https://github.com/entrylabs/entryjs/pull/3160), [#3153 블록 실행 속도 개선](https://github.com/entrylabs/entryjs/pull/3153), [#3156 충돌 판정](https://github.com/entrylabs/entryjs/pull/3156), [#3149 속성 탭 목록](https://github.com/entrylabs/entryjs/pull/3149), [#3147 번들](https://github.com/entrylabs/entryjs/pull/3147)',
        '개발판 빌드: npm의 @entrylabs/entry, 꼬리표 dev (4.0.27-dev.2, 6, 9, 10, 12)',
    ]);
    return doc;
}
