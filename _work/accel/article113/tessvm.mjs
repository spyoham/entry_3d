// The accelerator against tessvm, for the write-up: the same 150 frames of real works in one page of headless
// Chromium, frame after frame with the values compared (test/diff.mjs --browser). The accelerator runs as it does
// for a viewer: the Entry arithmetic, and the JS one with its 12 threads. One run after another, never two at a
// time, and on the fast cores of this computer:
//   cmd //c "start /b /wait /affinity FFF node article113/tessvm.mjs 1 2 3"        (Git Bash; the numbers of the runs)
// The accelerator is the released copy (엔트리 가속기/src), not ../src, which may be in the middle of a change.
// Writes out/tessvm-<version>.<mode>.<run>.txt. tessvm: ../tessvm/rel/<version>, what the store serves.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..', '..', '..');
export const TESSVM = '0.4.55';
export const FRAMES = 150;
export const WORKS = ['엔트리 레이트레이서 v1.3.1', '이미지 생성 AI v1.0', '엔트리 유체 시뮬레이터 v1.0', '블록 월드 v3.5', '엔트리 복소함수 그래퍼 v2.1.1', 'F1 Online 3D v3.3.1',
    '엔트리 배틀로얄 3D v1.3', '3D v5', '경계의 건축가 v1.0', '엔트리 다양체 이징 v1.0', '엔트리 3D 물리 시뮬레이터 v1.0', '3D 포탈 퍼즐 v2', '엔트리 OBJ 렌더러 v1.0', 'DOOM (Freedoom E1M1)', '엔트리 GMP v1.1'];
/** What the runs gave: [{ name, entry: { same, runs: [{ mine, ref, shared }] }, js: ... }], the times in ms for all 150 frames. */
export function tessvmRuns() {
    const works = new Map(WORKS.map((name) => [name, { name, entry: { same: true, runs: [] }, js: { same: true, runs: [] } }]));
    for (const f of fs.readdirSync(path.join(here, 'out')).filter((x) => x.startsWith(`tessvm-${TESSVM}.`)).sort()) {
        const mode = f.slice(`tessvm-${TESSVM}.`.length).split('.')[0];
        for (const line of fs.readFileSync(path.join(here, 'out', f), 'utf8').split(/\r?\n/)) {
            const m = line.match(/^(same|DIFF) (.+?)\.ent[ :].*\[(\d+) ms vs (\d+) ms\]\s*$/);
            if (!m) continue;
            const side = works.get(m[2])[mode];
            side.same &&= m[1] === 'same';
            side.runs.push({ mine: Number(m[3]), ref: Number(m[4]), shared: Number(line.match(/threads used (\d+) times/)?.[1] ?? 0) });
        }
    }
    return [...works.values()];
}
/** Seconds for one whole picture of the image generator, run by run (picture.mjs has the commands); every one must have come out right. */
export function pictureRuns() {
    const out = { tessvm: [], entry: [], js: [] };
    for (const f of fs.readdirSync(path.join(here, 'out')).filter((x) => x.startsWith('picture-')).sort()) {
        const text = fs.readFileSync(path.join(here, 'out', f), 'utf8');
        const m = text.match(/picture:? ([\d.]+) s/);
        if (!m || !/picture equal to|equal to the right picture/.test(text)) throw new Error(f + ': no right picture');
        out[f.split(/[-.]/)[1]].push(Number(m[1]));
    }
    return out;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    fs.mkdirSync(path.join(here, 'out'), { recursive: true });
    for (const run of process.argv.slice(2)) for (const mode of ['entry', 'js']) {
        const t = Date.now();
        const r = spawnSync(process.execPath, [path.join(here, '../test/diff.mjs'), '--browser', '--frames', String(FRAMES), '--tol', '1e-9', '--mode', mode, ...(mode === 'js' ? ['--threads', '12'] : []),
            '--ref', path.join(root, '_work/tessvm/rel', TESSVM), '--ref-kernel', '--src', path.join(root, '엔트리 가속기', 'src'), ...WORKS.map((w) => path.join(root, w + '.ent'))], { encoding: 'utf8', maxBuffer: 1 << 26 });
        const file = `tessvm-${TESSVM}.${mode}.${run}.txt`;
        fs.writeFileSync(path.join(here, 'out', file), r.stdout);
        console.log(`${file}: ${((Date.now() - t) / 1000).toFixed(0)} s, ${r.stdout.trim().split('\n').pop()}${r.stderr ? ' ' + r.stderr.slice(0, 300) : ''}`);
    }
}
