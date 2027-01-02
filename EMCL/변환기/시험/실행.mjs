// 원본 없이 EMCL 글만으로 만든 작품이 원본과 똑같이 도는가: node 시험/실행.mjs 원본.ent 만든것.ent
//   키트의 실행기로 둘을 나란히 돌림 (같은 키·마우스·무작위 수). 프레임마다 변수·리스트·오브젝트를 모두 견줌
import { loadEnt } from '../../../entry-ai-kit/tools/check.mjs';
import { sameRun } from '../../../entry-ai-kit/tools/same.mjs';
import { collect } from '../work.mjs';
const [a, b] = await Promise.all(process.argv.slice(2, 4).map(loadEnt)), p = collect(a), q = collect(b), at = (c, kind, scope, label) => c.names.find(kind, scope, label);
const objects = [...p.objects.values()].map((o) => [o.id, at(q, 'object', '', o.label), o.label]);
const other = new Map(objects), variables = [...p.variables.map((v) => [v, null]), ...[...p.objects.values()].flatMap((o) => o.variables.map((v) => [v, o.id]))].map(([v, own]) => ({ code: v.label, list: v.kind === 'list', was: String(v.was.id), now: at(q, v.kind, own ? other.get(own) : '', v.label), owner: own ? [own, other.get(own)] : null }));
const built = (project) => ({ project, file: '' });
let r;
try { r = sameRun(a, b, { variables, objects, patience: 20000, seconds: 20, plays: 4 }); } catch { r = sameRun(built(a), built(b), { variables, objects, patience: 20000, seconds: 20, plays: 4 }); }
console.log(`${process.argv[2].split(/[\\/]/).pop()}: ${r.frames}프레임, ${r.plays}번 놀아 봄 → ${r.differs ? `다름 ${JSON.stringify(r.differs)}` : '모두 같음'}${r.stopped ? ` (작품 자체의 오류: ${String(r.stopped).slice(0, 120)})` : ''}`);
process.exit(0);
