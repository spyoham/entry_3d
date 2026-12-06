// Runs difftest.mjs over every .ent it can find, one work per process, a few at a time.
//
//   node corpus.mjs [dir ...] [--ticks 300] [--jobs 4] [--inputs] [--kernel] [--trial keep|drop|real] [--restart 97] [--seed 1]
//                   [--base dir] [--opt dir] [--max-mb 40] [--timeout 600]
// Works the original itself cannot load in Node (its parser runs out of stack on the largest) are
// listed as skipped: there is nothing to compare them with.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

const HERE = path.dirname(url.fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const flags = new Set(['inputs', 'kernel']);
const opts = {}; const dirs = [];
for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith('--')) { const k = args[i].slice(2); if (flags.has(k)) opts[k] = true; else opts[k] = args[++i]; }
    else dirs.push(args[i]);
}
if (!dirs.length) dirs.push(path.resolve(HERE, '../../..'));
const maxBytes = Number(opts['max-mb'] ?? 40) * 1024 * 1024;

const files = [];
const seen = new Set();
function walk(dir, depth) {
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const entry of entries) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            if (depth < 6 && !['node_modules', '.git', 'old', 'ext', 'rel'].includes(entry.name) && !entry.name.startsWith('ext-')) walk(full, depth + 1);
        } else if (entry.name.endsWith('.ent')) {
            const size = fs.statSync(full).size;
            const key = `${entry.name}:${size}`;        // the same work copied around is run once
            if (size <= maxBytes && !seen.has(key)) { seen.add(key); files.push(full); }
        }
    }
}
for (const dir of dirs) { if (dir.endsWith('.ent')) files.push(path.resolve(dir)); else walk(path.resolve(dir), 0); }

const pass = [];
for (const k of ['ticks', 'seed', 'restart', 'base', 'opt', 'full', 'trial']) if (opts[k] !== undefined) pass.push(`--${k}`, String(opts[k]));
for (const k of flags) if (opts[k]) pass.push(`--${k}`);
const jobs = Number(opts.jobs ?? 4);
const timeout = Number(opts.timeout ?? 600) * 1000;
const tally = { ok: 0, diff: 0, skip: 0, fail: 0 };
const notable = [];
let base = 0, fast = 0;
let onFastPaths = 0, withKernel = 0;   // how many of the works ran on the fast paths ($TESSVM) and with the kernel in

function runOne(file) {
    return new Promise((resolve) => {
        const child = spawn(process.execPath, ['--stack-size=3900', '--max-old-space-size=6000', path.join(HERE, 'difftest.mjs'), file, ...pass], { stdio: ['ignore', 'pipe', 'pipe'] });
        let out = '';
        child.stdout.on('data', (d) => { out += d; });
        child.stderr.on('data', (d) => { if (out.length < 20000) out += d; });
        const timer = setTimeout(() => { out += '\nTIMEOUT'; child.kill(); }, timeout);
        child.on('close', () => {
            clearTimeout(timer);
            const line = out.split('\n').find((l) => /^(ok|DIFF|FAIL|SKIP) /.test(l)) ?? (out.includes('TIMEOUT') ? 'TIMEOUT' : `FAIL ${out.trim().split('\n').find((l) => /Error|FATAL/.test(l))?.slice(0, 200) ?? out.trim().slice(0, 200)}`);
            const name = path.relative(path.resolve(HERE, '../../..'), file);
            if (line.startsWith('ok ')) {
                tally.ok += 1;
                const m = /base (\d+) ms, opt (\d+) ms/.exec(line);
                if (m) { base += Number(m[1]); fast += Number(m[2]); }
                if (line.includes('fast true')) onFastPaths += 1;
                if (line.includes('kernel on/on')) withKernel += 1;
            } else if (line.startsWith('DIFF')) { tally.diff += 1; notable.push(`DIFF ${name}: ${line.slice(0, 400)}`); }
            else if (/Maximum call stack|heap out of memory|base load|neither side loads/.test(line + out)) { tally.skip += 1; notable.push(`skip ${name}: the original does not load it here`); }
            else { tally.fail += 1; notable.push(`FAIL ${name}: ${line.slice(0, 300)}`); }
            resolve();
        });
    });
}

let next = 0;
await Promise.all(Array.from({ length: jobs }, async () => { while (next < files.length) await runOne(files[next++]); }));
for (const line of notable) console.log(line);
console.log(`${files.length} works [${pass.join(' ')}]: ${tally.ok} same, ${tally.diff} different, ${tally.fail} failed, ${tally.skip} skipped; ${onFastPaths} on the fast paths, ${withKernel} with the kernel in; script time ${base} ms -> ${fast} ms (x${(base / Math.max(1, fast)).toFixed(2)})`);
process.exit(tally.diff || tally.fail ? 1 : 0);
