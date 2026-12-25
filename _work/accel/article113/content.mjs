// The write-up "what is new in 1.13" for the Entry board (노하우&팁): 1.13 first, then everything since 1.6, which the
// first write-up (../article/) was about. (It was the write-up of 1.12 until 2026-12-25.) The numbers are the measured ones of `엔트리 가속기/README.md` and of `유리 도시 v0.6 설명서.md`.
// Inline marks: **bold**, `code`, {fig:key} for "사진 N". `only`: the variants of the post a part belongs to.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { plain, boardPieces } from '../../turbo/article/board.mjs';
import { dumbbell, times } from '../../turbo/article/charts.mjs';
import { TESSVM, FRAMES, tessvmRuns, pictureRuns } from './tessvm.mjs';

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.join(HERE, '..', '..', '..');
export const DEST = path.join(ROOT, '노하우 팁', '엔트리 가속기 1.13');
export const EXAMPLE = 'GPU 예제.ent';
export const VERSION = '1.13';
// the version the runs against tessvm were made with; samecode.mjs shows that VERSION compiles those works to the same code
const MEASURED = '1.12';
// G: with the repository's address, S: with the Web Store's, SG: both, N: neither
export const VARIANTS = ['G', 'N', 'S', 'SG'];
export const STORE = '{STORE}';
export const REPO = 'https://github.com/spyoham/entry_3d';
const stay = JSON.parse(fs.readFileSync(path.join(HERE, 'out', 'stay.json'), 'utf8'));
const shots = JSON.parse(fs.readFileSync(path.join(HERE, 'shots', 'shots.json'), 'utf8'));

const data = (...p) => `data:image/png;base64,${fs.readFileSync(path.join(...p)).toString('base64')}`;
const table = (head, rows, cls = '') => `<table class="${cls}"><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => `<td${i && i === r.length - 1 ? ' class="best"' : ''}>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];
const stayed = (kind) => middle(stay[kind].map((r) => r.ms)).toFixed(1);
const short = (name) => name.replace(/^엔트리 /, '').replace(/ v\d+\.[\d.]+$/, '').replace(/ \(.*\)$/, '');
// blocks written as words: [kind, text, inner blocks, remark]
const blocks = (list) => `<div class="blocks">${list.map(([kind, text, inner, remark]) => `<div class="b ${kind}"><div class="line"><span>${text}</span>${remark ? `<em>${remark}</em>` : ''}</div>${inner ? blocks(inner) : ''}</div>`).join('')}</div>`;

