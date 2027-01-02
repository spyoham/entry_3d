// .ent -> EMCL -> .ent 가 원본과 똑같은지: node 시험/왕복.mjs 목록.txt [일반|전문|둘다] [k/n]
//   원본 폴더가 있을 때: project.json 이 글자 하나까지 같은지. 없을 때: 블록이 모두 같은지 (id 와 자리는 새것)
import fs from 'node:fs';
import { importEnt } from '../files.mjs';
import { toEmcl, fromEmcl, knownOf, settle, baseOf, collect } from '../work.mjs';
import { firstDifference, parsed, silent, sameList, createOf, same } from '../kit/exact.mjs';

const [list, mode = '둘다', part = '0/1'] = process.argv.slice(2), [k, n] = part.split('/').map(Number), files = fs.readFileSync(list, 'utf8').split(/\r?\n/).filter(Boolean).filter((_, i) => i % n === k);
let bad = 0;
for (const f of files) for (const en of mode === '둘다' ? [false, true] : [mode === '전문']) {
    const t0 = performance.now(), name = f.split(/[\\/]/).pop();
    try {
        const bytes = fs.readFileSync(f), r = await importEnt(bytes, { en }), t1 = performance.now(), asset = (at) => r.files.get(at) ?? null;
        const was = { project: r.project, files: (await (await import('../files.mjs')).open(bytes)).files }, known = knownOf(r.project), done = settle(fromEmcl(r.text, asset, known), was, known, JSON.parse(r.files.get('원본/기준.json')));
        const t2 = performance.now(), exact = firstDifference(r.project, done.project);
        // 원본 없이: 새 id 로 만든 것을 다시 글로 적으면 같은 글
        const alone = fromEmcl(r.text, asset), again = toEmcl(alone.project, alone.files, { en }), diff = again.text === r.text ? null : again.text.split('\n').map((l, i) => [l, r.text.split('\n')[i], i]).find(([a, b]) => a !== b);
        for (const q of alone.project.functions) for (const v of q.localVariables) if (!v.id.startsWith(q.id + '_')) throw new Error(`지역 변수의 id: ${v.id}`);
        const generic = [...r.generic].reduce((a, [, v]) => a + v, 0);
        if (exact || diff || r.notes.length) bad++;
        console.log(`${exact || diff ? 'X' : 'o'} ${name} ${en ? '전문' : '일반'}: ${r.text.split('\n').length}줄 ${(Buffer.byteLength(r.text) / 1024).toFixed(0)}KB, 읽기 ${((t1 - t0) / 1000).toFixed(1)}s 만들기 ${((t2 - t1) / 1000).toFixed(1)}s, 그대로 적은 블록 ${generic}${generic ? ' (' + [...r.generic].slice(0, 6).map(([t, v]) => `${t} ${v}`).join(', ') + ')' : ''}${exact ? `\n   다름: ${exact}` : ''}${diff ? `\n   새로 만들면 ${diff[2] + 1}번째 줄이 다름: ${diff[1]?.trim().slice(0, 150)}\n      → ${diff[0]?.trim().slice(0, 150)}` : ''}${r.notes.slice(0, 3).map((x) => `\n   · ${x.slice(0, 200)}`).join('')}`);
    } catch (e) { bad++; console.log(`X ${name} ${en ? '전문' : '일반'}: ${e.stack?.slice(0, 1500)}`); }
}
console.log(bad ? `${bad}곳을 볼 것` : '모두 같음');
void parsed; void silent; void sameList; void createOf; void same; void collect; void baseOf;
