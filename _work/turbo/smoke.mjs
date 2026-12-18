// Does the local editor page start with each build, and does a small project run? usage: node smoke.mjs
import path from 'node:path';
import { runOn, HERE } from './lib.mjs';
const file = path.join(HERE, '..', 'tips', 'skip.ent');
for (const engine of ['release', 'develop']) {
    const r = await runOn(file, { engine, vars: ['done'], lists: [], timeout: 30000 });
    console.log(engine, JSON.stringify({ done: r.done, ms: r.ms, info: r.info, served: r.served, miss: r.miss.slice(0, 5), errors: r.errors.slice(0, 6) }));
}
