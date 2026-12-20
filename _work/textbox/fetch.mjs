// 공개 작품 하나를 사이트에서 받아 JSON으로 둔다: node fetch.mjs <작품 id> <나갈 파일>
import fs from 'node:fs';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const [id, out] = process.argv.slice(2);
const ref = 'https://playentry.org/project/' + id;
const r = await fetch(ref, { headers: { 'user-agent': UA } });
const cookies = r.headers.getSetCookie().map(c => c.split(';')[0]).join('; ');
const csrf = JSON.parse((await r.text()).match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)[1]).props.initialProps.csrfToken;
const Q = `query SELECT_PROJECT($id: ID!, $groupId: ID) { project(id: $id, groupId: $groupId) { id name speed objects variables messages functions tables scenes cloudVariable hasRealTimeVariable } }`;
const rr = await fetch('https://playentry.org/graphql/SELECT_PROJECT', { method: 'POST', headers: { 'content-type': 'application/json', 'csrf-token': csrf, cookie: cookies, 'user-agent': UA, 'x-client-type': 'Client', origin: 'https://playentry.org', referer: ref }, body: JSON.stringify({ query: Q, variables: { id } }) });
const j = await rr.json();
if (!j.data || !j.data.project) { console.log(JSON.stringify(j).slice(0, 500)); process.exit(1); }
fs.writeFileSync(out, JSON.stringify(j.data.project));
const p = j.data.project;
console.log(p.name, 'speed', p.speed, 'objects', p.objects.length, 'variables', p.variables.length, 'functions', p.functions.length, 'bytes', JSON.stringify(p).length);
for (const o of p.objects) console.log(' ', o.objectType, JSON.stringify(o.name), 'script', (o.script || '').length, o.objectType === 'textBox' ? JSON.stringify({ ...o.entity, text: (o.entity.text || '').length + ' chars' }) : '');
for (const v of p.variables) console.log('  var', v.variableType, JSON.stringify(v.name), v.isCloud ? 'cloud' : '', v.isRealTime ? 'realtime' : '', v.variableType === 'list' ? 'n=' + (v.array || []).length : String(v.value).length + ' chars', v.visible ? 'visible' : '');
