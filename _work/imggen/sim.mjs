// The work's program as plain JavaScript, for Node: lists are arrays (the program counts from 1,
// so every index gets a "- 1"), the blocks it uses are small functions. Fast enough to run the
// whole generator (tens of seconds), which is what the numbers are checked with.
// The pen, texts and waiting are not modelled here: only functions are run, not the objects' scripts.
import { createRequire } from 'node:module';
const require = createRequire(new URL('../../entry-vibe-coding/package.json', import.meta.url));
const acorn = require('acorn');

export function toJS(src) {
    const ast = acorn.parse(src, { ecmaVersion: 2022, sourceType: 'script' });
    const lists = new Set(), globals = [], fns = [];
    for (const st of ast.body) {
        if (st.type === 'VariableDeclaration') for (const d of st.declarations) { globals.push(d.id.name); if (d.init && d.init.type === 'ArrayExpression') lists.add(d.id.name); }
        if (st.type === 'FunctionDeclaration') fns.push(st.id.name);
    }
    const edits = [];
    const walk = (n) => {
        if (!n || typeof n !== 'object') return;
        if (Array.isArray(n)) { n.forEach(walk); return; }
        if (n.type === 'MemberExpression' && n.computed && n.object.type === 'Identifier' && lists.has(n.object.name)) {
            edits.push([n.property.start, '(', 0], [n.property.end, ')-1', 1]);
        }
        for (const k in n) if (k !== 'type') walk(n[k]);
    };
    walk(ast);
    // from the end; at one place a closing piece goes before an opening one
    edits.sort((a, b) => b[0] - a[0] || a[2] - b[2]);
    for (const [at, text] of edits) src = src.slice(0, at) + text + src.slice(at);
    return { js: src, lists: [...lists], globals, fns };
}

export function createSim(source, consts, data = {}) {
    const { js, globals, fns } = toJS(source);
    const log = [];
    const B = {
        idiv: (a, b) => Math.floor(a / b),
        indexOf: (s, sub) => String(s).indexOf(String(sub)) + 1,
        charAt: (s, i) => String(s)[i - 1],
        strlen: (s) => String(s).length,
        substr: (s, a, b) => String(s).substring(a - 1, b),
        str: (...a) => a.join(''),
        lower: (s) => String(s).toLowerCase(),
        replace: (s, a, b) => String(s).split(String(a)).join(String(b)),
        rgb: (r, g, b) => '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join(''),
        rand: (a, b) => a + Math.floor(Math.random() * (b - a + 1)),
        dateSec: () => new Date().getSeconds(), dateMin: () => new Date().getMinutes(), dateHour: () => new Date().getHours(),
        on: () => { },
    };
    for (const n of ['write', 'show', 'hide', 'goto', 'penDown', 'penUp', 'penSize', 'penColorHex', 'eraseAll', 'cloneSelf', 'toFront', 'stopThread', 'ask', 'answer',
        'hideAnswer', 'waitSec', 'textColorHex', 'broadcast', 'mouseDown', 'mouseX', 'mouseY', 'key', 'timer', 'listHide', 'listShow', 'setSize']) B[n] = (...a) => { log.push([n, ...a]); return 0; };
    const head = Object.entries(consts).map(([k, v]) => `const ${k} = ${JSON.stringify(v)};`).join('\n');
    const tail = `\nreturn { fn: { ${fns.join(', ')} }, get: (n) => eval(n), set: (n, v) => { eval(n + ' = v'); }, fill: (n, a) => { const L = eval(n); L.length = 0; for (const v of a) L.push(v); } };`;
    const sim = new Function(...Object.keys(B), head + '\n' + js + tail)(...Object.values(B));
    for (const [k, v] of Object.entries(data)) if (globals.includes(k)) sim.fill(k, v);
    sim.log = log;
    return sim;
}
