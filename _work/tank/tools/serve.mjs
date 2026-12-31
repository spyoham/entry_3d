// The designers' picture server: the game stands loaded in a browser or two; for every request only the tank is encoded and put into it, so a sheet of eight pictures takes some seconds instead of half a minute.
//   node tools/serve.mjs [--pages 2] [--port 47311] [--studio tank_studio3]      it makes that studio anew for itself (what the game was when it began), and goes on until it is stopped.   tools/shoot.mjs asks it by itself when it is there
//   POST / {name, views: ["yaw,pitch,dist,fov,up,x,z", …] (as test/views.mjs), tank: [x, z, turn, turret, gun, run, paint, burnt], out: folder, sky, n, size}  -> {say} or {error}
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import url from 'node:url'; import { execFileSync, spawn } from 'node:child_process';
const a = process.argv.slice(2), opt = (n, d) => (a.includes('--' + n) ? a[a.indexOf('--' + n) + 1] : d), HERE = path.join(path.dirname(url.fileURLToPath(import.meta.url)), '..'), S = path.join(HERE, '..', opt('studio', 'tank_studio3')), PORT = +opt('port', 47311), PAGES = +opt('pages', 2), t0 = Date.now(), sec = (t) => ((Date.now() - t) / 1000).toFixed(1);
const node = (args, env = {}, cwd = S) => new Promise((ok, no) => { const c = spawn(process.execPath, args, { cwd, env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] }); let o = '', e = ''; c.stdout.on('data', (d) => { o += d; }); c.stderr.on('data', (d) => { e += d; }); c.on('close', (k) => (k ? no(new Error((o.slice(-1500) + '\n' + e.slice(-2500)).trim())) : ok(o))); });
// ---- its own studio: the game, but another era's tanks can be loaded at once, no ways for the computer's crews, and of the map only what is near the place where the tank stands
const AT = [1056, 720], NEAR = 340, edit = (f, l) => { const p = path.join(S, f); let s = fs.readFileSync(p, 'utf8'); for (const [x, y] of l) { if (s.split(x).length !== 2) throw new Error(`${f}: ${x}`); s = s.replace(x, () => y); } fs.writeFileSync(p, s); };
execFileSync(process.execPath, [path.join(HERE, 'tools/studio.mjs'), path.basename(S)]);
edit('src/main.js', [['let tsM = 0,', 'let tsQ = 0; // (tests)\nlet tsM = 0,'], ['      if (tsM > 0) { fxTest', '      if (tsQ == 1) { tsQ = 0; loadGo(1); } // (tests)\n      if (tsM > 0) { fxTest'], ['histOk = 0; nvS = 0; }', 'histOk = 0; nvS = 9; }']]);
{ const p = path.join(S, 'out/rauray/world.json'), w = JSON.parse(fs.readFileSync(p, 'utf8')), near = (x, z) => Math.hypot(x - AT[0], z - AT[1]) < NEAR, no = new Map(), shapes = [];
    w.ops = w.ops.filter((o) => (o[0] === 3 ? near(o[1] / 100, o[3] / 100) : near(o[2] / 100, o[4] / 100))); for (const o of w.ops) if (o[0] === 0) { if (!no.has(o[1])) { no.set(o[1], shapes.length); shapes.push(w.shapes[o[1]]); } o[1] = no.get(o[1]); } w.shapes = shapes; w.trees = w.trees.filter((t) => near(t[0] / 10, t[1] / 10)); w.blocks = w.blocks.filter((b) => near(b[0] / 100, b[1] / 100)); fs.writeFileSync(p, JSON.stringify(w)); console.log(`near it: ${w.ops.length} parts of houses, ${w.trees.length} trees`); }
