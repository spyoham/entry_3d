// 같은 작품을 JS 방식(엔트리 AI 키트)과 EMCL 로 바꿔 견줌: node 시험/비교.mjs 목록.txt 나올폴더 k/n
// 재는 것: 왕복이 정확한가, 걸린 시간, 글의 크기와 줄, 고친 뒤 다시 만드는 시간
import fs from 'node:fs';
import path from 'node:path';
import { writeWork, countBlocks } from '../../../entry-ai-kit/tools/import.mjs';
import { buildWork } from '../../../entry-ai-kit/tools/build.mjs';
import { firstDifference } from '../kit/exact.mjs';
import { open, importEnt, buildEmcl, writeAll, NAME } from '../files.mjs';

const [list, out, part = '0/1'] = process.argv.slice(2), [k, n] = part.split('/').map(Number), kb = (s) => +(Buffer.byteLength(s) / 1024).toFixed(1), sec = async (f) => { const t = performance.now(), r = await f(); return [r, +((performance.now() - t) / 1000).toFixed(2)]; };
const size = (dir, skip) => fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile() && !skip.test(path.join(e.parentPath, e.name))).reduce((s, e) => s + fs.statSync(path.join(e.parentPath, e.name)).size, 0);
for (const f of fs.readFileSync(list, 'utf8').split(/\r?\n/).filter(Boolean).filter((_, i) => i % n === k)) {
    const name = path.basename(f, '.ent').replace(/[^\p{L}\p{N}]+/gu, '_'), bytes = fs.readFileSync(f), { project, files } = await open(bytes), rows = [];
    {
        const dir = path.join(out, name, 'js');
        fs.rmSync(dir, { recursive: true, force: true });
        const [m, t1] = await sec(() => writeWork(project, files, dir, { bytes, out: path.join(dir, 'x.ent'), title: String(project.name || 'x') }));
        const [, t2] = await sec(() => buildWork(dir, { out: path.join(dir, 'y.ent') }).catch((e) => ({ error: e })));
        const made = [path.join(dir, 'y.ent'), path.join(dir, 'x.ent')].find((p) => fs.existsSync(p)), back = made ? (await open(fs.readFileSync(made))).project : null, text = fs.readFileSync(path.join(dir, 'main.js'), 'utf8'), head = fs.readFileSync(path.join(dir, 'work.mjs'), 'utf8');
        rows.push({ way: 'JS', exact: back ? firstDifference(project, back) ?? '같음' : '못 만듦', read: t1, build: t2, kb: +(kb(text) + kb(head)).toFixed(1), lines: text.split('\n').length + head.split('\n').length, plain: m.rough ?? 0 });
    }
    for (const en of [false, true]) {
        const dir = path.join(out, name, en ? 'emcl전문' : 'emcl일반');
        fs.rmSync(dir, { recursive: true, force: true });
        const [r, t1] = await sec(async () => { const q = await importEnt(bytes, { en }); writeAll(dir, q.files); return q; }), [b, t2] = await sec(() => buildEmcl(path.join(dir, NAME)));
        rows.push({ way: en ? 'EMCL 전문' : 'EMCL 일반', exact: firstDifference(project, (await open(b.bytes)).project) ?? '같음', read: t1, build: t2, kb: kb(r.text), lines: r.text.split('\n').length, plain: [...r.generic].reduce((a, [, v]) => a + v, 0) });
    }
    console.log(JSON.stringify({ name, blocks: countBlocks(project), rows }));
}
void size;
process.exit(0);
