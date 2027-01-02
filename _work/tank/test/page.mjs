// The work in the accelerator's player page on a real graphics card (what the tests with pictures share).
import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { execFile, execFileSync } from 'node:child_process';
import { HERE, writePng } from './lib.mjs'; import { serveSources } from '../../accel/test/real/mine.mjs';
// (the accelerator as it was released: taken out of git into out/accel113, since the folders of the source and of the extension may just be worked on; ACCEL=folder: another one)
const ACCEL = path.resolve(HERE, '..', process.env.ACCEL ?? 'out/accel113');
if (!process.env.ACCEL && !fs.existsSync(ACCEL)) { fs.mkdirSync(ACCEL, { recursive: true }); execFileSync('tar', ['-x', '-C', ACCEL, '--strip-components=1'], { input: execFileSync('git', ['archive', 'eb51532', '엔트리 가속기'], { cwd: path.join(HERE, '../../..'), maxBuffer: 1e9 }) }); }
// Windows slows a program without a window down now and then (its thrift: two, three times as slow for seconds): every process of the browser with this profile is told that it must not be. Gives back which processes those are
export const awake = (profile) => new Promise((ok) => {
    if (process.platform !== 'win32') return ok([]); const name = path.basename(profile).replace(/'/g, "''");
    const script = `$q = Add-Type -PassThru -Name Q -MemberDefinition '[DllImport("kernel32.dll")] public static extern bool SetProcessInformation(IntPtr h, int c, uint[] s, int n);'; $a = Get-CimInstance Win32_Process -Filter "Name LIKE '%chrom%' OR Name LIKE '%headless%'"; $m = @($a | Where-Object { $_.CommandLine -like '*\\${name}*' } | ForEach-Object { $_.ProcessId }); $i = @($m + ($a | Where-Object { $m -contains $_.ParentProcessId } | ForEach-Object { $_.ProcessId }) | Select-Object -Unique); $n = 0; foreach ($p in Get-Process -Id $i) { if ($q::SetProcessInformation($p.Handle, 4, [uint32[]](1, 1, 0), 12)) { $n++ } }; $i -join ' '`;
    execFile('powershell', ['-NoProfile', '-NonInteractive', '-Command', script], { windowsHide: true, timeout: 20000 }, (err, out) => ok(String(out).trim().split(/\s+/).map(Number).filter(Boolean)));
});
export const chromium = () => createRequire(path.join(HERE, '../../../entry-vibe-coding/package.json'))('playwright').chromium;
export async function open(work, { threads = 0, fresh = false, w = 1600, h = 900, quiet = false, before = null, angle = 'd3d11' } = {}) {
    const profile = path.join(HERE, '..', 'out', process.env.PROFILE ?? 'gpu_profile'); if (fresh) fs.rmSync(profile, { recursive: true, force: true });
    const served = await serveSources(ACCEL, { isolated: true });
    const browser = await chromium().launchPersistentContext(profile, { headless: !process.env.HEAD, channel: 'chromium', viewport: { width: w, height: h }, args: ['--enable-gpu', `--use-angle=${angle}`, '--ignore-gpu-blocklist', ...(before ? ['--disable-audio-output'] : [])] }); // (before: test/hear.mjs, which must not depend on the loudspeakers)
    const page = await browser.newPage(); page.setDefaultTimeout(0); if (before) await page.addInitScript(before);
    page.on('pageerror', (e) => console.log('pageerror', e.message)); page.on('console', (m) => { if (!quiet && ['warning', 'error'].includes(m.type()) && !/404/.test(m.text())) console.log('    ', m.text().slice(0, 600)); });
    await page.goto(`${served.base}/player.html?mode=js${threads ? '&threads=' + threads : ''}`);
    await page.setInputFiles('#file', work); await page.waitForFunction(() => window.player?.vm && !document.querySelector('.ea-cover button').hidden, null, { timeout: 60000 });
    // (what only the cold code uses lies in the memory of its machine: ../cold.mjs)
    const own = fs.existsSync(work + '.json') ? JSON.parse(fs.readFileSync(work + '.json', 'utf8')).map : {};
    await page.evaluate((own) => {
        const vm = window.player.vm, VS = vm.model.lists.findIndex((v) => v.name === 'vmS'), VT = vm.model.lists.findIndex((v) => v.name === 'vmT'), gi = (n) => { const i = vm.model.globals.findIndex((v) => v.name === n); if (i < 0) throw new Error('no variable ' + n); return i; };
        window.G = (n) => (n in own ? vm.listItems(VS)[own[n] - 1] : vm.globalGet[gi(n)]()); window.S = (o) => { for (const [n, v] of Object.entries(o)) if (n in own) vm.listItems(VS)[own[n] - 1] = v; else vm.globalSet[gi(n)](v); }; /* one place (from 0) of a list, wherever it lives */ window.SL = (n, i, v) => { if (n in own) vm.listItems(own[n][0] === 't' ? VT : VS)[own[n][own[n][0] === 't' ? 1 : 0] + i] = v; else { const k = vm.model.lists.findIndex((q) => q.name === n), a = vm.listItems(k); a[i] = v; if (Number(vm.listItems(k)[i]) !== Number(v)) { const b = Array.from(a, Number); b[i] = v; vm.fillList(k, b); } } /* (a list of numbers in the memory of WebAssembly gives only a view) */ }; window.L = (n) => (n in own ? (own[n][0] === 't' ? vm.listItems(VT).slice(own[n][1], own[n][1] + own[n][2]) : vm.listItems(VS).slice(own[n][0], own[n][0] + (own[n][2] ? vm.listItems(VS)[own[n][0] - 1] : own[n][1]))) : vm.listItems(vm.model.lists.findIndex((v) => v.name === n)));
        window.frame = () => new Promise((r) => requestAnimationFrame(r));
    }, own);
    // (another map, era, sky: in the very first frame of the loader, which then begins anew. Asked for after the click it came too late on a busy computer: the land of one map, the houses of the other above it)
    if (process.env.MAPN || process.env.ERAN || process.env.SKY) await page.evaluate(([m, e, s]) => { const go = () => { let n = 0; try { n = G('ldSt'); } catch { /* not there yet */ } if (n > 0) S({ mapN: m, erN: e, skK: s, ldSt: 0 }); else requestAnimationFrame(go); }; requestAnimationFrame(go); }, [+(process.env.MAPN ?? 1), +(process.env.ERAN ?? 1), +(process.env.SKY ?? 1)]);
    await page.click('.ea-cover button');
    const me = {
        page, get: (n) => page.evaluate((n) => G(n), n), set: (o) => page.evaluate((o) => S(o), o),
        errors: () => page.evaluate(() => window.player.vm.errors.map((e) => e.message)),
        loops: () => page.evaluate(() => window.player.vm.gpu.loops.map((s) => ({ name: s.loop.name, state: s.state, why: s.why, different: s.different, notes: s.notes, took: s.program?.took }))),
        refused: () => page.evaluate(() => window.player.vm.gpu.refused),
        async screen(file) {
            const d = await page.evaluate(() => { const W = G('$SCREEN_W'), H = G('$SCREEN_H'), s = L('$SCREEN'), a = new Uint8Array(W * H * 3); for (let i = 0; i < W * H; i++) { const v = Number(s[i]); a[i * 3] = v >> 16; a[i * 3 + 1] = v >> 8; a[i * 3 + 2] = v; } let t = ''; for (let i = 0; i < a.length; i += 30000) t += String.fromCharCode(...a.subarray(i, i + 30000)); return { W, H, t: btoa(t) }; });
            const rgb = Buffer.from(d.t, 'base64'); if (file) writePng(file, { w: d.W, h: d.H, rgb }); return { w: d.W, h: d.H, rgb };
        },
        /** The picture as it is set up now (tW x tH small!), every program of it by the card and by the processor: how many of the results differ, list by list. */
        compare: () => page.evaluate(async () => {
            const vm = window.player.vm, gpu = vm.gpu, was = gpu.compare, out = [], near = (a, b) => Math.abs(a - b) <= Math.max(0.02 * Math.abs(b), 1e-3);
            for (const s of gpu.loops) if (s.state === 'on' || s.state === 'resting') { s.state = 'checking'; s.checks = 0; }
            gpu.compare = function (s) {
                const say = []; for (const [l, x] of s.hold.lists) { const now = gpu.itemsOf(l); let n = 0, bad = 0, eg = ''; for (let i = 0; i < x.items.length; i++) if (x.seen[i]) { n++; if (!near(x.items[i], now[i])) { if (bad++ < 3) eg += ` [${i}] ${+x.items[i].toPrecision(5)}/${+now[i].toPrecision(5)}`; } } say.push([s.loop.listName(l), bad, n, eg]); }
                out.push([s.loop.name, say]); s.hold = null; s.state = 'on';
            };
            S({ tsG: 2 }); while (G('tsG')) await window.frame(); for (let i = 0; i < 200 && gpu.loops.some((s) => s.state === 'checking'); i++) await window.frame(); gpu.compare = was; return out;
        }),
        async close() { await browser.close(); served.close(); }, awake: () => awake(profile),
    };
    return me;
}
