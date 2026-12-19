// The numbers of the write-up and where each comes from.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.join(HERE, '..', '..', '..');
export const DEST = path.join(ROOT, '노하우 팁', '엔트리 가속기');
const json = (...p) => JSON.parse(fs.readFileSync(path.join(...p), 'utf8'));

export const VERSION = json(ROOT, '엔트리 가속기', 'manifest.json').version;
export const MACHINE = 'i5-13600KF';

// ---- multiply and add: how many million a second ----
// The site's engine: out/mac-entry.json, what `node article/macentry.mjs` measured in a page like a work's player
// (2026-12-19; the best frame of each phase over the runs). In the editor page the same engine gave the same numbers
// the day before (0.081 and 0.060, _work/turbo/out/mac.json).
// The development build: _work/turbo/out/mac.json (measured 2026-12-18 in the editor page for the write-up on the
// new engine, the same bench work). The accelerator: node test/macbench.mjs --browser, three runs on 2026-12-19
// with v1.6, and two more with --tessvm (lowest and highest of all).
// tessvm: out/mac-tessvm-0.4.39.txt (2026-12-19, the same Chromium). tessvm runs a work that declares a $TESSVM
// variable on its fast paths, so the bench is given twice: as it is, and with that variable (tessvmFast).
// The accelerator's numbers are the same with and without the variable.
const mac = json(HERE, '..', '..', 'turbo', 'out', 'mac.json');
const macEntry = json(HERE, 'out', 'mac-entry.json');
const siteBest = (k) => Math.max(...macEntry.map(r => r.mps[k]).filter(v => v > 0));
export const MAC = {
    site: { var_int: siteBest('var_int'), list_flt: siteBest('list_flt') },
    dev: { var_int: mac['dev-turbo'].mps.var_int, list_flt: mac['dev-turbo'].mps.list_flt },
    tessvm: { var_int: [20.1, 20.3], list_flt: [4.9, 5.0] },
    tessvmFast: { var_int: [359, 372], list_flt: [10.4, 10.5] },
    entry: { var_int: [890, 931], list_flt: [15.6, 16.1] },
    js: { var_int: [890, 931], list_flt: [569, 602] },
};
export const SITE_ENGINE = '4.0.26';
export const DEV_ENGINE = '4.0.27-dev.12';

// ---- real works: the same frames on the real Entry engine and on the accelerator ----
// out/works-times.N.txt is what `node test/real/works.mjs --frames 150 --times work.ent ...` printed, one file a
// run: for every work whether all values agreed, and the time each side took for the frames. The computer's speed
// moves between runs (by up to three times on this one, both sides alike), so a work's numbers all come from one
// run, the one in which Entry was fastest; `ratios` holds accelerator's gain in every run.
export function worksTimes() {
    const files = fs.readdirSync(path.join(HERE, 'out')).filter(f => /^works-times\.\d+\.txt$/.test(f)).sort();
    const works = new Map();
    for (const f of files) {
        for (const line of fs.readFileSync(path.join(HERE, 'out', f), 'utf8').split(/\r?\n/)) {
            const m = line.match(/^(same|DIFF) (.+)\.ent: (\d+) values, (\d+) differ.*\| (\d+) frames: entry ([\d.]+) ms, accelerator ([\d.]+) ms \(\d+x\), js ([\d.]+) ms/);
            if (!m) continue;
            const w = works.get(m[2]) ?? { name: m[2], same: true, values: 0, frames: Number(m[5]), runs: [] };
            w.same = w.same && m[1] === 'same';
            w.values = Number(m[3]);
            w.runs.push({ file: f, entry: Number(m[6]), accel: Number(m[7]), js: Number(m[8]) });
            works.set(m[2], w);
        }
    }
    return [...works.values()].map(w => {
        const best = w.runs.reduce((a, b) => (b.entry < a.entry ? b : a));
        return { ...w, entry: best.entry, accel: best.accel, js: best.js, ratios: w.runs.map(r => r.entry / r.accel), ratiosJs: w.runs.map(r => r.entry / r.js) };
    });
}

