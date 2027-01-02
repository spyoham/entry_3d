// 한 곳만 고치면 그 블록만 바뀌고 나머지는 원본의 id·자리 그대로인가: node 시험/고침.mjs 작품.ent 줄의_글 바꿀_글 [전문]
import fs from 'node:fs';
import { importEnt, open } from '../files.mjs';
import { fromEmcl, knownOf, settle } from '../work.mjs';
import { parsed } from '../kit/exact.mjs';
const [file, from, to, mode] = process.argv.slice(2), bytes = fs.readFileSync(file), r = await importEnt(bytes, { en: mode === '전문' }), was = await open(bytes), known = knownOf(was.project);
if (r.text.split(from).length !== 2) { console.log(`'${from}' 은 ${r.text.split(from).length - 1}번 나옵니다`); process.exit(1); }
const done = settle(fromEmcl(r.text.replace(from, to), (at) => r.files.get(at) ?? null, known), was, known, JSON.parse(r.files.get('원본/기준.json')));
const list = (p) => { const m = new Map(), go = (b) => { if (Array.isArray(b)) return b.forEach(go); if (!b || typeof b !== 'object' || !b.type) return; m.set(b.id ?? Symbol('새것'), JSON.stringify({ t: b.type, p: (b.params ?? []).map((q) => (q?.type ? q.id : q)), x: b.x, y: b.y })); (b.params ?? []).forEach(go); (b.statements ?? []).forEach(go); }; for (const o of p.objects) go(parsed(o.script)); for (const f of p.functions) go(parsed(f.content)); return m; };
const a = list(was.project), b = list(done.project), changed = [...b].filter(([id, s]) => a.get(id) !== s), gone = [...a].filter(([id]) => !b.has(id));
console.log(`블록 ${a.size}개 가운데 달라진 것 ${changed.length}, 없어진 것 ${gone.length}`, changed.slice(0, 3).map((c) => c[1]).join(' '));