await node(['bake/data.mjs'], { TANK: '-:leopard2', MAP: 'rauray', PACK: 'serve' }); await node(['build.mjs', 'out/serve.ent'], { PACK: 'serve' }); console.log('built after', sec(t0), 's');
// ---- the pages
process.env.PROFILE = 'serve'; const { open } = await import(url.pathToFileURL(path.join(S, 'test/page.mjs')).href), free = [], waiting = [];
async function page(k) {
    process.env.PROFILE = 'serve_' + k; const t = Date.now(), g = await open(path.join(S, 'out/serve.ent'), { quiet: true }); g.k = k; await g.page.waitForFunction(() => G('state') > 0 || window.player.vm.errors.length); const e = await g.errors(); if (e.length) throw new Error(e.join('\n')); await g.set({ tsN: 1 });
    await g.set({ tsK: 1, tsI: 1, tsX: AT[0], tsZ: AT[1], tsA: 230, tsC: 1 }); await g.set({ tW: 160, tH: 90, sW: 160, sH: 90 });
    for (;;) { await g.set({ tsG: 2 }); await g.page.waitForTimeout(300); const s = await g.loops(); if (s.every((x) => ['on', 'off', 'resting'].includes(x.state)) || Date.now() - t > 120000) { if ((await g.refused()).length) throw new Error(JSON.stringify(await g.refused())); break; } }
    await g.page.evaluate(() => {
        const at = (n) => { const i = window.player.vm.model.lists.findIndex((v) => v.name === n); if (i < 0) throw new Error('no list ' + n); return i; }, read = (n) => Array.from(window.player.vm.listItems(at(n))), put = (n, l) => window.player.vm.fillList(at(n), l);
        // another tank: its text behind all the others, its jobs too, its row of every table; then the work loads "another era"
        window.put = async (o) => {
            // (what the last tank left is cut off again)
            window.was ??= { PKS: read('PKS'), JB: read('JB') }; const PKP = read('PKP'), JBS = read('JBS'); PKP[1] = was.PKS.length + 1; JBS[1] = was.JB.length / 9 + 1; put('PKS', [...was.PKS, ...o.pieces]); put('PKP', PKP); put('JB', [...was.JB, ...o.jobs.flat(), 0, 0, 0, 0, 0, 0, 0, 0, 0]); put('JBS', JBS);
            for (const n of ['TKI', 'TWL', 'PNT', 'TKS']) put(n, o[n]);
            S({ tsQ: 1 }); while (G('tsQ') || Number(G('state')) < 1) { if (window.player.vm.errors.length) throw new Error(window.player.vm.errors.map((e) => e.message).join('\n')); await frame(); } S({ tsN: 1 });
        };
        window.shot = async ({ v, w, h, n }) => {
            const rad = Math.PI / 180, H = L('$GPU_H'), up = (x, z) => Number(H[Math.round(z / 2) * 1024 + Math.round(x / 2)]), P = ['TPX', 'TPY', 'TPZ'].map((q) => Number(L(q)[0])), [yaw, pitch, d, fov = 50, u = 1.3, s = 0, a = 0] = v.split(',').map(Number), e = [P[0] + s - Math.sin(yaw * rad) * Math.cos(pitch * rad) * d, P[1] + u + Math.sin(pitch * rad) * d, P[2] + a - Math.cos(yaw * rad) * Math.cos(pitch * rad) * d, yaw, -pitch, fov];
            const low = up(e[0], e[2]) + 0.25; if (e[1] < low) e[1] = low; S({ cX: e[0], cY: e[1], cZ: e[2], tsY: e[3], tsP: e[4], tsF: e[5], tW: w, tH: h, sW: w, sH: h }); for (let k = 0; k < n; k++) { S({ tsG: k ? 1 : 2 }); while (G('tsG')) await frame(); }
        };
    });
    console.log(`page ${k} after ${sec(t)} s`); return g;
}
const give = (g) => { const w = waiting.shift(); if (w) w(g); else free.push(g); }, take = () => (free.length ? Promise.resolve(free.pop()) : new Promise((ok) => waiting.push(ok)));
const SHEET = 'import sys, os; from PIL import Image\no, w, h, n = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]); b = open(os.path.join(o, "shots.rgb"), "rb").read(); s = w*h*3; W, H = 960, 960*h//w; c = 2 if n > 1 else 1; t = Image.new("RGB", (W*c, H*((n+c-1)//c)))\nfor k in range(n):\n    i = Image.frombytes("RGB", (w, h), b[k*s:k*s+s]); i.save(os.path.join(o, f"shot_{k}.png"), compress_level=2); t.paste(i.resize((W, H), Image.LANCZOS), (k%c*W, k//c*H))\nt.save(os.path.join(o, "shots.png"), compress_level=4); os.remove(os.path.join(o, "shots.rgb"))';
async function shoot(q) {
    const t = Date.now(), J = path.join(S, 'out', `one_${process.pid}_${Math.random().toString(36).slice(2)}.json`), [w, h] = (q.size ?? '1600x900').split('x').map(Number); let one; if (!/^[a-z0-9_]+$/i.test(q.name)) throw new Error('name');
    try { await node([path.join(HERE, 'tools/one.mjs'), q.name, S, J], {}, HERE); one = JSON.parse(fs.readFileSync(J, 'utf8')); } finally { fs.rmSync(J, { force: true }); } const t1 = Date.now(); let g = await take(); const t2 = Date.now(), shots = [];
    for (let k = 0; ; k++) try {
        shots.length = 0; await g.page.evaluate((o) => put(o), one); const [x, z, A = 0, U = 0, E = 0, R = 0, paint = 1, burnt = 0] = q.tank; if (q.sky) await g.set({ tsS: +q.sky }); await g.page.evaluate(async (o) => { S(o); while (G('tsC')) await frame(); }, { tsK: 1, tsI: paint, tsX: x, tsZ: z, tsA: A, tsU: U, tsE: E, tsR: R, tsB: burnt, tsC: 1 });
        for (const v of q.views) { await g.page.evaluate((o) => shot(o), { v, w, h, n: q.n ?? 16 }); shots.push((await g.screen()).rgb); } const e = await g.errors(); if (e.length) throw new Error(e.join('\n')); break;
    } catch (e) { console.log(`page ${g.k}: ${String(e.message).slice(0, 300)}: made anew`); try { await g.close(); } catch { /* gone */ } g = await page(g.k); if (k) { give(g); throw e; } }
    give(g); fs.mkdirSync(q.out, { recursive: true }); for (const f of fs.readdirSync(q.out)) if (/^shot_\d+\.png$/.test(f)) fs.unlinkSync(path.join(q.out, f)); fs.writeFileSync(path.join(q.out, 'shots.rgb'), Buffer.concat(shots)); const t3 = Date.now();
    await new Promise((ok, no) => { const c = spawn('py', ['-3', '-I', '-c', SHEET, q.out, w, h, shots.length].map(String), { stdio: ['ignore', 'ignore', 'pipe'] }); let e = ''; c.stderr.on('data', (d) => { e += d; }); c.on('close', (k) => (k ? no(new Error(e)) : ok())); });
    console.log(new Date().toTimeString().slice(0, 8), q.name, q.views.length, 'pictures', sec(t), `s (encoded ${((t1 - t) / 1000).toFixed(1)}, waited ${((t2 - t1) / 1000).toFixed(1)}, drawn ${((t3 - t2) / 1000).toFixed(1)}, written ${sec(t3)})`); return `${one.say}\n-> ${path.join(q.out, 'shots.png')}  (${sec(t)} s)`;
}
for (let k = 1; k <= PAGES; k++) give(await page(k));
http.createServer((rq, rs) => { let b = ''; rq.on('data', (d) => { b += d; }); rq.on('end', async () => { let r; try { r = rq.method === 'POST' ? { say: await shoot(JSON.parse(b)) } : { ready: free.length, waiting: waiting.length }; } catch (e) { r = { error: e.message }; } rs.setHeader('content-type', 'application/json'); rs.end(JSON.stringify(r)); }); }).listen(PORT, '127.0.0.1', () => console.log('ready after', sec(t0), 's: http://127.0.0.1:' + PORT));
