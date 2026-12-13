// How long the parts of a step take on tessvm (the optimized build), in Node without a picture.
//   node test/bench.mjs [2|3] [res] [k=v ...]      (k: advMode iters wind buoy; car=1: the wind-tunnel test build's grids and car)
// Builds a small work of the solver sources and a loop that runs one part `reps` times a tick.
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { compileProgram } from '../ejs.mjs';
import { packEnt } from '../pack.mjs';
import { sources, consts as baseConsts, carConsts } from '../build.mjs';
import { load } from '../../tessvm/nrun.mjs';
const HERE = path.dirname(url.fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const dim = Number(args[0] || 2), res = Number(args[1] ?? 2);
const kv = Object.fromEntries(args.slice(2).filter(a => a.includes('=')).map(a => a.split('=')).map(([k, v]) => [k, Number(v)]));
const consts = kv.car ? { ...baseConsts, ...carConsts } : baseConsts;
const main = `
let stage = 0, reps = 1, ready = 0, done = 0;
function addObj(t, x, y, z, a, b, c, ro, q, p, k) { OT.push(t); OX.push(x); OY.push(y); OZ.push(z); OA.push(a); OB.push(b); OC.push(c); ORO.push(ro); OQ.push(q); OP.push(p); OK.push(k); OVX.push(0); OVY.push(0); OVZ.push(0); }
function part() {
  for (const _ of rep(reps)) {
    if (dim == 2) {
      if (stage == 0) { step2(); }
      if (stage == 1) { adv2U(); adv2V(); }
      if (stage == 2) { back2U(); back2V(); }
      if (stage == 3) { adv2D(); }
      if (stage == 4) { back2D(); }
      if (stage == 5) { commit2D(2); dyeSolid(); }
      if (stage == 6) { rhs2(); sor2(iters); }
      if (stage == 7) { grad2(); fixNow(); fixNext(); }
      if (stage == 8) { emitDye(); emitVel(); }
      if (stage == 9) { colSmoke2(); }
      if (stage == 10) { eraseAll(); draw2(); drawObjs2(); }
      if (stage == 11) { step2(); render2(); }
    } else {
      if (stage == 0) { step3(); }
      if (stage == 1) { adv3U(); adv3V(); adv3W(); }
      if (stage == 2) { back3U(); back3V(); back3W(); }
      if (stage == 3) { adv3D(); }
      if (stage == 4) { adv3D(); back3DR(); back3DG(); back3DB(); }
      if (stage == 5) { commit3D(2); dyeSolid(); }
      if (stage == 6) { rhs3(); sor3(iters); }
      if (stage == 7) { grad3(); fixNow(); fixNext(); }
      if (stage == 8) { emitDye(); emitVel(); }
      if (stage == 9) { light3(); cast3(); }
      if (stage == 10) { eraseAll(); drawBack3(); draw3(); drawOver3(); }
      if (stage == 11) { step3(); render3(); }
    }
  }
}
let scene = 1, stepN = 0, running = 1, oneStep = 0;
function viewInit() { if (dim == 2) { viewInit2(); } camGen = camGen + 1; }
function tunnel() {
  let r = 1;
  while (r <= 4) { RW3[r] = CARG[r * 3 - 2]; RH3[r] = CARG[r * 3 - 1]; RD3[r] = CARG[r * 3]; r = r + 1; }
  carOn = 1; camAz = 32; camEl = 16; camZoom = 0.34; dens = 4;
}
on('start', 'pen', function () {
  dim = ${dim}; ${dim === 2 ? 'res2' : 'res3'} = ${res};
  wind = ${kv.wind ?? 5}; buoy = ${kv.buoy ?? 0}; advMode = ${kv.advMode ?? 2}; iters = ${kv.iters ?? (dim === 2 ? 30 : 16)};
  fillColorHex('#000000');
  allocAll(); palInit(); init3();
  if (CAR == 1) { tunnel(); }
  setGrid();
  if (CAR == 1) { ready = 0; } else { if (dim == 2) { addObj(1, 260, 305, 0, 50, 50, 50, 0, 0, 0, 1); addObj(3, 600, 100, 0, 30, 30, 30, 90, 0, 3, 3); }
  else { addObj(1, 300, 325, 320, 110, 110, 110, 0, 0, 0, 1); addObj(3, 600, 100, 320, 70, 70, 70, 90, 0, 3, 3); } }
  clearFluid(); rebuild(); buildLines(); viewInit();
  if (dim == 3) { camBuild(); camShown = camGen; }
  ready = 1;
  for (;;) { part(); done = done + 1; }
});
`;
const { src } = sources(consts, ['core.js', 'solve2.js', 'solve3.js', 'forces.js', 'render2.js', 'render3.js'], main);
const prog = compileProgram([src], { consts, constPool: false, ...(kv.plain ? { plainNumbers: true } : {}) });
const DOT = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const out = path.join(HERE, 'bench.ent');
packEnt(out, { name: 'bench', tmpDir: path.join(HERE, '..', '.pack'), variables: prog.variables, functions: prog.functions, messages: prog.messages, speed: 60,
    objects: [{ id: 'pen', name: 'pen', pictures: [{ id: 'p1', name: 'dot', buf: DOT, w: 1, h: 1 }], script: prog.objectScripts.pen }] });
const EXT = path.resolve(HERE, '../../tessvm', kv.orig ? 'rel/ext-0.4.19' : 'opt/ext-0.4.19');
const r = await load(out, { ext: EXT });
if (kv.src) fs.writeFileSync(path.join(HERE, 'bench_src.js'), r.src);
const { vm } = r;
const V = (n) => vm.variables.find(v => v.name === n);
vm.start();
vm.tick();
if (vm.errors?.length) { console.log('errors', JSON.stringify(vm.errors.slice(0, 3))); process.exit(1); }
const time = (stage, reps, ticks) => {
    V('stage').value = stage; V('reps').value = reps;
    vm.tick();
    const t0 = performance.now();
    for (let i = 0; i < ticks; i++) vm.tick();
    return (performance.now() - t0) / ticks / reps;
};
console.log(`${dim}D res ${res}: grid ${V('gW').value} x ${V('gH').value} x ${V('gD').value}, fluid cells ${V('nAll').value}, iterations ${V('iters').value}, advection ${V('advMode').value}`);
// warm up: the whole step, so that the engine has seen every branch
time(0, 1, kv.car ? 100 : 150);
const names = ['whole step', 'advect speeds (forward)', 'advect speeds (back)', 'advect smoke (forward)', dim === 2 ? 'advect smoke (back)' : 'advect smoke (both)', 'commit smoke', 'pressure', 'gradient + fixes', 'emitters', dim === 2 ? 'cell colours' : 'light + rays', 'fills and lines', 'step + picture'];
time(11, 1, kv.car ? 100 : 200);
for (let s = 1; s <= 11; s++) { time(11, 1, 5); console.log(`  ${names[s].padEnd(26)} ${time(s, kv.car ? 1 : 4, 15).toFixed(2)} ms`); }
console.log(`  ${names[0].padEnd(26)} ${time(0, 1, kv.car ? 40 : 120).toFixed(2)} ms`);
if (vm.errors?.length) console.log('errors', JSON.stringify(vm.errors.slice(0, 3)));
fs.rmSync(out, { force: true });
process.exit(0);
