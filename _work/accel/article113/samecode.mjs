// Whether another version of the accelerator compiles the works of the tessvm comparison to the same code, letter for
// letter: if it does, the times measured with that version (tessvm.mjs, with 1.12) hold for this one too.
//   git archive 08ebe34 src | tar -x -C <folder>          (in _work/accel; 08ebe34 is 1.12)
//   node article113/samecode.mjs <folder>/src [--part 1/3]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadProject } from '../test/harness.mjs';
import { WORKS } from './tessvm.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..', '..', '..');
const older = path.resolve(process.argv[2]), newer = path.join(root, '엔트리 가속기', 'src');
const [part, of] = (process.argv.includes('--part') ? process.argv[process.argv.indexOf('--part') + 1] : '1/1').split('/').map(Number);
const load = async (dir) => (await import(pathToFileURL(path.join(dir, 'runtime.js')))).Vm;
const [A, B] = [await load(older), await load(newer)];
// (what runs around the compiled code: only files that a work without $GPU names does not come to may differ)
const changed = fs.readdirSync(newer).filter((f) => !fs.existsSync(path.join(older, f)) || !fs.readFileSync(path.join(older, f)).equals(fs.readFileSync(path.join(newer, f))));
if (part === 1) console.log('files that differ:', changed.join(', '));
let bad = 0;
for (const [i, name] of WORKS.entries()) {
    if (i % of !== part - 1) continue;
    const project = await loadProject(path.join(root, name + '.ent'));
    const gpu = JSON.stringify(project).includes('$GPU');
    for (const mode of ['entry', 'js']) for (const tessvm of [true, false]) {
        const [a, b] = [A, B].map((Vm) => new Vm(JSON.parse(JSON.stringify(project)), { mode, tessvm, random: () => 0.5 }).source);
        if (typeof a !== 'string' || a.length < 100) throw new Error(name + ': no code');
        if (a !== b || gpu) { bad++; console.log(`DIFFERENT ${name} (${mode}, tessvm ${tessvm})${gpu ? ' names $GPU' : ''}`); }
    }
    console.log(`${name}: compared`);
}
console.log(bad ? `${bad} differ` : 'all the same');
