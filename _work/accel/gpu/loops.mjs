// For every work: which loops take the time, and what stands between each of them and a WebGL2 fragment shader.
//   node loops.mjs [--seconds 5] [--threads 11] [--keys 13,32] [--do "30:down:13;36:up:13" | --do "say:the answer to a question"] work.ent ...
import path from 'node:path';
import url from 'node:url';
const ACCEL = url.fileURLToPath(new URL('../', import.meta.url));
const { loadProject, pool } = await import(url.pathToFileURL(ACCEL + 'test/harness.mjs').href);
const { Vm } = await import(url.pathToFileURL(ACCEL + 'src/runtime.js').href);
const { LoopCode } = await import(url.pathToFileURL(ACCEL + 'src/threads.js').href);
const { visit, Reader } = await import(url.pathToFileURL(ACCEL + 'src/wasm.js').href);

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv.splice(i, 2)[1] : d; };
const seconds = Number(opt('seconds', 5));
const nThreads = Number(opt('threads', 0));
const script = opt('do', '');
const keys = String(opt('keys', '')).split(',').filter(Boolean).map(Number);

const listNo = (x) => (x?.k === 'id' && /^L\d+$/.test(x.n) ? Number(x.n.slice(1)) : -1);

function describe(vm, L) {
    const t = vm.threads;
    const plan = t.plan;
    const { parts } = plan;
    const read = (name) => new Reader(parts.texts.get(name)).fn();
    let loop = null;
    visit(new Reader(L.hook.text).fn().body, (x) => { if (loop === null && (x.k === 'while' || x.k === 'for') && x.s === L.hook.start) loop = x; return loop === null; });
    const names = vm.model.lists.map((l) => l.name);
    const seen = new Set();
    const trees = [['loop', loop]];
    const callsOf = new Map();
    const look = (from, node) => visit(node, (x) => {
        if (x.k === 'call' && x.f.k === 'id' && plan.callees.has(x.f.n)) {
            (callsOf.get(from) ?? callsOf.set(from, new Set()).get(from)).add(x.f.n);
            if (!seen.has(x.f.n)) { seen.add(x.f.n); const b = read(x.f.n).body; trees.push([x.f.n, b]); look(x.f.n, b); }
        }
        return true;
    });
    look('loop', loop);
    // recursion
    let recursion = false;
    for (const f of seen) { const reach = new Set(); const go = (n) => { for (const c of callsOf.get(n) ?? []) if (!reach.has(c)) { reach.add(c); go(c); } }; go(f); if (reach.has(f)) recursion = true; }
    const reads = new Map(); const writes = new Map(); const others = new Map(); const gw = new Set();
    let nodes = 0; let arith = 0; let whole = 0; let loops = 0; let clock = 0; let random = 0; let push = 0;
    for (const [, tree] of trees) {
        visit(tree, (x) => {
            nodes++;
            if (x.k === 'while' || x.k === 'for') loops++;
            if (x.k === 'bin' && /^[-+*/%]$/.test(x.op)) arith++;
            if (x.k === 'set' && x.l.k === 'id' && /^[gG]\d+$/.test(x.l.n)) gw.add(x.l.n.slice(1));
            if (x.k === 'step' && x.a.k === 'id' && /^[gG]\d+$/.test(x.a.n)) gw.add(x.a.n.slice(1));
            if (x.k === 'item') { const l = listNo(x.a); if (l >= 0) reads.set(l, (reads.get(l) ?? 0) + 1); }
            if (x.k === 'set' && x.l.k === 'item') { const l = listNo(x.l.a); if (l >= 0) { writes.set(l, (writes.get(l) ?? 0) + 1); reads.set(l, (reads.get(l) ?? 0) - 1); } }
            if (x.k === 'call') {
                const f = x.f;
                if (f.k === 'id') {
                    const n = f.n;
                    if (n === 'h_lset') { const l = listNo(x.a[0]); writes.set(l, (writes.get(l) ?? 0) + 1); } else if (/timer/i.test(n)) clock++;
                    else if (/rand/i.test(n)) random++;
                    else if (n === 'o_spin') { /* the guard */ } else if (!/^f\d+$/.test(n) && !['h_num', 'h_cv', 'h_lget'].includes(n)) others.set(n, (others.get(n) ?? 0) + 1);
                } else if (f.k === 'of' && f.n === 'push') push++;
            }
            return true;
        });
    }
    const kinds = { i: 0, f: 0, '': 0 };
    for (const l of new Set([...reads.keys(), ...writes.keys()])) kinds[plan.listKind(l)]++;
    let bytes = 0;
    for (const l of reads.keys()) bytes += (vm.lists[l]?.length ?? 0);
    let code = null;
    try { code = new LoopCode(plan, L.hook, vm.mem, { control: t.controlAt, threads: 2, random: true, notes: 1024, sums: new Set(), tables: () => ({ paged: false, wide: 0 }), page: 8, empty: 0, coarse: false }); } catch (err) { code = { error: err.message ?? String(err) }; }
    return {
        where: (parts.nameOf?.(L.hook.key)) ?? L.hook.key, functions: seen.size, nodes, arith, loops, recursion, clock, random, push,
        others: [...others].map(([n, c]) => n + '×' + c).join(' '),
        listsRead: [...reads.keys()].filter((l) => reads.get(l) > 0).length, readItems: bytes,
        written: [...writes.keys()].map((l) => `${names[l]}[${vm.lists[l]?.length}]${plan.listKind(l) || '?'}${reads.get(l) > 0 ? ' rw' : ' w'}×${writes.get(l)}`),
        globalsWritten: gw.size, kinds: `int ${kinds.i} / float ${kinds.f} / any ${kinds['']}`,
        sums: code.error ? code.error : [...code.sums.keys()].length, mark: code.error ? '-' : code.mark ? [...code.mark.lists].map((l) => names[l]).join(',') : '',
    };
}

