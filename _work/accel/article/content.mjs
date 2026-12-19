// The promotional write-up of the accelerator for the Entry board: one list of parts that build.mjs turns into the
// page, the pictures, the board text and the helper page.
// Inline marks: **bold**, `code`, [text](address), {fig:key} for "사진 N". Numbers come from data.mjs.
// A part with `only: [...]` belongs to those variants of the post alone (see VARIANTS): the post names the place
// to get the extension from, and that place is not known when this is built (the Web Store address).
import { dumbbell, dotPanels, esc, times } from '../../turbo/article/charts.mjs';      // times: a ratio as it is written in a figure
import { VERSION, MACHINE, MAC, SITE_ENGINE, DEV_ENGINE, TESSVM, TESSVM_WORKS, tessvmTimes, worksTimes, CHECKS, BLOCKS, BLOCKS_OLD, BLOCKS_NOT, shots, shot } from './data.mjs';

// S: the Web Store address alone, SG: with the repository's address for the source as well, G: the repository alone
export const VARIANTS = ['G', 'S', 'SG'];
export const STORE = '{STORE}';
export const REPO = 'https://github.com/spyoham/entry_3d';

const n0 = (v) => Math.round(v).toLocaleString('en-US');
const mid = (v) => (Array.isArray(v) ? Math.sqrt(v[0] * v[1]) : v);
// a count given in millions, said the Korean way (만 = ten thousand, 억 = a hundred million)
const man = (v) => { const m = mid(v) * 100; return m >= 10000 ? (m / 10000).toFixed(m >= 100000 ? 0 : 1).replace(/\.0$/, '') + '억 번' : (m < 10 ? m.toFixed(1) : n0(m)) + '만 번'; };
const ms = (v) => (v >= 100 ? n0(v) : v >= 10 ? v.toFixed(0) : v.toFixed(1));
// a ratio rounded down to two figures, so that no number in the text says more than was measured
const floor2 = (r) => { const p = 10 ** Math.max(0, Math.floor(Math.log10(r)) - 1); return Math.floor(r / p) * p; };
const about = (r) => (r < 10 ? (Math.floor(r * 10) / 10).toFixed(1).replace(/\.0$/, '') : n0(floor2(r))) + '배';
const short = (name) => name.replace(/^엔트리 /, '').replace(/ v\d+\.[\d.]+$/, '').replace(/ \(.*\)$/, '');

