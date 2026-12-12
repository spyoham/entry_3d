// Which functions assign which globals: a macro's working variable that happens to have a
// global's name is not made a local (inline.mjs), and then quietly writes the global.
//   node test/globals.mjs            prints every global with the functions that assign it
import { createRequire } from 'node:module';
import { sources, consts } from '../build.mjs';
const require = createRequire(new URL('../../../entry-vibe-coding/package.json', import.meta.url));
const acorn = require('acorn');
const { src } = sources(consts);
const ast = acorn.parse(src, { ecmaVersion: 2022, sourceType: 'script' });
const globals = new Set();
for (const st of ast.body) if (st.type === 'VariableDeclaration') for (const d of st.declarations) globals.add(d.id.name);
const walk = (n, f) => { if (!n || typeof n !== 'object') return; if (Array.isArray(n)) { n.forEach(x => walk(x, f)); return; } if (typeof n.type === 'string') f(n); for (const k in n) if (k !== 'loc' && n[k] && typeof n[k] === 'object') walk(n[k], f); };
const by = new Map();
const scan = (name, body, params = []) => {
    const declared = new Set(params);
    walk(body, (n) => { if (n.type === 'VariableDeclaration') for (const d of n.declarations) declared.add(d.id.name); });
    walk(body, (n) => {
        const id = n.type === 'AssignmentExpression' && n.left.type === 'Identifier' ? n.left.name : n.type === 'UpdateExpression' && n.argument.type === 'Identifier' ? n.argument.name : null;
        if (id && globals.has(id) && !declared.has(id)) { if (!by.has(id)) by.set(id, new Set()); by.get(id).add(name); }
    });
};
for (const st of ast.body) {
    if (st.type === 'FunctionDeclaration') scan(st.id.name, st.body, st.params.map(p => p.name));
    if (st.type === 'ExpressionStatement' && st.expression.type === 'CallExpression' && st.expression.callee.name === 'on') scan(`on(${st.expression.arguments[0].value},${st.expression.arguments[1].value})`, st.expression.arguments[2].body);
}
for (const [g, fs] of [...by].sort((a, b) => a[0].length - b[0].length || a[0].localeCompare(b[0]))) console.log(g.padEnd(10), [...fs].join(' '));