const opt2 = { answer: script.startsWith('say:') ? script.slice(4) : '개' };
const workers = pool(Math.max(1, nThreads));
for (const file of argv) {
    const name = path.basename(file, '.ent');
    try {
        const project = await loadProject(file);
        const vm = new Vm(project, { mode: 'js', threads: workers });
        const t = vm.threads;
        if (!t) { console.log(`\n### ${name}: no loops to hook (${vm.wasmError?.message ?? vm.threadsError?.message ?? 'no module'})`); continue; }
        const spent = new Map(); let total = 0;
        if (!nThreads) {
            t.begin = () => {};
            const old = t.consider.bind(t);
            t.consider = (now, ms) => {
                for (const L of t.loops) {
                    const rounds = L.rounds + L.armed - t.I[L.cell];
                    if (!L.each || rounds <= 0) continue;
                    const s = spent.get(L) ?? { ms: 0, rounds: 0, entries: 0 };
                    s.ms += Math.min(rounds * L.each, ms); s.rounds += rounds; s.entries += Math.max(t.I[L.cell + 1] - L.entries, 1);
                    spent.set(L, s);
                }
                total += ms;
                old(now, ms);
            };
        }
        vm.start();
        const t0 = performance.now();
        let frames = 0; let busy = 0;
        while (performance.now() - t0 < seconds * 1000) {
            const a = performance.now();
            for (const [i, k] of keys.entries()) if (frames === 20 + i * 10) vm.keyDown(k); else if (frames === 25 + i * 10) vm.keyUp(k);
            if (script) for (const step of script.split(';')) { const [at, what, ...v] = step.split(':'); if (Number(at) !== frames) continue; if (what === 'down') vm.keyDown(Number(v[0])); else if (what === 'up') vm.keyUp(Number(v[0])); else if (what === 'answer') vm.answer?.(v.join(':')); else if (what === 'msg') { const m = vm.model.messages?.find?.((x) => x.name === v[0]); if (m) vm.raise('message', m.id); } }
            if (vm.askToken) vm.submitAnswer(opt2.answer);
            vm.tick();
            busy += performance.now() - a;
            frames++;
            if (!vm.running && vm.liveThreads() === 0) break;
            if (frames % 4 === 0) await new Promise((r) => setTimeout(r, 1));
        }
        console.log(`\n### ${name}: ${frames} frames, ${(busy / frames).toFixed(2)} ms a frame, ${t.loops.length} loops in the module${vm.errors.length ? ', ERROR ' + vm.errors[0].message : ''}`);
        if (nThreads) {
            console.log('   ', JSON.stringify(t.stats));
            for (const L of t.loops.filter((x) => x.code || x.regions)) console.log(`    ${L.hook.key} ${L.phase} gain ${L.gain?.toFixed?.(2)} ratio ${L.ratio?.toFixed?.(2)} bad ${L.bad} share ${L.share?.toFixed(2)} length ${L.length?.toFixed?.(0)}`);
            continue;
        }
        const top = [...spent].map(([L, s]) => ({ L, share: s.ms / total, length: s.rounds / s.entries, each: L.each })).filter((x) => x.share >= 0.12 && x.length >= 2 && x.length * x.each >= 0.2).sort((a, b) => b.share * (1 - 2 / b.length) - a.share * (1 - 2 / a.length)).slice(0, 4);
        if (!top.length) console.log('    (no loop with 12% of the time and 0.2 ms at once)');
        for (const { L, share, length, each } of top) {
            const d = describe(vm, L);
            console.log(`  - ${d.where}: ${(share * 100).toFixed(0)}% of the time, ${length.toFixed(0)} rounds of ${(each * 1000).toFixed(1)} µs`);
            console.log(`      code: ${d.functions} functions, ${d.nodes} nodes, ${d.loops} loops, ${d.arith} arith${d.recursion ? ', RECURSION' : ''}; clock ${d.clock}, random ${d.random}, push ${d.push}; other calls: ${d.others || 'none'}`);
            console.log(`      reads ${d.listsRead} lists, ${d.readItems} items; lists ${d.kinds}; globals written ${d.globalsWritten}, sums ${d.sums}, marks ${d.mark || 'none'}`);
            console.log(`      writes: ${d.written.join(', ') || 'no list'}`);
        }
    } catch (err) { console.log(`\n### ${name}: ${err.stack?.split('\n').slice(0, 4).join(' | ')}`); }
}
process.exit(0);
