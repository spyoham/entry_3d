// The data's writer (tools/codec.mjs) against its reader (src/codec.js, run by the accelerator): the same numbers come back; how fast.
import fs from 'node:fs'; import path from 'node:path'; import url from 'node:url';
import { Writer, plane, PLANE, CTX, ALPHA, RADIX, TOP, LOWEST, LETTERS } from '../tools/codec.mjs';
import { compileProgram } from '../ejs.mjs'; import { expandMacros, declareImplicit } from '../inline.mjs'; import { packEnt } from '../pack.mjs';
const HERE = path.dirname(url.fileURLToPath(import.meta.url));
const W = new Writer(); let c = 1; const nc = c; c += CTX; const pc = c; c += PLANE;
const nums = Array.from({ length: 3000 }, (_, i) => Math.floor((Math.random() ** 6) * 900000) * (i % 2 ? 1 : -1)); for (const v of nums) W.sig(nc, v);
const w = 1024, h = 512, a = new Float64Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a[y * w + x] = 120 + 60 * Math.sin(x / 9) * Math.cos(y / 14) + (x > 300 && y > 200 ? 50 : 0) + 12 * Math.sin(x * 1.3 + y * y * 0.01);
const back = plane(W, pc, a, w, h, 12, 0.25); const text = W.text(); console.log(`${(text.length * 8 / (w * h)).toFixed(2)} letters x 8 a pixel, ${W.n} choices`);
const t = []; for (let i = 0; i < text.length; i += LETTERS) t.push('P' + text.slice(i, i + LETTERS));
const src = `let PKS = [${t.map((x) => JSON.stringify(x)).join(',')}]; let PKA = ${JSON.stringify(ALPHA)};\nconst RADIX = ${RADIX}, TOP = ${TOP}, LOWEST = ${LOWEST}, LETTERS = ${LETTERS};\n` + fs.readFileSync(path.join(HERE, '../src/codec.js'), 'utf8') +
`\nfunction odds(an) { let n = an * 1, p = PKO.length + 1; while (n > 0) { PKO.push(2048); n--; } return p; }\nlet OUT = [], done = 0, i = 0;\non('start', 'main', function () { pkOpen(); i = odds(${CTX}); i = odds(${PLANE}); i = 0; while (i < 3000) { OUT.push(rdS(${nc})); i++; } planeStart(${pc}, ${w}, ${h}, 12, 0.25, 0); while (plY < plH / 8) planeRow(); done = 1; });`;
const prog = compileProgram([declareImplicit(expandMacros(src).src)], { constPool: false, plainNumbers: true, skipZeroInit: true, changeGlobals: true });
const file = path.join(HERE, '../out/codec.ent');
packEnt(file, { name: 'codec', tmpDir: path.join(HERE, '../.pack', String(process.pid)), variables: prog.variables, functions: prog.functions, messages: prog.messages, speed: 60, objects: [{ id: 'main', name: 'main', objectType: 'textBox', text: ' ', script: prog.objectScripts.main, entity: { x: 0, y: 0, colour: '#ffffff', bgColor: 'transparent', font: '12px Nanum Gothic', textAlign: 0, lineBreak: true, bold: false, underLine: false, strike: false, italic: false, fontSize: 12, width: 10, height: 10, visible: false } }] });
const { start } = await import('./lib.mjs'); const q0 = performance.now(); const g = await start(file); g.fail(); const took = performance.now() - q0;
const O = g.list('OUT'), P = g.list('PLN'); let bad = 0, far = 0; nums.forEach((v, i) => { if (O[i] !== v) bad++; }); for (let i = 0; i < w * h; i++) far = Math.max(far, Math.abs(P[i] - back[i]));
let e = 0; for (let i = 0; i < w * h; i++) e += (back[i] - a[i]) ** 2;
console.log(`numbers wrong: ${bad}; the picture is off by ${far.toExponential(1)} at most; PSNR ${(10 * Math.log10(65025 / (e / w / h))).toFixed(1)} dB; read (with the start of the work) in ${took.toFixed(0)} ms = ${(took * 1e6 / W.n).toFixed(0)} ns a choice`);
process.exit(bad || far > 1e-6 ? 1 : 0);
