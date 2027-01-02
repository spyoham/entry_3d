// Several players in one battle, all in this process: every one a run of the work of its own (no pictures, the computer drives the players' tanks too), tied together by a bus that carries what each writes to the real-time variables to the others some time later, as Entry's server does.
//   node test/net.mjs out/test.ent [players 2] [seconds of battle 60] [delay ms 60]
//   LATE=1: the last one comes 20 s after the battle has begun; GONE=n: player n stops after a third of the time (1: the one who leads); LOSS=p: p % of the changes are overtaken by the next one; ERA=n: the last one has another era chosen; END=1: until somebody has won; FUZZ=p: p % of the messages arrive broken (letters changed, cut off, something else altogether; then it only counts that nobody stops and that they come together at all); SAY=1: what is going on
import { start } from './lib.mjs';
const [work = 'out/test.ent', NP = '2', secs = '60', lag = '60'] = process.argv.slice(2), E = process.env, n = +NP, late = E.LATE === '1', gone = +(E.GONE ?? 0), loss = +(E.LOSS ?? 0), fuzz = +(E.FUZZ ?? 0); let bad = 0; const ok = (c, t, must = false) => { if (!c && (!fuzz || must)) bad++; console.log(c ? 'ok   ' : !fuzz || must ? 'WRONG' : '(not)', t); };
const t0 = performance.now(), wall = () => ((performance.now() - t0) / 1000).toFixed(1), names = [...Array(24)].map((_, i) => '전투원' + (i + 1)).concat([1, 2, 3, 4].map((i) => '방' + i)), ws = [];
for (let i = 0; i < n; i++) { const w = await start(work, { clock: 'frame' }); w.no = i + 1; ws.push(w); }
const N = (w, l) => w.items(l).map(Number), on = () => ws.filter((w) => !w.dead), of = (l) => on().map((w) => w.get(l)).join(' ');
// ---- the bus: what one writes lands at the others `lag` ms of the game's time later, in the order in which it was written
let now = 0; const wire = [], last = ws.map(() => names.map(() => '~')); let writes = 0, letters = 0, longest = 0;
const ANY = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#$%&()*+,-./:;<=>?@[]^_{|}~', one = () => ANY[Math.floor(Math.random() * ANY.length)]; let spoilt = 0;
const broken = (v) => { spoilt++; const r = Math.random(); if (r < 0.2) return v.slice(0, Math.floor(Math.random() * v.length)) || '~'; if (r < 0.25) return ['~', '', '~a', 0, '~b' + v, v + v][Math.floor(Math.random() * 6)]; const a = [...v]; for (let n = 1 + Math.floor(Math.random() * (r < 0.6 ? 3 : 40)); n > 0; n--) a[2 + Math.floor(Math.random() * Math.max(1, a.length - 2))] = one(); return a.join(''); };
const carry = () => {
    for (let i = 0; i < n; i++) if (!ws[i].dead) for (let k = 0; k < names.length; k++) { const v = ws[i].get(names[k]); if (v !== last[i][k]) { last[i][k] = v; writes++; letters += String(v).length; longest = Math.max(longest, String(v).length); if (Math.random() * 100 >= loss) wire.push({ at: now + +lag * (0.7 + 0.6 * Math.random()), from: i, k, v: Math.random() * 100 < fuzz ? broken(String(v)) : v }); } }
    while (wire.length && wire[0].at <= now) { const m = wire.shift(); for (let j = 0; j < n; j++) if (j !== m.from && !ws[j].dead) { ws[j].set(names[m.k], m.v); last[j][m.k] = m.v; } }
};
const step = () => { now += 1000 / 60; for (const w of ws) if (!w.dead) w.one(); carry(); }, until = (f, s, what, must) => { const t = now; while (!f() && now - t < s * 1000) step(); ok(f(), `${what} (${((now - t) / 1000).toFixed(1)} s)`, must); };
// ---- they load, come into the hall, look for a battle
for (const w of ws) { w.vm.tick(); w.set('tsN', 5); if (E.ERA && w.no === n) w.set('erN', +E.ERA); } while (ws.some((w) => w.get('state') !== 1)) { for (const w of ws) if (w.get('state') !== 1) w.one(); if (performance.now() - t0 > 60000) throw new Error('not loaded'); }
console.log('loaded after', wall(), 's'); for (const w of ws) w.set('tsW', 1);
until(() => on().every((w) => w.get('nwM') === 2), 8, 'everybody has a place'); for (let i = 0; i < 180; i++) step(); ok(new Set(ws.map((w) => w.get('nwP'))).size === n && !ws.some((w) => w.get('nwP') === 0), 'places ' + of('nwP'));
// (two who had taken the same place at the same moment: the one that was given up counts for four seconds more)
until(() => ws.every((w) => N(w, 'NPA').filter((a) => a < 4).length === n), 8, 'everybody sees everybody'); console.log('       ', ws.map((w) => N(w, 'NPA').filter((a) => a < 4).length).join(' '));
const first = late ? ws.slice(0, -1) : ws; for (const w of first) { w.set('tsW', 2); for (let i = 0; i < 20; i++) step(); }
until(() => first.every((w) => w.get('nwR') > 0), 5, 'in a room'); ok(new Set(first.map((w) => w.get('nwR'))).size === 1, 'the same one: ' + first.map((w) => w.get('nwR')).join(' ')); until(() => first.every((w) => w.get('state') === 2), fuzz ? 150 : 45, 'the battle has begun for everybody', true); console.log('leads', of('nwH'), '| tanks', of('nwA'), '| era', of('erN'), 'map', of('mapN'), '| at', wall(), 's');
// ---- the battle: how far off the others see every tank
const far = [], turn = [], st = { same: 0, not: 0 }; let T0 = now, went = 0, began = false, said = 0;
const sides = () => { const W = on().filter((w) => w.get('state') === 2 && w.get('nwB') === 1); return W; };
while (now - T0 < secs * 1000 || E.END === '1' && on().some((w) => w.get('state') === 2)) {
    step(); const t = (now - T0) / 1000;
    if (late && !began && t > 20) { began = true; ws[n - 1].set('tsW', 2); }
    if (gone && !went && t > secs / 3) { went = now; ws[gone - 1].dead = true; console.log(`player ${gone} is gone after ${t.toFixed(0)} s`); }
    if (Math.round(now * 60 / 1000) % 30 === 0) {
        const W = sides(), P = W.map((w) => ({ w, X: N(w, 'TPX'), Z: N(w, 'TPZ'), H: N(w, 'UHD'), A: N(w, 'UAL'), O: N(w, 'UOW'), L: N(w, 'ULF'), G: N(w, 'NGA'), K: N(w, 'TNK') }));
        for (let c = 0; c < 10; c++) { const o = P.filter((p) => p.O[c] === 1); if (o.length !== 1) { st.owners = (st.owners ?? 0) + 1; continue; } for (const p of P) if (p !== o[0] && p.L[c] >= 0) { if (p.L[c] === o[0].L[c] && p.A[c] === o[0].A[c]) { st.same++; if (p.A[c]) { far.push(Math.hypot(p.X[c] - o[0].X[c], p.Z[c] - o[0].Z[c])); turn.push(Math.abs(((p.H[c] - o[0].H[c] + 540) % 360) - 180)); if (p.K[c] !== o[0].K[c]) st.kind = (st.kind ?? 0) + 1; } } else st.not++; } }
    }
    if (E.SAY && t - said > 10) { said = t; console.log(`${t.toFixed(0)} s: tickets`, on().map((w) => N(w, 'TKT').map((x) => x.toFixed(0)).join(':')).join(' | '), ' lost', on().map((w) => N(w, 'SCD').slice(0, 10).join('')).join(' | '), ' at', wall(), 's'); }
    if (performance.now() - t0 > 240000) { console.log('stopped: too slow'); break; }
}
const q = (l, p) => { const s = [...l].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : NaN; }, W = sides();
console.log(`battle ${((now - T0) / 1000).toFixed(0)} s, ${wall()} s on the clock; a tank is seen ${q(far, 0.5).toFixed(2)} m off (95 %: ${q(far, 0.95).toFixed(2)}, worst ${q(far, 1).toFixed(1)}), turned ${q(turn, 0.5).toFixed(2)}° (95 %: ${q(turn, 0.95).toFixed(1)}); the same tank, alive or not: ${st.same} of ${st.same + st.not}${st.owners ? '; not one owner: ' + st.owners : ''}${st.kind ? '; another kind: ' + st.kind : ''}`);
console.log(`writes ${(writes / (now / 1000)).toFixed(0)} a second, ${(letters / writes).toFixed(0)} letters, the longest ${longest}`);
ok(q(far, 0.95) < 3, 'the others see a tank where it is'); ok(st.not < st.same * 0.06, 'and whether it lives'); ok((st.kind ?? 0) <= st.same * 0.004, 'and which one it is (but for the moment in which somebody takes a seat)');
if (W.length > 1) {
    const S = W.map((w) => { const g = w.get('nwD') === 1, t = N(w, 'TKT'); return { t: g ? t : [t[1], t[0]], s: N(w, 'SCR').slice(0, 10), k: N(w, 'SCK').slice(0, 10), d: N(w, 'SCD').slice(0, 10), p: w.get('cpO') === 0 ? 0 : g ? w.get('cpO') : 3 - w.get('cpO'), c: w.get('btT') + w.get('btO'), h: N(w, 'HSL').filter((x) => x <= 0).length, a: N(w, 'AST').slice(0, 10) }; });
    for (const s of S) console.log('tickets', s.t.map((x) => x.toFixed(1)).join(':'), 'points', s.s.join(' '), '| destroyed', s.k.join(' '), '| lost', s.d.join(' '), '| helped', s.a.join(' '), '| point', s.p, 'clock', s.c.toFixed(1), 'houses', s.h);
    for (const s of S.slice(1)) { ok(Math.abs(s.t[0] - S[0].t[0]) < 6.5 && Math.abs(s.t[1] - S[0].t[1]) < 6.5, 'the same strength'); ok(s.s.every((x, i) => Math.abs(x - S[0].s[i]) <= 100), 'the same points'); ok(Math.abs(s.c - S[0].c) < 1, 'the same time'); ok(s.h === S[0].h, 'the same houses'); }
    const d = S[0].d.reduce((a, b) => a + b, 0), k = S[0].k.reduce((a, b) => a + b, 0); ok(k <= d + 1 && k >= d * 0.5, `${k} destroyed of ${d} lost`);
    const people = W.map((w) => w.get('nwA') - 1); console.log('what the players have done:', people.map((c) => `tank ${c + 1}: ${S[0].k[c]} destroyed, ${S[0].d[c]} lost, ${S[0].s[c]} points`).join('; '));
}
if (gone && E.END !== '1') { const W = sides(); ok(W.length > 0 && W.reduce((a, w) => a + w.get('nwH'), 0) === 1, 'one leads: ' + of('nwH')); ok(W.every((w) => N(w, 'NSL').filter((x) => x > 0).length === on().length), 'his tank is the computer’s now: ' + N(W[0], 'NSL').join(' ')); }
if (E.END === '1') { ok(on().every((w) => w.get('state') === 3), 'it is over for everybody: ' + of('state')); console.log('won', on().map((w) => `${w.get('btW')} (side ${w.get('PL') > 5 ? 2 : 1}) LP ${w.get('rkG')} EXP ${w.get('xpG')} kept ${N(w, '@전적').join(' ')}`).join(' | ')); for (let i = 0; i < 120; i++) step(); for (const w of ws) w.set('tsW', 3); for (let i = 0; i < 300; i++) step(); ok(on().every((w) => w.get('state') === 5 && w.get('nwR') === 0), 'back in the hall, the room is free: ' + N(on()[0], 'RMF').join(' ')); }
if (fuzz) { console.log(spoilt, 'messages were broken'); for (const w of on()) for (const l of ['TPX', 'TPZ', 'UHD', 'UVL', 'TTU', 'TGU', 'HSL', 'TKT', 'SCR']) if (N(w, l).some((x) => !Number.isFinite(x) || Math.abs(x) > 1e6)) { bad++; console.log('WRONG', l, 'of player', w.no, N(w, l).join(' ').slice(0, 200)); } }
for (const w of on()) if (w.vm.errors.length) { bad++; console.log('errors of player', w.no, w.vm.errors.map((e) => e.message).join('; ')); }
console.log(bad ? bad + ' WRONG' : 'all right', 'after', wall(), 's'); process.exit(bad ? 1 : 0);
