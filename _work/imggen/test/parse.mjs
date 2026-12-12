// The reading of a description (ui.mjs parse) with the real dictionary, as plain JS.
//   node test/parse.mjs
import path from 'node:path';
import url from 'node:url';
import { coreSource } from '../gen.mjs';
import { uiSource, uiConsts } from '../ui.mjs';
import { dictionary } from '../build.mjs';
import { createSim } from '../sim.mjs';
const d = dictionary(1000);
const consts = { ...uiConsts, NL: '\n', HELP: '', NCLS: 1000, SIMRUN: 1 };
// (the core's constants are not needed by the functions run here; give the names the source mentions a value)
const src = coreSource() + uiSource();
const declared = new Set([...src.matchAll(/\b(?:let|function)\s+([A-Za-z_$][A-Za-z0-9_$]*)/g)].map(m => m[1]));
const need = [...new Set(src.match(/\b[A-Za-z_][A-Za-z0-9_]*\b/g))].filter(n => /^[A-Z][A-Z0-9_]*$|^k[A-Z]|^a[A-Z]/.test(n) && !declared.has(n) && !['K', 'W', 'A', 'X', 'String', 'Math'].includes(n));
for (const n of need) if (!(n in consts)) consts[n] = 0;
const sim = createSim(src, consts, { DP: d.DP, GL: d.GL, CN: d.CN });
sim.fn.unpackDict();
const DN = sim.get('DN'), DC = sim.get('DC');
let bad = 0;
const fail = (m) => { console.log('FAIL', m); bad++; };
if (DN.length !== d.count || DN.some((w, i) => w !== d.DN[i] || DC[i] !== d.DC[i])) fail('unpacked dictionary differs');
console.log('names', DN.length, 'pieces', d.DP.length, 'bytes', Buffer.byteLength(JSON.stringify(d.DP)), 'general words', d.GL.length);
const dogs = [207, 208, 235, 258, 259, 151, 250, 254, 263, 162, 153, 265];
// [text, class a (number, list of allowed, or -1 for none), class b or null, mix 0..16 or null, seed or null, dv or null]
const cases = [
    ['골든 리트리버', 207, 207, 0, null, 64],
    ['골든리트리버를 그려줘!', 207, 207, 0, null, 64],
    ['화산 씨앗 7', 980, 980, 0, 7, 64],
    ['화산, 씨앗: 1815695755 다양성 50', 980, 980, 0, 1815695755, 32],
    ['Golden Retriever seed=12', 207, 207, 0, 12, 64],
    ['#207', 207, 207, 0, null, 64],
    ['#207 #980 섞기 25', 207, 980, 4, null, 64],
    ['데이지 + 화산', 985, 980, 8, null, 64],
    ['화산 데이지 섞기 30', 980, 985, 5, null, 64],
    ['화산이랑 데이지를 섞어줘 섞기 30 씨앗 12', 980, 985, 5, 12, 64],
    ['데이지에 화산을 섞어줘', 985, 980, 8, null, 64],
    ['#207 화산 섞기 25', 207, 980, 4, null, 64],
    ['golden retriever + volcano mix 25', 207, 980, 4, null, 64],
    ['volcano + golden retriever', 980, 207, 8, null, 64],
    ['강아지', dogs, null, 0, null, 64],
    ['개를 그려줘', dogs, null, 0, null, 64],
    ['개 한 마리', dogs, null, 0, null, 64],
    ['a dog', dogs, null, 0, null, 64],
    ['dogs', dogs, null, 0, null, 64],
    ['골든 리트리버 강아지', 207, 207, 0, null, 64],
    ['햄버거 다양성 0', 933, 933, 0, null, 0],
    ['pleasant', -1],
    ['asdf', -1],
    ['', -1],
    ['#1000', -1],
    ['아무거나', 'any', null, 0, null, 64],
    ['사과 그려줘', 948, 948, 0, null, 64],
    ['toilet paper.', 999, 999, 0, null, 64],
];
for (const [text, a, b, mix, seed, dv] of cases) {
    sim.set('inText', text);
    sim.fn.parse();
    const ok = sim.get('parseOK'), ca = sim.get('gCA'), cb = sim.get('gCB');
    const got = `ok ${ok} class ${ca}+${cb} mix ${sim.get('gMIX')} seed ${sim.get('gSEED')} dv ${sim.get('gDV')} | ${String(sim.get('qText')).replace(/\n/g, ' / ')}`;
    const is = (v, want) => want === null || want === undefined || want === 'any' || (Array.isArray(want) ? want.includes(v) : v === want);
    if (a === -1) { if (ok !== 0) fail(`"${text}" should find nothing: ${got}`); else console.log(`  "${text}" -> nothing found`); continue; }
    if (ok !== 1 || !is(ca, a) || !is(cb, b === null ? ca : b) || !is(sim.get('gMIX'), mix) || !is(sim.get('gSEED'), seed) || !is(sim.get('gDV'), dv)) fail(`"${text}": ${got}`);
    else console.log(`  "${text}" -> ${got.slice(5)}`);
}
console.log(bad ? `${bad} FAILED` : 'OK');
process.exit(bad ? 1 : 0);
