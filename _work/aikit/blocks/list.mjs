import fs from 'node:fs';
const a = JSON.parse(fs.readFileSync(new URL('all.json', import.meta.url), 'utf8'));
const want = process.argv.slice(2);
const cats = new Set(want);
const one = (x) => {
    if (x === null) return 'null'; if (typeof x !== 'object') return JSON.stringify(x);
    if (x.type === 'Block') return 'B' + (x.accept === 'boolean' ? 'b' : x.accept === 'string' ? '' : ':' + x.accept) + (x.defaultType ? '=' + x.defaultType : '');
    if (x.type === 'Dropdown') return 'D[' + (x.options ?? []).map((o) => (Array.isArray(o) ? o[1] : o)).slice(0, 12).join('|') + ']';
    if (x.type === 'DropdownDynamic') return 'DD:' + (x.menuName === 'fn' ? 'fn' : x.menuName);
    if (x.type === 'Indicator') return '-';
    if (x.type === 'Text') return 'T"' + (x.text ?? '') + '"';
    return x.type + (x.value !== undefined ? '=' + JSON.stringify(x.value) : '');
};
for (const [t, b] of Object.entries(a)) {
    const m = b.menu ?? ['-'];
    if (!m.some((c) => cats.has(c)) && !want.includes(t)) continue;
    console.log(`${t} <${(b.skeleton ?? '').replace('basic_', '')}> (${b.params.map(one).join(', ')})${b.statements ? ' {' + b.statements + '}' : ''} def=${JSON.stringify(b.def?.map((d) => (d && typeof d === 'object' ? (d.type + (d.params ? ':' + d.params.map((q) => (q && typeof q === 'object' ? q.type : q)).join(',') : '')) : d)))} ${b.notFor?.length ? 'notFor ' + b.notFor : ''} «${String(b.text ?? '').slice(0, 90)}»`);
}
