// 작품 JSON의 블록을 줄글로 찍는다: node dump.mjs <작품.json> [글자 한도]
import fs from 'node:fs';
const p = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const LIM = +(process.argv[3] || 60);
const vn = {}; for (const v of p.variables) vn[v.id] = (v.variableType === 'list' ? 'L:' : 'V:') + v.name;
for (const m of p.messages || []) vn[m.id] = 'M:' + m.name;
const fn = {};
const short = (s) => { s = String(s); return s.length > LIM ? s.slice(0, LIM) + `…(${s.length})` : s; };
const ex = (b) => {
  if (b === null || b === undefined) return '_';
  if (typeof b !== 'object') return vn[b] || fn[b] || JSON.stringify(short(b));
  if (b.type === 'number' || b.type === 'text') return JSON.stringify(short(b.params[0]));
  if (b.type === 'get_variable') return vn[b.params[0]] || b.params[0];
  const ps = (b.params || []).filter((x) => x !== null && x !== undefined).map(ex).join(', ');
  return (fn[b.type] || b.type) + '(' + ps + ')';
};
const st = (list, ind, out) => {
  for (const b of list) {
    out.push(ind + ex(b));
    for (const s of b.statements || []) { st(s, ind + '  ', out); out.push(ind + '--'); }
  }
};
for (const f of p.functions) {
  const c = JSON.parse(f.content);
  const head = c.find((t) => t[0] && t[0].type === 'function_create' || t[0] && t[0].type === 'function_create_value');
  let name = '';
  const walk = (x) => { if (!x) return; if (x.type === 'function_field_label') name += x.params[0] + ' '; if (x.type === 'function_field_string' || x.type === 'function_field_boolean') { name += '[' + (x.params[0] && x.params[0].type) + '] '; } (x.params || []).forEach((q) => q && typeof q === 'object' && walk(q)); };
  if (head) walk(head[0].params[0]);
  fn['func_' + f.id] = 'F:' + name.trim();
  f._c = c; f._name = name.trim();
}
const out = [];
for (const f of p.functions) { out.push('=== function ' + f._name + ' (' + f.type + ', locals ' + (f.localVariables || []).map((l) => l.name).join(',') + ')'); for (const t of f._c) { st(t, '  ', out); out.push(''); } }
for (const o of p.objects) { out.push('=== object ' + o.name + ' (' + o.objectType + ')'); for (const t of JSON.parse(o.script)) { st(t, '  ', out); out.push(''); } }
console.log(out.join('\n'));
