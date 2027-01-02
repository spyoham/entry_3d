// Two players with pictures: two browsers, what one writes to the real-time variables and lists is carried to the other (as Entry's server does it).   node test/pair.mjs work.ent [name] ["who step;who step;…"]
//   who: 1, 2 or * (both); the steps are those of play.mjs: shot N | key K ms | down K | up K | wait ms | move x y | click | js code | type words | until name [ms] (@file: the steps are its lines)
import fs from 'node:fs'; import { open } from './page.mjs';
const [work = 'out/test.ent', name = 'pair', steps = ''] = process.argv.slice(2), P = [], names = [...Array(24)].map((_, i) => '전투원' + (i + 1)).concat([1, 2, 3, 4].map((i) => '방' + i)), lists = ['채팅', '순위'];
const opened = await Promise.all([0, 1].map(async (i) => { await new Promise((r) => setTimeout(r, i * 300)); process.env.PROFILE = ['gpu_a', 'gpu_b'][i]; return open(work, { w: +(process.env.W ?? 1280), h: +(process.env.H ?? 800) }); }));
for (const g of opened) P.push(g.page);
await Promise.all(P.map((p) => p.waitForFunction(() => G('state') >= 1 || window.player.vm.errors.length, null, { timeout: 90000 }))); await new Promise((r) => setTimeout(r, 1000));
let carried = 0;
for (const [i, p] of P.entries()) {
    const other = P[1 - i]; await p.exposeFunction('busOut', async (msgs) => { carried += msgs.length; await other.evaluate((msgs) => { for (const [k, v] of msgs) window.busIn(k, v); }, msgs); });
    await p.evaluate(({ names, lists, me }) => {
        const vm = window.player.vm, ix = (l) => vm.model.lists.findIndex((q) => q.name === l), last = Object.fromEntries(names.map((n) => [n, String(G(n))])), was = Object.fromEntries(lists.map((l) => [l, JSON.stringify(Array.from(L(l)))]));
        window.busIn = (k, v) => { if (Array.isArray(v)) { vm.fillList(ix(k), v); was[k] = JSON.stringify(Array.from(L(k))); } else { S({ [k]: v }); last[k] = String(v); } };
        const look = () => { const out = []; for (const n of names) { const v = String(G(n)); if (v !== last[n]) { last[n] = v; out.push([n, v]); } } for (const l of lists) { const a = Array.from(L(l)), j = JSON.stringify(a); if (j !== was[l]) { was[l] = j; out.push([l, a]); } } if (out.length) window.busOut(out); requestAnimationFrame(look); }; look();
        vm.host.nickname = () => me; vm.host.userId = () => 'id' + me.length; S({ myN: me, rkOn: 1 });
    }, { names, lists, me: ['장갑대장', '푸른별'][i] });
}
const errors = async () => { let bad = false; for (const [i, g] of opened.entries()) { const e = await g.errors(); if (e.length) { bad = true; console.log('ERRORS of', i + 1, JSON.stringify([...new Set(e)].slice(0, 6))); } } return bad; };
for (const s of (steps[0] === '@' ? fs.readFileSync(steps.slice(1), 'utf8').split('\n') : steps.split(';')).map((x) => x.trim()).filter(Boolean)) {
    const [w, k, ...r] = s.split(' '), who = w === '*' ? [0, 1] : [+w - 1];
    await Promise.all(who.map(async (i) => { const p = P[i];
        if (k === 'shot') await p.screenshot({ path: `test/shots/${name}_${r[0]}_${i + 1}.png` }); else if (k === 'key') { await p.keyboard.down(r[0]); await p.waitForTimeout(+(r[1] ?? 80)); await p.keyboard.up(r[0]); } else if (k === 'down') await p.keyboard.down(r[0]); else if (k === 'up') await p.keyboard.up(r[0]); else if (k === 'wait') await p.waitForTimeout(+r[0]); else if (k === 'move') await p.mouse.move(+r[0], +r[1]); else if (k === 'click') { await p.mouse.down(); await p.waitForTimeout(90); await p.mouse.up(); } else if (k === 'type') await p.keyboard.type(r.join(' '), { delay: 30 });
        else if (k === 'until') console.log(i + 1, r[0], await p.evaluate(async ([n, ms, v]) => { const t = performance.now(); while (performance.now() - t < ms) { if (v === undefined ? G(n) > 0 : G(n) == v) return 'after ' + Math.round(performance.now() - t) + ' ms'; await frame(); } return 'never'; }, [r[0], +(r[1] ?? 60000), r[2]])); else if (k === 'js') console.log(i + 1, JSON.stringify(await p.evaluate(r.join(' ')))); }));
    if (await errors()) break;
}
for (const [i, g] of opened.entries()) { const l = await g.loops(); console.log(i + 1, l.map((x) => `${x.name}:${x.state}${x.why ? ' ' + x.why : ''}`).join(' | ')); } console.log('carried', carried); await Promise.all(opened.map((g) => g.close()));
