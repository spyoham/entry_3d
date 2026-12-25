// 멀티터치 시연: node build.mjs  ->  ../../멀티터치 시연 v1.0.ent
// (그림과 소리를 바꿨으면 먼저 node art.mjs, node sounds.mjs)
import path from 'node:path';
import url from 'node:url';
import { buildWork, report } from '../../entry-ai-kit/tools/build.mjs';
import { VERSION } from './work.mjs';
const HERE = path.dirname(url.fileURLToPath(import.meta.url));
export const OUT = path.join(HERE, '../..', `멀티터치 시연 v${VERSION}.ent`);
export const build = (out = OUT) => buildWork(HERE, { out });
if (process.argv[1] && import.meta.url === url.pathToFileURL(path.resolve(process.argv[1])).href) {
    try {
        const r = await build();
        for (const w of r.warnings) console.log('주의: ' + w);
        console.log(path.basename(r.file), JSON.stringify(r.stats));
    } catch (e) { report(e); }
}
