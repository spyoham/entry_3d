// node all.mjs <k>/<n> files... : bring in, compare the whole project.json
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { readEnt } from 'file:///E:/entry_3d/entry-ai-kit/tools/runner/ent.js';
import { writeWork, countBlocks } from 'file:///E:/entry_3d/entry-ai-kit/tools/import.mjs';
import { loadEnt } from 'file:///E:/entry_3d/entry-ai-kit/tools/check.mjs';
import { firstDifference } from 'file:///E:/entry_3d/entry-ai-kit/tools/exact.mjs';
const [k, n] = process.argv[2].split("/").map(Number), files = fs.readFileSync(process.argv[3], "utf8").split(/\r?\n/).filter(Boolean).filter((_, i) => i % n === k - 1);
for (const f of files) {
  const dir = path.resolve('t', path.basename(f, '.ent').replace(/[^\p{L}\p{N}_]+/gu, '_') + '_' + k), t = performance.now();
  try {
    const bytes = fs.readFileSync(f), inflate = (b) => new Uint8Array(zlib.gunzipSync(b)), { project, files: inside } = await readEnt(new Uint8Array(bytes), inflate);
    fs.rmSync(dir, { recursive: true, force: true });
    const m = await writeWork(project, inside, dir, { bytes, out: dir + '.ent', title: String(project.name || 'x') });
    const d = firstDifference(project, await loadEnt(dir + '.ent')), strict = JSON.stringify(project) === JSON.stringify(await loadEnt(dir + '.ent'));
    const after = (await readEnt(new Uint8Array(fs.readFileSync(dir + '.ent')), inflate)).files;
    const lost = [...inside].filter(([p, b]) => !p.endsWith('project.json') && !(after.has(p) && Buffer.compare(Buffer.from(b), Buffer.from(after.get(p))) === 0)).length;
    console.log(`${d ? 'DIFF' : strict ? 'same' : 'same*'} ${path.basename(f)} blocks ${countBlocks(project)} raw ${m.rough} files-lost ${lost} ${((performance.now() - t) / 1000).toFixed(1)}s ${d ?? ''}` + (m.notes.length ? '\n     ' + m.notes.join(' | ').slice(0, 300) : ''));
  } catch (e) { console.log('FAIL', path.basename(f), String(process.env.STACK ? e.stack : e.message).slice(0, 700)); }
  fs.rmSync(dir + '.ent', { force: true });
}
process.exit(0);
