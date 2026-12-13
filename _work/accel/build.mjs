// Puts the runtime into the extension folder (엔트리 가속기/src) and the page for .ent files next to it.
//   node _work/accel/build.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, '../../엔트리 가속기');
const src = path.join(here, 'src');
fs.mkdirSync(path.join(out, 'src'), { recursive: true });
const wanted = new Set(fs.readdirSync(src).filter((f) => f.endsWith('.js')));
for (const f of fs.readdirSync(path.join(out, 'src'))) if (!wanted.has(f)) fs.rmSync(path.join(out, 'src', f));
let bytes = 0;
for (const f of wanted) {
    const data = fs.readFileSync(path.join(src, f));
    fs.writeFileSync(path.join(out, 'src', f), data);
    bytes += data.length;
}
fs.copyFileSync(path.join(here, 'player.html'), path.join(out, 'player.html'));
console.log(`${wanted.size} files, ${(bytes / 1024).toFixed(0)} KB -> ${out}`);
