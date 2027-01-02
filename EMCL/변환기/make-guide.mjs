// 문법.md 의 블록 일람을 표에서 다시 적음: node make-table.mjs 자료.json && node make-guide.mjs 자료.json
import fs from 'node:fs';
const { basic } = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), at = new URL('../문법.md', import.meta.url), text = fs.readFileSync(at, 'utf8'), mark = '<!-- 블록 일람: make-guide.mjs 가 적음 -->';
const skip = new Set(['when_run_button_click', 'repeat_basic', 'repeat_inf', 'repeat_while_true', '_if', 'if_else', 'get_func_variable', 'set_func_variable', 'get_variable', 'calc_basic', 'boolean_basic_operator', 'boolean_and_or', 'combine_something', 'True', 'False']);
let out = '', group = '';
for (const [g, ko, en, , , , type] of basic) { if (skip.has(type)) continue; if (g !== group) { out += `\n**${g}**\n\n| 일반 | 전문 |\n|---|---|\n`; group = g; } const c = (s) => s.replace(/\|/g, '\\|').replace(/ {2}\/ {2}/g, '` 또는 `'); out += `| \`${c(ko)}\` | \`${c(en)}\` |\n`; }
fs.writeFileSync(at, text.slice(0, text.indexOf(mark) + mark.length) + '\n' + out);
