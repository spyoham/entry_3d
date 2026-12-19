// Everything the write-up quotes, read from the measurement files in ../out (see ../README.md for how each was made).
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
export const HERE = path.dirname(url.fileURLToPath(import.meta.url));
const OUT = path.join(HERE, '..', 'out');
const read = (name) => { const f = path.join(OUT, name); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null; };

// ---- one statement (bench3): microseconds, by engine setting ----
export const B3 = Object.fromEntries(['release', 'npm-dev.2', 'npm-dev.6', 'npm-dev.9', 'npm-dev.10', 'dev-off', 'dev-block', 'dev-turbo', 'dev-fastmath', 'dev-nofastcol']
    .map(c => [c, (read(`bench3.${c}.json`) || { us: {} }).us]));
export const us = (key, cfg = 'release') => B3[cfg][key];
// label in the write-up, key in the files, what to divide by (a recursion is measured as a whole)
export const STATEMENTS = [
    { group: '값을 읽고 계산하기 (결과를 함수의 지역 변수에 넣는 블록 한 개)', rows: [
        ['지역 변수를 1로 정하기', 'local = 1'],
        ['전역 변수 읽기', 'local = global (first)'],
        ['전역 변수 읽기 (변수 300개 중 맨 끝)', 'local = global (last of 300)'],
        ['함수의 매개변수 읽기', 'local = parameter'],
        ['정수 덧셈 a + b', 'local = a + b (whole)'],
        ['소수 덧셈', 'local = c + d (decimal)'],
        ['소수 곱셈', 'local = c x d (decimal)'],
        ['소수 나눗셈', 'local = c / d (decimal)'],
        ['제곱', 'local = square of c'],
        ['루트', 'local = sqrt of c'],
        ['몫', 'local = quotient a / b'],
        ['두 글자 합치기', 'local = join two texts'],
        ['리스트의 37번째 항목', 'local = item 37 of list'],
        ['무작위 수', 'local = random 1..100'],
        ['만일 a > b 라면 (안에 정하기 한 개)', 'if a > b then local = 1'],
    ] },
    { group: '변수와 리스트에 쓰기', rows: [
        ['전역 변수 정하기 (숨긴 변수)', 'global x = 1 (hidden)'],
        ['전역 변수 정하기 (보이는 변수)', 'global xv = 1 (shown)'],
        ['전역 변수에 1만큼 더하기', 'change x by 1'],
        ['리스트 항목 바꾸기 (숨긴 리스트)', 'replace item, hidden list'],
        ['리스트 항목 바꾸기 (보이는 리스트)', 'replace item, shown list'],
        ['리스트 끝에 추가하기, 끝 항목 삭제하기', 'add at end, delete last (each)'],
        ['리스트에 포함되어 있는가 (4,000개, 없는 값)', 'local = list contains (absent, 4000)'],
    ] },
    { group: '함수', rows: [
        ['한 줄짜리 함수 부르기', 'call a one-line function'],
        ['한 줄짜리 함수 부르기 (매개변수 1개)', 'call a one-line function (1 argument)'],
        ['재귀 호출 한 단 (20단 깊이)', 'recursion, 20 deep (per call)', 20],
        ['재귀 호출 한 단 (500단 깊이)', 'recursion, 500 deep (per call)', 500],
    ] },
    { group: '오브젝트', rows: [
        ['x: y: 위치로 이동하기', 'move to x: y:'],
        ['방향 정하기', 'turn to (direction)'],
        ['크기 정하기', 'set size'],
        ['모양 바꾸기', 'change costume'],
        ['투명도 효과 주기', 'change transparency'],
        ['신호 보내기 (받는 곳 없음)', 'send signal (no receivers)'],
        ['오브젝트에 닿았는가 (멀리 있음)', 'local = touching object (far)'],
        ['오브젝트에 닿았는가 (겹쳐 있음)', 'local = touching object (overlapping)'],
        ['벽에 닿았는가 (화면 가운데)', 'local = touching wall (middle)'],
        ['벽에 닿았는가 (벽에 걸침)', 'local = touching wall (at the edge)'],
    ] },
];
export const stmt = (key, cfg, div = 1) => B3[cfg][key] / div;

// ---- unchanged behaviour (bench): the first value of each result ----
const benchOf = (c) => (read(`bench.${c}.json`) || { results: {} }).results;
export const QUIRK = { release: benchOf('release'), turbo: benchOf('dev-turbo'), fastmath: benchOf('dev-fastmath'), block: benchOf('dev-block'), off: benchOf('dev-off') };
export const q = (key, cfg = 'release') => { const v = QUIRK[cfg][key]; return Array.isArray(v) ? v[0] : v; };

