// Tiers, experience, SP: a battle of the computer against itself to its end, then what it brought; the sums of points by themselves.   node test/rank.mjs out/test.ent [seconds]
import { start } from './lib.mjs';
const [work = 'out/test.ent', secs = '900'] = process.argv.slice(2), t0 = performance.now(), w = await start(work); let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('WRONG', t); } else console.log('ok   ', t); };
w.vm.tick(); w.set('tsN', 3); w.set('tsF', 0); while (w.get('state') !== 2) { w.one(); if (performance.now() - t0 > 60000) throw new Error('not loaded: ' + w.get('ldPc')); }
const R = () => w.items('RKD').slice(0, 8).map(Number), N = (n) => w.items(n).map(Number);
const r0 = R(); ok(r0.length === 8 && r0[1] === 1, 'a battle that has begun counts: ' + r0.join(' ')); ok(r0[0] < 1000, 'until it is over it counts as lost: ' + r0[0]);
let seen = 0; const sp = []; w.put('TKT', 1, 34); w.put('TKT', 2, 34); // (a short one)
for (let t = 0; t < +secs && w.get('btW') === 0; t += 1) { w.set('tsF', 30); w.one(); if (t % 30 === 0) sp.push(w.get('spN')); seen = t; }
const S = N('SCR'), K = N('SCK'), D = N('SCD'), A = N('AST'), T = N('UTM'); console.log('battle', seen, 's, won', w.get('btW'), 'tickets', N('TKT').map((x) => x.toFixed(0)).join(':')); console.log('points', S.slice(0, 10).join(' ')); console.log('destroyed', K.slice(0, 10).join(' '), '| helped', A.slice(0, 10).join(' '), '| lost', D.slice(0, 10).join(' ')); console.log('SP every 30 s', sp.join(' '));
const deaths = D.slice(0, 10).reduce((a, b) => a + b, 0), kills = K.slice(0, 10).reduce((a, b) => a + b, 0); ok(kills <= deaths && kills > 0, `${kills} destroyed of ${deaths} lost`); for (let c = 0; c < 10; c++) if (S[c] < K[c] * 100 + A[c] * 50) ok(false, 'points of ' + (c + 1)); ok(A.slice(0, 10).reduce((a, b) => a + b, 0) > 0, 'somebody has helped');
// the end
w.set('tsN', 0); w.set('auP', 0); for (let i = 0; i < 400 && w.get('state') === 2; i++) w.one(); ok(w.get('state') === 3, 'the result shows'); for (let i = 0; i < 200; i++) w.one(); const r1 = R(); console.log('kept', r1.join(' '), ' gained LP', w.get('rkG'), 'EXP', w.get('xpG'), 'place', w.get('rkP'));
ok(r1[1] === 1 && r1[0] === 1000 + w.get('rkG') && r1[3] === w.get('xpG') && r1[4] === K[0] && r1[5] === D[0], 'what is kept adds up'); ok((w.get('btW') === 1) === (w.get('rkG') > 0), 'won: more, lost: less');
const TX = () => w.items('TX'); console.log(TX().slice(57, 64).join(' | ')); console.log(TX().slice(0, 9).join(' | '));
console.log(bad ? bad + ' WRONG' : 'all right'); process.exit(bad ? 1 : 0);
