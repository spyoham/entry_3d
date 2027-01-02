// 원본 없이 글만으로 만들면 얼마나 같은가, 그리고 똑같이 도는가: node 시험/새로.mjs 비교한폴더 이름 k/n
//   두 작품을 모두 EMCL 로 적어 (id 가 달라도 이름으로 견줄 수 있음) 같은 줄의 수를 셈
import fs from 'node:fs';
import path from 'node:path';
import { buildWork } from '../../../entry-ai-kit/tools/build.mjs';
import { open, buildEmcl, NAME } from '../files.mjs';
import { toEmcl } from '../work.mjs';

const [base, part = '0/1'] = process.argv.slice(2), [k, n] = part.split('/').map(Number);
const bag = (t) => { const m = new Map(); for (const l of t.split('\n').map((s) => s.trim()).filter(Boolean)) m.set(l, (m.get(l) ?? 0) + 1); return m; };
const body = (p, files) => { const t = toEmcl(p, files).text; return bag(t.slice(t.indexOf('</head>')).split('\n').filter((l) => !/^\s*(모양|소리|설정) /.test(l)).join('\n')); };
for (const name of fs.readdirSync(base).filter((d) => fs.statSync(path.join(base, d)).isDirectory()).filter((_, i) => i % n === k)) {
    const was = await open(fs.readFileSync(path.join(base, name, 'emcl일반', '원본', '작품.ent'))), a = body(was.project, was.files), total = [...a.values()].reduce((x, y) => x + y, 0), row = { name, lines: total };
    const share = (b) => [...a].reduce((s, [l, c]) => s + Math.min(c, b.get(l) ?? 0), 0);
    { const r = await buildEmcl(path.join(base, name, 'emcl일반', NAME), { keep: false }); fs.writeFileSync(path.join(base, name, 'emcl새로.ent'), r.bytes); const q = await open(r.bytes); row.emcl = share(body(q.project, q.files)); }
    try {
        const js = path.join(base, name, 'js'), alone = path.join(base, name, 'js새로');
        fs.rmSync(alone, { recursive: true, force: true }); fs.cpSync(js, alone, { recursive: true });
        fs.writeFileSync(path.join(alone, 'work.mjs'), fs.readFileSync(path.join(alone, 'work.mjs'), 'utf8').split('\n').filter((l) => !/^\s*original:/.test(l)).join('\n'));
        const out = path.join(base, name, 'js새로.ent');
        await buildWork(alone, { out });
        const q = await open(fs.readFileSync(out)); row.js = share(body(q.project, q.files));
    } catch (e) { row.js = String(e.message).slice(0, 200); }
    console.log(JSON.stringify(row));
}
process.exit(0);