export function makeDoc() {
    const parts = [];
    const add = (p) => parts.push(p);
    const h2 = (text) => add({ t: 'h2', text });
    const p = (text, only) => add({ t: 'p', text, ...(only ? { only } : {}) });
    const ul = (...items) => add({ t: 'ul', items });
    const fig = (f) => add({ t: 'fig', ...f });

    p('처음 보는 분께: 엔트리 가속기는 작품 페이지의 실행 화면을 더 빠른 실행기로 바꿔 주는 무료 확장 프로그램입니다. 설치하고 작품 페이지를 열면 되고, 작품을 고칠 필요는 없습니다. 이 글의 숫자는 모두 제 컴퓨터(i5-13600KF, RTX 4070)의 크롬에서, 장마다 제목에 적은 버전으로 잰 값입니다. ms는 1000분의 1초입니다.');

    h2('한눈에 보기');
    ul('1.13: 그래픽 카드에 머무는 리스트. 큰 맵이나 앞 그림을 카드에 두고 이어 쓰므로, 카드로 그리는 작품이 더 빨라집니다. 아주 긴 함수의 그림이 까맣게 나오던 문제도 고쳤습니다.',
        '1.11과 1.12: 그래픽 카드로 계산. 이름이 $GPU로 시작하는 함수의 반복을 그래픽 카드(WebGL)가 계산합니다.',
        '1.10: 여러 스레드. 계산이 아주 많은 작품을 CPU 코어 여러 개가 나눠서 계산합니다. 작품은 고칠 것이 없습니다.',
        '1.9: 저장. 작품이 맵, 기록, 설정을 보는 사람의 브라우저에 저장하고 다음에 이어서 씁니다.',
        '1.8: 숫자를 많이 다루는 함수와 반복이 빨라졌습니다(WebAssembly).',
        '1.7: 키보드의 모든 키와 마우스 단추 하나하나를 작품이 알 수 있습니다.',
        '고친 것: 안 나오던 그림과 소리, 표(데이터 분석) 블록, 긴 글상자 때문에 멈추던 문제 등(7장).',
        `tessvm과의 비교: 지금의 tessvm ${TESSVM}와 같은 작품을 돌려 견주었습니다(6장).`);
    p('그래픽 카드, 여러 스레드, 1.8의 속도 개선은 계산 방식이 "JS 연산"일 때만 쓰입니다. 처음 설정은 "엔트리 연산"이니, 계산이 많은 작품은 화면 아래 막대에서 "JS 연산"으로 바꿔 보세요. JS 연산은 소수의 끝자리가 엔트리와 다를 수 있습니다.');

    // ---------- 1 ----------
    h2('1. 그래픽 카드에 머무는 리스트 (1.13)');
    p('가속기는 이름이 $GPU로 시작하는 함수의 반복을 그래픽 카드로 계산합니다(쓰는 법은 2장). 지금까지는 함수를 부를 때마다 리스트에서 바뀐 곳을 찾아 카드로 보내고, 카드가 쓴 것은 모두 돌려받았습니다. 그림이나 맵이 크면 계산보다 이렇게 주고받는 시간이 더 걸리기도 했습니다.');
    p('1.13부터는 리스트 이름도 "$GPU_지형"처럼 $GPU로 시작하게 지으면, 한 번만 보내고 카드에 그대로 둡니다. $GPU 함수가 그 리스트에 쓴 것도 카드에 남아서 다음 함수나 다음 프레임이 바로 읽습니다. 칸이 수백만 개인 맵이나, 앞 그림을 이어 쓰는 그림에 알맞습니다.');
    fig({ key: 'circuit', name: '광선 서킷', title: '그래픽 카드로 그린 "광선 서킷" v0.5', sub: '엔트리 블록으로 만든 레이싱 게임입니다. 맵과 차와 앞 그림을 모두 카드에 머무는 리스트에 둡니다', photo: true,
        body: `<img class="wide" src="${data(ROOT, '_work', 'circuit', 'pic', 'v05_line.jpg').replace('image/png', 'image/jpeg')}" alt="라구나 세카의 코너로 들어가는 빨간 차">`,
        note: '사진의 자료: 차 모델은 Hari31의 Chevrolet Corvette C8(Sketchfab, CC BY 4.0)을 고쳐 썼고, 길과 건물의 자리는 OpenStreetMap 기여자의 자료(ODbL)입니다.' });
    p('이 기능은 제 작품 "광선 서킷"을 만들면서 넣었습니다. 화면에 낼 값만 돌려받게 하자, 1600x900 그림 한 장에서 카드를 기다리고 받아 오는 시간이 14.5 ms에서 10.7 ms로 줄고 1초에 그리는 장 수는 45장에서 58장으로 늘었습니다.');
    p(`간단한 작품으로도 재 보았습니다. ${stay.map}x${stay.map}칸짜리 지형 위로 광선을 따라가며 ${stay.width}x${stay.height} 그림을 그리고 앞 그림과 섞는 작품입니다. 블록은 그대로 두고 리스트 세 개의 이름만 $GPU로 시작하게 바꾸자, 한 프레임이 ${stayed('plain')} ms에서 ${stayed('stays')} ms가 됐습니다(${stay.plain.length}번씩 잰 가운데 값).`);
    fig({ key: 'stay', name: '카드에 머무는 리스트', title: '카드에 머무는 리스트를 쓰는 모양', sub: '블록을 글로 옮긴 것입니다. 프레임마다 세 함수를 차례로 부릅니다',
        body: blocks([
            ['fn', '함수 <b>$GPU 그리기</b>', [['flow', '점마다 한 바퀴씩 반복하기', [
                ['var', 'i 에 1 만큼 더하기'],
                ['calc', '<b>$GPU_지형</b> 을 읽어서 이 점의 색을 계산하기', null, '맵은 처음에 한 번만 보냄'],
                ['var', '<b>$GPU_새그림</b> 의 i 번째 항목을 (색 과 <b>$GPU_앞그림</b> 의 i 번째 항목 을 섞은 값) 으로 바꾸기'],
            ]]]],
            ['fn', '함수 <b>$GPU 남기기</b>', [['flow', '점마다 한 바퀴씩 반복하기', [
                ['var', 'i 에 1 만큼 더하기'],
                ['var', '<b>$GPU_앞그림</b> 의 i 번째 항목을 (<b>$GPU_새그림</b> 의 i 번째 항목) 으로 바꾸기', null, '다음 프레임에 씀'],
            ]]]],
            ['fn', '함수 <b>$GPU 보여주기</b>', [['flow', '점마다 한 바퀴씩 반복하기', [
                ['var', 'i 에 1 만큼 더하기'],
                ['var', '$SCREEN 의 i 번째 항목을 (<b>$GPU_새그림</b> 의 i 번째 항목) 으로 바꾸기', null, '이것만 돌려받음'],
            ]]]],
        ]),
        note: '화면에 낼 $SCREEN만 카드에서 돌려받습니다. 그래서 $SCREEN에 쓰는 일은 이렇게 마지막 함수에 따로 두는 것이 빠릅니다.' });
    p('쓸 때 지킬 것입니다.');
    ul('처음에 값을 채운 다음에는 $GPU 함수만 그 리스트에 씁니다. 다른 블록으로 값을 바꿨다면 변수 $GPU_SEND에 1을 더하세요. 그러면 카드에 새로 보냅니다. 리스트의 길이가 바뀌면 저절로 새로 보냅니다.',
        '$GPU 함수가 쓸 때는 바퀴마다 다음 항목을 차례로 하나씩 써야 합니다. 그렇지 않은 반복은 CPU가 계산합니다.',
        '그래픽 카드로 돌고 있을 때 $GPU 함수가 아닌 블록에서 그 리스트를 읽으면 옛 값이 나옵니다. 다른 블록에서 읽을 결과는 이름이 $GPU로 시작하지 않는 리스트에 담으세요.',
        '리스트 하나는 16,777,216칸까지, $GPU 함수가 읽는 리스트를 모두 더해서는 6700만 칸까지입니다(카드에 따라 다릅니다).',
        '변수 $GPU_LISTS를 만들어 두면 이 기능을 쓸 수 있을 때 1이 됩니다. 변수 $GPU_LEFT에는 아직 준비하고 있는 반복의 수가 들어갑니다. $GPU 함수가 여럿이면 $GPU_STATE가 2이고 $GPU_LEFT가 0일 때 모두 준비된 것입니다.');
    p('$GPU를 쓰지 않는 작품은 1.12 때와 똑같이 돕니다.');

    // ---------- 2 ----------
    h2('2. 그래픽 카드로 계산하기 (1.11, 1.12)');
    p('점 하나하나의 색을 계산하는 레이트레이싱처럼, 서로 상관없는 계산을 아주 많이 되풀이하는 작품을 위한 기능입니다. 보통은 반복을 한 바퀴씩 차례대로 돌지만, 그래픽 카드는 많은 바퀴를 한꺼번에 계산합니다.');
    fig({ key: 'city', name: '그래픽 카드로 그린 유리 도시', title: '그래픽 카드로 그린 "유리 도시" v0.6', sub: '엔트리 블록으로 만든 게임입니다. 점마다 광선을 8개씩 쏜 "최고" 화질의 그림입니다', photo: true,
        body: `<img class="wide" src="${data(ROOT, '_work', 'glasscity', 'pic', 'v06_evening_gpu3.png')}" alt="저녁의 광장: 유리 건물과 거울 바닥">` });
    p('제 작품 "유리 도시"의 시가지에서 CPU(12스레드)는 864x486 크기로, 그래픽 카드는 1712x963 크기로 1초에 60장 넘게 그렸습니다("빠름" 화질). 점의 개수로는 약 3.9배입니다. 다른 세 장면에서는 3.6배에서 4.5배였습니다.');
    fig({ key: 'gpu', name: '그래픽 카드 예제', title: '거울 공 24개, 960x540 그림 한 장을 계산하는 시간', sub: '첨부한 예제 작품입니다. 반사는 다섯 번까지 따라갑니다',
        body: `<div class="side"><img src="${data(HERE, 'shots', 'gpu.png')}" alt="거울 공 예제가 도는 실행 화면">${table(['무엇으로', '시간'], [['CPU, 스레드 1개', '145 ms'], ['CPU, 스레드 12개', '24~26 ms'], ['<b>그래픽 카드</b>', '<b>11~13 ms</b>']], 'times')}</div>`,
        note: `시간은 실제 화면에서 확장 프로그램으로 잰 값입니다. 그래픽 카드는 얼마나 바쁘게 일하는지에 따라 속도가 달라져서, 사진을 찍을 때는 막대에 ${Math.round(Number(shots.gpu.info.match(/([\d.]+) ms/)[1]))} ms로 나왔습니다.` });
    p('쓰는 법: 함수 이름을 "$GPU 그리기"처럼 $GPU로 시작하게 짓고, 그 안에 반복을 넣으면 됩니다. 나머지는 가속기가 알아서 합니다.');
    fig({ key: 'gpufn', name: 'GPU 함수의 모양', title: '$GPU 함수의 모양', sub: '블록을 글로 옮긴 것입니다. 점 하나가 안쪽 반복의 한 바퀴입니다',
        body: blocks([['fn', '함수 <b>$GPU 그리기</b>', [
            ['var', 'i 를 0 으로 정하기'], ['var', 'y 를 0 으로 정하기'],
            ['flow', '(세로 크기) 번 반복하기', [
                ['var', 'x 를 0 으로 정하기'],
                ['flow', '(가로 크기) 번 반복하기', [
                    ['var', 'i 에 1 만큼 더하기'],
                    ['calc', 'x 와 y 로 이 점의 색을 계산하기', null, '반복, 만일, 다른 함수, 리스트 읽기도 됨'],
                    ['var', '$SCREEN 의 i 번째 항목을 색 으로 바꾸기'],
                    ['var', 'x 에 1 만큼 더하기'],
                ]],
                ['var', 'y 에 1 만큼 더하기'],
            ]],
        ]]]),
        note: '$SCREEN은 점마다의 색을 담는 리스트입니다. 색은 빨강 곱하기 65536 더하기 초록 곱하기 256 더하기 파랑입니다. 그림의 크기를 변수 $SCREEN_W와 $SCREEN_H에 넣고, 다 그릴 때마다 변수 $SCREEN_FRAME에 1을 더하면 가속기가 화면에 보여 줍니다. 결과를 다른 리스트에 담아도 됩니다.' });
    p('지킬 것은 하나입니다. 어느 바퀴도 다른 바퀴의 결과를 쓰지 않아야 합니다.');
    ul('계산에 쓰는 변수는 바퀴마다 읽기 전에 먼저 값을 정합니다. x, y, i처럼 바퀴마다 같은 만큼 늘어나는 변수는 그대로 써도 됩니다.',
        '읽는 리스트와 쓰는 리스트를 나눕니다. 리스트는 "모든 오브젝트에서 사용"으로 만든 것만 됩니다.',
        '글자, 기다리기, 신호, 오브젝트를 움직이는 블록, 초시계, 마우스 좌표는 이 반복 안에서 쓸 수 없습니다. 초시계와 마우스 좌표는 반복 앞에서 변수에 담아 두면 됩니다.',
        '변수 $GPU_STATE를 만들어 두면 지금 상태가 들어갑니다. 2는 그래픽 카드가 계산하는 중, 1은 준비하는 중, 0은 CPU가 계산하는 중입니다. 준비하는 동안에는 CPU가 대신 계산하므로, 2가 될 때까지는 작은 그림을 그리게 하면 좋습니다.');
    p('그래픽 카드가 없거나 옮길 수 없는 모양이면 CPU가 같은 블록을 계산합니다. 막대의 WebGL 글자에 마우스를 올리면 함수마다 걸린 시간이나 옮기지 못한 까닭이 나옵니다.');
    p('미리 알아 둘 것도 있습니다.');
    ul('그래픽 카드의 숫자는 덜 정밀합니다. 소수는 7자리쯤, 정수는 16,777,216까지만 정확합니다. 그래서 저절로 켜지 않고, 작품을 만든 사람이 함수 이름으로 고르게 했습니다. 처음에 CPU의 답과 견주어 보고 20% 넘게 다르면 쓰지 않습니다.',
        '준비하는 시간이 있습니다. 예제는 0.1초이고, 유리 도시처럼 아주 큰 함수는 1분쯤입니다. 그동안에도 작품은 돌아갑니다. 1.12에서 이 시간을 크게 줄였고, 크롬을 끄기 전까지는 다시 열어도 바로 씁니다.',
        '작은 그림에서는 이득이 없을 수 있습니다. 예제를 400x225로 줄이면 CPU 12스레드(4.5 ms)가 그래픽 카드(5.7 ms)보다 조금 빨랐습니다.',
        'RTX 4070에서만 재 보았습니다. 노트북의 내장 그래픽에서는 얼마나 빠른지 아직 모릅니다. 써 보신 분은 댓글로 알려 주시면 고맙겠습니다.');
    p(`바로 해 보려면 이 글에 첨부한 "${EXAMPLE}" 파일을 받으세요. 크롬 주소창 옆의 가속기 아이콘을 누르고 "작품 파일(.ent) 열어서 실행하기"로 연 다음, 계산 방식을 "JS 연산"으로 바꾸고 시작하면 됩니다.`);

    // ---------- 3 ----------
    h2('3. 여러 스레드 (1.10)');
    p('요즘 CPU에는 코어가 여러 개 있지만, 전에는 작품을 코어 하나로만 계산했습니다. 이제 JS 연산에서는 무거운 반복을 찾아서 여러 코어에 나눠 맡깁니다. 작품은 고칠 것이 없습니다.');
    fig({ key: 'threads', name: '여러 스레드', title: '스레드 1개와 12개', sub: 'JS 연산, i5-13600KF에서 쟀습니다',
        body: table(['작품', '무엇을 쟀나', '스레드 1개', '스레드 12개', '차이'], [
            ['유리 도시 v0.3', '6초 뒤 그림 크기', '416x234', '1056x594', '점 6.4배'],
            ['레이트레이서 v2.0', '6초 뒤 점마다 쏜 광선', '7개', '50~53개', '약 7배'],
            ['이미지 생성 AI v1.0', '프레임 하나의 계산 시간', '63 ms', '30~39 ms', '1.6~2.1배'],
        ], 'threads'),
        note: '유리 도시와 레이트레이서는 프레임 수를 지키면서 그림의 질을 스스로 정하는 작품입니다. 그래서 빨라진 만큼 그림이 좋아집니다.' });
    p('반복을 나눠도 되는지는 블록만 보고는 알 수 없습니다. 그래서 가속기는 뒤쪽 바퀴를 미리 계산해 두고, 앞쪽 바퀴의 결과와 어긋나지 않는지 차례대로 확인합니다. 어긋났으면 그 부분을 버리고 다시 계산합니다. 그래서 결과는 스레드 1개로 돌릴 때와 끝자리까지 같습니다.');
    ul('계산이 적은 보통 작품, 바로 앞 바퀴의 결과가 꼭 필요한 반복, 글자나 오브젝트를 다루는 반복은 빨라지지 않습니다. 이런 것은 전처럼 스레드 1개로 돕니다.',
        '크롬과 엣지 137쯤부터 됩니다. 쓰고 있는 스레드 수는 막대에 나옵니다.',
        '코어를 많이 쓰므로 노트북은 배터리가 더 빨리 닳을 수 있습니다. 확장 아이콘의 창에서 끌 수 있고, 켜거나 끈 뒤에는 엔트리 페이지를 새로 고쳐야 합니다.',
        '스레드끼리 메모리를 함께 쓰려면 브라우저가 요구하는 설정이 있어서, 이 기능과 JS 연산이 켜져 있는 동안 엔트리 페이지의 응답에 머리글 하나(Document-Isolation-Policy)를 붙입니다. 만들기 화면에는 붙이지 않습니다.');

    // ---------- 4 ----------
    h2('4. 저장 (1.9)');
    p('작품이 맵, 최고 점수, 설정 같은 것을 보는 사람의 브라우저에 저장합니다. 공유 변수와 달리 사람마다 따로 저장되고, 로그인하지 않아도 되고, 큰 리스트도 됩니다.');
    fig({ key: 'save', name: '저장하는 작품의 모양', title: '저장하는 작품의 모양', sub: '블록을 글로 옮긴 것입니다',
        body: `<div class="two">${blocks([['start', '시작하기 버튼을 클릭했을 때', [
            ['flow', '만일 (@맵 항목 수) = 0 이라면', [['fn', '새 맵 만들기']], '처음 하는 사람'],
            ['fn', '게임 시작'],
        ]]])}${blocks([['start', '저장 키를 눌렀을 때', [
            ['flow', '만일 (@확장프로그램) = 1 이라면', [['fn', '함수 <b>@저장</b>'], ['look', '"저장했습니다" 를 2 초 동안 말하기']]],
        ]]])}</div>` });
    ul('이름이 @로 시작하는 변수와 리스트가 저장됩니다. "모든 오브젝트에서 사용"으로 만들어야 합니다.',
        '함수 @저장을 부르면 저장하고, 다 될 때까지 기다립니다. @비동기저장은 기다리지 않습니다. 두 함수는 속이 비어 있어도 됩니다.',
        '다음에 작품을 열면 시작하기를 누르기 전부터 저장한 값이 들어 있습니다.',
        '변수 @확장프로그램은 저장할 수 있을 때 1이 됩니다.',
        '확장 아이콘의 창에서 작품별로 지우거나 파일로 옮길 수 있습니다. 확장 프로그램을 지우면 저장한 것도 사라지니, 아까운 것은 파일로 내보내 두세요.');
    p('이름과 방식은 tessvm과 똑같이 맞췄습니다. tessvm에 맞춰 만든 작품은 고치지 않아도 저장되고, 저장한 것을 파일로 서로 옮길 수도 있습니다.');

    // ---------- 5 ----------
    h2('5. 그 밖에 빨라지고 늘어난 것 (1.7, 1.8)');
    ul('1.8에서는 숫자만 다루는 무거운 함수와 반복을 자바스크립트 대신 WebAssembly로 번역합니다(JS 연산). 스레드를 쓰지 않아도 레이트레이서 v1.3.1은 4.3배, 이미지 생성 AI와 유리 도시 v0.3은 1.3배 빨라졌습니다. 결과는 끝자리까지 같습니다. 계산이 적은 작품은 달라지지 않습니다.',
        '1.7에서는 엔트리의 키 목록에 없는 키(F1에서 F12, Home, End, Delete, 숫자판의 기호 등)도 작품이 알 수 있습니다. 키의 번호는 tessvm과 같습니다.',
        '1.7에서는 마우스 단추 여러 개를 함께 누르거나 하나만 뗄 때도 $M_BUTTONS 변수로 바로 압니다.',
        '1.7에서는 오프라인 엔트리로 만든 작품 파일을 열 때, 파일에 들어 있지 않은 엔트리봇 그림과 강아지 소리도 나옵니다.');
    fig({ key: 'popup', name: '설정 창', title: '지금의 설정 창', sub: '크롬 주소창 옆의 확장 아이콘을 누르면 나옵니다. 파란 테두리가 1.6 뒤로 늘어난 곳입니다',
        body: (() => {
            const s = shots.popup, top = 288, k = 1.25;
            const mark = (r) => `<i style="left:${(r.x - 5) * k}px;top:${(r.y - top - 2) * k}px;width:${(r.w + 10) * k}px;height:${(r.h + 2) * k}px"></i>`;
            return `<div class="popup" style="width:${s.w * k}px;height:${(s.h - top) * k}px"><img src="${data(HERE, 'shots', 'popup.png')}" alt="설정 창" style="width:${s.w * k}px;margin-top:${-top * k}px">${[s.threads, s.webgl, { ...s.saves, x: 19, w: 290 }].map(mark).join('')}</div>`;
        })() });

    // ---------- 6: against tessvm (tessvm.mjs, picture.mjs) ----------
    h2('6. tessvm과 견주면');
    const tv = tessvmRuns();
    const TV_MIN = 50;      // ms on tessvm's side: below it the accelerator's side is a few ms, mostly warm-up
    const rowsOf = (mode) => tv.filter((w) => w[mode].same && middle(w[mode].runs.map((r) => r.ref)) >= TV_MIN)
        .map((w) => ({ label: short(w.name), now: middle(w[mode].runs.map((r) => r.ref)), next: middle(w[mode].runs.map((r) => r.mine)), ratio: Math.min(...w[mode].runs.map((r) => r.ref / r.mine)) }))
        .sort((a, b) => b.now - a.now);
    const tvE = rowsOf('entry'), tvJ = rowsOf('js');
    const runs = Math.min(...tv.flatMap((w) => [w.entry.runs.length, w.js.runs.length]));
    if (tvE.length < 8 || tvJ.length < 6 || runs < 3) throw new Error(`too little measured against tessvm: ${tvE.length} and ${tvJ.length} works, ${runs} runs`);
    const said = (rows) => { const r = rows.map((x) => x.ratio); return `${times(Math.min(...r))}에서 ${times(Math.max(...r))}`; };
    const sharing = tv.filter((w) => tvJ.some((r) => r.label === short(w.name)) && w.js.runs.some((r) => r.shared > 0)).map((w) => short(w.name));
    if (sharing.length !== 1) throw new Error('the note names one work that uses threads: ' + sharing);
    const pic = pictureRuns();
    const secs = (list) => { const s = Math.round(middle(list)); return s < 60 ? `${s}초` : `${Math.floor(s / 60)}분 ${s % 60}초`; };
    p(`엔트리 작품을 빨리 돌려 주는 확장 프로그램으로는 tessvm이 먼저 나와 있습니다. 가속기 1.6 때는 tessvm 0.4.39와 견주었는데, 그 뒤로 둘 다 바뀌었습니다. 특히 tessvm은 $TESSVM 변수를 둔 작품에만 쓰던 빠른 방식을 이제 모든 작품에 씁니다. 그래서 지금 웹스토어에 있는 tessvm ${TESSVM}와 다시 쟀습니다(2026년 12월 23일, 가속기 ${MEASURED}). 1.13에서 바뀐 것은 $GPU에 관한 것뿐입니다. 견준 작품 ${tv.length}개는 1.13이 번역한 코드도 ${MEASURED}와 글자 하나까지 같아서, 이 숫자를 그대로 씁니다.`);
    fig({ key: 'tessvm', name: 'tessvm과 견준 것', title: `같은 ${FRAMES}프레임을 계산하는 데 든 시간`, sub: '단위 ms. 가로축은 한 칸에 10배씩 커지는 눈금입니다. 왼쪽일수록 빠릅니다',
        body: `<div class="legend"><span><i class="s3"></i>tessvm ${TESSVM}</span><span><i class="s1"></i>엔트리 가속기 ${MEASURED}</span></div>${dumbbell({ groups: [
            { title: '엔트리 연산 (가속기의 처음 설정)', rows: tvE },
            { title: 'JS 연산 (스레드 12개까지)', rows: tvJ },
        ], domain: [10, 10000 ** (Math.max(...tvE.map((r) => r.now)) > 3000 ? 1 : 0.875)], unit: 'ms', label: '작품별 계산 시간: tessvm과 가속기', labelW: 170, nowName: `tessvm ${TESSVM}`, nextName: '가속기', nowCls: 's3' })}`,
        note: `두 실행기를 크롬의 한 페이지에서 한 프레임씩 번갈아 돌리면서, 프레임마다 변수와 리스트가 모두 같은지 확인했습니다. ${runs}번 돌려서 시간은 가운데 값을, 배수는 가장 낮은 값을 적었습니다. 화면을 그리는 시간은 양쪽 모두 뺐습니다. 작품 ${tv.length}개 가운데 값이 끝까지 같고(소수는 10억분의 1까지) tessvm에서 ${TV_MIN} ms 넘게 걸린 것만 그렸습니다. 이 150프레임 동안 스레드를 나눠 쓴 작품은 ${sharing.join(', ')}뿐입니다.` });
    p(`처음 설정인 엔트리 연산으로 ${said(tvE)}, JS 연산으로 ${said(tvJ)} 빨랐습니다. 견준 작품은 제가 만든 것이 대부분이라 다른 작품에서는 다를 수 있습니다. 계산이 적은 작품은 둘 다 넉넉히 빨라서 차이가 보이지 않습니다.`);
    fig({ key: 'elephant', name: '이미지 생성 AI로 견준 것', title: '이미지 생성 AI v1.0으로 512x512 그림 한 장을 끝까지 그린 시간', sub: '같은 말("#385")과 같은 씨앗으로 그렸습니다. 세 가지 모두 그림이 점 하나까지 같습니다',
        body: `<div class="side small"><img src="${data(HERE, 'shots', 'elephant.png')}" alt="작품이 그린 코끼리 그림">${table(['무엇으로', '시간'], [[`tessvm ${TESSVM}`, secs(pic.tessvm)], ['가속기, 엔트리 연산', secs(pic.entry)], ['<b>가속기, JS 연산 (스레드 12개)</b>', `<b>${secs(pic.js)}</b>`]], 'times')}</div>` });
    p(`이 작품은 차이가 유난히 큰 경우입니다. 위의 ${FRAMES}프레임은 자료를 푸는 시작 부분이라 차이가 작지만, 그림을 그리는 동안에는 아주 큰 계산이 이어집니다. JS 연산은 그것을 스레드 12개로 나눠서 합니다. tessvm과 엔트리 연산은 한 번씩, JS 연산은 두 번 쟀습니다.`);
    p('빠르기 말고 다른 점도 있습니다.');
    ul('tessvm이 나은 것: 번역, 읽어주기, 음성 인식 블록이 됩니다. 가속기에서는 읽어주기는 소리가 나지 않고, 번역은 원문을 그대로 돌려주고, 음성 인식은 아직 없습니다. 이런 블록을 쓰는 작품은 tessvm으로 보세요.',
        '가속기에만 있는 것: 여러 스레드, 그래픽 카드 계산($GPU), 점마다 색을 정해 그리는 화면($SCREEN).',
        '둘 다 되는 것: 저장(4장), 마우스 잠금, 클립보드 같은 특별한 변수. tessvm에 맞춰 만든 작품도 가속기에서 돕니다.');

    // ---------- 7 ----------
    h2('7. 고친 것');
    ul('아주 긴 $GPU 함수의 그림이 윈도에서 까맣게 나오거나 벽이 사라지는 일이 있었습니다(1.13). 윈도가 그런 함수를 그래픽 카드용 프로그램으로 바꾸다가 틀리는 것이 까닭이었습니다. 이제 카드의 답이 CPU와 다르면 다른 꼴로 한 번 더 만들어 봅니다. 그런 작품은 준비하는 시간이 그만큼 길어집니다.',
        '사이트의 작품에서 벡터 그림이 안 나왔습니다(1.6.1). 인기 작품 10개를 살펴보니 그림과 소리 1,453개 가운데 442개가 빠져 있었습니다. 고친 뒤에는 공개 작품 60개의 그림과 소리 16,896개를 모두 불러왔습니다.',
        '오래된 작품의 일부 소리가 안 났습니다(1.6.1).',
        '아주 긴 글을 담은 글상자가 한꺼번에 여럿 나타나면 페이지가 몇 초씩 멈췄습니다(1.7.2). 시험한 작품에서 가장 긴 멈춤이 12초에서 0.05초로 줄었습니다.',
        '표(데이터 분석) 블록이 엔트리와 다르게 움직이는 곳이 있었습니다(1.9.1). 예를 들어 표에 없는 값을 찾으면 null이 나와야 하는데 0이 나왔습니다. 표 블록을 모두 실제 엔트리 엔진과 견주어 고쳤고, 시험 작품 84개에서 값이 모두 같습니다.',
        '표에서 값을 찾는 블록이 약 7배 빨라졌습니다(1.9.2). 숫자가 든 칸에서 글자를 찾을 때의 이야기입니다.',
        '프레임 하나를 계산하는 데 아주 오래 걸리는 작품에서 페이지가 아예 답하지 않던 문제를 고쳤습니다(1.11).');

    // ---------- 8 ----------
    h2('8. 받는 법과 업데이트');
    p('크롬 웹스토어에서 받습니다.', ['S', 'SG']);
    add({ t: 'addr', url: STORE, only: ['S', 'SG'] });
    ul('웹스토어에서 이미 설치했다면 크롬이 알아서 업데이트합니다. 바로 받으려면 주소창에 chrome://extensions 를 넣어 열고, 오른쪽 위의 "개발자 모드"를 켠 뒤 "업데이트"를 누르세요.',
        `같은 화면에서 버전이 ${VERSION}인지 볼 수 있습니다. 웹스토어의 심사가 끝나기 전에는 예전 버전이 나올 수 있습니다.`,
        '업데이트한 뒤에는 열려 있던 엔트리 페이지를 새로 고칩니다.',
        'tessvm 확장을 함께 쓰고 있다면 둘 중 하나만 켜 두세요.');
    p('소스 코드와 자세한 설명은 깃허브에 있습니다. "엔트리 가속기" 폴더가 확장 프로그램입니다.', ['G', 'SG']);
    add({ t: 'addr', url: REPO, only: ['G', 'SG'] });
    p('엔트리의 공식 프로그램이 아니라 제가 따로 만든 것입니다. 인공지능 블록과 하드웨어 블록은 아직 없습니다. 안 도는 작품이나 엔트리와 다르게 도는 작품을 찾으면 작품 주소와 함께 댓글로 알려 주세요.');

    const doc = {
        title: `엔트리 가속기 ${VERSION}: 그래픽 카드에 머무는 리스트로 더 빨라졌습니다`,
        sub: `엔트리 작품을 빠르게 돌려 주는 크롬 확장 프로그램 "엔트리 가속기"가 ${VERSION}이 됐습니다. 새로 생긴 것을 먼저 소개하고, 1.6 뒤로 바뀐 것도 모았습니다.`,
        parts,
    };
    parts.filter((x) => x.t === 'fig').forEach((f, i) => { f.no = i + 1; });
    return doc;
}

// what the site's check is asked about, and a sum that tells whether the text is still the one that was checked
export const textsOf = (doc) => ({ title: plain(doc.title), variants: Object.fromEntries(VARIANTS.map((v) => [v, boardPieces(doc, v).filter((x) => x.kind === 'text').map((x) => x.text)])) });
