// Runs whole works on the real Entry engine and on the accelerator (mode 'entry') for a number of
// frames and compares every variable, list and object.
//   node test/real/works.mjs [--frames 30] [--seed 3] [--show] [--node] [--times] work.ent ...
// --times: also says how long the frames took on each side (the engine's own work for a frame, no
// drawing on either side), and runs the accelerator's other arithmetic (JS) for its time.
// Both run at speed 50 (a frame every 20 ms) on a clock that moves only with the frames: Entry's
// page gets Playwright's clock, the accelerator its frame clock set to the same moment. So waits,
// the timer and the calendar agree, and whatever still differs is a difference in what the blocks
// do. The accelerator runs in a page of the same browser (--node: in Node, whose sin and cos
// differ from Chromium's in the last digit for some angles).
import path from 'node:path';
import { openRealEntry } from './entry.mjs';
import { openMine, runInNode } from './mine.mjs';
import { loadProjectWithPictures } from '../harness.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const frames = Number(opt('frames', 30));
const seed = Number(opt('seed', 3));
const show = args.includes('--show');
const times = args.includes('--times');
const limit = Number(opt('timeout', 240)) * 1000; // for one work on the real engine
const files = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && ['--frames', '--seed', '--timeout'].includes(args[i - 1])));
const within = (promise, ms, what) => {
    let timer;
    return Promise.race([promise, new Promise((_, no) => { timer = setTimeout(() => no(new Error(what + ': no answer in ' + ms / 1000 + ' s')), ms); })]).finally(() => clearTimeout(timer));
};
const str = (v) => (v && typeof v === 'object' ? ('n' in v ? v.n : 's' in v ? v.s : v.o) : String(v));

let real = await openRealEntry();
let browser = args.includes('--node') ? null : await openMine(real.context);
/** A work that is too much for Entry can take the browser down with it: start a new one. */
async function reopen() {
    await within(real.close(), 8000, 'closing the browser').catch(() => {});
    real = await openRealEntry();
    browser = args.includes('--node') ? null : await openMine(real.context);
}
let bad = 0;
let skipped = 0;
let ran = 0;
for (const file of files) {
    // (timing: once Entry's page has had the test's clock, every later page of that browser has it from its first
    // moment, with no real clock left to keep aside; so every work gets a browser of its own)
    if (times && ran++ > 0) await reopen();
    const project = await loadProjectWithPictures(file);
    project.speed = 50;
    // Entry keeps the last 5000 items of a list and drops the rest, the accelerator keeps them all
    const long = (project.variables ?? []).find((v) => v.variableType === 'list' && (v.array?.length ?? 0) > 5000);
    if (long) { console.log(`skip ${path.basename(file)}: the list "${long.name}" has ${long.array.length} items, Entry itself cuts it to 5000`); skipped++; continue; }
    let want;
    try { want = await within(real.runVirtual(JSON.parse(JSON.stringify(project)), frames, { seed, stepMs: 20, timed: times }), limit, 'real Entry'); } catch (err) {
        console.log(`ERROR ${path.basename(file)}: ${String(err).split('\n')[0].slice(0, 200)}`);
        bad++;
        await reopen();
        continue;
    }
    const opts = { seed, epoch: want.clockBase };
    let mine;
    try { mine = browser ? await within(browser.run(project, frames, opts), limit, 'the accelerator') : runInNode(project, frames, opts); } catch (err) { console.log(`ERROR ${path.basename(file)} (accelerator): ${String(err).slice(0, 300)}`); bad++; continue; }
    const diffs = [];
    let checked = 0;
    for (const [name, value] of Object.entries(want.vars)) {
        if (!(name in mine.vars)) continue;
        checked++;
        if (mine.vars[name] !== str(value)) diffs.push(`var ${name}: mine ${JSON.stringify(mine.vars[name])}  entry ${JSON.stringify(str(value))}`);
    }
    for (const [name, items] of Object.entries(want.lists)) {
        const m = mine.lists[name];
        if (!m) continue;
        if (m.length !== items.length) { checked++; diffs.push(`list ${name}: length mine ${m.length}  entry ${items.length}`); continue; }
        let first = -1;
        let count = 0;
        for (let i = 0; i < m.length; i++) {
            checked++;
            if (m[i] !== str(items[i])) { count++; if (first < 0) first = i; }
        }
        if (count) diffs.push(`list ${name}: ${count} of ${m.length} differ, first [${first + 1}] mine ${JSON.stringify(m[first])}  entry ${JSON.stringify(str(items[first]))}`);
    }
    want.objects.forEach((o) => {
        const e = mine.objects.find((x) => x.id === o.id);          // (Entry lists the objects by scenes)
        if (!e) return;
        if (String(e.clones) !== String(o.clones)) diffs.push(`object ${o.name}: clones mine ${e.clones}  entry ${o.clones}`);
        else o.each.forEach((c, at) => {
            for (const k of Object.keys(c)) {
                checked++;
                if (String(e.each[at][k]) !== String(c[k])) diffs.push(`object ${o.name}, clone ${at + 1}, ${k}: mine ${e.each[at][k]}  entry ${c[k]}`);
            }
        });
        for (const k of ['x', 'y', 'rotation', 'direction', 'scaleX', 'scaleY', 'visible']) {
            checked++;
            if (e[k] !== String(o[k])) diffs.push(`object ${o.name}.${k}: mine ${e[k]}  entry ${o[k]}`);
        }
    });
    const notes = [];
    if (want.errors.length) notes.push(`entry: ${want.errors[0].slice(0, 100)}`);
    if (mine.errors.length) notes.push(`mine: ${mine.errors[0].slice(0, 100)}`);
    if (want.state !== 'run' || want.ticks !== frames) notes.push(`entry ${want.state} after ${want.ticks}`);
    if (mine.unknown.length) notes.push(`unknown blocks: ${mine.unknown.join(',')}`);
    if (diffs.length) bad++;
    let timing = '';
    if (times) {
        // the best of three for the accelerator (its frames take a moment, the first run also warms the code up)
        const again = async (o) => { let best = Infinity; for (let i = 0; i < 3; i++) best = Math.min(best, (browser ? await browser.run(project, frames, o) : runInNode(project, frames, o)).ms); return best; };
        const mineMs = Math.min(mine.ms, await again(opts)), jsMs = await again({ ...opts, mode: 'js' });
        timing = ` | ${frames} frames: entry ${want.ms.toFixed(0)} ms, accelerator ${mineMs.toFixed(1)} ms (${(want.ms / mineMs).toFixed(0)}x), js ${jsMs.toFixed(1)} ms (${(want.ms / jsMs).toFixed(0)}x)`;
    }
    console.log(`${diffs.length ? 'DIFF' : 'same'} ${path.basename(file)}: ${checked} values, ${diffs.length} differ${notes.length ? ' | ' + notes.join(' | ') : ''}${timing}`);
    for (const d of diffs.slice(0, show ? 60 : 6)) console.log('   ' + d.slice(0, 300));
}
await within(real.close(), 8000, 'closing the browser').catch(() => {});
console.log((bad ? `${bad} work(s) differ` : 'all the same') + (skipped ? `, ${skipped} skipped` : ''));
process.exit(bad ? 1 : 0);