export function makeDoc() {
    const parts = [];
    const add = (p) => parts.push(p);
    const h2 = (text) => add({ t: 'h2', text });
    const p = (...texts) => texts.forEach(text => add({ t: 'p', text }));
    const ul = (items, only) => add({ t: 'ul', items, ...(only ? { only } : {}) });
    const fig = (f) => add({ t: 'fig', ...f });
    const when = (only, f) => { const from = parts.length; f(); for (let i = from; i < parts.length; i++) parts[i].only = only; };
    const tbl = (head, rows, cls = '') => `<table class="${cls}"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c) => `<td${typeof c === 'object' ? ` class="${c.cls}"` : ''}>${typeof c === 'object' ? c.html : c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;

    // ---------- the measured works ----------
    const all = worksTimes();
    const bad = all.filter(w => !w.same);
    if (bad.length) throw new Error('works whose values differ from Entry: ' + bad.map(w => w.name).join(', '));
    const works = [...all].sort((a, b) => b.entry - a.entry);
    if (works.length < 4) throw new Error('too few measured works: ' + all.length);
    const heavy = works.filter(w => w.accel >= 15);                                        // the ones where the two arithmetics can be told apart
    const lightMax = Math.max(...works.filter(w => w.accel < 15).map(w => Math.max(w.accel, w.js)));
    // the gain said in the text: what every run showed at the least (the lowest run of the work that gained least,
    // and the lower run of the work that gained most)
    const rE = [Math.min(...works.flatMap(w => w.ratios)), Math.max(...works.map(w => Math.min(...w.ratios)))];
    const rJ = [Math.min(...heavy.flatMap(w => w.ratiosJs)), Math.max(...heavy.map(w => Math.min(...w.ratiosJs)))];
    const valuesN = all.reduce((s, w) => s + w.values, 0);
    const frames = works[0].frames;
    const S = shots();

    const macE = mid(MAC.entry.var_int), macSite = MAC.site.var_int;
    const title = `엔트리 작품을 수백 배 빠르게, 엔트리 가속기 ${VERSION}을 공개합니다`;
    const doc = {
        title,
        sub: '계산이 많은 엔트리 작품을, 결과는 엔트리와 똑같이 두고 훨씬 빠르게 돌리는 크롬 확장 프로그램입니다. 무료이고, 설치한 뒤 작품 페이지를 열기만 하면 됩니다.',
        date: '2026년 12월 19일',
        parts,
    };

    p(`3D 게임, 레이트레이서, 물리 시뮬레이션처럼 계산이 많은 작품을 엔트리로 만들면 금방 느려집니다. 그래서 작품을 훨씬 빨리 돌려 주는 실행기를 처음부터 새로 만들었고, 이번 ${VERSION}에서 인공지능과 하드웨어를 뺀 엔트리의 블록이 모두 돌게 됐습니다. 이 글의 숫자는 모두 제 컴퓨터(${MACHINE}, 크롬)에서 직접 잰 값입니다. ms는 1000분의 1초입니다.`);

    add({ t: 'tiles', items: [
        { value: man(MAC.entry.var_int), label: '곱하고 더하기를 1초에 하는 횟수', sub: `엔트리 원래 화면은 ${man(macSite)}` },
        { value: `${about(rE[0])}~${about(rE[1])}`, label: '실제 작품의 계산이 빨라진 배수', sub: `작품 ${works.length}개, 엔트리와 같은 계산으로` },
        { value: '차이 0', label: '실제 엔트리 엔진과 견준 값 224,743개', sub: '결과가 엔트리와 같습니다' },
        { value: '전부', label: '되는 블록', sub: '인공지능, 하드웨어 블록만 빼고' },
    ] });

    // ---------- 1 ----------
    h2('1. 어떤 물건인가요');
    p('엔트리 가속기는 엔트리 작품 페이지의 실행 화면을 더 빠른 실행기로 바꿔 주는 크롬 확장 프로그램입니다. 설치하고 작품 페이지를 열면 끝입니다. 작품을 고칠 필요가 없고, 작품을 만든 사람이 따로 해 줄 일도 없습니다.',
        '엔트리는 블록을 하나씩 읽어 가며 실행합니다. 그런데 블록 하나가 실제로 하는 일보다 그 블록을 읽고 준비하는 일이 훨씬 큽니다. 가속기는 작품을 열 때 블록 전체를 자바스크립트 코드로 미리 번역해 두고 그 코드를 돌립니다. 번역은 작품을 열 때 한 번이고 보통 0.1초 안팎입니다(블록이 아주 많은 작품은 1초쯤).');
    const cell = (k) => `<figure class="shot"><img src="${shot(k)}" alt="${esc(S[k].name)} 실행 화면"><figcaption><b>${esc(S[k].name)}</b><span>${esc(S[k].info)}</span></figcaption></figure>`;
    fig({ key: 'hero', name: '가속기로 돌린 작품', title: '가속기로 돌린 작품 네 개', sub: '제가 만든 작품들입니다. 그림 아래의 숫자는 그때 막대에 나온 초당 프레임 수와 프레임 하나를 계산하는 데 든 시간입니다', photo: true,
        body: `<div class="shots">${['ray', 'fluid', 'graph', 'f1'].map(cell).join('')}</div>`,
        note: '작품 파일(.ent)을 여는 가속기의 화면에서 찍었습니다. 사이트의 작품 페이지에서도 같은 막대가 실행 화면 아래에 붙습니다.' });

    // ---------- 2 ----------
    h2('2. 얼마나 빠른가요');
    p('먼저 가속기의 속도를 잴 때 흔히 쓰는 "곱하고 더하기"입니다. 합 = 합 + a × b를 200만 번 되풀이하는 작품으로 1초에 몇 번 하는지 쟀습니다.');
    const macRows = [
        { label: '엔트리 원래 화면', sub: `사이트의 엔진 ${SITE_ENGINE}`, cls: 'ctx', k: 'site' },
        { label: '엔트리 새 엔진', sub: `개발판 ${DEV_ENGINE}, 아직 사이트에 없음`, cls: 'ctx', k: 'dev' },
        { label: `tessvm ${TESSVM}`, sub: '크롬 확장, 보통 작품', cls: 'ctx', k: 'tessvm' },
        { label: `tessvm ${TESSVM}`, sub: '$TESSVM 변수를 둔 작품', cls: 'ctx', k: 'tessvmFast' },
        { label: `엔트리 가속기 ${VERSION}`, sub: '엔트리 연산 (엔트리와 같은 계산)', cls: 's1', k: 'entry' },
        { label: `엔트리 가속기 ${VERSION}`, sub: 'JS 연산', cls: 's1', k: 'js' },
    ];
    const round = (v) => (Array.isArray(v) ? v.map(round) : v >= 100 ? Math.round(v) : v >= 10 ? Math.round(v * 10) / 10 : v);
    fig({ key: 'mac', name: '곱하고 더하기', title: '곱하고 더하기를 1초에 몇 번 하나', sub: '단위는 백만 번. 가로축은 한 칸에 10배씩 커지는 눈금입니다. 오른쪽일수록 빠릅니다',
        legend: [{ cls: 's1', label: '엔트리 가속기' }, { cls: 'ctx', label: '견줄 대상' }],
        body: dotPanels({ rows: macRows, panels: [['변수에 담긴 정수', 'var_int'], ['리스트에 담긴 긴 소수', 'list_flt']].map(([t, k]) => ({ title: t, values: macRows.map(r => round(MAC[r.k][k])) })), domain: [0.03, 3000], unit: '백만 번/초', label: '여섯 가지 경우의 곱하고 더하기 처리량', labelW: 246 }),
        note: `모두 같은 컴퓨터에서 같은 작품으로 쟀습니다. 엔트리 원래 화면은 작품 페이지의 실행 화면과 같은 방식으로 띄운 사이트의 엔진으로 잰 값이고, 새 엔진은 그 전에 잰 값입니다. tessvm은 작품에 $TESSVM이라는 변수가 있으면 더 빠른 방식으로 돌기 때문에 두 경우를 따로 쟀습니다. 가속기는 그 변수가 있든 없든 같습니다. tessvm과 가속기는 여러 번 잰 범위입니다.` });
    p(`정수 계산은 엔트리 원래 화면이 1초에 ${man(macSite)}, 가속기가 약 ${man(MAC.entry.var_int)}입니다. 약 ${about(macE / macSite)}입니다. 엔트리가 준비하고 있는 새 엔진(개발판)은 ${man(MAC.dev.var_int)}인데, 그것과 견주어도 약 ${about(macE / MAC.dev.var_int)} 빠릅니다.`,
        `긴 소수는 사정이 다릅니다. 엔트리와 끝자리까지 같은 답을 내야 하는 "엔트리 연산"은 ${man(MAC.entry.list_flt)}(원래 화면의 약 ${about(mid(MAC.entry.list_flt) / MAC.site.list_flt)})이고, 자바스크립트 계산을 그대로 쓰는 "JS 연산"은 ${man(MAC.js.list_flt)}입니다. 두 계산 방식은 3장에서 설명합니다.`);
    p(`다음은 실제 작품입니다. 제가 만든 작품 ${all.length}개를 실제 엔트리 엔진(작품 페이지의 실행 화면과 같은 방식으로 띄운 것)과 가속기에서 각각 처음 ${frames}프레임씩 돌렸습니다. 시계를 프레임에 묶고 무작위 수도 같은 순서로 나오게 해서 두 쪽이 똑같은 일을 하게 했습니다. 그런 다음 끝났을 때의 변수, 리스트, 오브젝트 값이 모두 같은지 확인하고, 블록을 계산하는 데 든 시간을 견주었습니다.`);
    fig({ key: 'works', name: '실제 작품', title: `같은 ${frames}프레임을 계산하는 데 든 시간`, sub: '단위 ms. 가로축은 한 칸에 10배씩 커지는 눈금입니다. 왼쪽일수록 빠릅니다', tall: true,
        legend: [{ cls: 's2', label: '엔트리 원래 실행 화면' }, { cls: 's1', label: `엔트리 가속기 ${VERSION}` }],
        body: dumbbell({ groups: [
            { title: '엔트리 연산 (엔트리와 같은 계산)', rows: works.map(w => ({ label: short(w.name), now: w.entry, next: w.accel, ratio: Math.min(...w.ratios) })) },
            { title: 'JS 연산 (계산이 큰 작품)', rows: heavy.map(w => ({ label: short(w.name), now: w.entry, next: w.js, ratio: Math.min(...w.ratiosJs) })) },
        ], domain: [0.3, 1e6], unit: 'ms', label: '작품별 계산 시간: 엔트리 원래 실행 화면과 가속기', labelW: 190, nowName: '엔트리 원래 실행 화면', nextName: '가속기' }),
        table: { head: ['작품', '엔트리 (ms)', '가속기 엔트리 연산 (ms)', '배수 (낮은 쪽)', '가속기 JS 연산 (ms)', '견준 값'], rows: works.map(w => [short(w.name), n0(w.entry), ms(w.accel), n0(Math.floor(Math.min(...w.ratios))), ms(w.js), n0(w.values)]) },
        note: `작품 ${all.length}개 모두 값이 하나도 다르지 않았습니다(견준 값 ${n0(valuesN)}개). 화면을 그리는 시간은 양쪽 모두 뺐습니다. 두 번 돌렸고, 시간은 엔트리 쪽이 더 빨랐던 번의 값이며 배수는 두 번 가운데 낮은 쪽입니다. 값이 같은지는 엔트리 연산으로 확인했고, JS 연산은 같은 프레임의 시간만 쟀습니다. JS 연산은 가속기에서 15 ms 넘게 걸린 ${heavy.length}개만 그렸습니다. 나머지는 ${Math.ceil(lightMax)} ms 안에 끝나서 두 방식의 차이를 잴 수 없었습니다.` });
    p(`엔트리와 같은 계산을 하면서 작품에 따라 ${about(rE[0])}에서 ${about(rE[1])}까지 빨라졌습니다. 가장 무거운 ${short(works[0].name)}는 엔트리에서 ${frames}프레임에 ${n0(works[0].entry / 1000)}초가 걸렸고 가속기에서는 ${ms(works[0].accel)} ms였습니다. 계산이 큰 작품 ${heavy.length}개를 JS 연산으로 돌리면 ${about(rJ[0])}에서 ${about(rJ[1])}입니다.`);

    // ---------- against tessvm ----------
    const tvAll = tessvmTimes();
    const TV_MIN = 50;      // ms on tessvm's side: below it the accelerator's side is a few ms, mostly warm-up
    const tvRows = (mode) => tvAll.filter(w => w[mode] && w[mode].same && w[mode].tessvm >= TV_MIN).sort((a, b) => b[mode].tessvm - a[mode].tessvm)
        .map(w => ({ label: short(w.name) + (TESSVM_WORKS.has(w.name) ? ' *' : ''), fast: TESSVM_WORKS.has(w.name), now: w[mode].tessvm, next: w[mode].accel, ratio: Math.min(...w[mode].ratios) }));
    const tvE = tvRows('entry'), tvJ = tvRows('js');
    if (tvE.length < 4) throw new Error('too few works measured against tessvm: ' + tvE.length);
    const tvDiffer = tvAll.filter(w => w.entry && !w.entry.same);
    const tvLight = tvAll.filter(w => w.entry && w.entry.same && w.entry.tessvm < TV_MIN);
    const span = (rows) => [Math.min(...rows.map(r => r.ratio)), Math.max(...rows.map(r => r.ratio))];
    const said = (rows) => { const [a, b] = span(rows); return about(a) === about(b) ? `약 ${about(a)}` : `${about(a)}에서 ${about(b)}`; };
    const tvVals = [...tvE, ...tvJ].flatMap(r => [r.now, r.next]);
    const tvDomain = [10 ** Math.floor(Math.log10(Math.min(...tvVals)) - 0.15), 10 ** Math.ceil(Math.log10(Math.max(...tvVals)) + 0.05)];
    p(`엔트리 작품을 빨리 돌려 주는 확장 프로그램으로는 tessvm이 먼저 나와 있고, 가속기는 tessvm에 맞춰 만든 작품도 그대로 돌게 만들었습니다. 그래서 tessvm ${TESSVM}(지금 웹스토어에 있는 판)과도 견주었습니다. 두 실행기를 크롬의 한 페이지 안에서 프레임마다 번갈아 돌리면서, 프레임이 끝날 때마다 변수와 리스트가 모두 같은지 확인했습니다.`);
    fig({ key: 'tessvm', name: 'tessvm과 견준 것', title: `같은 ${frames}프레임을 계산하는 데 든 시간: tessvm과 견주면`, sub: '단위 ms. 가로축은 한 칸에 10배씩 커지는 눈금입니다. 왼쪽일수록 빠릅니다', tall: true,
        legend: [{ cls: 's3', label: `tessvm ${TESSVM}` }, { cls: 's1', label: `엔트리 가속기 ${VERSION}` }],
        body: dumbbell({ groups: [
            { title: '엔트리 연산 (가속기의 기본값)', rows: tvE },
            { title: 'JS 연산', rows: tvJ },
        ], domain: tvDomain, unit: 'ms', label: '작품별 계산 시간: tessvm과 가속기', labelW: 190, nowName: `tessvm ${TESSVM}`, nextName: '가속기', nowCls: 's3' }),
        table: { head: ['작품', `tessvm ${TESSVM} (ms)`, '가속기 엔트리 연산 (ms)', '배수 (낮은 쪽)'], rows: tvE.map(r => [r.label, n0(r.now), ms(r.next), times(r.ratio)]) },
        note: `* 표는 $TESSVM 변수를 둔 작품입니다. tessvm은 확장이 쓰는 설정 그대로, 가속기는 tessvm에 맞춘 동작을 켜고 돌렸습니다. {fig:works}과는 재는 조건이 달라서 두 그림의 시간을 서로 견줄 수는 없습니다. 화면을 그리는 시간은 양쪽 모두 뺐습니다. 작품 ${tvAll.length}개를 돌려서 ${frames}프레임 내내 값이 같았고(소수는 10억분의 1까지 같으면 같다고 봄) tessvm에서 ${TV_MIN} ms 넘게 걸린 것만 그렸습니다. 중간에 값이 달라진 작품이 ${tvDiffer.length}개, 너무 가벼워서 뺀 작품이 ${tvLight.length}개입니다. 두 번 돌렸고, 시간은 tessvm 쪽이 더 빨랐던 번의 값이며 배수는 두 번 가운데 낮은 쪽입니다.` });
    const tvFast = tvE.filter(r => r.fast), tvPlain = tvE.filter(r => !r.fast);
    p(`tessvm은 작품에 $TESSVM이라는 변수가 있으면 더 빠른 방식으로 돕니다. 그 변수를 둔 작품 ${tvFast.length}개에서는 가속기가 ${said(tvFast)}, 그렇지 않은 작품 ${tvPlain.length}개에서는 ${said(tvPlain)} 빨랐습니다(엔트리 연산). JS 연산으로는 ${said(tvJ)}입니다. 곱하고 더하기({fig:mac})도 같은 모습입니다. 정수 계산에서 tessvm은 보통 작품이면 1초에 ${man(MAC.tessvm.var_int)}, $TESSVM 변수를 둔 작품이면 ${man(MAC.tessvmFast.var_int)}이고 가속기는 어느 쪽이든 약 ${man(MAC.entry.var_int)}입니다. 리스트에 담긴 정수의 곱하고 더하기는 $TESSVM 변수를 둔 작품에서 두 실행기가 같았습니다(둘 다 1초에 약 3.4억 번).`,
        '빨라지는 것은 프레임 하나를 계산하는 시간입니다. 반복이 한 바퀴마다 한 프레임을 쉬는 것, 기다리기, 신호가 전달되는 때 같은 박자는 엔트리와 같게 맞췄습니다. 그래서 게임이 빨리 감기처럼 되지 않습니다. 프레임 하나에 100 ms가 걸려 뚝뚝 끊기던 작품이 1 ms에 끝나서 부드러워지는 것입니다. 계산이 적어서 원래도 잘 돌던 작품은 차이가 보이지 않습니다.');

    // ---------- 3 ----------
    h2('3. 결과는 엔트리와 같은가요');
    p('빠르기만 하고 결과가 다르면 쓸 수 없습니다. 그래서 가속기에서 가장 공을 들인 부분이 이것입니다.',
        '엔트리는 0.1 + 0.2가 0.3이 되도록 소수를 특별한 방법으로 계산합니다. 자바스크립트로 그냥 계산하면 0.30000000000000004가 나옵니다. 이 차이는 계산을 거듭하면 쌓여서, 물리 시뮬레이션의 공이 다른 곳에 떨어지거나 조건 하나가 반대로 갈리기도 합니다. 그래서 계산 방식을 둘 중에서 고르게 했습니다.');
    fig({ key: 'modes', name: '계산 방식 두 가지', title: '계산 방식 두 가지', sub: '화면 아래 막대에서 바꿉니다. 바꾸면 그 자리에서 적용됩니다',
        body: tbl(['', '엔트리 연산 (기본)', 'JS 연산'], [
            ['0.1 + 0.2', { cls: 'v ok', html: '0.3' }, { cls: 'v', html: '0.30000000000000004' }],
            ['결과', '엔트리와 끝자리까지 같음', '소수 끝자리가 엔트리와 다를 수 있음'],
            ['정수 계산', `1초에 약 ${man(MAC.entry.var_int)}`, `1초에 약 ${man(MAC.js.var_int)}`],
            ['긴 소수 계산', `1초에 약 ${man(MAC.entry.list_flt)}`, `1초에 약 ${man(MAC.js.list_flt)}`],
            ['맞는 작품', '거의 모든 작품', '소수 계산이 대부분이고 끝자리가 중요하지 않은 작품'],
        ], 'modes'),
        note: '횟수는 곱하고 더하기를 잰 값입니다({fig:mac}).' });
    p('기본값인 "엔트리 연산"은 엔트리의 계산을 끝자리까지 똑같이 따라 하면서 빠릅니다. 정수 계산은 어차피 답이 같으므로 지름길로 가고, 소수 계산만 엔트리와 같은 답이 나오는지 확인하는 길로 갑니다. "JS 연산"은 그 확인을 하지 않아서 소수 계산이 훨씬 빠릅니다.',
        '같다는 것은 이렇게 확인했습니다. 실제 엔트리 엔진을 옆에 띄워 놓고 같은 블록, 같은 작품을 양쪽에서 돌린 다음 값을 하나씩 견주는 시험을 만들었습니다.');
    fig({ key: 'checks', name: '엔트리와 견준 것', title: '엔트리와 같은지 확인한 것', sub: '모두 "엔트리 연산"으로 돌려서 견주었습니다',
        body: tbl(['무엇을', '무엇과 견주었나', '견준 양', '결과'], [
            ...CHECKS.slice(0, 2).map(c => [`<b>${c.what}</b><br><span class="d">${c.detail}</span>`, c.against, c.amount, { cls: 'v ok', html: '모두 같음' }]),
            [`<b>실제 작품 ${all.length}개</b><br><span class="d">처음 ${frames}프레임이 끝났을 때의 변수, 리스트, 오브젝트</span>`, '실제 엔트리 엔진', `값 ${n0(valuesN)}개`, { cls: 'v ok', html: '모두 같음' }],
            ...CHECKS.slice(2).map(c => [`<b>${c.what}</b><br><span class="d">${c.detail}</span>`, c.against, c.amount, { cls: 'v ok', html: '모두 같음' }]),
        ], 'checks') });
    p('일부러 다르게 한 것도 있습니다. 엔트리는 리스트의 범위를 벗어난 항목을 읽으면 작품 전체를 멈추는데, 가속기는 멈추지 않고 0으로 넘어갑니다. 리스트 한 개에 5000칸까지라는 한도도 없습니다. 그리고 그림은 직접 만든 렌더러가 그리기 때문에 화소 하나까지 엔트리와 똑같지는 않습니다.');

    // ---------- 4 ----------
    h2('4. 어떤 블록이 되나요');
    p('엔트리 블록 꾸러미에 있는 블록은 인공지능과 하드웨어만 빼고 모두 됩니다.');
    fig({ key: 'blocks', name: '되는 블록', title: '블록 꾸러미별로 되는 블록', sub: '숫자는 그 꾸러미의 블록 수입니다(단추와 제목은 빼고 셈)',
        body: `<div class="cats">${BLOCKS.map(b => `<div class="cat ok"><span class="mk">✓</span><span class="nm">${b.name}</span><span class="ct">${b.n}개 모두</span>${b.note ? `<span class="nt">${b.note}</span>` : ''}</div>`).join('')}<div class="cat ok"><span class="mk">✓</span><span class="nm">옛 블록</span><span class="ct">${BLOCKS_OLD}개</span><span class="nt">옛 작품에 남아 있는 블록</span></div>${BLOCKS_NOT.map(b => `<div class="cat no"><span class="mk">×</span><span class="nm">${b.name}</span><span class="ct">안 됨</span><span class="nt">${b.note}</span></div>`).join('')}</div>`,
        note: '블록 수는 사이트의 엔진이 가진 꾸러미 목록에서 셌습니다. 강의와 미션에서만 쓰는 채점 블록은 작품 실행 화면에서 돌지 않는 블록이라 빼고 셌습니다.' });
    p(`${VERSION}에서 새로 되는 것은 확장 블록(날씨, 축제, 재난 문자, 행동요령), 표와 차트를 띄우는 창, "오브젝트의 블록 수" 블록, 그리고 지금은 꾸러미에 없지만 옛 작품에 남아 있는 블록 ${BLOCKS_OLD}개입니다.`,
        '인공지능 블록이나 하드웨어 블록이 든 작품을 열면 화면 아래 막대에 "지원하지 않는 블록"이라고 알리고 그 블록만 건너뜁니다.');

    // ---------- 5 ----------
    h2('5. 그 밖의 기능');
    ul([
        '터보: 프레임 제한 없이 가능한 만큼 빨리 돌립니다. 오래 걸리는 계산 작품을 빨리 끝낼 때 씁니다. 게임에서 켜면 게임이 빨라집니다.',
        '작품 파일 열기: 사이트에 올리지 않은 .ent 파일을 바로 돌려 볼 수 있습니다. 파일은 어디로도 보내지 않고 내 컴퓨터에서만 읽습니다.',
        '탭을 가려도 작품이 멈추지 않습니다.',
        '실시간 변수와 리스트: 로그인한 상태에서 엔트리의 실시간 서버와 이어지게 만들었습니다. 공유 변수와 리스트는 작품을 멈추면 저장합니다.',
        'tessvm에 맞춰 만든 작품: 작품에 $TESSVM 변수가 있으면 시계와 몇 가지 동작을 tessvm처럼 해서 그대로 돕니다. tessvm이 주는 특별한 변수(마우스 잠금, 휠, 클립보드 등)와 Entry Sync도 됩니다.',
        '가속기에만 있는 것: 화소 하나하나를 찍는 화면($SCREEN), 보는 사람의 파일 받기($FILE), 웹소켓($SOCKET), 화면 보내기($CAPTURE). 블록으로는 할 수 없던 사진이나 영상을 다루는 작품을 만들 수 있습니다.',
    ]);
    const B = S.bar, bs = 760 / B.w;
    const marks = [['run', '시작과 정지'], ['mode', '계산 방식'], ['turbo', '터보'], ['info', '초당 프레임 수와 프레임 하나에 든 시간'], ['full', '전체 화면']];
    fig({ key: 'ui', name: '막대와 설정 창', title: '화면 아래 막대와 확장 아이콘의 설정 창', sub: '어느 쪽에서 바꿔도 열려 있는 작품에 바로 적용되고 다음 작품에도 남습니다',
        body: `<div class="ui"><div class="barwrap" style="height:${(B.h * bs + 34).toFixed(0)}px"><img src="${shot('bar')}" alt="화면 아래 막대" style="width:760px">${marks.map(([k], i) => `<span class="mk" style="left:${((B.parts[k].x + B.parts[k].w / 2) * bs - 11).toFixed(0)}px;top:${(B.h * bs + 8).toFixed(0)}px">${i + 1}</span>`).join('')}</div>
<div class="uirow"><ol class="keys">${marks.map(([, t]) => `<li>${t}</li>`).join('')}</ol><img class="popup" src="${shot('popup')}" alt="확장 아이콘을 누르면 나오는 설정 창" style="width:${S.popup.w}px"></div></div>`,
        note: '왼쪽 목록의 번호는 막대 아래의 번호입니다. 오른쪽은 크롬 주소창 옆의 확장 아이콘을 누르면 나오는 창입니다.' });

    // ---------- 6 ----------
    h2('6. 설치하고 쓰는 법');
    when(['S', 'SG'], () => {
        p('크롬 웹스토어에서 설치합니다. 아래 주소를 열고 "Chrome에 추가"를 누르면 됩니다.');
        add({ t: 'addr', url: STORE });
    });
    when(['G'], () => {
        p('깃허브 저장소에서 받아서 크롬의 개발자 모드로 설치합니다.');
        add({ t: 'addr', url: REPO });
        add({ t: 'steps', items: [
            '위 주소에서 Code, Download ZIP을 차례로 눌러 받고 압축을 풉니다. 제 다른 작품이 함께 들어 있어서 받는 양이 큽니다(약 500 MB). 필요한 것은 그 안의 "엔트리 가속기" 폴더 하나입니다.',
            '크롬 주소창에 chrome://extensions 를 넣어 엽니다.',
            '오른쪽 위의 "개발자 모드"를 켭니다.',
            '"압축해제된 확장 프로그램을 로드합니다"를 누르고 "엔트리 가속기" 폴더를 고릅니다.',
        ] });
    });
    p('쓰는 법은 간단합니다.');
    ul([
        '엔트리의 작품 페이지를 열면 실행 화면이 가속기로 바뀌어 있습니다. 시작 단추를 누르면 됩니다. 만들기 화면은 건드리지 않습니다.',
        '계산 방식과 터보는 화면 아래 막대에서 바꿉니다.',
        '확장 아이콘을 누르면 가속기를 끄고 켜거나, 작품 파일(.ent)을 열 수 있습니다. 끄면 엔트리 원래 실행 화면이 나옵니다.',
        'tessvm 확장을 함께 쓰고 있다면 둘 중 하나만 켜 두세요. 둘이 같은 실행 화면을 바꾸려 합니다.',
    ]);
    when(['SG'], () => {
        p('소스 코드와 시험 코드는 모두 깃허브에 공개했습니다. 저장소의 "엔트리 가속기" 폴더가 확장 프로그램이고, "_work/accel" 폴더에 만든 방법과 시험이 있습니다.');
        add({ t: 'addr', url: REPO });
    });
    when(['G'], () => p('소스 코드와 시험 코드도 같은 저장소에 있습니다. "엔트리 가속기" 폴더가 확장 프로그램이고, "_work/accel" 폴더에 만든 방법과 시험이 있습니다.'));

    // ---------- 7 ----------
    h2('7. 미리 알아 둘 것');
    ul([
        '인공지능 블록과 하드웨어 블록은 없습니다. 읽어주기 블록은 소리가 나지 않고, 번역 블록은 원래 글을 그대로 돌려줍니다.',
        '가속기는 리스트의 범위를 벗어나도 멈추지 않고 5000칸 한도도 없습니다. 그래서 가속기에서만 시험하면 엔트리 원래 화면에서는 멈추는 작품이 만들어질 수 있습니다. 작품을 만드는 분은 원래 화면에서도 한 번 돌려 보세요.',
        '확장 블록(날씨 등)은 지금 엔트리 서버가 값을 주지 않고 있어서, 엔트리 원래 화면과 똑같이 기본값(기온 0 등)이 나옵니다. 서버가 다시 답하면 그 값이 나옵니다.',
        '실시간 변수는 엔트리 서버를 흉내 낸 시험 서버로 확인했고, 로그인한 상태의 진짜 서버와는 아직 맞춰 보지 못했습니다.',
        '표와 차트 창은 직접 그린 것이라 모양이 엔트리와 조금 다릅니다.',
        '컴퓨터의 크롬에서 시험했습니다.',
        '엔트리의 공식 프로그램이 아닙니다. 엔트리를 만드는 곳과 관계없이 제가 따로 만든 것입니다.',
    ]);
    p('안 도는 작품이나 엔트리와 다르게 도는 작품을 찾으면 작품 주소와 함께 댓글로 알려 주세요. 살펴보겠습니다.');
    return doc;
}
