// 변환기를 파일 하나짜리 웹 페이지로 묶음: node make-page.mjs -> "../EMCL 변환기.html"
//   page/page.html 의 /*CORE*/ 자리에, page/core.mjs 와 거기서 부르는 모듈을 모두 넣은 함수 CORE() 를 적음
import fs from 'node:fs';
import path from 'node:path';
const here = import.meta.dirname, done = new Map(), order = [], wanted = new Map(), SHIM = path.join(here, 'page', 'shim.mjs');
const LINE = /^import\s+(?:(\w+)|\{([^}]*)\})\s+from\s+'([^']+)';[^\n]*$/gm;
function visit(file) {
    if (done.has(file)) return;
    done.set(file, null);
    let code = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
    code = code.replace(LINE, (_, whole, some, from) => {
        const node = from.startsWith('node:'), at = node ? SHIM : path.resolve(path.dirname(file), from), names = node ? [[from.slice(5), whole]] : some.split(',').map((s) => s.trim().split(/\s+as\s+/)).map(([a, b]) => [a, b ?? a]);
        visit(at);
        if (!wanted.has(at)) wanted.set(at, new Set());
        for (const [a] of names) wanted.get(at).add(a);
        return `const { ${names.map(([a, b]) => (a === b ? a : `${a}: ${b}`)).join(', ')} } = ${nameOf(at)};`;
    });
    code = code.replace(/JSON\.parse\(fs\.readFileSync\(new URL\('blocks\.json', import\.meta\.url\), 'utf8'\)\)/, () => fs.readFileSync(path.join(here, 'blocks.json'), 'utf8').trim());
    code = code.replace(/^export\s*\{[^}]*\};?[^\n]*$/gm, '').replace(/^export\s+(?=(async\s+)?(const|let|function|class)\b)/gm, '');
    if (/^\s*(import|export)\b/m.test(code) || /import\.meta/.test(code)) throw new Error(`묶지 못한 import/export: ${file}`);
    done.set(file, code);
    order.push(file);
}
const nameOf = (file) => '$' + path.relative(here, file).replace(/\.m?js$/, '').replace(/\W+/g, '_');
const main = path.join(here, 'page', 'core.mjs');
visit(main);
wanted.set(main, new Set(['api']));
if (!wanted.has(SHIM)) wanted.set(SHIM, new Set());
wanted.get(SHIM).add('Buffer');
order.splice(order.indexOf(SHIM), 1); order.unshift(SHIM);
// (Buffer 는 Node 에서 어디서나 보이는 것이므로, 스스로 불러오지 않는 모듈에는 대체물을 놓아 줌)
const withBuffer = (f) => (f === SHIM || /^const \{[^}]*\bBuffer\b/m.test(done.get(f)) ? '' : `const Buffer = ${nameOf(SHIM)}.Buffer;\n`);
const core = `function CORE() {\n'use strict';\n${order.map((f) => `const ${nameOf(f)} = (() => {\n${withBuffer(f)}${done.get(f)}\nreturn { ${[...wanted.get(f) ?? []].join(', ')} };\n})();`).join('\n')}\nreturn ${nameOf(main)}.api;\n}`;
if (/<!--/.test(core)) throw new Error('<!-- 가 들어 있으면 페이지가 깨짐');
const page = fs.readFileSync(path.join(here, 'page', 'page.html'), 'utf8').replace(/\r\n/g, '\n').replace('/*CORE*/', () => core.replace(/<\/script/gi, '<\\/script'));
const out = path.join(here, '..', 'EMCL 변환기.html');
fs.writeFileSync(out, page);
console.log(`${path.basename(out)}  ${Math.round(Buffer.byteLength(page) / 1024)} KB, 모듈 ${order.length}개`);