// ---- multiply-and-add throughput (macrun): million a second ----
export const MAC = read('mac.json') || {};
// the same work on the extensions, from 엔트리 가속기/README.md of v1.5 (same computer, measured by that project's own harness)
export const ACCEL = '엔트리 가속기 1.5';
export const MAC_EXT = {
    'tessvm 0.4.19': { var_int: 21, list_int: 17, list_int_u8: 17, list_flt: 5 },
    '엔트리 가속기 (엔트리 연산)': { var_int: [890, 931], list_int: 347, list_int_u8: 640, list_flt: 16 },
    '엔트리 가속기 (JS 연산)': { var_int: 931, list_int: 525, list_int_u8: 1463, list_flt: [585, 602] },
};
// first 150 frames of the same works on the extensions (ms), same README
export const WORKS_EXT = {
    '엔트리 레이트레이서 v1.3.1': { tessvm: 1913, accel: [471, 475] },
    'F1 Online 3D v3.3.1': { tessvm: 719, accel: [271, 272] },
    '엔트리 복소함수 그래퍼 v2.1.1': { tessvm: 1165, accel: [218, 230] },
};

// ---- real works (works.mjs) ----
export const WORKS = read('works.json') || {};
export const WORKS20 = read('works20.json') || {};   // the raytracer, 20 frames: the current engine does not finish 150 in seven minutes
// ---- value-returning functions (bench5), two scenes with clones on a graphics card (bench6) ----
export const B5 = Object.fromEntries(['release', 'dev-block', 'dev-turbo'].map(c => [c, (read(`bench5.${c}.json`) || { us: {} }).us]));
export const B6 = Object.fromEntries(['release', 'npm-dev.10', 'dev-turbo'].map(c => [c, read(`bench6.${c}.gpu.json`)]));
export const COL = (read('coltest.gpu.json') || { result: {} }).result;
// ---- drawing side on a real graphics card (bench4), when it was run ----
export const B4 = Object.fromEntries(['release', 'npm-dev.10', 'dev-turbo'].flatMap(c => ['headed', 'gpu', 'headless'].map(m => [`${c}.${m}`, read(`bench4.${c}.${m}.json`)])).filter(([, v]) => v));
export const GEN = read('gen.json') || [];

// ---- facts read off GitHub, npm and the site (2026-12-18/19) ----
export const PRS = [
    { n: 3147, title: '번들 쪼개기', opened: '2026-12-04T02:45:28Z', merged: '2026-12-04T06:06:25Z', add: 42056, del: 34453, files: 387, note: '엔진 파일 18.2 MB → 2.6 MB, 하드웨어 블록은 쓸 때만 받음', build: 'npm-dev.2' },
    { n: 3149, title: '큰 작품 빨리 열기', opened: '2026-12-07T09:37:33Z', merged: '2026-12-14T04:18:58Z', add: 74, del: 3, files: 2, note: '블록 2만 개짜리 작품 여는 시간 8.7초 → 1.1초 (PR에 적힌 값)', build: 'npm-dev.6', side: 'left' },
    { n: 3153, title: '값 블록 컴파일러', opened: '2026-12-11T07:04:27Z', merged: '2026-12-15T06:50:46Z', add: 3776, del: 73, files: 18, note: '계산·비교·변수 읽기를 자바스크립트 식으로', build: 'npm-dev.9', side: 'left' },
    { n: 3156, title: '닿기 판정 범위 줄이기', opened: '2026-12-15T09:41:44Z', merged: '2026-12-16T01:36:47Z', add: 407, del: 31, files: 3, note: '불투명한 부분이 겹친 곳만 읽음', build: 'npm-dev.10', side: 'left' },
    { n: 3160, title: '스크립트 컴파일러', opened: '2026-12-17T06:58:08Z', merged: '2026-12-18T08:24:48Z', add: 7788, del: 178, files: 38, note: '스크립트 전체를 자바스크립트 함수로. 원 글이 다룬 PR', build: 'dev-turbo', side: 'left' },
];
export const RELEASES = [
    ['2025-11-25', '11/25'], ['2026-01-27', '1/27'], ['2026-03-25', '3/25'], ['2026-05-26', '5/26'], ['2026-07-21', '7/21'], ['2026-09-17', '9/17'], ['2026-11-18', '11/18'],
];
export const SITE = { servedBuild: '4.0.26', servedTag: 'v3.20261123.361', lastModified: '2026-11-27', sha1: '29c1d8677dd99c1927ef1d3f869ac4642c7f80e6', devBuild: '4.0.27-dev.12', checked: '2026-12-19' };
