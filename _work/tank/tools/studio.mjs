// The designers' studio: a copy of the game as it is now, where they look at their tanks while the game itself goes on being changed.   node tools/studio.mjs [tank_studio2]   -> ../tank_studio (ignored by git; made anew: not while somebody works in it)
import fs from 'node:fs'; import path from 'node:path'; import url from 'node:url';
const T = path.join(path.dirname(url.fileURLToPath(import.meta.url)), '..'), S = path.join(T, '..', process.argv[2] ?? 'tank_studio'), put = (from, to = from) => fs.cpSync(path.join(T, from), path.join(S, to), { recursive: true });
if (!/^tank_studio\d?$/.test(path.basename(S)) || path.dirname(S) !== path.dirname(T)) throw new Error(S); fs.rmSync(S, { recursive: true, force: true }); fs.mkdirSync(path.join(S, 'data'), { recursive: true }); fs.writeFileSync(path.join(S, '.gitignore'), '*\n');
for (const f of ['src', 'build.mjs', 'cold.mjs', 'sounds.mjs', 'maps', 'out/p', 'out/rauray', 'snd/cues.json', 'snd/mp3', 'out/accel113', 'test/page.mjs', 'test/lib.mjs', 'test/views.mjs', 'bake/data.mjs', 'bake/armour.mjs', 'bake/weak.mjs', 'bake/way.mjs', 'bake/stop.mjs', 'bake/mesh.mjs', 'bake/parts.mjs', 'bake/track.mjs']) if (fs.existsSync(path.join(T, f))) put(f); put('tools/shoot.mjs', 'shoot.mjs');
// (the tanks are the ones of the game's own folder)
{ const f = path.join(S, 'bake/data.mjs'), s = fs.readFileSync(f, 'utf8'), a = 'import(`./${n}.mjs`)'; if (s.split(a).length !== 2) throw new Error('data.mjs: where are the tanks loaded?'); fs.writeFileSync(f, s.replace(a, 'import(`../../tank/bake/${n}.mjs`)')); }
console.log('->', S);
