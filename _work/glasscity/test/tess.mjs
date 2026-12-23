// Does tessvm take the work? The game runs with the accelerator only ($SCREEN), but many who open it on the site have
// tessvm: it must start there and say so (main.js, $ACCEL != 1). tessvm writes the work out as text and reads that back;
// v0.5 and v0.6 as first published stopped there ("작품을 옮기지 못했습니다 (2446:6 여기서 시작할 수 있는 문법이 없습니다)").
//   node test/tess.mjs [work.ent] [--ref <tessvm's folder>] [--shot]
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import url from 'node:url';
import { createRequire } from 'node:module';
import { HERE, loadProject } from './lib.mjs';

const args = process.argv.slice(2);
const at = args.indexOf('--ref');
/** The folder of the newest of the store's versions in _work/tessvm/rel (git does not keep them); null: there is none. */
export function tessRef() {
    const REL = path.join(HERE, '../../tessvm/rel');
    const all = fs.existsSync(REL) ? fs.readdirSync(REL).filter((d) => /^\d+(\.\d+)+$/.test(d)) : [];
    return all.length ? path.join(REL, all.sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).pop()) : null;
}

if (process.argv[1] && path.resolve(process.argv[1]) === url.fileURLToPath(import.meta.url)) await main();

async function main() {
const ref = at >= 0 ? path.resolve(args[at + 1]) : tessRef();
if (!ref) { console.log('no tessvm in _work/tessvm/rel: copy the installed extension there, in a folder named after its version'); process.exit(1); }
const work = args.find((a, i) => !a.startsWith('--') && !(at >= 0 && i === at + 1)) ?? path.join(HERE, '..', 'out', 'city.ent');
const require = createRequire(path.join(HERE, '../../../entry-vibe-coding/package.json'));
const { chromium } = require('playwright');
let bad = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) bad++; };

const project = await loadProject(work);
const TYPES = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm', '.css': 'text/css' };
const DOT = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const server = http.createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const send = (type, body) => { res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' }); res.end(body); };
    if (p === '/page.html') return send('text/html', '<!doctype html><meta charset="utf-8"><style>body{margin:0}#stage{width:960px;height:540px}</style><div id="stage"></div>');
    if (p === '/work.json') return send('application/json', JSON.stringify(project));
    const file = path.join(ref, p);
    if (file.startsWith(ref) && fs.existsSync(file) && fs.statSync(file).isFile()) return send(TYPES[path.extname(file)] ?? 'application/octet-stream', fs.readFileSync(file));
    if (p.endsWith('.png')) return send('image/png', DOT);      // (the pictures do not matter here)
    res.writeHead(404); res.end();
});
await new Promise((go) => server.listen(0, '127.0.0.1', go));
const browser = await chromium.launch();
try {
    const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
    const problems = [];
    page.on('pageerror', (e) => problems.push(e.message));
    await page.goto(`http://127.0.0.1:${server.address().port}/page.html`);
    const made = await page.evaluate(async () => {
        const { toTessProject } = await import('/page/tess-project.js');
        const { boot } = await import('/vendor/tessvm/web/boot.js');
        const work = await (await fetch('/work.json')).json();
        work.id = 'local';
        const t0 = performance.now();
        try { window.__built = toTessProject(work); } catch (e) { return { said: e.message }; }
        const ms = performance.now() - t0;
        window.__h = await boot({ project: window.__built.project, container: document.getElementById('stage'), autoStart: false, boost: false, svg: false, keyTarget: document.body });
        window.__h.start();
        return { ms };
    });
    check(!made.said, `tessvm ${path.basename(ref)} turns the work into its own text and back${made.said ? ': ' + made.said : ` in ${(made.ms / 1000).toFixed(1)} s`}`);
    if (!made.said) {
        await page.waitForTimeout(2500);
        const r = await page.evaluate(() => {
            const vm = window.__h.vm;
            const seen = [];
            for (const t of vm.targets) for (const e of [t.entity, ...t.clones.map((c) => c.entity ?? c)]) if (e?.visible && e.text) seen.push(String(e.text));
            return { errors: (vm.errors ?? []).map((e) => e.message), seen };
        });
        check(r.errors.length === 0 && problems.length === 0, `it runs without errors${r.errors.concat(problems).slice(0, 2).map((x) => ': ' + x).join('')}`);
        check(r.seen.some((x) => x.includes('엔트리 가속기')), `and says what it needs: ${JSON.stringify(r.seen)}`);
        if (args.includes('--shot')) { fs.mkdirSync(path.join(HERE, 'shots'), { recursive: true }); await page.screenshot({ path: path.join(HERE, 'shots', 'tess.png') }); }
    }
} finally { await browser.close(); server.close(); }
console.log(bad ? `${bad} FAILED` : 'all right');
process.exit(bad ? 1 : 0);
}