// ---- real works against tessvm: both in one page of headless Chromium, frame after frame ----
// out/tessvm-<version>.<mode>.N.txt is what `node test/diff.mjs --browser --frames 150 --tol 1e-9 --mode <mode>
// --ref <that tessvm's folder> --ref-kernel work.ent ...` printed: for every work whether the variables and lists
// agreed after every frame, and the script time of each side. (tessvm-<version>-node.*: the same in Node, kept for
// the record; Node ran the accelerator's code slower than Chromium that day, so its ratios are higher.) A work's times come from the run in which tessvm was fastest;
// `ratios` holds the gain in every run. TESSVM is the version the store served on 2026-12-19 (Chrome's update
// service; the copy is the one Chrome had installed).
export const TESSVM = '0.4.39';
// the works that declare a $TESSVM variable (read from the .ent files on 2026-12-19): tessvm runs these on its fast paths
export const TESSVM_WORKS = new Set(['엔트리 유체 시뮬레이터 v1.0', '이미지 생성 AI v1.0', '블록 월드 v3.5', 'F1 Online 3D v3.3.1', '엔트리 배틀로얄 3D v1.3']);
export function tessvmTimes(version = TESSVM) {
    const files = fs.readdirSync(path.join(HERE, 'out')).filter(f => f.startsWith(`tessvm-${version}.`) && /\.(entry|js)\.\d+\.txt$/.test(f)).sort();
    const works = new Map();
    for (const f of files) {
        const mode = f.slice(`tessvm-${version}.`.length).split('.')[0];
        for (const line of fs.readFileSync(path.join(HERE, 'out', f), 'utf8').split(/\r?\n/)) {
            const m = line.match(/^(same|DIFF) (.+?)\.ent[ :].*\[(\d+) ms vs (\d+) ms\]\s*$/);
            if (!m) continue;
            const w = works.get(m[2]) ?? { name: m[2], entry: { same: true, runs: [] }, js: { same: true, runs: [] } };
            w[mode].same = w[mode].same && m[1] === 'same';
            w[mode].runs.push({ file: f, mine: Number(m[3]), ref: Number(m[4]) });
            works.set(m[2], w);
        }
    }
    const pick = (side) => {
        if (!side.runs.length) return null;
        const best = side.runs.reduce((a, b) => (b.ref < a.ref ? b : a));
        return { same: side.same, tessvm: best.ref, accel: best.mine, ratios: side.runs.map(r => r.ref / r.mine) };
    };
    return [...works.values()].map(w => ({ name: w.name, entry: pick(w.entry), js: pick(w.js) }));
}

// ---- what was compared with what (엔트리 가속기/README.md, "엔트리와 같은지"; each line is a test of _work/accel/test) ----
export const CHECKS = [
    { what: '블록의 동작', detail: '사칙연산, 비교, 글자, 리스트, 반복과 기다리기, 신호, 복제본, 함수, 시작 값', against: '실제 엔트리 엔진', amount: '값 224,743개', test: 'conformance.mjs' },
    { what: '소수 계산', detail: '엔트리가 0.1 + 0.2를 0.3으로 만드는 계산', against: '엔트리가 쓰는 bignumber.js', amount: '숫자 1,600만 쌍', test: 'exact-fuzz.mjs' },
    { what: '확장 블록', detail: '날씨, 축제, 재난 문자, 행동요령. 서버가 답할 때와 답하지 않을 때', against: '실제 엔트리 엔진', amount: '값과 요청 2,027개', test: 'expansion.mjs' },
    { what: '옛 블록', detail: '지금은 꾸러미에 없지만 옛 작품에 남은 블록', against: '실제 엔트리 엔진', amount: '값 181개', test: 'legacy.mjs' },
    { what: '차트에 그릴 것', detail: '막대, 선, 원, 점, 히스토그램', against: '엔트리의 차트 도구', amount: '무작위 표 6,000개', test: 'tablewin.mjs' },
];

// ---- the blocks of the online version's block menu, by category ----
// Counted from the site's engine (the block lists of its categories, blocks that do something when run) against
// the accelerator's source; the expansion blocks as the README counts them. The marking blocks of lessons that
// sit hidden in the start category (12 of them, and switch_scope) are left out: they do not run in a work's player
// on the site either.
export const BLOCKS = [
    { name: '시작', n: 12 }, { name: '흐름', n: 15 }, { name: '움직임', n: 19 }, { name: '생김새', n: 17 },
    { name: '붓', n: 13 }, { name: '글상자', n: 9 }, { name: '소리', n: 16 }, { name: '판단', n: 11 },
    { name: '계산', n: 26 }, { name: '자료', n: 17 }, { name: '함수', n: 2, note: '직접 만든 함수 모두' }, { name: '데이터 분석', n: 17, note: '표, 차트 창' },
    { name: '확장', n: 37, note: '날씨, 축제, 재난, 행동요령' },
];
export const BLOCKS_OLD = 27;      // blocks of older Entry versions that the engine still runs
export const BLOCKS_NOT = [{ name: '인공지능', note: '오디오, 비디오 감지, 인식, 모델 학습' }, { name: '하드웨어', note: '아두이노, 로봇 등' }];

export const shots = () => json(HERE, 'shots', 'shots.json');
export const shot = (key) => 'data:image/png;base64,' + fs.readFileSync(path.join(HERE, 'shots', key + '.png')).toString('base64');
